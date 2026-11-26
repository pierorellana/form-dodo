# Dodogioo — plataforma de consultas de tatuajes

Implementación final del prototipo aprobado (dirección visual **Soft Editorial**) en
**HTML5 + CSS3 + JavaScript puro (ES6+)**. Sin React, sin frameworks, sin dependencias, sin
proceso de compilación y sin backend.

## Cómo abrirlo

- **En tu computador:** doble clic en `index.html` (Chrome, Safari, Edge o Firefox). Funciona sin servidor y sin conexión.
- **En producción:** sube la carpeta tal cual a cualquier hosting estático (Netlify, GitHub Pages, Vercel, S3, Apache, Nginx…).
- **En iPhone/iPad/Android:** abre la URL publicada en el navegador. (La vista previa de la app Archivos de iOS no es Safari y no permite elegir imágenes.)

## Estructura

```text
dodogioo/
├── index.html            Estructura de todas las pantallas, la vista ampliada y los textos (FAQ, cuidados…)
├── assets/fonts/         Newsreader y DM Sans (.woff2) + licencias SIL OFL 1.1
├── css/
│   ├── fonts.css         @font-face locales (sin Google Fonts)
│   ├── variables.css     Tokens de color, tipografía y radio
│   ├── base.css          Documento, contenedor raíz, foco, utilidades
│   ├── layout.css        Ancho de página, cabecera, pie y rejillas
│   ├── components.css    Botones, campos, opciones, galería, vista ampliada, acordeón, resumen…
│   ├── screens.css       Inicio, confirmación, preguntas frecuentes y cuidados
│   ├── animations.css    Keyframes y `prefers-reduced-motion`
│   └── responsive.css    Container queries (móvil → escritorio grande)
├── js/                   Scripts clásicos (no módulos), un único espacio de nombres `window.Dodogioo`
│   ├── config.js         Límites y constantes (3 imágenes, 10 MB, 1,5 s de envío…)
│   ├── dom.js            Utilidades: escritura idempotente y reconciliación de listas
│   ├── state.js          Estado único + suscripción (solo en memoria)
│   ├── validations.js    Reglas de validación (funciones puras)
│   ├── navigation.js     Pantallas, pasos, cabecera, barra de acciones, scroll
│   ├── form.js           Campos y opciones de los pasos 1–3 + errores
│   ├── gallery.js        Imágenes de referencia + vista ampliada
│   ├── images.js         Redimensiona y convierte las fotos a JPEG antes de enviarlas
│   ├── captcha.js        Cloudflare Turnstile opcional (desactivado por defecto)
│   ├── summary.js        Resumen del paso 4 y mensaje de confirmación
│   ├── submission.js     Envío a la función de Netlify (correo)
│   ├── faq.js            Acordeón de preguntas frecuentes
│   └── app.js            Arranque
├── netlify/functions/    Función que envía la consulta por correo (ver docs/EMAIL-SETUP.md)
│   ├── send-consultation.js
│   └── lib/              validate · email · process · resend (código puro y testeable)
├── netlify.toml          Despliegue, cabeceras de seguridad (CSP) y archivos no públicos
├── dev-server.py         Servidor local de pruebas (simula la función e imprime el correo)
├── tests/                Pruebas de la lógica del servidor (python3 tests/run.py)
├── docs/EMAIL-SETUP.md   Guía: cuenta de Resend, variables de Netlify, producción
├── README.md
└── VALIDATION.md         Resultados de las pruebas contra el prototipo original
```

### Por qué scripts clásicos y no módulos ES

Los módulos (`type="module"`) no cargan desde `file://`, y el prototipo original se podía abrir con
doble clic. Con scripts clásicos (`defer`, en orden) el sitio sigue funcionando en ambos casos.

## Cómo funciona

1. `index.html` contiene **todo el marcado** (campos, opciones, FAQ, cuidados, resumen). Es la única fuente de textos.
2. `state.js` guarda el estado. Cada módulo expone `init()` (eventos y referencias) y `render(estado)`.
3. `render` es **idempotente**: solo escribe en el DOM lo que cambió. Por eso escribir en un campo
   nunca lo recrea (no se pierde el foco, el texto ni la posición del cursor) y las animaciones
   de aparición solo se reproducen cuando corresponde.
4. Los eventos usan delegación (`data-action`, `data-group`, `data-input`…). Los atributos `data-*` son
   solo ganchos de JavaScript; el estilo depende de las clases originales (`sv-*`).

## Envío por correo

Al pulsar **«Enviar consulta»**, el navegador comprime las fotos y manda los datos a una función de Netlify, que envía **un correo**
al tatuador con [Resend](https://resend.com) (resumen formateado + fotos de referencia adjuntas). La clave de Resend y el correo del
destinatario viven solo en las variables de entorno de Netlify. No se guarda ningún dato (ni en el servidor ni en el navegador: no se
usa `localStorage`, `sessionStorage` ni cookies).

- **Configuración paso a paso** (cuenta de Resend, variables de Netlify, dominio propio): [`docs/EMAIL-SETUP.md`](docs/EMAIL-SETUP.md).
- **Probar sin Resend:** `python3 dev-server.py` → http://127.0.0.1:8080. Imprime en la terminal el correo que recibiría el tatuador y guarda una vista previa HTML en `.dev-preview/`; no envía nada.
- **Probar el error y el reintento:** `index.html?simularError=1` (falla el primer intento sin llamar al servidor).
- **Pruebas del servidor:** `python3 tests/run.py` (usa Node si funciona; si no, el motor `jsc` de macOS).
- Las funciones de Netlify requieren despliegue desde Git (no sirve «arrastrar y soltar»).

## Qué se conservó del prototipo

Todo el diseño: tokens, tipografías, tamaños, espaciados, radios, sombras, animaciones, textos, validaciones, container
queries y comportamientos, con una excepción pedida: **se eliminó el campo «Teléfono»** (la fecha de nacimiento ocupa ahora el ancho completo de su fila y el resumen no lo muestra). El resultado se comparó **píxel a píxel** con el original (ver `VALIDATION.md`).

Cambios deliberados (invisibles o puramente de robustez; ninguno altera el diseño aprobado):

| Cambio | Motivo |
|---|---|
| Sin React ni runtime; DOM estático + render idempotente | Requisito del proyecto |
| Campo trampa invisible anti-bots en el paso 4 | Anti-spam del envío real (sin efecto visual) |
| `min-height: 100dvh` (con `100vh` como respaldo) | El pie queda al borde visible en móviles con barra de navegador |
| Márgenes laterales con `env(safe-area-inset-left/right)` | Muescas de iOS en horizontal (en pantallas normales valen igual que antes: 22/40/56 px) |
| `-webkit-text-size-adjust: 100%` | Evita que iOS agrande el texto al girar el móvil |
| Vista ampliada: el foco no sale del botón «Cerrar» (Tab) | Coherente con `aria-modal="true"` |
| Soltar un archivo fuera de la zona de carga no abre la imagen en la pestaña | Evita perder el formulario por un arrastre fallido |
| `dragleave` ignora el paso entre elementos hijos | Evita parpadeo del borde de la zona de carga |
| `aria-current="page"` en la navegación activa; `aria-labelledby` en las respuestas de FAQ | Accesibilidad |
| Eliminadas reglas CSS muertas del prototipo (`.sv-note`, `.sv-ul`, `.sv-fine`, `.sv-hide-m`, `.sv-avb small`, `.sv-page .sv-col`, `.sv { font-size: 17px }` dentro de `@container sv`, que nunca se aplicaba) | Sin código muerto |

## Licencias

- Newsreader — The Newsreader Project Authors (Production Type), SIL OFL 1.1 (`assets/fonts/LICENCIA-Newsreader-OFL.txt`).
- DM Sans — The DM Sans Project Authors (Colophon Foundry), SIL OFL 1.1 (`assets/fonts/LICENCIA-DM-Sans-OFL.txt`).
