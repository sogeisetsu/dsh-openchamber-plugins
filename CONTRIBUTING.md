# Contributing

Automated agents follow [`AGENTS.md`](AGENTS.md) instead of this guide; this
document is the human contributor's entry point.

## Prerequisites

- **Node.js ≥ 22** — every script under `scripts/` is zero-dependency and uses
  modern Node APIs. Static checks need nothing else.
- **DeepSeek Harness (Desktop)** — to install and verify a bundle end to end.
  `pnpm` comes from the running DSH environment; inside a DSH shell see
  `DSH_NODE_EXECUTABLE` and `DSH_INSTALL_DIR`.

## Getting a checkout

External contributors: fork `sogeisetsu/dsh-openchamber-plugins` on GitHub and
clone your fork, so `origin` points to your fork. Add the upstream remote once:

```sh
git remote add upstream https://github.com/sogeisetsu/dsh-openchamber-plugins.git
```

Contributors with write access to the upstream repository clone it directly; for
you `origin` is upstream and there is no need for an `upstream` remote.
`openchamber/` is a git-ignored, read-only reference checkout — never commit
it.

## Branches and commits

Fetch `main` first (`git fetch upstream` for a fork, `git fetch origin` for
direct collaborators), then branch from `upstream/main` or `origin/main`
respectively as `<type>/<slug>` (`feature/`, `fix/`, `docs/`), with one
logical change per commit and `<type>(<scope>): <summary>`. Stage explicit
paths, never `git add -A`. Keep work at a local commit until you are ready to
open a pull request, then push your own `<type>/<slug>` branch
([Opening a pull request](#opening-a-pull-request)). Only the maintainer merges
to `main`, pushes `main`, tags, or publishes, and those happen only on explicit
request — a `main` push deploys. Never use `reset --hard`, `clean -fd`, or
force-push.

If you use a DSH agent inside this repository: agents follow `AGENTS.md`, which
stops at a local commit unless the user asks for more — explicitly tell the
agent to push your topic branch when you are ready to open a PR. Full working
rules: [`AGENTS.md`](AGENTS.md#working-rules).

## Repository conventions

These are not all enforced by scripts, so check them by hand before committing:

- Bump `version` in `plugins/<bundle>/package.json` for any user-visible
  change; update that bundle's `README.md` when behavior or requirements
  change.
- Keep `locale/en.json` and `locale/zh.json` complete, and keep the paired
  plugin docs (`docs/DETAIL.md` / `docs/DETAIL.zh.md`,
  `README.md` / `README.zh.md`) in sync. Root English docs have Chinese
  mirrors under `ZH/`; pairing is owned by the `zh-doc-sync` skill.
- Keep patches/config small, comment every override, prefer theme tokens and
  host-native controls, and keep text files LF.
- Never commit `node_modules`, build output, scratch files, DSH profile paths,
  tokens, or credentials. `CHANGELOG.md` / `ZH/CHANGELOG-zh.md` pairs are
  maintained by the maintainer at release time.

## Pre-commit checks

Run every check that applies before committing:

| Check | When |
| --- | --- |
| `node scripts/check-contributing.mjs` | touched `CONTRIBUTING.md`, `README.md`, or `ZH/README-zh.md` |
| `node scripts/check-skills.mjs` | touched a user `SKILL.md` (pass `.dsh/skills` for project skills) |
| `node scripts/check-reference-guard.mjs` | always |
| `node .dsh/skills/zh-doc-sync/scripts/check-sync.mjs` | an EN↔ZH pair changed |
| `node scripts/check-readme-versions.mjs` | README version pins or manifests changed |
| `node scripts/check-plugin-docs.mjs` | plugin docs, locales, or manifests changed |
| `node --check <file>.js` | touched JavaScript |
| bundle checks in `plugins/<bundle>/scripts/` | build `--check` or bundle tests |

There is no root `package.json` and no unified test/build/lint command; run
these zero-dependency scripts individually. Parse touched JSON
manifests/locales, and check doc tables, links, and headings.

## Install and verify

`install_bundle` and `cordis_inspect` are tools called inside a running DSH
session, not shell commands: use `plugin_manager`'s `install_bundle` action
with the plugin **directory** during development, then verify live registration
with `cordis_inspect`. For a finished feature, pack a tarball (`pnpm pack`)
and install that instead (never leave a `link:` entry in the profile). A Client
change needs a page reload (or Desktop restart); a Host or patch change needs a
DSH restart. Profile checks and release-install rules:
[delivery.md](.dsh/skills/dsh-plugin-authoring/references/delivery.md)
(*Install model — development vs release*).

If you cannot run DSH Desktop — for example, a docs-only or skill-only change,
or no desktop environment — that is acceptable: run every applicable static
check above and state plainly in the PR what live-install or UI verification
you could not perform and why. Do not claim end-to-end verification you did not
run.

## Opening a pull request

For a new plugin or skill, a behavior change, or any substantial refactor, open
an issue first to agree on scope and naming; small fixes and docs changes can go
straight to a PR.

1. Sync your topic branch with upstream `main`:
   - Fork: `git fetch upstream`, then `git merge upstream/main`.
   - Direct collaborator: `git fetch origin`, then `git merge origin/main`.
   Use `git rebase` instead of `git merge` **only on a branch you have not
   pushed yet**: rebasing a pushed branch requires a force-push, which is not
   allowed. Resolve conflicts and re-run the applicable checks.
2. Push your topic branch: `git push -u origin <type>/<slug>`. For a fork,
   `origin` is your fork; never push to `main`, and never force-push.
3. On GitHub, open a pull request from your `<type>/<slug>` branch (on your
   fork, or on upstream for direct collaborators) into
   `sogeisetsu/dsh-openchamber-plugins:main` (use the "Compare & pull request"
   prompt after pushing, or Pull requests → New pull request). Use
   `<type>(<scope>): <summary>` as the title and fill in
   [`.github/PULL_REQUEST_TEMPLATE.md`](.github/PULL_REQUEST_TEMPLATE.md):
   what changed and why, any linked issue, which checks you ran with their
   results, and any live-install or UI verification you could not perform.

Every PR targeting `main` runs
[`.github/workflows/pr-checks.yml`](.github/workflows/pr-checks.yml): the
repository-wide checks above, syntax and JSON validation of changed files, and
bundle checks/tests on Node 22 with no dependencies. CI has no DSH Desktop, so
live bundle installation and UI checks stay with the contributor, and the
maintainer still reviews manually using the verification notes in your PR
description. Keep each PR focused on one logical change; merging, tags, and
releases are maintainer-only; see the next section.

## Merging, tags, and releases

Merge to `main`, push `main`, tag, or publish **only on explicit request** — a
`main` push deploys. Bundle tags use `dsh-<bundle>-v<version>` (without the npm
scope) and whole-repo snapshots use `v<major>.<minor>.<patch>`; tag bodies are
bilingual, English first. Release notes, CHANGELOG pairing, GitHub Release
assets, and npm trusted publishing:
[delivery.md](.dsh/skills/dsh-plugin-authoring/references/delivery.md) and
[npm-publishing.md](docs/npm-publishing.md).

## License and contribution terms

There is no separate CLA. Contributions are accepted under the repository's MIT
license ([LICENSE](LICENSE)); some generated or vendored files carry their own
licenses (for example `plugins/dsh-selection-tools/client.dictionary.js` is
GPL-3.0-only), so keep third-party notices intact and do not mix incompatible
licenses into those files — see the License section of
[README.md](README.md) and `THIRD-PARTY-NOTICES.md` in the affected bundle.

## Where the rules live

| Topic | Source of truth |
| --- | --- |
| Layout, working rules, conventions, safety | [`AGENTS.md`](AGENTS.md) |
| Plugin contracts, UI pass, installation, delivery | `.dsh/skills/dsh-plugin-authoring/` |
| Three-layer bilingual plugin docs | [`docs/plugin-docs.md`](docs/plugin-docs.md) |
| EN↔ZH doc pairing | `.dsh/skills/zh-doc-sync/` |
| Plugin name collision audit | `.dsh/skills/plugin-name-audit/` |
| DSH upgrade compatibility | `.dsh/skills/dsh-upgrade-audit/` |
| DSH internals notes | [`docs/README.md`](docs/README.md) |
| Idea backlog / paused work | [`todo/README.md`](todo/README.md) / [`archive/README.md`](archive/README.md) |
