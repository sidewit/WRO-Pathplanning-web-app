/**
 * Modelo de una planificación guardada y los tres archivos JSON de siempre.
 * El formato de exportación es el mismo de antes (ver EXPORT_IMPORT_FORMAT.md).
 */
import { normalizeSectionLabels } from './waypointLabels';

/** JSON de la ruta: mismas claves y mismo orden que "Guardar ruta". */
export function buildMissionData({ fieldKey, grid, robot, initialPose, sections, unit }, timestamp = Date.now()) {
    return {
        version: 2,
        timestamp,
        coordSystem: 'mm',
        fieldKey,
        grid,
        robot,
        initialPose,
        sections: normalizeSectionLabels(sections),
        unit
    };
}

export function buildObstaclesData(obstacles) {
    return { version: "1.0", coordSystem: 'mm', obstacles };
}

export function buildMissionsData(missions, timestamp = Date.now()) {
    return { version: "1.0", type: "wro-missions", timestamp, coordSystem: 'mm', missions };
}

export const toJson = (data) => JSON.stringify(data, null, 2);

export const hasRoute = (content) =>
    Boolean(content?.sections?.some(s => (s.actions?.length || 0) > 0 || (s.points?.length || 0) > 0));

/** "Planificación N" con el primer número libre. */
export function nextDefaultName(names) {
    const used = new Set(names);
    let n = 1;
    while (used.has(`Planificación ${n}`)) n += 1;
    return `Planificación ${n}`;
}

export function uniqueName(name, names) {
    const base = String(name ?? '').trim().slice(0, 80) || nextDefaultName(names);
    const used = new Set(names);
    if (!used.has(base)) return base;
    let n = 2;
    while (used.has(`${base} (${n})`)) n += 1;
    return `${base} (${n})`;
}

/** Nombre apto para archivo en Windows, macOS y Linux. */
export function safeFileName(name) {
    // eslint-disable-next-line no-control-regex
    const clean = String(name ?? '').replace(/[\\/:*?"<>|\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').trim().replace(/^\.+|\.+$/g, '');
    return clean || 'planificacion';
}

/** ¿El JSON es una ruta (y no un archivo de obstáculos o de marcas)? */
export const isMissionFile = (data) =>
    Boolean(data && typeof data === 'object' && (Array.isArray(data.sections) || data.initialPose));

/** Cada sección del archivo debe ser un objeto con su lista de puntos. */
export const hasValidSections = (data) =>
    data.sections === undefined
    || (Array.isArray(data.sections) && data.sections.every(s => s && Array.isArray(s.points)));
