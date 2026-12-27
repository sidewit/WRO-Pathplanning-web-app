/* Tutorial de inicio y manual con índice y buscador. */
import { test, expect, abrir, boton, menu } from './ayudas.js';

test.use({ conTutorial: true });

const tutorial = (page) => page.getByRole('dialog', { name: 'Tutorial' });

test('sale la primera vez, señala cada control y no vuelve a salir', async ({ page }) => {
    await abrir(page);
    for (let paso = 1; paso <= 6; paso += 1) {
        await expect(tutorial(page).getByText(`${paso} de 6`)).toBeVisible();
        const foco = await page.locator('.sl-tour__spot').boundingBox();
        expect(foco.width).toBeGreaterThan(20);
        const tarjeta = await page.locator('.sl-tour__card').boundingBox();
        const vista = page.viewportSize();
        expect(tarjeta.x).toBeGreaterThanOrEqual(0);
        expect(tarjeta.y).toBeGreaterThanOrEqual(0);
        expect(tarjeta.x + tarjeta.width).toBeLessThanOrEqual(vista.width);
        expect(tarjeta.y + tarjeta.height).toBeLessThanOrEqual(vista.height);
        await boton(page, paso === 6 ? 'Empezar' : 'Siguiente', { exact: true }).click();
    }
    await expect(tutorial(page)).toHaveCount(0);
    await page.reload();
    await page.locator('canvas').first().waitFor();
    await expect(tutorial(page)).toHaveCount(0);
});

test('se puede saltar y repetir desde la ayuda', async ({ page }) => {
    await abrir(page);
    await boton(page, 'Saltar').click();
    await expect(tutorial(page)).toHaveCount(0);
    await menu(page, 'Ver tutorial');
    await expect(tutorial(page)).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(tutorial(page)).toHaveCount(0);
});

test('manual: índice, página, buscador y volver', async ({ page }) => {
    await abrir(page);
    await boton(page, 'Saltar').click();
    await menu(page, 'Manual de uso');
    const manual = page.getByRole('complementary', { name: 'Manual de uso' });
    await manual.getByRole('button', { name: /Trazar la ruta/ }).click();
    await expect(manual.getByRole('heading', { name: 'Dibujar / Editar' })).toBeVisible();
    await manual.getByRole('button', { name: 'Obstáculos y marcas ›' }).click();
    await manual.getByRole('button', { name: '‹ Índice' }).click();
    await manual.getByRole('searchbox').fill('mision');
    await manual.getByRole('button', { name: /^Misión/ }).click();
    await expect(manual.getByRole('heading', { name: 'Misión', exact: true })).toBeInViewport();
});
