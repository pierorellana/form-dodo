/* Navegación entre pantallas y pasos (sin recargar la página), cabecera, indicador de
   progreso, barra de acciones y desplazamiento al inicio. */
(function (App) {
  'use strict';
  const { store, dom, validations } = App;

  const SCREENS = ['home', 'form', 'success', 'faq', 'care'];
  const STEP_TITLES = ['Sobre ti', 'Tu tatuaje', 'Disponibilidad', 'Detalles finales'];
  const LAST_STEP = 4;

  let root, screens, navButtons, stepButtons, panes, banner, stepCount, stepTitle,
      backButton, nextButton, submitButton;

  const prefersReducedMotion = () =>
    !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  /** Si la página está desplazada, vuelve suavemente al inicio de la aplicación. */
  function top() {
    try {
      if (root.getBoundingClientRect().top < 0) {
        root.scrollIntoView({ block: 'start', behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
      }
    } catch (e) { /* scrollIntoView no disponible: no es crítico */ }
  }

  /** Cambia de pantalla. Si venimos de la confirmación, se reinicia el formulario. */
  function go(screen) {
    if (store.get().screen === 'success') { store.reset({ screen }, top); return; }
    store.set({ screen, banner: false }, top);
  }

  function next() {
    const s = store.get();
    const errors = validations.validate(s.step, s.f, s.files);
    if (validations.hasErrors(errors)) { store.set({ errors, banner: true }, top); return; }
    const step = s.step + 1;
    store.set({ step, maxStep: Math.max(s.maxStep, step), dir: 1, errors: {}, banner: false }, top);
  }

  function back() {
    if (store.get().step === 1) { go('home'); return; }
    store.set((s) => ({ step: s.step - 1, dir: -1, errors: {}, banner: false }), top);
  }

  /** Salta a un paso ya habilitado (indicador de progreso y botones «Editar»). */
  function goStep(n) {
    if (n > store.get().maxStep) return;
    store.set((s) => ({ screen: 'form', step: n, dir: n < s.step ? -1 : 1, errors: {}, banner: false }), top);
  }

  function restart() { store.reset(null, top); }

  function init() {
    root = dom.$('#app');
    screens = dom.$$('[data-screen]');
    navButtons = dom.$$('[data-nav]');
    stepButtons = dom.$$('[data-step]');
    panes = dom.$$('[data-pane]');
    banner = dom.$('[data-banner]');
    stepCount = dom.$('[data-step-count]');
    stepTitle = dom.$('[data-step-title]');
    backButton = dom.$('[data-back]');
    nextButton = dom.$('[data-action="next"]');
    submitButton = dom.$('[data-submit]');
    dom.$('[data-copyright]').textContent = '© ' + new Date().getFullYear() + ' Dodogioo';

    const actions = {
      home: () => go('home'),
      faq: () => go('faq'),
      care: () => go('care'),
      form: () => go('form'),
      back,
      next,
      restart,
      edit: (el) => goStep(+el.dataset.stepTarget)
    };
    dom.delegate('click', '[data-action]', (event, el) => {
      const action = actions[el.dataset.action];
      if (action) action(el);
    });
    dom.delegate('click', '[data-step]', (event, el) => goStep(+el.dataset.step));
  }

  function render(s) {
    screens.forEach((el) => dom.setHidden(el, el.dataset.screen !== s.screen));
    navButtons.forEach((el) => {
      const on = el.dataset.nav === s.screen;
      dom.setClass(el, 'is-on', on);
      if (on) el.setAttribute('aria-current', 'page'); else el.removeAttribute('aria-current');
    });

    stepButtons.forEach((el) => {
      const n = +el.dataset.step;
      dom.setClass(el, 'is-current', n === s.step);
      dom.setClass(el, 'is-done', n < s.step);
      dom.setAttr(el, 'aria-current', n === s.step ? 'step' : 'false');
      el.disabled = n > s.maxStep;
    });
    dom.setText(stepCount, 'Paso ' + s.step + ' de ' + LAST_STEP);
    dom.setText(stepTitle, STEP_TITLES[s.step - 1]);

    panes.forEach((el) => {
      dom.setClass(el, 'from-r', s.dir > 0);
      dom.setClass(el, 'from-l', s.dir <= 0);
      dom.setHidden(el, +el.dataset.pane !== s.step);
    });
    dom.setHidden(banner, !s.banner);

    dom.setText(backButton, '← ' + (s.step === 1 ? 'Inicio' : 'Atrás'));
    dom.setHidden(nextButton, s.step >= LAST_STEP);
    dom.setHidden(submitButton, s.step < LAST_STEP);
  }

  App.navigation = { init, render, top };
})(window.Dodogioo = window.Dodogioo || {});
