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

