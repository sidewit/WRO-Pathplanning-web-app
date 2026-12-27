/**
 * Ruta para CodeSim: solo movimientos (giros en grados y rectas en mm).
 * Se calcula desde la pose inicial y los puntos en mm, sin usar `actions`
 * (que dependen de la unidad de la interfaz). Formato: CODESIM_ROUTE_FORMAT.md.
 */
import { RAD2DEG } from "./constants";
import { calculateRouteInstructions, flattenSectionsToWaypoints, normalizeAngle } from "./pathCalculator";

export const CODESIM_URL = "/codesim/";

const round2 = (n) => Number(n.toFixed(2));

/**
 * @param {Array} sections - Secciones con puntos en mm.
 * @param {{x:number,y:number,theta:number}} initialPose - mm y radianes.
 * @returns {object|null} null si no hay movimientos en las secciones visibles.
 */
export function buildCodesimRoute(sections, initialPose) {
    const visible = sections.filter((s) => s.isVisible);
    // Con 1 píxel por unidad y puntos en mm, las distancias salen en mm.
    const { instructions } = calculateRouteInstructions(initialPose, flattenSectionsToWaypoints(visible), 1);

    const routeSections = visible
        .map((section) => ({
            name: section.name,
            moves: instructions
                .filter((i) => i.sectionId === section.id && i.value !== 0)
                .map((i) => (i.type === "TURN"
                    ? { type: "turn", angle: i.value }
                    : { type: "straight", distance: i.direction === "reverse" ? -i.value : i.value })),
        }))
        .filter((section) => section.moves.length > 0);

    if (routeSections.length === 0) return null;

    return {
        format: "sidelab-route",
        version: 1,
        start: {
            x: round2(initialPose.x),
            y: round2(initialPose.y),
            heading: round2(normalizeAngle(initialPose.theta) * RAD2DEG),
        },
        sections: routeSections,
    };
}

export const buildCodesimUrl = (route, baseUrl = CODESIM_URL) =>
    `${baseUrl}#ruta=${encodeURIComponent(JSON.stringify(route))}`;
