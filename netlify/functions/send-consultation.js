'use strict';
/* Netlify Function: recibe la consulta del formulario y la envía por correo con Resend.

   POST /.netlify/functions/send-consultation
   Cuerpo JSON: { fields, photos: [base64 JPEG], hp, elapsedMs, captcha? }
   Respuesta:   { ok: true } | { ok: false, error: "<código>" }

   Variables de entorno (Netlify → Site configuration → Environment variables):
     RESEND_API_KEY    Clave de API de Resend (empieza por re_)
     MAIL_TO           Correo(s) que reciben las consultas; varios separados por comas
     RESEND_FROM       Remitente (por defecto: Dodogioo <onboarding@resend.dev>, el de pruebas de Resend)
     MAIL_MODE         "live" (por defecto) o "mock" (no envía nada; devuelve la vista previa)
     ALLOWED_ORIGIN    Orígenes permitidos, separados por comas (por defecto: el propio sitio)
     TURNSTILE_SECRET  (opcional) clave secreta de Cloudflare Turnstile
   No se guarda ningún dato: la función solo reenvía el correo y responde. */

const { processConsultation } = require('./lib/process');
const { createClient } = require('./lib/resend');

const MAX_BODY_BYTES = 5.5 * 1024 * 1024; // Netlify admite ~6 MB por petición
const RATE_LIMIT = { windowMs: 10 * 60 * 1000, max: 5 }; // por IP e instancia (mitigación básica)
const DEFAULT_FROM = 'Dodogioo <onboarding@resend.dev>';

const hits = new Map();

const json = (statusCode, body) => ({
  statusCode,
  headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
  body: JSON.stringify(body)
});

function rateLimited(ip, nowMs) {
  const recent = (hits.get(ip) || []).filter((t) => nowMs - t < RATE_LIMIT.windowMs);
  if (recent.length >= RATE_LIMIT.max) { hits.set(ip, recent); return true; }
  recent.push(nowMs);
  hits.set(ip, recent);
  return false;
}

async function verifyTurnstile(secret, token, ip, fetchImpl) {
  if (!token) return false;
  const params = new URLSearchParams({ secret, response: token });
  if (ip) params.set('remoteip', ip);
  try {
    const res = await fetchImpl('https://challenges.cloudflare.com/turnstile/v0/siteverify', { method: 'POST', body: params });
    const data = await res.json();
    return !!data.success;
  } catch (e) {
    return false;
  }
}

const header = (event, name) => {
  const headers = event.headers || {};
  const key = Object.keys(headers).find((k) => k.toLowerCase() === name);
  return key ? headers[key] : '';
};

function createHandler(deps) {
  const d = deps || {};
  return async function handler(event) {
    const env = d.env || process.env;
    const fetchImpl = d.fetchImpl || fetch;
    const now = d.now ? d.now() : new Date();

    if (event.httpMethod !== 'POST') return json(405, { ok: false, error: 'method' });

    // Solo se acepta el propio sitio (o los orígenes configurados).
    const origin = header(event, 'origin');
    const allowed = (env.ALLOWED_ORIGIN || 'https://' + header(event, 'host')).split(',').map((s) => s.trim());
    if (origin && allowed.indexOf(origin) < 0) return json(403, { ok: false, error: 'origin' });

    const raw = event.isBase64Encoded ? Buffer.from(event.body || '', 'base64').toString('utf8') : (event.body || '');
    if (raw.length > MAX_BODY_BYTES) return json(413, { ok: false, error: 'too_large' });
    let payload;
    try { payload = JSON.parse(raw); } catch (e) { return json(400, { ok: false, error: 'bad_json' }); }

    const ip = header(event, 'x-nf-client-connection-ip') || String(header(event, 'x-forwarded-for')).split(',')[0].trim();
    if (rateLimited(ip || 'unknown', now.getTime())) return json(429, { ok: false, error: 'rate_limited' });

    if (env.TURNSTILE_SECRET && !(await verifyTurnstile(env.TURNSTILE_SECRET, payload && payload.captcha, ip, fetchImpl))) {
      return json(400, { ok: false, error: 'captcha' });
    }

    const result = processConsultation(payload, { now });
    if (!result.ok) return json(422, { ok: false, error: 'invalid', fields: Object.keys(result.errors) });

    if (env.MAIL_MODE === 'mock') {
      return json(200, { ok: true, mock: true, preview: { subject: result.email.subject, text: result.email.text }, attachments: result.value.photos.length });
    }

    const missing = ['RESEND_API_KEY', 'MAIL_TO'].filter((k) => !env[k]);
    if (missing.length) {
      console.error('Configuración incompleta. Faltan variables de entorno:', missing.join(', '));
      return json(500, { ok: false, error: 'config' });
    }

    const client = createClient({ apiKey: env.RESEND_API_KEY, fetchImpl: d.fetchImpl });
    const to = String(env.MAIL_TO).split(',').map((s) => s.trim()).filter(Boolean);
    try {
      await client.send({
        from: env.RESEND_FROM || DEFAULT_FROM,
        to,
        subject: result.email.subject,
        html: result.email.html,
        text: result.email.text,
        attachments: result.value.photos.map((content, i) => ({ filename: 'referencia-' + (i + 1) + '.jpg', content, content_type: 'image/jpeg' }))
      });
      return json(200, { ok: true });
    } catch (e) {
      console.error('Error al enviar el correo:', e && e.message, e && e.status, e && e.detail && (e.detail.name + ' ' + e.detail.message));
      return json(502, { ok: false, error: 'email' });
    }
  };
}

module.exports = { handler: createHandler(), createHandler };
