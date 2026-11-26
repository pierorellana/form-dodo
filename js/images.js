/* Prepara las fotos para enviarlas: redimensiona (lado mayor ≤ 1600 px), corrige la orientación EXIF,
   convierte a JPEG y ajusta la calidad hasta que cada foto pese menos de ~900 KB.
   Así el correo pesa poco y también se admiten WebP y GIF (todo se envía como JPEG). */
(function (App) {
  'use strict';
  const { config } = App;

  const QUALITIES = [0.85, 0.75, 0.65, 0.55];
  const MAX_RESIZES = 4;

  /** Error con mensaje listo para mostrar a la persona. */
  class ImageError extends Error {
    constructor(fileName) {
      super('No se pudo procesar la imagen');
      this.userMessage = 'No se pudo preparar «' + fileName + '». Quítala o cámbiala por una foto JPG o PNG.';
    }
  }

  function viaImageElement(file) {
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => { URL.revokeObjectURL(url); resolve(img); };
      img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('decode')); };
      img.src = url;
    });
  }

  function decode(file) {
    if (window.createImageBitmap) {
      return createImageBitmap(file, { imageOrientation: 'from-image' }).catch(() => viaImageElement(file));
    }
    return viaImageElement(file);
  }

  const toBlob = (canvas, quality) => new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality));

  function toBase64(blob) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result).split(',')[1] || '');
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(blob);
    });
  }

  /** Devuelve la foto como JPEG en base64 (sin el prefijo data:). */
  async function compress(file) {
    let source;
    try { source = await decode(file); } catch (e) { throw new ImageError(file.name); }
    const width = source.width || source.naturalWidth;
    const height = source.height || source.naturalHeight;
    if (!width || !height) throw new ImageError(file.name);

    let scale = Math.min(1, config.photoMaxSide / Math.max(width, height));
    let blob = null;
    for (let attempt = 0; attempt < MAX_RESIZES && !(blob && blob.size <= config.photoMaxBytes); attempt++) {
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(width * scale));
      canvas.height = Math.max(1, Math.round(height * scale));
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#fff'; // los PNG con transparencia no deben quedar negros
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
      for (let q = 0; q < QUALITIES.length; q++) {
        blob = await toBlob(canvas, QUALITIES[q]);
        if (blob && blob.size <= config.photoMaxBytes) break;
      }
      scale *= 0.8;
    }
    if (source.close) source.close();
    if (!blob) throw new ImageError(file.name);
    return toBase64(blob);
  }

  /** Prepara las imágenes de la consulta (las que no se han quitado) en el orden en que se añadieron. */
  function prepare(files) {
    return Promise.all(files.filter((f) => !f.out && f.file).map((f) => compress(f.file)));
  }

  App.images = { prepare };
})(window.Dodogioo = window.Dodogioo || {});
