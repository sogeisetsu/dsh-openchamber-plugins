# Windows workspace-write write repair

Use this skill when a Windows DSH session runs in `workspace-write` mode and a
command cannot write or replace an **existing** file inside the workspace — not
only git commands. Typical symptoms:

- `error: unable to unlink old '<path>': Invalid argument`
- `error: unable to create file '<path>': Permission denied` / `Access is denied`
- `Permission denied` or `Access is denied` while a build tool, package manager,
  editor, or git `switch` / `merge` / `checkout` / `restore` replaces a workspace file

On Windows the sandbox runs commands at Low integrity. Workspace files and
directories that existed before the sandbox write label was provisioned can
lack the `Low Mandatory Level` integrity label (and sometimes the per-user
write grant). Commands can still write `.git` or new files whose parent is
already labeled, while replacing existing files is denied.

## Non-goals and false alarms

- Does not apply to `read-only` sessions (writing is intentionally forbidden),
  to paths outside the workspace, or to non-Windows hosts.
- Do not repair unrelated denials such as `spawn EPERM` from a piped child,
  PowerShell ConstrainedLanguage errors, or a missing credential/network
  failure. Confirm the failing path is inside the workspace first.
- Only labels/write grants are repaired. Never delete files, change owners,
  remove deny entries, or hand-edit ACLs.

## Diagnosis (read-only)

1. Confirm the session is Windows + `workspace-write` and that the failing
   path is inside the workspace root.
2. Run the bundled dry-run script (`--apply` is intentionally not passed) with
   the Node 22 runtime available in the session:

   ```pwsh
   node "<base directory>/repair-workspace-labels.mjs" --root "<workspaceRoot>" --target "<failingPath>"
   ```

   `<base directory>` is this skill's resource directory. `--target` can be a
   file or directory and can be repeated; omit it to scan the whole workspace.
   Add `--json` for machine-readable output.

3. The script reports `checked`, `missing`, and `would-repair`. A missing count
   above zero confirms this issue. Optionally verify a path directly:

   ```pwsh
   icacls "<path>"
   ```

   The output must contain `Mandatory Label\Low Mandatory Level`. Missing
   label lines on an existing path confirm the diagnosis.

## Repair (one explicit full-access approval)

Ask the user for one full-access approval before applying changes (for example
through a one-shot full-access `pwsh` call, or ask the user to switch the
session to full access temporarily). Explain that the script will add the
current user's full-control entry only where needed and set the Low
integrity label recursively for the missing items, without changing file
contents.

Run the same command with `--apply` inside that one approved call:

```pwsh
node "<base directory>/repair-workspace-labels.mjs" --root "<workspaceRoot>" --target "<failingPath>" --apply
```

What the script does for each item missing the Low label:

1. grants the current user's SID full control (`icacls <path> /grant *<sid>:(F)`),
   which is required to change the integrity label;
2. sets `(OI)(CI)L` on directories and `L` on files;
3. re-reads the label and verifies it took effect.

It never leaves the given root, skips symbolic links, does not delete files,
does not change owners or file contents, and stops on failures. Exit codes:
`0` success, `1` unsupported platform or any failed item, `2` bad arguments.

## Verify and retry

1. Confirm the summary says `failed 0` and `repaired` matches the missing
   count.
2. Verify the repaired path with `icacls "<path>"` shows
   `Mandatory Label\Low Mandatory Level`.
3. Retry the original command **inside the normal `workspace-write` session**
   (not under full access) and confirm it succeeds.
4. If anything still fails, report the exact path and error. Do not loop
   repairs or grant broader permissions; fall back to switching this session
   to full access temporarily and reporting the issue.

## Relationship to the bundled git tool

The git tool's `workspaceLabelRepair` config accepts `"detect"` (default: emits
a hint pointing here), `"auto"` (runs the same repair engine before
worktree-mutating Git commands once per workspace/repository), and `"off"`.
This skill remains usable independently for any other tool or command.
