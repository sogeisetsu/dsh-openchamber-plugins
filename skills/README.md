# skills/

User-level skills ported or adapted for DeepSeek Harness, one directory per
skill. Each directory is a DSH skill bundle: a `SKILL.md` with YAML frontmatter
(`name` + `description` are required) and, when the skill needs them,
zero-dependency resources such as `scripts/`, `references/`, or `templates/`.

## Install

Copy a skill directory into the DSH home's skills root:

```
copy skills\<name>  <dshHome>\skills\<name>      # Windows
# or: cp -r skills/<name> ~/.dsh/skills/<name>
```

`<dshHome>` defaults to `~/.dsh` and can be overridden with `$DSH_HOME`. DSH
scans `<dshHome>/skills/<name>/SKILL.md` at rank 400 (user-dsh) and picks up new,
renamed, edited, or removed skills without a restart. A skill is user-invocable
(`/<name>` in the composer) and model-invocable unless its frontmatter disables
one of those.

## Skills

| Skill | What it does | Upstream / origin | License | DSH adaptation |
| --- | --- | --- | --- | --- |
| [`reflect/`](reflect/) | Reviews recent work, finds repeated friction, and proposes the smallest reusable asset (an `AGENTS.md` rule, a skill, a plugin setting, a scheduled task, or nothing). | [OMO Slim](https://github.com/alvinunreal/oh-my-opencode-slim) `reflect` | MIT | Conversation-based argument parsing (DSH has no slash-command arguments), a zero-dependency session miner (`scripts/mine-sessions.mjs`, multi-frame zstd + cache), and a hard scope gate (single-workspace evidence may not become a global rule). |
| [`grilling/`](grilling/) | Stress-tests a plan or decision with a design-tree interview: frontier rounds, `❓ Q` / `➡️ recommendation` format, facts looked up by a subagent, done when the frontier is empty. | [Matt Pocock's skills](https://github.com/mattpocock/skills) `grilling` | MIT | Near-verbatim port. |
| [`install-review/`](install-review/) | Read-only pre-install review of a skill, DSH plugin, npm package, tarball, or GitHub repo: source check, full file read, permission scope, red-flag rules, graded `PASS` / `WARN` / `BLOCK` verdict. | Track A: [`skill-vetter`](https://github.com/UseAI-pro/openclaw-skills-security/blob/main/skills/skill-vetter/SKILL.md) v1.0.0 (UseClawPro / UseAI.pro); Track B: DSH-built plugin review | MIT (UseAI.pro) | Merged into one entry point with a shared red-flag list, one verdict template, zero-dependency offline scan scripts, and tarball / GitHub targets. |
| [`init/`](init/) | Scans a repository and creates or improves the project-root `AGENTS.md`: verified build/lint/test commands, non-obvious architecture and conventions, pointers to existing rule files instead of copies. Invoked as `/init`. | OpenCode `/init` behaviour (docs), no upstream prompt text copied | MIT (behaviour port) | Contract narrowed to one project-root `AGENTS.md`; global instruction files are off-limits; existing files are improved in place; commands are never invented or run. |
| [`catch-up/`](catch-up/) | Orients the user after time away: read git state and recent work, then give a one-screen "where you are / what to do next" answer. Read-only. | OpenChamber `/catch-up` hidden instructions (`session.catchup.instructions`) | MIT | Visible-message half dropped; batched `git`-tool reads, dirty state covering staged and unstaged changes, optional `session_search` / `gh` layers with explicit fallbacks, a non-git fallback, and a read-only done check. |
| [`verification-planning/`](verification-planning/) | Designs a project-specific evidence path when existing checks cannot decide a change, and closes it with an established / limited / refuted report. | [OMO Slim](https://github.com/alvinunreal/oh-my-opencode-slim) `verification-planning` | MIT | `@explorer` replaced by subagent / fs / web research; repository-required checks referenced instead of duplicated; fixed claim → path → result template; explicit skip gate when ordinary checks already decide the outcome. |
| [`simplify/`](simplify/) | Behavior-preserving simplification: five principles, incremental changes, project conventions, and check-only verification. | [OMO Slim](https://github.com/alvinunreal/oh-my-opencode-slim) `simplify` | MIT | Upstream repository-specific TypeScript guidance removed; guardrails added (no unprompted refactor, no commits, check-only verification so a formatter cannot rewrite unrelated files, explicit confirmation when tests are absent). |
| [`deepwork/`](deepwork/) | Large multi-phase work in passes (sketch → structure → detail) with lanes, an independent review gate, step-back, and a DSH Goal/Plan/Todo/Subagent mapping. | [OMO Slim](https://github.com/alvinunreal/oh-my-opencode-slim) `deepwork` principles | MIT | Seven-agent roster and `.slim/deepwork/` state files dropped; mapped to DSH Goal/Plan/Todo/Subagent/Agent Team; no state file; explicit small-task gate; ships `templates/` skeletons for lane dispatch and gate prompts. |
| [`dsh-surface-check/`](dsh-surface-check/) | Determines whether the session is Desktop, browser Web, or CLI/headless before advising UI actions (reload / refresh / restart / plugin toggles), preventing desktop users from being told to press F5. | Self-written (DSH-native) | MIT (repository) | Judges from `DSH_PROFILE`; unknown profile names stay unknown, `ELECTRON_RUN_AS_NODE` is only corroboration, and it inspects no process data. |
| [`external-submission/`](external-submission/) | Pre-submission rules for an external issue, PR, or security report: read the target's `SECURITY.md` / `CONTRIBUTING.md`, check the AI-generated-content policy, use private channels for security, search for duplicates first. | Self-written (first drafted while using OpenCode) | MIT (repository) | An ordered pre-send checklist: policies read as data, private channel for security, duplicate search, redaction, and user approval before publishing; repository-specific channels stay in that project's `AGENTS.md`. |
| [`ai-estimates/`](ai-estimates/) | Estimates work in human + AI collaboration terms: price AI generation at AI speed, decisions / taste / approvals / real-world testing at human speed, then give a range and name the dominant term. | [OMO Slim](https://github.com/alvinunreal/oh-my-opencode-slim) `ai-estimates` (DSH-adapted) | MIT | Reverse guardrail against over-optimistic dates, a fixed output shape with a worked example, and a bilingual description for routing. |
| [`deanchor/`](deanchor/) | Treats examples / templates as evidence of intent rather than copy targets: extract the shared intent, constraints, and taste, then produce an original result at the same level. | [OMO Slim](https://github.com/alvinunreal/oh-my-opencode-slim) `deanchor` (DSH-adapted) | MIT | Decidable three-part self-check, triggers for samples already in the conversation, the template-is-format rule, and a bilingual description. |
| [`handoff-review/`](handoff-review/) | Handoff review driven by the current agent: it writes an in-chat handoff, starts a read-only reviewer subagent, weighs each finding with evidence, applies minimal fixes, and re-sends the same reviewer for another round (default 2, hard cap 3). | OpenChamber `/handoff-review` magic prompts (`session.review*`) | MIT (prompt adaptation) | Skill route instead of the automatic two-session plugin: `subagent` + `send_message` replace session creation, file protocol, and auto-shuttle; no command, no files, no commit. |
| [`write-plugin-docs/`](write-plugin-docs/) | Writes and audits documentation for a DSH plugin: bilingual `meta.description`, Detail (Overview) docs, README pair, 16:9 Overview images, and package metadata. | Self-written (DSH-native) | MIT (repository) | Separates DSH 0.4.0-rc.2 behavior from skill defaults, resolves each locale's actual `meta.detail` path, and bundles a zero-dependency validator (`scripts/check-dsh-plugin-docs.mjs`). |
| [`translate-zh-en/`](translate-zh-en/) | Bidirectional Chinese↔English translation that reads natural in the target language: translate meaning, keep the original purpose and tone, preserve code and terms, and deliver only the translation by default. | Self-written (DSH-native) | MIT (repository) | Quoted frontmatter for strict YAML, direction-specific advice (active voice and short sentences into English, split long modifiers into Chinese), explicit protection for code/placeholders/Markdown, and a compact contrast example. |

## Notes

- Scripts are plain Node (`.mjs`) with no third-party dependencies; the
  `install-review` scanner is read-only and only downloads when explicitly
  asked to review an npm / GitHub target.
- `dsh-plugin-ui-preview` is **paused and archived** under
  [`archive/dsh-plugin-ui-preview/`](../archive/dsh-plugin-ui-preview/), and it is
  deliberately not installed. A paused or discontinued skill moves to `archive/`
  instead of lingering here. Its isolation and cleanup path has only been reasoned
  about plus spot-checked — never verified end-to-end on a real plugin — and it
  depends on `bsk`, which needs full permissions rather than workspace-only ones.
  Using it smoothly therefore means widening the sandbox, which widens its risk
  surface. For resuming: [`todo/dsh-plugin-ui-preview-skill.md`](../todo/dsh-plugin-ui-preview-skill.md).
- Skills are user-level: keep personal rules in a project's `AGENTS.md` or in
  the skill itself, and never commit machine-specific absolute paths, secrets,
  or credentials into a skill.
- Provenance lives in the table above; the corresponding `todo/` entries record
  what was borrowed, what changed for DSH, and how it was verified. Third-party
  copyright lines and the MIT text for every adapted skill are collected in
  [`THIRD-PARTY.md`](THIRD-PARTY.md).
- Run `node scripts/check-skills.mjs` after editing any `SKILL.md`: it catches
  the strict-YAML traps (an unquoted `: ` drops the whole skill), unknown or
  mistyped invocation keys, a `name` that does not match its directory, and
  non-boolean invocation flags. Editing an installed skill does not refresh the
  current session's `/` menu — DSH caches the user-invocable catalog per session
  — so verify menu changes in a new session.
- Invocation policy: by default a skill is both model- and user-invocable. Three
  exceptions are deliberate. `handoff-review` sets
  `disable-model-invocation: true` because it spawns a reviewer subagent over
  several rounds: it stays on `/handoff-review` only, and its description no
  longer sits in the model catalog. `ai-estimates`, `deanchor` and
  `verification-planning` set `user-invocable: false` because they change how the
  model works rather than performing a task on demand: they stay model-invocable
  and drop out of the `/` menu. `deepwork` intentionally keeps both entry points.
  When the archived `dsh-plugin-ui-preview` moves back and resumes, it should set
  `disable-model-invocation: true` as well: it boots a host and needs `bsk` with
  full permissions, so it must never start itself.
