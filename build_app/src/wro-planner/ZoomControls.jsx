import React from "react";
import { IconTarget } from "./icons";

/** Zoom flotante sobre la esquina del tapete. */
const ZoomControls = ({ zoom, onZoomIn, onZoomOut, onZoomReset, enlarged, onToggleSize }) => (
    <div className="sl-zoom" role="group" aria-label="Zoom">
        {onToggleSize && (
            <button type="button" className="sl-icon sl-zoom__size" onClick={onToggleSize} aria-pressed={enlarged}>
                {enlarged ? 'Ver todo' : 'Mapa grande'}
            </button>
        )}
        <button type="button" className="sl-icon" onClick={onZoomOut} aria-label="Alejar">−</button>
        <span className="sl-value">{Math.round(zoom * 100)}%</span>
        <button type="button" className="sl-icon" onClick={onZoomIn} aria-label="Acercar">+</button>
        <button type="button" className="sl-icon" onClick={onZoomReset} title="Resetear vista" aria-label="Resetear vista">
            <IconTarget style={{ width: 14, height: 14 }} />
        </button>
    </div>
);

export default ZoomControls;
