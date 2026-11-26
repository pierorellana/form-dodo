# Envío de consultas por correo — guía de configuración

Cuando alguien pulsa **«Enviar consulta»**, el navegador manda los datos a una función de Netlify
(`netlify/functions/send-consultation.js`) y esta envía **un correo** al tatuador con [Resend](https://resend.com):
asunto «Nueva consulta de tatuaje — Nombre», el resumen completo y las fotos de referencia **adjuntas**.
La clave de Resend vive solo en Netlify, nunca en el navegador, y no se guarda ningún dato.

```
Cliente ──«Enviar consulta»──▶ Netlify Function ──Resend──▶ Correo del tatuador
        (fotos ya comprimidas)  (valida, arma el correo)     (resumen + fotos adjuntas)
```

---

## 0. Probar todo sin Resend (ya funciona)

```bash
python3 dev-server.py           # http://127.0.0.1:8080
python3 tests/run.py            # pruebas de la lógica del servidor
```

`dev-server.py` simula la función: valida y arma el correo con **el mismo código del servidor**, imprime el asunto y el texto en
la terminal y guarda el correo completo en `.dev-preview/ultimo-correo.html` (ábrelo en el navegador). No envía nada.
Para probar el estado de error y reintento, abre `http://127.0.0.1:8080/index.html?simularError=1`.

---

## 1. Cuenta de Resend (gratis)

1. Crea la cuenta en <https://resend.com> **con el mismo correo que recibirá las consultas**.
   Mientras uses el remitente de pruebas de Resend (`onboarding@resend.dev`), Resend solo entrega a ese correo
   (así lo recuerdo de su documentación; si falla, el motivo aparece en los logs de la función).
2. *API Keys → Create API Key* con permiso **Sending access** → copia la clave (empieza por `re_`). Es `RESEND_API_KEY`.
   Trátala como una contraseña: no la pegues en el código, en el chat ni en GitHub.

Plan gratuito: **100 correos al día y 3.000 al mes** (según la
[documentación de Resend](https://resend.com/docs/knowledge-base/resend-email-quota)). Cada consulta es 1 correo.

## 2. Despliegue en Netlify

Las funciones **no se despliegan con «arrastrar y soltar» la carpeta**. Usa el despliegue desde Git (no requiere instalar nada):

1. El proyecto está en GitHub (⚠ **nunca** subas claves ni archivos `.env`).
2. En Netlify: *Add new site → Import an existing project → GitHub*. No hace falta comando de build; Netlify lee `netlify.toml`.
3. *Site configuration → Environment variables*:

| Variable | Valor |
|---|---|
| `RESEND_API_KEY` | Clave del paso 1 |
| `MAIL_TO` | Correo que recibe las consultas (varios, separados por comas) |
| `RESEND_FROM` | Opcional. Por defecto `Dodogioo <onboarding@resend.dev>`. En producción: `Dodogioo <consultas@tudominio.com>` (ver paso 4) |
| `MAIL_MODE` | `mock` para probar sin enviar (la función responde con la vista previa); borrar o `live` para enviar de verdad |
| `ALLOWED_ORIGIN` | Opcional; por defecto solo el propio sitio |
| `TURNSTILE_SECRET` | Opcional, ver «Anti-spam» |

El correo del destinatario va **solo** en `MAIL_TO` (variable de Netlify), no en el código: así no queda expuesto en el repositorio.

4. Vuelve a desplegar tras cambiar variables. Prueba primero con `MAIL_MODE=mock`, luego en `live`. Revisa también la carpeta de **spam**.

## 3. Prueba real antes de publicar

Con `MAIL_MODE` en `live`, envía una consulta de prueba con 3 fotos desde el sitio desplegado y comprueba: llegó, el asunto y los datos
son correctos y las 3 fotos van adjuntas.

## 4. Producción: remitente con dominio propio (recomendado)

El remitente de pruebas sirve para empezar, pero para que los correos lleguen siempre a la bandeja de entrada conviene un
**dominio propio verificado**: *Resend → Domains → Add Domain*, crea en tu proveedor de dominio los registros DNS que indica
(SPF y DKIM) y, cuando figure como verificado, pon `RESEND_FROM` con una dirección de ese dominio. No se puede verificar `gmail.com`.

## 5. Anti-spam (recomendado antes de publicar)

La URL de la función es pública. Ya incluye: campo trampa oculto, tiempo mínimo de 5 s, validación completa en el servidor,
límite de 5 envíos por IP cada 10 min (por instancia, básico), comprobación de origen y tamaño máximo.
Para reforzarlo, activa **Cloudflare Turnstile** (gratis): crea un widget, pon la clave **pública** en `turnstileSiteKey` de
`js/config.js` y la **secreta** en `TURNSTILE_SECRET`. Con la clave vacía no se carga nada externo.
*(Esta parte está implementada pero no se probó contra Cloudflare real; pruébala antes de publicar.)*

## 6. Qué ocurre si algo falla

| Situación | Resultado |
|---|---|
| Resend rechaza el envío o no responde | El cliente ve el error y **«Reintentar»**; sus datos siguen ahí. |
| La respuesta tarda demasiado | Error con «Reintentar». ⚠ Si el correo sí salió, un reintento lo duplicaría. |
| Foto HEIC en un navegador que no la decodifica (todos menos Safari) | Mensaje pidiendo quitarla o usar JPG/PNG. |

Errores habituales (aparecen en *Netlify → Logs → Functions*): `401` clave de Resend inválida · `403`/`422` con «domain is not
verified» o «only send testing emails to your own email» → usa el correo de la cuenta de Resend como `MAIL_TO` o verifica un dominio ·
`429` límite diario alcanzado.

## 7. Privacidad — pendiente de decidir

Los datos personales del cliente (nombre, fecha de nacimiento, Instagram y fotos) pasan por Netlify y Resend y quedan en la
bandeja de entrada del tatuador. No se guardan en el servidor ni en el navegador, pero conviene **mostrar un aviso breve de
consentimiento en el formulario** y revisarlo con la normativa de protección de datos de Ecuador. No lo añadí porque altera el
diseño aprobado; define el texto y dónde quieres mostrarlo.
