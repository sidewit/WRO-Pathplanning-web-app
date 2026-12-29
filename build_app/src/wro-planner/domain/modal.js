/** ¿Hay una ventana abierta encima del mapa? (Opciones sigue en la página, oculta, al cerrarse.) */
export const isModalOpen = () => [...document.querySelectorAll('[aria-modal="true"]')]
    .some((el) => !el.closest('[aria-hidden="true"]'));
