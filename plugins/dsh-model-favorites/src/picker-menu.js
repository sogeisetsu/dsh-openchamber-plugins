      const menuBody = (() => {
        if (detailPane !== null) return detailPaneBody;
        if (directory === null) {
          return h('div', { className: 'mfp-body' },
            h('div', { className: 'mfp-status', role: 'status' }, translate('unavailable')));
        }
        if (pane === 'effort') {
          return h('div', { className: 'mfp-body', role: 'menu' },
            effortChoices.map(choice => {
              const active = effortActive === choice.id;
              return h('button', {
                key: choice.id ?? 'default',
                type: 'button',
                role: 'menuitemradio',
                'aria-checked': active,
                className: 'mfp-effort-row mfp-effort-option mfp-effort-nav',
                disabled: locked || busy,
                onClick: () => {
                  if (effortEntry === null) return;
                  const target = effortEntry;
                  void choose({
                    provider: target.provider,
                    model: target.model.id,
                    ...(choice.id === undefined ? {} : { reasoningEffort: choice.id })
                  }, () => {
                    if (choice.id === undefined) {
                      // Always clear the stored level on Default, even when the
                      // remember switch is off, so an old memory cannot return
                      // when the user re-enables it.
                      effortMemory.clear(target.provider, target.model.id);
                    } else if (effortMemoryEnabledValue) {
                      effortMemory.set(target.provider, target.model.id, choice.id);
                    }
                  });
                }
              },
                h('span', {}, choice.label),
                active ? h('span', { className: 'mfp-row-check', style: { marginLeft: 'auto' } }, h(CheckIcon)) : null);
            }),
            h('button', {
              type: 'button',
              role: 'menuitem',
              className: 'mfp-effort-row mfp-effort-nav',
              onClick: backFromEffort
            }, h('span', {}, translate('effortBack')))
          );
        }
        const failures = Array.isArray(state.failures) ? state.failures : [];
        const warnings = failures.length === 0
          ? null
          : h('div', { className: 'mfp-warnings', role: 'status' },
            failures.map(failure => h('div', { className: 'mfp-warning', key: failure.id },
              h('span', {}, String(translate('warningGroupLoad'))
                .replace('{name}', failure.name ?? failure.id)
                .replace('{message}', failure.message ?? '')),
              h('button', { type: 'button', className: 'mfp-retry', onClick: requestLoad }, translate('retry')))));
        if (blocksCatalogWithLoadingState(state.status, groups.length, error)) {
          return h('div', { className: 'mfp-body' },
            warnings,
            h('div', { className: 'mfp-status', role: 'status', 'aria-live': 'polite' },
              h('span', { className: 'mfp-dot' }), translate('loading')));
        }
        if ((state.error !== null || error !== null) && groups.length === 0) {
          return h('div', { className: 'mfp-body' },
            warnings,
            h('div', { className: 'mfp-status mfp-status-error', role: 'alert' },
              h('span', { className: 'mfp-status-title' }, error !== null ? String(error) : translate('loadFailed')),
              h('span', { className: 'mfp-status-detail' }, translate('loadFailedHint')),
              h('button', {
                type: 'button',
                className: 'mfp-retry',
                onClick: requestLoad
              }, translate('retry'))));
        }
        if (filtered.length === 0) {
          if (query.trim() !== '') {
            return h('div', { className: 'mfp-body' },
              warnings,
              h('div', { className: 'mfp-status', role: 'status' },
                h('span', { className: 'mfp-status-title' },
                  String(translate('emptySearch')).replace('{query}', query.trim())),
                h('button', {
                  type: 'button',
                  className: 'mfp-clear-search',
                  onClick: () => {
                    setQuery('');
                    try { searchRef.current?.focus({ preventScroll: true }); } catch { /* ignore */ }
                  }
                }, translate('searchClear'))));
          }
          return h('div', { className: 'mfp-body' },
            warnings,
            h('div', { className: 'mfp-status', role: 'status' },
              h('span', { className: 'mfp-status-title' }, translate('empty'))));
        }
        return h('div', { className: 'mfp-body', role: 'listbox', 'aria-label': translate('menuAria') },
          warnings,
          sections.map(section => {
            const sectionKey = section.kind === 'favorites'
              ? 'favorites'
              : section.kind === 'recent' ? 'recent' : `provider:${section.provider}`;
            const dropKey = section.kind === 'provider' ? `provider:${section.provider}` : null;
            return h('div', { key: sectionKey, className: 'mfp-group', 'data-group-key': sectionKey },
              h('div', { className: 'mfp-section' },
                h('button', {
                  type: 'button',
                  className: `mfp-section-button${dropKey !== null && dropTarget === dropKey ? ' mfp-section-drop' : ''}`,
                  'data-provider-id': dropKey === null ? undefined : section.provider,
                  'aria-expanded': !section.collapsed,
                  // The band is a click target, not a drag handle. Prevent the
                  // click from leaving a focus tint behind; the grip owns drag.
                  onMouseDown: event => event.preventDefault(),
                  onDragOver: event => {
                    if (dragProvider === null || dropKey === null) return;
                    event.preventDefault();
                    try { event.dataTransfer.dropEffect = 'move'; } catch { /* ignore */ }
                    setDropTarget(dropKey);
                  },
                  onDragLeave: () => {
                    setDropTarget(current => (current === dropKey ? null : current));
                  },
                  onDrop: event => {
                    if (dragProvider === null || dropKey === null) return;
                    event.preventDefault();
                    providerOrder.reorder(
                      dragProvider,
                      section.provider,
                      orderedGroups.map(group => group.id)
                    );
                    setDragProvider(null);
                    setDropTarget(null);
                    setHighlight(-1);
                    pointerIndexRef.current = -1;
                  },
                  onClick: () => {
                    // A search keeps every section expanded; do not silently
                    // persist a collapse that is only visible after clearing it.
                    if (query.trim() !== '') return;
                    if (highlightMode === 'keyboard') {
                      const entry = navigation.selectable[highlight];
                      if (entry !== undefined) {
                        pendingFocusRef.current = `${entry.provider}\u0000${entry.model.id}`;
                      }
                    } else {
                      setHighlight(-1);
                    }
                    pointerIndexRef.current = -1;
                    collapsedStore.toggle(sectionKey);
                  }
                },
                  h('span', { className: 'mfp-section-leading' },
                    section.kind === 'favorites'
                      ? h('span', { className: 'mfp-section-star' }, h(StarIcon, { filled: true }))
                      : section.kind === 'recent'
                        ? h('span', { className: 'mfp-section-clock' }, h(ClockIcon))
                        : h('span', {
                          className: 'mfp-section-grip',
                          'aria-hidden': true,
                          draggable: query.trim() === '',
                          onMouseDown: event => event.stopPropagation(),
                          onClick: event => { event.preventDefault(); event.stopPropagation(); },
                          onDragStart: event => {
                            if (query.trim() !== '') {
                              event.preventDefault();
                              return;
                            }
                            event.stopPropagation();
                            setDragProvider(section.provider);
                            setDropTarget(null);
                            try {
                              event.dataTransfer.effectAllowed = 'move';
                              event.dataTransfer.setData('text/plain', section.provider);
                              const header = event.currentTarget.closest('.mfp-section-button');
                              if (header !== null) event.dataTransfer.setDragImage(header, 12, 12);
                            } catch { /* ignore */ }
                          },
                          onDragEnd: () => { setDragProvider(null); setDropTarget(null); }
                        }, h(DragHandleIcon))),
                  h('span', { className: 'mfp-section-name' },
                    section.kind === 'favorites'
                      ? translate('favorites')
                      : section.kind === 'recent' ? translate('recent') : section.providerName),
                  h('span', {
                    className: 'mfp-section-chevron',
                    style: { transform: section.collapsed ? 'rotate(-90deg)' : 'none' }
                  }, h(ChevronIcon, { open: false })))),
              section.collapsed ? null : [
                h('div', { key: 'rule', className: 'mfp-group-rule' }),
                ...section.entries.map(item => renderRow(item.entry, item.index, section.kind))
              ]);
          }));
      })();

      const footer = directory === null || detailPane !== null ? null : h('div', { className: 'mfp-foot' },
        currentEntry !== null && effortChoices.length > 0
          ? h('button', {
            type: 'button',
            className: 'mfp-effort-row',
            disabled: locked || busy,
            onClick: () => {
              setEffortTarget(null);
              setPane(pane === 'effort' ? 'models' : 'effort');
            }
          },
            h('span', {}, translate('effort')),
            h('span', { className: 'mfp-effort-value' }, effortLabel ?? translate('effortDefault')))
          : null,
        typeof renderSlot === 'function'
          ? renderSlot('conversation.input.model.options', {
            locked: locked || busy,
            dismiss: close,
            reportFailure: message => reportError(message, 'pane'),
            openPane
          })
          : null);

      const menuError = groups.length > 0
        ? (error !== null ? error : state.error)
        : null;
      const menu = open && anchor !== null
        ? h('div', {
          ref: menuRef,
          className: 'mfp-menu',
          'data-menu-material': '',
          style: {
            left: anchor.left,
            top: anchor.top,
            bottom: anchor.bottom,
            width: anchor.width,
            maxHeight: anchor.maxHeight,
            height: menuHeight ?? undefined
          },
          role: detailPane === null ? 'dialog' : 'group',
          'aria-label': detailPane === null ? translate('menuAria') : detailPane.title,
          tabIndex: -1,
          onMouseDown: event => {
            // Keep keyboard navigation alive when pressing non-focusable menu
            // content (blank space, separators, warning text). Detail panes
            // keep native selection so their prose stays selectable.
            if (detailPane !== null) return;
            const target = event.target;
            if (!(target instanceof Element)) return;
            const interactive = target.closest('button, a[href], input, select, textarea, [role="button"], [contenteditable], [tabindex]');
            if (interactive === null || interactive === event.currentTarget) event.preventDefault();
          }
        },
          detailPane === null && pane === 'models' && models.length > 8
            ? h('div', { className: 'mfp-search' },
              h('input', {
                ref: searchRef,
                type: 'text',
                value: query,
                placeholder: translate('searchPlaceholder'),
                'aria-label': translate('searchPlaceholder'),
                autoFocus: true,
                onChange: event => {
                  keyboardNavRef.current = false;
                  setQuery(event.target.value);
                }
              }),
              query === ''
                ? null
                : h('button', {
                  type: 'button',
                  className: 'mfp-search-clear',
                  'aria-label': translate('searchClear'),
                  onClick: () => { setQuery(''); try { searchRef.current?.focus(); } catch { /* ignore */ } }
                }, h(CloseIcon)))
            : null,
          detailPane !== null || menuError === null
            ? null
            : h('div', { className: 'mfp-menu-error', role: 'alert' },
              h('span', {}, String(menuError)),
              errorKind === 'load' || (error === null && state.error !== null)
                ? h('button', { type: 'button', className: 'mfp-retry', onClick: requestLoad }, translate('retry'))
                : null),
          h('div', { className: detailPane === null ? 'mfp-scroll-wrap' : 'mfp-scroll-wrap mfp-scroll-wrap-auto' },
            menuBody,
            h('div', { ref: thumbRef, className: 'mfp-scroll-thumb', 'aria-hidden': true })),
          footer)
        : null;

      const infoCardNode = infoCard === null || createPortal === null
        ? null
        : (() => {
          const position = placeInfoCard(infoCard.rect);
          return createPortal(h(ModelInfoCard, {
            card: infoCard,
            // Every label uses the plugin dictionary and inferred UI language;
            // the seat t/services binding may predate new keys or values.
            t: translate,
            side: position.side,
            style: { left: position.left, top: position.top },
            onMouseEnter: cancelInfoCardHide,
            onMouseLeave: clearInfoCard
          }), document.body);
        })();

