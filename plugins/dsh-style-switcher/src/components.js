    /* ------------------------------------------------------------------ *
     * Components.                                                          *
     * ------------------------------------------------------------------ */

    function StyleGlyph(props) {
      const size = props && typeof props.size === 'number' ? props.size : 16;
      return h(
        'svg',
        {
          width: size,
          height: size,
          viewBox: '0 0 16 16',
          fill: 'none',
          'aria-hidden': 'true',
          focusable: 'false',
        },
        h('rect', {
          x: 2.2,
          y: 2.2,
          width: 11.6,
          height: 11.6,
          rx: 3,
          stroke: 'currentColor',
          strokeWidth: 1.5,
        }),
        h('circle', { cx: 6, cy: 6.2, r: 1.4, fill: 'currentColor' }),
        h('circle', { cx: 10, cy: 6.2, r: 1.4, fill: 'currentColor', opacity: 0.55 }),
        h('circle', { cx: 6, cy: 10, r: 1.4, fill: 'currentColor', opacity: 0.55 }),
        h('circle', { cx: 10, cy: 10, r: 1.4, fill: 'currentColor' })
      );
    }

    /**
     * The palette a preview paints with. Previews follow the scheme that is live
     * (or an explicitly requested side in split mode), so the gallery reads as one
     * coherent set instead of a mix of dark and light tiles.
     */
    function paletteOf(style, scheme) {
      if (style === null || style === undefined) return null;
      const side = scheme === 'dark' ? style.dark : style.light;
      if (side !== null && typeof side === 'object') return side;
      return style.preview;
    }

    function StyleCard(props) {
      const style = props.style;
      const active = props.active;
      const t = props.t;
      const preview = paletteOf(style, props.scheme);
      return h(
        'button',
        {
          type: 'button',
          role: 'radio',
          'aria-checked': active,
          'data-active': active ? 'true' : 'false',
          className: 'dshss-card',
          onClick: function () {
            if (typeof props.onPick === 'function') props.onPick(style.id);
          },
        },
        h(
          'span',
          { className: 'dshss-preview', 'aria-hidden': 'true', style: { background: preview.bg } },
          h(
            'span',
            { className: 'dshss-previewRail', style: { background: preview.surface } },
            h('span', { className: 'dshss-bar', style: { background: preview.ink, opacity: 0.9, width: '82%' } }),
            h('span', { className: 'dshss-bar', style: { background: preview.ink, opacity: 0.45, width: '58%' } }),
            h('span', { className: 'dshss-bar', style: { background: preview.accent, width: '36%' } })
          ),
          h(
            'span',
            { className: 'dshss-previewMain' },
            h(
              'span',
              { style: { display: 'flex', gap: '6px' } },
              h('span', { className: 'dshss-swatch', style: { background: preview.accent } }),
              h('span', { className: 'dshss-swatch', style: { background: preview.accent2 || preview.ink } }),
              h('span', { className: 'dshss-swatch', style: { background: preview.ink } })
            ),
            h(
              'span',
              { style: { display: 'flex', flexDirection: 'column', gap: '5px' } },
              h('span', { className: 'dshss-bar', style: { background: preview.ink, opacity: 0.78, width: '70%' } }),
              h('span', { className: 'dshss-bar', style: { background: preview.ink, opacity: 0.34, width: '46%' } })
            )
          )
        ),
        h(
          'span',
          { className: 'dshss-cardBody' },
          h(
            'span',
            { className: 'dshss-cardName' },
            t('style.' + style.id + '.name'),
            active && h('span', { className: 'dshss-active' }, t('panel.active'))
          ),
          h('span', { className: 'dshss-cardDesc' }, t('style.' + style.id + '.desc'))
        )
      );
    }

    function StyleChip(props) {
      const style = props.style;
      const selected = props.selected;
      const t = props.t;
      const label = style === null ? t('panel.defaultOption') : t('style.' + style.id + '.name');
      const dot = style === null ? 'var(--dsw-alias-label-caption)' : paletteOf(style, props.scheme).accent;
      return h(
        'button',
        {
          type: 'button',
          role: 'radio',
          'aria-checked': selected,
          className: 'dshss-chip',
          'data-on': selected ? 'true' : 'false',
          onClick: function () {
            props.onPick();
          },
        },
        h('span', { className: 'dshss-chipDot', style: { background: dot } }),
        h('span', null, label),
        selected && h('span', { className: 'dshss-chipMark', 'aria-hidden': 'true' }, '\u2713')
      );
    }

    function ComboDots(props) {
      const style = props.style;
      const palette = paletteOf(style, props.scheme);
      const colors =
        palette === null
          ? ['var(--dsw-alias-bg-base)', 'var(--dsw-alias-bg-layer-2)', 'var(--dsw-alias-label-caption)']
          : [palette.bg, palette.surface, palette.accent];
      return h(
        'span',
        { className: 'dshss-combo', 'aria-hidden': 'true' },
        colors.map(function (color, index) {
          return h('span', { key: index, className: 'dshss-comboDot', style: { background: color } });
        })
      );
    }

    function SplitPicker(props) {
      const t = props.t;
      const options = [null].concat(STYLES);
      const chips = options.map(function (style) {
        const id = style === null ? 'default' : style.id;
        return h(StyleChip, {
          key: id,
          style: style,
          scheme: props.scheme,
          selected: props.selectedId === id,
          t: t,
          onPick: function () {
            props.onPick(id);
          },
        });
      });
      return h(
        'section',
        { className: 'dshss-splitRow' },
        h(
          'div',
          { className: 'dshss-splitHead' },
          h('span', { className: 'dshss-splitTitle' }, props.title),
          h(ComboDots, { style: findStyle(props.selectedId), scheme: props.scheme })
        ),
        h('div', { className: 'dshss-chips', role: 'radiogroup', 'aria-label': props.title }, chips)
      );
    }

    /* ------------------------------------------------------------------ *
     * Custom-font section. Bundled families are listed as chips, while the  *
     * input plus datalist exposes the fonts the Host found on this machine  *
     * and still accepts a typed family name.                               *
     * ------------------------------------------------------------------ */

    const FONT_LABELS_ZH = {
      'fusion-pixel': '缝合像素 12px',
      'noto-sans-sc': '思源黑体',
      'noto-serif-sc': '思源宋体',
      'atkinson-hyperlegible': 'Atkinson 易读体',
      'wenquanyi-micro-hei': '文泉驿微米黑',
      'sarasa-mono-sc': '更纱黑体等宽 SC',
    };

    let systemFontCache = null;
    let systemFontRequest = null;
    let systemFontCacheAt = 0;

    /**
     * The installed-family list ages out like the Host's own cache (ten
     * minutes) instead of living for the whole session: a family installed
     * after the panel first opened would otherwise stay invisible until the
     * page was reloaded.
     */
    const SYSTEM_FONT_TTL_MS = 10 * 60 * 1000;

    function systemFontsFresh() {
      return systemFontCache !== null && Date.now() - systemFontCacheAt < SYSTEM_FONT_TTL_MS;
    }

    function fontLabel(font) {
      const lang = typeof document !== 'undefined' && document.documentElement !== null
        ? String(document.documentElement.lang || '').toLowerCase()
        : '';
      if (lang.indexOf('zh') === 0 && FONT_LABELS_ZH[font.id] !== undefined) return FONT_LABELS_ZH[font.id];
      return font.family;
    }

    /**
     * Installed font families plus the request state. A look that loads them may
     * simply have none (a fresh request, a platform the Host cannot enumerate),
     * which is not an error: only a failed request reports `error`, so the panel
     * never flashes a failure message while the list is still loading.
     *
     * `code` carries the HTTP status when there was one: "the server said 404"
     * and "the network died" are different problems, and a message that hides
     * the difference cannot be acted on. `retry` clears the cache and re-runs
     * the request so a reader is never stuck on a stale failure.
     */
    function useSystemFonts(enabled) {
      const [state, setState] = React.useState(function () {
        return systemFontsFresh()
          ? { families: systemFontCache, status: 'ready', code: null }
          : { families: [], status: 'idle', code: null };
      });
      const [attempt, setAttempt] = React.useState(0);
      React.useEffect(function () {
        if (!enabled) return undefined;
        if (systemFontsFresh()) {
          setState({ families: systemFontCache, status: 'ready', code: null });
          return undefined;
        }
        let alive = true;
        setState(function (previous) {
          return { families: previous.families, status: 'loading', code: null };
        });
        if (systemFontRequest === null) {
          // Relative on purpose: the bundled font-face URLs resolve the same
          // way, so a Harness mounted under a sub-path keeps both working.
          systemFontRequest = fetch('style-switcher/system-fonts', { credentials: 'same-origin' })
            .then(function (response) {
              if (!response.ok) throw Object.assign(new Error('HTTP ' + response.status), { code: response.status });
              return response.json();
            })
            .then(function (data) {
              systemFontCache = data !== null && typeof data === 'object' && Array.isArray(data.families)
                ? data.families
                : [];
              systemFontCacheAt = Date.now();
              return { families: systemFontCache, status: 'ready', code: null };
            })
            .catch(function (error) {
              // Forgotten on purpose: the next time the panel opens it retries.
              systemFontRequest = null;
              const code = error !== null && typeof error === 'object' && typeof error.code === 'number' ? error.code : null;
              return { families: [], status: 'error', code: code };
            });
        }
        systemFontRequest.then(function (result) {
          if (alive) setState(result);
        });
        return function () {
          alive = false;
        };
      }, [enabled, attempt]);
      return {
        families: state.families,
        status: state.status,
        code: state.code,
        retry: function () {
          systemFontCache = null;
          systemFontCacheAt = 0;
          systemFontRequest = null;
          setState({ families: [], status: 'loading', code: null });
          setAttempt(function (count) { return count + 1; });
        },
      };
    }
