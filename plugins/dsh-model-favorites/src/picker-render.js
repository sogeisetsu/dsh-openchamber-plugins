      const renderTeamIcon = (size, fallback) => {
        if (typeof renderSlot !== 'function') return fallback;
        try {
          return renderSlot('conversation.input.model.teamIcon', { size }, { fallback });
        } catch {
          return fallback;
        }
      };
      const triggerBody = [
        // Rendered unconditionally: the narrow-width stage reveals it through
        // CSS, so a display:none icon must still exist in the tree.
        h('span', { key: 'icon', className: 'mfp-trigger-icon', 'aria-hidden': true },
          showTeam ? renderTeamIcon(16, h(ModelIcon)) : h(ModelIcon)),
        currentEntry === null
          ? null
          : h('span', { key: 'provider', className: 'mfp-trigger-provider', title: currentEntry.providerName }, currentEntry.providerName),
        h('span', { key: 'label', className: 'mfp-trigger-label' }, renderLabel(currentEntry, 'trigger', true)),
        showTeam
          ? h('span', { key: 'team', className: 'mfp-trigger-team', 'aria-hidden': true }, renderTeamIcon(14, null))
          : null,
        effortLabel === undefined
          ? null
          : h('span', { key: 'effort', className: 'mfp-trigger-effort' }, effortLabel),
        busy || showsColdCatalogLoader(state.status, groups.length)
          ? h('span', { key: 'busy', className: 'mfp-dot' })
          : h('span', { key: 'chevron', className: 'mfp-trigger-chevron' }, h(ChevronIcon, { open }))
      ];

      return h('div', { className: 'mfp-root', onKeyDown: onMenuKeyDown },
        h('button', {
          ref: triggerRef,
          type: 'button',
          className: showTeam ? 'mfp-trigger mfp-trigger-team-mode' : 'mfp-trigger',
          'aria-label': currentEntry === null ? translate('selectAria') : `${translate('selectAria')}: ${selectionLabel}`,
          'aria-haspopup': 'dialog',
          'aria-expanded': open,
          title: directory === null ? translate('unavailable') : selectionLabel,
          disabled: locked || directory === null,
          onClick: () => {
            if (open) { setOpen(false); return; }
            ensureLoaded();
            setPane('models');
            setDetailPane(null);
            setOpen(true);
          }
        }, triggerBody),
        menu === null
          ? null
          : (createPortal !== null ? createPortal(menu, document.body) : menu),
        infoCardNode);
    }
