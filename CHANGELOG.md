# Changelog

Repository-level release history: **which bundles and user-level skills each
whole-repository version shipped.** It is an index, not the release notes.

Chinese version: [`ZH/CHANGELOG-zh.md`](ZH/CHANGELOG-zh.md).

- The canonical notes for a release — bilingual, English first — live in that
  tag's GitHub Release body. They are not copied here.
- Per-bundle detail lives in the bundle's own `CHANGELOG.md` when it has one
  (today: [`plugins/dsh-git-operations/CHANGELOG.md`](plugins/dsh-git-operations/CHANGELOG.md)).
- Two tag shapes exist: `v<major>.<minor>.<patch>` snapshots the whole
  repository, `dsh-<bundle>-v<version>` marks one bundle's version.
- Dates are tag dates. Versions are read from each tag
  (`git show v0.7.1:plugins/<bundle>/package.json`), never retyped from memory.
- The **Change** column compares each bundle with its version in the preceding
  `v*` release. Under **Unreleased**, the baseline is the latest `v*` tag:
  write `**added**` when the bundle was absent from that release and `—` when
  its version did not change. Bundle tags do not reset the baseline.
- The **Overall update content** column summarizes what changed for that bundle
  in that release; Unreleased rows use numbered lines and unchanged rows say
  `No change.`. Separate numbered items with a single `<br>` so each one starts
  on its own line inside the table cell.
- From `v0.8.1` onward, each release entry includes a **Skills** section listing
  every changed user-level Skill under `skills/` (or `No skill changes.`).
  Skills have no individual version or tag, so that section is their version
  history; earlier entries may omit it.
- When cutting a release, add its entry in the same change and move anything
  already on `main` out of **Unreleased**.

## Unreleased

Not in any `v*` tag yet.

| Bundle | Version | Change | Overall update content |
| --- | --- | --- | --- |
| `dsh-ai-rename` | 0.2.17 | 0.2.16 → **0.2.17** | 1. Retranslated and refined the Chinese README and Detail documentation to match the current English source; no runtime change. |
| `dsh-collapse-long-user-messages` | 0.1.23 | 0.1.22 → **0.1.23** | 1. Retranslated and refined the Chinese README and Detail documentation to match the current English source; no runtime change. |
| `dsh-composer-draft-refine` | 0.5.7 | 0.5.6 → **0.5.7** | 1. Retranslated and refined the Chinese README and Detail documentation to match the current English source; no runtime change. |
| `dsh-files-show-hidden` | 0.2.4 | 0.2.3 → **0.2.4** | 1. Retranslated and refined the Chinese README and Detail documentation to match the current English source; no runtime change. |
| `dsh-git-operations` | 2.11.1 | 2.10.2 → **2.11.1** | 1. Made compaction spill retention configurable (default 192 hours / 8 days, covering the usage report's default 168-hour window with a 24-hour margin) with per-file (4 MiB) and total (64 MiB) caps; oversized originals are returned raw, expired-file deletion stays lazy (at most hourly), and the total cap is enforced on every spill write.<br>2. The `git-usage-report` analyzer now resolves and shows the effective spill retention and caps, accepts `--spill-retention-hours`, and lists unreadable spill causes (missing, expired or capacity-evicted, oversized, invalid, or outside the temp directory) without guessing.<br>3. Raised the default `batchMax` from 4 to 8 and appended concrete split guidance to over-limit `queries` / `chain` rejections.<br>4. Retranslated and refined the Chinese README and Detail documentation to match the current English source; no runtime change. |
| `dsh-large-text-paste` | 0.4.19 | 0.4.16 → **0.4.19** | 1. Retranslated and refined the Chinese README and Detail documentation to match the current English source; no runtime change.<br>2. Rewrote the English and Chinese "Keep unsent attachments" description and Info tooltip into three short, focused paragraphs covering on/off behavior, unaffected items, and the reload limit; the Chinese copy now says "txt 文件" instead of ".txt". |
| `dsh-markdown-table-to-clipboard` | 0.6.4 | 0.6.3 → **0.6.4** | 1. Retranslated and refined the Chinese README and Detail documentation to match the current English source; no runtime change. |
| `@sogeisetsu/dsh-mermaid` | 1.1.8 | 1.1.5 → **1.1.8** | 1. Opened composer draft image attachments in the reusable zoom preview, so pasted images support wheel zoom, drag pan, and right-click copy/save while failed or refused thumbnails keep their original retry/refusal behaviour.<br>2. Disabled the toolbar's "zoom" control while a Mermaid diagram is pending or fails to render, and gave it a lighter label colour than "view source".<br>3. Retranslated and refined the Chinese README and Detail documentation to match the current English source. |
| `dsh-model-favorites` | 2.4.23 | 2.4.22 → **2.4.23** | 1. Retranslated and refined the Chinese README and Detail documentation to match the current English source; no runtime change. |
| `dsh-selection-tools` | 0.5.65 | 0.5.58 → **0.5.65** | 1. Added presentational hairline dividers between sent quote blocks and before the typed body via a `UserTextRule` and slot node; dividers stay out of model-visible text and hide only while `dsh-collapse-long-user-messages` actually clamps the bubble (its collapsed overflow button must be present).<br>2. Fixed pinned AI models whose exact model id contains slashes (for example `nvidia/minimaxai/minimax-m3.1-flash`): both settings normalization and Host request parsing now accept structured multi-segment ids, and settings updates share the same normalization so the picker, storage, and request agree.<br>3. Added a 15-second first-token connect deadline for pinned AI models: on expiry the stalled request is aborted and retried once with the conversation's own model (emitting a `fallback` event and reporting the actual model in `done`), while auth or other API errors are surfaced without fallback; the overall 120-second streaming deadline is unchanged.<br>4. When an `off` thinking level was sent but the model still returned reasoning chunks, the card now shows one combined note ("requested thinking level off, but the model still returned reasoning content", with the reasoning token count when reported) instead of two seemingly contradictory lines.<br>5. Staging a comment after typed text now inserts the needed newline boundary first, so the serialized `> quote` block starts on its own line and the sent bubble draws its divider between the typed body and the comment block (and after a prior comment chip without adding extra blank lines).<br>6. Retranslated and refined the Chinese README and Detail documentation to match the current English source. |
| `dsh-style-switcher` | 1.20.0 | 1.19.9 → **1.20.0** | 1. Gave ZCode code blocks clearly separated fills in both schemes (`#eaeaea` light / `#242424` dark) and a hairline around the block-level code box, leaving inline code's own chip untouched.<br>2. Promoted the preset picker's mode descriptions to the secondary label colour in ZCode light so they stay readable on the menu surface.<br>3. Gave ZCode's composer reference tokens — claimed command chips, atomic reference chips, and editable plain-text `/skill` references — the same `--dsw-alias-link` accent as a sent interactive skill chip so a `/skill` keeps one colour across send; invalid chips keep their error colour.<br>4. Retranslated and refined the Chinese README and Detail documentation to match the current English source.<br>5. Added look-specific slogans for the blank new-session headline through the host's `conversation.hero.headline` HOC slot: fifteen looks render localized slogans while Minimal, Blue and Eye comfort keep DSH's official headline; GitHub, VS Code, Claude, IBM and ZCode keep their official source lines (ZCode also has an official Chinese line), every other language version is a literary non-official translation, and OpenCode plus the nine world looks are original.<br>6. Enforced the rule that slogan headlines end without terminal punctuation except question or exclamation marks, extended `check-copy` to guard the rule, and refreshed the README, Detail, metadata and changelog for 1.20.0. |
| `dsh-summary-command` | 2.1.12 | 2.1.11 → **2.1.12** | 1. Retranslated and refined the Chinese README and Detail documentation to match the current English source; no runtime change. |

### Skills

- `write-plugin-docs` — added a DSH-oriented plugin documentation skill covering bilingual descriptions, Detail (Overview) pages, README pairs, 16:9 Overview images, and package metadata, with a zero-dependency validator.
- `translate-zh-en` — added a concise Chinese↔English translation skill: meaning over word order, natural target-language phrasing, preserved tone, code and terminology, with a short contrast example.

## v0.8.2 — 2026-12-31

This release adds the bilingual three-layer documentation to all twelve
bundles: localized plugin descriptions, a Detail-page Overview with a 16:9
banner image, and English/Chinese READMEs with refreshed install-command
versions and per-package homepages. `dsh-selection-tools` also ships runtime
fixes for target-language selection in the word and translation cards, a
target-language selector for dictionary lookups, clearer separation between
machine and AI translation, a repositioned Retranslate button, and refreshed
Overview images. The `verification-planning` skill description is trimmed to
fit the catalog limit.

| Bundle | Version | Change | Overall update content |
| --- | --- | --- | --- |
| `dsh-ai-rename` | 0.2.16 | 0.2.15 → **0.2.16** | 1. Added the bilingual three-layer documentation (plugin description, Detail, README) and refreshed the install-command version; no runtime change. |
| `dsh-collapse-long-user-messages` | 0.1.22 | 0.1.21 → **0.1.22** | 1. Added the bilingual three-layer documentation (plugin description, Detail, README) and refreshed the install-command version; no runtime change. |
| `dsh-composer-draft-refine` | 0.5.6 | 0.5.5 → **0.5.6** | 1. Added the bilingual three-layer documentation (plugin description, Detail, README) and refreshed the install-command version; no runtime change. |
| `dsh-files-show-hidden` | 0.2.3 | 0.2.2 → **0.2.3** | 1. Added the bilingual three-layer documentation (plugin description, Detail, README) and refreshed the install-command version; no runtime change. |
| `dsh-git-operations` | 2.10.2 | 2.10.1 → **2.10.2** | 1. Added `docs/DETAIL.md` and `docs/DETAIL.zh.md`, pointed `meta.detail` at them, and completed the bilingual three-layer documentation; no runtime change. |
| `dsh-large-text-paste` | 0.4.16 | 0.4.15 → **0.4.16** | 1. Added the bilingual three-layer documentation (plugin description, Detail, README) and refreshed the install-command version; no runtime change. |
| `dsh-markdown-table-to-clipboard` | 0.6.3 | 0.6.2 → **0.6.3** | 1. Added the bilingual three-layer documentation (plugin description, Detail, README) and refreshed the install-command version; no runtime change. |
| `@sogeisetsu/dsh-mermaid` | 1.1.5 | 1.1.4 → **1.1.5** | 1. Added the bilingual three-layer documentation (plugin description, Detail, README) and refreshed the install-command version; no runtime change. |
| `dsh-model-favorites` | 2.4.22 | 2.4.21 → **2.4.22** | 1. Added the bilingual three-layer documentation (plugin description, Detail, README) and refreshed the install-command version; no runtime change. |
| `dsh-selection-tools` | 0.5.58 | 0.5.52 → **0.5.58** | 1. Added the bilingual three-layer documentation (plugin description, Detail, README) and refreshed the install-command version. 2. Fixed the translation card closing when a target language is picked from its portalled menu. 3. Added a target-language selector to the word card, with machine translation for non-Chinese targets and AI translation following the selection. 4. Clarified the word card's machine-translation and AI-translation areas: the target-language selector now sits inside the **Machine translation** section, and AI translation has its own row. 5. Moved the sentence card's **Retranslate** button into the **Machine translation** header row with the target language and Copy, and removed the empty footer row left after AI results. 6. Refreshed both bilingual Overview images with the updated word-card translation UI. |
| `dsh-style-switcher` | 1.19.9 | 1.19.8 → **1.19.9** | 1. Added the bilingual three-layer documentation (plugin description, Detail, README) and refreshed the install-command version; no runtime change. |
| `dsh-summary-command` | 2.1.11 | 2.1.10 → **2.1.11** | 1. Added the bilingual three-layer documentation (plugin description, Detail, README) and refreshed the install-command version; no runtime change. |

### Skills

Changes in `dsh-skills-0.8.2.tar.gz`:

- `verification-planning` — shortened its catalog description to fit the limit, keeping the evidence-path guidance and triggers.

## v0.8.1 — 2026-12-29

This patch release closes the DSH 0.4.0-rc.2 compatibility audit: it bounds
every bundle's DSH requirement to `^0.4.0-rc.1` (the 0.4.x line), with README
badges refreshed to `0.4.x (>=0.4.0-rc.1)`, and fixes four user-level skills
(details below). No plugin runtime code changed.

| Bundle | Version | Change | Overall update content |
| --- | --- | --- | --- |
| `dsh-ai-rename` | 0.2.15 | 0.2.14 → **0.2.15** | 1. Bound `engines.dsh` to `^0.4.0-rc.1` and refreshed the README compatibility badge and requirements; no runtime change. |
| `dsh-collapse-long-user-messages` | 0.1.21 | 0.1.20 → **0.1.21** | 1. Bound `engines.dsh` to `^0.4.0-rc.1` and refreshed the README compatibility badge and requirements; no runtime change. |
| `dsh-composer-draft-refine` | 0.5.5 | 0.5.4 → **0.5.5** | 1. Bound `engines.dsh` to `^0.4.0-rc.1` and refreshed the README compatibility badge and requirements; no runtime change. |
| `dsh-files-show-hidden` | 0.2.2 | 0.2.1 → **0.2.2** | 1. Bound `engines.dsh` to `^0.4.0-rc.1` and refreshed the README compatibility badge and requirements; no runtime change. |
| `dsh-git-operations` | 2.10.1 | 2.10.0 → **2.10.1** | 1. Bound `engines.dsh` to `^0.4.0-rc.1` and refreshed the README compatibility badge and requirements; no runtime change. |
| `dsh-large-text-paste` | 0.4.15 | 0.4.14 → **0.4.15** | 1. Bound `engines.dsh` to `^0.4.0-rc.1` and refreshed the README compatibility badge and requirements; no runtime change. |
| `dsh-markdown-table-to-clipboard` | 0.6.2 | 0.6.1 → **0.6.2** | 1. Bound `engines.dsh` to `^0.4.0-rc.1` and refreshed the README compatibility badge and requirements; no runtime change. |
| `@sogeisetsu/dsh-mermaid` | 1.1.4 | 1.1.3 → **1.1.4** | 1. Bound `engines.dsh` to `^0.4.0-rc.1` and refreshed the README compatibility badge and requirements; no runtime change. |
| `dsh-model-favorites` | 2.4.21 | 2.4.20 → **2.4.21** | 1. Bound `engines.dsh` to `^0.4.0-rc.1` and refreshed the README compatibility badge and requirements; no runtime change. |
| `dsh-selection-tools` | 0.5.52 | 0.5.51 → **0.5.52** | 1. Bound `engines.dsh` to `^0.4.0-rc.1` and refreshed the README compatibility badge and requirements; no runtime change. |
| `dsh-style-switcher` | 1.19.8 | 1.19.7 → **1.19.8** | 1. Bound `engines.dsh` to `^0.4.0-rc.1` and refreshed the README compatibility badge and requirements; no runtime change. |
| `dsh-summary-command` | 2.1.10 | 2.1.9 → **2.1.10** | 1. Bound `engines.dsh` to `^0.4.0-rc.1` and refreshed the README compatibility badge and requirements; no runtime change. |

### Skills

Changes in `dsh-skills-0.8.1.tar.gz`:

- `handoff-review` — dropped the removed `subagent` `cwd` parameter.
- `deepwork` — dropped the removed Workflow capability and switched `create_worktree` to `enter_worktree`.
- `verification-planning` — switched `create_worktree` to `enter_worktree`.
- `install-review` — resolves the current DSH Node executable without a hard-coded install path.

## v0.8.0 — 2026-12-28

All twelve bundles are now published on npm through GitHub OIDC trusted
publishing, and every bundle refreshes for DSH 0.4.0 with the accumulated
fixes since v0.7.2: Windows sandbox access provisioning in
`dsh-git-operations`, host-native settings controls across the settings pages,
exact turn timing and whole-answer image copy in
`dsh-markdown-table-to-clipboard`, and a shared image/diagram preview in
`@sogeisetsu/dsh-mermaid`. Thirteen assets: one tarball per bundle plus
`dsh-skills-0.8.0.tar.gz`.

| Bundle | Version | Change | Overall update content |
| --- | --- | --- | --- |
| `dsh-ai-rename` | 0.2.14 | 0.2.8 → **0.2.14** | 1. AI rename can now use the just-sent user message while its reply is still in progress: the trailing turn no longer needs `turn/end` once it has user or assistant text, and the status probe and hints accept it;<br>2. Fixed fenced-code titles that mistook the opening fence line for the title;<br>3. Moved locale registration into `ctx.effect` for cleanup on disable/upgrade;<br>4. Merged and deduplicated result-notification and slot-registration helpers, corrected retry counts, and removed dead code;<br>5. General maintenance: npm publish manifest preparation, DSH 0.4.0 compatibility metadata, unified icons, MIT footer, and audit cleanup. |
| `dsh-collapse-long-user-messages` | 0.1.20 | 0.1.12 → **0.1.20** | 1. Added folding for `/goal` command bubbles in ordinary and goal-continuation turns;<br>2. Fixed the ellipsis being measured repeatedly and drifting right on every re-sync;<br>3. Deduplicated translator lookup and DOM scan bookkeeping;<br>4. The ⓘ button now uses the shipped Information button: a ghost 20px button with the 11px host info glyph and a portalled tooltip bubble (300ms hover, click to pin, Escape/Tab/outside click to close);<br>5. Moved the Long user messages row to Session preferences (`settings.general.group.display.item`, order 14) and replaced the native line-count select with the shipped preference-row dropdown (Menu with selected check and keyboard navigation);<br>6. General maintenance: npm publish manifest preparation, DSH 0.4.0 compatibility metadata, unified icons with a redrawn collapse icon, MIT footer, and audit cleanup. |
| `dsh-composer-draft-refine` | 0.5.4 | 0.1.1 → **0.5.4** | 1. Added the Draft refinement style setting with Conservative polish and Expand requirements, and the button tooltip shows the current style;<br>2. Added image reading (current draft images first, recent human-message images alongside, at most 2 images outside the text budget);<br>3. Tool context now matches the draft against the latest 8 turns and adds redacted `command:`/`path:` call lines;<br>4. Strengthened the no-scope-expansion prompt rules, session folding, 6000-character budget, model-route selection, and lowest advertised reasoning effort;<br>5. Reports context usage, truncation, errors, and a retryable `context-error`;<br>6. Moved status hints into a translucent popup anchored above the button and updated undo/description copy;<br>7. Moved Draft refinement style to Interaction & shortcuts (`settings.general.group.interaction.item`, order 32), declared the settings-general client dependency, and replaced its native select with the shipped preference-row dropdown (Menu with selected check and keyboard navigation);<br>8. General maintenance: npm publish manifest preparation, DSH 0.4.0 compatibility metadata, unified icons, MIT footer, and audit cleanup. |
| `dsh-files-show-hidden` | 0.2.1 | 0.1.5 → **0.2.1** | 1. Added the Collapse all folders button in the files page header and the preview tree search bar after the hidden-files eye, folding expanded directories in reverse document order and providing neither an expand-all action nor an action when nothing is expanded;<br>2. Fixed `aliveRef` not being reset when StrictMode replayed the effect;<br>3. Shared the outline path between the two eye icons;<br>4. General maintenance: npm publish manifest preparation, DSH 0.4.0 compatibility metadata, unified icons, MIT footer, and audit cleanup. |
| `dsh-git-operations` | 2.10.0 | 1.4.3 → **2.10.0** | 1. Added Windows sandbox access provisioning (`workspaceProvisioning`, default `auto`) and linked-worktree external Git directory ACL/Low-label repair, with the repair engine checking directory write rights;<br>2. Added the `windows-workspace-write-repair` skill and `workspaceLabelRepair` (`detect`/`auto`/`off`) config, plus one-shot `sandbox_permissions`/`justification` escalation;<br>3. Network/proxy work: lazy proxy resolution, removing the hardcoded default proxy, retryable transient `fetch`/`ls-remote` failures, one non-destructive retry for standalone or chain-tail `push`, and no retry or proxy probe for destructive pushes;<br>4. Chain-tail `push` runs with its own credentials; output compaction became default-on in 2.0.0 with a per-call `compact` parameter (breaking);<br>5. `chainMax` default raised from 4 to 8, configurable batch/chain limits 1-8, a Windows `args` direct-argv fast path, and safe `branch -d` in chains;<br>6. Expanded read-only `queries` commands and `branch`/`tag` filters (including compact `git tag -n`, `--contains=` and similar), while rejecting `cat-file --batch*`, `blame --contents`, and `ls-files -X/--exclude*` escapes;<br>7. Failure hints and markers switched to English and now appear only on failed runs; routing guidance trimmed; `git-usage-report` reports compaction, push proxy retries, chain-tail pushes, current `compactOutput` and spill estimates;<br>8. Fixed one-sided refspec local-path misclassification, remote URL resolution/60-second cache, failed proxy probe caching, chain-tail push timeout/startup state, extended `log` compaction, and diff hunk boundaries;<br>9. Split the source into 17 `lib/` modules, added component localization metadata and naming, and cut prompt cost from about 1993 to 1398 tokens;<br>10. General maintenance: npm publish manifest preparation, DSH 0.4.0 compatibility metadata, unified icons with an `icon` field, MIT footer, and audit cleanup;<br>11. Hot-cache workspace preparation skips extra Host child processes (label repair and linked-worktree provisioning); named-remote `ls-remote` and `push --repo` credential resolution, cached upstream remote lookup, chain-push retry credential reuse, direct argv for `queries` and local `chain` commands, and a redaction fast path. |
| `dsh-large-text-paste` | 0.4.14 | 0.4.8 → **0.4.14** | 1. No standalone feature change; simplified redundant preview and option-button conditions/render helpers;<br>2. Added install docs, clarified the attachment scope for keeping a conversation loaded, and aligned the `engines.dsh` floor to `>=0.3.0-rc.1`;<br>3. The ⓘ button now uses the shipped Information button: a ghost 20px button with the 11px host info glyph and a portalled tooltip bubble (300ms hover, click to pin, Escape/Tab/outside click to close);<br>4. Moved Large paste and Large-text threshold to Interaction & shortcuts (`settings.general.group.interaction.item`, orders 30-31) and Keep unsent attachments to Session preferences (`settings.general.group.display.item`, order 31); replaced both native paste selects with the shipped preference-row dropdown (Menu with selected check and keyboard navigation);<br>5. General maintenance: npm publish manifest preparation, DSH 0.4.0 compatibility metadata, unified icons, MIT footer, and audit cleanup. |
| `dsh-markdown-table-to-clipboard` | 0.6.1 | 0.1.1 → **0.6.1** | 1. Added the PNG table-copy button and extended the Markdown/PNG buttons to the right-sidebar Markdown preview;<br>2. Added answer-footer actions: turn duration matching the Chat header (clickable model/first-token/generation/tool/other breakdown) and whole final answer copy as PNG;<br>3. Added the `hide-message-feedback` component and Session preferences setting (off by default, stored in `localStorage`);<br>4. Added the `markdown-table-linebreaks` component: renders literal `<br>`/`<br/>`/`<br />` tags in table cells of assistant replies and the Markdown preview as line breaks, skips inline code/preformatted text/buttons/plugin toolbar, restores rewritten text exactly on cleanup, and keeps line breaks in copied Markdown, table PNGs, and copied answer PNGs;<br>5. Split the bundle into four components (`markdown-table-to-clipboard`, `answer-footer`, `hide-message-feedback`, `markdown-table-linebreaks`) and split `client.js` into 10 ordered `src/` slices;<br>6. Fixed answer PNG copies failing from a blob-URL-tainted canvas (now base64 data URL), plus duration breakdown rounding and unrecorded-row display;<br>7. Added copy spinners, the output-speed row, auto-sized inline code/file links in exported answers, and a clock icon plus Duration label for the answer duration;<br>8. Rebuilt answer timing from durable `assistant/attempt` and `assistant/message` events (DSH 0.4 compatible);<br>9. Moved Message feedback buttons to Session preferences (`settings.general.group.display.item`, order 16);<br>10. General maintenance: npm publish manifest preparation, DSH 0.4.0 compatibility metadata, unified icons including the redrawn `hide-feedback` icon, MIT footer, and audit cleanup. |
| `@sogeisetsu/dsh-mermaid` | 1.1.3 | 1.0.1 → **1.1.3** | 1. Renamed the package to `@sogeisetsu/dsh-mermaid` because the unscoped name was taken, keeping the bundle directory and row id `dsh-mermaid`;<br>2. Hardened preview updates and cleanup (remove old diagrams, prevent stale async renders from replacing newer content, release observers/timers on detached previews, revoke the PNG-export blob URL);<br>3. Extracted a reusable preview surface and diagram/image viewers (wheel zoom, drag pan, Esc/backdrop/close-button exit);<br>4. Opened previews support right-click copy/export, and the closed-state menu offers copy, zoom, save SVG, and save PNG;<br>5. Ordinary images now open in the same preview surface (right-sidebar Markdown preview, chat Markdown, attachment thumbnails), with copy/zoom/save PNG, a toast on failure, and link images/drag gestures left to the host;<br>6. Split `client-body.js` into 12 ordered slices, made `build.mjs` support `--check` and reject unregistered sources, followed the DSH 0.4 content-font variable rename, and added preview tests plus README packaging/install/detail docs;<br>7. General maintenance: npm publish manifest preparation, DSH 0.4.0 compatibility metadata, unified icons with an `icon` field, MIT footer, and audit cleanup. |
| `dsh-model-favorites` | 2.4.20 | 2.4.2 → **2.4.20** | 1. Restored provider model badges (fallback-rendering `model.badge` when the `label` slot has no contribution, kept in menu rows and omitted from the composer trigger);<br>2. Thinking chips now show on every hovered and touch row, and thinking memory is written only after a successful selection, cleared by Default, and does not restore hidden `off` levels;<br>3. Audit fixes: keyboard/IME/focus, partial provider failure hints, seat conflict degradation, `modelDirectories` service gating, and Host route 8-second timeout/cache;<br>4. Wheel scrolling became eased at half speed with group-top detents, sticky labels aligned with the first model, and group labels switched to weight 600;<br>5. Fixed warm catalog-refresh loader flicker (only cold loads with no groups show the loader), and search now requires contiguous ordinary-word matches while consonant-only abbreviations may still match across words;<br>6. Declared and rendered the DSH 0.4 `conversation.input.model.teamIcon` child slot for the Agent Teams indicator using the `agentTeam` projection;<br>7. Split `client.js` into 21 ordered slices, extracted the shared stored-list parser, and deduplicated storage/listener/pane-key handling;<br>8. Moved Remember thinking levels to Session preferences (`settings.general.group.display.item`, order 32) and declared the settings-general client dependency;<br>9. General maintenance: npm publish manifest preparation, DSH 0.4.0 compatibility metadata, unified icons, MIT footer, and audit cleanup. |
| `dsh-selection-tools` | 0.5.51 | 0.5.25 → **0.5.51** | 1. Translation routing: added MyMemory as the first automatic provider (keyless, 500-character chunks, fallback to Bing/Google on failure or exhausted quota), a 32-second total timeout, 10-second per-provider attempts, and skipping a stalled provider to reach Google;<br>2. Target language can be changed while translation runs (restarting machine translation); the AI translation header and settings model button show provider plus model display name; added translation spinners, MyMemory source labels, and persistence of a manually selected MyMemory engine;<br>3. Interaction fixes: clicking the ghost-comment row × re-renders immediately, failed removals no longer suppress the id, comment blocks end with three newlines to avoid merging, and file-link text, mixed link/prose selections, and right-sidebar Markdown preview translation are supported while yielding to the host bar;<br>4. Cleanup: deduplicated request parsing, timeout wrappers, AI result mapping, and UI helpers; removed stale route auth, the `connection` inject dependency, and old `viaBing`/`viaGoogle` copy; pinned provider group headings while scrolling the model picker;<br>5. Reworked docs and plugin descriptions with file-preview translation, link selections, verification status, and module layout;<br>6. GPL-3.0 dictionary license compliance: shipped the full GPL-3.0 text, changed the package license to `MIT AND GPL-3.0-only`, updated `THIRD-PARTY-NOTICES.md`, and marked only `client.dictionary.js` as GPL-3.0-only;<br>7. The Settings page ⓘ buttons now use the shipped Information button: ghost 20px buttons with the 11px host info glyph and portalled tooltip bubbles (300ms hover, click to pin, Escape/Tab/outside click to close);<br>8. Replaced the Settings-page selects (quote mode, accent, engine, target language) and the result card's target-language select with the shipped preference-row dropdown (Menu with selected check and keyboard navigation);<br>9. General maintenance: npm publish manifest preparation, DSH 0.4.0 compatibility metadata, unified icons, MIT footer, and audit cleanup. |
| `dsh-style-switcher` | 1.19.7 | 1.9.7 → **1.19.7** | 1. Replaced the Terminal look with IBM (Carbon palette, IBM Plex fonts, Fluent-style settings panel, text-safe status colors), with old `terminal` picks falling back to the default;<br>2. Neon look glow drift and randomized paths, readable light palette and inline-code chips, plus fixes for the send flash and thinking-title black band/glass strip/overlap;<br>3. Font picker UI: one picker per slot, measured ligature support, system-font route and sub-path mount fixes, font-chain display, and terminal preview using the terminal font;<br>4. Decoupled custom fonts from DSH font settings (interface/body/headings/code slots CSS-only, terminal still controlled in Settings), and made custom fonts prepend rather than replace;<br>5. Split the heading font into body headings and conversation session title, added session-title weight control with live preview, and migrated old v5 heading picks;<br>6. Switched looks to per-slot font stacks and CDN-loaded fonts (Sarasa Mono SC for Chinese monospace, Noto Serif/Source Serif 500/600, etc.), replaced/removed TeX Gyre Heros, Nimbus Sans L, DM Sans and others, and organized font/artwork assets into `fonts/` and `artwork/`;<br>7. Style-card previews and split-picker dots derive from the effective token map; corrected Claude/ZCode dark surfaces and quote colors (Claude preview sidebar `#1c1c1b` only while open, ZCode conversation `#1b1b1b`), and refreshed the DSH 0.4 host token snapshot;<br>8. Gave the IBM look real IBM Plex Sans 700 (Markdown h1-h3), softened its light palette/hairlines, and kept Noto Sans SC as the Chinese fallback;<br>9. The settings ⓘ button now uses the shipped Information button: a ghost 20px button with the 11px host info glyph and a portalled tooltip bubble (300ms hover, click to pin, Escape/Tab/outside click to close);<br>10. Replaced the font-weight selects with the shipped preference-row dropdown (Menu with selected check and keyboard navigation);<br>11. General maintenance: npm publish manifest preparation, DSH 0.4.0 compatibility metadata, unified icons, MIT footer, and audit cleanup. |
| `dsh-summary-command` | 2.1.9 | 2.1.4 → **2.1.9** | 1. Shared the `/summary` token matcher and precompiled the command regex;<br>2. Removed the redundant `services.locale` cache field and merged unavailable/error return paths;<br>3. Replaced the `/summary` menu icon with a local inline `SummaryGlyph` SVG, dropping the runtime import of the official primitives package;<br>4. Added token-matching and install/uninstall/detail docs, and aligned the `engines.dsh` floor to `>=0.3.0-rc.1`;<br>5. General maintenance: npm publish manifest preparation, DSH 0.4.0 compatibility metadata, unified icons, MIT footer, and audit cleanup. |

- The four plugins with a settings help marker (`dsh-large-text-paste` 0.4.14,
  `dsh-collapse-long-user-messages` 0.1.20, `dsh-selection-tools` 0.5.51,
  `dsh-style-switcher` 1.19.7) now render the shipped Information button: a
  20px ghost button with the 11px host info glyph, wrapped in a portalled
  tooltip that opens after a 300ms hover or on keyboard focus, pins on click,
  and closes on Escape, Tab, or an outside press.
- Plugin settings in General are regrouped by function: `dsh-large-text-paste`
  0.4.14 puts Large paste and Large-text threshold under Interaction &
  shortcuts and Keep unsent attachments under Session preferences;
  `dsh-collapse-long-user-messages` 0.1.20, `dsh-model-favorites` 2.4.20 and
  `dsh-markdown-table-to-clipboard` 0.6.1 put their rows under Session
  preferences; `dsh-composer-draft-refine` 0.5.4 puts Draft refinement style
  under Interaction & shortcuts.
- Native `<select>` controls in `dsh-large-text-paste` 0.4.14,
  `dsh-collapse-long-user-messages` 0.1.20, `dsh-composer-draft-refine` 0.5.4,
  `dsh-selection-tools` 0.5.51 (settings and result card) and
  `dsh-style-switcher` 1.19.7 (font weights) are replaced by the shipped
  preference-row dropdown (selector pill + portalled Menu with a check on the
  selected row and keyboard navigation).
- `dsh-ai-rename` 0.2.14 generates titles from the just-sent user message
  before the reply finishes: a trailing turn with user or assistant text is
  available without waiting for `turn/end`, so the menu action is no longer
  disabled while the model is still streaming.
- `dsh-style-switcher` 1.19.5 gives the IBM look a real IBM Plex Sans 700 face
  for Markdown h1–h3 and softens the light palette: the conversation canvas
  sits just below the white sidebar at `#fafafa`, layers 2/3 drop to
  `#f4f4f4`/`#ebebeb`, and the light mode's hairlines and selected-appearance
  outline are gentler.
- `dsh-markdown-table-to-clipboard` 0.6.0 adds a
  `markdown-table-linebreaks` component that renders literal `<br>`, `<br/>`,
  and `<br />` tags inside Markdown table cells in assistant replies and the
  right-sidebar Markdown preview as line breaks. It skips inline code,
  preformatted text, buttons, and the plugin's own toolbar; restores the
  rewritten text exactly on cleanup; copies table cells back as `<br>`; and splits table
  PNG and copied-answer image output at the breaks. The bundle now declares
  four component rows.
- All twelve bundles bump a patch version for the DSH 0.4.0 compatibility
  metadata update: `engines.dsh` moves to the top level of each manifest (it
  was nested under `dsh.engines`, which DSH ignores) and now declares
  `>=0.4.0-rc.1`, which DSH 0.4.0-rc.1 checks when installing or activating a
  plugin. No runtime code changed; the plugin READMEs gain a
  `DSH compatible | 0.4.0-rc.1` badge and now state the `>=0.4.0-rc.1` DSH
  requirement.
- `dsh-git-operations` 2.9.6 accepts compact `git tag -n<number> <pattern>`
  queries and inline `--contains=`, `--no-contains=`, `--merged=` and
  `--no-merged=` filters in the read-only `queries` whitelist; malformed
  `-n...` forms and mutating tag options remain rejected.
- `dsh-git-operations` 2.9.5 stops treating one-sided refspecs after the
  repository as local paths for `push`, `fetch`, `pull`, and `ls-remote`. A
  non-destructive push carrying `refs/tags/...` or `refs/heads/...` now
  retries once through a usable proxy after a transient network failure and
  reports the normal retry markers and detected-proxy hint; local-path
  repositories keep their local-transport classification.
- `dsh-model-favorites` 2.4.17 moves catalog model badges out of the composer
  trigger: the input-box button now shows only the provider, model name and
  thinking level, while menu rows keep provider badges such as OpenCode Go's
  quota multiplier and `Free` after the model name.
- `dsh-model-favorites` 2.4.16 restores provider model badges in the picker:
  when `conversation.input.model.label` has no contribution, its fallback now
  renders the catalog's `model.badge` (localized text and shipped Tag tone)
  beside the model name — before the name in the trigger and after it in menu
  rows. OpenCode Go publishes its quota multiplier and `Free` as `model.badge`
  since 0.7, so those marks are visible again without any quota computation in
  the picker.
- `dsh-markdown-table-to-clipboard` 0.5.7 shows a spinner while the copy
  buttons work, adds an output-speed row (`45 tok/s`) to the answer timing
  dialog when every model step reports output tokens, and keeps inline code
  pills and file-link buttons auto-sized in the copied answer image so long
  names and links no longer wrap out of their boxes.
- `dsh-composer-draft-refine` 0.5.2 shortens the plugin-page description to
  one sentence and clarifies that clicking only changes the text in the
  input box and does not send the message for the user; the detailed README
  and DETAIL notes are unchanged.
- `dsh-composer-draft-refine` 0.5.0 makes tool context point at the right
  operation: the tool/command summary is chosen from the most recent eight
  turns by matching the draft's paths, identifiers, numbers and phrases
  (newest tool-bearing turn on a tie or no match), and each tool group
  gains one redacted `command:`/`path:` line from the call arguments.
  The 1,200-character summary cap and the 6,000-character text budget are
  unchanged.
- `dsh-composer-draft-refine` 0.4.0 reads images during refinement:
  image attachments on the current draft are read through the conversation
  service, recent human-message images ride along, at most 2 images are
  attached per request (draft images first), and they are separate content
  blocks outside the 6,000-character text budget. Images are attached only
  when the resolved model route declares the `image` input modality. The
  context-trim toast is removed, and status hints now state what was left
  unchanged and what to do next.
- `dsh-composer-draft-refine` 0.3.0 adds a **Settings → General → Draft
  refinement style** choice with two rewrite styles: **Conservative
  polish** (default, previous behaviour) and **Expand requirements**
  (fills in task-relevant scope, execution requirements and expected
  output without inventing an unstated tech stack). The style travels
  with each request, missing or unknown values fall back to polish, the
  composer gains no extra control, and the button tooltip names the
  current style.
- `dsh-composer-draft-refine` 0.2.4 moves its transient status and error
  hints out of the composer toolbar into a separate body-level fixed popup
  anchored just above the refine button, so the feedback appears where the
  user clicked and the input controls keep their width; the trimmed-context
  notice uses the same popup. The popup wears the host menu's frosted
  material at reduced opacity (about 37% dark / 41% light) with a lighter
  14px blur and hairline border, so the draft underneath visibly shows
  through, and dismisses itself after 3 seconds.
- `dsh-composer-draft-refine` 0.2.0 keeps rewrites anchored to the draft and
  recent conversation: the zh/en system prompts forbid expanding scope by
  "best practice" (no new tech stack, framework, non-functional requirement,
  test type or coverage) and carry positive/negative examples. The model
  route now comes only from `assistant/message` and `request/header`, and
  the lowest advertised reasoning effort is passed explicitly only when the
  route advertises one (otherwise omitted so the adapter default applies).
  Session folding keeps the current turn plus completed turns (only
  `turn/end` with `reason.kind === 'completed'` archives), reads only text
  blocks from final assistant messages while skipping shadow replacements,
  allocates a 6,000-character budget newest-to-oldest with deterministic
  clue-aware excerpts, and adds a separate capped redacted summary of the
  most recent turn's tool/command output. Success reports `contextUsed`,
  `contextTruncated` and `contextError`; a non-`NOT_FOUND` read failure
  returns a retryable `context-error` with a matching zh/en status hint,
  and trimmed context shows a transient status note.
- `dsh-files-show-hidden` 0.2.0 adds a "Collapse all folders" button matching
  OpenChamber's single collapse-all file-tree action (there is no expand-all):
  it sits in the files page header after the hidden-files eye and is portaled
  into the file tree's search bar beside file previews. It collapses every
  expanded directory last-in-document-order-first so reopening an ancestor
  does not restore its descendants expanded.
- `dsh-git-operations` 2.6.0 adds Windows sandbox access provisioning
  (`workspaceProvisioning`, default `"auto"`): before confined Git commands it
  checks effective `WRITE_DAC`/`WRITE_OWNER` on the workspace root and grants
  the current user FullControl there when only those rights block DSH's
  workspace grant; for linked worktrees it extends the workspace capability
  ACE, ambient-delete deny, and Low label to the external Git directories and
  their existing non-object children (DSH #9559). The bundled repair engine and
  skill now check directory write rights too through the shared PowerShell
  helper, and the sandbox-path hint names linked-worktree Git directories and
  the effective-rights precondition. The tool schema also supports one-shot
  `sandbox_permissions` + `justification` escalation through Host approval.
- `dsh-git-operations` 2.7.0 fixes network-timeout and chain tail push failure
  reporting: timed-out network commands (non-local `NETWORK_COMMANDS`) now get
  the proxy hint with its resolved source even without a retry, while local
  command timeouts never do; `ls-remote` / `fetch` retry notes follow the final
  result state rather than output text; `TLS connect error`, `unexpected eof
  while reading`, and `curl 35` / `curl 56` are transient network signatures
  while certificate verification errors are excluded and not retried; a chain
  tail `push` that fails or times out counts as failed and explains that local
  steps already took effect, remote state is unconfirmed, and remote refs
  should be checked read-only before retrying, while a push that never started
  leaves the remote unchanged.
- `dsh-git-operations` 2.8.0 retries a standalone or chain trailing `push`
  once through a usable proxy after a transient network failure: an explicit
  proxy in `args` (or the new per-call chain `pushProxy`) is reused once,
  otherwise `fallbackProxy` / `DSH_GIT_FALLBACK_PROXY` or the system proxy
  (environment variables, Windows WinINet) is used; `systemProxy: false` skips
  system discovery, and failed probes are no longer cached. Without a usable
  proxy the first error is returned and the hint explains no retry; local steps
  are never re-run and credentials stay scoped to the push. Retried pushes emit
  a stable `[push-retry: …]` line naming the proxy source and outcome (with
  `[first-push-attempt: …]` preserving the first error when the retry still
  fails), the network hint no longer asks for a manual `-c http.proxy=...`
  prefix, and the bundled usage report adds standalone push proxy-prefix share,
  chain trailing push counts, and auto-retry counts and success rate.
- `dsh-git-operations` 2.9.0 stops auto-retrying destructive pushes: a
  standalone or chain trailing `push` with `--force`/`-f`, any `--force-*`
  option, `--delete`/`-d`, `--mirror`, `--prune`, or a `+`/`:` refspec is never
  retried and does not probe a proxy, emitting `[push-retry-skipped: …]`
  instead; value-taking options (`-o`, `--push-option`, `--repo`,
  `--receive-pack`, `--exec`) are skipped and `--dry-run`/`-n` keeps the normal
  retry. Retry output is ordered by attempt (`[push-attempt 1]`,
  `[push-attempt 2: retried via …]`), and the bundled usage report now opens
  its compaction section with the currently effective `compactOutput` value,
  source, and effect (with `--profile` and `--compact-output` overrides), fixes
  the compactable-call scope to successful `args`/`queries` calls containing
  `status`/`log`/`diff`/`show`, and reports estimated token savings with spill
  coverage.
- `dsh-git-operations` 2.9.1 corrects bundled skill guidance only:
  `windows-workspace-write-repair` uses `node` or DSH's bundled Node.js path
  from `load_workspace_dependencies`, names the one-shot `pwsh`
  `sandbox_permissions` approval parameters, and states its failure/exit-code
  behavior accurately; `git-usage-report` describes Node exit code 4 and the
  attempt-marker-independent `[push-retry:` retry counts accurately. No tool
  runtime behavior changed. README current-version lines are synced to 2.9.1.
- `dsh-git-operations` 2.9.2 moves the usage report's `Output compaction`
  section back after `Push proxy retries` and tells the model to lead with
  call volume, dominant modes, and the largest error class instead of the
  compaction summary. It also fixes spill token-savings estimation under
  DSH's per-session shell temp: the analyzer now accepts regular
  `dsh-git-compact-*.txt` files inside the user's real system temp directory
  as well as the shell temp root, verified with realpath containment. README
  current-version lines are synced to 2.9.2.
- `dsh-git-operations` 2.9.3 shrinks the model-facing prompt with no runtime
  behavior change: the standalone `tool:git` system-prompt section becomes the
  tool's `guidance` (rendered only while the tool is available), the tool and
  parameter descriptions state each rule once, and the two bundled skill
  descriptions fit DSH's 500-character skill-catalog cap. Under DSH's
  heuristic, the fixed prompt cost drops from about 1,993 to 1,398 tokens on
  Windows. README current-version lines are synced to 2.9.3.
- `dsh-git-operations` 2.9.4 stops failure hints from classifying successful
  command output: text-based diagnostics (workspace-label hint,
  sandbox/403/auth/non-HTTPS hints, credential hints, and network-failure
  text) now require a failed result, so error-shaped text in `git diff` /
  `log` / `show` / `blame` output no longer appends `[hint: ...]`.
  Retry-success, push-retry, and partial-push notes remain on successful runs;
  real failures keep their hints. README current-version lines are synced to
  2.9.4.
- `dsh-markdown-table-to-clipboard` 0.5.6 fixes the answer-duration dialog
  never showing first-token wait and generation time: the Chat snapshot drops
  the live first-token timestamp once a Step settles, so the footer now folds
  the durable `assistant/attempt` / `assistant/message` compact streams from
  the Session event window (the shipped statistics view's source) and falls
  back to the snapshot timing when unavailable. The two indented sub-rows
  under model time now appear whenever every model Step of the turn carries
  stream timing.
- `dsh-selection-tools` 0.5.31 fixes staged quote comments running together in
  the sent message: each serialized comment block now ends with three
  newlines instead of two, because DSH's transcript quote rule renders a
  two-newline run beside a quote as an inline space and each further newline
  as a line break, so the next comment starts on its own line.
- `dsh-selection-tools` 0.5.32 shows the Comment and Translate actions for text
  selected inside local file links in assistant messages. DSH renders those
  links as `<button>` and its text-selection projection skips BUTTON unless
  its parent is CODE, so the host never opens its own interaction; the plugin
  now detects such selections inside its session's chat transcript, reuses the
  same action bar in a body portal, and leaves plain anchors to the host.
- `dsh-selection-tools` 0.5.33 adds the Translate action beside Comment for
  text selected in the right-side Markdown file preview. It opens the shared
  word or sentence card with the selection rectangle, respects the Translate
  setting, and follows the existing preview dismissal rules.
- `dsh-selection-tools` 0.5.34 refreshes its user documentation and metadata:
  the README and bilingual detail docs now cover file-preview translation,
  link-text selections, current verification status and module layout, while
  the package and locale descriptions were sharpened; no runtime behavior
  changed.
- `dsh-selection-tools` 0.5.35 restructures the README and bilingual detail
  docs into a standard guide with dedicated sections for the selection bar,
  quote comments, Markdown file preview, translation, AI translation, queue
  steering, settings and limitations; no runtime behavior changed.
- `dsh-selection-tools` 0.5.36 completes third-party license compliance for the
  bundled dictionary: ships the full GPL-3.0 license text as
  `LICENSE-GPL-3.0.txt`, marks the package license as
  `MIT AND GPL-3.0-only`, rewrites `THIRD-PARTY-NOTICES.md` to name the actually
  distributed `client.dictionary.js` (the `data/*.json` intermediates are
  git-ignored and not shipped) and includes upstream MIT notices and license
  text; no runtime behavior changed.
- `dsh-selection-tools` 0.5.37 tightens the license wording in README,
  bilingual detail docs and `THIRD-PARTY-NOTICES.md` so the per-file split is
  unambiguous: the generated dictionary file `client.dictionary.js` alone is
  GPL-3.0-only, while the rest of the plugin remains MIT-licensed; no runtime
  behavior changed.
- `dsh-selection-tools` 0.5.38 fixes the selection action bar for mixed
  selections that span link text and surrounding prose in assistant messages:
  the plugin now recognises selections touching host-skipped link buttons, uses
  the complete browser selection text for Comment and Translate, and yields
  while the host selection bar is active.
- `dsh-selection-tools` 0.5.40 splits the license section in README and both
  detail docs into two paragraphs (MIT code vs GPL-3.0-only dictionary file) and
  names `client.dictionary.js` explicitly instead of referring back to "that
  file"; no runtime behavior changed.
- `dsh-selection-tools` 0.5.41 shows the model's display name in the AI
  translation result header instead of the raw `provider/model` id, and keeps
  the id in the hover tooltip. A provider can rename a model while its id stays
  the same (for example `dsh-opencode-go/hy4-flash` is now "Hy4.1 flash"), so
  the header could name a model the settings picker no longer shows; the
  fallback stays the raw id when the provider returns no name.
- `dsh-selection-tools` 0.5.42 fixes the machine-translation card staying on
  "Translating 1/1" indefinitely: every request now has a hard 18-second
  deadline and the built-in translator attempt is bounded at 10 seconds before
  falling back to the anonymous endpoints, so a stalled service or endpoint
  ends in a visible error. The AI translation header and the settings model
  button show the provider plus the model display name again, and the model
  picker keeps provider group headings pinned while scrolling.
- `dsh-selection-tools` 0.5.43 makes the automatic machine-translation fallback
  reach Google when Bing stalls: every provider attempt (built-in service or
  direct endpoint) is bounded at five seconds, the whole request at 20 seconds,
  and a timeout or transport failure in the built-in service skips the same
  provider's direct endpoint and moves to the next provider. The final error
  no longer reports "service not mounted" when a direct endpoint actually timed
  out.
- `dsh-selection-tools` 0.5.44 raises those per-attempt deadlines to 10 seconds
  and the whole-request deadline to 22 seconds, so a slow proxy or node still
  has a full attempt for Bing and for Google instead of being cut off after
  five seconds.
- `dsh-selection-tools` 0.5.45 keeps the translation card's target-language
  selector editable while machine translation is running. Changing it restarts
  machine translation, and AI translation can use the newly selected target
  without waiting for a stalled endpoint to time out.
- `dsh-selection-tools` 0.5.46 adds MyMemory as the first automatic
  machine-translation provider: it is keyless and reachable directly from
  mainland China in testing, splits requests into 500-character pieces, treats
  a non-200 `responseStatus` or exhausted quota as a failure, and falls back to
  Bing and Google afterwards. The engine setting offers MyMemory explicitly,
  and the whole request deadline rises to 32 seconds so all three providers get
  an attempt.
- `dsh-selection-tools` 0.5.47 labels a MyMemory result with a full source
  sentence ("Translation by MyMemory (free public translation API)") instead
  of the bare vendor name, shows the existing spinner beside "Translating i/n"
  while machine translation runs, and keeps an explicitly selected MyMemory
  engine after the settings reload instead of resetting it to Auto.
- `dsh-collapse-long-user-messages` 0.1.17 folds `/goal` command bubbles in the
  Chat flow, both in an ordinary conversation and while a goal is active and
  its continuation rounds are running. A dedicated DOM path reaches the
  Goal-owned `command-input` view, which has neither the user chain seat nor
  `data-message-bubble`, and clamps the shared `conversation.user.text` span.
- All twelve plugins unify their icon visual language to the DSH plugin icon
  style: bundle icons use a 36×36 viewBox, transparent background, one linear
  gradient `#67C7FE → #4A65E8`, and 2.5px strokes; inline component glyphs use
  a 16×16 viewBox, `currentColor`, and 1.5px strokes. `dsh-git-operations` and
  `@sogeisetsu/dsh-mermaid` now declare the `icon` field in `package.json`;
  `dsh-collapse-long-user-messages` and `hide-feedback` were redrawn for
  clearer semantics. No runtime behavior changed.
- All twelve plugins bump a patch version to ship the new README MIT license
  footer linking to the repository `LICENSE`; no runtime behavior changed.
- `dsh-style-switcher` 1.15.0 splits the title font into two independent
  settings — body headings and the conversation session title — and adds a
  weight selector for the session title that updates its live preview and
  overrides the host's current-crumb weight. Existing v5 heading picks migrate
  into the new session-title slot so saved appearances stay unchanged.
- `dsh-style-switcher` 1.18.2 moves every look to per-slot font stacks with
  generic fallbacks (GitHub, Claude and ZCode give the session title its own
  serif stack), switches all Chinese monospace slots to Sarasa Mono SC, loads
  unbundled open-source families and the missing 600 faces of Noto Sans SC and
  Noto Serif SC from public CDNs, exposes the remote families in the custom
  font picker with ligature verdicts (Sarasa Mono SC capable, PlemoCJK Term SC
  not), gives Claude's code stack PlemoCJK Term SC, and keeps ZCode's Chinese
  session title on Noto Serif SC.
- `dsh-style-switcher` 1.18.3 replaces every TeX Gyre Heros reference with
  Nimbus Sans L, including the GitHub, VS Code and ZCode stacks, the remote
  font face declaration and the custom font picker entry.
- `dsh-style-switcher` 1.18.4 removes Nimbus Sans L entirely: the GitHub,
  VS Code and ZCode text stacks now start with Noto Sans SC, and the remote
  font faces, picker entry and documentation references are removed.
- `dsh-style-switcher` 1.18.5 prepends a custom font to the slot's active
  look-or-host chain instead of replacing it with a built-in fallback stack, so
  the original style fonts remain behind the custom pick as fallbacks.
- `dsh-style-switcher` 1.19.0 adds the missing 500 faces for Noto Serif SC and
  Source Serif 4, replaces DM Sans with Inter in the Claude look, and removes
  fonts that no look used and no longer serve a purpose: bundled Lexend,
  Atkinson Hyperlegible and Source Code Pro, plus CDN-loaded DM Sans and
  WenQuanYi Micro Hei.
- `dsh-style-switcher` 1.19.2 derives style-card previews and split-picker dots
  from the effective token map instead of a separate preview palette, so the
  gallery matches the applied look. Claude dark binds the right-side preview
  sidebar to its `#1c1c1b` conversation canvas only while the sidebar is open,
  without painting or lightening the collapsed shell, left sidebar or app
  chrome; ZCode dark lifts only the conversation to `#1b1b1c`,
  and ZCode quote excerpts use `#075985` / `#80beff` so they stand apart from
  body text in both schemes.
- `dsh-style-switcher` 1.14.3 organizes its bundled fonts into `fonts/`
  (`.woff2`) and its artwork into `artwork/` (`.svg`) alongside the existing
  `licenses/`, and updates the Host asset route, stylesheet URLs, and docs to
  match; bundled asset contents are unchanged.
- `dsh-markdown-table-to-clipboard` 0.2.0 also decorates Markdown tables in
  the right-sidebar file preview: the same two toolbar buttons copy the table
  as Markdown text or a PNG image there, using the preview's rendered layout
  and effective background. Assistant-reply tables are unchanged.
- `dsh-markdown-table-to-clipboard` 0.3.0 adds an answer footer action through
  the Chat `conversation.chat.assistant-actions` slot: every completed answer
  shows its duration in OpenChamber's format and gains a picture button that
  copies the whole closing answer as a PNG image (computed styles, embedded
  fonts/images, tables, code and math included; reasoning, tool calls and
  plugin toolbars excluded).
- `dsh-markdown-table-to-clipboard` 0.4.0 adds the `hide-message-feedback`
  component and a General settings toggle to hide the like/dislike buttons
  under assistant answers (off by default, saved in `localStorage`). It also
  fixes "Copy answer as image", which failed after a moment because the SVG
  raster was loaded from a blob URL that tainted the export canvas in the
  Desktop custom-scheme origin; it now loads from a base64 data URL.
- `dsh-markdown-table-to-clipboard` 0.5.0 splits the bundle into three
  components with their own display titles, descriptions, and icons
  (`markdown-table-to-clipboard`, `answer-footer`, `hide-message-feedback`).
  The answer duration now matches the shipped Chat turn header to the second
  (floored whole seconds, locale units, one-second minimum, hidden for
  stopped/failed turns) and opens a clickable breakdown with model, first
  token, generation, tool, and other time.
- `dsh-markdown-table-to-clipboard` 0.1.3 adds a second toolbar button that
  copies the table as a PNG image. The image is painted on a 2x canvas from
  the rendered cells using the active theme's effective background, fonts,
  colours, borders and column widths, preserving inline code pills, link
  styling and text wrapping; the clipboard write starts synchronously through
  a promise-valued `ClipboardItem`. The Markdown copy button is unchanged.
- `dsh-composer-draft-refine` 0.1.3 rewords the undo rule in plain language.
- `dsh-collapse-long-user-messages` 0.1.14 stops measuring its own positioned
  ellipsis as body text, which had pushed the ellipsis further right on every
  re-sync. Translator lookup and DOM scan bookkeeping are also deduplicated.
- `dsh-ai-rename` 0.2.10 fixes titles wrapped in a fenced block: the
  opening fence line is skipped instead of being stripped as the title. The
  locale dictionary registration now lives in `ctx.effect` so disabling or
  upgrading cleans it up, and outcome/mark/menu helpers are deduplicated.
- `dsh-files-show-hidden` 0.1.7 re-arms its alive ref when React replays the
  effect (StrictMode) and shares the eye outline between its two icons.
- `dsh-git-operations` 2.5.1 exports localized display metadata
  (`locale/*.json`) for its bundled `git-usage-report-skill` and
  `workspace-repair-skill` rows and ships the nested locale files, so Plugin
  Manager shows a title and description for every component.
- `dsh-git-operations` 2.5.0 raises the default `chainMax` from 4 to 8 so one
  `chain` can hold up to 8 dependent local write steps (an optional final
  `push` still counts toward the limit); `batchMax` remains 4 and both stay
  configurable 1–8.
- `dsh-git-operations` 2.4.0 now emits English-only model-facing failure hints,
  sandbox/batch/compaction markers, and workspace-label notes, shortens those
  hints to a diagnosis plus an action, and adds a one-chain release example to
  the routing prompt.
- `dsh-git-operations` 2.3.1 splits the 2,715-line `index.js` into a thin
  entry and 17 responsibility-scoped modules under `lib/`, without changing
  tool behaviour; the bundled usage analyzer now imports the compaction marker
  from its module, and a blocked/missing `reg` during Windows proxy discovery
  reads as "no system proxy" instead of failing the Git call.
- `dsh-model-favorites` 2.4.14 splits the 3,275-line hand-written `client.js`
  into 21 ordered slices under `src/` and generates the single runtime bundle
  with `scripts/build-client.mjs` (PARTS assertion and `--check`), with no
  behaviour change.
- `dsh-markdown-table-to-clipboard` 0.5.1 splits its 2,137-line `client.js`
  into 10 ordered slices under `src/` and generates the bundle with
  `scripts/build-client.mjs` (`--check` included); the pure serializer markers
  stay in `src/serializer.js`.
- `dsh-markdown-table-to-clipboard` 0.5.2 fixes the answer-duration breakdown:
  unrecorded or partial timing rows are omitted instead of showing
  "Not recorded" / "未记录", and whole-second display values are allocated
  from the total's floored seconds (largest fractional remainders first) so
  the top-level rows add up to the total and first-token wait + generation
  equal model time.
- `dsh-markdown-table-to-clipboard` 0.5.3 gives the answer-duration pill a clock
  icon and a visible "用时" / "Duration" label before the value, matching the
  turn-usage pill's icon-and-label layout; its breakdown dialog title uses the
  same clock icon. Narrow footers hide only the label so the time stays
  readable, and the hint and accessible name use the same label as the pill.
- `@sogeisetsu/dsh-mermaid` 1.0.6 splits `src/client-body.js` (1,387 lines)
  into 12 ordered slices under `src/`; `build.mjs` now concatenates `PARTS`,
  refuses unregistered source files, and supports `--check`; the vendored
  Mermaid distribution and runtime body are unchanged.
- `dsh-git-operations` 2.3.0 stops gating network/permission/partial-push hints
  to confined Windows sessions, resolves a proxy lazily from config, environment
  variables, or the Windows system proxy for accurate copyable hints and
  `ls-remote`/`fetch` retries in every mode, and labels the placeholder as an
  example when no proxy is found.
- `dsh-git-operations` 2.2.4 reorganizes and shortens the README: effects first,
  no duplicated call-mode/usage/limits sections, condensed allowlists, and the
  stale "never changes permissions" claim fixed.
- `dsh-git-operations` 2.2.3 rewrites the README opening around installed
  effects: Git under `workspace-write`, time/Token savings, and Windows
  write-label repair.
- `dsh-git-operations` 2.2.2 removes the hardcoded default proxy from network
  hints and README examples, using a generic placeholder instead.
- `dsh-git-operations` 2.2.1 renames the `git-usage-report` provider component
  from `dsh-git-operations/skill` to `dsh-git-operations/git-usage-report-skill`
  (keeping `./skill` as a compatibility export) and shortens the plugin detail
  descriptions to end with a README pointer.
- `dsh-git-operations` 2.2.0 adds the bundled
  `windows-workspace-write-repair` skill (independent row, broad metadata for
  any Windows `workspace-write` write denial) and plugin config
  `workspaceLabelRepair` (`detect` default, opt-in `auto` preflight repair,
  `off`) sharing `assets/repair-workspace-labels.mjs`.
- `dsh-git-operations` 2.1.2 applies independent-review fixes: skip compaction
  when the host already truncated stdout, count `---`/`+++` lines inside diff
  hunks correctly, fence chain trailing `push` paths and dangerous options,
  preserve local chain output when push fails to start, use private temp spill
  files with 24h pruning, and stop rejected calls from inflating usage-report
  adoption counts (with an analyzer fixture test).
- `dsh-git-operations` 2.1.1 fixes compaction collapsing extended `git log`
  output (`--stat`, `--numstat`, `--name-only`, `-p`, …) into one-line commit
  subjects: extended output is now kept as-is up to 60 lines and only
  line-capped beyond that, while ordinary medium `log` still compacts.
- `dsh-git-operations` 2.1.0 refreshes the bundled `git-usage-report` skill
  and analysis script for the new tool behavior: it documents and reports the
  optional trailing `chain` push, per-call `compact` usage and default-on
  output compaction, and adds a "chains ending in push" adoption row plus an
  "Output compaction" section.
- `dsh-git-operations` 2.0.0 adds a per-call `compact` boolean to the git tool
  (breaking under the frozen-schema policy) and enables output compaction by
  default: omitting `compact` uses plugin config `compactOutput` (default
  `true`), `compact: false` returns raw output, and `compact: true` forces
  compaction for `args` / `queries`; `chain` ignores it.
- `dsh-git-operations` 1.6.0 adds optional output compaction
  (`compactOutput: true`, default off) for `status` / `log` / `diff` / `show`,
  writing the uncompacted stdout/stderr to a temp spill file, and allows one
  final `push` link in a fail-fast `chain`; the push runs as a separate
  credentialed invocation only after every local link succeeds and counts
  toward `chainMax`.
- `dsh-git-operations` 1.5.1 closes batch-mode escapes: `cat-file --batch*`
  (including `--batch=<format>` and `--batch-command=<format>`), `blame
  --contents`, and `ls-files -X` / `--exclude-from` / `--exclude-per-directory`
  are rejected so batch queries cannot read files outside the workspace or
  object database. Outer cancellation now always reports `tool call aborted`
  even when it arrives before spawn, and duplicated PowerShell builders,
  request assembly and result rendering helpers are consolidated.
- `dsh-git-operations` 1.5.0 adds a Windows direct-argv fast path for single
  `args` calls (skipping the PowerShell wrapper while keeping the sandbox,
  timeout, output caps and per-call credential environment), narrows remote
  resolution and caches non-sensitive remote URLs for 60 seconds, adds optional
  `fallbackProxy` / `DSH_GIT_FALLBACK_PROXY` retry for transient `fetch` /
  `ls-remote` failures, expands read-only `queries`, allows safe `branch -d` in
  `chain`, and makes `batchMax` / `chainMax` configurable (default 4, 1–8).
  Credentials are still looked up per call and never cached; `push` and
  `clone` still never auto-retry.
- `dsh-style-switcher` 1.14.0 decouples custom fonts from DSH's own font
  settings: the interface, conversation body, headings and code slots are
  CSS-only, the terminal stays under Settings, the resolved chain is always
  printed, and Claude's dark conversation canvas is lifted to `#1c1c1b` while
  its sidebar keeps `#111111`. Bundled Inter gains 500/600 weights so the
  Claude fallback no longer relies on synthetic bold.
- `dsh-model-favorites` 2.4.5 fixes the audit findings: thinking chips appear
  on every hovered row (and on touch rows), keyboard focus enters small
  catalogs and the effort pane, IME composition and Home/End in the search
  field are respected, collapsed sections keep keyboard highlighting honest,
  thinking memory is written only after a successful selection (Default clears
  it, hidden `off` levels are not restored), partial provider failures are
  reported, `engines.dsh` moves to the top-level manifest, the `modelDirectories`
  service gates seat registration, seat conflicts degrade without a broken
  shadow, and the Host capability route has a timeout and per-instance cache.
  A 2.4.4 one-line follow-up fixed the same hovered-row thinking chip.
- `dsh-model-favorites` 2.4.6 makes wheel scrolling into a new group snap once
  to the group top, so the sticky band sits flush and the group's first model
  stays visible instead of being covered by the just-stuck header.
- `dsh-model-favorites` 2.4.7 waits for a wheel or touch gesture to settle
  before snapping to the top of the group it entered, so browser wheel
  animation and touch momentum can no longer carry the first model back under
  the sticky band; a deliberate scroll further into the group stays native.
- `dsh-model-favorites` 2.4.8 replaces the post-scroll snap with an eased
  wheel scroll and a detent at each group top: a downward wheel step that
  would cross the next group's top stops exactly there, so the sticky label
  and first model appear together without a backward jump; the following
  notch holds at the detent and one more scrolls into the group. Touch,
  keyboard and programmatic scrolling stay native.
- `dsh-model-favorites` 2.4.9 aims the wheel detent at the sticky band's own
  flow top rather than the group's border box, so the 1px group hairline no
  longer leaves a tiny strip above the label at the detent: the label is fully
  stuck as soon as the wheel stops there.
- `dsh-model-favorites` 2.4.10 halves wheel travel so one standard 100px wheel
  notch moves about 1.5 of the 34px model rows instead of nearly three, while
  the group-top detent still pauses about one notch so the first model is not
  easily covered by the sticky label.
- `dsh-model-favorites` 2.4.11 raises the group-label weight from 500 to 600:
  fonts without a Medium face previously fell back to regular 400, so group
  headings looked lighter under some visual styles than others. The 600 request
  uses a real bold face or browser-synthesized bold where none exists.
- `dsh-model-favorites` 2.4.12 fixes an idle-period flash during background
  model-catalog refreshes. DSH keeps its last good provider groups while the
  shared directory reports `loading`, but the picker replaced that usable list
  with a blocking loading panel and shrank before restoring it roughly 111ms
  later. Only a cold load with zero groups shows the loader now; retained rows
  and the trigger chevron stay in place during warm refreshes. Search also now
  requires ordinary words to match contiguous text, so `Fast` no longer finds
  `Flash Lite` through scattered letters; consonant-only abbreviations such as
  `dpsk` still find `DeepSeek`. Menu material and motion are unchanged.
- `@sogeisetsu/dsh-mermaid` 1.0.4 fixes preview updates and cleanup: a code
  block that stops being Mermaid now drops its old diagram, stale asynchronous
  renders can no longer replace a newer diagram or notice, detached Markdown
  previews release their observers and timers, and PNG export revokes its
  temporary blob URL after the fallback image loads or fails. Shared SVG size
  logic is consolidated.
- `@sogeisetsu/dsh-mermaid` 1.0.3 renames the package: the unscoped
  `dsh-mermaid` name is already published on npm by another author, so it
  cannot be published from this repository. Existing installs keep working
  from their tarball; a fresh install uses the scoped name.
- `dsh-selection-tools` 0.5.28 fixes ghost comment dismissal and failed
  removals: clicking the ghost row's × now re-renders immediately, and a
  failed remove no longer leaves the id suppressed. Shared request parsing,
  timeout wrappers, AI result mapping and UI helpers are deduplicated.
- `dsh-selection-tools` 0.5.27 rewrites its plugin description and user docs so
  quoted comments carry the same weight as word lookup and translation, and
  states the staging, restore, file-comment, queue-steer, AI-thinking and
  fallback behaviour in plain language.
- `dsh-style-switcher` 1.10.2 replaces the Terminal look with an IBM one —
  IBM's Carbon Design System palette (`#0f62fe` interactive blue on the
  ten-step grey ladder, square corners) drawn with the IBM Plex families this
  bundle already ships, now carrying the real 500 and 600 weights so headings
  are not synthesised. A stored `terminal` selection falls back to the default
  look. The settings panel is redesigned in a Fluent idiom (layer depth on
  hover, an acrylic menu material, one 150 ms motion that respects
  `prefers-reduced-motion`), with every radius still taken from the active
  look's own scale. The font section no longer advertises a per-slot CJK
  companion picker that was removed in 1.4: the hint, the picker label and the
  clear-fonts explanation now describe the five slots as they are, and the
  three dead dictionary keys behind the old control are gone from all eight
  locales. The look's light-mode status colours use Carbon's text-safe steps
  (`#8e6a00` warning, `#198038` success) instead of the lighter support colours,
  which are built as backgrounds behind dark text and only reached 1.7:1 and
  3.4:1 as foregrounds on the page. The neon look's glow now drifts: two glow
  layers sized at 170% leave the top corners, converge just above the middle of
  the pane and settle there, so the lower half of the screen never moves (the
  lowest glow centre reaches 50% of the pane height). One 36 s cycle: a 12.6 s
  inbound leg at roughly 33 px/s, a settle from 35% to 60% that keeps drifting
  about 4 px/s — a hold rather than a freeze, because dead-frozen gradients read
  as a stalled animation and each 48rem ellipse keeps fading well below where
  the movement ended — then a slower return. The path is freshly randomised on
  every page load by `src/neon-path.js` (seeded PRNG, smooth Hermite sampling
  through random waypoints clamped above the middle); the stylesheet's fixed
  keyframes are the fallback. Every position stays inside the range that cannot
  expose a seam. Earlier cuts were reported and fixed: the first moved at 0.3 px
  a second (a static image) and was gated on `prefers-reduced-motion`, which a
  machine with Windows animations off reports as `reduce`; the second moved but
  only along the two top edges, because a `background-position` percentage can
  only push an oversized layer further out, so corner-anchored glows could never
  reach the middle. Neon's light mode moves off cyan (`#22e0ff` measured 1.44:1
  on its own pale canvas) to violet `#6c2bff` and fuchsia `#a21caf`; the dark
  scheme keeps its cyan/magenta alphas untouched. Inline code under neon is now
  a tinted chip with an accent border (`#cfbcff` light, `#1f4a61` dark).
  Two host-neutral leaks are fixed: the decorative rules excluded only
  `[data-phase="plain"]`, but DSH's composer carries `data-phase` too and leaves
  `plain` for the length of a send, so the Send click briefly painted the whole
  wash onto the input box — every decorative rule now also excludes
  `[contenteditable]` (and so does the custom font scope). The black band behind
  the thinking title was the host's sticky `[data-disclosure-header]`, painted
  opaque `var(--dsw-alias-bg-base)` over the lit canvas; making it transparent
  alone let the scrolled thought text show through it; it now becomes a glass
  strip instead — a 58% tint of bg-base plus a 14px backdrop blur, sticky as the
  host makes it, so the wash shows through and the text behind it is blurred.
- Every bundle also takes the 2026-12-14 audit fixes: documentation that had
  drifted from the shipped behaviour is corrected (retry conditions, seat
  counts, route and setting lists, verification records), missing install
  sections are added, small dead-code and duplication cleanups land where
  tests or guards cover them, and the remaining `engines.dsh` floors move to
  `>=0.3.0-rc.1`.

## v0.7.2 — 2026-12-14

Two bundles join the set — the Markdown table copy button and the composer
draft refine button. The collapse plugin gains question-reply folding and a
steering toggle placement fix; `dsh-git-operations` and `dsh-mermaid` are
manifest-only engine declarations. Thirteen assets: one tarball per bundle
plus `dsh-skills-0.7.2.tar.gz`.

| Bundle | Version | Change | Overall update content |
| --- | --- | --- | --- |
| `dsh-ai-rename` | 0.2.8 | — | No change. |
| `dsh-collapse-long-user-messages` | 0.1.12 | 0.1.10 → **0.1.12** | Folded the Question-answer bubble and placed steering controls above the clock/copy row. |
| `dsh-composer-draft-refine` | 0.1.1 | **added** | Added the composer sparkle button with draft rewrite, one-click undo, stale-draft discard and plain-text-only enforcement. |
| `dsh-files-show-hidden` | 0.1.5 | — | No change. |
| `dsh-git-operations` | 1.4.3 | 1.4.1 → **1.4.3** | Accepted `check-ignore` and `branch --all/--remotes` in read-only queries; declared `engines.dsh >=0.3.0-rc.1` in the manifest. |
| `dsh-large-text-paste` | 0.4.8 | — | No change. |
| `dsh-markdown-table-to-clipboard` | 0.1.1 | **added** | Added the assistant-reply Markdown table copy button (table-only Markdown copy). |
| `dsh-mermaid` | 1.0.1 | 1.0.0 → **1.0.1** | Declared `dsh.engines.dsh >=0.3.0-rc.1` in the manifest; no runtime change. |
| `dsh-model-favorites` | 2.4.2 | — | No change. |
| `dsh-selection-tools` | 0.5.25 | — | No change. |
| `dsh-style-switcher` | 1.9.7 | — | No change. |
| `dsh-summary-command` | 2.1.4 | — | No change. |

- `dsh-collapse-long-user-messages` 0.1.11 folds the bubble that echoes a
  Question answer. That view has no `data-message-bubble` and lists each question
  with its answer in a `<dl>`, so nothing in the existing paths matched it. The
  body is capped at the top of the first hidden line — measured from its
  text-node line boxes — and the plugin draws its own `…`, because the engine's
  clamp left that body at its natural height on the shipped card. 0.1.12 mounts
  the steering rows' control directly under the bubble, so it sits above the
  clock/copy row again instead of below it.
- `dsh-git-operations` 1.4.3 and `dsh-mermaid` 1.0.1 are manifest-only:
  `dsh.engines.dsh` is now declared, so a Host below `0.3.0-rc.1` is named in the
  manifest. DSH 0.3.0-rc.1 does not enforce that floor at install time; see the
  bundle changelog.
- `dsh-markdown-table-to-clipboard` 0.1.1 is new: a copy button on Markdown
  tables in assistant replies, copying only that table as Markdown (links
  preserved, alignment kept when the renderer marks it). The shipped Chat
  contracts have no table-level slot, so it decorates rendered tables through
  a DOM observer; reasoning and tool-result tables stay undecorated.
- `dsh-composer-draft-refine` 0.1.1 is new: a sparkle button beside the
  composer asks the current session model to rewrite the draft into a
  clearer prompt for the same request, replaces it in place with one-click
  undo, and discards the result if the draft changed while the call ran.
  Plain-text drafts only — drafts with reference chips are refused, and
  attachments are never touched. Extracted from `dsh-agent-enhancer`'s
  prompt-optimize feature; see the 2026-12-14 naming audit in its README
  for the same-concept bundles it is not.

## v0.7.1 — 2026-12-13

DSH 0.3.0 compatibility fixes. Two silently-broken surfaces were restored: the
model picker's Agent Teams pane (the seat now declares every child it shadows)
and the long-user-message folding (the clamp now wins over the slot anchor's
inline `display:contents`). Eleven assets: one tarball per bundle plus
`dsh-skills-0.7.1.tar.gz`.

| Bundle | Version | Change | Overall update content |
| --- | --- | --- | --- |
| `dsh-ai-rename` | 0.2.8 | — | No change. |
| `dsh-collapse-long-user-messages` | 0.1.10 | 0.1.9 → **0.1.10** | DSH 0.3.0 compatibility: made the fold clamp win over the slot anchor inline `display: contents`. |
| `dsh-files-show-hidden` | 0.1.5 | — | No change. |
| `dsh-git-operations` | 1.4.1 | — | No change. |
| `dsh-large-text-paste` | 0.4.8 | — | No change. |
| `dsh-mermaid` | 1.0.0 | — | No change. |
| `dsh-model-favorites` | 2.4.2 | 2.3.18 → **2.4.2** | DSH 0.3.0 compatibility: restored the Agent Teams pane and declared every child seat it shadows. |
| `dsh-selection-tools` | 0.5.25 | — | No change. |
| `dsh-style-switcher` | 1.9.7 | — | No change. |
| `dsh-summary-command` | 2.1.4 | — | No change. |

## v0.7.0 — 2026-12-13

The git bundle was renamed `dsh-git-tool` → `dsh-git-operations`, and three
bundles joined the set: `dsh-git-operations`, `dsh-mermaid`, `dsh-selection-tools`.
Five existing bundles advanced.

| Bundle | Version | Change | Overall update content |
| --- | --- | --- | --- |
| `dsh-ai-rename` | 0.2.8 | 0.2.7 → **0.2.8** | Added a Chinese DETAIL doc and packaged bilingual detail docs; no runtime change. |
| `dsh-collapse-long-user-messages` | 0.1.9 | 0.1.8 → **0.1.9** | Packaged bilingual DETAIL docs; no runtime change. |
| `dsh-files-show-hidden` | 0.1.5 | 0.1.4 → **0.1.5** | Packaged bilingual DETAIL docs; no runtime change. |
| `dsh-git-operations` | 1.4.1 | **added** | Added the renamed `dsh-git-operations` bundle with workspace-write Git tool, query batching, fail-fast chains and usage-report skill. |
| `dsh-large-text-paste` | 0.4.8 | 0.4.7 → **0.4.8** | Packaged bilingual DETAIL docs; no runtime change. |
| `dsh-mermaid` | 1.0.0 | **added** | Added the Mermaid fence renderer for chat and sidebar preview with zoom overlay, source toggle and SVG/PNG export. |
| `dsh-model-favorites` | 2.3.18 | — | No change. |
| `dsh-selection-tools` | 0.5.25 | **added** | Added the renamed selection-tools bundle with offline word cards/IPA, chunked and AI translation, quote comments, file-preview comments and queue steering. |
| `dsh-style-switcher` | 1.9.7 | — | No change. |
| `dsh-summary-command` | 2.1.4 | 2.1.3 → **2.1.4** | Packaged bilingual DETAIL docs; no runtime change. |

## v0.6.3 — 2026-12-13

Adds `dsh-style-switcher`, and tags every bundle version retroactively so each
bundle's own history is addressable.

| Bundle | Version | Change | Overall update content |
| --- | --- | --- | --- |
| `dsh-ai-rename` | 0.2.7 | — | No change. |
| `dsh-collapse-long-user-messages` | 0.1.8 | — | No change. |
| `dsh-files-show-hidden` | 0.1.4 | — | No change. |
| `dsh-large-text-paste` | 0.4.7 | — | No change. |
| `dsh-model-favorites` | 2.3.18 | — | No change. |
| `dsh-style-switcher` | 1.9.7 | **added** | Added the visual styles panel with curated looks, per-role font controls, ligature handling, previews and bundled fonts. |
| `dsh-summary-command` | 2.1.3 | — | No change. |

## v0.6.2 — 2026-12-13

Shared `ⓘ` info control, a picker accent, a `/summary` reference guard, and two
reviewed bundles. Four bundles advanced alongside `dsh-collapse-long-user-messages`.

| Bundle | Version | Change | Overall update content |
| --- | --- | --- | --- |
| `dsh-ai-rename` | 0.2.7 | — | No change. |
| `dsh-collapse-long-user-messages` | 0.1.8 | 0.1.4 → **0.1.8** | Switched fold messaging to the shared host-style info bubble and canonical info control; folding behavior unchanged. |
| `dsh-files-show-hidden` | 0.1.4 | 0.1.2 → **0.1.4** | Owned locale cleanup through `ctx.effect`, tightened translation fallback, and documented rc.5 verification limits; no feature change. |
| `dsh-large-text-paste` | 0.4.7 | 0.4.3 → **0.4.7** | Replaced the custom help marker with the host canonical info control. |
| `dsh-model-favorites` | 2.3.18 | 2.3.13 → **2.3.18** | Tinted provider group headings with the theme link accent and removed hardcoded blue/custom CSS variables. |
| `dsh-summary-command` | 2.1.3 | 2.0.0 → **2.1.3** | Extended the summary reference and attachment guards to pasted-file, inline-file and directory references, and fixed claim-path attachment handling. |

## v0.6.1 — 2026-12-12

Adds `dsh-collapse-long-user-messages`; nothing else moved.

| Bundle | Version | Change | Overall update content |
| --- | --- | --- | --- |
| `dsh-ai-rename` | 0.2.7 | — | No change. |
| `dsh-collapse-long-user-messages` | 0.1.4 | **added** | Added long user-message folding with configurable line count, Show more/Show less, `/plan` steering folding and General settings. |
| `dsh-files-show-hidden` | 0.1.2 | — | No change. |
| `dsh-large-text-paste` | 0.4.3 | — | No change. |
| `dsh-model-favorites` | 2.3.13 | — | No change. |
| `dsh-summary-command` | 2.0.0 | — | No change. |

## v0.6.0 — 2026-12-12

The sidebar AI rename and the model picker carried this snapshot; the other three
bundles were unchanged.

| Bundle | Version | Change | Overall update content |
| --- | --- | --- | --- |
| `dsh-ai-rename` | 0.2.7 | 0.2.2 → **0.2.7** | Polished rename progress feedback with a run-bound start banner, distinct progress mark and stronger trailing mark. |
| `dsh-files-show-hidden` | 0.1.2 | — | No change. |
| `dsh-large-text-paste` | 0.4.3 | — | No change. |
| `dsh-model-favorites` | 2.3.13 | 2.1.2 → **2.3.13** | Expanded the model picker with Recent, inline context, fuzzy search, per-model thinking memory, keyboard/drag reordering, empty/error states and card localization. |
| `dsh-summary-command` | 2.0.0 | — | No change. |

## v0.5.0 — 2026-12-01

The first whole-repository snapshot: five bundles, no repository release before
it.

| Bundle | Version | Change | Overall update content |
| --- | --- | --- | --- |
| `dsh-ai-rename` | 0.2.2 | **added** | Initial AI rename action for the sidebar session menu; title generated from recent turns. |
| `dsh-files-show-hidden` | 0.1.2 | **added** | Initial hidden-files eye toggle in the right-sidebar files page header. |
| `dsh-large-text-paste` | 0.4.3 | **added** | Initial large-paste-to-file conversion with ask/attach/inline preference, attachment preview and unsent-attachment persistence. |
| `dsh-model-favorites` | 2.1.2 | **added** | Initial OpenChamber-style model picker with per-row stars, favorites, collapsible provider groups and intact label/options seats. |
| `dsh-summary-command` | 2.0.0 | **added** | Initial `/summary` slash-menu row for non-destructive, hand-off-ready conversation summaries. |
