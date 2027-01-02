# AGENTS.md

## What this repository is

Ports OpenChamber features and selected user-level skills to **DeepSeek Harness (DSH)**: persistent plugins (one bundle per feature) and reusable `skills/`. `openchamber/` is a read-only, git-ignored reference checkout: never commit/modify it or copy its build output into plugins.

## Layout

- `.dsh/skills/` — committed project skills (rank 100): `dsh-plugin-authoring`, `zh-doc-sync`, `plugin-name-audit`, `dsh-upgrade-audit`, `npm-publish-no-release`.
- `scripts/` — zero-dependency checks.
- `plugins/` — independent DSH bundles: `package.json` (`dsh.bundle.patch`; `dsh.client` for UI), `cordis.patch.yml`, locales, icon, implementation.
- `skills/` — user skills (`SKILL.md`: YAML `name` + `description`; optional zero-dependency `scripts/`, `references/`, `templates/`), copied to `<dshHome>/skills/` (rank 400); never packed or installed via `plugin_manager`; see [`skills/README.md`](skills/README.md). No sibling-skill or optional-plugin assumptions; name capabilities conditionally or inline fallback.
- `todo/` — Simplified Chinese ideas from [`todo/_TEMPLATE.md`](todo/_TEMPLATE.md), one file each; dedupe; update [`todo/README.md`](todo/README.md) every change; record only when asked (not approval to implement); keep tracked; host-path placeholders (except `openchamber/...`), never machine-specific absolute paths.
- `archive/` — paused work: move paused skills/plugins here intact, remove the pause cause, note resume conditions in entry README; index [`archive/README.md`](archive/README.md).
- `ZH/` — Chinese translations; pairing rules and the checker live in the `zh-doc-sync` skill.

## Docs — durable knowledge notes

`docs/`: English notes on DSH internals, one topic per `docs/<kebab-case-topic>.md`, with mechanism/consequence and DSH version/source evidence; mark guesses; extend before duplicating; index [`docs/README.md`](docs/README.md); proposals → `todo/`, never `docs/`.

## Working rules

- **Branch for all work; commit each small section.** Branch from up-to-date `main` (`git switch -c <type>/<slug>`; types `feature/`, `fix/`, `docs/`); one logical change per commit (`<type>(<scope>): <summary>`). Stage explicit paths; never `git add -A`/`.` with unrelated changes; leave others' uncommitted changes alone.
- **Patch from fresh exact text:** copy every `apply_patch` old line (and `edit` `old_string`) from a fresh `read` of the target file: exact whitespace, contiguous lines, never split or reflow a long line, and hunks in file order. Re-read the affected region after any edit to that file before patching it again; on a rejected hunk, re-read and rebuild the hunk instead of guessing.
- **Pre-commit checks (run those that apply):** `node scripts/check-contributing.mjs` (touched `CONTRIBUTING.md` or a README), `node scripts/check-skills.mjs` (touched user `SKILL.md`; pass `.dsh/skills` for project skills), `node scripts/check-reference-guard.mjs`, `node .dsh/skills/zh-doc-sync/scripts/check-sync.mjs` (EN↔ZH pairs), `node scripts/check-readme-versions.mjs`, `node scripts/check-plugin-docs.mjs`, `node --check <file>.js`, and bundle checks in `plugins/<bundle>/scripts/` (build `--check` compares committed artifacts with sources). Parse touched JSON manifests/locales; check doc tables, links and headings. Scripts are zero-dependency, Node ≥ 22; no root manifest or push CI; the only workflow is `.github/workflows/publish-npm.yml`.
- **Stop at a local commit unless the user asks for more.** Merge to `main`, push, tag, or publish only on explicit request; `main` push deploys. Never `reset --hard`, `clean -fd`, or force-push. Before reverting, read `git diff <path>`; for a half-applied multi-file patch, commit or copy all of it first.
- **Install for real before claiming complete.** Development: `install_bundle` with the plugin directory; release/hand-off: `pnpm pack`, then `install_bundle` with the tarball. The profile must record a version or `file:` tarball spec (never `link:`), and `node_modules/<plugin>` must be a real directory. Verify live registration with `cordis_inspect`, and report UI interaction you could not exercise. Details: [`references/delivery.md`](.dsh/skills/dsh-plugin-authoring/references/delivery.md).
- **Context discipline:** do not run `plugin_manager list_plugins` to find one bundle — read `<profile>/package.json` and `node_modules/<bundle>/package.json`, or query `cordis_inspect` with a `name`/`root` filter. Paths inside `app.asar` are not readable by `read`, `grep`, or `glob`; first read or extract only the named entries you need into a temporary directory (see the zero-dependency asar reader in `plugins/dsh-style-switcher/scripts/gen-default-tokens.mjs`), search that copy, and delete the scratch copy afterwards. Never grep or print minified `lib/client.js`. Locate code with `grep`, then `read` with `offset`/`limit`; run check scripts instead of reading their source. Cap broad shell output (`Select-Object -First`, `-TotalCount`, `Where-Object`, line truncation) and delegate noisy exploration to a subagent; before any broad listing or extraction, ask which single file or field answers the question.

## Details — load on demand

Load `.dsh/skills/dsh-plugin-authoring/SKILL.md` when changing, verifying, installing, or releasing a plugin; read only the reference you need:

- [`references/plugin-development.md`](.dsh/skills/dsh-plugin-authoring/references/plugin-development.md) — DSH plugin contracts, decoupling philosophy, verification checklist.
- [`references/ui-pass.md`](.dsh/skills/dsh-plugin-authoring/references/ui-pass.md) — UI pass, `ⓘ` info control, dropdown select, spinners.
- [`references/delivery.md`](.dsh/skills/dsh-plugin-authoring/references/delivery.md) — git auth, install model, releasing, npm.

Chinese doc pairing is owned by the `zh-doc-sync` skill; DSH upgrades by `dsh-upgrade-audit`; naming by `plugin-name-audit`.

## Conventions

- Code/comments/docs in English; `todo/`/`ZH/` in Chinese. Keep `zh` + `en` UI dictionaries complete and Chinese translations synced.
- Bump `version` for any user-visible change; update plugin `README.md` when behaviour/requirements change.
- Keep patches/config small; comment every override; prefer theme tokens and host-native controls.
- Text files LF (`.gitattributes` `* text=auto eol=lf`); avoid CRLF-writing tools.
- Skill frontmatter is strict YAML: quote `description` containing `: `; run `node scripts/check-skills.mjs` on touched `SKILL.md` (`.dsh/skills` for project skills); installed-skill edits do not refresh the current session's `/` menu (verify in a new session).
- Link local files with the drive letter first and forward slashes, no extra leading `/`; wrap spaced paths in angle brackets; append `#L24`/`#L24-L30` before the closing `>` (never `</C:...>` or `/C:/...`). POSIX absolute paths still start with `/`.

## License and risk questions

- Inform, don't moralize: facts + practical exposure, not a moral verdict; caller owns the project/risk. Never scold, guilt-trip, or refuse small-risk discussion; non-commercial open-source residual risk is normal engineering.
- Risk first, clause second: who could complain, realistic actions, odds low/high — before quoting; quote the clause without repeating the warning.

## Safety

- Never commit secrets, API keys, tokens, credentials, machine-specific absolute paths, profile paths, `node_modules`, build output, scratch files, or the reference clone.
- Delete temporary files as soon as they are no longer needed, wherever you created them (`.tmp/`, `%TEMP%`, extracted sources, old tarballs, one-off scripts); leave no repo-related scratch files behind.
- No destructive Git operations (`reset --hard`, `clean -fd`, force push) on others' work trees.

## License

MIT. See [LICENSE](LICENSE).
