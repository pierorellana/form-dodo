/* Estado único de la aplicación + suscripción. Los datos viven solo en memoria:
   no se usa localStorage, sessionStorage ni cookies (igual que el prototipo). */
(function (App) {
  'use strict';

  /** Estado inicial (también el que se restaura al terminar una consulta). */
  function freshState() {
    return {
      screen: 'home',            // home | form | success | faq | care
      step: 1,                   // paso actual del formulario (1–4)
      maxStep: 1,                // paso más avanzado habilitado
      dir: 1,                    // 1 = avanzar, -1 = retroceder (dirección de la transición)
      f: {
        name: '', dd: '', mm: '', yyyy: '', city: '', ig: '', ig2: '',
        idea: '', color: '', zone: '', zoneOther: '', size: '', sizeCustom: '', avail: [], notes: ''
      },
      files: [],                 // imágenes de referencia: { id, name, file, isHeic, heic, url, loading, failed, out }
      lbId: null,                // imagen abierta en la vista ampliada
      errors: {},                // errores de validación por campo
      banner: false,             // aviso general «Revisa los campos marcados»
      fileErr: '',               // error de carga de imágenes
      drag: false,               // arrastrando un archivo sobre la zona de carga
      sending: false,
      sendErr: false,
      sendErrMsg: '',            // mensaje específico del error de envío ('' = el genérico)
      failedOnce: false,
      faqOpen: -1                // pregunta abierta (-1 = ninguna)
    };
  }

  let state = freshState();
  const listeners = [];

  const store = {
    get: () => state,
    /** Aplica un cambio parcial (objeto o función) y avisa a los suscriptores.
        `after` se ejecuta cuando el DOM ya está actualizado. */
    set(patch, after) {
      const change = typeof patch === 'function' ? patch(state) : patch;
      state = Object.assign({}, state, change);
      listeners.forEach((listener) => listener(state));
      if (after) after();
    },
    /** Vuelve al estado inicial (con cambios opcionales). */
    reset(extra, after) { store.set(Object.assign(freshState(), extra || {}), after); },
    subscribe(listener) { listeners.push(listener); }
  };

  App.store = store;
})(window.Dodogioo = window.Dodogioo || {});
