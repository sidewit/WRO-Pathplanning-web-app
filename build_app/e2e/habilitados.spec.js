/* Qué botón debe estar activo o apagado en cada momento. */
import {
    test, expect, abrir, boton, menu, aviso, esCelular, esAcostado, esVertical, dibujarDosTramos,
    velocidadMaxima, deshacer, opciones, tocar, cerrarMovimientos,
} from './ayudas.js';

const rehacerBoton = async (page) => {
    if (esAcostado()) await boton(page, 'Más', { exact: true }).click();
    return boton(page, esAcostado() ? '↷ Rehacer' : 'Rehacer', { exact: true });
};
const cerrarHoja = async (page) => { if (esAcostado()) await boton(page, 'Cerrar', { exact: true }).click(); };

test('sin ruta: deshacer y rehacer apagados', async ({ page }) => {
    await abrir(page);
    await expect(boton(page, 'Deshacer', { exact: true })).toBeDisabled();
    await expect(await rehacerBoton(page)).toBeDisabled();
});

test('sin ruta: controles de reproducción apagados', async ({ page }) => {
    test.skip(esCelular(), 'En celular no se muestran hasta reproducir');
    await abrir(page);
    for (const n of ['Punto anterior', 'Pausar o reanudar', 'Punto siguiente', 'Volver al inicio']) {
        await expect(boton(page, n)).toBeDisabled();
    }
    await expect(page.getByRole('slider', { name: 'Progreso de reproducción por punto' })).toBeDisabled();
    await expect(boton(page, 'Regla')).toBeEnabled();
});

test('al dibujar se activa deshacer; al deshacer se activa rehacer', async ({ page }) => {
    await abrir(page);
    await dibujarDosTramos(page);
    await expect(boton(page, 'Deshacer', { exact: true })).toBeEnabled();
    await expect(await rehacerBoton(page)).toBeDisabled();
    await cerrarHoja(page);
    await deshacer(page);
    await expect(await rehacerBoton(page)).toBeEnabled();
});

test('con ruta y sin reproducir: se puede saltar de punto, no pausar', async ({ page }) => {
    test.skip(esCelular(), 'En celular no se muestran hasta reproducir');
    await abrir(page);
    await dibujarDosTramos(page);
    await expect(boton(page, 'Punto siguiente')).toBeEnabled();
    await expect(page.getByRole('slider', { name: 'Progreso de reproducción por punto' })).toBeEnabled();
    await expect(boton(page, 'Pausar o reanudar')).toBeDisabled();
});

test('al reproducir aparecen y se activan los controles', async ({ page }) => {
    await abrir(page);
    await dibujarDosTramos(page);
    await velocidadMaxima(page);
    await boton(page, '▶ Misión').click();
    await expect(boton(page, 'Pausar o reanudar')).toBeEnabled();
    await expect(boton(page, 'Volver al inicio')).toBeEnabled();
    await boton(page, 'Volver al inicio').click();
    if (esCelular()) await expect(boton(page, 'Pausar o reanudar')).toHaveCount(0);
    else await expect(boton(page, 'Pausar o reanudar')).toBeDisabled();
});

test('cada botón activo/apagado según las opciones', async ({ page }) => {
    await abrir(page);
    await menu(page, 'Opciones');
    const panel = opciones(page);
    await expect(panel.getByRole('button', { name: 'Selecciona un punto' })).toBeDisabled();
    await expect(panel.getByText('Margen de colisión (cm)')).toBeVisible();
    await panel.getByRole('button', { name: 'Prevenir colisiones: ON' }).click();
    await expect(panel.getByText('Margen de colisión (cm)')).toBeHidden();
    await panel.getByRole('button', { name: 'Cerrar', exact: true }).click();
    await dibujarDosTramos(page);
    await cerrarMovimientos(page);
    await boton(page, 'Editar', { exact: true }).click();
    await tocar(page, 1100, 354);
    await menu(page, 'Opciones');
    await expect(panel.getByRole('button', { name: 'Pausa OFF' })).toBeEnabled();
});

/* Si aparece un botón nuevo en la pantalla principal, esta lista obliga a probarlo. */
const PANTALLA = {
    escritorio: ['‹ Sidewit', 'Planificación', 'Archivo ▾', '⚙ Opciones', '? Ayuda ▾', 'Alejar', 'Acercar', 'Resetear vista',
        'Movimientos', 'Dibujar', 'Editar', 'Enderezar giros', 'Adelante', 'Atrás', 'Centro', 'Punta', 'Deshacer', 'Rehacer', '＋ Añadir ▾',
        '▶ Misión', '▶ Sección', 'Punto anterior', 'Pausar o reanudar', 'Punto siguiente', 'Volver al inicio', 'Regla'],
    'celular-vertical': ['Volver a Sidewit', 'Mis planificaciones', 'Deshacer', 'Rehacer', 'Más opciones', 'Alejar', 'Acercar',
        'Resetear vista', '+ Nueva', 'Plegar sección', 'Opciones de la sección', 'Dibujar', 'Editar', 'Enderezar giros', 'Adelante', 'Atrás',
        '▶ Misión', '▶ Sección', '＋ Añadir', 'Mapa grande'],
    'celular-acostado': ['Volver a Sidewit', 'Alejar', 'Acercar', 'Resetear vista', 'Dibujar', 'Editar', 'Enderezar giros', 'Adelante', 'Atrás',
        '▶ Misión', 'Pasos', 'Deshacer', 'Añadir', 'Más'],
};

test('inventario: en la pantalla principal no hay botones sin probar', async ({ page }) => {
    await abrir(page);
    const vistos = await page.locator('button:visible, [role="switch"]:visible').evaluateAll((els) => els.map((e) =>
        (e.getAttribute('aria-label') || [...e.childNodes].filter((n) => !(n.getAttribute?.('aria-hidden') === 'true')).map((n) => n.textContent).join('')).trim()));
    const esperados = PANTALLA[test.info().project.name];
    const norm = (n) => n.replace(/^☰ /, '').replace(/ · \d+$/, '').replace(/^Planificación \d+.*$/, 'Planificación').replace(/^Mis planificaciones:.*$/, 'Mis planificaciones');
    const nombres = vistos.map(norm);
    expect(nombres.filter((n) => !esperados.includes(n)), 'botones que el tester no conoce').toEqual([]);
    expect(esperados.filter((n) => !nombres.includes(n)), 'botones que faltan').toEqual([]);
});

test('sin ruta: CodeSim avisa en vez de enviar', async ({ page }) => {
    await abrir(page);
    await menu(page, 'Enviar a CodeSim');
    await expect(aviso(page)).toContainText('No hay ruta');
    await aviso(page).getByRole('button', { name: 'Aceptar' }).click();
    await expect(aviso(page)).toHaveCount(0);
});

test('vertical: la lista de movimientos no se puede cerrar', async ({ page }) => {
    test.skip(!esVertical(), 'Solo celular vertical');
    await abrir(page);
    await expect(page.locator('.sections-panel')).toBeVisible();
    await expect(boton(page, 'Cerrar movimientos')).toBeHidden();
});
