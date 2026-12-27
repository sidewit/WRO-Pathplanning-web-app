import React from "react";

/** Dos opciones lado a lado; un rectángulo se desliza hasta la activa. */
const Segmented = ({ label, options, value, onSelect, small = false, vertical = false }) => {
    const active = Math.max(0, options.findIndex(option => option.value === value));
    return (
        <div className={`sl-seg${small ? ' sl-seg--small' : ''}${vertical ? ' sl-seg--vertical' : ''}`} role="group" aria-label={label}>
            <span className="sl-seg__thumb" style={{ transform: `translate${vertical ? 'Y' : 'X'}(${active * 100}%)` }} />
            {options.map(option => (
                <button
                    key={String(option.value)}
                    type="button"
                    className={`sl-seg__item${value === option.value ? ' sl-seg__item--on' : ''}`}
                    aria-pressed={value === option.value}
                    onClick={() => value !== option.value && onSelect(option.value)}
                >
                    {option.icon}<span>{option.label}</span>
                </button>
            ))}
        </div>
    );
};

export default Segmented;
