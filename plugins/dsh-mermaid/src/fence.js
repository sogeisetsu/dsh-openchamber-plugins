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

