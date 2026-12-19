return {
  inject: ['slots', 'locale'],
  apply(ctx) {
    ctx.effect(() => ctx.locale.register(NS, { en: EN, zh: ZH }), 'dsh-mermaid: dictionaries');
    const translate = ctx.locale.bind(NS);
    ui.translate = translate;
    ctx.effect(() => {
      const style = document.createElement('style');
      style.setAttribute('data-dsh-mermaid', '');
      style.textContent = STYLES;
      const parent = document.head ?? document.documentElement;
      parent.appendChild(style);
      return () => style.remove();
    }, 'dsh-mermaid: styles');
    ctx.slots.inject('conversation.chat.markdown.fence', () => {
      const disposers = MERMAID_LANGUAGES.map(language => ctx.slots.register({
        name: 'conversation.chat.markdown.fence',
        key: language,
        id: `dsh-mermaid/fence/${language}`,
        locale: NS,
      }, MermaidFence));
      return () => { for (const dispose of disposers) dispose() };
    });
    ctx.effect(() => {
      let teardown = null;
      const cancel = whenBodyReady(() => {
        const augmenter = createPreviewAugmenter(translate);
        const appearance = new MutationObserver(() => {
          appearanceChanged();
          augmenter.refresh();
        });
        appearance.observe(document.body, { attributes: true, attributeFilter: ['data-ds-dark-theme'] });
        teardown = () => {
          appearance.disconnect();
          augmenter.dispose();
          ui.dispose();
        };
      });
      return () => {
        cancel();
        if (teardown !== null) teardown();
      };
    }, 'dsh-mermaid: preview augmenter');
  },
};
