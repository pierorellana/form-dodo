# Validación frente al prototipo original

Método: el prototipo original (`prototipo final.html`, React) y esta implementación se ejecutaron en
Chrome headless con **el mismo guion** y se compararon automáticamente. Las capturas de la carpeta
`capturas/` del ZIP se usaron como referencia visual; la comparación definitiva se hizo contra el
original ejecutándose, que es más estricta.

## 1. Comparación visual píxel a píxel

25 puntos de control por resolución: inicio · paso 1 vacío / con errores / parcial / completo · paso 2
vacío / con errores / completo / 1 imagen / 3 imágenes con HEIC / límite excedido / «otra ubicación» y
medida personalizada · paso 3 vacío / con errores / seleccionado · paso 4 / con notas · vista ampliada ·
enviando · confirmación · preguntas (cerrada y con acordeón abierto, dos veces) · cuidados · vuelta al inicio.

| Ancho | Referencia | Pantallas distintas |
|---:|---|:---:|
| 320 | Móvil compacto | 0 |
| 360 | Móvil pequeño | 0 |
| 375 / 390 | Móvil estándar | 0 / 0 |
| 414 / 480 | Móvil grande | 0 / 0 |
| 768 | Tablet vertical | 0 |
| 820 | Tablet intermedia | 0 |
| 1024 | Tablet horizontal | 0 |
| 1280 | Portátil | 0 |
| 1440 | Escritorio | 0 |
| 1920 | Escritorio grande | 0 |
| 2560 | Alta resolución | 0 |

La única diferencia detectada en algún ancho fue la **fase de giro del spinner** de «Enviando» (una
animación continua capturada en un instante distinto). No es una diferencia de diseño.

## 2. Paridad de comportamiento (61 estados, 0 diferencias)

Se comparó el texto visible, controles pulsados, estado de botones, foco y pasos del indicador tras cada acción:

- Paso 1: nombre (2/3 caracteres), fechas incoherentes (31/02, día 0, año de 2 dígitos, año 1850, año futuro, menor de edad), borde exacto de 18 años (hoy −18 años y mañana −18 años), teléfono (corto, con letras y símbolos), usuario de Instagram (vacío, espacios, `@@`, mayúsculas, 31 caracteres, no coincide, coincide).
- Paso 2: idea de 19/20 caracteres y con espacios, «otra ubicación» y medida personalizada vacías/rellenas.
- Imágenes: archivo no compatible, > 10 MB, 1.ª y 2.ª imagen, HEIC (estado sin vista previa), 4.ª imagen (límite), quitar, cambiar, vista ampliada, cierre con Escape y recuperación del foco.
- Paso 3: continuar sin selección, selección múltiple, deselección.
- Paso 4 / navegación: editar por sección, indicador de pasos habilitado/bloqueado, volver, inicio, conservación de datos.
- Envío: triple clic sin duplicar, éxito, error + «Reintentar» + éxito, reinicio con formulario vacío.

## 3. Comprobaciones adicionales (solo en esta implementación)

| Comprobación | Resultado |
|---|---|
| Scroll horizontal / elementos desbordados: 14 viewports (320, 360, 390, 414, 480, 768, 820, 1024, 1280, 1440, 1920, 2560 y móvil horizontal 844×390 y 667×375) × 9 pantallas | Ninguno |
| Errores o excepciones en consola | Ninguno |
| `prefers-reduced-motion: reduce` | Animaciones y transiciones ≈ 0 ms |
| `localStorage` / `sessionStorage` / cookies tras rellenar y subir una imagen | Vacíos |
| Vista ampliada: cierre con botón, fondo y Escape; foco inicial en «Cerrar»; Tab no sale del diálogo; foco devuelto al origen | Correcto |
| Acordeón | Una sola pregunta abierta (`aria-expanded` coherente) |
| Dependencias externas (React, Google Fonts, CDN) | Ninguna; peso total 304 KB |

## 4. Lo que **no** se pudo comprobar aquí

- **Safari/iOS y Firefox reales**, teclado virtual y safe areas con muesca: solo se probó Chrome (headless). El CSS de
  safe areas (`env(safe-area-inset-*)`) vale lo mismo que el original en pantallas sin muesca (verificado), pero su efecto
  con muesca debe revisarse en un iPhone real.
- **Imágenes HEIC reales**: se probó el estado «sin vista previa» con un archivo `.heic` no decodificable (como ocurre en Chrome);
  en Safari, que sí decodifica HEIC, mostrará la vista previa.
- Capturas del ZIP: no se recalcaron píxel a píxel (otra herramienta y fuentes de sistema); se usó el original en ejecución.

## 5. Notas sobre el prototipo

- Los «rangos horarios» de la disponibilidad **no existen** en el prototipo: solo hay Mañana / Tarde / Noche. Se conserva así.
- En el original, `.sv { font-size: 17px }` dentro de `@container sv (min-width:1600px)` no tenía efecto (un contenedor no puede
  estilizarse a sí mismo mediante su propia consulta); se eliminó como código muerto, sin cambio visual (verificado a 1920 y 2560).
- En el original, dos clics en opciones de disponibilidad dentro del mismo milisegundo pierden uno (estado obsoleto de React). Imposible
  para una persona; en esta implementación el estado se lee siempre actualizado.

## 6. Envío por correo (cambios posteriores)

Tras la validación anterior se hicieron dos cambios deliberados: se **eliminó el campo «Teléfono»** y el envío pasó de simulado a
**correo real con Resend** (no hay WhatsApp). Las comparaciones de las secciones 1 y 2 se hicieron **antes**, con el campo teléfono
incluido, así que ya no son comparables en el paso 1 ni en el resumen (paso 4); el resto del diseño no se tocó.
Verificado después de los cambios (visualmente en 390 y 1440 px): la fecha de nacimiento ocupa el ancho completo y el resumen
queda en dos columnas sin teléfono, sin desbordes.

| Prueba | Resultado |
|---|---|
| Lógica del servidor (`python3 tests/run.py`): validación, edad, fechas, fotos, asunto, texto y HTML del correo, escapado contra inyección | 50/50 |
| Función completa con un Resend simulado: 1 correo con asunto, texto, HTML y fotos adjuntas (nombre y tipo correctos); varios destinatarios; remitente configurable | Correcto |
| Fallos: Resend rechaza (502, sin filtrar su mensaje al cliente) · error de red (502) · falta configuración (500) | Correcto |
| Seguridad: origen ajeno 403 · GET 405 · JSON roto 400 · campo trampa 422 · demasiado rápido 422 · menor de edad 422 · sin fotos 422 · 4 fotos 422 · 6.º envío de la misma IP 429 · Turnstile ausente/inválido/válido · HTML y cabeceras inyectadas en nombre/idea/notas neutralizadas | Correcto |
| Navegador → servidor de pruebas: 3 fotos · 1 foto · sin fotos rechazado · HEIC no decodificable (mensaje específico, datos conservados, reintento sin él) · `?simularError=1` + reintento · campo trampa · envío demasiado rápido | Correcto |
| Cabeceras CSP de `netlify.toml` aplicadas en el servidor local | 0 violaciones |
| Etiquetas del servidor (zonas, tamaños, disponibilidad) frente al HTML | Coinciden (12 · 5 · 6) |

**No probado (requiere cuentas reales):** el envío real con Resend (el cliente HTTP se probó contra un simulador, no contra la API),
la entrega a la bandeja de entrada (spam), el despliegue en Netlify, Cloudflare Turnstile y la subida de fotos a más de ~4 MB totales.
Hay que hacer una prueba real antes de publicar (ver `docs/EMAIL-SETUP.md`, paso 3).
