'use strict';
/* Validación en el servidor. Nunca se confía en el navegador: se vuelven a comprobar los
   mismos criterios que en js/validations.js y además los límites de tamaño de las fotos.
   Código puro (sin dependencias de Node), por eso puede probarse en cualquier motor JS. */

const CITIES = ['Guayaquil', 'Milagro'];
const COLORS = ['bn', 'color'];
const ZONES = ['antebrazo', 'muneca', 'tobillo', 'costillas', 'hombro', 'espalda', 'clavicula', 'oreja', 'dedo', 'cadera', 'pantorrilla', 'otra'];
const SIZES = ['s', 'm', 'l', 'xl', 'custom'];
const AVAIL = ['wd-am', 'wd-pm', 'wd-ni', 'we-am', 'we-pm', 'we-ni'];

const LIMITS = {
  maxPhotos: 3,
  maxPhotoBytes: 1.5 * 1024 * 1024, // por foto, ya comprimida en el navegador (~900 KB)
  minElapsedMs: 5000,               // un formulario de 4 pasos no se completa en menos de 5 s
  nameMin: 3, nameMax: 100,
  ideaMin: 20, ideaMax: 2000,
  otherMax: 80,
  notesMax: 1000,
  minAge: 18, maxAge: 110
};

const cleanIg = (v) => String(v || '').trim().replace(/^@+/, '').toLowerCase();
const str = (v) => (typeof v === 'string' ? v : '');

/** Edad en años cumplidos, o null si la fecha no existe. */
function ageOn(dd, mm, yyyy, now) {
  const d = +dd, m = +mm, y = +yyyy;
  const date = new Date(y, m - 1, d);
  if (date.getFullYear() !== y || date.getMonth() !== m - 1 || date.getDate() !== d) return null;
  let age = now.getFullYear() - y;
  if (now.getMonth() < m - 1 || (now.getMonth() === m - 1 && now.getDate() < d)) age--;
  return age;
}

/** Estimación del tamaño decodificado de una cadena base64. */
const base64Bytes = (b64) => Math.floor((b64.length * 3) / 4) - (b64.endsWith('==') ? 2 : b64.endsWith('=') ? 1 : 0);

/**
 * @param {object} payload  { fields, photos: [base64 JPEG], hp, elapsedMs }
 * @param {{now?: Date}} [opts]
 * @returns {{ok: true, value: object} | {ok: false, errors: object}}
 */
function validate(payload, opts) {
  const now = (opts && opts.now) || new Date();
  const errors = {};
  const p = payload && typeof payload === 'object' ? payload : {};
  const f = p.fields && typeof p.fields === 'object' ? p.fields : {};

  if (str(p.hp).trim() !== '') errors.hp = 'bot';
  if (!(Number(p.elapsedMs) >= LIMITS.minElapsedMs)) errors.elapsed = 'too_fast';

  const name = str(f.name).trim();
  if (name.length < LIMITS.nameMin || name.length > LIMITS.nameMax) errors.name = 'invalid';

  const dd = str(f.dd), mm = str(f.mm), yyyy = str(f.yyyy);
  if (!/^\d{1,2}$/.test(dd) || !/^\d{1,2}$/.test(mm) || !/^\d{4}$/.test(yyyy)) errors.dob = 'invalid';
  else {
    const age = ageOn(dd, mm, yyyy, now);
    if (age === null || age < 0 || age > LIMITS.maxAge) errors.dob = 'invalid';
    else if (age < LIMITS.minAge) errors.dob = 'underage';
  }

  if (CITIES.indexOf(f.city) < 0) errors.city = 'invalid';

  const ig = cleanIg(f.ig), ig2 = cleanIg(f.ig2);
  if (!/^[a-z0-9._]{1,30}$/.test(ig)) errors.ig = 'invalid';
  else if (ig2 !== ig) errors.ig2 = 'mismatch';

  const idea = str(f.idea).trim();
  if (idea.length < LIMITS.ideaMin || idea.length > LIMITS.ideaMax) errors.idea = 'invalid';
  if (COLORS.indexOf(f.color) < 0) errors.color = 'invalid';

  const zoneOther = str(f.zoneOther).trim();
  if (ZONES.indexOf(f.zone) < 0 || (f.zone === 'otra' && (!zoneOther || zoneOther.length > LIMITS.otherMax))) errors.zone = 'invalid';

  const sizeCustom = str(f.sizeCustom).trim();
  if (SIZES.indexOf(f.size) < 0 || (f.size === 'custom' && (!sizeCustom || sizeCustom.length > LIMITS.otherMax))) errors.size = 'invalid';

  const avail = Array.isArray(f.avail) ? f.avail.filter((id, i, all) => all.indexOf(id) === i) : [];
  if (!avail.length || avail.some((id) => AVAIL.indexOf(id) < 0)) errors.avail = 'invalid';

  const notes = str(f.notes).trim();
  if (notes.length > LIMITS.notesMax) errors.notes = 'too_long';

  const photos = Array.isArray(p.photos) ? p.photos : [];
  if (!photos.length) errors.photos = 'required';
  else if (photos.length > LIMITS.maxPhotos) errors.photos = 'too_many';
  else if (photos.some((b64) => typeof b64 !== 'string' || !/^[A-Za-z0-9+/]+={0,2}$/.test(b64) ||
    b64.indexOf('/9j/') !== 0 || base64Bytes(b64) > LIMITS.maxPhotoBytes)) errors.photos = 'invalid';

  if (Object.keys(errors).length) return { ok: false, errors };

  const dobLabel = (dd.length < 2 ? '0' + dd : dd) + '/' + (mm.length < 2 ? '0' + mm : mm) + '/' + yyyy;
  return {
    ok: true,
    value: {
      name, dob: dobLabel, city: f.city, ig, idea, color: f.color,
      zone: f.zone, zoneOther, size: f.size, sizeCustom, avail, notes, photos
    }
  };
}

module.exports = { validate, cleanIg, base64Bytes, LIMITS, CITIES, COLORS, ZONES, SIZES, AVAIL };
