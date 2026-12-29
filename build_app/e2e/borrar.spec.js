/* Borrar obstáculos y marcas: en celular con un botón, en computadora con la tecla Supr. */
import { test, expect, abrir, anadir, boton, tocar, descargarJson, esCelular, MAT } from './ayudas.js';

const obstaculos = async (page) => (await descargarJson(page, 'Exportar obstáculos')).datos.obstacles;
const marcas = async (page) => (await descargarJson(page, 'Exportar marcas')).datos.missions;

for (const [que, borrar, lista] of [['Obstáculo', 'Borrar obstáculo', obstaculos], ['Marca de misión', 'Borrar marca', marcas]]) {
    test(`borrar: ${que}`, async ({ page }) => {
        await abrir(page);
        await anadir(page, que);
        expect(await lista(page)).toHaveLength(1);
        if (!esCelular()) {
            await expect(boton(page, borrar)).toHaveCount(0);
            await page.keyboard.press('Delete');
        } else {
            // Deseleccionar y volver a tocarlo en Editar, como haría una persona.
            await boton(page, 'Editar', { exact: true }).click();
            await tocar(page, 200, 200);
            await expect(boton(page, borrar)).toHaveCount(0);
            await tocar(page, MAT.w / 2, MAT.h / 2);
            await boton(page, borrar).click();
            await expect(boton(page, borrar)).toHaveCount(0);
        }
        expect(await lista(page)).toHaveLength(0);
    });
}
