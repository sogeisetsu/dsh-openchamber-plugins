# Git operations

[![DSH compatible | 0.4.x (>=0.4.0-rc.1)](https://img.shields.io/badge/DSH_compatible-0.4.x_%28%3E%3D0.4.0--rc.1%29-4D6BFE?style=flat-square&logo=deepseek&logoColor=white)](https://github.com/deepseek-ai/deepseek-harness)

English | [中文](README.zh.md)

![Overview: use Git in workspace-write without repeated escalation](docs/overview.png)

**After installing this plugin:**

- **Use Git inside the current workspace permission.** The agent can run clone / fetch / pull / push and local Git in a `workspace-write` session instead of switching the session to full access — no repeated escalation prompts just to use Git.
- **Save time and Tokens on some Git work.** Batched read-only checks (`queries`) and local `chain` commands run their allowlisted commands directly per command on Windows when the Host exposes the optional sandbox/subprocess services (otherwise they share one shell); `chain` still fails fast and can end with one separate `push`. `status` / `log` / `diff` / `show` output is compacted by default with the full text written to a spill file, reducing context Token use. On Windows, single commands also use the direct argv fast path when available.
- **Get Windows workspace write-access issues handled too.** On Windows `workspace-write`, `workspaceProvisioning: "auto"` (default) prepares the Windows sandbox grant before Git runs: it makes sure the current user can install the workspace grant (`WRITE_DAC` and `WRITE_OWNER`) and extends the workspace capability grant to a linked worktree's Git directories outside the workspace root. If Git still fails to replace an existing workspace file with `Permission denied` or `unable to unlink old ...: Invalid argument`, the plugin recognizes and explains it and bundles the `windows-workspace-write-repair` skill; with `workspaceLabelRepair: "auto"`, it repairs missing labels before worktree-mutating Git commands.

It still runs Git inside the **same workspace sandbox** and never moves local writes into the Host process. The Host only changes the permissions the sandbox grant itself needs, through the provisioning/repair paths described below (`workspaceProvisioning: "off"` disables the automatic part).

Current version: **2.11.1** (see [CHANGELOG.md](CHANGELOG.md)).
This package installs three plugin rows: the `git` tool itself, a bundled **`git-usage-report` skill**, and a bundled **`windows-workspace-write-repair` skill** (see the bundled skill sections below). Each can be disabled independently.

## Contents

- [Requirements and compatibility](#requirements-and-compatibility)
- [Install](#install)
- [Usage](#usage)
- [Settings](#settings)
- [Limits and data safety](#limits-and-data-safety)
- [How it works](#how-it-works)
- [Bundled skill: `git-usage-report`](#bundled-skill-git-usage-report)
- [Bundled skill: `windows-workspace-write-repair`](#bundled-skill-windows-workspace-write-repair)
- [Uninstall](#uninstall)
- [License](#license)

## Requirements and compatibility

- DSH `^0.4.0-rc.1` (the 0.4.x line), declared through top-level `engines.dsh` and checked by DSH 0.4.0-rc.1 when installing or activating a plugin.
- Windows sessions with `workspace-write` for Windows sandbox access provisioning, workspace write-label repair, `queries`, `chain`, and the direct argv fast path; non-Windows sessions use `args`.
- The direct argv fast path requires the optional Host `sandbox` and `subprocess` services; without them the tool falls back to `ctx.shell` and its marker protocol.
- On Windows the sandbox confines children with a workspace-root capability SID and Low integrity, uses the OpenSSL TLS backend, and cannot run local paths or `file://` remotes (Git for Windows invokes those transports through `sh.exe`); use an HTTPS remote.
- HTTPS credentials must already exist in the Git Credential Manager store; save or refresh them under full access or sign in through GCM outside the sandbox.

## Install

```sh
dsh plugin --profile <profile> add dsh-git-operations@2.11.1
```

Install through **Plugins**, or `plugin_manager install_bundle` pointing at this directory or its tarball. It declares DSH `^0.4.0-rc.1` (the 0.4.x line) as the compatibility baseline through the top-level `engines.dsh` (DSH 0.4.0-rc.1 checks that field when installing or activating a plugin). The bundle inserts three rows (`git-tool`, `git-usage-report`, `windows-workspace-write-repair`), each independently disableable.

## Usage

### Quick start

Ask the agent to use Git; arguments are everything after `git`:

```json
{ "args": ["clone", "--depth", "1", "https://example.com/repo.git", "repo"] }
```

| Field | Meaning |
|---|---|
| `args` | One Git command as a string array, e.g. `["status", "--short"]`; the default mode. On Windows it uses a direct argv fast path when available. |
| `queries` | Up to `batchMax` (default 8, configurable 1–8) independent read-only commands in **one** shell process. Windows sessions, any permission mode. Mutually exclusive with `args` / `chain`; no stdin. |
| `chain` | Up to `chainMax` (default 8, configurable 1–8) dependent local write commands, **stopped at the first failure**; an optional single final `push` runs only after every local command succeeds. Windows sessions, any permission mode. Mutually exclusive with `args` / `queries`; no stdin. |
| `pushProxy` | Optional string for `chain` calls whose last link is `push`: a proxy URL (e.g. `"http://127.0.0.1:7890"`) applied as `-c http.proxy=…` to that trailing push only. Requires a chain ending in a trailing `push`; never written to Git config. The chain label keeps showing the caller's push arguments, not the proxy URL. |
| `cwd` | Working directory; defaults to the session workspace, and must be inside it while the sandbox is confined. |
| `timeoutMs` | Command timeout; the shell executor applies its default and cap. |
| `stdin` | Text written to Git's stdin, then closed; not allowed with `queries`. |
| `compact` | Optional boolean for `args` / `queries`: `true` compacts `status` / `log` / `diff` / `show` (full text goes to a spill file), `false` returns raw output; omitted uses plugin config `compactOutput` (default `true`). Ignored for `chain`. |
| `sandbox_permissions` | Optional one-shot escalation target (`"workspace-write"` or `"danger-full-access"`) for retrying a sandbox-denied Git operation; requires `justification` and asks the user for approval before the call runs with the wider mode. A request for the current mode or a narrower mode is a no-op. |
| `justification` | Required with `sandbox_permissions`: one sentence for the user explaining why this exact Git operation needs the wider access. |

`args` is for one command, `queries` for several independent read-only checks, and `chain` for dependent local writes. `queries` and the local part of `chain` run each allowlisted command directly when the Host exposes the optional sandbox/subprocess services, and otherwise share one shell; a trailing `push` in `chain` runs as its own sandboxed invocation with credentials scoped to that call. Results are labeled per command with exit codes; unrun or timed-out commands are marked explicitly, and a marker parse failure returns raw output plus a desync marker instead of inventing an exit code. Non-Windows sessions use `args`. `sandbox_permissions` + `justification` resolve through the Host approval service before policy resolution; only an `allowed-once` approval widens that one call, while rejected, cancelled, unavailable, or unpaired requests run nothing (no approval service means the escalated retry fails closed).

On Windows, `args` calls, `queries`, local `chain` commands, and a trailing `chain` `push` use a direct argv fast path when the host provides its sandbox and subprocess services: `git` is spawned directly under the same sandbox policy, timeout, output cap and denial classification, without starting a fresh PowerShell for each call. `queries` and the local part of `chain` run their allowlisted commands directly in sequence (chain remains fail-fast). Otherwise the tool falls back to the mounted shell executor and its marker protocol. A standalone child-process check on the development Windows host measured direct `git --version` at about 83 ms median versus about 599 ms through a fresh `pwsh -NoLogo -NoProfile -NonInteractive -Command`; end-to-end latency still depends on host startup and loaded extensions.

### What it solves

With only `workspace-write`, the agent could already edit files and run local Git, but network Git effectively required switching the session to `danger-full-access`. On Windows the sandbox lowers children to Low integrity, causing three problems:

1. **HTTPS authentication fails** because Schannel cannot acquire credentials at that integrity level (`SEC_E_NO_CREDENTIALS`).
2. **The credential helper cannot start** because Git for Windows invokes it through `sh.exe`, which cannot create a signal pipe in the sandbox; Git then reports the misleading `could not read Username`.
3. **Failures are easy to misread:** an in-workspace file can report `Permission denied`; `403 denied to <user>` looks like a login problem; a push can exit 0 even when local tracking refs were not updated; a flaky network fails silently or abruptly.

The plugin keeps the **same workspace sandbox**. For HTTPS it uses the OpenSSL TLS backend and a credential supplied by the Host for that one call; it classifies failures, annotates partial pushes, and retries network commands after transient failures: `ls-remote` / `fetch` always retry once, and a push (standalone or a chain's trailing push) retries once when a usable proxy is available — never when the push is destructive (force, delete, mirror, prune, or a forced/deleting refspec). Windows write-label failures are handled by detection by default, or by the opt-in repair described below.

### Credentials and network

- The Host (medium integrity) runs `git credential fill` for the target HTTPS host outside any repository, using a **temporary copy** of your global Git config so credential manager tools cannot write provider settings into the real `~/.gitconfig`.
- The credential becomes a host-scoped `http.<proto>//<host>/.extraHeader` for that one Git invocation, carried in `GIT_CONFIG_VALUE_n` environment variables — never in argv or logs. `credential.helper` is cleared so Git cannot fall back to the helper that cannot start in the sandbox.
- The credential must already exist in your Git Credential Manager store. If not, store it once under full access or sign in through GCM outside the sandbox; a rejected credential is reported as rejected, not as "not signed in".
- For `push`, the Host resolves the **push** URL and skips leading global options (`-c`, `-C`, `--no-pager`, `--git-dir=…`) when locating the command, so `-c http.proxy=… push …` is still recognized.
- Credentials are visible to the sandboxed Git process and its children for that call; only use the tool in workspaces you trust. The plugin keeps no credential cache. SSH remotes do not use this path, and extra sources (`GIT_ASKPASS`, environment-variable tokens) are intentionally not implemented.
- Resolved remote URLs are cached in memory for 60 seconds per repository/remote/direction, with any embedded userinfo stripped and an entry cap; the cache stores URLs, not credentials. For `fetch` / `push` / `pull` / `ls-remote`, the first positional remote is read (option values such as `--depth 1` are skipped); `push` also honors `--repo <value>` / `--repo=<value>`; `ls-remote --get-url` never triggers a credential lookup; a refspec like `HEAD:main` is never probed as a remote name. The upstream remote name resolved for a branch is cached for 60 seconds too.
- Optional proxy discovery: `fallbackProxy` (plugin config), `DSH_GIT_FALLBACK_PROXY`, the usual `HTTPS_PROXY`/`HTTP_PROXY`/`ALL_PROXY` variables, and on Windows the per-user WinINet proxy (when enabled) are resolved lazily on a network failure; nothing is written to Git config. Configured values win over system discovery; set plugin config `systemProxy: false` to skip environment/WinINet discovery. A successful system probe is cached, while an empty probe is not cached so a later retry can still discover a proxy that became available. A timed-out network command also counts as a network failure (for `NETWORK_COMMANDS` and non-local targets only), while local command timeouts never get a network hint. On a transient failure, `ls-remote` and `fetch` retry once automatically in any permission mode and prepend `-c http.proxy=<value>` when a proxy is found unless `args` already contains one; their `[note: … retried once …]` line reports "still failing" or "succeeded" from the final result state. A standalone `push` and a chain trailing `push` also retry once, but only when the push is non-destructive and through a usable proxy: an explicit proxy already present in `args` (or `pushProxy` for a chain) is reused for that one retry; otherwise the configured/system proxy is prepended. With no usable proxy the first failure is returned unchanged and the hint says the push was not retried; `clone` is never retried automatically. A retried push emits a stable `[push-retry: …]` line naming the proxy source (`the configured fallback proxy`, `the detected proxy`, or `the explicitly supplied proxy`) and whether the retry `succeeded` or is `still failing`. Retry output is ordered by attempt: `[push-attempt 1] <first error>` (URL userinfo redacted), `[push-attempt 2: retried via …]`, then the retry's result and the `[push-retry: …]` outcome line; a retry that cannot start keeps the first attempt's output under `[push-attempt 1]`. A destructive push (`--force`/`-f`, `--force-with-lease`, `--force-if-includes`, any `--force-*`, `--delete`/`-d`, `--mirror`, `--prune`, a `+` forced refspec, or a `:` deleting refspec, including inside short-option clusters and `--` positionals) is never retried and no proxy is probed; a transient network failure appends `[push-retry-skipped: destructive push (…); not retried automatically. Check the remote refs read-only before retrying.]`. Values of `-o`/`--push-option`, `--repo`, `--receive-pack`, `--exec` are skipped; a dry-run push (`--dry-run`/`-n`, even with force) never updates the remote and keeps the normal retry. Unknown force-like long options are classified conservatively. Manual `-c http.proxy=...` prefixes are not required; the network hint shows a detected proxy URL (credentials redacted) and never asks for a manual prefix. A push that reaches the remote but fails to update `refs/remotes/*` keeps exit code 0 but gets `[partial success: …]` as its last line.

### Output compaction

Compaction is on by default for `status` / `log` / `diff` / `show` in `args` and `queries`; the uncompacted stdout/stderr is written to a temp spill file with URL userinfo redacted:

- `status`: at most 20 lines, with a count summary (`staged` / `unstaged` / `untracked` / `unmerged`) on the omitted line.
- `log`: one line per commit (`<short-hash> <subject>`), capped at 10 commits; already one-line output is capped at 10 lines. Output with stat, patch, or name-only sections (`--stat`, `--numstat`, `--name-only`, `-p`, …) is kept up to 60 lines and truncated beyond that instead of being collapsed.
- `diff` / `show`: over 60 lines is replaced by a per-file summary (`path | +A -D`) plus the first 15 lines as preview; `show` keeps at most 20 header lines before the diff.
- The result ends with `[output compacted: stdout (full output: <path>)]`, and compacted text uses `[... N lines omitted]` markers. Compaction never applies to stderr or to commands outside that read-only set. If writing the spill file fails, raw output is returned.

Set plugin config `compactOutput: false` to turn compaction off globally, or pass `compact: false` / `compact: true` on one `args` or `queries` call. `chain` ignores `compact`.

Spill files default to **8 days (192 hours)** of retention so the `git-usage-report` default 168-hour window is covered with a 24-hour margin; `compactSpillRetentionHours` (1–720) changes it. Cleanup is lazy: expired files are deleted at most once per hour before a spill write, while the total cap (`compactSpillTotalBytes`, default 64 MiB) is enforced on every spill write by evicting the oldest files first when the incoming spill would exceed it. A compacted original larger than the single-file cap (`compactSpillMaxBytes`, default and maximum 4 MiB, the analyzer's readable-spill limit) is returned raw instead of being spilled, so the full text is never dropped.

### Windows workspace write-label repair

On Windows `workspace-write`, existing workspace files may predate the sandbox Low mandatory integrity label and fail with `unable to unlink old ...: Invalid argument` or write `Permission denied`. Plugin config `workspaceLabelRepair` controls the tool's response:

- `"detect"` (default): emit a `[hint: ...]` pointing at the bundled `windows-workspace-write-repair` skill and this config; never changes permissions.
- `"auto"`: before a worktree-mutating Git command (`switch`, `merge`, `checkout`, `restore`, `rebase`, `pull`, …) or any `chain`, inspect the repository's tracked and non-ignored untracked paths once per workspace/repository and repair missing Low labels with the shared engine; then continue and append a `[note: ...]` with the repaired count. A successful result stays cached for the plugin instance; a failed repair is retried at most once per minute.
- `"off"`: disable both the hint and automatic repair.

The shared `assets/repair-workspace-labels.mjs` engine is also usable directly by the bundled skill. It only acts on Windows, only inside the given workspace root, skips symlinks, never deletes files or edits contents or owners, and verifies every label it sets. It also checks each directory's effective `WRITE_DAC`/`WRITE_OWNER` (dry-run reports `Directory access`; apply grants the current user's FullControl on that directory first through the shared helper when `WRITE_DAC` is available).

### Windows sandbox access provisioning

On Windows `workspace-write`, DSH confines child processes with a capability SID derived from the workspace root and lowers them to Low integrity. Two sandbox-side gaps break Git in practice; `workspaceProvisioning` (default `"auto"`, `"off"` disables) addresses both from the plugin, without replacing the sandbox:

1. **Workspace-root grant precondition.** The sandbox's `SetNamedSecurityInfoW` grant writes the Low label into the SACL, which requires the current user to hold effective `WRITE_DAC` **and** `WRITE_OWNER` on the workspace root. File ownership alone grants only `WRITE_DAC`. Before any confined Git command (`args`, `queries`, or `chain`), the plugin checks the root with `icacls`; if the current user lacks FullControl and has `WRITE_DAC`, it adds a FullControl allow ACE for the current user on that directory only, then re-checks effective access. This prevents the first Git call from failing with `sandbox-local: windows-acl workspace grant failed: ... SetNamedSecurityInfoW failed (Win32 5)`. If even `WRITE_DAC` is missing, the command still runs and a note explains the blocker.
2. **Linked-worktree Git directories outside the workspace root.** In a linked worktree, the index, refs, logs, and object store live under the main repository's `.git/worktrees/<name>` and `.git`, outside the session workspace root, so the workspace capability ACE never covers them and `git add` / `commit` fail on `index.lock`. For commands that may write the Git directory (`args` not recognized as read-only, and `chain`), the plugin validates the linked-worktree layout from the `.git` pointer file (`commondir` / `gitdir` round-trip, `HEAD` / `objects` / `refs`) and then, for the external Git directories:
   - adds the same inheritable workspace capability ACE DSH's sandbox uses (`S-1-4-<x>-<y>`, mask `0x110156`), the container-only ambient-delete deny for `Everyone`, and the Low mandatory label to every existing directory and non-object file;
   - ensures each touched item's current user has FullControl before changing its label;
   - skips loose object files under `objects/` (immutable; new objects inherit from their object directory) and reparse points;
   - verifies the roots and one child directory with `icacls`, records a marker under the OS temp directory, and caches the result for the plugin process lifetime. A later process trusts the marker only after re-checking the roots' ACLs.

The helper (`assets/windows-sandbox-access.ps1`, Windows PowerShell/.NET, no external modules) applies ACLs through `SetNamedSecurityInfoW` while preserving the owner and existing DACL entries, and is shared with the repair engine below. These grants are standing ACL edits on your own repository metadata; set `workspaceProvisioning: "off"` if you want to manage them yourself or via the skill.

### Failure messages you may see

The tool appends network, permission, and partial-push explanations in every permission mode; sandbox-specific explanations (sandbox path denials, credential-helper failures, and local-transport limits) are limited to confined Windows sessions:

| Symptom | What it means | Appended explanation |
|---|---|---|
| `<path>: Permission denied`, or a sandbox denial | The target directory may miss the Low integrity label or write grant; without `workspaceProvisioning` / `workspaceLabelRepair`, or where Windows did not propagate labels/ACEs to pre-existing children (DSH #9559 / #9903 / #11154 / #8421 / #8383 / #10463), existing files or a linked worktree's external Git directory stay read-only to the confined child | `the sandbox cannot write this path`; the default `workspaceProvisioning: "auto"` prepares the workspace root and linked-worktree Git directories, `workspaceLabelRepair: "auto"` repairs missing labels on workspace files, and the bundled repair skill (after approval) handles the rest |
| `403 ... denied to <user>` | Credential accepted, account lacks rights | Ask for repository access or use another account; this is not a login failure |
| `could not read Username`, `sh.exe: couldn't create signal pipe`, `401`, `Authentication failed` | The sandboxed helper could not run, or the token was rejected | Save/refresh the credential in a full-access session and use an HTTPS remote |
| `Could not connect to server`, `RPC failed; curl 28/35/56`, `Connection was reset`, `Failed to connect ... port 443`, `TLS connect error`, `unexpected eof while reading`, or a timed-out network command | Transient network failure | A proxy hint with the detected proxy when known (credentials hidden) that does not ask for a manual prefix; `ls-remote` / `fetch` retry once automatically; a standalone or chain trailing `push` retries once through a usable proxy and reports `[push-retry: …]`, returns the first failure with a no-proxy hint when none is available, or skips the retry and emits `[push-retry-skipped: …]` for a destructive push; certificate verification errors (`SSL certificate problem`, `unable to get local issuer certificate`, `self-signed certificate`, `certificate verify failed`) are excluded |
| Non-HTTPS remote | The Host cannot inject a credential | A concrete `git remote set-url --push origin https://…` command |

## Settings

Plugin configuration (set in the bundle's `cordis.patch.yml` or deployment overrides) controls batching, compaction, Windows repair, and proxy discovery:

- `compactOutput` (default `true`): global switch for compacting `status` / `log` / `diff` / `show` in `args` and `queries`; override a single call with `compact: true` / `compact: false`.
- `compactSpillRetentionHours` (default 192, configurable 1–720): hours a compaction spill file is kept before cleanup may delete it.
- `compactSpillMaxBytes` (default 4 MiB, configurable 64 KiB–4 MiB): largest original output that may be compacted to a spill file; larger originals are returned raw instead.
- `compactSpillTotalBytes` (default 64 MiB, configurable 1 MiB–1 GiB and never below the single-file cap): total size budget for spill files; cleanup evicts the oldest files first when an incoming spill would exceed it.
- `batchMax` (default 8, configurable 1–8) and `chainMax` (default 8, configurable 1–8): maximum commands in `queries` and `chain`; invalid values fall back to their defaults.
- `workspaceProvisioning` (default `"auto"`, or `"off"`): Windows sandbox access provisioning for the workspace root and linked-worktree Git directories.
- `workspaceLabelRepair` (`"detect"` default, `"auto"`, `"off"`): Windows workspace Low-label hint, automatic repair before worktree-mutating commands, or neither.
- `fallbackProxy` (plugin config), `DSH_GIT_FALLBACK_PROXY`, `HTTPS_PROXY` / `HTTP_PROXY` / `ALL_PROXY`, Windows per-user WinINet proxy (when enabled), and `systemProxy` (set `false` to skip environment/WinINet discovery): lazy proxy discovery on network failure; nothing is written to Git config.
- `pushProxy` (per `chain` call): proxy URL applied to the trailing `push` only, never written to Git config.

## Limits and data safety

- Under `workspace-write` or `read-only`, repositories and clone targets must be inside the session workspace; other paths are rejected before Git runs or denied by the sandbox. Writes need `workspace-write`; `read-only` allows only read-only commands. `git config --global` / `--system` writes are outside the sandbox and fail; use `-c` for per-command settings.
- `workspaceProvisioning: "auto"` only manages ACLs the Windows sandbox grant needs: the workspace root's current-user FullControl precondition (only when effective `WRITE_DAC`/`WRITE_OWNER` is missing) and linked-worktree Git directories outside the workspace root. It never changes owners, file contents, or workspace files outside that tree; the workspace-root check runs before every confined Git command, the linked-worktree Git-directory grant is skipped for `queries` and read-only `args`, and `workspaceProvisioning: "off"` turns all of it off. Workspace-wide Low-label repair remains separate (`workspaceLabelRepair`, default `"detect"`). The first provisioning on a large Git directory touches every existing directory and non-object file once (because Windows does not propagate `SetNamedSecurityInfoW` changes to existing descendants), so it can take longer than later cached calls; loose object files under `objects/` are skipped as immutable, so commands that rewrite existing object files (for example `git gc`) may still need full access.
- `sandbox_permissions` + `justification` on one call resolve through the Host approval service (`ctx.approval.request`) before policy resolution; only `allowed-once` widens that single call, and rejected/cancelled/unavailable/unpaired requests run nothing (without an approval service an escalated retry fails closed). Requesting the current or a narrower mode is a no-op.
- On Windows, the OpenSSL backend is always used; environments that need Schannel-specific TLS inspection can use shell Git under full access. Local paths and `file://` remotes do not work in the Windows sandbox because Git for Windows runs those transports through `sh.exe`; use an HTTPS remote.
- `push` / `pull` without an explicit remote use the current branch's upstream name, which the Host resolves first.
- `queries` accepts only read-only forms of `status`, `log`, `diff`, `show`, `branch`, `remote`, `tag`, `stash`, `rev-list`, `rev-parse`, `worktree`, `config`, `ls-files`, `check-ignore`, `merge-base`, `for-each-ref`, `ls-tree`, `show-ref`, `describe`, `shortlog`, `name-rev`, `blame`, `symbolic-ref`, `reflog`, and `cat-file`. Write/edit/network modes, stdin, and options that read files outside the repository are rejected; `tag` / `stash` / `worktree` / `branch` allow only their read/list forms (for `branch`, the listing filters `--merged`, `--no-merged`, `--contains`, and `--points-at` are accepted with their commit/object value written either as `--flag=<value>` or as the next argument), and `config` requires an explicit read flag.
- `chain` accepts only local write commands — `add`, `commit`, `switch`, `checkout`, `merge`, `mv`, `rm`, `apply`, `restore`, `tag` (create only), `stash push`/`pop`/`apply`, and `branch -d`/`--delete` — plus at most one final `push` (which counts toward `chainMax`). Signing/deleting tags, `branch -D`/`--force`, interactive editors, `commit --no-verify`, global options, other network commands, and out-of-workspace paths are rejected. The trailing `push` accepts a per-call `pushProxy` field (never written to Git config) and, like a standalone `push`, retries once through a usable proxy after a transient network failure unless the push is destructive; a retry adds at most one more attempt's time to the call, while a skipped destructive retry adds none. **Git has no transaction:** steps that succeeded before a local failure are kept; inspect the index/worktree yourself. A trailing `push` that still fails or times out also counts as failed, but local steps already took effect and remote state is unconfirmed — check remote refs read-only (for example `["ls-remote","origin"]`) before retrying; a push that never started leaves the remote unchanged.
- `queries` and `chain` work in any Windows session and do not accept stdin; use `args` on other platforms. `queries` and `chain` both default to 8; each can be set to 1–8 through `batchMax` / `chainMax`, and invalid values fall back to their default. Under full access, `chain` paths are validated against the cwd repository instead of the session workspace.
- On Windows, the direct argv fast path applies to `args`, `queries`, local `chain` commands, and a trailing `chain` `push` when the optional `sandbox` and `subprocess` services are available; otherwise `ctx.shell` and the marker protocol are used. `queries` and the local part of `chain` run each command directly in sequence with no credential environment. Large clones need an explicit `timeoutMs`; the tool does not run Git in the background.
- Network, 403, authentication and partial-push hints appear in every permission mode; sandbox-only hints stay gated to confined Windows sessions. Failure hints come only from a failed command result, so error-shaped text inside successful output (for example `git diff` / `log` / `show` content) never adds a hint; retry-success and partial-push notes still do. `ls-remote` / `fetch` network retries work in every permission mode and their notes follow the final result state; a standalone or chain trailing `push` retries once on a transient network failure when a usable proxy is available (using an explicit `-c http.proxy=...` / `pushProxy` once, otherwise the configured or detected proxy), except a destructive push, which is not retried, gets a `[push-retry-skipped: …]` marker, and does not probe a proxy; `clone` is never retried automatically, and timed-out network commands get a proxy hint. `queries` / `chain` batching works in any Windows session.

## How it works

The Host (medium integrity) supplies HTTPS credentials for one Git invocation by running `git credential fill` against a temporary copy of the global Git config and passing a host-scoped `http.<proto>//<host>/.extraHeader` through `GIT_CONFIG_VALUE_n`, with `credential.helper` cleared. The sandboxed Git process keeps the OpenSSL TLS backend and runs in the same workspace sandbox. Batch and chain calls run allowlisted commands directly in sequence when the optional `sandbox` and `subprocess` services are available, or through `ctx.shell` and a marker protocol; Windows ACL provisioning uses `assets/windows-sandbox-access.ps1` through `SetNamedSecurityInfoW`, preserving owners and existing DACL entries.

### Source layout

`index.js` is a thin Host entry: plugin metadata, `apply`, and the public
export surface. The implementation lives in focused modules under `lib/`:

| Module | Responsibility |
| --- | --- |
| `lib/tool.js` | tool registration, prompt, and execution flow |
| `lib/validate.js`, `lib/config.js` | argument validation, limits, mode predicates |
| `lib/args.js`, `lib/batch.js`, `lib/chain.js` | option grammar, read-only batch and fail-fast chain policies |
| `lib/push-policy.js` | destructive push classification for the retry policy |
| `lib/shell.js` | path checks, quoting, shell command builders, Git environment |
| `lib/urls.js`, `lib/credentials.js` | URL helpers, Host credential lookup, scoped auth config |
| `lib/hints.js`, `lib/proxy.js` | failure explanations and best-effort proxy discovery |
| `lib/labels.js` | Windows workspace write-label detection and repair |
| `lib/windows-access.js` | Windows sandbox access provisioning (workspace root rights, linked-worktree Git directory grants) |
| `lib/direct.js` | Windows direct argv fast path |
| `lib/compaction.js`, `lib/render.js`, `lib/batch-output.js` | output compaction, rendering/redaction, marker output |
| `lib/errors.js` | abort and wrapped-failure errors |

Modules import only Node built-ins, sibling modules, and the bundled repair
engine and PowerShell helper in `assets/`; none import the plugin entry or
external `@deepseek-ai/*` packages.

## Bundled skill: `git-usage-report`

Installing this package also adds a second plugin row providing `git-usage-report`, which answers "how is the git tool actually being used?" from local DSH session archives:

```pwsh
node "<base directory>/analyze-git-usage.mjs" --hours 24
```

The report covers call volume, the `args` / `queries` / `chain` split, command mix, errors grouped by their real message, round-trip latency, batching adoption (including chains ending in `push`), and output compaction. The header shows the currently effective spill retention and caps, and its compaction section opens with the currently effective `compactOutput` value, its source (explicit `--compact-output`, the selected profile's `cordis.patch.yml` `git-tool` row, or the plugin default), and the effect of that value, followed by compactable call counts (only successful `args` / `queries` calls containing at least one `status` / `log` / `diff` / `show` command), observed compaction markers, and an estimated token saving from readable spill files (ASCII ≈ 4 chars/token, non-ASCII ≈ 1 char/token; a rough estimate). Missing, expired or capacity-evicted, oversized, invalid, or outside-the-temp-directory spills are skipped and reported, never guessed as zero. Use `--profile <name>`, `--compact-output true|false`, or `--spill-retention-hours <n>` when the profile or a value cannot be resolved automatically.

| Item | Where |
|---|---|
| Skill body | `assets/git-usage-report.md` |
| Analysis script | `assets/analyze-git-usage.mjs` (no dependencies, Node 22.15+ for zstd) |
| Provider | `git-usage-report-skill.js` — registers through `ctx.skills.registerProvider()` |

- **Compaction setting resolution.** The report resolves the currently effective `compactOutput` from `--compact-output` > the selected profile's `cordis.patch.yml` `git-tool` / `include: git-tool` row > plugin default `true`, and the spill retention/caps from `--spill-retention-hours` > the same row > plugin defaults (192h retention, 4 MiB per file, 64 MiB total); profile selection is `--profile` > `$DSH_PROFILE` > the only profile directory. When that cannot be determined (multiple profiles, `--patch` overlays, bundle-layer overrides, or anchored/tagged/flow YAML) it says "unconfirmed"; pass `--compact-output true|false` or `--spill-retention-hours <n>` to supply the observed value. The script never reads bundle layers or session-time configuration, so omitted calls are labeled with the current setting while the observed compacted count comes from the result markers themselves.
- **Read-only.** The script opens `~/.dsh/sessions` and never writes to or deletes it. It prints workspace paths, so trim them before sharing a report.
- **Separate row.** Disabling `git-usage-report` leaves the `git` tool working; a profile without the skills service still gets the tool.
- **Format dependency.** Parsing relies on the current `session.v4.jsonl.zstd` layout; if DSH changes it, the script reports zero calls instead of guessing.

## Bundled skill: `windows-workspace-write-repair`

The package also bundles a general Windows repair skill, independent from the git tool. It applies when any command in a Windows `workspace-write` session — git, shell, build tools, package managers, editors — cannot write or replace an existing workspace file with `Access is denied`, `Permission denied`, or `unable to unlink old ...: Invalid argument`, or when the first sandboxed command fails installing the workspace grant (`SetNamedSecurityInfoW failed (Win32 5)`).

It diagnoses missing Low mandatory integrity labels and directories lacking effective `WRITE_DAC`/`WRITE_OWNER` with a read-only dry run of `assets/repair-workspace-labels.mjs`, then applies the repair only after one explicit full-access approval: grant the current user's full-control entry only where needed (directory rights first, through the shared PowerShell helper), and set `(OI)(CI)L` on missing directories / `L` on missing files, verifying each change. Its description covers non-Git symptoms too, so it remains discoverable when the git tool is not in use.

| Item | Where |
|---|---|
| Skill body | `assets/windows-workspace-write-repair.md` |
| Repair script | `assets/repair-workspace-labels.mjs` (no dependencies; Windows only) |
| Access helper | `assets/windows-sandbox-access.ps1` (shared with sandbox provisioning; Windows PowerShell/.NET) |
| Provider | `workspace-repair-skill.js` — registers through `ctx.skills.registerProvider()` |

## Uninstall

Removing the bundle leaves the profile and your global Git configuration untouched. After changing this plugin's files, reload it (disable → enable in **Plugins**, a Plugin Manager `set_plugin` cycle, or a `set_bundle` cycle when the patch itself changed) so the running Host picks up the new code.

## License

MIT — see the repository [LICENSE](../../LICENSE).
