# Tester de funciones

Abre la app en un navegador y usa cada función como lo haría una persona, en
escritorio (1440×900), celular vertical y celular acostado. Prueba la versión
construida, que es la que se publica.

```
cd build_app
npm ci
npx playwright install chromium   # solo la primera vez
npm run tester
```

Tarda unos minutos. Al final dice cuántas pruebas pasaron y cuáles fallaron.
El detalle con capturas queda en `e2e/reporte/` (`npx playwright show-report e2e/reporte`).

## Qué cubre

| Área | Funciones | Archivo |
|---|---|---|
| Botones | Activos o apagados en cada momento; avisa si aparece un botón que el tester no conoce | `habilitados.spec.js` |
| Mapa | Dibujar, editar, insertar, mover punto y salida, Adelante/Atrás, Centro/Punta, Enderezar giros, deshacer/rehacer, obstáculos, marcas, regla, zoom, rueda, botón central, clic derecho | `mapa.spec.js` |
| Movimientos | Editar, borrar, ordenar, plegar, secciones (nueva, nombre, color, ocultar, eliminar) | `movimientos.spec.js` |
| Reproducción | Misión y Sección adelante y atrás, pausa, punto a punto, barra, detener, pausa automática | `reproduccion.spec.js` |
| Opciones | Tapetes, fondo propio, cuadrícula, origen, unidad, robot, posición inicial, letra, selector de robot | `opciones.spec.js` |
| Archivos | Guardar y cargar ruta, CodeSim, obstáculos, marcas, planificaciones, respaldo, manual, atajos, GitHub, volver | `archivos.spec.js` |
| Teclado | Ctrl+Z/Y, Tab, Q, R, O, A, flechas, Espacio, Delete, Esc, + | `escritorio.spec.js` |

Además, cualquier error en la consola del navegador hace fallar la prueba.

## Qué NO cubre

- El aspecto: colores, alineación, textos cortados. Se revisa con capturas.
- Safari y Firefox, un teléfono real y gestos con los dedos (pellizco, arrastrar la lista de movimientos, mantener presionado con el dedo).
- Que CodeSim lea la ruta: solo se comprueba lo que el planner le envía.
- La web publicada y la app de Windows (Electron).
- Qué pasa si el navegador no deja guardar o no queda espacio.
- Guía del cursor, robot fantasma y su opacidad: se comprueba el control, no el dibujo.
- La velocidad de reproducción: se usa, pero no se mide.
- El panel de Instrucciones, que está apagado en el código.

## Si cambia la app

Si cambias el nombre de un botón o añades uno, actualiza la lista `PANTALLA`
en `habilitados.spec.js` y la prueba de esa función.
