#!/usr/bin/env node
/**
 * Git tool usage report, built from DSH session archives.
 *
 * Read-only by design: it opens session archives and never writes to them.
 * No dependency outside Node's standard library; zstd decoding needs Node 22.15+.
 *
 * Usage
 *   node analyze-git-usage.mjs [--hours 24] [--since 2026-12-01] [--home <dir>]
 *                              [--workspace <substr>] [--top 10] [--json]
 *
 * Exit codes: 0 ok, 2 bad arguments, 3 no session archives found.
 */
import { readdirSync, readFileSync, existsSync, realpathSync, statSync } from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import zlib from 'node:zlib'
import { fileURLToPath } from 'node:url'
import { COMPACTED_OUTPUT_MARKER } from '../lib/compaction.js'
import { PUSH_RETRY_MARKER } from '../lib/hints.js'
import { hasProxyConfig } from '../lib/proxy.js'

// zstd decoding arrived in Node 22.15; fail with a clear message instead of a
// stack trace when an older runtime is picked up from PATH.
if (typeof zlib.zstdDecompressSync !== 'function') {
  process.stderr.write(`[git-usage] Node ${process.versions.node} lacks zstd support; run with Node 22.15+\n`)
  process.exit(4)
}

const MAGIC = Buffer.from([0x28, 0xb5, 0x2f, 0xfd])
/** Global options that consume the following token, so the command is not args[0]. */
const GLOBAL_VALUE_OPTIONS = new Set([
  '-c', '-C', '--config-env', '--git-dir', '--work-tree', '--namespace',
  '--super-prefix', '--exec-path', '--attr-source', '--shallow-file',
])

const HELP = `Git tool usage report from DSH session archives (read-only)

Options
  --hours <n>        look back n hours (default 168)
  --since <date>     start at this local date/time instead of --hours
  --home <dir>       DSH home (default $DSH_HOME or ~/.dsh)
  --workspace <s>    only sessions whose workspace path contains s
  --top <n>          rows in the "top" tables (default 10)
  --json             print the raw aggregate instead of Markdown
  --help             show this help

Requires Node 22.15+ for zstd decoding.

Exit codes: 0 ok, 2 bad arguments, 3 no archives found, 4 Node too old.`

function fail(code, message) {
  process.stderr.write(`[git-usage] ${message}\n`)
  process.exit(code)
}

function parseArgs(argv) {
  const opts = { hours: 168, home: process.env.DSH_HOME || path.join(os.homedir(), '.dsh'), top: 10, json: false }
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i]
    if (arg === '--hours') opts.hours = Number(argv[++i])
    else if (arg === '--since') opts.since = argv[++i]
    else if (arg === '--home') opts.home = argv[++i]
    else if (arg === '--workspace') opts.workspace = argv[++i]
    else if (arg === '--top') opts.top = Number(argv[++i])
    else if (arg === '--json') opts.json = true
    else if (arg === '--help' || arg === '-h') { process.stdout.write(`${HELP}\n`); process.exit(0) }
    else fail(2, `unknown argument: ${arg}`)
  }
  if (!Number.isFinite(opts.hours) || opts.hours <= 0) fail(2, '--hours must be a positive number')
  if (!Number.isInteger(opts.top) || opts.top <= 0) fail(2, '--top must be a positive integer')
  if (opts.since !== undefined) {
    const parsed = Date.parse(opts.since)
    if (!Number.isFinite(parsed)) fail(2, `--since must be a parseable date, got "${opts.since}"`)
    opts.cutoff = parsed
  } else {
    opts.cutoff = Date.now() - opts.hours * 3600_000
  }
  return opts
}

/** Decode every zstd frame in the archive and return one UTF-8 string. */
function decompressFrames(buf) {
  const starts = []
  let index = buf.indexOf(MAGIC, 0)
  while (index !== -1) {
    starts.push(index)
    index = buf.indexOf(MAGIC, index + MAGIC.length)
  }
  if (starts.length === 0) return { text: buf.toString('utf8'), frames: 0 }
  starts.push(buf.length)
  const parts = []
  for (let frame = 0; frame < starts.length - 1; frame += 1) {
    try {
      parts.push(zlib.zstdDecompressSync(buf.subarray(starts[frame], starts[frame + 1])).toString('utf8'))
    } catch {
      // A damaged frame loses its events; the rest of the archive stays usable.
    }
  }
  return { text: parts.join(''), frames: starts.length - 1 }
}

function listSessionFiles(sessionsRoot) {
  const out = []
  for (const workspace of readdirSync(sessionsRoot, { withFileTypes: true })) {
    if (!workspace.isDirectory()) continue
    const workspaceDir = path.join(sessionsRoot, workspace.name)
    for (const session of readdirSync(workspaceDir, { withFileTypes: true })) {
      if (!session.isDirectory()) continue
      const file = path.join(workspaceDir, session.name, 'session.v4.jsonl.zstd')
      if (!existsSync(file)) continue
      out.push({ file, workspace: workspace.name, session: session.name, mtimeMs: statSync(file).mtimeMs })
    }
  }
  return out
}

function commandOf(argv) {
  if (!Array.isArray(argv)) return '(none)'
  let index = 0
  while (index < argv.length) {
    const token = argv[index]
    if (typeof token !== 'string' || token === '') { index += 1; continue }
    if (!token.startsWith('-')) return token
    index += GLOBAL_VALUE_OPTIONS.has(token) ? 2 : 1
  }
  return '(none)'
}

/** Redact userinfo in URLs so a report can be shared without leaking tokens. */
function redactUrls(text) {
  return String(text ?? '').replace(
    /\b([a-z][a-z0-9+.-]*:\/\/)([^\s/?#]+)/gi,
    (match, scheme, authority) => {
      const at = authority.lastIndexOf('@')
      return at <= 0 ? match : `${scheme}***@${authority.slice(at + 1)}`
    },
  )
}

/**
 * Text of a tool result stored in the archive (the model-facing content), or
 * an empty string when the event has none.
 */
function resultTextOf(event) {
  const content = event.data?.message?.content
  const parts = []
  if (Array.isArray(content)) {
    for (const item of content) {
      if (item && item.type === 'text' && typeof item.text === 'string') parts.push(item.text)
    }
  }
  return parts.join('\n')
}

/**
 * Classify a stable `[push-retry: ...]` line emitted by the git tool. The line
 * is the only reliable evidence that the tool retried a push internally: the
 * retry never appears in the recorded tool arguments.
 */
function pushRetryOutcome(text) {
  for (const line of String(text ?? '').split(/\r?\n/)) {
    const trimmed = line.trim()
    if (!trimmed.startsWith(PUSH_RETRY_MARKER)) continue
    if (trimmed.includes('and succeeded')) return 'succeeded'
    if (trimmed.includes('could not start')) return 'launch-failed'
    return 'still-failing'
  }
  return undefined
}

/**
 * Best-effort text of a failed tool result. The archive stores the model-facing
 * message; when it is absent, fall back to the raw error value.
 */
function errorTextOf(event) {
  let text = resultTextOf(event)
  if (text === '' && event.data?.error !== undefined) text = String(event.data.error)
  return redactUrls(text).replace(/\s+/g, ' ').trim().slice(0, 200)
}

function readEvents(file) {
  const { text } = decompressFrames(readFileSync(file))
  const events = []
  for (const line of text.split('\n')) {
    const trimmed = line.trim()
    if (trimmed === '') continue
    try {
      events.push(JSON.parse(trimmed))
    } catch {
      // Tolerate a truncated tail line; earlier events are unaffected.
    }
  }
  return events
}

function percentile(sorted, ratio) {
  if (sorted.length === 0) return undefined
  const position = Math.min(sorted.length - 1, Math.max(0, Math.round((sorted.length - 1) * ratio)))
  return sorted[position]
}

export function runAnalyzer(argv = process.argv.slice(2), write = (text) => process.stdout.write(text)) {
  const opts = parseArgs(argv)
  const sessionsRoot = path.join(opts.home, 'sessions')
  if (!existsSync(sessionsRoot)) fail(3, `no session archives under ${sessionsRoot}`)

  const files = listSessionFiles(sessionsRoot)
  if (files.length === 0) fail(3, `no session archives under ${sessionsRoot}`)

  const calls = []
  let sessionsOnDisk = files.length
  let sessionsInWindow = 0
  let sessionsWithGit = 0

  for (const entry of files) {
    let events
    try {
      events = readEvents(entry.file)
    } catch {
      continue
    }
    // Sessions whose last event predates the window cannot contribute calls.
    if (!events.some((event) => typeof event?.time === 'number' && event.time >= opts.cutoff)) continue
    sessionsInWindow += 1
    const header = events.find((event) => event?.type === 'session') ?? {}
    const cwd = typeof header.cwd === 'string' ? header.cwd : undefined
    if (opts.workspace !== undefined) {
      const haystack = `${cwd ?? ''} ${entry.workspace}`
      if (!haystack.includes(opts.workspace)) continue
    }
    const pending = new Map()
    const local = []
    for (const event of events) {
      if (event?.type === 'tool/call') {
        if (event.data?.name !== 'git') continue
        if (typeof event.time !== 'number' || event.time < opts.cutoff) continue
        let args = {}
        try {
          args = JSON.parse(event.data.arguments ?? '{}')
        } catch {
          args = {}
        }
        const mode = Array.isArray(args.queries) ? 'queries' : Array.isArray(args.chain) ? 'chain' : 'args'
        const units = mode === 'queries' ? args.queries : mode === 'chain' ? args.chain : [args.args ?? []]
        pending.set(event.data.callId, {
          time: event.time,
          mode,
          units,
          compactParam: args.compact === true ? 'true' : args.compact === false ? 'false' : 'omitted',
          workdir: typeof args.cwd === 'string' ? args.cwd : cwd,
          session: entry.session,
        })
      } else if (event?.type === 'tool/result') {
        const id = event.data?.message?.toolCallId ?? event.data?.toolCallId
        const call = pending.get(id)
        if (call === undefined) continue
        call.durationMs = typeof event.time === 'number' ? event.time - call.time : undefined
        call.error = event.data?.message?.isError === true || event.data?.error !== undefined
        const resultText = resultTextOf(event)
        call.compacted = resultText.includes(COMPACTED_OUTPUT_MARKER)
        call.pushRetry = pushRetryOutcome(resultText)
        if (call.error === true) call.errorText = errorTextOf(event)
        local.push(call)
        pending.delete(id)
      }
    }
    // A call with no result yet is still a real call; count it without a duration.
    for (const call of pending.values()) local.push(call)
    if (local.length > 0) sessionsWithGit += 1
    calls.push(...local)
  }

  calls.sort((left, right) => left.time - right.time)

  const modeStats = new Map()
  const commandStats = new Map()
  const dayStats = new Map()
  const workspaceStats = new Map()
  const durations = new Map()
  let queryUnits = 0
  let chainUnits = 0
  let queryCalls = 0
  let chainCalls = 0
  let chainTrailingPush = 0
  let standalonePushCalls = 0
  let standalonePushWithProxyPrefix = 0
  let pushAutoRetries = 0
  let pushAutoRetriesSucceeded = 0
  const compaction = { compactableCalls: 0, explicitTrue: 0, explicitFalse: 0, omitted: 0, compactedResults: 0 }
  const errors = new Map()

  const bump = (map, key) => map.set(key, (map.get(key) ?? 0) + 1)
  const dayKey = (time) => new Date(time + 8 * 3600_000).toISOString().slice(0, 10)

  for (const call of calls) {
    if (!modeStats.has(call.mode)) modeStats.set(call.mode, { calls: 0, errors: 0 })
    const stats = modeStats.get(call.mode)
    stats.calls += 1
    if (call.error === true) stats.errors += 1
    bump(dayStats, dayKey(call.time))
    bump(workspaceStats, call.workdir ?? '(unknown)')
    if (call.durationMs !== undefined) {
      if (!durations.has(call.mode)) durations.set(call.mode, [])
      durations.get(call.mode).push(call.durationMs)
    }
    if (call.mode === 'queries') {
      queryCalls += 1
      queryUnits += call.units.length
      for (const unit of call.units) bump(commandStats, commandOf(unit))
    } else if (call.mode === 'chain') {
      chainCalls += 1
      chainUnits += call.units.length
      for (const unit of call.units) bump(commandStats, `chain:${commandOf(unit)}`)
      if (call.error !== true && call.units.length > 0
        && commandOf(call.units[call.units.length - 1]) === 'push') {
        chainTrailingPush += 1
      }
    } else {
      bump(commandStats, commandOf(call.units[0]))
      if (commandOf(call.units[0]) === 'push') {
        standalonePushCalls += 1
        if (hasProxyConfig(call.units[0])) standalonePushWithProxyPrefix += 1
      }
    }
    if (call.pushRetry !== undefined) {
      pushAutoRetries += 1
      if (call.pushRetry === 'succeeded') pushAutoRetriesSucceeded += 1
    }
    if (call.mode !== 'chain' && call.error !== true) {
      compaction.compactableCalls += 1
      if (call.compactParam === 'true') compaction.explicitTrue += 1
      else if (call.compactParam === 'false') compaction.explicitFalse += 1
      else compaction.omitted += 1
      if (call.compacted === true) compaction.compactedResults += 1
    }
    if (call.error === true) {
      const key = `${call.mode}\t${call.errorText ?? '(no error text)'}`
      errors.set(key, (errors.get(key) ?? 0) + 1)
    }
  }

  // Adoption: add→commit pairs issued as one chain vs as two separate args calls.
  const chainPairs = calls.filter((call) => call.mode === 'chain'
    && call.units.length >= 2
    && commandOf(call.units[0]) === 'add'
    && commandOf(call.units[1]) === 'commit').length
  let separatePairs = 0
  const byStream = new Map()
  for (const call of calls) {
    const key = `${call.session}|${call.workdir ?? ''}`
    if (!byStream.has(key)) byStream.set(key, [])
    byStream.get(key).push(call)
  }
  for (const stream of byStream.values()) {
    stream.sort((left, right) => left.time - right.time)
    for (let index = 1; index < stream.length; index += 1) {
      const previous = stream[index - 1]
      const current = stream[index]
      if (previous.mode !== 'args' || current.mode !== 'args') continue
      if (commandOf(previous.units[0]) === 'add' && commandOf(current.units[0]) === 'commit') separatePairs += 1
    }
  }

  const elapsedHours = Math.round((Date.now() - opts.cutoff) / 3600_000)
  const summary = {
    since: new Date(opts.cutoff).toISOString(),
    until: new Date().toISOString(),
    hours: elapsedHours,
    sessionsOnDisk,
    sessionsInWindow,
    sessionsWithGit,
    totalCalls: calls.length,
    modeStats: Object.fromEntries([...modeStats.entries()]),
    commands: [...commandStats.entries()].sort((left, right) => right[1] - left[1]),
    days: [...dayStats.entries()].sort((left, right) => left[0].localeCompare(right[0])),
    workspaces: [...workspaceStats.entries()].sort((left, right) => right[1] - left[1]),
    durations: Object.fromEntries([...durations.entries()].map(([mode, values]) => {
      const sorted = [...values].sort((left, right) => left - right)
      return [mode, {
        count: sorted.length,
        p50: percentile(sorted, 0.5),
        p90: percentile(sorted, 0.9),
        max: sorted[sorted.length - 1],
      }]
    })),
    adoption: {
      queryCalls,
      queryUnits,
      chainCalls,
      chainUnits,
      chainTrailingPush,
      addCommitInOneChain: chainPairs,
      addCommitAsSeparateCalls: separatePairs,
    },
    push: {
      standaloneCalls: standalonePushCalls,
      standaloneWithProxyPrefix: standalonePushWithProxyPrefix,
      standaloneProxyPrefixShare: standalonePushCalls === 0
        ? null
        : standalonePushWithProxyPrefix / standalonePushCalls,
      chainTrailingPush,
      autoRetries: pushAutoRetries,
      autoRetriesSucceeded: pushAutoRetriesSucceeded,
      autoRetriesFailed: pushAutoRetries - pushAutoRetriesSucceeded,
      autoRetrySuccessRate: pushAutoRetries === 0 ? null : pushAutoRetriesSucceeded / pushAutoRetries,
    },
    compaction,
    errors: [...errors.entries()]
      .map(([key, count]) => {
        const [mode, message] = key.split('\t')
        return { mode, message, count }
      })
      .sort((left, right) => right.count - left.count)
      .slice(0, opts.top),
  }

  if (opts.json) {
    write(`${JSON.stringify(summary, null, 2)}\n`)
    return
  }

  const lines = []
  const push = (...values) => lines.push(...values)
  const table = (header, rows) => {
    push(`| ${header.join(' | ')} |`, `|${header.map(() => '---').join('|')}|`)
    for (const row of rows) push(`| ${row.join(' | ')} |`)
  }
  const share = (value) => (summary.totalCalls === 0 ? '0%' : `${((value / summary.totalCalls) * 100).toFixed(1)}%`)

  push('# Git tool usage', '')
  push(`Window: ${summary.since} → ${summary.until} (${summary.hours}h)`)
  push(`Sessions on disk: ${summary.sessionsOnDisk}; active in window: ${summary.sessionsInWindow}; with git calls: ${summary.sessionsWithGit}`)
  push(`Total git calls: ${summary.totalCalls}`, '')

  push('## Mode split', '')
  table(['Mode', 'Calls', 'Share', 'Errors'], [...modeStats.entries()]
    .sort((left, right) => right[1].calls - left[1].calls)
    .map(([mode, stats]) => [mode, stats.calls, share(stats.calls), stats.errors]))
  push('')

  const latencyRows = Object.entries(summary.durations)
    .map(([mode, stats]) => [mode, stats.count, `${stats.p50} ms`, `${stats.p90} ms`])
  if (latencyRows.length > 0) {
    push('## Round-trip latency', '')
    table(['Mode', 'Samples', 'p50', 'p90'], latencyRows)
    push('', 'Round-trip is tool call → tool result; it includes shell startup and sandbox work, not git work alone.', '')
  }

  if (summary.commands.length > 0) {
    push('## Commands', '')
    table(['Command', 'Units'], summary.commands.slice(0, opts.top))
    push('')
  }

  push('## Adoption', '')
  table(['Signal', 'Value'], [
    ['read-only units inside `queries`', summary.adoption.queryUnits],
    ['`queries` calls', summary.adoption.queryCalls],
    ['`chain` units', summary.adoption.chainUnits],
    ['`chain` calls', summary.adoption.chainCalls],
    ['chains ending in push', summary.adoption.chainTrailingPush],
    ['add→commit in one chain', summary.adoption.addCommitInOneChain],
    ['add→commit as two separate calls', summary.adoption.addCommitAsSeparateCalls],
  ])
  const pairTotal = summary.adoption.addCommitInOneChain + summary.adoption.addCommitAsSeparateCalls
  if (pairTotal > 0) {
    push('', `Chain adoption for add→commit: ${((summary.adoption.addCommitInOneChain / pairTotal) * 100).toFixed(1)}% (${summary.adoption.addCommitInOneChain}/${pairTotal}).`)
  }
  push('')

  push('## Push proxy retries', '')
  const rate = (value) => (value === null || value === undefined ? 'n/a' : `${(value * 100).toFixed(1)}%`)
  table(['Signal', 'Value'], [
    ['standalone `push` calls', summary.push.standaloneCalls],
    ['standalone `push` calls with a manual `-c http.proxy=` prefix', summary.push.standaloneWithProxyPrefix],
    ['manual proxy prefix share', rate(summary.push.standaloneProxyPrefixShare)],
    ['`chain` calls ending in `push`', summary.push.chainTrailingPush],
    ['push auto-retries', summary.push.autoRetries],
    ['push auto-retries succeeded', summary.push.autoRetriesSucceeded],
    ['push auto-retries still failing or not started', summary.push.autoRetriesFailed],
    ['push auto-retry success rate', rate(summary.push.autoRetrySuccessRate)],
  ])
  push('', 'Manual prefixes are counted from `args` tokens (`-c http.proxy=...`). Auto-retries are parsed from the stable `[push-retry:` line in tool results, so calls recorded before plugin 2.8.0 have no markers. A chain `pushProxy` is a separate parameter and is not counted as a manual prefix.', '')

  push('## Output compaction', '')
  table(['Signal', 'Value'], [
    ['args/queries calls', summary.compaction.compactableCalls],
    ['`compact: true`', summary.compaction.explicitTrue],
    ['`compact: false`', summary.compaction.explicitFalse],
    ['`compact` omitted', summary.compaction.omitted],
    ['results with `[output compacted`', summary.compaction.compactedResults],
  ])
  push('', '`compact` omitted follows the plugin/profile default (compaction is on by default since 2.0.0). Archives do not record the plugin version or profile config, so omitted calls cannot be split retroactively.', '')

  if (summary.days.length > 0) {
    push('## By day', '')
    table(['Date', 'Calls'], summary.days)
    push('')
  }

  if (summary.workspaces.length > 0) {
    push('## By workspace', '')
    table(['Workspace', 'Calls'], summary.workspaces.slice(0, opts.top).map(([name, count]) => [name, count]))
    push('')
  }

  if (summary.errors.length > 0) {
    push('## Errors', '')
    push('Grouped by the model-facing error text, so a whitelist rejection is not confused with a git failure.', '')
    table(['Mode', 'Count', 'Error'], summary.errors.map((entry) => [entry.mode, entry.count, entry.message]))
    push('')
  }

  write(`${lines.join('\n')}\n`)
}

function isMainModule() {
  if (process.argv[1] === undefined) return false
  try {
    const invoked = realpathSync(process.argv[1])
    const self = realpathSync(fileURLToPath(import.meta.url))
    return process.platform === 'win32' ? invoked.toLowerCase() === self.toLowerCase() : invoked === self
  } catch {
    return false
  }
}

if (isMainModule()) {
  runAnalyzer()
}
