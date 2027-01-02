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
/* "Zoom" sits beside "View source": one token lighter in both appearances,
   and dimmed further with no pointer affordance while no diagram is available. */
.dsh-mermaid-zoom {
  color: var(--dsw-alias-label-tertiary);
}
.dsh-mermaid-zoom:hover:not(:disabled) {
  color: var(--dsw-alias-label-secondary);
}
.dsh-mermaid-zoom:disabled,
.dsh-mermaid-zoom:disabled:hover {
  color: var(--dsw-alias-label-caption);
  cursor: default;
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
/* Images sit directly on the dimmed backdrop, without the diagram card's
   surface, border, or padding frame. */
.dsh-mermaid-overlay.is-plain .dsh-mermaid-overlay-panel {
  background: transparent;
  border: 0;
  box-shadow: none;
}
.dsh-mermaid-overlay.is-plain .dsh-mermaid-overlay-stage {
  padding: 0 8px 8px;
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
.dsh-mermaid-toast {
  background: var(--dsw-alias-bg-overlay);
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: 8px;
  bottom: 48px;
  box-shadow: 0 8px 24px var(--dsw-alias-bg-mask-2);
  color: var(--dsw-alias-label-primary);
  font-size: 12px;
  left: 50%;
  padding: 6px 12px;
  pointer-events: none;
  position: fixed;
  transform: translateX(-50%);
  z-index: 2147483002;
}
.dsh-mermaid-toast[hidden] {
  display: none;
}
.dsh-mermaid-toast[data-failed] {
  color: var(--dsw-alias-state-error-primary);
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
