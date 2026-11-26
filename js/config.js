/* Dodogioo — configuración.
   Todos los scripts cuelgan de un único espacio de nombres (window.Dodogioo) y se cargan como
   scripts clásicos: así el sitio también funciona abriendo index.html con doble clic (file://),
   algo que los módulos ES no permiten. */
(function (App) {
  'use strict';

  App.config = Object.freeze({
    /** Imágenes de referencia: máximo y peso máximo por archivo. */
    maxFiles: 3,
    maxFileBytes: 10 * 1024 * 1024,
    /** Función que envía la consulta por correo (ver netlify/functions/send-consultation.js). */
    endpoint: '/.netlify/functions/send-consultation',
    /** Tiempo máximo de espera de la respuesta (ms). */
    requestTimeoutMs: 25000,
    /** Duración del retraso simulado antes del error de prueba (ms). */
    sendDelayMs: 1500,
    /** Fotos: se redimensionan y convierten a JPEG en el navegador antes de enviarlas. */
    photoMaxSide: 1600,
    photoMaxBytes: 900 * 1024,
    /** Clave pública de Cloudflare Turnstile (anti-spam). Vacío = desactivado. */
    turnstileSiteKey: '',
    /** Longitud mínima de la descripción del tatuaje. */
    ideaMinLength: 20,
    /** Edad mínima y máxima aceptadas. */
    minAge: 18,
    maxAge: 110,
    /** Para probar el estado de error y reintento: añade ?simularError=1 a la URL.
        Falla el primer intento (sin llamar al servidor) y el segundo se envía normalmente. */
    simulateSendError: /[?&]simularError=1(&|$)/.test(window.location.search)
  });
})(window.Dodogioo = window.Dodogioo || {});
