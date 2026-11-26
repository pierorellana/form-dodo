'use strict';
/* Valida la consulta y prepara el correo (sin enviar nada). */
const { validate } = require('./validate');
const { buildEmail } = require('./email');

/**
 * @returns {{ok:false, errors:object} | {ok:true, value:object, email:{subject:string, text:string, html:string}}}
 */
function processConsultation(payload, opts) {
  const result = validate(payload, opts);
  if (!result.ok) return result;
  return { ok: true, value: result.value, email: buildEmail(result.value) };
}

module.exports = { processConsultation };
