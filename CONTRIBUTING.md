# Contributing

Automated agents follow [`AGENTS.md`](AGENTS.md) instead of this guide; this
document is the human contributor's entry point.

## Prerequisites

- **Node.js ≥ 22** — every script under `scripts/` is zero-dependency and uses
  modern Node APIs.
- **DeepSeek Harness (Desktop)** — to install and verify a bundle end to end.
  `pnpm` comes from the running DSH environment; inside a DSH shell see
  `DSH_NODE_EXECUTABLE` and `DSH_INSTALL_DIR`.

## Branches and commits

Branch from up-to-date `main` as `<type>/<slug>` (`feature/`, `fix/`, `docs/`),
with one logical change per commit and `<type>(<scope>): <summary>`. Stage
explicit paths, never `git add -A`. Stay at a local commit unless merging,
pushing, tagging, or publishing is explicitly requested — a `main` push
deploys. Never use `reset --hard`, `clean -fd`, or force-push. Full working
rules: [`AGENTS.md`](AGENTS.md#working-rules).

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

During development install a bundle by pointing `install_bundle` at its
directory; for a finished feature pack a tarball and install that instead (never
leave a `link:` entry in the profile). Verify live registration with
`cordis_inspect`, and report any UI interaction you could not exercise. A Client
change needs a page reload (or Desktop restart); a Host or patch change needs a
DSH restart. Rules:
[delivery.md](.dsh/skills/dsh-plugin-authoring/references/delivery.md).

## Merging, tags, and releases

Merge to `main`, push, tag, or publish **only on explicit request** — a `main`
push deploys. Bundle tags use `dsh-<bundle>-v<version>` (without the npm scope)
and whole-repo snapshots use `v<major>.<minor>.<patch>`; tag bodies are
bilingual, English first. Release notes, CHANGELOG pairing, GitHub Release
assets, and npm trusted publishing:
[delivery.md](.dsh/skills/dsh-plugin-authoring/references/delivery.md) and
[npm-publishing.md](docs/npm-publishing.md).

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
