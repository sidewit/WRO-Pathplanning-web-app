import { describe, it, expect } from 'vitest';
import { calculateRouteInstructions, flattenSectionsToWaypoints } from './pathCalculator';
import { pointsFromActions, buildActionsFromPolyline, getPoseAfterActions } from './geometry';
import { recalcSectionsFromPointsStable } from './sections_stable';
import { buildCodesimRoute } from './codesimExport';
import { buildMissionData, toJson } from './planModel';
import { keepPointData, otherSide, turnSideFor } from './turn';
import { buildMovePreview } from './movePreview';

const same = (v) => v;
const start = { x: 0, y: 0, theta: 0 };
const move = { type: 'move', distance: 100 };
const route = (...angles) => angles.flatMap((angle) => [{ type: 'rotate', angle }, move]);
const angles = (points, pose = start) => buildActionsFromPolyline(points, pose, same).filter(a => a.type === 'rotate').map(a => a.angle);
const sectionOf = (points, extra) => ({ id: 's', name: 'S', color: '#000', isVisible: true, points, actions: [], ...extra });

describe('sentido de giro', () => {
    it('sin elegir nada gira por el lado corto, como antes', () => {
        const points = [{ x: 100, y: -100 }];
        expect(angles(points)).toEqual([-45]);
        expect(calculateRouteInstructions(start, points).instructions[0].value).toBe(-45);
    });

    it('el giro largo se conserva al recalcular desde los puntos', () => {
        for (const wanted of [315, -315, 270, -181, -180, 45, -90, 180]) {
            const points = pointsFromActions(route(wanted), start, same);
            expect(angles(points)).toEqual([wanted]);
            const flat = flattenSectionsToWaypoints([sectionOf(points)]);
            expect(calculateRouteInstructions(start, flat).instructions[0].value).toBe(wanted);
        }
    });

    it('una media vuelta no obliga a dar casi la vuelta al mover el punto', () => {
        for (const wanted of [180, -180]) {
            const [point] = pointsFromActions(route(wanted), start, same);
            const [moved] = angles([{ ...point, heading: undefined, y: wanted > 0 ? -2 : 2 }]);
            expect(Math.abs(moved)).toBeLessThan(180);
        }
    });

    it('volver al lado corto borra la preferencia', () => {
        expect(otherSide(45)).toBe(-315);
        expect(otherSide(-315)).toBe(45);
        expect(pointsFromActions(route(45), start, same)[0].turn).toBeUndefined();
        expect(turnSideFor(315)).toBe('right');
    });

    it('el lado largo no mueve los puntos ni cambia los giros siguientes', () => {
        const short = pointsFromActions(route(45, -90), start, same);
        const long = pointsFromActions(route(-315, -90), start, same);
        long.forEach((p, i) => {
            expect(p.x).toBeCloseTo(short[i].x, 6);
            expect(p.y).toBeCloseTo(short[i].y, 6);
        });
        expect(angles(long)).toEqual([-315, -90]);
    });

    it('un punto ya alineado no da una vuelta completa', () => {
        expect(angles([{ x: 100, y: 0.1, turn: 'left' }])).toEqual([0.06]);
        expect(angles([{ x: 100, y: 0, turn: 'right' }])).toEqual([]);
    });

    it('reversa con lado elegido', () => {
        const points = pointsFromActions([{ type: 'rotate', angle: 300 }, { type: 'move', distance: -100 }], start, same);
        expect(points[0]).toMatchObject({ reverse: true, turn: 'right' });
        expect(angles(points)).toEqual([300]);
    });

    it('sobrevive a guardar, cargar y recalcular', () => {
        const points = pointsFromActions(route(-315), start, same);
        const file = JSON.parse(toJson(buildMissionData({ sections: [sectionOf(points)], initialPose: start }, 1)));
        const [loaded] = recalcSectionsFromPointsStable({ sections: file.sections, initialPose: start, unitToPx: same, pxToUnit: same });
        expect(loaded.actions[0]).toEqual({ type: 'rotate', angle: -315 });
        expect(getPoseAfterActions(start, loaded.actions, same).theta).toBeCloseTo(Math.PI / 4, 5);
    });

    it('CodeSim recibe el giro elegido', () => {
        const points = pointsFromActions(route(-315), start, same);
        expect(buildCodesimRoute([sectionOf(points)], start).sections[0].moves[0]).toEqual({ type: 'turn', angle: -315 });
    });

    it('editar un valor conserva nombre y pausa del punto', () => {
        const old = [{ id: 'p1', label: 'S1-A', displayName: 'Base', pauseOnArrival: true, turn: 'left', x: 1, y: 1 }];
        const [point] = keepPointData(old, pointsFromActions(route(45), start, same));
        expect(point).toMatchObject({ id: 'p1', label: 'S1-A', displayName: 'Base', pauseOnArrival: true });
        expect(point.turn).toBeUndefined();
    });
});

describe('vista previa', () => {
    const sections = [sectionOf([], { actions: route(45) })];
    const at = (index, draft = null) => buildMovePreview(sections, start, { sectionId: 's', index, draft }, same);

    it('muestra el resultado del número que se escribe', () => {
        expect(at(1, 40)).toMatchObject({ type: 'move', value: 40, currentValue: 100 });
        expect(at(1, 40).next.x).toBeCloseTo(40 * Math.SQRT1_2, 5);
        expect(at(1).next).toEqual(at(1).current);
        expect(at(0, 90).next.theta).toBeCloseTo(Math.PI / 2, 5);
    });

    it('no muestra nada si el movimiento ya no existe', () => {
        expect(at(9)).toBeNull();
        expect(buildMovePreview(sections, start, null, same)).toBeNull();
    });
});
