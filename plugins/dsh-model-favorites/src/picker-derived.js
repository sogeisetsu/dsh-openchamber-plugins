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

