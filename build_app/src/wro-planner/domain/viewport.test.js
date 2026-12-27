import { describe, it, expect } from 'vitest';
import { wheelZoom, movePan, gridDrawAlpha, WHEEL_ZOOM } from './viewport';

describe('wheelZoom', () => {
    it('un paso de rueda cambia cerca de 5 %', () => {
        expect(wheelZoom(1, { deltaY: -100 })).toBeCloseTo(1.051, 2);
        expect(wheelZoom(1, { deltaY: 100 })).toBeCloseTo(0.951, 2);
    });
    it('un movimiento pequeño del touchpad casi no cambia', () => {
        expect(wheelZoom(1, { deltaY: -4 })).toBeCloseTo(1.002, 3);
    });
    it('limita un evento grande y los extremos', () => {
        expect(wheelZoom(1, { deltaY: -5000 })).toBeCloseTo(wheelZoom(1, { deltaY: -100 }));
        expect(wheelZoom(5, { deltaY: -100 })).toBe(WHEEL_ZOOM.max);
        expect(wheelZoom(0.1, { deltaY: 100 })).toBe(WHEEL_ZOOM.min);
    });
    it('el pellizco responde', () => {
        expect(wheelZoom(1, { deltaY: -10, ctrlKey: true })).toBeCloseTo(1.051, 2);
    });
});

describe('movePan y gridDrawAlpha', () => {
    it('no deja perder el mapa', () => {
        expect(movePan({ x: 0, y: 0 }, 9999, -9999, 800, 400)).toEqual({ x: 400, y: -200 });
    });
    it('atenúa sin cambiar los extremos', () => {
        expect(gridDrawAlpha(0)).toBe(0);
        expect(gridDrawAlpha(1)).toBe(1);
        expect(gridDrawAlpha(0.35)).toBeCloseTo(0.1225);
    });
});
