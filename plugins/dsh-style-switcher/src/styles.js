    /* ------------------------------------------------------------------ *
     * Stylesheet: the panel's own chrome (host tokens only) plus the few    *
     * decorative overlays that give a look its texture.                    *
     * ------------------------------------------------------------------ */

    // A look with a dedicated conversation canvas rebinds the base token at
    // the transcript root, leaving the app chrome and left sidebar on the
    // look's original background.
    const CONVERSATION_CANVAS_RULES = [];
    for (const style of STYLES) {
      for (const scheme of ['light', 'dark']) {
        const mode = style[scheme];
        if (mode === null || typeof mode !== 'object') continue;
        if (typeof mode.conversationBg !== 'string' || mode.conversationBg === '') continue;
        const schemeScope = scheme === 'dark'
          ? ' body[data-ds-dark-theme]'
          : ' body:not([data-ds-dark-theme])';
        CONVERSATION_CANVAS_RULES.push(
          'html[data-dsh-style="' + style.id + '"]' + schemeScope
          + ' [data-phase]:not([data-phase="plain"]):not([contenteditable]){--dsw-alias-bg-base:var(--dshss-conversation-bg)}'
        );
      }
    }

    const STYLESHEET_RAW = [
      '.dshss-page{height:100%;overflow:auto;box-sizing:border-box;background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);font-family:var(--dsw-font-family);padding:32px 44px 56px}',
      '.dshss-inner{max-width:960px;margin:0 auto}',
      '.dshss-headerRow{display:flex;align-items:flex-start;justify-content:space-between;gap:16px}',
      '.dshss-title{margin:0;font-size:20px;line-height:28px;font-weight:600}',
      '.dshss-subtitle{margin:6px 0 0;max-width:62ch;font-size:13px;line-height:20px;color:var(--dsw-alias-label-tertiary)}',
      '.dshss-close{flex:none;display:inline-flex;align-items:center;justify-content:center;width:32px;height:32px;padding:0;border:1px solid transparent;border-radius:var(--dsw-radius-sm);background:transparent;color:var(--dsw-alias-label-secondary);cursor:pointer;transition:background-color 150ms ease,color 150ms ease}',
      '.dshss-close:hover{background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-primary)}',
      '.dshss-close:focus-visible{outline:2px solid var(--dsw-alias-state-business-primary);outline-offset:1px}',
      '.dshss-sameRow{display:flex;align-items:flex-start;gap:10px;margin-top:20px;padding:12px 14px;border:1px solid var(--dsw-alias-border-l2);border-radius:var(--dsw-radius-md);background:var(--dsw-alias-bg-layer-1);cursor:pointer;transition:border-color 150ms ease}',
      '.dshss-sameRow:hover{border-color:var(--dsw-alias-border-l3)}',
      '.dshss-check{flex:none;width:16px;height:16px;margin:2px 0 0;accent-color:var(--dsw-alias-brand-primary);cursor:pointer}',
      '.dshss-checkText{display:flex;flex-direction:column;gap:3px;min-width:0}',
      '.dshss-checkTitle{font-size:13px;line-height:20px;font-weight:600}',
      '.dshss-checkHint{font-size:12px;line-height:18px;color:var(--dsw-alias-label-tertiary)}',
      '.dshss-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(236px,1fr));gap:14px;margin-top:20px}',
      // Rest state is a hairline and no shadow; hover lifts the card by 1px and
      // hands it the look's own elevation signature (soft, hard offset, glow).
      // Depth comes from the look rather than a fixed Fluent shadow, so a pixel
      // look lifts with an offset block and a soft look with a blur.
      '.dshss-card{position:relative;display:flex;flex-direction:column;padding:0;border:1px solid var(--dsw-alias-border-l2);border-radius:var(--dsw-radius-lg);background:var(--dsw-alias-bg-layer-1);color:inherit;font:inherit;text-align:left;cursor:pointer;overflow:hidden;transition:border-color 150ms ease,box-shadow 150ms ease,transform 150ms ease}',
      '.dshss-card:hover{border-color:var(--dsw-alias-border-l4);box-shadow:var(--dsw-shadow-lv1-blur);transform:translateY(-1px)}',
      '.dshss-card:active{transform:translateY(0)}',
      '.dshss-card:focus-visible{outline:2px solid var(--dsw-alias-state-business-primary);outline-offset:2px}',
      '.dshss-card[data-active="true"]{border-color:var(--dsw-alias-brand-primary);box-shadow:0 0 0 1.5px var(--dsw-alias-brand-primary)}',
      '.dshss-preview{display:flex;height:86px;width:100%;overflow:hidden}',
      '.dshss-previewRail{display:flex;flex-direction:column;justify-content:center;gap:6px;width:36%;padding:12px}',
      '.dshss-previewMain{display:flex;flex:1;flex-direction:column;justify-content:space-between;gap:10px;padding:12px}',
      '.dshss-bar{display:block;height:6px;border-radius:999px}',
      '.dshss-swatch{display:block;width:14px;height:14px;border-radius:4px}',
      '.dshss-cardBody{display:flex;flex-direction:column;gap:4px;padding:12px 14px 14px}',
      '.dshss-cardName{display:flex;align-items:center;gap:8px;font-size:14px;font-weight:600;line-height:22px}',
      '.dshss-active{font-size:11px;font-weight:500;line-height:16px;padding:0 7px;border-radius:999px;background:var(--dsw-alias-brand-primary);color:var(--dsw-alias-label-primary-foreground)}',
      '.dshss-cardDesc{font-size:12px;line-height:18px;color:var(--dsw-alias-label-tertiary)}',
      '.dshss-footer{display:flex;align-items:center;flex-wrap:wrap;gap:14px;margin-top:26px;padding-top:18px;border-top:1px solid var(--dsw-alias-border-l2)}',
      '.dshss-reset{font:inherit;font-size:13px;line-height:20px;padding:7px 14px;border:1px solid var(--dsw-alias-border-l3);border-radius:var(--dsw-radius-sm);background:transparent;color:var(--dsw-alias-label-primary);cursor:pointer}',
      '.dshss-reset:hover:not(:disabled){background:var(--dsw-alias-interactive-bg-hover)}',
      '.dshss-reset:disabled{opacity:.45;cursor:default}',
      '.dshss-note{font-size:12px;line-height:18px;color:var(--dsw-alias-label-caption)}',
      '.dshss-split{display:flex;flex-direction:column;gap:12px;margin-top:20px}',
      '.dshss-splitRow{border:1px solid var(--dsw-alias-border-l2);border-radius:var(--dsw-radius-md);background:var(--dsw-alias-bg-layer-1);padding:12px 14px 14px}',
      '.dshss-splitHead{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:10px}',
      '.dshss-splitTitle{font-size:13px;line-height:20px;font-weight:600}',
      '.dshss-combo{display:inline-flex;gap:4px}',
      '.dshss-comboDot{display:block;width:10px;height:10px;border-radius:3px;box-shadow:inset 0 0 0 1px rgba(0,0,0,.1)}',
      '.dshss-chips{display:flex;flex-wrap:wrap;gap:8px}',
      '.dshss-chip{display:inline-flex;align-items:center;gap:7px;padding:6px 11px;border:1px solid var(--dsw-alias-border-l2);border-radius:999px;background:transparent;color:var(--dsw-alias-label-secondary);font:inherit;font-size:12px;line-height:18px;cursor:pointer;transition:border-color 150ms ease,background-color 150ms ease,color 150ms ease}',
      '.dshss-chip:hover{border-color:var(--dsw-alias-border-l4);color:var(--dsw-alias-label-primary)}',
      '.dshss-chip:focus-visible{outline:2px solid var(--dsw-alias-state-business-primary);outline-offset:1px}',
      '.dshss-chip[data-on="true"]{border-color:var(--dsw-alias-brand-primary);color:var(--dsw-alias-label-primary);background:var(--dsw-alias-interactive-bg-hover-accent)}',
      '.dshss-chipDot{flex:none;width:10px;height:10px;border-radius:50%;box-shadow:inset 0 0 0 1px rgba(0,0,0,.12)}',
      '.dshss-chipMark{font-size:11px;line-height:1;color:var(--dsw-alias-brand-primary)}',
      '.dshss-fontSection{margin-top:24px;padding-top:20px;border-top:1px solid var(--dsw-alias-border-l2)}',
      '.dshss-fontSection .dshss-sameRow{margin-top:0}',
      '.dshss-slotList{display:flex;flex-direction:column;gap:8px;margin-top:12px}',
      '.dshss-fontActions{display:flex;align-items:center;gap:8px;margin-top:12px}',
      '.dshss-slot{border:1px solid var(--dsw-alias-border-l2);border-radius:var(--dsw-radius-md);background:var(--dsw-alias-bg-layer-1);overflow:hidden;transition:border-color 150ms ease}',
      '.dshss-slot[data-open="true"]{border-color:var(--dsw-alias-border-l3)}',
      '.dshss-slotHead{display:flex;align-items:center;gap:10px;width:100%;padding:10px 12px;border:0;background:transparent;color:inherit;font:inherit;text-align:left;cursor:pointer;transition:background-color 150ms ease}',
      '.dshss-slotHead:hover{background:var(--dsw-alias-interactive-bg-hover)}',
      '.dshss-slotHead:focus-visible{outline:2px solid var(--dsw-alias-state-business-primary);outline-offset:-2px}',
      '.dshss-slotName{flex:none;font-size:13px;line-height:20px;font-weight:600}',
      '.dshss-slotValue{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:12px;line-height:18px;color:var(--dsw-alias-label-tertiary);text-align:right}',
      '.dshss-chevron{flex:none;display:block;color:var(--dsw-alias-label-tertiary);transition:transform 150ms ease}',
      '.dshss-slotBody{display:flex;flex-direction:column;gap:10px;padding:0 12px 12px}',
      '.dshss-slotSample{display:block;padding:10px 12px;border:1px dashed var(--dsw-alias-border-l3);border-radius:var(--dsw-radius-sm);background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);font-size:15px;line-height:24px;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}',
      '.dshss-pickerRow{display:flex;flex-wrap:wrap;gap:10px}',
      '.dshss-picker{display:flex;flex:1 1 220px;flex-direction:column;gap:5px;min-width:0}',
      '.dshss-pickerLabel{font-size:11px;line-height:16px;font-weight:500;color:var(--dsw-alias-label-tertiary)}',
      '.dshss-pickerTrigger{display:flex;align-items:center;justify-content:space-between;gap:8px;width:100%;padding:6px 10px;border:1px solid var(--dsw-alias-border-l2);border-radius:var(--dsw-radius-sm);background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);font:inherit;font-size:12px;line-height:18px;text-align:left;cursor:pointer;transition:border-color 150ms ease}',
      '.dshss-pickerTrigger:hover{border-color:var(--dsw-alias-border-l4)}',
      '.dshss-pickerTrigger:focus-visible{outline:2px solid var(--dsw-alias-state-business-primary);outline-offset:1px}',
      '.dshss-pickerValue{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
      // Fluent acrylic: a translucent menu material with a 1px lit top edge over
      // the look's own panel shadow. The fill is the host's own menu surface (a
      // semi-transparent surface2), so the material still belongs to the theme
      // instead of being a plugin-scoped tint. The inset highlight is a material
      // cue like the existing rgba(0,0,0,.1) hairline on the preview swatches,
      // not a text colour. `backdrop-filter` degrades to the opaque-ish fill in
      // engines that do not support it, so the list never becomes unreadable.
      '.dshss-pickerPanel{border:1px solid var(--dsw-alias-border-l3);border-radius:var(--dsw-radius-sm);background:var(--dsw-menu-surface-fill);backdrop-filter:blur(18px) saturate(1.25);box-shadow:inset 0 1px 0 rgba(255,255,255,.28),var(--dsw-shadow-lv2);overflow:hidden}',
      '.dshss-pickerSearch{display:block;width:100%;box-sizing:border-box;padding:7px 10px;border:0;border-bottom:1px solid var(--dsw-alias-border-l2);background:transparent;color:var(--dsw-alias-label-primary);font:inherit;font-size:12px;line-height:18px;outline:none}',
      '.dshss-pickerList{display:flex;flex-direction:column;max-height:220px;overflow:auto;overscroll-behavior:contain}',
      '.dshss-pickerOption{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:6px 10px;border:0;background:transparent;color:var(--dsw-alias-label-primary);font:inherit;font-size:13px;line-height:20px;text-align:left;cursor:pointer}',
      '.dshss-pickerOption[data-active="true"]{background:var(--dsw-alias-interactive-bg-hover)}',
      '.dshss-pickerOption[data-on="true"]{color:var(--dsw-alias-state-business-primary);font-weight:600}',
      '.dshss-pickerMark{flex:none;color:var(--dsw-alias-state-business-primary)}',
      '.dshss-pickerEmpty{padding:10px;font-size:12px;line-height:18px;color:var(--dsw-alias-label-tertiary)}',
      '.dshss-tweaks{display:flex;flex-wrap:wrap;align-items:center;gap:16px}',
      '.dshss-tweak{display:inline-flex;align-items:center;gap:7px;font-size:12px;line-height:18px;color:var(--dsw-alias-label-secondary)}',
      '.dshss-tweakNote{font-size:11px;line-height:16px;color:var(--dsw-alias-label-caption)}',
      '.dshss-slotHint{font-size:11px;line-height:16px;color:var(--dsw-alias-label-caption)}',
      '.dshss-tweakSelect{display:inline-flex;align-items:center;gap:12px;flex:none;height:36px;padding:0 14px;border:none;border-radius:var(--dsw-radius-md);background:var(--dsw-alias-bg-module-platform);font:inherit;font-size:14px;line-height:22px;color:var(--dsw-alias-label-primary);cursor:pointer}',
      '@media (hover:hover){.dshss-tweakSelect:hover:not(:disabled){background:var(--dsw-alias-interactive-bg-hover)}}',
      '.dshss-tweakSelect:disabled{opacity:.55;cursor:not-allowed}',
      '.dshss-tweakSelectChevron{flex:none;display:block}',
      '.dshss-selectMenu{position:fixed;z-index:1100;box-sizing:border-box;display:flex;flex-direction:column;gap:0;width:max-content;min-width:min(144px,calc(100vw - 24px));max-width:min(360px,calc(100vw - 24px));max-height:calc(100vh - 24px);overflow-y:auto;padding:4px;border:0;border-radius:var(--dsw-radius-lg);background:var(--dsw-menu-surface-fill);-webkit-backdrop-filter:var(--dsw-menu-backdrop-filter);backdrop-filter:var(--dsw-menu-backdrop-filter);box-shadow:var(--dsw-elevation-prominent);--dsw-elevation-stroke-color:var(--dsw-alias-border-l1);font-size:13px;line-height:20px;animation:dshss-select-in 40ms ease-out}',
      '.dshss-selectItem{display:flex;align-items:center;gap:6px;width:100%;min-height:34px;padding:6px 8px;border:none;border-radius:var(--dsw-radius-md);background:transparent;cursor:pointer;font:inherit;font-size:13px;line-height:20px;color:var(--dsw-alias-label-primary);text-align:left}',
      '@media (hover:hover){.dshss-selectItem:hover:not(:disabled){background:var(--dsw-alias-interactive-bg-hover)}}',
      '.dshss-selectItem:focus-visible{background:var(--dsw-alias-interactive-bg-hover);outline:none}',
      '.dshss-selectItem:disabled{opacity:.4;cursor:not-allowed}',
      '.dshss-selectItemLabel{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
      '.dshss-selectItemCheck{flex:none;width:14px;height:14px;color:var(--dsw-alias-label-primary)}',
      '@keyframes dshss-select-in{from{opacity:0}}',
      '@media (prefers-reduced-motion: reduce){.dshss-selectMenu{animation:none}}',
      '.dshss-specimen{display:flex;flex-direction:column;gap:8px;margin-top:20px;padding:14px;border:1px solid var(--dsw-alias-border-l2);border-radius:var(--dsw-radius-md);background:var(--dsw-alias-bg-layer-1)}',
      '.dshss-specimenTitle{font-size:12px;line-height:18px;font-weight:600;color:var(--dsw-alias-label-secondary)}',
      '.dshss-specimenRow{display:flex;gap:12px;align-items:baseline;min-width:0}',
      '.dshss-specimenLabel{flex:none;width:96px;font-size:11px;line-height:16px;color:var(--dsw-alias-label-tertiary)}',
      '.dshss-specimenText{flex:1;min-width:0;font-size:14px;line-height:22px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
      '.dshss-specimenHeadings{display:flex;flex-direction:column;gap:2px;flex:1;min-width:0}',
      '.dshss-specimenH1{font-size:20px;line-height:28px;font-weight:600}',
      '.dshss-specimenH2{font-size:15px;line-height:22px;font-weight:600}',
      '.dshss-specimenSessionTitle{font-size:14px;line-height:20px}',
      '.dshss-specimenCode{font-size:13px;line-height:20px}',
      '.dshss-specimenTerminal{font-size:13px;line-height:20px}',
      '.dshss-fontNote{font-size:12px;line-height:18px;color:var(--dsw-alias-label-caption)}',
      '.dshss-fontError{display:flex;align-items:center;flex-wrap:wrap;gap:8px;margin-top:10px}',
      '.dshss-fontSource{display:flex;align-items:center;flex-wrap:wrap;gap:8px;margin-top:12px}',
      '.dshss-inlineAction{flex:none;font:inherit;font-size:12px;line-height:18px;padding:2px 9px;border:1px solid var(--dsw-alias-border-l3);border-radius:var(--dsw-radius-xs);background:transparent;color:var(--dsw-alias-label-secondary);cursor:pointer;transition:background-color 150ms ease,color 150ms ease}',
      '.dshss-inlineAction:hover{background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-primary)}',
      '.dshss-inlineAction:focus-visible{outline:2px solid var(--dsw-alias-state-business-primary);outline-offset:1px}',
      '.dshss-reset[data-confirm="true"]{background:var(--dsw-alias-interactive-bg-hover-danger);border-color:var(--dsw-alias-label-tertiary)}',
      '.dshss-info{display:inline-flex;align-items:center;justify-content:center;gap:4px;box-sizing:border-box;flex:none;width:20px;height:20px;padding:0;border:none;border-radius:var(--dsw-radius-sm);background:transparent;color:var(--dsw-alias-label-caption);font-size:12px;line-height:18px;cursor:pointer}',
      '@media (hover:hover){.dshss-info:hover:not(:disabled){background:var(--dsw-alias-interactive-bg-hover)}}',
      '.dshss-info:active:not(:disabled){background:var(--dsw-alias-interactive-bg-active)}',
      '.dshss-info:disabled{cursor:not-allowed;opacity:.4}',
      '.dshss-infoTip{display:inline-flex;align-items:safe center;gap:8px;position:fixed;z-index:1100;width:max-content;box-sizing:border-box;max-width:min(50vw,calc(100vw - 24px));max-height:calc(100vh - 24px);overflow:auto;padding:3px 7px;border-radius:var(--dsw-radius-sm);background:var(--dsw-alias-tooltip-bg);color:var(--dsw-alias-tooltip-label);font-size:13px;line-height:20px;white-space:pre-line;overflow-wrap:break-word;pointer-events:none;animation:dshss-tooltip-in 150ms var(--ds-ease-in-out)}',
      '.dshss-infoTip[data-pinned]{pointer-events:auto}',
      '.dshss-infoTipLabel{min-width:0}',
      ".dshss-infoTip[data-side='right'],.dshss-infoTip[data-side='left']{transform:translateY(-50%)}",
      ".dshss-infoTip[data-side='bottom']{transform:translateX(-50%)}",
      ".dshss-infoTip[data-side='top']{transform:translate(-50%,-100%)}",
      '@keyframes dshss-tooltip-in{from{opacity:0}}',
      '@media (prefers-reduced-motion: reduce){.dshss-infoTip{animation:none}}',
      // Fluent's motion fundamental is a 150 ms ease; honour the reader who asked
      // the system for less. One block, every panel transition and the hover
      // lift, so a reduced-motion preference never leaves a half-animated panel.
      '@media (prefers-reduced-motion: reduce){.dshss-page .dshss-card,.dshss-page .dshss-chip,.dshss-page .dshss-slot,.dshss-page .dshss-slotHead,.dshss-page .dshss-sameRow,.dshss-page .dshss-close,.dshss-page .dshss-inlineAction,.dshss-page .dshss-pickerTrigger,.dshss-page .dshss-chevron{transition:none}.dshss-page .dshss-card:hover,.dshss-page .dshss-card:active{transform:none}}',
      // Decorative layers paint on the conversation root's own background, i.e.
      // behind every message: sidebars, the caption row and the style panel stay
      // clean and the art never tints text.
      //
      // --dshss-veil is the FIRST layer of every style's background: an opaque
      // fade to the style's base colour across the last ~236px of the pane. The
      // composer is a translucent card, so any drawing painted beneath it shows
      // through it; the veil keeps the art (and the pattern repeats) away from
      // the input area entirely and leaves the last lines of the transcript easy
      // to read. Art anchored to the bottom is offset above the veil instead.
      'html[data-dsh-style] [data-phase]:not([data-phase="plain"]):not([contenteditable]){--dshss-veil:none}',
      'html[data-dsh-style] [data-message-bubble]{border:1px solid var(--dsw-alias-border-l4);box-sizing:border-box}',
      // QuotePreview paints its marker and excerpt from the business accent.
      // A look can give quotes their own role without changing status colours;
      // the fallback preserves the host's previous accent for unthemeable pages.
      'html[data-dsh-style] [data-quote-preview]{color:var(--dshss-quote-color,var(--dsw-alias-state-business-primary))}',
      // ZCode's monochrome accent makes composer reference tokens black, while
      // an interactive skill chip in a sent bubble uses --dsw-alias-link. Give
      // the composer side the same link role across all three DOM shapes:
      // claimed command chips, atomic reference chips, and editable plain-text
      // references (such as a /skill picked from the menu). Invalid chips keep
      // their error colour, and --dsw-alias-state-business-primary stays intact
      // for other controls (such as the active tab).
      'html[data-dsh-style="zcode"] [data-composer-text-ref],html[data-dsh-style="zcode"] [data-composer-command] span[class*="_reference"]:not([class*="_invalid"]),html[data-dsh-style="zcode"] [data-composer-chip] span[class*="_reference"]:not([class*="_invalid"]){color:var(--dsw-alias-link)}',
      // Brand mark. The official whale and wordmark artwork stay in place: they
      // are the product's own mark and the mark slot is sized by the host, so
      // swapping its geometry is what broke the hero before. Each look only
      // tints them through the inherited colour, which keeps pixel / mario /
      // claude / opencode inside their palette while github-dark, vscode,
      // minimal, blue and eyecare keep the untouched ink colour.
      'html[data-dsh-style]{--dshss-brand-tint:currentColor}',
      // The desktop shell rounds the conversation column's top-left corner with
      // its own `--dsh-windows-content-radius` (16px) on the layout frame, so a
      // zero-radius look still showed a rounded corner inside the window frame.
      // Set the variable on the element that *consumes* it (`_centerCol`), which
      // avoids a specificity fight with the shell's `.frame` rule or any guess
      // about where the shell puts `data-windows-titlebar`; the installation
      // contains exactly one `_centerCol` class.
      'html[data-dsh-style] [class*="_centerCol"]{--dsh-windows-content-radius:var(--dsw-radius-lg,16px)}',
      'html[data-dsh-style] [data-slot="sidebar.brand.mark"],html[data-dsh-style] [data-slot="sidebar.brand.name"],html[data-dsh-style] [data-slot="conversation.hero.brand.mark"]{color:var(--dshss-brand-tint)}',
      'html[data-dsh-style="mario"]{--dshss-brand-tint:#b07a12}',
      'html[data-dsh-style="mario"] body[data-ds-dark-theme]{--dshss-brand-tint:#ffd23f}',
      'html[data-dsh-style="pixel-core"]{--dshss-brand-tint:#101010}',
      'html[data-dsh-style="pixel-core"] body[data-ds-dark-theme]{--dshss-brand-tint:#d8ffd8}',
      'html[data-dsh-style="ibm"]{--dshss-brand-tint:#0f62fe}',
      'html[data-dsh-style="ibm"] body[data-ds-dark-theme]{--dshss-brand-tint:#78a9ff}',
      'html[data-dsh-style="claude"]{--dshss-brand-tint:#c96442}',
      'html[data-dsh-style="claude"] body[data-ds-dark-theme]{--dshss-brand-tint:#d97757}',
      // The official Claude canvas #151515 is too black for the transcript in
      // this build. Rebind the canvas token only on the conversation root, so
      // the sidebar (#111111) and every page outside the transcript keep the
      // look's original depth. #1c1c1b is the perceptual midpoint between
      // Claude's #151515 and VS Code's #232326.
      ...CONVERSATION_CANVAS_RULES,
      // ZCode's block-level code sits a visible step from the page canvas,
      // and a hairline around the whole block (banner + code body) keeps that
      // boundary readable at either end of the light/dark ladder. The stable
      // `md-code-block` hook is the host's own root class; inline code chips
      // keep their own fill and hairline.
      'html[data-dsh-style="zcode"] .md-code-block{border:1px solid var(--dsw-alias-border-l3)}',
      // The mode picker prints each preset's description at 12px in the
      // caption role. ZCode light's caption is a quiet metadata step that
      // lands near 2:1 on the menu surface, so only that description is
      // promoted to the look's secondary label in light mode; the caption
      // token and every other use of it stay unchanged. `itemDesc` is the
      // stable local class name of the preset picker's row description.
      'html[data-dsh-style="zcode"] body:not([data-ds-dark-theme]) [role="menu"] [class*="_itemDesc"]{color:var(--dsw-alias-label-secondary)}',
      // The right sidebar is the preview surface beside the transcript, not
      // app chrome. In Claude dark it joins the conversation canvas while the
      // left sidebar keeps #111111 and pages outside both keep #151515. Only
      // the open panel gets this token: the collapsed shell stays mounted, and
      // giving it an opaque background or unconditional token would cover the
      // transcript. The docked pane bodies already ask for --dsw-alias-bg-base.
      'html[data-dsh-style="claude"] body[data-ds-dark-theme] [data-sidebar-right-panel][data-sidebar-right-open]{--dsw-alias-bg-base:var(--dshss-conversation-bg,#1c1c1b)}',
      'html[data-dsh-style="opencode"]{--dshss-brand-tint:#3b5cf6}',
      'html[data-dsh-style="opencode"] body[data-ds-dark-theme]{--dshss-brand-tint:#fab283}',
      'html[data-dsh-style="jinan"]{--dshss-brand-tint:#2f7f78}',
      'html[data-dsh-style="jinan"] body[data-ds-dark-theme]{--dshss-brand-tint:#5fd3c0}',
      'html[data-dsh-style="ocean"]{--dshss-brand-tint:#0e7490}',
      'html[data-dsh-style="ocean"] body[data-ds-dark-theme]{--dshss-brand-tint:#38bdf8}',
      'html[data-dsh-style="sakura"]{--dshss-brand-tint:#d6336c}',
      'html[data-dsh-style="sakura"] body[data-ds-dark-theme]{--dshss-brand-tint:#ffb3c9}',
      'html[data-dsh-style="paris"]{--dshss-brand-tint:#a8576a}',
      'html[data-dsh-style="paris"] body[data-ds-dark-theme]{--dshss-brand-tint:#e3a3a3}',
      'html[data-dsh-style="newsprint"]{--dshss-brand-tint:#1e1c18}',
      'html[data-dsh-style="newsprint"] body[data-ds-dark-theme]{--dshss-brand-tint:#ece7db}',
      // Light mode takes the look one octave down: the cyan mark measured
      // 1.44:1 on the pale lavender canvas and read as a smudge, so the mark is
      // violet there and keeps its cyan in the dark, where the glow is the point.
      'html[data-dsh-style="neon"]{--dshss-brand-tint:#6c2bff}',
      'html[data-dsh-style="neon"] body[data-ds-dark-theme]{--dshss-brand-tint:#22e0ff}',
      'html[data-dsh-style="gta"]{--dshss-brand-tint:#c2410c}',
      'html[data-dsh-style="gta"] body[data-ds-dark-theme]{--dshss-brand-tint:#ff8b3d}',
      // The composer card is glass in the host and paints
      // `--dsw-specific-input-major`, which every look now derives as an opaque
      // neutral (see modeTokens). Keeping that rule in tokens means no literal
      // colour and no !important is needed here; the editable surface stays
      // transparent so the card's own fill shows through.
      'html[data-dsh-style] [data-composer-card] textarea,html[data-dsh-style] [data-composer-card] [contenteditable="true"]{background-color:transparent}',
      // A little more than a recolour where the look has a texture of its own.
      'html[data-dsh-style="neon"] [data-slot="sidebar.brand.mark"] svg,html[data-dsh-style="neon"] [data-slot="conversation.hero.brand.mark"] svg{filter:drop-shadow(0 0 6px rgba(108,43,255,.45))}',
      'html[data-dsh-style="neon"] body[data-ds-dark-theme] [data-slot="sidebar.brand.mark"] svg,html[data-dsh-style="neon"] body[data-ds-dark-theme] [data-slot="conversation.hero.brand.mark"] svg{filter:drop-shadow(0 0 6px rgba(34,224,255,.55))}',
      'html[data-dsh-style="newsprint"] [data-slot="sidebar.brand.mark"] svg,html[data-dsh-style="newsprint"] [data-slot="conversation.hero.brand.mark"] svg{filter:sepia(.45) contrast(1.05)}',
      // Neon's wash is two oversized glow layers that the drift below carries
      // across the whole pane. Two numbers make that work.
      //
      // Both centres sit at `at 50% 50%` rather than at the old
      // corner anchors (10% -8%, 90% -2%). A background-position percentage
      // shifts an oversized layer by (size − 100)% of the box, and only in the
      // negative direction, so a glow anchored near an edge could only slide
      // further out of the pane: the first version moved visibly, but only along
      // the top corners, which is exactly how it read.
      //
      // 170% sizing gives the pair a travel window of 70% of the pane in each
      // axis, and every position stays inside 0%–100%, the only range in which an
      // oversized layer cannot wrap or expose a hard edge — so no seam can appear
      // at any point of the cycle. The ellipse radii are absolute, so oversizing
      // moves each glow's centre without changing how softly it falls off.
      'html[data-dsh-style="neon"] [data-phase]:not([data-phase="plain"]):not([contenteditable]){background-image:var(--dshss-veil),radial-gradient(70rem 48rem at 50% 50%,rgba(108,43,255,.13),transparent 64%),radial-gradient(64rem 44rem at 50% 50%,rgba(162,28,175,.11),transparent 64%);background-repeat:no-repeat,no-repeat,no-repeat;background-size:100% 100%,170% 170%,170% 170%;background-position:0 0,92% 92%,8% 92%}',
      // Dark keeps the cyan/magenta pair and its alphas exactly as they shipped.
      // The gradient *geometry* is shared with the rule above, so the centres must
      // be restated here too: the sizes and the drift keyframes are written for
      // `at 50% ...`, and leaving the old corner anchors would have the dark glows
      // start outside the pane now that the layers are oversized to 170%.
      'html[data-dsh-style="neon"] body[data-ds-dark-theme] [data-phase]:not([data-phase="plain"]):not([contenteditable]){background-image:var(--dshss-veil),radial-gradient(70rem 48rem at 50% 50%,rgba(34,224,255,.13),transparent 64%),radial-gradient(64rem 44rem at 50% 50%,rgba(255,79,216,.12),transparent 64%)}',
      // FALLBACK path only: on every page load src/neon-path.js injects a
      // freshly randomised @keyframes of this same name after this stylesheet,
      // which wins. This fixed one keeps the look alive when that generator
      // cannot run. It leaves the top corners, meets just above the middle and
      // settles there, so the lower half of the screen never moves.
      '@keyframes dshss-neon-drift{0%{background-position:0 0,92% 92%,8% 92%}35%{background-position:0 0,52% 52%,52% 52%}60%{background-position:0 0,55% 50%,49% 55%}100%{background-position:0 0,92% 92%,8% 92%}}',
      // Not gated on prefers-reduced-motion. That gate is the right default for
      // UI motion, but a machine whose Windows animation setting is off reports
      // `reduce`, and this wash then looked completely static — indistinguishable
      // from a bug. The drift is deliberately below the threshold of discomfort
      // (low alpha, long period, no text or layout movement), so it runs
      // unconditionally; the whole effect is one declaration to remove.
      'html[data-dsh-style="neon"] [data-phase]:not([data-phase="plain"]):not([contenteditable]){animation:dshss-neon-drift 36s ease-in-out infinite}',
      // Inline code needs to read as its own object on the neon canvas. The
      // look's inline-code fill is a tint of the accent (violet in light, cyan
      // in dark) instead of the near-page neutral it had; the border is raised
      // from the host's 6% hairline to the accent so the chip has an edge.
      // Both markdown roots are covered: DSH hashes its module class
      // (`*_markdown`), while the shared renderer also carries a plain
      // `.markdown` class.
      'html[data-dsh-style="neon"] [data-phase] [class*="_markdown"] :not(pre) > code,html[data-dsh-style="neon"] [data-phase] .markdown :not(pre) > code{border-color:color-mix(in srgb,var(--dsw-alias-brand-primary) 55%,transparent)}',
      // The thinking block's title row (DSH's `VJlF5q` disclosure header) stays
      // sticky while expanded, as the host intends, and paints itself with the
      // opaque `bg-base`, which cuts the drifting wash out behind it: on the neon
      // canvas the row reads as a black band over a lit pane. Under neon it
      // becomes a glass strip instead: a thin tint of the row's own base colour
      // with a backdrop blur, so the wash shows through and thought text that
      // scrolls behind it is blurred rather than legible. Specificity (0,5,1)
      // beats the host's (0,4,0).
      'html[data-dsh-style="neon"] [data-phase]:not([data-phase="plain"]):not([contenteditable]) [data-disclosure-header]{background:color-mix(in srgb,var(--dsw-alias-bg-base) 58%,transparent);backdrop-filter:blur(14px) saturate(1.2)}',
      'html[data-dsh-style="pixel-core"] [data-phase]:not([data-phase="plain"]):not([contenteditable]){background-image:none}',
      'html[data-dsh-style="pixel-core"] img,html[data-dsh-style="pixel-core"] video{image-rendering:pixelated}',
      'html[data-dsh-style="pixel-core"] ::-webkit-scrollbar-thumb{border-radius:0}',
      'html[data-dsh-style="blue"] [data-phase]:not([data-phase="plain"]):not([contenteditable]){background-image:var(--dshss-veil),radial-gradient(64rem 38rem at 50% -12%,rgba(29,78,216,.07),transparent 64%)}',
      'html[data-dsh-style="eyecare"] [data-phase]:not([data-phase="plain"]):not([contenteditable]){background-image:var(--dshss-veil),radial-gradient(70rem 38rem at 50% -12%,rgba(168,201,138,.12),transparent 64%)}',
      'html[data-dsh-style="mario"] [data-phase]:not([data-phase="plain"]):not([contenteditable]){background-image:var(--dshss-veil),url("style-switcher/assets/artwork/coin-light.svg"),radial-gradient(70rem 34rem at 50% -14%,rgba(255,255,255,.42),transparent 62%);background-repeat:no-repeat,repeat,no-repeat;background-position:0 0,0 0,0 0;background-size:100% 100%,168px 168px,100% 100%;image-rendering:pixelated}',
      'html[data-dsh-style="mario"] body[data-ds-dark-theme] [data-phase]:not([data-phase="plain"]):not([contenteditable]){background-image:var(--dshss-veil),url("style-switcher/assets/artwork/plumber.svg"),url("style-switcher/assets/artwork/coin.svg"),radial-gradient(70rem 34rem at 50% -10%,rgba(120,180,255,.12),transparent 60%);background-repeat:no-repeat,no-repeat,repeat,no-repeat;background-position:0 0,right 6% bottom 252px,0 0,0 0;background-size:100% 100%,min(16vw,148px) auto,168px 168px,100% 100%;image-rendering:pixelated}',
      'html[data-dsh-style="gta"] [data-phase]:not([data-phase="plain"]):not([contenteditable]){background-image:var(--dshss-veil),linear-gradient(180deg,rgba(255,139,61,.16) 0%,rgba(255,79,139,.07) 26%,transparent 46%),radial-gradient(120% 70% at 50% 118%,rgba(18,9,22,.40),transparent 62%)}',
      'html[data-dsh-style="gta"] body[data-ds-dark-theme] [data-phase]:not([data-phase="plain"]):not([contenteditable]){background-image:var(--dshss-veil),linear-gradient(180deg,rgba(255,139,61,.20) 0%,rgba(255,79,139,.10) 28%,transparent 52%),radial-gradient(120% 70% at 50% 118%,rgba(0,0,0,.50),transparent 60%)}',
      'html[data-dsh-style="sakura"] [data-phase]:not([data-phase="plain"]):not([contenteditable]){background-image:var(--dshss-veil),url("style-switcher/assets/artwork/sakura-light.svg"),radial-gradient(70rem 34rem at 50% -12%,rgba(255,143,177,.10),transparent 60%);background-repeat:no-repeat,repeat,no-repeat;background-position:0 0,0 0,0 0;background-size:100% 100%,300px 300px,100% 100%}',
      'html[data-dsh-style="sakura"] body[data-ds-dark-theme] [data-phase]:not([data-phase="plain"]):not([contenteditable]){background-image:var(--dshss-veil),url("style-switcher/assets/artwork/sakura.svg"),radial-gradient(70rem 34rem at 50% -12%,rgba(255,143,177,.12),transparent 60%);background-repeat:no-repeat,repeat,no-repeat;background-position:0 0,0 0,0 0;background-size:100% 100%,300px 300px,100% 100%}',
      'html[data-dsh-style="ocean"] [data-phase]:not([data-phase="plain"]):not([contenteditable]){background-image:var(--dshss-veil),url("style-switcher/assets/artwork/ocean-light.svg"),radial-gradient(70rem 40rem at 50% -12%,rgba(56,189,248,.10),transparent 60%);background-repeat:no-repeat,no-repeat,no-repeat;background-position:0 0,center bottom 240px,0 0;background-size:100% 100%,100% auto,100% 100%}',
      'html[data-dsh-style="ocean"] body[data-ds-dark-theme] [data-phase]:not([data-phase="plain"]):not([contenteditable]){background-image:var(--dshss-veil),url("style-switcher/assets/artwork/ocean.svg"),radial-gradient(70rem 40rem at 50% -12%,rgba(56,189,248,.14),transparent 60%);background-repeat:no-repeat,no-repeat,no-repeat;background-position:0 0,center bottom 240px,0 0;background-size:100% 100%,100% auto,100% 100%}',
      'html[data-dsh-style="newsprint"] [data-phase]:not([data-phase="plain"]):not([contenteditable]){background-image:var(--dshss-veil),linear-gradient(180deg,rgba(255,255,255,.45),transparent 34%),radial-gradient(circle,rgba(30,28,24,.04) 0 1.1px,transparent 1.6px);background-repeat:no-repeat,no-repeat,repeat;background-position:0 0,0 0,0 0;background-size:100% 100%,100% 100%,6px 6px}',
      'html[data-dsh-style="newsprint"] body[data-ds-dark-theme] [data-phase]:not([data-phase="plain"]):not([contenteditable]){background-image:var(--dshss-veil),radial-gradient(circle,rgba(236,231,219,.03) 0 1px,transparent 1.5px);background-repeat:no-repeat,repeat;background-position:0 0,0 0;background-size:100% 100%,6px 6px}',
      // No decorative wash for this look: Claude's own canvas is a flat warm
      // neutral, and a clay-tinted glow read as a dirty band behind the text.
      'html[data-dsh-style="opencode"] [data-phase]:not([data-phase="plain"]):not([contenteditable]){background-image:var(--dshss-veil),radial-gradient(56rem 32rem at 50% -12%,rgba(59,92,246,.06),transparent 60%)}',
      'html[data-dsh-style="opencode"] body[data-ds-dark-theme] [data-phase]:not([data-phase="plain"]):not([contenteditable]){background-image:var(--dshss-veil),radial-gradient(56rem 32rem at 50% -12%,rgba(250,178,131,.07),transparent 60%)}',
      'html[data-dsh-style="jinan"] [data-phase]:not([data-phase="plain"]):not([contenteditable]){background-image:var(--dshss-veil),url("style-switcher/assets/artwork/jinan-light.svg"),radial-gradient(70rem 36rem at 50% -12%,rgba(95,211,192,.12),transparent 62%);background-repeat:no-repeat,no-repeat,no-repeat;background-position:0 0,center bottom 240px,0 0;background-size:100% 100%,min(52%,660px) auto,100% 100%}',
      'html[data-dsh-style="jinan"] body[data-ds-dark-theme] [data-phase]:not([data-phase="plain"]):not([contenteditable]){background-image:var(--dshss-veil),url("style-switcher/assets/artwork/jinan.svg"),radial-gradient(70rem 36rem at 50% -12%,rgba(95,211,192,.12),transparent 62%);background-repeat:no-repeat,no-repeat,no-repeat;background-position:0 0,center bottom 240px,0 0;background-size:100% 100%,min(52%,660px) auto,100% 100%}',
      'html[data-dsh-style="paris"] [data-phase]:not([data-phase="plain"]):not([contenteditable]){background-image:var(--dshss-veil),url("style-switcher/assets/artwork/paris-light.svg"),radial-gradient(60rem 34rem at 80% 112%,rgba(227,163,163,.14),transparent 62%);background-repeat:no-repeat,no-repeat,no-repeat;background-position:0 0,right 3% bottom 240px,0 0;background-size:100% 100%,min(44%,520px) auto,100% 100%}',
      'html[data-dsh-style="paris"] body[data-ds-dark-theme] [data-phase]:not([data-phase="plain"]):not([contenteditable]){background-image:var(--dshss-veil),url("style-switcher/assets/artwork/paris.svg"),radial-gradient(60rem 34rem at 80% 112%,rgba(227,163,163,.14),transparent 62%);background-repeat:no-repeat,no-repeat,no-repeat;background-position:0 0,right 3% bottom 240px,0 0;background-size:100% 100%,min(44%,520px) auto,100% 100%}',
      // IBM's Carbon is a flat grey canvas with a single interactive blue; like
      // Claude it ships no decorative wash, so there is no background-image rule
      // for `ibm` at all. Adding a tint here would misrepresent Carbon, whose
      // whole point is that the greys carry the page.
    ].join('\n');

    // Bump ASSET_VERSION whenever an art file changes: the Host serves assets
    // as immutable, so a stable URL would keep an old drawing in the browser.
    const STYLESHEET = STYLESHEET_RAW.replace(
      /style-switcher\/assets\/artwork\/([a-z0-9.-]+)\.svg/g,
      'style-switcher/assets/artwork/$1.svg?v=' + ASSET_VERSION
    );
