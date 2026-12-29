import React, { useState } from "react";
import { IconChevronRight, IconChevronDown, IconEye, IconEyeOff, IconGripVertical, IconTrash } from "./icons";
import { IconForward, IconBackward, IconTurnLeft, IconTurnRight } from "./RobotIcons";
import { showDialog } from "./dialog";
import { otherSide, TURN_EPS_DEG } from "./domain/turn";
import "./SectionsPanel.css";

const noop = () => {};

const SectionsPanel = ({ sections, setSections, selectedSectionId, setSelectedSectionId, addSection, updateSectionActions, isCollapsed, setIsCollapsed, expandedSections, toggleSectionExpansion, toggleSectionVisibility, unit, beginTransaction = noop, commitTransaction = noop, preview = null, setPreview = noop }) => {
    const [draggedAction, setDraggedAction] = useState(null);

    const [optionsFor, setOptionsFor] = useState(null);

    const handleActionDragStart = (e, sectionId, actionIndex) => {
        setDraggedAction({ sectionId, actionIndex });
        e.dataTransfer.effectAllowed = 'move';
    };

    const handleActionDragEnd = () => {
        setDraggedAction(null);
    };

    const handleActionDrop = (e, targetSectionId, targetActionIndex) => {
        e.preventDefault();
        e.stopPropagation();

        if (!draggedAction || draggedAction.sectionId !== targetSectionId) {
            setDraggedAction(null);
            return;
        }

        const fromIndex = draggedAction.actionIndex;
        const toIndex = targetActionIndex;

        // Same position - no change needed
        if (fromIndex === toIndex) {
            setDraggedAction(null);
            return;
        }

        const section = sections.find(s => s.id === targetSectionId);
        if (!section || !section.actions || section.actions.length === 0) {
            setDraggedAction(null);
            return;
        }

        // Create reordered array using standard array move algorithm
        const reordered = Array.from(section.actions);
        const [movedItem] = reordered.splice(fromIndex, 1);
        reordered.splice(toIndex > fromIndex ? toIndex - 1 : toIndex, 0, movedItem);

        setPreview(null);
        updateSectionActions(targetSectionId, reordered);
        setDraggedAction(null);
    };

    const deleteSection = (sectionId) => {
        if (sections.length <= 1) return;
        setSections(prev => prev.filter(s => s.id !== sectionId));
        if (selectedSectionId === sectionId) {
            const remaining = sections.filter(s => s.id !== sectionId);
            if (remaining.length > 0) setSelectedSectionId(remaining[0].id);
        }
    };

    if (isCollapsed) return null;

    const requestDelete = async (s) => {
        if (sections.length <= 1) {
            showDialog({ title: 'No puedes eliminar la única sección' });
            return;
        }
        const ok = await showDialog({ title: `¿Eliminar "${s.name}"?`, message: 'Se borran la sección y todos sus movimientos.', confirmLabel: 'Eliminar', cancelLabel: 'Cancelar', danger: true });
        if (ok) deleteSection(s.id);
    };

    // El dato guardado lleva signo (atrás e izquierda son negativos). Aquí se muestra
    // la palabra y el número sin signo; escribir un número negativo invierte el sentido.
    const describe = (a) => {
        if (a.type === 'move') {
            const back = a.distance < 0;
            return { key: 'distance', value: a.distance, label: back ? 'Atrás' : 'Avanzar', icon: back ? <IconBackward /> : <IconForward />, unit };
        }
        const left = a.angle < 0;
        return { key: 'angle', value: a.angle, label: left ? 'Izquierda' : 'Derecha', icon: left ? <IconTurnLeft /> : <IconTurnRight />, unit: '°' };
    };

    return (
        <div className="sections-panel">
            <div className="sl-moves-panel__header">
                <h3>Movimientos</h3>
                <button type="button" onClick={addSection} className="sl-btn sl-btn--primary sl-btn--small">+ Nueva</button>
                <button type="button" onClick={() => setIsCollapsed(true)} className="sl-icon" aria-label="Cerrar movimientos">✕</button>
            </div>

            <div className="sections-panel__content">
                {sections.map(s => {
                    const isExpanded = expandedSections.includes(s.id);
                    const isActive = selectedSectionId === s.id;

                    return (
                        <div
                            key={s.id}
                            onClick={() => setSelectedSectionId(s.id)}
                            className={`section-card ${isActive ? 'section-card--active' : ''}`}
                        >
                            <div className="section-card__header">
                                <button
                                    type="button"
                                    onClick={(e) => { e.stopPropagation(); toggleSectionExpansion(s.id); }}
                                    className="section-card__expand-btn"
                                    aria-label={isExpanded ? 'Plegar sección' : 'Desplegar sección'}
                                >
                                    {isExpanded ? <IconChevronDown style={{ width: 14, height: 14 }} /> : <IconChevronRight style={{ width: 14, height: 14 }} />}
                                </button>
                                <div className="section-card__color" style={{ backgroundColor: s.color || '#6366f1' }}></div>
                                <input
                                    className="section-card__name"
                                    value={s.name}
                                    onFocus={() => beginTransaction('edit-section-name')}
                                    onChange={e => setSections(prev => prev.map(x => x.id === s.id ? { ...x, name: e.target.value } : x))}
                                    onBlur={() => commitTransaction()}
                                    onClick={e => e.stopPropagation()}
                                    style={{ minWidth: 0 }}
                                />
                                <button
                                    type="button"
                                    onClick={(e) => { e.stopPropagation(); setOptionsFor(id => id === s.id ? null : s.id); }}
                                    className="section-card__visibility-btn"
                                    aria-label="Opciones de la sección"
                                    aria-expanded={optionsFor === s.id}
                                >
                                    ⋯
                                </button>
                            </div>

                            {optionsFor === s.id && (
                                <div className="sl-section-options" onClick={e => e.stopPropagation()}>
                                    <label>
                                        Color
                                        <input
                                            type="color"
                                            className="option-field__control option-field__control--color"
                                            value={s.color || '#6366f1'}
                                            onChange={e => setSections(prev => prev.map(x => x.id === s.id ? { ...x, color: e.target.value } : x))}
                                        />
                                    </label>
                                    <button type="button" className="sl-btn sl-btn--quiet sl-btn--small" onClick={() => toggleSectionVisibility(s.id)}>
                                        {s.isVisible ? <IconEye style={{ width: 14, height: 14 }} /> : <IconEyeOff style={{ width: 14, height: 14 }} />}
                                        {s.isVisible ? 'Ocultar' : 'Mostrar'}
                                    </button>
                                    <button type="button" className="sl-btn sl-btn--quiet sl-btn--small sl-btn--dangertext" onClick={() => requestDelete(s)}>
                                        <IconTrash style={{ width: 14, height: 14 }} />Eliminar
                                    </button>
                                </div>
                            )}

                            {isExpanded && (
                                <div className="section-card__content">
                                    {s.actions.length === 0 ? (
                                        <div className="section-card__empty">
                                            Dibuja en el mapa para añadir movimientos
                                        </div>
                                    ) : (
                                        s.actions.map((a, i) => {
                                            const info = describe(a);
                                            const shown = Math.abs(info.value);
                                            const selected = preview?.sectionId === s.id && preview.index === i;
                                            const select = (draft = null) => {
                                                setSelectedSectionId(s.id);
                                                setPreview({ sectionId: s.id, index: i, count: s.actions.length, draft });
                                            };
                                            const replace = (value) => {
                                                const newActions = [...s.actions];
                                                newActions[i] = { ...a, [info.key]: value };
                                                return updateSectionActions(s.id, newActions);
                                            };
                                            const canFlip = a.type === 'rotate' ? Math.abs(a.angle) >= TURN_EPS_DEG : a.distance !== 0;
                                            const longTurn = a.type === 'rotate' && Math.abs(a.angle) > 180;
                                            const flipTo = a.type === 'rotate'
                                                ? `Girar ${Math.abs(otherSide(a.angle))}° a la ${a.angle < 0 ? 'derecha' : 'izquierda'}`
                                                : `Cambiar a ${a.distance < 0 ? 'Avanzar' : 'Atrás'}`;
                                            return (
                                                <React.Fragment key={i}>
                                                <div
                                                    onClick={() => select()}
                                                    // Con ratón, al presionar: si la mano se mueve, la fila se arrastra y no hay clic.
                                                    onPointerDown={(e) => { if (e.pointerType === 'mouse' && !selected) select(); }}
                                                    draggable
                                                    onDragStart={(e) => handleActionDragStart(e, s.id, i)}
                                                    onDragEnd={handleActionDragEnd}
                                                    onDragOver={(e) => e.preventDefault()}
                                                    onDrop={(e) => handleActionDrop(e, s.id, i)}
                                                    className={`action-item${selected ? ' action-item--selected' : ''}`}
                                                >
                                                    <div className="action-item__drag" title="Arrastra para ordenar">
                                                        <span>{i + 1}</span>
                                                        <IconGripVertical style={{ width: 12, height: 12 }} />
                                                    </div>
                                                    <span className="action-item__name">
                                                        <button type="button" className="action-item__pick" aria-pressed={selected}>
                                                            {info.icon}{info.label}
                                                        </button>
                                                        <button
                                                            type="button"
                                                            className="action-item__swap"
                                                            disabled={!canFlip}
                                                            onClick={() => replace(a.type === 'rotate' ? otherSide(a.angle) : -a.distance)}
                                                            title={flipTo}
                                                            aria-label={flipTo}
                                                        >
                                                            ⇄
                                                        </button>
                                                    </span>
                                                    <input
                                                        key={`${s.id}-${i}-${a.type}-${info.value}`}
                                                        type="number"
                                                        className="action-item__input"
                                                        aria-label={`${info.label} (${info.unit})`}
                                                        defaultValue={shown}
                                                        onFocus={() => { select(); beginTransaction('edit-action'); }}
                                                        onClick={(e) => e.stopPropagation()}
                                                        onChange={(e) => select(parseFloat(e.target.value))}
                                                        onBlur={(e) => {
                                                            const typed = parseFloat(e.target.value);
                                                            const val = isNaN(typed) ? 0 : typed;
                                                            if (val !== shown) {
                                                                let finalVal = (info.value < 0 ? -val : val) || 0;
                                                                if (a.type === 'rotate') finalVal %= 360;
                                                                const accepted = replace(finalVal);
                                                                select();
                                                                e.target.value = accepted ? Math.abs(finalVal) : shown;
                                                            } else {
                                                                e.target.value = shown;
                                                            }
                                                            commitTransaction();
                                                        }}
                                                        onKeyDown={(e) => {
                                                            // preventDefault: si sale un aviso, este Enter no debe cerrarlo.
                                                            if (e.key === 'Enter') { e.preventDefault(); e.target.blur(); }
                                                        }}
                                                    />
                                                    <span className="action-item__unit">{info.unit}</span>
                                                    <button
                                                        type="button"
                                                        onClick={(e) => { e.stopPropagation(); setPreview(null); const arr = [...s.actions]; arr.splice(i, 1); updateSectionActions(s.id, arr); }}
                                                        className="action-item__delete"
                                                        aria-label="Borrar movimiento"
                                                    >
                                                        ×
                                                    </button>
                                                </div>
                                                {selected && longTurn && (
                                                    <p className="action-item__note">
                                                        Gira por el lado largo: queda mirando igual que con {Math.abs(otherSide(a.angle))}° a la {a.angle < 0 ? 'derecha' : 'izquierda'}.
                                                    </p>
                                                )}
                                                </React.Fragment>
                                            );
                                        })
                                    )}
                                </div>
                            )}
                        </div>
                    );
                })}
            </div>
        </div>
    );
};

export default SectionsPanel;
