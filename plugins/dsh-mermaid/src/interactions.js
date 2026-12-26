/** Interaction services shared by both surfaces; created on first use. */
const ui = {
  translate: key => EN[key] ?? key,
  overlay: null,
  menu: null,
  ready() {
    if (document.body === null) return false;
    if (this.overlay === null) this.overlay = createPreviewComponent(this.translate);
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
      { label: this.translate('zoom'), run: () => this.zoomSvg(svg) },
      { label: this.translate('saveSvg'), run: () => saveSvg(svg) },
      { label: this.translate('savePng'), run: () => savePng(svg) },
    ]);
  },
};
