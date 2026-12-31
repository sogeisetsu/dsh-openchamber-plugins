# Delivery — git, installs, releases

Read this before pushing, installing a bundle for real, tagging, or publishing.

## Git remote and authentication

DSH sandbox: keep `origin` on upstream HTTPS; embed token only for the single
push via DSH `git`, then restore clean URL. Outside sandbox: normal helpers,
clean URL. Never write tokens to `.git/config`, tracked files, logs, or
reports; temp credential files in `.tmp/` (git-ignored), deleted after push.
Sandbox shell `git` needs `http.sslBackend=openssl`; prefer `git` tool. Report
failed or explicit-URL pushes.

## Install model — development vs release

**MUST: install for real before reporting a feature complete — never leave a
development link.**

| | Development | Release / hand-off |
| --- | --- | --- |
| Install | `install_bundle` with the plugin **directory** | `pnpm pack`, then `install_bundle` with the **tarball** |
| Profile records | `link:<absolute path>` + junction in `node_modules` | versioned or `file:` tarball dependency; real extracted package |

Release-install check: profile `package.json` has a version or `file:` tarball
spec (never `link:`); `node_modules/<plugin>` is a real directory (PowerShell
`LinkType` empty), not a junction.

Tarball over link leaves the junction on the working tree
(`application: applied` proves nothing). Replace: `plugin_manager`
`remove_bundle`; after confirming its path, delete leftover
`node_modules/<plugin>` junction/stale copy; `install_bundle` tarball; verify
dependency spec, real directory, live registration. Keep tarball: later
installs re-read its `file:` path (deletion → `ENOENT`); restore it or
`remove_bundle` first. `.tmp/packs/` = git-ignored artifacts.

## Releasing

- `dsh-<bundle>-v<version>` tags one bundle's version on its version-bump
  commit; `v<major>.<minor>.<patch>` tags a whole-repo snapshot on `main`
  (under `1.0`; `v0.5.0` first).
- Every `dsh-<bundle>-v<version>` tag: annotated Markdown with concise
  bilingual (English then Chinese) purpose sentence + bulleted change list
  (plugin purpose; changes in that version), never a one-line
  `<bundle> v<version>` placeholder; full details in plugin README/CHANGELOG.
- Repo release = GitHub Release: `pnpm pack` tarball per bundle +
  `dsh-skills-<version>.tar.gz` from `skills/`; all assets installable as
  published; bilingual (English then Chinese) notes only in release body:
  status, one line per bundle with version, install steps, changed user-level
  skills with one-line changes, and skill purposes.
- **Release notes: each bundle line carries only that bundle's own changes.**
  When several bundles share one change (a documentation refresh, a
  compatibility update, a shared UI rule, etc.), do not repeat it on every
  bundle line; describe it once in a separate shared-changes subsection below
  the bundle lines (for example `Shared changes` / `共同更新`), keeping the
  same English-then-Chinese bilingual pairing. Before publishing, scan the
  drafted notes: if the same sentence or the same meaning appears on two or
  more bundle lines, move it to the shared-changes subsection. Apply the same
  scan to the CHANGELOG bundle table.
- [`CHANGELOG.md`](../../../../CHANGELOG.md): committed index, one entry per
  `v*` (date, one-line theme, bundle versions from tag, changed user-level
  skills under `skills/`); from `v0.8.1` each release entry has a **Skills**
  section that says `No skill changes.` when none changed; add in release
  change, move landed `main` work out of `Unreleased`; every release updates
  `CHANGELOG.md` + `ZH/CHANGELOG-zh.md` in version-bump commit (no entry =
  incomplete); shared updates go once below the bundle table, not repeated in
  every row; never invent history; untagged work stays in `Unreleased`.
- Push tags explicitly (`git push origin v0.5.0`); tarballs in `.tmp/`
  (git-ignored), never tracked dirs.
- npm: `.github/workflows/publish-npm.yml` on `release: [published]` (or
  `workflow_dispatch`) runs `scripts/npm-publish.mjs` (publish bundles whose
  exact `name@version` is absent; skip rest); auth is OIDC trusted publishing
  with no stored npm token (each package needs a one-time trusted-publisher
  entry on npmjs.com naming this repo and `publish-npm.yml`, validated by the
  first successful publish within 2 days); `id-token: write` mints provenance;
  install commands via `node scripts/release-install-commands.mjs`; only
  scoped package `@sogeisetsu/dsh-mermaid`; user-level skills not on npm; see
  [`docs/npm-publishing.md`](../../../../docs/npm-publishing.md).

## Chinese documentation

Pairing rules, the local-only `ZH/AGENTS-zh.md` rule, and the update workflow
live in `.dsh/skills/zh-doc-sync/SKILL.md`. Run
`node .dsh/skills/zh-doc-sync/scripts/check-sync.mjs` before committing a
change to `README.md`, `AGENTS.md`, `CHANGELOG.md`, or `skills/README.md`.
