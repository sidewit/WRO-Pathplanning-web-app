import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { MANUAL, MANUAL_PAGES, searchManual } from "./domain/manualContent";

/** Manual con índice, buscador y páginas, como el de CodeSim Studio. */
const ManualPanel = ({ isOpen, onClose }) => {
    const [pageId, setPageId] = useState(null);
    const [query, setQuery] = useState('');
    const [target, setTarget] = useState(null); // apartado al que hay que ir
    const body = useRef(null);
    const scrolls = useRef({}); // por dónde ibas en cada página

    useEffect(() => {
        if (!isOpen) return undefined;
        const onKeyDown = (e) => e.key === 'Escape' && onClose();
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [isOpen, onClose]);

    useLayoutEffect(() => {
        const el = body.current;
        if (!el) return;
        const heading = target && [...el.querySelectorAll('h4')].find((h) => h.textContent === target);
        if (heading) heading.scrollIntoView({ block: 'start' });
        else el.scrollTop = scrolls.current[pageId ?? ''] ?? 0;
    }, [isOpen, pageId, target]);

    if (!isOpen) return null;

    const go = (id, item = null) => { setPageId(id); setTarget(item); };
    const index = MANUAL_PAGES.findIndex((p) => p.id === pageId);
    const page = MANUAL_PAGES[index];
    const previous = MANUAL_PAGES[index - 1];
    const next = MANUAL_PAGES[index + 1];
    const hits = searchManual(query);

    return (
        <aside className="sl-manual" aria-label="Manual de uso">
            <div className="sl-manual__header">
                {page && <button type="button" className="sl-manual__back" onClick={() => go(null)}>‹ Índice</button>}
                <h2>Manual</h2>
                <button type="button" className="sl-manual__close" onClick={onClose} aria-label="Cerrar manual">Cerrar</button>
            </div>
            <div className="sl-manual__body" ref={body} onScroll={(e) => { scrolls.current[pageId ?? ''] = e.currentTarget.scrollTop; }}>
                {page ? (
                    <article>
                        <h3>{page.title}</h3>
                        {page.items.length > 1 && (
                            <details key={page.id} className="sl-manual__toc">
                                <summary>En esta página</summary>
                                {page.items.map(([title]) => (
                                    <button type="button" key={title} onClick={(e) => { e.currentTarget.closest('details').open = false; setTarget(null); requestAnimationFrame(() => setTarget(title)); }}>{title}</button>
                                ))}
                            </details>
                        )}
                        <p>{page.intro}</p>
                        {page.items.map(([title, text]) => (
                            <React.Fragment key={title}>
                                <h4>{title}</h4>
                                <p>{text}</p>
                            </React.Fragment>
                        ))}
                        <div className="sl-manual__pager">
                            {previous && <button type="button" onClick={() => go(previous.id)}>‹ {previous.title}</button>}
                            {next && <button type="button" className="sl-manual__next" onClick={() => go(next.id)}>{next.title} ›</button>}
                        </div>
                    </article>
                ) : (
                    <>
                        <h3>¿Qué quieres hacer?</h3>
                        <input type="search" className="sl-manual__search" placeholder="Buscar en el manual" aria-label="Buscar en el manual" value={query} onChange={(e) => setQuery(e.target.value)} />
                        {query.trim() ? (
                            <>
                                {hits.map((h) => (
                                    <button type="button" className="sl-manual__entry" key={`${h.pageId}-${h.title}`} onClick={() => go(h.pageId, h.title)}>
                                        <b>{h.title}</b><span>{h.page}</span>
                                    </button>
                                ))}
                                {!hits.length && <p>No hay nada con esas palabras.</p>}
                            </>
                        ) : MANUAL.map(({ group, pages }) => (
                            <section key={group}>
                                <h5>{group}</h5>
                                {pages.map((p) => (
                                    <button type="button" className="sl-manual__entry" key={p.id} onClick={() => go(p.id)}>
                                        <b>{p.title}</b><span>{p.intro}</span>
                                    </button>
                                ))}
                            </section>
                        ))}
                    </>
                )}
            </div>
        </aside>
    );
};

export default ManualPanel;
