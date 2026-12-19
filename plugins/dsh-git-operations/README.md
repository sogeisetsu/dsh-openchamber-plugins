# Git operations

**After installing this plugin:**

- **Use Git inside the current workspace permission.** The agent can run clone / fetch / pull / push and local Git in a `workspace-write` session instead of switching the session to full access — no repeated escalation prompts just to use Git.
- **Save time and tokens on some Git work.** Batched read-only checks (`queries`) share one shell process, dependent local writes can fail fast in one `chain` (with an optional trailing `push`), and `status` / `log` / `diff` / `show` output is compacted by default with the full text written to a spill file; compaction also reduces context Token use. On Windows, single commands use a direct argv fast path when available.
- **Get Windows workspace write-label issues handled too.** If Git fails to replace an existing workspace file with `Permission denied` or `unable to unlink old ...: Invalid argument`, the cause is often a missing Windows sandbox integrity label or write grant. The plugin recognizes and explains it and bundles the `windows-workspace-write-repair` skill; with the explicit opt-in `workspaceLabelRepair: "auto"`, it repairs missing labels before worktree-mutating Git commands.

It still runs Git inside the **same workspace sandbox** and never moves local writes into the Host process. It does not change permissions on its own; only the explicit opt-in label repair or the skill after approval does.

Current version: **2.2.3** (see [CHANGELOG.md](CHANGELOG.md)).

This package installs three plugin rows: the `git` tool itself, a bundled **`git-usage-report` skill**, and a bundled **`windows-workspace-write-repair` skill** (see the last sections). Each can be disabled independently.

## Three call modes

| Mode | What it runs | When to use it |
|---|---|---|
| `args` | One Git command; on Windows runs `git` directly through the sandboxed subprocess seam when available | Default for everything: clone, fetch, pull, push, add, commit, log, … |
| `queries` | Up to `batchMax` (default 4, configurable 1–8) independent read-only commands in **one** shell process | Several "what is the state" checks at once. Windows sessions (any permission mode) |
| `chain` | Up to `chainMax` (default 4, configurable 1–8) dependent local write commands, **stop at the first failure**; an optional final `push` runs only after every local link succeeds | `add` → `commit`, `switch` → `merge`, or an optional trailing `push`. Windows sessions (any permission mode) |

`queries` was measured on this machine and repository at 4 commands in 1746 ms versus 3418 ms as 4 separate calls (about 1.96×); `chain` saves the same one-shell startup per multi-step write. Network commands are kept out of both batch modes, except a final `push` link in `chain`: it runs as its own invocation with credentials scoped to that call, so no credential is shared across a batch or exposed to the local links.

On Windows, `args` takes a direct argv fast path when the host exposes its sandbox and subprocess services: it resolves `git` and spawns it under the same sandbox policy, timeout, output cap and denial classifier without starting a fresh PowerShell process. If either optional service is absent, or on other platforms, the command falls back to the mounted shell executor unchanged. `queries` and the local part of `chain` keep their one-shell-process marker protocol; a trailing `push` in `chain` runs on its own and may take the direct path.

## What problem does it solve

**The problem:** with only workspace-write permission, Git network operations require escalating to `danger-full-access`. Every clone, fetch, pull or push means switching the whole session to full access. This plugin removes that repeated escalation.

In a `workspace-write` session the agent can already edit files and run local Git such as `git add` / `git commit`. What breaks is the network side. On Windows, the sandbox lowers child processes to Low integrity, and three things follow:

1. **HTTPS authentication fails.** Schannel cannot acquire user credentials at that integrity level:
   ```
   schannel: AcquireCredentialsHandle failed: SEC_E_NO_CREDENTIALS (0x8009030e)
   ```
2. **The credential helper never runs.** Git for Windows invokes helpers through MSYS2 `sh.exe`, which the sandbox denies a signal pipe (`couldn't create signal pipe`). Git then reports `could not read Username`, which reads like "not signed in" but is not.
3. **Failures are easy to misread.** A path already inside the workspace can fail with `Permission denied`; `403 denied to <user>` looks like a login problem; a push can exit 0 even when the local tracking ref was not updated; a flaky network connection just fails.

So before this plugin, clone / fetch / pull / push effectively require full access. The plugin keeps the **same** file sandbox and fixes (1) and (2) with the OpenSSL TLS backend and a credential supplied by the Host for that one call. It fixes (3) by classifying failures, annotating partial success, and retrying only safe read-only commands. By default it never edits file permissions and never moves local writes into the Host process; the explicit opt-in `workspaceLabelRepair: "auto"` (or the bundled repair skill after approval) is the limited exception for repairing missing Windows workspace write labels.

## Before and after installing

| Situation | Without this plugin | With this plugin |
|---|---|---|
| Local Git operations | The agent can already run `git add` / `git commit` through the shell | Same local operations through the dedicated `git` tool |
| clone / fetch / pull / push | Require switching the session to `danger-full-access` — repeatedly | Run under `workspace-write`; no escalation for Git network operations |
| HTTPS in the Windows sandbox | Schannel cannot acquire credentials; HTTPS operations fail | OpenSSL backend selected for that call; HTTPS works with no privilege escalation |
| Credentials | Helper runs via `sh.exe`, cannot start; misleading `could not read Username` | Host looks up the stored credential and injects a host-scoped `Authorization` header for that call only |
| Network reliability | A flaky connection just fails | `ls-remote` / `fetch` retry once on transient failure; a failed `push` says it can be retried |
| Push updates the remote but cannot lock `refs/remotes/*` | Git exits 0; the failure is invisible | Last line reads `[partial success: 远端已更新，本地跟踪引用未更新]` |
| `<path>: Permission denied` | `Git must write inside the session workspace` — contradicts the facts | `目标路径对沙箱不可写` plus two remedies: switch to full access, or have DSH core repair the path's integrity label / DACL |
| `403 ... denied to <user>` | Looks like a failed login | Stated as "authenticated but no rights"; no re-login advice |
| Non-HTTPS remote | No actionable next step | Concrete `git remote set-url --push origin https://…` suggestion |
| Where writes happen | Often requires switching the whole session to full access | Still inside the sandbox; the plugin neither changes permissions nor bypasses the sandbox |
| Non-Windows / full-access sessions | Unchanged | Unchanged — all new hints and retries are gated to confined Windows sessions |

## Usage

Ask the agent to use Git. Arguments are everything after `git`:

```json
{ "args": ["clone", "--depth", "1", "https://example.com/repo.git", "repo"] }
```

| Field | Meaning |
|---|---|
| `args` | One Git command as an array of strings passed to Git, e.g. `["status", "--short"]`; direct argv on Windows when available |
| `queries` | Up to `batchMax` (default 4) independent read-only commands, each an array of strings; mutually exclusive with `args` and `chain`, Windows sessions (any permission mode) |
| `chain` | Up to `chainMax` (default 4) dependent local write commands — plus an optional single final `push` after them — run in order and **stopped at the first failure**; mutually exclusive with `args` and `queries`, Windows sessions (any permission mode) |
| `cwd` | Working directory; defaults to the session workspace, must be inside it while the sandbox is confined |
| `timeoutMs` | Command timeout; the shell executor applies its default and cap |
| `stdin` | Text written to Git's stdin, then closed; not allowed with `queries` |
| `compact` | Optional boolean for `args` / `queries`: `true` compacts `status`/`log`/`diff`/`show` output (full text goes to a spill file), `false` returns raw output, omitted uses plugin config `compactOutput` (default `true`); ignored for `chain` |

Every command is still governed by the current file policy: `args` either runs directly through the sandboxed subprocess seam or goes through the shell executor; `queries` and the local part of `chain` go through the shell executor, and a trailing `push` in `chain` follows the same per-command path as `args`. Git typed in `pwsh` or a terminal is untouched; there, use `git -c http.sslBackend=openssl …` or a one-time global `http.sslBackend=openssl` setting.

### Direct argv execution (Windows)

Single `args` calls do not need a shell interpreter. When the plugin can see the host's `sandbox` and `subprocess` services, it resolves `git` and runs `[git, ...args]` directly inside the same file-policy sandbox:

- The sandbox wrap is obtained from `ctx.sandbox.confine(argv, policy)`; the child is spawned by `ctx.subprocess.spawn`, with the shell-resolved timeout and output budget.
- Output stays bounded with the same truncation flag and spill path, stdin is passed as data, cancellation kills the managed process, and timeouts produce the same `[timed out after ...]` result.
- Sandbox runner failures and file-access denials use the confinement facts returned by the wrap, matching the shell path's classification.
- The per-call environment (including any Host-injected `GIT_CONFIG_*` credential header) is unchanged. If the optional services are unavailable, or on non-Windows hosts, the tool falls back to `ctx.shell` with no behaviour change.

`queries` and the local part of `chain` still share one shell process and are not routed through the direct path; a trailing `push` in `chain` runs separately and may use the direct path.

### Batched read-only queries (Windows)

Independent read-only inspections can share **one shell call**, avoiding repeated shell startup:

```json
{
  "queries": [
    ["status", "--short", "--branch"],
    ["log", "--oneline", "-3"],
    ["diff", "--stat", "origin/main..HEAD"]
  ]
}
```

Results are reported per command with individual exit codes:

```text
[1/3] git status --short --branch (exit 0)
## main...origin/main
[2/3] git log --oneline -3 (exit 0)
abc123 docs: ...
[3/3] git diff --stat origin/main..HEAD (exit 0)
 README.md | 2 +-
[batch: 3 commands, 0 failed]
```

- Only read-only forms of `status` / `log` / `diff` / `show` / `branch` / `remote` / `tag` / `stash` / `rev-list` / `rev-parse` / `worktree` / `config` / `ls-files` / `check-ignore` / `merge-base` are allowed, plus the expanded read-only set `for-each-ref` / `ls-tree` / `show-ref` / `describe` / `shortlog` / `name-rev` / `blame`: `tag` accepts listing forms only (`--list`, `--points-at`, …; `-d`/`-a`/`-f` rejected), `stash` accepts `list`/`ls` only (bare `git stash` is a write), `worktree` accepts `list` only (`add`/`remove`/`move`/`prune`/`repair`/`lock`/`unlock` rejected), `config` requires an explicit read flag (`--get`/`--get-all`/`--get-regexp`/`--list`) and rejects write/edit flags plus `--file`/`--blob`, `branch` accepts `-vv`/`-avv`/`--all`/`--remotes`/`--list <pattern>` but not a bare branch name or `-D/-d/-m/-c/-C`, and `check-ignore` reports which `.gitignore` rule matches the paths given (it never opens them); it requires at least one path and rejects `--stdin`, because the batch runner supplies no stdin. `symbolic-ref` requires exactly one ref and rejects `-d`/`--delete`; `reflog` allows display forms (`show`/`list`/`exists` or default) and rejects `expire`/`delete`/`drop` plus write-only options; `cat-file` allows explicit object reads only and rejects `--batch*` (including `--batch=<format>` and `--batch-command=<format>`), `--stdin` and `--filters`; `shortlog` rejects `--stdin`. Leading global options (`-c`, `-C`, `--git-dir`, `--exec-path`, … including inline `--opt=value` forms), `--no-index`, `--output`, `--textconv` (runs repo-configured converters), `--contents` / `--exclude-from` / `--exclude-per-directory` / `-X` (read files outside the object database or workspace), and `remote set-url/prune/update` are rejected; `remote` only accepts `-v` and `get-url`. Every mode's output is redacted at one boundary, including passwords that contain `@`.
- Dependent, network, or write commands still use `args` in separate calls. Prefer Git's own combined flags (`status -sb`, `log --stat -n 5`, `diff --stat`) to remove a call entirely.
- If marker parsing fails, the raw output plus `[batch: parse desync]` is returned; no exit code is invented. Segments that never ran are marked `[not run: …]` on a whole-batch timeout/abort.
- Batch modes work in any Windows session, confined or full access. Other platforms use `args`. Measured on the same host/repo: 4 independent shells median 3418ms vs one batched shell 1746ms (about 1.96×).

### Fail-fast command chain (Windows)

Dependent local writes can share **one shell call** and stop at the first non-zero exit. A single final `push` may be appended: the local links run first in one shell; only when every local link exits 0 does `push` run as a separate sandboxed Git invocation carrying the Host-injected credential.

```json
{
  "chain": [
    ["add", "README.md"],
    ["commit", "-m", "update"],
    ["push", "origin", "main"]
  ]
}
```

Later links that never ran are labeled explicitly:

```text
[1/3] git add README.md (exit 0)
[2/3] git commit -m update (exit 1)
[3/3] git push origin main
[not run: 前一条命令失败，fail-fast 已停止，本条未执行]
[chain: 3 commands, 1 failed, 1 not run]
[chain: 失败点之前的命令已生效；Git 不提供事务回滚。暂存区/工作区状态需自行检查。]
```

- Only local write commands are allowed: `add` / `commit` / `switch` / `checkout` / `merge` / `mv` / `rm` / `apply` / `restore`, plus `tag` (creation only — `-d`/`-s` rejected), `stash push`/`pop`/`apply` (bare `stash` is push; `clear`/`drop`/`--patch` rejected) and `branch -d`/`--delete` (safe local deletion only; `-D`/`--force`, rename and copy forms rejected, and a branch name is required). `switch -c <name>` / `switch -C <name>` create a branch and are accepted; `-c`/`-C` as a global config option is still rejected. File-option values (`-F`/`--file`/`-t`/`--template`, inline or separate) are validated as workspace-contained paths.
- One final `push` link is allowed. It is validated separately, runs in its own sandboxed process with the normal HTTPS/credential handling, and is reported as `[N/N] git push …`; if any local link fails, `push` is marked `not run` and never executed. The credential is never passed to the local chain shell. A chain cannot consist of `push` alone. The push link also rejects `--receive-pack`/`--exec`/`--repo`, `file://` remotes, and local path targets outside the workspace (or the cwd repository under full access). Other network commands (`fetch`/`pull`/`clone`, …) are still forbidden in a chain; use `args` for those, one call at a time.
- Leading global options (`-c`, `-C`, `--git-dir`, …), interactive editors (`commit -e`), `commit --no-verify`, `apply --index`/`--3way`, and path arguments resolving outside the workspace are rejected.
- **Git has no transaction**: steps that succeeded before the failure are kept. Inspect the index/worktree yourself after a failed chain.
- A marker desync returns the raw output plus `[chain: parse desync]`; no exit code is invented, and unrun links never get one.

### Optional output compaction

Compaction is on by default. It shrinks the model-facing output of `status` / `log` / `diff` / `show` in `args` and `queries`, and writes the uncompacted stdout/stderr to a temp spill file:

- Per-call control: pass `compact: false` to get raw output for one `args` or `queries` call; pass `compact: true` to force compaction when the profile config is off; omit it to use plugin config `compactOutput` (default `true`; set `compactOutput: false` in the profile to restore raw-by-default). `chain` ignores `compact`.

- `status`: at most 20 lines, with a count summary (`staged`/`unstaged`/`untracked`/`unmerged`) on the omitted line.
- `log`: default/medium output becomes one line per commit (`<short-hash> <subject>`), capped at 10 commits; already one-line output is capped at 10 lines. Output with stat, patch, or name-only sections (`--stat`, `--numstat`, `--name-only`, `-p`, …) is kept instead of collapsed: it is unchanged up to 60 lines and capped beyond that.
- `diff` / `show`: output over 60 lines is replaced by a per-file summary (`path | +A -D`) and the first 15 lines of the original diff as preview; `show` keeps at most 20 header lines before the diff.
- The uncompacted stdout/stderr is written to a temp spill file (URL userinfo redacted) and the result ends with `[output compacted: stdout (full output: <path>)]`; compacted text also carries `[... 省略 N 行]` markers.
- Compaction never applies to stderr or to commands outside that read-only set; errors, network commands, and write commands are unchanged. If writing the spill fails, the raw output is returned instead.

### Network resolution, URL cache and proxy fallback

- For `fetch` / `push` / `pull`, the Host now reads only the first positional remote (skipping option values such as `--depth 1` or `-o ci.skip`). A refspec like `HEAD:main` is never probed as a remote name; when no remote is named, the current branch's upstream is resolved as before.
- Resolved remote URLs are cached in memory per plugin instance for 60 seconds per repo/remote/direction (bounded entry count). URLs have any embedded userinfo stripped before entering the cache; a hit avoids a Host `git remote get-url` process.
- Credentials are not cached: every network command still performs the per-call Host `git credential fill` described below. The URL cache stores no credential header.
- Optional proxy fallback: set plugin config `fallbackProxy` or environment `DSH_GIT_FALLBACK_PROXY` to a proxy URL. After a transient `fetch` / `ls-remote` failure, the one automatic retry prepends `-c http.proxy=<value>`; an explicit proxy already present in `args` is never overridden. `push` and `clone` are still never automatically retried.

### Windows workspace write-label repair

On Windows `workspace-write`, existing workspace files may predate the sandbox Low mandatory integrity label and fail with `unable to unlink old ...: Invalid argument` or write `Permission denied`. Plugin config `workspaceLabelRepair` controls the git tool's response:

- `"detect"` (default): emit a `[hint: ...]` pointing at the bundled `windows-workspace-write-repair` skill and this config. It never changes permissions.
- `"auto"`: before a worktree-mutating Git command (`switch`, `merge`, `checkout`, `restore`, `rebase`, `pull`, …) or any `chain`, inspect the repository's tracked and non-ignored untracked paths once per workspace/repository and repair missing Low labels with the shared engine; continue the Git command afterward and append a `[note: ...]` with the repaired count.
- `"off"`: disable both the hint and automatic repair.

The shared `assets/repair-workspace-labels.mjs` engine is also usable directly by the bundled skill. It only acts on Windows, only inside the given workspace root, skips symlinks, never deletes files or edits file contents, and verifies every label it sets.

## Authentication

- The Host (medium integrity) runs `git credential fill` for the target HTTPS host, outside any repository, with a **temporary copy** of your global Git config so GCM cannot write provider settings into the real `~/.gitconfig`.
- The result becomes a host-scoped `http.<proto>//<host>/.extraHeader` for that one Git invocation, carried in `GIT_CONFIG_VALUE_n` environment variables — never in argv, never in logs. `credential.helper` is cleared so Git cannot fall back to the helper that cannot start here.
- The credential must already exist in your Git Credential Manager store. If it does not, store it once under full access or sign in through GCM outside the sandbox. A rejected credential is reported as rejected, not as "not signed in".
- For `push`, the Host resolves the **push** URL; leading global options (`-c <k=v>`, `-C <dir>`, `--no-pager`, `--git-dir=…`) are skipped when locating the command, so `-c http.proxy=… push …` is still recognized.
- The credential is visible to the sandboxed Git process and its children during that call. Only use the tool in workspaces you trust. SSH remotes do not use this path. Optional extra sources (`GIT_ASKPASS`, a token from an environment variable) are intentionally not implemented; there is no switch to enable them.
- Remote URL resolution is cached as described above, but the credential lookup itself is still done for each HTTPS network command; the plugin keeps no credential cache.

## Failure messages you may see

Only in a confined Windows session does the tool append explanations:

| Symptom | What it means | Appended explanation |
|---|---|---|
| `<path>: Permission denied`, or a sandbox denial | The path may already be in the workspace; the Low-integrity child cannot write a target with a higher integrity label (DSH defects #9559 / #9903 / #11154 / #8421 / #8383 / #10463) | `目标路径对沙箱不可写`, with the two remedies above. By default the plugin only detects and explains; `workspaceLabelRepair: "auto"` or the bundled repair skill (after approval) can repair missing labels. |
| `403 ... denied to <user>` | Credential accepted, account lacks rights | Ask for repository access or use another account; this is not a login failure |
| `could not read Username`, `sh.exe: couldn't create signal pipe`, `401`, `Authentication failed` | The sandboxed helper could not run, or the token was rejected | Save/refresh the credential in a full-access session and use an HTTPS remote |
| `Could not connect to server`, `RPC failed; curl 28`, `Connection was reset`, `Failed to connect ... port 443` | Transient network failure | A copyable prefix using your own proxy, e.g. `["-c", "http.proxy=http://proxy.example:8080", "fetch", "origin"]`, or `HTTPS_PROXY` |
| Non-HTTPS remote | The Host cannot inject a credential | A concrete `git remote set-url --push origin https://…` command |

`ls-remote` and `fetch` are retried once automatically after a transient network failure; a successful retry is marked with `[note: …自动重试一次并成功]`. With `fallbackProxy` / `DSH_GIT_FALLBACK_PROXY` set, that retry uses the configured proxy and the note says so. `push` is not retried and says it can be retried. A push that reaches the remote but fails to update `refs/remotes/*` keeps Git's exit code 0 but gets the `[partial success: …]` line last, so 0 cannot hide the error.

## Limits

- Under `workspace-write` or `read-only`, repositories and clone targets must be inside the session workspace; other paths are rejected before Git runs or denied by the sandbox.
- Writes need `workspace-write`; `read-only` allows only read-only commands.
- `git config --global` / `--system` writes are outside the sandbox and fail; use `-c` for per-command settings.
- On Windows the OpenSSL backend is always used. Environments needing Schannel-specific TLS inspection can use shell Git under full access.
- Local paths and `file://` remotes do not work in the Windows sandbox: Git for Windows runs those transports through `sh.exe`, which cannot start there. Use an HTTPS remote; the tool now says this explicitly instead of blaming credentials.
- `push` / `pull` without an explicit remote use the current branch's upstream name; the Host resolves it before running.
- `queries` and `chain` default to 4 commands and can be configured to 1–8 through plugin config `batchMax` / `chainMax`; invalid values fall back to 4. They work in any Windows session and do not accept stdin; use `args` on other platforms. Under full access, chain paths are validated against the cwd repository instead of the session workspace.
- `chain` accepts only local write commands (including safe `branch -d`/`--delete`) plus at most one final `push`; the push counts toward `chainMax`. Other network commands, global options, interactive editors, and out-of-workspace paths are rejected. Successful steps before a failure are not rolled back.
- Compaction is on by default (`compactOutput` defaults to `true`); disable it globally with plugin config `compactOutput: false` or per `args`/`queries` call with `compact: false`. It only affects the four read-only commands above and never replaces the host's truncation spill mechanism.
- `workspaceLabelRepair` defaults to `"detect"`; `"auto"` opts into permission-label repair, and `"off"` disables the hint and repair.
- The direct argv fast path applies to `args` and a trailing `push` in `chain` on Windows when the optional `sandbox` and `subprocess` services are present; otherwise `ctx.shell` is used. `queries` and the local part of `chain` always use the shell executor.
- Large clones need an explicit `timeoutMs`; the tool does not run Git in the background.

## Bundled skill: `git-usage-report`

Installing this package also adds a second plugin row that provides one skill, `git-usage-report`. It answers "how is the git tool actually being used?" from the local DSH session archives:

```pwsh
node "<base directory>/analyze-git-usage.mjs" --hours 24
```

The report covers call volume, the `args` / `queries` / `chain` split, command mix, errors grouped by their real message, round-trip latency, batching adoption (`add → commit` as one chain versus two calls, and chains ending in `push`), and output compaction (explicit `compact: true` / `compact: false` / omitted counts, plus results carrying the `[output compacted` spill marker).

| Item | Where |
|---|---|
| Skill body | `assets/git-usage-report.md` |
| Analysis script | `assets/analyze-git-usage.mjs` (no dependencies, Node 22.15+ for zstd) |
| Provider | `git-usage-report-skill.js` — registers through `ctx.skills.registerProvider()` |

- **Read-only.** The script opens `~/.dsh/sessions` and never writes to or deletes it. It prints workspace paths, so trim them before sharing a report.
- **Separate row.** Disabling `git-usage-report` leaves the `git` tool working; a profile without the skills service still gets the tool.
- **Format dependency.** Parsing relies on the current `session.v4.jsonl.zstd` layout. If DSH changes it, the script reports zero calls instead of guessing.

## Bundled skill: `windows-workspace-write-repair`

The package also bundles a general Windows repair skill, independent from the git tool. It applies when any command in a Windows `workspace-write` session — git, shell, build tools, package managers, editors — cannot write or replace an existing workspace file and reports `Access is denied`, `Permission denied`, or `unable to unlink old ...: Invalid argument`.

It diagnoses missing Low mandatory integrity labels with a read-only dry run of `assets/repair-workspace-labels.mjs`, then applies the repair only after one explicit full-access approval: grant the current user's full-control entry only where needed and set `(OI)(CI)L` on missing directories / `L` on missing files, verifying each change. The skill is its own plugin row (`windows-workspace-write-repair`) and its description covers non-Git symptoms too, so it remains discoverable even when the git tool is not being used.

| Item | Where |
|---|---|
| Skill body | `assets/windows-workspace-write-repair.md` |
| Repair script | `assets/repair-workspace-labels.mjs` (no dependencies; Windows only) |
| Provider | `workspace-repair-skill.js` — registers through `ctx.skills.registerProvider()` |

## Install / uninstall

Install through **Plugins**, or `plugin_manager install_bundle` pointing at this directory. It declares DSH `>=0.3.0-rc.1` (`engines.dsh`) — the supported version line. That floor is **not** enforced at install time on DSH 0.3.0-rc.1: a probe declaring `>=9.9.9` installed and loaded anyway, so read it as a compatibility statement rather than a block. The bundle inserts three rows (`git-tool`, `git-usage-report`, and `windows-workspace-write-repair`); each can be disabled independently. Removing the bundle leaves the profile and your global Git configuration untouched. After changing this plugin's files, reload it (disable → enable in **Plugins**, a Plugin Manager `set_plugin` cycle, or a `set_bundle` cycle when the patch itself changed) so the running Host picks up the new code.
