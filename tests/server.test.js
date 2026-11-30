'use strict';
/* Pruebas de la lógica del servidor (validación y armado del correo).
   Ejecutar:  python3 tests/run.py   (usa Node si funciona; si no, el motor jsc de macOS) */
const { processConsultation } = require('../netlify/functions/lib/process');
const { validate, base64Bytes } = require('../netlify/functions/lib/validate');
const { escapeHtml, oneLine, LABELS } = require('../netlify/functions/lib/email');

const out = typeof print === 'function' ? print : console.log;
let failed = 0, passed = 0;
function check(name, condition) {
  if (condition) passed++; else { failed++; out('✗ ' + name); }
}

const NOW = new Date(2026, 10, 25); // 25/11/2026
const PHOTO = '/9j/' + 'A'.repeat(400);
const base = () => ({
  fields: {
    name: 'María Fernanda Pérez', dd: '14', mm: '5', yyyy: '1995', city: 'Guayaquil',
    ig: '@Maria.Fer_95', ig2: 'maria.fer_95', idea: 'Una rama de olivo fine line con pequeñas hojas',
    color: 'bn', zone: 'antebrazo', zoneOther: '', size: 'm', sizeCustom: '', avail: ['wd-am', 'we-pm'], notes: ''
  },
  photos: [PHOTO], hp: '', elapsedMs: 30000
});
const withField = (key, value) => { const p = base(); p.fields[key] = value; return p; };
const errorsOf = (payload) => { const r = validate(payload, { now: NOW }); return r.ok ? {} : r.errors; };

// ── Validación ─────────────────────────────────────────────────────────────
const ok = validate(base(), { now: NOW });
check('payload válido', ok.ok);
check('fecha normalizada dd/mm/aaaa', ok.value.dob === '14/05/1995');
check('instagram normalizado', ok.value.ig === 'maria.fer_95');
check('ya no existe el campo teléfono', !('phone' in ok.value) && !('phone' in errorsOf(withField('phone', 'abc'))));

check('honeypot relleno → bot', 'hp' in errorsOf(Object.assign(base(), { hp: 'x' })));
check('demasiado rápido', 'elapsed' in errorsOf(Object.assign(base(), { elapsedMs: 1000 })));
check('nombre corto', 'name' in errorsOf(withField('name', 'Ab')));
{ const p = base(); p.fields.dd = '31'; p.fields.mm = '2'; check('31/02 inválida', errorsOf(p).dob === 'invalid'); }
{ const p = base(); p.fields.yyyy = '99'; check('año de 2 dígitos', errorsOf(p).dob === 'invalid'); }
{ const p = base(); p.fields.yyyy = '2015'; check('menor de edad', errorsOf(p).dob === 'underage'); }
{ const p = base(); p.fields.yyyy = '1850'; check('año > 110 años', errorsOf(p).dob === 'invalid'); }
{ const p = base(); p.fields.dd = '25'; p.fields.mm = '11'; p.fields.yyyy = '2008'; check('cumple 18 hoy → válido', !('dob' in errorsOf(p))); }
{ const p = base(); p.fields.dd = '26'; p.fields.mm = '11'; p.fields.yyyy = '2008'; check('cumple 18 mañana → menor', errorsOf(p).dob === 'underage'); }
check('ciudad inventada', 'city' in errorsOf(withField('city', 'Quito')));
check('ig inválido', 'ig' in errorsOf(withField('ig', 'a b')));
check('ig no coincide', 'ig2' in errorsOf(withField('ig2', 'otro')));
check('idea corta', 'idea' in errorsOf(withField('idea', 'muy corta')));
check('color inválido', 'color' in errorsOf(withField('color', 'rojo')));
check('zona otra sin texto', 'zone' in errorsOf(withField('zone', 'otra')));
{ const p = base(); p.fields.zone = 'otra'; p.fields.zoneOther = 'Nuca'; check('zona otra con texto', !('zone' in errorsOf(p))); }
check('tamaño custom sin medida', 'size' in errorsOf(withField('size', 'custom')));
check('disponibilidad vacía', 'avail' in errorsOf(withField('avail', [])));
check('disponibilidad inválida', 'avail' in errorsOf(withField('avail', ['xx'])));
check('notas demasiado largas', 'notes' in errorsOf(withField('notes', 'n'.repeat(1001))));
{ const p = base(); p.photos = []; check('sin fotos → rechazado', errorsOf(p).photos === 'required'); }
{ const p = base(); p.photos = [PHOTO]; check('1 foto ok', !('photos' in errorsOf(p))); }
{ const p = base(); p.photos = [PHOTO, PHOTO, PHOTO]; check('3 fotos ok', !('photos' in errorsOf(p))); }
{ const p = base(); p.photos = [PHOTO, PHOTO, PHOTO, PHOTO]; check('4 fotos → rechazado', errorsOf(p).photos === 'too_many'); }
{ const p = base(); p.photos = ['AAAA' + 'A'.repeat(100)]; check('no es JPEG', errorsOf(p).photos === 'invalid'); }
{ const p = base(); p.photos = ['/9j/' + 'A'.repeat(3 * 1024 * 1024)]; check('foto > 1,5 MB', errorsOf(p).photos === 'invalid'); }
{ const p = base(); p.photos = ['/9j/<script>']; check('base64 inválido', errorsOf(p).photos === 'invalid'); }
check('base64Bytes', base64Bytes('QUJD') === 3 && base64Bytes('QUI=') === 2);
check('payload vacío no revienta', validate(null).ok === false && validate({ fields: 5 }).ok === false);

// ── Correo ─────────────────────────────────────────────────────────────────
check('escapeHtml', escapeHtml('<b>"a" & \'b\'</b>') === '&lt;b&gt;&quot;a&quot; &amp; &#39;b&#39;&lt;/b&gt;');
check('oneLine quita saltos y controles', oneLine('a\r\nb\u0000c\td', 50) === 'a b c d');
check('oneLine trunca', oneLine('x'.repeat(30), 10).length === 10 && oneLine('x'.repeat(30), 10).slice(-1) === '…');

{
  const p = base(); p.photos = [PHOTO, PHOTO]; p.fields.notes = 'Alergia al látex\nsegunda línea';
  const r = processConsultation(p, { now: NOW });
  check('proceso ok', r.ok && !!r.email);
  check('asunto con el nombre', r.email.subject === 'Nueva consulta de tatuaje — María Fernanda Pérez');
  check('texto con los datos', /Nombre: María Fernanda Pérez/.test(r.email.text) && /Nacimiento: 14\/05\/1995/.test(r.email.text) &&
    /Ciudad: Guayaquil/.test(r.email.text) && /Instagram: @maria\.fer_95/.test(r.email.text) &&
    /Zona: Antebrazo/.test(r.email.text) && /Tamaño: Mediano, 5–10 cm/.test(r.email.text) && /Estilo: Negro y gris/.test(r.email.text));
  check('sin teléfono en el correo', !/Teléfono/i.test(r.email.text) && !/Teléfono/i.test(r.email.html));
  check('disponibilidad completa', /Días laborables — Mañana/.test(r.email.text) && /Fines de semana — Tarde/.test(r.email.text));
  check('notas conservan el salto de línea', /Alergia al látex\n\s*segunda línea/.test(r.email.text));
  check('fotos adjuntas contadas', /Fotos de referencia: 2 adjuntas/.test(r.email.text));
  check('enlace a Instagram', /https:\/\/www\.instagram\.com\/maria\.fer_95/.test(r.email.html));
  check('HTML bien formado', /^<!doctype html>/.test(r.email.html) && /<\/html>$/.test(r.email.html));
}
{
  const p = base(); p.fields.name = 'Ana <script>alert(1)</script>'; p.fields.idea = 'Quiero <img src=x onerror=alert(1)> un tatuaje & más cosas';
  p.fields.notes = '"><b>negrita</b>';
  const r = processConsultation(p, { now: NOW });
  check('HTML sin etiquetas inyectadas', r.ok && !/<script>|<img |<b>negrita/.test(r.email.html) && /&lt;script&gt;/.test(r.email.html) && /&amp; más cosas/.test(r.email.html));
}
{
  const p = base(); p.fields.name = 'Ana\r\nBcc: spam@example.com';
  const r = processConsultation(p, { now: NOW });
  check('asunto en una sola línea (sin inyección de cabeceras)', r.ok && !/[\r\n]/.test(r.email.subject));
}
{
  const p = base(); p.photos = [];
  const r = processConsultation(p, { now: NOW });
  check('proceso sin fotos rechazado', !r.ok && r.errors.photos === 'required');
}
{
  const p = base(); p.fields.zone = 'otra'; p.fields.zoneOther = 'Nuca'; p.fields.size = 'custom'; p.fields.sizeCustom = '7 × 4 cm';
  const r = processConsultation(p, { now: NOW });
  check('zona y tamaño personalizados', /Zona: Otra: Nuca/.test(r.email.text) && /Tamaño: 7 × 4 cm/.test(r.email.text));
}
check('etiquetas completas', Object.keys(LABELS.zone).length === 12 && Object.keys(LABELS.size).length === 5 && Object.keys(LABELS.avail).length === 6);

out(failed ? '\n' + failed + ' FALLARON, ' + passed + ' correctas' : '✓ ' + passed + ' pruebas correctas');
if (typeof process !== 'undefined' && process.exit) process.exit(failed ? 1 : 0);
