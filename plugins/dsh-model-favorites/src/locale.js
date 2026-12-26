    // -------------------------------------------------------------------------
    // Locale
    // -------------------------------------------------------------------------
    const DICTS = {
      en: {
        triggerLoading: 'Loading models…',
        triggerFallback: 'Model',
        selectAria: 'Select model',
        triggerTeam: 'Team',
        menuAria: 'Select model',
        searchPlaceholder: 'Search models',
        searchClear: 'Clear search',
        favorites: 'Favorites',
        recent: 'Recent',
        rememberEffort: 'Remember thinking levels',
        rememberEffortDescription: 'Keep each model’s last chosen thinking level and restore it when you select the model again. Turning it off stops recording and restoring.',
        provider: 'Provider',
        capabilities: 'Capabilities',
        capabilityReasoning: 'Reasoning',
        capabilityToolCalling: 'Tool calling',
        reorder: 'Drag to reorder',
        effort: 'Thinking',
        effortDefault: 'Default',
        effortBack: 'Back to models',
        back: 'Back',
        contextWindow: 'Context',
        inputSupport: 'Input',
        modalityText: 'Text',
        modalityImage: 'Image',
        modalityAudio: 'Audio',
        modalityVideo: 'Video',
        modalityPdf: 'PDF',
        loading: 'Loading models…',
        loadFailed: 'Could not load models',
        loadFailedHint: 'Check the provider connection, then retry.',
        warningGroupLoad: 'Could not load {name}: {message}',
        retry: 'Retry',
        empty: 'No models in this catalog',
        emptySearch: 'No models match “{query}”',
        unavailable: 'Model selection is unavailable for this session',
        favorite: 'Favorite',
        unfavorite: 'Unfavorite',
        missing: 'not in this provider catalog',
        selectFailed: 'Could not switch model: {message}',
        saveFailed: 'Could not save favorites.'
      },
      zh: {
        triggerLoading: '正在加载模型…',
        triggerFallback: '模型',
        selectAria: '选择模型',
        triggerTeam: 'Team',
        menuAria: '选择模型',
        searchPlaceholder: '搜索模型',
        searchClear: '清除搜索',
        favorites: '收藏',
        recent: '最近',
        rememberEffort: '记住思考档位',
        rememberEffortDescription: '记住每个模型上次选择的思考档位，再次选中该模型时恢复；关闭后不再记录或恢复。',
        provider: '提供商',
        capabilities: '能力',
        capabilityReasoning: '推理',
        capabilityToolCalling: '工具调用',
        reorder: '拖动排序',
        effort: '思考',
        effortDefault: '默认',
        effortBack: '返回模型列表',
        back: '返回',
        contextWindow: '上下文',
        inputSupport: '输入',
        modalityText: '文本',
        modalityImage: '图像',
        modalityAudio: '音频',
        modalityVideo: '视频',
        modalityPdf: 'PDF',
        loading: '正在加载模型…',
        loadFailed: '模型列表加载失败',
        loadFailedHint: '请检查提供商连接后重试。',
        warningGroupLoad: '无法加载 {name}：{message}',
        retry: '重试',
        empty: '当前没有可用模型',
        emptySearch: '没有匹配“{query}”的模型',
        unavailable: '当前会话无法选择模型',
        favorite: '收藏',
        unfavorite: '取消收藏',
        missing: '不在当前提供商目录中',
        selectFailed: '切换模型失败：{message}',
        saveFailed: '收藏保存失败。'
      }
    };
    const fallbackTranslate = key => DICTS.en[key] ?? key;
    const services = { translate: fallbackTranslate, ctx: null };
    const OFF_HIDDEN_PROVIDERS = new Set(['deepseek-account', 'deepseek-official']);

    function offeredEfforts(provider, reasoning) {
      const efforts = Array.isArray(reasoning?.efforts) ? reasoning.efforts : [];
      if (!OFF_HIDDEN_PROVIDERS.has(provider)) return efforts;
      return efforts.filter(effort => effort.id !== 'off' || effort.id === reasoning.defaultEffort);
    }

    // Settings rows are rendered outside the picker, so they infer the UI
    // language from an already-translated key and read the plugin dictionary
    // directly rather than depending on the seat locale snapshot.
    function pluginText(key) {
      const language = services.translate('favorites') === DICTS.zh.favorites ? 'zh' : 'en';
      return DICTS[language]?.[key] ?? DICTS.en[key] ?? key;
    }
