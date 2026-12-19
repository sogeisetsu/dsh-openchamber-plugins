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

