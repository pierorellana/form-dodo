# Imágenes de referencia obligatorias y selección múltiple Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Exigir entre una y tres imágenes de referencia y permitir seleccionar varias imágenes en una sola operación del formulario.

**Architecture:** Mantener `state.files` como fuente de verdad en el navegador. Extender las validaciones del cliente para recibir ese estado, actualizar la galería para procesar todos los archivos seleccionados y reforzar el mínimo en la validación pura del servidor antes de enviar el correo.

**Tech Stack:** HTML, CSS existente, JavaScript vanilla en navegador, Netlify Functions con Node.js, pruebas JavaScript ejecutadas por `tests/run.py`.

## Global Constraints

- El máximo de imágenes sigue siendo 3.
- El máximo por archivo antes de compresión sigue siendo 10 MB en el navegador.
- El máximo por foto ya comprimida en servidor sigue siendo 1,5 MB.
- Se mantiene el flujo de reemplazar una imagen individual.
- Las fotos siguen procesándose y enviándose como JPEG base64.
- No se agregan dependencias.

### Task 1: Actualizar la regla de validación del cliente

**Files:**
- Modify: `js/validations.js`
- Modify: `js/navigation.js`
- Modify: `js/submission.js`

**Interfaces:**
- `App.validations.validate(step, fields, files)` recibe `files` opcional y devuelve `errors.photos` cuando el paso 2 no tiene archivos activos.
- `App.validations.isFormValid(fields, files)` pasa los archivos a las validaciones de los pasos 1–3.

- [x] **Step 1: Implementar la regla de fotos y actualizar los consumidores**

En `js/validations.js`, añadir un valor por defecto para `files`, contar solo `!file.out` en el paso 2 y pasar la colección a `isFormValid`:

```js
  function validate(step, f, files) {
    const e = {};
    const activeFiles = Array.isArray(files) ? files.filter((file) => !file.out) : [];
    if (step === 1) {
      if (f.name.trim().length < 3) e.name = 'Escribe tu nombre completo.';
      const dob = dobError(f);
      if (dob) e.dob = dob;
      if (!f.city) e.city = 'Elige una ciudad.';
      const ig = cleanIg(f.ig), ig2 = cleanIg(f.ig2);
      if (!ig) e.ig = 'Necesito tu usuario para poder escribirte.';
      else if (!/^[a-z0-9._]{1,30}$/.test(ig)) e.ig = 'Solo letras, números, puntos y guiones bajos.';
      if (ig && ig2 !== ig) e.ig2 = ig2 ? 'Los usuarios no coinciden.' : 'Repite tu usuario para confirmarlo.';
    }
    if (step === 2) {
      if (f.idea.trim().length < config.ideaMinLength) e.idea = 'Cuéntame un poco más (mínimo ' + config.ideaMinLength + ' caracteres).';
      if (!f.color) e.color = 'Elige una opción.';
      if (!activeFiles.length) e.photos = 'Añade al menos una imagen de referencia.';
      if (!f.zone) e.zone = 'Elige una zona.';
      else if (f.zone === 'otra' && !f.zoneOther.trim()) e.zone = 'Indica la zona.';
      if (!f.size) e.size = 'Elige un tamaño.';
      else if (f.size === 'custom' && !f.sizeCustom.trim()) e.size = 'Indica la medida aproximada.';
    }
    if (step === 3 && !f.avail.length) e.avail = 'Elige al menos una opción.';
    return e;
  }

  const isFormValid = (f, files) => [1, 2, 3].every((step) => !hasErrors(validate(step, f, files)));
```

En `js/navigation.js`, pasar `s.files` cuando se valida el paso actual:

```js
    const errors = validations.validate(s.step, s.f, s.files);
```

En `js/submission.js`, pasar `s.files` tanto al validar todos los pasos como al calcular el botón de envío:

```js
      const errors = validations.validate(n, s.f, s.files);
```

```js
    button.disabled = s.sending || !validations.isFormValid(s.f, s.files);
```

- [x] **Step 2: Ejecutar la prueba base**

Run: `python3 tests/run.py`

Expected: la suite existente sigue ejecutándose; el caso documentado de cero fotos cambiará cuando se modifique el servidor en la Task 3.

### Task 2: Permitir selección múltiple y mostrar el error de requisito

**Files:**
- Modify: `index.html`
- Modify: `js/gallery.js`

**Interfaces:**
- `addFiles(list, replaceId)` procesa la lista completa cuando no está reemplazando una imagen.
- El reemplazo continúa usando solo el primer archivo seleccionado.

- [x] **Step 1: Actualizar el HTML del selector**

En `index.html`, cambiar el copy y añadir `multiple` solo al input principal:

```html
<p class="sv-label">Imágenes de referencia<small>obligatorio · 1–3</small></p>
<label class="sv-add" data-dropzone>
  <input class="sv-sr" type="file" accept="image/*" multiple data-file-input>
```

- [x] **Step 2: Separar la validación de un archivo del procesamiento de la lista**

En `js/gallery.js`, reemplazar `addFiles` por una versión que recorra todos los archivos, respete el espacio disponible y conserve el flujo de reemplazo:

```js
  function addFiles(list, replaceId) {
    const selected = Array.prototype.slice.call(list || []);
    if (!selected.length) return;
    const fail = (message) => store.set({ fileErr: message, drag: false });
    const current = store.get().files.filter((x) => !x.out).length;

    if (replaceId) {
      addOne(selected[0], replaceId, fail);
      return;
    }

    if (current >= config.maxFiles) {
      fail('Ya tienes ' + config.maxFiles + ' imágenes. Quita una para añadir otra.');
      return;
    }

    const available = config.maxFiles - current;
    selected.slice(0, available).forEach((file) => addOne(file, null, fail));
    if (selected.length > available) {
      fail('Solo puedes añadir hasta ' + config.maxFiles + ' imágenes.');
    }
  }

  function addOne(file, replaceId, fail) {
    const ext = (String(file.name || '').match(/\.([a-z0-9]+)$/i) || [, ''])[1].toLowerCase();
    const isHeic = /heic|heif/i.test(file.type) || ext === 'heic' || ext === 'heif';
    if (!(ACCEPTED_TYPES.test(file.type) || ACCEPTED_EXTENSIONS.indexOf(ext) > -1)) {
      fail('«' + file.name + '» no es compatible. Usa JPG, PNG o HEIC.');
      return;
    }
    if (file.size > config.maxFileBytes) {
      fail('«' + file.name + '» supera los ' + (config.maxFileBytes / 1048576) + ' MB.');
      return;
    }

    fileSeq += 1;
    const id = 'f' + fileSeq;
    const item = { id, name: file.name, file, isHeic, heic: false, url: '', loading: true, failed: false, out: false };
    store.set((s) => {
      const files = s.files.slice();
      const at = replaceId ? files.findIndex((x) => x.id === replaceId) : -1;
      if (at > -1) files[at] = item; else files.push(item);
      return { files, fileErr: '', drag: false };
    });
    readFile(file, id);
  }
```

Los manejadores `change` siguen limpiando el input. El drop handler pasa su `FileList` por la misma función, por lo que arrastrar también soporta varios archivos.

- [x] **Step 3: Renderizar el error de mínimo una foto en la galería**

En `gallery.js`, actualizar `render` para usar el mensaje de validación en el elemento de error existente sin reemplazar un error específico de carga:

```js
    const requiredError = !live && s.errors.photos ? s.errors.photos : '';
    dom.setText(els.error, s.fileErr || requiredError);
    dom.setHidden(els.error, !(s.fileErr || requiredError));
```

- [x] **Step 4: Revisar formato**

Run: `git diff --check`

Expected: no whitespace errors.

### Task 3: Reforzar el mínimo de fotos en el servidor y actualizar pruebas

**Files:**
- Modify: `netlify/functions/lib/validate.js`
- Modify: `tests/server.test.js`
- Modify: `VALIDATION.md`

**Interfaces:**
- `validate(payload)` rechaza `photos: []` con `errors.photos === 'required'`.
- Payloads con una a tres cadenas JPEG base64 válidas siguen siendo aceptados.

- [x] **Step 1: Añadir las aserciones de servidor**

En `tests/server.test.js`, reemplazar la aserción de éxito sin fotos por casos explícitos de mínimo y una foto:

```js
{ const p = base(); check('sin fotos → rechazado', errorsOf(p).photos === 'required'); }
{ const p = base(); p.photos = [PHOTO]; check('1 foto ok', !('photos' in errorsOf(p))); }
```

Mantener los casos existentes de tres fotos, cuatro fotos y foto inválida.

Run: `python3 tests/run.py`

Expected: la aserción de cero fotos falla porque el servidor todavía permite un arreglo vacío; los demás casos existentes pasan.

- [x] **Step 2: Implementar el mínimo en el servidor**

En `netlify/functions/lib/validate.js`, actualizar la condición de fotos:

```js
  const photos = Array.isArray(p.photos) ? p.photos : [];
  if (!photos.length) errors.photos = 'required';
  else if (photos.length > LIMITS.maxPhotos) errors.photos = 'too_many';
  else if (photos.some((b64) => typeof b64 !== 'string' || !/^[A-Za-z0-9+/]+={0,2}$/.test(b64) ||
    b64.indexOf('/9j/') !== 0 || base64Bytes(b64) > LIMITS.maxPhotoBytes)) errors.photos = 'invalid';
```

- [x] **Step 3: Actualizar la matriz documentada**

En `VALIDATION.md`, reemplazar la entrada navegador-servidor que describe `sin fotos` como válida por `1 foto`, y añadir el rechazo de cero fotos a la descripción de validación.

- [x] **Step 4: Ejecutar la suite del servidor**

Run: `python3 tests/run.py`

Expected: todos los tests pasan, incluyendo el rechazo de cero fotos y la aceptación de una foto.

### Task 4: Integración y revisión final

**Files:**
- Verify: `index.html`, `js/validations.js`, `js/gallery.js`, `js/navigation.js`, `js/submission.js`, `netlify/functions/lib/validate.js`, `tests/server.test.js`, `VALIDATION.md`

- [x] **Step 1: Ejecutar las comprobaciones automatizadas**

Run:

```bash
python3 tests/run.py
git diff --check
```

Expected: el runner reporta todas las comprobaciones correctas y `git diff --check` no produce salida.

- [x] **Step 2: Revisar los flujos finales**

Verificar en el código:

```text
selección múltiple → addFiles(FileList) → addOne por archivo → state.files
state.files vacío → validate(2, fields, files) → errors.photos → no avanza
state.files con 1–3 → isFormValid(fields, files) → botón habilitable
photos vacío en petición manipulada → validate(payload) → 422 invalid
```

- [x] **Step 3: Revisar diff y estado**

Run: `git diff --stat && git status --short`

Expected: solo cambian los archivos del plan y el propio plan; no quedan artefactos generados ni logs de depuración.
