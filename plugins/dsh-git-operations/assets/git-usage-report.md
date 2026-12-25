# Git tool usage report

Answer "how is the `git` tool actually being used?" from the local DSH session archives: call volume, the `args` / `queries` / `chain` split, command mix, errors, round-trip latency, and whether batching, fail-fast chains, trailing chain pushes, push proxy retries, and output compaction are being adopted.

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

If `node` on `PATH` is missing or older than 22.15, the script exits 4; when the `load_workspace_dependencies` tool is available it reports a bundled Node.js path that can run the script instead.

## How to read the output

- **Mode split.** `args` is one command per call; `queries` batches up to 4 independent read-only checks; `chain` runs up to 8 dependent local writes by default and stops on the first failure, with an optional single final `push` that runs as a separate credentialed invocation in the same tool call. Shares show which modes are actually used.
- **Adoption.** `add→commit in one chain` versus `add→commit as two separate calls` shows whether fail-fast chains replaced the two-call pattern. `read-only units inside queries` shows how many inspections were batched rather than issued one by one. `chains ending in push` counts chains that use the optional trailing `push`.
- **Push proxy retries.** `standalone push calls` counts `args` calls whose command is `push`; `manual proxy prefix share` is the subset whose `args` contain a `-c http.proxy=...` (or per-host `http.<url>.proxy=...`) token. `chain` trailing pushes carry no proxy prefix in the recorded arguments, and an explicit `pushProxy` parameter is not counted as a manual prefix. `push auto-retries` counts results containing the stable `[push-retry: ...]` line the tool emits after its one automatic retry; `succeeded` means the retry exited 0, while `still failing or not started` covers retries that failed or could not start. Push retries are internal to the tool call, so they never appear in the recorded arguments; the marker line is the only source, and archives recorded before plugin 2.8.0 have none.
- **Output compaction.** `compact: true` / `compact: false` count explicit per-call switches in `args` / `queries`; `compact` omitted follows the plugin/profile default (compaction is on by default since 2.0.0). `results with [output compacted` counts model-facing results that actually compacted a `status` / `log` / `diff` / `show` output; the uncompacted text is in the spill file named by that marker. Archives do not record the plugin version or profile config, so omitted calls cannot be split retroactively. `chain` ignores `compact`.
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

Lead with the one-sentence answer — volume, which modes dominate, and the largest error class — then show the tables that support it. Summarize instead of pasting the whole script output when a short table answers the question.

The report contains local workspace paths. Keep them for the user's own reading; drop or shorten them when the report will be shared outside the machine.

## Constraints

- **Read-only.** The script opens session archives and never writes to or deletes them.
- **Not realtime.** Archives are written by the session layer; the newest call may not be on disk yet.
- **Format dependency.** Parsing depends on the current session archive layout (`session.v4.jsonl.zstd`, `tool/call` and `tool/result` events) and on the git tool's stable `[push-retry: ...]` marker line. If DSH changes that layout or a future plugin changes the marker, the script reports zero calls or zero auto-retries instead of guessing — say so rather than inventing numbers.
- **Git tool only.** The report counts the `git` tool; calls typed directly into a shell are not included.
