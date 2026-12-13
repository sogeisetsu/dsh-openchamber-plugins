# dsh-openchamber-plugins

🚧 **Work in progress.** This repository ports useful features from
[OpenChamber](https://github.com/openchamber/openchamber) — a desktop/web
workspace for OpenCode — plus selected skills from other agent ecosystems, into
[DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness), so DSH users
get the conveniences DSH does not ship.

Nothing here is stable yet. APIs, layouts, and plugin names may change.

Chinese docs: [ZH/README-zh.md](ZH/README-zh.md) — the Chinese translation of
this file. The Chinese `AGENTS.md` (`ZH/AGENTS-zh.md`) is maintained locally and
is not committed.

## Plugins

| Plugin | What it does | Status |
| --- | --- | --- |
| [`dsh-collapse-long-user-messages`](plugins/dsh-collapse-long-user-messages) | Collapses long user message bubbles to a configurable number of lines (default two) with a small Show more / Show less control underneath. Also covers steering prompts such as `/plan`; enable it and choose 2–10 lines in Settings → General. | delivered — packed install |
| [`dsh-files-show-hidden`](plugins/dsh-files-show-hidden) | Adds an eye toggle to the right Sidebar's files page header. It shows or hides dotfiles and dot-directories by invoking the file browser's own hidden-entry setting, so the browser keeps ownership of the preference. | delivered — packed install |
| [`dsh-large-text-paste`](plugins/dsh-large-text-paste) | Turns a large pasted plain-text block into a `pasted-context-N.txt` attachment instead of filling the composer; an Ask / Attach / Inline preference lives in General settings, a sent pasted-text attachment previews when clicked, and a General toggle keeps unsent pasted files and images across conversation switches. | delivered — packed install |
| [`dsh-summary-command`](plugins/dsh-summary-command) | Adds a localized `/summary [topic]` row to the composer's slash menu (icon, `总结` / `Summary`, description) that asks the current session for a non-destructive, hand-off-ready summary without touching the draft. Prompt text ported from OpenChamber's `/summary` magic prompt. | delivered — packed install |
| [`dsh-ai-rename`](plugins/dsh-ai-rename) | Adds **AI rename** to the sidebar session menu (right-click and `⋯`): title from the last three completed turns plus two random older turns, with a measured token ladder so reasoning models actually produce text, and the output language matched to the session. A pulsing brand-coloured sparkle (then a check / cross) reports progress beside the sidebar title; it looks nothing like the row's own rotating running dot and stays visible — via the trailing seat and the row hover card — while the model is streaming. | delivered — packed install |
| [`dsh-model-favorites`](plugins/dsh-model-favorites) | An OpenChamber-style replacement for the composer's model selector: a star on every row; favorites get a top shortcut while staying in their provider group, followed by Recent; search, fuzzy matching, collapsible groups, thinking, inline context, provider/capability details, drag reordering, and DSH-matched menu material and typography. The shipped label seat (OpenCode Go quota multipliers) and options seat (Agent Teams) keep working. | delivered — packed install |
| [`dsh-selection-tools`](plugins/dsh-selection-tools) | Translates text selected in a conversation. One word opens a card with US/UK IPA, Chinese meanings grouped by part of speech and pronunciation; a sentence is translated in chunks with progress, retry and a target-language switch, and an offline ECDICT/ipa-dict word list makes the word card work without a network. Optional AI translation sends the selection (plus a word's surrounding sentence as context) to a model chosen in Settings — follow the conversation or pin one — spends the route's lowest thinking level, and reports input, output and reasoning tokens as a separate "of which" line. The same bubble stages quote comments: a selection plus your comment becomes a draft chip listed above the composer (editable, removable), serialized into a Markdown quote block and the comment on send. Comments also work from the Markdown file preview with the file path attached, and an empty-input Enter steers the whole queue while the session runs. | delivered — packed install |
| [`dsh-style-switcher`](plugins/dsh-style-switcher) | Adds a Visual styles panel to the left Sidebar with eighteen curated looks, independent light and dark picks, twelve bundled SIL OFL 1.1 webfont files, and five font roles (UI, conversation body, headings, code, terminal) that each take a primary family plus an optional CJK fallback and mirror into the host's own font settings. The heading role also styles the conversation header's session title, code can carry ligatures and a weight override, and the font switch keeps your picks while it is off. | delivered — packed install |

## Paused work

[`dsh-sidebar-search`](archive/dsh-sidebar-search) is paused as of November 2026
and is no longer installed. Its source is kept under [`archive/`](archive/),
together with a [postmortem](archive/dsh-sidebar-search/POSTMORTEM.md) of the
Host service outage that stopped it and the rules for resuming safely. The
backlog entry is [`todo/sidebar-search.md`](todo/sidebar-search.md).

[`dsh-plugin-ui-preview`](archive/dsh-plugin-ui-preview) is paused as of November
2026 and is deliberately not installed. Its isolation and cleanup path has not
been verified end to end on a real plugin, and it depends on `bsk`, which needs
full permissions rather than workspace-only ones — using it smoothly would widen
the sandbox. The source moved to [`archive/`](archive/) so it is no longer part of
the shipped skill set; the backlog entry is
[`todo/dsh-plugin-ui-preview-skill.md`](todo/dsh-plugin-ui-preview-skill.md).

## Skills

User-level skills live under [`skills/`](skills/): one directory per skill, each
a `SKILL.md` bundle (plus zero-dependency scripts, references, or templates
where needed). Copy a directory into `<dshHome>/skills/` to install it; DSH
discovers the change without a restart.

Project-level skills live under [`.dsh/skills/`](.dsh/skills/): they are
committed with the repository and discovered at rank 100, so they need no
install step. [`zh-doc-sync`](.dsh/skills/zh-doc-sync) keeps the Chinese docs in
`ZH/` aligned with their English sources, and
[`plugin-name-audit`](.dsh/skills/plugin-name-audit) checks the bundles under
`plugins/` against the plugin bundles that are popular in the agent ecosystem,
so a new plugin does not ship under a name the community already owns.

| Skill | What it does | Origin |
| --- | --- | --- |
| [`reflect`](skills/reflect) | Reviews recent work, finds repeated friction, and proposes the smallest reusable asset — an `AGENTS.md` rule, a skill, a plugin setting, a scheduled task, or nothing. | OMO Slim `reflect`, DSH-adapted |
| [`grilling`](skills/grilling) | Stress-tests a plan or decision with a design-tree interview: frontier rounds, `❓ / ➡️` format, facts looked up by a subagent. | Matt Pocock's `grilling`, near-verbatim |
| [`install-review`](skills/install-review) | Read-only pre-install review of a skill, DSH plugin, npm package, tarball or GitHub repo, ending in `PASS` / `WARN` / `BLOCK`. | `skill-vetter` (track A) merged with a DSH-built plugin review (track B) |
| [`init`](skills/init) | Scans a repository and creates or improves its project-root `AGENTS.md` from verified commands, architecture and conventions; leaves global instructions untouched. | OpenCode `/init` behaviour, DSH-native |
| [`catch-up`](skills/catch-up) | Orients you in the current project after time away: git state, recent work, optional session history, then a one-screen answer with one substantive next step. Read-only. | OpenChamber `/catch-up`, DSH-adapted |
| [`verification-planning`](skills/verification-planning) | Designs a project-specific evidence path before a non-trivial change and reports what the evidence established, limited, or refuted. | OMO Slim `verification-planning`, DSH-adapted |
| [`simplify`](skills/simplify) | Behavior-preserving code cleanup: five principles, one change at a time, project conventions, and reproducible verification. | OMO Slim `simplify`, DSH-adapted |
| [`deepwork`](skills/deepwork) | Runs large, high-risk work in passes with lanes, an independent review gate, and a step-back, mapped to DSH Goal / Plan / Todo / Subagent. | OMO Slim `deepwork` principles, DSH-adapted |
| [`dsh-surface-check`](skills/dsh-surface-check) | Determines whether the session is Desktop, browser Web, or CLI/headless before advising UI actions, so desktop users are not told to press F5. | Self-written, DSH-native |
| [`external-submission`](skills/external-submission) | Pre-submission checklist for external issues, PRs, and security reports: read the target's policies, pick a private channel, search duplicates, redact, disclose AI assistance, and get user approval before publishing. | Self-written, DSH-native (first drafted while using OpenCode) |
| [`ai-estimates`](skills/ai-estimates) | Estimates in human + AI collaboration terms: AI generation at AI speed, decisions and approvals at human speed, range plus dominant term. | OMO Slim `ai-estimates`, DSH-adapted |
| [`deanchor`](skills/deanchor) | Treats examples and templates as intent evidence, not copy targets; extracts the shared intent and produces an original result at the same level. | OMO Slim `deanchor`, DSH-adapted |
| [`handoff-review`](skills/handoff-review) | Main agent writes an in-chat handoff, a read-only reviewer subagent argues back over several rounds, and the main agent applies minimal fixes; adapted from OpenChamber's `/handoff-review` prompts. | OpenChamber `session.review*` magic prompts, DSH subagent-driven |

## Reference notes

[`docs/`](docs/README.md) keeps what building a plugin taught us about DSH
internals — behaviour the public docs do not spell out, each note naming the
installed version it was verified against:

- [`docs/dsh-slash-menu-rows.md`](docs/dsh-slash-menu-rows.md) — how a
  third-party command gets a first-party-looking row in the composer's `/` menu:
  why a Host `CommandDefinition` cannot carry a label or icon, the difference
  between a `commandUi` contribution and an own `inputTriggers` source, how the
  group order and the titleless-group trick work, and what each route costs.
- [`docs/dsh-selection-text-interactions.md`](docs/dsh-selection-text-interactions.md)
  — why a second button in the selected-text bar never renders, how to shadow the
  shipped `quote` occupant at a lower slot priority, and why a result card must
  live in `shell.overlay` rather than in the selection surface.
- [`docs/dsh-calling-a-model-from-a-plugin.md`](docs/dsh-calling-a-model-from-a-plugin.md)
  — streaming the conversation's own model through `ctx.llm` without an Agent
  turn, resolving the current selection, and why a profile plugin cannot import
  the Harness packages.

## Install

Requires DSH `>= 0.2.2-rc.1`.

Each plugin is an independent DSH bundle. Install it through the Plugin Manager
(or `plugin_manager` with `install_bundle`) from a packed artifact:
`pnpm pack` inside the plugin directory, then install the resulting tarball.

> **During development** the plugins are installed by linking the working
> directory into the DSH profile (`link:` dependency plus a junction), so edits
> appear live. That is a development-only convenience. A finished feature must
> be installed as a real package — see [AGENTS.md](AGENTS.md) (*Install model*).

Two behaviours worth knowing:

- A `client.js` change appears after a page/window reload; on Desktop, disable →
  enable is not always enough for a newly installed Client half — fully quit and
  relaunch DSH if a new slot row or injected UI is missing. A Host change
  (`index.js`) or a `cordis.patch.yml` change also needs a restart, because the
  bundle patch is composed at start-up.
- A bundle patch is re-composed on every install, remove, enable and disable.
  Never put a deployment-level override of another bundle's row in a plugin
  patch — write it in the profile's own patch layer instead. The archived
  [`dsh-sidebar-search`](archive/dsh-sidebar-search) shows what that coupling
  can break.

## Layout

```
.dsh/skills/
  zh-doc-sync/          # keep ZH/ translations in sync with English docs
  plugin-name-audit/    # flag plugin names that collide with popular community plugins
todo/                   # idea backlog; see todo/README.md
docs/                   # durable knowledge notes on DSH internals; see docs/README.md
plugins/
  dsh-collapse-long-user-messages/ # chat long user message collapsing (client half, host stub)
  dsh-files-show-hidden/ # files-page hidden-entry toggle (client half, host stub)
  dsh-large-text-paste/ # large paste → .txt attachment; keeps unsent drafts across switches (client half + preview route)
  dsh-summary-command/  # /summary slash-menu row (client half, host stub)
  dsh-ai-rename/        # session menu AI rename (host routes + client action)
  dsh-model-favorites/  # model picker: row stars, favorites shortcut + provider groups, capability hover card (client + host route)
  dsh-selection-tools/ # selection tools: word card with IPA/meanings, chunked sentences, optional AI
  dsh-style-switcher/   # visual styles & custom fonts panel (client + host asset/font routes)
  dsh-summary-command/  # /summary slash-menu row (client half, host stub)
archive/
  dsh-sidebar-search/   # paused sidebar search; source + postmortem
  dsh-plugin-ui-preview/ # paused plugin-UI visual verification skill
skills/
  reflect/              # review repeated work → smallest reusable asset
  grilling/             # design-tree interview for plans and decisions
  install-review/       # pre-install review of skills, plugins, npm packages
  init/                 # initialize project AGENTS.md (/init)
  catch-up/             # post-absence project orientation (read-only)
  verification-planning/ # design the evidence path before a non-trivial change
  simplify/             # behavior-preserving code cleanup
  deepwork/             # multi-pass workflow for large, high-risk work
  dsh-surface-check/    # Desktop / Web / CLI surface check before UI advice
  external-submission/  # external issue / PR / security submission rules
  ai-estimates/         # human + AI collaboration estimates
  deanchor/             # examples as intent evidence, not copy targets
  handoff-review/       # subagent-driven handoff review with rebuttal rounds
ZH/                     # Chinese docs; README-zh.md is committed, AGENTS-zh.md is local-only
```

`openchamber/` is a read-only reference clone used while porting. It is
git-ignored and is not part of this repository.

## Credits

- The `/summary` prompt text is ported from OpenChamber's
  `packages/ui/src/lib/magicPrompts.ts` (`session.summary.*`), MIT licensed.
- The `handoff-review` skill and `dsh-ai-rename` title prompt adapt OpenChamber's
  `session.review*` and `sessionTitle` prompts, MIT licensed.
- `dsh-model-favorites` is inspired by OpenChamber's model picker, MIT
  licensed; no OpenChamber code is copied.
- `grilling` is adapted from [Matt Pocock's skills](https://github.com/mattpocock/skills), MIT licensed.
- `reflect` is adapted from [OMO Slim](https://github.com/alvinunreal/oh-my-opencode-slim), MIT licensed.
- `catch-up` is adapted from OpenChamber's `/catch-up` magic prompt (`session.catchup.instructions`), MIT licensed.
- `simplify`, `verification-planning`, and `deepwork` are adapted from [OMO Slim](https://github.com/alvinunreal/oh-my-opencode-slim), MIT licensed.
- `dsh-surface-check` and `dsh-plugin-ui-preview` are self-written DSH-native skills.
- `external-submission` is original work by this repository's author: it was first
  drafted while using OpenCode, then rewritten here as a DSH skill. No upstream
  text is copied.
- `ai-estimates` and `deanchor` are adapted from [OMO Slim](https://github.com/alvinunreal/oh-my-opencode-slim), MIT licensed.
- `install-review` adapts the `skill-vetter` skill from
  [UseAI-pro/openclaw-skills-security](https://github.com/UseAI-pro/openclaw-skills-security)
  (`Copyright (c) 2026 UseAI.pro`, MIT) and merges it with a DSH-built plugin
  review track.
- Third-party copyright lines and the MIT text for every adapted skill live in
  [`skills/THIRD-PARTY.md`](skills/THIRD-PARTY.md).
- `init` ports the behaviour of OpenCode's `/init` command ([Rules → Initialize](https://opencode.ai/docs/rules#initialize)), MIT licensed; no upstream prompt text is copied.
- The archived sidebar search took its behaviour and palette shape from
  dsh-claude-style's sidebar search and from OpenChamber's search surface.
- Long user message collapsing is modelled on OpenChamber's `UserTextPart.tsx`
  (two-line clamp plus overflow detection) and `MessageBody.tsx` (one shared
  Show more / Show less control), MIT licensed.
- The selection quote-comment flow in `dsh-selection-tools` (staged comments
  above the composer, serialized into the outgoing message) is modelled on
  OpenChamber's inline comments (`InlineCommentDraft` and the composer chips),
  MIT licensed.

## License

MIT — see [LICENSE](LICENSE).

[![](https://img.shields.io/badge/powered_by-dsh-4D6BFE?style=flat-square&logo=deepseek&logoColor=white)](https://github.com/deepseek-ai/deepseek-harness)
