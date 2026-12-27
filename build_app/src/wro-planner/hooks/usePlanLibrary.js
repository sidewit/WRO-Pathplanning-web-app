/**
 * Biblioteca de planificaciones: abre, guarda sola, crea, renombra, borra y respalda.
 *
 * `content` es lo que hay en pantalla y `applyContent` lo reemplaza. Ambos cambios
 * (contenido y planificación abierta) se hacen en el mismo lote de React, así nunca
 * se guarda el contenido de una planificación dentro de otra.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import * as storage from '../domain/planStorage';
import { buildBackupZip, readBackupZip } from '../domain/planBackup';
import { nextDefaultName, uniqueName } from '../domain/planModel';

const SAVE_DELAY_MS = 300;

const newId = () => `plan_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;

const sameContent = (a, b) => Boolean(a && b) && Object.keys(a).every(key => Object.is(a[key], b[key]));

const byRecent = (a, b) => b.updatedAt - a.updatedAt;

export function usePlanLibrary({ content, applyContent }) {
    // 'loading' | 'ready' | 'unavailable' (sin IndexedDB: la app funciona sin guardar)
    const [phase, setPhase] = useState('loading');
    const [plans, setPlans] = useState([]);
    const [currentId, setCurrentId] = useState(null);
    const [saveState, setSaveState] = useState('saved'); // 'saved' | 'saving' | 'error'
    const [lastBackup, setLastBackup] = useState(null);
    const [isFirstPlan, setIsFirstPlan] = useState(false);

    const contentRef = useRef(content);
    contentRef.current = content;
    const applyRef = useRef(applyContent);
    applyRef.current = applyContent;

    const currentRef = useRef(null); // registro de la planificación abierta
    const releaseRef = useRef(null);
    const baselineRef = useRef(null); // contenido ya guardado
    const timerRef = useRef(null);
    const pendingRef = useRef(null); // registro que espera ser escrito
    const writesRef = useRef(Promise.resolve(true));
    const startedRef = useRef(false);
    const busyRef = useRef(false);

    const refresh = useCallback(async () => {
        setPlans((await storage.listPlans()).sort(byRecent));
    }, []);

    /** Escribe ya lo pendiente. Resuelve false si no se pudo guardar. */
    const flush = useCallback(() => {
        clearTimeout(timerRef.current);
        const record = pendingRef.current;
        if (!record) return writesRef.current;
        pendingRef.current = null;
        writesRef.current = writesRef.current
            .then(() => storage.putPlan(record))
            .then(() => {
                if (!pendingRef.current) setSaveState('saved');
                setPlans(list => [record, ...list.filter(p => p.id !== record.id)].sort(byRecent));
                return true;
            })
            .catch((err) => {
                console.error('No se pudo guardar la planificación', err);
                // Se reintenta con el siguiente cambio o al volver a llamar flush.
                if (!pendingRef.current) pendingRef.current = record;
                setSaveState('error');
                return false;
            });
        return writesRef.current;
    }, []);

    /** Deja `record` como planificación abierta (ya reservada con `release`). */
    const show = useCallback((record, release) => {
        releaseRef.current?.();
        releaseRef.current = release;
        currentRef.current = record;
        baselineRef.current = null;
        applyRef.current(record.content);
        setCurrentId(record.id);
        setSaveState('saved');
        storage.setMeta('lastPlanId', record.id).catch(() => {});
    }, []);

    const makeRecord = (name, planContent) => {
        const now = Date.now();
        return { id: newId(), name, createdAt: now, updatedAt: now, content: planContent };
    };

    // Carga inicial: la última planificación abierta, otra libre o una nueva.
    useEffect(() => {
        if (startedRef.current) return;
        startedRef.current = true;
        (async () => {
            try {
                const all = (await storage.listPlans()).sort(byRecent);
                const lastId = await storage.getMeta('lastPlanId');
                setLastBackup(await storage.getMeta('lastBackup') ?? null);
                const candidates = [...all.filter(p => p.id === lastId), ...all.filter(p => p.id !== lastId)];
                let opened = false;
                for (const record of candidates) {
                    const release = await storage.lockPlan(record.id);
                    if (release) {
                        show(record, release);
                        opened = true;
                        break;
                    }
                }
                if (!opened) {
                    const record = makeRecord(nextDefaultName(all.map(p => p.name)), contentRef.current);
                    // Con otra pestaña abierta, la nueva empieza sin ruta.
                    if (all.length) record.content = { ...candidates[0].content, sections: contentRef.current.sections, obstacles: [], missions: [] };
                    const release = await storage.lockPlan(record.id);
                    await storage.putPlan(record);
                    show(record, release);
                    setIsFirstPlan(true);
                }
                await refresh();
                storage.requestPersistence();
                setPhase('ready');
            } catch (err) {
                console.error('Almacenamiento no disponible', err);
                setPhase('unavailable');
            }
        })();
    }, [show, refresh]);

    // Guardado automático
    useEffect(() => {
        const record = currentRef.current;
        if (!record || record.id !== currentId) return;
        if (!baselineRef.current) {
            baselineRef.current = content;
            return;
        }
        if (sameContent(baselineRef.current, content)) return;
        baselineRef.current = content;
        const next = { ...record, updatedAt: Date.now(), content };
        currentRef.current = next;
        pendingRef.current = next;
        setSaveState('saving');
        clearTimeout(timerRef.current);
        timerRef.current = setTimeout(flush, SAVE_DELAY_MS);
    }, [content, currentId, flush]);

    useEffect(() => {
        const onHide = () => { flush(); };
        const onBeforeUnload = (e) => {
            if (!pendingRef.current) return;
            flush();
            e.preventDefault();
            e.returnValue = '';
        };
        window.addEventListener('pagehide', onHide);
        document.addEventListener('visibilitychange', onHide);
        window.addEventListener('beforeunload', onBeforeUnload);
        return () => {
            window.removeEventListener('pagehide', onHide);
            document.removeEventListener('visibilitychange', onHide);
            window.removeEventListener('beforeunload', onBeforeUnload);
        };
    }, [flush]);

    /** Una sola operación a la vez: un doble clic no crea ni abre dos veces. */
    const exclusive = useCallback(async (action) => {
        if (busyRef.current) return 'busy';
        busyRef.current = true;
        try {
            return await action();
        } finally {
            busyRef.current = false;
        }
    }, []);

    /** 'ok' | 'busy' | 'locked' (abierta en otra pestaña) | 'unsaved' (la actual no se pudo guardar) | 'missing' */
    const open = useCallback((id) => exclusive(async () => {
        if (id === currentRef.current?.id) return 'ok';
        if (!await flush()) return 'unsaved';
        const release = await storage.lockPlan(id);
        if (!release) return 'locked';
        const record = await storage.getPlan(id);
        if (!record) {
            release();
            await refresh();
            return 'missing';
        }
        show(record, release);
        return 'ok';
    }), [exclusive, flush, show, refresh]);

    const createNow = useCallback(async (planContent, name) => {
        if (!await flush()) return 'unsaved';
        const names = (await storage.listPlans()).map(p => p.name);
        const record = makeRecord(name ? uniqueName(name, names) : nextDefaultName(names), planContent);
        await storage.putPlan(record);
        show(record, await storage.lockPlan(record.id));
        await refresh();
        return 'ok';
    }, [flush, show, refresh]);

    /** Crea y abre una planificación: 'ok' | 'busy' | 'unsaved'. */
    const create = useCallback(
        (planContent, name) => exclusive(() => createNow(planContent, name)),
        [exclusive, createNow]
    );

    /** Ejecuta `change` sobre una planificación que no esté abierta en otra pestaña. */
    const withPlan = useCallback(async (id, change) => {
        const isCurrent = id === currentRef.current?.id;
        const release = isCurrent ? null : await storage.lockPlan(id);
        if (!isCurrent && !release) return 'locked';
        try {
            await change(isCurrent);
            return 'ok';
        } finally {
            release?.();
        }
    }, []);

    const rename = useCallback((id, name) => withPlan(id, async (isCurrent) => {
        if (!await flush()) throw new Error('No se pudo guardar');
        const record = isCurrent ? currentRef.current : await storage.getPlan(id);
        const names = (await storage.listPlans()).filter(p => p.id !== id).map(p => p.name);
        const next = { ...record, name: uniqueName(name, names) };
        await storage.putPlan(next);
        if (isCurrent) currentRef.current = next;
        await refresh();
    }), [withPlan, flush, refresh]);

    /** La abierta se toma de la memoria: así va al día aunque guardar haya fallado. */
    const get = useCallback(async (id) => {
        await flush();
        return id === currentRef.current?.id ? currentRef.current : storage.getPlan(id);
    }, [flush]);

    const readAll = useCallback(async () => {
        await flush();
        const current = currentRef.current;
        const stored = await storage.listPlans();
        return (current ? [current, ...stored.filter(p => p.id !== current.id)] : stored).sort(byRecent);
    }, [flush]);

    const duplicate = useCallback((id) => exclusive(async () => {
        const source = await get(id);
        const names = (await storage.listPlans()).map(p => p.name);
        await storage.putPlan(makeRecord(uniqueName(`${source.name} (copia)`, names), source.content));
        await refresh();
    }), [exclusive, get, refresh]);

    /** Borra. Si era la abierta, abre otra libre o una vacía hecha con `emptyContent()`. */
    const remove = useCallback((id, emptyContent) => exclusive(() => withPlan(id, async (isCurrent) => {
        if (isCurrent) {
            clearTimeout(timerRef.current);
            await writesRef.current;
        }
        try {
            await storage.deletePlan(id);
        } catch (err) {
            flush(); // sigue abierta: se escribe lo que faltaba
            throw err;
        }
        if (isCurrent) {
            pendingRef.current = null;
            currentRef.current = null;
            try {
                const rest = (await storage.listPlans()).sort(byRecent);
                let opened = false;
                for (const record of rest) {
                    const release = await storage.lockPlan(record.id);
                    if (release) {
                        show(record, release);
                        opened = true;
                        break;
                    }
                }
                if (!opened && await createNow(emptyContent(), null) !== 'ok') throw new Error('No se pudo crear');
            } catch (err) {
                // Lo que quedó en pantalla pasa a ser una planificación nueva, pendiente de guardar.
                if (!currentRef.current) {
                    const record = makeRecord(nextDefaultName([]), contentRef.current);
                    currentRef.current = record;
                    pendingRef.current = record;
                    baselineRef.current = contentRef.current;
                    setCurrentId(record.id);
                    setSaveState('error');
                }
                throw err;
            }
        }
        await refresh();
    })), [exclusive, withPlan, flush, show, createNow, refresh]);

    const exportBackup = useCallback(async () => {
        const now = Date.now();
        const bytes = buildBackupZip(await readAll(), now);
        storage.setMeta('lastBackup', now).catch(() => {});
        setLastBackup(now);
        return bytes;
    }, [readAll]);

    /** Añade las planificaciones del ZIP; nunca reemplaza las que ya hay. */
    const importBackup = useCallback(async (bytes) => {
        const { plans: found, skipped } = readBackupZip(bytes);
        const names = (await storage.listPlans()).map(p => p.name);
        const records = found.map((plan) => {
            const name = uniqueName(plan.name, names);
            names.push(name);
            return { ...plan, id: newId(), name };
        });
        await storage.putPlans(records);
        await refresh();
        return { added: records.length, skipped };
    }, [refresh]);

    return {
        phase,
        plans,
        currentId,
        currentName: plans.find(p => p.id === currentId)?.name ?? '',
        saveState,
        lastBackup,
        isFirstPlan,
        refresh,
        flush,
        open,
        create,
        rename,
        duplicate,
        remove,
        get,
        exportBackup,
        importBackup,
    };
}
