/** Comprobaciones puras sobre la ruta: reproducción por sección, choques, archivos incompletos y nombres. */
import { checkPathCollision, checkRotationCollision } from './collision';
import { buildActionsFromPolyline, getPoseAfterActions } from './geometry';
import { SECTION_COLORS } from './sectionColors';

/**
 * Pose al empezar y al terminar una sección en la ruta dibujada (la que omite las ocultas).
 * @param {Array<{sectionId:string}>} waypoints - puntos de la ruta, en orden
 * @param {Array} poses - poses[0] es la salida y poses[i] la pose en el punto i-1
 * @returns {{startPose:object,endPose:object}|null}
 */
export function sectionRun(waypoints, poses, sectionId) {
    const first = waypoints.findIndex((w) => w.sectionId === sectionId);
    if (first < 0 || !poses) return null;
    let last = first;
    while (waypoints[last + 1]?.sectionId === sectionId) last += 1;
    return { startPose: { ...poses[first] }, endPose: { ...poses[last + 1] } };
}

/** Qué tramos de la ruta dibujada tocan cada obstáculo. Todo en las mismas unidades (px). */
function obstacleHits(sections, initialPose, obstacles, robot, padding) {
    const points = sections.filter((s) => s.isVisible !== false).flatMap((s) => s.points);
    return obstacles.map((obstacle) => points.map((point, i) => {
        const from = i === 0 ? initialPose : points[i - 1];
        return checkPathCollision(from, point, robot.width, [obstacle], padding)
            || checkRotationCollision(point, [obstacle], robot, padding);
    }));
}

/** ¿Algún tramo que no chocaba pasa a chocar? Lo que ya chocaba no cuenta. */
export function addsCollision(before, after, initialPose, obstacles, robot, padding) {
    const old = obstacleHits(before, initialPose, obstacles, robot, padding);
    return obstacleHits(after, initialPose, obstacles, robot, padding)
        .some((hits, o) => hits.some((hit, i) => hit && !old[o][i]));
}

/**
 * Completa lo que le falte a una sección de un archivo incompleto (la app se quedaba en blanco).
 * Las secciones completas se devuelven tal cual. Puntos y pose en mm.
 */
export function completeSections(sections, initialPose, unit) {
    const mmPerUnit = unit === 'mm' ? 1 : 10;
    const toPx = (value) => value * mmPerUnit;
    let pose = { ...initialPose };
    return sections.map((section, index) => {
        const points = Array.isArray(section.points) ? section.points : [];
        // Los respaldos en ZIP dejan la lista vacía cuando el archivo no la traía.
        const hasActions = Array.isArray(section.actions) && (section.actions.length > 0 || points.length === 0);
        const complete = Array.isArray(section.points) && hasActions
            && section.id && typeof section.name === 'string' && typeof section.isVisible === 'boolean';
        const actions = hasActions
            ? section.actions
            : buildActionsFromPolyline(points, pose, (mm) => mm / mmPerUnit);
        pose = getPoseAfterActions(pose, actions, toPx);
        if (complete) return section;
        return {
            ...section,
            id: section.id || `sec_archivo_${index + 1}`,
            name: typeof section.name === 'string' ? section.name : `Sección ${index + 1}`,
            color: section.color || SECTION_COLORS[index % SECTION_COLORS.length],
            isVisible: section.isVisible !== false,
            points,
            actions,
        };
    });
}

/** Primer «prefijo N» libre, empezando en la posición que le toca. */
export function nextNumberedName(prefix, names) {
    let n = names.length + 1;
    while (names.includes(`${prefix}${n}`)) n += 1;
    return `${prefix}${n}`;
}
