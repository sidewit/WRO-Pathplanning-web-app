/** Recorrido de inicio: se muestra una vez y se puede repetir desde Ayuda. */
export const TUTORIAL_KEY = 'sidelab.tutorial.v1';

export const tutorialSeen = () => {
    try { return localStorage.getItem(TUTORIAL_KEY) === 'visto'; } catch { return false; }
};

export const markTutorialSeen = () => {
    try { localStorage.setItem(TUTORIAL_KEY, 'visto'); } catch { /* sin almacenamiento: saldrá otra vez */ }
};

export const tutorialSteps = (layout) => {
    const phone = layout !== 'desktop';
    return [
        { target: 'mapa', title: 'Traza la ruta en el mapa', text: 'Toca donde quieres que llegue el robot. También puedes arrastrar y soltar donde termina el tramo; con zoom, arrastrar mueve el mapa.' },
        { target: 'trazar', title: 'Cómo se traza', text: 'Dibujar añade puntos y Editar los mueve. Elige si el robot va hacia adelante o atrás, y si quieres enderezar los giros.' },
        { target: 'movimientos', title: 'Movimientos', text: 'Cada giro y avance queda en esta lista. Toca un número para cambiarlo.' },
        { target: 'anadir', title: 'Añadir al tapete', text: 'Pon obstáculos que el robot deba evitar, o marcas de misión.' },
        { target: 'reproducir', title: 'Mira el recorrido', text: 'Misión reproduce toda la ruta. Sección, solo el tramo elegido.' },
        phone
            ? { target: 'mas', title: 'Archivo y ayuda', text: 'En Más guardas la ruta, la envías a CodeSim y abres el manual o este tutorial.' }
            : { target: 'archivo', title: 'Archivo y ayuda', text: 'En Archivo guardas la ruta o la envías a CodeSim. En Ayuda están el manual y este tutorial.' },
    ];
};
