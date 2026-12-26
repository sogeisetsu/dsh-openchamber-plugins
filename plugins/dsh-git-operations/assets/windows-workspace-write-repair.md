# Windows workspace-write write repair

Use this skill when a Windows DSH session runs in `workspace-write` mode and a
command cannot write or replace an **existing** file inside the workspace, or
the first sandboxed command fails before running — not only git commands.
Typical symptoms:

- `error: unable to unlink old '<path>': Invalid argument`
- `error: unable to create file '<path>': Permission denied` / `Access is denied`
- `Permission denied` or `Access is denied` while a build tool, package manager,
  editor, or git `switch` / `merge` / `checkout` / `restore` replaces a workspace file
- `sandbox-local: windows-acl workspace grant failed: Win32Error: SetNamedSecurityInfoW failed (Win32 5)`
  or `windows-acl-run: ...` while provisioning the workspace root: the current
  user lacks effective `WRITE_DAC` or `WRITE_OWNER` on the workspace root
- `fatal: Unable to create '<...>/index.lock': Permission denied` in a linked
  worktree whose Git directory lives outside the workspace root

On Windows the sandbox runs commands at Low integrity. Workspace files and
directories that existed before the sandbox write label was provisioned can
lack the `Low Mandatory Level` integrity label (and sometimes the per-user
write grant). Commands can still write `.git` or new files whose parent is
already labeled, while replacing existing files is denied.

The sandbox's own `SetNamedSecurityInfoW` grant needs the current user to hold
effective `WRITE_DAC` **and** `WRITE_OWNER` on the workspace root (the Low label
lives in the SACL). File ownership alone grants only `WRITE_DAC`. A workspace
root that inherited only `Modify` for `Authenticated Users` can therefore fail
its very first sandboxed command. In addition, changing the root does not make
pre-existing descendants inherit the new label or capability ACE (DSH #9559),
so the directory tree must be checked explicitly.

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
   Node.js: use `node` when it is on `PATH`, or the bundled Node.js path
   returned by `load_workspace_dependencies` (when available) if `node` is
   missing:

   ```pwsh
   node "<base directory>/repair-workspace-labels.mjs" --root "<workspaceRoot>" --target "<failingPath>"
   ```

   `<base directory>` is this skill's resource directory. `--target` can be a
   file or directory and can be repeated; omit it to scan the whole workspace.
   Add `--json` for machine-readable output.
   If every read fails with `spawn EPERM` / `icacls read failed`, the confined
   session is blocking Node's child processes: rerun this same read-only
   dry-run through one approved full-access call, then continue.

3. The script reports `checked`, `missing`, and `would-repair` for Low labels,
   plus `Directory access: checked ... missing ... repaired ... failed ...` for
   the effective `WRITE_DAC`/`WRITE_OWNER` check on every directory. A missing
   access count above zero means the sandbox workspace grant cannot be
   provisioned or a label cannot be set yet; `accessFailed` counts directories
   whose rights could not be read or checked. Optionally verify a path directly:

   ```pwsh
   icacls "<path>"
   ```

   The output must contain `Mandatory Label\Low Mandatory Level`. Missing
   label lines on an existing path confirm the diagnosis.

## Repair (one explicit full-access approval)

Ask the user for one full-access approval before applying changes (in DSH,
call `pwsh` once with `sandbox_permissions: "danger-full-access"` and a
`justification` so the approval prompt asks the user, or ask the user to
switch the session to full access temporarily). Explain that the script will
add the current user's full-control entry only where needed and set the Low
integrity label recursively for the missing items, without changing file
contents.

Run the same command with the same Node.js runtime and `--apply` inside that
one approved call:

```pwsh
node "<base directory>/repair-workspace-labels.mjs" --root "<workspaceRoot>" --target "<failingPath>" --apply
```

What the script does for each item missing the Low label:

1. checks the effective `WRITE_DAC`/`WRITE_OWNER` state of every directory
   first; for a directory where either is missing and `WRITE_DAC` is available,
   grants the current user an explicit FullControl ACE on that directory only
   (through the bundled PowerShell helper, preserving owner and SACL), so the
   sandbox grant and label changes can proceed;
2. grants the current user's SID full control (`icacls <path> /grant *<sid>:(F)`)
   only where the access helper did not already do it, which is required to
   change the integrity label;
3. sets `(OI)(CI)L` on directories and `L` on files;
4. re-reads the label and verifies it took effect.

It never leaves the given root, skips symbolic links, does not delete files,
does not change owners or file contents, and records each failure while
continuing with the remaining items. Exit codes: `0` success, `1` unsupported
platform, any failed item, or a directory-access check failure, `2` bad
arguments.

## Verify and retry

1. Confirm the summary says `failed 0` and `repaired` matches the missing
   count, and `Directory access` reports `failed 0` with no helper error.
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

The git tool's separate `workspaceProvisioning` config (default `"auto"`)
prepares the sandbox access itself before Git runs: it ensures the current
user's effective `WRITE_DAC`/`WRITE_OWNER` on the workspace root, and for a
linked worktree whose Git directory lies outside the workspace root it applies
the workspace capability ACE, container-delete deny, and Low label to the
existing Git directories and non-object files (new files inherit them). Set
`workspaceProvisioning: "off"` to disable that automatic ACL preparation.
