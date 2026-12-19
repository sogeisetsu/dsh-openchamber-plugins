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

