/* Anti-spam opcional con Cloudflare Turnstile (modo invisible: solo muestra un desafío si hace falta).
   Se activa poniendo la clave pública en `config.turnstileSiteKey`; con la clave vacía no se carga nada
   externo. El servidor lo verifica si existe la variable de entorno TURNSTILE_SECRET. */
(function (App) {
  'use strict';
  const { config } = App;
  const SCRIPT_URL = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';

  let scriptPromise = null;
  let widgetId = null;

  function loadScript() {
    if (window.turnstile) return Promise.resolve();
    if (!scriptPromise) {
      scriptPromise = new Promise((resolve, reject) => {
        const script = document.createElement('script');
        script.src = SCRIPT_URL;
        script.async = true;
        script.onload = resolve;
        script.onerror = () => { scriptPromise = null; reject(new Error('turnstile')); };
        document.head.appendChild(script);
      });
    }
    return scriptPromise;
  }

  /** Devuelve un token de verificación ('' si el anti-spam está desactivado). */
  function getToken() {
    if (!config.turnstileSiteKey) return Promise.resolve('');
    return loadScript().then(() => new Promise((resolve, reject) => {
      if (widgetId !== null) window.turnstile.remove(widgetId);
      const holder = document.createElement('div');
      holder.className = 'sv-captcha';
      document.body.appendChild(holder);
      const finish = (fn) => (value) => { window.turnstile.remove(widgetId); widgetId = null; holder.remove(); fn(value); };
      widgetId = window.turnstile.render(holder, {
        sitekey: config.turnstileSiteKey,
        appearance: 'interaction-only',
        callback: finish(resolve),
        'error-callback': finish(() => reject(new Error('turnstile'))),
        'timeout-callback': finish(() => reject(new Error('turnstile')))
      });
    }));
  }

  App.captcha = { getToken };
})(window.Dodogioo = window.Dodogioo || {});
