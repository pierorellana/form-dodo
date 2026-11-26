/* Pasos 1–3: campos de texto, opciones seleccionables y errores de validación.
   Los campos son nodos estáticos del HTML; aquí solo se sincronizan sus valores y
   estados, de modo que escribir nunca recrea un input (no se pierde el foco). */
(function (App) {
  'use strict';
  const { store, dom, validations } = App;

  const TEXT_KEYS = ['name', 'ig', 'ig2', 'idea', 'zoneOther', 'sizeCustom', 'notes', 'dd', 'yyyy'];
  const ERROR_KEYS = ['name', 'dob', 'city', 'ig', 'ig2', 'idea', 'color', 'zone', 'size', 'avail'];

  let inputs, selects, fields, errorEls, groups, igMatch, ideaCount, monthSelect, yearInput;

  /** Actualiza un campo, limpia los errores que dependen de él y descarta el error de envío. */
  function setField(key, value) {
    store.set((s) => {
      const errors = Object.assign({}, s.errors);
      delete errors[key];
      if (key === 'dd' || key === 'mm' || key === 'yyyy') delete errors.dob;
      if (key === 'ig') delete errors.ig2;
      if (key === 'zoneOther') delete errors.zone;
      if (key === 'sizeCustom') delete errors.size;
      return { f: Object.assign({}, s.f, { [key]: value }), errors, sendErr: false };
    });
  }

  /** Filtro de cada campo al escribir (devuelve el valor que se guarda). */
  const sanitize = {
    dd: (v) => v.replace(/\D/g, '').slice(0, 2),
    yyyy: (v) => v.replace(/\D/g, '').slice(0, 4)
  };

  function onTextInput(el) {
    const key = el.dataset.input;
    const value = sanitize[key] ? sanitize[key](el.value) : el.value;
    setField(key, value);
    if (key === 'dd' && value.length === 2) monthSelect.focus();
  }

  function onMonthChange(el) {
    setField('mm', el.value);
    if (el.value) yearInput.focus();
  }

  function toggleAvail(id) {
    const cur = store.get().f.avail;
    setField('avail', cur.indexOf(id) > -1 ? cur.filter((x) => x !== id) : cur.concat([id]));
  }

  function onOptionClick(group, value) {
    if (group === 'avail') toggleAvail(value);
    else setField(group, value);
  }

  /** Texto de una opción leído del HTML (única fuente de etiquetas). */
  const option = (group, value) => dom.$('[data-group="' + group + '"] [data-value="' + value + '"]');
  const optionLabel = (group, value) => { const el = option(group, value); return el ? el.firstChild.textContent : ''; };
  const sizeRange = (value) => { const el = option('size', value); return el ? el.querySelector('span').textContent : ''; };
  const availLabel = (value) => option('avail', value).getAttribute('aria-label');
  const availOrder = () => dom.$$('[data-group="avail"] [data-value]').map((el) => el.dataset.value);

  function init() {
    inputs = {};
    dom.$$('[data-input]').forEach((el) => { inputs[el.dataset.input] = el; });
    monthSelect = inputs.mm;
    yearInput = inputs.yyyy;
    fields = {};
    dom.$$('[data-field]').forEach((el) => { fields[el.dataset.field] = el; });
    errorEls = {};
    dom.$$('[data-err]').forEach((el) => { errorEls[el.dataset.err] = el; });
    groups = {};
    dom.$$('[data-group]').forEach((el) => { groups[el.dataset.group] = dom.$$('[data-value]', el); });
    igMatch = dom.$('[data-ig-match]');
    ideaCount = dom.$('[data-idea-count]');

    TEXT_KEYS.forEach((key) => inputs[key].addEventListener('input', () => onTextInput(inputs[key])));
    monthSelect.addEventListener('change', () => onMonthChange(monthSelect));
    dom.delegate('click', '[data-group] [data-value]', (event, el) => {
      onOptionClick(el.closest('[data-group]').dataset.group, el.dataset.value);
    });
  }

  function render(s) {
    const f = s.f;

    Object.keys(inputs).forEach((key) => { if (key !== 'mm' && f[key] !== undefined) dom.setValue(inputs[key], f[key]); });
    dom.setValue(monthSelect, f.mm);

    ERROR_KEYS.forEach((key) => {
      const message = s.errors[key] || '';
      dom.setClass(fields[key], 'is-err', !!message);
      dom.setText(errorEls[key], message);
      dom.setHidden(errorEls[key], !message);
    });

    ['city', 'color', 'zone', 'size'].forEach((group) => {
      groups[group].forEach((el) => {
        const on = f[group] === el.dataset.value;
        dom.setClass(el, 'is-on', on);
        dom.setAttr(el, 'aria-pressed', String(on));
      });
    });
    groups.avail.forEach((el) => {
      const on = f.avail.indexOf(el.dataset.value) > -1;
      dom.setClass(el, 'is-on', on);
      dom.setAttr(el, 'aria-pressed', String(on));
    });

    dom.setHidden(inputs.zoneOther, f.zone !== 'otra');
    dom.setHidden(inputs.sizeCustom, f.size !== 'custom');

    const ig = validations.cleanIg(f.ig);
    dom.setHidden(igMatch, !(ig && validations.cleanIg(f.ig2) === ig));

    const n = f.idea.trim().length;
    dom.setText(ideaCount, n < App.config.ideaMinLength ? n + ' / ' + App.config.ideaMinLength : '');
  }

  App.form = { init, render, optionLabel, sizeRange, availLabel, availOrder };
})(window.Dodogioo = window.Dodogioo || {});
