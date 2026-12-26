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
  const onScroll = event => {
    const target = event.target;
    // The preview stage scrolls on wheel zoom and drag pan; those belong to
    // the open preview and must not dismiss its own context menu.
    if (target instanceof Element && target.closest('.dsh-mermaid-overlay-stage') !== null) return;
    close();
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
      document.addEventListener('pointerdown', onPointerDown, true);
      document.addEventListener('keydown', onKey, true);
      window.addEventListener('resize', close);
      window.addEventListener('scroll', onScroll, true);
      dismiss = () => {
        document.removeEventListener('pointerdown', onPointerDown, true);
        document.removeEventListener('keydown', onKey, true);
        window.removeEventListener('resize', close);
        window.removeEventListener('scroll', onScroll, true);
      };
    },
    close,
    dispose() {
      close();
      root.remove();
    },
  };
}
