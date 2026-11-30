/* Envío de la consulta por correo.

   El navegador NO envía el correo: manda los datos a la función de Netlify
   (netlify/functions/send-consultation.js), que guarda la clave secreta y envía el correo al
   tatuador con Resend. Ningún dato queda almacenado: ni aquí ni en el servidor. */
(function (App) {
  'use strict';
  const { store, dom, validations, config } = App;

  const MESSAGES = {
    timeout: 'El envío tardó demasiado. Revisa tu conexión e inténtalo de nuevo; tus datos siguen aquí.',
    rate_limited: 'Has enviado varias consultas seguidas. Espera unos minutos e inténtalo de nuevo; tus datos siguen aquí.',
    invalid: 'Revisa que todos los campos estén completos y correctos e inténtalo de nuevo; tus datos siguen aquí.'
  };

  let button, sendError, defaultErrorText, mode = '';

  /** Error de envío con (opcionalmente) un mensaje específico para la persona. */
  class SendError extends Error {
    constructor(userMessage) { super('send failed'); this.userMessage = userMessage || ''; }
  }

  const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

  /** Envía el JSON al servidor y devuelve su respuesta, o lanza SendError. */
  async function post(body) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), config.requestTimeoutMs);
    try {
      const res = await fetch(config.endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
        signal: controller.signal
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.ok) throw new SendError(MESSAGES[data.error]);
      return data;
    } catch (e) {
      if (e instanceof SendError) throw e;
      throw new SendError(e && e.name === 'AbortError' ? MESSAGES.timeout : '');
    } finally {
      clearTimeout(timer);
    }
  }

  /** Prepara las fotos y envía la consulta al servidor. Resuelve si se envió; rechaza si no. */
  async function deliver(s) {
    if (config.simulateSendError && !s.failedOnce) { // modo de prueba: ?simularError=1
      await wait(config.sendDelayMs);
      throw new SendError('');
    }
    let photos;
    try { photos = await App.images.prepare(s.files); } catch (e) { throw new SendError(e.userMessage); }
    let captcha;
    try { captcha = await App.captcha.getToken(); } catch (e) { throw new SendError('No se pudo verificar que eres una persona. Inténtalo de nuevo.'); }

    return post({
      fields: s.f,
      photos,
      hp: dom.$('[data-honeypot]').value,        // campo trampa para bots: las personas no lo ven
      elapsedMs: Math.round(performance.now()), // tiempo desde que se abrió la página
      captcha
    });
  }

  function submit() {
    const s = store.get();
    if (s.sending) return; // evita envíos duplicados

    // Se vuelven a validar todos los pasos antes de enviar.
    for (let n = 1; n <= 4; n++) {
      const errors = validations.validate(n, s.f, s.files);
      if (validations.hasErrors(errors)) { store.set({ step: n, errors, banner: true }, App.navigation.top); return; }
    }

    store.set({ sending: true, sendErr: false, sendErrMsg: '' });
    deliver(s).then(
      () => store.set({ sending: false, screen: 'success' }, App.navigation.top),
      (error) => store.set({ sending: false, sendErr: true, sendErrMsg: (error && error.userMessage) || '', failedOnce: true })
    );
  }

  function init() {
    button = dom.$('[data-submit]');
    sendError = dom.$('[data-send-error]');
    defaultErrorText = sendError.textContent;
    dom.delegate('click', '[data-action="submit"]', submit);
  }

  function render(s) {
    button.disabled = s.sending || !validations.isFormValid(s.f, s.files);
    dom.setAttr(button, 'aria-busy', String(s.sending));

    const nextMode = s.sending ? 'sending' : (s.sendErr ? 'retry' : 'send');
    if (nextMode !== mode) { // no se recrea el spinner en cada render
      mode = nextMode;
      if (mode === 'sending') button.innerHTML = '<span class="sv-spin" aria-hidden="true"></span>Enviando';
      else button.textContent = mode === 'retry' ? 'Reintentar' : 'Enviar consulta';
    }
    dom.setText(sendError, s.sendErrMsg || defaultErrorText);
    dom.setHidden(sendError, !s.sendErr);
  }

  App.submission = { init, render };
})(window.Dodogioo = window.Dodogioo || {});
