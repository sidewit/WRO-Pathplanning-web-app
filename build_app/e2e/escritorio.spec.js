/* Atajos de teclado que la ventana «Atajos» promete. */
import { test, expect, abrir, boton, dibujarDosTramos, puntos, tocar, abrirMovimientos, lienzo, foto, enPantalla, anadir, descargarJson } from './ayudas.js';

async function preparar(page) {
    await abrir(page);
    await dibujarDosTramos(page);
}
const pulsar = async (page, ...teclas) => { for (const t of teclas) await page.keyboard.press(t); };
const activo = (page, n) => expect(boton(page, n, { exact: true })).toHaveAttribute('aria-pressed', 'true');

test('Ctrl+Z, Ctrl+Y y Ctrl+Shift+Z', async ({ page }) => {
    await preparar(page);
    await pulsar(page, 'Control+z');
    expect(await puntos(page)).toHaveLength(1);
    await pulsar(page, 'Control+y');
    expect(await puntos(page)).toHaveLength(2);
    await pulsar(page, 'Control+z', 'Control+Shift+Z');
    expect(await puntos(page)).toHaveLength(2);
});

test('Tab, Q y R', async ({ page }) => {
    await preparar(page);
    await pulsar(page, 'Tab');
    await activo(page, 'Editar');
    await pulsar(page, 'q');
    await expect(page.getByRole('switch', { name: 'Enderezar giros' })).toBeChecked();
    await pulsar(page, 'r');
    await activo(page, 'Punta');
});

test('Espacio cambia la dirección; Delete borra el punto elegido; Esc deselecciona', async ({ page }) => {
    await preparar(page);
    await pulsar(page, 'Tab');
    await tocar(page, 1100, 354);
    await pulsar(page, 'Space');
    expect((await puntos(page))[0].reverse).toBe(true);
    await tocar(page, 1100, 354);
    await pulsar(page, 'Escape', 'Delete');
    expect(await puntos(page)).toHaveLength(2);
    await tocar(page, 1100, 354);
    await pulsar(page, 'Delete');
    expect(await puntos(page)).toHaveLength(1);
});

test('Backspace borra el obstáculo elegido', async ({ page }) => {
    await abrir(page);
    await anadir(page, 'Obstáculo');
    await pulsar(page, 'Backspace');
    expect((await descargarJson(page, 'Exportar obstáculos')).datos.obstacles).toHaveLength(0);
});

test('A crea sección y flechas la eligen', async ({ page }) => {
    await preparar(page);
    await pulsar(page, 'a');
    const panel = await abrirMovimientos(page);
    const activa = panel.locator('.section-card--active .section-card__name');
    await expect(activa).toHaveValue('Sección 2');
    await pulsar(page, 'ArrowUp');
    await expect(activa).toHaveValue('Sección 1');
    await pulsar(page, 'ArrowDown');
    await expect(activa).toHaveValue('Sección 2');
});

test('O muestra el robot fantasma al 100%', async ({ page }) => {
    await abrir(page);
    const p = await enPantalla(page, 1200, 600);
    await page.mouse.move(p.x, p.y);
    const antes = await foto(page);
    await pulsar(page, 'o');
    await expect.poll(() => foto(page)).not.toBe(antes);
});

test('+ y - hacen zoom', async ({ page }) => {
    await abrir(page);
    const ancho = async () => (await lienzo(page).boundingBox()).width;
    const inicial = await ancho();
    await pulsar(page, '+');
    await expect.poll(ancho, { message: 'la tecla + debe acercar' }).toBeGreaterThan(inicial);
});

test('los atajos no actúan mientras se escribe', async ({ page }) => {
    await preparar(page);
    const panel = await abrirMovimientos(page);
    await panel.locator('.section-card__name').fill('');
    await panel.locator('.section-card__name').pressSequentially('aqro ');
    await expect(panel.locator('.section-card')).toHaveCount(1);
    await activo(page, 'Centro');
});
