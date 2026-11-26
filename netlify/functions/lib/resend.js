'use strict';
/* Cliente mínimo de Resend (https://resend.com/docs/api-reference/emails/send-email).
   Sin dependencias: usa fetch global (Node 18+), inyectable para pruebas. */

class ResendError extends Error {
  constructor(message, status, detail) {
    super(message);
    this.name = 'ResendError';
    this.status = status;
    this.detail = detail; // cuerpo de error de Resend (no contiene datos del cliente)
  }
}

/** @param {{apiKey:string, timeoutMs?:number, fetchImpl?:Function}} cfg */
function createClient(cfg) {
  const fetchImpl = cfg.fetchImpl || fetch;

  return {
    /**
     * @param {{from:string, to:string[], subject:string, html:string, text:string,
     *          attachments?:{filename:string, content:string, content_type?:string}[]}} email
     *        `content` de cada adjunto es el archivo en base64.
     */
    async send(email) {
      const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
      const timer = controller ? setTimeout(() => controller.abort(), cfg.timeoutMs || 8000) : null;
      try {
        const res = await fetchImpl('https://api.resend.com/emails', {
          method: 'POST',
          headers: { Authorization: 'Bearer ' + cfg.apiKey, 'Content-Type': 'application/json' },
          body: JSON.stringify(email),
          signal: controller ? controller.signal : undefined
        });
        const body = await res.json().catch(() => ({}));
        if (!res.ok) throw new ResendError('Resend respondió ' + res.status, res.status, body);
        return body;
      } catch (e) {
        if (e instanceof ResendError) throw e;
        throw new ResendError(e && e.name === 'AbortError' ? 'Tiempo de espera agotado' : 'Error de red', 0, null);
      } finally {
        if (timer) clearTimeout(timer);
      }
    }
  };
}

module.exports = { createClient, ResendError };
