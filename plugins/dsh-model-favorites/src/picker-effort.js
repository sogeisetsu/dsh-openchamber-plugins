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

