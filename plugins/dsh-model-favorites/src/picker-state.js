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
