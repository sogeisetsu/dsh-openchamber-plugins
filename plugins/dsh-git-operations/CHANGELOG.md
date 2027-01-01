# Changelog

## 2.11.1 — 2027-01-01

- **Chinese documentation retranslated and refined.** Replaced `README.zh.md` and `docs/DETAIL.zh.md` with fresh translations of the current English sources and refreshed the version references. No runtime code changed.

## 2.11.0 — 2027-01-01

- **Compaction spill retention now covers the usage report window.** New plugin config `compactSpillRetentionHours` (default 192 = 8 days, 1–720) replaces the fixed 24-hour spill lifetime, leaving a 24-hour boundary margin over the report's default 168-hour window. Expired files are still deleted lazily (at most once per hour before a spill write), while `compactSpillTotalBytes` (default 64 MiB, 1 MiB–1 GiB) is enforced on every spill write by evicting the oldest files first when the incoming spill would exceed it; `compactSpillMaxBytes` (default and maximum 4 MiB, the analyzer's readable-spill limit) makes oversized originals return raw instead of compacting, so the full text is never dropped.
- **The usage report shows the effective spill policy.** The analyzer resolves retention and caps from the selected profile's `git-tool` row (or plugin defaults), adds a header line and `--spill-retention-hours`, and lists the possible unreadable causes (missing, expired or capacity-evicted, oversized, invalid, or outside the temp directory). The bundled skill body and localized descriptions are updated.
- **`queries` now defaults to 8 commands.** `batchMax` default rises from 4 to 8 (still configurable 1–8), matching `chainMax` and covering the observed 5–6 query batches. Over-limit `queries` / `chain` rejections now append concrete split guidance (how many calls or chains of how many links, keeping a trailing push last) instead of only naming the bound.
- Tool and skill tests cover spill policy resolution and clamping, age and capacity pruning, oversized-output fallback, batch spill-policy threading, and profile spill-policy resolution.

## 2.10.2 — 2026-12-30

- **Bilingual three-layer documentation.** Added `docs/DETAIL.md` and `docs/DETAIL.zh.md` for the plugin's Overview page, pointed `meta.detail` at them, and rewrote the English and Chinese READMEs and localized plugin descriptions to the `docs/plugin-docs.md` standard. Docs only; no runtime code changed.

## 2.10.1 — 2026-12-29

- **Bounds the DSH compatibility range to the 0.4.x line.** `engines.dsh` is now `^0.4.0-rc.1` (equivalent to `>=0.4.0-rc.1 <0.5.0-0` for DSH's prerelease-aware matcher) instead of the open-ended `>=0.4.0-rc.1`, so a future breaking 0.5 release will not be accepted automatically. No runtime code changed; the README badge and requirements are refreshed to `0.4.x (>=0.4.0-rc.1)` and `^0.4.0-rc.1`.

## 2.10.0 — 2026-12-28

- **Hot-cache workspace preparation skips extra Host processes.** `ensureWorkspaceLabels` now checks its cache before running `git rev-parse`/`git ls-files`, and a failed automatic repair is negatively cached for 60 seconds. Linked-worktree provisioning checks the cached grant before resolving the Windows account and caches the `whoami` result per plugin instance. Repeated Git calls no longer pay those Host child processes when the cached state is already known.
- **Credential resolution covers named-remote `ls-remote` and `push --repo`.** `resolveHttpsRemote` resolves `ls-remote <remote>` through the named remote (fetch direction), accepts `push --repo <value>` / `--repo=<value>`, skips `ls-remote --get-url`, and keeps an explicit non-HTTPS target from falling back to the branch upstream. The upstream remote name is cached alongside resolved remote URLs for 60 seconds; a chain trailing-push retry reuses the credential environment from the first attempt within the same tool call. `finalizeToolText` skips the redaction regex for output without `@`.
- **Direct argv also covers `queries` and the local part of `chain`.** When the Host provides the optional sandbox/subprocess services, both modes run their allowlisted commands directly in sequence with the same sandbox policy, timeout, shared output budget, exit-code reporting, and chain fail-fast behaviour; the existing PowerShell marker protocol remains the fallback. A standalone child-process check on the development Windows host measured direct `git --version` at about 83 ms median versus about 599 ms through a fresh `pwsh` process.
- Tool suite: 195 → 204 tests (247 across all plugin test files), covering hot-cache label repair, failed-repair caching, `ls-remote`/`--repo` resolution, `--get-url`, upstream caching, the linked-worktree identity cache, direct queries/chain execution, and scp-looking refspec handling.

## 2.9.7 — 2026-12-27

- **Declares `engines.dsh` at the top level with a `>=0.4.0-rc.1` floor.**
  Earlier releases nested the declaration under `dsh.engines`, which DSH does
  not read. DSH 0.4.0-rc.1 checks the top-level `engines.dsh` when installing
  or activating a plugin. No runtime code changed; the README gains the
  `DSH compatible | 0.4.0-rc.1` badge and states the `>=0.4.0-rc.1` requirement.

## 2.9.6 — 2026-12-27

- **Compact and inline tag query filters pass the read-only whitelist.**
  `isAllowedBatchQuery()` now accepts `git tag -n<number> <pattern>` (for
  example `-n1` and `-n99`) plus the inline filters `--contains=`,
  `--no-contains=`, `--merged=`, and `--no-merged=`. Malformed `-n...` tokens
  and tag writes/deletes/signing remain rejected, so `queries` no longer needs
  single-command `args` or split `-n` tokens for these read-only listings.

## 2.9.5 — 2026-12-27

- **One-sided refspecs no longer hide push retries.** `localPathTargets()` now
  checks only the repository positional of `push`, `fetch`, `pull`, and
  `ls-remote` for a local path; refspecs such as `refs/tags/v1` and
  `refs/heads/feature` are no longer misclassified as local targets. A
  transient network failure during a non-destructive push that includes such a
  refspec now triggers the normal one-time proxy retry, `[push-attempt …]` /
  `[push-retry: …]` markers, and the detected-proxy hint again. Local-path
  repositories keep their local-transport classification and are still not
  retried.

## 2.9.4 — 2026-12-27

- **Failure hints ignore successful command output.** Text-based failure
  classification now requires a failed result: `buildFailureHints()` gates its
  local-transport, sandbox-path, 403, non-HTTPS, and authentication-text
  hints; `isNetworkFailure()` ignores successful runs; both
  `buildCredentialHint()` call sites skip successful runs; and
  `isWorkspaceLabelFailure()` ignores results that exited 0. Successful
  `git diff` / `log` / `show` / `blame` output containing error-shaped text
  (for example `unable to unlink old ...`, `Authentication failed`, `403`, or
  `Permission denied`) no longer appends `[hint: ...]` blocks. Retry-success,
  push-retry, and partial-push notes still appear on successful runs, and real
  failures keep the same hints.

## 2.9.3 — 2026-12-27

- **Smaller model-facing prompt; no runtime behavior changed.** The standalone
  `tool:git` system-prompt section is now the `git` tool's `guidance`
  (`section: "tool:git"`, order `TOOL_PWSH`), so DSH renders it only while the
  scope can call the tool. The tool description, parameter descriptions, and
  guidance were deduplicated while keeping the command allowlists, batch/chain
  limits, push-retry and destructive-push exceptions, sandbox escalation, and
  compaction rules. The bundled skill descriptions were shortened to fit DSH's
  500-character skill-catalog cap (`git-usage-report`: 565 → 351 characters;
  `windows-workspace-write-repair`: 878 → 466), preserving their trigger
  phrases and the full-access approval requirement. Under DSH's
  4-characters/token estimate, the fixed prompt cost for the tool schema,
  guidance, and both skill catalog entries drops from about 1,993 to 1,398
  tokens on Windows, and a test now guards the schema+guidance budget.

## 2.9.2 — 2026-12-26

- **The usage report leads with actual usage; compaction is supporting
  detail.** `Output compaction` again comes after `Push proxy retries`
  instead of opening the report, and `git-usage-report` now tells the model
  to open with call volume, dominant modes, and the largest error class,
  mentioning compaction only as at most one short clause. Compaction counts,
  limitations, and savings stay in that section.
- **Spill token-savings estimation works under DSH's sandboxed shell temp.**
  The analyzer previously accepted only spills directly inside the analyzer
  process's `os.tmpdir()`. DSH's shell tooling points `TEMP`/`TMP` at a
  per-session temp subdirectory while the Host git tool writes spills to the
  real user temp directory, so Host spills were rejected as unreadable. Spill
  lookup now accepts regular `dsh-git-compact-*.txt` files contained in the
  user's system temp directory (`%LOCALAPPDATA%\Temp` on Windows, `/tmp` on
  POSIX) or the shell session temp directory, verified with realpath
  containment, while still rejecting missing, expired, oversized, symlinked,
  or out-of-temp files. README current-version lines are synced to 2.9.2.

## 2.9.1 — 2026-12-26

- **Bundled skill guidance fixes; no runtime or tool behavior changed.**
  `windows-workspace-write-repair` now tells the agent to use the bundled
  Node.js path from `load_workspace_dependencies` when `node` is not on
  `PATH`, names the DSH one-shot `pwsh` `sandbox_permissions:
  "danger-full-access"` + `justification` approval path, and describes the
  repair script accurately (each failure is recorded while remaining items
  continue; exit code 1 also covers directory-access check failures; use the
  same Node.js runtime for the apply call). `git-usage-report` now says exit
  code 4 means an older Node without `zlib.zstdDecompressSync` (a missing
  `node` is a shell failure, not exit 4), points to the bundled Node.js path,
  and states that retry counts depend only on `[push-retry: ...]` (legacy
  `[first-push-attempt: ...]` and newer `[push-attempt N]` archives count the
  same). The README and README.zh current-version lines now report 2.9.1.

## 2.9.0 — 2026-12-26

- **Destructive pushes are never retried automatically.** A standalone `push`
  and a chain trailing `push` carrying `--force`/`-f` (including short-option
  clusters), any `--force-*`, `--delete`/`-d`, `--mirror`, `--prune`, a `+`
  forced refspec, or a `:` deleting refspec skip the automatic retry: no proxy
  is discovered or probed, the first failure is returned, and a stable
  `[push-retry-skipped: destructive push (…); not retried automatically. Check
  the remote refs read-only before retrying.]` line is appended instead of the
  misleading "no usable proxy" hint. Values of `-o`/`--push-option`, `--repo`,
  `--receive-pack`, and `--exec` are skipped; positional arguments after `--`
  are classified by their own `+`/`:` prefix; long-option prefixes and unknown
  `--force-*` names are treated conservatively; `--dry-run`/`-n` (even with
  force) keeps the normal retry because it never updates the remote.
- **Retry output is ordered by attempt.** A retried standalone or chain
  trailing `push` now shows `[push-attempt 1] <first error>` (URL userinfo
  redacted) before `[push-attempt 2: retried via …]` and the retry result,
  followed by the stable `[push-retry: …]` outcome line; when the retry cannot
  start, the output remains under `[push-attempt 1]`. The old
  `[first-push-attempt: …]` line is no longer emitted; archives recorded before
  2.9.0 still parse through the unchanged `[push-retry:` marker.
- **Compaction reporting shows the current setting and real savings.** The
  bundled `git-usage-report` script's `Output compaction` section (now the
  first report section) opens with the currently effective `compactOutput`
  value, its source (explicit `--compact-output`, the selected profile's
  `cordis.patch.yml` `git-tool` / `include: git-tool` row, or plugin default),
  and the effect of that value, then reports compactable calls, observed
  compaction markers, and an estimated token saving. It adds `--profile` and
  `--compact-output` options, corrects the compactable-call scope to successful
  `args`/`queries` calls containing at least one `status`/`log`/`diff`/`show`
  command (`push`, `add`, `chain`, and failed calls are excluded), pairs each
  marker with its command block (queries included), and reads only regular
  `dsh-git-compact-*.txt` spill files directly inside the system temp
  directory; missing, expired, oversized, or invalid spills are counted and
  never guessed as zero. Omitted-`compact` calls are labeled with the current
  setting while the observed compacted count comes from markers;
  unconfirmable values (multiple profiles, `--patch`, bundle overrides,
  anchors/tags/flow YAML) report "unconfirmed".
- **Version bump and checks.** Version 2.9.0; `package.json` adds a `test`
  script running all plugin test files; README, Chinese README, skill body,
  locales, and the repository CHANGELOG are updated.

## 2.8.0 — 2026-12-25

- **Push retries once through a usable proxy.** A standalone `push` (`args`)
  and a `chain` trailing `push` now retry once automatically when the first
  attempt fails with a transient network error (connection reset, TLS
  interruption, timeout, unreachable port) and a usable proxy is available.
  Configured `fallbackProxy` / `DSH_GIT_FALLBACK_PROXY` still win over system
  discovery (`HTTPS_PROXY` and friends, Windows WinINet); set plugin config
  `systemProxy: false` to skip system discovery. An explicit proxy already in
  `args` is reused for the single retry and never overridden; without a usable
  proxy the first failure is returned unchanged and the hint explains that the
  push was not retried. Non-transient failures (authentication, rejected
  pushes, hook declines, certificate verification errors), local-path pushes,
  sandbox denials, and local-chain failures never trigger a retry, and local
  chain steps are never re-run (credentials remain scoped to the push
  invocation).
- **Retry results are transparent and machine-readable.** A retried push adds a
  stable `[push-retry: …]` line naming the proxy source (`configured fallback
  proxy`, `detected proxy`, or `explicitly supplied proxy`) and whether the
  retry succeeded or is still failing; when the retry still fails, the retry's
  error is shown and `[first-push-attempt: …]` preserves the first error (URL
  userinfo redacted). Failed system-proxy probes are no longer cached, so a
  later retry can still discover a proxy that became available.
- **Per-call `pushProxy` for a chain trailing push.** `chain` accepts an
  optional `pushProxy` string only when the last link is `push`; it becomes
  `-c http.proxy=…` on that push invocation only, is never written to Git
  config, and is not echoed in the chain label.
- **Hints and usage reports follow the new behavior.** The network hint no
  longer tells the model to prepend `-c http.proxy=...`; the tool prompt and
  description explain automatic push retries and `pushProxy`. The bundled
  `git-usage-report` now reports standalone push calls with a manual proxy
  prefix (and share), chain trailing pushes, push auto-retry counts, and
  auto-retry success rate, parsed from the stable `[push-retry:` marker.

## 2.7.0 — 2026-12-25

- **Network timeouts get proxy hints.** A timed-out network command now counts
  as a network failure, but only for `NETWORK_COMMANDS` and non-local targets:
  timed-out `args` network calls and trailing `chain` `push` calls resolve the
  configured/system proxy and include its source in the hint even when no retry
  happened. Local command timeouts never get a network hint.
- **Retry results follow the final state, and more transport signatures are
  recognized.** `ls-remote` / `fetch` retry notes now report "still failing" vs
  "succeeded" from the final result (exit code, timeout, abort, sandbox denial
  or runner failure) instead of matching text. `TLS connect error`, `unexpected
  eof while reading`, and `curl 35` / `curl 56` are now transient network
  signatures; certificate verification failures (`SSL certificate problem`,
  unable to get local issuer certificate, self-signed certificate, `certificate
  verify failed`) are never classified as transient and are not retried.
- **Chain tail push failures explain the remote state.** A trailing `push` that
  fails or times out now counts as failed and states that local steps already
  took effect while remote state is unconfirmed, so remote refs should be
  checked read-only (for example `["ls-remote","origin"]`) before retrying. A
  push that never started says the remote is unchanged. Neither case prints the
  local-chain "Inspect the index and worktree" footnote; local middle-step
  failures keep it.

## 2.6.0 — 2026-12-20

- **Windows sandbox access provisioning (`workspaceProvisioning`, default
  `"auto"`, `"off"` to disable).** On Windows `workspace-write` the tool now
  prepares the two sandbox prerequisites Git needs, while still running Git
  inside the same sandbox:
  - before any confined Git command, checks effective `WRITE_DAC` and
    `WRITE_OWNER` on the workspace root and, only when FullControl is missing
    and `WRITE_DAC` is available, adds a current-user FullControl allow ACE on
    that directory (through the new shared PowerShell helper) and verifies the
    result, so the first command no longer fails with
    `sandbox-local: windows-acl workspace grant failed: ... SetNamedSecurityInfoW failed (Win32 5)`;
  - for commands that can write the Git directory, validates a linked
    worktree's `.git` pointer layout and grants the workspace capability ACE
    (same `S-1-4-…` SID and mask as DSH), the container-only ambient-delete
    deny, and the Low mandatory label to the external Git directories,
    existing child directories, and non-object files. Existing descendants are
    applied explicitly because Windows does not propagate
    `SetNamedSecurityInfoW` changes to pre-existing children (DSH #9559);
    loose object files and reparse points are skipped. Granting the root alone
    used to leave `git add`/`commit` failing on `index.lock`. Verified with
    `icacls`; a per-user temp marker plus re-checked roots lets later plugin
    processes skip the walk;
  - failures are reported as an appended `[note: ...]`; a sandbox preparation
    error from `ctx.shell`/direct execution triggers one forced root-access
    repair and retry. The profile helper call only runs when a grant is
    actually needed.
- **Windows repair engine and skill now check directory write rights too.**
  `assets/repair-workspace-labels.mjs` dry-run reports `Directory access:
  checked / missing / repaired / failed` from effective `WRITE_DAC` and
  `WRITE_OWNER`, and `--apply` grants FullControl on affected directories
  before setting labels; otherwise a directory with only owner-implicit
  `WRITE_DAC` still couldn't set its Low label. The new
  `assets/windows-sandbox-access.ps1` helper (Windows PowerShell/.NET, no
  external modules) preserves owners and existing DACL entries. The skill body
  documents both failure shapes.
- **Sandbox failure hints corrected.** The sandbox-path hint no longer claims
  the target has a "higher integrity label"; it names missing Low labels/DACL
  write grants, linked-worktree Git directories outside the workspace root,
  the effective-rights precondition, and both `workspaceLabelRepair` /
  `workspaceProvisioning` options.
- **One-shot `sandbox_permissions` escalation now works on the git tool.**
  The tool schema now declares `sandbox_permissions` (`workspace-write` /
  `danger-full-access`) and `justification`; the pair is validated before any
  work, resolved through the Host approval service
  (`ctx.approval.request`) before policy resolution, and only an
  `allowed-once` outcome widens that single call's policy (so its shell/direct
  execution, credential injection, and chain path checks follow the approved
  mode). Rejected, cancelled, unavailable, unpaired, or unknown outcomes throw
  before Git runs. Requests for the effective or a narrower mode are no-ops;
  previously the schema did not declare the fields, so a `danger-full-access`
  retry silently ran under the original sandbox.

## 2.5.3 — 2026-12-20

- **Push routing clarified in the routing prompt (no execution change).**
  The network-command sentence no longer lists `push` among the commands
  that always use `args`; it now states that `push` uses `args` only when
  it stands alone, so the list no longer contradicts the chain-final
  `push` rule stated in the same prompt.

## 2.5.2 — 2026-12-20

- **Routing prompt corrections (no execution change).** The `tool:git`
  system-prompt section now generates platform-conditional text: batch modes
  are offered only on Windows, and other platforms are told to use `args`.
  The hand-listed `queries` command enumeration (whose hyphenated shorthand
  did not match the validated argv forms) is replaced by a pointer to the
  tool description allowlist; "combine all checks" is replaced with
  up-to-the-limit plus split-across-calls guidance; the compaction default
  is qualified by the `compactOutput` config; and `chain` now states that
  earlier successful steps are not rolled back. The prompt also states the
  exactly-one-of `args`/`queries`/`chain` rule, and the unconditional
  release example becomes a clean-worktree, fits-the-limit version.

## 2.5.1 — 2026-12-20

- **Display metadata for the bundled skill rows.** The
  `dsh-git-operations/git-usage-report-skill` and
  `dsh-git-operations/workspace-repair-skill` rows now export their own
  localized `locale/*.json` metadata (`meta.title` and `meta.description`) and
  the package ships the nested locale files, so Plugin Manager shows a title
  and description for every component instead of the raw package row name.

## 2.5.0 — 2026-12-20

- **Default `chainMax` raised from 4 to 8.** A `chain` call now accepts up to 8
  dependent local write steps by default (still configurable 1–8 through
  `chainMax`, and an optional final `push` still counts toward the limit).
  `batchMax` keeps its default of 4. The routing prompt, tool description, and
  validation errors pick up the new default from `CHAIN_MAX`; the README and
  the bundled usage-report skill body reflect it.

## 2.4.0 — 2026-12-20

- **English-only model-facing output.** Failure hints, retry notes, sandbox
  markers, batch/chain `not run` and footnote text, compaction omission markers,
  workspace-label hints/notes, and the bundled repair skill description are now
  English, matching the routing prompt and tool description. Hints were also
  shortened to a diagnosis plus an action (for example the sandbox-path hint no
  longer repeats the DSH issue numbers in every result; the README keeps them).
  Compaction omission markers use singular/plural counts
  (`[... N lines omitted]`, `[... N commits omitted]`, `[... N files omitted]`).
- **One-chain release example in the routing prompt.** The `git` system prompt
  notes that a release fits in one `chain`: `switch main`, `merge --no-ff
  <branch>`, `tag -a <name> -m <msg>`, then a final `push --follow-tags`.

## 2.3.1 — 2026-12-19

- **Modular source layout.** `index.js` (2,715 lines) is now a thin entry that
  keeps the plugin metadata and the public export surface; the implementation
  lives in 17 focused modules under `lib/` (argument/option policy, batch and
  chain validation, shell command construction, credentials/URLs, failure
  hints/proxy discovery, workspace-label repair, direct argv execution,
  compaction/rendering, and the tool flow). The bundled usage analyzer imports
  the compaction marker from its module instead of the plugin entry. `files`
  ships `lib/`; tool behaviour is unchanged.
- **Proxy lookup no longer fails the call when `reg` cannot spawn.** Windows
  proxy detection is best-effort: a blocked or missing `reg` now reads as
  "no system proxy" instead of rejecting the Git execution on a network
  failure.

## 2.3.0 — 2026-12-19

- **Network and permission hints outside confined Windows.** `buildFailureHints`
  no longer suppresses every hint when the session is not a confined Windows
  sandbox: network/proxy, 403 permission, authentication, and partial-push
  hints now appear in full access and on every platform. Only sandbox path,
  credential-helper, and local-transport hints remain gated to confined
  Windows sessions.
- **Accurate proxy hints, with a labeled example fallback.** Network failures
  now resolve a proxy lazily from `fallbackProxy`, `DSH_GIT_FALLBACK_PROXY`,
  `HTTPS_PROXY`/`HTTP_PROXY`/`ALL_PROXY`, or the enabled Windows per-user
  WinINet proxy. A detected proxy is embedded in the copyable hint (proxy
  credentials are never exposed); when none is known the hint clearly labels
  `http://proxy.example:8080` as an example. Hints include both `push` and
  `fetch` examples.
- **Read-only network retries in every permission mode.** `ls-remote` and
  `fetch` transient failures retry once regardless of sandbox mode and use the
  configured or detected proxy when available; `push` and `clone` remain
  non-retrying and report the proxy-aware hint instead.

## 2.2.6 — 2026-12-19

- **`git branch` listing filters accepted in read-only batches.** `queries`
  now accepts `branch --merged`, `--no-merged`, `--contains`, and `--points-at`
  with their commit/object value written either as `--flag=<value>` or as the
  following argument (for example `["branch", "--no-merged", "main"]`), which
  the validator previously rejected as a bare positional name. These filters
  imply listing, so patterns after them still cannot create or move branches;
  mutating flags remain rejected. Prompted by a validation rejection observed
  in the day's git-usage report.

## 2.2.5 — 2026-12-19

- **License footer in READMEs.** README.md and README.zh.md now end with a
  short MIT license link to the repository `LICENSE`. Patch version bump
  alongside the same license-footer update across all repository plugins; no
  runtime behavior changed.

## 2.2.4 — 2026-12-19

- **README rewritten for clarity and shorter reading.** Merged the repeated
  call-mode, usage, before/after and limits sections; moved the installed
  effects to the top; kept the concrete credential, compaction, repair, failure
  and bundled-skill details; condensed the exhaustive read-only/chain
  allowlists and removed low-level internal implementation notes. Fixed the
  stale claim that the plugin never changes permissions (`workspaceLabelRepair:
  "auto"` and the repair skill are explicit exceptions). No runtime behavior
  changed.

## 2.2.3 — 2026-12-19

- **README opens with the installed effects.** The top of both READMEs now
  states directly: Git works inside the current `workspace-write` permission
  without repeated escalation prompts; batching, chains, compaction and the
  Windows direct-argv path save time and context Tokens; Windows workspace
  write-label failures (`Permission denied` / `unable to unlink old ...:
  Invalid argument`) are explained and handled via the bundled repair skill or
  opt-in `workspaceLabelRepair: "auto"`. No runtime behavior changed.

## 2.2.2 — 2026-12-19

- **No hardcoded proxy in hints or docs.** Removed the machine-specific
  `DEFAULT_PROXY = http://127.0.0.1:7897` constant; `buildNetworkHint()` now
  uses a placeholder and a generic example (`http://proxy.example:8080`) and no
  longer assumes a localhost port or `github.com:443`. The READMEs use the same
  generic placeholder. Automatic proxy retry still only uses an explicitly
  configured `fallbackProxy` / `DSH_GIT_FALLBACK_PROXY`.

## 2.2.1 — 2026-12-19

- **Clearer component names and plugin detail copy.** The `git-usage-report`
  provider moved from `skill.js` / `dsh-git-operations/skill` to
  `git-usage-report-skill.js` / `dsh-git-operations/git-usage-report-skill`, so
  its component name says which skill it provides instead of reading like a
  generic owner of all skills. The old `./skill` export remains as a
  backwards-compatible alias. The plugin detail descriptions in
  `locale/en.json` and `locale/zh.json` are shortened and now end by pointing
  to the README.

## 2.2.0 — 2026-12-19

- **New bundled Skill: `windows-workspace-write-repair`** (third plugin row,
  independent from the git tool and usage-report skill). Its metadata describes
  the broad Windows `workspace-write` failure class — `Access is denied`,
  `Permission denied`, `unable to unlink old ...: Invalid argument`, and
  replace failures from git, shell, build tools, package managers, or editors —
  so it remains discoverable even when the git tool is not in use. The body and
  the shared `assets/repair-workspace-labels.mjs` script diagnose with a
  read-only dry run and repair only after one explicit full-access approval:
  grant the current user full control where needed, set `(OI)(CI)L` on
  directories / `L` on files, verify each change, never delete/change contents,
  skip symlinks, and stay inside the workspace root.
- **Plugin-level detection and opt-in repair:** new config
  `workspaceLabelRepair: "detect" | "auto" | "off"` (default `"detect"`).
  `detect` recognizes the missing-label Git failures on Windows
  `workspace-write` and appends a hint referencing the bundled skill/config.
  `auto` runs the shared repair engine before worktree-mutating Git commands
  (and any `chain`), once per workspace/repository, then continues the command
  and reports the repaired count. `off` disables both. Detection never changes
  permissions. Tool tests: 150 → 154; new workspace-repair tests: 7.

## 2.1.2 — 2026-12-19

- **Review fixes for compaction and chain trailing push.**
  - `compactResultForCommand` no longer compacts stdout the host already
    truncated (`stdout.truncated`), avoiding a second misleading "full output"
    spill built from truncated text; batch compaction is skipped when the
    batch result is truncated.
  - The unified-diff summary parser now tracks hunk state, so `---`/`+++`
    content lines inside a hunk are counted as removed/added lines instead of
    overwriting the file path and counts.
  - Chain trailing `push` now rejects `--receive-pack`/`--exec`/`--repo`,
    `file://` remotes, and local path targets outside the workspace (or cwd
    repo under full access), including Windows drive-relative forms such as
    `C:..\outside`. `-o`/`--push-option` values and later refspecs (including
    `file:main`) are no longer misclassified as path targets; `file:` is
    rejected only in the repository position. The new path tests are gated to
    Windows so the suite stays green on POSIX.
  - A trailing `push` that fails to start no longer drops the local chain's
    result: its error is reported in the push block and counted as failed;
    local marker desync and PowerShell-7 fallback explicitly mark the push
    `not run`.
  - Compact spill files are written directly into the temp directory with a
    random name, `wx` create flag, and mode 0600 (no fixed shared directory),
    and files older than 24 hours are pruned at most once per hour.
  - `git-usage-report`: rejected calls no longer inflate `chainTrailingPush`
    or compaction counts; the spill marker is shared from `index.js`; the
    analyzer is importable (`runAnalyzer`) and has a fixture test; its CLI
    entry guard compares real paths so symlink/junction invocations still
    print the report; the skill test imports the analyzer only when zstd is
    available. Tool suite: 140 → 150 tests; skill suite: 6 → 7 tests.
  - README Limits wording no longer claims chain always uses the shell
    executor; chain push validation is documented.

## 2.1.1 — 2026-12-19

- **Fixed: `git log` with `--stat` / `--numstat` / `--name-only` / `-p`
  and other extended output is no longer collapsed to one-line commits.**
  Compaction used to detect the default/medium commit shape and discard every
  stat, numstat, name-only, and patch line (leaving only `<short-hash>
  <subject>` plus the spill path). Extended log output is now detected from
  both the command flags and the output sections: it is passed through
  unchanged up to 60 lines and only line-capped beyond that, while ordinary
  medium-format `log` still compacts to one line per commit. Tool suite:
  137 → 140 tests.

## 2.1.0 — 2026-12-19

- **Bundled `git-usage-report` skill refreshed for the 1.6–2.0 tool changes.**
  - Skill body and description now cover the optional trailing `push` in
    `chain` (including its separate credentialed invocation and latency
    implication), output compaction (`compact: true` / `compact: false` /
    omitted, and the `[output compacted` spill marker), and the new validation
    errors (`only a final push …`, `chain push command is not allowed`,
    `compact must be a boolean`).
  - The analysis script reports `compaction` counters (compactable `args` /
    `queries` calls, explicit true/false, omitted, results carrying the spill
    marker) and `chainTrailingPush` in adoption; Markdown output gains a
    "chains ending in push" adoption row and an "Output compaction" section
    noting that archives do not record the plugin version or profile config.
  - Skill contract test asserts the new body sections (6 skill tests).

## 2.0.0 — 2026-12-19

- **Breaking (model-facing schema): optional `compact` parameter, compaction on
  by default.** The `git` tool schema now accepts `compact: boolean` (validated
  by `validateArgs`; non-booleans rejected). For `args` and `queries`:
  - `compact: true` forces compaction for that call;
  - `compact: false` returns raw output for that call;
  - omitted uses plugin config `compactOutput`, whose default is now `true`
    (set `compactOutput: false` in the profile to restore the old
    raw-by-default behavior).
  `chain` ignores `compact`. The system prompt and tool description now tell
  the model that compaction is on by default and that `compact: false` opts
  out. This follows the frozen-schema policy (schema additions are breaking),
  hence the major bump.
- Tool suite: 133 → 137 tests, covering default-on compaction, the profile
  default, `compact: false` / `compact: true` overrides for `args` and
  `queries`, non-boolean rejection, and schema exposure.

## 1.6.0 — 2026-12-19

- **Optional output compaction.** New plugin config `compactOutput: true`
  (default off, tool schema unchanged) compacts the model-facing output of
  read-only Git commands in `args` and `queries`:
  - `status` keeps at most 20 lines and appends a staged/unstaged/untracked/
    unmerged count summary to the omission line.
  - `log` collapses default/medium output to one line per commit
    (`<short-hash> <subject>`) and caps the result at 10 commits (or 10 lines
    for already one-line output).
  - `diff` / `show` outputs over 60 lines are replaced by a per-file
    `path | +A -D` summary plus the first 15 lines of the original diff as a
    preview; `show` keeps at most 20 header lines.
  - The uncompacted stdout/stderr is written (URL userinfo redacted) to a
    temp spill file named by `[output compacted: stdout (full output: …)]`;
    a spill-write failure falls back to the raw output. stderr and all other
    commands are untouched.
- **A `chain` may end with one `push`.** The local links still run in one
  fail-fast PowerShell without credentials; only after every local link exits
  0 does the trailing `push` run as its own sandboxed Git invocation with the
  normal Host credential injection, remote resolution, timeout and
  partial-success reporting. A local failure marks `push` as `not run` and
  never executes it; `push` is rejected in any other chain position or as the
  only link, and still counts toward `chainMax`. No other network command is
  allowed in a chain.
- Tool prompt, tool description, README.md, and README.zh.md document both
  changes. Tool suite: 112 → 133 tests.

## 1.5.1 — 2026-12-16

- **Closed three batch-mode escape hatches.** `cat-file` now rejects every
  `--batch*` form, including `--batch=<format>` and `--batch-command=<format>`;
  `blame --contents` and `ls-files -X` / `--exclude-from` /
  `--exclude-per-directory` are rejected because they can read files outside
  the workspace or object database. The batch-only `-X` rejection leaves
  `chain` merge options such as `-X ours` unaffected.
- **Outer cancellation now always reports `tool call aborted`.** When the abort
  landed while resolving the Git executable or confining the command, the raw
  `AbortError` could escape instead of the shared abort message.
- Deduplicated PowerShell command builders, push-URL advice, request field
  assembly, batch result rendering and environment construction; removed
  unused fields in the usage analyzer. Test suite remains 112 tests, with
  assertions covering the new rejected forms.

## 1.5.0 — 2026-12-16

- **Windows `args` direct argv fast path.** A single Git command now resolves `git` and runs through `ctx.sandbox.confine` + `ctx.subprocess.spawn` when those optional services exist, skipping the fresh PowerShell process while preserving the file-policy sandbox, timeout/kill, output caps and spill files, stdin, abort handling, sandbox denial and runner-failure classification, and the per-call credential environment. `queries`/`chain` keep their one-shell marker protocol; non-Windows and profiles without the services fall back to `ctx.shell`.
- **Network path improvements for push/fetch/clone.** Host remote resolution reads only the first positional remote while skipping option values (`--depth 1`, `-o ci.skip`, …), resolved remote URLs are cached in memory for 60 seconds per repo/remote/direction with userinfo stripped, and an optional `fallbackProxy` config / `DSH_GIT_FALLBACK_PROXY` environment value lets the existing transient-failure retry for `fetch`/`ls-remote` use `-c http.proxy=…` without overriding an explicit proxy. `push` and `clone` remain non-retrying; credentials are still looked up per call and never cached.
- **Expanded batching and chain support.** `queries` accepts `for-each-ref`, `ls-tree`, `show-ref`, `describe`, `shortlog`, `name-rev`, `blame`, single-ref read-only `symbolic-ref`, display-only `reflog`, and explicit-object `cat-file` (rejecting `--batch*`, `--stdin`, `--filters`, and `reflog` write forms); `chain` allows safe `branch -d`/`--delete` while rejecting `-D`/`--force` and rename/copy forms. Batch and chain limits are configurable through `batchMax` / `chainMax` (default 4, clamped 1–8), and the routing prompt/tool description now push multi-call read steps into one `queries` call.
- Tool suite: 91 → 112 tests; direct path, proxy fallback, URL cache, new whitelist forms, chain branch deletion, and configurable limits covered.

## 1.4.4 — 2026-12-14

- **Documentation and dead-code cleanup, no behaviour change.** The README version line had drifted to 1.1.0 and now tracks the package version; a misplaced comment above `isAllowedChainCommand` and one unreachable stdin check inside the file-option validation are removed (the reachable `-F -` rejection above it is unchanged).

## 1.4.3 — 2026-12-13

- **Declares `engines.dsh: ">=0.3.0-rc.1"`.** The bundle shipped with no engine floor at all, so a Host that predates the surface it is exercised on installed it without a word — and, without the `sandboxPolicy` service, `cwd` fencing silently falls back to the shell sandbox alone.
- **This is a declaration, not an install-time block.** Verified on DSH 0.3.0-rc.1: a probe tarball of this bundle declaring `engines.dsh: ">=9.9.9"` installed through `install_bundle` with no warning or rejection, and the `git` tool kept serving calls afterwards. Treat the floor as the version line the bundle is supported on; DSH does not refuse the install.
- Tool suite unchanged (91 tests): the change is manifest metadata.

## 1.4.2 — 2026-12-13

Widens the read-only batch whitelist using rejections observed in one day of real use.

- **`check-ignore`** is accepted in `queries`. It only reports which `.gitignore` rule matches a path and never opens the file, so at least one path argument is required and `--stdin` stays rejected: the batch runner supplies no stdin, so that form would block instead of failing fast.
- **`branch --all` / `--remotes`** are accepted in `queries` as listing flags. `branch --list --all <glob>` was rejected before because only the short `-a` form was whitelisted; a bare branch name after them is still a mutation target and stays rejected.
- Tool suite: 90 → 91 tests. Both new gates were inverted once (drop the command, drop the flag) to watch the suite fail before restoring them.

## 1.4.1 — 2026-12-13

- **Renamed the bundle from `dsh-git-tool` to `dsh-git-operations`.** The old
  name sat next to several git plugins in the ecosystem (`dsh-git-tools`,
  `dsh-git`); the new name describes the scope. Patch rows and the skill
  subpath follow the package name (`dsh-git-operations/skill`); the registered
  tool name and its behaviour are unchanged.

## 1.4.0 — 2026-12-13

Four functional gaps found by a fresh source review, plus one vulnerability that review surfaced.

- **Fixed: separate-form file options escaped path validation.** `commit -F ..\..\secret.txt` (also `--file`, `-t`, `--template`) skipped the workspace fence because only inline values were validated; an out-of-workspace file could be read into a commit message. File-option values are now always validated as paths, inline or separate, and `-F -` (stdin) is rejected.
- **`chain` accepts `tag` (creation) and `stash push/pop/apply`.** Deleting (`-d`), signing (`-s`), editing, and interactive `--patch` are rejected; `clear`/`drop`/`create`/`branch` never run in a chain.
- **Batch modes work in any Windows session, including full access.** The speed win comes from sharing one shell process, not from confinement. Under full access, chain paths are validated against the cwd repository instead of the session workspace, so repos outside the workspace keep working.
- **A hard `timeoutMs` kill now retries once for `fetch`/`ls-remote`.** Previously only git-reported transient signatures (curl 28) retried; a timeout left exitCode null and never retried.
- **`core.quotepath=false` is set for every invocation**, so non-ASCII paths print literally instead of octal escapes the model cannot copy back.
- Tool suite: 86 → 90 tests.

## 1.3.0 — 2026-12-13

Closes the last two observed read-only rejections.

- **`ls-files`** is accepted in `queries`; it only reports index and worktree contents.
- **`config`** is accepted only in query form: an explicit `--get`, `--get-all`, `--get-regexp`, or `--list` flag is required. `--add`, `--unset*`, `--replace-all`, `--rename-section`, `--remove-section`, `--edit`, and `--file`/`--blob` stay rejected, so a bare `git config key value` can never slip through as a write.
- Tool suite: 85 → 86 tests.

## 1.2.0 — 2026-12-12

Widens the read-only batch whitelist based on observed rejections.

- **`rev-parse`** is accepted in `queries`; it only prints derived values.
- **`worktree list`** is accepted, including `-v`, `--porcelain`, `-z`, and `--expire`. Every other worktree subcommand (`add`, `remove`, `move`, `prune`, `repair`, `lock`, `unlock`) stays rejected because it mutates the repository or worktree metadata.
- Tool suite: 84 → 85 tests, covering the new accepted forms and the rejected mutations.

## 1.1.0 — 2026-12-12

Bundles a second plugin row: the `git-usage-report` skill.

- **New skill `git-usage-report`.** Registered by `skill.js` through `ctx.skills.registerProvider()`, with the body and analysis script under `assets/`. It reports call volume, the `args` / `queries` / `chain` split, command mix, errors grouped by real error text, round-trip latency, and batching adoption (for example `add → commit` as one chain versus two separate calls).
- **Two rows, one package.** `cordis.patch.yml` now inserts both `git-tool` and `git-usage-report`; each can be disabled independently, and a profile without the skills service still gets the git tool.
- **Read-only analysis.** `assets/analyze-git-usage.mjs` reads DSH session archives and never writes to them. It needs Node 22.15+ for zstd and exits 4 with a clear message on an older runtime.
- **Tests.** `tests/skill.test.mjs` covers the provider contract, the resource base, and body loading (6 tests); the tool suite is unchanged at 84.

## 1.0.0 — 2026-12-11

First stable release. The model-facing schema (`args` / `queries` / `chain` plus `cwd`, `timeoutMs`, `stdin`) is now frozen; changes to it will be treated as breaking.

### Call modes

- **`args`** — one Git command, unchanged from the first release.
- **`queries`** — up to 4 independent read-only commands share one shell process on confined Windows sessions. Results are split per command with individual exit codes; a failed command does not stop the others. Measured on one machine and repository: 4 separate invocations 3418 ms median vs one batched invocation 1746 ms, about 1.96×.
- **`chain`** — up to 4 dependent local write commands in one shell process, stopping at the first non-zero exit. Later commands are reported as `not run` and never receive an invented exit code. Network commands are rejected because a credential is scoped to a single invocation.

### Sandbox and credentials

- Windows: OpenSSL TLS backend so HTTPS works at Low integrity where Schannel cannot acquire credentials.
- The Host looks up the stored credential for the target HTTPS host and injects a host-scoped `Authorization` header for that one call, carried in `GIT_CONFIG_*` environment variables rather than argv.
- Credential lookup runs against a temporary copy of the global Git config so Git Credential Manager cannot persist provider settings into the real `~/.gitconfig`.
- A failed lookup is now reported separately from a missing credential.

### Failure diagnosis

- `403 ... denied to <user>` is stated as "authenticated but no rights", not as a failed login.
- `<path>: Permission denied` is explained as a sandbox/integrity problem with two concrete remedies, replacing the contradictory "Git must write inside the session workspace" message.
- Transient network failures retry once for `ls-remote` and `fetch`; `push` is not retried but says it can be retried, and shows a copyable proxy prefix.
- A push that updates the remote but fails to lock `refs/remotes/*` keeps Git's exit code 0 and gets a `[partial success: …]` line.
- Local-path and `file://` transports are reported as the `sh.exe` sandbox limitation they are, not as credential failures.

### Read-only whitelist

- `queries` and `chain` accept only explicit read-only or local-write forms. `tag` only in listing form, `stash` only `list`/`ls`, `branch` only listing flags, `remote` only `-v` and `get-url`.
- Global options that could redirect Git at another repository, config, or executable are rejected in bare and inline (`--opt=value`) form, including `--textconv`.
- `chain` rejects network commands, interactive editors, `--no-verify`, `--index`/`--3way`, and path arguments (inline or positional) that resolve outside the workspace.
- `switch -c <name>` is accepted as branch creation rather than mistaken for the global `-c` option.

### Output and test coverage

- One output boundary redacts credentials in remote URLs for every mode, including passwords containing `@` or `/`.
- Batch output is written to the same exit-code conventions as a single command; a marker desync returns raw output with an explicit marker instead of guessing segment boundaries.
- 84 unit tests.

## 0.1.0 — initial iteration

- Single `args` mode.
- Windows sandbox support: OpenSSL backend, Host credential injection, and the first set of failure hints.
