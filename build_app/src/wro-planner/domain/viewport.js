/** Vista del mapa en pantalla: zoom con la rueda y desplazamiento. No cambia la ruta. */

export const WHEEL_ZOOM = { min: 0.1, max: 5 };

/** Nuevo zoom según cuánto se movió la rueda o el touchpad (un paso de rueda ≈ 5 %). */
export const wheelZoom = (zoom, { deltaY, deltaMode = 0, ctrlKey = false }) => {
    const px = deltaY * (deltaMode === 1 ? 16 : deltaMode === 2 ? 400 : 1);
    // Pellizco en touchpad (llega con ctrlKey): deltas pequeños, necesita más peso.
    const limit = ctrlKey ? 10 : 100;
    const step = Math.max(-limit, Math.min(limit, px)) * (ctrlKey ? 0.005 : 0.0005);
    return Math.max(WHEEL_ZOOM.min, Math.min(WHEEL_ZOOM.max, zoom * Math.exp(-step)));
};

/** Mueve el mapa sin dejar que se pierda: como mucho, medio mapa hacia cada lado. */
export const movePan = (pan, dx, dy, width, height) => ({
    x: Math.max(-width / 2, Math.min(width / 2, pan.x + dx)),
    y: Math.max(-height / 2, Math.min(height / 2, pan.y + dy)),
});

/** La intensidad se aplica al cuadrado: 0 y 100 % no cambian y los valores medios se ven más suaves. */
export const gridDrawAlpha = (lineAlpha) => lineAlpha * lineAlpha;
