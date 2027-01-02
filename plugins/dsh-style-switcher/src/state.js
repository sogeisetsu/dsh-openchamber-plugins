    /* ------------------------------------------------------------------ *
     * Selection state. Persisted per browser, applied through the theme    *
     * service's override layer so it composes with the host palette.      *
     * ------------------------------------------------------------------ */

    let store = null;
    let applyActive = function () {};
    /** The look in effect, for the panel's labels. */
    let activeLook = null;

    const DEFAULT_SELECTION = Object.freeze({ same: true, light: 'default', dark: 'default', font: DEFAULT_FONT });

    function normalizeStyleId(value) {
      return value === 'default' || STYLES.some((style) => style.id === value) ? value : 'default';
    }

    function normalizeSelection(value) {
      const source = value !== null && typeof value === 'object' ? value : {};
      const same = source.same !== false;
      const light = normalizeStyleId(source.light);
      const dark = normalizeStyleId(source.dark);
      const font = normalizeFont(source.font);
      if (same) {
        const unified = light === 'default' ? dark : light;
        return { same: true, light: unified, dark: unified, font: font };
      }
      return { same: false, light: light, dark: dark, font: font };
    }

    function readStoredSelection() {
      try {
        const raw = window.localStorage.getItem(STORAGE_KEY);
        if (raw === null || raw === '') return normalizeSelection(DEFAULT_SELECTION);
        // v1 stored a bare style id; v2-v6 store {v, same, light, dark[, font]}.
        if (raw === 'default' || STYLES.some((style) => style.id === raw)) {
          return normalizeSelection({ same: true, light: raw, dark: raw });
        }
        const parsed = JSON.parse(raw);
        const version = parsed !== null && typeof parsed === 'object' ? parsed.v : undefined;
        if (version === 2 || version === 3 || version === 4 || version === 5 || version === 6) {
          if (version < 5) {
            // v4 and older wrote `ligatures: false` for "never touched"; read it
            // as "follow the font" so an upgrade does not silently turn code
            // ligatures off for someone who never opened the checkbox.
            const legacyFont = parsed.font !== null && typeof parsed.font === 'object' ? parsed.font : null;
            return normalizeSelection({ same: parsed.same, light: parsed.light, dark: parsed.dark, font: legacyFont === null ? parsed.font : Object.assign({}, legacyFont, { ligatures: null }) });
          }
          return normalizeSelection(parsed);
        }
      } catch (_error) {
        // Unreadable storage or malformed JSON: fall back to the default look.
      }
      return normalizeSelection(DEFAULT_SELECTION);
    }

    function currentScheme() {
      return typeof document !== 'undefined' && document.body !== null && document.body.hasAttribute('data-ds-dark-theme')
        ? 'dark'
        : 'light';
    }

    /** The look in effect: a unified pick, or the pick for the live scheme. */
    function styleIdForScheme(selection, scheme) {
      if (selection.same) return selection.light;
      return scheme === 'dark' ? selection.dark : selection.light;
    }

    function createStore(initial) {
      let state = normalizeSelection(initial);
      const listeners = new Set();
      const commit = (next) => {
        state = next;
        try {
          window.localStorage.setItem(
            STORAGE_KEY,
            JSON.stringify({ v: 6, same: state.same, light: state.light, dark: state.dark, font: state.font })
          );
        } catch (_error) {
          // Storage can be unavailable in restricted contexts; the session keeps working.
        }
        for (const listener of Array.from(listeners)) {
          try {
            listener();
          } catch (_error) {
            // A broken subscriber must not stop the others.
          }
        }
      };
      return {
        getSnapshot: function () {
          return state;
        },
        subscribe: function (listener) {
          listeners.add(listener);
          return function () {
            listeners.delete(listener);
          };
        },
        setSame: function (nextSame) {
          if (state.same === nextSame) return;
          if (nextSame) {
            // Adopt the style currently in effect so checking the box does not jump.
            const picked = currentScheme() === 'dark' ? state.dark : state.light;
            commit({ same: true, light: picked, dark: picked, font: state.font });
            return;
          }
          commit({ same: false, light: state.light, dark: state.dark, font: state.font });
        },
        setLight: function (id) {
          const next = normalizeStyleId(id);
          if (next === state.light) return;
          commit({ same: state.same, light: next, dark: state.same ? next : state.dark, font: state.font });
        },
        setDark: function (id) {
          const next = normalizeStyleId(id);
          if (next === state.dark) return;
          commit({ same: state.same, light: state.same ? next : state.light, dark: next, font: state.font });
        },
        selectBoth: function (id) {
          const next = normalizeStyleId(id);
          if (state.light === next && state.dark === next) return;
          commit({ same: true, light: next, dark: next, font: state.font });
        },
        setFontOn: function (nextOn) {
          const on = nextOn === true;
          if (state.font.on === on) return;
          commit({
            same: state.same,
            light: state.light,
            dark: state.dark,
            font: normalizeFont(Object.assign({}, state.font, { on: on })),
          });
        },
        setFontPick: function (slot, kind, value) {
          if (FONT_SLOTS.indexOf(slot) === -1) return;
          if (kind !== 'latin' && kind !== 'cjk') return;
          const next = fontValueOf(value);
          if (state.font.slots[slot][kind] === next) return;
          const font = normalizeFont(state.font);
          font.slots[slot][kind] = next;
          commit({ same: state.same, light: state.light, dark: state.dark, font: normalizeFont(font) });
        },
        setFontLigatures: function (nextValue) {
          const ligatures = nextValue === true ? true : nextValue === false ? false : null;
          if (state.font.ligatures === ligatures) return;
          commit({ same: state.same, light: state.light, dark: state.dark, font: normalizeFont(Object.assign({}, state.font, { ligatures: ligatures })) });
        },
        setFontCodeWeight: function (nextValue) {
          const weight = normalizeWeight(nextValue);
          if (state.font.codeWeight === weight) return;
          commit({ same: state.same, light: state.light, dark: state.dark, font: normalizeFont(Object.assign({}, state.font, { codeWeight: weight })) });
        },
        setFontSessionTitleWeight: function (nextValue) {
          const weight = normalizeWeight(nextValue);
          if (state.font.sessionTitleWeight === weight) return;
          commit({ same: state.same, light: state.light, dark: state.dark, font: normalizeFont(Object.assign({}, state.font, { sessionTitleWeight: weight })) });
        },
        reset: function () {
          if (state.same && state.light === 'default' && state.dark === 'default' && fontIsDefault(state.font)) return;
          commit({ same: true, light: 'default', dark: 'default', font: DEFAULT_FONT });
        },
        resetFonts: function () {
          if (fontIsDefault(state.font)) return;
          commit({ same: state.same, light: state.light, dark: state.dark, font: DEFAULT_FONT });
        },
      };
    }

    /** Picking a look is an explicit instruction: apply it immediately. */
    function selectBoth(id) {
      if (store === null) return;
      store.selectBoth(id);
      applyActive();
    }

    function selectLight(id) {
      if (store === null) return;
      store.setLight(id);
      applyActive();
    }

    function selectDark(id) {
      if (store === null) return;
      store.setDark(id);
      applyActive();
    }

    function toggleSame(nextSame) {
      if (store === null) return;
      store.setSame(nextSame);
      applyActive();
    }

    function resetStyles() {
      if (store === null) return;
      store.reset();
      applyActive();
    }

    /** Clear the font section only; the look keeps its own fonts again. */
    function resetFonts() {
      if (store === null) return;
      store.resetFonts();
      applyActive();
    }

    function toggleFonts(nextOn) {
      if (store === null) return;
      store.setFontOn(nextOn);
      applyActive();
    }

    function pickFontSlot(slot, kind, value) {
      if (store === null) return;
      store.setFontPick(slot, kind, value);
      if (slot === 'code' && kind === 'latin') {
        // A family without ligature support cannot honour a ticked box; clear it
        // rather than leave a setting that silently does nothing.
        const font = store.getSnapshot().font;
        if (font.ligatures && ligatureSupport(font, activeLook) === false) store.setFontLigatures(false);
      }
      applyActive();
    }

    function setFontLigatures(nextValue) {
      if (store === null) return;
      store.setFontLigatures(nextValue);
      applyActive();
    }

    function setFontCodeWeight(nextValue) {
      if (store === null) return;
      store.setFontCodeWeight(nextValue);
      applyActive();
    }

    function setFontSessionTitleWeight(nextValue) {
      if (store === null) return;
      store.setFontSessionTitleWeight(nextValue);
      applyActive();
    }

    function useSelection() {
      const [value, setValue] = React.useState(function () {
        return store === null ? DEFAULT_SELECTION : store.getSnapshot();
      });
      React.useEffect(function () {
        if (store === null) return undefined;
        return store.subscribe(function () {
          setValue(store.getSnapshot());
        });
      }, []);
      return value;
    }

    /** Panel-side listeners for host scheme flips; read-only, never writes. */
    const schemeListeners = new Set();

    /**
     * The host's current scheme, re-rendering the panel when it flips. The style
     * grid previews each look in the scheme that is actually on screen, so the
     * gallery must follow a light/dark switch without reopening the panel.
     */
    function useScheme() {
      const [scheme, setScheme] = React.useState(currentScheme());
      React.useEffect(function () {
        const listener = function () {
          const next = currentScheme();
          setScheme(function (previous) {
            return previous === next ? previous : next;
          });
        };
        schemeListeners.add(listener);
        listener();
        return function () {
          schemeListeners.delete(listener);
        };
      }, []);
      return scheme;
    }
