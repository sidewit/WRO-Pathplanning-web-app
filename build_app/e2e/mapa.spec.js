/* Dibujar, editar, herramientas y objetos del tapete. */
import {
    test, expect, abrir, boton, tocar, arrastrar, puntos, ruta, deshacer, rehacer, anadir, referencia, menu, opciones,
    descargarJson, cargar, jsonArchivo, abrirMovimientos, cerrarMovimientos, dibujarDosTramos, foto, enPantalla,
    esCelular, esVertical, lienzo, abrirMas, aviso,
} from './ayudas.js';

const cerca = (valor, esperado, margen = 15) => expect(Math.abs(valor - esperado), `${valor} ≈ ${esperado}`).toBeLessThanOrEqual(margen);

test('dibujar añade puntos y movimientos', async ({ page }) => {
    await abrir(page);
    await dibujarDosTramos(page);
    const p = await puntos(page);
    expect(p).toHaveLength(2);
    cerca(p[0].x, 1100); cerca(p[0].y, 354); cerca(p[1].y, 800);
    const panel = await abrirMovimientos(page);
    await expect(panel.locator('.action-item')).toHaveCount(4); // giro, avance, giro, avance
});

test('deshacer y rehacer', async ({ page }) => {
    await abrir(page);
    await dibujarDosTramos(page);
    await deshacer(page);
    expect(await puntos(page)).toHaveLength(1);
    await rehacer(page);
    expect(await puntos(page)).toHaveLength(2);
});

test('en Editar un toque en vacío no añade puntos', async ({ page }) => {
    await abrir(page);
    await cerrarMovimientos(page);
    await boton(page, 'Editar', { exact: true }).click();
    await expect(boton(page, 'Editar', { exact: true })).toHaveAttribute('aria-pressed', 'true');
    await tocar(page, 1500, 700);
    expect(await puntos(page)).toHaveLength(0);
});

test('en Editar se puede mover un punto y la salida', async ({ page }) => {
    await abrir(page);
    await dibujarDosTramos(page);
    await boton(page, 'Editar', { exact: true }).click();
    await arrastrar(page, [1100, 800], [1500, 800]);
    cerca((await puntos(page))[1].x, 1500, 30);
    await arrastrar(page, [354, 354], [354, 600]);
    cerca((await ruta(page)).initialPose.y, 600, 30);
});

test('en Editar, tocar un tramo inserta un punto', async ({ page }) => {
    await abrir(page);
    await dibujarDosTramos(page);
    await boton(page, 'Editar', { exact: true }).click();
    await tocar(page, 720, 354);
    expect(await puntos(page)).toHaveLength(3);
});

test('Atrás guarda el punto en reversa', async ({ page }) => {
    await abrir(page);
    await cerrarMovimientos(page);
    await boton(page, 'Atrás', { exact: true }).click();
    await expect(boton(page, 'Atrás', { exact: true })).toHaveAttribute('aria-pressed', 'true');
    await tocar(page, 1100, 354);
    expect((await puntos(page))[0].reverse).toBe(true);
    const panel = await abrirMovimientos(page);
    await expect(panel.locator('.action-item').nth(1)).toContainText('Atrás');
});

test('con un punto elegido, Atrás cambia solo ese punto', async ({ page }) => {
    await abrir(page);
    await dibujarDosTramos(page);
    await boton(page, 'Editar', { exact: true }).click();
    await tocar(page, 1100, 354);
    await boton(page, 'Atrás', { exact: true }).click();
    expect((await puntos(page)).map((p) => Boolean(p.reverse))).toEqual([true, false]);
});

test('Enderezar giros endereza el trazo', async ({ page }) => {
    await abrir(page);
    await cerrarMovimientos(page);
    const snap = page.getByRole('switch', { name: 'Enderezar giros' });
    await snap.click();
    await expect(snap).toBeChecked();
    await tocar(page, 1100, 450);
    cerca((await puntos(page))[0].y, 354, 12);
});

test('Centro / Punta cambia la referencia del punto', async ({ page }) => {
    await abrir(page);
    await cerrarMovimientos(page);
    await referencia(page, 'Punta');
    await tocar(page, 1300, 354);
    const p = (await puntos(page))[0];
    expect(p.reference).toBe('tip');
    cerca(p.x, 1200, 20); // el eje queda 10 cm antes de donde se tocó
});

test('obstáculo: se añade, bloquea el paso, se mueve y se borra', async ({ page }) => {
    await abrir(page);
    await cerrarMovimientos(page);
    await anadir(page, 'Obstáculo');
    let datos = (await descargarJson(page, 'Exportar obstáculos')).datos;
    expect(datos.obstacles).toHaveLength(1);
    const { x, y } = datos.obstacles[0];
    await tocar(page, x + 500, y + (y - 354) * (500 / (x - 354))); // en línea recta, al otro lado
    expect(await puntos(page)).toHaveLength(0);
    await boton(page, 'Editar', { exact: true }).click();
    await arrastrar(page, [x, y], [x + 300, y]);
    datos = (await descargarJson(page, 'Exportar obstáculos')).datos;
    cerca(datos.obstacles[0].x, x + 300, 25);
    await page.keyboard.press('Delete');
    expect((await descargarJson(page, 'Exportar obstáculos')).datos.obstacles).toHaveLength(0);
});

test('obstáculo: sin «Prevenir colisiones» deja pasar', async ({ page }) => {
    await abrir(page);
    await cerrarMovimientos(page);
    await anadir(page, 'Obstáculo');
    await menu(page, 'Opciones');
    await opciones(page).getByRole('button', { name: 'Prevenir colisiones: ON' }).click();
    await opciones(page).getByRole('button', { name: 'Cerrar', exact: true }).click();
    await tocar(page, 1900, 760); // en línea recta, a través del obstáculo
    expect(await puntos(page)).toHaveLength(1);
});

test('obstáculo: se cambia de tamaño desde una esquina', async ({ page }) => {
    await abrir(page);
    await cerrarMovimientos(page);
    await anadir(page, 'Obstáculo');
    const [o] = (await descargarJson(page, 'Exportar obstáculos')).datos.obstacles;
    await boton(page, 'Editar', { exact: true }).click();
    await tocar(page, o.x, o.y);
    await arrastrar(page, [o.x + o.w / 2, o.y + o.h / 2], [o.x + o.w / 2 + 200, o.y + o.h / 2 + 100]);
    const [n] = (await descargarJson(page, 'Exportar obstáculos')).datos.obstacles;
    expect(n.w).toBeGreaterThan(o.w + 100);
});

test('marca de misión: se añade, se mueve, no bloquea y se borra', async ({ page }) => {
    await abrir(page);
    await cerrarMovimientos(page);
    await anadir(page, 'Marca de misión');
    const [m] = (await descargarJson(page, 'Exportar marcas')).datos.missions;
    await tocar(page, 1900, 354);
    expect(await puntos(page)).toHaveLength(1);
    await boton(page, 'Editar', { exact: true }).click();
    await arrastrar(page, [m.x, m.y], [m.x + 300, m.y - 200]);
    const [n] = (await descargarJson(page, 'Exportar marcas')).datos.missions;
    expect.soft(Math.round(n.size), 'al arrastrarla desde el centro no debe cambiar de tamaño').toBe(Math.round(m.size));
    cerca(n.x, m.x + 300, 25);
    await page.keyboard.press('Delete');
    expect((await descargarJson(page, 'Exportar marcas')).datos.missions).toHaveLength(0);
});

test('marca de misión: se cambia de tamaño desde una esquina', async ({ page }) => {
    await abrir(page);
    await cerrarMovimientos(page);
    await anadir(page, 'Marca de misión');
    const [m] = (await descargarJson(page, 'Exportar marcas')).datos.missions;
    await boton(page, 'Editar', { exact: true }).click();
    const h = m.size / 2;
    await arrastrar(page, [m.x + h, m.y + h], [m.x + 200, m.y + 200]);
    expect((await descargarJson(page, 'Exportar marcas')).datos.missions[0].size).toBeGreaterThan(m.size * 3);
});

test('obstáculos y marcas: importar repone lo exportado', async ({ page }) => {
    await abrir(page);
    await cargar(page, 'Importar obstáculos', jsonArchivo('o.json', { version: '1.0', coordSystem: 'mm', obstacles: [{ id: 'o1', x: 900, y: 600, w: 200, h: 200 }] }));
    await cargar(page, 'Importar marcas', jsonArchivo('m.json', { version: '1.0', type: 'wro-missions', coordSystem: 'mm', missions: [{ x: 1500, y: 600 }] }));
    expect((await descargarJson(page, 'Exportar obstáculos')).datos.obstacles).toHaveLength(1);
    expect((await descargarJson(page, 'Exportar marcas')).datos.missions).toHaveLength(1);
});

for (const nombre of ['Importar obstáculos', 'Importar marcas']) {
    test(`${nombre}: un archivo equivocado avisa`, async ({ page }) => {
        await abrir(page);
        await cargar(page, nombre, jsonArchivo('x.json', { hola: 1 }));
        await expect(aviso(page)).toContainText('Archivo inválido');
    });
}

test('regla: dibuja la medida sin añadir puntos', async ({ page }) => {
    await abrir(page);
    await cerrarMovimientos(page);
    const activar = async () => {
        if (esCelular()) await abrirMas(page);
        await boton(page, 'Regla', { exact: true }).click();
    };
    await activar();
    const antes = await foto(page);
    await arrastrar(page, [800, 800], [1500, 800]);
    expect(await foto(page)).not.toBe(antes);
    expect(await puntos(page)).toHaveLength(0);
});

test('zoom: acercar, alejar y resetear', async ({ page }) => {
    await abrir(page);
    await cerrarMovimientos(page);
    const ancho = async () => (await lienzo(page).boundingBox()).width;
    const inicial = await ancho();
    await boton(page, 'Acercar').click();
    await expect.poll(ancho).toBeGreaterThan(inicial * 1.15);
    await boton(page, 'Resetear vista').click();
    await expect.poll(ancho).toBeCloseTo(inicial, 0);
    await boton(page, 'Alejar').click();
    await expect.poll(ancho).toBeLessThan(inicial * 0.85);
});

test('ratón: rueda hace zoom, botón central desplaza, clic derecho borra', async ({ page }) => {
    test.skip(esCelular(), 'Solo con ratón');
    await abrir(page);
    await dibujarDosTramos(page);
    const medio = await enPantalla(page, 1600, 600);
    await page.mouse.move(medio.x, medio.y);
    await page.mouse.click(medio.x, medio.y, { button: 'right' });
    expect(await puntos(page)).toHaveLength(1);
    const antes = await lienzo(page).boundingBox();
    await page.mouse.move(medio.x, medio.y);
    await page.mouse.wheel(0, -100);
    await expect.poll(async () => (await lienzo(page).boundingBox()).width).toBeGreaterThan(antes.width);
    const con = await lienzo(page).boundingBox();
    await page.mouse.down({ button: 'middle' });
    await page.mouse.move(medio.x + 120, medio.y + 40, { steps: 5 });
    await page.mouse.up({ button: 'middle' });
    expect((await lienzo(page).boundingBox()).x).toBeGreaterThan(con.x + 50);
});

test('ratón: arrastrar en Dibujar traza un solo tramo que termina donde se suelta', async ({ page }) => {
    test.skip(esCelular(), 'Solo con ratón');
    await abrir(page);
    await cerrarMovimientos(page);
    const a = await enPantalla(page, 700, 354);
    await page.mouse.move(a.x, a.y);
    await page.mouse.down();
    for (const x of [900, 1150, 1400, 1650]) {
        const p = await enPantalla(page, x, 354);
        await page.mouse.move(p.x, p.y, { steps: 4 });
        await page.waitForTimeout(400);
    }
    await page.mouse.up();
    const p = await puntos(page);
    expect(p).toHaveLength(1);
    cerca(p[0].x, 1650);
    await deshacer(page);
    expect(await puntos(page)).toHaveLength(0);
});

test('vertical: «Mapa grande» amplía el tapete y «Ver todo» lo devuelve', async ({ page }) => {
    test.skip(!esVertical(), 'Solo celular vertical');
    await abrir(page);
    const antes = await lienzo(page).boundingBox();
    await boton(page, 'Mapa grande').click();
    await expect.poll(async () => (await lienzo(page).boundingBox()).width).toBeGreaterThan(antes.width * 1.2);
    const izquierda = (await lienzo(page).boundingBox()).x;
    await page.getByRole('slider', { name: 'Mover el mapa a los lados' }).fill('1');
    await expect.poll(async () => (await lienzo(page).boundingBox()).x).toBeLessThan(izquierda - 50);
    await boton(page, 'Ver todo').click();
    await expect.poll(async () => (await lienzo(page).boundingBox()).width).toBeCloseTo(antes.width, 0);
});
