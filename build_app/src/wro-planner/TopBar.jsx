import React, { useState, useRef, useCallback, useEffect } from "react";
import { IconDownload, IconUpload, IconGithub, IconUndo, IconRedo } from "./icons";
import "./TopBar.css";

/** Desplegable simple: se cierra con Esc, al pulsar fuera o al elegir una opción. */
const Menu = ({ label, ariaLabel, align = "right", children }) => {
    const [open, setOpen] = useState(false);
    const close = useCallback(() => setOpen(false), []);

    useEffect(() => {
        if (!open) return undefined;
        const onKeyDown = (e) => e.key === "Escape" && close();
        window.addEventListener("keydown", onKeyDown);
        return () => window.removeEventListener("keydown", onKeyDown);
    }, [open, close]);

    return (
        <div className="sl-menu">
            <button type="button" className={ariaLabel ? "sl-btn sl-btn--plain" : "sl-btn"} onClick={() => setOpen(o => !o)} aria-expanded={open} aria-label={ariaLabel}>
                {label}
            </button>
            {open && (
                <>
                    <div className="sl-backdrop" onClick={close} />
                    <div className={`sl-menu__list sl-menu__list--${align}`} onClick={close}>{children}</div>
                </>
            )}
        </div>
    );
};

const TopBar = ({
    startMission, startMissionReverse, startSection, startSectionReverse,
    canUndo = false, canRedo = false, onUndo, onRedo,
    setShowOptions, onOpenShortcuts, manualOpen, onToggleManual,
    onExportRoute, onImportRoute,
    onExportObstacles, onImportObstacles,
    onExportMissions, onImportMissions
}) => {
    const routeInputRef = useRef(null);
    const obstacleInputRef = useRef(null);
    const missionInputRef = useRef(null);
    const [quickMenu, setQuickMenu] = useState({ open: false, target: null, anchor: { x: 0, y: 0 } });
    const longPressTimerRef = useRef(null);
    const pointerStateRef = useRef({ pointerId: null, target: null, triggered: false });
    const ignoreClickRef = useRef(false);

    const closeQuickMenu = useCallback(() => setQuickMenu({ open: false, target: null, anchor: { x: 0, y: 0 } }), []);

    useEffect(() => {
        if (!quickMenu.open) return;
        const handleKeyDown = (e) => e.key === 'Escape' && closeQuickMenu();
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [quickMenu.open, closeQuickMenu]);

    const clearLongPressTimer = () => { if (longPressTimerRef.current) { clearTimeout(longPressTimerRef.current); longPressTimerRef.current = null; } };

    const triggerQuickMenu = useCallback((target, el) => {
        const rect = el.getBoundingClientRect();
        setQuickMenu({ open: true, target, anchor: { x: Math.max(8, rect.left + rect.width / 2 - 100), y: rect.bottom + 12 } });
    }, []);

    const handlePointerDown = useCallback((e, target) => {
        if (e.button !== 0) return;
        ignoreClickRef.current = false;
        pointerStateRef.current = { pointerId: e.pointerId, target, triggered: false };
        const el = e.currentTarget;
        el.setPointerCapture(e.pointerId);
        clearLongPressTimer();
        longPressTimerRef.current = setTimeout(() => {
            ignoreClickRef.current = true;
            pointerStateRef.current = { ...pointerStateRef.current, triggered: true };
            triggerQuickMenu(target, el);
            longPressTimerRef.current = null;
        }, 350);
    }, [triggerQuickMenu]);

    const handlePointerUp = useCallback((e, target) => {
        if (pointerStateRef.current.pointerId !== e.pointerId || pointerStateRef.current.target !== target) return;
        e.currentTarget.releasePointerCapture(e.pointerId);
        pointerStateRef.current = { pointerId: null, target: null, triggered: false };
        clearLongPressTimer();
    }, []);

    const handlePointerCancel = useCallback((e) => {
        if (pointerStateRef.current.pointerId !== e.pointerId) return;
        clearLongPressTimer();
        if (e.currentTarget?.hasPointerCapture?.(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
        pointerStateRef.current = { pointerId: null, target: null, triggered: false };
        ignoreClickRef.current = false;
    }, []);

    const handleClick = useCallback((e, fn) => { if (ignoreClickRef.current) { ignoreClickRef.current = false; e.preventDefault(); return; } fn(); }, []);
    const runForward = useCallback((t) => { closeQuickMenu(); t === 'mission' ? startMission() : startSection(); }, [startMission, startSection, closeQuickMenu]);
    const runReverse = useCallback((t) => { closeQuickMenu(); t === 'mission' ? startMissionReverse() : startSectionReverse(); }, [startMissionReverse, startSectionReverse, closeQuickMenu]);

    const playButton = (target, label, start, className) => (
        <button
            type="button"
            className={className}
            onPointerDown={(e) => handlePointerDown(e, target)}
            onPointerUp={(e) => handlePointerUp(e, target)}
            onPointerLeave={handlePointerCancel}
            onClick={(e) => handleClick(e, start)}
            title="Mantén presionado para reproducir en reversa"
        >
            ▶ {label}
        </button>
    );

    const fileInput = (ref, onChange) => (
        <input
            type="file"
            accept=".json,application/json"
            ref={ref}
            style={{ display: 'none' }}
            onChange={(e) => { onChange(e); e.target.value = ''; }}
        />
    );

    const menuItem = (icon, label, onClick) => (
        <button type="button" className="sl-menu__item" onClick={onClick}>{icon}{label}</button>
    );

    return (
        <div className="sl-topbar">
            <Menu label="☰" ariaLabel="Menú" align="left">
                {menuItem(null, "Atajos de teclado", onOpenShortcuts)}
                <a className="sl-menu__item" href="https://github.com/xhuderlanz" target="_blank" rel="noopener noreferrer">
                    <IconGithub />GitHub · xhuderlanz
                </a>
            </Menu>
            <span className="sl-logo">Side<b>Lab</b></span>
            <span className="sl-product">Path Planner</span>

            <div className="sl-group" role="group" aria-label="Ver recorrido">
                <span className="sl-label">Ver<br />recorrido</span>
                {playButton('mission', 'Misión', startMission, "sl-btn sl-btn--primary")}
                {playButton('section', 'Sección', startSection, "sl-btn")}
            </div>

            <span className="sl-spacer" />

            <div className="sl-group">
                <button type="button" className="sl-btn sl-btn--quiet" onClick={() => onUndo?.()} disabled={!canUndo} title="Deshacer (Ctrl+Z)">
                    <IconUndo width={16} height={16} />Deshacer
                </button>
                <button type="button" className="sl-btn sl-btn--quiet" onClick={() => onRedo?.()} disabled={!canRedo} title="Rehacer (Ctrl+Y / Ctrl+Shift+Z)">
                    <IconRedo width={16} height={16} />Rehacer
                </button>
            </div>

            <div className="sl-group">
                <Menu label="Archivo ▾">
                    <span className="sl-menu__title">Ruta</span>
                    {menuItem(<IconDownload width={16} height={16} />, "Guardar ruta", onExportRoute)}
                    {menuItem(<IconUpload width={16} height={16} />, "Cargar ruta", () => routeInputRef.current?.click())}
                    <span className="sl-menu__title">Obstáculos</span>
                    {menuItem(<IconDownload width={16} height={16} />, "Exportar obstáculos", onExportObstacles)}
                    {menuItem(<IconUpload width={16} height={16} />, "Importar obstáculos", () => obstacleInputRef.current?.click())}
                    <span className="sl-menu__title">Marcas de misión</span>
                    {menuItem(<IconDownload width={16} height={16} />, "Exportar marcas", onExportMissions)}
                    {menuItem(<IconUpload width={16} height={16} />, "Importar marcas", () => missionInputRef.current?.click())}
                </Menu>
                {fileInput(routeInputRef, onImportRoute)}
                {fileInput(obstacleInputRef, onImportObstacles)}
                {fileInput(missionInputRef, onImportMissions)}
                <button type="button" className={`sl-btn${manualOpen ? ' sl-btn--primary' : ''}`} onClick={onToggleManual} aria-expanded={manualOpen}>
                    Manual ▾
                </button>
                <button type="button" className="sl-btn" onClick={() => setShowOptions(true)}>
                    ⚙ Opciones
                </button>
            </div>

            {quickMenu.open && (
                <>
                    <div className="sl-backdrop" onClick={closeQuickMenu} />
                    <div className="sl-menu__list" style={{ position: 'fixed', top: quickMenu.anchor.y, left: quickMenu.anchor.x }}>
                        <span className="sl-menu__title">{quickMenu.target === 'mission' ? 'Reproducir Misión' : 'Reproducir Sección'}</span>
                        {menuItem(null, "▶ Adelante", () => runForward(quickMenu.target))}
                        {menuItem(null, "◀ Reversa", () => runReverse(quickMenu.target))}
                    </div>
                </>
            )}
        </div>
    );
};

export default TopBar;
