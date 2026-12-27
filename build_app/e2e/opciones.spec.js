/* Panel Opciones: cada control hace efecto. */
import {
    test, expect, abrir, boton, menu, opciones, ruta, puntos, foto, tocar, esperarLienzo, cerrarMovimientos,
    dibujarDosTramos, PNG, descargarJson,
} from './ayudas.js';

const abrirOpciones = async (page) => { await menu(page, 'Opciones'); return opciones(page); };
const cerrar = (panel) => panel.getByRole('button', { name: 'Cerrar', exact: true }).click();
const campo = (panel, texto) => panel.locator('.option-field', { hasText: texto }).last();
const num = (panel, texto) => campo(panel, texto).locator('input[type="number"]');
const rango = (panel, texto) => campo(panel, texto).locator('input[type="range"]');

async function cambiaElMapa(page, accion) {
    const antes = await foto(page);
    const panel = await abrirOpciones(page);
    await accion(panel);
    await cerrar(panel);
    await expect.poll(() => foto(page)).not.toBe(antes);
}

test('abrir y cerrar (botón, Esc y clic fuera)', async ({ page }) => {
    await abrir(page);
    const overlay = page.locator('.options-overlay');
    await abrirOpciones(page);
    await expect(overlay).toHaveClass(/visible/);
    await cerrar(opciones(page));
    await expect(overlay).not.toHaveClass(/visible/);
    await abrirOpciones(page);
    await page.keyboard.press('Escape');
    await expect(overlay).not.toHaveClass(/visible/);
    await abrirOpciones(page);
    await page.locator('.options-overlay__backdrop').click({ position: { x: 5, y: 5 } });
    await expect(overlay).not.toHaveClass(/visible/);
});

test('tapete base', async ({ page }) => {
    await abrir(page);
    for (const key of ['junior-2026', 'junior', 'elementary', 'double-tennis', 'elementary-2026']) {
        await cambiaElMapa(page, (p) => p.locator('select').selectOption(key));
        await esperarLienzo(page);
    }
});

test('fondo personalizado', async ({ page }) => {
    await abrir(page);
    await cambiaElMapa(page, (p) => campo(p, 'Fondo personalizado').locator('input[type="file"]').setInputFiles(PNG));
    expect((await ruta(page)).fieldKey).toBe('custom');
});

test('opacidad del fondo', async ({ page }) => {
    await abrir(page);
    await cambiaElMapa(page, (p) => rango(p, 'Opacidad del fondo').fill('0.2'));
});

test('cuadrícula: celda, opacidad, color y desplazamiento', async ({ page }) => {
    await abrir(page);
    await cambiaElMapa(page, async (p) => {
        await num(p, 'Tamaño de celda').fill('5');
        await p.getByLabel('Intensidad de la cuadrícula').fill('1');
        await p.getByLabel('Color de la cuadrícula').fill('#ff0000');
        await num(p, 'Offset X').fill('7');
        await num(p, 'Offset Y').fill('9');
    });
    const { grid } = await ruta(page);
    expect(grid).toMatchObject({ cellSize: 5, lineAlpha: 1, offsetX: 7, offsetY: 9 });
    expect(grid.color.startsWith('#ff0000')).toBe(true);
});

test('origen: «Fijar en el mapa»', async ({ page }) => {
    await abrir(page);
    await cerrarMovimientos(page);
    const panel = await abrirOpciones(page);
    await panel.getByRole('button', { name: 'Fijar en el mapa' }).click();
    await expect(page.locator('.options-overlay')).not.toHaveClass(/visible/);
    await tocar(page, 1200, 600);
    expect((await ruta(page)).grid.offsetX).toBeGreaterThan(0);
    expect(await puntos(page)).toHaveLength(0);
});

test('unidad: milímetros y vuelta, sin mover la ruta', async ({ page }) => {
    await abrir(page);
    await dibujarDosTramos(page);
    const antes = await puntos(page);
    let panel = await abrirOpciones(page);
    await panel.getByRole('button', { name: 'Mostrar en milímetros' }).click();
    await cerrar(panel);
    const mm = await ruta(page);
    expect(mm.unit).toBe('mm');
    expect(mm.robot.width).toBeCloseTo(180);
    expect(mm.sections[0].points.map((p) => Math.round(p.x))).toEqual(antes.map((p) => Math.round(p.x)));
    panel = await abrirOpciones(page);
    await panel.getByRole('button', { name: 'Mostrar en centímetros' }).click();
    await cerrar(panel);
    expect((await ruta(page)).robot.width).toBeCloseTo(18);
});

test('unidad mm: las etiquetas y el margen de colisión cambian con ella', async ({ page }) => {
    await abrir(page);
    const panel = await abrirOpciones(page);
    await panel.getByRole('button', { name: 'Mostrar en milímetros' }).click();
    await expect.soft(panel.getByText('Ancho (mm)'), 'el ancho del robot debe decir mm').toBeVisible();
    await expect.soft(panel.getByText('Largo (mm)'), 'el largo del robot debe decir mm').toBeVisible();
    await expect.soft(num(panel, 'Margen de colisión'), 'el margen de 1.5 cm debe pasar a 15 mm').toHaveValue('15');
});

test('robot: tamaño, ruedas, color y opacidad', async ({ page }) => {
    await abrir(page);
    await cambiaElMapa(page, async (p) => {
        await num(p, 'Ancho (cm)').fill('25');
        await num(p, 'Largo (cm)').fill('30');
        await num(p, 'Distancia frontal a ruedas').fill('12');
        await p.locator('.option-section', { hasText: 'Define las dimensiones' }).locator('.option-field', { hasText: /^Color$/ }).locator('input').fill('#ff0000');
        await rango(p, 'Opacidad del robot').fill('0.5');
    });
    expect((await ruta(page)).robot).toMatchObject({ width: 25, length: 30, wheelOffset: 12, color: '#ff0000', opacity: 0.5 });
});

test('imagen del robot y su giro', async ({ page }) => {
    await abrir(page);
    await cambiaElMapa(page, (p) => campo(p, 'Imagen del robot').locator('input[type="file"]').setInputFiles(PNG));
    const panel = await abrirOpciones(page);
    await num(panel, 'Ajuste visual').fill('90');
    await expect(rango(panel, 'Ajuste visual')).toHaveValue('90');
    await cerrar(panel);
    expect((await ruta(page)).robot.imageSrc).toContain('data:image/png');
});

test('guía del cursor y robot fantasma', async ({ page }) => {
    await abrir(page);
    const panel = await abrirOpciones(page);
    await panel.getByLabel('Color de las líneas del cursor').fill('#00ff00');
    await panel.getByLabel('Grosor de las líneas del cursor').fill('2');
    await panel.getByLabel('Intensidad de las líneas del cursor').fill('0.8');
    await rango(panel, 'Opacidad robot cursor').fill('0.8');
    await expect(campo(panel, 'Grosor')).toContainText('2px');
    await expect(campo(panel, 'Opacidad robot cursor')).toContainText('80%');
});

test('posición inicial: X, Y y orientación', async ({ page }) => {
    await abrir(page);
    await cambiaElMapa(page, async (p) => {
        await num(p, 'Posición X').fill('600');
        await num(p, 'Posición Y').fill('500');
        await p.getByRole('button', { name: '90°', exact: true }).click();
    });
    const { initialPose } = await ruta(page);
    expect(initialPose.x).toBe(600);
    expect(initialPose.y).toBe(500);
    expect(initialPose.theta).toBeCloseTo(Math.PI / 2);
});

test('tamaño de letra: se aplica y se recuerda', async ({ page }) => {
    await abrir(page);
    const panel = await abrirOpciones(page);
    await panel.getByRole('button', { name: 'Muy grande' }).click();
    const escala = () => page.evaluate(() => document.documentElement.style.getPropertyValue('--app-font-scale'));
    await expect.poll(escala).toBe('1.3');
    await page.reload();
    await expect.poll(escala).toBe('1.3');
});

test('selector de robot inicial: guarda lo elegido', async ({ page }) => {
    await page.goto('/');
    const modal = page.locator('.robot-modal-card');
    await modal.getByLabel('Largo (cm)').fill('24');
    await modal.getByLabel('Anchura (cm)').fill('16');
    await modal.getByLabel('Distancia frontal a ruedas (cm)').fill('8');
    await modal.getByRole('button', { name: '270°' }).click();
    await modal.getByRole('textbox', { name: 'Color del robot' }).or(modal.locator('input[type="color"]')).first().fill('#00ff00');
    await modal.getByRole('button', { name: 'Guardar y continuar' }).click();
    await expect(modal).toHaveCount(0);
    await esperarLienzo(page);
    const datos = await ruta(page);
    expect(datos.robot).toMatchObject({ length: 24, width: 16, wheelOffset: 8, color: '#00ff00' });
    expect(Math.round(datos.initialPose.theta * 180 / Math.PI)).toBe(270);
    await descargarJson(page, 'Guardar ruta');
});

test('pausa en el punto seleccionado queda en la ruta', async ({ page }) => {
    await abrir(page);
    await dibujarDosTramos(page);
    await boton(page, 'Editar', { exact: true }).click();
    await tocar(page, 1100, 354);
    const panel = await abrirOpciones(page);
    await panel.getByRole('button', { name: 'Pausa OFF' }).click();
    await expect(panel.getByRole('button', { name: 'Pausa ON' })).toBeVisible();
    await cerrar(panel);
    expect((await puntos(page))[0].pauseOnArrival).toBe(true);
});
