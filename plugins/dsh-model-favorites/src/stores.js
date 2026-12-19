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

