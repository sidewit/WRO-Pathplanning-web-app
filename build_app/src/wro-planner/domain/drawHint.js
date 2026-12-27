/** Guía de una línea que se ve al entrar, mientras no hay ruta. */

export const sectionsHaveRoute = (sections) => sections.some(s => (s.points?.length || 0) > 0 || (s.actions?.length || 0) > 0);

export const drawHintText = (layout, reverse) => {
    // En vertical la lista ya está a la vista; en los otros se abre con su botón.
    const where = { desktop: 'en Movimientos, ', landscape: 'en Pasos, ' }[layout] || '';
    return `Toca el mapa para ${reverse ? 'retroceder' : 'avanzar'}; ${where}toca un número para cambiarlo`;
};
