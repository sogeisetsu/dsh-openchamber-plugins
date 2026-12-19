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

