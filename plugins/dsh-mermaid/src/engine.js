let mermaidApi = null;
let mermaidAppearance = null;

/**
 * Resolve the Mermaid API, initialising it for the current appearance.
 * @returns the initialized Mermaid library.
 */
function mermaid() {
  if (mermaidApi === null) {
    __loadMermaid();
    const library = globalThis.mermaid;
    if (!library || typeof library.render !== 'function') {
      throw new Error('the bundled Mermaid library did not expose render()');
    }
    mermaidApi = library;
    mermaidAppearance = null;
  }
  const dark = darkAppearance();
  if (mermaidAppearance !== dark) {
    mermaidApi.initialize({
      startOnLoad: false,
      securityLevel: 'strict',
      theme: 'base',
      themeVariables: themeVariables(),
      flowchart: { htmlLabels: false, useMaxWidth: true },
      sequence: { useMaxWidth: true },
      gantt: { useMaxWidth: true },
      class: { useMaxWidth: true },
      state: { useMaxWidth: true },
      er: { useMaxWidth: true },
      journey: { useMaxWidth: true },
      pie: { useMaxWidth: true },
      mindmap: { useMaxWidth: true },
      timeline: { useMaxWidth: true },
      gitGraph: { useMaxWidth: true },
    });
    mermaidAppearance = dark;
  }
  return mermaidApi;
}

/** Listeners notified when the appearance changes, so live diagrams repaint. */
const appearanceListeners = new Set();

/** Forget the initialized theme and let every registered diagram repaint. */
function appearanceChanged() {
  mermaidAppearance = null;
  for (const listener of [...appearanceListeners]) {
    try { listener() } catch (_failure) { /* one broken listener must not stop the rest */ }
  }
}

let renderSequence = 0;
const renderGenerations = new WeakMap();

/**
 * Find the zoom control in the toolbar beside one diagram target, if present.
 * @param target - the block or figure that receives the rendered diagram.
 * @returns the zoom button, or null when no toolbar is mounted beside it.
 */
function zoomButtonOf(target) {
  const parent = target.parentNode;
  if (parent === null || parent === undefined) return null;
  for (const sibling of parent.childNodes) {
    if (sibling.className !== 'dsh-mermaid-toolbar') continue;
    for (const control of sibling.childNodes) {
      if (control.classList !== undefined && control.classList.contains('dsh-mermaid-zoom')) return control;
    }
  }
  return null;
}

/**
 * Render one Mermaid source into a target element, replacing its content.
 * @param target - the element that receives the diagram or the failure notice.
 * @param source - the Mermaid source text.
 * @param failedLabel - localized notice shown when the source cannot render.
 * @returns whether a diagram was produced.
 */
async function renderInto(target, source, failedLabel) {
  const generation = (renderGenerations.get(target) ?? 0) + 1;
  renderGenerations.set(target, generation);
  const current = () => renderGenerations.get(target) === generation;
  const id = `dsh-mermaid-${(renderSequence += 1)}`;
  const zoom = zoomButtonOf(target);
  if (zoom !== null) zoom.disabled = true;
  target.setAttribute('data-state', 'pending');
  target.textContent = '';
  try {
    const library = mermaid();
    const result = await library.render(id, source);
    if (!current()) return false;
    target.innerHTML = result.svg;
    target.setAttribute('data-state', 'ready');
    if (zoom !== null) zoom.disabled = false;
    if (typeof result.bindFunctions === 'function') {
      try { result.bindFunctions(target) } catch (_failure) { /* interactions are optional */ }
    }
    return true;
  } catch (error) {
    if (!current()) return false;
    target.textContent = '';
    const notice = document.createElement('div');
    notice.className = 'dsh-mermaid-notice';
    notice.textContent = failedLabel;
    const detail = document.createElement('pre');
    detail.className = 'dsh-mermaid-detail';
    detail.textContent = error instanceof Error ? `${error.message}` : String(error);
    notice.appendChild(detail);
    target.appendChild(notice);
    target.setAttribute('data-state', 'error');
    if (zoom !== null) zoom.disabled = true;
    return false;
  } finally {
    // A failed render can leave Mermaid's measuring node behind.
    const leftover = document.getElementById(`d${id}`);
    if (leftover !== null) leftover.remove();
  }
}
