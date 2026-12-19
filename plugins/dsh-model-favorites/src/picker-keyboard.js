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

