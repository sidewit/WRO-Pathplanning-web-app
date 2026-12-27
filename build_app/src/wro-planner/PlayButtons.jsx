import React, { useState, useRef, useCallback, useEffect } from "react";

/** Reproducir Misión o Sección. Mantener presionado abre la opción en reversa. */
const PlayButtons = ({ startMission, startMissionReverse, startSection, startSectionReverse, only = null }) => {
    const [quickMenu, setQuickMenu] = useState({ open: false, target: null, anchor: { x: 0, y: 0 } });
    const longPressTimerRef = useRef(null);
    const pointerStateRef = useRef({ pointerId: null, target: null, triggered: false });
    const ignoreClickRef = useRef(false);

    const closeQuickMenu = useCallback(() => setQuickMenu({ open: false, target: null, anchor: { x: 0, y: 0 } }), []);

    useEffect(() => {
        if (!quickMenu.open) return;
        const handleKeyDown = (e) => e.key === 'Escape' && closeQuickMenu();
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [quickMenu.open, closeQuickMenu]);

    const clearLongPressTimer = () => { if (longPressTimerRef.current) { clearTimeout(longPressTimerRef.current); longPressTimerRef.current = null; } };

    const triggerQuickMenu = useCallback((target, el) => {
        const rect = el.getBoundingClientRect();
        setQuickMenu({ open: true, target, anchor: { x: Math.max(8, Math.min(window.innerWidth - 248, rect.left + rect.width / 2 - 100)), y: rect.top - 8, below: rect.top < 170 ? rect.bottom + 8 : null } });
    }, []);

    const handlePointerDown = useCallback((e, target) => {
        if (e.button !== 0) return;
        ignoreClickRef.current = false;
        pointerStateRef.current = { pointerId: e.pointerId, target, triggered: false };
        const el = e.currentTarget;
        el.setPointerCapture(e.pointerId);
        clearLongPressTimer();
        longPressTimerRef.current = setTimeout(() => {
            ignoreClickRef.current = true;
            pointerStateRef.current = { ...pointerStateRef.current, triggered: true };
            triggerQuickMenu(target, el);
            longPressTimerRef.current = null;
        }, 350);
    }, [triggerQuickMenu]);

    const handlePointerUp = useCallback((e, target) => {
        if (pointerStateRef.current.pointerId !== e.pointerId || pointerStateRef.current.target !== target) return;
        e.currentTarget.releasePointerCapture(e.pointerId);
        pointerStateRef.current = { pointerId: null, target: null, triggered: false };
        clearLongPressTimer();
    }, []);

    const handlePointerCancel = useCallback((e) => {
        if (pointerStateRef.current.pointerId !== e.pointerId) return;
        clearLongPressTimer();
        if (e.currentTarget?.hasPointerCapture?.(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
        pointerStateRef.current = { pointerId: null, target: null, triggered: false };
        ignoreClickRef.current = false;
    }, []);

    const handleClick = useCallback((e, fn) => { if (ignoreClickRef.current) { ignoreClickRef.current = false; e.preventDefault(); return; } fn(); }, []);
    const runForward = useCallback((t) => { closeQuickMenu(); t === 'mission' ? startMission() : startSection(); }, [startMission, startSection, closeQuickMenu]);
    const runReverse = useCallback((t) => { closeQuickMenu(); t === 'mission' ? startMissionReverse() : startSectionReverse(); }, [startMissionReverse, startSectionReverse, closeQuickMenu]);

    const playButton = (target, label, start, className) => (
        <button
            type="button"
            className={className}
            onPointerDown={(e) => handlePointerDown(e, target)}
            onPointerUp={(e) => handlePointerUp(e, target)}
            onPointerLeave={handlePointerCancel}
            onClick={(e) => handleClick(e, start)}
            title="Mantén presionado para reproducir hacia atrás"
        >
            ▶ {label}
        </button>
    );

    const menuItem = (label, onClick) => (
        <button type="button" className="sl-menu__item" onClick={onClick}>{label}</button>
    );

    return (
        <>
            {only !== 'section' && playButton('mission', 'Misión', startMission, "sl-btn sl-btn--quiet sl-btn--play")}
            {only !== 'mission' && playButton('section', 'Sección', startSection, "sl-btn sl-btn--quiet")}
            {quickMenu.open && (
                <>
                    <div className="sl-backdrop" onClick={closeQuickMenu} />
                    <div className="sl-menu__list" style={{ position: 'fixed', left: quickMenu.anchor.x, ...(quickMenu.anchor.below === null ? { top: 'auto', bottom: window.innerHeight - quickMenu.anchor.y } : { top: quickMenu.anchor.below }) }}>
                        <span className="sl-menu__title">{quickMenu.target === 'mission' ? 'Reproducir Misión' : 'Reproducir Sección'}</span>
                        {menuItem("▶ Adelante", () => runForward(quickMenu.target))}
                        {menuItem("◀ Atrás", () => runReverse(quickMenu.target))}
                    </div>
                </>
            )}
        </>
    );
};

export default PlayButtons;
