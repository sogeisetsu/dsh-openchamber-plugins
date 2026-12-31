# Git tool usage report

Answer "how is the `git` tool actually being used?" from the local DSH session archives: call volume, the `args` / `queries` / `chain` split, command mix, errors, round-trip latency, whether batching, fail-fast chains, trailing chain pushes, push proxy retries, and output compaction are being adopted, and the currently effective `compactOutput` setting and compaction spill retention with their effect and estimated token savings.

## Run it

The skill's resource base (shown in `<skill_resources>`) contains `analyze-git-usage.mjs`. Run it with a Node 22.15+ runtime:

```pwsh
node "<base directory>/analyze-git-usage.mjs" --hours 24
```

On POSIX shells the same command works with forward slashes.

| Option | Meaning |
|---|---|
| `--hours <n>` | Look-back window in hours (default 168 = 7 days) |
| `--since <date>` | Start time instead of `--hours`, e.g. `--since 2026-12-01` |
| `--home <dir>` | DSH home; default `$DSH_HOME` or `~/.dsh` |
| `--workspace <text>` | Only sessions whose workspace path contains this text |
| `--top <n>` | Rows in the "top" tables (default 10) |
| `--json` | Raw aggregate instead of Markdown |
| `--profile <name>` | Profile whose `cordis.patch.yml` sets `compactOutput` and spill policy; defaults to `$DSH_PROFILE`, or the only profile directory |
| `--compact-output <true\|false>` | Supply the currently effective `compactOutput` explicitly when it cannot be resolved (or when a `--patch` overlay changes it) |
| `--spill-retention-hours <n>` | Supply the currently effective compaction spill retention explicitly when it cannot be resolved (a positive integer, 1–720 hours) |

Run the script with Node 22.15+ (it exits 4 when `zlib.zstdDecompressSync` is unavailable, i.e. on an older Node). If `node` is missing from `PATH` or too old, call `load_workspace_dependencies` when available and run the script with the bundled Node.js path it reports.

## How to read the output

- **Mode split.** `args` is one command per call; `queries` batches up to 8 independent read-only checks by default; `chain` runs up to 8 dependent local writes by default and stops on the first failure, with an optional single final `push` that runs as a separate credentialed invocation in the same tool call. Shares show which modes are actually used.
- **Adoption.** `add→commit in one chain` versus `add→commit as two separate calls` shows whether fail-fast chains replaced the two-call pattern. `read-only units inside queries` shows how many inspections were batched rather than issued one by one. `chains ending in push` counts chains that use the optional trailing `push`.
- **Push proxy retries.** `standalone push calls` counts `args` calls whose command is `push`; `manual proxy prefix share` is the subset whose `args` contain a `-c http.proxy=...` (or per-host `http.<url>.proxy=...`) token. `chain` trailing pushes carry no proxy prefix in the recorded arguments, and an explicit `pushProxy` parameter is not counted as a manual prefix. `push auto-retries` counts results containing the stable `[push-retry: ...]` line the tool emits after its one automatic retry; `succeeded` means the retry exited 0, while `still failing or not started` covers retries that failed or could not start. Destructive pushes skip the retry and emit `[push-retry-skipped: ...]`, which is not counted as an auto-retry. Push retries are internal to the tool call, so they never appear in the recorded arguments; the marker line is the only source, and archives recorded before plugin 2.8.0 have none. Retries are counted from `[push-retry: ...]` only, so archives with legacy `[first-push-attempt: ...]` lines and newer `[push-attempt N]` lines produce the same counts.
- **Output compaction.** The report header shows the currently effective spill retention and caps, and the section after Push proxy retries states the currently effective `compactOutput` value, its source (explicit `--compact-output`, the selected profile's `cordis.patch.yml` `git-tool` / `include: git-tool` row, or the plugin default), and the effect of that value, plus this window's compactable-call counts and an estimated token saving. `compact` omitted rows are labeled with the current setting, not with the setting in force at call time; the observed compaction count is read from the result markers. Token estimates pair each marker with its command block and compare the spill file against the model-facing block using ASCII ≈ 4 chars/token and non-ASCII ≈ 1 char/token (a rough estimate, not an official tokenizer). Only regular `dsh-git-compact-*.txt` files inside a system temp root are read (the user's temp directory or a shell per-session temp subdirectory); missing, expired or capacity-evicted, oversized, non-file, or out-of-temp-dir spills are reported as unreadable, never as zero savings.
- **Errors.** Grouped by the model-facing error text, so causes stay distinct:
  - `not an allowed read-only Git command` / `not a local write command` means the argument was rejected before git ran — usually a whitelist gap, not a failure.
  - `only a final push may end a chain after a local write command` / `chain push command is not allowed` means the chain had a standalone or non-final `push`, or a rejected `push` argument; it is a validation rejection, not a git failure.
  - `compact must be a boolean` means the optional per-call `compact` argument had the wrong type.
  - `pushProxy is only allowed with a chain ending in a trailing push`, `pushProxy requires a chain ending in a trailing push`, or `pushProxy must be a non-empty single-line string` means the optional `pushProxy` parameter was used with `args`/`queries`, with a chain that has no trailing `push`, or with an empty or multiline value.
  - `invalid arguments: provide exactly one of args, queries, or chain` means two modes were passed at once.
  - `your current branch ... does not have any commits`, `bad revision`, `pathspec ... did not match` are real git outcomes, not plugin problems.
  - `unknown tool "git"` means the plugin was disabled at that moment.
- **Round-trip latency.** Measured from tool call to tool result, so it includes shell and sandbox startup (roughly 0.3–1.2 s on Windows), not git work alone. A chain ending in `push` covers both the local shell and the separate push invocation. Compare modes rather than reading absolute numbers as git cost.
- **By day / by workspace.** Useful for spotting a sudden change or a project where the tool sees heavy use.

## Report it

Lead with the one-sentence answer: how many git calls there were, which modes dominate, and the largest error class. Then show the tables that support it. Summarize instead of pasting the whole script output when a short table answers the question. Treat output compaction as supporting detail, not the headline: the header gives the effective spill retention and caps, and the section near the end gives the effective `compactOutput` value, source, effect, counts, and the token-savings estimate with coverage. Mention it in the opening only as at most one short clause (for example whether savings were estimated and why not); leave the counts and limitations to its section. If a current value could not be determined, say so in the header or that section and ask the user to check the `git-tool` row in the current profile or pass `--compact-output true|false` (and `--spill-retention-hours <n>` for retention); do not present the plugin default as the confirmed setting. When an explicit `--compact-output` or `--spill-retention-hours` was supplied, state that it is an explicit input rather than a value read from the profile.

The report contains local workspace paths. Keep them for the user's own reading; drop or shorten them when the report will be shared outside the machine.

## Constraints

- **Read-only.** The script opens session archives and never writes to or deletes them.
- **Not realtime.** Archives are written by the session layer; the newest call may not be on disk yet.
- **Compaction setting resolution.** The script reads only the selected profile's `cordis.patch.yml` `git-tool` / `include: git-tool` row (restricted YAML: booleans and non-negative integers; anchored, tagged, flow-style, or merged values and `--patch` overlays cannot be resolved). It does not read bundle layers or the setting that was in force when an archived call happened; those cases are reported as unconfirmed or as current-setting labels with observed counts, never guessed.
- **Spill files expire.** Compaction spill files default to 8 days (192 hours) of retention so the default 168-hour report window is covered with a one-day margin, configurable through `compactSpillRetentionHours` (1–720 hours). Expired files are deleted lazily at most once per hour before a later spill write; the total cap (`compactSpillTotalBytes`) is enforced on every spill write by evicting the oldest files first when the incoming spill would exceed it. A compacted original larger than the single-file cap (`compactSpillMaxBytes`, at most 4 MiB) is returned raw instead of being spilled. Older or evicted compacted results are reported as unreadable rather than estimated from memory. Spill lookups accept the user's system temp directory (for example `%LOCALAPPDATA%\Temp` on Windows or `/tmp`) as well as the shell's per-session temp directory, because the Host writes spills to the former while a sandboxed shell's `TMP`/`TEMP` may point at the latter.
- **Format dependency.** Parsing depends on the current session archive layout (`session.v4.jsonl.zstd`, `tool/call` and `tool/result` events), the stable `[output compacted: stdout (full output: <path>)]` marker, and the git tool's stable `[push-retry: ...]` / `[push-retry-skipped: ...]` markers. If DSH changes that layout or a future plugin changes a marker, the script reports zero calls or zero auto-retries instead of guessing — say so rather than inventing numbers.
- **Git tool only.** The report counts the `git` tool; calls typed directly into a shell are not included.
