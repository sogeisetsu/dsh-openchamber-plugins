/** Interaction services shared by both surfaces; created on first use. */
const ui = {
  translate: key => EN[key] ?? key,
  overlay: null,
  menu: null,
  toast: null,
  toastTimer: null,
  ready() {
    if (document.body === null) return false;
    if (this.menu === null) this.menu = createContextMenu(this.translate);
    if (this.overlay === null) this.overlay = createPreviewComponent(this.translate, this.menu);
    if (this.toast === null) {
      const toast = document.createElement('div');
      toast.className = 'dsh-mermaid-toast';
      toast.setAttribute('role', 'status');
      toast.setAttribute('aria-live', 'polite');
      toast.hidden = true;
      document.body.appendChild(toast);
      this.toast = toast;
    }
    return true;
  },
  dispose() {
    if (this.toastTimer !== null) {
      clearTimeout(this.toastTimer);
      this.toastTimer = null;
    }
    if (this.toast !== null) {
      this.toast.remove();
      this.toast = null;
    }
    if (this.overlay !== null) this.overlay.dispose();
    this.overlay = null;
    if (this.menu !== null) this.menu.dispose();
    this.menu = null;
  },
  /** Show a short-lived status message above the preview surfaces. */
  notice(text, failed = false) {
    if (document.body === null || !this.ready()) return;
    const toast = this.toast;
    if (toast === null) return;
    toast.textContent = text;
    if (failed) toast.setAttribute('data-failed', '');
    else toast.removeAttribute('data-failed');
    toast.hidden = false;
    if (this.toastTimer !== null) clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => {
      toast.hidden = true;
      this.toastTimer = null;
    }, 1800);
  },
  /** Report a failed copy or save without leaving an unhandled rejection. */
  reportFailure(action, error) {
    console.warn(`dsh-mermaid: ${action} failed`, error);
    this.notice(this.translate(action === 'copy' ? 'copyFailed' : 'saveFailed'), true);
  },
  copyDiagram(svg) {
    let blob;
    try {
      blob = diagramPngBlob(svg);
    } catch (error) {
      this.reportFailure('copy', error);
      return;
    }
    copyPngBlob(blob).then(
      () => this.notice(this.translate('copyDone')),
      error => this.reportFailure('copy', error),
    );
  },
  copyImage(image) {
    let blob;
    try {
      blob = imagePngBlob(image);
    } catch (error) {
      this.reportFailure('copy', error);
      return;
    }
    copyPngBlob(blob).then(
      () => this.notice(this.translate('copyDone')),
      error => this.reportFailure('copy', error),
    );
  },
  saveDiagram(svg, format) {
    const task = format === 'svg'
      ? Promise.resolve().then(() => saveSvg(svg))
      : savePng(svg);
    task.catch(error => this.reportFailure('save', error));
  },
  saveImage(image) {
    saveImagePng(image).catch(error => this.reportFailure('save', error));
  },
  /** Open one rendered diagram in the overlay. */
  zoomSvg(svg) {
    if (svg === null || svg === undefined || !this.ready()) return;
    this.overlay.open(createSvgViewer(svg, this.translate));
  },
  /** Open one image URL in the overlay. */
  zoomImage(source, alt) {
    if (source === null || source === undefined || source === '' || !this.ready()) return;
    this.overlay.open(createImageViewer(source, alt, this.translate));
  },
  /** Offer the diagram actions at the pointer. */
  menuFor(event, svg) {
    if (svg === null || svg === undefined || !this.ready()) return;
    this.menu.open(event, [
      { label: this.translate('copyImage'), run: () => this.copyDiagram(svg) },
      { label: this.translate('zoom'), run: () => this.zoomSvg(svg) },
      { label: this.translate('saveSvg'), run: () => this.saveDiagram(svg, 'svg') },
      { label: this.translate('savePng'), run: () => this.saveDiagram(svg, 'png') },
    ]);
  },
  /** Offer the image actions at the pointer before the image is opened. */
  menuForImage(event, image) {
    if (image === null || image === undefined || !this.ready()) return;
    const source = image.currentSrc || image.src || '';
    if (source === '') return;
    this.menu.open(event, [
      { label: this.translate('copyImage'), run: () => this.copyImage(image) },
      { label: this.translate('zoom'), run: () => this.zoomImage(source, image.alt || '') },
      { label: this.translate('saveImage'), run: () => this.saveImage(image) },
    ]);
  },
};
