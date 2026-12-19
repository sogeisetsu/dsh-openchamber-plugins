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

