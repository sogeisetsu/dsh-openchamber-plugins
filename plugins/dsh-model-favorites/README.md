# OpenChamber-style Model Picker

[![DSH compatible | 0.4.x (>=0.4.0-rc.1)](https://img.shields.io/badge/DSH_compatible-0.4.x_%28%3E%3D0.4.0--rc.1%29-4D6BFE?style=flat-square&logo=deepseek&logoColor=white)](https://github.com/deepseek-ai/deepseek-harness)

English | [中文](README.zh.md)

![Overview: the model picker with favorites, recent models, and hover details](docs/overview.png)

> `dsh-model-favorites` — an OpenChamber-style replacement for the DSH composer model selector.

OpenChamber-style Model Picker is a replacement for the DSH composer's model selector. Every model row carries a star; starred models get a **Favorites** shortcut at the top and stay in their provider group, followed by a **Recent** history. Search, collapsible groups, the current-model check mark, thinking, inline context badges, a context/capability card, literal tokenized search with word-local abbreviations, drag reordering of favorites and provider groups, and DSH-matched menu material and typography are built in.

![Model picker with Favorites, Recent, and the hover details card](docs/assets/model-picker.png)

*The picker with a Favorites shortcut and the hover card showing context and input kinds.*

## Contents

- [Requirements and compatibility](#requirements-and-compatibility)
- [Install](#install)
- [Usage](#usage)
- [Settings](#settings)
- [Limits and data safety](#limits-and-data-safety)
- [How it works](#how-it-works)
- [Development checks](#development-checks)
- [Verification status](#verification-status)
- [Uninstall](#uninstall)
- [Provenance](#provenance)
- [License](#license)

## Requirements and compatibility

- Requires DSH `^0.4.0-rc.1` (the 0.4.x line). It uses the model menu's keyed
  `pane` child seat and the `openPane` owner prop, and supports the
  `conversation.input.model.teamIcon` child seat and the `agentTeam` projection
  added in DSH `0.4.0`.
- The composer model selector is a **single** slot (`conversation.input.model`):
  a dynamic registration at `priority: -1` shadows the shipped `ModelSelect`.
  This is the supported way to own the model rows and the only way to put an
  independent, clickable star on every row — the shipped list has no per-row
  extension point.
- Because this plugin replaces the seat, it must declare every child seat the
  shipped selector declares. A DSH release that adds another child to
  `conversation.input.model` needs that declaration extended here, or the
  contribution silently loses its home. If the declaration conflicts with
  another occupant, this plugin skips its registration and leaves the existing
  occupant in place instead of registering a broken shadow.
- Catalog and directory APIs are DSH-internal contracts; a DSH upgrade can
  change them and needs a regression pass.
- The trigger's responsive stages read DSH's composer contract — the control
  row is an inline-size query container, and the seat is capped at 360px.
  DSH's `data-model-compact` / `--dsh-composer-model-*` display variables are
  intentionally not consumed because they are fit-based and non-monotonic once
  the trailing group wraps; a DSH upgrade that moves the row container or the
  360px measurement needs a regression pass. Outside a composer the trigger
  simply keeps its full text.
- `localStorage` is scoped to the Web GUI origin: a different GUI port or
  browser profile starts with no favorites.

## Install

```sh
dsh plugin --profile <profile> add dsh-model-favorites@2.4.23
```

Or download the release tarball from
<https://github.com/sogeisetsu/dsh-openchamber-plugins/releases> and pass the
downloaded `.tgz` path to the same command. During development the working
directory is linked into the profile instead; the release install must use a
packed tarball.

## Usage

- **Trigger** — current model name (through the label seat), its provider group, thinking-level caption, chevron; a dot replaces the chevron while a selection is pending or loading. The trigger holds DSH's 360px seat cap and stages its own collapse from the composer row's width: provider first (≤ 640px row), then the thinking level (≤ 560px), then the model name (≤ 520px), leaving a model-catalog icon button. It deliberately does **not** consume DSH's fit-based `data-model-compact` variables: those toggle on whether the trailing group fits on one line, so they can switch back off when the group wraps and make the seat show the model name again at a narrower window. The row-width stages are monotonic instead. The button's `title` and `aria-label` always carry the full current selection, so the icon still answers "which model am I on?" on hover and in the menu. Long names degrade in the same order inside the 360px cap.
- **Menu** — DSH's menu material: `--dsw-specific-menu` with the 40px backdrop blur, prominent elevation, 4px inset and a 16px outer radius; 34px rows with a 12px hover radius and `13/20` model text. Group labels are `14/20` semibold (600) in `--dsw-alias-link` (the theme's accent text token, not a hardcoded hue; it falls back to `label-primary`), in the provider's own casing — a step larger than the rows and tinted so a heading never reads as another row. Trade-off, accepted deliberately: a theme that recolours links also recolours these headings. Drag grips and chevrons stay neutral. The real separator is structural: each label is a sticky band painted with `--dsw-alias-menu-group-header-fill` (the token DSH's own menu groups pin their headings with), so it stays visible while its rows scroll under it. Wheel scrolling is eased by the picker and travels half the raw wheel delta, so one standard 100px wheel notch moves about 1.5 of the 34px model rows instead of nearly three; a downward wheel notch that would cross the next group's top stops exactly there, so the sticky label and its first model stay visible together without a backward jump, the next notch holds at the detent, and one more scrolls into the group. Touch, keyboard and programmatic scrolling stay native. A light `--dsw-alias-border-l2` hairline separates one group from the next, and a lighter `l1` hairline separates a group label from its own rows. Search appears when the catalog has more than eight models and matches tokenized name/id/provider fields literally; a consonant-only abbreviation may abbreviate a single word (`dpsk` finds `DeepSeek`), but ordinary words such as `Fast` never match scattered letters across `Flash Lite`; `★ Favorites` comes first (newest favorite first), then `Recent`, then provider groups — a favorite is listed in **both** Favorites and its provider group. A provider header's drag grip reorders providers when the search is empty. A background refresh of the shared model catalog keeps the last good groups and the open menu in place; only a cold load with no groups may show the loading panel.
- **Favorites** — hover/focus reveals an empty star on unstarred rows; starred rows keep a filled star. Clicking a star never selects the model (`preventDefault` + `stopPropagation`), and the row's own click still selects. Favoriting is a shortcut, not a move: the model stays in its provider group (and can be unfavorited from either copy); the Favorites row is an additional top shortcut. A drag handle on a favorite row reorders the Favorites section, and `Alt+↑/↓` on that handle does the same from the keyboard.
- **Recent** — the latest eight successful model selections, newest first, recorded both from this picker and from an external current-model change (the initial model is not recorded). Favorites are not repeated in Recent; stale provider/model entries are skipped; the list syncs across tabs.
- **Inline context** — each row shows the model's context capacity (`1M`, `200K`) when the Host discloses it; unknown models simply have no badge, and the badge never takes space it does not need.
- **Model badges** — menu rows render the catalog's optional `model.badge` after the model name, using the shipped locale resolution and Tag tones. Provider badges such as OpenCode Go's quota multiplier and `Free` therefore remain visible in the list when the provider no longer uses the label seat. The composer trigger intentionally omits catalog badges so the input-box button stays compact. A missing, malformed or disabled badge leaves the plain name.
- **Typography** — sizes and weights are fixed as above; the family defaults to Source Han Sans (plus the common `Noto Sans CJK SC` / `思源黑体` fallbacks) only while DSH's own text font is untouched. The plugin reads `--dsh-font-family-text` and the resolved body font and follows them, so a font selected in DSH Settings or set by a beautification plugin wins. If Source Han Sans is not installed, the standard fallback stack applies.
- **Hover details** — the model details card opens after 450ms of pointer dwell, after 120ms of keyboard navigation, or immediately on a touch long-press/right-click. It shows the provider, the capabilities the Host actually discloses (reasoning today; tool calling is not exposed by DSH's resolved model info), the context window and input kinds as icons: text, image, audio, video and PDF. The pointer version stays open while the pointer moves onto it (a transparent bridge covers the placement gap, plus a short leave grace); hovering an input icon pops its own tiny label tooltip. It closes when the row and card are left, on scroll, resize, menu close or Escape. A provider that does not disclose context or modalities gets no card rather than an invented value; tool calling is omitted rather than guessed.
- **Collapsible sections** — every section caption (Favorites included) is a toggle: click it to fold or unfold the group. The collapse chevron sits at low opacity at rest, brightens on caption hover/focus, and stays visible while the section is closed. Collapsed state persists in the browser profile, and an active search always expands every section so matches never hide behind a folded group; clicking a caption while a search is active does not change the persisted collapse state.
- **Selection** — clicking a row (or Enter) calls the same per-session `ctx.modelDirectories` controller the `/model` popup uses, so all entries stay in sync. A failed selection shows `code: message` inside the menu and leaves the current model unchanged.
- **Thinking** — the selected, pointer-hovered or keyboard-highlighted row carries a compact thinking chip (touch rows always show it); clicking it opens the thinking levels for that model and applies the level together with the model selection. The last explicit level is remembered per provider/model and reapplied when that model is selected again (including from Favorites or Recent), but only after the selection succeeds. Choosing **Default** clears the memory and follows the provider default; for a model whose provider defines a default effort, Default appears whenever a remembered level exists. Levels follow DSH's rules, including hiding `off` on the DeepSeek account/official providers unless it is the model default. A **Remember thinking levels** row in Session preferences turns this memory on or off (on by default); off stops recording and restoring. The footer's **Thinking** row remains the current-model shortcut.
- **Empty and error states** — a search miss names the query and offers **Clear search**; a catalog load failure explains the failure and keeps **Retry**, and provider-local failures are shown as compact warnings with their own **Retry** above the list; compact selection errors stay at the top of the menu. Loading, empty and unavailable states use a minimum-height centered panel instead of collapsing to a one-line popup.
- **Keyboard** — ↑/↓ move, Home/End jump, Enter selects, Esc closes and returns focus to the trigger. Menus without a search field (eight models or fewer) focus the menu container so the same keys work immediately. Inside a plugin pane, Esc and Shift+Tab return focus to the entry row first (falling back to the search box or menu) and Tab leaves the card; in the thinking-level pane, Esc and Shift+Tab return to the model list (focusing the search box or menu) and Tab leaves the card. The search box keeps native Home/End caret movement and input-method composition keys are ignored while composing. The first ArrowDown from an unseeded list lands on the first row, not the second. The highlighted row also opens its details card after a short pause. Keyboard highlight is an inset focus ring; pointer hover uses the normal row fill, so reopening the menu does not leave the first row looking selected. Pointer hover never moves the keyboard cursor: scrolling rows under a stationary pointer cannot steal it. The active row is kept below the sticky group band, never parked behind it. Entries inside a collapsed section are skipped by navigation; collapsing the section that contains the keyboard row clears or relocates that highlight. A favorite appears twice (Favorites and its provider group), so arrow navigation visits it twice; both copies select the same model. `Alt+↑/↓` reorders the highlighted model within Favorites when the highlight is in the Favorites section, or its whole provider group when the highlight is in a provider section (or Recent), provided the search is empty; it works from the search field and from a focused row/header. Footer controls keep their own keys, and arrow navigation from a focused section header moves back to the search field instead of letting the browser wrap focus.
- **Motion** — the menu and hover card fade/scale in over ~120ms, and the hover card uses a softer elevation than the menu. The row hover fill is intentionally **instant** (no background transition) so it tracks the pointer instead of fading in behind it; star and chevron transitions stay short. Everything is disabled when the OS or browser enables `prefers-reduced-motion` (the standard media query; DSH has no toggle of its own for this).
- **Stacking** — the menu portals to the document body at DSH's portaled-menu layer (`z-index: 1100`), below the tooltip layer, so hover cards belonging to footer rows (the Agent Teams info card) stay readable while the menu is open.
- **Persistence** — favorites live in the browser profile's `localStorage` under `dsh.model-favorites.v1` as `{ provider, model }` pairs only; Recent under `dsh.model-favorites.recent.v1`, provider order under `dsh.model-favorites.provider-order.v1`, per-model thinking memory under `dsh.model-favorites.effort.v1`, the memory on/off setting under `dsh.model-favorites.remember-effort.v1`, and collapsed sections under `dsh.model-favorites.collapsed-sections.v1`. Cross-tab changes sync through the `storage` event. No keys, URLs, or credentials are stored.

## Settings

Open **Settings → Session preferences** and find the **Remember thinking levels** switch. It turns per-model thinking-level memory on or off (on by default); off stops recording and restoring. The General-settings row is independent of the picker: it holds one stored switch, takes no props from the settings owner, and makes no Host round trip. The footer's **Thinking** row still opens the current model's thinking levels.

## Limits and data safety

1. **The shipped selector is replaced while this plugin is enabled.** Disabling the plugin restores it. If the plugin fails to render (it never throws: unavailable data degrades to a read-only label), the composer keeps a readable model label instead of the menu.
2. `localStorage` is scoped to the Web GUI origin: a different GUI port or browser profile starts with no favorites.
3. A favorite whose model leaves the provider catalog is kept in storage but not shown; it reappears if the model comes back.
4. Catalog and directory APIs are DSH-internal contracts; a DSH upgrade can change them and needs a regression pass.
5. The trigger's responsive stages read DSH's composer contract — the control row is an inline-size query container, and the seat is capped at 360px. DSH's `data-model-compact` / `--dsh-composer-model-*` display variables are intentionally not consumed because they are fit-based and non-monotonic once the trailing group wraps; a DSH upgrade that moves the row container or the 360px measurement needs a regression pass. Outside a composer the trigger simply keeps its full text.
6. If another plugin also registers `conversation.input.model`, only one occupant wins — currently no installed plugin does.
7. The hover card depends on the provider adapter disclosing `context` and/or `inputModalities` through the Host LLM registry. Providers that disclose neither (or a Host half that was not reloaded after an upgrade) produce no card rather than a guessed value. The route is cached for 60 seconds in the Host and five minutes in the Client.
8. DSH's resolved model info exposes reasoning metadata but not a tool-calling capability, so the card shows "Reasoning" only. The "Tool calling" dictionary label is reserved, but neither the Host route nor the Client parser collects a tool-calling field, so it is never displayed.
9. Recent keeps at most eight entries and intentionally does not repeat favorites. Provider logos are not bundled; provider identity is text in the card.
10. Because this plugin replaces the seat, it must declare every child seat the shipped selector declares. A DSH release that adds another child to `conversation.input.model` needs that declaration extended here, or the contribution silently loses its home. DSH 0.4.0 added `conversation.input.model.teamIcon`; this registration declares and renders it in both the compact trigger and before the thinking level when the `agentTeam` projection reports the team switch as enabled. If the declaration conflicts with another occupant, this plugin skips its registration and leaves the existing occupant in place instead of registering a broken shadow.
11. The Host capability route has an 8-second deadline and its cache lives for one plugin instance; `resolveModelInfo` still runs sequentially per model rather than under bounded concurrency. Cross-tab storage writes use last-writer-wins, and the 64-favorite cap silently drops the oldest entry.

## How it works

### Why this plugin owns the model seat

DSH's composer model selector is the `conversation.input.model` slot. It is a
**single** slot: a dynamic registration shadows the shipped `ModelSelect` (the
renderer gives dynamic entries a lower priority, which makes them the winner).
That is the supported way to own the model rows, and it is the only way to put an
independent, clickable star on every row — the shipped list has no per-row
extension point.

Four child seats are declared and rendered by this component exactly as the
shipped selector does, so existing contributions keep working:

| Seat | Rendered where | Who else uses it |
| --- | --- | --- |
| `conversation.input.model.label` (inline) | trigger caption and every row | other plugins' inline model labels (OpenCode Go 0.7+ publishes its quota multiplier as `model.badge` instead) |
| `conversation.input.model.teamIcon` (inline) | compact trigger icon in team mode and an inline team mark before the thinking level | Agent Teams team indicator (DSH 0.4.0+) |
| `conversation.input.model.options` (list) | picker footer | Agent Teams switch |
| `conversation.input.model.pane` (keyed) | a drill-in settings pane inside the picker | Agent Teams settings pane (`agent-team`) |

The label seat is rendered with the platform `fallback` option. Without a
contribution, menu rows show the model name followed by the optional localized
`model.badge` with its shipped Tag tone; the composer trigger fallback is
name-only so the input-box button stays compact. That keeps `dsh-opencode-go`
0.7+'s quota multiplier (`8.40×`, `Free`) visible while choosing a model
without adding it to the trigger, even though that version no longer
contributes to the label seat. A label-seat contribution, when present, still
replaces this fallback.

A row in the options seat may ask the menu owner for its own settings pane by
calling `openPane({ key, title })`; the pane body is that keyed child seat and it
receives the same `locked` / `dismiss` / `reportFailure` controls. **Every child
seat the shipped occupant declares must also be declared here.** A seat owner that
declares only the children it renders makes the missing ones disappear for every
other plugin: before this registration declared `pane`, the Agent Teams row
dispatched `openPane` into nothing and the setting never opened.

The browser catalog projection carries only `id`, `name`, `description`,
`reasoning` and `badge`; a model's context capacity and input modalities live on
the Host's resolved LLM info. The plugin's Host half therefore registers one
read-only same-origin route (`/api/dsh-model-favorites/model-info`) and the
Client fetches it when the picker opens. It returns provider/model, an optional
`contextWindow` and optional `inputModalities` — no Session, permission or
credential is touched.

### Source layout and generated bundle

The Host serves `client.js` as one script and the Module Loader cannot resolve
relative imports, so the bundle stays a single file. The sources live under
`src/` and `scripts/build-client.mjs` concatenates them in `PARTS` order inside
one factory closure:

| Slice(s) | Responsibility |
| --- | --- |
| `00-boot.js`, `plugin.js` | wrapper/constants and module wiring |
| `locale.js`, `search.js` | dictionaries/text and literal token search with abbreviations |
| `stores.js` | favorites, recent, provider order, thinking memory, collapsed sections |
| `capability.js`, `info-card.js` | Host capability fetch/formatting and the hover card |
| `icons.js`, `styles.js` | inline SVG icons and the injected stylesheet |
| `picker-hooks.js`, `picker-state.js`, `picker-wheel.js`, `picker-effects.js`, `picker-derived.js`, `picker-effort.js`, `picker-keyboard.js`, `picker-row.js`, `picker-pane.js`, `picker-menu.js`, `picker-render.js` | `ModelPicker`: hooks, state/effects, wheel detent, derived groups, effort pane, keyboard navigation, rows, plugin pane, menu body, trigger render |
| `settings.js` | Session-preferences thinking-memory row |

The `picker-*` slices continue one `ModelPicker` declaration across files, so
only the assembled `client.js` is valid standalone. `scripts/build-client.mjs`
refuses to build when `src/` and `PARTS` disagree.

## Development checks

From the plugin directory, zero-dependency checks:

```sh
node scripts/build-client.mjs --check
node scripts/check-search.mjs
node scripts/check-directory-state.mjs
node scripts/check-model-badge.mjs
```

`scripts/build-client.mjs` writes `client.js` (`node scripts/build-client.mjs`)
and `--check` exits 1 when `client.js` is stale. `scripts/check-search.mjs`
covers 18 literal token matching and word-local consonant abbreviation cases;
`scripts/check-directory-state.mjs` runs 12 state cases rejecting the
unconditional loading branch during warm refreshes; `scripts/check-model-badge.mjs`
exercises the label-seat `model.badge` fallback. Static checks used during
verification: `node --check`, JSON parsing, CSS brace balance and
`git diff --check`.

## Verification status

The pre-2.3 picker was live-verified in the development install: favorites at the
top without leaving the provider group, instant pointer highlighting, the group
band and its light rules, the sticky header under the search, the hover card with
context and input-modality icons, the trigger's width stages, and the font
fallback on this machine (Noto Sans SC, the same design as Source Han Sans).
2.3.x adds Recent, inline context, fuzzy search, drag reordering, the richer
details card, keyboard/touch card triggers, the row thinking chip and per-model
thinking memory. It is installed from a packed `file:` tarball in the desktop
profile and the model-seat occupant is active. Static checks: `node --check`,
JSON parsing, CSS brace balance and `git diff --check`; the fuzzy helper was
exercised separately. The interactions above, including the
`--dsw-alias-link` tint on group names, were verified live on `0.2.2-rc.5`.
2.4.x adds the keyed `pane` child seat and the drill-in pane itself; it is
verified against `0.3.0-rc.1` by live slot inspection (the seat reports the
`pane` child and the `agent-team` pane occupant). A detail pane owns its own
`max-height` and scrolling, and the menu drops its measured height while the
pane is open instead of measuring the pane's scroll height. 2.4.5 is the
audit-fix release: static checks and packed installation are verified, while the
new keyboard, IME and touch paths still need a live interactive pass. 2.4.6
through 2.4.10 add the group-top detent for wheel scrolling: the eased scroll,
half-distance wheel step, one-notch hold and the band-aligned stop were
exercised in a Chromium harness and installed from a packed tarball; the live
picker still needs a visual pass. 2.4.11 raises the group-label weight from 500
to 600 so a font without a Medium face still reads as a heading instead of
falling back to regular 400; static checks and packed installation are verified,
while the live picker still needs a visual pass. 2.4.12 fixes a search false
positive and an idle-refresh state bug without changing the menu material or
motion. Search now requires
ordinary words to match contiguous text, so `Fast` no longer finds `Flash Lite`
through scattered letters; consonant-only abbreviations such as `dpsk` still
find `DeepSeek`, covered by 18 cases in `scripts/check-search.mjs`. The idle
flash was a real render-branch bug captured by a local timing probe: about 1.18
seconds after opening, DSH refreshed its shared model catalog and reported
`loading` while retaining all 52 models, but the picker replaced the usable list
with a loading panel and shrank from 480px to 207px before recovering roughly
111ms later. The picker now shows the blocking loader only when there are zero
groups; retained rows and the trigger chevron stay in place during warm
refreshes. `scripts/check-directory-state.mjs` runs 12 state cases and rejects
the old unconditional branch; a browser harness flipping the real directory
store to warm `loading` keeps a constant 480px menu with 25 rows and no node
replacement.
2.4.14 moves the Client implementation into 21 ordered slices under `src/` and
generates `client.js` with `scripts/build-client.mjs`; the assembled bundle is
byte-equivalent to the previous file apart from its generated-file banner.
2.4.18 declares and renders the DSH 0.4.0 `conversation.input.model.teamIcon`
child seat so the Agent Teams indicator keeps its home while this plugin owns
the model seat.

## Uninstall

Disable or remove `dsh-model-favorites` in **Settings → Plugins**, or use
`plugin_manager` `remove_bundle` `dsh-model-favorites`. Disabling restores the
shipped model selector; the browser-profile `localStorage` keys remain but are
inert, and clear site data if you also want to remove them.

## Provenance

The interaction model is inspired by OpenChamber's model picker (MIT). No
OpenChamber code was copied.

## License

MIT — see the repository [LICENSE](../../LICENSE).
