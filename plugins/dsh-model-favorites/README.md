# dsh-model-favorites

An OpenChamber-style model picker for the DSH composer.

Every model row has a star on its right: click the empty star to favorite a model, click the filled star to remove it. Starred models appear in a **Favorites** group at the top of the picker, so switching back to them is one click. The picker also provides search, the current-model check mark, and the reasoning-effort list.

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

## Behaviour

- **Trigger** — current model name (through the label seat), its provider group, reasoning effort caption, chevron; a dot replaces the chevron while a selection is pending or loading.
- **Menu** — search field when the catalog has more than eight models; `★ Favorites` section first (newest favorite first); then provider groups with a provider heading.
- **Collapsible sections** — every section caption (Favorites included) is a toggle: click it to fold or unfold the group; the chevron shows on caption hover and stays visible while the section is closed. Collapsed state persists in the browser profile, and an active search always expands every section so matches never hide behind a folded group.
- **Star** — hover/focus reveals an empty star on unstarred rows; starred rows keep a filled star. Clicking a star never selects the model (`preventDefault` + `stopPropagation`), and the row's own click still selects. The list styles a classic scrollbar on purpose, so the Windows overlay scrollbar never paints over the star.
- **Selection** — clicking a row (or Enter) calls the same per-session `ctx.modelDirectories` controller the `/model` popup uses, so all entries stay in sync. A failed selection shows `code: message` inside the menu and leaves the current model unchanged.
- **Reasoning effort** — the footer row opens the effort list for the current model; the default option follows the provider default. Favorites carry no effort, so switching to one applies that model's own default effort.
- **Keyboard** — ↑/↓ move, Home/End jump, Enter selects, Esc closes and returns focus to the trigger. Enter and the arrows on a focused section caption (or footer control) act on that control only. Entries inside a collapsed section are skipped by navigation.
- **Stacking** — the menu sits below DSH's tooltip/portal layer on purpose, so hover cards belonging to rows in the footer (the Agent-Teams info card) stay readable while the menu is open.
- **Persistence** — favorites live in the browser profile's `localStorage` under `dsh.model-favorites.v1` as `{ provider, model }` pairs only, collapsed sections under `dsh.model-favorites.collapsed-sections.v1`. Cross-tab changes sync through the `storage` event. No keys, URLs, or credentials are stored.

## Limitations

1. **The shipped selector is replaced while this plugin is enabled.** Disabling the plugin restores it. If the plugin fails to render (it never throws: unavailable data degrades to a read-only label), the composer keeps a readable model label instead of the menu.
2. `localStorage` is scoped to the Web GUI origin: a different GUI port or browser profile starts with no favorites.
3. A favorite whose model leaves the provider catalog is kept in storage but not shown; it reappears if the model comes back.
4. Catalog and directory APIs are DSH-internal contracts; a DSH upgrade can change them and needs a regression pass.
5. If another plugin also registers `conversation.input.model`, only one occupant wins — currently no installed plugin does.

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
| `client.js` | Picker component, favorites store, style injection, seat registration. |
| `index.js` | Host half (no-op; the feature is Client-only). |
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
