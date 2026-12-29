/**
 * Texto del manual, con el mismo formato que el de CodeSim Studio:
 * índice por grupos, una página por tema y apartados con título.
 */
export const MANUAL = [
    {
        group: 'La ruta',
        pages: [
            {
                id: 'trazar', title: 'Trazar la ruta', intro: 'Toca el mapa para que el robot avance punto por punto.',
                items: [
                    ['Dibujar / Editar', 'Dibujar añade puntos nuevos: toca, o arrastra y suelta donde termina el tramo. Editar permite mover y seleccionar los que ya están. Tecla Tab.'],
                    ['Adelante / Atrás', 'Sentido en que avanza el robot. Con un punto seleccionado, cambia solo ese punto.'],
                    ['Centro / Punta', 'Qué parte del robot sigue la ruta. Tecla R.'],
                    ['Enderezar giros', 'Ajusta los trazos a ángulos de 45°. Tecla Q.'],
                    ['Regla', 'Mide distancias en el tapete.'],
                    ['Deshacer / Rehacer', 'Las flechas revierten o repiten el último cambio.'],
                ],
            },
            {
                id: 'tapete', title: 'Obstáculos y marcas', intro: 'Con Añadir pones cosas sobre el tapete.',
                items: [
                    ['Obstáculo', 'Zona que el robot debe evitar. Se puede mover y cambiar de tamaño.'],
                    ['Marca de misión', 'Figura para señalar un punto de interés. No bloquea al robot.'],
                ],
            },
            {
                id: 'movimientos', title: 'Movimientos', intro: 'La lista de giros y avances que forma la ruta.',
                items: [
                    ['Botón Movimientos', 'Abre o cierra la lista de giros y avances.'],
                    ['Valores', 'Toca un número para cambiarlo. Un número negativo invierte el sentido.'],
                    ['⇄', 'En un giro, va por el otro lado y queda mirando igual (45° o 315°). En un avance, cambia entre Avanzar y Atrás.'],
                    ['Vista previa', 'Al tocar un movimiento, el tapete muestra lo que hará el robot.'],
                    ['+ Nueva y ⋯', '+ Nueva crea un tramo aparte (tecla A). ⋯ cambia color, oculta o elimina la sección.'],
                ],
            },
        ],
    },
    {
        group: 'Reproducción',
        pages: [
            {
                id: 'recorrido', title: 'Ver el recorrido', intro: 'Reproduce la ruta para ver cómo se mueve el robot.',
                items: [
                    ['Misión', 'Reproduce la ruta completa. Mantén presionado para elegir adelante o atrás.'],
                    ['Sección', 'Reproduce solo la sección elegida. Mantén presionado para elegir adelante o atrás.'],
                    ['‹ II › ■', 'Punto anterior, pausa, punto siguiente y volver al inicio.'],
                    ['Punto y Velocidad', 'Arrastra Punto para revisar la pose en cada parada. Velocidad cambia la rapidez.'],
                    ['Zoom', 'Acerca, aleja o centra el tapete. Con más de 100 %, mantén el clic y arrastra para mover el mapa; un clic sin arrastrar sigue poniendo el punto.'],
                ],
            },
        ],
    },
    {
        group: 'La aplicación',
        pages: [
            {
                id: 'archivos', title: 'Guardar y enviar', intro: 'Tus planificaciones se guardan solas en este navegador.',
                items: [
                    ['Mis planificaciones', 'Se abre con el nombre de arriba. Usa Respaldar todo para tener una copia.'],
                    ['Archivo', 'Guarda y carga la ruta, los obstáculos y las marcas.'],
                    ['Enviar a CodeSim', 'En Archivo. Abre CodeSim con los giros y avances de las secciones visibles. «Descargar para CodeSim» guarda lo mismo en un archivo.'],
                ],
            },
            {
                id: 'ajustes', title: 'Ajustes y ayuda', intro: 'Cambia el tapete y el robot, o repasa cómo se usa.',
                items: [
                    ['Opciones', 'Tapete, líneas del mapa (cuadrícula y cursor), robot, posición inicial y tamaño de letra.'],
                    ['Ver tutorial', 'En Ayuda. Repite el recorrido por los botones principales.'],
                    ['‹ Sidewit', 'Vuelve a la web de Sidewit.'],
                ],
            },
            {
                id: 'celular', title: 'En el celular', intro: 'Las mismas funciones, ordenadas para una pantalla chica.',
                items: [
                    ['⋯ Más', 'Referencia, velocidad, regla, archivo, opciones y ayuda.'],
                    ['Acostado', 'El tapete se ve más grande. Pasos abre los movimientos y ‹ Sidewit vuelve a la web.'],
                ],
            },
        ],
    },
];

export const MANUAL_PAGES = MANUAL.flatMap((g) => g.pages);

const plain = (text) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

/** Busca por apartado, sin distinguir tildes; primero los que coinciden en el título. */
export const searchManual = (query, limit = 30) => {
    const q = plain(query.trim());
    if (!q) return [];
    const inTitle = [];
    const inText = [];
    for (const page of MANUAL_PAGES) {
        for (const [title, text] of [[page.title, page.intro], ...page.items]) {
            const hit = { pageId: page.id, page: page.title, title };
            if (plain(title).includes(q)) inTitle.push(hit);
            else if (plain(text).includes(q)) inText.push(hit);
        }
    }
    inTitle.sort((a, b) => plain(b.title).startsWith(q) - plain(a.title).startsWith(q));
    return [...inTitle, ...inText].slice(0, limit);
};
