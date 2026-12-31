---
name: write-plugin-docs
description: 'Write or audit documentation for a DeepSeek Harness (DSH) plugin: its bilingual meta.description, Detail (Overview) docs, README pair, 16:9 Overview images, and package metadata (files, homepage, install pins). Use when creating or reviewing DSH plugin docs or descriptions. 中文触发：写 DSH 插件文档、更新插件 README、写插件简介、做 Overview 图、改插件 homepage、整理插件文档。'
---

# Write DSH plugin docs

Rules for a DeepSeek Harness (DSH) plugin bundle in any repository. The DSH
behavior below was verified against **0.4.0-rc.2**; re-check after a DSH upgrade.
The "Skill default" column is this skill's recommendation, not a DSH platform
requirement: when a repository already has languages, paths, or section names,
keep those and apply the same rules to them.

## DSH behavior vs skill default

| Layer | DSH 0.4.0-rc.2 behavior | Skill default |
| --- | --- | --- |
| Short description | `meta.title` / `meta.description` come from `locale/<language>.json`; missing fields fall back to package `name` / `description`. Shown as plain text in the Plugins list, page header, and install preview. | `locale/en.json` and `locale/zh.json`, with English `meta.description` equal to `package.json` `description`; two or three benefit-first sentences. |
| Detail (Overview) | A locale's `meta.detail` names the Markdown shown in the Overview tab. A declared file that is missing, malformed, or over the 1 MiB default cap errors the page; only when no locale declares `meta.detail` does DSH use package `README.md`. Raw HTML is omitted; relative Markdown links render as plain text; local images resolve beside the document. | `docs/DETAIL.md` and `docs/DETAIL.zh.md`, declared in both locales: H1, lead, optional Overview image, Features, optional Usage/Limits, plain License. One or two screens, user-facing only. |
| README | Complete manual in the repository and on npm. `README.zh.md` is never read by DSH; DSH uses the README for Overview only when no detail is declared. | `README.md` + `README.zh.md` in the fixed section order below; install pin, requirements, usage, settings, limits/data, internals, development checks, uninstall, license. |
| Overview image | Rendered inline where the Markdown references it; third-party bundles cannot use the right-side hero. | `docs/overview.png` + `docs/overview.zh.png`: one designed 16:9 benefit-first figure per language, after the lead in Detail and at the top of README; both in `files`. |

Also defaults, not platform rules: the en/zh pair, these file paths, mandatory
Detail docs, README section order, image names, homepage, and install-pin
policy. Use the repository's conventions when they differ, and resolve Detail
through each locale's `meta.detail`. The bundled validator follows the paths a
repository actually declares; the repository's own checker still wins.

## Rules

### 1. Short description

- Two or three sentences, plain text. No Markdown (not even backticks), links, images, HTML, install commands, version numbers, or feature lists.
- Target at most 450 English characters or 240 Chinese characters; a repository/checker limit wins when it is lower. Shorter is better if the decision facts remain.
- English `meta.description` must equal `package.json` `description` exactly. Chinese states the same facts in natural Chinese with Chinese UI labels.
- Pattern: [what it adds / primary benefit] + [where to find or trigger it, with exact UI labels] + [essential limit, risk, or data fact; omit if none].
- State the real boundary: "no repeated escalation", not "never escalates"; "browser-local", not "synced".
- No developer details, source layout, or marketing adjectives.

### 2. Detail

- Skill-default paths are `docs/DETAIL.md` and `docs/DETAIL.zh.md`, declared in each locale's `meta.detail`. Other repository paths are fine if declared; the DSH behavior in the table still applies.
- Structure, with matching English and Chinese headings: H1 title → one lead paragraph → optional Overview image → `## Features` / `## 功能` → optional `## Usage` / `## 用法` → optional `## Limits and notes` / `## 限制与说明` → `## License` / `## 许可证`. Do not add an Install section.
- One or two screens. User-facing only: no implementation notes, source layout, or development checks.
- Images: local and relative to the document, for example `![Overview: ...](overview.png)`; `overview.png` in English, `overview.zh.png` in Chinese.
- No raw HTML, relative Markdown links (DSH renders them as plain text), install commands, version ranges, or developer material.
- License section: plain text, normally `MIT`, no link. With bundled third-party material under another license, add plain text such as `MIT; bundled fonts are OFL — see the README.`

### 3. README

- Complete manual and developer reference. Use this order in both languages; optional sections are marked:
  1. Title, optional compatibility badge, language switch (`English | [中文](README.zh.md)` / `[English](README.md) | 中文`) directly after the badge, bilingual Overview image, one-paragraph summary.
  2. `## Requirements and compatibility` / `## 环境要求与兼容性`
  3. `## Install` / `## 安装`
  4. `## Usage` / `## 使用`
  5. `## Settings` / `## 设置` (optional)
  6. `## Limits and data safety` / `## 限制与数据安全`
  7. `## How it works` / `## 工作原理`
  8. `## Development checks` / `## 开发检查` (optional)
  9. `## Uninstall` / `## 卸载` (optional)
  10. `## License` / `## 许可证`
- The minimum required headings are Requirements, Install, Usage, and License; a repository checker may require more.
- Put the exact install command for the current package version in both READMEs: `dsh plugin --profile <profile> add <package>@<version>` (and the repository's release-tarball alternative, if documented). The version must equal `package.json` `version`.
- The English README uses `docs/overview.png`; the Chinese README uses `docs/overview.zh.png` (or the repository's equivalent).
- Keep everything Detail omits: requirements/versions, defaults and persistence, data/network/model/credential facts, failure modes, verified/unverified state, source layout, development checks.
- README may link to `../../LICENSE`; Detail keeps the license plain. Add a table of contents for long READMEs (over about 150 lines).
- Keep the same heading sequence, heading levels, and code-block count in both languages; translate prose, not commands, paths, identifiers, or code.

### 4. Bilingual

- English is the source and fallback and must be complete on its own. Chinese is an equivalent full version, not a short summary.
- Keep heading levels and fenced-code counts identical in each pair (README pair, Detail pair), and keep tables, commands, paths, and code equivalent.
- Localize UI labels and words inside images. Do not use machine translation for meaning-critical prose.
- Update both languages and both documents (Detail and README) in the same change. `README.zh.md` is not read by DSH; `DETAIL.zh.md` is.
- Do not leave stale English in Chinese docs or old version pins in either.

### 5. Overview image

- Skill-default files are `docs/overview.png` and `docs/overview.zh.png`; put the image after the lead in Detail and at the top of README after the language switch. Add both to `package.json` `files`.
- DSH 0.4.0-rc.2 gives third-party bundles no right-side hero preview; design for the inline Overview slot, not the hero.
- Design: flat neutral or host-matched background (default `#F5F6FC`), left headline (serif; two lines) plus short sans subtitle, right 1–3 real UI cards (rounded, subtle shadow) with generous whitespace. Use current UI captures; crop unrelated content; redact paths, usernames, tokens, and private data. Never fabricate UI or overclaim behavior.
- For a tool without UI, use a simple verified flow diagram; keep supporting capabilities separate from the main flow.
- Full recipe: [`references/overview-image.md`](references/overview-image.md).

### 6. Package metadata

- `files` must include `locale` (or every locale JSON), the docs (or both declared Detail files), both READMEs, and every referenced local image. Verify with the packer's file listing.
- Set `homepage` to the plugin's own README, for example `https://github.com/<owner>/<repo>/blob/main/plugins/<bundle>/README.md` in a monorepo. Without it, npm's homepage link falls back to the repository URL.
- Both locale files declare existing `meta.detail` files (skill default); never rely on `README.zh.md` as DSH's fallback.
- Documentation and metadata changes are user-visible. Follow the repository's release policy for version bumps; update install pins and CHANGELOG when present; replace stale screenshots and references. Do not create tags, pushes, npm publications, or GitHub Releases unless asked.
- No secrets, tokens, machine-specific paths, or unrelated user content.

## Workflow

1. Read the code, manifest, locale JSON, both Detail docs, both READMEs, and existing images. List verified facts and uncertainties; do not invent behavior.
2. Write the English short description and its Chinese counterpart; set `package.json` `description` equal to the English text. Check sentence count and length.
3. Create or rewrite the declared Detail docs and Overview images; update `meta.detail` and `files`.
4. Rewrite both READMEs in the fixed order; retain exact UI labels, the install pin, and paired structure.
5. Update `files`, `homepage`, install pins, CHANGELOG, and stale references. Bump versions only if repository policy calls for it.
6. Run the validator and the repository's own checks; inspect rendering where possible; report what remains unverified.

## Checks

Run the bundled validator from the repository root; `<skill-dir>` is the directory containing this SKILL.md (normally `~/.dsh/skills/write-plugin-docs`):

```sh
node <skill-dir>/scripts/check-dsh-plugin-docs.mjs <plugin-dir> [plugin-dir ...] --strict
```

It uses only Node built-ins, reads `locale/*.json`, resolves `meta.detail` per
locale, and prints per-plugin errors and warnings. Errors mean the content or
DSH rendering is wrong; warnings mean this skill's default shape or packaging
coverage is incomplete. `--strict` makes warnings fail. If the repository has
its own checker, run it too; the stricter result wins.

Then check what a script cannot:

- [ ] Claims match the current code and exact UI labels; verified facts are separated from unverified ones.
- [ ] English and Chinese state the same facts; Chinese is natural; heading levels and code-block counts match; commands and paths are identical.
- [ ] Detail is one or two screens and has no developer material; README is complete and has no stale versions or images.
- [ ] Overview images are current, legible, localized, redacted, and not fabricated; alt text describes the image.
- [ ] Rendering on the plugin and registry pages has been checked where possible; anything unverified is stated.

A mechanical check is trusted only after you have seen it fail once.

## References

- [`references/dsh-facts.md`](references/dsh-facts.md) — DSH 0.4.0-rc.2 behavior, sources, fallbacks, hero gating, and re-check procedure.
- [`references/templates.md`](references/templates.md) — skeletons for the three layers and a short-description example.
- [`references/overview-image.md`](references/overview-image.md) — image recipe, localization, and QA.
- [`scripts/check-dsh-plugin-docs.mjs`](scripts/check-dsh-plugin-docs.mjs) — bundled validator used above.
