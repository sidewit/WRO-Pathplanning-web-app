import { useEffect, useState } from "react";

/** Qué disposición usar: 'desktop', 'portrait' (celular vertical) o 'landscape' (celular acostado). */
const QUERIES = {
    landscape: "(orientation: landscape) and (max-height: 500px) and (max-width: 1000px)",
    portrait: "(max-width: 699px)",
};

const current = () => {
    if (typeof window === "undefined" || !window.matchMedia) return "desktop";
    if (window.matchMedia(QUERIES.landscape).matches) return "landscape";
    if (window.matchMedia(QUERIES.portrait).matches) return "portrait";
    return "desktop";
};

export const useLayout = () => {
    const [layout, setLayout] = useState(current);
    useEffect(() => {
        const lists = Object.values(QUERIES).map(query => window.matchMedia(query));
        const update = () => setLayout(current());
        lists.forEach(list => list.addEventListener("change", update));
        return () => lists.forEach(list => list.removeEventListener("change", update));
    }, []);
    return layout;
};
