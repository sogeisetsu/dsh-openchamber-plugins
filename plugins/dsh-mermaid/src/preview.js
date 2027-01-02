/** Whether one element carries a CSS-module class token ending with a suffix. */
function hasClassSuffix(node, suffix) {
  if (node === null || node === undefined) return false;
  const raw = typeof node.getAttribute === 'function' ? node.getAttribute('class') : node.className;
  if (typeof raw !== 'string' || raw === '') return false;
  return raw.split(/\s+/).some(token => token.endsWith(suffix));
}

/** Whether one element sits inside a MarkdownText root rendered by DSH. */
function insideMarkdownRoot(node) {
  for (let current = node.parentNode; current !== null && current !== undefined; current = current.parentNode) {
    if (hasClassSuffix(current, '_markdown')) return true;
  }
  return false;
}

/** Whether one image belongs to a DSH attachment gallery thumbnail. */
function insideAttachmentGallery(image) {
  const frame = image.closest('button[data-variant]');
  if (frame === null) return false;
  const gallery = frame.parentNode;
  return gallery !== null && gallery !== undefined && hasClassSuffix(gallery, '_gallery');
}

/** Whether one image is a ready draft-attachment thumbnail in the composer rail. */
function insideComposerAttachments(image) {
  const button = image.parentNode;
  if (button === null || button === undefined || button.tagName !== 'BUTTON') return false;
  if (!hasClassSuffix(button, '_thumbnail')) return false;
  // Failed or refused uploads turn the thumbnail into a retry or refusal control.
  if (hasClassSuffix(button, '_thumbnailFailed') || hasClassSuffix(button, '_thumbnailRefused')) return false;
  for (let current = button.parentNode; current !== null && current !== undefined; current = current.parentNode) {
    if (hasClassSuffix(current, '_imageItem')) return true;
    if (hasClassSuffix(current, '_rail') && current.getAttribute('role') === 'group') return true;
  }
  return false;
}

/**
 * Resolve a previewable image from an event target, or null.
 *
 * Covers the right-sidebar Markdown preview, images rendered by DSH's
 * MarkdownText in the conversation (where the host otherwise opens its own
 * non-zooming lightbox), message attachment thumbnails, and draft image
 * attachments in the composer rail. Images inside links, the plugin's own
 * overlay, and rendered Mermaid hosts are left alone.
 */
function previewImageFor(target) {
  if (!(target instanceof Element)) return null;
  const image = target.closest('img');
  if (image === null) return null;
  if (image.closest('.dsh-mermaid-overlay') !== null) return null;
  if (image.closest(`[${HOST_ATTRIBUTE}]`) !== null) return null;
  if (image.closest('a') !== null) return null;
  if (image.closest(PREVIEW_SELECTOR) === null
    && !insideMarkdownRoot(image)
    && !insideAttachmentGallery(image)
    && !insideComposerAttachments(image)) return null;
  const source = image.currentSrc || image.src || '';
  if (source === '') return null;
  return { image, source, alt: image.alt || '' };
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
  let draggedImage = null;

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

  /** Forget a completed image drag; every fresh pointer gesture starts here. */
  function resetDraggedImage() {
    draggedImage = null;
  }

  /** Remember an image drag so its trailing synthetic click is ignored. */
  function noteImageDrag(event) {
    const target = event.target;
    draggedImage = target instanceof Element ? target.closest('img') : null;
  }

  /** Open a previewable image (sidebar, conversation Markdown, or attachment). */
  function openImage(event) {
    if (event.defaultPrevented) return;
    const hit = previewImageFor(event.target);
    if (hit === null) return;
    if (hit.image === draggedImage) return;
    if (!ui.ready()) return;
    event.preventDefault();
    event.stopPropagation();
    ui.zoomImage(hit.source, hit.alt);
  }

  /** Offer copy / enlarge / save on a previewable image before it is opened. */
  function imageMenu(event) {
    if (event.defaultPrevented) return;
    const hit = previewImageFor(event.target);
    if (hit === null) return;
    if (!ui.ready()) return;
    event.preventDefault();
    event.stopPropagation();
    ui.menuForImage(event, hit.image);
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
    observed.set(container, { observer });
    sync(container);
  }

  /** Stop watching one preview body and release its pending work. */
  function forget(container) {
    const entry = observed.get(container);
    if (entry === undefined) return;
    entry.observer.disconnect();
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
  document.addEventListener('pointerdown', resetDraggedImage, true);
  document.addEventListener('dragstart', noteImageDrag, true);
  document.addEventListener('click', openImage, true);
  document.addEventListener('contextmenu', imageMenu, true);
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
      document.removeEventListener('pointerdown', resetDraggedImage, true);
      document.removeEventListener('dragstart', noteImageDrag, true);
      document.removeEventListener('click', openImage, true);
      document.removeEventListener('contextmenu', imageMenu, true);
      for (const container of [...observed.keys()]) {
        for (const host of [...container.querySelectorAll(`[${HOST_ATTRIBUTE}]`)]) host.remove();
        forget(container);
      }
      for (const pending of timers.values()) clearTimeout(pending);
      timers.clear();
    },
  };
}
