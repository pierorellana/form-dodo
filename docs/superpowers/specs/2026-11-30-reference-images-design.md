# Imágenes de referencia obligatorias y selección múltiple

## Objetivo

El formulario debe exigir al menos una imagen de referencia, permitir como máximo tres y permitir que la persona seleccione dos o tres imágenes en una sola operación.

## Alcance

- Cambiar el selector de archivos para aceptar varias imágenes a la vez.
- Mantener el límite actual de tres imágenes.
- Mantener las validaciones actuales por archivo: formato compatible y máximo de 10 MB antes de compresión.
- Bloquear el avance desde el paso 2 si no hay ninguna imagen activa.
- Revalidar el requisito al enviar y en la función del servidor, rechazando una petición sin fotos.
- Actualizar el texto visible para que las imágenes ya no aparezcan como opcionales.
- No cambiar el flujo de reemplazo de una imagen existente ni la compresión/envío de fotos.

## Diseño

### Validación compartida

La función `App.validations.validate` recibirá opcionalmente la colección de archivos administrada por `state.files`. En el paso 2 contará únicamente los archivos no marcados como `out`; si el total es cero devolverá un error de fotos. `isFormValid` recibirá la misma colección. Los consumidores existentes —navegación, estado del botón de envío y envío final— pasarán la colección actual para que todos usen la misma regla.

La validación del servidor mantendrá la defensa independiente del navegador: `photos` debe ser un arreglo de entre 1 y 3 elementos, y cada elemento debe seguir cumpliendo el formato JPEG base64 y el límite de tamaño ya existente.

### Selección y estado de archivos

El input principal tendrá el atributo `multiple`. `gallery.js` convertirá la `FileList` recibida a una lista y procesará cada archivo válido hasta completar el máximo disponible. Cada archivo seguirá creando su propio elemento de estado, vista previa y `FileReader`, por lo que el orden de selección se conservará.

Si la selección excede el espacio disponible, se añadirán los archivos que quepan y se mostrará el mensaje de límite para los restantes. Un archivo inválido conservará el comportamiento actual de error y no impedirá procesar otros archivos válidos de la misma selección. El input se seguirá limpiando después del cambio para permitir volver a elegir el mismo archivo.

### Mensajes y flujo

- La etiqueta será `Imágenes de referencia` con la indicación `obligatorio · 1–3`.
- Al intentar avanzar sin fotos, el error aparecerá en la zona de imágenes y la navegación permanecerá en el paso 2.
- El botón de envío permanecerá deshabilitado mientras falten fotos, igual que con los demás campos incompletos.
- Si una petición manipulada llega al servidor sin fotos, la función responderá como inválida y no enviará correo.

## Componentes afectados

- `index.html`: atributo `multiple` y copy del campo.
- `js/gallery.js`: procesamiento de listas de archivos y conexión del error de requisito con el render de la galería.
- `js/validations.js`: regla de mínimo una foto.
- `js/navigation.js`: pasar los archivos al validar el paso actual.
- `js/submission.js`: pasar los archivos a la validación final y al estado de habilitación del botón.
- `netlify/functions/lib/validate.js`: mínimo de una foto en validación de servidor.
- `tests/server.test.js`: casos de servidor con cero, una y cuatro fotos.
- `VALIDATION.md`: actualizar la matriz documentada para que no describa como válido el envío sin fotos.

## Manejo de errores

Los errores de archivo (formato, tamaño y límite) seguirán mostrándose en el mensaje propio de la galería. El error de requisito de mínimo una foto se derivará de la validación del paso 2 y se mostrará en el mismo espacio visual, sin mezclarlo con errores de decodificación o lectura de una miniatura.

## Verificación

- Pruebas de servidor: payload válido con una foto, payload sin fotos rechazado, cuatro fotos rechazadas y foto inválida aún rechazada.
- Pruebas manuales del navegador: seleccionar 2–3 archivos en una sola ventana, avanzar con cero fotos, quitar la única foto, seleccionar más de tres, mezclar archivos válidos e inválidos y comprobar que el envío final conserva las fotos.
- Ejecutar la suite existente `python3 tests/run.py` y revisar el diff con `git diff --check`.

## Fuera de alcance

No se cambia el límite de tamaño, el número máximo de tres imágenes, el formato del correo, la compresión de imágenes, la autenticación anti-spam ni la experiencia de reemplazar una imagen individual.
