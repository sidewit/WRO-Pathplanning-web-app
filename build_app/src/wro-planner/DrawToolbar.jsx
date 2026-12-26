import React from "react";
import { IconRuler } from "./icons";

/** Selector de dos opciones: la activa se marca; pulsar la otra cambia. */
const Segmented = ({ label, options, value, onSelect }) => (
    <div className="sl-seg" role="group" aria-label={label}>
        {options.map(option => (
            <button
                key={String(option.value)}
                type="button"
                className={`sl-seg__item${value === option.value ? ' sl-seg__item--on' : ''}`}
                aria-pressed={value === option.value}
                onClick={() => value !== option.value && onSelect(option.value)}
                title={option.title}
            >
                {option.label}
            </button>
        ))}
    </div>
);

const DrawToolbar = ({
    drawMode, setDrawMode,
    reverse, onToggleReverse,
    referenceMode, onReferenceModeChange,
    snap45, setSnap45,
    rulerActive, onToggleRuler
}) => (
    <div className="sl-tools">
        <span className="sl-tools__title">Herramientas<br />de ruta</span>
        <Segmented
            label="Modo"
            value={drawMode}
            onSelect={setDrawMode}
            options={[{ value: true, label: '✎ Dibujar' }, { value: false, label: '✥ Editar' }]}
        />
        <Segmented
            label="Dirección"
            value={reverse}
            onSelect={onToggleReverse}
            options={[{ value: false, label: '▲ Adelante' }, { value: true, label: '▼ Reversa' }]}
        />
        <div className="sl-group">
            <span className="sl-label">Referencia</span>
            <Segmented
                label="Referencia"
                value={referenceMode}
                onSelect={onReferenceModeChange}
                options={[
                    { value: 'center', label: <><span className="sl-dot sl-dot--center" />Centro</> },
                    { value: 'tip', label: <><span className="sl-dot sl-dot--tip" />Punta</> }
                ]}
            />
        </div>
        <button type="button" className="sl-switch" role="switch" aria-checked={snap45} onClick={() => setSnap45(v => !v)} title="Snap 45° (Q)">
            <span className="sl-switch__track" />Snap 45°
        </button>
        <button type="button" className={`sl-btn sl-btn--quiet${rulerActive ? ' sl-btn--on' : ''}`} onClick={onToggleRuler} aria-pressed={rulerActive}>
            <IconRuler style={{ width: 18, height: 18 }} />Regla
        </button>
    </div>
);

export default DrawToolbar;
