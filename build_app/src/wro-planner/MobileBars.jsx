import React, { useRef } from "react";
import { IconUndo, IconRedo, IconRuler, IconChevronLeft, IconChevronRight } from "./icons";
import { IconForward, IconBackward, IconDraw, IconEdit, IconAngle, IconCenter, IconTip } from "./RobotIcons";
import Segmented from "./Segmented";
import PlayButtons from "./PlayButtons";
import PlaybackScrubber from "./PlaybackScrubber";
import sidelabLogo from "../assets/sidelab.svg";
import "./mobile.css";

/* Disposición para celular. Usa las mismas funciones que la de escritorio. */

const IconButton = ({ label, onClick, disabled, tour, children }) => (
    <button type="button" data-tour={tour} className="sl-m-icon" onClick={onClick} disabled={disabled} aria-label={label}>{children}</button>
);

/** Botón de columna (celular acostado): dibujo arriba y nombre debajo. */
const Tile = ({ label, icon, active, ...props }) => (
    <button type="button" className={`sl-m-tile${active ? ' sl-m-tile--on' : ''}`} {...props}>
        <span className="sl-m-tile__icon" aria-hidden="true">{icon}</span>{label}
    </button>
);

export const MobileHeader = ({ onBack, planName, saveState, onOpenPlans, storageUnavailable, canUndo, canRedo, onUndo, onRedo, onMore }) => (
    <div className="sl-m-header">
        <button type="button" className="sl-m-back" onClick={onBack} aria-label="Volver a Sidewit">‹ Sidewit</button>
        <img className="sl-logo" src={sidelabLogo} alt="SideLab" width="89" height="24" />
        {onOpenPlans && (
            <button type="button" className="sl-m-plan" onClick={onOpenPlans} aria-label={`Mis planificaciones: ${planName}${saveState === 'error' ? ' (sin guardar)' : ''}`}>
                {saveState === 'error' && <span aria-hidden="true">⚠</span>}
                <span className="sl-m-plan__name">{planName}</span>
                <span aria-hidden="true">▾</span>
            </button>
        )}
        {storageUnavailable && <span className="sl-m-plan sl-m-plan--warn" role="status">⚠ Sin guardado</span>}
        <span className="sl-spacer" />
        <IconButton label="Deshacer" onClick={onUndo} disabled={!canUndo}><IconUndo width={18} height={18} /></IconButton>
        <IconButton label="Rehacer" onClick={onRedo} disabled={!canRedo}><IconRedo width={18} height={18} /></IconButton>
        <IconButton label="Más opciones" tour="mas" onClick={onMore}>⋯</IconButton>
    </div>
);

export const MobileTools = ({ landscape, saveWarning, onBack, drawMode, setDrawMode, reverse, onToggleReverse, snap45, setSnap45 }) => (
    <div className="sl-m-tools" data-tour="trazar">
        {landscape && <button type="button" className="sl-m-exit" onClick={onBack} aria-label="Volver a Sidewit">‹ Sidewit</button>}
        {landscape && saveWarning && <span className="sl-m-plan--warn sl-m-warn" role="status">⚠ Sin guardar</span>}
        <Segmented
            label="Modo"
            vertical={landscape}
            value={drawMode}
            onSelect={setDrawMode}
            options={[{ value: true, label: 'Dibujar', icon: <IconDraw /> }, { value: false, label: 'Editar', icon: <IconEdit /> }]}
        />
        <div className="sl-m-row">
            <button type="button" className="sl-switch sl-m-snap" role="switch" aria-checked={snap45} aria-label="Enderezar giros" onClick={() => setSnap45(v => !v)}>
                <span className="sl-switch__track" /><IconAngle /><span className="sl-m-snap__text">Enderezar giros</span>
            </button>
            <Segmented
                label="Dirección"
                vertical={landscape}
                value={reverse}
                onSelect={onToggleReverse}
                options={[{ value: false, label: 'Adelante', icon: <IconForward /> }, { value: true, label: 'Atrás', icon: <IconBackward /> }]}
            />
        </div>
    </div>
);

/** ‹ II › ■ y la barra de puntos. Solo aparece mientras se reproduce. */
const Transport = ({ playbackPhase, isPaused, pauseResume, onStepPrev, onStepNext, onReturnToStart, canStepPrev, canStepNext, scrubberValue, scrubberMax, onScrubberChange, scrubberDisabled, currentWaypointLabel }) => (
    <div className="sl-m-transport" role="group" aria-label="Reproducción">
        <IconButton label="Punto anterior" onClick={onStepPrev} disabled={!canStepPrev}><IconChevronLeft style={{ width: 18, height: 18 }} /></IconButton>
        <IconButton label="Pausar o reanudar" onClick={pauseResume}>{isPaused || playbackPhase === "paused" || playbackPhase === "scrubbing" ? "▶" : "II"}</IconButton>
        <IconButton label="Punto siguiente" onClick={onStepNext} disabled={!canStepNext}><IconChevronRight style={{ width: 18, height: 18 }} /></IconButton>
        <IconButton label="Volver al inicio" onClick={onReturnToStart}>■</IconButton>
        <PlaybackScrubber value={scrubberValue} max={scrubberMax} onChange={onScrubberChange} disabled={scrubberDisabled} currentWaypointLabel={currentWaypointLabel} variant="toolbar" />
    </div>
);

export const MobileFooter = ({ landscape, transportActive, transport, play, movementsOpen, onToggleMovements, canUndo, onUndo, onAdd, onMore }) => {
    if (landscape) {
        return (
            <>
                <div className="sl-m-footer">
                    <div data-tour="reproducir"><PlayButtons {...play} only="mission" /></div>
                    <Tile data-tour="movimientos" label="Pasos" icon="☰" active={movementsOpen} onClick={onToggleMovements} aria-expanded={movementsOpen} />
                    <Tile label="Deshacer" icon="↶" onClick={onUndo} disabled={!canUndo} />
                    <Tile data-tour="anadir" label="Añadir" icon="＋" onClick={onAdd} />
                    <Tile data-tour="mas" label="Más" icon="⋯" onClick={onMore} />
                </div>
                {transportActive && <div className="sl-m-float"><Transport {...transport} /></div>}
            </>
        );
    }
    return (
        <div className="sl-m-footer" data-tour="reproducir">
            {transportActive ? <Transport {...transport} /> : (
                <>
                    <PlayButtons {...play} />
                    <button type="button" data-tour="anadir" className="sl-btn sl-btn--quiet" onClick={onAdd}>＋ Añadir</button>
                </>
            )}
        </div>
    );
};

/** Hojas que suben desde abajo: «Más» y «Añadir». */
export const MobileSheets = ({
    sheet, onClose, landscape,
    onAddObstacle, onAddMission,
    referenceMode, onReferenceModeChange,
    rulerActive, onToggleRuler,
    playbackSpeed, setPlaybackSpeed,
    canRedo, onRedo, startSection, startSectionReverse,
    onExportRoute, onImportRoute,
    onSendToCodesim, onDownloadForCodesim,
    onExportObstacles, onImportObstacles,
    onExportMissions, onImportMissions,
    onOpenOptions, onOpenManual, onOpenShortcuts, onOpenTutorial,
    onOpenPlans
}) => {
    const routeInput = useRef(null);
    const obstacleInput = useRef(null);
    const missionInput = useRef(null);
    const run = (fn) => () => { onClose(); fn(); };
    const item = (label, fn) => <button type="button" className="sl-m-item" onClick={run(fn)}>{label}</button>;
    const fileInput = (ref, onChange) => (
        <input type="file" accept=".json,application/json" ref={ref} style={{ display: 'none' }} onChange={(e) => { onChange(e); e.target.value = ''; }} />
    );

    return (
        <>
            {fileInput(routeInput, onImportRoute)}
            {fileInput(obstacleInput, onImportObstacles)}
            {fileInput(missionInput, onImportMissions)}
            {sheet && (
                <div className="sl-m-veil" onClick={onClose}>
                    <div className="sl-m-sheet" role="dialog" aria-modal="true" aria-label={sheet === 'add' ? 'Añadir al tapete' : 'Más opciones'} onClick={(e) => e.stopPropagation()}>
                        <div className="sl-m-sheet__head">
                            <h2>{sheet === 'add' ? 'Añadir al tapete' : 'Más'}</h2>
                            <IconButton label="Cerrar" onClick={onClose}>✕</IconButton>
                        </div>
                        {sheet === 'add' ? (
                            <>
                                <button type="button" className="sl-add" onClick={run(onAddObstacle)}><span className="sl-add__obstacle" />Obstáculo</button>
                                <button type="button" className="sl-add" onClick={run(onAddMission)}><span className="sl-add__mission" />Marca de misión</button>
                            </>
                        ) : (
                            <>
                                <span className="sl-menu__title">Robot sigue la ruta con</span>
                                <Segmented label="Referencia" value={referenceMode} onSelect={onReferenceModeChange} options={[{ value: 'center', label: 'Centro', icon: <IconCenter /> }, { value: 'tip', label: 'Punta', icon: <IconTip /> }]} />
                                <label className="sl-m-speed">
                                    Velocidad
                                    <input type="range" min="1" max="5" step="0.5" value={playbackSpeed} onChange={e => setPlaybackSpeed(parseFloat(e.target.value))} aria-label="Velocidad" />
                                    <b>{playbackSpeed}x</b>
                                </label>
                                <button type="button" className={`sl-m-item${rulerActive ? ' sl-m-item--on' : ''}`} onClick={run(onToggleRuler)} aria-pressed={rulerActive}>
                                    <IconRuler style={{ width: 18, height: 18 }} />Regla
                                </button>
                                {landscape && (
                                    <>
                                        {item('▶ Sección', startSection)}
                                        {item('◀ Sección hacia atrás', startSectionReverse)}
                                        <button type="button" className="sl-m-item" onClick={run(onRedo)} disabled={!canRedo}>↷ Rehacer</button>
                                    </>
                                )}
                                <span className="sl-menu__title">Archivo</span>
                                {onOpenPlans && item('Mis planificaciones', onOpenPlans)}
                                {item('Guardar ruta', onExportRoute)}
                                {item('Cargar ruta', () => routeInput.current?.click())}
                                {item('Enviar a CodeSim', onSendToCodesim)}
                                {item('Descargar para CodeSim', onDownloadForCodesim)}
                                {item('Exportar obstáculos', onExportObstacles)}
                                {item('Importar obstáculos', () => obstacleInput.current?.click())}
                                {item('Exportar marcas', onExportMissions)}
                                {item('Importar marcas', () => missionInput.current?.click())}
                                <span className="sl-menu__title">Ajustes y ayuda</span>
                                {item('⚙ Opciones', onOpenOptions)}
                                {item('Ver tutorial', onOpenTutorial)}
                                {item('Manual de uso', onOpenManual)}
                                {item('Atajos de teclado', onOpenShortcuts)}
                                <a className="sl-m-item" href="https://github.com/xhuderlanz" target="_blank" rel="noopener noreferrer">GitHub · xhuderlanz</a>
                            </>
                        )}
                    </div>
                </div>
            )}
        </>
    );
};
