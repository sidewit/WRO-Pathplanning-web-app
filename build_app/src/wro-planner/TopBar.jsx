import React, { useState, useRef, useCallback, useEffect } from "react";
import { IconDownload, IconUpload, IconGithub } from "./icons";
import "./TopBar.css";
import sidelabLogo from '../assets/sidelab.svg';

/** Desplegable simple: se cierra con Esc, al pulsar fuera o al elegir una opción. */
const Menu = ({ label, ariaLabel, align = "right", children, tour }) => {
    const [open, setOpen] = useState(false);
    const close = useCallback(() => setOpen(false), []);

    useEffect(() => {
        if (!open) return undefined;
        const onKeyDown = (e) => e.key === "Escape" && close();
        window.addEventListener("keydown", onKeyDown);
        return () => window.removeEventListener("keydown", onKeyDown);
    }, [open, close]);

    return (
        <div className="sl-menu" data-tour={tour}>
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
    onBackToSidewit,
    planName, saveState, onOpenPlans, storageUnavailable,
    setShowOptions, onOpenShortcuts, onToggleManual, onOpenTutorial,
    onExportRoute, onImportRoute,
    onSendToCodesim, onDownloadForCodesim,
    onExportObstacles, onImportObstacles,
    onExportMissions, onImportMissions
}) => {
    const routeInputRef = useRef(null);
    const obstacleInputRef = useRef(null);
    const missionInputRef = useRef(null);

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
            <button type="button" className="sl-btn sl-btn--quiet" onClick={onBackToSidewit}>‹ Sidewit</button>
            <span className="sl-divider" />
            <img className="sl-logo" src={sidelabLogo} alt="SideLab" width="104" height="28" />
            <span className="sl-product">Path Planner</span>
            {storageUnavailable && (
                <span className="sl-planchip__state sl-planchip__state--error" role="status" title="Este navegador no permite guardar aquí. Usa Archivo para guardar tu ruta.">
                    ⚠ Sin guardado automático
                </span>
            )}
            {onOpenPlans && (
                <button type="button" className="sl-btn sl-btn--quiet sl-planchip" onClick={onOpenPlans} title="Mis planificaciones">
                    <span className="sl-planchip__name">{planName}</span> ▾
                    <span className={`sl-planchip__state${saveState === 'error' ? ' sl-planchip__state--error' : ''}`} aria-live="polite">
                        {saveState === 'error' ? '⚠ Sin guardar' : saveState === 'saving' ? 'Guardando…' : '✓ Guardado'}
                    </span>
                </button>
            )}

            <span className="sl-spacer" />

            <Menu label="Archivo ▾" tour="archivo">
                {onOpenPlans && menuItem(null, "Mis planificaciones", onOpenPlans)}
                <span className="sl-menu__title">Ruta</span>
                {menuItem(<IconDownload width={16} height={16} />, "Guardar ruta", onExportRoute)}
                {menuItem(<IconUpload width={16} height={16} />, "Cargar ruta", () => routeInputRef.current?.click())}
                <span className="sl-menu__title">CodeSim</span>
                {menuItem(<IconUpload width={16} height={16} />, "Enviar a CodeSim", onSendToCodesim)}
                {menuItem(<IconDownload width={16} height={16} />, "Descargar para CodeSim", onDownloadForCodesim)}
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
            <span className="sl-divider" />
            <button type="button" className="sl-btn sl-btn--quiet" onClick={() => setShowOptions(true)}>⚙ Opciones</button>
            <span className="sl-divider" />
            <Menu label="? Ayuda ▾">
                {menuItem(null, "Ver tutorial", onOpenTutorial)}
                {menuItem(null, "Manual de uso", onToggleManual)}
                {menuItem(null, "Atajos de teclado", onOpenShortcuts)}
                <a className="sl-menu__item" href="https://github.com/xhuderlanz" target="_blank" rel="noopener noreferrer">
                    <IconGithub />GitHub · xhuderlanz
                </a>
            </Menu>
        </div>
    );
};

export default TopBar;
