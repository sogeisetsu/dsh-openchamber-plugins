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

