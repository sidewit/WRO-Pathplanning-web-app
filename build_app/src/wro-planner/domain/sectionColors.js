/**
 * Colores fijos de las secciones. Empiezan con los de la marca (verde SideLab,
 * morado y naranja) y todos se distinguen entre sí y sobre el tapete claro.
 */
export const SECTION_COLORS = [
    '#1fa176', // verde SideLab
    '#7457d6', // morado
    '#e58a00', // naranja
    '#d6246e', // magenta
    '#1565c0', // azul
    '#1f262e', // casi negro
    '#c62828', // rojo
    '#8d5524', // café
];

/** Primer color de la paleta que no use ninguna sección; si ya están todos, se repite en orden. */
export function nextSectionColor(sections) {
    const used = new Set(sections.map((s) => String(s.color).toLowerCase()));
    return SECTION_COLORS.find((c) => !used.has(c))
        ?? SECTION_COLORS[sections.length % SECTION_COLORS.length];
}
