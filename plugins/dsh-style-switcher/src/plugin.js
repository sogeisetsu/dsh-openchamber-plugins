    /* ------------------------------------------------------------------ *
     * Plugin body.                                                         *
     * ------------------------------------------------------------------ */

    const inject = ['slots', 'theme', 'locale', 'layout'];

    function apply(ctx) {
      // Emergency switch: `localStorage.setItem('dsh-style-switcher.safe', '1')`
      // makes the plugin completely inert, so a bad build can be neutralised
      // from the console without touching files.
      try {
        if (window.localStorage.getItem(SAFE_MODE_KEY) === '1') {
          console.warn('style-switcher: safe mode is on, the plugin stays inactive');
          return;
        }
      } catch (_error) {
        // Storage unavailable: carry on.
      }

      ctx.effect(function () {
        return ctx.locale.register(NS, DICTS_V14);
      }, 'style-switcher: panel dictionaries');

      const t = ctx.locale.bind(NS);

      // A HOC layer on the host's blank-home headline slot. Returning the
      // host's own children keeps the official headline for the default look
      // and for the three looks that deliberately have no slogan of their own.
      const SloganHeadline = function (props) {
        const selection = useSelection();
        const scheme = useScheme();
        const locale = ctx.locale.getSnapshot().active;
        const key = SLOGAN_KEYS[styleIdForScheme(selection, scheme)];
        if (typeof key !== 'string' || !Object.prototype.hasOwnProperty.call(EXTRA_SLOGAN_COPY, locale)) {
          return props.children;
        }
        const text = t(key);
        if (text === key) return props.children;
        return h('span', null, text);
      };

      ctx.effect(function () {
        const element = document.createElement('style');
        element.dataset.plugin = SOURCE;
        element.dataset.pluginCss = SOURCE + '/style-switcher.css';
        // @import rules must precede every other rule, so remote font imports
        // come before the panel stylesheet and the local @font-face list.
        element.textContent = REMOTE_FONT_IMPORTS + '\n' + STYLESHEET + '\n' + FONT_CSS;
        document.head.appendChild(element);
        return function () {
          element.remove();
        };
      }, 'style-switcher: stylesheet');

      // One randomised drift path per page load, injected after the stylesheet
      // so its @keyframes of the same name replaces the fixed fallback. A load
      // with no usable randomness keeps the fallback rather than losing the
      // animation.
      ctx.effect(function () {
        return applyNeonPath() || undefined;
      }, 'style-switcher: neon drift path');

      store = createStore(readStoredSelection());
      let disposeLayer = null;
      let fontStyleElement = null;
      /** The one-time cleanup below runs once per page load. */
      let legacyFontsRestored = false;

      /**
       * A family list as a comparable set. The host normalises whatever we write
       * (it re-quotes families and may reorder generic keywords), so comparing
       * raw strings would report a difference after every write and the plugin
       * would mistake its own write for a manual edit. Generic CSS keywords
       * carry no identity, so they never count as a user edit.
       */
      const familySet = function (value) {
        return String(value === undefined || value === null ? '' : value)
          .split(',')
          .map(function (part) { return part.trim().replace(/^["']|["']$/g, '').toLowerCase(); })
          .filter(function (part) { return part !== '' && !isGenericFamily(part); })
          .sort()
          .join('|');
      };

      /**
       * The old versions wrote the look's families into DSH's own font settings.
       * That is the coupling this version removes. The memory key is kept for
       * one load only: if the live value is still exactly what the old version
       * wrote, restore the value it replaced; if the reader has edited Settings
       * since then, leave their choice alone.
       */
      const readLegacyNativeMemory = function () {
        try {
          const raw = window.localStorage.getItem(NATIVE_FONT_KEY);
          if (raw === null || raw === '') return null;
          const parsed = JSON.parse(raw);
          if (parsed === null || typeof parsed !== 'object' || parsed.saved === null || typeof parsed.saved !== 'object') return null;
          const saved = {};
          const written = {};
          for (const role of ['text', 'code', 'terminal']) {
            saved[role] = typeof parsed.saved[role] === 'string' ? parsed.saved[role] : '';
            if (parsed.written !== null && typeof parsed.written === 'object' && typeof parsed.written[role] === 'string') {
              written[role] = parsed.written[role];
            }
          }
          return { saved: saved, written: written };
        } catch (_error) {
          return null;
        }
      };

      const restoreLegacyNativeFonts = function () {
        if (legacyFontsRestored) return;
        const theme = ctx.theme;
        if (theme === null || typeof theme !== 'object') return;
        if (typeof theme.getTheme !== 'function' || typeof theme.setFontFamily !== 'function') return;
        const memory = readLegacyNativeMemory();
        if (memory === null) {
          legacyFontsRestored = true;
          return;
        }
        let current = null;
        try {
          const snapshot = theme.getTheme();
          current = snapshot !== null && typeof snapshot === 'object'
            && snapshot.fontFamilies !== null && typeof snapshot.fontFamilies === 'object'
            ? snapshot.fontFamilies
            : null;
        } catch (error) {
          reportOnce('legacy-font-read', error);
          return;
        }
        if (current === null) return;
        let failed = false;
        for (const role of ['text', 'code', 'terminal']) {
          const written = memory.written[role];
          if (typeof written !== 'string' || written === '') continue;
          if (familySet(current[role]) !== familySet(written)) continue;
          try {
            theme.setFontFamily(role, memory.saved[role] || '');
          } catch (error) {
            failed = true;
            reportOnce('legacy-font-restore', error);
            break;
          }
        }
        legacyFontsRestored = true;
        if (!failed) {
          try {
            window.localStorage.removeItem(NATIVE_FONT_KEY);
          } catch (_error) {
            // Storage may be unavailable; the write itself is already undone.
          }
        }
      };

      /** Read the host's baseline without ever writing it back. */
      const readHostFontFamilies = function () {
        const theme = ctx.theme;
        if (theme === null || typeof theme !== 'object' || typeof theme.getTheme !== 'function') {
          setHostFontFamilies({ text: '', code: '' });
          return;
        }
        try {
          const snapshot = theme.getTheme();
          const families = snapshot !== null && typeof snapshot === 'object'
            && snapshot.fontFamilies !== null && typeof snapshot.fontFamilies === 'object'
            ? snapshot.fontFamilies
            : {};
          setHostFontFamilies(families);
        } catch (error) {
          setHostFontFamilies({ text: '', code: '' });
          reportOnce('host-fonts', error);
        }
      };

      const syncAttribute = function () {
        const selection = store.getSnapshot();
        const activeId = styleIdForScheme(selection, currentScheme());
        if (activeId === 'default') document.documentElement.removeAttribute(STYLE_ATTR);
        else document.documentElement.setAttribute(STYLE_ATTR, activeId);
      };

      // overrideTokens publishes theme/change too, so re-registering on every
      // sync would feed itself. One layer per selection, nothing more.
      let lastLayerKey = null;
      const syncLayer = function () {
        const selection = store.getSnapshot();
        const key = selection.light + '\u0000' + selection.dark + '\u0000' + (selection.same ? '1' : '0');
        if (key === lastLayerKey) return;
        const lightStyle = findStyle(selection.light);
        const darkStyle = selection.same ? lightStyle : findStyle(selection.dark);
        if (lightStyle === null && darkStyle === null) {
          lastLayerKey = key;
          if (disposeLayer !== null) {
            disposeLayer();
            disposeLayer = null;
          }
          return;
        }
        // Re-registering the same source replaces its layer (no flash from
        // dropping the old layer first) and returns the new disposer.
        disposeLayer = ctx.theme.overrideTokens(SOURCE, buildLayerTokens(lightStyle, darkStyle));
        lastLayerKey = key;
      };

      const syncFonts = function () {
        const selection = store.getSnapshot();
        const font = selection.font;
        const scheme = currentScheme();
        const lightLook = findStyle(selection.light);
        const darkLook = selection.same ? lightLook : findStyle(selection.dark);
        const look = scheme === 'dark' ? darkLook : lightLook;
        activeLook = look;
        readHostFontFamilies();

        const ui = resolveSlot('ui', font, look);
        const body = resolveSlot('body', font, look);
        const heading = resolveSlot('heading', font, look);
        const sessionTitle = resolveSlot('sessionTitle', font, look);
        const code = resolveSlot('code', font, look);
        const uiOwned = ui.source === 'custom' || ui.source === 'look';
        const bodyOwned = body.source === 'custom' || body.source === 'look';
        const headingOwned = heading.source === 'custom' || heading.source === 'look';
        const sessionTitleOwned = sessionTitle.source === 'custom' || sessionTitle.source === 'look';
        const codeOwned = code.source === 'custom' || code.source === 'look';
        const prefix = 'html[' + FONTS_ATTR + ']';
        const rules = [];

        // The interface owns the body variable only when the theme itself has a
        // face for it. Otherwise DSH's own setting stays in charge.
        if (uiOwned) rules.push(prefix + ' body{--dsw-font-family:' + ui.stack + '}');

        // The conversation body must be re-stated on the transcript itself:
        // assistant Markdown uses a `font:` shorthand, so an ancestor family
        // alone never reaches it. When only the interface was overridden, reset
        // the transcript to the host's own baseline rather than letting the
        // interface face leak into messages. Target the text containers rather
        // than the whole chat column, so action labels and timestamps stay on
        // the interface face.
        const chatStack = bodyOwned ? body.stack : (uiOwned ? hostStack('body') : null);
        if (chatStack !== null) {
          rules.push(prefix + ' [data-message-bubble]{font-family:' + chatStack + '}');
          rules.push(prefix + ' [data-phase] [class*="_markdown"]{font-family:' + chatStack + '}');
          rules.push(prefix + ' [data-phase] [class*="_markdown"] :is(th,td){font-family:' + chatStack + '}');
        }

        // Body headings are their own slot. If the body was overridden, pin them
        // so the body stack cannot bleed into h1–h4; without a body override they
        // already inherit the interface or look face.
        const headingStack = headingOwned ? heading.stack : (bodyOwned ? hostStack('heading') : null);
        if (headingStack !== null) {
          rules.push(prefix + ' [data-phase] [class*="_markdown"] :is(h1,h2,h3,h4){font-family:' + headingStack + '}');
        }

        // The conversation header's session title is shell chrome, outside
        // [data-chat-flow]. Match the CSS-module local name because the hash
        // prefix changes with every DSH build. The host sets the current crumb
        // itself to font-weight 500, so an explicit title weight has to override
        // that child rather than rely on inheritance from the cluster.
        const titleParts = [];
        if (sessionTitleOwned) titleParts.push('font-family:' + sessionTitle.stack);
        if (font.on && font.sessionTitleWeight > 0) titleParts.push('font-weight:' + font.sessionTitleWeight);
        if (titleParts.length > 0) {
          rules.push(prefix + ' [class*="_titleCluster"]{' + titleParts.join(';') + '}');
        }
        if (font.on && font.sessionTitleWeight > 0) {
          rules.push(prefix + ' [class*="_titleCluster"] [class*="_crumbCurrent"]{font-weight:' + font.sessionTitleWeight + '}');
        }

        // Code has one global token. Writing it on the body covers Markdown
        // code, inline code, tool output and the code-block banner without
        // touching the host's persisted code-font setting.
        if (codeOwned) rules.push(prefix + ' body{--ds-font-family-code:' + code.stack + '}');

        if (font.on) {
          const codeScope = prefix + ' [data-chat-flow] :is(pre,code), ' + prefix + ' [data-phase] [class*="_markdown"] :is(pre,code)';
          // Always state the ligature preference. A ligature-capable family (Fira
          // Code, JetBrains Mono) draws ligatures by default, so "off" has to be
          // written out; omitting the rule leaves the family's own default on and
          // the checkbox looks dead in real code blocks while the inline-styled
          // panel sample still changes.
          // `ligatures === null` means "follow the font": emitting nothing
          // keeps each family's own default (Fira Code ligates, Consolas does not).
          const codeParts = [];
          if (font.ligatures === true) {
            codeParts.push('font-variant-ligatures:common-ligatures');
            codeParts.push('font-feature-settings:"liga" 1,"calt" 1');
          } else if (font.ligatures === false) {
            codeParts.push('font-variant-ligatures:none');
            codeParts.push('font-feature-settings:"liga" 0,"calt" 0');
          }
          if (font.codeWeight > 0) codeParts.push('font-weight:' + font.codeWeight);
          if (codeParts.length > 0) rules.push(codeScope + '{' + codeParts.join(';') + '}');
        }
        if (rules.length > 0) document.documentElement.setAttribute(FONTS_ATTR, 'on');
        else document.documentElement.removeAttribute(FONTS_ATTR);
        if (fontStyleElement !== null) fontStyleElement.textContent = rules.join('\n');
      };

      /*
       * Crash containment. Two guarantees:
       *  - a failure inside one phase never stops the others or escapes to the
       *    host (fail closed, the interface keeps the host's own look);
       *  - a sync storm (a listener re-triggering itself) trips a breaker and
       *    suspends the plugin instead of spinning until the renderer dies.
       */
      const breaker = { windowStart: 0, count: 0, trips: 0, lastTrip: 0, halted: false, cooldownUntil: 0 };
      const reported = {};
      const reportOnce = function (key, error) {
        if (reported[key] === true) return;
        reported[key] = true;
        try {
          console.warn('style-switcher: ' + key + ' failed, this part is skipped', error);
        } catch (_ignored) {
          // Logging must never throw.
        }
      };
      const runPhase = function (key, phase) {
        try {
          phase();
        } catch (error) {
          reportOnce(key, error);
        }
      };

      const suspend = function () {
        if (breaker.halted) return;
        breaker.halted = true;
        try {
          console.warn('style-switcher: sync storm detected, plugin suspended for this page load');
        } catch (_ignored) {
          // Logging must never throw.
        }
        try {
          document.documentElement.removeAttribute(STYLE_ATTR);
          document.documentElement.removeAttribute(FONTS_ATTR);
        } catch (_ignored) {
          // A missing document means nothing to clean.
        }
      };

      const allowSync = function () {
        if (breaker.halted) return false;
        const now = Date.now();
        if (now < breaker.cooldownUntil) return false;
        if (now - breaker.windowStart > 1000) {
          breaker.windowStart = now;
          breaker.count = 0;
        }
        breaker.count += 1;
        if (breaker.count <= 40) return true;
        // Too many syncs in one second: cool down first, and only give up when
        // it keeps happening. A one-off burst (page startup, a theme flip) must
        // not leave the plugin dead for the whole page load.
        breaker.trips = now - breaker.lastTrip < 60000 ? breaker.trips + 1 : 1;
        breaker.lastTrip = now;
        breaker.cooldownUntil = now + 5000;
        breaker.windowStart = now;
        breaker.count = 0;
        try {
          console.warn('style-switcher: sync storm, cooling down 5s (trip ' + breaker.trips + ')');
        } catch (_ignored) {
          // Logging must never throw.
        }
        if (breaker.trips >= 3) suspend();
        return false;
      };

      const sync = function () {
        if (!allowSync()) return;
        runPhase('attribute', syncAttribute);
        runPhase('layer', syncLayer);
        runPhase('fonts', syncFonts);
      };

      // theme/change is emitted synchronously by setFontFamily and by our own
      // overrideTokens registration; scheduling the reaction keeps our writes
      // from re-entering the sync that caused them. Only the scheme-dependent
      // parts run here — the token layer is scheme-agnostic and is handled by
      // syncLayer's own signature check.
      let syncScheduled = false;
      const scheduleSync = function () {
        if (syncScheduled || breaker.halted || Date.now() < breaker.cooldownUntil) return;
        syncScheduled = true;
        queueMicrotask(function () {
          syncScheduled = false;
          if (breaker.halted) return;
          runPhase('attribute', syncAttribute);
          runPhase('fonts', syncFonts);
        });
      };

      applyActive = sync;

      ctx.effect(function () {
        const element = document.createElement('style');
        element.dataset.plugin = SOURCE;
        element.dataset.pluginCss = SOURCE + '/style-switcher-fonts.css';
        document.head.appendChild(element);
        fontStyleElement = element;
        return function () {
          element.remove();
          fontStyleElement = null;
        };
      }, 'style-switcher: font stylesheet');

      ctx.effect(function () {
        // One-time migration from the versions that mirrored look fonts into
        // DSH's own settings. After this the plugin only reads those settings.
        restoreLegacyNativeFonts();
        sync();
        // The attribute names the look of the scheme currently in effect; the
        // layer is scheme-agnostic, so a scheme flip only moves the attribute.
        const off = ctx.on('theme/change', scheduleSync);
        // The open panel mirrors a scheme flip too (the style grid previews each
        // look in the live scheme). This listener only reads the attribute.
        const offScheme = ctx.on('theme/change', function () {
          if (schemeListeners.size === 0) return;
          for (const listener of Array.from(schemeListeners)) {
            try {
              listener();
            } catch (_error) {
              // One broken panel listener must not stop the others.
            }
          }
        });
        return function () {
          off();
          offScheme();
          if (disposeLayer !== null) {
            try {
              disposeLayer();
            } catch (error) {
              reportOnce('dispose', error);
            }
            disposeLayer = null;
          }
          document.documentElement.removeAttribute(STYLE_ATTR);
          document.documentElement.removeAttribute(FONTS_ATTR);
        };
      }, 'style-switcher: active style layer');

      ctx.slots.inject('sidebar.panellist', function () {
        return ctx.slots.register(
          {
            name: 'sidebar.panellist',
            id: PANEL_KEY,
            order: 60,
            label: function () {
              return t('panel.label');
            },
          },
          StyleGlyph
        );
      });

      ctx.slots.inject('main', function () {
        return ctx.slots.register(
          {
            name: 'main',
            key: PANEL_KEY,
            locale: NS,
            inject: function () {
              return {
                closePanel: function () {
                  ctx.layout.selectPanel(null);
                },
              };
            },
          },
          StylePanel
        );
      });

      ctx.slots.inject('conversation.hero.headline', function () {
        return ctx.slots.register(
          {
            name: 'conversation.hero.headline',
            id: 'style-switcher-slogan',
            order: 0,
            locale: NS,
          },
          SloganHeadline
        );
      });
    }
