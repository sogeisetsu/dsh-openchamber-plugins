    // Capability glyphs for the hover card. Inline because plugins cannot import
    // the Harness icon set; one stroke weight keeps them consistent at 16px.
    function ModalityIcon({ kind }) {
      const common = { viewBox: '0 0 16 16', width: 16, height: 16, 'aria-hidden': true,
        style: { display: 'block', flex: '0 0 auto', fill: 'none', stroke: 'currentColor', strokeWidth: 1.4, strokeLinecap: 'round', strokeLinejoin: 'round' } };
      if (kind === 'image') {
        return h('svg', common,
          h('rect', { x: 2, y: 3.5, width: 12, height: 9, rx: 1.5 }),
          h('circle', { cx: 5.2, cy: 6.4, r: 0.9 }),
          h('path', { d: 'M3 12l3.3-3.2 2.4 2.3 1.9-1.8L14 12.5' }));
      }
      if (kind === 'audio') {
        return h('svg', common,
          h('path', { d: 'M2.5 6.2v3.6M5 4.4v7.2M7.5 6v4M10 3.4v9.2M12.5 6.2v3.6' }));
      }
      if (kind === 'video') {
        return h('svg', common,
          h('rect', { x: 2, y: 4, width: 8, height: 8, rx: 1.5 }),
          h('path', { d: 'M10 7.2l3.5-2v5.6L10 8.8z' }));
      }
      if (kind === 'pdf' || kind === 'file' || !MODALITY_ORDER.includes(kind)) {
        return h('svg', common,
          h('path', { d: 'M4 1.8h5l3 3v9.4H4z' }),
          h('path', { d: 'M9 1.8v3.4h3' }));
      }
      return h('svg', common, h('path', { d: 'M3 4h10M8 4v8M5.5 12h5' }));
    }

    // Small details card anchored to a hovered model row. It stays open while
    // the pointer is on it (or in the bridge toward its row), so the modality
    // glyphs can be hovered for their own tiny labels.
    function ModelInfoCard({ card, t, style, side, onMouseEnter, onMouseLeave }) {
      const [tip, setTip] = React.useState(null);
      const info = card.info;
      const context = formatContextWindow(info.contextWindow);
      const modalities = MODALITY_ORDER.filter(kind => info.inputModalities.includes(kind));
      for (const kind of info.inputModalities) {
        if (!MODALITY_ORDER.includes(kind)) modalities.push(kind);
      }
      const showTip = (event, label) => {
        const rect = event.currentTarget.getBoundingClientRect();
        setTip({
          label,
          left: Math.max(8, Math.min(window.innerWidth - 8, rect.left + rect.width / 2)),
          top: rect.top - 6
        });
      };
      const rows = [];
      if (typeof card.providerName === 'string' && card.providerName !== '') {
        rows.push(h('div', { key: 'provider', className: 'mfp-info-row' },
          h('span', { className: 'mfp-info-label' }, t('provider')),
          h('span', { className: 'mfp-info-value mfp-info-provider-name' }, card.providerName)));
      }
      if (card.reasoning) {
        rows.push(h('div', { key: 'capabilities', className: 'mfp-info-row' },
          h('span', { className: 'mfp-info-label' }, t('capabilities')),
          h('span', { className: 'mfp-info-capability' }, t('capabilityReasoning'))));
      }
      if (context !== '') {
        rows.push(h('div', { key: 'context', className: 'mfp-info-row' },
          h('span', { className: 'mfp-info-label' }, t('contextWindow')),
          h('span', { className: 'mfp-info-value' }, context)));
      }
      if (modalities.length > 0) {
        rows.push(h('div', { key: 'modalities', className: 'mfp-info-row' },
          h('span', { className: 'mfp-info-label' }, t('inputSupport')),
          h('span', { className: 'mfp-info-modalities' }, modalities.map(kind => {
            const label = modalityLabel(kind, t);
            return h('span', {
              key: kind,
              className: 'mfp-modality',
              role: 'img',
              'aria-label': label,
              onMouseEnter: event => showTip(event, label),
              onMouseLeave: () => setTip(null)
            }, h(ModalityIcon, { kind }));
          }))));
      }
      if (rows.length === 0) return null;
      const tipNode = tip === null || createPortal === null
        ? null
        : createPortal(h('div', {
          className: 'mfp-tip',
          style: { left: tip.left, top: tip.top }
        }, tip.label), document.body);
      return h('div', {
        className: 'mfp-info',
        role: 'tooltip',
        'data-menu-material': '',
        'data-side': side,
        style,
        onMouseEnter,
        onMouseLeave
      },
        h('div', { className: 'mfp-info-title', title: card.modelName }, card.modelName),
        rows,
        tipNode);
    }

