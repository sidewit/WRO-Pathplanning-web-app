/** Dibuja sobre el tapete la vista previa del movimiento elegido en la lista. */
const GREEN = '#1fa176';
const DARK = '#177a59';
const GRAY = '#5b6470';

const format = (type, value, unit) => (type === 'rotate'
    ? `gira ${Math.abs(value)}° a la ${value < 0 ? 'izquierda' : 'derecha'}`
    : `${value < 0 ? 'retrocede' : 'avanza'} ${Math.abs(value)} ${unit}`);

function outline(ctx, pose, size, { stroke, fill, dashed }) {
    const { front, length, width } = size;
    ctx.save();
    ctx.translate(pose.x, pose.y);
    ctx.rotate(pose.theta);
    ctx.beginPath();
    ctx.rect(front - length, -width / 2, length, width);
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.setLineDash(dashed ? [6, 4] : []);
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = stroke;
    ctx.stroke();
    // Flecha del frente
    const a = Math.min(length, width) * 0.22;
    ctx.beginPath();
    ctx.moveTo(front - a * 1.4, -a);
    ctx.lineTo(front, 0);
    ctx.lineTo(front - a * 1.4, a);
    ctx.closePath();
    ctx.fillStyle = stroke;
    ctx.fill();
    ctx.restore();
}

function turnArc(ctx, from, degrees, radius) {
    const sweep = (degrees * Math.PI) / 180;
    if (!sweep) return;
    const end = from.theta + sweep;
    const tip = { x: from.x + Math.cos(end) * radius, y: from.y + Math.sin(end) * radius };
    const heading = end + (Math.sign(sweep) * Math.PI) / 2;
    const head = Math.max(8, radius * 0.22);
    ctx.save();
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.arc(from.x, from.y, radius, from.theta, end, sweep < 0);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 7;
    ctx.stroke();
    ctx.strokeStyle = DARK;
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(tip.x + Math.cos(heading) * head, tip.y + Math.sin(heading) * head);
    ctx.lineTo(tip.x + Math.cos(heading + 2.5) * head, tip.y + Math.sin(heading + 2.5) * head);
    ctx.lineTo(tip.x + Math.cos(heading - 2.5) * head, tip.y + Math.sin(heading - 2.5) * head);
    ctx.closePath();
    ctx.fillStyle = DARK;
    ctx.fill();
    ctx.restore();
}

/** Etiqueta centrada en (x, y), sin salirse de `bounds`. */
function label(ctx, text, x, y, color, bounds) {
    ctx.save();
    ctx.setLineDash([]);
    ctx.font = '700 12px Outfit, sans-serif';
    const w = ctx.measureText(text).width + 16;
    const h = 22;
    const left = Math.max(bounds.left + 2, Math.min(x - w / 2, bounds.right - w - 2));
    const top = Math.max(2, Math.min(y - h / 2, bounds.bottom - h - 2));
    ctx.beginPath();
    ctx.roundRect(left, top, w, h, 7);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = color;
    ctx.stroke();
    ctx.fillStyle = color;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, left + 8, top + h / 2 + 0.5);
    ctx.restore();
}

/**
 * @param {CanvasRenderingContext2D} ctx
 * @param {object} preview - Resultado de buildMovePreview.
 * @param {{front:number,length:number,width:number}} size - Robot en px.
 * @param {string} unit
 * @param {{left:number,right:number,bottom:number}} bounds - Parte visible del tapete.
 */
export function drawMovePreview(ctx, preview, size, unit, bounds) {
    const { type, from, current, next, value, currentValue } = preview;
    const changed = value !== currentValue;
    const radius = Math.hypot(Math.max(size.front, size.length - size.front), size.width / 2) + 8;

    outline(ctx, from, size, { stroke: GRAY, fill: 'rgba(255,255,255,0.55)', dashed: type === 'rotate' });
    if (changed) outline(ctx, current, size, { stroke: GRAY, fill: 'rgba(255,255,255,0.45)', dashed: true });
    outline(ctx, next, size, { stroke: DARK, fill: 'rgba(31,161,118,0.45)' });

    const text = `Vista previa: ${format(type, value, unit)}`;
    if (type === 'rotate') {
        turnArc(ctx, from, value, radius);
        const above = from.y - radius - 20;
        label(ctx, text, from.x, above > 14 ? above : from.y + radius + 20, DARK, bounds);
        if (changed) label(ctx, `Ahora: ${format(type, currentValue, unit)}`, from.x, above > 14 ? from.y + radius + 20 : from.y + radius + 46, GRAY, bounds);
        return;
    }
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(from.x, from.y);
    ctx.lineTo(next.x, next.y);
    ctx.strokeStyle = GREEN;
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.restore();
    label(ctx, text, next.x, next.y - radius - 6, DARK, bounds);
    if (changed) label(ctx, `Ahora: ${Math.abs(currentValue)} ${unit}`, current.x, current.y + radius + 6, GRAY, bounds);
}
