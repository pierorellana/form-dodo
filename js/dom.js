/* Utilidades DOM: selección, escritura idempotente (no toca el DOM si no hay cambios,
   para no perder foco, selección ni reiniciar animaciones) y reconciliación de listas. */
(function (App) {
  'use strict';

  const $ = (selector, root) => (root || document).querySelector(selector);
  const $$ = (selector, root) => Array.from((root || document).querySelectorAll(selector));

  /** Escucha un evento en el documento y delega en el elemento que coincide con `selector`. */
  function delegate(type, selector, handler) {
    document.addEventListener(type, (event) => {
      const target = event.target instanceof Element ? event.target.closest(selector) : null;
      if (target) handler(event, target);
    });
  }

  const setText = (el, text) => { if (el.textContent !== text) el.textContent = text; };
  const setHidden = (el, hidden) => { if (el.hidden !== hidden) el.hidden = hidden; };
  const setValue = (el, value) => { if (el.value !== value) el.value = value; };
  const setClass = (el, name, on) => { if (el.classList.contains(name) !== on) el.classList.toggle(name, on); };
  const setAttr = (el, name, value) => { if (el.getAttribute(name) !== value) el.setAttribute(name, value); };

  /**
   * Sincroniza los hijos de `container` con `items` (por clave), conservando los elementos
   * existentes: así no se reinician animaciones ni se recargan imágenes.
   */
  function reconcile(container, items, getKey, create, update) {
    const existing = new Map();
    Array.from(container.children).forEach((el) => existing.set(el.dataset.key, el));
    items.forEach((item, index) => {
      const key = getKey(item);
      let el = existing.get(key);
      if (el) existing.delete(key);
      else { el = create(item); el.dataset.key = key; }
      update(el, item);
      if (container.children[index] !== el) container.insertBefore(el, container.children[index] || null);
    });
    existing.forEach((el) => el.remove());
  }

  /** Crea un elemento a partir de HTML estático de confianza (iconos SVG propios). */
  function html(markup) {
    const template = document.createElement('template');
    template.innerHTML = markup.trim();
    return template.content.firstElementChild;
  }

  App.dom = { $, $$, delegate, setText, setHidden, setValue, setClass, setAttr, reconcile, html };
})(window.Dodogioo = window.Dodogioo || {});
