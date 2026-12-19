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

/** Save one diagram as a PNG, painted over the current surface colour. */
async function savePng(svg) {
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
  const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
  if (blob === null) throw new Error('the diagram could not be encoded');
  download(blob, `mermaid-${Date.now()}.png`);
}

