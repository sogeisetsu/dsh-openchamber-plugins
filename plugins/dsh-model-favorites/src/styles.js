    // -------------------------------------------------------------------------
    // Styles
    // -------------------------------------------------------------------------
    const CSS = `
/* DSH's CSS has no universal border-box reset, so state it here: without it a
   width:100% row plus its own padding overflows the menu and the row-end star
   is clipped by the menu's overflow:hidden. */
.mfp-menu,.mfp-trigger,.mfp-section,.mfp-section-button,.mfp-row,.mfp-effort-row,.mfp-search,.mfp-status,.mfp-foot,.mfp-info{box-sizing:border-box}
/* =========================================================================
   Trigger: the shipped composer model chip's geometry (ModelSelect.module.css:
   28px high, 13/20, label-secondary, sm radius, 4px gap). Provider and effort
   are this plugin's additions, so they must collapse before the model name.
   ========================================================================= */
.mfp-root{display:inline-flex;flex:0 1 auto;min-width:0;max-width:100%}
.mfp-trigger{display:inline-flex;align-items:center;gap:4px;min-width:0;max-width:360px;height:28px;
  padding:0 4px 0 8px;border:0;border-radius:var(--dsw-radius-sm,8px);background:transparent;
  color:var(--dsw-alias-label-secondary);font:inherit;font-size:13px;line-height:20px;font-weight:400;
  cursor:pointer;transition:background-color 100ms var(--ds-ease-in-out,ease)}
.mfp-trigger:hover:not(:disabled){background:var(--dsw-alias-interactive-bg-hover,var(--dsw-alias-bg-layer-2))}
.mfp-trigger:focus-visible{outline:none;box-shadow:0 0 0 2px var(--dsw-focus-ring-color,var(--dsw-alias-brand-primary))}
.mfp-trigger:disabled{cursor:default;opacity:.6}
/* The composer's own compact variables toggle on *fit*, not width: when the
   trailing control group wraps to its own line they can switch back off, so a
   seat that only consumes them collapses to an icon at one width and shows the
   model name again at a narrower one. Stage the collapse from the row
   container instead (the same inline-size container DSH's own chips query),
   and keep the absolute 360px cap so the row can wrap instead of overflowing
   the composer card. Outside a composer there is no container ancestor and
   none of these rules match. */
.mfp-trigger-icon{display:none;flex:0 0 auto;width:16px;height:16px;align-items:center;justify-content:center}
.mfp-trigger-icon svg{display:block;width:16px;height:16px}
.mfp-trigger-provider{display:inline;flex:0 100000 auto;min-width:0;
  max-width:10em;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;
  color:var(--dsw-alias-label-caption);font-size:11px;line-height:16px}
.mfp-trigger-label{display:block;flex:1 1 auto;min-width:0;
  overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
/* The shipped selector's fallback renders an optional catalog model.badge
   beside the name: before it in the trigger, after it in menus. Reuse the
   shipped Tag geometry and tones so provider badges look unchanged. */
.mfp-label-badged{display:inline-flex;align-items:center;gap:4px;min-width:0;max-width:100%;
  vertical-align:baseline}
.mfp-label-name{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.mfp-model-badge{display:inline-flex;align-items:center;flex:none;border-radius:999px;
  corner-shape:round;padding:1px 8px;font-size:11px;line-height:17px;font-weight:500;
  white-space:nowrap}
.mfp-model-badge[data-tone="outline"]{border:0.5px solid var(--dsw-alias-border-l4);
  color:var(--dsw-alias-label-tertiary)}
.mfp-model-badge[data-tone="solid"]{background:var(--dsw-alias-label-primary);
  color:var(--dsw-alias-bg-layer-3)}
.mfp-model-badge[data-tone="neutral"]{background:var(--dsw-alias-bg-module-platform);
  color:var(--dsw-alias-label-secondary)}
.mfp-model-badge[data-tone="quiet"]{color:var(--dsw-alias-label-tertiary)}
.mfp-model-badge[data-tone="success"]{
  background:color-mix(in srgb,var(--dsw-alias-state-success-primary) 10%,transparent);
  color:var(--dsw-alias-state-success-primary)}
.mfp-model-badge[data-tone="info"]{
  background:color-mix(in srgb,var(--dsw-alias-state-business-primary) 10%,transparent);
  color:var(--dsw-alias-state-business-primary)}
.mfp-model-badge[data-tone="warning"]{
  background:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 12%,transparent);
  color:var(--dsw-alias-state-warn-primary)}
.mfp-model-badge[data-tone="danger"]{
  background:color-mix(in srgb,var(--dsw-alias-state-error-primary) 10%,transparent);
  color:var(--dsw-alias-state-error-primary)}
.mfp-trigger-effort{display:inline;flex:0 1000 auto;min-width:0;
  max-width:8em;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;
  color:var(--dsw-alias-label-caption);font-size:12px;line-height:18px}
.mfp-trigger-team{display:inline-flex;flex:0 0 auto;align-items:center;justify-content:center}
.mfp-trigger-team svg{display:block}
.mfp-trigger-team-mode:not(:disabled) :is(.mfp-trigger-team,.mfp-trigger-effort,.mfp-trigger-chevron,.mfp-trigger-icon){
  color:var(--dsw-alias-button-info-fill,var(--dsw-alias-state-business-primary))}
.mfp-trigger-chevron{display:inline-flex;flex:0 0 auto;color:var(--dsw-alias-label-caption)}
.mfp-trigger-chevron svg{width:12px;height:12px}
/* Provider first, then effort, then the model name, then the icon. The last
   cut is 520px, not 400: the composer's minimum card width keeps the row
   around 460-500px at the narrowest usable window, so a lower threshold would
   never be reached and the name would persist instead of becoming a button. */
@container (max-width:640px){.mfp-trigger-provider{display:none}}
@container (max-width:560px){.mfp-trigger-effort{display:none}}
@container (max-width:520px){
  .mfp-trigger-provider,.mfp-trigger-label,.mfp-trigger-effort,.mfp-trigger-team{display:none}
  .mfp-trigger-icon{display:inline-flex}
}
/* =========================================================================
   Menu: the shared DSH menu material (ui-primitives Menu; the same recipe is
   copied in TaskMenu.module.css and ModelSelect.module.css). Translucent
   --dsw-specific-menu, 40px backdrop blur, prominent elevation whose hairline
   takes --dsw-elevation-stroke-color (l1 here, l3 in dark via
   [data-menu-material]), 4px inset and the lg radius. z-index 1100 is DSH's
   portaled-menu layer; tooltip portals stay above it.
   ========================================================================= */
.mfp-menu{position:fixed;z-index:1100;display:flex;flex-direction:column;overflow:hidden;
  padding:4px 0;border:0;border-radius:var(--dsw-radius-lg,16px);
  background:var(--dsw-specific-menu,var(--dsw-alias-bg-layer-1));
  color:var(--dsw-alias-label-primary);font-size:13px;line-height:20px;
  -webkit-backdrop-filter:var(--dsw-menu-backdrop-filter,blur(40px) saturate(150%));
  backdrop-filter:var(--dsw-menu-backdrop-filter,blur(40px) saturate(150%));
  --dsw-elevation-stroke-color:var(--dsw-alias-border-l1);
  /* The native scrollbar is hidden; the list draws its own overlay thumb so it
     never reserves a gutter (the group band can reach the menu edge). */
  box-shadow:var(--dsw-elevation-prominent,0 3px 8px rgba(0,0,0,.04),0 0 20px rgba(0,0,0,.05));
  animation:mfp-menu-in 120ms var(--ds-ease-in-out,ease);
  transition:height 120ms var(--ds-ease-in-out,ease)}
.mfp-menu:focus{outline:none}
/* No bottom margin here: the sticky group band must sit flush against the
   search's border, otherwise the 2px gap shows rows sliding through it. */
.mfp-search{display:flex;flex:none;align-items:center;gap:6px;padding:4px 12px 6px;margin:0;
  border-bottom:0.5px solid var(--dsw-alias-border-l1)}
.mfp-search input{flex:1 1 auto;min-width:0;border:0;background:transparent;color:inherit;
  font:inherit;font-size:12px;line-height:18px;outline:none}
.mfp-search input:focus-visible{box-shadow:inset 0 -1px 0 var(--dsw-alias-brand-primary)}
.mfp-search input::placeholder{color:var(--dsw-alias-label-caption)}
.mfp-search-clear{flex:0 0 auto;display:inline-flex;align-items:center;justify-content:center;
  width:24px;height:24px;padding:0;border:0;border-radius:999px;background:transparent;
  color:var(--dsw-alias-label-secondary);cursor:pointer}
.mfp-search-clear:hover{background:var(--dsw-alias-interactive-bg-hover,var(--dsw-alias-bg-layer-2));
  color:var(--dsw-alias-label-primary)}
.mfp-search-clear:focus-visible{outline:none;box-shadow:0 0 0 2px var(--dsw-focus-ring-color,var(--dsw-alias-brand-primary))}
@media (pointer:coarse){.mfp-search input{font-size:16px}}
/* DSH's global scrollbar skin (ui-theme styles/scrollbar.css) owns the bar;
   only the elevated-surface thumb pair is rebound here. */
/* The body must be the sticky scrollport, not a content-height flex item that
   the menu's overflow:hidden merely clips. flex: 1 1 0 lets it take the menu's
   leftover height; the component also gives the menu an explicit height
   (fitMenu) because a flex column whose only height is a max-height can still
   size children from content in Chromium. No top padding: the header band owns
   the first 9px and must sit flush under the search border. */
.mfp-scroll-wrap{position:relative;display:flex;flex:1 1 0;flex-direction:column;min-height:0}
.mfp-scroll-wrap-auto{flex:0 0 auto}
.mfp-body{flex:1 1 0;min-height:0;min-width:0;overflow-x:hidden;overflow-y:auto;
  padding:0;overscroll-behavior:contain;
  scrollbar-width:none;-ms-overflow-style:none}
.mfp-body::-webkit-scrollbar{width:0;height:0}
.mfp-scroll-thumb{position:absolute;top:0;right:2px;z-index:2;width:4px;border-radius:999px;
  background:var(--dsw-alias-scrollbar-bg-l2,var(--dsw-alias-border-l2));
  opacity:0;pointer-events:none;transition:opacity 120ms var(--ds-ease-in-out,ease)}
.mfp-scroll-wrap:hover .mfp-scroll-thumb{opacity:1}
/* Keep the sticky header's containing block explicit (DSH's MenuGroup does the
   same with position:relative). */
.mfp-group{position:relative}
/* A group caption is a section heading: 14/20 semibold over the 13/20 regular
   rows, in the provider's own casing. The structural separation is the sticky
   header band (DSH's --dsw-alias-menu-group-header-fill, the token the shipped
   MenuGroup pins its headings with), not more font size or a case transform.
   The band is a plain div, mirroring DSH's sticky MenuGroup heading; the
   clickable control is a full-width button inside it. Keeping sticky
   positioning on a button was the fragile part of the previous attempt. */
.mfp-section{position:sticky;top:0;z-index:1;width:100%;border:0;border-radius:0;
  /* Solid surface first: rows scrolling behind the sticky band must not show
     through it. The group fill and hover tint are layered on top. */
  background-color:var(--dsw-specific-menu,var(--dsw-alias-bg-layer-1));
  background-image:linear-gradient(var(--dsw-alias-menu-group-header-fill,transparent),var(--dsw-alias-menu-group-header-fill,transparent)),
    linear-gradient(var(--dsw-alias-interactive-bg-hover,transparent),var(--dsw-alias-interactive-bg-hover,transparent));
  color:var(--dsw-alias-label-primary)}
.mfp-section-button{display:flex;align-items:center;gap:6px;width:100%;padding:6px 12px;
  border:0;border-radius:0;background:transparent;color:inherit;
  font:inherit;font-size:14px;line-height:20px;font-weight:600;letter-spacing:0;text-transform:none;
  text-align:left;cursor:pointer}
/* Tint over the opaque band so a hovered/focused sticky header does not become
   see-through. The tint sits on the button, not on the parent: a parent
   :focus-within tint stayed dark after a mouse click (read as a permanent
   shadow), whereas :focus-visible only follows keyboard focus. */
.mfp-section-button:hover,.mfp-section-button:focus-visible{
  background-image:linear-gradient(var(--dsw-alias-interactive-bg-hover),var(--dsw-alias-interactive-bg-hover))}
.mfp-section-button:focus-visible{outline:none;
  box-shadow:inset 0 0 0 2px var(--dsw-focus-ring-color,var(--dsw-alias-brand-primary))}
/* OpenChamber groups are divided by a very light rule. l2, not l1: DSH's own
   menu separators use l2 because l1 is near-invisible on the menu surface. */
.mfp-group + .mfp-group{margin-top:0;border-top:1px solid var(--dsw-alias-border-l2)}
/* Lighter than the group-to-group rule: the heading and its rows belong
   together, but the rows still need a clear start. */
.mfp-group-rule{height:0;margin:0 12px;border-top:0.5px solid var(--dsw-alias-border-l1)}
/* Hover details: the same menu material at tooltip size. One z-index above
   the menu (both portal to body); pointer-events none so it never steals the
   row the pointer is on. */
.mfp-info{position:fixed;z-index:1101;width:260px;max-width:calc(100vw - 16px);
  padding:10px 12px;border:0;border-radius:var(--dsw-radius-md,12px);
  background:var(--dsw-specific-menu,var(--dsw-alias-bg-layer-1));
  color:var(--dsw-alias-label-primary);font-size:12px;line-height:18px;pointer-events:auto;
  -webkit-backdrop-filter:var(--dsw-menu-backdrop-filter,blur(40px) saturate(150%));
  backdrop-filter:var(--dsw-menu-backdrop-filter,blur(40px) saturate(150%));
  --dsw-elevation-stroke-color:var(--dsw-alias-border-l1);
  /* Softer than a menu: a hover card that appears while moving across rows
     should not feel like a second dialog. */
  box-shadow:var(--dsw-elevation-panel,0 2px 8px rgba(0,0,0,.08));
  animation:mfp-card-in 120ms var(--ds-ease-in-out,ease)}
/* Extend the card's hover area back to the row across the placement gap, so
   the pointer can leave the row for the card without a dead zone. */
.mfp-info::before{content:'';position:absolute;pointer-events:auto}
.mfp-info[data-side="right"]::before{left:-10px;top:-4px;bottom:-4px;width:10px}
.mfp-info[data-side="left"]::before{right:-10px;top:-4px;bottom:-4px;width:10px}
.mfp-info[data-side="below"]::before{top:-10px;left:-4px;right:-4px;height:10px}
.mfp-info[data-side="above"]::before{bottom:-10px;left:-4px;right:-4px;height:10px}
.mfp-info-title{margin-bottom:4px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;
  font-size:13px;line-height:18px;font-weight:500}
.mfp-info-row{display:flex;align-items:center;justify-content:space-between;gap:10px;min-height:20px}
.mfp-info-row + .mfp-info-row{margin-top:2px}
.mfp-info-label{flex:none;color:var(--dsw-alias-label-secondary)}
.mfp-info-value{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;
  color:var(--dsw-alias-label-primary);font-variant-numeric:tabular-nums}
.mfp-info-provider-name{text-align:right}
.mfp-info-capability{flex:none;padding:1px 6px;border:0.5px solid var(--dsw-alias-border-l2);
  border-radius:999px;color:var(--dsw-alias-label-secondary);font-size:11px;line-height:16px}
.mfp-info-modalities{display:inline-flex;align-items:center;gap:6px;color:var(--dsw-alias-label-secondary)}
.mfp-modality{display:inline-flex;align-items:center;justify-content:center;width:16px;height:16px}
.mfp-modality svg{display:block;width:16px;height:16px}
/* Tiny DSH-style tooltip for one modality glyph inside the details card. */
.mfp-tip{position:fixed;z-index:1102;transform:translate(-50%,-100%);padding:4px 8px;
  border-radius:var(--dsw-radius-sm,8px);background:var(--dsw-alias-tooltip-bg,#2c2c2e);
  color:var(--dsw-alias-tooltip-label,#fff);font-size:11px;line-height:16px;white-space:nowrap;
  pointer-events:none;box-shadow:0 2px 6px rgba(0,0,0,.14);
  animation:mfp-tip-in 80ms var(--ds-ease-in-out,ease)}
.mfp-section-leading{display:inline-flex;flex:0 0 18px;width:18px;height:20px;align-items:center;justify-content:center}
.mfp-section-name{flex:1 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;
  /* Accent ink, by an explicit product decision: a group name must read as a
     heading above the rows. --dsw-alias-link is the only accent text token the
     theme exposes; it follows the theme (no literal hue is hardcoded), at the
     cost that a theme recolouring links also recolours this heading. Fall back
     to the primary label when the token is absent. */
  color:var(--dsw-alias-link,var(--dsw-alias-label-primary));font-weight:600}
.mfp-section-star{display:inline-flex;flex:0 0 auto;color:var(--dsw-alias-brand-primary)}
.mfp-section-clock{display:inline-flex;flex:0 0 auto;color:var(--dsw-alias-label-secondary)}
.mfp-section-grip{display:inline-flex;color:var(--dsw-alias-label-tertiary);opacity:0;
  cursor:grab;user-select:none;transition:opacity 120ms var(--ds-ease-in-out,ease)}
.mfp-section-grip:active{cursor:grabbing}
.mfp-section-button:hover .mfp-section-grip,.mfp-section-button:focus-visible .mfp-section-grip{opacity:1}
.mfp-section-chevron{margin-left:auto;display:inline-flex;flex:0 0 auto;color:var(--dsw-alias-label-tertiary);
  opacity:.35;transition:opacity 90ms ease,transform 120ms ease}
/* Drag affordances: visible on hover or keyboard focus, not on touch. */
.mfp-drag-handle{display:inline-flex;flex:0 0 auto;align-items:center;justify-content:center;
  width:18px;height:20px;padding:0;border:0;border-radius:var(--dsw-radius-xs,4px);
  background:transparent;color:var(--dsw-alias-label-tertiary);cursor:grab;opacity:0;
  transition:opacity 90ms ease,background-color 90ms ease,color 90ms ease}
.mfp-drag-handle:active{cursor:grabbing}
.mfp-row:hover .mfp-drag-handle,.mfp-row:focus-within .mfp-drag-handle,
.mfp-section-button:hover .mfp-drag-handle,.mfp-section-button:focus-within .mfp-drag-handle,
.mfp-drag-handle:focus-visible{opacity:1}
.mfp-drag-handle:hover{background:var(--dsw-alias-interactive-bg-hover,var(--dsw-alias-bg-layer-2));
  color:var(--dsw-alias-label-primary)}
.mfp-section-drop{background-image:linear-gradient(var(--dsw-alias-brand-primary),var(--dsw-alias-brand-primary));
  background-size:100% 2px;background-position:bottom;background-repeat:no-repeat;background-color:transparent}
.mfp-row-drop{box-shadow:inset 0 -2px 0 var(--dsw-alias-brand-primary)}
.mfp-row-context{flex:0 0 auto;color:var(--dsw-alias-label-tertiary);font-size:11px;line-height:16px;
  font-variant-numeric:tabular-nums;white-space:nowrap}
.mfp-row-thinking{display:none;flex:0 0 auto;min-width:3.5em;max-width:6.5em;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;
  padding:1px 6px;border:0.5px solid var(--dsw-alias-border-l2);border-radius:999px;
  background:transparent;color:var(--dsw-alias-label-secondary);font:inherit;font-size:11px;
  line-height:16px;text-align:center;cursor:pointer}
/* The chip is an affordance of the active row. Visibility is derived from row
   state in CSS (:hover, keyboard [data-hl="1"], selected aria-selected), not
   from the keyboard highlight index. That index starts at 0 and pointer hover
   deliberately never writes it, so gating the chip on index === highlight left
   only the first row showing its thinking level and hid every other row's
   remembered level until it was selected. */
.mfp-row:hover .mfp-row-thinking,
.mfp-row[data-hl="1"] .mfp-row-thinking,
.mfp-row[aria-selected="true"] .mfp-row-thinking{display:inline-flex;align-items:center;justify-content:center}
.mfp-row-thinking:hover{background:var(--dsw-alias-interactive-bg-hover,var(--dsw-alias-bg-layer-2));
  color:var(--dsw-alias-label-primary)}
.mfp-section:hover .mfp-section-chevron,.mfp-section-button:focus-visible .mfp-section-chevron,
.mfp-section-button[aria-expanded="false"] .mfp-section-chevron{opacity:1}
/* Selection is the trailing check, not weight: DSH menu rows keep 400. */
/* Pointer highlight is a CSS :hover with no transition: a row fill that fades
   in behind the cursor reads as lag. [data-hl] remains for keyboard navigation. */
.mfp-row{position:relative;display:flex;align-items:center;gap:6px;width:calc(100% - 8px);min-height:34px;margin:0 4px;
  padding:6px 8px;border:0;border-radius:var(--dsw-radius-md,12px);background:transparent;color:inherit;
  font:inherit;font-size:13px;line-height:20px;text-align:left;cursor:pointer;box-shadow:none;
  transition:none}
.mfp-row-dragging{opacity:.42}
/* A single glowing insertion line, matching the provider drag affordance. */
.mfp-row-drop-before::before,.mfp-row-drop-after::after{content:'';position:absolute;left:-4px;right:-4px;
  z-index:3;height:2px;border-radius:2px;background:var(--dsw-alias-brand-primary);
  box-shadow:0 0 8px var(--dsw-alias-brand-primary);pointer-events:none}
.mfp-row-drop-before::before{top:-2px}
.mfp-row-drop-after::after{bottom:-2px}
.mfp-row:hover{background:var(--dsw-alias-interactive-bg-hover,var(--dsw-alias-bg-layer-2));
  background:color-mix(in srgb,var(--dsw-alias-interactive-bg-hover) 55%,transparent)}
/* Keyboard highlight is a distinct ring, not the same fill as pointer hover. */
.mfp-row[data-hl="1"]{background:var(--dsw-alias-interactive-bg-hover,var(--dsw-alias-bg-layer-2));
  background:color-mix(in srgb,var(--dsw-alias-interactive-bg-hover) 55%,transparent);
  box-shadow:inset 0 0 0 1.5px var(--dsw-focus-ring-color,var(--dsw-alias-brand-primary))}
.mfp-row-leading{display:inline-flex;flex:0 0 18px;width:18px;height:20px}
/* A small floating chip, not a duplicate full row: the insertion line carries
   the vertical intent while this follows the pointer. */
.mfp-drag-ghost{position:fixed;left:-1000px;top:-1000px;display:inline-flex;align-items:center;gap:6px;
  max-width:220px;padding:5px 9px;border:0.5px solid var(--dsw-alias-border-l2);
  border-radius:var(--dsw-radius-sm,8px);background:var(--dsw-specific-menu,var(--dsw-alias-bg-layer-1));
  color:var(--dsw-alias-label-primary);font-size:12px;line-height:18px;white-space:nowrap;
  overflow:hidden;text-overflow:ellipsis;box-shadow:var(--dsw-elevation-panel,0 2px 8px rgba(0,0,0,.12));
  pointer-events:none}
.mfp-drag-ghost::before{content:'⋮⋮';letter-spacing:-2px;color:var(--dsw-alias-label-tertiary)}
.mfp-row-label{flex:1 1 auto;min-width:0;display:flex;align-items:center;gap:6px;overflow:hidden}
.mfp-row-check{flex:0 0 auto;display:inline-flex;align-items:center;justify-content:center;
  width:14px;height:14px;color:var(--dsw-alias-label-primary)}
.mfp-row-check svg{width:14px;height:14px}
.mfp-star{flex:0 0 auto;display:inline-flex;align-items:center;justify-content:center;width:22px;height:22px;
  padding:0;border:0;border-radius:var(--dsw-radius-xs,4px);background:transparent;
  color:var(--dsw-alias-label-tertiary);cursor:pointer;opacity:0;
  transition:opacity 90ms ease,color 90ms ease,background-color 100ms ease}
.mfp-row:hover .mfp-star,.mfp-row[data-hl="1"] .mfp-star,.mfp-star:focus-visible,.mfp-star[aria-pressed="true"]{opacity:1}
.mfp-star:hover{color:var(--dsw-alias-brand-primary)}
.mfp-star:focus-visible{outline:none;box-shadow:0 0 0 2px var(--dsw-focus-ring-color,var(--dsw-alias-brand-primary))}
.mfp-star[aria-pressed="true"]{color:var(--dsw-alias-brand-primary)}
/* A touch screen has no hover, so the star must be visible and tappable without
   one. 28px is the smallest comfortable target inside the 34px row. */
@media (hover:none),(pointer:coarse){
  .mfp-star{opacity:1;width:28px;height:28px}
  .mfp-row{min-height:36px}
  .mfp-row-thinking{display:inline-flex;align-items:center;justify-content:center;padding:1px 5px;max-width:5.5em}
  .mfp-drag-handle{visibility:hidden;pointer-events:none}
}
/* General settings row: owns its label and switch. */
.mfp-setting{display:flex;align-items:center;justify-content:space-between;gap:16px;
  padding:10px 0;color:var(--dsw-alias-label-primary)}
.mfp-setting-copy{min-width:0}
.mfp-setting-title{font-size:13px;line-height:20px;font-weight:500}
.mfp-setting-description{margin-top:2px;color:var(--dsw-alias-label-tertiary);
  font-size:11px;line-height:16px}
.mfp-switch{position:relative;flex:0 0 auto;width:36px;height:20px;padding:0;border:0;
  border-radius:999px;background:var(--dsw-alias-bg-layer-2);cursor:pointer;
  transition:background-color 120ms var(--ds-ease-in-out,ease)}
.mfp-switch[aria-checked="true"]{background:var(--dsw-alias-brand-primary)}
.mfp-switch-thumb{position:absolute;top:2px;left:2px;width:16px;height:16px;border-radius:50%;
  background:#fff;box-shadow:0 1px 2px rgba(0,0,0,.18);
  transition:transform 120ms var(--ds-ease-in-out,ease)}
.mfp-switch[aria-checked="true"] .mfp-switch-thumb{transform:translateX(16px)}
.mfp-switch:focus-visible{outline:none;box-shadow:0 0 0 2px var(--dsw-focus-ring-color,var(--dsw-alias-brand-primary))}
.mfp-status{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;
  min-height:96px;padding:14px 12px;color:var(--dsw-alias-label-tertiary);
  font-size:12px;line-height:18px;text-align:center}
.mfp-status-title{max-width:100%;overflow-wrap:anywhere;color:var(--dsw-alias-label-secondary);
  font-size:13px;line-height:19px;font-weight:500}
.mfp-status-detail{max-width:260px;overflow-wrap:anywhere;color:var(--dsw-alias-label-tertiary);
  font-size:11px;line-height:16px}
.mfp-status-error{color:var(--dsw-alias-state-error-primary)}
.mfp-status-error .mfp-status-title{color:inherit}
.mfp-retry,.mfp-clear-search{flex:0 0 auto;padding:2px 8px;border:0.5px solid var(--dsw-alias-border-l2);
  border-radius:var(--dsw-radius-sm,8px);background:transparent;color:var(--dsw-alias-label-primary);
  font:inherit;font-size:12px;line-height:18px;cursor:pointer}
.mfp-retry:focus-visible,.mfp-clear-search:focus-visible{outline:none;
  box-shadow:0 0 0 2px var(--dsw-focus-ring-color,var(--dsw-alias-brand-primary))}
.mfp-foot{flex:none;margin-top:0;padding:4px 0 0;border-top:0.5px solid var(--dsw-alias-border-l2)}
.mfp-foot:empty{display:none}
/* Plugin-owned settings pane, opened from a row of the options seat. */
.mfp-detail{display:flex;flex-direction:column;gap:2px;min-height:0;padding:0 4px 4px}
.mfp-detail>*{flex:0 0 auto}
.mfp-detail-head{position:sticky;top:0;z-index:1;display:flex;flex:none;align-items:center;
  gap:6px;padding:2px 2px 6px;
  background:var(--dsw-specific-menu,var(--dsw-alias-bg-layer-1))}
.mfp-back{display:inline-flex;flex:0 0 auto;align-items:center;justify-content:center;
  width:24px;height:24px;padding:0;border:0;border-radius:var(--dsw-radius-sm,8px);
  background:transparent;color:var(--dsw-alias-label-secondary);cursor:pointer}
.mfp-back:hover{background:var(--dsw-alias-interactive-bg-hover,var(--dsw-alias-bg-layer-2));
  color:var(--dsw-alias-label-primary)}
.mfp-back:focus-visible{outline:none;
  box-shadow:0 0 0 2px var(--dsw-focus-ring-color,var(--dsw-alias-brand-primary))}
.mfp-detail-title{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;
  color:var(--dsw-alias-label-primary);font-size:13px;line-height:20px;font-weight:500}
.mfp-detail-status{padding:2px 8px 6px;color:var(--dsw-alias-state-error-primary);
  font-size:12px;line-height:18px;overflow-wrap:anywhere}
.mfp-menu-error{display:flex;align-items:flex-start;justify-content:space-between;gap:8px;
  padding:6px 12px;border-bottom:0.5px solid var(--dsw-alias-border-l1);
  color:var(--dsw-alias-state-error-primary);font-size:12px;line-height:18px;overflow-wrap:anywhere}
.mfp-menu-error .mfp-retry{flex:0 0 auto}
.mfp-warning{display:flex;align-items:flex-start;justify-content:space-between;gap:8px;
  margin:0;padding:6px 12px;border-bottom:0.5px solid var(--dsw-alias-border-l1);
  color:var(--dsw-alias-state-error-primary);font-size:12px;line-height:18px;overflow-wrap:anywhere}
.mfp-warning .mfp-retry{flex:0 0 auto}
.mfp-effort-row{display:flex;align-items:center;gap:6px;width:calc(100% - 8px);min-height:34px;margin:0 4px;padding:6px 8px;border:0;
  border-radius:var(--dsw-radius-md,12px);background:transparent;color:inherit;font:inherit;
  font-size:13px;line-height:20px;text-align:left;cursor:pointer;
  transition:background-color 100ms var(--ds-ease-in-out,ease)}
.mfp-effort-row:hover{background:var(--dsw-alias-interactive-bg-hover,var(--dsw-alias-bg-layer-2))}
.mfp-effort-row:focus-visible{outline:none;background:var(--dsw-alias-interactive-bg-hover,var(--dsw-alias-bg-layer-2));
  box-shadow:inset 0 0 0 2px var(--dsw-focus-ring-color,var(--dsw-alias-brand-primary))}
.mfp-effort-value{margin-left:auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;
  color:var(--dsw-alias-label-tertiary)}
.mfp-dot{width:6px;height:6px;border-radius:50%;background:var(--dsw-alias-brand-primary);
  animation:mfp-pulse 1s ease-in-out infinite}
@keyframes mfp-pulse{0%,100%{opacity:.35}50%{opacity:1}}
@keyframes mfp-menu-in{from{opacity:0;transform:translateY(2px) scale(.995)}to{opacity:1;transform:none}}
@keyframes mfp-card-in{from{opacity:0;transform:translateY(2px) scale(.98)}to{opacity:1;transform:none}}
@keyframes mfp-tip-in{from{opacity:0;transform:translate(-50%,-100%) translateY(2px)}to{opacity:1;transform:translate(-50%,-100%)}}
@media (prefers-reduced-motion:reduce){
  .mfp-dot{animation:none;opacity:1}
  .mfp-menu,.mfp-info,.mfp-tip{animation:none;transition:none}
  .mfp-trigger,.mfp-section,.mfp-section-chevron,.mfp-drag-handle,.mfp-section-grip,
  .mfp-switch,.mfp-switch-thumb,
  .mfp-row,.mfp-row-thinking,.mfp-effort-row,.mfp-star,.mfp-scroll-thumb{transition:none}
  .mfp-trigger-chevron svg,.mfp-section-chevron svg{transition:none !important}
}
/* Typography: Source Han Sans is the default when DSH's text font is untouched;
   the component syncs --mfp-font-family from DSH's font setting and the resolved
   body font, so a user or beautification font wins. Sizes and weights above are
   unchanged. */
.mfp-trigger,.mfp-menu,.mfp-info,.mfp-tip,.mfp-setting,.mfp-drag-ghost{
  font-family:var(--mfp-font-family,var(--dsh-font-family-text,"Source Han Sans SC","Source Han Sans","Source Han Sans CN","Noto Sans CJK SC","Noto Sans SC","思源黑体",var(--dsw-font-family)))}
`;

    /**
     * Keep the plugin's font defaulting to Source Han Sans while still following
     * DSH's font setting and any beautification font. DSH writes the user's text
     * font to --dsh-font-family-text on body and keeps the built-in stack in
     * --dsh-font-family-text-default; a beautifier may instead replace the
     * resolved body font. We therefore use the user list when present, otherwise
     * prepend Source Han Sans only while the resolved body font is still the
     * built-in one.
     */
    function syncFontFamily() {
      if (typeof document === 'undefined' || document.body === null) return;
      try {
        const bodyStyle = getComputedStyle(document.body);
        const configured = bodyStyle.getPropertyValue('--dsh-font-family-text').trim();
        const defaultStack = bodyStyle.getPropertyValue('--dsh-font-family-text-default').trim();
        const computed = bodyStyle.fontFamily.trim();
        const defaultFirst = defaultStack.split(',')[0].trim();
        const isDefault = configured === ''
          && (computed === '' || defaultFirst === '' || computed.startsWith(defaultFirst));
        const family = isDefault
          ? `${SOURCE_HAN_STACK}, ${computed === '' ? 'sans-serif' : computed}`
          : (computed !== '' ? computed : (configured !== '' ? configured : SOURCE_HAN_STACK));
        const rootStyle = document.documentElement.style;
        // Do not rewrite an identical value: the sync observes <html>'s style
        // attribute, and an unconditional write would schedule itself forever.
        if (rootStyle.getPropertyValue('--mfp-font-family') !== family) {
          rootStyle.setProperty('--mfp-font-family', family);
        }
      } catch { /* the stylesheet's fallback stack still applies */ }
    }

    function installStyles() {
      if (typeof document === 'undefined') return () => {};
      const existing = document.querySelector(`style[data-plugin-css="${CSS_ID}"]`);
      if (existing !== null) return () => {};
      const style = document.createElement('style');
      style.dataset.plugin = 'dsh-model-favorites';
      style.dataset.pluginCss = CSS_ID;
      style.textContent = CSS;
      document.head.appendChild(style);
      return () => { style.remove(); };
    }
