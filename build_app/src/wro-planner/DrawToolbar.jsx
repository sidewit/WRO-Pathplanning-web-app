import React, { useState } from "react";
import { IconUndo, IconRedo } from "./icons";
import { IconForward, IconBackward, IconCenter, IconTip, IconDraw, IconEdit, IconAngle } from "./RobotIcons";

/** Dos opciones lado a lado; un rectángulo se desliza hasta la activa. */
const Segmented = ({ label, options, value, onSelect, small = false }) => {
    const active = Math.max(0, options.findIndex(option => option.value === value));
    return (
        <div className={`sl-seg${small ? ' sl-seg--small' : ''}`} role="group" aria-label={label}>
            <span className="sl-seg__thumb" style={{ transform: `translateX(${active * 100}%)` }} />
            {options.map(option => (
                <button
                    key={String(option.value)}
                    type="button"
                    className={`sl-seg__item${value === option.value ? ' sl-seg__item--on' : ''}`}
                    aria-pressed={value === option.value}
                    onClick={() => value !== option.value && onSelect(option.value)}
                >
                    {option.icon}{option.label}
                </button>
            ))}
        </div>
    );
};

const DrawToolbar = ({
    movementsOpen, movementsCount, onToggleMovements,
    drawMode, setDrawMode,
    reverse, onToggleReverse,
    referenceMode, onReferenceModeChange,
    snap45, setSnap45,
    canUndo = false, canRedo = false, onUndo, onRedo,
    onAddObstacle, onAddMission
}) => {
    const [addOpen, setAddOpen] = useState(false);
    const add = (fn) => { setAddOpen(false); fn(); };

    return (
        <div className="sl-tools">
            <button type="button" className={`sl-moves${movementsOpen ? ' sl-moves--on' : ''}`} onClick={onToggleMovements} aria-expanded={movementsOpen}>
                ☰ Movimientos · {movementsCount}
            </button>
            <Segmented
                label="Modo"
                value={drawMode}
                onSelect={setDrawMode}
                options={[{ value: true, label: 'Dibujar', icon: <IconDraw /> }, { value: false, label: 'Editar', icon: <IconEdit /> }]}
            />
            <div className="sl-trace" role="group" aria-label="Al trazar">
                <button type="button" className="sl-switch" role="switch" aria-checked={snap45} onClick={() => setSnap45(v => !v)} title="Snap 45° (Q)">
                    <span className="sl-switch__track" /><IconAngle />Snap 45°
                </button>
                <Segmented
                    label="Dirección"
                    value={reverse}
                    onSelect={onToggleReverse}
                    options={[{ value: false, label: 'Adelante', icon: <IconForward /> }, { value: true, label: 'Atrás', icon: <IconBackward /> }]}
                />
                <Segmented
                    small
                    label="Referencia"
                    value={referenceMode}
                    onSelect={onReferenceModeChange}
                    options={[{ value: 'center', label: 'Centro', icon: <IconCenter /> }, { value: 'tip', label: 'Punta', icon: <IconTip /> }]}
                />
            </div>
            <span className="sl-spacer" />
            <div className="sl-group sl-group--tight">
                <button type="button" className="sl-icon" onClick={() => onUndo?.()} disabled={!canUndo} title="Deshacer (Ctrl+Z)" aria-label="Deshacer">
                    <IconUndo width={16} height={16} />
                </button>
                <button type="button" className="sl-icon" onClick={() => onRedo?.()} disabled={!canRedo} title="Rehacer (Ctrl+Y / Ctrl+Shift+Z)" aria-label="Rehacer">
                    <IconRedo width={16} height={16} />
                </button>
            </div>
            <div className="sl-menu">
                <button type="button" className={`sl-btn sl-btn--quiet${addOpen ? ' sl-btn--on' : ''}`} onClick={() => setAddOpen(o => !o)} aria-expanded={addOpen}>
                    ＋ Añadir ▾
                </button>
                {addOpen && (
                    <>
                        <div className="sl-backdrop" onClick={() => setAddOpen(false)} />
                        <div className="sl-menu__list sl-menu__list--up">
                            <span className="sl-menu__title">Añadir al tapete</span>
                            <button type="button" className="sl-add" onClick={() => add(onAddObstacle)}>
                                <span className="sl-add__obstacle" />Obstáculo
                            </button>
                            <button type="button" className="sl-add" onClick={() => add(onAddMission)}>
                                <span className="sl-add__mission" />Marca de misión
                            </button>
                        </div>
                    </>
                )}
            </div>
        </div>
    );
};

export default DrawToolbar;
