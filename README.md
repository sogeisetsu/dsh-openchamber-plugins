# dsh-openchamber-plugins

[![DSH compatible | 0.4.x (>=0.4.0-rc.1)](https://img.shields.io/badge/DSH_compatible-0.4.x_%28%3E%3D0.4.0--rc.1%29-4D6BFE?style=flat-square&logo=deepseek&logoColor=white)](https://github.com/deepseek-ai/deepseek-harness)
[![Latest release](https://img.shields.io/github/v/release/sogeisetsu/dsh-openchamber-plugins?display_name=tag&sort=semver&style=flat-square)](https://github.com/sogeisetsu/dsh-openchamber-plugins/releases)
[![License: MIT + GPL-3.0-only](https://img.shields.io/badge/license-MIT%20%2B%20GPL--3.0--only-green?style=flat-square)](#license)

Plugins and skills for [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness)
(DSH): everyday conveniences DSH does not ship, ported from
[OpenChamber](https://github.com/openchamber/openchamber) and selected from other
agent ecosystems — long-message folding, a model picker with favorites, Mermaid
diagrams, selection tools, prompt refinement, and more. Requires DSH
`^0.4.0-rc.1` (the 0.4.x line).

Chinese docs: [ZH/README-zh.md](ZH/README-zh.md). Release history (which bundles
each version shipped): [`CHANGELOG.md`](CHANGELOG.md), Chinese:
[`ZH/CHANGELOG-zh.md`](ZH/CHANGELOG-zh.md); the full bilingual notes live in
each [GitHub Release](https://github.com/sogeisetsu/dsh-openchamber-plugins/releases).

## Quick install

Every plugin below is published on npm. Install any of them with one command
(replace `<profile>` with your DSH profile name), then restart DSH once:

```sh
dsh plugin --profile <profile> add dsh-ai-rename@0.2.17
dsh plugin --profile <profile> add dsh-collapse-long-user-messages@0.1.23
dsh plugin --profile <profile> add dsh-composer-draft-refine@0.5.7
dsh plugin --profile <profile> add dsh-files-show-hidden@0.2.4
dsh plugin --profile <profile> add dsh-git-operations@2.11.1
dsh plugin --profile <profile> add dsh-large-text-paste@0.4.19
dsh plugin --profile <profile> add dsh-markdown-table-to-clipboard@0.6.4
dsh plugin --profile <profile> add @sogeisetsu/dsh-mermaid@1.1.8
dsh plugin --profile <profile> add dsh-model-favorites@2.4.23
dsh plugin --profile <profile> add dsh-selection-tools@0.5.65
dsh plugin --profile <profile> add dsh-style-switcher@1.20.0
dsh plugin --profile <profile> add dsh-summary-command@2.1.12
```

Prefer a release tarball? Every GitHub Release ships one installable tarball per
plugin as assets — download the `.tgz` and pass it to the same command instead
of a registry spec. Each plugin's own README covers its settings and limits.

## Plugins

| Plugin | Version | What it does |
| --- | --- | --- |
| [`dsh-ai-rename`](plugins/dsh-ai-rename) | 0.2.17 | AI rename in the sidebar session menu; the title comes from recent turns. |
| [`dsh-collapse-long-user-messages`](plugins/dsh-collapse-long-user-messages) | 0.1.23 | Folds long user messages to a configurable number of lines, with an expand control. |
| [`dsh-composer-draft-refine`](plugins/dsh-composer-draft-refine) | 0.5.7 | Sparkle button beside the composer that rewrites your draft into a clearer prompt, with undo. |
| [`dsh-files-show-hidden`](plugins/dsh-files-show-hidden) | 0.2.4 | Eye toggle on the files page header to show or hide dotfiles. |
| [`dsh-git-operations`](plugins/dsh-git-operations) | 2.11.1 | Git operations (clone/fetch/pull/push/local) on workspace-write permission only, with proxy-aware network hints/retries, plus usage-report and Windows workspace-write repair skills. |
| [`dsh-large-text-paste`](plugins/dsh-large-text-paste) | 0.4.19 | Turns large pasted text into a file attachment instead of filling the composer. |
| [`dsh-markdown-table-to-clipboard`](plugins/dsh-markdown-table-to-clipboard) | 0.6.4 | Table copy buttons in chat and the right-sidebar preview; an answer footer with exact turn duration, a clickable model/tool breakdown, and whole-answer image copy; and a General setting to hide like/dislike buttons. |
| [`@sogeisetsu/dsh-mermaid`](plugins/dsh-mermaid) | 1.1.8 | Renders Mermaid fences as diagrams plus a reusable zoom/copy preview for ordinary images, with right-click copy and SVG/PNG export. |
| [`dsh-model-favorites`](plugins/dsh-model-favorites) | 2.4.23 | Model picker with row stars, favorites, provider groups and search. |
| [`dsh-selection-tools`](plugins/dsh-selection-tools) | 0.5.65 | Quoted comments, word lookup and chunked/AI translation for selected text in chat and Markdown previews. |
| [`dsh-style-switcher`](plugins/dsh-style-switcher) | 1.20.0 | Visual styles panel with curated looks, bundled fonts for five text roles, and per-look new-session slogans. |
| [`dsh-summary-command`](plugins/dsh-summary-command) | 2.1.12 | `/summary` row in the slash menu that produces a hand-off-ready session summary. |

## Skills

Reusable skills for everyday agent work — reviews, estimates, orientation after
time away, cleanup, and more. Copy a skill directory into `<dshHome>/skills/` to
install it; no restart needed.

| Skill | What it does | Origin |
| --- | --- | --- |
| [`reflect`](skills/reflect) | Reviews recent work, finds repeated friction, and proposes the smallest reusable asset — an `AGENTS.md` rule, a skill, a plugin setting, a scheduled task, or nothing. | OMO Slim `reflect`, DSH-adapted |
| [`grilling`](skills/grilling) | Stress-tests a plan or decision with a design-tree interview: frontier rounds, `❓ / ➡️` format, facts looked up by a subagent. | Matt Pocock's `grilling`, near-verbatim |
| [`install-review`](skills/install-review) | Read-only pre-install review of a skill, DSH plugin, npm package, tarball or GitHub repo, ending in `PASS` / `WARN` / `BLOCK`. | `skill-vetter` (track A) merged with a DSH-built plugin review (track B) |
| [`init`](skills/init) | Scans a repository and creates or improves its project-root `AGENTS.md` from verified commands, architecture and conventions; leaves global instructions untouched. | OpenCode `/init` behaviour, DSH-native |
| [`catch-up`](skills/catch-up) | Orients you in the current project after time away: git state, recent work, optional session history, then a one-screen answer with one substantive next step. Read-only. | OpenChamber `/catch-up`, DSH-adapted |
| [`verification-planning`](skills/verification-planning) | Designs a project-specific evidence path when existing checks cannot decide a change, and reports what the evidence established, limited, or refuted. | OMO Slim `verification-planning`, DSH-adapted |
| [`simplify`](skills/simplify) | Behavior-preserving code cleanup: five principles, one change at a time, project conventions, and reproducible verification. | OMO Slim `simplify`, DSH-adapted |
| [`deepwork`](skills/deepwork) | Runs large, high-risk work in passes with lanes, an independent review gate, and a step-back, mapped to DSH Goal / Plan / Todo / Subagent. | OMO Slim `deepwork` principles, DSH-adapted |
| [`dsh-surface-check`](skills/dsh-surface-check) | Determines whether the session is Desktop, browser Web, or CLI/headless before advising UI actions, so desktop users are not told to press F5. | Self-written, DSH-native |
| [`external-submission`](skills/external-submission) | Pre-submission checklist for external issues, PRs, and security reports: read the target's policies, pick a private channel, search duplicates, redact, disclose AI assistance, and get user approval before publishing. | Self-written, DSH-native (first drafted while using OpenCode) |
| [`ai-estimates`](skills/ai-estimates) | Estimates in human + AI collaboration terms: AI generation at AI speed, decisions and approvals at human speed, range plus dominant term. | OMO Slim `ai-estimates`, DSH-adapted |
| [`deanchor`](skills/deanchor) | Treats examples and templates as intent evidence, not copy targets; extracts the shared intent and produces an original result at the same level. | OMO Slim `deanchor`, DSH-adapted |
| [`handoff-review`](skills/handoff-review) | Main agent writes an in-chat handoff, a read-only reviewer subagent argues back over several rounds, and the main agent applies minimal fixes; adapted from OpenChamber's `/handoff-review` prompts. | OpenChamber `session.review*` magic prompts, DSH subagent-driven |
| [`write-plugin-docs`](skills/write-plugin-docs) | Writes and audits DSH plugin docs: bilingual description, Detail (Overview), README pair, 16:9 Overview images, and package metadata, with a bundled validator. | Self-written, DSH-native |
| [`translate-zh-en`](skills/translate-zh-en) | Bidirectional Chinese↔English translation: translate meaning, keep the original tone, preserve code and terms, and deliver natural target-language text. | Self-written, DSH-native |

## Paused work

Two experiments are archived under [`archive/`](archive/) and not shipped:
[`dsh-sidebar-search`](archive/dsh-sidebar-search) (paused after a Host service
outage; see its [postmortem](archive/dsh-sidebar-search/POSTMORTEM.md)) and
[`dsh-plugin-ui-preview`](archive/dsh-plugin-ui-preview) (isolation path not yet
verified end to end).

## For contributors

See [`CONTRIBUTING.md`](CONTRIBUTING.md) for the branch/commit workflow,
pre-commit checks, installation and verification, and release rules; automated
agents follow [`AGENTS.md`](AGENTS.md).

## Credits

- OpenChamber (MIT): the `/summary` and `/handoff-review` prompts, the
  `/catch-up` behaviour, the model-picker inspiration, and the message
  collapsing / inline-comment behaviours modelled in
  `dsh-collapse-long-user-messages` and `dsh-selection-tools`.
- [Matt Pocock's skills](https://github.com/mattpocock/skills) (MIT): `grilling`.
- [OMO Slim](https://github.com/alvinunreal/oh-my-opencode-slim) (MIT):
  `reflect`, `simplify`, `verification-planning`, `deepwork`, `ai-estimates`,
  `deanchor`.
- [UseAI-pro/openclaw-skills-security](https://github.com/UseAI-pro/openclaw-skills-security)
  (MIT): the `skill-vetter` track of `install-review`. Full third-party
  copyright lines live in [`skills/THIRD-PARTY.md`](skills/THIRD-PARTY.md).
- `init` ports OpenCode's `/init` behaviour ([rules docs](https://opencode.ai/docs/rules#initialize),
  MIT); no upstream prompt text is copied. `dsh-surface-check`,
  `external-submission`, and `write-plugin-docs` are original to this repository.

## License

MIT — see [LICENSE](LICENSE). This covers the repository's own source code,
docs, and skills.

The generated dictionary bundle
`plugins/dsh-selection-tools/client.dictionary.js` embeds GPL-3.0-only UK IPA
data and is distributed under GPL-3.0-only; see its
[`THIRD-PARTY-NOTICES.md`](plugins/dsh-selection-tools/THIRD-PARTY-NOTICES.md)
and [`LICENSE-GPL-3.0.txt`](plugins/dsh-selection-tools/LICENSE-GPL-3.0.txt).
