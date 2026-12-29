/* Una prueba por cada fallo arreglado el 29 dic 2026. Solo escritorio. */
import { test, expect, abrir, boton, tocar, arrastrar, menu, cargar, jsonArchivo, ruta, anadir, descargarJson, abrirMovimientos, cerrarMovimientos, aviso, foto } from './ayudas.js';

test.skip(({ isMobile }) => isMobile, 'teclado y ventana de computadora');
test.beforeEach(async ({ page }) => abrir(page));

const ocultarPrimera = async (page) => {
    await abrirMovimientos(page);
    await boton(page, 'Opciones de la sección').first().click();
    await boton(page, 'Ocultar').click();
    await page.locator('.section-card__color').nth(1).click();
    await cerrarMovimientos(page);
};
const enMilimetros = async (page) => {
    await menu(page, 'Opciones');
    await boton(page, 'Mostrar en milímetros').click();
    await boton(page, 'Cerrar', { exact: true }).click();
};

test('1: con una sección oculta antes, ▶ Sección termina igual que ▶ Misión', async ({ page }) => {
    await tocar(page, 1100, 354);
    await page.keyboard.press('a');
    await tocar(page, 1100, 800);
    await ocultarPrimera(page);
    await page.getByRole('slider', { name: 'Velocidad' }).fill('5');
    const alTerminar = async (nombre) => {
        await boton(page, nombre).click();
        await page.waitForTimeout(3500);
        const imagen = await foto(page);
        await boton(page, 'Volver al inicio').click();
        return imagen;
    };
    const mision = await alTerminar('▶ Misión');
    expect(await alTerminar('▶ Sección')).toBe(mision);
});

test('2: en milímetros los objetos nuevos miden lo mismo que en centímetros', async ({ page }) => {
    await enMilimetros(page);
    await anadir(page, /bst[aá]culo/);
    await anadir(page, /[Mm]arca/);
    expect((await descargarJson(page, 'Exportar obstáculos')).datos.obstacles[0].w).toBeCloseTo(200, 0);
    expect((await descargarJson(page, 'Exportar marcas')).datos.missions[0].size).toBeCloseTo(40, 0);
});

test('3 y 7: Ctrl+A, Ctrl+R y las teclas con una ventana abierta no tocan la ruta', async ({ page }) => {
    await page.keyboard.press('Control+a');
    await menu(page, 'Opciones');
    await page.keyboard.press('a');
    await boton(page, 'Cerrar', { exact: true }).click();
    expect((await ruta(page)).sections).toHaveLength(1);
    // El navegador sin ventana no recarga: se comprueba que la app no se quede la tecla.
    await page.evaluate(() => window.addEventListener('keydown', (e) => { if (e.key === 'r') window.__tomada = e.defaultPrevented; }));
    await page.keyboard.press('Control+r');
    expect(await page.evaluate(() => window.__tomada)).toBe(false);
});

test('4: escribir o arrastrar no mete la ruta en un obstáculo', async ({ page }) => {
    await anadir(page, /bst[aá]culo/);
    await tocar(page, 354, 571);
    await tocar(page, 700, 571);
    const antes = (await ruta(page)).sections[0].actions;
    await abrirMovimientos(page);
    const ultimo = page.locator('.action-item__input').last();
    const valor = await ultimo.inputValue();
    await ultimo.fill('170');
    await ultimo.press('Enter');
    await expect(aviso(page)).toContainText('obstáculo');
    await aviso(page).getByRole('button').click();
    await expect(ultimo).toHaveValue(valor);
    await cerrarMovimientos(page);
    await boton(page, 'Editar', { exact: true }).click();
    await arrastrar(page, [700, 571], [1200, 571]);
    expect((await ruta(page)).sections[0].points.at(-1).x).toBeLessThan(1100);
    expect((await ruta(page)).sections[0].actions.slice(0, -1)).toEqual(antes.slice(0, -1));
});

test('5: un archivo sin movimientos se completa en vez de dejar la app en blanco', async ({ page }) => {
    await cargar(page, 'Cargar ruta', jsonArchivo('r.json', { coordSystem: 'mm', initialPose: { x: 354, y: 354, theta: 0 }, sections: [{ id: 'a', name: 'x', points: [{ x: 900, y: 354 }] }] }));
    const panel = await abrirMovimientos(page);
    await expect(panel.locator('.action-item')).toHaveCount(1);
    await page.reload();
    await expect((await abrirMovimientos(page)).locator('.action-item')).toHaveCount(1);
});

test('6: el origen fijado sigue en el mismo sitio al cambiar la ventana', async ({ page }) => {
    await menu(page, 'Opciones');
    await boton(page, /Fijar en el mapa/).click();
    await tocar(page, 700, 500);
    const enMapa = async () => (await ruta(page)).grid.offsetX / (await page.locator('canvas').first().evaluate((c) => c.width));
    const antes = await enMapa();
    await page.setViewportSize({ width: 1000, height: 700 });
    await expect.poll(async () => Math.abs((await enMapa()) - antes)).toBeLessThan(0.002);
});

test('8: deshacer devuelve el obstáculo borrado y no toca la ruta', async ({ page }) => {
    await tocar(page, 700, 354);
    await anadir(page, /bst[aá]culo/);
    await page.keyboard.press('Delete');
    await boton(page, 'Deshacer', { exact: true }).click();
    expect((await descargarJson(page, 'Exportar obstáculos')).datos.obstacles).toHaveLength(1);
    expect((await ruta(page)).sections[0].points).toHaveLength(1);
    // Moverlo también es un solo paso.
    const original = (await descargarJson(page, 'Exportar obstáculos')).datos.obstacles[0];
    await boton(page, 'Editar', { exact: true }).click();
    await arrastrar(page, [original.x, original.y], [original.x + 400, original.y]);
    await boton(page, 'Deshacer', { exact: true }).click();
    expect((await descargarJson(page, 'Exportar obstáculos')).datos.obstacles[0].x).toBeCloseTo(original.x, 1);
});

test('9: las secciones nuevas no repiten nombre', async ({ page }) => {
    await page.keyboard.press('a');
    await page.keyboard.press('a');
    await abrirMovimientos(page);
    await boton(page, 'Opciones de la sección').nth(1).click();
    await boton(page, 'Eliminar').click();
    await aviso(page).getByRole('button', { name: 'Eliminar' }).click();
    await boton(page, '+ Nueva').click();
    await cerrarMovimientos(page);
    expect((await ruta(page)).sections.map((s) => s.name)).toEqual(['Sección 1', 'Sección 3', 'Sección 4']);
});

test('10: las medidas del robot se pueden borrar y escribir', async ({ page }) => {
    await menu(page, 'Opciones');
    const ancho = page.getByLabel('Ancho (cm)');
    await ancho.fill('');
    await expect(ancho).toHaveValue('');
    await ancho.pressSequentially('15');
    await expect(ancho).toHaveValue('15');
    await ancho.fill('-30');
    await ancho.blur();
    await expect(ancho).toHaveValue('15');
});
