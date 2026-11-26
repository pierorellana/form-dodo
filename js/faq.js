/* Preguntas frecuentes: acordeón con una sola pregunta abierta a la vez. */
(function (App) {
  'use strict';
  const { store, dom } = App;

  let items = [];

  function init() {
    items = dom.$$('[data-faq]');
    dom.delegate('click', '.sv-acc-b', (event, button) => {
      const index = items.indexOf(button.closest('[data-faq]'));
      store.set((s) => ({ faqOpen: s.faqOpen === index ? -1 : index }));
    });
  }

  function render(s) {
    items.forEach((item, index) => {
      const open = s.faqOpen === index;
      dom.setClass(item, 'is-open', open);
      dom.setAttr(item.querySelector('.sv-acc-b'), 'aria-expanded', String(open));
    });
  }

  App.faq = { init, render };
})(window.Dodogioo = window.Dodogioo || {});
