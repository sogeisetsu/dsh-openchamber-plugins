// GENERATED FILE — do not edit. Built from src/ by `node scripts/build-client.mjs`.
/**
 * dsh-model-favorites — an OpenChamber-style replacement for the DSH composer model selector.
 *
 * DSH's composer model seat (`conversation.input.model`) is a *single* slot: a
 * dynamic registration shadows the shipped `ModelSelect` (the renderer assigns
 * dynamic entries a lower priority, which makes them the winner). That is the
 * only supported way to put an independent, clickable star on every model row,
 * because the shipped list has no per-row extension point.
 *
 * Three child seats are rendered by this component exactly as the shipped one
 * does, so existing contributions keep working:
 *   - `conversation.input.model.label` (inline, single) — provider inline
 *     labels; without a contribution, menu rows render the catalog
 *     model.badge (e.g. dsh-opencode-go 0.7+'s quota multiplier);
 *   - `conversation.input.model.options` (list) — e.g. the Agent Teams switch;
 *   - `conversation.input.model.pane` (keyed) — the pane the shipped selector
 *     opens from its options row (e.g. Agent Teams settings). Omitting it
 *     sends the row's `openPane` call into nothing.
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
    const RECENT_STORAGE_KEY = 'dsh.model-favorites.recent.v1';
    const MAX_RECENT = 8;
    const PROVIDER_ORDER_STORAGE_KEY = 'dsh.model-favorites.provider-order.v1';
    const EFFORT_STORAGE_KEY = 'dsh.model-favorites.effort.v1';
    const EFFORT_MEMORY_ENABLED_KEY = 'dsh.model-favorites.remember-effort.v1';
    const CARD_POINTER_DELAY_MS = 450;
    const CARD_KEYBOARD_DELAY_MS = 120;
    const CARD_TOUCH_DELAY_MS = 500;
    // Sticky group bands sit over rows scrolling beneath them. Instead of
    // letting a whole wheel notch land past a group's top and then snapping
    // back, the wheel controller eases scrolling itself and stops once at the
    // next group's top before the target crosses it, so the header and first
    // model stay visible together. Further wheel travel passes the detent.
    // Halving the wheel delta makes a standard 100px notch travel ~1.5 of the
    // 34px model rows; the 60px hold absorbs about one halved notch at a
    // group boundary before the following notch scrolls into the group.
    const WHEEL_SCROLL_SCALE = 0.5;
    const WHEEL_SCROLL_TAU_MS = 40;
    const WHEEL_DETENT_HOLD_PX = 60;
    const WHEEL_DETENT_IDLE_MS = 160;
    const CSS_ID = 'dsh-model-favorites/picker.v2.css';
    // Used only while DSH's text font is untouched; a user/beautifier font wins.
    const SOURCE_HAN_STACK = "'Source Han Sans SC', 'Source Han Sans', 'Source Han Sans CN', 'Noto Sans CJK SC', 'Noto Sans SC', '思源黑体'";
    // -------------------------------------------------------------------------
    // Locale
    // -------------------------------------------------------------------------
    const DICTS = {
      en: {
        triggerLoading: 'Loading models…',
        triggerFallback: 'Model',
        selectAria: 'Select model',
        triggerTeam: 'Team',
        menuAria: 'Select model',
        searchPlaceholder: 'Search models',
        searchClear: 'Clear search',
        favorites: 'Favorites',
        recent: 'Recent',
        rememberEffort: 'Remember thinking levels',
        rememberEffortDescription: 'Keep each model’s last chosen thinking level and restore it when you select the model again. Turning it off stops recording and restoring.',
        provider: 'Provider',
        capabilities: 'Capabilities',
        capabilityReasoning: 'Reasoning',
        capabilityToolCalling: 'Tool calling',
        reorder: 'Drag to reorder',
        effort: 'Thinking',
        effortDefault: 'Default',
        effortBack: 'Back to models',
        back: 'Back',
        contextWindow: 'Context',
        inputSupport: 'Input',
        modalityText: 'Text',
        modalityImage: 'Image',
        modalityAudio: 'Audio',
        modalityVideo: 'Video',
        modalityPdf: 'PDF',
        loading: 'Loading models…',
        loadFailed: 'Could not load models',
        loadFailedHint: 'Check the provider connection, then retry.',
        warningGroupLoad: 'Could not load {name}: {message}',
        retry: 'Retry',
        empty: 'No models in this catalog',
        emptySearch: 'No models match “{query}”',
        unavailable: 'Model selection is unavailable for this session',
        favorite: 'Favorite',
        unfavorite: 'Unfavorite',
        missing: 'not in this provider catalog',
        selectFailed: 'Could not switch model: {message}',
        saveFailed: 'Could not save favorites.'
      },
      zh: {
        triggerLoading: '正在加载模型…',
        triggerFallback: '模型',
        selectAria: '选择模型',
        triggerTeam: 'Team',
        menuAria: '选择模型',
        searchPlaceholder: '搜索模型',
        searchClear: '清除搜索',
        favorites: '收藏',
        recent: '最近',
        rememberEffort: '记住思考档位',
        rememberEffortDescription: '记住每个模型上次选择的思考档位，再次选中该模型时恢复；关闭后不再记录或恢复。',
        provider: '提供商',
        capabilities: '能力',
        capabilityReasoning: '推理',
        capabilityToolCalling: '工具调用',
        reorder: '拖动排序',
        effort: '思考',
        effortDefault: '默认',
        effortBack: '返回模型列表',
        back: '返回',
        contextWindow: '上下文',
        inputSupport: '输入',
        modalityText: '文本',
        modalityImage: '图像',
        modalityAudio: '音频',
        modalityVideo: '视频',
        modalityPdf: 'PDF',
        loading: '正在加载模型…',
        loadFailed: '模型列表加载失败',
        loadFailedHint: '请检查提供商连接后重试。',
        warningGroupLoad: '无法加载 {name}：{message}',
        retry: '重试',
        empty: '当前没有可用模型',
        emptySearch: '没有匹配“{query}”的模型',
        unavailable: '当前会话无法选择模型',
        favorite: '收藏',
        unfavorite: '取消收藏',
        missing: '不在当前提供商目录中',
        selectFailed: '切换模型失败：{message}',
        saveFailed: '收藏保存失败。'
      }
    };
    const fallbackTranslate = key => DICTS.en[key] ?? key;
    const services = { translate: fallbackTranslate, ctx: null };
    const OFF_HIDDEN_PROVIDERS = new Set(['deepseek-account', 'deepseek-official']);

    function offeredEfforts(provider, reasoning) {
      const efforts = Array.isArray(reasoning?.efforts) ? reasoning.efforts : [];
      if (!OFF_HIDDEN_PROVIDERS.has(provider)) return efforts;
      return efforts.filter(effort => effort.id !== 'off' || effort.id === reasoning.defaultEffort);
    }

    // Settings rows are rendered outside the picker, so they infer the UI
    // language from an already-translated key and read the plugin dictionary
    // directly rather than depending on the seat locale snapshot.
    function pluginText(key) {
      const language = services.translate('favorites') === DICTS.zh.favorites ? 'zh' : 'en';
      return DICTS[language]?.[key] ?? DICTS.en[key] ?? key;
    }
    // -------------------------------------------------------------------------
    // Search: every token must match a model field by substring. Consonant-only
    // abbreviations may also match one word's consonant skeleton ("dpsk" ->
    // "DeepSeek"). A real word such as "fast" gets no scattered-letter fallback,
    // so it must not match "Flash Lite" just because f-a-s-t appear in order.
    // -------------------------------------------------------------------------
    function tokenizeQuery(query) {
      return String(query ?? '')
        .toLocaleLowerCase()
        .split(/[^\p{L}\p{N}]+/u)
        .filter(Boolean);
    }

    function matchesAbbreviation(word, token) {
      const letters = word.replace(/[aeiou]/g, '');
      return letters.length >= token.length && letters.startsWith(token);
    }

    function matchesSearchToken(field, token) {
      if (field.includes(token)) return true;
      // Typed abbreviations are consonant clusters; ordinary words (which contain
      // a vowel) only ever take the substring path above.
      if (token.length < 3 || /[aeiou]/.test(token)) return false;
      return field.split(/[^\p{L}\p{N}]+/u).some(word => matchesAbbreviation(word, token));
    }

    function matchesModelQuery(entry, query) {
      const tokens = tokenizeQuery(query);
      if (tokens.length === 0) return true;
      const fields = [
        String(entry.model.name ?? '').toLocaleLowerCase(),
        String(entry.model.id ?? '').toLocaleLowerCase(),
        String(entry.providerName ?? '').toLocaleLowerCase()
      ];
      return tokens.every(token => fields.some(field => matchesSearchToken(field, token)));
    }

    // -------------------------------------------------------------------------
    // Model badge fallback for the inline label seat
    // -------------------------------------------------------------------------
    // A provider may publish a badge on its model catalog entry
    // (LlmModelInfo.badge) instead of contributing to the label seat. This
    // picker keeps those badges in menu rows only: the composer trigger stays
    // provider + model name + thinking level so the input-box button remains
    // compact. Menu rows follow the shipped order (name, then badge), keeping
    // provider badges such as OpenCode Go's quota multiplier (published as
    // model.badge since its 0.7 series) available while choosing a model.
    const MODEL_BADGE_TONES = new Set([
      'outline',
      'solid',
      'neutral',
      'quiet',
      'success',
      'info',
      'warning',
      'danger'
    ]);

    function resolveModelBadgeText(text, language) {
      if (typeof text === 'string') return text;
      if (text === null || typeof text !== 'object' || Array.isArray(text)) return '';
      const preferred = language === 'zh'
        ? ['zh', 'zh-CN', 'zh-Hans', 'en']
        : ['en', 'en-US', 'zh'];
      for (const key of preferred) {
        const value = text[key];
        if (typeof value === 'string' && value !== '') return value;
      }
      if (typeof language === 'string' && language !== '') {
        for (const [key, value] of Object.entries(text)) {
          if (key.split(/[-_]/u)[0].toLowerCase() !== language) continue;
          if (typeof value === 'string' && value !== '') return value;
        }
      }
      for (const value of Object.values(text)) {
        if (typeof value === 'string' && value !== '') return value;
      }
      return '';
    }

    /** Resolve one optional model badge to visible text plus a shipped Tag tone. */
    function modelBadgeView(badge, language) {
      if (badge === null || typeof badge !== 'object' || Array.isArray(badge)) return null;
      const text = resolveModelBadgeText(badge.text, language);
      if (text === '') return null;
      const tone = typeof badge.tone === 'string' && MODEL_BADGE_TONES.has(badge.tone)
        ? badge.tone
        : 'outline';
      return { text, tone };
    }

    /**
     * Render the label seat fallback. Menu rows show the name followed by the
     * optional localized model badge; the composer trigger is name-only.
     */
    function renderModelLabelFallback(entry, placement, fallbackName, language) {
      const model = entry?.model;
      const name = typeof model?.name === 'string' && model.name !== '' ? model.name : fallbackName;
      const style = { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' };
      const badge = placement === 'trigger' ? null : modelBadgeView(model?.badge, language);
      if (badge === null) {
        return h('span', { className: 'mfp-trigger-label', style }, name);
      }
      const badgeNode = h('span', {
        className: 'mfp-model-badge',
        'data-tone': badge.tone
      }, badge.text);
      const nameNode = h('span', { className: 'mfp-label-name' }, name);
      return h('span', { className: 'mfp-trigger-label mfp-label-badged', style }, nameNode, badgeNode);
    }
    // -------------------------------------------------------------------------
    // Favorites store (localStorage, JSON array of {provider, model})
    // -------------------------------------------------------------------------
    function readRaw(key) {
      try { return typeof localStorage === 'undefined' ? null : localStorage.getItem(key); }
      catch { return null; }
    }

    function writeRaw(key, raw) {
      try { if (typeof localStorage !== 'undefined') localStorage.setItem(key, raw); }
      catch { /* in-memory for this page; the UI stays consistent */ }
    }

    function notifyListeners(listeners) {
      for (const listener of listeners) {
        try { listener(); } catch { /* a broken subscriber must not stop the rest */ }
      }
    }

    // Shared parser for the favorites and recent lists: de-duplicated
    // {provider, model} entries, capped; recent entries also keep `at`.
    function parseModelList(raw, limit, withAt) {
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
          out.push(withAt
            ? { provider: item.provider, model: item.model, at: typeof item.at === 'number' ? item.at : 0 }
            : { provider: item.provider, model: item.model });
          if (out.length >= limit) break;
        }
        return out;
      } catch { return []; }
    }

    const parse = (raw) => parseModelList(raw, MAX_FAVORITES, false);
    const sameModelPairs = (a, b) => a.length === b.length
      && a.every((item, i) => item.provider === b[i].provider && item.model === b[i].model);

    let snapshot = parse(readRaw(STORAGE_KEY));
    const listeners = new Set();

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
        writeRaw(STORAGE_KEY, JSON.stringify(snapshot));
        notifyListeners(listeners);
      },
      reorder(active, over) {
        const from = snapshot.findIndex(item => item.provider === active.provider && item.model === active.model);
        const to = snapshot.findIndex(item => item.provider === over.provider && item.model === over.model);
        if (from < 0 || to < 0 || from === to) return;
        const next = [...snapshot];
        const [moved] = next.splice(from, 1);
        next.splice(to, 0, moved);
        snapshot = next;
        writeRaw(STORAGE_KEY, JSON.stringify(snapshot));
        notifyListeners(listeners);
      },
      reorderTo(active, over, after) {
        const from = snapshot.findIndex(item => item.provider === active.provider && item.model === active.model);
        const target = snapshot.findIndex(item => item.provider === over.provider && item.model === over.model);
        if (from < 0 || target < 0 || from === target) return;
        const next = snapshot.filter((item, index) => index !== from);
        const at = next.findIndex(item => item.provider === over.provider && item.model === over.model);
        if (at < 0) return;
        const moved = snapshot[from];
        next.splice(at + (after ? 1 : 0), 0, moved);
        snapshot = next;
        writeRaw(STORAGE_KEY, JSON.stringify(snapshot));
        notifyListeners(listeners);
      },
      reload() {
        const next = parse(readRaw(STORAGE_KEY));
        if (sameModelPairs(next, snapshot)) return;
        snapshot = next;
        notifyListeners(listeners);
      }
    };

    // -------------------------------------------------------------------------
    // Recent models (localStorage, newest first, favorites are filtered out at
    // render time rather than deleted from the history)
    // -------------------------------------------------------------------------
    const parseRecent = (raw) => parseModelList(raw, MAX_RECENT, true);

    let recentSnapshot = parseRecent(readRaw(RECENT_STORAGE_KEY));
    const recentListeners = new Set();

    const recent = {
      subscribe(listener) {
        recentListeners.add(listener);
        return () => { recentListeners.delete(listener); };
      },
      getSnapshot() { return recentSnapshot; },
      record(provider, model) {
        if (recentSnapshot.length > 0
          && recentSnapshot[0].provider === provider && recentSnapshot[0].model === model) return;
        recentSnapshot = [
          { provider, model, at: Date.now() },
          ...recentSnapshot.filter(item => !(item.provider === provider && item.model === model))
        ].slice(0, MAX_RECENT);
        writeRaw(RECENT_STORAGE_KEY, JSON.stringify(recentSnapshot));
        notifyListeners(recentListeners);
      },
      reload() {
        const next = parseRecent(readRaw(RECENT_STORAGE_KEY));
        if (sameModelPairs(next, recentSnapshot)) return;
        recentSnapshot = next;
        notifyListeners(recentListeners);
      }
    };

    // -------------------------------------------------------------------------
    // Provider order (localStorage, array of provider ids)
    // -------------------------------------------------------------------------
    function parseProviderOrder(raw) {
      if (!raw) return [];
      try {
        const value = JSON.parse(raw);
        if (!Array.isArray(value)) return [];
        const seen = new Set();
        const out = [];
        for (const item of value) {
          if (typeof item !== 'string' || item === '' || seen.has(item)) continue;
          seen.add(item);
          out.push(item);
        }
        return out;
      } catch { return []; }
    }

    let providerOrderSnapshot = parseProviderOrder(readRaw(PROVIDER_ORDER_STORAGE_KEY));
    const providerOrderListeners = new Set();
    const sameOrder = (a, b) => a.length === b.length && a.every((id, index) => id === b[index]);

    const providerOrder = {
      subscribe(listener) {
        providerOrderListeners.add(listener);
        return () => { providerOrderListeners.delete(listener); };
      },
      getSnapshot() { return providerOrderSnapshot; },
      setOrder(ids) {
        const unique = [...new Set(ids.filter(id => typeof id === 'string' && id !== ''))];
        providerOrderSnapshot = unique;
        writeRaw(PROVIDER_ORDER_STORAGE_KEY, JSON.stringify(unique));
        notifyListeners(providerOrderListeners);
      },
      reorder(activeId, overId, currentIds) {
        const ids = [...currentIds];
        const from = ids.indexOf(activeId);
        const to = ids.indexOf(overId);
        if (from < 0 || to < 0 || from === to) return;
        const [moved] = ids.splice(from, 1);
        ids.splice(to, 0, moved);
        this.setOrder(ids);
      },
      reload() {
        const next = parseProviderOrder(readRaw(PROVIDER_ORDER_STORAGE_KEY));
        if (sameOrder(next, providerOrderSnapshot)) return;
        providerOrderSnapshot = next;
        notifyListeners(providerOrderListeners);
      }
    };

    // -------------------------------------------------------------------------
    // Per-model thinking memory (localStorage, provider\0model → effort id)
    // -------------------------------------------------------------------------
    function effortMemoryKey(provider, model) {
      return `${provider}\u0000${model}`;
    }

    function parseEffortMemory(raw) {
      if (!raw) return {};
      try {
        const value = JSON.parse(raw);
        if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
        const out = {};
        for (const [key, effort] of Object.entries(value)) {
          if (typeof effort === 'string' && effort !== '') out[key] = effort;
        }
        return out;
      } catch { return {}; }
    }

    let effortMemorySnapshot = parseEffortMemory(readRaw(EFFORT_STORAGE_KEY));
    const effortMemoryListeners = new Set();

    const effortMemory = {
      subscribe(listener) {
        effortMemoryListeners.add(listener);
        return () => { effortMemoryListeners.delete(listener); };
      },
      getSnapshot() { return effortMemorySnapshot; },
      set(provider, model, effort) {
        if (typeof effort !== 'string' || effort === '') return;
        const key = effortMemoryKey(provider, model);
        if (effortMemorySnapshot[key] === effort) return;
        effortMemorySnapshot = { ...effortMemorySnapshot, [key]: effort };
        writeRaw(EFFORT_STORAGE_KEY, JSON.stringify(effortMemorySnapshot));
        notifyListeners(effortMemoryListeners);
      },
      clear(provider, model) {
        const key = effortMemoryKey(provider, model);
        if (!(key in effortMemorySnapshot)) return;
        const next = { ...effortMemorySnapshot };
        delete next[key];
        effortMemorySnapshot = next;
        writeRaw(EFFORT_STORAGE_KEY, JSON.stringify(effortMemorySnapshot));
        notifyListeners(effortMemoryListeners);
      },
      reload() {
        const next = parseEffortMemory(readRaw(EFFORT_STORAGE_KEY));
        if (JSON.stringify(next) === JSON.stringify(effortMemorySnapshot)) return;
        effortMemorySnapshot = next;
        notifyListeners(effortMemoryListeners);
      }
    };

    // -------------------------------------------------------------------------
    // Whether the per-model thinking memory is enabled (General setting row)
    // -------------------------------------------------------------------------
    function parseEffortMemoryEnabled(raw) {
      return !(raw === '0' || raw === 'false' || raw === 'off');
    }

    let effortMemoryEnabledSnapshot = parseEffortMemoryEnabled(readRaw(EFFORT_MEMORY_ENABLED_KEY));
    const effortMemoryEnabledListeners = new Set();

    const effortMemoryEnabled = {
      subscribe(listener) {
        effortMemoryEnabledListeners.add(listener);
        return () => { effortMemoryEnabledListeners.delete(listener); };
      },
      getSnapshot() { return effortMemoryEnabledSnapshot; },
      setEnabled(enabled) {
        const next = Boolean(enabled);
        if (next === effortMemoryEnabledSnapshot) return;
        effortMemoryEnabledSnapshot = next;
        writeRaw(EFFORT_MEMORY_ENABLED_KEY, next ? '1' : '0');
        notifyListeners(effortMemoryEnabledListeners);
      },
      reload() {
        const next = parseEffortMemoryEnabled(readRaw(EFFORT_MEMORY_ENABLED_KEY));
        if (next === effortMemoryEnabledSnapshot) return;
        effortMemoryEnabledSnapshot = next;
        notifyListeners(effortMemoryEnabledListeners);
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
        writeRaw(SECTION_STORAGE_KEY, JSON.stringify(collapsedSnapshot));
        notifyListeners(collapsedListeners);
      },
      reload() {
        const next = parseCollapsed(readRaw(SECTION_STORAGE_KEY));
        if (JSON.stringify(next) === JSON.stringify(collapsedSnapshot)) return;
        collapsedSnapshot = next;
        notifyListeners(collapsedListeners);
      }
    };

    // -------------------------------------------------------------------------
    // Model capability info for the hover card (context window + input kinds)
    // -------------------------------------------------------------------------
    // The browser catalog projection carries only id/name/description/reasoning/
    // badge. Context capacity and input modalities live on the Host's resolved
    // model info, so the Host half exposes them over a same-origin route.
    const MODEL_INFO_PATH = 'api/dsh-model-favorites/model-info';
    const MODEL_INFO_TTL_MS = 5 * 60 * 1000;
    const MODEL_INFO_RETRY_MS = 30 * 1000;
    const MODALITY_ORDER = ['text', 'image', 'audio', 'video', 'pdf'];
    const MODALITY_LABEL_KEYS = {
      text: 'modalityText',
      image: 'modalityImage',
      audio: 'modalityAudio',
      video: 'modalityVideo',
      pdf: 'modalityPdf'
    };

    let modelInfoSnapshot = { status: 'idle', byKey: null, error: null, at: 0 };
    const modelInfoListeners = new Set();
    let modelInfoInflight = null;

    function modelInfoKey(provider, model) {
      return `${provider}\u0000${model}`;
    }

    function setModelInfo(patch) {
      modelInfoSnapshot = { ...modelInfoSnapshot, ...patch };
      notifyListeners(modelInfoListeners);
    }

    function parseModelInfo(body) {
      const byKey = new Map();
      const items = Array.isArray(body?.items) ? body.items : [];
      for (const item of items) {
        if (item === null || typeof item !== 'object') continue;
        const provider = typeof item.provider === 'string' ? item.provider : '';
        const model = typeof item.model === 'string' ? item.model : '';
        if (provider === '' || model === '') continue;
        const contextWindow = typeof item.contextWindow === 'number'
          && Number.isFinite(item.contextWindow) && item.contextWindow > 0
          ? item.contextWindow
          : undefined;
        const inputModalities = Array.isArray(item.inputModalities)
          ? item.inputModalities.filter(kind => typeof kind === 'string' && kind !== '')
          : [];
        if (contextWindow === undefined && inputModalities.length === 0) continue;
        byKey.set(modelInfoKey(provider, model), {
          ...(contextWindow === undefined ? {} : { contextWindow }),
          inputModalities
        });
      }
      return byKey;
    }

    function hasModelInfo(info) {
      return info !== undefined
        && (info.contextWindow !== undefined || info.inputModalities.length > 0);
    }

    const modelInfoStore = {
      subscribe(listener) {
        modelInfoListeners.add(listener);
        return () => { modelInfoListeners.delete(listener); };
      },
      getSnapshot() { return modelInfoSnapshot; },
      ensure() {
        if (modelInfoInflight !== null) return modelInfoInflight;
        if (modelInfoSnapshot.status === 'ready'
          && Date.now() - modelInfoSnapshot.at < MODEL_INFO_TTL_MS) return Promise.resolve(modelInfoSnapshot);
        if (modelInfoSnapshot.status === 'error'
          && Date.now() - modelInfoSnapshot.at < MODEL_INFO_RETRY_MS) return Promise.resolve(modelInfoSnapshot);
        if (typeof fetch !== 'function') return Promise.resolve(modelInfoSnapshot);
        setModelInfo({ status: 'loading', error: null });
        modelInfoInflight = fetch(MODEL_INFO_PATH, { cache: 'no-store', headers: { accept: 'application/json' } })
          .then(response => {
            if (!response.ok) throw new Error(`model info route returned ${response.status}`);
            return response.json();
          })
          .then(body => {
            setModelInfo({ status: 'ready', byKey: parseModelInfo(body), error: null, at: Date.now() });
            return modelInfoSnapshot;
          })
          .catch(error => {
            setModelInfo({ status: 'error', byKey: null, error: String(error?.message ?? error), at: Date.now() });
            return modelInfoSnapshot;
          })
          .finally(() => { modelInfoInflight = null; });
        return modelInfoInflight;
      }
    };

    function formatContextWindow(value) {
      if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) return '';
      if (value >= 1_000_000) {
        const scaled = value / 1_000_000;
        return `${scaled >= 10 ? Math.round(scaled) : scaled.toFixed(1).replace(/\.0$/, '')}M`;
      }
      if (value >= 1_000) {
        const scaled = value / 1_000;
        return `${scaled >= 10 ? Math.round(scaled) : scaled.toFixed(1).replace(/\.0$/, '')}K`;
      }
      return String(Math.round(value));
    }

    function modalityLabel(kind, translate) {
      const key = MODALITY_LABEL_KEYS[kind];
      return key === undefined ? kind : translate(key);
    }

    function placeInfoCard(rect) {
      const width = 260;
      const height = 164;
      const margin = 8;
      const gap = 8;
      let left;
      let top = rect.top - 4;
      let side = 'right';
      if (window.innerWidth - rect.right - margin >= width) {
        left = rect.right + gap;
      } else if (rect.left - margin >= width) {
        left = rect.left - width - gap;
        side = 'left';
      } else {
        left = Math.max(margin, Math.min(rect.left, window.innerWidth - width - margin));
        top = rect.bottom + 6;
        side = 'below';
        if (top + height > window.innerHeight - margin) {
          top = Math.max(margin, rect.top - height - 6);
          side = 'above';
        }
      }
      return {
        left,
        side,
        top: Math.max(margin, Math.min(top, window.innerHeight - height - margin))
      };
    }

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

    // DSH keeps its last good provider groups while refreshing the shared model
    // catalog. Only a cold load with nothing to show may replace the list; a
    // background refresh must leave the usable rows on screen.
    function blocksCatalogWithLoadingState(stateStatus, groupCount, error) {
      return error === null && groupCount === 0
        && (stateStatus === 'loading' || stateStatus === 'idle');
    }

    function showsColdCatalogLoader(stateStatus, groupCount) {
      return stateStatus === 'loading' && groupCount === 0;
    }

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
    // Glyphs: inline SVG on one 16 grid, 1.5 stroke, inherits currentColor.
    // -------------------------------------------------------------------------
    function starPath() {
      return 'M8 1.8l1.9 3.9 4.3.6-3.1 3 .7 4.3L8 11.7l-3.8 2 .7-4.3-3.1-3 4.3-.6z';
    }

    function StarIcon({ filled }) {
      return h('svg', {
        viewBox: '0 0 16 16', width: 14, height: 14, 'aria-hidden': true,
        style: {
          display: 'block', flex: '0 0 auto',
          fill: filled ? 'currentColor' : 'none',
          stroke: 'currentColor', strokeWidth: 1.5, strokeLinejoin: 'round'
        }
      }, h('path', { d: starPath() }));
    }

    function CheckIcon() {
      return h('svg', { viewBox: '0 0 16 16', width: 16, height: 16, 'aria-hidden': true,
        style: { display: 'block', flex: '0 0 auto', fill: 'none', stroke: 'currentColor', strokeWidth: 1.5, strokeLinecap: 'round', strokeLinejoin: 'round' } },
      h('path', { d: 'M3.2 8.4l3 3 6.6-7.2' }));
    }

    function ClockIcon() {
      return h('svg', { viewBox: '0 0 16 16', width: 14, height: 14, 'aria-hidden': true,
        style: { display: 'block', flex: '0 0 auto', fill: 'none', stroke: 'currentColor', strokeWidth: 1.5, strokeLinecap: 'round', strokeLinejoin: 'round' } },
      h('circle', { cx: 8, cy: 8, r: 6.2 }),
      h('path', { d: 'M8 4.6v3.8l2.8 1.7' }));
    }

    function DragHandleIcon() {
      return h('svg', { viewBox: '0 0 16 16', width: 12, height: 12, 'aria-hidden': true,
        style: { display: 'block', flex: '0 0 auto', fill: 'currentColor' } },
      h('circle', { cx: 5.5, cy: 4, r: 1.15 }), h('circle', { cx: 10.5, cy: 4, r: 1.15 }),
      h('circle', { cx: 5.5, cy: 8, r: 1.15 }), h('circle', { cx: 10.5, cy: 8, r: 1.15 }),
      h('circle', { cx: 5.5, cy: 12, r: 1.15 }), h('circle', { cx: 10.5, cy: 12, r: 1.15 }));
    }

    function ChevronIcon({ open }) {
      return h('svg', { viewBox: '0 0 16 16', width: 14, height: 14, 'aria-hidden': true,
        style: { display: 'block', flex: '0 0 auto', fill: 'none', stroke: 'currentColor', strokeWidth: 1.5, strokeLinecap: 'round', strokeLinejoin: 'round',
          transform: open ? 'rotate(180deg)' : 'none', transition: 'transform 120ms ease' } },
      h('path', { d: 'M4 6.2 8 10.2 12 6.2' }));
    }

    function BackIcon() {
      return h('svg', { viewBox: '0 0 16 16', width: 14, height: 14, 'aria-hidden': true,
        style: { display: 'block', flex: '0 0 auto', fill: 'none', stroke: 'currentColor', strokeWidth: 1.5, strokeLinecap: 'round', strokeLinejoin: 'round' } },
      h('path', { d: 'M9.8 3.8 5.6 8l4.2 4.2' }));
    }

    // The compact composer seat: DSH's shipped selector swaps the model text for
    // a 16px glyph when the row cannot fit it. This is the plugin's own model
    // catalog glyph, drawn here because plugins cannot import the Harness icon
    // set. A database silhouette reads as "model catalog"; a pin-ring chip was
    // mistaken for a settings gear at 16px.
    function ModelIcon() {
      return h('svg', { viewBox: '0 0 16 16', width: 16, height: 16, 'aria-hidden': true,
        style: { display: 'block', flex: '0 0 auto', fill: 'none', stroke: 'currentColor', strokeWidth: 1.5, strokeLinecap: 'round', strokeLinejoin: 'round' } },
      h('ellipse', { cx: 8, cy: 4.4, rx: 4.6, ry: 1.9 }),
      h('path', { d: 'M3.4 4.4v7.2c0 1.05 2.06 1.9 4.6 1.9s4.6-.85 4.6-1.9V4.4' }),
      h('path', { d: 'M3.4 8c0 1.05 2.06 1.9 4.6 1.9s4.6-.85 4.6-1.9' }));
    }

    function CloseIcon() {
      return h('svg', { viewBox: '0 0 16 16', width: 12, height: 12, 'aria-hidden': true,
        style: { display: 'block', fill: 'none', stroke: 'currentColor', strokeWidth: 1.5, strokeLinecap: 'round' } },
      h('path', { d: 'M4.5 4.5l7 7M11.5 4.5l-7 7' }));
    }
    // Capability glyphs for the hover card. Inline because plugins cannot import
    // the Harness icon set; one stroke weight keeps them consistent at 16px.
    function ModalityIcon({ kind }) {
      const common = { viewBox: '0 0 16 16', width: 16, height: 16, 'aria-hidden': true,
        style: { display: 'block', flex: '0 0 auto', fill: 'none', stroke: 'currentColor', strokeWidth: 1.5, strokeLinecap: 'round', strokeLinejoin: 'round' } };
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

    // -------------------------------------------------------------------------
    // Styles
    // -------------------------------------------------------------------------
    const CSS = `
/* DSH's CSS has no universal border-box reset, so state it here: without it a
   width:100% row plus its own padding overflows the menu and the row-end star
   is clipped by the menu's overflow:hidden. */
.mfp-menu,.mfp-trigger,.mfp-section,.mfp-section-button,.mfp-row,.mfp-effort-row,.mfp-search,.mfp-status,.mfp-foot,.mfp-info{box-sizing:border-box}
/* =========================================================================
   Trigger: the shipped composer model chip's geometry (ModelSelect.module.css:
   28px high, 13/20, label-secondary, sm radius, 4px gap). Provider and effort
   are this plugin's additions, so they must collapse before the model name.
   ========================================================================= */
.mfp-root{display:inline-flex;flex:0 1 auto;min-width:0;max-width:100%}
.mfp-trigger{display:inline-flex;align-items:center;gap:4px;min-width:0;max-width:360px;height:28px;
  padding:0 4px 0 8px;border:0;border-radius:var(--dsw-radius-sm,8px);background:transparent;
  color:var(--dsw-alias-label-secondary);font:inherit;font-size:13px;line-height:20px;font-weight:400;
  cursor:pointer;transition:background-color 100ms var(--ds-ease-in-out,ease)}
.mfp-trigger:hover:not(:disabled){background:var(--dsw-alias-interactive-bg-hover,var(--dsw-alias-bg-layer-2))}
.mfp-trigger:focus-visible{outline:none;box-shadow:0 0 0 2px var(--dsw-focus-ring-color,var(--dsw-alias-brand-primary))}
.mfp-trigger:disabled{cursor:default;opacity:.6}
/* The composer's own compact variables toggle on *fit*, not width: when the
   trailing control group wraps to its own line they can switch back off, so a
   seat that only consumes them collapses to an icon at one width and shows the
   model name again at a narrower one. Stage the collapse from the row
   container instead (the same inline-size container DSH's own chips query),
   and keep the absolute 360px cap so the row can wrap instead of overflowing
   the composer card. Outside a composer there is no container ancestor and
   none of these rules match. */
.mfp-trigger-icon{display:none;flex:0 0 auto;width:16px;height:16px;align-items:center;justify-content:center}
.mfp-trigger-icon svg{display:block;width:16px;height:16px}
.mfp-trigger-provider{display:inline;flex:0 100000 auto;min-width:0;
  max-width:10em;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;
  color:var(--dsw-alias-label-caption);font-size:11px;line-height:16px}
.mfp-trigger-label{display:block;flex:1 1 auto;min-width:0;
  overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
/* The shipped selector's fallback renders an optional catalog model.badge
   beside the name: before it in the trigger, after it in menus. Reuse the
   shipped Tag geometry and tones so provider badges look unchanged. */
.mfp-label-badged{display:inline-flex;align-items:center;gap:4px;min-width:0;max-width:100%;
  vertical-align:baseline}
.mfp-label-name{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.mfp-model-badge{display:inline-flex;align-items:center;flex:none;border-radius:999px;
  corner-shape:round;padding:1px 8px;font-size:11px;line-height:17px;font-weight:500;
  white-space:nowrap}
.mfp-model-badge[data-tone="outline"]{border:0.5px solid var(--dsw-alias-border-l4);
  color:var(--dsw-alias-label-tertiary)}
.mfp-model-badge[data-tone="solid"]{background:var(--dsw-alias-label-primary);
  color:var(--dsw-alias-bg-layer-3)}
.mfp-model-badge[data-tone="neutral"]{background:var(--dsw-alias-bg-module-platform);
  color:var(--dsw-alias-label-secondary)}
.mfp-model-badge[data-tone="quiet"]{color:var(--dsw-alias-label-tertiary)}
.mfp-model-badge[data-tone="success"]{
  background:color-mix(in srgb,var(--dsw-alias-state-success-primary) 10%,transparent);
  color:var(--dsw-alias-state-success-primary)}
.mfp-model-badge[data-tone="info"]{
  background:color-mix(in srgb,var(--dsw-alias-state-business-primary) 10%,transparent);
  color:var(--dsw-alias-state-business-primary)}
.mfp-model-badge[data-tone="warning"]{
  background:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 12%,transparent);
  color:var(--dsw-alias-state-warn-primary)}
.mfp-model-badge[data-tone="danger"]{
  background:color-mix(in srgb,var(--dsw-alias-state-error-primary) 10%,transparent);
  color:var(--dsw-alias-state-error-primary)}
.mfp-trigger-effort{display:inline;flex:0 1000 auto;min-width:0;
  max-width:8em;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;
  color:var(--dsw-alias-label-caption);font-size:12px;line-height:18px}
.mfp-trigger-team{display:inline-flex;flex:0 0 auto;align-items:center;justify-content:center}
.mfp-trigger-team svg{display:block}
.mfp-trigger-team-mode:not(:disabled) :is(.mfp-trigger-team,.mfp-trigger-effort,.mfp-trigger-chevron,.mfp-trigger-icon){
  color:var(--dsw-alias-button-info-fill,var(--dsw-alias-state-business-primary))}
.mfp-trigger-chevron{display:inline-flex;flex:0 0 auto;color:var(--dsw-alias-label-caption)}
.mfp-trigger-chevron svg{width:12px;height:12px}
/* Provider first, then effort, then the model name, then the icon. The last
   cut is 520px, not 400: the composer's minimum card width keeps the row
   around 460-500px at the narrowest usable window, so a lower threshold would
   never be reached and the name would persist instead of becoming a button. */
@container (max-width:640px){.mfp-trigger-provider{display:none}}
@container (max-width:560px){.mfp-trigger-effort{display:none}}
@container (max-width:520px){
  .mfp-trigger-provider,.mfp-trigger-label,.mfp-trigger-effort,.mfp-trigger-team{display:none}
  .mfp-trigger-icon{display:inline-flex}
}
/* =========================================================================
   Menu: the shared DSH menu material (ui-primitives Menu; the same recipe is
   copied in TaskMenu.module.css and ModelSelect.module.css). Translucent
   --dsw-specific-menu, 40px backdrop blur, prominent elevation whose hairline
   takes --dsw-elevation-stroke-color (l1 here, l3 in dark via
   [data-menu-material]), 4px inset and the lg radius. z-index 1100 is DSH's
   portaled-menu layer; tooltip portals stay above it.
   ========================================================================= */
.mfp-menu{position:fixed;z-index:1100;display:flex;flex-direction:column;overflow:hidden;
  padding:4px 0;border:0;border-radius:var(--dsw-radius-lg,16px);
  background:var(--dsw-specific-menu,var(--dsw-alias-bg-layer-1));
  color:var(--dsw-alias-label-primary);font-size:13px;line-height:20px;
  -webkit-backdrop-filter:var(--dsw-menu-backdrop-filter,blur(40px) saturate(150%));
  backdrop-filter:var(--dsw-menu-backdrop-filter,blur(40px) saturate(150%));
  --dsw-elevation-stroke-color:var(--dsw-alias-border-l1);
  /* The native scrollbar is hidden; the list draws its own overlay thumb so it
     never reserves a gutter (the group band can reach the menu edge). */
  box-shadow:var(--dsw-elevation-prominent,0 3px 8px rgba(0,0,0,.04),0 0 20px rgba(0,0,0,.05));
  animation:mfp-menu-in 120ms var(--ds-ease-in-out,ease);
  transition:height 120ms var(--ds-ease-in-out,ease)}
.mfp-menu:focus{outline:none}
/* No bottom margin here: the sticky group band must sit flush against the
   search's border, otherwise the 2px gap shows rows sliding through it. */
.mfp-search{display:flex;flex:none;align-items:center;gap:6px;padding:4px 12px 6px;margin:0;
  border-bottom:0.5px solid var(--dsw-alias-border-l1)}
.mfp-search input{flex:1 1 auto;min-width:0;border:0;background:transparent;color:inherit;
  font:inherit;font-size:12px;line-height:18px;outline:none}
.mfp-search input:focus-visible{box-shadow:inset 0 -1px 0 var(--dsw-alias-brand-primary)}
.mfp-search input::placeholder{color:var(--dsw-alias-label-caption)}
.mfp-search-clear{flex:0 0 auto;display:inline-flex;align-items:center;justify-content:center;
  width:24px;height:24px;padding:0;border:0;border-radius:999px;background:transparent;
  color:var(--dsw-alias-label-secondary);cursor:pointer}
.mfp-search-clear:hover{background:var(--dsw-alias-interactive-bg-hover,var(--dsw-alias-bg-layer-2));
  color:var(--dsw-alias-label-primary)}
.mfp-search-clear:focus-visible{outline:none;box-shadow:0 0 0 2px var(--dsw-focus-ring-color,var(--dsw-alias-brand-primary))}
@media (pointer:coarse){.mfp-search input{font-size:16px}}
/* DSH's global scrollbar skin (ui-theme styles/scrollbar.css) owns the bar;
   only the elevated-surface thumb pair is rebound here. */
/* The body must be the sticky scrollport, not a content-height flex item that
   the menu's overflow:hidden merely clips. flex: 1 1 0 lets it take the menu's
   leftover height; the component also gives the menu an explicit height
   (fitMenu) because a flex column whose only height is a max-height can still
   size children from content in Chromium. No top padding: the header band owns
   the first 9px and must sit flush under the search border. */
.mfp-scroll-wrap{position:relative;display:flex;flex:1 1 0;flex-direction:column;min-height:0}
.mfp-scroll-wrap-auto{flex:0 0 auto}
.mfp-body{flex:1 1 0;min-height:0;min-width:0;overflow-x:hidden;overflow-y:auto;
  padding:0;overscroll-behavior:contain;
  scrollbar-width:none;-ms-overflow-style:none}
.mfp-body::-webkit-scrollbar{width:0;height:0}
.mfp-scroll-thumb{position:absolute;top:0;right:2px;z-index:2;width:4px;border-radius:999px;
  background:var(--dsw-alias-scrollbar-bg-l2,var(--dsw-alias-border-l2));
  opacity:0;pointer-events:none;transition:opacity 120ms var(--ds-ease-in-out,ease)}
.mfp-scroll-wrap:hover .mfp-scroll-thumb{opacity:1}
/* Keep the sticky header's containing block explicit (DSH's MenuGroup does the
   same with position:relative). */
.mfp-group{position:relative}
/* A group caption is a section heading: 14/20 semibold over the 13/20 regular
   rows, in the provider's own casing. The structural separation is the sticky
   header band (DSH's --dsw-alias-menu-group-header-fill, the token the shipped
   MenuGroup pins its headings with), not more font size or a case transform.
   The band is a plain div, mirroring DSH's sticky MenuGroup heading; the
   clickable control is a full-width button inside it. Keeping sticky
   positioning on a button was the fragile part of the previous attempt. */
.mfp-section{position:sticky;top:0;z-index:1;width:100%;border:0;border-radius:0;
  /* Solid surface first: rows scrolling behind the sticky band must not show
     through it. The group fill and hover tint are layered on top. */
  background-color:var(--dsw-specific-menu,var(--dsw-alias-bg-layer-1));
  background-image:linear-gradient(var(--dsw-alias-menu-group-header-fill,transparent),var(--dsw-alias-menu-group-header-fill,transparent)),
    linear-gradient(var(--dsw-alias-interactive-bg-hover,transparent),var(--dsw-alias-interactive-bg-hover,transparent));
  color:var(--dsw-alias-label-primary)}
.mfp-section-button{display:flex;align-items:center;gap:6px;width:100%;padding:6px 12px;
  border:0;border-radius:0;background:transparent;color:inherit;
  font:inherit;font-size:14px;line-height:20px;font-weight:600;letter-spacing:0;text-transform:none;
  text-align:left;cursor:pointer}
/* Tint over the opaque band so a hovered/focused sticky header does not become
   see-through. The tint sits on the button, not on the parent: a parent
   :focus-within tint stayed dark after a mouse click (read as a permanent
   shadow), whereas :focus-visible only follows keyboard focus. */
.mfp-section-button:hover,.mfp-section-button:focus-visible{
  background-image:linear-gradient(var(--dsw-alias-interactive-bg-hover),var(--dsw-alias-interactive-bg-hover))}
.mfp-section-button:focus-visible{outline:none;
  box-shadow:inset 0 0 0 2px var(--dsw-focus-ring-color,var(--dsw-alias-brand-primary))}
/* OpenChamber groups are divided by a very light rule. l2, not l1: DSH's own
   menu separators use l2 because l1 is near-invisible on the menu surface. */
.mfp-group + .mfp-group{margin-top:0;border-top:1px solid var(--dsw-alias-border-l2)}
/* Lighter than the group-to-group rule: the heading and its rows belong
   together, but the rows still need a clear start. */
.mfp-group-rule{height:0;margin:0 12px;border-top:0.5px solid var(--dsw-alias-border-l1)}
/* Hover details: the same menu material at tooltip size. One z-index above
   the menu (both portal to body); pointer-events none so it never steals the
   row the pointer is on. */
.mfp-info{position:fixed;z-index:1101;width:260px;max-width:calc(100vw - 16px);
  padding:10px 12px;border:0;border-radius:var(--dsw-radius-md,12px);
  background:var(--dsw-specific-menu,var(--dsw-alias-bg-layer-1));
  color:var(--dsw-alias-label-primary);font-size:12px;line-height:18px;pointer-events:auto;
  -webkit-backdrop-filter:var(--dsw-menu-backdrop-filter,blur(40px) saturate(150%));
  backdrop-filter:var(--dsw-menu-backdrop-filter,blur(40px) saturate(150%));
  --dsw-elevation-stroke-color:var(--dsw-alias-border-l1);
  /* Softer than a menu: a hover card that appears while moving across rows
     should not feel like a second dialog. */
  box-shadow:var(--dsw-elevation-panel,0 2px 8px rgba(0,0,0,.08));
  animation:mfp-card-in 120ms var(--ds-ease-in-out,ease)}
/* Extend the card's hover area back to the row across the placement gap, so
   the pointer can leave the row for the card without a dead zone. */
.mfp-info::before{content:'';position:absolute;pointer-events:auto}
.mfp-info[data-side="right"]::before{left:-10px;top:-4px;bottom:-4px;width:10px}
.mfp-info[data-side="left"]::before{right:-10px;top:-4px;bottom:-4px;width:10px}
.mfp-info[data-side="below"]::before{top:-10px;left:-4px;right:-4px;height:10px}
.mfp-info[data-side="above"]::before{bottom:-10px;left:-4px;right:-4px;height:10px}
.mfp-info-title{margin-bottom:4px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;
  font-size:13px;line-height:18px;font-weight:500}
.mfp-info-row{display:flex;align-items:center;justify-content:space-between;gap:10px;min-height:20px}
.mfp-info-row + .mfp-info-row{margin-top:2px}
.mfp-info-label{flex:none;color:var(--dsw-alias-label-secondary)}
.mfp-info-value{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;
  color:var(--dsw-alias-label-primary);font-variant-numeric:tabular-nums}
.mfp-info-provider-name{text-align:right}
.mfp-info-capability{flex:none;padding:1px 6px;border:0.5px solid var(--dsw-alias-border-l2);
  border-radius:999px;color:var(--dsw-alias-label-secondary);font-size:11px;line-height:16px}
.mfp-info-modalities{display:inline-flex;align-items:center;gap:6px;color:var(--dsw-alias-label-secondary)}
.mfp-modality{display:inline-flex;align-items:center;justify-content:center;width:16px;height:16px}
.mfp-modality svg{display:block;width:16px;height:16px}
/* Tiny DSH-style tooltip for one modality glyph inside the details card. */
.mfp-tip{position:fixed;z-index:1102;transform:translate(-50%,-100%);padding:4px 8px;
  border-radius:var(--dsw-radius-sm,8px);background:var(--dsw-alias-tooltip-bg,#2c2c2e);
  color:var(--dsw-alias-tooltip-label,#fff);font-size:11px;line-height:16px;white-space:nowrap;
  pointer-events:none;box-shadow:0 2px 6px rgba(0,0,0,.14);
  animation:mfp-tip-in 80ms var(--ds-ease-in-out,ease)}
.mfp-section-leading{display:inline-flex;flex:0 0 18px;width:18px;height:20px;align-items:center;justify-content:center}
.mfp-section-name{flex:1 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;
  /* Accent ink, by an explicit product decision: a group name must read as a
     heading above the rows. --dsw-alias-link is the only accent text token the
     theme exposes; it follows the theme (no literal hue is hardcoded), at the
     cost that a theme recolouring links also recolours this heading. Fall back
     to the primary label when the token is absent. */
  color:var(--dsw-alias-link,var(--dsw-alias-label-primary));font-weight:600}
.mfp-section-star{display:inline-flex;flex:0 0 auto;color:var(--dsw-alias-brand-primary)}
.mfp-section-clock{display:inline-flex;flex:0 0 auto;color:var(--dsw-alias-label-secondary)}
.mfp-section-grip{display:inline-flex;color:var(--dsw-alias-label-tertiary);opacity:0;
  cursor:grab;user-select:none;transition:opacity 120ms var(--ds-ease-in-out,ease)}
.mfp-section-grip:active{cursor:grabbing}
.mfp-section-button:hover .mfp-section-grip,.mfp-section-button:focus-visible .mfp-section-grip{opacity:1}
.mfp-section-chevron{margin-left:auto;display:inline-flex;flex:0 0 auto;color:var(--dsw-alias-label-tertiary);
  opacity:.35;transition:opacity 90ms ease,transform 120ms ease}
/* Drag affordances: visible on hover or keyboard focus, not on touch. */
.mfp-drag-handle{display:inline-flex;flex:0 0 auto;align-items:center;justify-content:center;
  width:18px;height:20px;padding:0;border:0;border-radius:var(--dsw-radius-xs,4px);
  background:transparent;color:var(--dsw-alias-label-tertiary);cursor:grab;opacity:0;
  transition:opacity 90ms ease,background-color 90ms ease,color 90ms ease}
.mfp-drag-handle:active{cursor:grabbing}
.mfp-row:hover .mfp-drag-handle,.mfp-row:focus-within .mfp-drag-handle,
.mfp-section-button:hover .mfp-drag-handle,.mfp-section-button:focus-within .mfp-drag-handle,
.mfp-drag-handle:focus-visible{opacity:1}
.mfp-drag-handle:hover{background:var(--dsw-alias-interactive-bg-hover,var(--dsw-alias-bg-layer-2));
  color:var(--dsw-alias-label-primary)}
.mfp-section-drop{background-image:linear-gradient(var(--dsw-alias-brand-primary),var(--dsw-alias-brand-primary));
  background-size:100% 2px;background-position:bottom;background-repeat:no-repeat;background-color:transparent}
.mfp-row-drop{box-shadow:inset 0 -2px 0 var(--dsw-alias-brand-primary)}
.mfp-row-context{flex:0 0 auto;color:var(--dsw-alias-label-tertiary);font-size:11px;line-height:16px;
  font-variant-numeric:tabular-nums;white-space:nowrap}
.mfp-row-thinking{display:none;flex:0 0 auto;min-width:3.5em;max-width:6.5em;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;
  padding:1px 6px;border:0.5px solid var(--dsw-alias-border-l2);border-radius:999px;
  background:transparent;color:var(--dsw-alias-label-secondary);font:inherit;font-size:11px;
  line-height:16px;text-align:center;cursor:pointer}
/* The chip is an affordance of the active row. Visibility is derived from row
   state in CSS (:hover, keyboard [data-hl="1"], selected aria-selected), not
   from the keyboard highlight index. That index starts at 0 and pointer hover
   deliberately never writes it, so gating the chip on index === highlight left
   only the first row showing its thinking level and hid every other row's
   remembered level until it was selected. */
.mfp-row:hover .mfp-row-thinking,
.mfp-row[data-hl="1"] .mfp-row-thinking,
.mfp-row[aria-selected="true"] .mfp-row-thinking{display:inline-flex;align-items:center;justify-content:center}
.mfp-row-thinking:hover{background:var(--dsw-alias-interactive-bg-hover,var(--dsw-alias-bg-layer-2));
  color:var(--dsw-alias-label-primary)}
.mfp-section:hover .mfp-section-chevron,.mfp-section-button:focus-visible .mfp-section-chevron,
.mfp-section-button[aria-expanded="false"] .mfp-section-chevron{opacity:1}
/* Selection is the trailing check, not weight: DSH menu rows keep 400. */
/* Pointer highlight is a CSS :hover with no transition: a row fill that fades
   in behind the cursor reads as lag. [data-hl] remains for keyboard navigation. */
.mfp-row{position:relative;display:flex;align-items:center;gap:6px;width:calc(100% - 8px);min-height:34px;margin:0 4px;
  padding:6px 8px;border:0;border-radius:var(--dsw-radius-md,12px);background:transparent;color:inherit;
  font:inherit;font-size:13px;line-height:20px;text-align:left;cursor:pointer;box-shadow:none;
  transition:none}
.mfp-row-dragging{opacity:.42}
/* A single glowing insertion line, matching the provider drag affordance. */
.mfp-row-drop-before::before,.mfp-row-drop-after::after{content:'';position:absolute;left:-4px;right:-4px;
  z-index:3;height:2px;border-radius:2px;background:var(--dsw-alias-brand-primary);
  box-shadow:0 0 8px var(--dsw-alias-brand-primary);pointer-events:none}
.mfp-row-drop-before::before{top:-2px}
.mfp-row-drop-after::after{bottom:-2px}
.mfp-row:hover{background:var(--dsw-alias-interactive-bg-hover,var(--dsw-alias-bg-layer-2));
  background:color-mix(in srgb,var(--dsw-alias-interactive-bg-hover) 55%,transparent)}
/* Keyboard highlight is a distinct ring, not the same fill as pointer hover. */
.mfp-row[data-hl="1"]{background:var(--dsw-alias-interactive-bg-hover,var(--dsw-alias-bg-layer-2));
  background:color-mix(in srgb,var(--dsw-alias-interactive-bg-hover) 55%,transparent);
  box-shadow:inset 0 0 0 1.5px var(--dsw-focus-ring-color,var(--dsw-alias-brand-primary))}
.mfp-row-leading{display:inline-flex;flex:0 0 18px;width:18px;height:20px}
/* A small floating chip, not a duplicate full row: the insertion line carries
   the vertical intent while this follows the pointer. */
.mfp-drag-ghost{position:fixed;left:-1000px;top:-1000px;display:inline-flex;align-items:center;gap:6px;
  max-width:220px;padding:5px 9px;border:0.5px solid var(--dsw-alias-border-l2);
  border-radius:var(--dsw-radius-sm,8px);background:var(--dsw-specific-menu,var(--dsw-alias-bg-layer-1));
  color:var(--dsw-alias-label-primary);font-size:12px;line-height:18px;white-space:nowrap;
  overflow:hidden;text-overflow:ellipsis;box-shadow:var(--dsw-elevation-panel,0 2px 8px rgba(0,0,0,.12));
  pointer-events:none}
.mfp-drag-ghost::before{content:'⋮⋮';letter-spacing:-2px;color:var(--dsw-alias-label-tertiary)}
.mfp-row-label{flex:1 1 auto;min-width:0;display:flex;align-items:center;gap:6px;overflow:hidden}
.mfp-row-check{flex:0 0 auto;display:inline-flex;align-items:center;justify-content:center;
  width:14px;height:14px;color:var(--dsw-alias-label-primary)}
.mfp-row-check svg{width:14px;height:14px}
.mfp-star{flex:0 0 auto;display:inline-flex;align-items:center;justify-content:center;width:22px;height:22px;
  padding:0;border:0;border-radius:var(--dsw-radius-xs,4px);background:transparent;
  color:var(--dsw-alias-label-tertiary);cursor:pointer;opacity:0;
  transition:opacity 90ms ease,color 90ms ease,background-color 100ms ease}
.mfp-row:hover .mfp-star,.mfp-row[data-hl="1"] .mfp-star,.mfp-star:focus-visible,.mfp-star[aria-pressed="true"]{opacity:1}
.mfp-star:hover{color:var(--dsw-alias-brand-primary)}
.mfp-star:focus-visible{outline:none;box-shadow:0 0 0 2px var(--dsw-focus-ring-color,var(--dsw-alias-brand-primary))}
.mfp-star[aria-pressed="true"]{color:var(--dsw-alias-brand-primary)}
/* A touch screen has no hover, so the star must be visible and tappable without
   one. 28px is the smallest comfortable target inside the 34px row. */
@media (hover:none),(pointer:coarse){
  .mfp-star{opacity:1;width:28px;height:28px}
  .mfp-row{min-height:36px}
  .mfp-row-thinking{display:inline-flex;align-items:center;justify-content:center;padding:1px 5px;max-width:5.5em}
  .mfp-drag-handle{visibility:hidden;pointer-events:none}
}
/* Settings row: owns its label and switch. */
.mfp-setting{display:flex;align-items:center;justify-content:space-between;gap:16px;
  padding:10px 0;color:var(--dsw-alias-label-primary)}
.mfp-setting-copy{min-width:0}
.mfp-setting-title{font-size:13px;line-height:20px;font-weight:500}
.mfp-setting-description{margin-top:2px;color:var(--dsw-alias-label-tertiary);
  font-size:11px;line-height:16px}
.mfp-switch{position:relative;flex:0 0 auto;width:36px;height:20px;padding:0;border:0;
  border-radius:999px;background:var(--dsw-alias-bg-layer-2);cursor:pointer;
  transition:background-color 120ms var(--ds-ease-in-out,ease)}
.mfp-switch[aria-checked="true"]{background:var(--dsw-alias-brand-primary)}
.mfp-switch-thumb{position:absolute;top:2px;left:2px;width:16px;height:16px;border-radius:50%;
  background:#fff;box-shadow:0 1px 2px rgba(0,0,0,.18);
  transition:transform 120ms var(--ds-ease-in-out,ease)}
.mfp-switch[aria-checked="true"] .mfp-switch-thumb{transform:translateX(16px)}
.mfp-switch:focus-visible{outline:none;box-shadow:0 0 0 2px var(--dsw-focus-ring-color,var(--dsw-alias-brand-primary))}
.mfp-status{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;
  min-height:96px;padding:14px 12px;color:var(--dsw-alias-label-tertiary);
  font-size:12px;line-height:18px;text-align:center}
.mfp-status-title{max-width:100%;overflow-wrap:anywhere;color:var(--dsw-alias-label-secondary);
  font-size:13px;line-height:19px;font-weight:500}
.mfp-status-detail{max-width:260px;overflow-wrap:anywhere;color:var(--dsw-alias-label-tertiary);
  font-size:11px;line-height:16px}
.mfp-status-error{color:var(--dsw-alias-state-error-primary)}
.mfp-status-error .mfp-status-title{color:inherit}
.mfp-retry,.mfp-clear-search{flex:0 0 auto;padding:2px 8px;border:0.5px solid var(--dsw-alias-border-l2);
  border-radius:var(--dsw-radius-sm,8px);background:transparent;color:var(--dsw-alias-label-primary);
  font:inherit;font-size:12px;line-height:18px;cursor:pointer}
.mfp-retry:focus-visible,.mfp-clear-search:focus-visible{outline:none;
  box-shadow:0 0 0 2px var(--dsw-focus-ring-color,var(--dsw-alias-brand-primary))}
.mfp-foot{flex:none;margin-top:0;padding:4px 0 0;border-top:0.5px solid var(--dsw-alias-border-l2)}
.mfp-foot:empty{display:none}
/* Plugin-owned settings pane, opened from a row of the options seat. */
.mfp-detail{display:flex;flex-direction:column;gap:2px;min-height:0;padding:0 4px 4px}
.mfp-detail>*{flex:0 0 auto}
.mfp-detail-head{position:sticky;top:0;z-index:1;display:flex;flex:none;align-items:center;
  gap:6px;padding:2px 2px 6px;
  background:var(--dsw-specific-menu,var(--dsw-alias-bg-layer-1))}
.mfp-back{display:inline-flex;flex:0 0 auto;align-items:center;justify-content:center;
  width:24px;height:24px;padding:0;border:0;border-radius:var(--dsw-radius-sm,8px);
  background:transparent;color:var(--dsw-alias-label-secondary);cursor:pointer}
.mfp-back:hover{background:var(--dsw-alias-interactive-bg-hover,var(--dsw-alias-bg-layer-2));
  color:var(--dsw-alias-label-primary)}
.mfp-back:focus-visible{outline:none;
  box-shadow:0 0 0 2px var(--dsw-focus-ring-color,var(--dsw-alias-brand-primary))}
.mfp-detail-title{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;
  color:var(--dsw-alias-label-primary);font-size:13px;line-height:20px;font-weight:500}
.mfp-detail-status{padding:2px 8px 6px;color:var(--dsw-alias-state-error-primary);
  font-size:12px;line-height:18px;overflow-wrap:anywhere}
.mfp-menu-error{display:flex;align-items:flex-start;justify-content:space-between;gap:8px;
  padding:6px 12px;border-bottom:0.5px solid var(--dsw-alias-border-l1);
  color:var(--dsw-alias-state-error-primary);font-size:12px;line-height:18px;overflow-wrap:anywhere}
.mfp-menu-error .mfp-retry{flex:0 0 auto}
.mfp-warning{display:flex;align-items:flex-start;justify-content:space-between;gap:8px;
  margin:0;padding:6px 12px;border-bottom:0.5px solid var(--dsw-alias-border-l1);
  color:var(--dsw-alias-state-error-primary);font-size:12px;line-height:18px;overflow-wrap:anywhere}
.mfp-warning .mfp-retry{flex:0 0 auto}
.mfp-effort-row{display:flex;align-items:center;gap:6px;width:calc(100% - 8px);min-height:34px;margin:0 4px;padding:6px 8px;border:0;
  border-radius:var(--dsw-radius-md,12px);background:transparent;color:inherit;font:inherit;
  font-size:13px;line-height:20px;text-align:left;cursor:pointer;
  transition:background-color 100ms var(--ds-ease-in-out,ease)}
.mfp-effort-row:hover{background:var(--dsw-alias-interactive-bg-hover,var(--dsw-alias-bg-layer-2))}
.mfp-effort-row:focus-visible{outline:none;background:var(--dsw-alias-interactive-bg-hover,var(--dsw-alias-bg-layer-2));
  box-shadow:inset 0 0 0 2px var(--dsw-focus-ring-color,var(--dsw-alias-brand-primary))}
.mfp-effort-value{margin-left:auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;
  color:var(--dsw-alias-label-tertiary)}
.mfp-dot{width:6px;height:6px;border-radius:50%;background:var(--dsw-alias-brand-primary);
  animation:mfp-pulse 1s ease-in-out infinite}
@keyframes mfp-pulse{0%,100%{opacity:.35}50%{opacity:1}}
@keyframes mfp-menu-in{from{opacity:0;transform:translateY(2px) scale(.995)}to{opacity:1;transform:none}}
@keyframes mfp-card-in{from{opacity:0;transform:translateY(2px) scale(.98)}to{opacity:1;transform:none}}
@keyframes mfp-tip-in{from{opacity:0;transform:translate(-50%,-100%) translateY(2px)}to{opacity:1;transform:translate(-50%,-100%)}}
@media (prefers-reduced-motion:reduce){
  .mfp-dot{animation:none;opacity:1}
  .mfp-menu,.mfp-info,.mfp-tip{animation:none;transition:none}
  .mfp-trigger,.mfp-section,.mfp-section-chevron,.mfp-drag-handle,.mfp-section-grip,
  .mfp-switch,.mfp-switch-thumb,
  .mfp-row,.mfp-row-thinking,.mfp-effort-row,.mfp-star,.mfp-scroll-thumb{transition:none}
  .mfp-trigger-chevron svg,.mfp-section-chevron svg{transition:none !important}
}
/* Typography: Source Han Sans is the default when DSH's text font is untouched;
   the component syncs --mfp-font-family from DSH's font setting and the resolved
   body font, so a user or beautification font wins. Sizes and weights above are
   unchanged. */
.mfp-trigger,.mfp-menu,.mfp-info,.mfp-tip,.mfp-setting,.mfp-drag-ghost{
  font-family:var(--mfp-font-family,var(--dsh-font-family-text,"Source Han Sans SC","Source Han Sans","Source Han Sans CN","Noto Sans CJK SC","Noto Sans SC","思源黑体",var(--dsw-font-family)))}
`;

    /**
     * Keep the plugin's font defaulting to Source Han Sans while still following
     * DSH's font setting and any beautification font. DSH writes the user's text
     * font to --dsh-font-family-text on body and keeps the built-in stack in
     * --dsh-font-family-text-default; a beautifier may instead replace the
     * resolved body font. We therefore use the user list when present, otherwise
     * prepend Source Han Sans only while the resolved body font is still the
     * built-in one.
     */
    function syncFontFamily() {
      if (typeof document === 'undefined' || document.body === null) return;
      try {
        const bodyStyle = getComputedStyle(document.body);
        const configured = bodyStyle.getPropertyValue('--dsh-font-family-text').trim();
        const defaultStack = bodyStyle.getPropertyValue('--dsh-font-family-text-default').trim();
        const computed = bodyStyle.fontFamily.trim();
        const defaultFirst = defaultStack.split(',')[0].trim();
        const isDefault = configured === ''
          && (computed === '' || defaultFirst === '' || computed.startsWith(defaultFirst));
        const family = isDefault
          ? `${SOURCE_HAN_STACK}, ${computed === '' ? 'sans-serif' : computed}`
          : (computed !== '' ? computed : (configured !== '' ? configured : SOURCE_HAN_STACK));
        const rootStyle = document.documentElement.style;
        // Do not rewrite an identical value: the sync observes <html>'s style
        // attribute, and an unconditional write would schedule itself forever.
        if (rootStyle.getPropertyValue('--mfp-font-family') !== family) {
          rootStyle.setProperty('--mfp-font-family', family);
        }
      } catch { /* the stylesheet's fallback stack still applies */ }
    }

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

    function useRecent() {
      return React.useSyncExternalStore(recent.subscribe, recent.getSnapshot);
    }

    function useProviderOrder() {
      return React.useSyncExternalStore(providerOrder.subscribe, providerOrder.getSnapshot);
    }

    function useEffortMemory() {
      return React.useSyncExternalStore(effortMemory.subscribe, effortMemory.getSnapshot);
    }

    function useEffortMemoryEnabled() {
      return React.useSyncExternalStore(effortMemoryEnabled.subscribe, effortMemoryEnabled.getSnapshot);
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
      const slotTranslate = typeof t === 'function' ? t : fallbackTranslate;
      // The seat's t can be bound to a locale snapshot taken before newer keys
      // or changed values existed. Infer the active language from a key the seat
      // already translates, then read the plugin's own dictionary for every
      // label (including the capability card).
      const uiLanguage = slotTranslate('favorites') === DICTS.zh.favorites ? 'zh' : 'en';
      const translate = React.useMemo(
        () => key => DICTS[uiLanguage]?.[key] ?? fallbackTranslate(key),
        [uiLanguage]
      );
      // modelDirectories is guaranteed to exist before the seat registers (see
      // apply); resolve on every render so a transient failure in directoryFor
      // can heal instead of being frozen as null for the component's lifetime.
      const directory = directoryOf(sessionId);
      const state = useDirectoryState(directory);
      const favoriteList = useFavorites();
      const recentList = useRecent();
      const providerOrderList = useProviderOrder();
      const effortMemoryMap = useEffortMemory();
      const effortMemoryEnabledValue = useEffortMemoryEnabled();
      const rememberedEffortFor = React.useCallback(entry => {
        if (!effortMemoryEnabledValue) return undefined;
        if (entry === null || entry === undefined) return undefined;
        const remembered = effortMemoryMap[effortMemoryKey(entry.provider, entry.model.id)];
        if (remembered === undefined) return undefined;
        const efforts = offeredEfforts(entry.provider, entry.model.reasoning);
        return efforts.some(level => level.id === remembered)
          ? remembered
          : undefined;
      }, [effortMemoryEnabledValue, effortMemoryMap]);
      const collapsedMap = React.useSyncExternalStore(collapsedStore.subscribe, collapsedStore.getSnapshot);
      const projection = typeof useProjection === 'function' ? useProjection('modelSelection') : undefined;
      const modelInfo = React.useSyncExternalStore(modelInfoStore.subscribe, modelInfoStore.getSnapshot);

      const [open, setOpen] = React.useState(false);
      const [pane, setPane] = React.useState('models');
      // A plugin-owned settings pane, opened from its row in the options list.
      const [detailPane, setDetailPane] = React.useState(null);
      const [query, setQuery] = React.useState('');
      const [highlight, setHighlight] = React.useState(0);
      const [highlightMode, setHighlightMode] = React.useState('pointer');
      const [error, setError] = React.useState(null);
      const [errorKind, setErrorKind] = React.useState(null);
      const [submitting, setSubmitting] = React.useState(false);
      const busy = submitting || state.pending !== null || state.status === 'selecting';
      const [anchor, setAnchor] = React.useState(null);
      const [menuHeight, setMenuHeight] = React.useState(null);
      const triggerRef = React.useRef(null);
      const menuRef = React.useRef(null);
      const backRef = React.useRef(null);
      // Latest fitMenu for callbacks that outlive the render that created them
      // (the pane opens asynchronously through the slots renderer).
      const fitMenuRef = React.useRef(null);
      const searchRef = React.useRef(null);
      const thumbRef = React.useRef(null);
      const [infoCard, setInfoCard] = React.useState(null);
      const [effortTarget, setEffortTarget] = React.useState(null);
      const [dragFavorite, setDragFavorite] = React.useState(null);
      const [dragProvider, setDragProvider] = React.useState(null);
      const [dropTarget, setDropTarget] = React.useState(null);
      const [favoriteDrop, setFavoriteDrop] = React.useState(null);
      const infoTimer = React.useRef(null);
      const infoHideTimer = React.useRef(null);
      const keyboardNavRef = React.useRef(false);
      const touchTimerRef = React.useRef(null);
      const touchStartRef = React.useRef(null);
      const touchOpenedRef = React.useRef(false);
      const previousRecentRef = React.useRef(recentList);
      const recentCurrentRef = React.useRef(null);
      const pendingFocusRef = React.useRef(null);
      const previousPaneRef = React.useRef('models');
      const pointerIndexRef = React.useRef(-1);
      const errorKindRef = React.useRef(null);
      const reportError = React.useCallback((message, kind) => {
        errorKindRef.current = kind;
        setError(message);
        setErrorKind(kind);
      }, []);
      const clearError = React.useCallback(kind => {
        if (kind !== undefined && errorKindRef.current !== kind) return;
        errorKindRef.current = null;
        setError(null);
        setErrorKind(null);
      }, []);
      // A favorite toggle inserts/removes the Favorites section, so the row
      // indices shift. Drop the JS highlight instead of letting it land on a
      // different row; the pointer's CSS :hover keeps the row under the cursor.
      const previousFavoritesRef = React.useRef(favoriteList);
      React.useEffect(() => {
        if (previousFavoritesRef.current === favoriteList) return;
        previousFavoritesRef.current = favoriteList;
        if (open) {
          setHighlight(-1);
          pointerIndexRef.current = -1;
        }
      }, [favoriteList, open]);

      React.useEffect(() => {
        if (previousRecentRef.current === recentList) return;
        previousRecentRef.current = recentList;
        if (open) {
          setHighlight(-1);
          pointerIndexRef.current = -1;
        }
      }, [recentList, open]);

      const cancelInfoCardHide = React.useCallback(() => {
        if (infoHideTimer.current !== null) { clearTimeout(infoHideTimer.current); infoHideTimer.current = null; }
      }, []);

      const clearInfoCard = React.useCallback(() => {
        if (infoTimer.current !== null) { clearTimeout(infoTimer.current); infoTimer.current = null; }
        if (infoHideTimer.current !== null) { clearTimeout(infoHideTimer.current); infoHideTimer.current = null; }
        setInfoCard(null);
      }, []);

      // Leaving the row does not close the card at once: the pointer needs a
      // moment to cross the placement gap onto the card (and its bridge).
      const hideInfoCardSoon = React.useCallback(() => {
        cancelInfoCardHide();
        infoHideTimer.current = setTimeout(() => {
          infoHideTimer.current = null;
          setInfoCard(null);
        }, 220);
      }, [cancelInfoCardHide]);

      // A row asks for its details card after a delay; pointer keeps the dwell,
      // keyboard needs a shorter pause, and a long press opens it immediately.
      const showInfoCard = React.useCallback((entry, element, delay, source) => {
        cancelInfoCardHide();
        if (infoTimer.current !== null) { clearTimeout(infoTimer.current); infoTimer.current = null; }
        setInfoCard(null);
        if (source === 'pointer'
          && typeof window.matchMedia === 'function'
          && !window.matchMedia('(hover: hover)').matches) return;
        const info = modelInfo.byKey?.get(modelInfoKey(entry.provider, entry.model.id));
        if (!hasModelInfo(info)) return;
        const paint = () => {
          infoTimer.current = null;
          if (!element.isConnected) return;
          setInfoCard({
            providerName: entry.providerName,
            modelName: entry.model.name ?? entry.model.id,
            reasoning: Boolean(entry.model.reasoning),
            info,
            rect: element.getBoundingClientRect()
          });
        };
        if (delay <= 0) paint();
        else infoTimer.current = setTimeout(paint, delay);
      }, [modelInfo, cancelInfoCardHide]);

      const scheduleInfoCard = React.useCallback((entry, element) => {
        showInfoCard(entry, element, CARD_POINTER_DELAY_MS, 'pointer');
      }, [showInfoCard]);

      const openInfoCard = React.useCallback((entry, element) => {
        showInfoCard(entry, element, 0, 'touch');
      }, [showInfoCard]);

      const groups = Array.isArray(state.groups) ? state.groups : [];
      const orderedGroups = React.useMemo(() => {
        if (providerOrderList.length === 0) return groups;
        const positions = new Map(providerOrderList.map((id, index) => [id, index]));
        const original = new Map(groups.map((group, index) => [group.id, index]));
        return [...groups].sort((left, right) => {
          const leftPosition = positions.get(left.id);
          const rightPosition = positions.get(right.id);
          if (leftPosition !== undefined && rightPosition !== undefined) return leftPosition - rightPosition;
          if (leftPosition !== undefined) return -1;
          if (rightPosition !== undefined) return 1;
          return (original.get(left.id) ?? 0) - (original.get(right.id) ?? 0);
        });
      }, [groups, providerOrderList]);
      const current = state.current ?? projectionSelection(projection);
      const models = React.useMemo(() => {
        const out = [];
        for (const group of orderedGroups) {
          for (const model of group.models ?? []) out.push({ provider: group.id, providerName: group.name ?? group.id, model });
        }
        return out;
      }, [orderedGroups]);
      // A catalog that shrinks below the search threshold would otherwise keep
      // filtering by a query whose input is no longer rendered.
      React.useEffect(() => {
        if (models.length <= 8 && query !== '') setQuery('');
      }, [models.length, query]);
      // Small catalogs render no search field: put focus in the menu itself so
      // the menu key handler (and Escape/arrows/Enter) stay reachable.
      React.useEffect(() => {
        if (!open || pane !== 'models' || detailPane !== null || models.length > 8) return;
        const menu = menuRef.current;
        if (menu === null) return;
        if (menu.contains(document.activeElement)) return;
        try { menu.focus({ preventScroll: true }); } catch { /* ignore */ }
      }, [anchor, detailPane, models.length, open, pane]);

      const currentEntry = current === null
        ? null
        : models.find(entry => entry.provider === current.provider && entry.model.id === current.model) ?? null;
      // DSH 0.4.0 adds the Agent Teams indicator slot to the model seat. Team
      // state comes from the shipped `agentTeam` projection, and the icon hides
      // while the first catalog load is still pending, matching ModelSelect.
      const teamEnabled = typeof useProjection === 'function'
        ? useProjection('agentTeam', team => team?.enabled === true) === true
        : false;
      const waitingForCatalog = currentEntry === null && state.status === 'loading';
      const showTeam = teamEnabled && !waitingForCatalog;

      // Record selections that happen outside this picker as well, but skip the
      // initial current model so merely opening the app does not fill Recent.
      React.useEffect(() => {
        const provider = current?.provider;
        const model = current?.model;
        if (typeof provider !== 'string' || typeof model !== 'string') {
          recentCurrentRef.current = null;
          return;
        }
        const key = `${provider}\u0000${model}`;
        if (recentCurrentRef.current === null) {
          recentCurrentRef.current = key;
          return;
        }
        if (recentCurrentRef.current !== key) {
          recentCurrentRef.current = key;
          recent.record(provider, model);
        }
      }, [current?.provider, current?.model]);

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

      // The trigger may collapse to its icon; title and aria-label keep the
      // complete current selection readable in every layout state.
      const selectionLabel = [
        currentEntry?.providerName,
        modelName,
        effortLabel,
        showTeam ? translate('triggerTeam') : undefined
      ]
        .filter(part => typeof part === 'string' && part.trim() !== '')
        .join(' · ');

      // Load the shared catalog. `load()` is async: a rejected promise here was
      // previously an unhandled rejection (addressed subagent sessions reject in
      // assertAvailable before the store ever shows a failure).
      const requestLoad = React.useCallback(() => {
        if (directory === null) return;
        try {
          const result = directory.load();
          if (result !== null && result !== undefined && typeof result.catch === 'function') {
            void result
              .then(() => { clearError('load'); })
              .catch(thrown => {
                const message = String(thrown?.message ?? thrown);
                reportError(translate(/unavailable/i.test(message) ? 'unavailable' : 'loadFailed'), 'load');
              });
          }
        } catch { /* store carries the failure */ }
      }, [clearError, directory, reportError, translate]);

      // Load the shared catalog the first time the menu opens.
      const ensureLoaded = React.useCallback(() => {
        if (directory === null) return;
        if (state.status === 'ready' || state.status === 'loading' || state.status === 'selecting') return;
        requestLoad();
      }, [directory, requestLoad, state.status]);

      const place = React.useCallback(() => {
        const trigger = triggerRef.current;
        if (trigger === null) return;
        const rect = trigger.getBoundingClientRect();
        const width = Math.min(Math.max(rect.width, 352), Math.min(420, window.innerWidth - 16));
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

      // A flex column whose only height is max-height is not a definite-size
      // flex container in Chromium: the body can lay out at content height and
      // the menu's overflow:hidden then clips it instead of scrolling. Give the
      // menu an explicit height (natural content capped by the anchor budget)
      // so the body's flex height is definite and the sticky header has a real
      // scrollport. The menu still uses max-height as the hard cap.
      const fitMenu = React.useCallback(() => {
        const menu = menuRef.current;
        if (menu === null) return;
        // A plugin pane sizes itself: its body carries its own max-height and
        // scrolls. Measuring it here is what collapsed it to the header.
        if (menu.querySelector('.mfp-detail') !== null) {
          setMenuHeight(null);
          return;
        }
        const body = menu.querySelector('.mfp-body');
        if (body === null) {
          // A status/empty pane has no scrollport; let the menu size to it.
          setMenuHeight(null);
          return;
        }
        // Measure the intrinsic content with the applied height removed. A
        // fixed height turns the body into a definite-height flex parent, so
        // the children report their shrunken heights instead of their natural
        // ones — which collapsed a plugin pane to its header and locked it
        // there. `height` is inline from React state, so it is restored before
        // the browser paints.
        const appliedHeight = menu.style.height;
        menu.style.height = 'auto';
        try {
          const menuStyle = getComputedStyle(menu);
          const paddingY = parseFloat(menuStyle.paddingTop) + parseFloat(menuStyle.paddingBottom);
          // Measure intrinsic content, not body.scrollHeight: scrollHeight is at
          // least the body's current (flexed) clientHeight, so it would never let
          // the menu shrink after collapsing a group or filtering the search.
          const outerHeight = node => {
            const style = getComputedStyle(node);
            return node.getBoundingClientRect().height
              + parseFloat(style.marginTop || '0') + parseFloat(style.marginBottom || '0');
          };
          const bodyStyle = getComputedStyle(body);
          let bodyContent = parseFloat(bodyStyle.paddingTop) + parseFloat(bodyStyle.paddingBottom);
          for (const child of body.children) bodyContent += outerHeight(child);
          let content = paddingY;
          for (const child of menu.children) {
            content += child.classList.contains('mfp-scroll-wrap') ? bodyContent : outerHeight(child);
          }
          const height = Math.min(anchor.maxHeight, content);
          if (Number.isFinite(height)) {
            // Ceil, not floor: half-pixel hairlines must not turn into a one-pixel
            // scrollbar (and a sticky band that thinks it has somewhere to stick).
            const next = Math.ceil(height);
            setMenuHeight(previous => previous === next ? previous : next);
          }
        } finally {
          menu.style.height = appliedHeight;
        }
      }, [anchor]);

      fitMenuRef.current = fitMenu;

      const updateScrollThumb = React.useCallback(() => {
        const body = menuRef.current?.querySelector('.mfp-body');
        const thumb = thumbRef.current;
        if (body === null || body === undefined || thumb === null) return;
        const { scrollTop, scrollHeight, clientHeight } = body;
        const visible = scrollHeight > clientHeight + 1 && clientHeight > 0;
        if (!visible) {
          thumb.style.display = 'none';
          return;
        }
        const height = Math.max(20, Math.min(clientHeight, clientHeight * clientHeight / scrollHeight));
        const maxTop = Math.max(0, clientHeight - height);
        const top = scrollHeight > clientHeight
          ? (scrollTop / (scrollHeight - clientHeight)) * maxTop
          : 0;
        thumb.style.display = 'block';
        thumb.style.height = `${height}px`;
        thumb.style.transform = `translateY(${top}px)`;
      }, []);

      React.useLayoutEffect(() => {
        if (!open || anchor === null) return;
        if (detailPane !== null) {
          // The pane owns its own height; the list's fixed-height model would
          // crop it to whatever the previous pane measured.
          setMenuHeight(null);
          return;
        }
        fitMenu();
      }, [
        open, anchor, pane, detailPane, error, query, collapsedMap, state.status, state.error,
        state.failures?.length, favoriteList.length, models.length, recentList.length, fitMenu
      ]);

      // A pane is a new surface: start it at its top instead of inheriting the
      // model list's scroll offset.
      React.useLayoutEffect(() => {
        if (!open) return;
        const body = menuRef.current?.querySelector('.mfp-body');
        if (body !== null && body !== undefined) body.scrollTop = 0;
      }, [detailPane, open, pane, query]);

      // The footer slot (Agent Teams and friends) and the conditional search
      // arrive after first paint; re-measure when either changes height.
      React.useLayoutEffect(() => {
        if (!open || anchor === null || typeof ResizeObserver !== 'function') return undefined;
        const menu = menuRef.current;
        if (menu === null) return undefined;
        const observer = new ResizeObserver(() => fitMenu());
        const search = menu.querySelector('.mfp-search');
        const foot = menu.querySelector('.mfp-foot');
        if (search !== null) observer.observe(search);
        if (foot !== null) observer.observe(foot);
        return () => observer.disconnect();
      }, [open, anchor, state.status, models.length, fitMenu]);

      React.useEffect(() => {
        if (!open) return undefined;
        const menu = menuRef.current;
        if (menu === null) return undefined;
        const body = menu.querySelector('.mfp-body');
        if (body === null) {
          if (thumbRef.current !== null) thumbRef.current.style.display = 'none';
          return undefined;
        }
        updateScrollThumb();
        body.addEventListener('scroll', updateScrollThumb, { passive: true });
        let observer = null;
        if (typeof ResizeObserver === 'function') {
          observer = new ResizeObserver(updateScrollThumb);
          observer.observe(body);
        }
        return () => {
          body.removeEventListener('scroll', updateScrollThumb);
          observer?.disconnect();
        };
      }, [
        collapsedMap, favoriteList.length, menuHeight, models.length, open,
        pane, detailPane, query, recentList.length, state.status, updateScrollThumb
      ]);

      React.useEffect(() => {
        if (!open) return undefined;
        place();
        const onDown = event => {
          const insideMenu = menuRef.current?.contains(event.target) === true;
          const insideTrigger = triggerRef.current?.contains(event.target) === true;
          if (!insideMenu && !insideTrigger) setOpen(false);
        };
        const onKey = event => {
          if (event.isComposing || event.keyCode === 229) return;
          if (event.key !== 'Escape') return;
          // Focus outside the card still backs out of a detail pane first.
          if (detailPane !== null) { setDetailPane(null); return; }
          if (pane === 'effort') {
            setEffortTarget(null);
            setPane('models');
            const refocus = () => {
              try { (searchRef.current ?? menuRef.current)?.focus({ preventScroll: true }); } catch { /* ignore */ }
            };
            if (typeof requestAnimationFrame === 'function') requestAnimationFrame(refocus);
            else refocus();
            return;
          }
          setOpen(false);
          triggerRef.current?.focus();
        };
        // A scroll or resize invalidates both the menu anchor and the row rect.
        // Scrolling the menu's own list must not re-anchor the whole menu (that
        // re-rendered the card and re-ran the height fitting on every frame);
        // it only has to dismiss the row detail card.
        const onViewportChange = event => {
          if (event !== undefined && event.type === 'scroll'
            && menuRef.current?.contains(event.target) === true) {
            clearInfoCard();
            return;
          }
          place();
          clearInfoCard();
        };
        document.addEventListener('mousedown', onDown);
        document.addEventListener('keydown', onKey);
        window.addEventListener('resize', onViewportChange);
        window.addEventListener('scroll', onViewportChange, true);
        return () => {
          document.removeEventListener('mousedown', onDown);
          document.removeEventListener('keydown', onKey);
          window.removeEventListener('resize', onViewportChange);
          window.removeEventListener('scroll', onViewportChange, true);
        };
      }, [open, place, clearInfoCard, detailPane, pane]);
      // Sticky group bands sit over rows scrolling beneath them. Rather than
      // letting a whole wheel notch land past a group's top and then snapping
      // back (which reads as a jump), the wheel controller eases the scroll
      // itself and clamps the target to the next group's top when a downward
      // wheel event would cross it. The motion settles with the header and
      // first model visible; a further notch consumes the detent and scrolls
      // into the group. Touch, keyboard and programmatic scrolls stay native.
      React.useEffect(() => {
        if (!open || anchor === null) return undefined;
        const menu = menuRef.current;
        if (menu === null) return undefined;
        const prefersReducedMotion = () => {
          try {
            return typeof matchMedia === 'function'
              && matchMedia('(prefers-reduced-motion: reduce)').matches;
          } catch {
            return false;
          }
        };
        const listBodyOf = target => {
          if (!(target instanceof Element)) return null;
          const body = target.closest('.mfp-body');
          if (body === null || !menu.contains(body)) return null;
          return body.querySelector('.mfp-group') === null ? null : body;
        };
        const boundariesOf = body => {
          const bodyRect = body.getBoundingClientRect();
          const scrollTop = body.scrollTop;
          return Array.from(body.querySelectorAll('.mfp-group'), group => {
            // The hairline between groups sits on the group's top border,
            // above the sticky band. Aim at the band's own flow top so it is
            // fully stuck at the detent, with no 1px strip left above it.
            const borderTop = parseFloat(getComputedStyle(group).borderTopWidth) || 0;
            return group.getBoundingClientRect().top - bodyRect.top + scrollTop + borderTop;
          });
        };
        const states = new WeakMap();
        const stateOf = body => {
          let state = states.get(body);
          if (state === undefined) {
            state = {
              current: body.scrollTop,
              target: body.scrollTop,
              lastWritten: body.scrollTop,
              lastFrame: 0,
              hold: 0
            };
            states.set(body, state);
          }
          return state;
        };
        let rafId = null;
        let idleTimer = null;
        let activeBody = null;
        let activeState = null;
        const stopFrame = () => {
          if (rafId !== null) {
            cancelAnimationFrame(rafId);
            rafId = null;
          }
        };
        const frame = now => {
          rafId = null;
          const body = activeBody;
          const state = activeState;
          if (body === null || state === null || !body.isConnected || !menu.contains(body)) return;
          const actual = body.scrollTop;
          // An outside scroll (keyboard highlight, search reset, layout
          // change) wins: adopt it instead of pulling back to a stale target.
          if (Math.abs(actual - state.lastWritten) > 1.5) {
            state.current = actual;
            state.target = actual;
            state.lastWritten = actual;
            state.lastFrame = 0;
            return;
          }
          const dt = state.lastFrame === 0
            ? 16
            : Math.min(64, Math.max(1, now - state.lastFrame));
          state.lastFrame = now;
          const difference = state.target - state.current;
          if (Math.abs(difference) < 0.35) {
            state.current = state.target;
            body.scrollTop = state.target;
            state.lastWritten = body.scrollTop;
            state.lastFrame = 0;
            return;
          }
          state.current += difference * (1 - Math.exp(-dt / WHEEL_SCROLL_TAU_MS));
          body.scrollTop = state.current;
          state.lastWritten = body.scrollTop;
          rafId = requestAnimationFrame(frame);
        };
        const ensureFrame = body => {
          activeBody = body;
          activeState = stateOf(body);
          if (rafId === null) rafId = requestAnimationFrame(frame);
        };
        const clearIdle = () => {
          if (idleTimer !== null) {
            clearTimeout(idleTimer);
            idleTimer = null;
          }
        };
        const onWheel = event => {
          const body = listBodyOf(event.target);
          if (body === null) return;
          if (event.ctrlKey || event.deltaY === 0) return;
          event.preventDefault();
          const state = stateOf(body);
          // A finished or new gesture starts from the real scroll position;
          // an in-flight animation keeps its pending target and accumulates.
          if (activeBody !== body || rafId === null) {
            const actual = body.scrollTop;
            state.current = actual;
            state.target = actual;
            state.lastWritten = actual;
            state.lastFrame = 0;
          }
          let delta = event.deltaY;
          if (event.deltaMode === 1) delta *= 32;
          else if (event.deltaMode === 2) delta *= body.clientHeight;
          delta *= WHEEL_SCROLL_SCALE;
          if (delta > 0) {
            if (state.hold > 0) {
              if (delta < state.hold) {
                state.hold -= delta;
                delta = 0;
              } else {
                delta -= state.hold;
                state.hold = 0;
              }
            }
            if (delta > 0) {
              let nextBoundary = null;
              for (const top of boundariesOf(body)) {
                if (top > state.target + 0.5 && (nextBoundary === null || top < nextBoundary)) {
                  nextBoundary = top;
                }
              }
              if (nextBoundary !== null && state.target + delta > nextBoundary - 0.5) {
                state.target = nextBoundary;
                state.hold = WHEEL_DETENT_HOLD_PX;
                delta = 0;
              }
            }
          } else {
            state.hold = 0;
          }
          if (delta !== 0) state.target += delta;
          const max = Math.max(0, body.scrollHeight - body.clientHeight);
          state.target = Math.max(0, Math.min(max, state.target));
          clearIdle();
          idleTimer = setTimeout(() => {
            idleTimer = null;
            state.hold = 0;
          }, WHEEL_DETENT_IDLE_MS);
          if (prefersReducedMotion()) {
            stopFrame();
            state.current = state.target;
            body.scrollTop = state.target;
            state.lastWritten = body.scrollTop;
            state.lastFrame = 0;
            return;
          }
          ensureFrame(body);
        };
        menu.addEventListener('wheel', onWheel, { passive: false, capture: true });
        return () => {
          clearIdle();
          stopFrame();
          menu.removeEventListener('wheel', onWheel, true);
        };
      }, [
        anchor, collapsedMap, detailPane, favoriteList.length, models.length,
        open, pane, query, recentList.length
      ]);

      // The hover card data arrives from the Host route; fetch once per open.
      React.useEffect(() => {
        if (open) void modelInfoStore.ensure();
      }, [open]);

      React.useEffect(() => {
        if (!open) clearInfoCard();
      }, [open, clearInfoCard]);

      React.useEffect(() => () => {
        if (infoTimer.current !== null) clearTimeout(infoTimer.current);
        if (infoHideTimer.current !== null) clearTimeout(infoHideTimer.current);
        if (touchTimerRef.current !== null) clearTimeout(touchTimerRef.current);
      }, []);

      React.useEffect(() => {
        if (!open) {
          setQuery('');
          clearError();
          setPane('models');
          setDetailPane(null);
          setEffortTarget(null);
          keyboardNavRef.current = false;
          pendingFocusRef.current = null;
          pointerIndexRef.current = -1;
          setDragFavorite(null);
          setDragProvider(null);
          setDropTarget(null);
          setFavoriteDrop(null);
          if (touchTimerRef.current !== null) {
            clearTimeout(touchTimerRef.current);
            touchTimerRef.current = null;
          }
          // A new open must measure again instead of reusing the last height.
          setMenuHeight(null);
        }
      }, [open]);

      React.useEffect(() => {
        if (!open) return;
        setHighlight(0);
        setHighlightMode('pointer');
        pointerIndexRef.current = -1;
      }, [query, pane, open]);

      React.useEffect(() => {
        if (!open) return;
        keyboardNavRef.current = false;
        clearInfoCard();
      }, [clearInfoCard, open, query]);

      // Keep the keyboard row visible without aligning it under the sticky group
      // band. scrollIntoView({block:'nearest'}) ignored that overlay, so moving
      // to the next row at the bottom could park the ring behind the band.
      React.useLayoutEffect(() => {
        if (!open || pane !== 'models') return;
        const body = menuRef.current?.querySelector('.mfp-body');
        const active = body?.querySelector('.mfp-row[data-hl="1"]');
        if (body === null || body === undefined || active === null || active === undefined) return;
        const group = active.closest('.mfp-group');
        const band = group === null ? null : group.querySelector('.mfp-section');
        const bandHeight = band === null ? 0 : band.getBoundingClientRect().height;
        const bodyRect = body.getBoundingClientRect();
        const rowRect = active.getBoundingClientRect();
        const topBound = bodyRect.top + bandHeight;
        if (rowRect.top < topBound) {
          body.scrollTop -= topBound - rowRect.top;
        } else if (rowRect.bottom > bodyRect.bottom) {
          body.scrollTop += rowRect.bottom - bodyRect.bottom;
        }
      }, [highlight, highlightMode, open, pane]);

      const filtered = React.useMemo(() => (
        query.trim() === '' ? models : models.filter(entry => matchesModelQuery(entry, query))
      ), [models, query]);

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

      const recentEntries = React.useMemo(() => {
        const byKey = new Map(models.map(entry => [`${entry.provider}\u0000${entry.model.id}`, entry]));
        const favoriteKeys = new Set(favoriteList.map(fav => `${fav.provider}\u0000${fav.model}`));
        const found = [];
        for (const item of recentList) {
          const key = `${item.provider}\u0000${item.model}`;
          if (favoriteKeys.has(key)) continue;
          const entry = byKey.get(key);
          if (entry === undefined) continue;
          if (query.trim() !== '' && !filtered.includes(entry)) continue;
          found.push(entry);
        }
        return found;
      }, [favoriteList, filtered, models, query, recentList]);

      const close = React.useCallback(() => {
        setOpen(false);
        setEffortTarget(null);
        try { triggerRef.current?.focus(); } catch { /* ignore */ }
      }, []);

      // A focused star/row can be unmounted by the action itself (the last
      // favorite removed, a failed selection). Keep the card's keys reachable.
      const restoreMenuFocus = React.useCallback(() => {
        const focus = () => {
          const menu = menuRef.current;
          if (!open || menu === null) return;
          if (menu.contains(document.activeElement)) return;
          try {
            if (models.length > 8 && searchRef.current !== null) {
              searchRef.current.focus({ preventScroll: true });
            } else {
              menu.focus({ preventScroll: true });
            }
          } catch { /* focus is best effort */ }
        };
        if (typeof requestAnimationFrame === 'function') requestAnimationFrame(focus);
        else focus();
      }, [models.length, open]);

      const choose = React.useCallback(async (selection, afterSuccess) => {
        if (directory === null || locked || busy) return;
        setSubmitting(true);
        clearError();
        try {
          const result = await directory.select(selection);
          if (result === undefined || result.ok !== true) {
            const detail = result?.error === undefined
              ? String(translate('unavailable'))
              : `${result.error.code}: ${result.error.message}`;
            reportError(String(translate('selectFailed')).replace('{message}', detail), 'select');
            restoreMenuFocus();
            return false;
          }
          if (typeof afterSuccess === 'function') {
            try { afterSuccess(); } catch { /* memory is best effort */ }
          }
          recent.record(selection.provider, selection.model);
          close();
          return true;
        } catch (thrown) {
          const detail = String(thrown?.message ?? thrown);
          reportError(String(translate('selectFailed')).replace('{message}', detail), 'select');
          restoreMenuFocus();
          return false;
        } finally {
          setSubmitting(false);
        }
      }, [busy, clearError, close, directory, locked, reportError, restoreMenuFocus, translate]);

      const chooseEntry = React.useCallback(entry => {
        const remembered = rememberedEffortFor(entry);
        return choose({
          provider: entry.provider,
          model: entry.model.id,
          ...(remembered === undefined ? {} : { reasoningEffort: remembered })
        });
      }, [choose, rememberedEffortFor]);

      const toggleFavorite = React.useCallback((provider, model) => {
        try {
          favorites.toggle(provider, model);
          restoreMenuFocus();
        }
        catch { reportError(translate('saveFailed'), 'save'); }
      }, [restoreMenuFocus, translate]);

      const renderLabel = (entry, placement, selected) => {
        const fallback = renderModelLabelFallback(
          entry,
          placement,
          entry?.model?.name ?? modelName,
          uiLanguage
        );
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

      const effortEntry = React.useMemo(() => {
        if (effortTarget === null) return currentEntry;
        return models.find(entry => entry.provider === effortTarget.provider && entry.model.id === effortTarget.model)
          ?? currentEntry;
      }, [currentEntry, effortTarget, models]);

      const effortActive = React.useMemo(() => {
        if (effortEntry === null) return undefined;
        if (current !== null
          && current.provider === effortEntry.provider
          && current.model === effortEntry.model.id) {
          return current.reasoningEffort ?? effortEntry.model.reasoning?.defaultEffort;
        }
        return rememberedEffortFor(effortEntry) ?? effortEntry.model.reasoning?.defaultEffort;
      }, [current, effortEntry, rememberedEffortFor]);

      const effortNameFor = (entry, effortId) => {
        if (effortId === undefined) return translate('effortDefault');
        return offeredEfforts(entry.provider, entry.model.reasoning).find(level => level.id === effortId)?.name
          ?? String(effortId);
      };

      const effortChoices = React.useMemo(() => {
        const reasoning = effortEntry?.model?.reasoning;
        if (reasoning === undefined) return [];
        const stored = effortMemoryEnabledValue && effortEntry !== null
          ? effortMemoryMap[effortMemoryKey(effortEntry.provider, effortEntry.model.id)]
          : undefined;
        // A provider-defined default is already one of the efforts and needs no
        // extra row. Once this model has a remembered level, however, offer
        // Default so the user can clear that memory from the UI.
        const showDefault = reasoning.defaultEffort === undefined || stored !== undefined;
        const choices = [];
        if (showDefault) choices.push({ id: undefined, label: translate('effortDefault') });
        for (const level of offeredEfforts(effortEntry.provider, reasoning)) {
          choices.push({ id: level.id, label: level.name ?? level.id });
        }
        return choices;
      }, [effortEntry, effortMemoryEnabledValue, effortMemoryMap, translate]);
      // The row chip / footer entry that opened this pane is unmounted by the
      // pane switch. Put focus on the checked level (or the first level) so
      // arrows and Enter work immediately.
      React.useEffect(() => {
        const entered = pane === 'effort' && previousPaneRef.current !== 'effort';
        previousPaneRef.current = pane;
        if (!open || pane !== 'effort' || !entered) return undefined;
        const focus = () => {
          const menu = menuRef.current;
          if (menu === null) return;
          const checked = menu.querySelector('.mfp-effort-option[aria-checked="true"]:not([disabled])');
          const first = menu.querySelector('.mfp-effort-option:not([disabled])');
          const target = checked ?? first ?? menu;
          try { target.focus({ preventScroll: true }); } catch { /* ignore */ }
        };
        const raf = typeof requestAnimationFrame === 'function' ? requestAnimationFrame(focus) : null;
        if (raf === null) focus();
        return () => {
          if (raf !== null && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(raf);
        };
      }, [open, pane]);

      const backFromEffort = React.useCallback(() => {
        setEffortTarget(null);
        setPane('models');
        restoreMenuFocus();
      }, [restoreMenuFocus]);

      const moveEffortFocus = offset => {
        const rows = Array.from(menuRef.current?.querySelectorAll('.mfp-effort-nav:not([disabled])') ?? []);
        if (rows.length === 0) return;
        const active = rows.indexOf(document.activeElement);
        const next = active === -1
          ? (offset > 0 ? 0 : rows.length - 1)
          : (active + offset + rows.length) % rows.length;
        try { rows[next]?.focus({ preventScroll: true }); } catch { /* ignore */ }
      };

      const onMenuKeyDown = event => {
        // Input-method composition owns Enter/Escape/arrows until it settles.
        if (event.isComposing || event.nativeEvent?.isComposing
          || event.keyCode === 229 || event.nativeEvent?.keyCode === 229) return;
        if (!open) return;
        // A detail pane and the effort pane are layers over the model list:
        // Escape and Shift+Tab back out to the layer beneath, and Tab leaves
        // the card the way it does in the shell.
        if (detailPane !== null || pane === 'effort') {
          if (event.key === 'Escape' || (event.key === 'Tab' && event.shiftKey)) {
            event.preventDefault();
            event.stopPropagation();
            if (detailPane !== null) backFromPane();
            else backFromEffort();
            return;
          }
          if (event.key === 'Tab') {
            event.preventDefault();
            event.stopPropagation();
            close();
            return;
          }
          if (detailPane !== null) return;
          if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
            event.preventDefault();
            moveEffortFocus(event.key === 'ArrowDown' ? 1 : -1);
            return;
          }
          if (event.key === 'Home' || event.key === 'End') {
            event.preventDefault();
            const rows = Array.from(menuRef.current?.querySelectorAll('.mfp-effort-nav:not([disabled])') ?? []);
            const row = event.key === 'Home' ? rows[0] : rows[rows.length - 1];
            try { row?.focus({ preventScroll: true }); } catch { /* ignore */ }
            return;
          }
          return;
        }
        if (pane !== 'models') return;
        const target = event.target;
        const inFooter = target instanceof Element && target.closest('.mfp-foot') !== null;
        const arrow = event.key === 'ArrowDown' || event.key === 'ArrowUp';
        // Pointer hover is a ref, not the keyboard cursor. It may seed the next
        // move, but scrolling under a stationary pointer must not overwrite the
        // keyboard highlight.
        const activeIndex = highlightMode === 'pointer' && pointerIndexRef.current >= 0
          ? pointerIndexRef.current
          : highlight;

        // Reordering is deliberately available from the search field as well as
        // from a focused header/handle; Alt+Arrow must never turn into a plain
        // selection move.
        if (event.altKey && arrow && !inFooter) {
          event.preventDefault();
          event.stopPropagation();
          setHighlightMode('keyboard');
          if (query.trim() !== '') return;
          const header = target instanceof Element ? target.closest('.mfp-section-button') : null;
          const headerProviderId = header === null ? null : header.getAttribute('data-provider-id');
          if (headerProviderId !== null) {
            const headerSection = sections.find(section => section.kind === 'provider' && section.provider === headerProviderId);
            if (headerSection === undefined) return;
            const headerOrderedIds = orderedGroups.map(group => group.id);
            const headerVisibleIds = headerOrderedIds.filter(id => sections.some(section => (
              section.kind === 'provider' && section.provider === id
            )));
            const headerAt = headerVisibleIds.indexOf(headerProviderId);
            const headerTarget = headerVisibleIds[headerAt + (event.key === 'ArrowUp' ? -1 : 1)];
            if (headerAt < 0 || headerTarget === undefined) return;
            const firstEntry = headerSection.entries[0];
            pendingFocusRef.current = firstEntry === undefined
              ? null
              : `${firstEntry.entry.provider}\u0000${firstEntry.entry.model.id}`;
            keyboardNavRef.current = true;
            providerOrder.reorder(headerProviderId, headerTarget, headerOrderedIds);
            return;
          }
          const entry = navigation.selectable[activeIndex];
          if (entry === undefined) return;
          const focusKey = `${entry.provider}\u0000${entry.model.id}`;
          const activeSection = sections.find(section => section.entries.some(item => (
            item.index === activeIndex
            && item.entry.provider === entry.provider
            && item.entry.model.id === entry.model.id
          )));
          // A favorite is rendered twice. Only the row inside the Favorites
          // section reorders Favorites; its provider-group copy moves the
          // provider, as the documentation describes.
          const favoriteIndex = activeSection?.kind === 'favorites'
            ? favoriteEntries.findIndex(item => (
              item.provider === entry.provider && item.model.id === entry.model.id
            ))
            : -1;
          if (favoriteIndex >= 0) {
            const targetEntry = favoriteEntries[favoriteIndex + (event.key === 'ArrowUp' ? -1 : 1)];
            if (targetEntry === undefined) return;
            pendingFocusRef.current = focusKey;
            keyboardNavRef.current = true;
            favorites.reorder(
              { provider: entry.provider, model: entry.model.id },
              { provider: targetEntry.provider, model: targetEntry.model.id }
            );
            return;
          }
          const providerSection = sections.find(section => section.kind === 'provider'
            && section.entries.some(item => (
              item.entry.provider === entry.provider && item.entry.model.id === entry.model.id
            )));
          if (providerSection === undefined) return;
          const orderedIds = orderedGroups.map(group => group.id);
          const visibleProviderIds = orderedIds.filter(id => sections.some(section => (
            section.kind === 'provider' && section.provider === id
          )));
          const at = visibleProviderIds.indexOf(providerSection.provider);
          const targetProvider = visibleProviderIds[at + (event.key === 'ArrowUp' ? -1 : 1)];
          if (at < 0 || targetProvider === undefined) return;
          pendingFocusRef.current = focusKey;
          keyboardNavRef.current = true;
          providerOrder.reorder(providerSection.provider, targetProvider, orderedIds);
          return;
        }
        if (event.altKey && arrow) {
          // Do not let Alt+Arrow behave like a normal move at a boundary.
          event.preventDefault();
          return;
        }

        if (!arrow && event.key !== 'Home' && event.key !== 'End' && event.key !== 'Enter') return;
        // The search field owns Home/End: keep native caret movement instead of
        // jumping the highlighted model.
        if ((event.key === 'Home' || event.key === 'End')
          && (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement
            || (target instanceof Element && target.isContentEditable))) return;
        if (event.key === 'Enter') {
          // A focused button owns its Enter (star, section toggle, footer
          // control); the list must not select a row underneath it.
          if (target instanceof HTMLButtonElement) return;
          const entry = navigation.selectable[activeIndex];
          if (entry !== undefined) {
            event.preventDefault();
            void chooseEntry(entry);
          }
          return;
        }

        // A focused star/header/handle should not let the browser move focus on
        // its own (that was the "jump to top" symptom). Arrow navigation belongs
        // to the list; footer controls keep their own keys.
        if (target instanceof HTMLButtonElement) {
          if (inFooter) return;
          try {
            target.blur();
            (searchRef.current ?? menuRef.current)?.focus({ preventScroll: true });
          } catch { /* ignore */ }
        }
        keyboardNavRef.current = true;
        setHighlightMode('keyboard');
        const seeded = highlightMode === 'keyboard' || pointerIndexRef.current >= 0;
        if (event.key === 'ArrowDown') {
          event.preventDefault();
          setHighlight(seeded ? Math.min(activeIndex + 1, navigation.selectable.length - 1) : 0);
        } else if (event.key === 'ArrowUp') {
          event.preventDefault();
          setHighlight(seeded ? Math.max(activeIndex - 1, 0) : 0);
        } else if (event.key === 'Home') {
          event.preventDefault();
          setHighlight(0);
        } else if (event.key === 'End') {
          event.preventDefault();
          setHighlight(Math.max(0, navigation.selectable.length - 1));
        }
      };

      // While a search is active every section opens, so matches never hide
      // behind a section the hand closed earlier.
      const collapsedFor = key => query.trim() === '' && collapsedMap[key] === true;

      const sections = React.useMemo(() => {
        // A favorite is a shortcut, not a move: the Favorites section lists the
        // starred models first, and every provider group still contains all of
        // its models, favorites included. Rows carry their own navigation index
        // because the same model can now be rendered twice.
        const out = [];
        if (favoriteEntries.length > 0) {
          out.push({
            key: 'favorites',
            kind: 'favorites',
            entries: favoriteEntries.map(entry => ({ entry, index: -1 })),
            collapsed: collapsedFor('favorites')
          });
        }
        if (recentEntries.length > 0) {
          out.push({
            key: 'recent',
            kind: 'recent',
            entries: recentEntries.map(entry => ({ entry, index: -1 })),
            collapsed: collapsedFor('recent')
          });
        }
        const byProvider = new Map();
        for (const entry of filtered) {
          const bucket = byProvider.get(entry.provider);
          if (bucket === undefined) {
            byProvider.set(entry.provider, {
              kind: 'provider',
              provider: entry.provider,
              providerName: entry.providerName,
              entries: [{ entry, index: -1 }]
            });
          } else {
            bucket.entries.push({ entry, index: -1 });
          }
        }
        for (const group of orderedGroups) {
          const bucket = byProvider.get(group.id);
          if (bucket === undefined) continue;
          bucket.collapsed = collapsedFor(`provider:${bucket.provider}`);
          out.push(bucket);
        }
        let visibleIndex = 0;
        for (const section of out) {
          for (const item of section.entries) {
            item.index = section.collapsed ? -1 : visibleIndex++;
          }
        }
        return out;
      }, [collapsedMap, favoriteEntries, filtered, orderedGroups, query, recentEntries]);

      const navigation = React.useMemo(() => {
        // Navigation covers only the rows that are actually rendered: entries
        // inside a collapsed section are skipped by arrows and by Enter.
        const selectable = sections.flatMap(section => (
          section.collapsed ? [] : section.entries.map(item => item.entry)
        ));
        return { selectable };
      }, [sections]);

      // After a keyboard reorder, find the moved entry again: its visible row
      // index changes with the section order.
      React.useEffect(() => {
        if (!open) {
          pendingFocusRef.current = null;
          return;
        }
        const pending = pendingFocusRef.current;
        if (pending === null) return;
        pendingFocusRef.current = null;
        let index = 0;
        for (const section of sections) {
          if (section.collapsed) continue;
          for (const item of section.entries) {
            if (`${item.entry.provider}\u0000${item.entry.model.id}` === pending) {
              setHighlight(index);
              return;
            }
            index += 1;
          }
        }
        // The row the keyboard was on is no longer rendered (its section was
        // collapsed). Do not leave the old index pointing at a different model.
        setHighlight(-1);
        setHighlightMode('pointer');
      }, [open, sections]);

      // Keyboard navigation opens the same card the pointer gets, but after a
      // shorter pause so arrowing through rows does not wait like a hover.
      React.useEffect(() => {
        if (!open || pane !== 'models' || !keyboardNavRef.current) return;
        const entry = navigation.selectable[highlight];
        if (entry === undefined) {
          clearInfoCard();
          return;
        }
        const row = menuRef.current?.querySelector('.mfp-row[data-hl="1"]');
        if (!row) return;
        showInfoCard(entry, row, CARD_KEYBOARD_DELAY_MS, 'keyboard');
      }, [clearInfoCard, highlight, highlightMode, open, pane, showInfoCard]);

      const renderRow = (entry, index, sectionKind) => {
        const key = `${entry.provider}\u0000${entry.model.id}`;
        const selected = current !== null && current.provider === entry.provider && current.model === entry.model.id;
        const isFavorite = favorites.has(entry.provider, entry.model.id);
        const pendingThis = state.pending !== null && state.pending?.provider === entry.provider
          && state.pending?.model === entry.model.id;
        const info = modelInfo.byKey?.get(key);
        const contextLabel = info?.contextWindow === undefined ? '' : formatContextWindow(info.contextWindow);
        const reasoning = entry.model.reasoning;
        const visibleEfforts = offeredEfforts(entry.provider, reasoning);
        const hasThinking = reasoning !== undefined
          && (visibleEfforts.length > 0 || reasoning.defaultEffort === undefined);
        const remembered = rememberedEffortFor(entry);
        const thinkingLabel = selected
          ? (effortLabel ?? translate('effortDefault'))
          : effortNameFor(entry, remembered ?? reasoning?.defaultEffort);
        const isFavoriteSection = sectionKind === 'favorites' && query.trim() === '';
        const favoriteKey = dragFavorite === null ? null : `${dragFavorite.provider}\u0000${dragFavorite.model}`;
        const draggingThis = sectionKind === 'favorites' && favoriteKey === key;
        const dropClass = sectionKind === 'favorites' && favoriteDrop !== null && favoriteDrop.key === key
          ? (favoriteDrop.after ? ' mfp-row-drop-after' : ' mfp-row-drop-before')
          : '';
        const rowClassName = `mfp-row${dropClass}${draggingThis ? ' mfp-row-dragging' : ''}`;
        const cancelTouch = () => {
          if (touchTimerRef.current !== null) {
            clearTimeout(touchTimerRef.current);
            touchTimerRef.current = null;
          }
          touchStartRef.current = null;
        };
        return h('div', {
          key,
          className: rowClassName,
          role: 'option',
          'aria-selected': selected,
          'aria-disabled': locked || busy || undefined,
          'data-hl': highlightMode === 'keyboard' && index === highlight ? '1' : undefined,
          'data-row-key': key,
          title: hasModelInfo(info) ? undefined : `${entry.provider}/${entry.model.id}`,
          tabIndex: -1,
          onDragOver: event => {
            if (dragFavorite === null || sectionKind !== 'favorites') return;
            event.preventDefault();
            try { event.dataTransfer.dropEffect = 'move'; } catch { /* ignore */ }
            const rect = event.currentTarget.getBoundingClientRect();
            const after = event.clientY > rect.top + rect.height / 2;
            setFavoriteDrop(current => (
              current !== null && current.key === key && current.after === after
                ? current
                : { key, after }
            ));
          },
          onDrop: event => {
            if (dragFavorite === null || sectionKind !== 'favorites') return;
            event.preventDefault();
            const rect = event.currentTarget.getBoundingClientRect();
            const after = event.clientY > rect.top + rect.height / 2;
            favorites.reorderTo(
              dragFavorite,
              { provider: entry.provider, model: entry.model.id },
              after
            );
            setDragFavorite(null);
            setFavoriteDrop(null);
            setHighlight(-1);
          },
          onDragLeave: () => {
            if (sectionKind !== 'favorites') return;
            setFavoriteDrop(current => (current !== null && current.key === key ? null : current));
          },
          onPointerDown: event => {
            if (event.pointerType !== 'touch') return;
            // A long press on a control inside the row must remain a tap on
            // that control, not open the details card and then also activate it.
            if (event.target instanceof Element && event.target.closest('button') !== null) {
              cancelTouch();
              touchOpenedRef.current = false;
              return;
            }
            cancelTouch();
            const element = event.currentTarget;
            touchOpenedRef.current = false;
            touchStartRef.current = { x: event.clientX, y: event.clientY };
            touchTimerRef.current = setTimeout(() => {
              touchTimerRef.current = null;
              touchOpenedRef.current = true;
              openInfoCard(entry, element);
            }, CARD_TOUCH_DELAY_MS);
          },
          onPointerMove: event => {
            const start = touchStartRef.current;
            if (start === null) return;
            if (Math.hypot(event.clientX - start.x, event.clientY - start.y) > 8) cancelTouch();
          },
          onPointerUp: cancelTouch,
          onPointerCancel: cancelTouch,
          onContextMenu: event => {
            event.preventDefault();
            cancelTouch();
            openInfoCard(entry, event.currentTarget);
          },
          onClick: () => {
            if (touchOpenedRef.current) { touchOpenedRef.current = false; return; }
            if (!locked && !busy) void chooseEntry(entry);
          },
          onFocusCapture: () => {
            keyboardNavRef.current = true;
            setHighlightMode('keyboard');
            setHighlight(index);
          },
          onMouseMove: () => {
            keyboardNavRef.current = false;
            pointerIndexRef.current = index;
          },
          onMouseEnter: event => {
            keyboardNavRef.current = false;
            pointerIndexRef.current = index;
            scheduleInfoCard(entry, event.currentTarget);
          },
          onMouseLeave: () => {
            hideInfoCardSoon();
            // Pointer hover owns only the CSS fill. It must never write the
            // keyboard highlight: scrolling the list under a stationary pointer
            // fires mouseover on whatever row moves under it, which used to
            // steal the keyboard cursor ("random model" ring).
            pointerIndexRef.current = -1;
          }
        },
          isFavoriteSection
            ? h('button', {
                type: 'button',
                className: 'mfp-drag-handle',
                draggable: true,
                'aria-label': translate('reorder'),
                title: translate('reorder'),
                onMouseDown: event => event.stopPropagation(),
                onClick: event => { event.preventDefault(); event.stopPropagation(); },
                onDragStart: event => {
                  event.stopPropagation();
                  setDragFavorite({ provider: entry.provider, model: entry.model.id });
                  setFavoriteDrop(null);
                  let ghost = null;
                  try {
                    event.dataTransfer.effectAllowed = 'move';
                    event.dataTransfer.setData('text/plain', key);
                    ghost = document.createElement('div');
                    ghost.className = 'mfp-drag-ghost';
                    ghost.textContent = entry.model.name ?? entry.model.id;
                    document.body.appendChild(ghost);
                    event.dataTransfer.setDragImage(ghost, 12, 12);
                  } catch { /* keep the native row image if this fails */ }
                  if (ghost !== null) window.setTimeout(() => ghost.remove(), 0);
                },
                onDragEnd: () => { setDragFavorite(null); setFavoriteDrop(null); }
              }, h(DragHandleIcon))
              : h('span', { className: 'mfp-row-leading', 'aria-hidden': true }),
          h('span', { className: 'mfp-row-label' }, renderLabel(entry, 'option', selected)),
          contextLabel === ''
            ? null
            : h('span', { className: 'mfp-row-context' }, contextLabel),
          hasThinking
            ? h('button', {
              type: 'button',
              className: 'mfp-row-thinking',
              title: `${translate('effort')}: ${thinkingLabel}`,
              'aria-label': `${translate('effort')}: ${thinkingLabel}`,
              onClick: event => {
                event.preventDefault();
                event.stopPropagation();
                setEffortTarget({ provider: entry.provider, model: entry.model.id });
                setPane('effort');
              }
            }, thinkingLabel)
            : null,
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

      // A plugin contributes rows to the options seat and asks for its own
      // settings pane through `openPane`. The pane renders from the keyed
      // `conversation.input.model.pane` child seat with the same controls the
      // shipped selector passes, so a contribution written for the shell works
      // unchanged here.
      const backFromPane = React.useCallback(() => {
        const key = detailPane === null ? null : detailPane.key;
        setDetailPane(null);
        if (key === null) return;
        const focusBack = () => {
          try {
            const row = menuRef.current?.querySelector(`[data-model-menu-pane="${key}"]`);
            row?.focus({ preventScroll: true });
          } catch { /* the row may be gone after the re-render */ }
          if (menuRef.current?.contains(document.activeElement) !== true) restoreMenuFocus();
        };
        if (typeof requestAnimationFrame === 'function') requestAnimationFrame(focusBack);
        else focusBack();
        // The model list is back: re-measure it instead of keeping the pane's
        // height.
        const refit = () => { try { fitMenuRef.current?.(); } catch { /* ignore */ } };
        if (typeof requestAnimationFrame === 'function') requestAnimationFrame(refit);
        else refit();
      }, [detailPane, restoreMenuFocus]);

      const openPane = React.useCallback(target => {
        if (target === null || target === undefined) return;
        setDetailPane({ key: String(target.key), title: String(target.title ?? '') });
        setQuery('');
        clearError();
        if (typeof requestAnimationFrame !== 'function') return;
        // The pane places its own initial focus (autoFocus); only a pane that
        // does not must not leave the keyboard on the removed root row.
        requestAnimationFrame(() => {
          try {
            // The pane sizes itself; only a pane without its own initial focus
            // needs the back control focused.
            const card = menuRef.current;
            if (card === null || card.contains(document.activeElement)) return;
            backRef.current?.focus({ preventScroll: true });
          } catch { /* ignore */ }
        });
      }, [clearError]);

      // The pane body owns its height: `flex: none` keeps the wrapper out of
      // the list's flex sizing, and its own max-height lets a long pane scroll
      // instead of pushing the menu past the viewport cap.
      const detailPaneStyle = {
        flex: '0 0 auto',
        maxHeight: anchor === null ? undefined : Math.max(160, anchor.maxHeight - 12)
      };
      const detailPaneBody = detailPane === null ? null : h('div', {
        className: 'mfp-body mfp-detail',
        style: detailPaneStyle
      },
        h('div', { className: 'mfp-detail-head' },
          h('button', {
            ref: backRef,
            type: 'button',
            className: 'mfp-back',
            'aria-label': translate('back'),
            onClick: backFromPane
          }, h(BackIcon)),
          h('span', { className: 'mfp-detail-title' }, detailPane.title)),
        // A pane reports its own failures through reportFailure; the menu-level
        // status panel is hidden in this mode, so keep a compact line here.
        error === null ? null : h('div', { className: 'mfp-detail-status', role: 'alert' }, String(error)),
        typeof renderSlot === 'function'
          ? renderSlot('conversation.input.model.pane', {
            locked: locked || busy,
            dismiss: close,
            reportFailure: message => reportError(message, 'pane')
          }, { entryKey: detailPane.key })
          : null);

      const menuBody = (() => {
        if (detailPane !== null) return detailPaneBody;
        if (directory === null) {
          return h('div', { className: 'mfp-body' },
            h('div', { className: 'mfp-status', role: 'status' }, translate('unavailable')));
        }
        if (pane === 'effort') {
          return h('div', { className: 'mfp-body', role: 'menu' },
            effortChoices.map(choice => {
              const active = effortActive === choice.id;
              return h('button', {
                key: choice.id ?? 'default',
                type: 'button',
                role: 'menuitemradio',
                'aria-checked': active,
                className: 'mfp-effort-row mfp-effort-option mfp-effort-nav',
                disabled: locked || busy,
                onClick: () => {
                  if (effortEntry === null) return;
                  const target = effortEntry;
                  void choose({
                    provider: target.provider,
                    model: target.model.id,
                    ...(choice.id === undefined ? {} : { reasoningEffort: choice.id })
                  }, () => {
                    if (choice.id === undefined) {
                      // Always clear the stored level on Default, even when the
                      // remember switch is off, so an old memory cannot return
                      // when the user re-enables it.
                      effortMemory.clear(target.provider, target.model.id);
                    } else if (effortMemoryEnabledValue) {
                      effortMemory.set(target.provider, target.model.id, choice.id);
                    }
                  });
                }
              },
                h('span', {}, choice.label),
                active ? h('span', { className: 'mfp-row-check', style: { marginLeft: 'auto' } }, h(CheckIcon)) : null);
            }),
            h('button', {
              type: 'button',
              role: 'menuitem',
              className: 'mfp-effort-row mfp-effort-nav',
              onClick: backFromEffort
            }, h('span', {}, translate('effortBack')))
          );
        }
        const failures = Array.isArray(state.failures) ? state.failures : [];
        const warnings = failures.length === 0
          ? null
          : h('div', { className: 'mfp-warnings', role: 'status' },
            failures.map(failure => h('div', { className: 'mfp-warning', key: failure.id },
              h('span', {}, String(translate('warningGroupLoad'))
                .replace('{name}', failure.name ?? failure.id)
                .replace('{message}', failure.message ?? '')),
              h('button', { type: 'button', className: 'mfp-retry', onClick: requestLoad }, translate('retry')))));
        if (blocksCatalogWithLoadingState(state.status, groups.length, error)) {
          return h('div', { className: 'mfp-body' },
            warnings,
            h('div', { className: 'mfp-status', role: 'status', 'aria-live': 'polite' },
              h('span', { className: 'mfp-dot' }), translate('loading')));
        }
        if ((state.error !== null || error !== null) && groups.length === 0) {
          return h('div', { className: 'mfp-body' },
            warnings,
            h('div', { className: 'mfp-status mfp-status-error', role: 'alert' },
              h('span', { className: 'mfp-status-title' }, error !== null ? String(error) : translate('loadFailed')),
              h('span', { className: 'mfp-status-detail' }, translate('loadFailedHint')),
              h('button', {
                type: 'button',
                className: 'mfp-retry',
                onClick: requestLoad
              }, translate('retry'))));
        }
        if (filtered.length === 0) {
          if (query.trim() !== '') {
            return h('div', { className: 'mfp-body' },
              warnings,
              h('div', { className: 'mfp-status', role: 'status' },
                h('span', { className: 'mfp-status-title' },
                  String(translate('emptySearch')).replace('{query}', query.trim())),
                h('button', {
                  type: 'button',
                  className: 'mfp-clear-search',
                  onClick: () => {
                    setQuery('');
                    try { searchRef.current?.focus({ preventScroll: true }); } catch { /* ignore */ }
                  }
                }, translate('searchClear'))));
          }
          return h('div', { className: 'mfp-body' },
            warnings,
            h('div', { className: 'mfp-status', role: 'status' },
              h('span', { className: 'mfp-status-title' }, translate('empty'))));
        }
        return h('div', { className: 'mfp-body', role: 'listbox', 'aria-label': translate('menuAria') },
          warnings,
          sections.map(section => {
            const sectionKey = section.kind === 'favorites'
              ? 'favorites'
              : section.kind === 'recent' ? 'recent' : `provider:${section.provider}`;
            const dropKey = section.kind === 'provider' ? `provider:${section.provider}` : null;
            return h('div', { key: sectionKey, className: 'mfp-group', 'data-group-key': sectionKey },
              h('div', { className: 'mfp-section' },
                h('button', {
                  type: 'button',
                  className: `mfp-section-button${dropKey !== null && dropTarget === dropKey ? ' mfp-section-drop' : ''}`,
                  'data-provider-id': dropKey === null ? undefined : section.provider,
                  'aria-expanded': !section.collapsed,
                  // The band is a click target, not a drag handle. Prevent the
                  // click from leaving a focus tint behind; the grip owns drag.
                  onMouseDown: event => event.preventDefault(),
                  onDragOver: event => {
                    if (dragProvider === null || dropKey === null) return;
                    event.preventDefault();
                    try { event.dataTransfer.dropEffect = 'move'; } catch { /* ignore */ }
                    setDropTarget(dropKey);
                  },
                  onDragLeave: () => {
                    setDropTarget(current => (current === dropKey ? null : current));
                  },
                  onDrop: event => {
                    if (dragProvider === null || dropKey === null) return;
                    event.preventDefault();
                    providerOrder.reorder(
                      dragProvider,
                      section.provider,
                      orderedGroups.map(group => group.id)
                    );
                    setDragProvider(null);
                    setDropTarget(null);
                    setHighlight(-1);
                    pointerIndexRef.current = -1;
                  },
                  onClick: () => {
                    // A search keeps every section expanded; do not silently
                    // persist a collapse that is only visible after clearing it.
                    if (query.trim() !== '') return;
                    if (highlightMode === 'keyboard') {
                      const entry = navigation.selectable[highlight];
                      if (entry !== undefined) {
                        pendingFocusRef.current = `${entry.provider}\u0000${entry.model.id}`;
                      }
                    } else {
                      setHighlight(-1);
                    }
                    pointerIndexRef.current = -1;
                    collapsedStore.toggle(sectionKey);
                  }
                },
                  h('span', { className: 'mfp-section-leading' },
                    section.kind === 'favorites'
                      ? h('span', { className: 'mfp-section-star' }, h(StarIcon, { filled: true }))
                      : section.kind === 'recent'
                        ? h('span', { className: 'mfp-section-clock' }, h(ClockIcon))
                        : h('span', {
                          className: 'mfp-section-grip',
                          'aria-hidden': true,
                          draggable: query.trim() === '',
                          onMouseDown: event => event.stopPropagation(),
                          onClick: event => { event.preventDefault(); event.stopPropagation(); },
                          onDragStart: event => {
                            if (query.trim() !== '') {
                              event.preventDefault();
                              return;
                            }
                            event.stopPropagation();
                            setDragProvider(section.provider);
                            setDropTarget(null);
                            try {
                              event.dataTransfer.effectAllowed = 'move';
                              event.dataTransfer.setData('text/plain', section.provider);
                              const header = event.currentTarget.closest('.mfp-section-button');
                              if (header !== null) event.dataTransfer.setDragImage(header, 12, 12);
                            } catch { /* ignore */ }
                          },
                          onDragEnd: () => { setDragProvider(null); setDropTarget(null); }
                        }, h(DragHandleIcon))),
                  h('span', { className: 'mfp-section-name' },
                    section.kind === 'favorites'
                      ? translate('favorites')
                      : section.kind === 'recent' ? translate('recent') : section.providerName),
                  h('span', {
                    className: 'mfp-section-chevron',
                    style: { transform: section.collapsed ? 'rotate(-90deg)' : 'none' }
                  }, h(ChevronIcon, { open: false })))),
              section.collapsed ? null : [
                h('div', { key: 'rule', className: 'mfp-group-rule' }),
                ...section.entries.map(item => renderRow(item.entry, item.index, section.kind))
              ]);
          }));
      })();

      const footer = directory === null || detailPane !== null ? null : h('div', { className: 'mfp-foot' },
        currentEntry !== null && effortChoices.length > 0
          ? h('button', {
            type: 'button',
            className: 'mfp-effort-row',
            disabled: locked || busy,
            onClick: () => {
              setEffortTarget(null);
              setPane(pane === 'effort' ? 'models' : 'effort');
            }
          },
            h('span', {}, translate('effort')),
            h('span', { className: 'mfp-effort-value' }, effortLabel ?? translate('effortDefault')))
          : null,
        typeof renderSlot === 'function'
          ? renderSlot('conversation.input.model.options', {
            locked: locked || busy,
            dismiss: close,
            reportFailure: message => reportError(message, 'pane'),
            openPane
          })
          : null);

      const menuError = groups.length > 0
        ? (error !== null ? error : state.error)
        : null;
      const menu = open && anchor !== null
        ? h('div', {
          ref: menuRef,
          className: 'mfp-menu',
          'data-menu-material': '',
          style: {
            left: anchor.left,
            top: anchor.top,
            bottom: anchor.bottom,
            width: anchor.width,
            maxHeight: anchor.maxHeight,
            height: menuHeight ?? undefined
          },
          role: detailPane === null ? 'dialog' : 'group',
          'aria-label': detailPane === null ? translate('menuAria') : detailPane.title,
          tabIndex: -1,
          onMouseDown: event => {
            // Keep keyboard navigation alive when pressing non-focusable menu
            // content (blank space, separators, warning text). Detail panes
            // keep native selection so their prose stays selectable.
            if (detailPane !== null) return;
            const target = event.target;
            if (!(target instanceof Element)) return;
            const interactive = target.closest('button, a[href], input, select, textarea, [role="button"], [contenteditable], [tabindex]');
            if (interactive === null || interactive === event.currentTarget) event.preventDefault();
          }
        },
          detailPane === null && pane === 'models' && models.length > 8
            ? h('div', { className: 'mfp-search' },
              h('input', {
                ref: searchRef,
                type: 'text',
                value: query,
                placeholder: translate('searchPlaceholder'),
                'aria-label': translate('searchPlaceholder'),
                autoFocus: true,
                onChange: event => {
                  keyboardNavRef.current = false;
                  setQuery(event.target.value);
                }
              }),
              query === ''
                ? null
                : h('button', {
                  type: 'button',
                  className: 'mfp-search-clear',
                  'aria-label': translate('searchClear'),
                  onClick: () => { setQuery(''); try { searchRef.current?.focus(); } catch { /* ignore */ } }
                }, h(CloseIcon)))
            : null,
          detailPane !== null || menuError === null
            ? null
            : h('div', { className: 'mfp-menu-error', role: 'alert' },
              h('span', {}, String(menuError)),
              errorKind === 'load' || (error === null && state.error !== null)
                ? h('button', { type: 'button', className: 'mfp-retry', onClick: requestLoad }, translate('retry'))
                : null),
          h('div', { className: detailPane === null ? 'mfp-scroll-wrap' : 'mfp-scroll-wrap mfp-scroll-wrap-auto' },
            menuBody,
            h('div', { ref: thumbRef, className: 'mfp-scroll-thumb', 'aria-hidden': true })),
          footer)
        : null;

      const infoCardNode = infoCard === null || createPortal === null
        ? null
        : (() => {
          const position = placeInfoCard(infoCard.rect);
          return createPortal(h(ModelInfoCard, {
            card: infoCard,
            // Every label uses the plugin dictionary and inferred UI language;
            // the seat t/services binding may predate new keys or values.
            t: translate,
            side: position.side,
            style: { left: position.left, top: position.top },
            onMouseEnter: cancelInfoCardHide,
            onMouseLeave: clearInfoCard
          }), document.body);
        })();

      const renderTeamIcon = (size, fallback) => {
        if (typeof renderSlot !== 'function') return fallback;
        try {
          return renderSlot('conversation.input.model.teamIcon', { size }, { fallback });
        } catch {
          return fallback;
        }
      };
      const triggerBody = [
        // Rendered unconditionally: the narrow-width stage reveals it through
        // CSS, so a display:none icon must still exist in the tree.
        h('span', { key: 'icon', className: 'mfp-trigger-icon', 'aria-hidden': true },
          showTeam ? renderTeamIcon(16, h(ModelIcon)) : h(ModelIcon)),
        currentEntry === null
          ? null
          : h('span', { key: 'provider', className: 'mfp-trigger-provider', title: currentEntry.providerName }, currentEntry.providerName),
        h('span', { key: 'label', className: 'mfp-trigger-label' }, renderLabel(currentEntry, 'trigger', true)),
        showTeam
          ? h('span', { key: 'team', className: 'mfp-trigger-team', 'aria-hidden': true }, renderTeamIcon(14, null))
          : null,
        effortLabel === undefined
          ? null
          : h('span', { key: 'effort', className: 'mfp-trigger-effort' }, effortLabel),
        busy || showsColdCatalogLoader(state.status, groups.length)
          ? h('span', { key: 'busy', className: 'mfp-dot' })
          : h('span', { key: 'chevron', className: 'mfp-trigger-chevron' }, h(ChevronIcon, { open }))
      ];

      return h('div', { className: 'mfp-root', onKeyDown: onMenuKeyDown },
        h('button', {
          ref: triggerRef,
          type: 'button',
          className: showTeam ? 'mfp-trigger mfp-trigger-team-mode' : 'mfp-trigger',
          'aria-label': currentEntry === null ? translate('selectAria') : `${translate('selectAria')}: ${selectionLabel}`,
          'aria-haspopup': 'dialog',
          'aria-expanded': open,
          title: directory === null ? translate('unavailable') : selectionLabel,
          disabled: locked || directory === null,
          onClick: () => {
            if (open) { setOpen(false); return; }
            ensureLoaded();
            setPane('models');
            setDetailPane(null);
            setOpen(true);
          }
        }, triggerBody),
        menu === null
          ? null
          : (createPortal !== null ? createPortal(menu, document.body) : menu),
        infoCardNode);
    }
    // The General-settings row is independent of the picker: one stored switch,
    // no props from the settings owner, no Host round trip.
    function EffortMemorySetting() {
      const enabled = useEffortMemoryEnabled();
      return h('div', { className: 'mfp-setting' },
        h('div', { className: 'mfp-setting-copy' },
          h('div', { className: 'mfp-setting-title' }, pluginText('rememberEffort')),
          h('div', { className: 'mfp-setting-description' }, pluginText('rememberEffortDescription'))),
        h('button', {
          type: 'button',
          role: 'switch',
          className: 'mfp-switch',
          'aria-checked': enabled,
          'aria-label': pluginText('rememberEffort'),
          onClick: () => effortMemoryEnabled.setEnabled(!enabled)
        }, h('span', { className: 'mfp-switch-thumb' })));
    }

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
