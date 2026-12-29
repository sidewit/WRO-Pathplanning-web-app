import { describe, it, expect } from 'vitest';
import { sectionRun, addsCollision, completeSections, nextNumberedName } from './routeGuards';

describe('routeGuards', () => {
    it('la sección empieza donde la deja la ruta dibujada', () => {
        const waypoints = [{ sectionId: 'b' }, { sectionId: 'b' }, { sectionId: 'c' }];
        const poses = [0, 1, 2, 3].map((x) => ({ x, y: 0, theta: 0 }));
        expect(sectionRun(waypoints, poses, 'b')).toEqual({ startPose: poses[0], endPose: poses[2] });
        expect(sectionRun(waypoints, poses, 'c')).toEqual({ startPose: poses[2], endPose: poses[3] });
        expect(sectionRun(waypoints, poses, 'oculta')).toBeNull();
    });

    it('solo cuenta los choques nuevos', () => {
        const start = { x: 0, y: 0, theta: 0 };
        const obstacles = [{ x: 100, y: 0, w: 10, h: 10 }];
        const robot = { width: 4, length: 4 };
        const route = (...xs) => [{ points: xs.map((x) => ({ x, y: 0 })) }];
        expect(addsCollision(route(50), route(200), start, obstacles, robot, 0)).toBe(true);
        expect(addsCollision(route(200), route(210), start, obstacles, robot, 0)).toBe(false);
        expect(addsCollision(route(200), route(50), start, obstacles, robot, 0)).toBe(false);
        // Un tramo deja de chocar y otro empieza: sigue siendo un choque nuevo.
        expect(addsCollision(route(200, 210, 220), route(50, 60, 200), start, obstacles, robot, 0)).toBe(true);
    });

    it('completa una sección sin movimientos y deja igual una completa', () => {
        const whole = { id: 'a', name: 'A', isVisible: true, points: [], actions: [] };
        expect(completeSections([whole], { x: 0, y: 0, theta: 0 }, 'cm')[0]).toBe(whole);
        const [fixed] = completeSections([{ points: [{ x: 100, y: 0 }] }], { x: 0, y: 0, theta: 0 }, 'cm');
        expect(fixed).toMatchObject({ name: 'Sección 1', isVisible: true, actions: [{ type: 'move', distance: 10 }] });
    });

    it('no repite nombres', () => {
        expect(nextNumberedName('Sección ', ['Sección 1', 'Sección 3'])).toBe('Sección 4');
        expect(nextNumberedName('M', ['M2'])).toBe('M3');
        expect(nextNumberedName('M', [])).toBe('M1');
    });
});
