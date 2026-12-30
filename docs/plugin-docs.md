# Plugin documentation

Every bundle under `plugins/<bundle>/` documents itself to three readers, in
English and Simplified Chinese:

| Layer | Files | Shown in | Answers |
| --- | --- | --- | --- |
| Description | `locale/en.json`, `locale/zh.json` `meta.description`; `package.json` `description` mirrors the English one | Plugins list rows, detail page header, install previews | Should I install this? |
| Detail | `docs/DETAIL.md`, `docs/DETAIL.zh.md`, named by `meta.detail` | Plugins detail page **Overview** tab (Markdown with images) | What does it do, how do I use it, and what are the limits? |
| README | `README.md`, `README.zh.md` | GitHub, npm, and the source tree | How do I install, configure, troubleshoot, verify, and develop it? |

Read the DSH facts below before changing a document. They were verified against
the installed DSH `0.4.0-rc.2` sources (`dsh-plugin-detail`,
`dsh-client-ui-plugin-manager`).

## What DSH actually reads

- The Plugins page shows `meta.title` and `meta.description` from
  `locale/<language>.json`; without them it falls back to `package.json`
  `name` and `description`. The description is plain text: no links, images,
  Markdown, or embedded markup.
- The **Overview** tab renders the Markdown document named by `meta.detail` in
  the active language, falling back through the language chain to English. A
  declared document that is missing, malformed, or over `detailMaxBytes`
  (default 1 MiB) is an error with **Retry**, not a README fallback.
- Only when no language declares `meta.detail` does the page use `README.md`.
  `README.zh.md` is never read by DSH; Chinese readers on the Plugins page get
  `docs/DETAIL.zh.md`, not the Chinese README.
- The Overview renderer drops raw HTML, renders relative links as plain text,
  and loads relative images from the Host beside the document. Use images
  beside the document (for example `![...](overview.png)`); do not rely on a
  Markdown link working on the page.
- The right-side 16:9 hero preview is not available to third-party bundles in
  `0.4.0-rc.2`: `PluginManagerPage` gates it on `pkg.official` or a built-in
  connector bundle name. A single-image Detail document shows in **Overview**,
  not in the hero. Do not design plugin documentation around that position.
- The Plugins page does not display a license field. Detail is the place where a
  user sees it, so Detail carries one plain `MIT` line.

## Files

| Purpose | English | Chinese |
| --- | --- | --- |
| Description | `locale/en.json` `meta.description` | `locale/zh.json` `meta.description` |
| Detail | `docs/DETAIL.md` | `docs/DETAIL.zh.md` |
| README | `README.md` | `README.zh.md` |

Keep both language variants beside each other inside the package; do not put
plugin translations under the repository-level `ZH/` directory. Add every
declared document, both READMEs, and every local image referenced by Detail to
the bundle's `package.json` `files`. Set `package.json` `homepage` to the
bundle's README (`https://github.com/sogeisetsu/dsh-openchamber-plugins/blob/main/plugins/<bundle>/README.md`)
so npm links there.

## Description (简介)

Two or three sentences, plain text, one line, no version numbers, install
commands, or marketing adjectives. In practice:

1. What the plugin adds, and to which surface.
2. Where to find or trigger it, with the exact UI labels in that language.
3. The essential limit, side effect, or data fact: model requests, network
   access, local storage, or what changes when the bundle is turned off. Omit
   this sentence when none applies.

The English `meta.description` must equal `package.json` `description`
character for character. The Chinese description states the same facts in
natural Chinese and uses the Chinese UI labels.

## Detail

One to two screens (target at most about 100 lines). Write it for someone
evaluating the feature; do not repeat the README.

```markdown
# <localized plugin title>

One paragraph: what it changes and where it appears.

## Features

- ...

## Usage            (optional; a short pointer to the exact UI entry point)

...

## Limits and notes (optional)

- ...

## License          (required)

MIT
```

Chinese headings mirror the English structure: `## 功能`, `## 用法`,
`## 限制与说明`, `## 许可证`. Requirements that include no version numbers may
appear under limits; put DSH version ranges and install commands in the README.
Keep links out of Detail because relative links render as text. Detail may carry
one designed Overview image directly after the lead paragraph: a 16:9 banner
with a short localized headline and subheading on the left and real interface
cards on the right (flat `#F5F6FC` background, the repository series look). Name
the English and Chinese files `overview.png` and `overview.zh.png`, give each
meaningful localized alt text, and include both in `package.json` `files`. They
render inline in the Overview tab. Prefer this Overview image to a stack of raw
screenshots; put additional detail in the README. Never write HTML.
The License section states `MIT` as plain text, not a link. When the bundle
ships third-party material under another license (for example dictionary data
or fonts), add that fact in plain text, such as
`MIT; bundled fonts are OFL — see the README.`, rather than linking it.

## README

The README is the complete manual and the fallback for documentation. Use this
section order in both languages, skipping sections that do not apply:

1. Title, DSH compatibility badge, `English | [中文](README.zh.md)` or
   `[English](README.md) | 中文`, one-paragraph summary (what and why).
2. `## Requirements and compatibility` / `## 环境要求与兼容性`
3. `## Install` / `## 安装` — include
   `dsh plugin --profile <profile> add <package>@<version>` with the current
   package name and version, and the release-tarball alternative.
4. `## Usage` / `## 使用`
5. `## Settings` / `## 设置`
6. `## Limits and data safety` / `## 限制与数据安全`
7. `## How it works` / `## 工作原理`
8. `## Development checks` / `## 开发检查`
9. `## Uninstall` / `## 卸载`
10. `## License` / `## 许可证`

Open the README with the same Overview image as Detail, directly after the
language switch: `docs/overview.png` in the English README and
`docs/overview.zh.png` in the Chinese one, with the same localized alt text.

A "Why" rationale belongs in the summary or under how it works. Keep
implementation facts, coupling and failure modes, verification state, and source
layout here rather than in Detail. Preserve the truth of the content: do not
invent behaviour, and keep verified and unverified statements distinguishable.
Add a table of contents when the README exceeds about 150 lines. The README
License section may link to `../../LICENSE`; only Detail must keep the license
plain text.

## Bilingual rules

- English is the source and the platform fallback, so the English document must
  be complete on its own. Both variants ship in the same change.
- State the same facts; translate naturally instead of word for word. Keep
  commands, paths, identifiers, and code identical, and localize UI labels
  (English labels in English, Chinese labels in Chinese).
- Keep the same heading levels and the same number of fenced code blocks in a
  language pair. Chinese documents contain Chinese prose, not copied English.
- Chinese READMEs read `简体中文` or `中文`; they are for GitHub and npm readers.
  The Chinese plugin page uses `DETAIL.zh.md`.

## Check

`node scripts/check-plugin-docs.mjs` enforces the mechanical rules. Run it
before committing a documentation change. `--only <bundle>` filters a single
bundle; `--strict` turns warnings into failures.

Hard errors cover missing files, locale metadata and declared paths, the
English description matching `package.json`, `files` inclusion, matching
README/Detail heading levels and code-fence counts, non-empty Chinese prose,
the Detail License section, relative links and HTML in Detail, referenced
Detail images (existence and `files` coverage), and install command versions
matching `package.json`. Warnings cover description length, Detail and README
screen length, and missing README tables of contents.

Documentation-only changes do not bump bundle versions by themselves; a release
decides the version bump. Command versions and root README tables still move with
`package.json`.
