import React, { useEffect, useRef, useState } from "react";
import { FIELD_PRESETS, MAT_MM } from "./domain/constants";
import sidelabLogo from '../assets/sidelab.svg';
import "./PlanGallery.css";

const fieldName = (key) => FIELD_PRESETS.find(p => p.key === key)?.name.replace(/^RoboMission /, '') ?? key;

const formatDate = (time) => {
    const date = new Date(time);
    const today = new Date();
    const day = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
    const diff = Math.round((day(today) - day(date)) / 86400000);
    if (diff === 0) return `Hoy ${date.toLocaleTimeString('es', { hour: 'numeric', minute: '2-digit' })}`;
    if (diff === 1) return 'Ayer';
    return date.toLocaleDateString('es', { day: 'numeric', month: 'short', year: date.getFullYear() === today.getFullYear() ? undefined : 'numeric' });
};

/** Miniatura: tapete y ruta, dibujados desde los datos guardados (en mm). */
const Thumbnail = ({ content }) => {
    const bg = content.fieldKey === 'custom' ? content.bgImage : FIELD_PRESETS.find(p => p.key === content.fieldKey)?.bg;
    const points = [content.initialPose, ...content.sections.filter(s => s.isVisible !== false).flatMap(s => s.points)];
    const line = points.map(p => `${p.x},${p.y}`).join(' ');
    return (
        <svg className="sl-plan__thumb" viewBox={`0 0 ${MAT_MM.w} ${MAT_MM.h}`} preserveAspectRatio="xMidYMid meet" aria-hidden="true">
            {bg && <image href={bg} width={MAT_MM.w} height={MAT_MM.h} preserveAspectRatio="none" opacity={content.bgOpacity} />}
            {points.length > 1 && (
                <>
                    <polyline points={line} fill="none" stroke="#ffffff" strokeWidth="34" strokeLinejoin="round" strokeLinecap="round" />
                    <polyline points={line} fill="none" stroke={content.sections[0]?.color || '#0ea5e9'} strokeWidth="18" strokeLinejoin="round" strokeLinecap="round" />
                </>
            )}
        </svg>
    );
};

const PlanCard = ({ plan, isCurrent, menuOpen, onToggleMenu, onOpen, onRename, onDuplicate, onExport, onDelete }) => {
    const item = (label, action, className = '') => (
        <button type="button" className={`sl-menu__item ${className}`} onClick={() => { onToggleMenu(null); action(); }}>{label}</button>
    );
    return (
        <li className={`sl-plan${isCurrent ? ' sl-plan--current' : ''}`}>
            <button type="button" className="sl-plan__open" onClick={onOpen} aria-label={`Abrir ${plan.name}`}>
                <Thumbnail content={plan.content} />
                <span className="sl-plan__name">{plan.name}</span>
                <span className="sl-plan__meta">
                    {formatDate(plan.updatedAt)} · {fieldName(plan.content.fieldKey)}
                    {isCurrent && <b> · Abierta</b>}
                </span>
            </button>
            <button type="button" className="sl-plan__more" onClick={() => onToggleMenu(menuOpen ? null : plan.id)} aria-expanded={menuOpen} aria-label={`Opciones de ${plan.name}`}>⋯</button>
            {menuOpen && (
                <>
                    <div className="sl-backdrop" onClick={() => onToggleMenu(null)} />
                    <div className="sl-menu__list sl-plan__menu">
                        {item('Renombrar', onRename)}
                        {item('Duplicar', onDuplicate)}
                        {item('Exportar', onExport)}
                        {item('Borrar', onDelete, 'sl-btn--dangertext')}
                    </div>
                </>
            )}
        </li>
    );
};

const PlanGallery = ({ plans, currentId, lastBackup, onClose, onNew, onImport, onBackup, onOpen, onRename, onDuplicate, onExport, onDelete }) => {
    const [menuId, setMenuId] = useState(null);
    const inputRef = useRef(null);
    const rootRef = useRef(null);
    const menuRef = useRef(menuId);
    menuRef.current = menuId;
    const closeRef = useRef(onClose);
    closeRef.current = onClose;

    // Mientras la galería está abierta, los atajos del tapete no reciben teclas.
    useEffect(() => {
        const previousFocus = document.activeElement;
        rootRef.current?.focus();
        const onKey = (e) => {
            if (document.querySelector('.sl-dialog')) return; // el aviso maneja sus teclas
            e.stopImmediatePropagation();
            if (e.key === 'Escape') {
                if (menuRef.current) setMenuId(null);
                else closeRef.current();
            }
        };
        window.addEventListener('keydown', onKey, true);
        return () => {
            window.removeEventListener('keydown', onKey, true);
            previousFocus?.focus?.();
        };
    }, []);

    return (
        <div className="sl-gallery" role="dialog" aria-modal="true" aria-label="Mis planificaciones" ref={rootRef} tabIndex={-1}>
            <div className="sl-gallery__bar">
                <img className="sl-logo" src={sidelabLogo} alt="SideLab" width="104" height="28" />
                <span className="sl-product">Path Planner</span>
                <span className="sl-spacer" />
                <button type="button" className="sl-btn" onClick={onClose}>✕ Volver al mapa</button>
            </div>
            <div className="sl-gallery__body">
                <div className="sl-gallery__head">
                    <h2>Mis planificaciones</h2>
                    <button type="button" className="sl-btn" onClick={onBackup}>Respaldar todo</button>
                    <button type="button" className="sl-btn" onClick={() => inputRef.current?.click()}>Importar</button>
                    <button type="button" className="sl-btn sl-btn--primary" onClick={onNew}>+ Nueva planificación</button>
                    <input
                        type="file"
                        accept=".json,.zip,application/json,application/zip"
                        ref={inputRef}
                        style={{ display: 'none' }}
                        onChange={(e) => { const file = e.target.files?.[0]; e.target.value = ''; if (file) onImport(file); }}
                    />
                </div>
                <ul className="sl-gallery__grid">
                    {plans.map(plan => (
                        <PlanCard
                            key={plan.id}
                            plan={plan}
                            isCurrent={plan.id === currentId}
                            menuOpen={menuId === plan.id}
                            onToggleMenu={setMenuId}
                            onOpen={() => onOpen(plan.id)}
                            onRename={() => onRename(plan)}
                            onDuplicate={() => onDuplicate(plan.id)}
                            onExport={() => onExport(plan.id)}
                            onDelete={() => onDelete(plan)}
                        />
                    ))}
                </ul>
                <p className="sl-gallery__note">
                    Se guardan solo en este navegador. Si borras sus datos, se pierden.{' '}
                    <b>{lastBackup ? `Último respaldo: ${formatDate(lastBackup)}.` : 'Todavía no has hecho un respaldo.'}</b>
                </p>
            </div>
        </div>
    );
};

export default PlanGallery;
