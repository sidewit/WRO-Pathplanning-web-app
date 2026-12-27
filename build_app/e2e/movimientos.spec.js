/* Panel de movimientos y secciones. */
import {
    test, expect, abrir, boton, puntos, ruta, abrirMovimientos, dibujarDosTramos, aviso, foto, deshacer,
} from './ayudas.js';

async function preparar(page) {
    await abrir(page);
    await dibujarDosTramos(page);
    return abrirMovimientos(page);
}

test('editar un valor cambia la ruta; un negativo invierte el sentido', async ({ page }) => {
    const panel = await preparar(page);
    const primero = panel.locator('.action-item').nth(1).locator('input');
    await primero.fill('30');
    await primero.press('Enter');
    expect(Math.round((await puntos(page))[0].x)).toBeCloseTo(654, -1);
    await primero.fill('-30');
    await primero.press('Enter');
    await expect(panel.locator('.action-item').nth(1)).toContainText('Atrás');
});

test('borrar un movimiento', async ({ page }) => {
    const panel = await preparar(page);
    await panel.getByRole('button', { name: 'Borrar movimiento' }).last().click();
    await expect(panel.locator('.action-item')).toHaveCount(3);
});

test('arrastrar para ordenar', async ({ page }) => {
    const panel = await preparar(page);
    const filas = panel.locator('.action-item');
    const antes = await filas.nth(0).locator('input').inputValue();
    await filas.nth(3).dragTo(filas.nth(0));
    await expect(filas.nth(0).locator('input')).not.toHaveValue(antes);
});

test('plegar y desplegar una sección', async ({ page }) => {
    const panel = await preparar(page);
    await panel.getByRole('button', { name: 'Plegar sección' }).click();
    await expect(panel.locator('.action-item')).toHaveCount(0);
    await panel.getByRole('button', { name: 'Desplegar sección' }).click();
    await expect(panel.locator('.action-item')).toHaveCount(4);
});

test('nueva sección, renombrar, color, ocultar y eliminar', async ({ page }) => {
    const panel = await preparar(page);
    await panel.getByRole('button', { name: '+ Nueva' }).click();
    await expect(panel.locator('.section-card')).toHaveCount(2);
    await panel.locator('.section-card__name').nth(1).fill('Rescate');
    await panel.locator('.section-card__name').nth(1).blur();
    expect((await ruta(page)).sections[1].name).toBe('Rescate');

    await abrirMovimientos(page);
    const primera = panel.locator('.section-card').first();
    await primera.getByRole('button', { name: 'Opciones de la sección' }).click();
    await primera.locator('input[type="color"]').fill('#ff0000');
    const visible = await foto(page);
    await primera.getByRole('button', { name: 'Ocultar' }).click();
    await expect.poll(() => foto(page)).not.toBe(visible);
    await primera.getByRole('button', { name: 'Mostrar' }).click();
    expect((await ruta(page)).sections[0].color).toBe('#ff0000');

    await abrirMovimientos(page);
    const segunda = panel.locator('.section-card').nth(1);
    await segunda.getByRole('button', { name: 'Opciones de la sección' }).click();
    await segunda.getByRole('button', { name: 'Eliminar' }).click();
    await aviso(page).getByRole('button', { name: 'Cancelar' }).click();
    await expect(panel.locator('.section-card')).toHaveCount(2);
    await segunda.getByRole('button', { name: 'Eliminar' }).click();
    await aviso(page).getByRole('button', { name: 'Eliminar' }).click();
    await expect(panel.locator('.section-card')).toHaveCount(1);
});

test('no deja eliminar la única sección', async ({ page }) => {
    const panel = await preparar(page);
    await panel.getByRole('button', { name: 'Opciones de la sección' }).click();
    await panel.getByRole('button', { name: 'Eliminar', exact: true }).click();
    await expect(aviso(page)).toContainText('única sección');
});

test('editar un valor se puede deshacer', async ({ page }) => {
    const panel = await preparar(page);
    const primero = panel.locator('.action-item').nth(1).locator('input');
    const antes = await primero.inputValue();
    await primero.fill('20');
    await primero.press('Enter');
    await deshacer(page);
    await expect(panel.locator('.action-item').nth(1).locator('input')).toHaveValue(antes);
});

test('cerrar la lista', async ({ page }) => {
    const panel = await preparar(page);
    const cerrar = boton(page, 'Cerrar movimientos');
    test.skip(!(await cerrar.isVisible()), 'En vertical la lista siempre está');
    await cerrar.click();
    await expect(panel).toBeHidden();
});
