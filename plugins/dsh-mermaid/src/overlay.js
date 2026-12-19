/**
 * Create the zoom overlay shared by diagrams and preview images.
 *
 * The stage scrolls, and dragging anywhere on it moves that scroll position, so
 * an enlarged diagram can be pushed around with the mouse. Wheel zoom re-anchors
 * the diagram point under the pointer, which keeps zooming predictable.
 * @param translate - localized text lookup.
 * @returns the overlay controller.
 */
function createOverlay(translate) {
  const root = document.createElement('div');
  root.className = 'dsh-mermaid-overlay';
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-modal', 'true');
  root.hidden = true;
  // The close control lives inside the card: a viewport-fixed button would sit
  // under the desktop window's own minimize/maximize/close controls.
  const panel = document.createElement('div');
  panel.className = 'dsh-mermaid-overlay-panel';
  const header = document.createElement('div');
  header.className = 'dsh-mermaid-overlay-header';
  const stage = document.createElement('div');
  stage.className = 'dsh-mermaid-overlay-stage';
  const close = document.createElement('button');
  close.type = 'button';
  close.className = 'dsh-mermaid-overlay-close';
  close.setAttribute('aria-label', translate('close'));
  close.textContent = '×';
  const hint = document.createElement('div');
  hint.className = 'dsh-mermaid-overlay-hint';
  hint.textContent = translate('zoomHint');
  header.appendChild(close);
  panel.appendChild(header);
  panel.appendChild(stage);
  root.appendChild(panel);
  root.appendChild(hint);
  document.body.appendChild(root);

  let zoom = 1;
  let natural = { width: 0, height: 0 };
  let opened = null;
  let drag = null;

  /** Mirror the scroll overflow onto the cursor, so it reads as pannable. */
  const markPannable = () => {
    const pannable = stage.scrollWidth > stage.clientWidth + 1
      || stage.scrollHeight > stage.clientHeight + 1;
    stage.classList.toggle('is-pannable', pannable);
  };

  const applyZoom = () => {
    if (opened === null || natural.width <= 0 || natural.height <= 0) return;
    const width = Math.round(natural.width * zoom);
    const height = Math.round(natural.height * zoom);
    if (opened.tagName.toLowerCase() === 'svg') {
      opened.setAttribute('width', String(width));
      opened.setAttribute('height', String(height));
    } else {
      opened.style.maxWidth = 'none';
      opened.style.maxHeight = 'none';
      opened.style.width = `${width}px`;
      opened.style.height = `${height}px`;
    }
    markPannable();
  };

  const endDrag = event => {
    if (drag !== null) {
      drag = null;
      stage.classList.remove('is-dragging');
      try {
        if (typeof stage.hasPointerCapture === 'function' && stage.hasPointerCapture(event.pointerId)) {
          stage.releasePointerCapture(event.pointerId);
        }
      } catch (error) {
        /* capture already gone */
      }
    }
  };

  const closeOverlay = () => {
    if (root.hidden) return;
    endDrag({ pointerId: -1 });
    root.hidden = true;
    stage.textContent = '';
    stage.classList.remove('is-pannable');
    stage.scrollLeft = 0;
    stage.scrollTop = 0;
    opened = null;
    zoom = 1;
    document.removeEventListener('keydown', onKey, true);
  };

  function onKey(event) {
    if (event.key === 'Escape') {
      event.stopPropagation();
      closeOverlay();
    }
  }

  const open = (content, naturalSize) => {
    stage.textContent = '';
    natural = naturalSize;
    opened = content;
    stage.appendChild(content);
    root.hidden = false;
    document.addEventListener('keydown', onKey, true);
    markPannable();
  };

  const backdrop = event => {
    if (event.target === root) closeOverlay();
  };
  const wheel = event => {
    if (root.hidden || opened === null) return;
    event.preventDefault();
    const pointerX = event.clientX;
    const pointerY = event.clientY;
    const before = opened.getBoundingClientRect();
    // Share of the diagram under the pointer, kept under it after the zoom.
    const ratioX = before.width > 0 ? (pointerX - before.left) / before.width : 0.5;
    const ratioY = before.height > 0 ? (pointerY - before.top) / before.height : 0.5;
    const next = Math.min(4, Math.max(0.1, zoom * (event.deltaY < 0 ? 1.15 : 1 / 1.15)));
    if (next === zoom) return;
    zoom = next;
    applyZoom();
    const after = opened.getBoundingClientRect();
    stage.scrollLeft += after.left + ratioX * after.width - pointerX;
    stage.scrollTop += after.top + ratioY * after.height - pointerY;
  };
  const pointerDown = event => {
    if (root.hidden || opened === null || event.button !== 0) return;
    drag = { x: event.clientX, y: event.clientY, left: stage.scrollLeft, top: stage.scrollTop };
    stage.classList.add('is-dragging');
    // A synthetic or already-released pointer makes capture throw; the drag
    // still works without it as long as the pointer stays over the stage.
    try {
      if (typeof stage.setPointerCapture === 'function') stage.setPointerCapture(event.pointerId);
    } catch (error) {
      /* not capturable */
    }
    // Stops text selection and the browser's own image drag.
    event.preventDefault();
  };
  const pointerMove = event => {
    if (drag === null) return;
    stage.scrollLeft = drag.left - (event.clientX - drag.x);
    stage.scrollTop = drag.top - (event.clientY - drag.y);
  };
  close.addEventListener('click', closeOverlay);
  root.addEventListener('mousedown', backdrop);
  root.addEventListener('wheel', wheel, { passive: false });
  stage.addEventListener('pointerdown', pointerDown);
  stage.addEventListener('pointermove', pointerMove);
  stage.addEventListener('pointerup', endDrag);
  stage.addEventListener('pointercancel', endDrag);

  return {
    openSvg(svg) {
      const clone = svg.cloneNode(true);
      clone.style.maxWidth = 'none';
      const { width, height } = diagramDimensions(svg);
      natural = { width, height };
      zoom = Math.min(1, Math.min(window.innerWidth * 0.92 / width, window.innerHeight * 0.86 / height)) || 1;
      open(clone, natural);
      applyZoom();
    },
    openImage(source, alt) {
      const image = document.createElement('img');
      image.src = source;
      image.alt = alt;
      image.className = 'dsh-mermaid-overlay-image';
      image.draggable = false;
      natural = { width: 0, height: 0 };
      zoom = 1;
      open(image, natural);
      // The natural size is only known after the image decodes; fit it then and
      // size it explicitly, so wheel zoom and dragging behave as for diagrams.
      const fit = () => {
        const width = Math.max(1, image.naturalWidth || Math.round(image.getBoundingClientRect().width) || 320);
        const height = Math.max(1, image.naturalHeight || Math.round(image.getBoundingClientRect().height) || 200);
        if (opened !== image) return;
        natural = { width, height };
        zoom = Math.min(1, Math.min(window.innerWidth * 0.92 / width, window.innerHeight * 0.82 / height)) || 1;
        applyZoom();
      };
      if (image.complete === true) fit();
      else image.addEventListener('load', fit, { once: true });
    },
    close: closeOverlay,
    dispose() {
      closeOverlay();
      close.removeEventListener('click', closeOverlay);
      root.removeEventListener('mousedown', backdrop);
      root.removeEventListener('wheel', wheel);
      stage.removeEventListener('pointerdown', pointerDown);
      stage.removeEventListener('pointermove', pointerMove);
      stage.removeEventListener('pointerup', endDrag);
      stage.removeEventListener('pointercancel', endDrag);
      root.remove();
    },
  };
}

