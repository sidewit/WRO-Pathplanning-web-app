/* Ayudas del tester: la misma acción en escritorio y en celular. */
import { test as base, expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';

export { expect };

/** El tutorial de inicio solo sale en sus propias pruebas. */
const sinTutorial = (page) => page.addInitScript(() => localStorage.setItem('sidelab.tutorial.v1', 'visto'));

/** Toda prueba falla si la app lanza un error o escribe uno en la consola. */
export const test = base.extend({
    conTutorial: [false, { option: true }],
    tutorial: [async ({ page, conTutorial }, use) => {
        if (!conTutorial) await sinTutorial(page);
        await use();
    }, { auto: true }],
    errores: [async ({ page }, use) => {
        const errores = [];
        page.on('pageerror', (e) => errores.push(e.message));
        page.on('console', (m) => {
            if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errores.push(m.text());
        });
        await use(errores);
        expect(errores, 'errores en la consola').toEqual([]);
    }, { auto: true }],
});

export const MAT = { w: 2362, h: 1143 };
export const esCelular = () => test.info().project.name.startsWith('celular');
export const esVertical = () => test.info().project.name === 'celular-vertical';
export const esAcostado = () => test.info().project.name === 'celular-acostado';

export const boton = (page, name, opciones = {}) => page.getByRole('button', { name, ...opciones });
export const lienzo = (page) => page.locator('canvas').first();

export async function abrir(page) {
    await page.goto('/');
    await boton(page, 'Guardar y continuar').click();
    await esperarLienzo(page);
}

export async function esperarLienzo(page) {
    await expect.poll(async () => (await lienzo(page).boundingBox())?.width ?? 0).toBeGreaterThan(250);
    // Espera a que el tapete (imagen) esté dibujado.
    await expect.poll(() => lienzo(page).evaluate((c) => {
        const d = c.getContext('2d').getImageData(c.width - 20, c.height - 20, 1, 1).data;
        return d[3];
    })).toBe(255);
}

/** Posición en pantalla de un punto del tapete dado en milímetros. */
export async function enPantalla(page, x, y) {
    const b = await lienzo(page).boundingBox();
    return { x: b.x + (x / MAT.w) * b.width, y: b.y + (y / MAT.h) * b.height };
}

export async function tocar(page, x, y) {
    const p = await enPantalla(page, x, y);
    if (esCelular()) await page.touchscreen.tap(p.x, p.y);
    else await page.mouse.click(p.x, p.y);
}

export async function arrastrar(page, [x1, y1], [x2, y2], opciones = {}) {
    const a = await enPantalla(page, x1, y1);
    const b = await enPantalla(page, x2, y2);
    await page.mouse.move(a.x, a.y);
    await page.mouse.down(opciones);
    await page.mouse.move(b.x, b.y, { steps: 8 });
    await page.mouse.up(opciones);
}

export const foto = (page) => lienzo(page).evaluate((c) => c.toDataURL());

export const abrirMas = (page) => boton(page, 'Más opciones').or(boton(page, 'Más', { exact: true })).first().click();
export const hoja = (page) => page.getByRole('dialog', { name: 'Más opciones' });

/** Opciones de los menús Archivo y Ayuda (escritorio) o de «Más» (celular). */
export async function menu(page, nombre) {
    if (esCelular()) {
        await abrirMas(page);
        const item = nombre === 'Opciones' ? '⚙ Opciones' : nombre;
        await hoja(page).getByRole('button', { name: item, exact: true }).click();
        return;
    }
    if (nombre === 'Opciones') return boton(page, '⚙ Opciones').click();
    if (nombre === 'Mis planificaciones') return page.getByTitle('Mis planificaciones').click();
    const ayuda = ['Ver tutorial', 'Manual de uso', 'Atajos de teclado'].includes(nombre);
    await boton(page, ayuda ? '? Ayuda ▾' : 'Archivo ▾').click();
    await page.locator('.sl-menu__list').getByRole('button', { name: nombre, exact: true }).click();
}

export async function descargar(page, accion) {
    const [download] = await Promise.all([page.waitForEvent('download'), accion()]);
    const ruta = await download.path();
    return { nombre: download.suggestedFilename(), bytes: await readFile(ruta), ruta };
}

export async function descargarJson(page, nombre) {
    const archivo = await descargar(page, () => menu(page, nombre));
    return { ...archivo, datos: JSON.parse(archivo.bytes.toString('utf8')) };
}

export const ruta = async (page) => (await descargarJson(page, 'Guardar ruta')).datos;
export const puntos = async (page) => (await ruta(page)).sections.flatMap((s) => s.points);

/** Elige un archivo desde el menú, como lo haría una persona. */
export async function cargar(page, nombre, archivo) {
    const [selector] = await Promise.all([page.waitForEvent('filechooser'), menu(page, nombre)]);
    await selector.setFiles(archivo);
}

export const jsonArchivo = (name, datos) => ({
    name, mimeType: 'application/json', buffer: Buffer.from(typeof datos === 'string' ? datos : JSON.stringify(datos)),
});

export async function deshacer(page) { await boton(page, 'Deshacer', { exact: true }).click(); }

export async function rehacer(page) {
    if (!esAcostado()) return boton(page, 'Rehacer', { exact: true }).click();
    await abrirMas(page);
    await boton(page, '↷ Rehacer').click();
}

export async function anadir(page, que) {
    await boton(page, esCelular() ? (esAcostado() ? 'Añadir' : '＋ Añadir') : '＋ Añadir ▾', { exact: true }).click();
    await boton(page, que).click();
}

/** Lista de movimientos: en celular vertical siempre está a la vista. */
export async function abrirMovimientos(page) {
    const panel = page.locator('.sections-panel');
    if (await panel.isVisible()) return panel;
    if (esAcostado()) await boton(page, 'Pasos', { exact: true }).click();
    else await boton(page, /Movimientos ·/).click();
    await expect(panel).toBeVisible();
    return panel;
}

export async function cerrarMovimientos(page) {
    if (esVertical() || !(await page.locator('.sections-panel').isVisible())) return;
    await boton(page, 'Cerrar movimientos').click();
}

export async function referencia(page, nombre) {
    if (esCelular()) {
        await abrirMas(page);
        await hoja(page).getByRole('button', { name: nombre }).click();
        await boton(page, 'Cerrar', { exact: true }).click();
    } else {
        await boton(page, nombre, { exact: true }).click();
    }
}

export async function velocidadMaxima(page) {
    if (esCelular()) {
        await abrirMas(page);
        await page.getByRole('slider', { name: 'Velocidad' }).fill('5');
        await boton(page, 'Cerrar', { exact: true }).click();
    } else {
        await page.getByRole('slider', { name: 'Velocidad' }).fill('5');
    }
}

export async function mantener(page, locator) {
    await locator.hover();
    await page.mouse.down();
    await page.waitForTimeout(550);
    await page.mouse.up();
}

export const aviso = (page) => page.getByRole('alertdialog');
export const opciones = (page) => page.locator('.options-drawer');
export const PNG = {
    name: 'punto.png',
    mimeType: 'image/png',
    buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFBQIAX8jx0gAAAABJRU5ErkJggg==', 'base64'),
};

/**
 * Dos tramos: de la salida (354, 354) a la derecha y luego hacia abajo.
 * Salen 4 movimientos: giro (casi 0°, por la cuadrícula), avance, giro y avance.
 */
export async function dibujarDosTramos(page) {
    await cerrarMovimientos(page);
    await tocar(page, 1100, 354);
    await tocar(page, 1100, 800);
}
