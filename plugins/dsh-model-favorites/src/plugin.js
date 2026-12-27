    // -------------------------------------------------------------------------
    // Module wiring
    // -------------------------------------------------------------------------
    return {
      inject: ['slots', 'locale'],
      apply(ctx) {
        services.ctx = ctx;
        ctx.effect(() => {
          try {
            const dispose = ctx.locale.register(NS, { en: DICTS.en, zh: DICTS.zh });
            return dispose ?? (() => {});
          } catch (error) {
            try { console.error('[dsh-model-favorites] locale registration failed:', error); } catch { /* ignore */ }
            return () => {};
          }
        }, 'model-favorites: dictionaries');
        try {
          const bound = ctx.locale.bind(NS);
          services.translate = (key, params) => {
            try {
              const text = bound(key, params);
              // A dictionary registered by an earlier module generation may not
              // know a new key; `bind` then answers with the key itself.
              if (typeof text === 'string' && text.length > 0 && text !== key) return text;
              return fallbackTranslate(key);
            } catch { return fallbackTranslate(key); }
          };
        } catch { services.translate = fallbackTranslate; }

        ctx.effect(() => installStyles(), 'model-favorites: styles');

        // Typography follows DSH's text font; Source Han Sans is only the
        // no-user-font default. Re-sync when the theme/body/head changes, since
        // the font setting is written as body CSS variables or a stylesheet.
        let fontRaf = 0;
        let fontObserver = null;
        const scheduleFontSync = () => {
          if (typeof requestAnimationFrame !== 'function') { syncFontFamily(); return; }
          if (fontRaf !== 0) return;
          fontRaf = requestAnimationFrame(() => { fontRaf = 0; syncFontFamily(); });
        };
        try {
          syncFontFamily();
          if (typeof MutationObserver === 'function') {
            fontObserver = new MutationObserver(scheduleFontSync);
            if (document.documentElement !== null) {
              // Do not observe <html style>: syncFontFamily writes there; the
              // style guard would normally stop a loop, but keeping the write
              // target out of the observer is simpler. The font itself is set
              // on body or through a stylesheet.
              fontObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
            }
            if (document.body !== null) {
              fontObserver.observe(document.body, { attributes: true, attributeFilter: ['style', 'class'] });
            }
            if (document.head !== null) {
              fontObserver.observe(document.head, { childList: true, subtree: true, characterData: true });
            }
          }
          if (typeof document.fonts?.addEventListener === 'function') {
            document.fonts.addEventListener('loadingdone', scheduleFontSync);
          }
        } catch { /* the stylesheet's fallback stack still applies */ }
        ctx.effect(() => () => {
          try { fontObserver?.disconnect(); } catch { /* ignore */ }
          try { document.fonts?.removeEventListener('loadingdone', scheduleFontSync); } catch { /* ignore */ }
          if (fontRaf !== 0) {
            try { cancelAnimationFrame(fontRaf); } catch { /* ignore */ }
            fontRaf = 0;
          }
          try { document.documentElement.style.removeProperty('--mfp-font-family'); } catch { /* ignore */ }
        }, 'model-favorites: font family');

        const onStorage = event => {
          if (event.key === null) {
            favorites.reload();
            recent.reload();
            providerOrder.reload();
            effortMemory.reload();
            effortMemoryEnabled.reload();
            collapsedStore.reload();
          } else if (event.key === STORAGE_KEY) favorites.reload();
          else if (event.key === RECENT_STORAGE_KEY) recent.reload();
          else if (event.key === PROVIDER_ORDER_STORAGE_KEY) providerOrder.reload();
          else if (event.key === EFFORT_STORAGE_KEY) effortMemory.reload();
          else if (event.key === EFFORT_MEMORY_ENABLED_KEY) effortMemoryEnabled.reload();
          else if (event.key === SECTION_STORAGE_KEY) collapsedStore.reload();
        };
        try { window.addEventListener('storage', onStorage); } catch { /* no cross-tab sync here */ }
        ctx.effect(() => () => {
          try { window.removeEventListener('storage', onStorage); } catch { /* ignore */ }
        }, 'model-favorites: storage listener');

        // Single seat: registering here shadows the shipped ModelSelect, which is
        // the supported way to own the model rows.
        //
        // The shipped child seats are DECLARED here (not just rendered): a seat
        // registrant owns its children, so other plugins' contributions — inline
        // labels (with the menu-row catalog model.badge fallback covering
        // OpenCode Go 0.7+'s quota multiplier) and the Agent Teams switch — keep rendering
        // through our tree.
        // Every child the shipped occupant declares must be declared here too.
        // `pane` is the one that is easy to miss: an options row opens its own
        // settings pane through `openPane`, and without this keyed child seat the
        // click has nowhere to land (DSH 0.3.0 "智能体协作" / Agent Teams row).
        const seatOptions = {
          name: 'conversation.input.model',
          locale: NS,
          // Single-seat shadowing is priority-ordered: a lower number wins, so
          // -1 makes this registration the occupant instead of the shipped
          // ModelSelect (which registers without a priority).
          priority: -1,
          children: {
            'conversation.input.model.label': { kind: 'single', scope: 'session', inline: true },
            'conversation.input.model.teamIcon': { kind: 'single', scope: 'session', inline: true },
            'conversation.input.model.options': { kind: 'list', scope: 'session' },
            'conversation.input.model.pane': { kind: 'keyed', scope: 'session' }
          },
          inject: () => ({ translate: services.translate })
        };
        // Register the seat only once modelDirectories exists, matching the
        // shipped selector's ctx.inject(['slots', 'modelDirectories']) pattern.
        // If child-seat ownership conflicts, skip this occupant: registering a
        // childless shadow would throw SlotOwnershipError when it renders the
        // options/pane seats and break every contribution those seats carry.
        ctx.inject(['slots', 'modelDirectories'], scope => {
          scope.slots.inject('conversation.input.model', () => {
            try {
              return scope.slots.register(seatOptions, ModelPicker);
            } catch (error) {
              try { console.error('[dsh-model-favorites] seat registration skipped:', error); } catch { /* ignore */ }
              return () => {};
            }
          });
        });

        ctx.slots.inject('settings.general.group.display.item', () => {
          try {
            return ctx.slots.register({
              name: 'settings.general.group.display.item',
              id: 'model-favorites-remember-effort',
              order: 32
            }, EffortMemorySetting);
          } catch (error) {
            try { console.error('[dsh-model-favorites] settings row registration failed:', error); } catch { /* ignore */ }
            return () => {};
          }
        });
      }
    };
  }
});
