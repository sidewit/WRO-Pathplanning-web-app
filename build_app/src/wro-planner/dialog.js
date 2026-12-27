/**
 * Avisos y confirmaciones con el estilo de la marca (en lugar de los del navegador).
 * Mientras está abierto, los atajos de teclado de la app no reciben teclas.
 */
// Con `input` (texto inicial) pide un texto y devuelve lo escrito, o false si se cancela.
export const showDialog = ({ title, message = '', confirmLabel = 'Aceptar', cancelLabel = null, danger = false, input = null }) =>
    new Promise((resolve) => {
        const previousFocus = document.activeElement;
        const make = (tag, className, text) => {
            const el = document.createElement(tag);
            el.className = className;
            if (text) el.textContent = text;
            return el;
        };
        const backdrop = make('div', 'sl-dialog');
        const card = make('div', 'sl-dialog__card');
        card.setAttribute('role', 'alertdialog');
        card.setAttribute('aria-modal', 'true');
        card.setAttribute('aria-label', title);
        card.append(make('h2', 'sl-dialog__title', title));
        if (message) card.append(make('p', 'sl-dialog__text', message));
        let field = null;
        if (input !== null) {
            field = make('input', 'sl-dialog__input');
            field.type = 'text';
            field.maxLength = 80;
            field.value = input;
            field.setAttribute('aria-label', title);
            card.append(field);
        }
        const actions = make('div', 'sl-dialog__actions');

        const close = (result) => {
            window.removeEventListener('keydown', onKey, true);
            backdrop.remove();
            previousFocus?.focus?.();
            resolve(result && field ? field.value : result);
        };
        const button = (label, className, result) => {
            const el = make('button', className, label);
            el.type = 'button';
            el.addEventListener('click', () => close(result));
            actions.append(el);
            return el;
        };
        const onKey = (e) => {
            e.stopImmediatePropagation();
            if (e.key === 'Escape') close(false);
            if (e.key === 'Enter' && field && e.target === field) {
                e.preventDefault();
                close(true);
            }
            if (e.key === 'Tab' && !card.contains(document.activeElement)) e.preventDefault();
        };

        const cancel = cancelLabel ? button(cancelLabel, 'sl-btn', false) : null;
        const confirm = button(confirmLabel, `sl-btn ${danger ? 'sl-btn--danger' : 'sl-btn--primary'}`, true);
        card.append(actions);
        backdrop.append(card);
        (document.querySelector('.sl-app') || document.body).append(backdrop);
        window.addEventListener('keydown', onKey, true);
        (field || cancel || confirm).focus();
        field?.select();
    });
