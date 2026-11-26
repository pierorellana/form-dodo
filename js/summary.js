/* Paso 4 — resumen de la consulta. Se mantiene sincronizado con el estado, así que
   cualquier cambio hecho en otro paso se refleja automáticamente. */
(function (App) {
  'use strict';
  const { dom, validations, form, gallery, config } = App;

  const IDEA_PREVIEW_LENGTH = 140;
  const EMPTY = '—';

  let els = {};

  const pad2 = (v) => String(v).padStart(2, '0');

  /** Valores de texto del resumen, ya formateados para mostrar. */
  function summaryValues(f) {
    const idea = f.idea.trim();
    const sizeLabel = f.size ? form.optionLabel('size', f.size) : '';
    return {
      name: f.name,
      dob: f.dd && f.mm && f.yyyy ? pad2(f.dd) + '/' + pad2(f.mm) + '/' + f.yyyy : EMPTY,
      city: f.city,
      ig: validations.cleanIg(f.ig),
      igHandle: '@' + validations.cleanIg(f.ig),
      firstName: f.name.trim().split(/\s+/)[0] || '',
      idea: idea.length > IDEA_PREVIEW_LENGTH ? idea.slice(0, IDEA_PREVIEW_LENGTH) + '…' : (idea || EMPTY),
      color: f.color ? form.optionLabel('color', f.color) : EMPTY,
      zone: f.zone === 'otra' ? (f.zoneOther || 'Otra') : (f.zone ? form.optionLabel('zone', f.zone) : EMPTY),
      size: !f.size ? EMPTY : (f.size === 'custom' ? f.sizeCustom : sizeLabel + ', ' + form.sizeRange(f.size))
    };
  }

  function createThumb(file) {
    const figure = dom.html('<figure class="sv-ph"><button class="sv-ph-b" type="button" data-action="open-image"></button></figure>');
    figure.querySelector('.sv-ph-b').setAttribute('aria-label', 'Ampliar ' + file.name);
    return figure;
  }

  function updateThumb(figure, file) {
    if (figure._file === file) return;
    figure._file = file;
    gallery.syncPreview(figure.querySelector('.sv-ph-b'), file, false);
  }

  function renderAvailability(selected) {
    const labels = form.availOrder().filter((id) => selected.indexOf(id) > -1).map(form.availLabel);
    const signature = labels.join('|');
    if (els.avail.dataset.signature === signature) return;
    els.avail.dataset.signature = signature;
    els.avail.replaceChildren(...labels.map((label) => {
      const tag = document.createElement('span');
      tag.className = 'sv-tag';
      tag.textContent = label;
      return tag;
    }));
  }

  function init() {
    els = {
      values: dom.$$('[data-sum]'),
      texts: dom.$$('[data-text]'),
      gallery: dom.$('[data-summary-gallery]'),
      noFiles: dom.$('[data-summary-nofiles]'),
      avail: dom.$('[data-summary-avail]')
    };
  }

  function render(s) {
    const values = summaryValues(s.f);
    els.values.forEach((el) => dom.setText(el, values[el.dataset.sum]));
    // Frases con datos del usuario: un único nodo de texto (mismo renderizado que el prototipo).
    els.texts.forEach((el) => dom.setText(el, el.dataset.text.replace(/\{(\w+)\}/g, (match, key) => values[key])));

    dom.setHidden(els.gallery, s.files.length === 0);
    dom.setHidden(els.noFiles, s.files.length > 0);
    els.gallery.className = 'sv-gal is-sm n' + Math.max(1, Math.min(config.maxFiles, s.files.length));
    dom.reconcile(els.gallery, s.files, (f) => f.id, createThumb, updateThumb);

    renderAvailability(s.f.avail);
  }

  App.summary = { init, render };
})(window.Dodogioo = window.Dodogioo || {});
