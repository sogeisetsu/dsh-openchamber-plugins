---
name: npm-publish-no-release
description: Publish updated bundle versions from this repository to npm without creating a GitHub Release. Compare local plugin versions with the registry, trigger publish-npm.yml via workflow_dispatch, verify version documents, dist-tags and provenance, and confirm no Release was created. Use when asked 只更新 NPM / 发 npm 不发 release / 发布插件新版到 NPM / 比对仓库与 npm 版本 / npm-publish-no-release.
---

# npm-publish-no-release

This repository's twelve bundles under `plugins/` are independent npm packages.
Publishing to npm is normally triggered by a GitHub Release, but the same
workflow also supports manual dispatch. This skill covers the **npm-only**
path: ship new bundle versions to the registry while leaving the repository's
Releases untouched.

The mechanism is in [`docs/npm-publishing.md`](../../../docs/npm-publishing.md):
`scripts/npm-publish.mjs` probes `npm view <name>@<version>` and publishes only
exact versions that are absent, so the operation is selective and idempotent.
Authentication is npm OIDC trusted publishing inside GitHub Actions
(`id-token: write`), with SLSA provenance; no npm token is stored locally.

## When to use

- The user asks to update npm only, or to publish new plugin versions to npm
  without publishing a repository Release (只更新 NPM / 只发 npm / 不发 release /
  更新插件的 NPM 版本 / 比对仓库与 npm 版本).
- A bundle's `package.json` version has moved and its exact `name@version` is
  not on npm yet.

Do not use it for: cutting a whole-repo GitHub Release (follow
`AGENTS.md` and `references/delivery.md` in `dsh-plugin-authoring`), changing a
plugin's code, or installing/upgrading a local profile (the optional last
section only).

## Step 1 — preflight comparison

Set a writable npm cache first. Under `workspace-write`, the default cache under
the installed app directory can fail with `EPERM`; `npmViewExists` in
`scripts/npm-publish.mjs` treats **any** non-zero `npm view` as "not on npm",
so a cache error makes `--dry-run` report false `would publish` lines.

```pwsh
$env:npm_config_cache = Join-Path $env:TEMP 'dsh-npm-cache'
node scripts/npm-publish.mjs --dry-run
```

Produce the version table to report before publishing:

```pwsh
Get-ChildItem plugins -Directory | ForEach-Object {
  $m = Get-Content (Join-Path $_.FullName 'package.json') -Raw | ConvertFrom-Json
  [pscustomobject]@{ name=$m.name; repo=$m.version; npm=(npm view $m.name version).Trim() }
} | Format-Table -AutoSize
```

Confirm GitHub CLI auth and scope (`gh auth status`; the account is
`sogeisetsu` with `workflow` scope). Local `npm publish` is not the path here:
it needs an interactive `npm login` / 2FA and cannot mint the Actions OIDC
credential or provenance.

**Version-bump condition (not exercised as part of this skill's core evidence):**
npm forbids publishing the same `name@version` twice, so a bundle whose code
changed must have a bumped `package.json` version (and the README/CHANGELOG
updates required by `AGENTS.md`) committed and pushed to `main` *before*
publishing — `publish-npm.yml` checks out `main`. Never edit an already
published version in place; bump the patch version instead.

## Step 2 — trigger the npm-only publish

```pwsh
gh workflow run publish-npm.yml --ref main -R sogeisetsu/dsh-openchamber-plugins
gh run watch <run-id> -R sogeisetsu/dsh-openchamber-plugins --interval 10 --exit-status
```

`workflow_dispatch` is the only allowed trigger here. **Never** run
`gh release create` or anything else that fires `release: [published]`.

Read the log, not just the green check:

```pwsh
$env:LOCALAPPDATA = Join-Path $env:TEMP 'dsh-gh-localappdata'
gh run view <run-id> -R sogeisetsu/dsh-openchamber-plugins --log |
  Select-String -Pattern 'published\s|skip \(already on npm\)|FAILED|npm-publish:|\+ [a-z@].*@[0-9]'
```

`LOCALAPPDATA` is redirected because `gh`'s log cache defaults to
`%LOCALAPPDATA%\GitHub CLI`, which `workspace-write` can deny. Success means:
one `+ <name>@<version>` and one `published <name>@<version>` per expected
bundle, a `Provenance statement published` line each, the final
`npm-publish: N bundle(s) considered`, and no `FAILED`.

## Step 3 — verify registry state and the absence of a Release

Re-run the version table. A freshly published version can lag in the packument
for a few minutes; for any package still showing the old `latest`, query the
version document and dist-tags directly (escape `/` in a scoped name as `%2f`,
append a cache-busting query parameter):

- `https://registry.npmjs.org/<name>/<version>?cb=<timestamp>` — expect HTTP 200,
  `_npmUser.name: "GitHub Actions"`, and
  `dist.attestations.provenance.predicateType: "https://slsa.dev/provenance/v1"`.
- `https://registry.npmjs.org/-/package/<name>/dist-tags` — expect
  `"latest": "<version>"`.

A 404 inside this propagation window is not a failed publish when the Actions
log already shows `published`.

Finally confirm the release list did not move:

```pwsh
gh release list -R sogeisetsu/dsh-openchamber-plugins -L 3
```

Stop here. The deliverable is the registry versions plus the run id; no
repository commit, tag, or Release is required by this action.

Delete any temporary `npm_config_cache` / `LOCALAPPDATA` directories created
for these commands once verification is done.

## Failure modes

- `E404` on a bundle's `npm publish` with passing existence checks: missing,
  expired, or mismatched npm trusted-publisher entry. On npmjs.com it must name
  GitHub Actions, `sogeisetsu`, `dsh-openchamber-plugins`, `publish-npm.yml`,
  empty environment, and allow direct `npm publish`. Fix the entry and re-run;
  already published bundles are skipped.
- `EPERM` in `npm view` or `gh run view --log`: sandbox denied the default
  cache path; redirect to a writable TEMP directory as above, never trust the
  resulting dry-run/log failure as evidence about registry state.
- Never store an npm token in the repo, in `.npmrc`, or in a GitHub secret;
  never patch a copy under a profile's `node_modules`.

## Optional — sync the local profile afterwards

Only if the user also asks to switch installed plugins to the published npm
versions:

1. `dsh plugin --profile <profile> add <name>@<version>` with exact versions
   (this forwards to `pnpm add` in the profile directory).
2. Verify the profile `package.json` uses plain registry version specs (no
   `link:` or `file:`), each `node_modules/<plugin>` is a real directory
   (`LinkType` empty), and `plugin_manager list_bundles` reports
   `source: <name>@<version>` with `enabled: true`, `installed: true`.
3. Remove stale `.tmp/packs/*.tgz` artifacts only after confirming no profile
   manifest or lockfile references `.tmp/packs`. pnpm may add
   `minimumReleaseAgeExclude` entries in the profile's `pnpm-workspace.yaml` as
   a supply-chain policy side effect; these are expected.

## References

- [`docs/npm-publishing.md`](../../../docs/npm-publishing.md) — trusted publishing,
  manifest prerequisites, verification and failure modes.
- `scripts/npm-publish.mjs` — selective publish logic and `--dry-run`.
- `.github/workflows/publish-npm.yml` — `release: [published]` plus
  `workflow_dispatch`, OIDC permissions.
- `AGENTS.md` and `.dsh/skills/dsh-plugin-authoring/references/delivery.md` —
  branch, version-bump and release rules.
