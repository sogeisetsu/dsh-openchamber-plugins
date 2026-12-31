/**
 * Marker-protocol parsing and per-command rendering for batch and chain runs.
 */

import { compactResultForCommand } from './compaction.js'
import { buildFailureHints } from './hints.js'
import { renderGitResult } from './render.js'

function markerRegex(nonce, pattern) {
  return new RegExp(`^${nonce.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}_${pattern}$`)
}

/**
 * Split the two captured streams back into per-query data. Pure: it reads
 * only the shell result and the nonce, and returns plain arrays. Rendering,
 * hints, and redaction belong to the callers.
 */
export function parseSegments(result, count, nonce) {
  const stdout = typeof result.stdout?.text === 'string' ? result.stdout.text : ''
  const stderr = typeof result.stderr?.text === 'string' ? result.stderr.text : ''
  const out = Array.from({ length: count }, () => [])
  const err = Array.from({ length: count }, () => [])
  const codes = Array.from({ length: count }, () => undefined)
  const started = Array.from({ length: count }, () => false)
  let desync = false

  const startO = markerRegex(nonce, 'S_(\\d+)_O')
  const startE = markerRegex(nonce, 'S_(\\d+)_E')
  const dataMark = markerRegex(nonce, '([OE])_(\\d+)_(.*)')
  const exitMark = markerRegex(nonce, 'X_(\\d+)_(-?\\d+)')
  const inRange = (index) => index >= 0 && index < count

  const consume = (line, stream) => {
    let match = (stream === 'o' ? startO : startE).exec(line)
    if (match !== null) {
      const index = Number(match[1])
      if (inRange(index)) started[index] = true
      else desync = true
      return
    }
    match = dataMark.exec(line)
    if (match !== null) {
      const index = Number(match[2])
      if (inRange(index)) (match[1] === 'O' ? out[index] : err[index]).push(match[3])
      else desync = true
      return
    }
    if (stream === 'o') {
      match = exitMark.exec(line)
      if (match !== null) {
        const index = Number(match[1])
        if (inRange(index)) codes[index] = Number(match[2])
        else desync = true
        return
      }
    }
    desync = true
  }

  for (const raw of stdout.split(/\r?\n/)) {
    const line = raw.endsWith('\r') ? raw.slice(0, -1) : raw
    if (line !== '') consume(line, 'o')
  }
  for (const raw of stderr.split(/\r?\n/)) {
    const line = raw.endsWith('\r') ? raw.slice(0, -1) : raw
    if (line !== '') consume(line, 'e')
  }

  const unsupported = stderr.split(/\r?\n/).some((line) => line.trim() === `${nonce}_UNSUPPORTED`)
  const missingExit = codes.some((code, index) => started[index] && code === undefined)
  return {
    out, err, codes, started, desync: desync || missingExit, unsupported,
  }
}

/**
 * Rendering policies for the two forms that share the marker protocol. They
 * differ only in wording and in the trailing footnote, so the parsing core
 * stays shared while each caller's language stays declarative.
 */
export const BATCH_MODES = {
  batch: {
    prefix: 'batch',
    notRun: 'the whole batch timed out, was aborted, or was denied by the sandbox',
    footnote: () => undefined,
  },
  chain: {
    prefix: 'chain',
    notRun: 'an earlier command failed; fail-fast stopped the chain, so this command was not run',
    footnote: (failedCount) => (failedCount > 0
      ? '[chain: commands before the failure already took effect; Git has no rollback. Inspect the index and worktree.]'
      : undefined),
  },
}

/**
 * Turn one shell result back into per-command text for `queries` or `chain`.
 * The caller is responsible for redacting the final string before returning
 * it to the model; this function renders unfiltered text.
 */
export function renderBatchBlocks(result, queries, nonce, options = {}) {
  const {
    mode, platform = process.platform, kind = 'batch', compact = false,
    startIndex = 0, total = queries.length, spillPolicy, spillDir,
  } = options
  const flavor = BATCH_MODES[kind] ?? BATCH_MODES.batch
  const { prefix } = flavor
  const segments = parseSegments(result, queries.length, nonce)
  const { out, err, codes, started } = segments

  if (segments.unsupported) return { unsupported: true }

  const base = renderGitResult(result)
  if (segments.desync) return { desync: true, base }

  const failed = []
  let notRunCount = 0
  const blocks = []
  queries.forEach((args, index) => {
    const label = `[${startIndex + index + 1}/${total}] git ${args.join(' ')}`
    if (!started[index]) {
      notRunCount += 1
      blocks.push(`${label}\n[not run: ${flavor.notRun}]`)
      return
    }
    const output = {
      stdout: { text: out[index].join('\n') },
      stderr: { text: err[index].join('\n') },
      exitCode: codes[index],
    }
    const renderOutput = compact && result.stdout?.truncated !== true && result.stderr?.truncated !== true
      ? compactResultForCommand(args, output, { spillPolicy, spillDir })
      : output
    const rendered = renderGitResult(renderOutput)
    const hints = buildFailureHints({ ...output, sandbox: result.sandbox, timedOut: result.timedOut }, {
      mode, platform, command: args[0], retried: false, credentialHintAdded: false,
    })
    if (output.exitCode !== 0) failed.push(index)
    blocks.push(`${label} (exit ${output.exitCode})\n${rendered}${hints}`)
  })

  const notes = []
  if (result.timedOut) notes.push(`[${prefix}: timed out after ${result.timeoutMs}ms; unstarted segments are marked not run]`)
  if (result.aborted) notes.push(`[${prefix}: aborted; unstarted segments are marked not run]`)
  if (result.sandbox?.denied) notes.push(`[${prefix}: sandbox denied file access]`)
  if (result.sandbox?.runnerFailed) notes.push(`[${prefix}: sandbox runner failed]`)
  if (result.stdout?.truncated || result.stderr?.truncated) {
    const spills = [result.stdout?.spillPath, result.stderr?.spillPath].filter((value) => typeof value === 'string')
    notes.push(`[${prefix}: output truncated${spills.length > 0 ? `; full output: ${spills.join(', ')}` : ''}; spills may cover multiple segments]`)
  }
  return { prefix, flavor, blocks, failed, notRunCount, notes }
}

/**
 * Render per-command results captured by the direct argv path. The shape
 * mirrors renderBatchBlocks so the caller's labels, notes, and counts stay
 * identical; a null entry means that command was never started.
 */
export function renderDirectBatchBlocks(results, queries, options = {}) {
  const {
    mode, platform = process.platform, kind = 'batch', compact = false,
    startIndex = 0, total = queries.length, timeoutMs, timedOut: batchTimedOut = false,
    spillPolicy, spillDir,
  } = options
  const flavor = BATCH_MODES[kind] ?? BATCH_MODES.batch
  const { prefix } = flavor
  const failed = []
  let notRunCount = 0
  const blocks = []
  let timedOut = batchTimedOut === true
  let denied = false
  let runnerFailed = false
  queries.forEach((args, index) => {
    const label = `[${startIndex + index + 1}/${total}] git ${args.join(' ')}`
    const result = results[index]
    if (result === null || result === undefined) {
      notRunCount += 1
      blocks.push(`${label}\n[not run: ${flavor.notRun}]`)
      return
    }
    if (result.timedOut === true) timedOut = true
    if (result.sandbox?.denied === true) denied = true
    if (result.sandbox?.runnerFailed === true) runnerFailed = true
    const output = {
      stdout: { text: typeof result.stdout?.text === 'string' ? result.stdout.text : '' },
      stderr: { text: typeof result.stderr?.text === 'string' ? result.stderr.text : '' },
      exitCode: result.exitCode,
    }
    const renderOutput = compact && result.stdout?.truncated !== true && result.stderr?.truncated !== true
      ? compactResultForCommand(args, output, { spillPolicy, spillDir })
      : output
    const renderResult = {
      ...renderOutput,
      exitCode: result.exitCode,
      stdout: { ...result.stdout, text: renderOutput.stdout.text },
      stderr: { ...result.stderr, text: renderOutput.stderr.text },
    }
    const rendered = renderGitResult(renderResult)
    const hints = buildFailureHints({
      ...output,
      sandbox: result.sandbox,
      timedOut: result.timedOut,
    }, {
      mode, platform, command: args[0], retried: false, credentialHintAdded: false,
    })
    if (result.exitCode !== 0) failed.push(index)
    blocks.push(`${label} (exit ${result.exitCode})\n${rendered}${hints}`)
  })
  const notes = []
  if (timedOut) {
    notes.push(`[${prefix}: timed out${typeof timeoutMs === 'number' ? ` after ${timeoutMs}ms` : ''}; unstarted segments are marked not run]`)
  }
  if (denied) notes.push(`[${prefix}: sandbox denied file access]`)
  if (runnerFailed) notes.push(`[${prefix}: sandbox runner failed]`)
  return { prefix, flavor, blocks, failed, notRunCount, notes }
}

/** Final text for a directly executed queries/chain run. */
export function renderDirectBatchResult(results, queries, options = {}) {
  const { kind = 'batch' } = options
  const flavor = BATCH_MODES[kind] ?? BATCH_MODES.batch
  const parts = renderDirectBatchBlocks(results, queries, options)
  const notes = [...parts.notes]
  const footnote = flavor.footnote(parts.failed.length)
  if (footnote !== undefined) notes.push(footnote)
  const counts = `${queries.length} commands, ${parts.failed.length} failed`
    + (parts.notRunCount > 0 ? `, ${parts.notRunCount} not run` : '')
  return `${parts.blocks.join('\n')}\n[${parts.prefix}: ${counts}]`
    + (notes.length > 0 ? `\n${notes.join('\n')}` : '')
}

export function parseBatchResult(result, queries, nonce, options = {}) {
  const { kind = 'batch' } = options
  const flavor = BATCH_MODES[kind] ?? BATCH_MODES.batch
  const parts = renderBatchBlocks(result, queries, nonce, options)
  if (parts.unsupported) return `[${flavor.prefix}: requires PowerShell 7; use args]`
  if (parts.desync) return `${parts.base}\n[${flavor.prefix}: parse desync]`
  const notes = [...parts.notes]
  const footnote = flavor.footnote(parts.failed.length)
  if (footnote !== undefined) notes.push(footnote)
  const counts = `${queries.length} commands, ${parts.failed.length} failed`
    + (parts.notRunCount > 0 ? `, ${parts.notRunCount} not run` : '')
  return `${parts.blocks.join('\n')}\n[${parts.prefix}: ${counts}]`
    + (notes.length > 0 ? `\n${notes.join('\n')}` : '')
}
