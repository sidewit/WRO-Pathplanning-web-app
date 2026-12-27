import { describe, it, expect } from 'vitest';
import { isDrag, isInsideRect, DRAG_MIN_PX } from './drawGesture';
import { sectionsHaveRoute, drawHintText } from './drawHint';

describe('gesto de dibujo', () => {
    it('un temblor del dedo sigue siendo un toque', () => {
        expect(isDrag({ x: 10, y: 10 }, { x: 10, y: 10 })).toBe(false);
        expect(isDrag({ x: 10, y: 10 }, { x: 13, y: 14 })).toBe(false);
    });
    it('desde el mínimo cuenta como arrastre', () => {
        expect(isDrag({ x: 0, y: 0 }, { x: DRAG_MIN_PX, y: 0 })).toBe(true);
    });
    it('soltar fuera del tapete no vale', () => {
        const rect = { left: 0, top: 0, right: 100, bottom: 50 };
        expect(isInsideRect({ x: 100, y: 50 }, rect)).toBe(true);
        expect(isInsideRect({ x: 101, y: 10 }, rect)).toBe(false);
    });
});

describe('guía de entrada', () => {
    it('solo cuenta como ruta si hay puntos o movimientos', () => {
        expect(sectionsHaveRoute([{ points: [], actions: [] }])).toBe(false);
        expect(sectionsHaveRoute([{ points: [], actions: [] }, { points: [{ x: 1, y: 1 }], actions: [] }])).toBe(true);
    });
    it('nombra el panel de cada disposición y el sentido', () => {
        expect(drawHintText('desktop', false)).toContain('en Movimientos');
        expect(drawHintText('landscape', false)).toContain('en Pasos');
        expect(drawHintText('portrait', true)).toBe('Toca el mapa para retroceder; toca un número para cambiarlo');
    });
});
