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

