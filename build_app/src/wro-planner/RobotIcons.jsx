import React from "react";

/** Iconos propios (dibujados para este proyecto). El robot se ve desde arriba, con el frente a la derecha. */
const Icon = ({ w = 24, children }) => (
    <svg className="sl-ico" width={w} height="22" viewBox={`0 0 ${w} 22`} fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        {children}
    </svg>
);

const Body = ({ x }) => (
    <>
        <rect x={x + 2} y="1" width="6" height="3" fill="currentColor" stroke="none" />
        <rect x={x + 2} y="18" width="6" height="3" fill="currentColor" stroke="none" />
        <rect x={x} y="4" width="18" height="14" rx="3" />
        <path d={`M${x + 11} 8l4 3-4 3z`} fill="currentColor" stroke="none" />
    </>
);

export const IconForward = () => <Icon w={40}><Body x={1} /><path d="M23 11h14M32 6l5 5-5 5" /></Icon>;
export const IconBackward = () => <Icon w={40}><Body x={21} /><path d="M17 11H3M8 6l-5 5 5 5" /></Icon>;
export const IconCenter = () => <Icon><Body x={3} /><circle cx="12" cy="11" r="4" fill="#e5533d" stroke="#fff" strokeWidth="1.5" /></Icon>;
export const IconTip = () => <Icon w={26}><Body x={3} /><circle cx="21" cy="11" r="4" fill="#e5533d" stroke="#fff" strokeWidth="1.5" /></Icon>;
export const IconDraw = () => <Icon w={30}><path d="M2 19C7 9 11 21 16 14" /><path d="M15 12l9-10 4 4-10 9-4 1z" /></Icon>;
export const IconEdit = () => <Icon w={30}><path d="M2 17L13 6l13 10" /><circle cx="13" cy="6" r="4" fill="currentColor" /><path d="M19 4h8M24 1l3 3-3 3" /></Icon>;
export const IconAngle = () => <Icon w={28}><path d="M3 19h22M3 19L18 3M15 19a12 12 0 0 0-3.5-8.5" /></Icon>;
export const IconTurnRight = () => <Icon w={22}><path d="M4 17a8 8 0 1 1 13 0" /><path d="M19 11l-2 7-6-2" /></Icon>;
export const IconTurnLeft = () => <Icon w={22}><path d="M18 17a8 8 0 1 0-13 0" /><path d="M3 11l2 7 6-2" /></Icon>;
