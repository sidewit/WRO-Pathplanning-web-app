/* La vista previa sale en cuanto se presiona un movimiento. */
import { test, expect, abrir, boton, dibujarDosTramos, abrirMovimientos, velocidadMaxima } from './ayudas.js';

/* La etiqueta se dibuja en el lienzo: se apunta cada texto que pinta. */
const espiar = (page) => page.addInitScript(() => {
    const original = CanvasRenderingContext2D.prototype.fillText;
    window.textos = [];
    CanvasRenderingContext2D.prototype.fillText = function (texto, ...resto) {
        window.textos.push(String(texto));
        return original.call(this, texto, ...resto);
    };
});
const hayVistaPrevia = (page) => page.evaluate(() => window.textos.some((t) => t.startsWith('Vista previa')));

test('al presionar un movimiento sale la vista previa', async ({ page }) => {
    await espiar(page);
    await abrir(page);
    await dibujarDosTramos(page);
    const panel = await abrirMovimientos(page);
    await panel.locator('.action-item__pick').first().click();
    await expect.poll(() => hayVistaPrevia(page)).toBe(true);
});

test('también después de reproducir la misión', async ({ page }) => {
    await espiar(page);
    await abrir(page);
    await dibujarDosTramos(page);
    await velocidadMaxima(page);
    await boton(page, '▶ Misión').click();
    await page.waitForTimeout(2500);
    const panel = await abrirMovimientos(page);
    await page.evaluate(() => { window.textos = []; });
    await panel.locator('.action-item__pick').nth(1).click();
    await expect.poll(() => hayVistaPrevia(page)).toBe(true);
});
