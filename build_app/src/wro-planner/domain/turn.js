/**
 * Sentido de giro elegido por el usuario.
 *
 * Por defecto el robot gira por el lado corto. Si un punto lleva `turn: 'left'`
 * o `'right'`, para llegar a él gira siempre hacia ese lado, aunque sea el largo.
 * `'left180'` / `'right180'` solo desempatan una media vuelta: fuera de ese caso
 * se gira por el lado corto.
 */

/** Por debajo de esto (grados) no hay giro que forzar: evita vueltas de 360° por ruido. */
export const TURN_EPS_DEG = 0.5;

const EPS_RAD = (TURN_EPS_DEG * Math.PI) / 180;

/**
 * @param {number} short - Giro corto en radianes, en (-π, π]. Positivo = derecha.
 * @param {'left'|'right'|undefined} side
 * @returns {number} Giro en radianes hacia el lado pedido.
 */
export const applyTurnSide = (short, side) => {
    if (side === 'left' && short > EPS_RAD) return short - 2 * Math.PI;
    if (side === 'right' && short < -EPS_RAD) return short + 2 * Math.PI;
    if (side === 'left180' && short > Math.PI - EPS_RAD) return short - 2 * Math.PI;
    if (side === 'right180' && short < EPS_RAD - Math.PI) return short + 2 * Math.PI;
    return short;
};

/**
 * Lado que hay que guardar para que un giro escrito en grados se conserve al recalcular.
 * @param {number} degrees - Giro pedido, con signo.
 * @returns {'left'|'right'|'left180'|'right180'|undefined} undefined si el lado corto ya da ese giro.
 */
export const turnSideFor = (degrees) => {
    const turn = degrees % 360;
    if (Math.abs(turn) < 180 - 1e-6) return undefined;
    if (Math.abs(turn) < 180 + 1e-6) return turn > 0 ? 'right180' : 'left180';
    return turn > 0 ? 'right' : 'left';
};

/** El mismo giro final por el otro lado: 45 ↔ -315. */
export const otherSide = (degrees) => Number((degrees - Math.sign(degrees) * 360).toFixed(2));

/**
 * Al editar un valor en la lista, los puntos se vuelven a generar desde las acciones.
 * Si siguen siendo los mismos puntos, conserva sus datos propios (nombre, pausa...).
 */
export const keepPointData = (oldPoints = [], newPoints = []) => {
    if (oldPoints.length !== newPoints.length) return newPoints;
    return newPoints.map((point, i) => {
        const merged = { ...point };
        for (const key of ['id', 'label', 'displayName', 'pauseOnArrival', 'reference']) {
            if (oldPoints[i][key] !== undefined) merged[key] = oldPoints[i][key];
        }
        return merged;
    });
};
