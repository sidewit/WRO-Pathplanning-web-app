/**
 * Planificaciones guardadas en este navegador (IndexedDB) y bloqueo entre pestañas.
 */
const DB_NAME = 'sidelab-path-planner';
const PLANS = 'plans';
const META = 'meta';

let dbPromise = null;

function openDb() {
    if (!dbPromise) {
        dbPromise = new Promise((resolve, reject) => {
            const request = indexedDB.open(DB_NAME, 1);
            request.onupgradeneeded = () => {
                request.result.createObjectStore(PLANS, { keyPath: 'id' });
                request.result.createObjectStore(META);
            };
            request.onsuccess = () => {
                const db = request.result;
                db.onversionchange = () => { db.close(); dbPromise = null; };
                resolve(db);
            };
            request.onerror = () => reject(request.error);
        }).catch((err) => { dbPromise = null; throw err; });
    }
    return dbPromise;
}

/** Ejecuta una operación y resuelve cuando la transacción termina de verdad. */
async function run(store, mode, operation) {
    const db = await openDb();
    return new Promise((resolve, reject) => {
        const tx = db.transaction(store, mode);
        const request = operation(tx.objectStore(store));
        tx.oncomplete = () => resolve(request?.result);
        tx.onerror = () => reject(tx.error);
        tx.onabort = () => reject(tx.error);
    });
}

export const listPlans = () => run(PLANS, 'readonly', s => s.getAll());
export const getPlan = (id) => run(PLANS, 'readonly', s => s.get(id));
export const putPlan = (plan) => run(PLANS, 'readwrite', s => s.put(plan));
export const putPlans = (plans) => run(PLANS, 'readwrite', s => { plans.forEach(p => s.put(p)); });
export const deletePlan = (id) => run(PLANS, 'readwrite', s => s.delete(id));
export const getMeta = (key) => run(META, 'readonly', s => s.get(key));
export const setMeta = (key, value) => run(META, 'readwrite', s => s.put(value, key));

/** Pide al navegador no borrar los datos por falta de espacio. Puede negarse. */
export function requestPersistence() {
    navigator.storage?.persist?.().catch(() => {});
}

/**
 * Reserva una planificación para esta pestaña.
 * Devuelve la función para soltarla, o null si otra pestaña la tiene abierta.
 */
export function lockPlan(id) {
    if (!navigator.locks) return Promise.resolve(() => {});
    return new Promise((resolve, reject) => {
        navigator.locks.request(`sidelab-plan-${id}`, { ifAvailable: true }, (lock) => {
            if (!lock) {
                resolve(null);
                return undefined;
            }
            return new Promise((release) => resolve(release));
        }).catch(reject);
    });
}
