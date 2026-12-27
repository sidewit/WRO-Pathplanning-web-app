import { describe, it, expect } from 'vitest';
import { SECTION_COLORS, nextSectionColor } from './sectionColors';

describe('colores de sección', () => {
    it('empieza con los de la marca y no repite', () => {
        expect(SECTION_COLORS.slice(0, 3)).toEqual(['#1fa176', '#7457d6', '#e58a00']);
        expect(new Set(SECTION_COLORS).size).toBe(SECTION_COLORS.length);
    });

    it('da el primer color libre, sin importar mayúsculas', () => {
        expect(nextSectionColor([])).toBe('#1fa176');
        expect(nextSectionColor([{ color: '#1FA176' }, { color: '#0ea5e9' }])).toBe('#7457d6');
        expect(nextSectionColor([{ color: '#7457d6' }])).toBe('#1fa176');
    });

    it('con todos usados, repite en orden', () => {
        const all = SECTION_COLORS.map((color) => ({ color }));
        expect(nextSectionColor(all)).toBe(SECTION_COLORS[0]);
    });
});
