import React, { useState } from "react";

/** Medida del robot: se puede borrar y volver a escribir; solo aplica números válidos. */
const SizeField = ({ label, value, onChange, allowZero = false }) => {
    const [draft, setDraft] = useState(null); // texto mientras se escribe
    return (
        <label className="option-field">
            <span className="option-field__label">{label}</span>
            <input
                type="number"
                min="0"
                className="option-field__control"
                value={draft ?? value}
                onChange={e => {
                    setDraft(e.target.value);
                    const number = Number(e.target.value);
                    if (e.target.value !== '' && (number > 0 || (allowZero && number === 0))) onChange(number);
                }}
                onBlur={() => setDraft(null)}
            />
        </label>
    );
};

export default SizeField;
