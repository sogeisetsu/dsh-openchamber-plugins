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
  copyImage: 'Copy image',
  copyDone: 'Image copied to clipboard',
  copyFailed: 'Could not copy the image',
  saveImage: 'Save image as PNG',
  saveFailed: 'Could not save the image',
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
  copyImage: '复制图片',
  copyDone: '已复制图片到剪贴板',
  copyFailed: '复制图片失败',
  saveImage: '保存图片为 PNG',
  saveFailed: '保存图片失败',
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
