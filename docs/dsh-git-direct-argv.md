# Direct argv execution for a Host tool on Windows

The `git` tool in `plugins/dsh-git-operations` runs one Git command without a
fresh PowerShell process when the running Host exposes the `sandbox` and
`subprocess` services. This note records the mechanism it relies on, the
constraints that made it safe, and what was verified against the installed DSH.

Verified against: **DSH 0.3.0-rc.2**, installed `dsh-shell`, `dsh-pwsh-sandbox`,
`dsh-sandbox`, `dsh-sandbox-local`, `dsh-subprocess`, `dsh-subprocess-local`,
and `cordis` sources, plus a live Desktop session on 2026-12-16.

## The shell seam has no argv request

`ShellExecRequest` in `dsh-shell/src/types.ts` carries only `command: string`.
`SandboxPwshExecutor` resolves that string into a `pwsh -NoLogo -NoProfile
-NonInteractive -Command ...` argv, confines the argv, and passes it to
`ctx.subprocess.spawn`. A tool using `ctx.shell.execute` therefore always pays
a PowerShell startup, even when the command is a single native executable such
as `git`.

A plugin context can still reach the two lower services without importing any
`@deepseek-ai/*` package:

- `ctx.get(name)` reads a provided service without an `inject` requirement
  (`cordis/src/reflect.ts`). A missing service returns `undefined`; probe it
  and fall back to `ctx.shell`.
- `ctx.sandbox.confine(argv, policy, signal)` returns the wrapped argv plus
  `enforcement`, the backend's denial signatures, and structured runner-failure
  rules (`dsh-sandbox/src/index.ts`).
- `ctx.subprocess.spawn(spec)` takes an explicit `SubprocessSpawnSpec`:
  `argv`, `cwd`, per-stream stdio (`{ maxBytes, spill }` for collection),
  `graceMs`, a signal, and explicit environment entries
  (`dsh-subprocess/src/types.ts`).

## What the direct path must carry over

1. **Same sandbox policy.** Call `confine` with the policy resolved from
   `ctx.sandboxPolicy` for the calling session; under `danger-full-access` no
   confinement is needed. Never spawn an unconfined Git argv under a confined
   mode.
2. **Same budgets.** Resolve the request through `ctx.shell.resolve` first so
   `timeoutMs`, `stdoutMaxBytes`, and `workdir` still come from the mounted
   shell configuration. Pass the matching collect caps and spill limits to
   `subprocess.spawn`.
3. **Same cancellation.** Build one deadline signal from the caller abort
   signal and the timeout. On timeout or abort the signal terminates the
   spawned process through the subprocess service; distinguish timeout from
   caller abort when classifying the result.
4. **Same sandbox facts.** Read collected stdout/stderr, apply
   `classifyRunnerFailure` rules before `denialSignatures` (a fatal runner line
   wins; informational lines are excluded), and keep `runnerFailed`/`denied`
   separate from a failed Git command.
5. **Same credential environment.** The Host-injected credential arrives as
   `GIT_CONFIG_KEY_n` / `GIT_CONFIG_VALUE_n` plus `credential.helper=''` in
   the child environment. `dsh-subprocess-local/src/spawn.ts` scrubs keys
   matching `/KEY|PASSWORD|SECRET|TOKEN/i`; those Git config keys do not match
   and survive the scrub, so the direct and shell paths receive the same
   `Authorization` header without putting it in argv.

Shell-only features cannot be silently dropped: when the optional services are
absent, `queries` and `chain` still use the one-shell marker protocol, and
non-Windows hosts keep using `ctx.shell`. When the services are present on
Windows, `queries` and the local part of `chain` also run each allowlisted
command directly in sequence (chain remains fail-fast); a trailing `push` is
still a separate credentialed invocation, while the local commands receive no
credential environment.

## Live check

In a `workspace-write` Desktop session with the packed 1.5.0 bundle installed:

- A single `args` call ran the resolved `git` through
  `ctx.sandbox.confine` and `ctx.subprocess.spawn`; no new `pwsh` process was
  observed during the call, while `git.exe` children ran for the host remote
  lookup, credential lookup, and the sandboxed command.
- `git -c http.proxy=<local> ls-remote origin HEAD` reached the remote and
  returned the expected commit, so the host-injected HTTPS credential still
  works on the direct path.
- A direct `ls-remote` without the proxy failed with the transient network
  message, was retried once, and reported the existing retry note.

The exact latency win depends on host startup and loaded extensions and is not
recorded as a fixed number here.
