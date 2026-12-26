// ---------------------------------------------------------------------------
// Diagram interactions: zoom overlay, context menu, SVG/PNG export.
// ---------------------------------------------------------------------------

/** Read one DSH token as a concrete colour string, with a fallback. */
function tokenColor(name, fallback) {
  if (document.body === null) return fallback;
  const value = getComputedStyle(document.body).getPropertyValue(name).trim();
  return value === '' ? fallback : value;
}

/** Intrinsic size of a rendered diagram in CSS pixels. */
function diagramDimensions(svg) {
  const viewBox = svg.viewBox !== undefined ? svg.viewBox.baseVal : null;
  const box = svg.getBoundingClientRect();
  return {
    width: Math.max(1, Math.round(viewBox !== null && viewBox.width > 0 ? viewBox.width : box.width || 800)),
    height: Math.max(1, Math.round(viewBox !== null && viewBox.height > 0 ? viewBox.height : box.height || 600)),
  };
}

/** Serialize one rendered diagram as a standalone SVG document. */
function serializeSvg(svg) {
  const clone = svg.cloneNode(true);
  clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  clone.setAttribute('xmlns:xlink', 'http://www.w3.org/1999/xlink');
  const { width, height } = diagramDimensions(svg);
  clone.setAttribute('width', String(width));
  clone.setAttribute('height', String(height));
  clone.style.maxWidth = 'none';
  return { text: new XMLSerializer().serializeToString(clone), width, height };
}

/** Hand one blob to the browser as a download. */
function download(blob, name) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = name;
  anchor.style.display = 'none';
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

/** Save one diagram as an SVG file. */
function saveSvg(svg) {
  const { text } = serializeSvg(svg);
  download(new Blob([text], { type: 'image/svg+xml;charset=utf-8' }), `mermaid-${Date.now()}.svg`);
}

/** Base64 of a UTF-8 string, for a data-URL fallback. */
function toBase64(text) {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

/**
 * Decode one serialized diagram into an image. A `data:` URL is preferred
 * because it counts as same-origin for the canvas, so the PNG export is not
 * refused as a tainted canvas; a blob URL stays as the fallback.
 * @param text - the serialized SVG document.
 * @returns the loaded image.
 */
async function loadDiagramImage(text) {
  return await new Promise((resolve, reject) => {
    const attempt = (source, revoke) => {
      const image = new Image();
      image.onload = () => {
        if (revoke) URL.revokeObjectURL(source);
        resolve(image);
      };
      image.onerror = () => {
        if (revoke) {
          URL.revokeObjectURL(source);
          reject(new Error('the diagram could not be rasterized'));
          return;
        }
        attempt(URL.createObjectURL(new Blob([text], { type: 'image/svg+xml;charset=utf-8' })), true);
      };
      image.src = source;
    };
    attempt(`data:image/svg+xml;base64,${toBase64(text)}`, false);
  });
}

/** Encode one canvas as a PNG blob. */
function canvasToPngBlob(canvas) {
  return new Promise((resolve, reject) => {
    canvas.toBlob(blob => {
      if (blob === null) reject(new Error('the image could not be encoded'));
      else resolve(blob);
    }, 'image/png');
  });
}

/** Paint one diagram to a PNG blob, over the current surface colour. */
async function diagramPngBlob(svg) {
  const { text, width, height } = serializeSvg(svg);
  const scale = Math.min(3, Math.max(1, 1600 / width));
  const image = await loadDiagramImage(text);
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  const context = canvas.getContext('2d');
  if (context === null) throw new Error('the diagram could not be rasterized');
  context.fillStyle = tokenColor('--dsw-alias-bg-layer-1', darkAppearance() ? '#212124' : '#ffffff');
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  return await canvasToPngBlob(canvas);
}

/** Save one diagram as a PNG, painted over the current surface colour. */
async function savePng(svg) {
  const blob = await diagramPngBlob(svg);
  download(blob, `mermaid-${Date.now()}.png`);
}

/** Wait until one image element has decoded or failed. */
function settleImage(image) {
  if (image.complete === true) {
    return image.naturalWidth > 0
      ? Promise.resolve()
      : Promise.reject(new Error('the image could not be loaded'));
  }
  return new Promise((resolve, reject) => {
    image.addEventListener('load', () => resolve(), { once: true });
    image.addEventListener('error', () => reject(new Error('the image could not be loaded')), { once: true });
  });
}

/** Draw one loaded image source to a PNG blob at the given pixel size. */
async function rasterizeImage(source, width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  if (context === null) throw new Error('the image could not be rasterized');
  context.drawImage(source, 0, 0, width, height);
  return await canvasToPngBlob(canvas);
}

/** Decode a fetched blob into an image element, releasing the object URL. */
function loadBlobImage(blob) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(blob);
    const image = new Image();
    image.onload = () => {
      URL.revokeObjectURL(url);
      resolve(image);
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('the image could not be decoded'));
    };
    image.src = url;
  });
}

/**
 * Encode one displayed image as PNG. A same-origin image can be drawn
 * directly; a cross-origin image that taints the canvas falls back to a CORS
 * fetch so its bytes can still be decoded.
 */
async function imagePngBlob(image) {
  await settleImage(image);
  const width = image.naturalWidth || image.width;
  const height = image.naturalHeight || image.height;
  if (!(width > 0 && height > 0)) throw new Error('the image has no size');
  try {
    return await rasterizeImage(image, width, height);
  } catch (error) {
    const source = image.currentSrc || image.src;
    if (!source) throw error;
    const response = await fetch(source);
    if (!response.ok) throw error;
    const blob = await response.blob();
    if (blob.type === 'image/png') return blob;
    const decoded = await loadBlobImage(blob);
    return await rasterizeImage(decoded, decoded.naturalWidth, decoded.naturalHeight);
  }
}

/** Save one displayed image as a PNG file. */
async function saveImagePng(image) {
  const blob = await imagePngBlob(image);
  download(blob, `image-${Date.now()}.png`);
}

/**
 * Write a promised PNG blob to the clipboard. `navigator.clipboard.write` is
 * called synchronously so the menu click's user activation is still valid
 * while the blob is being rasterized.
 * @param blobPromise - resolves to the PNG blob.
 * @returns the clipboard write promise.
 */
function copyPngBlob(blobPromise) {
  const clipboard = typeof navigator !== 'undefined' ? navigator.clipboard : null;
  if (clipboard === null || clipboard === undefined
    || typeof clipboard.write !== 'function'
    || typeof ClipboardItem === 'undefined') {
    return Promise.reject(new Error('the image clipboard is unavailable'));
  }
  // The clipboard write may reject before it observes this promise; avoid an
  // unhandled rejection while the rasterization is still running.
  void blobPromise.catch(() => {});
  return clipboard.write([new ClipboardItem({ 'image/png': blobPromise })]);
}
