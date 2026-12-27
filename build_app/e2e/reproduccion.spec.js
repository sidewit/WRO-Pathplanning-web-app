/* Reproducir la ruta. */
import {
    test, expect, abrir, boton, foto, dibujarDosTramos, velocidadMaxima, mantener, abrirMas, menu, opciones,
    abrirMovimientos, esAcostado, esCelular, aviso, tocar,
} from './ayudas.js';

const etiqueta = (page) => page.locator('.playback-scrubber__label');
const barra = (page) => page.getByRole('slider', { name: 'Progreso de reproducción por punto' });
const pausar = (page) => boton(page, 'Pausar o reanudar');

async function preparar(page) {
    await abrir(page);
    await dibujarDosTramos(page);
}

async function seccion(page, atras = false) {
    if (esAcostado()) {
        await abrirMas(page);
        await boton(page, atras ? '◀ Sección hacia atrás' : '▶ Sección', { exact: true }).click();
    } else if (atras) {
        await mantener(page, boton(page, '▶ Sección'));
        await boton(page, '◀ Atrás').click();
    } else {
        await boton(page, '▶ Sección').click();
    }
}

test('Misión mueve el robot y llega al último punto', async ({ page }) => {
    await preparar(page);
    await velocidadMaxima(page);
    const antes = await foto(page);
    await boton(page, '▶ Misión').click();
    await expect.poll(() => foto(page)).not.toBe(antes);
    await expect.poll(async () => (await barra(page).inputValue()) === (await barra(page).getAttribute('max')), { timeout: 20_000 }).toBe(true);
    await expect(etiqueta(page)).toHaveText('S1-B');
});

test('pausar detiene y reanudar sigue', async ({ page }) => {
    await preparar(page);
    await boton(page, '▶ Misión').click();
    await page.waitForTimeout(300);
    await pausar(page).click();
    const quieto = await foto(page);
    await page.waitForTimeout(400);
    expect(await foto(page)).toBe(quieto);
    await pausar(page).click();
    await expect.poll(() => foto(page)).not.toBe(quieto);
});

test('punto siguiente, anterior, barra de puntos y detener', async ({ page }) => {
    await preparar(page);
    await boton(page, '▶ Misión').click();
    await pausar(page).click();
    await barra(page).fill('0');
    await boton(page, 'Punto siguiente').click();
    await boton(page, 'Punto siguiente').click();
    await expect(barra(page)).toHaveValue('2');
    await boton(page, 'Punto anterior').click();
    await expect(barra(page)).toHaveValue('1');
    await barra(page).fill('0');
    await expect(etiqueta(page)).toHaveText('Inicio');
    await boton(page, 'Volver al inicio').click();
    if (esCelular()) await expect(barra(page)).toHaveCount(0);
});

test('Misión hacia atrás (mantener presionado)', async ({ page }) => {
    await preparar(page);
    const antes = await foto(page);
    await mantener(page, boton(page, '▶ Misión'));
    await boton(page, '◀ Atrás').click();
    await expect(pausar(page)).toBeEnabled();
    await expect.poll(() => foto(page)).not.toBe(antes);
});

for (const atras of [false, true]) {
    test(`Sección ${atras ? 'hacia atrás' : 'adelante'}`, async ({ page }) => {
        await preparar(page);
        const antes = await foto(page);
        await seccion(page, atras);
        await expect(pausar(page)).toBeEnabled();
        await expect.poll(() => foto(page)).not.toBe(antes);
    });
}

test('pausa automática en cada punto', async ({ page }) => {
    await preparar(page);
    await menu(page, 'Opciones');
    await opciones(page).getByRole('button', { name: 'Desactivada' }).click();
    await opciones(page).getByRole('button', { name: 'Cerrar', exact: true }).click();
    await velocidadMaxima(page);
    await boton(page, '▶ Misión').click();
    await expect(pausar(page)).toHaveText('▶', { timeout: 20_000 });
});

test('pausa solo en el punto marcado y luego sigue', async ({ page }) => {
    await preparar(page);
    await boton(page, 'Editar', { exact: true }).click();
    await tocar(page, 1100, 354);
    await menu(page, 'Opciones');
    await opciones(page).getByRole('button', { name: 'Pausa OFF' }).click();
    await opciones(page).getByRole('button', { name: 'Cerrar', exact: true }).click();
    await velocidadMaxima(page);
    await boton(page, '▶ Misión').click();
    await expect(pausar(page)).toHaveText('▶', { timeout: 20_000 });
    await expect(barra(page)).toHaveValue('1');
    await pausar(page).click();
    await expect(barra(page)).toHaveValue('2', { timeout: 20_000 });
});

test('el contador «Punto» cuenta los puntos dibujados', async ({ page }) => {
    await preparar(page);
    await boton(page, '▶ Misión').click();
    await expect(barra(page), 'hay 2 puntos dibujados').toHaveAttribute('max', '2');
});

test('cambiar la ruta detiene la reproducción', async ({ page }) => {
    await preparar(page);
    await boton(page, '▶ Misión').click();
    const panel = await abrirMovimientos(page);
    await panel.getByRole('button', { name: 'Borrar movimiento' }).last().click();
    if (esCelular()) await expect(pausar(page)).toHaveCount(0);
    else await expect(pausar(page)).toBeDisabled();
    await expect(aviso(page)).toHaveCount(0);
});
