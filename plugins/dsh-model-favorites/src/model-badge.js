    // -------------------------------------------------------------------------
    // Model badge fallback for the inline label seat
    // -------------------------------------------------------------------------
    // A provider may publish a badge on its model catalog entry
    // (LlmModelInfo.badge) instead of contributing to the label seat. The
    // shipped ModelSelect falls back to that badge plus the model name when no
    // plugin occupies conversation.input.model.label: the badge precedes the
    // name in the trigger and follows it in menus. Mirror that contract here so
    // replacing the seat does not drop provider badges such as OpenCode Go's
    // quota multiplier (published as model.badge since its 0.7 series).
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
     * Render the label seat fallback: optional localized model badge plus name.
     * Trigger placement puts the badge before the name; menu rows put it after.
     */
    function renderModelLabelFallback(entry, placement, fallbackName, language) {
      const model = entry?.model;
      const name = typeof model?.name === 'string' && model.name !== '' ? model.name : fallbackName;
      const badge = modelBadgeView(model?.badge, language);
      const style = { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' };
      if (badge === null) {
        return h('span', { className: 'mfp-trigger-label', style }, name);
      }
      const badgeNode = h('span', {
        className: 'mfp-model-badge',
        'data-tone': badge.tone
      }, badge.text);
      const nameNode = h('span', { className: 'mfp-label-name' }, name);
      const children = placement === 'trigger'
        ? [badgeNode, nameNode]
        : [nameNode, badgeNode];
      return h('span', { className: 'mfp-trigger-label mfp-label-badged', style }, ...children);
    }
