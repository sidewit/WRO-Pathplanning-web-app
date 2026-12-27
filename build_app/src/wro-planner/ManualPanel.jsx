import React, { useEffect } from "react";

const MANUAL = [
    ['Ver recorrido', [
        ['Misión', 'Reproduce la ruta completa. Mantén presionado para elegir adelante o atrás.'],
        ['Sección', 'Reproduce solo la sección elegida. Mantén presionado para elegir adelante o atrás.'],
    ]],
    ['Herramientas de ruta', [
        ['Dibujar / Editar', 'Dibujar añade puntos nuevos: toca, o arrastra y suelta donde termina el tramo. Editar permite mover y seleccionar los que ya están. Tecla Tab.'],
        ['Adelante / Atrás', 'Sentido en que avanza el robot. Con un punto seleccionado, cambia solo ese punto.'],
        ['Centro / Punta', 'Qué parte del robot sigue la ruta. Tecla R.'],
        ['Enderezar giros', 'Ajusta los trazos a ángulos de 45°. Tecla Q.'],
        ['Regla', 'Mide distancias en el tapete.'],
    ]],
    ['Añadir al tapete', [
        ['Obstáculo', 'Zona que el robot debe evitar. Se puede mover y cambiar de tamaño.'],
        ['Marca de misión', 'Figura para señalar un punto de interés. No bloquea al robot.'],
    ]],
    ['Movimientos', [
        ['Botón Movimientos', 'Abre o cierra la lista de giros y avances.'],
        ['Valores', 'Toca un número para cambiarlo. Un número negativo invierte el sentido.'],
        ['⇄', 'En un giro, va por el otro lado y queda mirando igual (45° o 315°). En un avance, cambia entre Avanzar y Atrás.'],
        ['Vista previa', 'Al tocar un movimiento, el tapete muestra lo que hará el robot.'],
        ['+ Nueva y ⋯', '+ Nueva crea un tramo aparte (tecla A). ⋯ cambia color, oculta o elimina la sección.'],
    ]],
    ['Reproducción y vista', [
        ['‹ II › ■', 'Punto anterior, pausa, punto siguiente y volver al inicio.'],
        ['Punto y Velocidad', 'Arrastra Punto para revisar la pose en cada parada. Velocidad cambia la rapidez.'],
        ['Zoom', 'Acerca, aleja o centra el tapete.'],
    ]],
    ['Corregir', [
        ['Deshacer / Rehacer', 'Flechas junto a Añadir. Revierten o repiten el último cambio.'],
    ]],
    ['En el celular', [
        ['⋯ Más', 'Referencia, velocidad, regla, archivo, opciones y ayuda.'],
        ['Acostado', 'El tapete se ve más grande. Pasos abre los movimientos y Salir vuelve a Sidewit.'],
    ]],
    ['Arriba', [
        ['‹ Sidewit', 'Vuelve a la web de Sidewit.'],
        ['Mis planificaciones', 'Se abre con el nombre de arriba. Cada planificación se guarda sola en este navegador. Usa Respaldar todo para tener una copia.'],
        ['Archivo', 'Guarda y carga la ruta, los obstáculos y las marcas.'],
        ['Enviar a CodeSim', 'En Archivo. Abre CodeSim con los giros y avances de las secciones visibles. «Descargar para CodeSim» guarda lo mismo en un archivo.'],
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
