/** Gesto de dibujo: un toque o un arrastre crean un solo punto. */

/** Px de pantalla a partir de los cuales soltar cuenta como arrastre y no como toque. */
export const DRAG_MIN_PX = 6;

export const isDrag = (start, end) => Math.hypot(end.x - start.x, end.y - start.y) >= DRAG_MIN_PX;

export const isInsideRect = (p, rect) => p.x >= rect.left && p.x <= rect.right && p.y >= rect.top && p.y <= rect.bottom;
