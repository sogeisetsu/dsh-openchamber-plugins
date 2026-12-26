/**
 * Viewer adapters for the reusable preview surface.
 *
 * Each factory returns the small viewer contract createPreviewComponent
 * consumes: the element to mount, natural sizing, fit/resize, and an optional
 * readiness hook plus right-click actions. The Mermaid diagram and ordinary
 * images therefore share the same open, close, zoom, pan, and menu behavior.
 */

/**
 * Viewer for one rendered Mermaid diagram; the overlay works on a clone so the
 * live diagram keeps its own size and state.
 * @param svg - the live rendered diagram.
 * @param translate - localized text lookup.
 * @returns the viewer contract.
 */
function createSvgViewer(svg, translate) {
  const element = svg.cloneNode(true);
  element.style.maxWidth = 'none';
  const natural = diagramDimensions(svg);
  return {
    element,
    presentation: 'card',
    measure() {
      return natural;
    },
    fit(size) {
      return Math.min(1, Math.min(window.innerWidth * 0.92 / size.width, window.innerHeight * 0.86 / size.height)) || 1;
    },
    resize(width, height) {
      element.setAttribute('width', String(width));
      element.setAttribute('height', String(height));
    },
    actions() {
      return [
        { label: translate('copyImage'), run: () => ui.copyDiagram(svg) },
        { label: translate('saveSvg'), run: () => ui.saveDiagram(svg, 'svg') },
        { label: translate('savePng'), run: () => ui.saveDiagram(svg, 'png') },
      ];
    },
  };
}

/**
 * Viewer for one image URL (for example an image in the Markdown preview).
 * The natural size is known only after the image decodes, so `whenReady`
 * lets the surface fit it then.
 * @param source - image URL.
 * @param alt - alternative text.
 * @param translate - localized text lookup.
 * @returns the viewer contract.
 */
function createImageViewer(source, alt, translate) {
  const image = document.createElement('img');
  image.src = source;
  image.alt = alt;
  image.className = 'dsh-mermaid-overlay-image';
  image.draggable = false;
  let natural = null;
  const measure = () => {
    if (natural !== null) return natural;
    if (image.complete !== true) return null;
    const width = Math.max(1, image.naturalWidth || Math.round(image.getBoundingClientRect().width) || 320);
    const height = Math.max(1, image.naturalHeight || Math.round(image.getBoundingClientRect().height) || 200);
    natural = { width, height };
    return natural;
  };
  return {
    element: image,
    presentation: 'plain',
    measure,
    fit(size) {
      return Math.min(1, Math.min(window.innerWidth * 0.92 / size.width, window.innerHeight * 0.82 / size.height)) || 1;
    },
    resize(width, height) {
      image.style.maxWidth = 'none';
      image.style.maxHeight = 'none';
      image.style.width = `${width}px`;
      image.style.height = `${height}px`;
    },
    whenReady(callback) {
      if (image.complete !== true) image.addEventListener('load', callback, { once: true });
    },
    actions() {
      return [
        { label: translate('copyImage'), run: () => ui.copyImage(image) },
        { label: translate('saveImage'), run: () => ui.saveImage(image) },
      ];
    },
  };
}
