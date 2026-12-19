/**
 * Direct argv execution (Windows fast path for single args commands).
 *
 * Runs the resolved git argv through the sandboxed subprocess seam, keeping
 * the same sandbox policy, timeout, output caps, and abort handling.
 */

import { abortError } from './errors.js'

/* -------------------------------------------------------------------------- *
 * Direct argv execution (Windows fast path for single `args` commands).
 *
 * A Git invocation does not need a shell interpreter. Running the resolved
 * `git` argv straight through the sandboxed subprocess seam skips the fresh
 * PowerShell process every `args` call otherwise pays, while keeping the same
 * workspace sandbox, per-call credential environment, output caps, timeout,
 * cancellation, and shell fallback when those optional services are absent.
 * -------------------------------------------------------------------------- */

export const DIRECT_GRACE_MS = 3000
export const DIRECT_SPILL_MAX_BYTES = 64 * 1024 * 1024

/** Read an optional Cordis service without failing when it is not mounted. */
function optionalService(ctx, name) {
  try {
    return typeof ctx.get === 'function' ? ctx.get(name) : undefined
  } catch {
    return undefined
  }
}

/** True when a failed run matches the active sandbox backend's denial dialect. */
export function matchesSandboxDenial(exitCode, stderr, signatures) {
  if (exitCode === null || exitCode === 0 || !Array.isArray(signatures)) return false
  const lowered = String(stderr ?? '').toLowerCase()
  return signatures.some((signature) => typeof signature === 'string'
    && signature.trim() !== ''
    && lowered.includes(signature.toLowerCase()))
}

/**
 * Classify a failed run against structured sandbox runner-failure rules.
 * Mirrors the shell sandbox classifier: a fatal line wins over a denial, and
 * informational lines are excluded before signature matching.
 */
export function classifySandboxRunnerFailure(exitCode, stderr, rules) {
  if (exitCode === null || exitCode === 0 || !Array.isArray(rules)) return undefined
  const lines = String(stderr ?? '').split(/\r?\n/)
  for (const rule of rules) {
    if (rule === null || typeof rule !== 'object') continue
    if (Array.isArray(rule.allowedExitCodes) && !rule.allowedExitCodes.includes(exitCode)) continue
    const informational = new Set((rule.informationalLines ?? []).map((line) => String(line).toLowerCase()))
    const fatal = (rule.fatalSignatures ?? [])
      .filter((signature) => typeof signature === 'string' && signature.trim().length > 0)
      .map((signature) => signature.toLowerCase())
    for (const line of lines) {
      const lowered = line.toLowerCase()
      if (informational.has(lowered)) continue
      if (fatal.some((signature) => lowered.includes(signature))) return { detail: line }
    }
  }
  return undefined
}

function readDirectOutput(reader) {
  if (reader === undefined || typeof reader.readFrom !== 'function') {
    return { text: '', truncated: false }
  }
  const read = reader.readFrom(0)
  return {
    text: typeof read.text === 'string' ? read.text : '',
    truncated: read.lossy === true,
    ...(typeof read.spillPath === 'string' ? { spillPath: read.spillPath } : {}),
  }
}

export function directRuntimeFor(ctx, mode) {
  if (process.platform !== 'win32') return undefined
  const subprocess = optionalService(ctx, 'subprocess')
  if (subprocess === undefined || typeof subprocess.spawn !== 'function'
    || typeof subprocess.resolveExecutable !== 'function') return undefined
  if (mode === 'danger-full-access') return { subprocess, sandbox: undefined }
  const sandbox = optionalService(ctx, 'sandbox')
  if (sandbox === undefined || typeof sandbox.confine !== 'function') return undefined
  return { subprocess, sandbox }
}

function createDirectDeadline(signal, timeoutMs) {
  const controller = new AbortController()
  let timedOut = false
  let outerAborted = false
  let timer
  const abortFromOuter = () => {
    outerAborted = true
    if (!controller.signal.aborted) controller.abort(signal.reason ?? new Error('aborted'))
  }
  if (signal !== undefined) {
    if (signal.aborted) abortFromOuter()
    else signal.addEventListener('abort', abortFromOuter, { once: true })
  }
  if (!controller.signal.aborted && timeoutMs > 0) {
    timer = setTimeout(() => {
      timedOut = true
      if (!controller.signal.aborted) controller.abort(new Error('timeout'))
    }, timeoutMs)
  }
  return {
    signal: controller.signal,
    timedOut: () => timedOut,
    outerAborted: () => outerAborted,
    dispose() {
      if (timer !== undefined) clearTimeout(timer)
      if (signal !== undefined) signal.removeEventListener('abort', abortFromOuter)
    },
  }
}

function directSandboxFacts(mode, confined, exitCode, stderrText) {
  if (mode === 'danger-full-access' || confined === undefined) {
    return { sandbox: { mode, denied: false }, runnerFailure: undefined }
  }
  const runnerFailure = classifySandboxRunnerFailure(exitCode, stderrText, confined.runnerFailureRules)
  const denied = runnerFailure === undefined
    && matchesSandboxDenial(exitCode, stderrText, confined.denialSignatures)
  return {
    sandbox: { mode, denied, enforcement: confined.enforcement },
    runnerFailure,
  }
}

function directTimeoutResult(mode, timeoutMs) {
  return {
    exitCode: null,
    timedOut: true,
    timeoutMs,
    stdout: { text: '', truncated: false },
    stderr: { text: '', truncated: false },
    sandbox: { mode, denied: false },
  }
}

/**
 * Run one Git argv directly through the sandboxed subprocess seam.
 * `options.runtime` is the result of `directRuntimeFor`; callers pass the
 * resolved shell spec so timeout and output budgets match the shell path.
 */
export async function runDirectGit(options) {
  const {
    runtime, spec, gitArgs, workdir, env, policy, signal, stdin,
  } = options
  const mode = policy?.mode ?? 'danger-full-access'
  const timeoutMs = spec.timeoutMs
  const deadline = createDirectDeadline(signal, timeoutMs)
  let confined
  try {
    const program = await runtime.subprocess.resolveExecutable('git', env, deadline.signal)
    const argv = [program, ...gitArgs]
    if (runtime.sandbox !== undefined && mode !== 'danger-full-access') {
      confined = await runtime.sandbox.confine(argv, policy, deadline.signal)
    }
    const spawnArgv = confined !== undefined ? confined.argv : argv
    const maxBytes = typeof spec.stdoutMaxBytes === 'number' && spec.stdoutMaxBytes > 0
      ? spec.stdoutMaxBytes
      : 64000
    const collect = { maxBytes, spill: { maxBytes: DIRECT_SPILL_MAX_BYTES } }
    const handle = runtime.subprocess.spawn({
      argv: spawnArgv,
      cwd: workdir,
      stdio: {
        stdin: stdin !== undefined ? { data: stdin } : 'ignore',
        stdout: collect,
        stderr: { maxBytes, spill: { maxBytes: DIRECT_SPILL_MAX_BYTES } },
      },
      graceMs: DIRECT_GRACE_MS,
      signal: deadline.signal,
      env,
    })
    let outcome
    try {
      outcome = await handle.done
    } catch (error) {
      if (deadline.outerAborted()) throw abortError()
      if (deadline.timedOut()) return directTimeoutResult(mode, timeoutMs)
      throw error
    }
    const stdout = readDirectOutput(handle.collected?.stdout)
    const stderr = readDirectOutput(handle.collected?.stderr)
    const exitCode = typeof outcome?.exitCode === 'number' ? outcome.exitCode : null
    if (deadline.outerAborted()) throw abortError()
    const facts = directSandboxFacts(mode, confined, exitCode, stderr.text)
    if (facts.runnerFailure !== undefined) {
      throw new Error(`sandbox runner failed: ${facts.runnerFailure.detail}`)
    }
    return {
      exitCode,
      ...(typeof outcome?.signal === 'string' ? { signal: outcome.signal } : {}),
      ...(deadline.timedOut() ? { timedOut: true } : {}),
      timeoutMs,
      stdout,
      stderr,
      sandbox: facts.sandbox,
    }
  } catch (error) {
    if (deadline.outerAborted()) throw abortError()
    if (error && error.name === 'AbortError') throw error
    if (deadline.timedOut()) return directTimeoutResult(mode, timeoutMs)
    throw error
  } finally {
    deadline.dispose()
  }
}
