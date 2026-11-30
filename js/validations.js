/* Reglas de validación (funciones puras). Mensajes y criterios idénticos al prototipo. */
(function (App) {
  'use strict';
  const { config } = App;

  /** Normaliza un usuario de Instagram: sin espacios, sin «@» iniciales y en minúsculas. */
  function cleanIg(value) {
    return String(value || '').trim().replace(/^@+/, '').toLowerCase();
  }

  /** Devuelve el mensaje de error de la fecha de nacimiento, o '' si es válida. */
  function dobError(f) {
    if (!f.dd || !f.mm || !f.yyyy || String(f.yyyy).length !== 4) return 'Completa tu fecha de nacimiento.';
    const d = +f.dd, m = +f.mm, y = +f.yyyy;
    const date = new Date(y, m - 1, d);
    if (date.getFullYear() !== y || date.getMonth() !== m - 1 || date.getDate() !== d) return 'Esa fecha no es válida.';
    const now = new Date();
    let age = now.getFullYear() - y;
    if (now.getMonth() < m - 1 || (now.getMonth() === m - 1 && now.getDate() < d)) age--;
    if (age < 0 || age > config.maxAge) return 'Revisa el año.';
    if (age < config.minAge) return 'Solo se atienden consultas de personas mayores de edad.';
    return '';
  }

  /** Valida los campos de un paso. Devuelve { campo: mensaje } (vacío si todo está bien). */
  function validate(step, f, files) {
    const e = {};
    const activeFiles = Array.isArray(files) ? files.filter((file) => !file.out) : [];
    if (step === 1) {
      if (f.name.trim().length < 3) e.name = 'Escribe tu nombre completo.';
      const dob = dobError(f);
      if (dob) e.dob = dob;
      if (!f.city) e.city = 'Elige una ciudad.';
      const ig = cleanIg(f.ig), ig2 = cleanIg(f.ig2);
      if (!ig) e.ig = 'Necesito tu usuario para poder escribirte.';
      else if (!/^[a-z0-9._]{1,30}$/.test(ig)) e.ig = 'Solo letras, números, puntos y guiones bajos.';
      if (ig && ig2 !== ig) e.ig2 = ig2 ? 'Los usuarios no coinciden.' : 'Repite tu usuario para confirmarlo.';
    }
    if (step === 2) {
      if (f.idea.trim().length < config.ideaMinLength) e.idea = 'Cuéntame un poco más (mínimo ' + config.ideaMinLength + ' caracteres).';
      if (!f.color) e.color = 'Elige una opción.';
      if (!activeFiles.length) e.photos = 'Añade al menos una imagen de referencia.';
      if (!f.zone) e.zone = 'Elige una zona.';
      else if (f.zone === 'otra' && !f.zoneOther.trim()) e.zone = 'Indica la zona.';
      if (!f.size) e.size = 'Elige un tamaño.';
      else if (f.size === 'custom' && !f.sizeCustom.trim()) e.size = 'Indica la medida aproximada.';
    }
    if (step === 3 && !f.avail.length) e.avail = 'Elige al menos una opción.';
    return e;
  }

  const hasErrors = (errors) => Object.keys(errors).length > 0;

  /** ¿Están completos y correctos los pasos 1–3? (habilita el botón de enviar) */
  const isFormValid = (f, files) => [1, 2, 3].every((step) => !hasErrors(validate(step, f, files)));

  App.validations = { cleanIg, dobError, validate, hasErrors, isFormValid };
})(window.Dodogioo = window.Dodogioo || {});
