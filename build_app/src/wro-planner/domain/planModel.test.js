import { describe, it, expect } from 'vitest';
import { strFromU8, unzipSync, zipSync, strToU8 } from 'fflate';
import { buildMissionData, buildObstaclesData, buildMissionsData, toJson, nextDefaultName, uniqueName, safeFileName, isMissionFile, hasValidSections } from './planModel';
import { buildBackupZip, readBackupZip } from './planBackup';

const content = {
    fieldKey: 'custom',
    grid: { cellSize: 1 },
    robot: { width: 18, length: 20, imageSrc: null },
    initialPose: { x: 354, y: 354, theta: 0 },
    sections: [{ id: 's1', name: 'Sección 1', color: '#0ea5e9', isVisible: true, points: [{ id: 'wp_1', label: 'S1-A', displayName: 'Meta', x: 600, y: 354 }], actions: [{ type: 'move', distance: 24.6 }] }],
    unit: 'cm',
    obstacles: [{ id: 'obs_1', x: 1, y: 2, w: 3, h: 4 }],
    missions: [{ id: 'mission_1', x: 5, y: 6, size: 7 }],
    bgOpacity: 0.5,
    bgImage: 'data:image/png;base64,iVBORw0KGgo='
};

describe('formato de exportación', () => {
    it('la ruta conserva las claves y el orden de siempre', () => {
        const data = buildMissionData(content, 123);
        expect(Object.keys(data)).toEqual(['version', 'timestamp', 'coordSystem', 'fieldKey', 'grid', 'robot', 'initialPose', 'sections', 'unit']);
        expect(data).toMatchObject({ version: 2, timestamp: 123, coordSystem: 'mm' });
    });

    it('obstáculos y marcas conservan su forma', () => {
        expect(toJson(buildObstaclesData([]))).toBe(toJson({ version: '1.0', coordSystem: 'mm', obstacles: [] }));
        expect(toJson(buildMissionsData([], 9))).toBe(toJson({ version: '1.0', type: 'wro-missions', timestamp: 9, coordSystem: 'mm', missions: [] }));
    });

    it('distingue una ruta de otros archivos', () => {
        expect(isMissionFile({ sections: [] })).toBe(true);
        expect(isMissionFile({ obstacles: [] })).toBe(false);
        expect(isMissionFile(null)).toBe(false);
        expect(hasValidSections({ sections: [null] })).toBe(false);
        expect(hasValidSections({ sections: [{ points: [] }] })).toBe(true);
    });
});

describe('nombres', () => {
    it('no repite nombres', () => {
        expect(nextDefaultName(['Planificación 1', 'Planificación 3'])).toBe('Planificación 2');
        expect(uniqueName('Ruta', ['Ruta', 'Ruta (2)'])).toBe('Ruta (3)');
        expect(uniqueName('   ', [])).toBe('Planificación 1');
    });

    it('limpia nombres de archivo', () => {
        expect(safeFileName('a/b: c?')).toBe('a b c');
        expect(safeFileName('..')).toBe('planificacion');
    });
});

describe('respaldo ZIP', () => {
    const plan = { name: 'Ruta / 1', createdAt: 1, updatedAt: 2, content };

    it('ida y vuelta sin perder nada', () => {
        const { plans, skipped } = readBackupZip(buildBackupZip([plan, { ...plan, name: 'Dos' }], 5));
        expect(skipped).toBe(0);
        expect(plans).toHaveLength(2);
        expect(plans[0]).toEqual(plan);
    });

    it('dentro van los JSON de siempre', () => {
        const files = unzipSync(buildBackupZip([plan], 5));
        expect(strFromU8(files['001 Ruta 1/ruta.json'])).toBe(toJson(buildMissionData(content, 5)));
    });

    it('descarta carpetas dañadas y conserva las buenas', () => {
        const files = unzipSync(buildBackupZip([plan], 5));
        files['002 rota/ruta.json'] = strToU8('{"sections": 3}');
        files['003 rota/ruta.json'] = strToU8('no es json');
        const { plans, skipped } = readBackupZip(zipSync(files));
        expect(plans).toHaveLength(1);
        expect(skipped).toBe(2);
    });

    it('restaura una ruta sin `actions`', () => {
        const files = unzipSync(buildBackupZip([plan], 5));
        const path = Object.keys(files).find((f) => f.endsWith('/ruta.json'));
        const route = JSON.parse(strFromU8(files[path]));
        route.sections.forEach((s) => delete s.actions);
        files[path] = strToU8(JSON.stringify(route));
        const { plans, skipped } = readBackupZip(zipSync(files));
        expect(skipped).toBe(0);
        expect(plans[0].content.sections[0].actions).toEqual([]);
    });

    it('falla si no es un ZIP', () => {
        expect(() => readBackupZip(strToU8('hola'))).toThrow();
    });
});
