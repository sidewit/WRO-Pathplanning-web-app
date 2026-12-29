/* Guardar, cargar, CodeSim, planificaciones, ayuda y volver. */
import { unzipSync } from 'fflate';
import {
    test, expect, abrir, boton, menu, cargar, jsonArchivo, puntos, descargar, descargarJson, dibujarDosTramos,
    aviso, abrirMovimientos, anadir, abrirMas, esCelular, esperarLienzo,
} from './ayudas.js';

const galeria = (page) => page.getByRole('dialog', { name: 'Mis planificaciones' });
const tarjetas = (page) => galeria(page).locator('.sl-plan');
const nombres = (page) => galeria(page).locator('.sl-plan__name');

async function opcionDePlan(page, plan, opcion) {
    await galeria(page).getByRole('button', { name: `Opciones de ${plan}`, exact: true }).click();
    await galeria(page).locator('.sl-plan__menu').getByRole('button', { name: opcion }).click();
}

async function conRuta(page) {
    await abrir(page);
    await dibujarDosTramos(page);
}

test('guardar ruta y volver a cargarla', async ({ page }) => {
    await conRuta(page);
    const { nombre, datos } = await descargarJson(page, 'Guardar ruta');
    expect(nombre).toMatch(/\.json$/);
    expect(datos).toMatchObject({ version: 2, coordSystem: 'mm', unit: 'cm' });
    await cargar(page, 'Cargar ruta', jsonArchivo('copia.json', datos));
    // La ruta cargada entra como planificación nueva, sin pisar la anterior.
    await page.waitForTimeout(800);
    await menu(page, 'Mis planificaciones');
    await expect(nombres(page)).toHaveText(['copia', 'Planificación 1']);
    await boton(page, '✕ Volver al mapa').click();
    expect(await puntos(page)).toHaveLength(2);
});

test('cargar un archivo dañado avisa y no borra nada', async ({ page, errores }) => {
    await conRuta(page);
    await cargar(page, 'Cargar ruta', jsonArchivo('malo.json', 'esto no es json'));
    await expect(aviso(page)).toContainText('Archivo inválido');
    await aviso(page).getByRole('button', { name: 'Aceptar' }).click();
    expect(await puntos(page)).toHaveLength(2);
    // La app anota este fallo en la consola a propósito.
    errores.splice(0, errores.length, ...errores.filter((e) => !e.startsWith('Error importando')));
});

test('enviar y descargar para CodeSim', async ({ page }) => {
    await page.addInitScript(() => { window.open = (url) => { window.__abierto = url; return null; }; });
    await conRuta(page);
    await menu(page, 'Enviar a CodeSim');
    const url = await page.evaluate(() => window.__abierto);
    expect(url).toContain('/codesim/#ruta=');
    const enviado = JSON.parse(decodeURIComponent(url.split('#ruta=')[1]));
    const { datos } = await descargarJson(page, 'Descargar para CodeSim');
    expect(datos).toEqual(enviado);
    expect(datos.format).toBe('sidelab-route');
    expect(datos.sections[0].moves.map((m) => m.type)).toEqual(['turn', 'straight', 'turn', 'straight']);
});

test('la ruta se guarda sola y sigue al recargar', async ({ page }) => {
    await conRuta(page);
    await page.waitForTimeout(800);
    await page.reload();
    await expect(boton(page, 'Guardar y continuar')).toHaveCount(0);
    await esperarLienzo(page);
    expect(await puntos(page)).toHaveLength(2);
});

test('planificaciones: nueva, abrir, renombrar, duplicar, exportar y borrar', async ({ page }) => {
    await conRuta(page);
    await menu(page, 'Mis planificaciones');
    await expect(tarjetas(page)).toHaveCount(1);
    await galeria(page).getByRole('button', { name: '+ Nueva planificación' }).click();
    await boton(page, 'Guardar y continuar').click();
    expect(await puntos(page)).toHaveLength(0);
    await menu(page, 'Mis planificaciones');
    await expect(tarjetas(page)).toHaveCount(2);
    await galeria(page).getByRole('button', { name: 'Abrir Planificación 1', exact: true }).click();
    await expect(galeria(page)).toHaveCount(0);
    expect(await puntos(page)).toHaveLength(2);

    await menu(page, 'Mis planificaciones');
    await opcionDePlan(page, 'Planificación 1', 'Renombrar');
    await aviso(page).getByRole('textbox').fill('Ronda A');
    await aviso(page).getByRole('button', { name: 'Guardar' }).click();
    await expect(nombres(page).filter({ hasText: 'Ronda A' })).toHaveCount(1);
    await opcionDePlan(page, 'Ronda A', 'Duplicar');
    await expect(tarjetas(page)).toHaveCount(3);
    const archivo = await descargar(page, () => opcionDePlan(page, 'Ronda A', 'Exportar'));
    expect(archivo.nombre).toBe('Ronda A.json');
    await opcionDePlan(page, 'Planificación 2', 'Borrar');
    await aviso(page).getByRole('button', { name: 'Cancelar' }).click();
    await expect(tarjetas(page)).toHaveCount(3);
    await opcionDePlan(page, 'Planificación 2', 'Borrar');
    await aviso(page).getByRole('button', { name: 'Borrar' }).click();
    await expect(tarjetas(page)).toHaveCount(2);
    await boton(page, '✕ Volver al mapa').click();
    await expect(galeria(page)).toHaveCount(0);
});

test('planificaciones: respaldar todo e importar', async ({ page }) => {
    await conRuta(page);
    await anadir(page, 'Obstáculo');
    await page.waitForTimeout(800);
    await menu(page, 'Mis planificaciones');
    const zip = await descargar(page, () => galeria(page).getByRole('button', { name: 'Respaldar todo' }).click());
    expect(Object.keys(unzipSync(zip.bytes)).some((f) => f.endsWith('/ruta.json'))).toBe(true);
    await expect(galeria(page)).toContainText('Último respaldo');
    const importar = async (archivo) => {
        const [selector] = await Promise.all([page.waitForEvent('filechooser'), galeria(page).getByRole('button', { name: 'Importar' }).click()]);
        await selector.setFiles(archivo);
    };
    await importar({ name: 'respaldo.zip', mimeType: 'application/zip', buffer: zip.bytes });
    await expect(aviso(page)).toContainText('Planificaciones añadidas: 1');
    await aviso(page).getByRole('button', { name: 'Aceptar' }).click();
    await expect(tarjetas(page)).toHaveCount(2);
    await importar(jsonArchivo('x.json', { hola: 1 }));
    await expect(aviso(page)).toContainText('no es una ruta');
    await aviso(page).getByRole('button', { name: 'Aceptar' }).click();
    await page.keyboard.press('Escape');
    await expect(galeria(page)).toHaveCount(0);
});

test('planificaciones: otra pestaña no pisa la abierta', async ({ page, context }) => {
    await conRuta(page);
    await page.waitForTimeout(800);
    const otra = await context.newPage();
    await otra.goto('/');
    // La segunda pestaña abre una planificación nueva y pide el robot.
    await boton(otra, 'Guardar y continuar').click();
    await esperarLienzo(otra);
    await menu(otra, 'Mis planificaciones');
    await galeria(otra).getByRole('button', { name: 'Abrir Planificación 1' }).click();
    await expect(aviso(otra)).toContainText('Abierta en otra pestaña');
});

test('manual de uso: abre y cierra', async ({ page }) => {
    await abrir(page);
    const manual = page.getByRole('complementary', { name: 'Manual de uso' });
    await menu(page, 'Manual de uso');
    await expect(manual).toBeVisible();
    await boton(page, 'Cerrar manual').click();
    await expect(manual).toHaveCount(0);
    await menu(page, 'Manual de uso');
    await page.keyboard.press('Escape');
    await expect(manual).toHaveCount(0);
});

for (const forma of ['✕', 'Esc']) {
    test(`atajos: la ventana abre y cierra con ${forma}`, async ({ page }) => {
        await abrir(page);
        const titulo = page.getByRole('heading', { name: 'Atajos de Teclado' });
        await menu(page, 'Atajos de teclado');
        await expect(titulo).toBeVisible();
        if (forma === 'Esc') await page.keyboard.press('Escape');
        else await page.locator('.shortcuts-modal__close').click();
        await expect(titulo).toHaveCount(0);
    });
}

test('enlace de GitHub', async ({ page }) => {
    await abrir(page);
    if (esCelular()) await abrirMas(page);
    else await boton(page, '? Ayuda ▾').click();
    const enlace = page.getByRole('link', { name: /GitHub · xhuderlanz/ });
    await expect(enlace).toHaveAttribute('href', 'https://github.com/xhuderlanz');
    await expect(enlace).toHaveAttribute('target', '_blank');
});

test('volver a Sidewit', async ({ page }) => {
    await conRuta(page);
    await abrirMovimientos(page);
    const volver = boton(page, esCelular() ? 'Volver a Sidewit' : '‹ Sidewit');
    await expect(volver).toHaveText('‹ Sidewit');
    // La prueba ya empieza en «/»: se espera la navegación, no solo la dirección.
    const salida = page.waitForRequest((r) => r.isNavigationRequest() && new URL(r.url()).pathname === '/');
    await volver.click();
    await salida;
});

test('nombre, título y logo', async ({ page }) => {
    await abrir(page);
    await expect(page).toHaveTitle('Sidelab Path Planner');
    const logo = page.getByRole('img', { name: 'SideLab' });
    if (await logo.count()) expect(await logo.evaluate((i) => i.naturalWidth)).toBeGreaterThan(0);
});
