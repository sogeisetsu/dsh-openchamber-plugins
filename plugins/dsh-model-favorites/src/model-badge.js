    // -------------------------------------------------------------------------
    // Model badge fallback for the inline label seat
    // -------------------------------------------------------------------------
    // A provider may publish a badge on its model catalog entry
    // (LlmModelInfo.badge) instead of contributing to the label seat. This
    // picker keeps those badges in menu rows only: the composer trigger stays
    // provider + model name + thinking level so the input-box button remains
    // compact. Menu rows follow the shipped order (name, then badge), keeping
    // provider badges such as OpenCode Go's quota multiplier (published as
    // model.badge since its 0.7 series) available while choosing a model.
    const MODEL_BADGE_TONES = new Set([
      'outline',
      'solid',
      'neutral',
      'quiet',
      'success',
      'info',
      'warning',
      'danger'
    ]);

    function resolveModelBadgeText(text, language) {
      if (typeof text === 'string') return text;
      if (text === null || typeof text !== 'object' || Array.isArray(text)) return '';
      const preferred = language === 'zh'
        ? ['zh', 'zh-CN', 'zh-Hans', 'en']
        : ['en', 'en-US', 'zh'];
      for (const key of preferred) {
        const value = text[key];
        if (typeof value === 'string' && value !== '') return value;
      }
      if (typeof language === 'string' && language !== '') {
        for (const [key, value] of Object.entries(text)) {
          if (key.split(/[-_]/u)[0].toLowerCase() !== language) continue;
          if (typeof value === 'string' && value !== '') return value;
        }
      }
      for (const value of Object.values(text)) {
        if (typeof value === 'string' && value !== '') return value;
      }
      return '';
    }

    /** Resolve one optional model badge to visible text plus a shipped Tag tone. */
    function modelBadgeView(badge, language) {
      if (badge === null || typeof badge !== 'object' || Array.isArray(badge)) return null;
      const text = resolveModelBadgeText(badge.text, language);
      if (text === '') return null;
      const tone = typeof badge.tone === 'string' && MODEL_BADGE_TONES.has(badge.tone)
        ? badge.tone
        : 'outline';
      return { text, tone };
    }

    /**
     * Render the label seat fallback. Menu rows show the name followed by the
     * optional localized model badge; the composer trigger is name-only.
     */
    function renderModelLabelFallback(entry, placement, fallbackName, language) {
      const model = entry?.model;
      const name = typeof model?.name === 'string' && model.name !== '' ? model.name : fallbackName;
      const style = { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' };
      const badge = placement === 'trigger' ? null : modelBadgeView(model?.badge, language);
      if (badge === null) {
        return h('span', { className: 'mfp-trigger-label', style }, name);
      }
      const badgeNode = h('span', {
        className: 'mfp-model-badge',
        'data-tone': badge.tone
      }, badge.text);
      const nameNode = h('span', { className: 'mfp-label-name' }, name);
      return h('span', { className: 'mfp-trigger-label mfp-label-badged', style }, nameNode, badgeNode);
    }
