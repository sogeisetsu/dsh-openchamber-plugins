/**
 * Reusable preview surface shared by diagrams and images.
 *
 * The component owns the modal overlay, open/close/Esc/backdrop handling,
 * pointer-anchored wheel zoom, and drag panning. A viewer adapter supplies the
 * content element, its natural size, how to resize it, and an optional
 * readiness hook; the surface itself knows nothing about Mermaid or images, so
 * other previewable content can reuse it. Right-clicking opened content opens
 * the shared context menu with the viewer's own actions.
 *
 * While the overlay is open the wheel listener sits on the window in capture
 * phase, so a context menu above the overlay cannot swallow zooming; the menu
 * itself ignores scrolls of the overlay stage, so zooming does not dismiss it.
 * @param translate - localized text lookup.
 * @param menu - context-menu controller created by the interaction service.
 * @returns the preview controller.
 */
function createPreviewComponent(translate, menu) {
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
  let opened = null;
  let drag = null;

  /** Mirror the scroll overflow onto the cursor, so it reads as pannable. */
  const markPannable = () => {
    const pannable = stage.scrollWidth > stage.clientWidth + 1
      || stage.scrollHeight > stage.clientHeight + 1;
    stage.classList.toggle('is-pannable', pannable);
  };

  const applyZoom = () => {
    if (opened === null) return;
    const natural = opened.measure();
    if (natural === null || natural.width <= 0 || natural.height <= 0) return;
    opened.resize(Math.round(natural.width * zoom), Math.round(natural.height * zoom));
    markPannable();
  };

  const fit = () => {
    if (opened === null) return;
    const natural = opened.measure();
    if (natural === null || natural.width <= 0 || natural.height <= 0) return;
    zoom = opened.fit(natural) || 1;
    applyZoom();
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
    if (menu !== null && menu !== undefined) menu.close();
    root.hidden = true;
    stage.textContent = '';
    stage.classList.remove('is-pannable');
    root.classList.remove('is-plain');
    stage.scrollLeft = 0;
    stage.scrollTop = 0;
    opened = null;
    zoom = 1;
    document.removeEventListener('keydown', onKey, true);
    window.removeEventListener('wheel', wheel, true);
  };

  function onKey(event) {
    if (event.key === 'Escape') {
      event.stopPropagation();
      closeOverlay();
    }
  }

  const open = viewer => {
    if (root.hidden === false) closeOverlay();
    stage.textContent = '';
    opened = viewer;
    zoom = 1;
    root.hidden = false;
    root.classList.toggle('is-plain', viewer.presentation === 'plain');
    document.addEventListener('keydown', onKey, true);
    window.addEventListener('wheel', wheel, { passive: false, capture: true });
    stage.appendChild(viewer.element);
    if (typeof viewer.whenReady === 'function') {
      viewer.whenReady(() => {
        if (opened === viewer) fit();
      });
    }
    fit();
    markPannable();
  };

  const backdrop = event => {
    if (event.target === root) closeOverlay();
  };
  const onContextMenu = event => {
    if (root.hidden || opened === null) return;
    const target = event.target;
    if (!(target instanceof Node) || !stage.contains(target)) return;
    const items = typeof opened.actions === 'function' ? opened.actions() : [];
    if (items.length === 0) return;
    event.preventDefault();
    event.stopPropagation();
    menu.open(event, items);
  };
  const wheel = event => {
    if (root.hidden || opened === null) return;
    event.preventDefault();
    const natural = opened.measure();
    if (natural === null || natural.width <= 0 || natural.height <= 0) return;
    const pointerX = event.clientX;
    const pointerY = event.clientY;
    const before = opened.element.getBoundingClientRect();
    // Share of the diagram under the pointer, kept under it after the zoom.
    const ratioX = before.width > 0 ? (pointerX - before.left) / before.width : 0.5;
    const ratioY = before.height > 0 ? (pointerY - before.top) / before.height : 0.5;
    const next = Math.min(4, Math.max(0.1, zoom * (event.deltaY < 0 ? 1.15 : 1 / 1.15)));
    if (next === zoom) return;
    zoom = next;
    applyZoom();
    const after = opened.element.getBoundingClientRect();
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
  root.addEventListener('contextmenu', onContextMenu);
  stage.addEventListener('pointerdown', pointerDown);
  stage.addEventListener('pointermove', pointerMove);
  stage.addEventListener('pointerup', endDrag);
  stage.addEventListener('pointercancel', endDrag);

  return {
    open,
    close: closeOverlay,
    dispose() {
      closeOverlay();
      close.removeEventListener('click', closeOverlay);
      root.removeEventListener('mousedown', backdrop);
      root.removeEventListener('contextmenu', onContextMenu);
      stage.removeEventListener('pointerdown', pointerDown);
      stage.removeEventListener('pointermove', pointerMove);
      stage.removeEventListener('pointerup', endDrag);
      stage.removeEventListener('pointercancel', endDrag);
      root.remove();
    },
  };
}
