/**
 * dsh-model-favorites — OpenChamber-style model picker for the DSH composer.
 *
 * DSH's composer model seat (`conversation.input.model`) is a *single* slot: a
 * dynamic registration shadows the shipped `ModelSelect` (the renderer assigns
 * dynamic entries a lower priority, which makes them the winner). That is the
 * only supported way to put an independent, clickable star on every model row,
 * because the shipped list has no per-row extension point.
 *
 * Two child seats are rendered by this component exactly as the shipped one
 * does, so existing contributions keep working:
 *   - `conversation.input.model.label` (inline, single) — e.g. dsh-opencode-go's
 *     quota multiplier inside each row and the trigger caption;
 *   - `conversation.input.model.options` (list) — e.g. the Agent Teams switch.
 *
 * Data and writes ride the same per-session `ctx.modelDirectories` controller
 * the shipped selector and the `/model` popup share, so the three entries stay
 * in sync. Favorites are stored in the browser profile's localStorage as
 * `{ provider, model }` pairs only — no keys, URLs, or credentials.
 */

window.__ModuleLoader__.load({
  id: 'dsh-model-favorites',
  factory(require) {
    const React = require('react');
    const h = React.createElement;
    let createPortal = null;
    try {
      const dom = require('react-dom');
      if (typeof dom?.createPortal === 'function') createPortal = dom.createPortal;
    } catch { /* inline fallback keeps the picker usable without react-dom */ }

    const NS = 'modelFavorites';
    const STORAGE_KEY = 'dsh.model-favorites.v1';
    const MAX_FAVORITES = 64;
    const CSS_ID = 'dsh-model-favorites/picker.css';

    // -------------------------------------------------------------------------
    // Locale
    // -------------------------------------------------------------------------
    const DICTS = {
      en: {
        triggerLoading: 'Loading models…',
        triggerFallback: 'Model',
        selectAria: 'Select model',
        menuAria: 'Select model',
        searchPlaceholder: 'Search models…',
        searchClear: 'Clear search',
        favorites: 'Favorites',
        recent: 'Recently used',
        effort: 'Reasoning effort',
        effortDefault: 'Provider default',
        effortBack: 'Back to models',
        loading: 'Loading models…',
        loadFailed: 'Could not load models',
        retry: 'Retry',
        empty: 'No models available',
        emptySearch: 'No matching models',
        unavailable: 'Model selection is unavailable for this session',
        favorite: 'Add to favorites',
        unfavorite: 'Remove from favorites',
        missing: 'not in this provider catalog',
        selectFailed: 'Could not switch model: {message}',
        saveFailed: 'Could not save favorites.'
      },
      zh: {
        triggerLoading: '正在加载模型…',
        triggerFallback: '模型',
        selectAria: '选择模型',
        menuAria: '选择模型',
        searchPlaceholder: '搜索模型…',
        searchClear: '清除搜索',
        favorites: '收藏',
        recent: '最近使用',
        effort: '推理等级',
        effortDefault: '跟随模型默认',
        effortBack: '返回模型列表',
        loading: '正在加载模型…',
        loadFailed: '模型列表加载失败',
        retry: '重试',
        empty: '没有可用模型',
        emptySearch: '没有匹配的模型',
        unavailable: '当前会话无法选择模型',
        favorite: '收藏此模型',
        unfavorite: '取消收藏此模型',
        missing: '不在当前 provider 目录中',
        selectFailed: '切换模型失败：{message}',
        saveFailed: '收藏保存失败。'
      }
    };
    const fallbackTranslate = key => DICTS.en[key] ?? key;
    const services = { translate: fallbackTranslate, ctx: null };

    // -------------------------------------------------------------------------
    // Favorites store (localStorage, JSON array of {provider, model})
    // -------------------------------------------------------------------------
    function readRaw(key) {
      try { return typeof localStorage === 'undefined' ? null : localStorage.getItem(key || STORAGE_KEY); }
      catch { return null; }
    }

    function parse(raw) {
      if (!raw) return [];
      try {
        const value = JSON.parse(raw);
        if (!Array.isArray(value)) return [];
        const seen = new Set();
        const out = [];
        for (const item of value) {
          if (!item || typeof item.provider !== 'string' || typeof item.model !== 'string') continue;
          if (item.provider === '' || item.model === '') continue;
          const key = `${item.provider}\u0000${item.model}`;
          if (seen.has(key)) continue;
          seen.add(key);
          out.push({ provider: item.provider, model: item.model });
          if (out.length >= MAX_FAVORITES) break;
        }
        return out;
      } catch { return []; }
    }

    let snapshot = parse(readRaw());
    const listeners = new Set();
    const notify = () => { for (const fn of listeners) { try { fn(); } catch { /* ignore */ } } };
    const sameList = (a, b) => a.length === b.length
      && a.every((f, i) => f.provider === b[i].provider && f.model === b[i].model);

    const favorites = {
      subscribe(listener) {
        listeners.add(listener);
        return () => { listeners.delete(listener); };
      },
      getSnapshot() { return snapshot; },
      has(provider, model) {
        return snapshot.some(f => f.provider === provider && f.model === model);
      },
      toggle(provider, model) {
        const exists = this.has(provider, model);
        snapshot = exists
          ? snapshot.filter(f => !(f.provider === provider && f.model === model))
          : [{ provider, model }, ...snapshot].slice(0, MAX_FAVORITES);
        try { if (typeof localStorage !== 'undefined') localStorage.setItem(STORAGE_KEY, JSON.stringify(snapshot)); }
        catch { /* in-memory for this page; the UI stays consistent */ }
        notify();
      },
      reload() {
        const next = parse(readRaw());
        if (sameList(next, snapshot)) return;
        snapshot = next;
        notify();
      }
    };

    // -------------------------------------------------------------------------
    // Collapsed sections (localStorage, map of section key → collapsed)
    // -------------------------------------------------------------------------
    const SECTION_STORAGE_KEY = 'dsh.model-favorites.collapsed-sections.v1';

    function parseCollapsed(raw) {
      if (!raw) return {};
      try {
        const value = JSON.parse(raw);
        if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
        const out = {};
        for (const [key, entry] of Object.entries(value)) {
          if (typeof entry === 'boolean') out[key] = entry;
        }
        return out;
      } catch { return {}; }
    }

    let collapsedSnapshot = parseCollapsed(readRaw(SECTION_STORAGE_KEY));
    const collapsedListeners = new Set();
    const collapsedStore = {
      subscribe(listener) {
        collapsedListeners.add(listener);
        return () => { collapsedListeners.delete(listener); };
      },
      getSnapshot() { return collapsedSnapshot; },
      toggle(key) {
        collapsedSnapshot = { ...collapsedSnapshot, [key]: !collapsedSnapshot[key] };
        try { if (typeof localStorage !== 'undefined') localStorage.setItem(SECTION_STORAGE_KEY, JSON.stringify(collapsedSnapshot)); }
        catch { /* in-memory for this page; the UI stays consistent */ }
        for (const fn of collapsedListeners) { try { fn(); } catch { /* ignore */ } }
      },
      reload() {
        const next = parseCollapsed(readRaw(SECTION_STORAGE_KEY));
        if (JSON.stringify(next) === JSON.stringify(collapsedSnapshot)) return;
        collapsedSnapshot = next;
        for (const fn of collapsedListeners) { try { fn(); } catch { /* ignore */ } }
      }
    };

    // -------------------------------------------------------------------------
    // Model directory access (resolved lazily: the service may mount after us)
    // -------------------------------------------------------------------------
    const EMPTY_STATE = {
      current: null, routable: null, groups: [], failures: [], status: 'idle', pending: null, error: null
    };
    const emptyStore = {
      subscribe() { return () => {}; },
      getSnapshot() { return EMPTY_STATE; }
    };

    function directoryOf(sessionId) {
      if (sessionId === undefined || sessionId === null) return null;
      try {
        const service = services.ctx?.get?.('modelDirectories');
        if (service === undefined || typeof service.directoryFor !== 'function') return null;
        return service.directoryFor(sessionId);
      } catch { return null; }
    }

    function projectionSelection(projection) {
      if (projection === undefined || projection === null) return null;
      return projection.next ?? projection.lastUsed ?? null;
    }

    // -------------------------------------------------------------------------
    // Star glyph (inline SVG, inherits currentColor)
    // -------------------------------------------------------------------------
    function starPath() {
      return 'M12 2.9l2.86 5.8 6.4.93-4.63 4.51 1.09 6.37L12 17.5l-5.72 3.01 1.09-6.37L2.74 9.63l6.4-.93z';
    }

    function StarIcon({ filled }) {
      return h('svg', {
        viewBox: '0 0 24 24', width: 14, height: 14, 'aria-hidden': true,
        style: {
          display: 'block', flex: '0 0 auto',
          fill: filled ? 'currentColor' : 'none',
          stroke: 'currentColor', strokeWidth: 1.6, strokeLinejoin: 'round'
        }
      }, h('path', { d: starPath() }));
    }

    function CheckIcon() {
      return h('svg', { viewBox: '0 0 24 24', width: 16, height: 16, 'aria-hidden': true,
        style: { display: 'block', flex: '0 0 auto', fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round' } },
      h('path', { d: 'M4.5 12.5l5 5 10-11' }));
    }

    function ChevronIcon({ open }) {
      return h('svg', { viewBox: '0 0 24 24', width: 14, height: 14, 'aria-hidden': true,
        style: { display: 'block', flex: '0 0 auto', fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round',
          transform: open ? 'rotate(180deg)' : 'none', transition: 'transform 120ms ease' } },
      h('path', { d: 'M6 9.5l6 6 6-6' }));
    }

    // -------------------------------------------------------------------------
    // Styles
    // -------------------------------------------------------------------------
    const CSS = `
/* DSH's CSS has no universal border-box reset, so state it here: without it a
   width:100% row plus its own padding overflows the menu and the row-end star
   is clipped by the menu's overflow:hidden. */
.mfp-menu,.mfp-trigger,.mfp-section,.mfp-row,.mfp-effort-row,.mfp-search,.mfp-status{box-sizing:border-box}
.mfp-root{display:inline-flex;min-width:0}
.mfp-trigger{display:inline-flex;align-items:center;gap:6px;max-width:100%;min-width:0;height:28px;
  padding:0 8px;border:1px solid transparent;border-radius:6px;background:transparent;color:var(--dsw-alias-label-primary);
  font:inherit;font-size:13px;line-height:1;cursor:pointer}
.mfp-trigger:hover:not(:disabled){background:var(--dsw-alias-bg-layer-2)}
.mfp-trigger:disabled{cursor:default;opacity:.6}
.mfp-trigger:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:1px}
.mfp-trigger-label{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.mfp-trigger-effort{flex:0 0 auto;color:var(--dsw-alias-label-secondary);font-size:12px}
.mfp-trigger-provider{flex:0 1 auto;min-width:0;max-width:12em;overflow:hidden;text-overflow:ellipsis;
  white-space:nowrap;color:var(--dsw-alias-label-secondary);font-size:12px}
/* DSH's factual z scale (from its shipped CSS): menus 70, hovercard/tooltip
   100, modal backdrop 1000, toast 1100. Sitting at the menu layer keeps the
   Agent-Teams info card readable above this menu; never raise it further. */
.mfp-menu{position:fixed;z-index:70;display:flex;flex-direction:column;overflow:hidden;
  background:var(--dsw-alias-bg-overlay);color:var(--dsw-alias-label-primary);
  border:1px solid var(--dsw-alias-border-l1);border-radius:8px;
  box-shadow:0 10px 28px rgba(0,0,0,.18),0 2px 6px rgba(0,0,0,.10);font-size:13px}
.mfp-search{display:flex;align-items:center;gap:6px;padding:8px 10px;border-bottom:1px solid var(--dsw-alias-border-l1)}
.mfp-search input{flex:1 1 auto;min-width:0;border:0;background:transparent;color:inherit;font:inherit;outline:none}
.mfp-search input::placeholder{color:var(--dsw-alias-label-secondary)}
.mfp-search-clear{border:0;background:transparent;color:var(--dsw-alias-label-secondary);cursor:pointer;padding:2px;border-radius:4px}
.mfp-search-clear:hover{color:var(--dsw-alias-label-primary)}
/* A styled classic scrollbar takes layout space, so the Windows overlay
   scrollbar never paints on top of the star at the row's end. */
.mfp-body{overflow-y:auto;padding:4px 0 6px;scrollbar-gutter:stable}
.mfp-body::-webkit-scrollbar{width:10px}
.mfp-body::-webkit-scrollbar-thumb{background:var(--dsw-alias-border-l2);border-radius:5px;border:2px solid transparent;background-clip:content-box}
.mfp-body::-webkit-scrollbar-track{background:transparent}
.mfp-section{display:flex;align-items:center;gap:6px;width:100%;padding:6px 10px 2px;border:0;
  background:transparent;color:var(--dsw-alias-label-secondary);font:inherit;font-size:11px;line-height:16px;
  letter-spacing:.03em;text-transform:uppercase;text-align:left;cursor:pointer}
.mfp-section-name{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.mfp-section-star{color:var(--dsw-alias-brand-primary)}
.mfp-section-chevron{margin-left:auto;display:inline-flex;flex:0 0 auto;color:var(--dsw-alias-label-secondary);
  opacity:0;transition:opacity 90ms ease,transform 120ms ease}
.mfp-section:hover .mfp-section-chevron,.mfp-section:focus-visible .mfp-section-chevron,
.mfp-section[aria-expanded="false"] .mfp-section-chevron{opacity:1}
.mfp-row{display:flex;align-items:center;gap:8px;width:100%;min-height:30px;padding:4px 8px 4px 10px;
  border:0;background:transparent;color:inherit;font:inherit;text-align:left;cursor:pointer}
.mfp-row[data-hl="1"]{background:var(--dsw-alias-bg-layer-2)}
.mfp-row[aria-selected="true"]{font-weight:600}
.mfp-row-label{flex:1 1 auto;min-width:0;display:flex;align-items:center;gap:6px;overflow:hidden}
.mfp-row-provider{flex:0 0 auto;color:var(--dsw-alias-label-secondary);font-size:11px}
.mfp-row-check{flex:0 0 auto;color:var(--dsw-alias-brand-primary);display:inline-flex}
.mfp-star{flex:0 0 auto;display:inline-flex;align-items:center;justify-content:center;width:22px;height:22px;
  padding:0;border:0;border-radius:4px;background:transparent;color:var(--dsw-alias-label-secondary);cursor:pointer;
  opacity:0;transition:opacity 90ms ease,color 90ms ease}
.mfp-row:hover .mfp-star,.mfp-row[data-hl="1"] .mfp-star,.mfp-star:focus-visible,.mfp-star[aria-pressed="true"]{opacity:1}
.mfp-star:hover{color:var(--dsw-alias-brand-primary)}
.mfp-star[aria-pressed="true"]{color:var(--dsw-alias-brand-primary)}
.mfp-status{padding:10px;color:var(--dsw-alias-label-secondary);display:flex;align-items:center;gap:8px}
.mfp-status-error{color:var(--dsw-alias-state-error-primary)}
.mfp-retry{border:1px solid var(--dsw-alias-border-l2);border-radius:5px;background:transparent;color:inherit;
  font:inherit;font-size:12px;padding:2px 8px;cursor:pointer}
.mfp-foot{border-top:1px solid var(--dsw-alias-border-l1);padding:4px 0}
.mfp-effort-row{display:flex;align-items:center;gap:8px;width:100%;min-height:30px;padding:4px 10px;border:0;
  background:transparent;color:inherit;font:inherit;text-align:left;cursor:pointer}
.mfp-effort-row:hover{background:var(--dsw-alias-bg-layer-2)}
.mfp-effort-value{margin-left:auto;color:var(--dsw-alias-label-secondary)}
.mfp-dot{width:6px;height:6px;border-radius:50%;background:var(--dsw-alias-brand-primary);animation:mfp-pulse 1s ease-in-out infinite}
@keyframes mfp-pulse{0%,100%{opacity:.35}50%{opacity:1}}
`;

    function installStyles() {
      if (typeof document === 'undefined') return () => {};
      const existing = document.querySelector(`style[data-plugin-css="${CSS_ID}"]`);
      if (existing !== null) return () => {};
      const style = document.createElement('style');
      style.dataset.plugin = 'dsh-model-favorites';
      style.dataset.pluginCss = CSS_ID;
      style.textContent = CSS;
      document.head.appendChild(style);
      return () => { style.remove(); };
    }

    // -------------------------------------------------------------------------
    // Picker component
    // -------------------------------------------------------------------------
    function useFavorites() {
      return React.useSyncExternalStore(favorites.subscribe, favorites.getSnapshot);
    }

    function useDirectoryState(directory) {
      const subscribe = React.useCallback(
        listener => (directory ? directory.store.subscribe(listener) : () => {}),
        [directory]
      );
      const getSnapshot = React.useCallback(
        () => (directory ? directory.store.getSnapshot() : EMPTY_STATE),
        [directory]
      );
      return React.useSyncExternalStore(subscribe, getSnapshot);
    }

    function ModelPicker({ sessionId, locked, t, renderSlot, useProjection }) {
      const translate = typeof t === 'function' ? t : fallbackTranslate;
      const directory = React.useMemo(() => directoryOf(sessionId), [sessionId]);
      const state = useDirectoryState(directory);
      const favoriteList = useFavorites();
      const collapsedMap = React.useSyncExternalStore(collapsedStore.subscribe, collapsedStore.getSnapshot);
      const projection = typeof useProjection === 'function' ? useProjection('modelSelection') : undefined;

      const [open, setOpen] = React.useState(false);
      const [pane, setPane] = React.useState('models');
      const [query, setQuery] = React.useState('');
      const [highlight, setHighlight] = React.useState(0);
      const [error, setError] = React.useState(null);
      const [busy, setBusy] = React.useState(false);
      const [anchor, setAnchor] = React.useState(null);
      const triggerRef = React.useRef(null);
      const menuRef = React.useRef(null);
      const searchRef = React.useRef(null);

      const groups = Array.isArray(state.groups) ? state.groups : [];
      const current = state.current ?? projectionSelection(projection);
      const models = React.useMemo(() => {
        const out = [];
        for (const group of groups) {
          for (const model of group.models ?? []) out.push({ provider: group.id, providerName: group.name ?? group.id, model });
        }
        return out;
      }, [groups]);
      const currentEntry = current === null
        ? null
        : models.find(entry => entry.provider === current.provider && entry.model.id === current.model) ?? null;

      const modelName = currentEntry?.model?.name
        ?? current?.model
        ?? translate('triggerFallback');
      const effortLabel = React.useMemo(() => {
        if (currentEntry === null) return current?.reasoningEffort;
        const reasoning = currentEntry.model.reasoning;
        if (reasoning === undefined) return state.retainedEffort;
        const effort = current?.reasoningEffort ?? reasoning.defaultEffort;
        if (effort === undefined) return undefined;
        return reasoning.efforts?.find(level => level.id === effort)?.name ?? effort;
      }, [current, currentEntry, state.retainedEffort]);

      // Load the shared catalog the first time the menu opens.
      const ensureLoaded = React.useCallback(() => {
        if (directory === null) return;
        if (state.status === 'ready' || state.status === 'loading' || state.status === 'selecting') return;
        try { directory.load(); } catch { /* store carries the failure */ }
      }, [directory, state.status]);

      const place = React.useCallback(() => {
        const trigger = triggerRef.current;
        if (trigger === null) return;
        const rect = trigger.getBoundingClientRect();
        const width = Math.min(Math.max(rect.width, 280), Math.min(420, window.innerWidth - 16));
        const below = window.innerHeight - rect.bottom - 8;
        const above = rect.top - 8;
        const openUp = below < 260 && above > below;
        setAnchor({
          left: Math.max(8, Math.min(rect.left, window.innerWidth - width - 8)),
          top: openUp ? undefined : rect.bottom + 4,
          bottom: openUp ? window.innerHeight - rect.top + 4 : undefined,
          width,
          maxHeight: Math.max(180, Math.min(openUp ? above : below, 480))
        });
      }, []);

      React.useEffect(() => {
        if (!open) return undefined;
        place();
        const onDown = event => {
          const insideMenu = menuRef.current?.contains(event.target) === true;
          const insideTrigger = triggerRef.current?.contains(event.target) === true;
          if (!insideMenu && !insideTrigger) setOpen(false);
        };
        const onKey = event => { if (event.key === 'Escape') { setOpen(false); triggerRef.current?.focus(); } };
        const onResize = () => place();
        document.addEventListener('mousedown', onDown);
        document.addEventListener('keydown', onKey);
        window.addEventListener('resize', onResize);
        window.addEventListener('scroll', onResize, true);
        return () => {
          document.removeEventListener('mousedown', onDown);
          document.removeEventListener('keydown', onKey);
          window.removeEventListener('resize', onResize);
          window.removeEventListener('scroll', onResize, true);
        };
      }, [open, place]);

      React.useEffect(() => {
        if (!open) { setQuery(''); setError(null); setPane('models'); }
      }, [open]);

      React.useEffect(() => { if (open) setHighlight(0); }, [query, pane, open]);

      React.useEffect(() => {
        if (!open || pane !== 'models') return;
        const node = menuRef.current?.querySelector('.mfp-body');
        const active = node?.querySelector('.mfp-row[data-hl="1"]');
        if (active !== null && active !== undefined && typeof active.scrollIntoView === 'function') {
          active.scrollIntoView({ block: 'nearest' });
        }
      }, [highlight, open, pane]);

      const filtered = React.useMemo(() => {
        const needle = query.trim().toLowerCase();
        if (needle === '') return models;
        return models.filter(entry =>
          entry.model.name.toLowerCase().includes(needle)
          || entry.model.id.toLowerCase().includes(needle)
          || entry.providerName.toLowerCase().includes(needle));
      }, [models, query]);

      const favoriteEntries = React.useMemo(() => {
        const byKey = new Map(models.map(entry => [`${entry.provider}\u0000${entry.model.id}`, entry]));
        const found = [];
        for (const fav of favoriteList) {
          const entry = byKey.get(`${fav.provider}\u0000${fav.model}`);
          if (entry === undefined) continue;
          if (query.trim() !== '' && !filtered.includes(entry)) continue;
          found.push(entry);
        }
        return found;
      }, [favoriteList, models, filtered, query]);

      const visible = React.useMemo(() => {
        const favKeys = new Set(favoriteEntries.map(entry => `${entry.provider}\u0000${entry.model.id}`));
        const rest = filtered.filter(entry => !favKeys.has(`${entry.provider}\u0000${entry.model.id}`));
        return [...favoriteEntries, ...rest];
      }, [favoriteEntries, filtered]);

      const close = React.useCallback(() => {
        setOpen(false);
        try { triggerRef.current?.focus(); } catch { /* ignore */ }
      }, []);

      const choose = React.useCallback(async selection => {
        if (directory === null || locked || busy) return;
        setBusy(true);
        setError(null);
        try {
          const result = await directory.select(selection);
          if (result && result.ok === false) {
            const detail = `${result.error.code}: ${result.error.message}`;
            setError(String(translate('selectFailed')).replace('{message}', detail));
            return;
          }
          close();
        } catch (thrown) {
          const detail = String(thrown?.message ?? thrown);
          setError(String(translate('selectFailed')).replace('{message}', detail));
        } finally {
          setBusy(false);
        }
      }, [busy, close, directory, locked, translate]);

      const toggleFavorite = React.useCallback((provider, model) => {
        try { favorites.toggle(provider, model); }
        catch { setError(translate('saveFailed')); }
      }, [translate]);

      const renderLabel = (entry, placement, selected) => {
        const fallback = h('span', {
          className: 'mfp-trigger-label',
          style: { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }
        }, entry?.model?.name ?? modelName);
        if (typeof renderSlot !== 'function' || entry === null) return fallback;
        try {
          return renderSlot('conversation.input.model.label', {
            provider: { id: entry.provider, name: entry.providerName },
            model: entry.model,
            placement,
            selected
          }, { fallback });
        } catch { return fallback; }
      };

      const effortChoices = React.useMemo(() => {
        const reasoning = currentEntry?.model?.reasoning;
        if (reasoning === undefined) return [];
        const choices = [];
        if (reasoning.defaultEffort === undefined) choices.push({ id: undefined, label: translate('effortDefault') });
        for (const level of reasoning.efforts ?? []) choices.push({ id: level.id, label: level.name ?? level.id });
        return choices;
      }, [currentEntry, translate]);

      const onMenuKeyDown = event => {
        if (pane !== 'models') return;
        // A focused control (section header, footer rows) handles Enter and the
        // arrows itself; the list navigation must not also fire for it.
        if (event.target instanceof HTMLButtonElement) return;
        if (event.key === 'ArrowDown') {
          event.preventDefault();
          setHighlight(index => Math.min(index + 1, navigation.selectable.length - 1));
        } else if (event.key === 'ArrowUp') {
          event.preventDefault();
          setHighlight(index => Math.max(index - 1, 0));
        } else if (event.key === 'Home') {
          event.preventDefault();
          setHighlight(0);
        } else if (event.key === 'End') {
          event.preventDefault();
          setHighlight(Math.max(0, navigation.selectable.length - 1));
        } else if (event.key === 'Enter') {
          const entry = navigation.selectable[highlight];
          if (entry !== undefined) {
            event.preventDefault();
            void choose({ provider: entry.provider, model: entry.model.id });
          }
        }
      };

      // While a search is active every section opens, so matches never hide
      // behind a section the hand closed earlier.
      const collapsedFor = key => query.trim() === '' && collapsedMap[key] === true;

      const sections = React.useMemo(() => {
        const out = [];
        if (favoriteEntries.length > 0) out.push({ key: 'favorites', kind: 'favorites', entries: favoriteEntries, collapsed: collapsedFor('favorites') });
        let index = favoriteEntries.length;
        const rest = visible.slice(favoriteEntries.length);
        const byProvider = new Map();
        for (const entry of rest) {
          const bucket = byProvider.get(entry.provider);
          if (bucket === undefined) byProvider.set(entry.provider, { kind: 'provider', provider: entry.provider, providerName: entry.providerName, entries: [entry], start: index });
          else bucket.entries.push(entry);
          index += 1;
        }
        for (const bucket of byProvider.values()) {
          bucket.collapsed = collapsedFor(`provider:${bucket.provider}`);
          out.push(bucket);
        }
        return out;
      }, [favoriteEntries, visible, collapsedMap, query]);

      const navigation = React.useMemo(() => {
        // Navigation covers only the rows that are actually rendered: entries
        // inside a collapsed section are skipped by arrows and by Enter.
        const selectable = sections.flatMap(section => (section.collapsed ? [] : section.entries));
        const map = new Map();
        selectable.forEach((entry, index) => map.set(`${entry.provider}\u0000${entry.model.id}`, index));
        return { selectable, indexByRow: map };
      }, [sections]);
      const rowIndex = navigation.indexByRow;

      const renderRow = entry => {
        const key = `${entry.provider}\u0000${entry.model.id}`;
        const index = rowIndex.get(key) ?? -1;
        const selected = current !== null && current.provider === entry.provider && current.model === entry.model.id;
        const isFavorite = favorites.has(entry.provider, entry.model.id);
        const pendingThis = state.pending !== null && state.pending?.provider === entry.provider
          && state.pending?.model === entry.model.id;
        return h('div', {
          key,
          className: 'mfp-row',
          role: 'option',
          'aria-selected': selected,
          'aria-disabled': locked || busy || undefined,
          'data-hl': index === highlight ? '1' : undefined,
          title: `${entry.provider}/${entry.model.id}`,
          tabIndex: -1,
          onClick: () => { if (!locked && !busy) void choose({ provider: entry.provider, model: entry.model.id }); },
          onMouseMove: () => setHighlight(index)
        },
          h('span', { className: 'mfp-row-label' }, renderLabel(entry, 'option', selected)),
          selected
            ? h('span', { className: 'mfp-row-check' }, pendingThis ? h('span', { className: 'mfp-dot' }) : h(CheckIcon))
            : null,
          h('button', {
            type: 'button',
            className: 'mfp-star',
            'aria-pressed': isFavorite,
            'aria-label': translate(isFavorite ? 'unfavorite' : 'favorite'),
            title: translate(isFavorite ? 'unfavorite' : 'favorite'),
            onClick: event => {
              event.preventDefault();
              event.stopPropagation();
              toggleFavorite(entry.provider, entry.model.id);
            }
          }, h(StarIcon, { filled: isFavorite }))
        );
      };

      const menuBody = (() => {
        if (directory === null) {
          return h('div', { className: 'mfp-status' }, translate('unavailable'));
        }
        if (pane === 'effort') {
          return h('div', { className: 'mfp-body', role: 'menu' },
            effortChoices.map(choice => {
              const active = (current?.reasoningEffort ?? currentEntry?.model?.reasoning?.defaultEffort) === choice.id;
              return h('button', {
                key: choice.id ?? 'default',
                type: 'button',
                role: 'menuitemradio',
                'aria-checked': active,
                className: 'mfp-effort-row',
                disabled: locked || busy,
                onClick: () => {
                  if (current === null) return;
                  void choose({
                    provider: current.provider,
                    model: current.model,
                    ...(choice.id === undefined ? {} : { reasoningEffort: choice.id })
                  });
                }
              },
                h('span', {}, choice.label),
                active ? h('span', { className: 'mfp-row-check', style: { marginLeft: 'auto' } }, h(CheckIcon)) : null);
            }),
            h('button', {
              type: 'button',
              role: 'menuitem',
              className: 'mfp-effort-row',
              onClick: () => setPane('models')
            }, h('span', {}, translate('effortBack')))
          );
        }
        if (state.status === 'loading' || (state.status === 'idle' && groups.length === 0)) {
          return h('div', { className: 'mfp-status' }, h('span', { className: 'mfp-dot' }), translate('loading'));
        }
        if (state.error !== null && groups.length === 0) {
          return h('div', { className: 'mfp-status mfp-status-error' },
            h('span', {}, translate('loadFailed')),
            h('button', {
              type: 'button',
              className: 'mfp-retry',
              onClick: () => { try { directory.load(); } catch { setError(translate('loadFailed')); } }
            }, translate('retry')));
        }
        if (visible.length === 0) {
          return h('div', { className: 'mfp-status' }, translate(query.trim() === '' ? 'empty' : 'emptySearch'));
        }
        return h('div', { className: 'mfp-body', role: 'listbox', 'aria-label': translate('menuAria') },
          sections.map(section => {
            const sectionKey = section.kind === 'favorites' ? 'favorites' : `provider:${section.provider}`;
            return h('div', { key: sectionKey },
              h('button', {
                type: 'button',
                className: 'mfp-section',
                'aria-expanded': !section.collapsed,
                onClick: () => collapsedStore.toggle(sectionKey)
              },
                section.kind === 'favorites'
                  ? h('span', { className: 'mfp-section-star' }, h(StarIcon, { filled: true }))
                  : null,
                h('span', { className: 'mfp-section-name' },
                  section.kind === 'favorites' ? translate('favorites') : section.providerName),
                h('span', {
                  className: 'mfp-section-chevron',
                  style: { transform: section.collapsed ? 'rotate(-90deg)' : 'none' }
                }, h(ChevronIcon, { open: false }))),
              section.collapsed ? null : section.entries.map(renderRow));
          }));
      })();

      const footer = directory === null ? null : h('div', { className: 'mfp-foot' },
        currentEntry !== null && effortChoices.length > 0
          ? h('button', {
            type: 'button',
            className: 'mfp-effort-row',
            disabled: locked || busy,
            onClick: () => setPane(pane === 'effort' ? 'models' : 'effort')
          },
            h('span', {}, translate('effort')),
            h('span', { className: 'mfp-effort-value' }, effortLabel ?? translate('effortDefault')))
          : null,
        typeof renderSlot === 'function'
          ? renderSlot('conversation.input.model.options', {
            locked: locked || busy,
            dismiss: close,
            reportFailure: message => setError(message)
          })
          : null);

      const menu = open && anchor !== null
        ? h('div', {
          ref: menuRef,
          className: 'mfp-menu',
          style: {
            left: anchor.left,
            top: anchor.top,
            bottom: anchor.bottom,
            width: anchor.width,
            maxHeight: anchor.maxHeight
          },
          role: 'dialog',
          'aria-label': translate('menuAria'),
          onKeyDown: onMenuKeyDown
        },
          models.length > 8
            ? h('div', { className: 'mfp-search' },
              h('input', {
                ref: searchRef,
                type: 'text',
                value: query,
                placeholder: translate('searchPlaceholder'),
                'aria-label': translate('searchPlaceholder'),
                autoFocus: true,
                onChange: event => setQuery(event.target.value)
              }),
              query === ''
                ? null
                : h('button', {
                  type: 'button',
                  className: 'mfp-search-clear',
                  'aria-label': translate('searchClear'),
                  onClick: () => { setQuery(''); try { searchRef.current?.focus(); } catch { /* ignore */ } }
                }, '×'))
            : null,
          error === null ? null : h('div', { className: 'mfp-status mfp-status-error' }, error),
          menuBody,
          footer)
        : null;

      const triggerBody = [
        currentEntry === null
          ? null
          : h('span', { key: 'provider', className: 'mfp-trigger-provider', title: currentEntry.providerName }, currentEntry.providerName),
        h('span', { key: 'label', className: 'mfp-trigger-label' }, renderLabel(currentEntry, 'trigger', true)),
        effortLabel === undefined
          ? null
          : h('span', { key: 'effort', className: 'mfp-trigger-effort' }, effortLabel),
        busy || state.pending !== null
          ? h('span', { key: 'busy', className: 'mfp-dot' })
          : h('span', { key: 'chevron' }, h(ChevronIcon, { open }))
      ];

      return h('div', { className: 'mfp-root' },
        h('button', {
          ref: triggerRef,
          type: 'button',
          className: 'mfp-trigger',
          'aria-label': currentEntry === null ? translate('selectAria') : `${translate('selectAria')}: ${modelName}`,
          'aria-haspopup': 'dialog',
          'aria-expanded': open,
          title: directory === null ? translate('unavailable') : modelName,
          disabled: locked || directory === null,
          onClick: () => {
            if (open) { setOpen(false); return; }
            ensureLoaded();
            setPane('models');
            setOpen(true);
          }
        }, triggerBody),
        menu === null
          ? null
          : (createPortal !== null ? createPortal(menu, document.body) : menu));
    }

    // -------------------------------------------------------------------------
    // Module wiring
    // -------------------------------------------------------------------------
    return {
      inject: ['slots', 'locale'],
      apply(ctx) {
        services.ctx = ctx;
        try { ctx.locale.register(NS, { en: DICTS.en, zh: DICTS.zh }); }
        catch { /* dictionary registration must never block activation */ }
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

        const onStorage = event => {
          if (event.key === null) { favorites.reload(); collapsedStore.reload(); }
          else if (event.key === STORAGE_KEY) favorites.reload();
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
        // registrant owns its children, so other plugins' contributions — such as
        // dsh-opencode-go's quota multiplier on the inline label and the Agent
        // Teams switch in the options list — keep rendering through our tree.
        const seatOptions = {
          name: 'conversation.input.model',
          locale: NS,
          // Single-seat shadowing is priority-ordered: a lower number wins, so
          // -1 makes this registration the occupant instead of the shipped
          // ModelSelect (which registers without a priority).
          priority: -1,
          children: {
            'conversation.input.model.label': { kind: 'single', scope: 'session', inline: true },
            'conversation.input.model.options': { kind: 'list', scope: 'session' }
          },
          inject: () => ({ translate: services.translate })
        };
        ctx.slots.inject('conversation.input.model', () => {
          try {
            return ctx.slots.register(seatOptions, ModelPicker);
          } catch (error) {
            // A conflicting child declaration must not take the seat down with
            // it: fall back to a seat without children (plain names, no inline
            // label contributions) and report the reason.
            try { console.error('[dsh-model-favorites] seat registration failed:', error); } catch { /* ignore */ }
            return ctx.slots.register({
              name: seatOptions.name,
              locale: seatOptions.locale,
              priority: seatOptions.priority,
              inject: seatOptions.inject
            }, ModelPicker);
          }
        });
      }
    };
  }
});
