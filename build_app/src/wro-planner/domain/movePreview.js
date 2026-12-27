/** Qué haría el robot con el movimiento elegido en la lista (solo para dibujarlo). */
import { applySingleAction, computePoseUpToSection } from './geometry';

/**
 * @param {Array} sections - Secciones en px, con sus acciones.
 * @param {{x:number,y:number,theta:number}} initialPose - px y radianes.
 * @param {{sectionId:string,index:number,draft:number|null}|null} selection
 *        `draft` es el número que se está escribiendo, sin signo.
 * @param {(u:number)=>number} unitToPx
 * @returns {null|{type:'rotate'|'move',from:object,next:object,current:object,value:number,currentValue:number}}
 */
export function buildMovePreview(sections, initialPose, selection, unitToPx) {
    if (!selection) return null;
    const section = sections.find((s) => s.id === selection.sectionId);
    const action = section?.actions?.[selection.index];
    if (!action || section.isVisible === false) return null;
    // Si la lista cambió de largo (deshacer, borrar...), el índice ya no es el mismo.
    if (selection.count !== undefined && selection.count !== section.actions.length) return null;

    const key = action.type === 'rotate' ? 'angle' : 'distance';
    const currentValue = action[key];
    let value = currentValue;
    if (Number.isFinite(selection.draft)) {
        value = (currentValue < 0 ? -selection.draft : selection.draft) || 0;
        if (key === 'angle') value %= 360;
    }

    let from = computePoseUpToSection(sections, initialPose, section.id, unitToPx);
    for (let i = 0; i < selection.index; i++) from = applySingleAction(from, section.actions[i], unitToPx);

    return {
        type: action.type,
        from,
        current: applySingleAction(from, action, unitToPx),
        next: applySingleAction(from, { ...action, [key]: value }, unitToPx),
        value,
        currentValue,
    };
}
