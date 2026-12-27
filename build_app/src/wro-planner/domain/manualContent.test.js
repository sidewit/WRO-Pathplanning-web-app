import { describe, expect, it } from 'vitest';
import { MANUAL_PAGES, searchManual } from './manualContent';

describe('manual', () => {
    it('cada página tiene un id distinto y apartados', () => {
        const ids = MANUAL_PAGES.map((p) => p.id);
        expect(new Set(ids).size).toBe(ids.length);
        MANUAL_PAGES.forEach((p) => expect(p.items.length).toBeGreaterThan(0));
    });

    it('busca sin tildes ni mayúsculas', () => {
        expect(searchManual('MISION')[0]).toMatchObject({ pageId: 'recorrido', title: 'Misión' });
    });

    it('pone primero las coincidencias del título', () => {
        const hits = searchManual('obstaculo');
        expect(hits[0].title).toMatch(/Obstáculo/);
        expect(hits.length).toBeGreaterThan(1);
    });

    it('no devuelve nada si no se escribe o no existe', () => {
        expect(searchManual('  ')).toEqual([]);
        expect(searchManual('zzzz')).toEqual([]);
    });
});
