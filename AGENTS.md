# AGENTS.md

Guidance for AI agents (and humans) working in this repository.

## What this repository is

Ports **OpenChamber** features (a desktop/web workspace for OpenCode) and selected user-level skills into **DeepSeek Harness (DSH)** as persistent plugins (one bundle per feature) and reusable skills under `skills/`. Not affiliated with OpenChamber or DeepSeek. `openchamber/` is a read-only, git-ignored reference checkout: never commit/modify it or copy its build output into a plugin.

## Layout

- `.dsh/skills/` — committed project-level skills (rank 100): `zh-doc-sync`, `plugin-name-audit`.
- `scripts/` — zero-dependency repo checks.
- `plugins/` — independent DSH bundle directories, each with `package.json` (`dsh.bundle.patch`; `dsh.client` if it renders UI), `cordis.patch.yml`, locales, icon, implementation.
- `skills/` — user-level skills (`SKILL.md` with YAML `name` + `description`, optional zero-dependency `scripts/`, `references/`, `templates/`); install by copying into `<dshHome>/skills/` (rank 400), never packed or installed via `plugin_manager`. See [`skills/README.md`](skills/README.md).
- `todo/` — Simplified Chinese idea backlog, one file per idea from [`todo/_TEMPLATE.md`](todo/_TEMPLATE.md); dedupe first; update the index ([`todo/README.md`](todo/README.md): status/staleness rules) in every change; record only when asked (not approval to implement); keep tracked; use placeholders for host paths (except `openchamber/...`), never machine-specific absolute paths.
- `archive/` — paused work; move paused skills/plugins here intact, remove the cause of the pause and explain in the entry README with resume conditions; index in [`archive/README.md`](archive/README.md).
- `ZH/` — Chinese translations; see the Chinese documentation section.

Skills install independently: never assume a sibling skill or optional plugin exists. Name such capabilities conditionally or inline the fallback.

## Docs — durable knowledge notes

`docs/` holds English durable notes on DSH internals, one topic per file `docs/<kebab-case-topic>.md`; record mechanism and consequence with DSH version/source evidence, mark guesses, prefer extending over duplicating; index in [`docs/README.md`](docs/README.md); proposals go to `todo/`, never `docs/`.

## Development workflow

**MUST: work on a branch, and commit in batches — commit once as soon as each small section is done, never delay into one big commit at the end.**

1. Branch from up-to-date `main`: `git switch -c <type>/<slug>` (`feature/`, `fix/`, `docs/`).
2. One logical change at a time; commit when coherent with `<type>(<scope>): <summary>`.
3. Stage explicit paths only (`git add <path>`); never `git add -A`/`git add .` while unrelated changes exist; leave others' uncommitted changes untouched.
4. Run the slice's checks before committing (no root manifest or push/PR CI; zero-dependency Node >= 22 scripts; the only workflow, `.github/workflows/publish-npm.yml`, publishes on release/workflow_dispatch): `node scripts/check-skills.mjs` (touched `SKILL.md`), `node scripts/check-reference-guard.mjs` (`/summary` guard), `node .dsh/skills/zh-doc-sync/scripts/check-sync.mjs` (EN↔ZH pairs), `node --check <file>.js` (touched JS). JSON manifests/locales must parse; docs need tables, links, and headings checked.
5. When complete: switch to `main`, `git merge --no-ff <branch>`, `git push origin main`, delete the branch. Pushing `main` deploys; plugin release installs follow *Install model*.
6. Commit/push only when asked; never `reset --hard`, `clean -fd`, or force-push.
7. Before reverting with `git checkout -- <path>` (or equivalent), read `git diff <path>`: a revert discards unrelated uncommitted edits. For a half-applied multi-file patch, commit or copy the whole change first.

### Git remote and authentication

In the DSH agent sandbox, SSH and credential helpers fail: keep `origin` on the upstream HTTPS URL, embed the token in that URL for the single push, push through the DSH `git` tool, then restore the clean URL. Outside the sandbox use normal helpers and leave the URL clean. Never put tokens in `.git/config`, tracked files, logs, or reports; a temporary credential file may live in `.tmp/` (git-ignored) and be deleted after the push. Shell `git` in the sandbox also needs `http.sslBackend=openssl`; prefer the `git` tool. Report failed or explicit-URL pushes.

## Install model — development vs release

**MUST: before reporting a feature complete, install it the real way, never leave it installed by development link.**

| | Development | Release / hand-off |
| --- | --- | --- |
| Install | `install_bundle` with the plugin **directory** | `pnpm pack`, then `install_bundle` with the **tarball** |
| Profile records | `link:<absolute path>` + junction in `node_modules` | versioned or `file:` tarball dependency; real extracted package |
| Edit → effect | live (client reload; host restart) | none; installed copy independent |
| Acceptable for done? | **No** | **Yes** |

A link depends on a machine-specific absolute path; moving/deleting the tree breaks the plugin and reproducibility. Verify a release install: profile `package.json` has a version or `file:` tarball spec (never `link:`), and `node_modules/<plugin>` is a real directory (PowerShell `LinkType` empty), not a junction.

A tarball install over a link leaves the junction pointing at the working tree even though `package.json` changed and pnpm says `Already up to date`; `application: applied` alone proves nothing. Replace it: `plugin_manager` `remove_bundle`; delete the leftover `node_modules/<plugin>` junction/stale copy after confirming its path; `install_bundle` with the tarball; verify dependency spec, real directory, and live registration. Keep the tarball — later installs re-read that `file:` path, so deleting it causes `ENOENT`; restore it or `remove_bundle` first. `.tmp/packs/` is the git-ignored home for artifacts.

## Releasing

- `dsh-<bundle>-v<version>` tags one bundle's version on its bump commit; `v<major>.<minor>.<patch>` tags a whole-repo snapshot on `main` (stay below `1.0`; `v0.5.0` was first).
- **Plugin tag messages are public page copy.** Every `dsh-<bundle>-v<version>` tag MUST be annotated and its Markdown message MUST state (1) what the plugin does and (2) what changed in the tagged version. Use a concise bilingual (English then Chinese) purpose sentence followed by a bulleted change list; a one-line `<bundle> v<version>` placeholder is not allowed. Keep full release details in the plugin README/CHANGELOG.
- A repo release is a GitHub Release with one `pnpm pack` tarball per bundle plus `dsh-skills-<version>.tar.gz` from `skills/`; every asset must be installable as published. Notes are bilingual (**English then Chinese**), only in the release body, covering status, one line per bundle with version, install steps, and skill purposes.
- [`CHANGELOG.md`](CHANGELOG.md) is the committed index: per `v*` release one entry with date, one-line theme, and bundle versions read from the tag. Add it in the release change and move landed `main` work out of `Unreleased`. Every release updates `CHANGELOG.md` and `ZH/CHANGELOG-zh.md` in the same commit that bumps versions; no entry means an incomplete release. Never invent history; untagged work stays under `Unreleased`.
- Push tags explicitly (`git push origin v0.5.0`); build tarballs in `.tmp/` (git-ignored), never tracked directories.
- Releases sync npm via `.github/workflows/publish-npm.yml` on `release: [published]`, running `scripts/npm-publish.mjs`: publish bundles whose exact `name@version` is absent from npm, skip the rest (npm never republishes; versions are not auto-bumped). Auth is `NPM_TOKEN` (a 2FA-bypassing token; plain tokens fail `EOTP`); `id-token: write` mints provenance. Generate install commands with `node scripts/release-install-commands.mjs`. `@sogeisetsu/dsh-mermaid` is the one scoped package; user-level skills are not on npm. See [`docs/npm-publishing.md`](docs/npm-publishing.md).

## Chinese documentation

English `README.md` and `AGENTS.md` are the source of truth; Chinese translations live in `ZH/`:

| Source | Translation | Tracking |
| --- | --- | --- |
| `README.md` | `ZH/README-zh.md` | committed |
| `AGENTS.md` | `ZH/AGENTS-zh.md` | local only, git-ignored |
| `CHANGELOG.md` | `ZH/CHANGELOG-zh.md` | committed |
| `skills/README.md` | `ZH/skills-README-zh.md` | committed |

All four pairs are checked by `check-sync.mjs`; a fifth requires updating its `PAIRS` list. On any English change, update its Chinese counterpart in the same change and run `node .dsh/skills/zh-doc-sync/scripts/check-sync.mjs`. Keep structure identical (headings, code fences, table columns, links, `../` normalization); translate prose only. Nested translations use directory prefix + `-zh`. `ZH/AGENTS-zh.md` is local-only and recreated by the sync skill if missing.

## Developing a plugin

- **Name it before building.** Run `.dsh/skills/plugin-name-audit` against current popular bundles (OpenChamber/OpenCode, OMO Slim, Claude Code plugin markets, `@deepseek-ai/dsh-*`, GitHub, npm). Avoid owned or confusable names; a scope prefix does not disambiguate. Prefer `dsh-<specific-feature>`.
- Start from DSH docs and live inspection, never guesswork: `cordis_inspect_query` for Client `Slots`/`Service`, Host `Service`/`Config`/`Event`, and `Theme` tokens.
- Use bundled `dsh-forensics` parsers (`asar.mjs` for `app.asar`, `sessions.mjs` for `session.v4.jsonl.zstd`) instead of ad-hoc extractors; throwaway scripts live in `%TEMP%` or `.tmp/` (git-ignored) and are never committed.
- Never import Harness client packages; copy patterns, keeping only `--dsw-alias-*` tokens as a styling dependency.
- Client half: `window.__ModuleLoader__.load({ id, factory })`; register via `ctx.slots.inject(slotKey, () => ctx.slots.register(...))`; factories must be side-effect-free; localize text via `ctx.locale` (`zh` + `en`).
- `/` commands: use a Client `/` trigger source (or `commandUi` contribution), not a Host `CommandDefinition`, for built-in label/icon; see [`docs/dsh-slash-menu-rows.md`](docs/dsh-slash-menu-rows.md).
- Host half: `export function apply(ctx)`; register resources via `ctx.effect`/`ctx.on` and return cleanup.
- Bundle patches may insert their own rows; **never override another bundle's row** from a plugin patch (recomposition can rebuild a long-initializing Host service and take the app down). Put deployment overrides in `~/.dsh/profiles/<profile>/cordis.patch.yml` (applied last; unaffected by plugin install/remove). If targeting a row by id, restate its whole `config` and comment why. See [`archive/dsh-sidebar-search/POSTMORTEM.md`](archive/dsh-sidebar-search/POSTMORTEM.md).
- Never hand-write the DSH profile's `package.json` or `cordis.patch.yml`; use `plugin_manager`.
- Never append Session event types or require Harness-internal modules by deep path.

## Decoupling philosophy

Applies to every `plugins/` bundle (and anything from `archive/`). Judge boundaries by **deletion radius**, not deployment unit.

- **One capability, one unit.** One bundle owns one user-facing capability and all its Host rows, Client chunks, settings, locales, assets.
- **Units meet only at host contracts.** No cross-bundle imports, shared modules, file reads, or DOM styling; copy patterns instead.
- **Deleting a unit may only break its own feature.** After removal the rest of the profile must install, load, and behave as if it never existed; if a neighbour must be edited, move the boundary.
- **Shared state has exactly one owner**, published via a host contract; two writers are a defect even if it works.
- **Register unavoidable coupling** (slot shape, Host route) in the plugin README or `docs/` with failure mode and mitigation.
- **Composition inserts, never rewrites:** add own rows/slots; never replace another bundle's declaration, re-point a shared seat, or depend on order. Deployment overrides belong in the profile patch.

Test: remove one plugin with `plugin_manager` `remove_bundle`, confirm the profile starts and all other bundles register, then reinstall.

## Verify before claiming a plugin works

1. `node --check` every touched JS; parse every JSON.
2. `package.json` has `name`, `version`, `files`, `dsh.bundle.patch`, and promised icon/locale exports.
3. `install_bundle` returns `application: applied` with no warnings.
4. Confirm Client slots and Host rows via `cordis_inspect_query`, not the install result alone.
5. Exercise the feature in the running app including failure paths; report anything unverified.
6. Invert each new check once: break what it guards, watch it fail, restore.
7. After renaming/moving symbols or changing counts, grep the old name/number across `docs/`, bundle `README.md`, locales, and `todo/`; fix stale references.
8. Run bundle-own checks (`plugins/<bundle>/scripts/`), e.g. style-switcher `build-client.mjs --check`, `gen-default-tokens.mjs --check`, `check-copy.mjs`.

**Never use BSK / browser-skill to verify DSH's UI when the DSH profile is Desktop** (`DSH_PROFILE=desktop`, or `DSH_PROFILE_DIR` points at the Desktop profile). Opening the local Web GUI through bsk only yields a `forbidden` page, and the Desktop UI lives in the app's own window where bsk cannot attach. Do not fight the bsk daemon or borrow user tabs for this: verify through source reading, tests, `cordis_inspect`, and the release-install checks, and report the in-app UI interaction as unverified.

## Conventions

- Code/comments/docs in English; `todo/` and `ZH/` in Chinese. Keep `zh` + `en` UI dictionaries complete and Chinese translations synced.
- One plugin per feature; plugins are independent and never import each other.
- Bump `version` for any user-visible change; update the plugin `README.md` when behaviour/requirements change.
- Keep patches/config small; comment every override; prefer theme tokens and host-native controls.
- Text files are LF (`.gitattributes` `* text=auto eol=lf`); avoid tools that write CRLF.
- Run bundle checks the slice touches; build scripts' `--check` compares committed artifacts with sources.
- Skill frontmatter is strict YAML: quote any `description` containing `: `; run `node scripts/check-skills.mjs` on touched `SKILL.md`.
- Installed-skill edits do not refresh the current session's `/` menu; verify in a new session.

### UI pass

Before calling UI done: (1) copy shipped affordances/tokens from installed `app.asar`; (2) use host tokens (`--dsw-alias-bg-layer-*` surfaces, `--dsw-alias-bg-overlay` inset tint, label ramp, `--dsw-alias-link` only by product decision for headings, record trade-offs); (3) style native controls for both palettes (`<select>`/`<option>` need `background` + `color`); (4) floating layers use `position: fixed`, clamped to viewport; (5) setting copy uses shared `ⓘ`, progress follows run state in a host-styled overlay.

#### ⓘ info control

Copy `InfoTip` + `InfoGlyph` from [`plugins/dsh-large-text-paste/client.js`](plugins/dsh-large-text-paste/client.js) (never import). Use an information `i` marker (16px circle, `--dsw-alias-border-l3`, `cursor: help`, hover/focus colours and focus outline, never `?` or pointer cursor), a `position: fixed` bubble (`z-index: 9500`, panel surface/shadow, width `min(320px, max(200px, 100vw - 16px))`, 8px viewport clamp, above else below), hover/focus open with 160ms close grace, click pin, and close/unpin on `Escape`, outside pointerdown, scroll, or resize. Include `aria-label`, `aria-expanded`, `aria-describedby`, `role="tooltip"`; no native `title`.

#### Spinners and waiting states

Whenever the UI makes the user wait — network or API calls, loading, copying, saving, translating, connecting, retrying — a spinner MUST run for the whole wait beside the status/progress text; never show static waiting copy alone. Reuse a host-styled spinner or the plugin's existing pattern (for example `.sr-spin` in `plugins/dsh-selection-tools`), keep it visible in both palettes, expose the busy state to assistive tech (`aria-live` on the status text or an equivalent role), and respect `prefers-reduced-motion`.

## License and risk questions

- Inform, don't moralize: give facts and practical exposure, not a moral verdict; the caller owns the project and decides what risk to accept.
- Risk first, clause second: say who could complain, what they could realistically do, and why odds are low/high before quoting the license; quote the clause without repeating the warning.
- Never scold, guilt-trip, or refuse to discuss a small license risk; a non-commercial open-source project accepting residual risk is a normal engineering decision.

## Safety

- Never commit secrets, API keys, tokens, or credentials.
- Never commit machine-specific absolute paths, profile paths, `node_modules`, build output, scratch files, or the reference clone.
- Do not run destructive Git operations (reset --hard, clean -fd, force push) on someone else's work tree.

## License

MIT. See [LICENSE](LICENSE).
