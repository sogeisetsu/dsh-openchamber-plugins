/**
 * Authored client body for dsh-mermaid.
 *
 * `build.mjs` inlines this file inside the module-loader factory and prepends a
 * lazily executed copy of the vendored Mermaid library, which publishes
 * `globalThis.mermaid` the first time a diagram is rendered.
 *
 * Two surfaces are served:
 *  - the Chat flow, through the `conversation.chat.markdown.fence` HOC slot,
 *    dispatched by the fence language (`mermaid`, `mmd`);
 *  - the right sidebar Markdown preview, whose body renders code fences with a
 *    private banner/content structure and offers no fence slot. That preview is
 *    augmented in place: a diagram host follows the code card, the card is
 *    hidden by CSS while a diagram is shown, and a toggle brings the source
 *    back. Because the card does not expose its fence language, a block is
 *    recognised by its Mermaid opening keyword and confirmed with
 *    `mermaid.parse` before anything is inserted.
 *
 * Diagram colours come from the live DSH theme tokens (`--dsw-alias-*`), mixed
 * into a Mermaid `base` palette, so both appearances keep an accent colour and
 * follow the surrounding surfaces. A rendered diagram can be zoomed into, and
 * saved as SVG or PNG from its context menu; Markdown preview images open in
 * the same zoom overlay.
 */

const NS = 'dshMermaid';

const EN = {
  renderFailed: 'This Mermaid diagram could not be rendered.',
  showSource: 'Show source',
  showDiagram: 'Show diagram',
  zoom: 'Enlarge',
  saveSvg: 'Save as SVG',
  savePng: 'Save as PNG',
  close: 'Close',
  zoomHint: 'Drag to pan, scroll to zoom, Esc to close',
};

const ZH = {
  renderFailed: '这个 Mermaid 图表无法渲染。',
  showSource: '查看源码',
  showDiagram: '显示图表',
  zoom: '放大查看',
  saveSvg: '保存为 SVG',
  savePng: '保存为 PNG',
  close: '关闭',
  zoomHint: '按住拖动可平移，滚轮缩放，Esc 关闭',
};

/** Fence languages served in the Chat flow. */
const MERMAID_LANGUAGES = ['mermaid', 'mmd'];

/** Attribute marking a host element that carries a rendered diagram. */
const HOST_ATTRIBUTE = 'data-dsh-mermaid';

/** Wrapper the sidebar document preview puts around its Markdown body. */
const PREVIEW_SELECTOR = '[data-document-markdown]';

/** Content element of one Markdown code block; holds the fence text. */
const CONTENT_SELECTOR = '[data-code-block-content]';

/** Card class the Markdown renderer puts on one code block. */
const CARD_CLASS = 'md-code-block';

/** Delay that lets a streaming document settle before a diagram is rendered. */
const SETTLE_MS = 240;

/** Mermaid diagram openers, used to skip the parser for ordinary code. */
const MERMAID_OPENER = /^(?:flowchart|graph|sequenceDiagram|classDiagram(?:-v2)?|stateDiagram(?:-v2)?|erDiagram|journey|gantt|pie|gitGraph|mindmap|timeline|quadrantChart|requirementDiagram|C4(?:Context|Container|Component|Dynamic|Deployment)|sankey-beta|xychart(?:-beta)?|block-beta|packet-beta|architecture-beta|radar-beta|zenuml)\b/;

/** Stable 32-bit hash so a host can remember which source it painted. */
function sourceHash(source) {
  let hash = 2166136261;
  for (let index = 0; index < source.length; index += 1) {
    hash ^= source.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(36);
}

/** Whether the source starts with a Mermaid diagram opener. */
function looksLikeMermaid(source) {
  for (const line of source.split('\n')) {
    const trimmed = line.trim();
    if (trimmed === '' || trimmed.startsWith('%%')) continue;
    return MERMAID_OPENER.test(trimmed);
  }
  return false;
}

/** Whether the page currently renders the dark appearance. */
function darkAppearance() {
  return typeof document !== 'undefined'
    && document.body !== null
    && document.body.hasAttribute('data-ds-dark-theme');
}

/**
 * Run DOM work as soon as a body exists. A phase-one client entry activates
 * while the document is still parsing `<head>`, where `document.body` is null.
 * @param start - the work to run once `document.body` is available.
 * @returns a canceller for a start that has not run yet.
 */
function whenBodyReady(start) {
  if (document.body !== null) {
    start();
    return () => {};
  }
  let cancelled = false;
  const run = () => {
    if (cancelled) return;
    start();
  };
  document.addEventListener('DOMContentLoaded', run, { once: true });
  return () => {
    cancelled = true;
    document.removeEventListener('DOMContentLoaded', run);
  };
}

// ---------------------------------------------------------------------------
// Colour helpers: turn DSH theme tokens into a Mermaid palette.
// ---------------------------------------------------------------------------

/** Parse `rgb()`, `rgba()`, or hex into channels; null for anything else. */
function parseColor(value) {
  if (typeof value !== 'string') return null;
  const text = value.trim();
  const functional = /^rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:\s*[,/]\s*([\d.]+%?))?\s*\)$/i.exec(text);
  if (functional !== null) {
    const alpha = functional[4] === undefined
      ? 1
      : functional[4].endsWith('%')
        ? Number(functional[4].slice(0, -1)) / 100
        : Number(functional[4]);
    return { r: Number(functional[1]), g: Number(functional[2]), b: Number(functional[3]), a: alpha };
  }
  const hex = /^#([0-9a-f]{3,8})$/i.exec(text);
  if (hex === null) return null;
  const digits = hex[1];
  const expand = value => (value.length === 1 ? `${value}${value}` : value);
  if (digits.length === 3 || digits.length === 4) {
    return {
      r: parseInt(expand(digits[0]), 16),
      g: parseInt(expand(digits[1]), 16),
      b: parseInt(expand(digits[2]), 16),
      a: digits.length === 4 ? parseInt(expand(digits[3]), 16) / 255 : 1,
    };
  }
  if (digits.length === 6 || digits.length === 8) {
    return {
      r: parseInt(digits.slice(0, 2), 16),
      g: parseInt(digits.slice(2, 4), 16),
      b: parseInt(digits.slice(4, 6), 16),
      a: digits.length === 8 ? parseInt(digits.slice(6, 8), 16) / 255 : 1,
    };
  }
  return null;
}

/** Composite one possibly translucent colour over an opaque one. */
function over(top, bottom) {
  const alpha = top.a === undefined ? 1 : top.a;
  return {
    r: Math.round(top.r * alpha + bottom.r * (1 - alpha)),
    g: Math.round(top.g * alpha + bottom.g * (1 - alpha)),
    b: Math.round(top.b * alpha + bottom.b * (1 - alpha)),
    a: 1,
  };
}

/** Mix two colours; `weight` is the share of `first`. */
function mix(first, second, weight) {
  const share = Math.min(1, Math.max(0, weight));
  return {
    r: Math.round(first.r * share + second.r * (1 - share)),
    g: Math.round(first.g * share + second.g * (1 - share)),
    b: Math.round(first.b * share + second.b * (1 - share)),
    a: 1,
  };
}

/** Render channels as a CSS colour Mermaid can consume. */
function css(color) {
  return `rgb(${color.r}, ${color.g}, ${color.b})`;
}

/**
 * Build Mermaid `base` theme variables from the live DSH tokens, so diagrams
 * follow the surrounding surfaces instead of Mermaid's own default/dark themes.
 * @returns the Mermaid theme variable map.
 */
function themeVariables() {
  const dark = darkAppearance();
  const style = getComputedStyle(document.body);
  const read = (name, fallback) => {
    const value = style.getPropertyValue(name).trim();
    return value === '' ? fallback : value;
  };
  const fallbackSurface = dark ? { r: 35, g: 35, b: 36, a: 1 } : { r: 255, g: 255, b: 255, a: 1 };
  const fallbackLabel = dark ? { r: 247, g: 247, b: 248, a: 1 } : { r: 15, g: 17, b: 21, a: 1 };
  const surface = parseColor(read('--dsw-alias-bg-layer-1', '')) ?? fallbackSurface;
  const surfaceAlt = parseColor(read('--dsw-alias-bg-layer-2', '')) ?? surface;
  const label = parseColor(read('--dsw-alias-label-primary', '')) ?? fallbackLabel;
  const labelSoft = parseColor(read('--dsw-alias-label-secondary', '')) ?? label;
  const border = over(parseColor(read('--dsw-alias-border-l2', '')) ?? { r: 0, g: 0, b: 0, a: 0.12 }, surface);
  const borderSoft = over(parseColor(read('--dsw-alias-border-l1', '')) ?? { r: 0, g: 0, b: 0, a: 0.06 }, surface);
  const accent = parseColor(read('--dsw-alias-link', '')) ?? { r: 65, g: 118, b: 230, a: 1 };
  const danger = parseColor(read('--dsw-alias-state-error-primary', '')) ?? { r: 239, g: 68, b: 68, a: 1 };
  const warn = parseColor(read('--dsw-alias-state-warn-primary', '')) ?? { r: 245, g: 158, b: 11, a: 1 };
  const success = parseColor(read('--dsw-alias-state-success-primary', '')) ?? { r: 34, g: 197, b: 94, a: 1 };
  const fill = mix(accent, surface, dark ? 0.26 : 0.13);
  const fillSoft = mix(accent, surface, dark ? 0.14 : 0.07);
  const stroke = mix(accent, surface, dark ? 0.62 : 0.55);
  const edge = mix(accent, labelSoft, dark ? 0.55 : 0.4);
  return {
    darkMode: dark,
    background: 'transparent',
    fontFamily: read('--dsh-content-font-family', '') || 'sans-serif',
    fontSize: '14px',
    primaryColor: css(fill),
    primaryTextColor: css(label),
    primaryBorderColor: css(stroke),
    secondaryColor: css(fillSoft),
    secondaryTextColor: css(label),
    secondaryBorderColor: css(borderSoft),
    tertiaryColor: css(surfaceAlt),
    tertiaryTextColor: css(labelSoft),
    tertiaryBorderColor: css(borderSoft),
    mainBkg: css(fill),
    nodeBorder: css(stroke),
    nodeTextColor: css(label),
    lineColor: css(edge),
    textColor: css(label),
    edgeLabelBackground: css(surface),
    clusterBkg: css(mix(accent, surface, dark ? 0.1 : 0.05)),
    clusterBorder: css(borderSoft),
    titleColor: css(label),
    // Sequence diagrams
    actorBkg: css(fill),
    actorBorder: css(stroke),
    actorTextColor: css(label),
    actorLineColor: css(border),
    signalColor: css(labelSoft),
    signalTextColor: css(label),
    labelBoxBkgColor: css(fillSoft),
    labelBoxBorderColor: css(stroke),
    labelTextColor: css(label),
    loopTextColor: css(label),
    noteBkgColor: css(mix(warn, surface, dark ? 0.18 : 0.12)),
    noteTextColor: css(label),
    noteBorderColor: css(borderSoft),
    activationBkgColor: css(fillSoft),
    activationBorderColor: css(stroke),
    sequenceNumberColor: css(surface),
    // State / class / ER
    compositeBackground: css(surface),
    compositeTitleBackground: css(surfaceAlt),
    compositeBorder: css(borderSoft),
    classText: css(label),
    // Gantt
    sectionBkgColor: css(fillSoft),
    altSectionBkgColor: css(surfaceAlt),
    sectionBkgColor2: css(fillSoft),
    taskBkgColor: css(stroke),
    taskTextColor: css(surface),
    taskTextOutsideColor: css(label),
    taskTextLightColor: css(surface),
    taskTextDarkColor: css(label),
    activeTaskBkgColor: css(accent),
    activeTaskBorderColor: css(stroke),
    gridColor: css(borderSoft),
    doneTaskBkgColor: css(borderSoft),
    doneTaskBorderColor: css(border),
    critBkgColor: css(danger),
    critBorderColor: css(danger),
    todayLineColor: css(danger),
    // Pie / quadrant / git
    pie1: css(accent),
    pie2: css(mix(accent, surface, 0.72)),
    pie3: css(mix(accent, surface, 0.5)),
    pie4: css(mix(accent, surface, 0.3)),
    pie5: css(mix(success, surface, 0.55)),
    pie6: css(mix(success, surface, 0.3)),
    pie7: css(mix(warn, surface, 0.5)),
    pie8: css(mix(danger, surface, 0.5)),
    pieTitleTextColor: css(label),
    pieSectionTextColor: css(surface),
    pieLegendTextColor: css(label),
    pieStrokeColor: css(surface),
    quadrant1Fill: css(mix(success, surface, 0.16)),
    quadrant2Fill: css(fillSoft),
    quadrant3Fill: css(mix(warn, surface, 0.16)),
    quadrant4Fill: css(mix(danger, surface, 0.14)),
    quadrant1TextFill: css(label),
    quadrant2TextFill: css(label),
    quadrant3TextFill: css(label),
    quadrant4TextFill: css(label),
    quadrantPointFill: css(accent),
    quadrantPointTextFill: css(label),
    quadrantXAxisTextFill: css(labelSoft),
    quadrantYAxisTextFill: css(labelSoft),
    quadrantInternalBorderStrokeFill: css(borderSoft),
    quadrantExternalBorderStrokeFill: css(border),
    quadrantTitleFill: css(label),
    git0: css(accent),
    git1: css(mix(success, surface, 0.7)),
    git2: css(mix(warn, surface, 0.7)),
    git3: css(mix(danger, surface, 0.7)),
    git4: css(mix(accent, surface, 0.45)),
    git5: css(mix(success, surface, 0.4)),
    git6: css(mix(warn, surface, 0.4)),
    git7: css(mix(danger, surface, 0.4)),
    gitBranchLabel0: css(surface),
    gitBranchLabel1: css(surface),
    gitBranchLabel2: css(surface),
    gitBranchLabel3: css(surface),
    gitBranchLabel4: css(surface),
    gitBranchLabel5: css(surface),
    gitBranchLabel6: css(surface),
    gitBranchLabel7: css(surface),
    commitLabelColor: css(label),
    commitLabelBackground: css(surfaceAlt),
  };
}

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
  target.setAttribute('data-state', 'pending');
  target.textContent = '';
  try {
    const library = mermaid();
    const result = await library.render(id, source);
    if (!current()) return false;
    target.innerHTML = result.svg;
    target.setAttribute('data-state', 'ready');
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
    return false;
  } finally {
    // A failed render can leave Mermaid's measuring node behind.
    const leftover = document.getElementById(`d${id}`);
    if (leftover !== null) leftover.remove();
  }
}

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

/**
 * Create the right-click menu for a rendered diagram.
 * @param translate - localized text lookup.
 * @returns the menu controller.
 */
function createContextMenu(translate) {
  const root = document.createElement('div');
  root.className = 'dsh-mermaid-menu';
  root.setAttribute('role', 'menu');
  root.hidden = true;
  document.body.appendChild(root);
  let dismiss = null;

  const close = () => {
    if (root.hidden) return;
    root.hidden = true;
    root.textContent = '';
    if (dismiss !== null) {
      dismiss();
      dismiss = null;
    }
  };

  const onPointerDown = event => {
    if (event.target instanceof Node && root.contains(event.target)) return;
    close();
  };
  const onKey = event => {
    if (event.key === 'Escape') close();
  };

  return {
    open(event, items) {
      close();
      root.textContent = '';
      for (const item of items) {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'dsh-mermaid-menu-item';
        button.setAttribute('role', 'menuitem');
        button.textContent = item.label;
        button.addEventListener('click', () => {
          close();
          void item.run();
        });
        root.appendChild(button);
      }
      root.hidden = false;
      root.style.left = '0px';
      root.style.top = '0px';
      const rect = root.getBoundingClientRect();
      const left = Math.min(event.clientX, window.innerWidth - rect.width - 8);
      const top = Math.min(event.clientY, window.innerHeight - rect.height - 8);
      root.style.left = `${Math.max(8, left)}px`;
      root.style.top = `${Math.max(8, top)}px`;
      document.addEventListener('mousedown', onPointerDown, true);
      document.addEventListener('keydown', onKey, true);
      window.addEventListener('resize', close);
      window.addEventListener('scroll', close, true);
      dismiss = () => {
        document.removeEventListener('mousedown', onPointerDown, true);
        document.removeEventListener('keydown', onKey, true);
        window.removeEventListener('resize', close);
        window.removeEventListener('scroll', close, true);
      };
    },
    close,
    dispose() {
      close();
      root.remove();
    },
  };
}

/** Interaction services shared by both surfaces; created on first use. */
const ui = {
  translate: key => EN[key] ?? key,
  overlay: null,
  menu: null,
  ready() {
    if (document.body === null) return false;
    if (this.overlay === null) this.overlay = createOverlay(this.translate);
    if (this.menu === null) this.menu = createContextMenu(this.translate);
    return true;
  },
  dispose() {
    if (this.overlay !== null) this.overlay.dispose();
    this.overlay = null;
    if (this.menu !== null) this.menu.dispose();
    this.menu = null;
  },
  /** Open one rendered diagram in the overlay. */
  zoomSvg(svg) {
    if (svg === null || svg === undefined || !this.ready()) return;
    this.overlay.openSvg(svg);
  },
  /** Offer the diagram actions at the pointer. */
  menuFor(event, svg) {
    if (svg === null || svg === undefined || !this.ready()) return;
    this.menu.open(event, [
      { label: this.translate('zoom'), run: () => this.overlay.openSvg(svg) },
      { label: this.translate('saveSvg'), run: () => saveSvg(svg) },
      { label: this.translate('savePng'), run: () => savePng(svg) },
    ]);
  },
};

/**
 * Chat fence layer: show the diagram once the fence has settled, with a toggle
 * that swaps it for the plain code block; while the message streams, keep the
 * code. Both blocks stay mounted, so switching never re-renders the diagram.
 * @param props - fence language, source, streaming flag, inner code block, locale.
 * @returns the diagram wrapper, or the untouched code block while streaming.
 */
function MermaidFence(props) {
  const code = typeof props.code === 'string' ? props.code : '';
  const streaming = props.streaming === true;
  const children = props.children;
  const translate = typeof props.t === 'function' ? props.t : key => EN[key] ?? key;
  const hostRef = React.useRef(null);
  const [showSource, setShowSource] = React.useState(false);
  const [appearance, setAppearance] = React.useState(0);
  React.useEffect(() => {
    const listener = () => setAppearance(value => value + 1);
    appearanceListeners.add(listener);
    return () => { appearanceListeners.delete(listener) };
  }, []);
  React.useEffect(() => {
    if (streaming) return undefined;
    const host = hostRef.current;
    if (host === null) return undefined;
    void renderInto(host, code, translate('renderFailed'));
    return undefined;
  }, [code, streaming, appearance]);
  if (streaming) return children;
  const wrapper = { className: 'dsh-mermaid-wrap' };
  if (showSource) wrapper['data-show-source'] = '';
  return React.createElement(
    'div',
    wrapper,
    React.createElement('div', {
      className: 'dsh-mermaid-block',
      ref: hostRef,
      onClick: () => {
        const host = hostRef.current;
        if (host === null || host.getAttribute('data-state') !== 'ready') return;
        ui.zoomSvg(host.querySelector('svg'));
      },
      onContextMenu: event => {
        const host = hostRef.current;
        if (host === null || host.getAttribute('data-state') !== 'ready') return;
        event.preventDefault();
        event.stopPropagation();
        ui.menuFor(event, host.querySelector('svg'));
      },
    }),
    React.createElement('div', { className: 'dsh-mermaid-source' }, children),
    React.createElement(
      'div',
      { className: 'dsh-mermaid-toolbar' },
      React.createElement('button', {
        type: 'button',
        className: 'dsh-mermaid-toggle',
        onClick: () => setShowSource(value => !value),
      }, showSource ? translate('showDiagram') : translate('showSource')),
      React.createElement('button', {
        type: 'button',
        className: 'dsh-mermaid-toggle dsh-mermaid-zoom',
        onClick: () => {
          const host = hostRef.current;
          if (host === null) return;
          ui.zoomSvg(host.querySelector('svg'));
        },
      }, translate('zoom')),
    ),
  );
}

/**
 * Resolve the card element that holds one Markdown code block.
 * @param content - the block's content element.
 * @returns the card, or null when the structure is not the one this plugin reads.
 */
function cardOf(content) {
  const card = content.closest(`.${CARD_CLASS}`) ?? content.parentElement;
  if (card === null) return null;
  // Line-numbered cards (file reads) do not hold a Markdown fence verbatim.
  if (card.hasAttribute('data-line-numbers')) return null;
  return card;
}

/**
 * Read the fence source of one Markdown code block.
 * @param content - the block's content element.
 * @returns the fence text without a trailing newline.
 */
function fenceSource(content) {
  const text = content.textContent ?? '';
  return text.endsWith('\n') ? text.slice(0, -1) : text;
}

/**
 * Create the diagram host that follows one preview code card.
 * @param translate - localized text lookup.
 * @returns the host element with its figure, toolbar, and interactions.
 */
function createHost(translate) {
  const host = document.createElement('div');
  host.className = 'dsh-mermaid-host';
  host.setAttribute(HOST_ATTRIBUTE, '');
  const figure = document.createElement('div');
  figure.className = 'dsh-mermaid-figure';
  const toolbar = document.createElement('div');
  toolbar.className = 'dsh-mermaid-toolbar';
  const toggle = document.createElement('button');
  toggle.type = 'button';
  toggle.className = 'dsh-mermaid-toggle';
  toggle.textContent = translate('showSource');
  toggle.addEventListener('click', () => {
    const shown = host.hasAttribute('data-show-source');
    if (shown) host.removeAttribute('data-show-source');
    else host.setAttribute('data-show-source', '');
    toggle.textContent = translate(shown ? 'showSource' : 'showDiagram');
  });
  const zoom = document.createElement('button');
  zoom.type = 'button';
  zoom.className = 'dsh-mermaid-toggle dsh-mermaid-zoom';
  zoom.textContent = translate('zoom');
  zoom.addEventListener('click', () => ui.zoomSvg(figure.querySelector('svg')));
  const diagram = () => figure.querySelector('svg');
  figure.addEventListener('click', () => ui.zoomSvg(diagram()));
  figure.addEventListener('contextmenu', event => {
    const svg = diagram();
    if (svg === null) return;
    event.preventDefault();
    event.stopPropagation();
    ui.menuFor(event, svg);
  });
  toolbar.appendChild(toggle);
  toolbar.appendChild(zoom);
  host.appendChild(figure);
  host.appendChild(toolbar);
  return host;
}

/**
 * Create the in-place augmenter that gives the sidebar Markdown preview the
 * diagram rendering its body does not offer.
 * @param translate - localized text lookup for failure notices and toggles.
 * @returns the augmenter, with `refresh()` and `dispose()`.
 */
function createPreviewAugmenter(translate) {
  const observed = new Map();
  const timers = new Map();
  const rejected = new WeakMap();
  let discovery = null;
  let disposed = false;

  /**
   * Confirm one card really holds a Mermaid diagram, then paint it.
   * @param card - the preview code card.
   * @param host - the host element that follows the card.
   * @param source - the reconstructed source.
   */
  async function verifyAndPaint(card, host, source) {
    const hash = host.getAttribute('data-source');
    const isCurrent = () => !disposed && host.isConnected && host.getAttribute('data-source') === hash;
    let valid = false;
    try {
      await mermaid().parse(source);
      valid = true;
    } catch (_failure) {
      valid = false;
    }
    if (!isCurrent()) return;
    if (!valid) {
      rejected.set(card, hash);
      host.remove();
      return;
    }
    const figure = host.querySelector('.dsh-mermaid-figure');
    if (figure === null) return;
    await renderInto(figure, source, translate('renderFailed'));
    if (!isCurrent()) return;
    host.setAttribute('data-state', figure.getAttribute('data-state') ?? 'pending');
  }

  /** Render or refresh every diagram of one preview body. */
  function sync(container) {
    if (disposed || !container.isConnected) return;
    for (const host of [...container.querySelectorAll(`[${HOST_ATTRIBUTE}]`)]) {
      if (host.previousElementSibling === null) host.remove();
    }
    for (const content of container.querySelectorAll(CONTENT_SELECTOR)) {
      const card = cardOf(content);
      if (card === null) continue;
      const source = fenceSource(content);
      const host = card.nextElementSibling;
      const reusable = host !== null && host.hasAttribute(HOST_ATTRIBUTE) ? host : null;
      if (source.trim() === '' || !looksLikeMermaid(source)) {
        if (reusable !== null) reusable.remove();
        continue;
      }
      const hash = sourceHash(source);
      if (reusable !== null && reusable.getAttribute('data-source') === hash) continue;
      if (reusable === null && rejected.get(card) === hash) continue;
      const target = reusable ?? createHost(translate);
      if (reusable === null) card.after(target);
      target.setAttribute('data-source', hash);
      void verifyAndPaint(card, target, source);
    }
  }

  /** Open a Markdown image from the preview in the zoom overlay. */
  function openImage(event) {
    const target = event.target;
    if (!(target instanceof Element)) return;
    const image = target.closest('img');
    if (image === null) return;
    if (image.closest(`[${HOST_ATTRIBUTE}]`) !== null) return;
    if (image.closest('a') !== null) return;
    const source = image.currentSrc || image.src;
    if (source === '') return;
    if (!ui.ready()) return;
    event.preventDefault();
    ui.overlay.openImage(source, image.alt || '');
  }

  /** Schedule one settled pass over a preview body. */
  function schedule(container) {
    if (disposed) return;
    const pending = timers.get(container);
    if (pending !== undefined) clearTimeout(pending);
    timers.set(container, setTimeout(() => {
      timers.delete(container);
      sync(container);
    }, SETTLE_MS));
  }

  /** Start watching one preview body, and render it once. */
  function watch(container) {
    if (observed.has(container)) return;
    const observer = new MutationObserver(() => schedule(container));
    observer.observe(container, { childList: true, characterData: true, subtree: true });
    const imageClick = event => openImage(event);
    container.addEventListener('click', imageClick);
    observed.set(container, { observer, imageClick });
    sync(container);
  }

  /** Stop watching one preview body and release its pending work. */
  function forget(container) {
    const entry = observed.get(container);
    if (entry === undefined) return;
    entry.observer.disconnect();
    container.removeEventListener('click', entry.imageClick);
    observed.delete(container);
    const pending = timers.get(container);
    if (pending !== undefined) {
      clearTimeout(pending);
      timers.delete(container);
    }
  }

  /** Forget preview bodies that left the document. */
  function pruneDetached() {
    for (const container of [...observed.keys()]) {
      if (!container.isConnected) forget(container);
    }
  }

  /** Watch every preview body that is present now, and forget detached ones. */
  function ensureWatched() {
    for (const container of document.querySelectorAll(PREVIEW_SELECTOR)) watch(container);
    pruneDetached();
  }

  /** Whether an added node introduces a preview body. */
  function introducesPreview(node) {
    if (node.nodeType !== Node.ELEMENT_NODE) return false;
    return node.matches(PREVIEW_SELECTOR) || node.querySelector(PREVIEW_SELECTOR) !== null;
  }

  discovery = new MutationObserver(records => {
    let added = false;
    for (const record of records) {
      for (const node of record.addedNodes) {
        if (introducesPreview(node)) {
          added = true;
          break;
        }
      }
      if (added) break;
    }
    if (added) ensureWatched();
    else pruneDetached();
  });
  discovery.observe(document.body, { childList: true, subtree: true });
  ensureWatched();

  return {
    refresh() {
      for (const container of observed.keys()) {
        for (const host of [...container.querySelectorAll(`[${HOST_ATTRIBUTE}]`)]) {
          host.removeAttribute('data-source');
        }
        sync(container);
      }
    },
    dispose() {
      disposed = true;
      if (discovery !== null) discovery.disconnect();
      discovery = null;
      for (const container of [...observed.keys()]) {
        for (const host of [...container.querySelectorAll(`[${HOST_ATTRIBUTE}]`)]) host.remove();
        forget(container);
      }
      for (const pending of timers.values()) clearTimeout(pending);
      timers.clear();
    },
  };
}

/** Page-wide styles for both surfaces; removed with the plugin. */
const STYLES = `
.dsh-mermaid-wrap {
  display: block;
}
.dsh-mermaid-wrap:not([data-show-source]) > .dsh-mermaid-source {
  display: none;
}
.dsh-mermaid-wrap[data-show-source] > .dsh-mermaid-block {
  display: none;
}
.dsh-mermaid-wrap[data-show-source] .dsh-mermaid-zoom {
  display: none;
}
.dsh-mermaid-block {
  display: block;
  overflow-x: auto;
  padding: 10px 0 4px;
  text-align: center;
}
.dsh-mermaid-block > svg,
.dsh-mermaid-figure > svg {
  max-width: 100%;
  height: auto;
}
.dsh-mermaid-block[data-state="ready"] > svg,
.dsh-mermaid-figure[data-state="ready"] > svg {
  cursor: zoom-in;
}
.dsh-mermaid-toggle {
  background: none;
  border: 0;
  color: var(--dsw-alias-label-secondary);
  cursor: pointer;
  font-size: 12px;
  line-height: 1.4;
  padding: 2px 4px;
}
.dsh-mermaid-toggle:hover {
  color: var(--dsw-alias-label-primary);
}
.dsh-mermaid-host {
  display: block;
  overflow-x: auto;
  padding: 4px 0 2px;
}
.dsh-mermaid-figure {
  text-align: center;
}
.dsh-mermaid-toolbar {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}
[data-document-markdown] :has(+ .dsh-mermaid-host[data-state="ready"]:not([data-show-source])) {
  display: none !important;
}
.dsh-mermaid-host[data-show-source] .dsh-mermaid-figure {
  display: none;
}
[data-document-markdown] img {
  cursor: zoom-in;
}
.dsh-mermaid-notice {
  border: 1px solid var(--dsw-alias-border-l1);
  border-radius: 6px;
  color: var(--dsw-alias-state-error-primary);
  font-size: 12px;
  line-height: 1.5;
  margin: 4px 0;
  padding: 8px 10px;
  text-align: left;
}
.dsh-mermaid-detail {
  color: var(--dsw-alias-label-secondary);
  font-size: 11px;
  margin: 4px 0 0;
  max-height: 96px;
  overflow: auto;
  white-space: pre-wrap;
}
.dsh-mermaid-overlay {
  align-items: center;
  background: var(--dsw-alias-bg-mask-3);
  display: flex;
  inset: 0;
  justify-content: center;
  position: fixed;
  z-index: 2147483000;
}
.dsh-mermaid-overlay[hidden] {
  display: none;
}
.dsh-mermaid-overlay-stage {
  display: flex;
  overflow: auto;
  padding: 8px 16px 16px;
  touch-action: none;
  user-select: none;
}
/* An auto block margin centres a diagram that fits, yet keeps both edges
   reachable once it overflows; flex centring clips the top/left side. */
.dsh-mermaid-overlay-stage > * {
  flex: none;
  margin: auto;
}
.dsh-mermaid-overlay-stage.is-pannable {
  cursor: grab;
}
.dsh-mermaid-overlay-stage.is-dragging {
  cursor: grabbing;
}
.dsh-mermaid-overlay-panel {
  background: var(--dsw-alias-bg-layer-1);
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: 10px;
  display: flex;
  flex-direction: column;
  max-height: 86vh;
  max-width: 92vw;
  overflow: hidden;
}
.dsh-mermaid-overlay-header {
  display: flex;
  justify-content: flex-end;
  padding: 8px 8px 0;
}
.dsh-mermaid-overlay-image {
  max-height: 80vh;
  max-width: 88vw;
}
.dsh-mermaid-overlay-close {
  background: var(--dsw-alias-bg-layer-2);
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: 999px;
  color: var(--dsw-alias-label-secondary);
  cursor: pointer;
  font-size: 18px;
  height: 28px;
  line-height: 1;
  width: 28px;
}
.dsh-mermaid-overlay-close:hover {
  color: var(--dsw-alias-label-primary);
}
.dsh-mermaid-overlay-hint {
  bottom: 16px;
  color: var(--dsw-alias-label-secondary);
  font-size: 12px;
  left: 50%;
  position: fixed;
  transform: translateX(-50%);
}
.dsh-mermaid-menu {
  background: var(--dsw-alias-bg-overlay);
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: 8px;
  box-shadow: 0 8px 24px var(--dsw-alias-bg-mask-2);
  display: flex;
  flex-direction: column;
  min-width: 150px;
  padding: 4px;
  position: fixed;
  z-index: 2147483001;
}
.dsh-mermaid-menu[hidden] {
  display: none;
}
.dsh-mermaid-menu-item {
  background: none;
  border: 0;
  border-radius: 6px;
  color: var(--dsw-alias-label-primary);
  cursor: pointer;
  font-size: 13px;
  padding: 6px 10px;
  text-align: left;
}
.dsh-mermaid-menu-item:hover {
  background: var(--dsw-alias-interactive-bg-hover);
}
`;

return {
  inject: ['slots', 'locale'],
  apply(ctx) {
    ctx.effect(() => ctx.locale.register(NS, { en: EN, zh: ZH }), 'dsh-mermaid: dictionaries');
    const translate = ctx.locale.bind(NS);
    ui.translate = translate;
    ctx.effect(() => {
      const style = document.createElement('style');
      style.setAttribute('data-dsh-mermaid', '');
      style.textContent = STYLES;
      const parent = document.head ?? document.documentElement;
      parent.appendChild(style);
      return () => style.remove();
    }, 'dsh-mermaid: styles');
    ctx.slots.inject('conversation.chat.markdown.fence', () => {
      const disposers = MERMAID_LANGUAGES.map(language => ctx.slots.register({
        name: 'conversation.chat.markdown.fence',
        key: language,
        id: `dsh-mermaid/fence/${language}`,
        locale: NS,
      }, MermaidFence));
      return () => { for (const dispose of disposers) dispose() };
    });
    ctx.effect(() => {
      let teardown = null;
      const cancel = whenBodyReady(() => {
        const augmenter = createPreviewAugmenter(translate);
        const appearance = new MutationObserver(() => {
          appearanceChanged();
          augmenter.refresh();
        });
        appearance.observe(document.body, { attributes: true, attributeFilter: ['data-ds-dark-theme'] });
        teardown = () => {
          appearance.disconnect();
          augmenter.dispose();
          ui.dispose();
        };
      });
      return () => {
        cancel();
        if (teardown !== null) teardown();
      };
    }, 'dsh-mermaid: preview augmenter');
  },
};
