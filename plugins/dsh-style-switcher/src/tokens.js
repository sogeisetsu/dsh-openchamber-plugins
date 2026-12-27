    /* ------------------------------------------------------------------ *
     * Alias-token expansion. Only values are computed; token names are the *
     * host's own --dsw-alias-* / radius / font / shadow variables.         *
     * ------------------------------------------------------------------ */

    function modeTokens(style, mode) {
      const out = {};
      const put = (name, value) => {
        out[name] = value;
      };

      const bg = mode.bg;
      const surface = mode.surface;
      const surface2 = mode.surface2;
      const surface3 = mode.surface3;
      const ink = mode.ink;
      // The added looks only declare the role colors they care about; the
      // secondary text steps stay a fixed distance from ink toward bg.
      const ink2 = mode.ink2 || mix(ink, bg, 0.18);
      const ink3 = ensureContrast(mode.ink3 || mix(ink, bg, 0.34), surface, ink, mode.dark ? 4.5 : 3);
      const caption = ensureContrast(mode.caption || mix(ink, bg, 0.52), surface, ink, mode.dark ? 4.5 : 2.15);
      const accent = mode.accent;
      const accent2 = mode.accent2 || mode.accent;
      const quote = mode.quote || accent;
      // Status colours also paint 4-6px dots in the sidebar and the approval
      // panel, where contrast alone is not enough: a hue that is too dark to
      // read at that size reads as a grey smudge. Keep them above the 3:1 UI
      // floor by lightening or darkening along their own hue.
      const success = ensureStateContrast(mode.success, surface);
      const warn = ensureStateContrast(mode.warn, surface);
      const error = ensureStateContrast(mode.error, surface);
      const moduleBg = mode.module || mix(bg, ink, 0.05);
      // A code block whose fill matches the page loses both its shape and its
      // hairline border, which is what happened to Open Code's dark look after
      // its canvas moved to the official #161616. Keep a visible step away from
      // the canvas even when a look declares a code fill of its own.
      const declaredCodeBg = mode.codeBg || mix(bg, ink, 0.06);
      const codeBg = contrastOn(declaredCodeBg, bg) < 1.04
        ? mix(bg, ink, mode.dark ? 0.09 : 0.055)
        : declaredCodeBg;
      const declaredInlineCodeBg = mode.inlineCodeBg || mix(bg, ink, 0.09);
      const inlineCode = contrastOn(declaredInlineCodeBg, codeBg) < 1.03
        ? mix(codeBg, ink, 0.06)
        : declaredInlineCodeBg;
      const primary = mode.primaryFill || ink;
      const onPrimary = mode.onPrimary || readableOn(primary);
      // Links are their own role: several looks (Claude, Open Code) keep the
      // interactive blue apart from the brand accent that paints fills.
      const link = mode.link || accent;
      const tooltipBg = mode.tooltipBg || (mode.dark ? mix(bg, ink, 0.24) : mix(ink, '#000000', 0.12));
      const toastBg = mode.dark ? surface3 : mix(ink, '#000000', 0.06);
      // A look may soften its hairline ladder with four ink-alpha strengths
      // for border-l1..l4. The IBM light mode uses a gentler set so controls
      // and row dividers do not draw hard lines on its near-white surfaces.
      const lineWeights = Array.isArray(mode.lines) && mode.lines.length === 4
        && mode.lines.every(function (value) { return typeof value === 'number' && value >= 0 && value <= 1; })
        ? mode.lines
        : [0.06, 0.10, 0.16, 0.22];
      const line1 = alpha(ink, lineWeights[0]);
      const line2 = alpha(ink, lineWeights[1]);
      const line3 = alpha(ink, lineWeights[2]);
      const line4 = alpha(ink, lineWeights[3]);
      // The host paints the selected appearance tile with its static blue-grey
      // outline; a look may name a softer one that suits its own grey ladder.
      if (typeof mode.appearanceSelectedBorder === 'string' && mode.appearanceSelectedBorder !== '') {
        put('--dsw-alias-appearance-selected-border', mode.appearanceSelectedBorder);
      }

      // Surfaces.
      put('--dsw-alias-bg-base', bg);
      // Claude's dark conversation canvas is intentionally a step lighter than
      // its app chrome; keep it a separate token so the sidebar and the pages
      // outside the transcript keep their own depth.
      if (typeof mode.conversationBg === 'string' && mode.conversationBg !== '') {
        put('--dshss-conversation-bg', mode.conversationBg);
      }
      put('--dsw-alias-bg-layer-1', surface);
      put('--dsw-alias-bg-layer-2', surface2);
      put('--dsw-alias-bg-layer-3', surface3);
      put('--dsw-alias-bg-overlay', surface2);
      put('--dsw-alias-bg-module-platform', moduleBg);
      put('--dsw-alias-bg-multi-select', surface3);
      put('--dsw-alias-bg-skeleton', alpha(ink, 0.07));
      put('--dsw-alias-bg-document-preview', mix(bg, ink, 0.05));
      put('--dsw-alias-bg-document-selection', alpha(accent, 0.32));
      // Cards, chips and the composer's raised surfaces. The host derives
      // these from its own neutral ramp; a look has to carry them or the
      // card/menu/selector fills stay cold blue-grey inside a warm palette.
      put('--dsw-alias-card-fill', surface2);
      put('--dsw-alias-card-fill-hover', surface3);
      put('--dsw-alias-border-selected', accent);
      put('--dsw-specific-selector', mix(surface2, accent, 0.08));
      put('--dsw-specific-tip', mix(surface2, accent, 0.06));
      // The composer keeps a neutral fill on purpose: it is the one surface the
      // reader types on, so it follows the look's lightness but not its hue.
      put('--dsw-specific-input-major', mode.dark ? mix(bg, '#ffffff', 0.045) : mix(bg, '#ffffff', 0.88));
      put('--dsw-alias-bg-mask-1', alpha(ink, 0.3));
      put('--dsw-alias-bg-mask-2', alpha(ink, 0.16));
      put('--dsw-alias-bg-mask-3', alpha(ink, 0.62));
      put('--dsw-alias-bg-mask-drop', alpha(surface2, 0.76));
      put('--dsw-alias-bg-mask-photo', 'rgba(0, 0, 0, 0.88)');

      // The sidebar column and the Windows title row share this fill; without
      // an override the host paints them with its near-black neutral, which
      // reads as a black bar next to a tinted palette.
      const sidebarFill = mode.sidebarFill || mix(bg, ink, mode.dark ? 0.06 : 0.035);
      put('--dsw-specific-sidebar-fill', sidebarFill);
      put('--dsw-specific-sidebar-tint', alpha(sidebarFill, 0.5));
      put('--dsw-specific-sidebar-nav-item-active', mix(surface2, accent, 0.18));
      put('--dsw-specific-sidebar-nav-item-active-accent', alpha(accent, 0.22));

      // User message bubbles: the host leaves them on its own neutral, which
      // reads as a grey slab next to a tinted palette. Tie them to the look and
      // give them a visible hairline, since their border is not drawn by the
      // chat component itself.
      put('--dsw-specific-bubble', mix(surface2, accent, 0.12));
      put('--dsw-specific-bubble-highlight', mix(surface3, accent, 0.2));

      // Lines.
      put('--dsw-alias-border-l1', line1);
      put('--dsw-alias-border-l2', line2);
      put('--dsw-alias-border-l3', line3);
      put('--dsw-alias-border-l4', line4);
      put('--dsw-alias-border-l2-darkmode-thin', line1);
      put('--dsw-alias-border-inverted', alpha(ink, 0.05));
      put('--dsw-alias-border-inverted2', alpha(ink, 0.1));

      // Text and icons.
      put('--dsw-alias-label-primary', ink);
      put('--dsw-alias-label-primary-dimmed', mix(ink, bg, 0.16));
      put('--dsw-alias-label-primary-bluish', ink);
      put('--dsw-alias-label-primary-foreground', onPrimary);
      put('--dsw-alias-label-on-color', onPrimary);
      put('--dsw-alias-label-primary-inverted', bg);
      put('--dsw-alias-label-secondary', ink2);
      put('--dsw-alias-label-tertiary', ink3);
      put('--dsw-alias-label-caption', caption);
      put('--dsw-alias-label-dimmed', mix(ink, bg, 0.42));
      put('--dsw-alias-label-document-preview', ink2);
      put('--dsw-alias-label-shimmer', alpha(ink, 0.35));
      put('--dsw-alias-label-deep-diving', accent);
      put('--dsw-alias-label-deep-diving-shimmer', alpha(accent, 0.5));
      put('--dsw-alias-link', link);
      put('--dsw-alias-menu-icon', ink2);
      // Shared by draft and sent quote previews. A look may set an explicit
      // quote role; otherwise it keeps the accent it has always used there.
      put('--dshss-quote-color', quote);

      // Brand and primary actions.
      put('--dsw-alias-brand-primary', primary);
      put('--dsw-alias-brand-primary-invert', primary);
      put('--dsw-alias-brand-text', ink);
      put('--dsw-alias-brand-primary-new-colorprimary-new-color', accent);
      put('--dsw-alias-button-primary-fill', primary);
      put('--dsw-alias-button-primary-hover', mix(primary, ink, 0.16));
      put('--dsw-alias-button-primary-dimmed', mix(primary, bg, 0.36));
      put('--dsw-alias-button-contrast-fill', primary);
      put('--dsw-alias-button-info-fill', accent);
      put('--dsw-alias-button-info-hover', mix(accent, ink, 0.15));
      put('--dsw-alias-button-elevated-fill', surface);
      put('--dsw-alias-button-floating-fill', surface);
      put('--dsw-alias-button-floating-hover', surface3);
      put('--dsw-alias-button-ghost-active-fill', surface3);
      put('--dsw-alias-button-ghost-active-hover', surface2);
      put('--dsw-alias-button-ghost-active-border', mix(ink, bg, 0.55));

      // Interaction tints.
      put('--dsw-alias-interactive-bg-hover', alpha(ink, 0.07));
      put('--dsw-alias-interactive-bg-active', alpha(ink, 0.11));
      put('--dsw-alias-interactive-bg-hover-accent', alpha(accent, 0.16));
      put('--dsw-alias-interactive-bg-hover-danger', alpha(error, 0.12));
      put('--dsw-alias-interactive-bg-hover-solid', surface3);

      // Panels, menus, notices.
      put('--dsw-alias-menu-group-header-fill', alpha(surface2, 0.94));
      put('--dsw-menu-surface-fill', alpha(surface2, mode.dark ? 0.64 : 0.7));
      put('--dsw-specific-menu', alpha(surface2, mode.dark ? 0.64 : 0.7));
      put('--dsw-alias-settings-card-fill', surface2);
      put('--dsw-alias-settings-card-stroke', alpha(ink, 0.12));
      put('--dsw-alias-turn-trigger-bg', surface2);
      put('--dsw-alias-turn-trigger-bg-hover', surface3);
      put('--dsw-alias-tooltip-bg', tooltipBg);
      put('--dsw-alias-tooltip-key-bg', mix(tooltipBg, '#ffffff', 0.18));
      put('--dsw-alias-toast-bg', toastBg);
      put('--dsw-alias-toast-label', mode.dark ? ink : '#ffffff');

      // State colors.
      put('--dsw-alias-state-business-primary', accent);
      put('--dsw-alias-state-business-tertiary', mix(accent, bg, 0.82));
      put('--dsw-alias-state-done-primary', accent2);
      put('--dsw-alias-state-success-primary', success);
      put('--dsw-alias-state-success-secondary', mix(success, ink, 0.28));
      put('--dsw-alias-state-success-tertiary', mix(success, bg, 0.82));
      put('--dsw-alias-state-warn-label', mix(warn, ink, 0.12));
      put('--dsw-alias-state-warn-primary', warn);
      put('--dsw-alias-state-warn-secondary', mix(warn, ink, 0.28));
      put('--dsw-alias-state-warn-tertiary', mix(warn, bg, 0.82));
      put('--dsw-alias-state-error-primary', error);
      put('--dsw-alias-state-error-secondary', mix(error, ink, 0.28));
      put('--dsw-alias-state-idle-primary', mix(ink, bg, 0.6));

      // Code and diffs.
      put('--dsw-alias-markdown-code-block', codeBg);
      put('--dsw-alias-markdown-code-block-banner', mix(codeBg, ink, 0.05));
      put('--dsw-alias-markdown-inline-code', inlineCode);
      put('--dsw-alias-markdown-code-segment-selected', surface);
      put('--dsw-alias-markdown-code-segment-unselected', surface2);
      put('--dsw-alias-markdown-citation', surface2);
      put('--dsw-alias-markdown-placeholder', surface3);
      put('--dsw-alias-markdown-tag', surface3);
      put('--dsw-alias-code-diff-added', alpha(success, 0.14));
      put('--dsw-alias-code-diff-deleted', alpha(error, 0.14));
      put('--dsw-alias-file-diff-added-bg', mix(bg, success, 0.15));
      put('--dsw-alias-file-diff-added-gutter', mix(bg, success, 0.22));
      put('--dsw-alias-file-diff-added-marker', success);
      put('--dsw-alias-file-diff-deleted-bg', mix(bg, error, 0.15));
      put('--dsw-alias-file-diff-deleted-gutter', mix(bg, error, 0.22));
      put('--dsw-alias-file-diff-deleted-marker', error);

      // Syntax highlighting. The host ships a fixed blue/violet/pink Shiki
      // palette, which reads as a foreign block inside a phosphor or newsprint
      // look; derive one from the look's own roles instead. A look may pin the
      // signature colours of its replica (`syntax`), otherwise they come from
      // the palette and are pushed apart so no two tokens render the same hue.
      const syntax = mode.syntax !== null && typeof mode.syntax === 'object' ? mode.syntax : {};
      const syntaxTaken = [];
      const syntaxColor = function (seed, minimum) {
        const value = distinctColor(seed, syntaxTaken, bg, minimum);
        syntaxTaken.push(value);
        return value;
      };
      put('--shiki-background', codeBg);
      put('--shiki-token-keyword', syntaxColor(typeof syntax.keyword === 'string' ? syntax.keyword : accent, 14));
      put('--shiki-token-constant', syntaxColor(typeof syntax.constant === 'string' ? syntax.constant : accent2, 12));
      put('--shiki-token-string', syntaxColor(typeof syntax.string === 'string' ? syntax.string : success, 12));
      put('--shiki-token-function', syntaxColor(typeof syntax.function === 'string' ? syntax.function : link, 12));
      put('--shiki-token-parameter', syntaxColor(typeof syntax.parameter === 'string' ? syntax.parameter : warn, 10));
      put('--shiki-token-string-expression', syntaxColor(typeof syntax.stringExpression === 'string' ? syntax.stringExpression : mix(success, ink, 0.25), 8));
      put('--shiki-token-comment', syntaxColor(typeof syntax.comment === 'string' ? syntax.comment : ink3, 6));
      put('--shiki-token-punctuation', syntaxColor(typeof syntax.punctuation === 'string' ? syntax.punctuation : ink2, 6));
      put('--shiki-token-link', syntaxColor(typeof syntax.link === 'string' ? syntax.link : link, 10));
      // The shell stylesheet pins the block background on `pre` with
      // !important, so --shiki-background alone cannot move it.
      put('--dsl-code-block-background', codeBg);

      // Scrollbars and thumb controls.
      put('--dsw-alias-scrollbar-bg-l1', alpha(ink, 0.2));
      put('--dsw-alias-scrollbar-bg-l2', alpha(ink, 0.28));
      put('--dsw-alias-scrollbar-hover-l1', alpha(ink, 0.34));
      put('--dsw-alias-scrollbar-hover-l2', alpha(ink, 0.44));
      put('--dsw-alias-switch-thumb', mode.dark ? mix(ink, bg, 0.4) : surface);

      // Elevation: the look's own signature (hard offset, glow, soft, none).
      const shadow = style.shadow;
      if (shadow === 'hard') {
        put('--dsw-shadow-lv1', '2px 2px 0 0 ' + alpha(ink, 0.82));
        put('--dsw-shadow-lv1-blur', '2px 2px 0 0 ' + alpha(ink, 0.78));
        put('--dsw-shadow-lv2', '3px 3px 0 0 ' + alpha(ink, 0.86) + ', 0 0 0 1px ' + line3);
        put('--dsw-shadow-lv3', '5px 5px 0 0 ' + alpha(ink, 0.9) + ', 0 0 0 1px ' + line4);
      } else if (shadow === 'glow') {
        put('--dsw-shadow-lv1', '0 0 0 1px ' + alpha(accent, 0.16) + ', 0 0 12px ' + alpha(accent, 0.28));
        put('--dsw-shadow-lv1-blur', '0 0 18px ' + alpha(accent, 0.2));
        put('--dsw-shadow-lv2', '0 0 0 1px ' + alpha(accent, 0.22) + ', 0 0 22px ' + alpha(accent, 0.3));
        put('--dsw-shadow-lv3', '0 0 0 1px ' + alpha(accent, 0.28) + ', 0 0 34px ' + alpha(accent, 0.34) + ', 0 0 64px ' + alpha(accent2, 0.18));
      } else if (shadow === 'soft') {
        put('--dsw-shadow-lv1', '0 1px 2px ' + alpha(ink, 0.06));
        put('--dsw-shadow-lv1-blur', '0 4px 12px ' + alpha(ink, 0.05));
        put('--dsw-shadow-lv2', '0 2px 8px ' + alpha(ink, 0.08) + ', 0 1px 2px ' + alpha(ink, 0.05));
        put('--dsw-shadow-lv3', '0 8px 26px ' + alpha(ink, 0.13) + ', 0 1px 3px ' + alpha(ink, 0.06));
      } else {
        put('--dsw-shadow-lv1', 'none');
        put('--dsw-shadow-lv1-blur', 'none');
        put('--dsw-shadow-lv2', 'none');
        put('--dsw-shadow-lv3', 'none');
      }
      put('--dsw-elevation-stroke-color', line4);

      return out;
    }

    /**
     * The colours a look card paints with, read from the same token map the
     * live override receives. The card must never maintain a second palette.
     */
    function previewPalette(style, scheme) {
      if (style === null || style === undefined) return null;
      const mode = scheme === 'dark' ? style.dark : style.light;
      if (mode === null || typeof mode !== 'object') return null;
      const tokens = modeTokens(style, mode);
      return {
        conversation: tokens['--dshss-conversation-bg'] || tokens['--dsw-alias-bg-base'],
        sidebar: tokens['--dsw-specific-sidebar-fill'],
        ink: tokens['--dsw-alias-label-primary'],
        accent: tokens['--dsw-alias-state-business-primary'],
        accent2: tokens['--dsw-alias-state-done-primary'],
      };
    }
