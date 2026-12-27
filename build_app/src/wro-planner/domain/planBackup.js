/**
 * Respaldo de todas las planificaciones en un ZIP. Cada carpeta lleva los tres JSON
 * de siempre (ruta, obstáculos, marcas), más el nombre y la imagen de fondo propia.
 */
import { zipSync, unzipSync, strToU8, strFromU8 } from 'fflate';
import { buildMissionData, buildObstaclesData, buildMissionsData, toJson, safeFileName } from './planModel';
import { normalizeSectionLabels } from './waypointLabels';

const dataUrlToFile = (dataUrl) => {
    const match = /^data:image\/([a-z0-9+.-]+);base64,(.*)$/is.exec(dataUrl || '');
    if (!match) return null;
    const bytes = Uint8Array.from(atob(match[2]), c => c.charCodeAt(0));
    return { name: `fondo.${match[1].toLowerCase()}`, bytes };
};

const fileToDataUrl = (name, bytes) => {
    let binary = '';
    for (let i = 0; i < bytes.length; i += 0x8000) {
        binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
    }
    return `data:image/${name.slice(name.lastIndexOf('.') + 1)};base64,${btoa(binary)}`;
};

export function buildBackupZip(plans, timestamp = Date.now()) {
    const files = {};
    plans.forEach((plan, i) => {
        const dir = `${String(i + 1).padStart(3, '0')} ${safeFileName(plan.name)}`;
        const { content } = plan;
        const image = dataUrlToFile(content.bgImage);
        files[`${dir}/ruta.json`] = strToU8(toJson(buildMissionData(content, timestamp)));
        files[`${dir}/obstaculos.json`] = strToU8(toJson(buildObstaclesData(content.obstacles)));
        files[`${dir}/marcas.json`] = strToU8(toJson(buildMissionsData(content.missions, timestamp)));
        files[`${dir}/planificacion.json`] = strToU8(toJson({
            name: plan.name,
            createdAt: plan.createdAt,
            updatedAt: plan.updatedAt,
            bgOpacity: content.bgOpacity,
            background: image?.name ?? null
        }));
        if (image) files[`${dir}/${image.name}`] = [image.bytes, { level: 0 }];
    });
    return zipSync(files);
}

const isObject = (v) => Boolean(v) && typeof v === 'object' && !Array.isArray(v);
const listOfObjects = (v) => Array.isArray(v) && v.every(isObject);

/**
 * Lee un respaldo. Devuelve las planificaciones válidas y cuántas carpetas se descartaron.
 * Lanza un error si el archivo no es un ZIP.
 */
export function readBackupZip(bytes) {
    const files = unzipSync(bytes);
    const json = (path) => (files[path] ? JSON.parse(strFromU8(files[path])) : null);
    const plans = [];
    let skipped = 0;

    Object.keys(files)
        .filter(path => path.endsWith('/ruta.json') && !path.startsWith('__MACOSX/'))
        .sort()
        .forEach((path) => {
            const dir = path.slice(0, -'/ruta.json'.length);
            try {
                const route = json(path);
                const info = json(`${dir}/planificacion.json`) ?? {};
                const obstacles = json(`${dir}/obstaculos.json`)?.obstacles ?? [];
                const missions = json(`${dir}/marcas.json`)?.missions ?? [];
                const valid = route?.coordSystem === 'mm'
                    && listOfObjects(route.sections) && route.sections.length > 0
                    && route.sections.every(s => listOfObjects(s.points) && (s.actions === undefined || listOfObjects(s.actions)))
                    && isObject(route.initialPose) && isObject(route.robot) && isObject(route.grid)
                    && listOfObjects(obstacles) && listOfObjects(missions);
                if (!valid) throw new Error('Carpeta incompleta');
                const image = info.background ? files[`${dir}/${info.background}`] : null;
                plans.push({
                    name: typeof info.name === 'string' ? info.name : dir.slice(dir.lastIndexOf('/') + 1),
                    createdAt: Number(info.createdAt) || Date.now(),
                    updatedAt: Number(info.updatedAt) || Date.now(),
                    content: {
                        fieldKey: String(route.fieldKey),
                        grid: route.grid,
                        robot: route.robot,
                        initialPose: route.initialPose,
                        // `actions` es opcional en el formato de ruta.
                        sections: normalizeSectionLabels(route.sections).map(s => ({ ...s, actions: s.actions ?? [] })),
                        unit: route.unit === 'mm' ? 'mm' : 'cm',
                        obstacles,
                        missions,
                        bgOpacity: typeof info.bgOpacity === 'number' ? info.bgOpacity : 1,
                        bgImage: image ? fileToDataUrl(info.background, image) : null
                    }
                });
            } catch (err) {
                console.warn('Planificación no válida en el respaldo', dir, err);
                skipped += 1;
            }
        });

    return { plans, skipped };
}
