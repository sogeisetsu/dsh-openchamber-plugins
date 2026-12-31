---
name: dsh-upgrade-audit
description: "Audit this repository's DSH plugins and skills after a DSH version update: read upgrade guides, verify contracts against the installed DSH, update engines.dsh and metadata, release affected plugins when shipping, sync local profile/skills, and clean scratch files. Use when DSH is updated, when compatibility with a newer DSH release must be verified, or before claiming support for a DSH version."
---

# DSH Upgrade Audit

Keep this repository compatible with the running DSH release without leaving
stale Skill contracts or open-ended version ranges behind.

## When to use

- DSH was updated, or a new DSH release is being adopted.
- You need to confirm that the repository's plugins and skills still work
  against the installed DSH.
- Before changing compatibility metadata or cutting a release.

Do not use it for ordinary plugin feature work with no DSH version change.

## Sources of truth

- **Running version:** read `<DSH install>/package.json` (`$DSH_INSTALL_DIR`).
  If `cordis_inspect` is available, use the Host `Runtime.getVersion`
  provider. A copy under a profile's `node_modules` is not proof of the
  running version.
- **Upgrade guides:** read `<DSH install>/docs/upgrade-guide/README.md`. For
  every version between the currently supported range and the target, read
  the relevant guide. The `v<T>` section describes changes from `vT` to its
  successor.
- **Installed docs and source:** `<DSH install>/docs/tool-catalog.md`,
  package READMEs, and `src/`. Paths inside `app.asar` are not readable by
  `read`, `grep`, or `glob`; first read or extract only the named entries you
  need into a temporary directory (see the zero-dependency asar reader in
  `plugins/dsh-style-switcher/scripts/gen-default-tokens.mjs`), search that
  copy, and delete the scratch copy afterwards.
- **Project guidance:** `AGENTS.md`, `README.md`, `CHANGELOG.md`, and
  `.dsh/skills/zh-doc-sync/SKILL.md`.

## Workflow

### 1. Establish the baseline

Record the running DSH version (including any prerelease suffix), Electron and
Node versions, every `plugins/*/package.json` version and `engines.dsh` range,
the README badges/requirements, and `git status`. Select every upgrade-guide
section crossed by the change; state which guides were used and which were
skipped because their surfaces are not used.

### 2. Audit plugins

For each `plugins/*` bundle:

- compare `engines.dsh`, `cordis.patch.yml`, Client `dsh.client.inject`,
  slots, Host services, routes, tool definitions, events, and configuration
  against the target's installed docs and source;
- separate runtime changes from metadata-only changes;
- verify that every Client `inject` package resolves in the target
  installation;
- run bundle-owned checks: build `--check`, call checks, unit tests; search
  `plugins/` for renamed or removed names and parameters when a guide changes
  an API.

### 3. Audit Skills

Check `skills/`, `.dsh/skills/`, and plugin-bundled Skill providers:

- compare tool names, parameters, and capabilities with
  `<DSH install>/docs/tool-catalog.md` and package READMEs (examples from past
  upgrades: `subagent` `cwd`, Workflow, `create_worktree`);
- check environment-variable assumptions, paths, archive formats, install
  commands, and helper scripts (for example
  `skills/install-review/scripts/review.ps1`);
- run `node scripts/check-skills.mjs`, `node scripts/check-skills.mjs
  .dsh/skills`, and `node .dsh/skills/zh-doc-sync/scripts/check-sync.mjs` when
  English docs change.

Frontmatter alone does not prove a Skill is compatible; verify every tool or
capability it names.

### 4. Choose the range and update metadata

- Prefer a bounded SemVer range for the tested line, for example
  `^0.4.0-rc.1`.
- Verify boundaries with the matcher DSH actually uses:
  `semver.satisfies(version, range, { includePrerelease: true })`. The current
  release and newer same-line releases must pass; the next minor's prerelease
  and final release must fail. Avoid open-ended `>=...` and a bare
  `<next-minor`, which can still admit the next minor's prereleases under
  `includePrerelease: true`.
- Update affected `engines.dsh`, README badges and requirement prose, plugin
  `README.zh.md` / detail docs, root `README.md` / `ZH/README-zh.md`,
  `CHANGELOG.md` / `ZH/CHANGELOG-zh.md`, and plugin changelogs.
- For user-visible compatibility metadata changes, bump affected bundle patch
  versions and update root install commands/version tables; then run
  `node scripts/check-readme-versions.mjs`.

### 5. Release if shipping

Follow the release rules in `AGENTS.md`:

1. Commit metadata/docs, create a per-bundle annotated tag on the bump commit
   for each released bundle, and a repo `vX.Y.Z` tag on the release commit;
   tag messages are bilingual with purpose and change list.
2. Push `main` and the tags explicitly.
3. `pnpm pack` each bundle and create `dsh-skills-<version>.tar.gz` from
   `skills/`.
4. Publish a GitHub Release with all assets and bilingual notes (status, one
   line per bundle with version, install steps, Skill purposes).
5. Wait for `publish-npm.yml`, verify each new version is on npm as `latest`
   with provenance, and record the run in `docs/npm-publishing.md`.

### 6. Update this machine when asked

- **Skills:** copy the repository's `skills/<name>/` directories into
  `<dshHome>/skills/<name>/` (only repository Skills; never touch unrelated
  Skills), then compare file hashes and state that a new session is needed to
  refresh the skill catalog/menu.
- **Plugins:** update the desktop profile with `dsh plugin --profile
  <profile> add --save-exact <name>@<version> ...` or the Plugins UI; never
  hand-write profile `package.json` or `cordis.patch.yml`. Verify `dsh plugin
  --profile <profile> list --depth 0`, `node_modules` versions, the lockfile,
  and profile startup; report live-reload/restart status honestly.
- **Cleanup:** delete repo-related scratch files from `.tmp/` and `%TEMP%`
  once no longer needed; never delete `openchamber/`, tracked docs, profile
  backups, credentials, or active session temp.

## Done when

- Every plugin and Skill surface used by the repository was checked against
  the target DSH, and remaining unknowns are listed as unverified.
- Compatibility ranges, badges, requirements, and docs agree; relevant repo
  checks pass.
- If shipping, tags, assets, the Release, and npm verification succeeded.
- If updating this machine, installed Skill copies and plugin versions were
  verified.
- Remaining unknowns and skipped checks are reported.

## Guardrails

- Do not widen or narrow `engines.dsh` without testing the actual DSH matcher;
  never use a version exemption as a compatibility fix.
- Do not copy package internals; never import Harness client packages or
  depend on another bundle's rows.
- Keep evidence read-only before changing files; never edit the installed DSH
  app or unrelated Skills/plugins.
- Delete only verified scratch artifacts; when a target is uncertain or
  active, leave it and report it.
