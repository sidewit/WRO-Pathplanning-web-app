/**
 * @fileoverview WROPlaybackPlanner - Main Application Component
 * 
 * ARCHITECTURE: Stateless / Rubber-Band
 * 
 * This component uses a single source of truth (sections) and derives
 * all route data using useMemo. When any section is added, deleted, or
 * modified, the entire route is recalculated from scratch, ensuring:
 * 
 * 1. No stale data in playback (via ref-based access)
 * 2. Deleting middle sections naturally "reconnects" the path
 * 3. Predictable, testable behavior
 * 
 * STALE CLOSURE FIX:
 * - routeDataRef always holds the latest routeData
 * - handleStartMission* functions read from this ref
 * - useEffect auto-stops playback when route changes
 * 
 * @module WROPlaybackPlanner
 */

import React, { useState, useRef, useCallback, useEffect, useLayoutEffect, useMemo } from "react";
import { buildMovePreview } from "./domain/movePreview";
import { drawHintText, sectionsHaveRoute } from "./domain/drawHint";
import { keepPointData } from "./domain/turn";
import TopBar from "./TopBar";
import DrawToolbar from "./DrawToolbar";
import ZoomControls from "./ZoomControls";
import { showDialog } from "./dialog";
import { MobileHeader, MobileTools, MobileFooter, MobileSheets } from "./MobileBars";
import { useLayout } from "./hooks/useLayout";
import { buildCodesimRoute, buildCodesimUrl, CODESIM_URL } from "./domain/codesimExport";
import BottomBar from "./BottomBar";
import ManualPanel from "./ManualPanel";
import SectionsPanel from "./SectionsPanel";
import OptionsPanel from "./OptionsPanel";
import CanvasBoard from "./CanvasBoard";
import WaypointsPanel from "./WaypointsPanel";
import RobotSizeModal from "./components/RobotSizeModal";
import ShortcutsModal from "./ShortcutsModal";
import Tutorial from "./Tutorial";
import { markTutorialSeen, tutorialSeen } from "./domain/tutorial";
import { usePlayback } from "./domain/playback";
import {
    FIELD_PRESETS,
    DEFAULT_FIELD_KEY,
    DEFAULT_GRID,
    DEFAULT_ROBOT,
    ZOOM_LIMITS,
    uid,
    MAT_MM,
    DEG2RAD,
    RAD2DEG,
    mmToPxPoint,
    pxToMmPoint,
    mmToPxSections,
    pxToMmSections
} from "./domain/constants";
import {
    computePoseUpToSection,
    pointsFromActions,
    getPoseAfterActions
} from "./domain/geometry";
import {
    recalcSectionsFromPointsStable
} from "./domain/sections_stable";
import {
    loadRobotConfig,
    saveRobotConfig
} from "./domain/robotConfigStorage";
import {
    calculateRouteInstructions,
    generatePlaybackActions as generatePlaybackActionsFromCalc,
    flattenSectionsToWaypoints
} from "./domain/pathCalculator";
import {
    normalizeSectionLabels,
    formatPlaybackLabel
} from "./domain/waypointLabels";
import {
    loadAppPreferences,
    saveAppPreferences,
    CURSOR_DEFAULTS
} from "./domain/appPreferencesStorage";
import { useMissionHistory } from "./hooks/useMissionHistory";
import { usePlanLibrary } from "./hooks/usePlanLibrary";
import PlanGallery from "./PlanGallery";
import {
    buildMissionData,
    buildObstaclesData,
    buildMissionsData,
    toJson,
    hasRoute,
    safeFileName,
    isMissionFile,
    hasValidSections
} from "./domain/planModel";
import { SECTION_COLORS, nextSectionColor } from "./domain/sectionColors";
import { sectionRun, addsCollision, completeSections, nextNumberedName } from "./domain/routeGuards";
import { isModalOpen } from "./domain/modal";

// Panel de Instrucciones: oculto en UI por ahora (código conservado para reactivar).
const SHOW_INSTRUCTIONS_PANEL = false;
// Cuánto crece el tapete con «mapa grande» en celular vertical (ver también mobile.css)
const MAP_ENLARGE = 1.35;

function downloadFile(data, type, fileName) {
    const url = URL.createObjectURL(new Blob([data], { type }));
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    a.click();
    URL.revokeObjectURL(url);
}

const emptySections = () => [{
    id: uid('sec'),
    name: 'Sección 1',
    points: [],
    actions: [],
    color: SECTION_COLORS[0],
    isVisible: true
}];

function isEditableKeyboardTarget(target) {
    if (!target || !(target instanceof Element)) return false;
    const tag = target.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
    if (target.isContentEditable) return true;
    return Boolean(target.closest?.('input, textarea, select, [contenteditable="true"]'));
}

export default function WROPlaybackPlanner() {
    // =========================================================================
    // STATE - Field & Display Settings
    // =========================================================================
    const [fieldKey, setFieldKey] = useState(DEFAULT_FIELD_KEY);
    const [bgImage, setBgImage] = useState(null);
    const [bgOpacity, setBgOpacity] = useState(1);
    const [grid, setGrid] = useState({ ...DEFAULT_GRID });

    const [savedRobotConfig] = useState(() => loadRobotConfig());

    // Initialize robot state with saved config if available
    const [robot, setRobot] = useState(() => {
        if (savedRobotConfig) {
            return {
                ...DEFAULT_ROBOT,
                length: savedRobotConfig.length,
                width: savedRobotConfig.width,
                wheelOffset: savedRobotConfig.wheelOffset ?? DEFAULT_ROBOT.wheelOffset,
                color: savedRobotConfig.color ?? DEFAULT_ROBOT.color
            };
        }
        return { ...DEFAULT_ROBOT };
    });

    const [showRobotModal, setShowRobotModal] = useState(false);
    const [showPlans, setShowPlans] = useState(false);
    const [customBg, setCustomBg] = useState(null); // imagen de tapete propia (data URL)
    const [planBg, setPlanBg] = useState(null); // imagen propia a mostrar (al subirla o al abrir una planificación)
    const [robotImgObj, setRobotImgObj] = useState(null);

    // =========================================================================
    // STATE - Sections + initialPose (PRIMARY DATA SOURCE via undo/redo history)
    // Snapshot unit: { sections, initialPose }. Coordinates in MM (tapete).
    // =========================================================================
    const [missionSeed] = useState(() => {
        const sectionId = uid('sec');
        return {
            sectionId,
            sections: [{
                id: sectionId,
                name: 'Sección 1',
                points: [],
                actions: [],
                color: SECTION_COLORS[0],
                isVisible: true
            }],
            initialPose: {
                x: 354,
                y: 354,
                theta: savedRobotConfig?.initialTheta ?? 0
            }
        };
    });

    const {
        sections,
        initialPose,
        obstacles,
        missions,
        setObstacles,
        setMissions,
        setSections,
        setInitialPose,
        applyUpdate,
        beginTransaction,
        commitTransaction,
        cancelTransaction,
        undo: undoHistory,
        redo: redoHistory,
        canUndo,
        canRedo,
        replaceMissionState,
        getSnapshot,
    } = useMissionHistory({
        sections: missionSeed.sections,
        initialPose: missionSeed.initialPose,
    });

    const [selectedSectionId, setSelectedSectionId] = useState(missionSeed.sectionId);
    const [expandedSections, setExpandedSections] = useState([missionSeed.sectionId]);

    // =========================================================================
    // STATE - Drawing & Interaction
    // =========================================================================
    const [drawMode, setDrawMode] = useState(true);
    const snapGrid = true;
    const [snap45, setSnap45] = useState(false);
    const [ghost, setGhost] = useState({
        x: 0, y: 0, theta: 0,
        reference: 'center',
        displayX: 0, displayY: 0,
        originX: 0, originY: 0,
        active: false,
    });
    const [dragging, setDragging] = useState({ active: false, sectionId: null, index: -1 });
    const [hoverNode, setHoverNode] = useState({ sectionId: null, index: -1 });
    const [draggingStart, setDraggingStart] = useState(false);
    const [showOptions, setShowOptions] = useState(false);
    const [isSectionsPanelCollapsed, setIsSectionsPanelCollapsed] = useState(true);
    const [isWaypointsPanelCollapsed, setIsWaypointsPanelCollapsed] = useState(false);
    const [rulerActive, setRulerActive] = useState(false);
    const [rulerPoints, setRulerPoints] = useState({ start: null, end: null });
    const [isSettingOrigin, setIsSettingOrigin] = useState(false);
    const [unit, setUnit] = useState('cm');
    const [reverseDrawing, setReverseDrawing] = useState(false);
    const [referenceMode, setReferenceMode] = useState('center');
    const [zoom, setZoom] = useState(1);
    const [pan, setPan] = useState({ x: 0, y: 0 });
    const [canvasBaseSize, setCanvasBaseSize] = useState({ width: 0, height: 0 });
    // Solo vista (el tapete se corre con left/right: un transform descolocaría la etiqueta del cursor)
    // Anchos en pantalla y «mapa grande» del celular vertical
    const [stageWidth, setStageWidth] = useState(0);
    const [sideWidth, setSideWidth] = useState(0);
    const [mapEnlarged, setMapEnlarged] = useState(false);
    const [mapPan, setMapPan] = useState(0.5); // 0 = borde izquierdo, 1 = derecho
    const sideRef = useRef(null);
    const [cursorGuide, setCursorGuide] = useState({ x: 0, y: 0, visible: false });
    const [cursorLines, setCursorLines] = useState(() => {
        const { cursorColor, cursorWidth, cursorAlpha } = loadAppPreferences();
        return { cursorColor, cursorWidth, cursorAlpha };
    });
    const { cursorColor: cursorGuideColor, cursorWidth: cursorGuideLineWidth, cursorAlpha: cursorGuideAlpha } = cursorLines;
    const changeCursorLines = useCallback((changes) => {
        setCursorLines(prev => ({ ...prev, ...changes }));
        saveAppPreferences(changes);
    }, []);
    const resetLines = () => {
        setGrid(g => ({ ...g, lineAlpha: DEFAULT_GRID.lineAlpha, color: DEFAULT_GRID.color }));
        changeCursorLines(CURSOR_DEFAULTS);
    };
    const [playbackSpeed, setPlaybackSpeed] = useState(3);
    const [autoPauseAtWaypoints, setAutoPauseAtWaypoints] = useState(false);
    const [ghostRobotOpacity, setGhostRobotOpacity] = useState(0.4);
    const [ghostOpacityOverride, setGhostOpacityOverride] = useState(false);
    const [robotImageRotation, setRobotImageRotation] = useState(0);

    // Selected node for editing (clicked waypoint in canvas)
    // Format: { sectionId: string, index: number } or null
    const [selectedNode, setSelectedNode] = useState(null);

    // Movimiento elegido en la lista, para mostrar su vista previa en el tapete
    const [preview, setPreview] = useState(null);

    // Keyboard shortcuts help modal
    const [showShortcuts, setShowShortcuts] = useState(false);
    // Estable a propósito: si cambiara en cada pintado, la ventana perdería el Esc.
    const closeShortcuts = useCallback(() => setShowShortcuts(false), []);
    const [showManual, setShowManual] = useState(false);
    const closeManual = useCallback(() => setShowManual(false), []);
    const [showTutorial, setShowTutorial] = useState(() => !tutorialSeen());
    const openTutorial = useCallback(() => { setShowManual(false); setShowTutorial(true); }, []);
    const closeTutorial = useCallback(() => { markTutorialSeen(); setShowTutorial(false); }, []);

    // =========================================================================
    // OBSTACLE STATE
    // =========================================================================
    const [selectedObstacleId, setSelectedObstacleId] = useState(null);
    const [collisionPaddingCm, setCollisionPaddingCm] = useState(1.5);
    const unitsPerCm = unit === 'mm' ? 10 : 1;
    const collisionPadding = collisionPaddingCm * unitsPerCm;
    const setCollisionPadding = useCallback((value) => setCollisionPaddingCm(value / unitsPerCm), [unitsPerCm]);
    const [preventCollisions, setPreventCollisions] = useState(true);

    // =========================================================================
    // MISSION MARKERS STATE
    // Missions are visual markers indicating target locations (no collision)
    // =========================================================================
    const [selectedMissionId, setSelectedMissionId] = useState(null);

    // =========================================================================
    // APP PREFERENCES STATE (v1.0.4)
    // =========================================================================
    const [fontScale, setFontScale] = useState(() => {
        const prefs = loadAppPreferences();
        return prefs.fontScale;
    });

    // =========================================================================
    // REFS
    // =========================================================================
    const drawSessionRef = useRef({ active: false, pointerId: null, start: null, dragged: false, skipClick: false });
    const rightEraseTimerRef = useRef(null);
    const rightPressActiveRef = useRef(false);
    const containerRef = useRef(null);

    // REF-BASED ACCESS FOR STALE CLOSURE FIX
    // This ref ALWAYS holds the latest routeData, preventing stale closures
    const routeDataRef = useRef({
        waypoints: [],
        instructions: [],
        pathSegments: [],
        playbackActions: []
    });

    // =========================================================================
    // DERIVED STATE - Current Section
    // =========================================================================
    const currentSection = useMemo(
        () => sections.find(s => s.id === selectedSectionId),
        [sections, selectedSectionId]
    );

    // =========================================================================
    // UNIT CONVERSION HELPERS
    // =========================================================================
    const unitToPx = useCallback((val) => {
        const ppm = (canvasBaseSize.width) / (MAT_MM.w);
        const ppu = unit === 'mm' ? ppm : ppm * 10;
        return val * ppu;
    }, [canvasBaseSize, unit]);

    const pxToUnit = useCallback((px) => {
        const ppm = (canvasBaseSize.width) / (MAT_MM.w);
        const ppu = unit === 'mm' ? ppm : ppm * 10;
        if (!ppu) return 0;
        return px / ppu;
    }, [canvasBaseSize, unit]);

    // Calculate pixelsPerUnit for pathCalculator
    const pixelsPerUnit = useMemo(() => {
        const ppm = (canvasBaseSize.width) / (MAT_MM.w);
        return unit === 'mm' ? ppm : ppm * 10;
    }, [canvasBaseSize, unit]);

    // Convert sections (points in mm) and initialPose (mm) to pixel coords for current canvas size.
    // This way the path keeps correct scale when panels collapse/expand and canvas resizes.
    const { sectionsPx, initialPosePx } = useMemo(() => {
        const cw = canvasBaseSize.width || 1;
        const ch = canvasBaseSize.height || 1;
        const sectionsPx = sections.map(s => ({
            ...s,
            points: s.points.map(p => {
                const px = mmToPxPoint(p.x, p.y, cw, ch);
                return { ...p, x: px.x, y: px.y };
            })
        }));
        const px = mmToPxPoint(initialPose.x, initialPose.y, cw, ch);
        const initialPosePx = { ...initialPose, x: px.x, y: px.y };
        return { sectionsPx, initialPosePx };
    }, [sections, initialPose, canvasBaseSize.width, canvasBaseSize.height]);

    // Obstacles and missions in mm → px for current canvas (scale with layout like sections)
    const obstaclesPx = useMemo(() => {
        const cw = canvasBaseSize.width || 1;
        const ch = canvasBaseSize.height || 1;
        return obstacles.map(obs => {
            const pos = mmToPxPoint(obs.x, obs.y, cw, ch);
            return {
                ...obs,
                x: pos.x,
                y: pos.y,
                w: obs.w * cw / MAT_MM.w,
                h: obs.h * ch / MAT_MM.h
            };
        });
    }, [obstacles, canvasBaseSize.width, canvasBaseSize.height]);

    const missionsPx = useMemo(() => {
        const cw = canvasBaseSize.width || 1;
        const ch = canvasBaseSize.height || 1;
        return missions.map(m => {
            const pos = mmToPxPoint(m.x, m.y, cw, ch);
            return {
                ...m,
                x: pos.x,
                y: pos.y,
                size: m.size * cw / MAT_MM.w
            };
        });
    }, [missions, canvasBaseSize.width, canvasBaseSize.height]);

    // =========================================================================
    // STATELESS ROUTE CALCULATION
    // 
    // This useMemo block is the core of the "rubber-band" architecture.
    // It recalculates EVERYTHING whenever sections change.
    // =========================================================================
    const routeData = useMemo(() => {
        // Flatten sections (in px for current canvas) to waypoints array
        // Los puntos recién dibujados aún no tienen id; sin él, su giro y su avance
        // contarían como dos puntos al reproducir. El id provisional no se guarda.
        const waypoints = flattenSectionsToWaypoints(
            sectionsPx.filter(s => s.isVisible)
        ).map((wp, i) => (wp.id ? wp : { ...wp, id: `tmp_${i}` }));

        // Skip if no waypoints or invalid pixelsPerUnit
        if (waypoints.length === 0 || !pixelsPerUnit || pixelsPerUnit <= 0) {
            return {
                waypoints: [],
                instructions: [],
                pathSegments: [],
                playbackActions: []
            };
        }

        // Calculate route using stateless pathCalculator (expects pixel coords)
        const { instructions, pathSegments, poses } = calculateRouteInstructions(
            initialPosePx,
            waypoints,
            pixelsPerUnit
        );

        // Generate playback actions
        const playbackActions = generatePlaybackActionsFromCalc(
            initialPosePx,
            waypoints,
            pixelsPerUnit
        );

        return {
            waypoints,
            instructions,
            pathSegments,
            playbackActions,
            poses
        };
    }, [sectionsPx, initialPosePx, pixelsPerUnit]);

    // =========================================================================
    // SYNC REF WITH LATEST ROUTE DATA (STALE CLOSURE FIX)
    // This ensures routeDataRef always has the latest data
    // =========================================================================
    useEffect(() => {
        routeDataRef.current = routeData;
    }, [routeData]);

    // =========================================================================
    // APPLY FONT SCALE TO HTML ROOT (v1.0.4)
    // =========================================================================
    useEffect(() => {
        document.documentElement.style.setProperty('--app-font-scale', String(fontScale));
    }, [fontScale]);

    // Handler for font scale change
    const handleFontScaleChange = useCallback((newScale) => {
        setFontScale(newScale);
        saveAppPreferences({ fontScale: newScale });
    }, []);

    // =========================================================================
    // PLAYBACK HOOK (for animation primitives)
    // We use startPlayback directly with fresh actions from routeDataRef
    // =========================================================================
    const {
        isRunning,
        isPaused,
        playPose,
        displayPose,
        playbackPhase,
        startPlayback,
        loadPlayback,
        pauseResume,
        stopPlayback,
        resetPlayback,
        seekToWaypoint,
        stepNext,
        stepPrev,
        currentWaypointIndex,
        currentTimelineEntry,
        totalWaypoints,
        canStepPrev,
        canStepNext,
        canReturnToStart,
        actionCursorRef
    } = usePlayback({
        initialPose: initialPosePx,
        sections: sectionsPx,
        unitToPx,
        currentSection,
        playbackSpeed,
        unit,
        autoPauseAtWaypoints,
    });

    const showPlaybackOverlay =
        playbackPhase === "running" ||
        playbackPhase === "paused" ||
        playbackPhase === "finished" ||
        playbackPhase === "scrubbing";

    // Rótulo del punto en reproducción: Inicio / S1-A / S2-B · alias
    const currentWaypointLabel = useMemo(
        () => formatPlaybackLabel(sections, routeData.waypoints, currentTimelineEntry),
        [sections, routeData.waypoints, currentTimelineEntry]
    );

    const ensurePlaybackLoaded = useCallback((actions, startPose) => {
        if (!actions?.length) return false;
        loadPlayback(actions, startPose);
        return true;
    }, [loadPlayback]);

    const handleStepNext = useCallback(() => {
        const latest = routeDataRef.current;
        if (playbackPhase === "idle" || totalWaypoints === 0) {
            if (!ensurePlaybackLoaded(latest.playbackActions, initialPosePx)) return;
        }
        stepNext();
    }, [playbackPhase, totalWaypoints, ensurePlaybackLoaded, stepNext, initialPosePx]);

    const handleStepPrev = useCallback(() => {
        const latest = routeDataRef.current;
        if (playbackPhase === "idle" || totalWaypoints === 0) {
            if (!ensurePlaybackLoaded(latest.playbackActions, initialPosePx)) return;
            return;
        }
        stepPrev();
    }, [playbackPhase, totalWaypoints, ensurePlaybackLoaded, stepPrev, initialPosePx]);

    const handleSeekToWaypoint = useCallback((wpIndex) => {
        const latest = routeDataRef.current;
        const actions = latest.playbackActions;
        if (!actions?.length) return;
        if (playbackPhase === "idle" || totalWaypoints === 0) {
            seekToWaypoint(wpIndex, { actions, startPose: initialPosePx });
            return;
        }
        seekToWaypoint(wpIndex);
    }, [playbackPhase, totalWaypoints, seekToWaypoint, initialPosePx]);

    const handleReturnToStart = useCallback(() => {
        resetPlayback();
    }, [resetPlayback]);

    const handleTogglePauseOnSelectedWaypoint = useCallback(() => {
        if (!selectedNode || selectedNode.sectionId == null || selectedNode.index < 0) return;
        setSections((secs) =>
            secs.map((s) => {
                if (s.id !== selectedNode.sectionId) return s;
                return {
                    ...s,
                    points: s.points.map((p, i) =>
                        i === selectedNode.index
                            ? { ...p, pauseOnArrival: !p.pauseOnArrival }
                            : p
                    ),
                };
            })
        );
    }, [selectedNode, setSections]);

    const selectedWaypointPauseOnArrival = (() => {
        if (!selectedNode) return false;
        const sec = sections.find((s) => s.id === selectedNode.sectionId);
        const pt = sec?.points?.[selectedNode.index];
        return Boolean(pt?.pauseOnArrival);
    })();

    // =========================================================================
    // AUTO-STOP PLAYBACK WHEN ROUTE CHANGES (STALE DATA PREVENTION)
    // 
    // When the path is modified (add/delete/edit), immediately stop any
    // running playback to prevent the robot from following a "ghost path".
    // =========================================================================
    const previousRouteVersionRef = useRef(0);
    const routeVersion = useMemo(() => {
        // Generate a simple version hash based on waypoints count and last waypoint
        const wps = routeData.waypoints;
        if (wps.length === 0) return 0;
        const last = wps[wps.length - 1];
        return wps.length * 10000
            + Math.floor((last?.x || 0) + (last?.y || 0))
            + Math.round(initialPose.theta * 1000)
            + Math.round(routeData.instructions.reduce((sum, i) => sum + (i.type === 'TURN' ? i.value : 0), 0));
    }, [routeData.waypoints, routeData.instructions, initialPose.theta]);

    useEffect(() => {
        // Skip on initial mount
        if (previousRouteVersionRef.current === 0) {
            previousRouteVersionRef.current = routeVersion;
            return;
        }

        // If route changed during any active playback phase, abort and reset
        if (
            previousRouteVersionRef.current !== routeVersion &&
            (isRunning || playbackPhase === "finished" || playbackPhase === "paused" || playbackPhase === "scrubbing")
        ) {
            console.log('[WROPlaybackPlanner] Route changed during playback - auto-stopping');
            resetPlayback();
        }

        previousRouteVersionRef.current = routeVersion;
    }, [routeVersion, isRunning, playbackPhase, resetPlayback]);

    // =========================================================================
    // CUSTOM MISSION HANDLERS (USE REF-BASED ACCESS - NO STALE CLOSURES)
    // 
    // These use startPlayback directly with fresh actions from routeDataRef.
    // This guarantees we ALWAYS use the latest calculated playback data.
    // =========================================================================

    /**
     * Start full mission playback using the LATEST playback actions.
     * Reads from routeDataRef to avoid stale closure issues.
     */
    const handleStartMission = useCallback(() => {
        // Always stop any running playback first
        stopPlayback();

        // Read fresh data from ref (NOT from closure)
        const latestRouteData = routeDataRef.current;
        const actions = latestRouteData.playbackActions;

        if (!actions || actions.length === 0) {
            console.warn('[WROPlaybackPlanner] Cannot start mission: no playback actions');
            return;
        }

        console.log('[WROPlaybackPlanner] Starting mission with', actions.length, 'actions');

        // Use startPlayback directly with fresh actions
        startPlayback(actions, initialPosePx);
    }, [stopPlayback, startPlayback, initialPosePx]);

    /**
     * Start reverse mission playback.
     * Reverses the fresh playbackActions from routeDataRef.
     */
    const handleStartMissionReverse = useCallback(() => {
        stopPlayback();

        const latestRouteData = routeDataRef.current;
        const actions = latestRouteData.playbackActions;

        if (!actions || actions.length === 0) {
            console.warn('[WROPlaybackPlanner] Cannot start reverse mission: no playback actions');
            return;
        }

        // Reverse the actions: negate angles and distances, reverse order
        const reversedActions = [];
        for (let i = actions.length - 1; i >= 0; i--) {
            const action = actions[i];
            if (action.type === 'rotate') {
                reversedActions.push({ ...action, angle: -action.angle, reversed: true });
            } else if (action.type === 'move') {
                reversedActions.push({ ...action, distance: -action.distance, reversed: true });
            }
        }

        // Calculate end pose to start reverse from there
        const waypoints = latestRouteData.waypoints;
        const lastPose = waypoints.length > 0
            ? latestRouteData.poses?.[latestRouteData.poses.length - 1] || initialPosePx
            : initialPosePx;

        console.log('[WROPlaybackPlanner] Starting reverse mission with', reversedActions.length, 'actions');
        startPlayback(reversedActions, lastPose);
    }, [stopPlayback, startPlayback, initialPosePx]);

    /**
     * Start current section playback.
     * Uses fresh data to find the section's actions.
     */
    const handleStartSection = useCallback(() => {
        stopPlayback();

        if (!currentSection) {
            console.warn('[WROPlaybackPlanner] No section selected');
            return;
        }

        const latestRouteData = routeDataRef.current;

        // Filter actions that belong to current section
        const sectionActions = latestRouteData.playbackActions.filter(
            a => a.sectionId === currentSection.id
        );

        if (sectionActions.length === 0) {
            console.warn('[WROPlaybackPlanner] No actions in current section');
            return;
        }

        // La salida sale de la misma ruta que se dibuja (las secciones ocultas no cuentan)
        const run = sectionRun(latestRouteData.waypoints, latestRouteData.poses, currentSection.id);

        console.log('[WROPlaybackPlanner] Starting section with', sectionActions.length, 'actions');
        startPlayback(sectionActions, run.startPose);
    }, [stopPlayback, startPlayback, currentSection]);

    /**
     * Start current section reverse playback.
     */
    const handleStartSectionReverse = useCallback(() => {
        stopPlayback();

        if (!currentSection) {
            console.warn('[WROPlaybackPlanner] No section selected');
            return;
        }

        const latestRouteData = routeDataRef.current;

        // Filter actions that belong to current section
        const sectionActions = latestRouteData.playbackActions.filter(
            a => a.sectionId === currentSection.id
        );

        if (sectionActions.length === 0) {
            console.warn('[WROPlaybackPlanner] No actions in current section');
            return;
        }

        // Reverse the actions
        const reversedActions = [];
        for (let i = sectionActions.length - 1; i >= 0; i--) {
            const action = sectionActions[i];
            if (action.type === 'rotate') {
                reversedActions.push({ ...action, angle: -action.angle, reversed: true });
            } else if (action.type === 'move') {
                reversedActions.push({ ...action, distance: -action.distance, reversed: true });
            }
        }

        const run = sectionRun(latestRouteData.waypoints, latestRouteData.poses, currentSection.id);

        console.log('[WROPlaybackPlanner] Starting section reverse with', reversedActions.length, 'actions');
        startPlayback(reversedActions, run.endPose);
    }, [stopPlayback, startPlayback, currentSection]);

    // =========================================================================
    // EFFECTS
    // =========================================================================

    // Load field background
    useEffect(() => {
        const preset = FIELD_PRESETS.find(p => p.key === fieldKey);
        let cancelled = false;
        if (preset && preset.bg) {
            const img = new Image();
            img.src = preset.bg;
            img.onload = () => { if (!cancelled) setBgImage(img); };
        } else {
            setBgImage(null);
        }
        return () => { cancelled = true; };
    }, [fieldKey]);

    // Imagen propia (recién subida o de la planificación abierta). Va después del efecto de arriba,
    // que borra el fondo al pasar a "custom".
    useEffect(() => {
        if (!planBg) return undefined;
        let cancelled = false;
        const img = new Image();
        img.onload = () => { if (!cancelled) setBgImage(img); };
        img.src = planBg.src;
        return () => { cancelled = true; };
    }, [planBg]);

    // Load robot image
    useEffect(() => {
        if (robot.imageSrc) {
            const img = new Image();
            img.src = robot.imageSrc;
            img.onload = () => setRobotImgObj(img);
        } else {
            setRobotImgObj(null);
        }
    }, [robot.imageSrc]);

    // Auto-expand selected section
    useEffect(() => {
        setExpandedSections([selectedSectionId]);
    }, [selectedSectionId]);

    // Container resize handling
    useEffect(() => {
        const updateSize = () => {
            const container = containerRef.current;
            if (container) {
                const rect = container.getBoundingClientRect();
                const aspect = MAT_MM.w / MAT_MM.h;
                const w = Math.max(200, Math.floor(Math.min(rect.width, rect.height > 0 ? rect.height * aspect : rect.width)));
                const h = Math.floor(w / aspect);
                setCanvasBaseSize({ width: w, height: h });
                setStageWidth(rect.width);
            }
        };

        const resizeObserver = new ResizeObserver(() => updateSize());
        if (containerRef.current) {
            resizeObserver.observe(containerRef.current);
        }
        updateSize();

        // El panel de movimientos mide 0 cuando está cerrado.
        const sideObserver = new ResizeObserver(() => setSideWidth(sideRef.current?.offsetWidth ?? 0));
        if (sideRef.current) sideObserver.observe(sideRef.current);

        return () => {
            resizeObserver.disconnect();
            sideObserver.disconnect();
        };
    }, []);

    // El origen de la cuadrícula está en píxeles del tapete: crece y encoge con él.
    const gridWidthRef = useRef(0);
    useEffect(() => {
        const width = canvasBaseSize.width;
        const previous = gridWidthRef.current;
        gridWidthRef.current = width;
        if (!previous || !width || previous === width) return;
        const scale = (value) => Number((value * width / previous).toFixed(2));
        setGrid(g => (g.offsetX || g.offsetY ? { ...g, offsetX: scale(g.offsetX), offsetY: scale(g.offsetY) } : g));
    }, [canvasBaseSize.width]);

    // =========================================================================
    // HANDLERS - Section Management
    // =========================================================================

    /**
     * Delete a section and all its waypoints.
     * This is the "rubber-band" delete - it simply removes the section,
     * and the useMemo recalculates the route automatically.
     */
    const handleDeleteSection = useCallback((sectionId) => {
        // ✅ IMPORTANT: Stop playback BEFORE modifying sections
        // This prevents race conditions where playback reads stale data
        if (isRunning) {
            stopPlayback();
        }

        setSections(prevSections => {
            // Don't delete if it's the last section
            if (prevSections.length <= 1) {
                return prevSections;
            }

            const filtered = prevSections.filter(s => s.id !== sectionId);

            // Update selected section if needed
            if (selectedSectionId === sectionId && filtered.length > 0) {
                setSelectedSectionId(filtered[0].id);
            }

            return filtered;
        });
    }, [selectedSectionId, isRunning, stopPlayback, setSections]);

    /** Con «Prevenir colisiones», un cambio no puede meter la ruta en un obstáculo. Secciones en mm. */
    const blocksRouteChange = useCallback((before, after) => {
        if (!preventCollisions || !obstaclesPx.length) return false;
        const cw = canvasBaseSize.width || 1;
        const ch = canvasBaseSize.height || 1;
        return addsCollision(
            mmToPxSections(before, cw, ch),
            mmToPxSections(after, cw, ch),
            initialPosePx,
            obstaclesPx,
            { width: unitToPx(robot.width), length: unitToPx(robot.length) },
            unitToPx(collisionPadding)
        );
    }, [preventCollisions, obstaclesPx, canvasBaseSize.width, canvasBaseSize.height, initialPosePx, unitToPx, robot.width, robot.length, collisionPadding]);

    const updateSectionActions = useCallback((sectionId, newActions) => {
        // Stop playback when actions are modified
        if (isRunning) {
            stopPlayback();
        }

        const cw = canvasBaseSize.width || 1;
        const ch = canvasBaseSize.height || 1;

        const build = (prev) => {
            const prevPx = mmToPxSections(prev, cw, ch);
            const modified = prevPx.map(s => {
                if (s.id !== sectionId) return s;
                const startPose = computePoseUpToSection(prevPx, initialPosePx, s.id, unitToPx);
                // Con un solo valor cambiado son los mismos puntos; al reordenar o borrar, no.
                const oneEdit = s.actions.length === newActions.length
                    && newActions.filter((a, i) => a !== s.actions[i]).length <= 1;
                const generated = pointsFromActions(newActions, startPose, unitToPx);
                const newPoints = oneEdit ? keepPointData(s.points, generated) : generated;
                const endPose = getPoseAfterActions(startPose, newActions, unitToPx);
                return {
                    ...s,
                    points: newPoints,
                    actions: newActions,
                    startAngle: startPose.theta * RAD2DEG,
                    endAngle: endPose.theta * RAD2DEG
                };
            });

            const changedIndex = modified.findIndex(s => s.id === sectionId);
            if (changedIndex === -1 || changedIndex === modified.length - 1) {
                return pxToMmSections(modified, cw, ch);
            }

            let runningPose = getPoseAfterActions(
                computePoseUpToSection(modified, initialPosePx, sectionId, unitToPx),
                newActions,
                unitToPx
            );

            const result = [...modified];
            for (let i = changedIndex + 1; i < result.length; i++) {
                const section = result[i];
                const endPose = getPoseAfterActions(runningPose, section.actions, unitToPx);
                const updatedPoints = keepPointData(section.points, pointsFromActions(section.actions, runningPose, unitToPx));
                result[i] = {
                    ...section,
                    points: updatedPoints,
                    startAngle: runningPose.theta * RAD2DEG,
                    endAngle: endPose.theta * RAD2DEG
                };
                runningPose = endPose;
            }

            return pxToMmSections(result, cw, ch);
        };

        // Solo al cambiar un valor; borrar u ordenar movimientos sigue libre.
        const section = sections.find(s => s.id === sectionId);
        const oneValue = section?.actions.length === newActions.length
            && newActions.filter((a, i) => a !== section.actions[i]).length <= 1;
        if (oneValue && blocksRouteChange(sections, build(sections))) {
            showDialog({ title: 'Ese cambio choca con un obstáculo', message: 'Se dejó como estaba. Puedes apagar «Prevenir colisiones» en Opciones.' });
            return false;
        }

        setSections(build);
        return true;
    }, [initialPosePx, unitToPx, isRunning, stopPlayback, canvasBaseSize.width, canvasBaseSize.height, setSections, sections, blocksRouteChange]);

    const removeLastPointFromCurrentSection = useCallback(() => {
        if (!currentSection || currentSection.points.length === 0) return;

        if (isRunning) {
            stopPlayback();
        }

        const cw = canvasBaseSize.width || 1;
        const ch = canvasBaseSize.height || 1;

        setSections(prev => {
            const modified = prev.map(s => {
                if (s.id !== currentSection.id) return s;
                const newPts = s.points.slice(0, -1);
                return { ...s, points: newPts };
            });
            const modifiedPx = mmToPxSections(modified, cw, ch);
            const result = recalcSectionsFromPointsStable({ sections: modifiedPx, initialPose: initialPosePx, unitToPx, pxToUnit });
            return pxToMmSections(result, cw, ch);
        });
    }, [currentSection, initialPosePx, pxToUnit, unitToPx, isRunning, stopPlayback, canvasBaseSize.width, canvasBaseSize.height, setSections]);

    /** Convert sections (mm) to px, run recalc, return result in mm. Used by CanvasBoard when adding/dragging points. Optional initialPosePxOverride (e.g. when dragging start pose). */
    const recalcSectionsAndConvertToMm = useCallback((modifiedMm, initialPosePxOverride) => {
        const cw = canvasBaseSize.width || 1;
        const ch = canvasBaseSize.height || 1;
        const modifiedPx = mmToPxSections(modifiedMm, cw, ch);
        const pose = initialPosePxOverride ?? initialPosePx;
        const result = recalcSectionsFromPointsStable({ sections: modifiedPx, initialPose: pose, unitToPx, pxToUnit });
        return pxToMmSections(result, cw, ch);
    }, [canvasBaseSize.width, canvasBaseSize.height, initialPosePx, unitToPx, pxToUnit]);

    /**
     * Update the real initial pose and keep section actions synchronized.
     * Accepts the same value/updater signature as a React state setter.
     * Uses applyUpdate so pose + sections stay one atomic history snapshot.
     */
    const handleInitialPoseChange = useCallback((update) => {
        if (isRunning) stopPlayback();

        let nextTheta = null;
        applyUpdate((prev) => {
            const nextPose = typeof update === 'function' ? update(prev.initialPose) : update;
            if (!nextPose) return prev;
            nextTheta = nextPose.theta;

            const cw = canvasBaseSize.width || 1;
            const ch = canvasBaseSize.height || 1;
            const positionPx = mmToPxPoint(nextPose.x, nextPose.y, cw, ch);
            const nextPosePx = { ...nextPose, x: positionPx.x, y: positionPx.y };

            const nextSections = prev.sections.some(section => section.points?.length)
                ? recalcSectionsAndConvertToMm(prev.sections, nextPosePx)
                : prev.sections;

            return { sections: nextSections, initialPose: nextPose };
        });

        if (nextTheta != null) {
            saveRobotConfig({
                length: robot.length,
                width: robot.width,
                wheelOffset: robot.wheelOffset,
                color: robot.color,
                initialTheta: nextTheta
            });
        }
    }, [
        isRunning,
        stopPlayback,
        applyUpdate,
        canvasBaseSize.width,
        canvasBaseSize.height,
        recalcSectionsAndConvertToMm,
        robot.length,
        robot.width,
        robot.wheelOffset,
        robot.color
    ]);

    /** Update initialPose from canvas pixel coords (e.g. when user drags start pose). */
    const setInitialPoseFromPx = useCallback((posePx) => {
        const cw = canvasBaseSize.width || 1;
        const ch = canvasBaseSize.height || 1;
        const mm = pxToMmPoint(posePx.x, posePx.y, cw, ch);
        setInitialPose(prev => ({ ...prev, x: mm.x, y: mm.y }));
    }, [canvasBaseSize.width, canvasBaseSize.height, setInitialPose]);

    /** Undo/redo with playback reset so animated pose does not linger. */
    const handleUndo = useCallback(() => {
        if (!canUndo) return;
        resetPlayback();
        setSelectedObstacleId(null);
        setSelectedMissionId(null);
        undoHistory();
    }, [canUndo, resetPlayback, undoHistory]);

    const handleRedo = useCallback(() => {
        if (!canRedo) return;
        resetPlayback();
        setSelectedObstacleId(null);
        setSelectedMissionId(null);
        redoHistory();
    }, [canRedo, resetPlayback, redoHistory]);

    // Global undo/redo shortcuts (skip when typing in inputs)
    useEffect(() => {
        const onKeyDown = (e) => {
            if (!(e.ctrlKey || e.metaKey)) return;
            if (isEditableKeyboardTarget(e.target) || isModalOpen()) return;
            const key = e.key.toLowerCase();
            if (key === 'z' && !e.shiftKey) {
                e.preventDefault();
                handleUndo();
                return;
            }
            if (key === 'y' || (key === 'z' && e.shiftKey)) {
                e.preventDefault();
                handleRedo();
            }
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [handleUndo, handleRedo]);

    /** Convert canvas pixel coords to mm (for storing new/updated points). Pass to CanvasBoard. */
    const pxToMmPointForCanvas = useCallback((px, py) => {
        return pxToMmPoint(px, py, canvasBaseSize.width || 1, canvasBaseSize.height || 1);
    }, [canvasBaseSize.width, canvasBaseSize.height]);

    const addSection = () => {
        const newId = uid('sec');
        setSections(prev => [...prev, {
            id: newId,
            name: nextNumberedName('Sección ', prev.map(s => s.name)),
            points: [],
            actions: [],
            color: nextSectionColor(prev),
            isVisible: true
        }]);
        setSelectedSectionId(newId);
        setExpandedSections(prev => [...prev, newId]);
    };

    const toggleSectionExpansion = (id) => {
        setExpandedSections(prev => prev.includes(id) ? [] : [id]);
    };

    const toggleSectionVisibility = (id) => {
        if (isRunning) {
            stopPlayback();
        }
        setSections(prev => prev.map(s => s.id === id ? { ...s, isVisible: !s.isVisible } : s));
    };

    // =========================================================================
    // HANDLERS - Tools & Navigation
    // =========================================================================

    const handleRulerToggle = () => {
        setRulerActive(prev => !prev);
        setRulerPoints({ start: null, end: null });
    };

    // Igual que la etiqueta: «100 %» nunca cuenta como ampliado.
    const zoomed = Math.round(zoom * 100) > 100;
    const wasZoomedRef = useRef(false);
    useEffect(() => {
        if (wasZoomedRef.current && !zoomed) setPan({ x: 0, y: 0 });
        wasZoomedRef.current = zoomed;
    }, [zoomed]);

    const handleZoomIn = () => setZoom(z => Math.min(z + ZOOM_LIMITS.step, ZOOM_LIMITS.max));
    const handleZoomOut = () => setZoom(z => Math.max(z - ZOOM_LIMITS.step, ZOOM_LIMITS.min));
    const handleZoomReset = () => { setZoom(1); setPan({ x: 0, y: 0 }); };

    /**
     * Toggle reverse direction for either:
     * 1. The selected waypoint (if one is selected)
     * 2. The global reverseDrawing state (for new points)
     */
    const handleToggleReverse = useCallback(() => {
        if (selectedNode && selectedNode.sectionId && selectedNode.index >= 0) {
            // Toggle the reverse property of the selected waypoint
            if (isRunning) {
                stopPlayback();
            }

            const cw = canvasBaseSize.width || 1;
            const ch = canvasBaseSize.height || 1;

            setSections(prevSections => {
                const modified = prevSections.map(s => {
                    if (s.id !== selectedNode.sectionId) return s;

                    const newPoints = s.points.map((p, i) => {
                        if (i !== selectedNode.index) return p;
                        return { ...p, reverse: !p.reverse };
                    });

                    return { ...s, points: newPoints };
                });

                const modifiedPx = mmToPxSections(modified, cw, ch);
                const result = recalcSectionsFromPointsStable({
                    sections: modifiedPx,
                    initialPose: initialPosePx,
                    unitToPx,
                    pxToUnit
                });
                return pxToMmSections(result, cw, ch);
            });

            console.log('[WROPlaybackPlanner] Toggled reverse for waypoint:', selectedNode);
        } else {
            // No waypoint selected - toggle global reverseDrawing for new points
            setReverseDrawing(prev => !prev);
        }
    }, [selectedNode, isRunning, stopPlayback, initialPosePx, unitToPx, pxToUnit, canvasBaseSize.width, canvasBaseSize.height, setSections]);

    const handleBgUpload = (e) => {
        const file = e.target.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = (evt) => {
            const img = new Image();
            img.onload = () => {
                setPlanBg({ src: evt.target.result });
                setCustomBg(evt.target.result);
                setFieldKey('custom');
            };
            img.src = evt.target.result;
        };
        reader.readAsDataURL(file);
    };

    const handleRobotImageUpload = (e) => {
        const file = e.target.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = (evt) => {
            setRobot(r => ({ ...r, imageSrc: evt.target.result }));
        };
        reader.readAsDataURL(file);
    };

    // =========================================================================
    // HANDLERS - Import/Export
    // =========================================================================

    const exportMission = () => {
        const data = buildMissionData({ fieldKey, grid, robot, initialPose, sections, unit });
        downloadFile(toJson(data), 'application/json', `sidelab_ruta_${new Date().toISOString().slice(0, 10)}.json`);
    };

    /** Ruta de solo movimientos para CodeSim; avisa si no hay nada que enviar. */
    const getCodesimRoute = () => {
        const route = buildCodesimRoute(sections, initialPose);
        if (!route) showDialog({ title: 'No hay ruta', message: 'Dibuja al menos un movimiento en una sección visible.' });
        return route;
    };

    const sendToCodesim = () => {
        const route = getCodesimRoute();
        if (route) window.open(buildCodesimUrl(route, import.meta.env.VITE_CODESIM_URL || CODESIM_URL), '_blank', 'noopener');
    };

    const downloadForCodesim = () => {
        const route = getCodesimRoute();
        if (!route) return;
        const blob = new Blob([JSON.stringify(route, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `codesim_ruta_${new Date().toISOString().slice(0, 10)}.json`;
        a.click();
        URL.revokeObjectURL(url);
    };

    const importMission = (e) => {
        const file = e.target.files[0];
        if (!file) return;

        // Stop playback before import
        if (isRunning) {
            stopPlayback();
        }
        resetPlayback();

        const reader = new FileReader();
        reader.onload = (evt) => {
            try {
                const data = JSON.parse(evt.target.result);
                if (data.fieldKey) setFieldKey(data.fieldKey);
                if (data.grid) setGrid(data.grid);
                if (data.robot) setRobot(data.robot);
                if (data.unit) setUnit(data.unit);
                const cw = canvasBaseSize.width || 800;
                const ch = canvasBaseSize.height || 387;

                const current = getSnapshot();
                let nextPose = current.initialPose;
                if (data.initialPose) {
                    if (data.coordSystem === 'mm') {
                        nextPose = data.initialPose;
                    } else {
                        const mm = pxToMmPoint(data.initialPose.x, data.initialPose.y, cw, ch);
                        nextPose = {
                            ...current.initialPose,
                            x: mm.x,
                            y: mm.y,
                            theta: data.initialPose.theta ?? current.initialPose.theta
                        };
                    }
                }

                let nextSections = current.sections;
                if (data.sections) {
                    let importedSections;
                    if (data.coordSystem === 'mm') {
                        importedSections = data.sections;
                    } else {
                        importedSections = pxToMmSections(data.sections, cw, ch);
                    }
                    // Normalize labels (v1.0.4): ensure all points have id, label, displayName
                    nextSections = normalizeSectionLabels(completeSections(importedSections, nextPose, data.unit || unit));
                }

                // Replace mission state and clear undo/redo (avoid incompatible snapshots)
                replaceMissionState({ sections: nextSections, initialPose: nextPose });
                // Las secciones del archivo traen otros ids: seleccionar la primera,
                // o "▶ Sección" no encontraría ninguna.
                if (data.sections && nextSections.length) {
                    setSelectedSectionId(nextSections[0].id);
                    setExpandedSections([nextSections[0].id]);
                    setSelectedNode(null);
                }
            } catch (err) {
                console.error("Error importando misión", err);
                showDialog({ title: 'Archivo inválido' });
            }
        };
        reader.readAsText(file);
    };

    const handleContextMenu = useCallback((e) => {
        e.preventDefault();
    }, []);

    const toggleUnit = () => {
        const nextUnit = unit === 'cm' ? 'mm' : 'cm';
        const factor = nextUnit === 'mm' ? 10 : 0.1;

        setRobot(r => ({
            ...r,
            width: r.width * factor,
            length: r.length * factor,
            wheelOffset: r.wheelOffset ? r.wheelOffset * factor : r.wheelOffset
        }));
        setGrid(g => ({ ...g, cellSize: g.cellSize * factor }));
        const nextSections = sections.map(s => ({
            ...s,
            actions: s.actions.map(a => a.type === 'move' ? { ...a, distance: a.distance * factor } : a)
        }));
        // Clear history: unit-scaled distances are incompatible with prior snapshots
        replaceMissionState({ sections: nextSections, initialPose });
        setUnit(nextUnit);
    };

    // =========================================================================
    // HANDLERS - Obstacles
    // =========================================================================

    const handleAddObstacle = useCallback(() => {
        const cw = canvasBaseSize.width || 800;
        const ch = canvasBaseSize.height || 387;
        const sizePx = unitToPx(20 * unitsPerCm); // 20cm default size
        const pos = pxToMmPoint(cw / 2, ch / 2, cw, ch);
        const wMm = sizePx * MAT_MM.w / cw;
        const hMm = sizePx * MAT_MM.h / ch;
        const newObstacle = {
            id: uid('obs'),
            x: pos.x,
            y: pos.y,
            w: wMm,
            h: hMm,
            color: '#f97316', // orange-500
            rotation: 0
        };
        setObstacles(prev => [...prev, newObstacle]);
        setSelectedObstacleId(newObstacle.id);
    }, [canvasBaseSize, unitToPx, unitsPerCm, setObstacles]);

    const handleUpdateObstacle = useCallback((id, newProps) => {
        const cw = canvasBaseSize.width || 800;
        const ch = canvasBaseSize.height || 387;
        setObstacles(prev => prev.map(obs => {
            if (obs.id !== id) return obs;
            const updates = { ...newProps };
            if (newProps.x !== undefined && newProps.y !== undefined) {
                const pos = pxToMmPoint(newProps.x, newProps.y, cw, ch);
                updates.x = pos.x;
                updates.y = pos.y;
            }
            if (newProps.w !== undefined) updates.w = newProps.w * MAT_MM.w / cw;
            if (newProps.h !== undefined) updates.h = newProps.h * MAT_MM.h / ch;
            return { ...obs, ...updates };
        }));
    }, [canvasBaseSize.width, canvasBaseSize.height, setObstacles]);

    const handleDeleteObstacle = useCallback(() => {
        if (!selectedObstacleId) return;
        setObstacles(prev => prev.filter(obs => obs.id !== selectedObstacleId));
        setSelectedObstacleId(null);
    }, [selectedObstacleId, setObstacles]);

    const handleSelectObstacle = useCallback((id) => {
        setSelectedObstacleId(id);
        if (id) {
            setSelectedNode(null);
        }
    }, [setSelectedNode]);

    const handleExportObstacles = useCallback(() => {
        downloadFile(toJson(buildObstaclesData(obstacles)), 'application/json', `obstaculos_campo.json`);
    }, [obstacles]);

    const handleImportObstacles = useCallback((e) => {
        const file = e.target.files[0];
        if (!file) return;

        if (isRunning) {
            stopPlayback();
        }

        const reader = new FileReader();
        reader.onload = (evt) => {
            try {
                const data = JSON.parse(evt.target.result);
                // Validation
                if (!data.obstacles || !Array.isArray(data.obstacles)) {
                    showDialog({ title: 'Archivo inválido: No se encontró la lista de obstáculos.' });
                    return;
                }

                if (data.coordSystem === 'mm') {
                    setObstacles(data.obstacles);
                } else {
                    const cw = 800;
                    const ch = Math.floor((800 * MAT_MM.h) / MAT_MM.w);
                    const obstaclesMm = data.obstacles.map(obs => {
                        const pos = pxToMmPoint(obs.x, obs.y, cw, ch);
                        return {
                            ...obs,
                            x: pos.x,
                            y: pos.y,
                            w: obs.w * MAT_MM.w / cw,
                            h: obs.h * MAT_MM.h / ch
                        };
                    });
                    setObstacles(obstaclesMm);
                }

                // Select nothing
                setSelectedObstacleId(null);
            } catch (err) {
                console.error("Error importando obstáculos", err);
                showDialog({ title: 'Error al leer el archivo JSON.' });
            }
        };
        reader.readAsText(file);

        // Reset input
        e.target.value = null;
    }, [isRunning, stopPlayback, setObstacles]);

    // =========================================================================
    // HANDLERS - Missions
    // =========================================================================

    const handleAddMission = useCallback(() => {
        const cw = canvasBaseSize.width || 800;
        const ch = canvasBaseSize.height || 387;
        const sizePx = unitToPx(4 * unitsPerCm); // 4cm default size
        const pos = pxToMmPoint(cw / 2, ch / 2, cw, ch);
        const sizeMm = sizePx * MAT_MM.w / cw;
        const colors = ['#22c55e', '#3b82f6', '#a855f7', '#ec4899', '#f59e0b', '#14b8a6'];
        const colorIndex = Math.floor(Math.random() * colors.length);
        const newMission = {
            id: uid('mission'),
            x: pos.x,
            y: pos.y,
            size: sizeMm,
            color: colors[colorIndex],
            shape: 'circle',
            label: nextNumberedName('M', missions.map(m => m.label)),
            rotation: 0,
            opacity: 0.7
        };
        setMissions(prev => [...prev, newMission]);
        setSelectedMissionId(newMission.id);
        // Deselect obstacle when adding mission
        setSelectedObstacleId(null);
    }, [canvasBaseSize, unitToPx, unitsPerCm, missions, setMissions]);

    const handleUpdateMission = useCallback((id, newProps) => {
        const cw = canvasBaseSize.width || 800;
        const ch = canvasBaseSize.height || 387;
        setMissions(prev => prev.map(m => {
            if (m.id !== id) return m;
            const updates = { ...newProps };
            if (newProps.x !== undefined && newProps.y !== undefined) {
                const pos = pxToMmPoint(newProps.x, newProps.y, cw, ch);
                updates.x = pos.x;
                updates.y = pos.y;
            }
            if (newProps.size !== undefined) updates.size = newProps.size * MAT_MM.w / cw;
            return { ...m, ...updates };
        }));
    }, [canvasBaseSize.width, canvasBaseSize.height, setMissions]);

    const handleDeleteMission = useCallback(() => {
        if (!selectedMissionId) return;
        setMissions(prev => prev.filter(m => m.id !== selectedMissionId));
        setSelectedMissionId(null);
    }, [selectedMissionId, setMissions]);

    const handleSelectMission = useCallback((id) => {
        setSelectedMissionId(id);
        if (id) {
            setSelectedNode(null);
            setSelectedObstacleId(null);
        }
    }, [setSelectedNode]);

    const handleExportMissions = useCallback(() => {
        downloadFile(toJson(buildMissionsData(missions)), 'application/json', `misiones_campo.json`);
    }, [missions]);

    const handleImportMissions = useCallback((e) => {
        const file = e.target.files[0];
        if (!file) return;

        const reader = new FileReader();
        reader.onload = (evt) => {
            try {
                const data = JSON.parse(evt.target.result);
                if (!data.missions || !Array.isArray(data.missions)) {
                    showDialog({ title: 'Archivo inválido: No se encontró la lista de misiones.' });
                    return;
                }

                const missionsToNormalize = data.coordSystem === 'mm'
                    ? data.missions
                    : (() => {
                        const cw = 800;
                        const ch = Math.floor((800 * MAT_MM.h) / MAT_MM.w);
                        return data.missions.map(m => {
                            const pos = pxToMmPoint(m.x, m.y, cw, ch);
                            return {
                                ...m,
                                x: pos.x,
                                y: pos.y,
                                size: typeof m.size === 'number' && m.size > 0 ? m.size * MAT_MM.w / cw : 40
                            };
                        });
                    })();

                // Validate and normalize each mission
                const normalizedMissions = missionsToNormalize.map((m, index) => {
                    // Validate required fields
                    if (typeof m.x !== 'number' || typeof m.y !== 'number') {
                        console.warn(`Mission ${index} missing position, using default`);
                        return null;
                    }

                    // Create normalized mission with defaults for missing fields
                    return {
                        id: m.id || uid('mission'),
                        x: m.x,
                        y: m.y,
                        size: typeof m.size === 'number' && m.size > 0 ? m.size : 40,
                        color: m.color || '#22c55e',
                        shape: ['circle', 'square', 'triangle', 'star', 'flag'].includes(m.shape) ? m.shape : 'circle',
                        label: m.label || '',
                        rotation: typeof m.rotation === 'number' ? m.rotation : 0,
                        opacity: typeof m.opacity === 'number' ? Math.max(0, Math.min(1, m.opacity)) : 0.7
                    };
                }).filter(m => m !== null); // Remove invalid missions

                if (normalizedMissions.length === 0) {
                    showDialog({ title: 'No se pudieron importar misiones válidas.' });
                    return;
                }

                setMissions(normalizedMissions);
                setSelectedMissionId(null);

                console.log(`Importadas ${normalizedMissions.length} misiones de ${data.missions.length} en el archivo`);
            } catch (err) {
                console.error("Error importando misiones", err);
                showDialog({ title: 'Error al leer el archivo JSON.' });
            }
        };
        reader.readAsText(file);
        e.target.value = null;
    }, [setMissions]);

    const selectedPoint = selectedNode
        ? sections.find(sec => sec.id === selectedNode.sectionId)?.points[selectedNode.index]
        : null;
    const activeReverse = selectedPoint ? Boolean(selectedPoint.reverse) : reverseDrawing;

    // =========================================================================
    // PLANIFICACIONES GUARDADAS
    // =========================================================================
    const planContent = useMemo(
        () => ({ fieldKey, grid, robot, initialPose, sections, unit, obstacles, missions, bgOpacity, bgImage: customBg }),
        [fieldKey, grid, robot, initialPose, sections, unit, obstacles, missions, bgOpacity, customBg]
    );

    /** Reemplaza lo que hay en pantalla por el contenido de una planificación. */
    const applyPlanContent = (next) => {
        resetPlayback();
        const nextSections = next.sections?.length
            ? completeSections(next.sections, next.initialPose, next.unit)
            : emptySections();
        setFieldKey(next.fieldKey);
        setGrid(next.grid);
        setRobot(next.robot);
        setUnit(next.unit);
        setBgOpacity(next.bgOpacity);
        setCustomBg(next.bgImage);
        if (next.fieldKey === 'custom') setBgImage(null);
        setPlanBg(next.fieldKey === 'custom' && next.bgImage ? { src: next.bgImage } : null);
        replaceMissionState({ sections: nextSections, initialPose: next.initialPose, obstacles: next.obstacles, missions: next.missions });
        setSelectedSectionId(nextSections[0].id);
        setExpandedSections([nextSections[0].id]);
        setSelectedNode(null);
        setSelectedObstacleId(null);
        setSelectedMissionId(null);
        setReverseDrawing(false);
        setIsSettingOrigin(false);
        setRulerActive(false);
        setRulerPoints({ start: null, end: null });
        setZoom(1);
        setPan({ x: 0, y: 0 });
    };

    const library = usePlanLibrary({ content: planContent, applyContent: applyPlanContent });
    const libraryReady = library.phase === 'ready';

    // El selector de robot se muestra al estrenar una planificación, no al reabrirla.
    useEffect(() => {
        if (library.phase === 'unavailable' || (library.phase === 'ready' && library.isFirstPlan)) {
            setShowRobotModal(true);
        }
    }, [library.phase, library.isFirstPlan]);

    /** Mismo tapete, robot, unidad y salida que ahora, sin ruta ni objetos. */
    const blankContent = () => ({ ...planContent, sections: emptySections(), obstacles: [], missions: [] });

    const warn = (title, message) => showDialog({ title, message });

    const report = (result) => {
        if (result === 'locked') return warn('Abierta en otra pestaña', 'Ciérrala allí para poder usarla aquí.');
        if (result === 'unsaved') return warn('No se pudo guardar', 'La planificación actual sigue abierta. Expórtala desde Archivo para no perderla.');
        return null;
    };

    /** Evita que un fallo del almacenamiento pase sin avisar. */
    const safely = (action) => async (...args) => {
        try {
            await action(...args);
        } catch (err) {
            console.error('Error en las planificaciones', err);
            warn('No se pudo completar', 'El navegador no permitió guardar. Puede que no quede espacio.');
        }
    };

    const openPlans = () => {
        stopPlayback();
        library.flush();
        library.refresh().catch(() => {});
        setShowPlans(true);
    };

    const openPlan = safely(async (id) => {
        const result = await library.open(id);
        if (result === 'ok') setShowPlans(false);
        else await report(result);
    });

    const newPlan = safely(async () => {
        const result = await library.create(blankContent());
        if (result !== 'ok') return report(result);
        setShowPlans(false);
        setShowRobotModal(true);
        return null;
    });

    const renamePlan = safely(async (plan) => {
        const name = await showDialog({ title: 'Renombrar planificación', input: plan.name, confirmLabel: 'Guardar', cancelLabel: 'Cancelar' });
        if (name && name.trim()) await report(await library.rename(plan.id, name));
    });

    const duplicatePlan = safely((id) => library.duplicate(id));

    const exportPlan = safely(async (id) => {
        const plan = await library.get(id);
        downloadFile(toJson(buildMissionData(plan.content)), 'application/json', `${safeFileName(plan.name)}.json`);
    });

    const deletePlan = safely(async (plan) => {
        const ok = await showDialog({ title: `¿Borrar «${plan.name}»?`, message: 'No se puede deshacer.', confirmLabel: 'Borrar', cancelLabel: 'Cancelar', danger: true });
        if (ok) await report(await library.remove(plan.id, blankContent));
    });

    const backupPlans = safely(async () => {
        const bytes = await library.exportBackup();
        downloadFile(bytes, 'application/zip', `sidelab-planificaciones-${new Date().toISOString().slice(0, 10)}.zip`);
    });

    // Última versión de importMission, para llamarla después de cambiar de planificación.
    const importMissionRef = useRef(importMission);
    importMissionRef.current = importMission;

    /**
     * Carga un archivo de ruta sin pisar la planificación guardada: si ya tiene ruta,
     * crea otra (partiendo de `base`) y el archivo se aplica sobre ella como siempre.
     */
    const importRouteFile = safely(async (file, base) => {
        let data = null;
        try {
            data = JSON.parse(await file.text());
        } catch {
            // importMission muestra el aviso de archivo inválido
        }
        if (data && isMissionFile(data) && !hasValidSections(data)) {
            // Se rechaza antes de crear nada ni tocar la planificación abierta.
            await warn('Archivo inválido');
            return;
        }
        if (data && isMissionFile(data) && (base || hasRoute(planContent))) {
            const name = file.name.replace(/\.json$/i, '');
            const result = await library.create(base ?? { ...planContent, sections: emptySections() }, name);
            if (result !== 'ok') {
                await report(result);
                return;
            }
            await new Promise(resolve => setTimeout(resolve, 50));
        }
        setShowPlans(false);
        importMissionRef.current({ target: { files: [file] } });
    });

    const handleImportRoute = (e) => {
        const file = e.target.files[0];
        if (!file) return;
        if (libraryReady) importRouteFile(file);
        else importMission(e);
    };

    const importIntoLibrary = safely(async (file) => {
        if (/\.zip$/i.test(file.name)) {
            let result;
            try {
                result = await library.importBackup(new Uint8Array(await file.arrayBuffer()));
            } catch (err) {
                console.error('Respaldo no válido', err);
                await warn('No se pudo leer el respaldo', 'El archivo no es un ZIP válido o no queda espacio.');
                return;
            }
            const { added, skipped } = result;
            await warn(
                added ? `Planificaciones añadidas: ${added}` : 'No había planificaciones en ese ZIP',
                skipped ? `No se pudieron leer: ${skipped}.` : ''
            );
            return;
        }
        let data = null;
        try {
            data = JSON.parse(await file.text());
        } catch {
            // se avisa abajo
        }
        if (!isMissionFile(data)) {
            await warn('Ese archivo no es una ruta', 'Los obstáculos y las marcas se importan desde Archivo.');
            return;
        }
        await importRouteFile(file, blankContent());
    });

    /** Volver a la web de Sidewit, avisando si hay una ruta que se perdería. */
    const handleBackToSidewit = async () => {
        const saved = libraryReady && await library.flush();
        if (!saved && hasRoute(planContent)) {
            const leave = await showDialog({ title: '¿Volver a Sidewit?', message: 'La ruta no está guardada. Guárdala en Archivo si la quieres conservar.', confirmLabel: 'Salir', cancelLabel: 'Seguir aquí' });
            if (!leave) return;
        }
        window.location.assign('/');
    };

    // Celular: vertical y acostado tienen su propia disposición (MobileBars.jsx)
    const layout = useLayout();
    const isMobile = layout !== 'desktop';
    const isLandscape = layout === 'landscape';

    // En celular no hay tecla Supr: botón para borrar lo seleccionado, en el lado opuesto del tapete.
    const selectedObstacle = obstaclesPx.find(o => o.id === selectedObstacleId);
    const selectedItem = selectedObstacle || missionsPx.find(m => m.id === selectedMissionId);
    const showDeleteItem = isMobile && !isRunning && Boolean(selectedItem);
    const deleteItemOnTop = showDeleteItem && selectedItem.y > canvasBaseSize.height / 2;
    const [sheet, setSheet] = useState(null);
    const movementsCollapsed = layout === 'portrait' ? false : isSectionsPanelCollapsed;
    // Elegir un movimiento corta la reproducción (también la ya terminada): si no, taparía la vista previa.
    const selectPreview = (next) => {
        if (next && playbackPhase !== 'idle') resetPlayback();
        setPreview(next);
    };
    const movePreview = useMemo(
        () => (movementsCollapsed || showPlaybackOverlay
            ? null
            : buildMovePreview(sectionsPx, initialPosePx, preview?.sectionId === selectedSectionId ? preview : null, unitToPx)),
        [movementsCollapsed, showPlaybackOverlay, sectionsPx, initialPosePx, preview, selectedSectionId, unitToPx]
    );

    // La vista se escala y se corre sin cambiar el tamaño interno del lienzo, así la ruta,
    // la regla y la reproducción en curso no se mueven.
    // Computadora: con Movimientos abierto, el tapete entero queda al lado del panel.
    // Celular vertical: «mapa grande» recorta los lados y la barra los recorre.
    const view = { scale: 1, x: 0, panMax: 0 };
    const baseWidth = canvasBaseSize.width;
    if (layout === 'desktop' && sideWidth && baseWidth && (stageWidth - baseWidth) / 2 < sideWidth) {
        view.scale = Math.min(1, (stageWidth - sideWidth) / baseWidth);
        view.x = sideWidth / 2;
    } else if (layout === 'portrait' && baseWidth) {
        view.scale = mapEnlarged ? MAP_ENLARGE : 1;
        view.panMax = Math.max(0, Math.round(baseWidth * view.scale * zoom - stageWidth));
        view.x = view.panMax * (0.5 - mapPan);
    }
    const toggleMapSize = () => {
        setMapEnlarged(v => !v);
        setMapPan(mapEnlarged ? 0.5 : 0);
        handleZoomReset();
    };

    const zoomControls = (
        <ZoomControls zoom={zoom} onZoomIn={handleZoomIn} onZoomOut={handleZoomOut}
            onZoomReset={() => { handleZoomReset(); setMapPan(mapEnlarged ? 0 : 0.5); }}
            enlarged={mapEnlarged} onToggleSize={layout === 'portrait' ? toggleMapSize : undefined} />
    );

    // Celular acostado: el panel va encima del tapete y, si taparía la vista previa, el tapete se corre.
    const [pressing, setPressing] = useState(false);
    const handleStagePress = () => {
        setPressing(true);
        setPreview(null);
        // Tras el clic: hasta entonces el tapete no se mueve y el toque cae donde se ve.
        const release = () => {
            window.removeEventListener('pointerup', release);
            window.removeEventListener('pointercancel', release);
            setTimeout(() => setPressing(false), 0);
        };
        window.addEventListener('pointerup', release);
        window.addEventListener('pointercancel', release);
    };
    const [previewShift, setPreviewShift] = useState({ x: 0, inset: 0 });
    useLayoutEffect(() => {
        if (pressing) return;
        let next = { x: 0, inset: 0 };
        const canvas = containerRef.current?.querySelector('canvas');
        const side = sideRef.current;
        if (movePreview && canvas && side && layout === 'landscape') {
            const rect = canvas.getBoundingClientRect();
            const left = rect.left - previewShift.x;
            const reach = unitToPx(robot.length) + 12;
            const { right: edge, width: sideWidth } = side.getBoundingClientRect();
            // Lo que queda fuera del tapete no se ve igual: no se corre por ello.
            const minX = Math.max(0, Math.min(movePreview.from.x, movePreview.next.x, movePreview.current.x));
            const x = Math.round(Math.min(sideWidth, Math.max(0, edge - (left + (minX - reach) * zoom))));
            next = { x, inset: Math.max(0, Math.round((edge - left - x) / zoom)) };
        }
        if (next.x !== previewShift.x || next.inset !== previewShift.inset) setPreviewShift(next);
    }, [movePreview, layout, zoom, pan, canvasBaseSize.width, robot.length, unitToPx, previewShift, pressing]);

    const transportActive = isRunning || playbackPhase === "paused" || playbackPhase === "finished" || playbackPhase === "scrubbing";
    const hasRouteActions = (routeData.playbackActions?.length || 0) > 0;
    const playHandlers = {
        startMission: handleStartMission,
        startMissionReverse: handleStartMissionReverse,
        startSection: handleStartSection,
        startSectionReverse: handleStartSectionReverse,
    };
    const transportProps = {
        playbackPhase, isPaused, pauseResume,
        onStepPrev: handleStepPrev,
        onStepNext: handleStepNext,
        onReturnToStart: handleReturnToStart,
        canStepPrev: canStepPrev || (playbackPhase === "idle" && hasRouteActions),
        canStepNext: canStepNext || (playbackPhase === "idle" && hasRouteActions),
        scrubberValue: currentWaypointIndex,
        scrubberMax: Math.max(totalWaypoints, routeData.waypoints?.length || 0),
        onScrubberChange: handleSeekToWaypoint,
        scrubberDisabled: !hasRouteActions,
        currentWaypointLabel,
    };

    // =========================================================================
    // RENDER
    // =========================================================================

    return (
        <div className={`sl-app h-screen w-full bg-white flex flex-col overflow-hidden${isMobile ? ` sl-app--mobile sl-app--${layout}` : ''}`}>
            {isLandscape ? null : isMobile ? (
                <MobileHeader
                    onBack={handleBackToSidewit}
                    planName={library.currentName}
                    saveState={library.saveState}
                    onOpenPlans={libraryReady ? openPlans : null}
                    storageUnavailable={library.phase === 'unavailable'}
                    canUndo={canUndo} canRedo={canRedo} onUndo={handleUndo} onRedo={handleRedo} onMore={() => setSheet('more')}
                />
            ) : (
                <TopBar
                    onBackToSidewit={handleBackToSidewit}
                    planName={library.currentName}
                    saveState={library.saveState}
                    onOpenPlans={libraryReady ? openPlans : null}
                    storageUnavailable={library.phase === 'unavailable'}
                    setShowOptions={setShowOptions}
                    onOpenShortcuts={() => setShowShortcuts(true)}
                    onToggleManual={() => setShowManual(v => !v)}
                    onOpenTutorial={openTutorial}
                    onExportRoute={exportMission}
                    onImportRoute={handleImportRoute}
                    onSendToCodesim={sendToCodesim}
                    onDownloadForCodesim={downloadForCodesim}
                    onExportObstacles={handleExportObstacles}
                    onImportObstacles={handleImportObstacles}
                    onExportMissions={handleExportMissions}
                    onImportMissions={handleImportMissions}
                />
            )}

            {/* Main Content Area */}
            <div className="sl-body">

                {/* Center Panel - CANVAS */}
                <main className="sl-main flex-1 relative overflow-hidden flex flex-col min-w-0 min-h-0">
                    <div className="sl-mat relative flex-1 min-h-0 flex flex-col">
                    <div
                        ref={containerRef}
                        onPointerDownCapture={handleStagePress}
                        data-tour="mapa"
                        data-enlarged={layout === 'portrait' && mapEnlarged ? '' : undefined}
                        className="sl-stage relative w-full flex-1 min-h-0 overflow-hidden flex flex-col items-center justify-center"
                    >
                        <div className="absolute inset-0 z-0 flex items-center justify-center" style={{ left: previewShift.x + view.x, right: -(previewShift.x + view.x) }}>
                            <CanvasBoard
                            fieldKey={fieldKey}
                            bgImage={bgImage}
                            bgOpacity={bgOpacity}
                            grid={grid}
                            unit={unit}
                            robot={robot}
                            robotImgObj={robotImgObj}
                            sections={sectionsPx}
                            setSections={setSections}
                            beginTransaction={beginTransaction}
                            commitTransaction={commitTransaction}
                            cancelTransaction={cancelTransaction}
                            pxToMmPointForCanvas={pxToMmPointForCanvas}
                            recalcSectionsAndConvertToMm={recalcSectionsAndConvertToMm}
                            blocksRouteChange={blocksRouteChange}
                            selectedSectionId={selectedSectionId}
                            setSelectedSectionId={setSelectedSectionId}
                            initialPose={initialPosePx}
                            setInitialPose={setInitialPoseFromPx}
                            playPose={playPose}
                            displayPose={displayPose}
                            isRunning={isRunning}
                            showPlaybackOverlay={showPlaybackOverlay}
                            playbackPhase={playbackPhase}
                            currentWaypointIndex={currentWaypointIndex}
                            totalWaypoints={totalWaypoints}
                            drawMode={drawMode}
                            setDrawMode={setDrawMode}
                            rulerActive={rulerActive}
                            rulerPoints={rulerPoints}
                            setRulerPoints={setRulerPoints}
                            snapGrid={snapGrid}
                            snap45={snap45}
                            setSnap45={setSnap45}
                            referenceMode={referenceMode}
                            setReferenceMode={setReferenceMode}
                            reverseDrawing={reverseDrawing}
                            setReverseDrawing={setReverseDrawing}
                            zoom={zoom * view.scale}
                            canvasBaseSize={canvasBaseSize}
                            setCanvasBaseSize={setCanvasBaseSize}
                            ghost={ghost}
                            setGhost={setGhost}
                            dragging={dragging}
                            setDragging={setDragging}
                            hoverNode={hoverNode}
                            // Obstacles
                            obstacles={obstaclesPx}
                            onUpdateObstacle={handleUpdateObstacle}
                            selectedObstacleId={selectedObstacleId}
                            onSelectObstacle={handleSelectObstacle}
                            onDeleteObstacle={handleDeleteObstacle}
                            collisionPadding={collisionPadding}
                            preventCollisions={preventCollisions}

                            // Missions
                            missions={missionsPx}
                            onUpdateMission={handleUpdateMission}
                            selectedMissionId={selectedMissionId}
                            onSelectMission={handleSelectMission}
                            onDeleteMission={handleDeleteMission}

                            // Other props
                            setHoverNode={setHoverNode}
                            draggingStart={draggingStart}
                            setDraggingStart={setDraggingStart}
                            cursorGuide={cursorGuide}
                            setCursorGuide={setCursorGuide}
                            cursorGuideColor={cursorGuideColor}
                            cursorGuideLineWidth={cursorGuideLineWidth}
                            cursorGuideAlpha={cursorGuideAlpha}
                            drawSessionRef={drawSessionRef}
                            rightEraseTimerRef={rightEraseTimerRef}
                            rightPressActiveRef={rightPressActiveRef}
                            actionCursorRef={actionCursorRef}
                            unitToPx={unitToPx}
                            pxToUnit={pxToUnit}
                            computePoseUpToSection={(_, __, sectionId, unitToPx) =>
                                computePoseUpToSection(sectionsPx, initialPosePx, sectionId, unitToPx)
                            }
                            handleContextMenu={handleContextMenu}
                            removeLastPointFromCurrentSection={removeLastPointFromCurrentSection}
                            setGrid={setGrid}
                            isSettingOrigin={isSettingOrigin}
                            setIsSettingOrigin={setIsSettingOrigin}
                            addSection={addSection}
                            ghostRobotOpacity={ghostRobotOpacity}
                            ghostOpacityOverride={ghostOpacityOverride}
                            setGhostOpacityOverride={setGhostOpacityOverride}
                            robotImageRotation={robotImageRotation}
                            setZoom={setZoom}
                            pan={pan}
                            setPan={setPan}
                            canPan={zoomed}
                            // Pass calculated path segments for optional overlay rendering
                            calculatedPathSegments={routeData.pathSegments}
                            // Selected node for editing
                            selectedNode={selectedNode}
                            setSelectedNode={setSelectedNode}
                            // Toggle reverse handler (respects selectedNode)
                            onToggleReverse={handleToggleReverse}
                            movePreview={movePreview}
                            previewInsetLeft={previewShift.inset}
                        />
                    </div>
                        {drawMode && !pressing && !rulerActive && !isSettingOrigin && !showPlaybackOverlay && !sectionsHaveRoute(sections) && (
                            <p className={`sl-hint${initialPosePx.y < canvasBaseSize.height * 0.22 ? ' sl-hint--bottom' : ''}`}>
                                {drawHintText(layout, activeReverse)}
                            </p>
                        )}
                        {layout !== 'portrait' && zoomControls}
                        {showDeleteItem && (
                            <button type="button" className={`sl-btn sl-btn--dangertext sl-m-delete${deleteItemOnTop ? ' sl-m-delete--top' : ''}`} onClick={selectedObstacle ? handleDeleteObstacle : handleDeleteMission}>
                                {selectedObstacle ? 'Borrar obstáculo' : 'Borrar marca'}
                            </button>
                        )}
                    </div>
                    {/* En celular vertical van debajo del tapete para no taparlo */}
                    {layout === 'portrait' && (
                        <div className="sl-m-mapbar">
                            {view.panMax > 0
                                ? <input type="range" min="0" max="1" step="0.01" value={mapPan} onChange={e => setMapPan(Number(e.target.value))} aria-label="Mover el mapa a los lados" />
                                : <span className="sl-spacer" />}
                            {zoomControls}
                        </div>
                    )}
                {/* Left Panel - SECTIONS */}
                <aside ref={sideRef} data-tour="movimientos" className={`sl-side${movementsCollapsed ? ' sl-side--hidden' : ''}`}>
                    <SectionsPanel
                        sections={sections}
                        setSections={setSections}
                        selectedSectionId={selectedSectionId}
                        setSelectedSectionId={setSelectedSectionId}
                        addSection={addSection}
                        updateSectionActions={updateSectionActions}
                        isCollapsed={movementsCollapsed}
                        setIsCollapsed={setIsSectionsPanelCollapsed}
                        expandedSections={expandedSections}
                        toggleSectionExpansion={toggleSectionExpansion}
                        toggleSectionVisibility={toggleSectionVisibility}
                        unit={unit}
                        beginTransaction={beginTransaction}
                        commitTransaction={commitTransaction}
                        preview={preview}
                        setPreview={selectPreview}
                    />
                </aside>
                    </div>
                    {!isMobile && (
                    <>
                    <DrawToolbar
                        movementsOpen={!isSectionsPanelCollapsed}
                        movementsCount={sections.reduce((total, sec) => total + (sec.actions?.length || 0), 0)}
                        onToggleMovements={() => setIsSectionsPanelCollapsed(v => !v)}
                        drawMode={drawMode}
                        setDrawMode={setDrawMode}
                        reverse={activeReverse}
                        onToggleReverse={handleToggleReverse}
                        referenceMode={referenceMode}
                        onReferenceModeChange={setReferenceMode}
                        snap45={snap45}
                        setSnap45={setSnap45}
                        canUndo={canUndo}
                        canRedo={canRedo}
                        onUndo={handleUndo}
                        onRedo={handleRedo}
                        onAddObstacle={handleAddObstacle}
                        onAddMission={handleAddMission}
                    />
                    <BottomBar
                        startMission={handleStartMission}
                        startMissionReverse={handleStartMissionReverse}
                        startSection={handleStartSection}
                        startSectionReverse={handleStartSectionReverse}
                        rulerActive={rulerActive}
                        onToggleRuler={handleRulerToggle}
                        isRunning={isRunning}
                        isPaused={isPaused}
                        playbackPhase={playbackPhase}
                        pauseResume={pauseResume}
                        onStepPrev={handleStepPrev}
                        onStepNext={handleStepNext}
                        onReturnToStart={handleReturnToStart}
                        canStepPrev={canStepPrev || (playbackPhase === "idle" && routeData.playbackActions.length > 0)}
                        canStepNext={canStepNext || (playbackPhase === "idle" && routeData.playbackActions.length > 0)}
                        canReturnToStart={canReturnToStart}
                        scrubberValue={currentWaypointIndex}
                        scrubberMax={Math.max(totalWaypoints, routeData.waypoints?.length || 0)}
                        onScrubberChange={handleSeekToWaypoint}
                        scrubberDisabled={(routeData.playbackActions?.length || 0) === 0}
                        currentWaypointLabel={currentWaypointLabel}
                        playbackSpeed={playbackSpeed}
                        setPlaybackSpeed={setPlaybackSpeed}
                    />
                    </>
                    )}
                </main>

                {/* Right Panel - WAYPOINTS INSTRUCTIONS (oculto: SHOW_INSTRUCTIONS_PANEL) */}
                {SHOW_INSTRUCTIONS_PANEL && (
                <aside style={{ 
                    width: isWaypointsPanelCollapsed ? 48 : 320, 
                    flexShrink: 0, 
                    display: 'flex', 
                    flexDirection: 'column', 
                    height: '100%', 
                    overflow: 'hidden',
                    transition: 'width 0.2s ease'
                }}>
                    <WaypointsPanel
                        waypoints={routeData.waypoints}
                        instructions={routeData.instructions}
                        onDeleteSection={handleDeleteSection}
                        unit={unit}
                        isCollapsed={isWaypointsPanelCollapsed}
                        setIsCollapsed={setIsWaypointsPanelCollapsed}
                    />
                </aside>
                )}
            </div>

            {isMobile && (
                <>
                    <MobileTools
                        landscape={isLandscape}
                        saveWarning={library.phase === 'unavailable' || library.saveState === 'error'}
                        onBack={handleBackToSidewit}
                        drawMode={drawMode}
                        setDrawMode={setDrawMode}
                        reverse={activeReverse}
                        onToggleReverse={handleToggleReverse}
                        snap45={snap45}
                        setSnap45={setSnap45}
                    />
                    <MobileFooter
                        landscape={isLandscape}
                        transportActive={transportActive}
                        transport={transportProps}
                        play={playHandlers}
                        movementsOpen={!isSectionsPanelCollapsed}
                        onToggleMovements={() => setIsSectionsPanelCollapsed(v => !v)}
                        canUndo={canUndo}
                        onUndo={handleUndo}
                        onAdd={() => setSheet('add')}
                        onMore={() => setSheet('more')}
                    />
                    <MobileSheets
                        sheet={sheet}
                        onOpenPlans={libraryReady ? openPlans : null}
                        onClose={() => setSheet(null)}
                        landscape={isLandscape}
                        onAddObstacle={handleAddObstacle}
                        onAddMission={handleAddMission}
                        referenceMode={referenceMode}
                        onReferenceModeChange={setReferenceMode}
                        rulerActive={rulerActive}
                        onToggleRuler={handleRulerToggle}
                        playbackSpeed={playbackSpeed}
                        setPlaybackSpeed={setPlaybackSpeed}
                        canRedo={canRedo}
                        onRedo={handleRedo}
                        startSection={handleStartSection}
                        startSectionReverse={handleStartSectionReverse}
                        onExportRoute={exportMission}
                        onImportRoute={handleImportRoute}
                        onSendToCodesim={sendToCodesim}
                        onDownloadForCodesim={downloadForCodesim}
                        onExportObstacles={handleExportObstacles}
                        onImportObstacles={handleImportObstacles}
                        onExportMissions={handleExportMissions}
                        onImportMissions={handleImportMissions}
                        onOpenOptions={() => setShowOptions(true)}
                        onOpenManual={() => setShowManual(true)}
                        onOpenShortcuts={() => setShowShortcuts(true)}
                        onOpenTutorial={openTutorial}
                    />
                </>
            )}

            <OptionsPanel
                showOptions={showOptions}
                setShowOptions={setShowOptions}
                fieldKey={fieldKey}
                setFieldKey={setFieldKey}
                bgOpacity={bgOpacity}
                setBgOpacity={setBgOpacity}
                grid={grid}
                setGrid={setGrid}
                robot={robot}
                setRobot={setRobot}
                preventCollisions={preventCollisions}
                setPreventCollisions={setPreventCollisions}
                collisionPadding={collisionPadding}
                setCollisionPadding={setCollisionPadding}
                initialPose={initialPose}
                setInitialPose={handleInitialPoseChange}
                handleBgUpload={handleBgUpload}
                handleRobotImageUpload={handleRobotImageUpload}
                setIsSettingOrigin={setIsSettingOrigin}
                unit={unit}
                onToggleUnit={toggleUnit}
                cursorGuideColor={cursorGuideColor}
                cursorGuideLineWidth={cursorGuideLineWidth}
                cursorGuideAlpha={cursorGuideAlpha}
                onChangeCursorLines={changeCursorLines}
                onResetLines={resetLines}
                ghostRobotOpacity={ghostRobotOpacity}
                setGhostRobotOpacity={setGhostRobotOpacity}
                robotImageRotation={robotImageRotation}
                setRobotImageRotation={setRobotImageRotation}
                autoPauseAtWaypoints={autoPauseAtWaypoints}
                setAutoPauseAtWaypoints={setAutoPauseAtWaypoints}
                selectedWaypointPauseOnArrival={selectedWaypointPauseOnArrival}
                onToggleSelectedWaypointPause={handleTogglePauseOnSelectedWaypoint}
                hasSelectedWaypoint={Boolean(selectedNode)}
                fontScale={fontScale}
                onFontScaleChange={handleFontScaleChange}
                beginTransaction={beginTransaction}
                commitTransaction={commitTransaction}
            />

            {/* Robot Size Configuration Modal */}
            <RobotSizeModal
                isOpen={showRobotModal}
                robotConfig={{
                    length: robot.length,
                    width: robot.width,
                    wheelOffset: robot.wheelOffset,
                    headingDeg: initialPose.theta * RAD2DEG,
                    color: robot.color
                }}
                onSave={(config) => {
                    const initialTheta = config.headingDeg * DEG2RAD;
                    setRobot(r => ({
                        ...r,
                        length: config.length,
                        width: config.width,
                        wheelOffset: config.wheelOffset,
                        color: config.color || r.color
                    }));
                    handleInitialPoseChange(pose => ({ ...pose, theta: initialTheta }));
                    saveRobotConfig({ ...config, initialTheta, color: config.color });
                    setShowRobotModal(false);
                }}
                unit={unit}
            />

            <ManualPanel isOpen={showManual} onClose={closeManual} />

            {/* Espera a que se cierren las ventanas de inicio */}
            {showTutorial && !showRobotModal && !showPlans && library.phase !== 'loading' && (
                <Tutorial layout={layout} onClose={closeTutorial} />
            )}

            {showPlans && (
                <PlanGallery
                    plans={library.plans}
                    currentId={library.currentId}
                    lastBackup={library.lastBackup}
                    onClose={() => setShowPlans(false)}
                    onNew={newPlan}
                    onImport={importIntoLibrary}
                    onBackup={backupPlans}
                    onOpen={openPlan}
                    onRename={renamePlan}
                    onDuplicate={duplicatePlan}
                    onExport={exportPlan}
                    onDelete={deletePlan}
                />
            )}
            {library.phase === 'loading' && <div className="sl-loading">Abriendo…</div>}

            {/* Keyboard Shortcuts Modal */}
            <ShortcutsModal
                isOpen={showShortcuts}
                onClose={closeShortcuts}
            />
        </div>
    );
}
