/**
 * Tool registration and execution flow for the git tool.
 */

import { randomUUID } from 'node:crypto'
import { statSync } from 'node:fs'
import {
  buildBatchCommand,
  buildChainCommand,
  buildCommand,
  buildGitEnv,
  isInside,
} from './shell.js'
import { localPathTargets, splitGlobalOptions } from './args.js'
import { isAllowedBatchQuery } from './batch.js'
import { isAllowedChainCommand, isAllowedChainPushCommand } from './chain.js'
import { credentialConfig } from './credentials.js'
import {
  isConfinedMode,
  resolveBatchLimits,
  resolveSystemProxy,
  resolveWorkdir,
  resolveWorkspaceLabelRepair,
  resolveWorkspaceProvisioning,
} from './config.js'
import { validateArgs } from './validate.js'
import {
  WORKTREE_MUTATING_COMMANDS,
  buildWorkspaceLabelHint,
  ensureWorkspaceLabels,
  isWorkspaceLabelFailure,
} from './labels.js'
import {
  buildCredentialHint,
  buildFailureHints,
  isNetworkFailure,
  isSuccessfulResult,
  isTransientNetworkFailure,
  renderPushAttempts,
} from './hints.js'
import {
  buildProxyRetryArgs,
  createNetworkProxyResolver,
  explicitProxyValue,
  hasProxyConfig,
  normalizeFallbackProxy,
} from './proxy.js'
import { directRuntimeFor, runDirectGit } from './direct.js'
import { BATCH_MODES, parseBatchResult, renderBatchBlocks } from './batch-output.js'
import { compactResultForCommand } from './compaction.js'
import { analyzePushArgs } from './push-policy.js'
import { finalizeToolText, renderGitResult } from './render.js'
import { abortError, wrapFailure } from './errors.js'
import { createRemoteUrlCache, redactRemoteUrls } from './urls.js'
import { ESCALATION_TARGETS, approveGitEscalation } from './escalation.js'
import {
  provisionLinkedWorktreeAccess,
  provisionWorkspaceRootAccess,
} from './windows-access.js'

const TOOL_NAME = 'git'
const PROMPT_SECTION = 'tool:git'

/** First non-empty error line of a failed push, redacted and capped for a retry note. */
function firstPushErrorLine(result) {
  const stderr = typeof result?.stderr?.text === 'string' ? result.stderr.text : ''
  const stdout = typeof result?.stdout?.text === 'string' ? result.stdout.text : ''
  const line = `${stderr}\n${stdout}`.split(/\r?\n/).map((item) => item.trim()).find((item) => item !== '')
  return line === undefined ? undefined : redactRemoteUrls(line).slice(0, 200)
}

function checkWorkdir(workdir, policy) {
  if (workdir === undefined) return
  if (policy !== undefined && policy.mode !== 'danger-full-access' && !isInside(policy.workspaceRoot, workdir)) {
    throw new Error(
      `invalid cwd: ${workdir} is outside the session workspace (${policy.workspaceRoot}) under ${policy.mode}; `
      + 'open that folder as the session workspace or switch this session to full access',
    )
  }
  let stat
  try {
    stat = statSync(workdir)
  } catch (error) {
    if (error && error.code === 'ENOENT') throw new Error(`invalid cwd: ${workdir} does not exist`)
    throw new Error(`invalid cwd: ${workdir} cannot be inspected (${error instanceof Error ? error.message : String(error)})`)
  }
  if (!stat.isDirectory()) throw new Error(`invalid cwd: ${workdir} is not a directory`)
}

/**
 * Register the `git` tool and its short routing prompt. Disposal follows the
 * plugin fiber: both registrations are effect-owned by the Cordis context.
 */
export function apply(ctx, config = {}) {
  const sandboxPolicy = ctx.get('sandboxPolicy')
  const remoteUrlCache = createRemoteUrlCache()
  const limits = resolveBatchLimits(config)
  const compactDefault = typeof config?.compactOutput === 'boolean' ? config.compactOutput : true
  const workspaceLabelRepair = resolveWorkspaceLabelRepair(config)
  const workspaceProvisioning = resolveWorkspaceProvisioning(config)
  const labelRepairCache = new Map()
  const accessCache = new Map()
  const fallbackProxy = normalizeFallbackProxy(config?.fallbackProxy)
    ?? normalizeFallbackProxy(process.env.DSH_GIT_FALLBACK_PROXY)
  const resolveNetworkProxy = createNetworkProxyResolver({
    fallbackProxy,
    systemProxyEnabled: resolveSystemProxy(config),
  })

  const isWindows = process.platform === 'win32'
  ctx.systemPrompt.section({
    name: PROMPT_SECTION,
    order: 1011,
    text: 'Use the `git` tool instead of a shell for Git commands; it runs Git under the current file policy. '
      + 'Pass exactly one of `args`, `queries`, or `chain` per call. '
      + (isWindows
        ? `On Windows, pass several independent read-only checks in one call as \`queries\` `
          + `(up to ${limits.batchMax} per call, allowlisted forms only; see the tool description). `
          + 'If more checks are needed than fit, split them across further `queries` calls; '
          + 'read-only commands outside the allowlist use `args`, one command per call. '
          + `For dependent local write steps (add then commit, switch then merge), pass them as \`chain\` `
          + `(up to ${limits.chainMax} links in total: allowlisted local writes plus an optional final \`push\`); `
          + 'a failed step stops the rest, but earlier successful steps are not rolled back. '
          + 'The final `push` link runs only after every local step succeeds. '
          + 'A chain trailing push and a standalone push retry once automatically on a transient network failure when a usable proxy is available, '
          + 'except a destructive push (force, delete, mirror, prune, or a forced/deleting refspec), which is never retried automatically and is marked `[push-retry-skipped:`; '
          + 'check remote refs read-only before retrying it. Never prepend a manual "-c http.proxy=..." prefix. Pass `pushProxy` on a chain call to use an explicit per-call proxy for its trailing push. '
          + 'A clean-worktree release fits in one chain when it fits the limit: '
          + '`switch main`, `merge --no-ff <branch>`, `tag -a <name> -m <msg>`, then `push --follow-tags`. '
        : 'On this platform `queries` and `chain` are unavailable; use `args` with one command per call. ')
      + 'All other network commands (clone/fetch/pull/ls-remote) use `args`, one command per call; '
      + '`push` uses `args` only when it stands alone. '
      + 'Read-only status/log/diff/show output is compacted by default '
      + '(plugin config `compactOutput` can disable this) with full output in a spill file; '
      + 'pass `compact: false` when you need the raw output.',
  })

  ctx.tools.register({
    name: TOOL_NAME,
    description: 'Run Git commands in the session workspace. Use this tool instead of pwsh or bash for Git: '
      + 'it uses an HTTPS setup that works inside the file sandbox and keeps writes inside the workspace. '
      + `Provide exactly one of \`args\` (one Git command), \`queries\` (up to ${limits.batchMax} independent read-only commands `
      + `in one shell call), or \`chain\` (up to ${limits.chainMax} dependent local write commands that stop on first failure). `
      + 'Batch modes work in any Windows session; network commands are not allowed in batch modes, except a final `push` link in `chain`. '
      + 'Arguments are passed to Git verbatim; use `-c key=value` in `args` for per-command configuration '
      + 'because global/system config writes are outside the sandbox. '
      + 'A sandbox-denied call may be retried once with `sandbox_permissions` ("danger-full-access") and '
      + '`justification`; the approval prompt asks the user and the wider mode applies only to that call. '
      + 'A transient network failure on a standalone `push` or a chain trailing `push` is retried once automatically through a usable proxy when one is available, '
      + 'so do not prepend `-c http.proxy=...`; `pushProxy` sets a per-call proxy for a chain trailing push. '
      + 'A destructive push (`--force`, `--delete`, `--mirror`, `--prune`, or a forced/deleting refspec) is never retried automatically; '
      + 'check remote refs read-only before retrying it. '
      + 'status/log/diff/show output in args and queries is compacted by default (full output goes to a spill file); '
      + 'pass compact: false for raw output.',
    parameters: {
      type: 'object',
      properties: {
        args: {
          type: 'array',
          items: { type: 'string' },
          description: 'Git arguments after the executable, for example ["status","--short"] '
            + 'or ["clone","--depth","1","https://example.com/repo.git","checkout"]. '
            + 'Mutually exclusive with queries.',
        },
        queries: {
          type: 'array',
          items: { type: 'array', items: { type: 'string' } },
          description: `Up to ${limits.batchMax} independent read-only Git commands to run in one shell call on Windows, `
            + 'for example [["status","--short"],["log","--oneline","-3"]]. '
            + 'Allowed: status/log/diff/show/branch/remote/tag (list forms), stash list/ls, reflog show/list/exists, rev-list, '
            + 'rev-parse, worktree list, config --get/--list, ls-files, ls-tree, for-each-ref, show-ref, '
            + 'symbolic-ref (read form), cat-file (explicit objects, no --batch), describe, shortlog, name-rev, '
            + 'blame, check-ignore <path>, merge-base. '
            + '`branch --list --all <pattern>` and `branch --remotes` are listing forms. '
            + 'No leading global options, stdin, network commands, or write commands; tag creation/deletion '
            + 'and bare branch names are rejected. Results are returned per command with exit codes. '
            + 'Mutually exclusive with args.',
        },
        chain: {
          type: 'array',
          items: { type: 'array', items: { type: 'string' } },
          description: `Up to ${limits.chainMax} dependent Git commands in one shell call on Windows, `
            + 'for example [["add","README.md"],["commit","-m","update"]]. '
            + 'Runs in order and STOPS at the first non-zero exit; later commands are not run. '
            + 'Allowed: add/commit/switch/checkout/merge/mv/rm/apply/restore, tag (creation only: no -d/-s), '
            + 'stash push/pop/apply (no clear/drop/--patch), branch -d/--delete (--force/-D rejected); '
            + 'switch -c/-C create a branch and are accepted. '
            + 'A single final `push` link is allowed: it runs as a separate credentialed Git invocation only after every local link succeeds. '
            + 'No network commands besides the final push, no global config options, no interactive editors; file-option values '
            + '(-F/--file/-t/--template) and path arguments must stay inside the workspace '
            + '(inside the cwd repo under full access). '
            + 'Git has no transaction rollback: changes from earlier successful steps remain. '
            + 'Mutually exclusive with args and queries.',
        },
        pushProxy: {
          type: 'string',
          description: 'Optional proxy URL used only for the trailing push of this chain (for example "http://127.0.0.1:7890"). '
            + 'Applies to this call only and is never written to Git config; requires a chain ending in a trailing push. '
            + 'Use it instead of adding "-c http.proxy=..." to args.',
        },
        cwd: {
          type: 'string',
          description: 'Working directory for the command. Defaults to the session workspace; '
            + 'a relative path resolves against it.',
        },
        timeoutMs: {
          type: 'number',
          description: 'Timeout in milliseconds. The shell executor applies its configured default and cap; '
            + 'use a larger value for long clones.',
        },
        stdin: {
          type: 'string',
          description: 'Text to write to Git\'s stdin, then close it.',
        },
        compact: {
          type: 'boolean',
          description: 'For args and queries, compact status/log/diff/show output and write the full text '
            + 'to a spill file. Omit to use the plugin config compactOutput (default true); '
            + 'false forces raw output, true forces compaction. Ignored for chain.',
        },
        sandbox_permissions: {
          type: 'string',
          enum: [...ESCALATION_TARGETS],
          description: 'The narrowest wider sandbox mode for a one-shot retry of the exact Git operation '
            + 'the sandbox just denied; the retry asks the user for approval.',
        },
        justification: {
          type: 'string',
          description: 'Required with sandbox_permissions: one sentence for the user explaining why this '
            + 'exact Git operation needs the wider access. Use the language of the user\'s current request.',
        },
      },
      additionalProperties: false,
    },
    output: {
      schema: { type: 'string' },
      render: (_args, value) => [{ type: 'text', text: value }],
    },
    async execute(args, exec) {
      validateArgs(args, limits)
      const compact = args.compact === undefined ? compactDefault : args.compact
      const signal = exec.signal
      if (signal && signal.aborted) throw abortError()

      const sessionCwd = exec.agent === undefined
        ? undefined
        : await ctx.workingDirectory.ensure(exec.agent, signal)
      const workdir = resolveWorkdir(args.cwd, sessionCwd)
      let policy = sandboxPolicy === undefined
        ? undefined
        : sandboxPolicy.resolve(exec.agent === undefined ? {} : { session: exec.agent.session })
      if (args.sandbox_permissions !== undefined) {
        const approvedMode = await approveGitEscalation({
          sandboxPermissions: args.sandbox_permissions,
          justification: args.justification,
          effectiveMode: policy?.mode,
          ctx,
          exec,
        })
        if (policy !== undefined && approvedMode !== policy.mode) {
          policy = { ...policy, mode: approvedMode }
        }
      }
      checkWorkdir(workdir, policy)

      const mode = policy === undefined ? undefined : policy.mode
      // Confinement is decided once, here, from both the policy and the shell's
      // own mode, so the credential helper never has to reach into ctx.shell.
      const confined = isConfinedMode(mode) && ctx.shell.sandboxMode !== undefined
      const batched = Array.isArray(args.queries)
      const chained = Array.isArray(args.chain)
      const chainHasPush = chained && args.chain.at(-1)?.[0] === 'push'
      const localChain = chainHasPush ? args.chain.slice(0, -1) : (chained ? args.chain : undefined)
      const pushArgs = chainHasPush ? args.chain.at(-1) : undefined
      const trailingPushPolicy = chainHasPush ? analyzePushArgs(pushArgs) : undefined
      // A per-call proxy for the trailing push becomes a leading `-c` option
      // on the effective push argv only; labels keep showing the caller's push
      // args so a credential-bearing proxy URL is never echoed back.
      const explicitChainProxy = chainHasPush ? normalizeFallbackProxy(args.pushProxy) : undefined
      const chainPushArgs = explicitChainProxy !== undefined
        ? ['-c', `http.proxy=${explicitChainProxy}`, ...pushArgs]
        : pushArgs
      // Batch modes work in ANY Windows session: the speed win comes from
      // sharing one shell process, not from confinement, and no credential is
      // involved. (Non-Windows is rejected earlier in validateArgs.)
      // In a confined session, chain paths are fenced to the session
      // workspace; under full access the cwd may sit outside the workspace,
      // so paths are validated against the cwd repo itself instead.
      const chainRoot = confined ? policy?.workspaceRoot : undefined
      if (chained) {
        args.chain.forEach((link, index) => {
          const isTrailingPush = index === args.chain.length - 1 && link[0] === 'push'
          const ok = isTrailingPush
            ? isAllowedChainPushCommand(link, workdir, chainRoot)
            : isAllowedChainCommand(link, workdir, chainRoot)
          if (!ok) {
            throw new Error(`invalid chain command: ${link.join(' ')}`)
          }
        })
      }
      const nonce = batched || chained ? randomUUID() : undefined
      const assist = batched || chained
        ? { config: [], skipped: undefined }
        : await credentialConfig(args.args, workdir, confined, remoteUrlCache)
      const command = batched || chained ? undefined : splitGlobalOptions(args.args).command
      const localPaths = batched || chained ? [] : localPathTargets(args.args)
      const env = batched || chained
        ? { ...buildGitEnv(process.platform, assist.config), GIT_PAGER: 'cat', NO_COLOR: '1' }
        : buildGitEnv(process.platform, assist.config)
      const directEnv = { NO_COLOR: '1', PAGER: 'cat', GIT_PAGER: 'cat', ...env }
      // Only `args` uses the direct argv fast path; batch and chain keep their
      // one-shell-process protocol, and non-Windows sessions fall back to the
      // shell executor unchanged.
      const directRuntime = batched || chained || policy === undefined
        ? undefined
        : directRuntimeFor(ctx, mode)
      const requestBase = {
        env,
        ...(workdir !== undefined ? { workdir } : {}),
        ...(args.timeoutMs !== undefined ? { timeoutMs: args.timeoutMs } : {}),
        ...(args.stdin !== undefined ? { stdin: args.stdin } : {}),
        ...(policy !== undefined ? { sandboxPolicy: policy } : {}),
      }
      const buildArgsRequest = (argv) => ({
        command: buildCommand(process.platform, argv),
        ...requestBase,
      })
      let request
      if (chained) {
        request = {
          command: buildChainCommand(process.platform, localChain, nonce, limits.chainMax),
          ...requestBase,
        }
      } else if (batched) {
        request = {
          command: buildBatchCommand(process.platform, args.queries, nonce, limits.batchMax),
          ...requestBase,
        }
      } else {
        request = buildArgsRequest(args.args)
      }

      let labelRepairNote = ''
      if (workspaceLabelRepair === 'auto' && process.platform === 'win32'
        && mode === 'workspace-write' && typeof policy?.workspaceRoot === 'string') {
        const needsPreflight = chained || (command !== undefined && WORKTREE_MUTATING_COMMANDS.has(command))
        if (needsPreflight) {
          try {
            const prepared = await ensureWorkspaceLabels(workdir, policy.workspaceRoot, labelRepairCache)
            if (prepared !== undefined && prepared.repaired > 0) {
              labelRepairNote = `\n[note: automatically repaired ${prepared.repaired} workspace sandbox write label(s); continuing the Git command.]`
            } else if (prepared !== undefined && prepared.failed > 0) {
              labelRepairNote = `\n[note: automatic workspace sandbox write-label repair failed for ${prepared.failed} item(s); if the command fails, run the windows-workspace-write-repair skill.]`
            }
          } catch {}
        }
      }

      let provisioningNote = ''
      if (workspaceProvisioning !== 'off' && process.platform === 'win32'
        && mode === 'workspace-write' && confined && typeof policy?.workspaceRoot === 'string') {
        // A linked worktree's index/objects/refs live outside the workspace root.
        // Only commands that may write the Git directory need the capability grant.
        const needsGitDirs = chained || (!batched && !isAllowedBatchQuery(args.args))
        try {
          const root = await provisionWorkspaceRootAccess({
            workspaceRoot: policy.workspaceRoot,
            cache: accessCache,
          })
          if (!root.ok && root.error) {
            provisioningNote += `\n[note: automatic Windows sandbox access preparation failed for the workspace root: ${root.error}; if Git cannot write, run the windows-workspace-write-repair skill or switch the session to a full-access mode.]`
          } else if (root.changed) {
            provisioningNote += `\n[note: granted the current user full control on the workspace root so the Windows sandbox can provision its workspace grant (${root.path}).]`
          }
          if (needsGitDirs) {
            const linked = await provisionLinkedWorktreeAccess({
              workspaceRoot: policy.workspaceRoot,
              workdir,
              cache: accessCache,
            })
            if (linked.applicable) {
              if (!linked.ok) {
                provisioningNote += `\n[note: automatic Windows sandbox preparation failed for the linked-worktree Git directory: ${linked.error}; if Git reports Permission denied on index.lock or .git paths, run the windows-workspace-write-repair skill or switch the session to a full-access mode.]`
              } else if (linked.changed) {
                const dirs = linked.directories.map((dir) => JSON.stringify(dir)).join(', ')
                provisioningNote += `\n[note: extended the workspace sandbox write grant to the linked-worktree Git directories (${dirs}).]`
              }
            }
          }
        } catch (error) {
          provisioningNote += `\n[note: automatic Windows sandbox access preparation failed: ${error instanceof Error ? error.message : String(error)}.]`
        }
      }

      const runOnce = async (attemptRequest = request, attemptArgs = args.args) => {
        let spec
        try {
          spec = ctx.shell.resolve(attemptRequest)
        } catch (error) {
          throw signal && signal.aborted ? abortError() : wrapFailure(error)
        }
        if (directRuntime !== undefined) {
          try {
            return await runDirectGit({
              runtime: directRuntime,
              spec,
              gitArgs: attemptArgs,
              workdir: spec.workdir,
              env: directEnv,
              policy,
              signal,
              stdin: args.stdin,
            })
          } catch (error) {
            if (signal && signal.aborted) throw abortError()
            if (error && error.name === 'AbortError') throw error
            throw wrapFailure(error)
          }
        }
        let handle
        try {
          handle = await ctx.shell.execute(spec)
        } catch (error) {
          throw signal && signal.aborted ? abortError() : wrapFailure(error)
        }
        let value
        try {
          value = await handle.result()
        } catch (error) {
          throw signal && signal.aborted ? abortError() : wrapFailure(error)
        }
        if (value.aborted) throw abortError()
        return value
      }

      const runPushStep = async (argv) => {
        const pushAssist = await credentialConfig(argv, workdir, confined, remoteUrlCache)
        const pushEnv = {
          ...buildGitEnv(process.platform, pushAssist.config),
          GIT_PAGER: 'cat',
          NO_COLOR: '1',
        }
        const pushRequest = {
          command: buildCommand(process.platform, argv),
          env: pushEnv,
          ...(workdir !== undefined ? { workdir } : {}),
          ...(args.timeoutMs !== undefined ? { timeoutMs: args.timeoutMs } : {}),
          ...(policy !== undefined ? { sandboxPolicy: policy } : {}),
        }
        let pushSpec
        try {
          pushSpec = ctx.shell.resolve(pushRequest)
        } catch (error) {
          throw signal && signal.aborted ? abortError() : wrapFailure(error)
        }
        const pushDirectRuntime = policy === undefined ? undefined : directRuntimeFor(ctx, mode)
        if (pushDirectRuntime !== undefined) {
          try {
            const pushResult = await runDirectGit({
              runtime: pushDirectRuntime,
              spec: pushSpec,
              gitArgs: argv,
              workdir: pushSpec.workdir,
              env: { NO_COLOR: '1', PAGER: 'cat', GIT_PAGER: 'cat', ...pushEnv },
              policy,
              signal,
              stdin: undefined,
            })
            return { result: pushResult, assist: pushAssist }
          } catch (error) {
            if (signal && signal.aborted) throw abortError()
            if (error && error.name === 'AbortError') throw error
            throw wrapFailure(error)
          }
        }
        let pushHandle
        try {
          pushHandle = await ctx.shell.execute(pushSpec)
        } catch (error) {
          throw signal && signal.aborted ? abortError() : wrapFailure(error)
        }
        let pushValue
        try {
          pushValue = await pushHandle.result()
        } catch (error) {
          throw signal && signal.aborted ? abortError() : wrapFailure(error)
        }
        if (pushValue.aborted) throw abortError()
        return { result: pushValue, assist: pushAssist }
      }

      const finishChainWithPush = async (localResult) => {
        const total = args.chain.length
        const flavor = BATCH_MODES.chain
        const pushLabel = `[${total}/${total}] git ${pushArgs.join(' ')}`
        const parts = renderBatchBlocks(localResult, localChain, nonce, {
          mode, platform: process.platform, kind: 'chain', compact: false,
          startIndex: 0, total,
        })
        if (parts.unsupported) {
          return `[${flavor.prefix}: requires PowerShell 7; use args]\n${pushLabel}\n[not run: ${flavor.notRun}]`
        }
        if (parts.desync) {
          return `${parts.base}\n[${flavor.prefix}: parse desync]\n${pushLabel}\n[not run: ${flavor.notRun}]`
        }
        const blocks = [...parts.blocks]
        const notes = [...parts.notes]
        let failedCount = parts.failed.length
        let notRunCount = parts.notRunCount
        let pushFailureNote
        const localSucceeded = failedCount === 0
          && notRunCount === 0
          && isSuccessfulResult(localResult)
        if (!localSucceeded) {
          notRunCount += 1
          blocks.push(`${pushLabel}\n[not run: ${flavor.notRun}]`)
        } else {
          let pushResult
          let pushAssist
          let pushLaunchError
          try {
            ({ result: pushResult, assist: pushAssist } = await runPushStep(chainPushArgs))
          } catch (error) {
            if (signal && signal.aborted) throw abortError()
            if (error && error.name === 'AbortError') throw error
            pushLaunchError = error instanceof Error ? error.message : String(error)
          }
          if (pushLaunchError !== undefined) {
            blocks.push(`${pushLabel}\n[push failed to run: ${pushLaunchError}]`)
            failedCount += 1
            pushFailureNote = '[chain: the trailing push did not start, so the remote is unchanged; local steps above already took effect. Fix the launch error and retry the push.]'
          } else {
            const pushLocalPaths = localPathTargets(pushArgs)
            const pushStdout = typeof pushResult.stdout?.text === 'string' ? pushResult.stdout.text : ''
            const pushStderr = typeof pushResult.stderr?.text === 'string' ? pushResult.stderr.text : ''
            const pushTimedOut = pushResult.timedOut === true
            const pushFailed = pushTimedOut
              || (typeof pushResult.exitCode === 'number' && pushResult.exitCode !== 0)
            const pushTransient = pushFailed && pushLocalPaths.length === 0
              && pushResult.sandbox?.denied !== true
              && (pushTimedOut || isTransientNetworkFailure(`${pushStdout}\n${pushStderr}`))
            let pushRetry
            let pushRetrySkipped
            let pushProxyInfo
            let pushProxyResolved = false
            if (pushTransient) {
              if (trailingPushPolicy?.destructive) {
                // A destructive push never retries and never probes a proxy.
                pushRetrySkipped = { reasons: trailingPushPolicy.reasons }
              } else {
                const explicit = explicitChainProxy !== undefined || hasProxyConfig(pushArgs)
                let retryArgs
                if (explicit) {
                  pushProxyInfo = {
                    proxy: explicitChainProxy ?? explicitProxyValue(pushArgs),
                    source: 'explicit',
                  }
                  pushProxyResolved = true
                  retryArgs = chainPushArgs
                } else {
                  pushProxyInfo = await resolveNetworkProxy()
                  pushProxyResolved = true
                  retryArgs = buildProxyRetryArgs(pushArgs, pushProxyInfo?.proxy)
                }
                if (retryArgs !== undefined && pushProxyInfo !== undefined) {
                  const firstError = firstPushErrorLine(pushResult)
                  try {
                    const retried = await runPushStep(retryArgs)
                    pushResult = retried.result
                    pushAssist = retried.assist
                    pushRetry = {
                      proxySource: pushProxyInfo.source,
                      succeeded: isSuccessfulResult(pushResult),
                      ...(firstError !== undefined ? { firstError } : {}),
                    }
                  } catch (error) {
                    if (signal && signal.aborted) throw abortError()
                    if (error && error.name === 'AbortError') throw error
                    pushRetry = {
                      proxySource: pushProxyInfo.source,
                      succeeded: false,
                      launchError: error instanceof Error ? error.message : String(error),
                    }
                  }
                }
              }
            }
            const pushBase = renderGitResult(pushResult)
            const pushWithCredential = buildCredentialHint(pushBase, pushAssist, mode, {
              localPath: pushLocalPaths.length > 0,
            })
            if (pushRetrySkipped === undefined && !pushProxyResolved && isNetworkFailure(pushResult, {
              command: 'push',
              localPath: pushLocalPaths.length > 0,
            })) {
              pushProxyInfo = await resolveNetworkProxy()
            }
            const pushHints = buildFailureHints(pushResult, {
              mode,
              assist: pushAssist,
              command: 'push',
              platform: process.platform,
              localPath: pushLocalPaths.length > 0,
              localPaths: pushLocalPaths,
              credentialHintAdded: pushWithCredential !== pushBase,
              proxySource: pushRetry?.proxySource ?? pushProxyInfo?.source,
              proxy: pushProxyInfo?.proxy,
              pushRetry,
              pushRetrySkipped,
            })
            blocks.push(`${pushLabel} (exit ${pushResult.exitCode})\n${renderPushAttempts(pushRetry)}${pushWithCredential}${pushHints}`)
            if (pushResult.timedOut === true || pushResult.exitCode !== 0) {
              failedCount += 1
              pushFailureNote = `[chain: the trailing push ${pushResult.timedOut === true ? 'timed out' : 'failed'}; local steps above already took effect, remote state is unconfirmed. Check the remote refs read-only (for example ["ls-remote","origin"]) before retrying the push.]`
            }
          }
        }
        const footnote = pushFailureNote !== undefined
          ? pushFailureNote
          : flavor.footnote(failedCount)
        if (footnote !== undefined) notes.push(footnote)
        const counts = `${total} commands, ${failedCount} failed`
          + (notRunCount > 0 ? `, ${notRunCount} not run` : '')
        return `${blocks.join('\n')}\n[${flavor.prefix}: ${counts}]`
          + (notes.length > 0 ? `\n${notes.join('\n')}` : '')
      }

      let result
      try {
        result = await runOnce()
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error)
        if (workspaceProvisioning !== 'off' && process.platform === 'win32' && mode === 'workspace-write'
          && confined && typeof policy?.workspaceRoot === 'string'
          && /windows-acl .*workspace grant failed|SetNamedSecurityInfoW failed/i.test(message)) {
          let repaired
          try {
            repaired = await provisionWorkspaceRootAccess({
              workspaceRoot: policy.workspaceRoot,
              force: true,
              cache: new Map(),
            })
          } catch {}
          if (repaired?.ok && repaired.changed) {
            provisioningNote += `\n[note: granted the current user full control on the workspace root after the sandbox grant failed; retrying the Git command once (${repaired.path}).]`
            result = await runOnce()
          } else {
            throw error
          }
        } else {
          throw error
        }
      }
      const workspaceLabelHint = workspaceLabelRepair !== 'off'
        && isWorkspaceLabelFailure(result, { mode, platform: process.platform })
        ? buildWorkspaceLabelHint({ auto: workspaceLabelRepair === 'auto' })
        : ''
      if (chained) {
        const text = chainHasPush
          ? await finishChainWithPush(result)
          : parseBatchResult(result, args.chain, nonce, {
            mode, platform: process.platform, kind: 'chain', compact: false,
          })
        return finalizeToolText(text + workspaceLabelHint + labelRepairNote + provisioningNote)
      }
      if (batched) {
        return finalizeToolText(parseBatchResult(result, args.queries, nonce, {
          mode, platform: process.platform, compact,
        }) + labelRepairNote + provisioningNote)
      }
      let retried = false
      let proxyRetried = false
      let proxyInfo
      let proxyResolved = false
      let pushRetry
      let pushRetrySkipped
      const isPush = command === 'push'
      const pushPolicy = isPush ? analyzePushArgs(args.args) : undefined
      const retryable = command === 'fetch' || command === 'ls-remote'
        || (isPush && localPaths.length === 0)
      if (retryable && !(signal && signal.aborted)) {
        const stdout = typeof result.stdout?.text === 'string' ? result.stdout.text : ''
        const stderr = typeof result.stderr?.text === 'string' ? result.stderr.text : ''
        // A hard timeoutMs kill leaves exitCode null and no curl-28 text, so
        // `timedOut` alone must count as both the failure and its transient
        // cause; otherwise the classic flaky-network timeout would never retry.
        const timedOut = result.timedOut === true
        const failed = timedOut
          || (typeof result.exitCode === 'number' && result.exitCode !== 0)
        if (failed && !result.sandbox?.denied
          && (timedOut || isTransientNetworkFailure(`${stdout}\n${stderr}`))) {
          if (isPush) {
            // A destructive push never retries: the first attempt may already
            // have changed the remote. Ordinary pushes retry once only when a
            // proxy is usable: explicit in args, or found by discovery.
            if (pushPolicy?.destructive) {
              pushRetrySkipped = { reasons: pushPolicy.reasons }
            } else {
              // Without a proxy the first error is returned.
              const explicit = hasProxyConfig(args.args)
              let retryArgs
              if (explicit) {
                proxyInfo = { proxy: explicitProxyValue(args.args), source: 'explicit' }
                retryArgs = args.args
              } else {
                proxyInfo = await resolveNetworkProxy()
                retryArgs = buildProxyRetryArgs(args.args, proxyInfo?.proxy)
              }
              proxyResolved = true
              if (retryArgs !== undefined && proxyInfo !== undefined) {
                proxyRetried = true
                const firstError = firstPushErrorLine(result)
                try {
                  const retryResult = await runOnce(buildArgsRequest(retryArgs), retryArgs)
                  pushRetry = {
                    proxySource: proxyInfo.source,
                    succeeded: isSuccessfulResult(retryResult),
                    ...(firstError !== undefined ? { firstError } : {}),
                  }
                  result = retryResult
                } catch (error) {
                  if (signal && signal.aborted) throw abortError()
                  if (error && error.name === 'AbortError') throw error
                  pushRetry = {
                    proxySource: proxyInfo.source,
                    succeeded: false,
                    launchError: error instanceof Error ? error.message : String(error),
                  }
                }
              }
            }
          } else {
            retried = true
            proxyInfo = await resolveNetworkProxy()
            proxyResolved = true
            const proxyArgs = buildProxyRetryArgs(args.args, proxyInfo?.proxy)
            if (proxyArgs !== undefined) {
              proxyRetried = true
              result = await runOnce(buildArgsRequest(proxyArgs), proxyArgs)
            } else {
              result = await runOnce()
            }
          }
        }
      }

      const renderResult = compact ? compactResultForCommand(args.args, result) : result
      const base = renderGitResult(renderResult)
      const withCredential = buildCredentialHint(base, assist, mode, { localPath: localPaths.length > 0 })
      const hintProxyInfo = proxyInfo ?? (!pushRetrySkipped && !proxyResolved
        && isNetworkFailure(result, { command, localPath: localPaths.length > 0 })
        ? await resolveNetworkProxy()
        : undefined)
      return finalizeToolText(renderPushAttempts(pushRetry) + withCredential + buildFailureHints(result, {
        mode, assist, command, retried, proxyRetried,
        proxySource: pushRetry?.proxySource ?? hintProxyInfo?.source,
        proxy: hintProxyInfo?.proxy, credentialHintAdded: withCredential !== base,
        localPath: localPaths.length > 0, localPaths, pushRetry, pushRetrySkipped,
      }) + workspaceLabelHint + labelRepairNote + provisioningNote)
    },
  })
}
