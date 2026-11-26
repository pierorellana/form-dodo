'use strict';
/* Construcción del correo que recibe el tatuador (asunto, texto plano y HTML).
   Todo lo que escribe el cliente se escapa o se limpia: nunca se inserta tal cual en el HTML
   ni en el asunto. Código puro (sin dependencias de Node), por eso puede probarse en cualquier motor JS. */

const LABELS = {
  color: { bn: 'Negro y gris', color: 'Color' },
  zone: {
    antebrazo: 'Antebrazo', muneca: 'Muñeca', tobillo: 'Tobillo', costillas: 'Costillas', hombro: 'Hombro',
    espalda: 'Espalda', clavicula: 'Clavícula', oreja: 'Detrás de la oreja', dedo: 'Dedo', cadera: 'Cadera',
    pantorrilla: 'Pantorrilla', otra: 'Otra ubicación'
  },
  size: {
    s: ['Pequeño', '2–5 cm'], m: ['Mediano', '5–10 cm'], l: ['Grande', '10–15 cm'],
    xl: ['Extra grande', 'más de 15 cm'], custom: ['Personalizado', 'otra medida']
  },
  avail: {
    'wd-am': 'Días laborables — Mañana', 'wd-pm': 'Días laborables — Tarde', 'wd-ni': 'Días laborables — Noche',
    'we-am': 'Fines de semana — Mañana', 'we-pm': 'Fines de semana — Tarde', 'we-ni': 'Fines de semana — Noche'
  }
};

const HTML_ENTITIES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const escapeHtml = (s) => String(s).replace(/[&<>"']/g, (c) => HTML_ENTITIES[c]);

/** Una sola línea, sin caracteres de control (evita inyección de cabeceras en el asunto) y con límite. */
function oneLine(text, max) {
  let t = String(text == null ? '' : text).replace(/[\u0000-\u001f\u007f\u2028\u2029]+/g, ' ').replace(/\s{2,}/g, ' ').trim();
  if (t.length > max) t = t.slice(0, max - 1).trimEnd() + '…';
  return t;
}

/** Texto multilínea: se conservan los saltos de línea, sin otros caracteres de control. */
const multiLine = (text) => String(text == null ? '' : text).replace(/\r\n?/g, '\n').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '').trim();

/** Filas { label, value, multiline? } del resumen, en el orden del formulario. */
function rows(v) {
  const size = LABELS.size[v.size];
  return [
    { section: 'Información personal' },
    { label: 'Nombre', value: oneLine(v.name, 100) },
    { label: 'Nacimiento', value: v.dob },
    { label: 'Ciudad', value: v.city },
    { label: 'Instagram', value: '@' + v.ig, link: 'https://www.instagram.com/' + v.ig },
    { section: 'Detalles del tatuaje' },
    { label: 'Idea', value: multiLine(v.idea), multiline: true },
    { label: 'Estilo', value: LABELS.color[v.color] },
    { label: 'Zona', value: v.zone === 'otra' ? 'Otra: ' + oneLine(v.zoneOther, 80) : LABELS.zone[v.zone] },
    { label: 'Tamaño', value: v.size === 'custom' ? oneLine(v.sizeCustom, 80) : size[0] + ', ' + size[1] },
    { label: 'Fotos de referencia', value: v.photos.length ? v.photos.length + ' adjunta' + (v.photos.length === 1 ? '' : 's') : 'Ninguna' },
    { section: 'Disponibilidad' },
    { label: 'Preferencia', value: v.avail.map((id) => LABELS.avail[id]).join('\n'), multiline: true },
    { section: 'Notas adicionales' },
    { label: 'Notas', value: v.notes ? multiLine(v.notes) : '—', multiline: true }
  ];
}

function buildText(v) {
  const lines = ['Nueva consulta de tatuaje', ''];
  rows(v).forEach((r) => {
    if (r.section) { if (lines[lines.length - 1] !== '') lines.push(''); lines.push(r.section.toUpperCase()); return; }
    lines.push(r.multiline && r.value.indexOf('\n') > -1 ? r.label + ':\n' + r.value.replace(/^/gm, '  ') : r.label + ': ' + r.value);
  });
  lines.push('', 'Responde a la persona por Instagram: https://www.instagram.com/' + v.ig);
  return lines.join('\n');
}

const BRAND = '#915B20', INK = '#684217', MUTE = '#82521D', SAND = '#F6D9AB', CARD = '#FCF1DF', LINE = '#E0BD8C';

function buildHtml(v) {
  const body = rows(v).map((r) => {
    if (r.section) {
      return '<tr><td colspan="2" style="padding:22px 0 6px;font:500 12px/1.4 Arial,sans-serif;letter-spacing:.12em;text-transform:uppercase;color:' + MUTE + ';border-bottom:1px solid ' + LINE + '">' + escapeHtml(r.section) + '</td></tr>';
    }
    const text = escapeHtml(r.value);
    const value = r.link ? '<a href="' + escapeHtml(r.link) + '" style="color:' + BRAND + '">' + text + '</a>' : text;
    return '<tr><td style="padding:9px 16px 9px 0;vertical-align:top;width:34%;font:14px/1.5 Arial,sans-serif;color:' + MUTE + '">' + escapeHtml(r.label) + '</td>' +
      '<td style="padding:9px 0;vertical-align:top;font:15px/1.5 Arial,sans-serif;color:' + INK + (r.multiline ? ';white-space:pre-wrap' : '') + '">' + value + '</td></tr>';
  }).join('');

  return '<!doctype html><html lang="es"><body style="margin:0;padding:24px;background:' + SAND + '">' +
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center">' +
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:' + CARD + ';border-radius:12px">' +
    '<tr><td style="padding:28px 28px 8px"><div style="font:italic 28px/1.2 Georgia,serif;color:' + BRAND + '">Dodogioo</div>' +
    '<div style="font:15px/1.5 Arial,sans-serif;color:' + INK + ';margin-top:2px">Nueva consulta de tatuaje</div></td></tr>' +
    '<tr><td style="padding:0 28px 8px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0">' + body + '</table></td></tr>' +
    '<tr><td style="padding:14px 28px 28px;font:14px/1.5 Arial,sans-serif;color:' + MUTE + '">Responde a la persona por <a href="https://www.instagram.com/' + escapeHtml(v.ig) + '" style="color:' + BRAND + '">Instagram</a>. Las fotos de referencia van adjuntas.</td></tr>' +
    '</table></td></tr></table></body></html>';
}

/** Asunto, texto plano y HTML del correo para una consulta ya validada. */
function buildEmail(v) {
  return {
    subject: 'Nueva consulta de tatuaje — ' + oneLine(v.name, 60),
    text: buildText(v),
    html: buildHtml(v)
  };
}

module.exports = { LABELS, buildEmail, escapeHtml, oneLine };
