# dsh-model-favorites

An OpenChamber-style model picker for the DSH composer.

Every model row has a star on its right: click the empty star to favorite a model, click the filled star to remove it. Starred models appear in a **Favorites** group at the top of the picker, so switching back to them is one click — and they **stay in their provider group** as well, so the normal provider-list position never disappears. The picker also provides search, the current-model check mark, and the reasoning-effort list.

The menu and trigger are built from DSH's own design language — the translucent menu surface and 40px backdrop blur used by the shipped menus, the `13/20` body type, `34px` rows, `14/20` medium group labels on a sticky header band, and DSH's scrollbar skin — so the picker reads as part of the composer rather than a separate popover. Hovering a model row opens a small details card with the model's context window and the input kinds it accepts (text, image, audio, video, PDF); the card stays open while the pointer moves onto it, and each input icon has its own tiny label tooltip. The family defaults to **Source Han Sans** while DSH's text font is untouched, and follows DSH's font setting or a beautification plugin's font when that changes.

Requires DSH `0.2.2-rc.5` or newer (the composer width contract, the menu surface tokens and the Host capability route are verified there).

## Why this plugin owns the model seat

DSH's composer model selector is the `conversation.input.model` slot. It is a
**single** slot: a dynamic registration shadows the shipped `ModelSelect` (the
renderer gives dynamic entries a lower priority, which makes them the winner).
That is the supported way to own the model rows, and it is the only way to put an
independent, clickable star on every row — the shipped list has no per-row
extension point.

Two child seats are rendered by this component exactly as the shipped selector
does, so existing contributions keep working:

| Seat | Rendered where | Who else uses it |
| --- | --- | --- |
| `conversation.input.model.label` (inline) | trigger caption and every row | `dsh-opencode-go` quota multiplier (`8.40×`, `Free`) |
| `conversation.input.model.options` (list) | picker footer | Agent Teams switch |

The label seat is rendered with the platform `fallback` option, so when no other
plugin contributes, the row shows the model name exactly as before.

The browser catalog projection carries only `id`, `name`, `description`,
`reasoning` and `badge`; a model's context capacity and input modalities live on
the Host's resolved LLM info. The plugin's Host half therefore registers one
read-only same-origin route (`/api/dsh-model-favorites/model-info`) and the
Client fetches it when the picker opens. It returns provider/model, an optional
`contextWindow` and optional `inputModalities` — no Session, permission or
credential is touched.

## Behaviour

- **Trigger** — current model name (through the label seat), its provider group, reasoning effort caption, chevron; a dot replaces the chevron while a selection is pending or loading. The trigger holds DSH's 360px seat cap and stages its own collapse from the composer row's width: provider first (≤ 640px row), then the effort (≤ 560px), then the model name (≤ 520px), leaving a model-catalog icon button. It deliberately does **not** consume DSH's fit-based `data-model-compact` variables: those toggle on whether the trailing group fits on one line, so they can switch back off when the group wraps and make the seat show the model name again at a narrower window. The row-width stages are monotonic instead. The button's `title` and `aria-label` always carry the full current selection, so the icon still answers "which model am I on?" on hover and in the menu. Long names degrade in the same order inside the 360px cap.
- **Menu** — DSH's menu material: `--dsw-specific-menu` with the 40px backdrop blur, prominent elevation, 4px inset and a 16px outer radius; 34px rows with a 12px hover radius and `13/20` model text. Group labels are `14/20` medium in the primary ink, in the provider's own casing — a step larger than the `13/20` rows and the footer controls, and only slightly heavier than the regular row text. The real separator is structural: each label is a sticky band painted with `--dsw-alias-menu-group-header-fill` (the token DSH's own menu groups pin their headings with), so it stays visible while its rows scroll under it. A light `--dsw-alias-border-l2` hairline separates one group from the next, and a lighter `l1` hairline separates a group label from its own rows. Search appears when the catalog has more than eight models; `★ Favorites` comes first (newest favorite first), then provider groups — a favorite is listed in **both**.
- **Typography** — sizes and weights are fixed as above; the family defaults to Source Han Sans (plus the common `Noto Sans CJK SC` / `思源黑体` fallbacks) only while DSH's own text font is untouched. The plugin reads `--dsh-font-family-text` and the resolved body font and follows them, so a font selected in DSH Settings or set by a beautification plugin wins. If Source Han Sans is not installed, the standard fallback stack applies.
- **Hover details** — dwelling on a model row for 450ms opens a small DSH-material card with the model's maximum context window and its accepted input kinds as icons: text, image, audio, video and PDF. The card stays open while the pointer moves onto it (a transparent bridge covers the placement gap, plus a short leave grace), and hovering an input icon pops its own tiny label tooltip. It closes when both the row and the card are left, on scroll, resize or menu close. Data comes from the plugin's Host half, which reads the resolved LLM model info and exposes it over a read-only same-origin route; a provider that does not disclose context or modalities simply gets no card.
- **Collapsible sections** — every section caption (Favorites included) is a toggle: click it to fold or unfold the group. The collapse chevron sits at low opacity at rest, brightens on caption hover/focus, and stays visible while the section is closed. Collapsed state persists in the browser profile, and an active search always expands every section so matches never hide behind a folded group.
- **Star** — hover/focus reveals an empty star on unstarred rows; starred rows keep a filled star. Clicking a star never selects the model (`preventDefault` + `stopPropagation`), and the row's own click still selects. Favoriting is a shortcut, not a move: the model stays in its provider group (and can be unfavorited from either copy); the Favorites row is an additional top shortcut. The menu uses DSH's global scrollbar skin, and the row's end padding keeps the star clear of the thumb.
- **Selection** — clicking a row (or Enter) calls the same per-session `ctx.modelDirectories` controller the `/model` popup uses, so all entries stay in sync. A failed selection shows `code: message` inside the menu and leaves the current model unchanged.
- **Reasoning effort** — the footer row opens the effort list for the current model; the default option follows the provider default. Favorites carry no effort, so switching to one applies that model's own default effort.
- **Keyboard** — ↑/↓ move, Home/End jump, Enter selects, Esc closes and returns focus to the trigger. Enter and the arrows on a focused section caption (or footer control) act on that control only. Entries inside a collapsed section are skipped by navigation. A favorite appears twice (Favorites and its provider group), so arrow navigation visits it twice; both copies select the same model.
- **Motion** — the menu and hover card fade/scale in over ~120ms, and the hover card uses a softer elevation than the menu. The row hover fill is intentionally **instant** (no background transition) so it tracks the pointer instead of fading in behind it; star and chevron transitions stay short. Everything is disabled under `prefers-reduced-motion`.
- **Stacking** — the menu portals to the document body at DSH's portaled-menu layer (`z-index: 1100`), below the tooltip layer, so hover cards belonging to footer rows (the Agent Teams info card) stay readable while the menu is open.
- **Persistence** — favorites live in the browser profile's `localStorage` under `dsh.model-favorites.v1` as `{ provider, model }` pairs only, collapsed sections under `dsh.model-favorites.collapsed-sections.v1`. Cross-tab changes sync through the `storage` event. No keys, URLs, or credentials are stored.

## Limitations

1. **The shipped selector is replaced while this plugin is enabled.** Disabling the plugin restores it. If the plugin fails to render (it never throws: unavailable data degrades to a read-only label), the composer keeps a readable model label instead of the menu.
2. `localStorage` is scoped to the Web GUI origin: a different GUI port or browser profile starts with no favorites.
3. A favorite whose model leaves the provider catalog is kept in storage but not shown; it reappears if the model comes back.
4. Catalog and directory APIs are DSH-internal contracts; a DSH upgrade can change them and needs a regression pass.
5. The trigger's responsive stages read DSH's composer contract — the control row is an inline-size query container, and the seat is capped at 360px. DSH's `data-model-compact` / `--dsh-composer-model-*` display variables are intentionally not consumed because they are fit-based and non-monotonic once the trailing group wraps; a DSH upgrade that moves the row container or the 360px measurement needs a regression pass. Outside a composer the trigger simply keeps its full text.
6. If another plugin also registers `conversation.input.model`, only one occupant wins — currently no installed plugin does.
7. The hover card depends on the provider adapter disclosing `context` and/or `inputModalities` through the Host LLM registry. Providers that disclose neither (or a Host half that was not reloaded after an upgrade) produce no card rather than a guessed value. The route is cached for 60 seconds in the Host and five minutes in the Client.

## Install

```sh
pnpm pack          # inside this directory
# then install the produced tarball through Plugin Manager / plugin_manager install_bundle
```

During development the working directory is linked into the profile instead; the
release install must use a packed tarball.

## Files

| Path | Purpose |
| --- | --- |
| `client.js` | Picker component, favorites store, hover card, style injection, seat registration. |
| `index.js` | Host half: the read-only model-capability route behind the hover card. |
| `cordis.patch.yml` | Insert-only bundle row. |
| `locale/en.json`, `locale/zh.json` | Plugin Manager metadata. |
| `docs/DETAIL.md` | Detail-page copy. |
| `icon.svg` | Original icon. |

## Verification status

Verified in this workspace: JavaScript syntax, JSON parsing, manifest file
existence, packed install, live Client registration and the user-visible flow
(star, favorites group, switching, effort list, compatibility with the OpenCode
Go label contribution), plus the 2.1 additions — collapsible sections, the
provider group on the trigger, the tooltip stacking fix and the scrollbar fix —
confirmed in the live picker. Re-verify after a DSH upgrade.
