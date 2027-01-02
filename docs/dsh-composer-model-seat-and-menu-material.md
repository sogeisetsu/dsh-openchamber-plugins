# The composer model seat and the DSH menu material

How the composer sizes the model seat, what an occupant must do when the control
row runs out of width, and which tokens make a plugin-owned dropdown read as a
DSH menu rather than a coloured rectangle. Verified by reading the installed DSH
`0.2.2-rc.5` sources in December 2026; re-verify after a DSH upgrade.

The paths below are package-relative inside the installed sources, for example
`@deepseek-ai/dsh-client-ui-conversation/src/client/skeleton/InputBar.module.css`.

## The composer owns the seat's width

`conversation.input.model` is a **single** session slot. Its occupant receives
`locked` and the standard hooks, but no width budget. The width behaviour lives
in the composer:

1. The control row (`InputBar.module.css`, `.row`) is `container-type:
   inline-size` and holds two flex children: `.tools` and `.trailing`.
   `.trailing` is `flex: none`, so the row does not shrink it; it wraps it to its
   own line instead.
2. `control-row-layout.ts` (`observeControlRow`) measures the row on every
   resize/mutation: it removes `data-model-compact`, sums the widths of the row's
   children plus the column gap, compares that with the row's content width, and
   re-adds the attribute when the expanded controls cannot share a line.
3. `.row[data-model-compact]` publishes two inherited variables:

   | Name | Value when compact | Meaning |
   | --- | --- | --- |
   | `--dsh-composer-model-text-display` | `none` | hide every text part of the seat |
   | `--dsh-composer-model-icon-display` | `block` | show the seat's compact glyph |

4. The shipped `ModelSelect` (`@deepseek-ai/dsh-client-ui-model-selection`)
   consumes them: its trigger is capped at an **absolute** `max-width: 360px`,
   `.triggerLabel` / `.triggerEffort` use `display: var(--dsh-composer-model-text-display, ...)`,
   `.triggerIcon` uses `display: var(--dsh-composer-model-icon-display, none)`,
   and it always renders a 16px `IconDataOutlineRegular` glyph.

### Fit-based collapse is not monotonic

The compact attribute is a **fit** decision, not a width threshold. It can turn
off again while the window keeps narrowing: once the trailing group wraps to its
own line, the expanded seat may fit on that line, so `observeControlRow` removes
`data-model-compact` and the text comes back. A seat that only consumes the two
display variables therefore shows the icon at one width and the model name again
at a narrower one — an inversion users notice.

The row container is the stable signal: its width only shrinks as the window
shrinks. Stage the seat off the container if the collapse should be monotonic,
as `dsh-model-favorites` does (provider at 640px, effort at 560px, icon at 520px
of row width).

### Consequences for an occupant

- Ignoring both the cap and the width behaviour is not a cosmetic miss. The seat
  sits inside the `flex: none` trailing group, so an uncapped intrinsic width
  pushes the whole control row past the composer card. Cap the trigger at
  `360px`; that is what keeps the wrap bounded and stops the input box overflow.
- Do **not** replace the absolute cap with a row-relative one (`max-width: 100%`
  of a content-sized parent is effectively no cap). The shipped comment explains
  why: a row-relative cap lowers the measured demand with the available width,
  so the expanded text always "fits" and the compact state is never reached.
- Consuming the two display variables gives the shipped fit-based behaviour and
  is a reasonable choice when the icon may appear and disappear. It is **not**
  required for correctness once the seat caps itself and stages its own hiding;
  what is required is that the seat never exceeds its cap.
- The row is also the nearest **inline-size query container**. DSH's own chips
  already query it (`@container (max-width: 560px)` compresses control gaps,
  `PermissionSelect.module.css` drops its label at `460px`). The usable row width
  at the narrowest composer is around 460-500px, so an icon-only stage placed at
  `400px` is never reached; 520px is reachable.
- The compact icon is the only content left in the seat. Put the full current
  value in the trigger's `title` and `aria-label`; the menu's check mark is the
  other place a user can read it. Use a glyph that cannot be confused with a
  settings gear — a database/model-catalog silhouette works.

### Shadowing the seat means owning every child it declares

`conversation.input.model` is a single seat, so a dynamic occupant shadows the
shipped `ModelSelect` — but a seat registrant also **owns the child seats**: the
children come from the winning registration's `children`, not from the shipped
package. Declaring only the children the new occupant renders silently removes
the others from the whole app, and the failure looks like a broken feature in
some other plugin rather than a seat problem.

DSH 0.3.0 shipped `conversation.input.model.pane` (keyed, session scope) next to
`label` and `options`. An options row (`ModelMenuOptions`) receives
`openPane({ key, title })` and expects the menu owner to render
`renderSlot('conversation.input.model.pane', controls, { entryKey: key })` with
`locked` / `dismiss` / `reportFailure`. A shadowing occupant that did not declare
`pane` left the Agent Teams row dispatching `openPane` into `undefined`: the row
rendered, the click did nothing, and no error surfaced. Verify the child set from
the running version rather than from memory:

```text
cordis_inspect client Slots listSubTree root "conversation.input.model"
```

The `children` array in that answer is the authoritative list; the shipped
source of truth is `dsh-client-ui-model-selection/src/client/index.ts`, whose
`children` block must be mirrored exactly. Re-check it on every DSH upgrade —
this is a surface that grows without an upgrade-guide item, because it is
additive for everyone except the plugin that replaced the seat.

## The menu is a shared material, not an overlay tint

`--dsw-alias-bg-overlay` is **not** the popover surface. In the light palette it
is `rgb(233, 236, 242)` (a bluish overlay), which is why a menu painted with it
reads as a pale blue panel. The shared menu recipe lives in the Menu primitive;
`@deepseek-ai/dsh-client-ui-schedule/src/client/TaskMenu.module.css` carries a
verbatim copy, and the shipped `ModelSelect.module.css` plus its `MenuSurface`
wrapper use the same material.

| Concern | Token / value |
| --- | --- |
| Surface | `background: var(--dsw-specific-menu)` — light `rgba(252, 253, 254, 0.7)`, dark `rgba(48, 49, 54, 0.64)` |
| Blur | `backdrop-filter: var(--dsw-menu-backdrop-filter)` — `blur(40px) saturate(150%)` |
| Stroke + shadow | `--dsw-elevation-stroke-color: var(--dsw-alias-border-l1)` and `box-shadow: var(--dsw-elevation-prominent)`; a `[data-menu-material]` surface gets the dark-mode `border-l3` stroke automatically |
| Geometry | `padding: 4px`, `border: 0`, `border-radius: var(--dsw-radius-lg)` (16px) |
| Layer | `z-index: 1100` for a portaled menu; tooltip portals stay above it |
| Hover | `var(--dsw-alias-interactive-bg-hover)` — not `bg-layer-2`, which is opaque white in the light palette |
| Scrollbar | DSH's global skin; rebind `--dsh-scrollbar-thumb{,-hover}` to the `l2` pair on the menu |
| Rows | `min-height: 34px`, `padding: 6px 8px`, `border-radius: var(--dsw-radius-md)`, `13px/20px` |
| Group labels | `14px/20px`, weight 600, `--dsw-alias-link` (the theme's accent text token; `label-primary` fallback) — an explicit exception to "no literal hue": this token follows the theme, but a theme that recolours links also recolours the heading. Accepted deliberately so a heading cannot read as another row, provider casing preserved — a step larger and heavier than the `13px/20px` rows. Do **not** hardcode a literal hue here: use the theme's `--dsw-alias-link` (blue only in the default palette, and it moves with the theme). Drag grips and chevrons stay neutral (`label-tertiary` / `label-secondary`). The hierarchy is structural too: the label is a **sticky band** painted with `--dsw-alias-menu-group-header-fill` (light `rgba(248,249,250,0.94)`, dark `rgba(48,49,54,0.94)`), the token the shipped MenuGroup pins headings with. A `0.5px --dsw-alias-border-l2` hairline separates groups; a lighter `0.5px --dsw-alias-border-l1` hairline separates a label from its own rows |

`--dsw-elevation-prominent` is declared per element under `body *` in
`@deepseek-ai/dsh-client-ui-theme/src/styles/gradient-shadow-text.css` precisely
so a surface can rebind `--dsw-elevation-stroke-color`; do not inherit it from a
single ancestor or the rebind stops working.

### Consequences for a plugin menu

- Use the recipe above with fallbacks (`var(--dsw-specific-menu, var(--dsw-alias-bg-layer-1))`,
  `var(--dsw-elevation-prominent, <hand-written shadow>)`) so an older or
  custom-themed installation still renders a usable card.
- Portal to `document.body`: the docked composer contains and clips fixed
  overlays, which is also why the shipped selector uses the Menu primitive's
  portal mode.
- Keep the text scale: `13px/20px` rows, `34px` row height, and `14px/20px`
  semibold group labels in the primary ink, in the provider's own casing. Do not
  try to win the group-vs-row hierarchy by font size alone: the shipped
  MenuGroup and OpenChamber both separate sections with a **sticky header band**
  (and, in OpenChamber, uppercase + wide tracking), while their model rows carry
  the `500` weight. A flat menu that only enlarges the heading keeps looking
  either too small or too heavy. A menu that mixes 11px uppercase headings with
  13px bold or black rows reads as a different product even when the colours
  match; so does uppercase on provider ids that the catalog spells lowercase.
  On the menu surface, DSH uses `--dsw-alias-border-l2` for separators because
  `l1` is near-invisible there; a label-to-rows rule can use `l1` because a
  group-to-group `l2` rule already carries the strong division.
- A sticky heading needs a real scrollport. A flex column whose only height is
  `max-height` can leave its `overflow-y: auto` child content-sized in Chromium
  (max-height is not a definite flex main size), so the menu's `overflow: hidden`
  clips while `position: sticky` never engages. Give the menu an explicit or
  measured height and the body `flex: 1 1 0` + `min-height: 0`; then sticky
  works against the body. Keep `position: sticky` on a plain block (the shipped
  MenuGroup uses a `div` heading) and put the interactive button inside it;
  avoid sticky on the button itself. Remove top padding/margins between the
  scrollport and the band, or rows show through the gap. Backgrounds use
  `--dsw-alias-menu-group-header-fill`; the band should be opaque enough to
  cover rows scrolling beneath it. Measure intrinsic children heights for the
  menu's explicit height, not `body.scrollHeight`: `scrollHeight` is at least
  the body's current flexed height, so a menu sized from it never shrinks after
  a group is collapsed or the search filters the list.

## Native controls must be told about dark mode

A `<select>` left with a transparent background inherits the page's dark
background, but Chromium draws the **option popup** from the control's computed
colours. In the dark palette the result was a white popup with white text: the
control looked fine closed and was unreadable open (observed in
`dsh-selection-reader` on DSH `0.2.2-rc.5`).

```css
.sr-select {
  background: var(--dsw-alias-bg-layer-1);
  color: var(--dsw-alias-label-primary);
}
.sr-select option {                /* the popup, not the closed control */
  background: var(--dsw-alias-bg-layer-1);
  color: var(--dsw-alias-label-primary);
}
```

Rules that follow:

- Set `background` **and** `color` on the control, never `background: transparent`,
  and repeat both on `option`.
- Check every native control (`select`, `input[type=date]`, scrollbars) in both
  palettes before calling a settings row done. The closed control is not the
  test; open it.
- Prefer host-native controls, but "native" still means "styled with host
  tokens". A transparent control is not inheriting the theme, it is missing it.

## Feedback belongs to the run, not to a timer

`ctx.contextMenus.notify` style toasts are fire-and-forget: the host picks a
fixed duration (three seconds plus a fade) and exposes no dismiss call. A plugin
that reports work in progress through one cannot clear it when the work finishes
early, so a fast success leaves a stale "running" toast behind (observed in
`dsh-ai-rename` on DSH `0.2.2-rc.5`).

For progress that must follow a run:

- Draw the indicator yourself in `shell.overlay`, but reuse the host's material
  (same tokens, radius, shadow, font size and placement) so it reads as a
  shipped toast rather than a new visual language.
- Drive it from the run state, not a timer: show on start, clear on finish, and
  when several runs overlap clear only after the last one settles.
- Use a host toast only for terminal outcomes that need no cancellation, such as
  a failure message, and let the progress banner disappear first so the two do
  not stack.
- Give the timer fallback a purpose: cap how long the banner survives a run that
  never reports completion, and make it a maximum, not a fixed duration.

## Re-verify checklist after a DSH upgrade

- `data-model-compact` still exists, and the two `--dsh-composer-model-*`
  display variables keep their names and values. Remember that the attribute is
  fit-based and can toggle back off when the trailing group wraps.
- The composer row still has `container-type: inline-size`, and the usable row
  width at the narrowest window is still wide enough for the 520px icon stage;
  the row's own 560/460 breakpoints have not moved.
- `--dsw-specific-menu`, `--dsw-menu-backdrop-filter`, `--dsw-elevation-prominent`,
  `--dsw-radius-lg`, `--dsw-alias-interactive-bg-hover` and the scrollbar `l2`
  tokens still exist (they are used by shipped menus, not only by this plugin).
- Portaled menus are still at `z-index: 1100` and tooltips still render above
  them.
- A native `<select>` still needs `background`/`color` on the control and on
  `option` in both palettes; the dark option popup is the first thing to check.
- The host still offers no dismiss for its toasts: progress reporting that must
  clear early still belongs in `shell.overlay`, driven by run state.
- The seat's child list still matches `dsh-client-ui-model-selection`: `label`
  (single, inline), `options` (list) and `pane` (keyed). Inspect the live tree;
  a new child that the occupant does not declare is invisible for every other
  plugin.
