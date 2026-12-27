import React, { useState } from "react";
import { IconUndo, IconRedo } from "./icons";
import Segmented from "./Segmented";
import { IconForward, IconBackward, IconCenter, IconTip, IconDraw, IconEdit, IconAngle } from "./RobotIcons";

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
            <button type="button" data-tour="movimientos" className={`sl-moves${movementsOpen ? ' sl-moves--on' : ''}`} onClick={onToggleMovements} aria-expanded={movementsOpen}>
                ☰ Movimientos · {movementsCount}
            </button>
            <div data-tour="trazar">
                <Segmented
                    label="Modo"
                    value={drawMode}
                    onSelect={setDrawMode}
                    options={[{ value: true, label: 'Dibujar', icon: <IconDraw /> }, { value: false, label: 'Editar', icon: <IconEdit /> }]}
                />
            </div>
            <div className="sl-trace" data-tour="trazar" role="group" aria-label="Al trazar">
                <button type="button" className="sl-switch" role="switch" aria-checked={snap45} onClick={() => setSnap45(v => !v)} title="Enderezar giros a 45° (Q)">
                    <span className="sl-switch__track" /><IconAngle /><span className="sl-switch__text">Enderezar giros</span>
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
            <div className="sl-menu" data-tour="anadir">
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
