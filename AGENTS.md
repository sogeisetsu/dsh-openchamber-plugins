# AGENTS.md

## What this repository is

Ports OpenChamber features and selected user-level skills to **DeepSeek Harness (DSH)**: persistent plugins (one bundle per feature) and reusable `skills/`. `openchamber/` is a read-only, git-ignored reference checkout: never commit/modify it or copy its build output into plugins.

## Layout

- `.dsh/skills/` — committed project skills (rank 100): `zh-doc-sync`, `plugin-name-audit`, `dsh-upgrade-audit`.
- `scripts/` — zero-dependency checks.
- `plugins/` — independent DSH bundles: `package.json` (`dsh.bundle.patch`; `dsh.client` for UI), `cordis.patch.yml`, locales, icon, implementation.
- `skills/` — user skills (`SKILL.md`: YAML `name` + `description`; optional zero-dependency `scripts/`, `references/`, `templates/`), copied to `<dshHome>/skills/` (rank 400); never packed or installed via `plugin_manager`; see [`skills/README.md`](skills/README.md). No sibling-skill or optional-plugin assumptions; name capabilities conditionally or inline fallback.
- `todo/` — Simplified Chinese ideas from [`todo/_TEMPLATE.md`](todo/_TEMPLATE.md), one file each; dedupe; update [`todo/README.md`](todo/README.md) every change; record only when asked (not approval to implement); keep tracked; host-path placeholders (except `openchamber/...`), never machine-specific absolute paths.
- `archive/` — paused work: move paused skills/plugins here intact, remove the pause cause, note resume conditions in entry README; index [`archive/README.md`](archive/README.md).
- `ZH/` — Chinese translations; see *Chinese documentation*.

## Docs — durable knowledge notes

`docs/`: English notes on DSH internals, one topic per `docs/<kebab-case-topic>.md`, with mechanism/consequence and DSH version/source evidence; mark guesses; extend before duplicating; index [`docs/README.md`](docs/README.md); proposals → `todo/`, never `docs/`.

## Development workflow

**MUST: branch for all work; commit each small section immediately — never one big end commit.**

1. Branch from up-to-date `main`: `git switch -c <type>/<slug>` (`feature/`, `fix/`, `docs/`); one logical change per commit, message `<type>(<scope>): <summary>`.
2. Stage explicit paths (`git add <path>`); no `git add -A`/`git add .` with unrelated changes; leave others' uncommitted changes alone.
3. Pre-commit slice checks: `node scripts/check-skills.mjs` (touched `SKILL.md`), `node scripts/check-reference-guard.mjs` (`/summary` guard), `node .dsh/skills/zh-doc-sync/scripts/check-sync.mjs` (EN↔ZH pairs), `node scripts/check-readme-versions.mjs` (README install commands/version table vs `plugins/*/package.json`), `node scripts/check-plugin-docs.mjs` (each bundle's description, Detail, README, and `files` vs [`docs/plugin-docs.md`](docs/plugin-docs.md)), `node --check <file>.js` (touched JS), bundle checks (`plugins/<bundle>/scripts/`; build `--check` = committed artifacts vs sources); parse JSON manifests/locales; check doc tables/links/headings. No root manifest/push CI; scripts zero-dependency, Node >= 22; only workflow `.github/workflows/publish-npm.yml` (release/workflow_dispatch).
4. Complete: switch to `main`, `git merge --no-ff <branch>`, `git push origin main`, delete branch; `main` push deploys; plugin release installs follow *Install model*.
5. Commit/push only when asked; never `reset --hard`, `clean -fd`, force-push.
6. Before reverting (`git checkout -- <path>` or equivalent), read `git diff <path>`; half-applied multi-file patch: commit or copy all of it first.

### Git remote and authentication

DSH sandbox: keep `origin` on upstream HTTPS; embed token only for the single push via DSH `git`, then restore clean URL. Outside sandbox: normal helpers, clean URL. Never write tokens to `.git/config`, tracked files, logs, or reports; temp credential files in `.tmp/` (git-ignored), deleted after push. Sandbox shell `git` needs `http.sslBackend=openssl`; prefer `git` tool. Report failed or explicit-URL pushes.

## Context discipline

- Never enumerate the whole profile to locate one bundle. `plugin_manager`'s
  `list_plugins` prints every loader entry; read `<profile>/package.json` and
  `node_modules/<bundle>/package.json`, or query `cordis_inspect` with a
  `name`/`root` filter. When only install state matters, the `install_bundle`
  result is enough.
- Inspect `app.asar` by extracting only the named module files needed (host UI
  evidence is usually the matching `*.module.css`, or one specific chunk).
  Never grep or print minified `lib/client.js` files, and never list the whole
  package tree just to find one class name.
- Open large source or style files by `grep` then `read` with
  `offset`/`limit`; do not read a whole look file, style file, or check script
  for one rule. Run check scripts directly; read their source only on failure.
- Cap broad shell output (`Select-Object -First`, `-TotalCount`,
  `Where-Object`, or line truncation). For exploratory searches that may
  return large raw output, delegate to a subagent and keep only its concise
  finding.
- Before any broad listing or extraction, first ask which single file or field
  answers the question.

## Install model — development vs release

**MUST: install for real before reporting a feature complete — never leave a development link.**

| | Development | Release / hand-off |
| --- | --- | --- |
| Install | `install_bundle` with the plugin **directory** | `pnpm pack`, then `install_bundle` with the **tarball** |
| Profile records | `link:<absolute path>` + junction in `node_modules` | versioned or `file:` tarball dependency; real extracted package |

Release-install check: profile `package.json` has a version or `file:` tarball spec (never `link:`); `node_modules/<plugin>` is a real directory (PowerShell `LinkType` empty), not a junction.

Tarball over link leaves the junction on the working tree (`application: applied` proves nothing). Replace: `plugin_manager` `remove_bundle`; after confirming its path, delete leftover `node_modules/<plugin>` junction/stale copy; `install_bundle` tarball; verify dependency spec, real directory, live registration. Keep tarball: later installs re-read its `file:` path (deletion → `ENOENT`); restore it or `remove_bundle` first. `.tmp/packs/` = git-ignored artifacts.

## Releasing

- `dsh-<bundle>-v<version>` tags one bundle's version on its bump commit; `v<major>.<minor>.<patch>` tags a whole-repo snapshot on `main` (under `1.0`; `v0.5.0` first).
- Every `dsh-<bundle>-v<version>` tag: annotated Markdown with concise bilingual (English then Chinese) purpose sentence + bulleted change list (plugin purpose; changes in that version), never a one-line `<bundle> v<version>` placeholder; full details in plugin README/CHANGELOG.
- Repo release = GitHub Release: `pnpm pack` tarball per bundle + `dsh-skills-<version>.tar.gz` from `skills/`; all assets installable as published; bilingual (English then Chinese) notes only in release body: status, one line per bundle with version, install steps, changed user-level skills with one-line changes, and skill purposes.
- [`CHANGELOG.md`](CHANGELOG.md): committed index, one entry per `v*` (date, one-line theme, bundle versions from tag, changed user-level skills under `skills/`); from `v0.8.1` each release entry has a **Skills** section that says `No skill changes.` when none changed; add in release change, move landed `main` work out of `Unreleased`; every release updates `CHANGELOG.md` + `ZH/CHANGELOG-zh.md` in version-bump commit (no entry = incomplete); never invent history; untagged work stays in `Unreleased`.
- Push tags explicitly (`git push origin v0.5.0`); tarballs in `.tmp/` (git-ignored), never tracked dirs.
- npm: `.github/workflows/publish-npm.yml` on `release: [published]` (or `workflow_dispatch`) runs `scripts/npm-publish.mjs` (publish bundles whose exact `name@version` is absent; skip rest); auth is OIDC trusted publishing with no stored npm token (each package needs a one-time trusted-publisher entry on npmjs.com naming this repo and `publish-npm.yml`, validated by the first successful publish within 2 days); `id-token: write` mints provenance; install commands via `node scripts/release-install-commands.mjs`; only scoped package `@sogeisetsu/dsh-mermaid`; user-level skills not on npm; see [`docs/npm-publishing.md`](docs/npm-publishing.md).

## Chinese documentation

English `README.md` and `AGENTS.md` are the source of truth; Chinese translations live in `ZH/`. Committed: `README.md`↔`ZH/README-zh.md`, `CHANGELOG.md`↔`ZH/CHANGELOG-zh.md`, `skills/README.md`↔`ZH/skills-README-zh.md`; local-only (git-ignored): `AGENTS.md`↔`ZH/AGENTS-zh.md`.

All four pairs checked by `check-sync.mjs` (fifth: update `PAIRS`). English changes update the Chinese counterpart in the same change and run `node .dsh/skills/zh-doc-sync/scripts/check-sync.mjs`; structure must match (headings, code fences, table columns, links, `../` normalization); translate prose only; nested translations: directory prefix + `-zh`. `ZH/AGENTS-zh.md` is local-only, recreated if missing.

## Developing a plugin

- **Document it in three layers, in both languages:** plugin descriptions (`meta.description` in `locale/en.json` and `locale/zh.json`), `docs/DETAIL.md` + `docs/DETAIL.zh.md`, and `README.md` + `README.zh.md` follow [`docs/plugin-docs.md`](docs/plugin-docs.md); run `node scripts/check-plugin-docs.mjs` after touching any of them.
- **Name before building:** run `.dsh/skills/plugin-name-audit` against current popular bundles (OpenChamber/OpenCode, OMO Slim, Claude Code plugin markets, `@deepseek-ai/dsh-*`, GitHub, npm); avoid owned/confusable names; prefer `dsh-<specific-feature>`.
- Start from DSH docs and live inspection, not guesswork: `cordis_inspect` for Client `Slots`/`Service`, Host `Service`/`Config`/`Event`, `Theme` tokens.
- Use the `dsh-forensics` parsers when the skill is available (`asar.mjs` for `app.asar`, `sessions.mjs` for `session.v4.jsonl.zstd`) instead of ad-hoc extractors; throwaway scripts go in `%TEMP%` or `.tmp/` (git-ignored), never committed.
- Never import Harness client packages; copy patterns, keeping only `--dsw-alias-*` tokens as styling dependency.
- Client: `window.__ModuleLoader__.load({ id, factory })`; register via `ctx.slots.inject(slotKey, () => ctx.slots.register(...))`; side-effect-free factories; localize via `ctx.locale` (`zh` + `en`).
- General-settings rows: register into the matching group slot (`settings.general.group.display.item` for Session preferences, `settings.general.group.interaction.item` for Interaction & shortcuts) instead of the legacy `settings.general.item` default group.
- `/` commands: Client `/` trigger source (or `commandUi` contribution), not Host `CommandDefinition`, for built-in label/icon; see [`docs/dsh-slash-menu-rows.md`](docs/dsh-slash-menu-rows.md).
- Host: `export function apply(ctx)`; register via `ctx.effect`/`ctx.on`, return cleanup.
- Bundle patches may insert own rows; **never override another bundle's row** from a plugin patch; deployment overrides in `~/.dsh/profiles/<profile>/cordis.patch.yml`; targeting a row by id = restate whole `config` + comment why. See [`archive/dsh-sidebar-search/POSTMORTEM.md`](archive/dsh-sidebar-search/POSTMORTEM.md).
- Never hand-write profile `package.json` or `cordis.patch.yml` (use `plugin_manager`); never append Session event types or require Harness-internal modules by deep path.

## Decoupling philosophy

All `plugins/` bundles and `archive/` content: judge boundaries by **deletion radius**, not deployment unit.

- **One feature, one component:** don't couple multiple features; components meet only at host contracts: no cross-bundle imports, shared modules, file reads, or DOM styling (copy patterns); shared state has one owner via a host contract.
- **Deletion is local:** removing a component breaks only its own feature; the rest of the profile still installs, loads, and behaves as absent. Editing a neighbour requires moving the boundary.
- **Register unavoidable coupling** in plugin README or `docs/` with failure mode and mitigation. **Insert, never rewrite:** own rows/slots only; never replace another bundle's declaration, re-point a shared seat, or depend on order.

Test: remove a plugin with `plugin_manager` `remove_bundle`; confirm profile starts, other bundles register; reinstall.

## Verify before claiming a plugin works

1. `node --check` every touched JS; parse every JSON. `package.json` has `name`, `version`, `files`, `dsh.bundle.patch`, promised icon/locale exports.
2. `install_bundle` returns `application: applied` with no warnings; confirm Client slots and Host rows via `cordis_inspect`, not just install result.
3. Exercise the feature in the running app including failure paths; report anything unverified.
4. Invert each new check once: break its guard, watch it fail, restore.
5. On renamed/moved symbols or changed counts, grep old name/number across `docs/`, bundle `README.md`, locales, `todo/`; fix stale references.
6. Run bundle-own checks (`plugins/<bundle>/scripts/`), e.g. style-switcher `build-client.mjs --check`, `gen-default-tokens.mjs --check`, `check-copy.mjs`.

**Never use BSK / browser-skill to verify DSH UI on Desktop** (`DSH_PROFILE=desktop` or `DSH_PROFILE_DIR` on Desktop): bsk can't attach; don't fight the bsk daemon or borrow user tabs. Verify via source reading, tests, `cordis_inspect`, release-install checks; report in-app UI interaction as unverified.

## Conventions

- Code/comments/docs in English; `todo/`/`ZH/` in Chinese. Keep `zh` + `en` UI dictionaries complete and Chinese translations synced.
- Bump `version` for any user-visible change; update plugin `README.md` when behaviour/requirements change.
- Keep patches/config small; comment every override; prefer theme tokens and host-native controls.
- Text files LF (`.gitattributes` `* text=auto eol=lf`); avoid CRLF-writing tools.
- Skill frontmatter strict YAML: quote `description` containing `: `; run `node scripts/check-skills.mjs` on touched `SKILL.md`. Installed-skill edits don't refresh the current session's `/` menu; verify in a new session.

### Local file links

When linking to an existing local file in Markdown (in replies and committed
docs), on Windows begin the destination with the drive letter and use forward
slashes, with no extra leading `/`; enclose it in angle brackets when the path
contains spaces: `[file](<C:/path/to/project/file.md>)`. Never write
`[file](</C:/...>)` or `/C:/...`: the added slash makes DSH treat the
destination as a slash-rooted path, the file opener resolves a nonexistent
path, and clicks report the file as missing. Add `#L24` or `#L24-L30` (or
`:24`) after the path before the closing `>` to open a line or range, for
example `<C:/path/to/project/file.md#L24>`. POSIX absolute paths still start
with `/`.

### UI pass

Before calling UI done: (1) copy shipped affordances/tokens from installed `app.asar`; (2) use host tokens (`--dsw-alias-bg-layer-*` surfaces, `--dsw-alias-bg-overlay` inset tint, label ramp, `--dsw-alias-link` only for product-decided headings; record trade-offs); (3) style native controls in both palettes (`<select>`/`<option>` need `background` + `color`); (4) floating layers `position: fixed`, clamped to viewport; (5) setting copy uses shared `ⓘ`; progress follows run state in a host-styled overlay.

#### ⓘ info control

Match the shipped Information button. The host composes primitives `Tooltip` (`openOnClick`, `portal`, `side="bottom"`, `delayMs={300}`, `maxWidth={300}`) with a ghost `Button` (`size="sm"`, `width/height: 20px`, `padding: 0`, colour `--dsw-alias-label-caption`) and `IconInfoOutlineRegular` at 11px; see `dsh-client-ui-action-cards/src/client/SettingsRow.tsx` and `dsh-client-ui-sidebar-files/src/client/FileNavigator.tsx` in the installed `app.asar`. Host packages cannot be imported, so copy the pattern (reference implementation: [`plugins/dsh-large-text-paste/client.js`](plugins/dsh-large-text-paste/client.js)). Glyph: the `info-outline` artwork (circle r 6.5 plus the vertical `i` dot in `M8 7V11M8 4.5V5.5`, 1px non-scaling stroke) rendered at 11px with `data-icon="dsw-icon-info-outline-regular"`, never text `i` or `?`. Bubble: `position: fixed`, `z-index: 1100`, `padding: 3px 7px`, `border-radius: var(--dsw-radius-sm)`, `--dsw-alias-tooltip-bg` on `--dsw-alias-tooltip-label`, 13px/20px, `white-space: pre-line`, inline `max-width: min(300px, 100vw - 24px)` (CSS fallback `min(50vw, 100vw - 24px)`), `max-height: calc(100vh - 24px)`, `overflow: auto`, `pointer-events: none` unless pinned, portalled to `<body>`. Placement prefers below, then above, then the perpendicular sides, with an 8px gap and 12px viewport margin. Hover opens after 300ms, keyboard focus opens at once (not after pointer modality), click/tap pins and unpins; `Escape`, `Tab`, and outside pointerdown close and unpin. Keep `aria-label` on the button, add `aria-describedby` only while the bubble is visible, give the bubble `role="tooltip"`, and use no native `title`.

#### Dropdown select

For a short fixed option list, use the shipped preference-row dropdown instead of a native `<select>`. The host composes `Menu` with an anchor pill: see `dsh-client-ui-chat/src/client/settings/PreferenceRow.tsx` and `PreferenceRow.module.css`, plus `dsh-client-ui-primitives/src/client/Menu.tsx`, `Menu.module.css`, `MenuSurface.module.css`, and `MenuRow.tsx` in the installed `app.asar`. Host packages cannot be imported, so copy the pattern (reference implementation: [`plugins/dsh-large-text-paste/client.js`](plugins/dsh-large-text-paste/client.js) `createMenuSelect`). Selector: `type="button"`, `aria-haspopup="menu"`, `aria-expanded`, and `aria-controls` while open; 36px pill, `padding: 0 14px`, `gap: 12px`, `border-radius: var(--dsw-radius-md)`, `background: var(--dsw-alias-bg-module-platform)` with `--dsw-alias-interactive-bg-hover` hover, 14px/22px `--dsw-alias-label-primary`, and the 14px `chevron-down-outline` glyph (`M4 6L7.29289 9.29289C7.68342 9.68342 8.31658 9.68342 8.70711 9.29289L12 6`). Menu: portalled to `<body>`, `position: fixed`, `z-index: 1100`, `padding: 4px`, `border-radius: var(--dsw-radius-lg)`, `background: var(--dsw-menu-surface-fill)`, `backdrop-filter: var(--dsw-menu-backdrop-filter)`, `box-shadow: var(--dsw-elevation-prominent)`, `width: max-content`, min width `min(144px, 100vw - 24px)`, max width `min(360px, 100vw - 24px)`, `max-height: calc(100vh - 24px)`, `overflow-y: auto`. Rows: `role="menuitem"` buttons, 34px minimum height, `padding: 6px 8px`, `border-radius: var(--dsw-radius-md)`, 13px/20px, hover and keyboard focus fill `--dsw-alias-interactive-bg-hover` with `outline: none`, and a trailing 14px `check-outline` glyph on the selected row. Interaction: click toggles; opening focuses the first row; ↑/↓/Home/End wrap; Enter/Space activates the focused row; Tab selects the focused row, Shift+Tab closes and returns focus to the selector, Escape closes and returns focus, an outside pointerdown closes, and selecting returns focus to the selector before publishing the value. Keep option values as strings when the stored preference is a number.

#### Spinners and waiting states

Whenever the UI waits (network/API calls, loading, copying, saving, translating, connecting, retrying), a spinner MUST run the whole wait beside the status/progress text — never static waiting copy alone. Reuse a host-styled spinner or the plugin's existing pattern (e.g. `.sr-spin` in `plugins/dsh-selection-tools`), visible in both palettes, exposing busy state to assistive tech (`aria-live` or equivalent role), respecting `prefers-reduced-motion`.

## License and risk questions

- Inform, don't moralize: facts + practical exposure, not a moral verdict; caller owns the project/risk. Never scold, guilt-trip, or refuse small-risk discussion; non-commercial open-source residual risk is normal engineering.
- Risk first, clause second: who could complain, realistic actions, odds low/high — before quoting; quote the clause without repeating the warning.

## Safety

- Never commit secrets, API keys, tokens, credentials, machine-specific absolute paths, profile paths, `node_modules`, build output, scratch files, or the reference clone.
- Delete temporary files as soon as they are no longer needed, wherever you created them (`.tmp/`, `%TEMP%`, extracted sources, old tarballs, one-off scripts); leave no repo-related scratch files behind.
- No destructive Git operations (`reset --hard`, `clean -fd`, force push) on others' work trees.

## License

MIT. See [LICENSE](LICENSE).
