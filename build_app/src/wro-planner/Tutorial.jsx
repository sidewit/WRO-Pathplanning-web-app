import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { tutorialSteps } from "./domain/tutorial";
import "./marca.css";

const GAP = 12;
const EDGE = 8;
const clamp = (v, min, max) => Math.min(Math.max(v, min), Math.max(min, max));

/** Dónde poner la tarjeta: debajo o encima del control, al lado, o dentro si ocupa casi todo. */
const place = (box, card) => {
    const W = window.innerWidth;
    const H = window.innerHeight;
    const x = clamp(box.left + box.width / 2 - card.width / 2, EDGE, W - card.width - EDGE);
    const y = clamp(box.top + box.height / 2 - card.height / 2, EDGE, H - card.height - EDGE);
    if (box.top + box.height + GAP + card.height <= H - EDGE) return { left: x, top: box.top + box.height + GAP };
    if (box.top - GAP - card.height >= EDGE) return { left: x, top: box.top - GAP - card.height };
    if (box.left + box.width + GAP + card.width <= W - EDGE) return { left: box.left + box.width + GAP, top: y };
    if (box.left - GAP - card.width >= EDGE) return { left: box.left - GAP - card.width, top: y };
    return { left: x, top: H - card.height - EDGE };
};

const Tutorial = ({ layout, onClose }) => {
    const [step, setStep] = useState(0);
    const [view, setView] = useState({ box: null, position: null });
    const card = useRef(null);
    const primary = useRef(null);
    const steps = tutorialSteps(layout);
    const { target, title, text } = steps[step];
    const last = step === steps.length - 1;

    useLayoutEffect(() => {
        const measure = () => {
            // Un paso puede señalar varios controles vecinos: se marca el rectángulo que los reúne.
            const rects = [...document.querySelectorAll(`[data-tour="${target}"]`)].map((e) => e.getBoundingClientRect()).filter((r) => r.width > 0);
            let box = null;
            if (rects.length) {
                const left = Math.min(...rects.map((r) => r.left));
                const top = Math.min(...rects.map((r) => r.top));
                box = { left, top, width: Math.max(...rects.map((r) => r.right)) - left, height: Math.max(...rects.map((r) => r.bottom)) - top };
            }
            const size = card.current.getBoundingClientRect();
            setView({ box, position: box ? place(box, size) : { left: (window.innerWidth - size.width) / 2, top: (window.innerHeight - size.height) / 2 } });
        };
        measure();
        const later = setTimeout(measure, 300); // el tapete puede terminar de acomodarse
        window.addEventListener('resize', measure);
        return () => { clearTimeout(later); window.removeEventListener('resize', measure); };
    }, [target, layout]);

    useEffect(() => { primary.current.focus(); }, [step]);

    // Mientras está abierto, los atajos de la app no reciben teclas.
    useEffect(() => {
        const onKeyDown = (e) => {
            e.stopPropagation();
            if (e.key === 'Escape') onClose();
        };
        window.addEventListener('keydown', onKeyDown, true);
        return () => window.removeEventListener('keydown', onKeyDown, true);
    }, [onClose]);

    return (
        <div className="sl-tour" role="dialog" aria-modal="true" aria-label="Tutorial">
            {view.box
                ? <div className="sl-tour__spot" style={view.box} />
                : <div className="sl-tour__veil" />}
            <div className="sl-tour__card" ref={card} style={view.position ?? { visibility: 'hidden' }}>
                <span className="sl-tour__count">{step + 1} de {steps.length}</span>
                <h2>{title}</h2>
                <p>{text}</p>
                <div className="sl-tour__actions">
                    {!last && <button type="button" className="sl-tour__skip" onClick={onClose}>Saltar</button>}
                    {step > 0 && <button type="button" onClick={() => setStep(step - 1)}>Atrás</button>}
                    <button type="button" ref={primary} className="sl-tour__primary" onClick={() => (last ? onClose() : setStep(step + 1))}>
                        {last ? 'Empezar' : 'Siguiente'}
                    </button>
                </div>
            </div>
        </div>
    );
};

export default Tutorial;
