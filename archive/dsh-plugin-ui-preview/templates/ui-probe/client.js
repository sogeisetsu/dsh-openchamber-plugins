/**
 * UI probe for the preview pipeline. Two independent paths:
 *  1. a fixed corner badge appended to <body> — proves the client bundle
 *     loaded and executed, independent of any slot being mounted;
 *  2. a sidebar rail entry plus a main panel — proves the slot path
 *     (entry -> click -> panel) works in this host.
 * Bump MARKER to prove an edit reaches the page without restarting the host.
 */
window.__ModuleLoader__.load({
  id: '@local/dsh-ui-probe',
  factory(require) {
    const React = require('react');
    const h = React.createElement;
    const MARKER = 'PROBE-V1';
    const PANEL_KEY = 'dsh-ui-probe';

    function RailGlyph() {
      return h('div', {
        style: {
          width: '24px', height: '24px', borderRadius: '6px',
          background: '#c00000', color: '#fff',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          font: '700 13px/1 sans-serif',
        },
      }, 'P');
    }

    function Panel(props) {
      const close = typeof props?.closePanel === 'function' ? props.closePanel : () => {};
      return h('div', { style: { padding: '24px', font: '600 18px/1.4 sans-serif' } }, [
        h('div', { key: 'title' }, 'PROBE-PANEL ' + MARKER),
        h('div', { key: 'hint', style: { marginTop: '12px', fontSize: '14px', opacity: 0.7 } },
          '探针面板：能看到这一段，说明 sidebar.panellist → main 的插槽链路正常。'),
        h('button', { key: 'close', onClick: close, style: { marginTop: '16px' } }, '关闭'),
      ]);
    }

    return {
      inject: ['slots', 'layout'],
      apply(ctx) {
        /* path 1: DOM badge — independent of slots */
        ctx.effect(() => {
          const el = document.createElement('div');
          el.dataset.dshUiProbe = MARKER;
          el.textContent = MARKER;
          Object.assign(el.style, {
            position: 'fixed', right: '16px', bottom: '16px', zIndex: '2147483647',
            padding: '8px 14px', borderRadius: '8px', background: '#c00000',
            color: '#ffffff', font: '700 20px/1.2 sans-serif', pointerEvents: 'none',
          });
          document.body.append(el);
          return () => el.remove();
        }, 'ui-probe badge')

        /* path 2: slot entry + panel */
        ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({
          name: 'sidebar.panellist', id: PANEL_KEY, order: 999,
          label: () => 'PROBE 面板',
        }, RailGlyph))

        ctx.slots.inject('main', () => ctx.slots.register({
          name: 'main', key: PANEL_KEY,
          inject: () => ({ closePanel: () => ctx.layout.selectPanel(null) }),
        }, Panel))
      },
    };
  },
});
