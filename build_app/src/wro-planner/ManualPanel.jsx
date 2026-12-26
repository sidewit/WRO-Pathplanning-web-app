import React, { useEffect } from "react";

const MANUAL = [
    ['Ver recorrido', [
        ['Misión', 'Reproduce la ruta completa. Mantén presionado para elegir adelante o reversa.'],
        ['Sección', 'Reproduce solo la sección elegida. Mantén presionado para elegir adelante o reversa.'],
    ]],
    ['Herramientas de ruta', [
        ['Dibujar / Editar', 'Dibujar añade puntos nuevos. Editar permite mover y seleccionar los que ya están. Tecla Tab.'],
        ['Adelante / Reversa', 'Sentido en que avanza el robot. Con un punto seleccionado, cambia solo ese punto.'],
        ['Centro / Punta', 'Qué parte del robot sigue la ruta. Tecla R.'],
        ['Snap 45°', 'Ajusta los trazos a ángulos de 45°. Tecla Q.'],
        ['Regla', 'Mide distancias en el tapete.'],
    ]],
    ['Añadir al tapete', [
        ['Obstáculo', 'Zona que el robot debe evitar. Se puede mover y cambiar de tamaño.'],
        ['Marca de misión', 'Figura para señalar un punto de interés. No bloquea al robot.'],
    ]],
    ['Secciones', [
        ['+ Nueva', 'Crea un tramo aparte de la ruta. Tecla A.'],
        ['Lista de acciones', 'Cada giro y avance. Puedes cambiar sus valores, ordenarlos o borrarlos.'],
    ]],
    ['Reproducción y vista', [
        ['‹ II › ■', 'Punto anterior, pausa, punto siguiente y volver al inicio.'],
        ['Punto y Velocidad', 'Arrastra Punto para revisar la pose en cada parada. Velocidad cambia la rapidez.'],
        ['Zoom', 'Acerca, aleja o centra el tapete.'],
    ]],
    ['Arriba a la derecha', [
        ['Deshacer / Rehacer', 'Revierte o repite el último cambio.'],
        ['Archivo', 'Guarda y carga la ruta, los obstáculos y las marcas.'],
        ['Opciones', 'Tapete, cuadrícula, robot, posición inicial y tamaño de letra.'],
    ]],
];

const ManualPanel = ({ isOpen, onClose }) => {
    useEffect(() => {
        if (!isOpen) return undefined;
        const onKeyDown = (e) => e.key === 'Escape' && onClose();
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [isOpen, onClose]);

    if (!isOpen) return null;

    return (
        <aside className="sl-manual" aria-label="Manual de uso">
            <div className="sl-manual__header">
                <h2>Manual de uso</h2>
                <button type="button" className="sl-icon" onClick={onClose} aria-label="Cerrar manual">✕</button>
            </div>
            {MANUAL.map(([title, items]) => (
                <section key={title}>
                    <h3>{title}</h3>
                    <dl>
                        {items.map(([name, text]) => (
                            <React.Fragment key={name}>
                                <dt>{name}</dt>
                                <dd>{text}</dd>
                            </React.Fragment>
                        ))}
                    </dl>
                </section>
            ))}
        </aside>
    );
};

export default ManualPanel;
