/* Imágenes de referencia (paso 2): selección, arrastrar y soltar, previsualización,
   reemplazo, eliminación, galería dinámica y vista ampliada.
   Los archivos se leen en el navegador (FileReader); no se suben a ningún servidor. */
(function (App) {
  'use strict';
  const { store, dom, config } = App;

  const REMOVE_ICON = '<svg width="10" height="10" viewBox="0 0 10 10" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><path d="M1.5 1.5l7 7M8.5 1.5l-7 7"></path></svg>';
  const ACCEPTED_TYPES = /^image\/(jpe?g|png|webp|gif|heic|heif)$/i;
  const ACCEPTED_EXTENSIONS = ['jpg', 'jpeg', 'png', 'webp', 'gif', 'heic', 'heif'];
  const REMOVE_ANIMATION_MS = 200;

  let fileSeq = 0;
  let replacingId = null;   // imagen que se está reemplazando con «Cambiar»
  let lastFocus = null;     // elemento que tenía el foco antes de abrir la vista ampliada
  let els = {};

  /* ── Estado de las imágenes ──────────────────────────────────────── */

  function patchFile(id, props) {
    store.set((s) => {
      const target = s.files.find((x) => x.id === id);
      if (!target || Object.keys(props).every((k) => target[k] === props[k])) return {};
      return { files: s.files.map((x) => (x.id === id ? Object.assign({}, x, props) : x)) };
    });
  }

  function readFile(file, id) {
    try {
      const reader = new FileReader();
      reader.onload = () => patchFile(id, { url: String(reader.result || '') });
      reader.onerror = () => patchFile(id, { loading: false, failed: true });
      reader.readAsDataURL(file);
    } catch (e) {
      patchFile(id, { loading: false, failed: true });
    }
  }

  /** Valida una imagen y devuelve un mensaje de error, o una cadena vacía si es válida. */
  function validateFile(file) {
    const ext = (String(file.name || '').match(/\.([a-z0-9]+)$/i) || [, ''])[1].toLowerCase();
    if (!(ACCEPTED_TYPES.test(file.type) || ACCEPTED_EXTENSIONS.indexOf(ext) > -1)) return '«' + file.name + '» no es compatible. Usa JPG, PNG o HEIC.';
    if (file.size > config.maxFileBytes) return '«' + file.name + '» supera los ' + (config.maxFileBytes / 1048576) + ' MB.';
    return '';
  }

  /** Añade una imagen válida o reemplaza la indicada por `replaceId`. */
  function addOne(file, replaceId) {
    const error = validateFile(file);
    if (error) return error;
    const ext = (String(file.name || '').match(/\.([a-z0-9]+)$/i) || [, ''])[1].toLowerCase();
    const isHeic = /heic|heif/i.test(file.type) || ext === 'heic' || ext === 'heif';

    fileSeq += 1;
    const id = 'f' + fileSeq;
    const item = { id, name: file.name, file, isHeic, heic: false, url: '', loading: true, failed: false, out: false };
    store.set((s) => {
      const files = s.files.slice();
      const at = replaceId ? files.findIndex((x) => x.id === replaceId) : -1;
      if (at > -1) files[at] = item; else files.push(item);
      return { files };
    });
    readFile(file, id);
    return '';
  }

  /** Valida y añade todas las imágenes seleccionadas, hasta completar el máximo. */
  function addFiles(list, replaceId) {
    const selected = Array.prototype.slice.call(list || []);
    if (!selected.length) return;
    const errors = [];

    if (replaceId) {
      const error = addOne(selected[0], replaceId);
      if (error) errors.push(error);
    } else {
      const live = store.get().files.filter((x) => !x.out).length;
      if (live >= config.maxFiles) {
        errors.push('Ya tienes ' + config.maxFiles + ' imágenes. Quita una para añadir otra.');
      } else {
        const available = config.maxFiles - live;
        let added = 0;
        let overflow = false;
        selected.forEach((file) => {
          if (added >= available) {
            const error = validateFile(file);
            if (error) errors.push(error); else overflow = true;
            return;
          }
          const error = addOne(file);
          if (error) errors.push(error); else added += 1;
        });
        if (overflow) errors.push('Solo puedes añadir hasta ' + config.maxFiles + ' imágenes.');
      }
    }

    store.set({ fileErr: errors[0] || '', drag: false });
  }

  function removeFile(id) {
    store.set((s) => ({
      files: s.files.map((x) => (x.id === id ? Object.assign({}, x, { out: true }) : x)),
      fileErr: '',
      lbId: s.lbId === id ? null : s.lbId
    }));
    setTimeout(() => store.set((s) => ({ files: s.files.filter((x) => x.id !== id) })), REMOVE_ANIMATION_MS);
  }

  /* ── Vista ampliada ──────────────────────────────────────────────── */

  function openLightbox(id) {
    lastFocus = document.activeElement;
    store.set({ lbId: id }, () => {
      try { if (els.lightbox.getBoundingClientRect().top < 0) els.lightbox.scrollIntoView({ block: 'nearest' }); } catch (e) { /* no crítico */ }
      els.lightboxClose.focus();
    });
  }

  function closeLightbox() {
    if (!store.get().lbId) return;
    store.set({ lbId: null }, () => { if (lastFocus && lastFocus.focus) lastFocus.focus(); });
  }

  function onLightboxKey(event) {
    if (event.key === 'Escape') closeLightbox();
    else if (event.key === 'Tab') { event.preventDefault(); els.lightboxClose.focus(); } // el único control es «Cerrar»
  }

  /* ── Miniaturas (galería del paso 2 y resumen del paso 4) ────────── */

  /** Muestra u oculta un indicador de estado (cargando, error, HEIC) sobre la miniatura. */
  function syncBadge(button, kind, show, markup, extraClass) {
    const badge = button.querySelector('[data-status="' + kind + '"]');
    if (show && !badge) {
      button.appendChild(dom.html('<span class="sv-ph-st' + (extraClass || '') + '" data-status="' + kind + '">' + markup + '</span>'));
    } else if (!show && badge) {
      badge.remove();
    }
  }

  /** Mantiene la imagen y el indicador de estado de una miniatura, sin recrear la <img>. */
  function syncPreview(button, file, interactive) {
    const shownUrl = file.failed || file.heic ? '' : file.url;
    let img = button.querySelector('img');
    if (shownUrl && !img) {
      img = document.createElement('img');
      img.alt = '';
      if (interactive) {
        img.addEventListener('load', () => patchFile(file.id, { loading: false }));
        img.addEventListener('error', () => {
          const current = store.get().files.find((x) => x.id === file.id);
          patchFile(file.id, current && current.isHeic ? { loading: false, heic: true, url: '' } : { loading: false, failed: true });
        });
      }
      button.insertBefore(img, button.firstChild);
    }
    if (shownUrl && button._url !== shownUrl) { img.src = shownUrl; button._url = shownUrl; }
    if (!shownUrl && img) { img.remove(); button._url = ''; }

    if (interactive) {
      syncBadge(button, 'loading', file.loading, '<span class="sv-spin" aria-hidden="true"></span>Cargando');
      syncBadge(button, 'failed', file.failed, 'No se pudo cargar', ' is-err');
      syncBadge(button, 'heic', file.heic, 'HEIC<br>sin vista previa');
    } else {
      syncBadge(button, 'heic', file.heic, 'HEIC');
    }
  }

  function createFigure(file) {
    const figure = dom.html(
      '<figure class="sv-ph">' +
        '<button class="sv-ph-b" type="button" data-action="open-image"></button>' +
        '<button class="sv-ph-x" type="button" data-action="remove-image">' + REMOVE_ICON + '</button>' +
        '<figcaption><button class="sv-ph-c" type="button" data-action="replace-image">Cambiar</button></figcaption>' +
      '</figure>');
    figure.querySelector('.sv-ph-b').setAttribute('aria-label', 'Ampliar ' + file.name);
    figure.querySelector('.sv-ph-x').setAttribute('aria-label', 'Quitar ' + file.name);
    return figure;
  }

  function updateFigure(figure, file) {
    if (figure._file === file) return;
    figure._file = file;
    dom.setClass(figure, 'is-out', file.out);
    syncPreview(figure.querySelector('.sv-ph-b'), file, true);
  }

  /* ── Render ──────────────────────────────────────────────────────── */

  function render(s) {
    const live = s.files.filter((x) => !x.out).length;
    const counter = live + ' de ' + config.maxFiles + ' imágenes';
    els.counts.forEach((el) => dom.setText(el, counter));
    dom.setHidden(els.dropzone, live >= config.maxFiles);
    dom.setHidden(els.full, live < config.maxFiles);
    dom.setClass(els.dropzone, 'is-drag', s.drag);

    const requiredError = !live && s.errors.photos ? s.errors.photos : '';
    dom.setText(els.error, s.fileErr || requiredError);
    dom.setHidden(els.error, !(s.fileErr || requiredError));

    dom.setHidden(els.gallery, s.files.length === 0);
    els.gallery.className = 'sv-gal n' + Math.max(1, Math.min(config.maxFiles, s.files.length));
    dom.reconcile(els.gallery, s.files, (f) => f.id, createFigure, updateFigure);

    const open = s.lbId ? s.files.find((x) => x.id === s.lbId && !x.out) : null;
    dom.setHidden(els.lightbox, !open);
    if (open) {
      const img = els.lightboxImage;
      dom.setHidden(img, !open.url);
      if (open.url) { if (img._url !== open.url) { img.src = open.url; img._url = open.url; } img.alt = open.name; }
      dom.setHidden(els.lightboxHeic, !open.heic);
      dom.setText(els.lightboxName, open.name);
    }
  }

  /* ── Eventos ─────────────────────────────────────────────────────── */

  function init() {
    els = {
      dropzone: dom.$('[data-dropzone]'),
      full: dom.$('[data-file-full]'),
      counts: dom.$$('[data-file-count]'),
      input: dom.$('[data-file-input]'),
      replaceInput: dom.$('[data-replace-input]'),
      error: dom.$('[data-err="file"]'),
      gallery: dom.$('[data-gallery]'),
      lightbox: dom.$('[data-lightbox]'),
      lightboxClose: dom.$('.sv-lb-x'),
      lightboxImage: dom.$('[data-lb-img]'),
      lightboxHeic: dom.$('[data-lb-heic]'),
      lightboxName: dom.$('[data-lb-name]')
    };

    els.input.addEventListener('change', (event) => { addFiles(event.target.files); event.target.value = ''; });
    els.replaceInput.addEventListener('change', (event) => {
      addFiles(event.target.files, replacingId);
      replacingId = null;
      event.target.value = '';
    });

    els.dropzone.addEventListener('dragover', (event) => { event.preventDefault(); if (!store.get().drag) store.set({ drag: true }); });
    els.dropzone.addEventListener('dragleave', (event) => { if (!els.dropzone.contains(event.relatedTarget)) store.set({ drag: false }); });
    els.dropzone.addEventListener('drop', (event) => { event.preventDefault(); addFiles(event.dataTransfer && event.dataTransfer.files); });
    // Soltar un archivo fuera de la zona no debe abrirlo en la pestaña (se perdería el formulario).
    ['dragover', 'drop'].forEach((type) => window.addEventListener(type, (event) => {
      if (event.dataTransfer && Array.prototype.indexOf.call(event.dataTransfer.types || [], 'Files') > -1) event.preventDefault();
    }));

    const idOf = (el) => el.closest('[data-key]').dataset.key;
    const openable = (id) => { const f = store.get().files.find((x) => x.id === id); return f && !f.failed && !f.loading; };
    const actions = {
      'open-image': (el) => { const id = idOf(el); if (openable(id)) openLightbox(id); },
      'remove-image': (el) => removeFile(idOf(el)),
      'replace-image': (el) => { replacingId = idOf(el); els.replaceInput.click(); },
      'close-lightbox': closeLightbox
    };
    dom.delegate('click', '[data-action]', (event, el) => {
      const action = actions[el.dataset.action];
      if (action) action(el);
    });

    els.lightbox.addEventListener('keydown', onLightboxKey);
    els.lightbox.addEventListener('click', (event) => { if (event.target === els.lightbox) closeLightbox(); });
  }

  App.gallery = { init, render, syncPreview };
})(window.Dodogioo = window.Dodogioo || {});
