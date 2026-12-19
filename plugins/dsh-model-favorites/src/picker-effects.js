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

