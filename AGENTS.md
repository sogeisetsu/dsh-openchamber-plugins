# AGENTS.md

Guidance for AI agents (and humans) working in this repository.

## What this repository is

It ports useful features from **OpenChamber** (a desktop/web workspace for
OpenCode), plus selected user-level skills from other agent ecosystems, into
**DeepSeek Harness (DSH)** as persistent plugins, one independent bundle per
feature, and reusable skills under `skills/`. This repository is not affiliated
with OpenChamber or DeepSeek.

`openchamber/` is a read-only reference checkout used while porting. It is
git-ignored: never commit it, never modify it, and never copy its build output
into a plugin.

## Layout

```
.dsh/skills/
  zh-doc-sync/          # project-level skill: keep ZH/ translations in sync with English docs
  plugin-name-audit/    # project-level skill: flag plugin names that collide with popular community plugins
todo/                   # idea backlog; one Markdown file per idea, README.md is the index
docs/                   # durable knowledge notes on DSH internals; README.md is the index
scripts/                # zero-dependency repository checks (skill frontmatter, reference guard)
plugins/
  dsh-ai-rename/        # session-menu AI rename (host route + client action)
  dsh-collapse-long-user-messages/ # chat long user message collapsing (client half, host stub)
  dsh-composer-draft-refine/ # composer sparkle button refining the draft via the session model (client + host route)
  dsh-files-show-hidden/ # files-page hidden-entry toggle (client half, host stub)
  dsh-git-operations/   # workspace-write git operations tool (clone/fetch/pull/push/local) + git-usage-report skill
  dsh-large-text-paste/ # large paste → .txt attachment; keeps unsent drafts across switches
  dsh-mermaid/          # mermaid fence renderer for chat and markdown preview (vendored mermaid, built client)
  dsh-model-favorites/  # OpenChamber-style model picker: row stars, favorites shortcut + provider groups, capability hover card
  dsh-selection-tools/ # selection tools: word card with IPA/meanings, chunked sentences, optional AI
  dsh-style-switcher/   # visual styles & custom fonts panel (client + host asset/font routes)
  dsh-markdown-table-to-clipboard/ # assistant-reply Markdown table copy button (client half, host stub)
  dsh-summary-command/  # /summary slash-menu row (client half, host stub)
archive/
  dsh-sidebar-search/   # paused sidebar search; source + postmortem
  dsh-plugin-ui-preview/ # paused plugin-UI visual verification skill
skills/
  reflect/              # user-level DSH skill: review repeated work → smallest reusable asset
  grilling/             # user-level DSH skill: design-tree interview for plans/decisions
  install-review/       # user-level DSH skill: pre-install review (skill / plugin / npm / tarball)
  init/                 # user-level DSH skill: /init → project AGENTS.md
  catch-up/             # user-level DSH skill: post-absence project orientation (read-only)
  verification-planning/ # user-level DSH skill: design the evidence path before a non-trivial change
  simplify/             # user-level DSH skill: behavior-preserving code cleanup
  deepwork/             # user-level DSH skill: multi-pass workflow for large, high-risk work
  dsh-surface-check/    # user-level DSH skill: Desktop / Web / CLI surface check before UI advice
  external-submission/  # user-level DSH skill: external issue / PR / security submission rules
  ai-estimates/         # user-level DSH skill: human + AI collaboration estimates
  deanchor/             # user-level DSH skill: examples as intent evidence, not copy targets
  handoff-review/       # user-level DSH skill: subagent-driven handoff review with rebuttal rounds
ZH/                     # Chinese docs: README-zh.md, CHANGELOG-zh.md and skills-README-zh.md are committed; AGENTS-zh.md is local-only (git-ignored)
README.md
AGENTS.md
CHANGELOG.md
```

Each plugin directory is a self-contained DSH bundle: `package.json` declaring
`dsh.bundle.patch` (and `dsh.client` when it renders UI), `cordis.patch.yml`,
locale files, icon, and its implementation files.

**Project-level skills** live in `.dsh/skills/` (rank 100 in DSH skill
discovery) and are committed with the repository.

**User-level skills** live in `skills/`: a `SKILL.md` with YAML frontmatter
(`name` + `description` are required) plus optional zero-dependency resources
such as `scripts/`, `references/`, or `templates/`. Installing one means copying
its directory into `<dshHome>/skills/` (default `~/.dsh/skills/`, rank 400 in
DSH's skill discovery); user-level skills are not packed, installed through
`plugin_manager`, or linked like plugins. [`skills/README.md`](skills/README.md)
lists provenance and DSH adaptations.

Skills are installed independently, so a skill must not assume that a sibling
skill or an optional plugin is installed. Name such capabilities conditionally
(for example, use a `verification-planning` skill when the profile has one) or
inline the fallback; never present an absent command, skill, or plugin as part of
DSH.

## todo/ — idea backlog

`todo/` records ideas and things we want to do. It is not implementation code.

- Everything under `todo/` — this README, the template, and every idea file — is
  written in Simplified Chinese. Keep that language when adding or editing
  entries.
- One Markdown file per idea: `todo/<kebab-case-title>.md`, created from
  [`todo/_TEMPLATE.md`](todo/_TEMPLATE.md).
- Before adding a file, search the index and the existing idea files (name,
  front matter, body) for the same or an overlapping idea. The backlog must not
  contain duplicates:
  - **Same idea**: update the existing file (scope, status, `last_reviewed`,
    `related`, and a dated `实现记录` line) instead of creating a new one;
  - **Related but distinct**: create a new file, link both files through
    `related`, and state the relationship at the top of the new body;
  - **Existing idea gains a new facet**: extend that file with a new section and
    record the change in `实现记录`;
  - Whatever the case, update the README index in the same change.
- Idea files stay portable: write host paths with placeholders — `<repo>/...`,
  `~/.dsh/...`, `<dshHome>`, `<profile>/node_modules/...`, `<DSH install>/...` —
  never a machine-specific absolute path (`C:\Users\<name>\...`, `E:\...`).
  `openchamber/...` is the reference checkout's repo-relative path and is
  allowed. The Safety section's commit rule is the backstop; write the portable
  form in the first place.
- [`todo/README.md`](todo/README.md) is the index and status dashboard. For
  every file it states what the file is for, its status, whether it is stale,
  and whether the idea is being implemented. Update it whenever an idea file is
  added, removed, re-scoped, or changes status.
- Status and staleness rules live in `todo/README.md`; follow them instead of
  inventing a new scheme.
- An idea counts as "being implemented" only when it links the plugin, branch,
  or PR where the work happens.
- Keep the folder tracked by Git. Never add `todo/` to `.gitignore`.
- Capture an idea in `todo/` only when asked. A recorded idea is not approval to
  implement it.

## docs/ — durable knowledge notes

`docs/` holds what we learned about DSH internals while building a plugin: the
behaviour that was not obvious from the public docs, cost real time to discover,
and will be needed again by someone editing a neighbouring plugin.

- **Capture it in the same change that discovers it.** A fact learned while
  implementing belongs in `docs/`, not only in a commit message, a chat reply, or
  a code comment nobody will grep. Write the note while the evidence is fresh;
  the next agent starting from `main` has no access to the conversation.
- Write only what the running installation proves. Name the DSH version and the
  package or source file the claim comes from, and mark anything unverified.
  A guess stated as a fact is worse than a missing note.
- One topic per file, `docs/<kebab-case-topic>.md`, in English like the rest of
  the repository. Prefer extending an existing note over adding a near-duplicate.
- Record the *mechanism* and the *consequence*, not a diary: which API or
  internal behaviour, why it behaves that way, what a plugin author must do
  because of it, and what breaks when they get it wrong.
- Keep it portable: repository-relative paths, `<dshHome>`/`<profile>`/`<DSH
  install>` placeholders, never a machine-specific absolute path.
- [`docs/README.md`](docs/README.md) is the index. Add the row for a new note and
  update the row of a note whose content changed, in the same commit.
- `docs/` is reference material, not a plan and not a backlog: proposed work
  belongs in `todo/`, and paused work belongs in `archive/`.

## archive/ — paused work

`archive/` keeps paused or abandoned work that is worth resuming: a plugin bundle
or a user-level skill we are not continuing right now. Nothing there is installed,
released, or part of the shipped plugin or skill set. **A paused or discontinued
skill or plugin moves here** instead of staying under `skills/` or `plugins/`.

- Keep the entry intact so it can move back when work resumes: a plugin keeps
  `package.json`, implementation files, locales and icon; a skill keeps its
  `SKILL.md` plus every `references/`, `templates/` and `scripts/` tree it ships.
- Remove or neutralise the part that caused the pause before archiving, and say
  why in the entry's `README.md`.
- Record the pause reason, the resume conditions, and anything unverified in the
  entry's README or postmortem, and link the matching `todo/` entry.
- Every archive entry has a row in [`archive/README.md`](archive/README.md).

## Install model — development vs release

**MUST — 最终开发完成之后，必须用「真正安装」的方式来安装，不能用开发期的 link 方式。**

There are two different installation shapes, and they must not be confused:

| | Development (while building) | Release / hand-off (when done) |
| --- | --- | --- |
| How | `install_bundle` with the plugin **directory** | `pnpm pack` inside the plugin directory, then `install_bundle` with the **tarball** (or a registry spec after publishing) |
| What the profile records | a `link:<absolute path>` dependency plus a directory junction in the profile's `node_modules` | a versioned registry dependency, or a `file:` tarball before publishing; a real extracted package |
| Edit → effect | live: the profile reads the workspace file itself (client: reload the page; host: restart DSH) | none: the installed copy is independent of the working tree |
| Acceptable for a finished feature? | **No** | **Yes** |

Rules that follow from this:

1. A feature is not "done" while it is installed by link. Before reporting a
   feature complete, reinstall it as a packed artifact and exercise it again.
2. Verify the release install really is a real install: the profile
   `package.json` entry must show a version or a `file:` tarball spec (never
   `link:`), and the profile `node_modules/<plugin>` entry must be a real
   directory (PowerShell `LinkType` empty), not a junction.
3. Why: a link depends on an absolute path on one machine. Move or delete the
   working tree and the installed plugin breaks; nobody consuming the package
   can reproduce the result.
4. Keep the development link while iterating — it is the fastest loop — but
   treat the release install as part of "done".

### Replacing a development link with a packed install

A tarball install over an existing link does not replace the junction by
itself: the profile `package.json` changes to `file:<tarball>`, pnpm prints
`Already up to date`, and `node_modules/<plugin>` still points at the working
tree. `application: applied` alone therefore does not prove the packed install
happened.

1. `plugin_manager` `remove_bundle` for the plugin.
2. Read the leftover `node_modules/<plugin>` entry. A removed bundle can leave
   it in place; when its `LinkType` is a junction, or the directory is a stale
   copy, delete that exact path after confirming it resolves to the profile's
   `node_modules` entry.
3. `install_bundle` with the tarball.
4. Verify all three: the dependency is a versioned registry spec or a `file:`
   tarball (never `link:`), the installed entry is a real directory
   (`LinkType` empty), and the Client or Host registration is still live.
5. Keep the tarball. Every later profile install re-reads that exact `file:`
   path, so deleting it makes the next install fail with `ENOENT` — restore it
   at the same path, or drop the dependency with `remove_bundle` before
   installing anything else. `.tmp/packs/` is the repository's git-ignored home
   for these artifacts.

## Development workflow

Never work directly on `main`. Every task starts from a branch of the current
`main`, and every finished slice is a commit on that branch:

1. Create a branch: `git switch -c <type>/<slug>` (`feature/`, `fix/`, or
   `docs/`), from an up-to-date `main`.
2. Make one logical change at a time and commit it as soon as it is coherent.
   Use `<type>(<scope>): <summary>` messages.
3. Stage explicit paths (`git add <path>`). Never use `git add -A` or
   `git add .` while unrelated worktree changes exist; leave other people's
   uncommitted changes untouched.
4. Run the checks that belong to the slice before committing. There is no root
   package manifest and no CI here: the checks are zero-dependency scripts, run
   by hand:

   ```sh
   node scripts/check-skills.mjs                        # every SKILL.md touched
   node scripts/check-reference-guard.mjs               # the /summary reference guard
   node .dsh/skills/zh-doc-sync/scripts/check-sync.mjs  # each EN ↔ ZH doc pair
   node --check <file>.js                               # every JS file touched
   ```

   Manifests and locale JSON must parse, and docs need their tables, links and
   heading structure checked.
5. When the task is complete, switch to `main`, merge the branch with
   `git merge --no-ff <branch>`, push `main` (`git push origin main`), and
   delete the local branch. For this repository, pushing `main` is the deploy;
   plugin release installation still follows *Install model*.
6. Do not commit or push unless the task asked for it. Never run
   `git reset --hard`, `git clean -fd`, or force-push.
7. Before reverting a file with `git checkout -- <path>` (or any equivalent
   restore), read `git diff <path>` first: the revert also discards unrelated
   uncommitted edits in that file. When a multi-file patch is half-applied,
   commit or copy the whole change before reverting any of it.

### Git remote and authentication

Work in this repository often happens inside the DSH agent sandbox, and two
sandbox properties shape the Git setup:

- SSH does not work there: no readable SSH key and no running SSH agent, so an
  `ssh://` origin hangs on `git fetch` and `git push`, then fails with
  `Permission denied (publickey)`.
- No credential helper runs there either: a helper is a child process that talks
  to Git over pipes, and the sandbox refuses to create them (`sh.exe: couldn't
  create signal pipe`). Do not spend a run on `gh auth git-credential` or a GUI
  helper — no token comes back.

So keep `origin` on the HTTPS URL of the upstream repository, put the token into
that URL for the single push, and run it through the DSH `git` tool:

```sh
# 1. credentials in the remote URL, for this push only
git remote set-url origin "https://<token-user>:<token>@<host>/<owner>/<repo>.git"
# 2. push through the git tool; add a local proxy only when direct access is blocked
git -c http.proxy=<local-mixed-proxy> push origin main
# 3. restore the clean URL
git remote set-url origin "https://<host>/<owner>/<repo>.git"
```

In a normal terminal, outside the sandbox, helpers work and the URL stays clean;
only use the embedded form when the helper route is unavailable. Never leave the
token in `.git/config`, in a tracked file, in a log, or in the report. A
temporary credential file may live in `.tmp/` (git-ignored) and is deleted as
soon as the push ends. A shell `git` inside the sandbox additionally needs
`http.sslBackend=openssl`, so prefer the `git` tool. If a push failed or was
done through an explicit URL, say so in the report.

### Releasing

Two tag shapes exist and they mean different things:

- `dsh-<bundle>-v<version>` marks one bundle's own version, on the commit that
  bumped that bundle.
- `v<major>.<minor>.<patch>` marks a whole-repository snapshot on `main`. Stay
  below `1.0` while the bundle set is unfinished; `v0.5.0` was the first of these.

A repository release is a GitHub Release whose assets are one `pnpm pack` tarball
per bundle plus `dsh-skills-<version>.tar.gz` built from `skills/`. Every asset is
installable as published — do not ship a bare source directory in its place. The
release notes are bilingual, **English first and then Chinese**, and cover where
the project stands, one line per bundle with its version, how to install, and
what the skills are for. The bilingual notes live in the release body and are not
duplicated; [`CHANGELOG.md`](CHANGELOG.md) is the committed **index** — one entry
per `v*` release with its date, a one-line theme, and the bundle versions that
tag actually ships (read them from the tag, never retype them). Add the entry in
the same change that cuts the release, and move anything already on `main` out of
its `Unreleased` section.

**Every release must update `CHANGELOG.md` and `ZH/CHANGELOG-zh.md` in the same
commit that bumps the versions; a release with no changelog entry is
incomplete.** Do not invent history either: an entry describes a `v*` tag that
exists, and anything not yet tagged stays under `Unreleased`.

`git push origin main` does not carry tags, so push the tag explicitly
(`git push origin v0.5.0`). Build the tarballs into `.tmp/` (git-ignored), never
into a tracked directory.

The same release also syncs npm. `.github/workflows/publish-npm.yml` runs on
`release: [published]` and executes `scripts/npm-publish.mjs`, which publishes
each bundle whose exact `name@version` is missing from npm and skips the rest —
npm can never republish a version, so a whole-repo release never bumps bundle
versions by itself. Auth is the `NPM_TOKEN` repository secret (a token that
bypasses 2FA — a plain publish token fails CI with `EOTP`); the workflow's
`id-token: write` permission additionally mints provenance. Generate the
per-bundle install commands for the release notes with
`node scripts/release-install-commands.mjs`. `@sogeisetsu/dsh-mermaid` is the
one scoped package (the unscoped name is taken on npm); the user-level skills
are not published to npm. Mechanism, prerequisites and failure modes live in
[`docs/npm-publishing.md`](docs/npm-publishing.md).

## Chinese documentation

English `README.md` and `AGENTS.md` are the source of truth. Their Chinese
translations live in `ZH/`:

| Source | Translation | Tracking |
| --- | --- | --- |
| `README.md` | `ZH/README-zh.md` | committed |
| `AGENTS.md` | `ZH/AGENTS-zh.md` | local only, git-ignored |
| `CHANGELOG.md` | `ZH/CHANGELOG-zh.md` | committed |
| `skills/README.md` | `ZH/skills-README-zh.md` | committed |

All four pairs are checked by `check-sync.mjs`; a fifth pair means adding it to
that script's `PAIRS` list in the same change.

Name a nested source's translation after the file plus `-zh`, keeping its
directory as a prefix (`skills/README.md` → `ZH/skills-README-zh.md`), so it does
not collide with the root `ZH/README-zh.md`.

- Whenever an English file changes, update its Chinese counterpart in the same
  change. Use the project skill `.dsh/skills/zh-doc-sync` (or do it by hand) and
  run `node .dsh/skills/zh-doc-sync/scripts/check-sync.mjs`.
- Keep the structure identical: same heading levels and order, fenced code
  blocks (language and content), table column counts, and link targets
  (normalize the `../` prefix used from `ZH/`). Translate prose only — never
  code, commands, paths, URLs, identifiers, or front matter keys.
- `ZH/AGENTS-zh.md` is ignored by design: it is a personal local translation,
  not distributed. The sync skill recreates it from English when it is missing.

## Developing a plugin

**Name it before you build it.** A bundle's `package.json` `name`, its
`plugins/<dir>` directory, and the label users read in the Plugin Manager are
how people find it, and the agent-plugin ecosystem already has popular bundles
for most ideas. Before a bundle gets a name, run the project skill
`.dsh/skills/plugin-name-audit` and check the candidates against what is popular
right now (OpenChamber/OpenCode, OMO Slim, the Claude Code plugin markets, the
`@deepseek-ai/dsh-*` npm scope, GitHub, npm). If a known bundle already owns the
name — or users would confuse the two — pick another one: a scope prefix does
not disambiguate a bare name people still type and search for. Prefer
`dsh-<specific-feature>`, which matches the existing bundles and stays distinct
from a community bundle that solves the same problem.

Start from the DSH-generated docs and inspection, never from guesswork:

- Query the live Harness before writing code: `cordis_inspect_query` for Client
  `Slots`/`Service`, Host `Service`/`Config`/`Event`, and `Theme` tokens.
- When the question is about DSH internals (packaged code, session archives),
  use the bundled `dsh-forensics` skill's parsers when it is available
  (`asar.mjs` reads the single-file `app.asar`; `sessions.mjs` decodes the
  multi-frame `session.v4.jsonl.zstd`) instead of writing ad-hoc extractors.
  Throwaway scripts go in `%TEMP%` or `.tmp/` (git-ignored) and are never
  committed.
- Do not import Harness client packages from a plugin. Copy the pattern you need
  and keep only `--dsw-alias-*` theme tokens as a styling dependency.
- Client half: `window.__ModuleLoader__.load({ id, factory })`, register through
  `ctx.slots.inject(slotKey, () => ctx.slots.register(...))`, and keep factories
  free of side effects. Localize visible text through `ctx.locale` (ship `zh`
  and `en`).
- A command that should look like a built-in `/` command cannot get its label
  or icon from a Host `CommandDefinition`: register a Client `/` trigger source
  (or a `commandUi` contribution) instead. Group order, the titleless-group
  trick, the argument trade-off and the migration checklist are in
  [`docs/dsh-slash-menu-rows.md`](docs/dsh-slash-menu-rows.md).
- Host half: `export function apply(ctx)`; register resources with
  `ctx.effect`/`ctx.on` and return their cleanup.
- A bundle patch may insert this bundle's own rows. Do **not** override another
  bundle's row from a plugin patch: the patch is re-composed on every install,
  remove, enable and disable, so a flip can rebuild a long-initializing Host
  service and take the whole app down. Put deployment-level overrides in the
  profile's user patch (`~/.dsh/profiles/<profile>/cordis.patch.yml`), which is
  applied last and does not change when a plugin is installed or removed. The
  archived [`archive/dsh-sidebar-search/POSTMORTEM.md`](archive/dsh-sidebar-search/POSTMORTEM.md)
  documents what this mistake cost. If you must target a row by id, a patch
  replaces that row's whole `config`, so restate the keys it owns and write a
  comment explaining why the override exists.
- Never hand-write the DSH profile's `package.json` or `cordis.patch.yml`; use
  `plugin_manager` for install/enable/disable/remove.
- Never append a new Session event type, and never require a specific
  Harness-internal module by deep path.

## Decoupling philosophy — every bundle in this repository

This governs **every** bundle under `plugins/` (and anything that comes back
from `archive/`), not one favourite plugin. A boundary is judged by its
**deletion radius**, not by its deployment unit. Splitting a feature into its
own bundle does not decouple it: if the bundle cannot be removed without
touching its neighbours, it is coupling with extra packaging.

- **One capability, one unit.** Each bundle owns exactly one user-facing
  capability, together with the Host rows, Client chunks, settings, locales and
  assets that capability needs. Do not split one capability across bundles, and
  do not bundle two unrelated capabilities because they ship at the same time.
- **Units meet only at host contracts.** Bundles reach DSH through documented
  services, slots, routes and events. They never import one another, share a
  module, read another bundle's files, or style another bundle's DOM. Copying a
  pattern is allowed; depending on the other bundle is not.
- **Deleting a unit may only break its own feature.** Remove any bundle and the
  rest of the profile must still install, load and behave as though that
  capability never existed. If adding or removing a unit requires editing a
  neighbouring unit, the boundary is wrong: move the boundary, not the
  neighbour.
- **Shared state has exactly one owner.** When two units need the same value,
  one owns it and publishes it through a host contract; the other reads from
  that contract. Two writers to one piece of state is a defect even while it
  happens to work.
- **Unavoidable coupling must be registered.** Some coupling cannot be removed —
  a Client half still depends on a slot's shape, a chunk still depends on a Host
  route. Write it down where the next agent will look (the plugin README or
  `docs/`) together with its **failure mode** and its **mitigation**. An
  unregistered coupling is a defect: nobody can say what breaks when the other
  side changes.
- **Composition inserts, never rewrites.** A bundle patch adds its own rows and
  slots; it does not replace another bundle's declaration, re-point a shared
  seat, or rely on being composed before or after a specific neighbour.
  Deployment-level overrides belong in the profile patch, never in a plugin.

Test the rule instead of asserting it: `plugin_manager` `remove_bundle` one
plugin, confirm the profile still starts and every other bundle still registers,
then install it again. A removal that leaves a neighbour broken, or an install
that needs a neighbour edited first, is the boundary failing this section.

## Verify before claiming a plugin works

1. Syntax: `node --check` on every JS file; parse every JSON file.
2. Manifest: `package.json` has `name`, `version`, `files`, `dsh.bundle.patch`,
   and the icon/locale exports it promises.
3. Install: `install_bundle` reports `application: applied` with no warnings.
4. Live registration: confirm the Client slot occupants and Host rows through
   `cordis_inspect_query`, not by trusting the install result alone.
5. Behaviour: exercise the feature in the running app, including the failure
   path (for example: what the UI shows when a Host dependency is unavailable),
   and report anything that stayed unverified — for example when no browser
   control is available.
6. A new check must be inverted once before it is trusted: break the thing it
   guards (delete the key, rename the field, empty the file), watch the check
   fail, then restore. A guard whose failure path was never exercised ships
   blind spots — a locale check that only compared locales against each other
   missed keys that were missing from *every* locale, and it then let a
   user-visible raw key name through.
7. After moving or renaming a symbol, or changing a count, grep the old name and
   the old number across `docs/`, the bundle `README.md`, locale files and
   `todo/` in the same change. Stale references are what a reviewer reliably
   catches: a version constant documented in the generated bundle, a package
   description still saying "Twenty" looks, a source-layout table off by 13%.
8. Run the checks the bundle itself ships (`plugins/<bundle>/scripts/`), not just
   the repository-wide ones: the style-switcher's `build-client.mjs --check`,
   `gen-default-tokens.mjs --check` and `check-copy.mjs` each fail on a class of
   drift that syntax checking and the install result cannot see.

## Conventions

- Code, comments, and repository docs in English, except the `todo/` idea
  backlog (Simplified Chinese) and the `ZH/` translations. User-visible UI
  strings are localized (`zh` + `en`); keep both dictionaries complete, and keep
  every Chinese translation in sync with its English source.
- One plugin per feature. Plugins are independent bundles and must not import
  each other.
- Bump the plugin's `version` for any user-visible change, and update its
  `README.md` when behaviour or requirements change.
- Keep patches and config small, and document each override with a comment.
- Prefer theme tokens and host-native controls over hand-rolled visuals; match
  the surrounding DSH UI.
- Text files are LF in the repository (`.gitattributes`: `* text=auto eol=lf`).
  A tool that writes CRLF (PowerShell `Set-Content` on Windows, for example)
  makes the commit print a normalisation warning — write LF instead of accepting
  the warning.
- A bundle may ship its own zero-dependency checks under
  `plugins/<bundle>/scripts/`; run the ones the slice touches. Where a bundle
  builds an artifact from sources (the style-switcher's `client.js`), the build
  script has a `--check` mode that compares the committed artifact with its
  sources — run it rather than trusting the artifact.
- Skill frontmatter is YAML and is parsed strictly: a `description` containing
  `: ` (colon followed by a space) must be quoted, or the whole file is invalid
  YAML and DSH silently drops that skill from the catalog. Run
  `node scripts/check-skills.mjs` for every `SKILL.md` you touch: it also flags
  unknown or mistyped keys, a `name` that does not match its directory, and
  non-boolean invocation flags.
- Editing an installed skill does not refresh the current session's `/` menu: DSH
  caches the user-invocable catalog per session and reloads it only on an
  agent-preset switch, a plugin-manager change, or a connection reset. The
  model-side catalog refreshes on its own. Verify menu changes in a new session
  instead of concluding the edit was ignored.

### UI pass before calling a plugin done

Five checks, each one learned from a round of rework in this repository; run
them before reporting a UI change as finished.

1. **Read the host before inventing.** Search the installed `app.asar` for the
   affordance first — a token, a radius, a help marker — and copy the shipped
   recipe. The `ⓘ` control and the menu material were both re-derived only after
   a hand-made version was rejected. Record what the recipe came from in the
   plugin README or `docs/`.
2. **Surfaces and text emphasis come from host tokens.** `--dsw-alias-bg-layer-*`
   are panel surfaces; `--dsw-alias-bg-overlay` is an inset tint, not a card
   background. Default to the label ramp (primary/secondary/tertiary) plus
   weight, but one accent token is allowed by an explicit product decision:
   `--dsw-alias-link`. It follows the theme, is not a hardcoded hue, and costs
   that a theme recolouring links also recolours whatever uses it — so use it
   only for a heading that must not read as a row, record the trade-off in the
   plugin README or `docs/`, and never invent a plugin-scoped variable to fake
   a theme hook. Check light and dark before showing the result.
3. **Style native controls for both palettes.** A `<select>` needs `background`
   and `color`, repeated on `option`; a transparent control is not "inheriting
   the theme", it is unreadable in dark mode once opened.
4. **Floating layers are `fixed` and clamped.** A tooltip, menu or popover
   inside a scrolling settings column must not use `absolute` positioning —
   measure the marker, clamp to the viewport, open upward when there is no room
   below, and give pointer-leave a short grace period.
5. **Explanations use the ⓘ control; progress follows the run.** Setting copy
   goes behind the shared `ⓘ` (below); progress reporting is driven by run state
   in a host-styled overlay, not by a fixed-duration toast the plugin cannot
   dismiss early.

### The ⓘ info control

When a bundle needs to explain a setting, it uses one shared control shape, so
two rows from two bundles never look like two different products. The reference
implementation is `InfoTip` + `InfoGlyph` in
[`plugins/dsh-large-text-paste/client.js`](plugins/dsh-large-text-paste/client.js);
copy the pattern into the new bundle (never import it from another bundle).

- **Marker.** Match DSH's own help-affordance geometry, with an information glyph:
  a 16×16 circle, `.5px` `--dsw-alias-border-l3` border, transparent background,
  11px/15px centred text **`i`** in `--dsw-alias-label-tertiary`, and
  **`cursor: help`**. Hover and keyboard focus move the text colour to
  `--dsw-alias-label-primary` and the border to `--dsw-alias-label-tertiary`;
  keyboard focus additionally keeps a visible `2px` `--dsw-alias-brand-primary`
  outline — never `outline: none`. Do not draw a `?` (that reads as "help", not
  "information"), do not substitute a hand-drawn SVG icon, and do not use a
  pointer cursor.
- **Bubble.** `position: fixed`, `z-index: 9500`, padding `12px 14px`, a
  `1px solid var(--dsw-alias-border-l2)` border, `var(--dsw-radius-md)` radius,
  `--dsw-alias-bg-layer-1` background, `--dsw-elevation-panel` shadow, and
  `12px/18px` text. Width is `min(320px, max(200px, 100vw - 16px))`, clamped
  horizontally to an 8px viewport margin. It opens above the marker when there
  is room, otherwise below. Multi-paragraph copy uses an 8px gap between
  paragraphs. Fixed positioning is mandatory: settings columns scroll and clip.
- **Behaviour.** Hover or focus opens it; leaving schedules a **160 ms** close so
  a pointer crossing the gap does not flicker; a click pins it; `Escape`, an
  outside `pointerdown`, scrolling and resizing close it. The pinned state is
  cleared together with the bubble.
- **Accessibility.** `aria-label` names the topic, `aria-expanded` reflects the
  state, `aria-describedby` points at the bubble while open, and the bubble uses
  `role="tooltip"`. Never add a native `title` as well — two tooltips fight.

## License and risk questions

- **Inform, do not moralize.** When the user asks whether a license permits
  something, give the facts and the practical exposure, not a moral verdict.
  The caller owns the project and decides which risks to accept.
- **Risk first, clause second.** Say how it will actually play out — who could
  complain, what they could realistically do (a takedown, a request to remove
  the file), and why the odds are low or high — before quoting the license.
  Quote the relevant clause after that, without repeating the warning.
- **No lecturing.** Do not scold, guilt-trip, or refuse to discuss a small
  license risk. "Free for commercial use" and "open source" do not erase
  copyright, but a non-commercial open-source project accepting that residual
  risk is a normal engineering decision, not a character flaw.

## Safety

- Never commit secrets, API keys, tokens, or credentials.
- Never commit machine-specific absolute paths, profile paths, `node_modules`,
  build output, scratch files, or the reference clone.
- Do not run destructive Git operations (reset --hard, clean -fd, force push) on
  someone else's work tree.

## License

MIT. See [LICENSE](LICENSE).
