    // The General-settings row is independent of the picker: one stored switch,
    // no props from the settings owner, no Host round trip.
    function EffortMemorySetting() {
      const enabled = useEffortMemoryEnabled();
      return h('div', { className: 'mfp-setting' },
        h('div', { className: 'mfp-setting-copy' },
          h('div', { className: 'mfp-setting-title' }, pluginText('rememberEffort')),
          h('div', { className: 'mfp-setting-description' }, pluginText('rememberEffortDescription'))),
        h('button', {
          type: 'button',
          role: 'switch',
          className: 'mfp-switch',
          'aria-checked': enabled,
          'aria-label': pluginText('rememberEffort'),
          onClick: () => effortMemoryEnabled.setEnabled(!enabled)
        }, h('span', { className: 'mfp-switch-thumb' })));
    }

