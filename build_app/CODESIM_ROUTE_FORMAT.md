# Ruta para CodeSim (`sidelab-route`, versión 1)

Solo movimientos. No cambia el formato de misión (`EXPORT_IMPORT_FORMAT.md`).
**CodeSim todavía no lee este formato**; este documento es lo que debe implementar.

## Cómo llega

- **Enviar a CodeSim:** abre `/codesim/#ruta=<JSON con encodeURIComponent>` en otra pestaña.
  La dirección se cambia al compilar con `VITE_CODESIM_URL`.
- **Descargar para CodeSim:** archivo `codesim_ruta_AAAA-MM-DD.json` con el mismo JSON.

```js
const match = location.hash.match(/^#ruta=(.*)$/);
const route = match && JSON.parse(decodeURIComponent(match[1]));
```

Si el sitio pide iniciar sesión antes de cargar CodeSim, la redirección puede perder
el `#ruta=`. En ese caso se usa el archivo.

## Contenido

```json
{
  "format": "sidelab-route",
  "version": 1,
  "start": { "x": 354, "y": 354, "heading": 0 },
  "sections": [
    {
      "name": "Sección 1",
      "moves": [
        { "type": "straight", "distance": 200 },
        { "type": "turn", "angle": 90 },
        { "type": "straight", "distance": -150 }
      ]
    }
  ]
}
```

| Campo | Descripción |
|-------|-------------|
| `start.x`, `start.y` | Centro del robot en la salida, en mm sobre el tapete de 2362 × 1143. Origen arriba a la izquierda, Y hacia abajo. |
| `start.heading` | Grados. 0 = hacia la derecha del tapete; positivo = sentido horario en pantalla. |
| `sections` | Solo las visibles y con movimientos, en orden de ejecución. |
| `turn.angle` | Grados, giro sobre el sitio. **Positivo = derecha**, negativo = izquierda. |
| `straight.distance` | mm. **Negativo = reversa.** |

## Qué revisar al importar

- Rechazar `format` distinto de `sidelab-route` o `version` distinta de 1.
- Tratar el contenido como datos no confiables: validar tipos y números finitos, y
  mostrar `name` como texto, nunca como HTML.
- No incluye robot, puertos, rueda, separación ni velocidad: los pone CodeSim.
