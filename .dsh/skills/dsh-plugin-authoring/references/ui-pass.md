# UI pass

Read this before calling UI work done. It is the long checklist that is only
needed while implementing or reviewing plugin UI.

## UI pass

Before calling UI done: (1) copy shipped affordances/tokens from installed
`app.asar`; (2) use host tokens (`--dsw-alias-bg-layer-*` surfaces,
`--dsw-alias-bg-overlay` inset tint, label ramp, `--dsw-alias-link` only for
product-decided headings; record trade-offs); (3) style native controls in both
palettes (`<select>`/`<option>` need `background` + `color`); (4) floating
layers `position: fixed`, clamped to viewport; (5) setting copy uses shared `ⓘ`;
progress follows run state in a host-styled overlay.

### ⓘ info control

Match the shipped Information button. The host composes primitives `Tooltip`
(`openOnClick`, `portal`, `side="bottom"`, `delayMs={300}`, `maxWidth={300}`)
with a ghost `Button` (`size="sm"`, `width/height: 20px`, `padding: 0`, colour
`--dsw-alias-label-caption`) and `IconInfoOutlineRegular` at 11px; see
`dsh-client-ui-action-cards/src/client/SettingsRow.tsx` and
`dsh-client-ui-sidebar-files/src/client/FileNavigator.tsx` in the installed
`app.asar`. Host packages cannot be imported, so copy the pattern (reference
implementation: [`plugins/dsh-large-text-paste/client.js`](../../../../plugins/dsh-large-text-paste/client.js)).
Glyph: the `info-outline` artwork (circle r 6.5 plus the vertical `i` dot in
`M8 7V11M8 4.5V5.5`, 1px non-scaling stroke) rendered at 11px with
`data-icon="dsw-icon-info-outline-regular"`, never text `i` or `?`. Bubble:
`position: fixed`, `z-index: 1100`, `padding: 3px 7px`,
`border-radius: var(--dsw-radius-sm)`, `--dsw-alias-tooltip-bg` on
`--dsw-alias-tooltip-label`, 13px/20px, `white-space: pre-line`, inline
`max-width: min(300px, 100vw - 24px)` (CSS fallback
`min(50vw, 100vw - 24px)`), `max-height: calc(100vh - 24px)`, `overflow: auto`,
`pointer-events: none` unless pinned, portalled to `<body>`. Placement prefers
below, then above, then the perpendicular sides, with an 8px gap and 12px
viewport margin. Hover opens after 300ms, keyboard focus opens at once (not
after pointer modality), click/tap pins and unpins; `Escape`, `Tab`, and
outside pointerdown close and unpin. Keep `aria-label` on the button, add
`aria-describedby` only while the bubble is visible, give the bubble
`role="tooltip"`, and use no native `title`.

### Dropdown select

For a short fixed option list, use the shipped preference-row dropdown instead
of a native `<select>`. The host composes `Menu` with an anchor pill: see
`dsh-client-ui-chat/src/client/settings/PreferenceRow.tsx` and
`PreferenceRow.module.css`, plus
`dsh-client-ui-primitives/src/client/Menu.tsx`, `Menu.module.css`,
`MenuSurface.module.css`, and `MenuRow.tsx` in the installed `app.asar`. Host
packages cannot be imported, so copy the pattern (reference implementation:
[`plugins/dsh-large-text-paste/client.js`](../../../../plugins/dsh-large-text-paste/client.js)
`createMenuSelect`). Selector: `type="button"`, `aria-haspopup="menu"`,
`aria-expanded`, and `aria-controls` while open; 36px pill,
`padding: 0 14px`, `gap: 12px`, `border-radius: var(--dsw-radius-md)`,
`background: var(--dsw-alias-bg-module-platform)` with
`--dsw-alias-interactive-bg-hover` hover, 14px/22px
`--dsw-alias-label-primary`, and the 14px `chevron-down-outline` glyph
(`M4 6L7.29289 9.29289C7.68342 9.68342 8.31658 9.68342 8.70711 9.29289L12 6`).
Menu: portalled to `<body>`, `position: fixed`, `z-index: 1100`, `padding: 4px`,
`border-radius: var(--dsw-radius-lg)`, `background: var(--dsw-menu-surface-fill)`,
`backdrop-filter: var(--dsw-menu-backdrop-filter)`,
`box-shadow: var(--dsw-elevation-prominent)`, `width: max-content`, min width
`min(144px, 100vw - 24px)`, max width `min(360px, 100vw - 24px)`,
`max-height: calc(100vh - 24px)`, `overflow-y: auto`. Rows:
`role="menuitem"` buttons, 34px minimum height, `padding: 6px 8px`,
`border-radius: var(--dsw-radius-md)`, 13px/20px, hover and keyboard focus
fill `--dsw-alias-interactive-bg-hover` with `outline: none`, and a trailing
14px `check-outline` glyph on the selected row. Interaction: click toggles;
opening focuses the first row; ↑/↓/Home/End wrap; Enter/Space activates the
focused row; Tab selects the focused row, Shift+Tab closes and returns focus to
the selector, Escape closes and returns focus, an outside pointerdown closes,
and selecting returns focus to the selector before publishing the value. Keep
option values as strings when the stored preference is a number.

### Spinners and waiting states

Whenever the UI waits (network/API calls, loading, copying, saving,
translating, connecting, retrying), a spinner MUST run the whole wait beside
the status/progress text — never static waiting copy alone. Reuse a
host-styled spinner or the plugin's existing pattern (e.g. `.sr-spin` in
`plugins/dsh-selection-tools`), visible in both palettes, exposing busy state
to assistive tech (`aria-live` or equivalent role), respecting
`prefers-reduced-motion`.
