# Git operations

Adds a `git` tool to DeepSeek Harness so the agent can run Git inside a `workspace-write` session without switching to full access. It also prepares Windows sandbox access, compacts output, and bundles two repair and reporting skills, all while keeping Git in the same workspace sandbox.

![Overview: use Git in workspace-write without repeated escalation](overview.png)

## Features

- Run `clone`, `fetch`, `pull`, `push`, and local Git without repeated permission escalations.
- Batch independent read-only checks with `queries` and run fail-fast local write sequences with `chain`, with an optional trailing `push`.
- Compact `status` / `log` / `diff` / `show` output by default; the full output is written to a temporary spill file with configurable 8-day retention and size caps.
- Retry `ls-remote` / `fetch` once automatically after transient network failures, and retry non-destructive `push` once through a usable proxy; destructive pushes are never auto-retried.
- Prepare Windows sandbox access for the workspace root and linked-worktree Git directories, and detect or repair missing workspace Low labels.
- Ship `git-usage-report` and `windows-workspace-write-repair` as separate plugin rows that can be disabled independently.

## Usage

- Invoke the `git` tool in chat: `args` for one command, `queries` for read-only batches, `chain` for dependent local writes, and `sandbox_permissions` with `justification` for a one-time escalation request.
- On Windows, adjust `workspaceProvisioning` and `workspaceLabelRepair` in the plugin configuration; see the README for all fields, settings, and failure messages.

## Limits and notes

- Repositories and clone targets must stay inside the session workspace; writes require `workspace-write`, and `read-only` allows only read-only commands.
- HTTPS credentials must already exist in Git Credential Manager and are visible to the sandboxed Git process for that call only; SSH remotes do not use this path.
- The Windows sandbox cannot use local paths or `file://` remotes; use an HTTPS remote. Git has no transaction, so a failed `chain` keeps the steps that already succeeded.
- Provisioning and repair edit ACLs on your repository metadata; `workspaceProvisioning: "off"` disables automatic provisioning.

## License

MIT
