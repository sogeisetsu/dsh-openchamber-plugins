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

      ctx.effect(function () {
        const element = document.createElement('style');
        element.dataset.plugin = SOURCE;
        element.dataset.pluginCss = SOURCE + '/style-switcher.css';
        element.textContent = STYLESHEET + '\n' + FONT_CSS;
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
      /** Native font writes: the values we replaced and the ones we wrote. */
      const nativeFont = { saved: null, written: {}, overridden: {}, pending: {}, lastLive: {} };

      /** Generic CSS keywords: they carry no identity, so they never count as a user edit. */
      const GENERIC_FAMILIES = [
        'serif', 'sans-serif', 'monospace', 'cursive', 'fantasy', 'system-ui',
        'ui-serif', 'ui-sans-serif', 'ui-monospace', 'ui-rounded', 'math', 'emoji',
        '-apple-system', 'blinkmacsystemfont',
      ];

      /**
       * A family list as a comparable set. The host normalises whatever we write
       * (it re-quotes families and may reorder generic keywords), so comparing
       * raw strings would report a difference after every write and the plugin
       * would mistake its own write for a manual edit.
       */
      const familySet = function (value) {
        return String(value === undefined || value === null ? '' : value)
          .split(',')
          .map(function (part) { return part.trim().replace(/^["']|["']$/g, '').toLowerCase(); })
          .filter(function (part) { return part !== '' && GENERIC_FAMILIES.indexOf(part) === -1; })
          .sort()
          .join('|');
      };

      /**
       * True when a stored "original" family is really one of the looks' own
       * stacks. A page reload while a look font is applied captures the value this
       * plugin wrote as if the reader had chosen it; remembering that as the
       * original turns every later release into a no-op ("restore" rewrites the
       * same stack), which is how the interface got stuck on one look's font.
       */
      const looksOwnedStack = function (role, value) {
        if (typeof value !== 'string' || value === '') return false;
        // Compare only within the same role: a look's code stack must never be
        // mistaken for a text baseline (or the reverse) just because it is one of
        // the looks' families. No look declares a terminal font.
        if (role === 'terminal') return false;
        const key = familySet(value);
        return STYLES.some(function (style) {
          if (role === 'code') {
            return typeof style.codeFontFamily === 'string' && familySet(style.codeFontFamily) === key;
          }
          return typeof style.fontFamily === 'string' && familySet(style.fontFamily) === key;
        });
      };

      /**
       * A page reload does not run the plugin's cleanup, so the originals we
       * replaced have to survive in storage; otherwise the next load would
       * capture the family we wrote as if it were the reader's own.
       */
      const readNativeMemory = function () {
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

      const writeNativeMemory = function () {
        try {
          if (nativeFont.saved === null || Object.keys(nativeFont.written).length === 0) {
            window.localStorage.removeItem(NATIVE_FONT_KEY);
            return;
          }
          window.localStorage.setItem(NATIVE_FONT_KEY, JSON.stringify({ saved: nativeFont.saved, written: nativeFont.written }));
        } catch (_error) {
          // Storage may be unavailable; the session still restores on its own.
        }
      };

      const syncAttribute = function () {
        const selection = store.getSnapshot();
        const activeId = selection.same
          ? selection.light
          : currentScheme() === 'dark'
            ? selection.dark
            : selection.light;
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

      /**
       * Mirror the font slots into the host's own font settings for the roles
       * that have one, so "Settings → General" shows the family the panel shows.
       * A role the reader edits there afterwards wins: the plugin notices the
       * value is no longer the one it wrote and stops touching that role.
       */
      let writingNativeFonts = false;
      const applyNativeFonts = function (selection, look) {
        const theme = ctx.theme;
        if (theme === null || typeof theme !== 'object') return;
        if (typeof theme.setFontFamily !== 'function' || typeof theme.getTheme !== 'function') return;
        const snapshot = theme.getTheme();
        const current = snapshot !== null && typeof snapshot === 'object'
          && snapshot.fontFamilies !== null && typeof snapshot.fontFamilies === 'object'
          ? snapshot.fontFamilies
          : null;
        if (current === null) return;
        if (nativeFont.saved === null) {
          const remembered = readNativeMemory();
          if (remembered !== null) {
            nativeFont.saved = remembered.saved;
            nativeFont.written = remembered.written;
          } else {
            nativeFont.saved = {};
            for (const role of ['text', 'code', 'terminal']) {
              nativeFont.saved[role] = typeof current[role] === 'string' ? current[role] : '';
            }
          }
          // Either path can hand us one of our own stacks; fall back to the host
          // default instead of treating it as the reader's original font. Take the
          // role over as well, so the next "no look font here" releases it even
          // when the stored write record was lost with the memory key.
          for (const role of ['text', 'code', 'terminal']) {
            if (!looksOwnedStack(role, nativeFont.saved[role])) continue;
            nativeFont.saved[role] = '';
            if (nativeFont.written[role] === undefined && typeof current[role] === 'string' && current[role] !== '') {
              nativeFont.written[role] = current[role];
            }
          }
        }
        const font = selection.font;
        const desired = {};
        for (const role of ['text', 'code', 'terminal']) {
          const stack = font.on ? fontStack(NATIVE_SLOT_OF[role], font.slots[NATIVE_SLOT_OF[role]]) : null;
          if (stack !== null) {
            desired[role] = stack;
            continue;
          }
          if (look !== null && look !== undefined) {
            const lookStack = role === 'text' ? look.fontFamily : role === 'code' ? look.codeFontFamily : undefined;
            if (typeof lookStack === 'string' && lookStack !== '') {
              desired[role] = lookStack;
              continue;
            }
          }
          desired[role] = null;
        }
        const live = {};
        for (const role of ['text', 'code', 'terminal']) live[role] = typeof current[role] === 'string' ? current[role] : '';
        let dirty = false;
        for (const role of ['text', 'code', 'terminal']) {
          if (nativeFont.overridden[role] === true) continue;
          const written = nativeFont.written[role];
          const previousLive = nativeFont.lastLive[role];
          const settling = (nativeFont.pending[role] || 0) > Date.now() - 2500;
          const stack = desired[role];
          // While the plugin does not manage a role, whatever the host shows is
          // the reader's own choice: adopt it as the baseline a later release
          // returns to, unless it is one of our own look stacks.
          if (
            written === undefined
            && previousLive !== undefined
            && familySet(live[role]) !== familySet(previousLive)
            && !looksOwnedStack(role, live[role])
          ) {
            nativeFont.saved[role] = live[role];
          }
          // A new pick supersedes a write that is still landing. Comparing the
          // target with what we last wrote separates "the reader changed the
          // selection" from "our own write has not shown up yet", which the
          // settling window alone cannot do — on its own it swallowed a style
          // switch made within 2.5 s of the previous write, so the previous
          // look's font stayed in place until a second round trip.
          const targetKey = stack === null ? null : familySet(stack);
          const writtenKey = written === undefined ? null : familySet(written);
          const changing = targetKey !== writtenKey;
          if (settling && !changing) continue;
          // Only a role whose live value actually moved away from what we last
          // observed was edited outside the panel. Without the `lastLive` guard a
          // write that simply had not landed yet looked like a manual edit, which
          // froze that role: no later style switch could touch it.
          if (
            !settling
            && written !== undefined
            && previousLive !== undefined
            && familySet(live[role]) !== familySet(written)
            && familySet(live[role]) !== familySet(previousLive)
            && familySet(live[role]) !== familySet(desired[role] === null ? '' : desired[role])
          ) {
            // Someone changed this role outside the panel; keep their choice.
            nativeFont.overridden[role] = true;
            continue;
          }
          if (stack === null) {
            if (written === undefined) continue;
            theme.setFontFamily(role, nativeFont.saved[role] || '');
            nativeFont.pending[role] = Date.now();
            delete nativeFont.written[role];
            dirty = true;
            continue;
          }
          if (familySet(live[role]) === familySet(stack)) {
            if (written !== stack) {
              nativeFont.written[role] = stack;
              dirty = true;
            }
            continue;
          }
          nativeFont.pending[role] = Date.now();
          theme.setFontFamily(role, stack);
          nativeFont.written[role] = stack;
          dirty = true;
        }
        // What the host showed this pass: the next pass can tell "our write has
        // not landed yet" (value unchanged) from "the reader edited Settings"
        // (value moved), instead of treating both as an outside edit and freezing
        // the role for every later style switch.
        for (const role of ['text', 'code', 'terminal']) nativeFont.lastLive[role] = live[role];
        if (dirty) writeNativeMemory();
        // Publish the baseline after the write pass, so a "follow" pick resolves
        // against the host's own value rather than against the family we just
        // wrote into that role.
        for (const role of ['text', 'code', 'terminal']) {
          const saved = nativeFont.saved === null ? undefined : nativeFont.saved[role];
          nativeBaseline[role] = nativeFont.overridden[role] === true || typeof saved !== 'string'
            ? live[role]
            : saved;
        }
      };

      /**
       * setFontFamily publishes theme/change synchronously, so a re-entrant call
       * would read the old value, write again, and loop until the renderer died.
       */
      const syncNativeFonts = function (selection, look) {
        if (writingNativeFonts) return;
        writingNativeFonts = true;
        try {
          applyNativeFonts(selection, look);
        } finally {
          writingNativeFonts = false;
        }
      };

      const syncFonts = function () {
        const selection = store.getSnapshot();
        const font = selection.font;
        const scheme = currentScheme();
        const lightLook = findStyle(selection.light);
        const darkLook = selection.same ? lightLook : findStyle(selection.dark);
        const look = scheme === 'dark' ? darkLook : lightLook;
        // A scheme flip resolves to a different look when light and dark carry
        // separate picks. That is a look switch without a panel click, so drop the
        // same latches a click would: otherwise a stale manual-edit latch keeps the
        // previous look's font on the side that just became active.
        if (activeLook !== look) resetNativeOverrides();
        activeLook = look;
        if (font.on) document.documentElement.setAttribute(FONTS_ATTR, 'on');
        else document.documentElement.removeAttribute(FONTS_ATTR);
        const scope = 'html[' + FONTS_ATTR + '] [data-phase]:not([data-phase="plain"]):not([contenteditable])';
        const rules = [];
        if (font.on) {
          const bodyStack = fontStack('body', font.slots.body);
          if (bodyStack !== null) rules.push(scope + '{font-family:' + bodyStack + '}');
          const headingStack = fontStack('heading', font.slots.heading);
          if (headingStack !== null) {
            rules.push(scope + ' :is(h1,h2,h3,h4){font-family:' + headingStack + '}');
            // The conversation header's session title is shell chrome, outside
            // [data-phase]. DSH renders it as `.titleRow > .titleCluster >
            // .crumbs` in @deepseek-ai/dsh-client-ui-conversation, and every
            // class carries a per-build hash prefix, so the CSS-module local
            // name is the only stable part to match.
            rules.push('html[' + FONTS_ATTR + '] [class*="_titleCluster"]{font-family:' + headingStack + '}');
          }
          const codeStack = fontStack('code', font.slots.code);
          if (codeStack !== null) rules.push(scope + ' :is(pre,code){font-family:' + codeStack + '}');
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
          if (codeParts.length > 0) rules.push(scope + ' :is(pre,code){' + codeParts.join(';') + '}');
        }
        if (fontStyleElement !== null) fontStyleElement.textContent = rules.join('\n');
        syncNativeFonts(selection, look);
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
        try {
          syncAttribute();
        } catch (error) {
          reportOnce('attribute', error);
        }
        try {
          syncLayer();
        } catch (error) {
          reportOnce('layer', error);
        }
        try {
          syncFonts();
        } catch (error) {
          reportOnce('fonts', error);
        }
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
          try {
            syncAttribute();
          } catch (error) {
            reportOnce('attribute', error);
          }
          try {
            syncFonts();
          } catch (error) {
            reportOnce('fonts', error);
          }
        });
      };

      applyActive = sync;
      resetNativeOverrides = function () {
        nativeFont.overridden = {};
        nativeFont.pending = {};
      };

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
          if (nativeFont.saved !== null) {
            // Restore only the roles whose live value is still the one we wrote.
            // A role the reader edited in Settings after us keeps their choice,
            // so uninstalling never overwrites a later manual change.
            let liveFamilies = null;
            try {
              const snapshot = ctx.theme.getTheme();
              liveFamilies = snapshot !== null && typeof snapshot === 'object'
                && snapshot.fontFamilies !== null && typeof snapshot.fontFamilies === 'object'
                ? snapshot.fontFamilies
                : null;
            } catch (_error) {
              liveFamilies = null;
            }
            for (const role of ['text', 'code', 'terminal']) {
              const written = nativeFont.written[role];
              if (written === undefined) continue;
              if (
                liveFamilies !== null
                && typeof liveFamilies[role] === 'string'
                && familySet(liveFamilies[role]) !== familySet(written)
              ) {
                continue;
              }
              try {
                ctx.theme.setFontFamily(role, nativeFont.saved[role] || '');
              } catch (error) {
                reportOnce('restore', error);
              }
            }
            try {
              window.localStorage.removeItem(NATIVE_FONT_KEY);
            } catch (_error) {
              // Nothing to clean up when storage is unavailable.
            }
          }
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
    }
