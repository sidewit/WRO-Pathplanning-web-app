import { describe, expect, it } from "vitest";
import { buildCodesimRoute, buildCodesimUrl } from "./codesimExport";

const start = { x: 100, y: 100, theta: 0 };
const section = (id, points, extra = {}) => ({ id, name: id, isVisible: true, points, ...extra });
const moves = (route) => route.sections.flatMap((s) => s.moves);

describe("buildCodesimRoute", () => {
    it("da rectas en mm y giro positivo a la derecha (hacia abajo en el tapete)", () => {
        const route = buildCodesimRoute([section("a", [{ id: "1", x: 300, y: 100 }, { id: "2", x: 300, y: 250 }])], start);
        expect(route.start).toEqual({ x: 100, y: 100, heading: 0 });
        expect(moves(route)).toEqual([
            { type: "straight", distance: 200 },
            { type: "turn", angle: 90 },
            { type: "straight", distance: 150 },
        ]);
    });

    it("la reversa va con distancia negativa y sin giro si queda detrás", () => {
        const route = buildCodesimRoute([section("a", [{ id: "1", x: 40, y: 100, reverse: true }])], start);
        expect(moves(route)).toEqual([{ type: "straight", distance: -60 }]);
    });

    it("omite las secciones ocultas y sigue desde el último punto visible", () => {
        const route = buildCodesimRoute([
            section("a", [{ id: "1", x: 200, y: 100 }]),
            section("oculta", [{ id: "2", x: 200, y: 900 }], { isVisible: false }),
            section("b", [{ id: "3", x: 250, y: 100 }]),
        ], start);
        expect(route.sections).toEqual([
            { name: "a", moves: [{ type: "straight", distance: 100 }] },
            { name: "b", moves: [{ type: "straight", distance: 50 }] },
        ]);
    });

    it("no usa `actions`, que dependen de la unidad de la interfaz", () => {
        const route = buildCodesimRoute(
            [section("a", [{ id: "1", x: 200, y: 100 }], { actions: [{ type: "move", distance: 10 }] })],
            start,
        );
        expect(moves(route)).toEqual([{ type: "straight", distance: 100 }]);
    });

    it("devuelve null si no hay movimientos", () => {
        expect(buildCodesimRoute([section("a", [])], start)).toBeNull();
    });

    it("la URL lleva la misma ruta en #ruta=", () => {
        const route = buildCodesimRoute([section("Sección 1", [{ id: "1", x: 200, y: 100 }])], start);
        const url = buildCodesimUrl(route);
        expect(url.startsWith("/codesim/#ruta=")).toBe(true);
        expect(JSON.parse(decodeURIComponent(url.split("#ruta=")[1]))).toEqual(route);
    });
});
