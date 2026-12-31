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
 *                              [--profile <name>] [--compact-output true|false]
 *
 * Exit codes: 0 ok, 2 bad arguments, 3 no session archives found.
 */
import { lstatSync, readdirSync, readFileSync, existsSync, realpathSync, statSync } from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import zlib from 'node:zlib'
import { fileURLToPath } from 'node:url'
import { COMPACTED_OUTPUT_MARKER, extractCompactedOutputPaths } from '../lib/compaction.js'
import {
  COMPACT_SPILL_RETENTION_MAX_HOURS,
  resolveCompactSpillPolicy,
} from '../lib/config.js'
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
  --profile <name>   profile whose cordis.patch.yml sets compactOutput and spill policy
                     (default $DSH_PROFILE, or the only profile directory)
  --compact-output <true|false>
                     override the resolved compactOutput value (explicit)
  --spill-retention-hours <n>
                     override the resolved compaction spill retention (explicit)
  --help             show this help

Requires Node 22.15+ for zstd decoding.

Exit codes: 0 ok, 2 bad arguments, 3 no archives found, 4 Node too old.`

function fail(code, message) {
  process.stderr.write(`[git-usage] ${message}\n`)
  process.exit(code)
}

function parseArgs(argv) {
  const opts = {
    hours: 168,
    home: process.env.DSH_HOME || path.join(os.homedir(), '.dsh'),
    top: 10,
    json: false,
    profile: undefined,
    compactOutput: undefined,
    spillRetentionHours: undefined,
  }
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i]
    if (arg === '--hours') opts.hours = Number(argv[++i])
    else if (arg === '--since') opts.since = argv[++i]
    else if (arg === '--home') opts.home = argv[++i]
    else if (arg === '--workspace') opts.workspace = argv[++i]
    else if (arg === '--top') opts.top = Number(argv[++i])
    else if (arg === '--json') opts.json = true
    else if (arg === '--profile') {
      const value = argv[++i]
      if (typeof value !== 'string' || value.trim() === '') fail(2, '--profile requires a profile name')
      opts.profile = value.trim()
    } else if (arg === '--compact-output') {
      const value = argv[++i]
      if (value !== 'true' && value !== 'false') fail(2, '--compact-output must be true or false')
      opts.compactOutput = value === 'true'
    } else if (arg === '--spill-retention-hours') {
      const value = Number(argv[++i])
      if (!Number.isInteger(value) || value < 1 || value > COMPACT_SPILL_RETENTION_MAX_HOURS) {
        fail(2, `--spill-retention-hours must be an integer between 1 and ${COMPACT_SPILL_RETENTION_MAX_HOURS}`)
      }
      opts.spillRetentionHours = value
    }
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

/**
 * Rough token estimate: ASCII ~4 chars/token, non-ASCII ~1 char/token.
 * Deliberately simple and dependency-free; report it as an estimate.
 */
export function estimateTokens(text) {
  let ascii = 0
  let nonAscii = 0
  for (const char of String(text ?? '')) {
    if (char.codePointAt(0) <= 0x7f) ascii += 1
    else nonAscii += 1
  }
  return Math.ceil(ascii / 4 + nonAscii)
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

const COMPACTABLE_COMMANDS = new Set(['status', 'log', 'diff', 'show'])
const COMPACTION_SPILL_PREFIX = 'dsh-git-compact-'
const COMPACTION_SPILL_SUFFIX = '.txt'
const COMPACTION_SPILL_MAX_BYTES = resolveCompactSpillPolicy().maxBytes

function isInsidePath(root, target) {
  const from = path.resolve(root)
  const to = path.resolve(target)
  const relative = path.relative(
    process.platform === 'win32' ? from.toLowerCase() : from,
    process.platform === 'win32' ? to.toLowerCase() : to,
  )
  return relative !== '' && !relative.startsWith('..') && !path.isAbsolute(relative)
}

/**
 * Directories that may contain compaction spills written by the Host.
 *
 * The analyzer usually runs inside a DSH shell whose TEMP/TMP points at a
 * per-session sandbox temp subdirectory, while the git tool (Host process)
 * writes spills into the user's real temp directory. Both roots are valid;
 * only regular files inside them are ever read.
 */
export function compactionSpillRoots() {
  const candidates = [os.tmpdir()]
  const home = os.homedir()
  if (process.platform === 'win32') {
    if (typeof process.env.LOCALAPPDATA === 'string' && process.env.LOCALAPPDATA.trim() !== '') {
      candidates.push(path.join(process.env.LOCALAPPDATA, 'Temp'))
    }
    if (home !== '') candidates.push(path.join(home, 'AppData', 'Local', 'Temp'))
  } else {
    candidates.push('/tmp', '/var/tmp')
  }
  const roots = []
  const seen = new Set()
  for (const candidate of candidates) {
    let resolved
    try {
      resolved = realpathSync(candidate)
    } catch {
      continue
    }
    let isDirectory = false
    try {
      isDirectory = statSync(resolved).isDirectory()
    } catch {
      isDirectory = false
    }
    if (!isDirectory) continue
    const key = process.platform === 'win32' ? resolved.toLowerCase() : resolved
    if (seen.has(key)) continue
    seen.add(key)
    roots.push(resolved)
  }
  return roots
}

/**
 * Read one compaction spill only when it is a regular file inside a system
 * temp root with the plugin's spill name. Missing, expired, oversized,
 * symlinked, or path-escaping spills return undefined and are reported as
 * unreadable instead of being guessed.
 */
export function isCompactionSpillPath(spillPath, roots = compactionSpillRoots()) {
  if (typeof spillPath !== 'string' || spillPath.trim() === '') return false
  if (!path.isAbsolute(spillPath)) return false
  const base = path.basename(spillPath)
  if (!base.startsWith(COMPACTION_SPILL_PREFIX) || !base.endsWith(COMPACTION_SPILL_SUFFIX)) return false
  return roots.some((root) => isInsidePath(root, spillPath))
}

function readCompactionSpill(spillPath) {
  const roots = compactionSpillRoots()
  if (!isCompactionSpillPath(spillPath, roots)) return undefined
  try {
    const stats = lstatSync(spillPath)
    if (!stats.isFile() || stats.size > COMPACTION_SPILL_MAX_BYTES) return undefined
    const real = realpathSync(spillPath)
    if (!roots.some((root) => isInsidePath(root, real))) return undefined
    return readFileSync(real, 'utf8')
  } catch {
    return undefined
  }
}

/** Split a result text into per-command blocks for `queries`, or one block for `args`. */
export function splitCompactionSegments(resultText, mode) {
  const text = String(resultText ?? '')
  if (mode !== 'queries') return [text]
  const segments = []
  let current = []
  const label = /^\[\d+\/\d+\] git /
  for (const line of text.split('\n')) {
    if (label.test(line) && current.length > 0) {
      segments.push(current.join('\n'))
      current = []
    }
    current.push(line)
  }
  if (current.length > 0) segments.push(current.join('\n'))
  return segments
}

/**
 * Estimate saved tokens by pairing each compaction marker with its command
 * block. The spill holds the uncompacted text; the block holds what the model
 * actually received (label, compacted output, hints, marker). Missing or
 * unreadable spills are counted, never replaced with an estimate.
 */
function estimateCompactionForCall(call) {
  const segments = splitCompactionSegments(call.resultText, call.mode)
  let compactedOutputs = 0
  let estimatedSamples = 0
  let unreadableSpills = 0
  let estimatedTokensSaved = 0
  for (const segment of segments) {
    const paths = extractCompactedOutputPaths(segment)
    if (paths.length === 0) continue
    const blockTokens = estimateTokens(segment)
    for (const spillPath of paths) {
      compactedOutputs += 1
      const spillText = readCompactionSpill(spillPath)
      if (spillText === undefined) {
        unreadableSpills += 1
        continue
      }
      estimatedSamples += 1
      estimatedTokensSaved += Math.max(0, estimateTokens(spillText) - blockTokens)
    }
  }
  return { compactedOutputs, estimatedSamples, unreadableSpills, estimatedTokensSaved }
}

function stripYamlComment(raw) {
  const value = String(raw ?? '')
  let quote
  for (let index = 0; index < value.length; index += 1) {
    const char = value[index]
    if (quote !== undefined) {
      if (quote === "'" && char === "'" && value[index + 1] === "'") {
        index += 1
        continue
      }
      if (char === '\\' && quote === '"') {
        index += 1
        continue
      }
      if (char === quote) quote = undefined
      continue
    }
    if (char === '"' || char === "'") {
      quote = char
      continue
    }
    if (char === '#' && (index === 0 || /\s/.test(value[index - 1]))) {
      return value.slice(0, index).trimEnd()
    }
  }
  return value.trimEnd()
}

function parsePlainScalar(raw) {
  const value = stripYamlComment(raw).trim()
  if (value === '') return { kind: 'empty' }
  if (value.startsWith('"') || value.startsWith("'")) {
    const quote = value[0]
    if (value.length >= 2 && value.endsWith(quote)) return { kind: 'quoted', value: value.slice(1, -1) }
    return { kind: 'unknown' }
  }
  if (/^[&*!|>{}[\],]/.test(value) || value.includes('!!')) return { kind: 'unknown' }
  return { kind: 'plain', value }
}

const GIT_TOOL_CONFIG_KEYS = [
  'compactOutput',
  'compactSpillRetentionHours',
  'compactSpillMaxBytes',
  'compactSpillTotalBytes',
]

function emptyConfigMap() {
  return {
    kind: 'map',
    compactOutput: undefined,
    compactSpillRetentionHours: undefined,
    compactSpillMaxBytes: undefined,
    compactSpillTotalBytes: undefined,
  }
}

function parseConfigBlock(childLines) {
  if (childLines.length === 0) return emptyConfigMap()
  const keyIndent = Math.min(...childLines.map((line) => line.indent))
  const rawValues = new Map()
  for (const line of childLines) {
    if (line.indent !== keyIndent) continue
    if (line.content.trim() === '' || line.content.trim().startsWith('#')) continue
    if (line.content.startsWith('- ')) return { kind: 'unknown' }
    const match = /^([A-Za-z_][\w-]*|<<)\s*:\s*(.*)$/.exec(line.content)
    if (match === null) return { kind: 'unknown' }
    const [, key, rest] = match
    if (key === '<<') return { kind: 'unknown' }
    if (!GIT_TOOL_CONFIG_KEYS.includes(key)) continue
    if (rawValues.has(key)) return { kind: 'unknown' }
    rawValues.set(key, rest)
  }
  const config = emptyConfigMap()
  for (const [key, raw] of rawValues) {
    const value = stripYamlComment(raw).trim()
    if (value === '') return { kind: 'unknown' }
    if (key === 'compactOutput') {
      if (/^(?:true|false)$/i.test(value)) config.compactOutput = value.toLowerCase() === 'true'
      else if (value.startsWith('"') || value.startsWith("'")) config.compactOutput = undefined
      else return { kind: 'unknown' }
      continue
    }
    const quoted = value.length >= 2
      && ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'")))
    const scalar = quoted ? value.slice(1, -1) : value
    if (/^\d+$/.test(scalar)) config[key] = Number(scalar)
    else if (quoted) config[key] = undefined
    else return { kind: 'unknown' }
  }
  return config
}

function splitTopLevelEntries(lines) {
  const entries = []
  let current
  let sawContent = false
  for (const raw of lines) {
    const trimmed = raw.trim()
    if (trimmed === '' || trimmed.startsWith('#')) {
      if (current !== undefined) current.lines.push(raw)
      continue
    }
    if (/^[ \t]/.test(raw)) {
      if (current !== undefined) current.lines.push(raw)
      else entries.push({ lines: [raw], topLevelInvalid: true })
      sawContent = true
      continue
    }
    if (trimmed === '[]') {
      if (sawContent) entries.push({ lines: [raw], topLevelInvalid: true })
      sawContent = true
      current = undefined
      continue
    }
    if (trimmed === '---' || trimmed === '...') continue
    if (trimmed.startsWith('- ') || trimmed === '-') {
      sawContent = true
      current = { lines: [raw] }
      entries.push(current)
      continue
    }
    entries.push({ lines: [raw], topLevelInvalid: true })
    current = undefined
    sawContent = true
  }
  return entries
}

function parsePatchEntry(rawLines) {
  const first = rawLines[0]
  const dash = first.indexOf('-')
  const afterDash = first.slice(dash + 1)
  const spaces = /^[ \t]*/.exec(afterDash)[0].length
  const firstContent = afterDash.slice(spaces)
  const baseIndent = dash + 1 + spaces
  const props = []
  if (firstContent.trim() !== '') props.push({ indent: baseIndent, content: firstContent, raw: first })
  for (const raw of rawLines.slice(1)) {
    if (raw.includes('\t')) return { target: false, unknown: true, config: { kind: 'unknown' } }
    const trimmed = raw.trim()
    if (trimmed === '' || trimmed.startsWith('#')) continue
    const indent = /^[ \t]*/.exec(raw)[0].length
    props.push({ indent, content: raw.slice(indent), raw })
  }
  const result = { id: undefined, include: undefined, config: { kind: 'absent' }, unknown: false }
  if (props.length === 0) {
    result.target = false
    return result
  }
  const base = Math.min(...props.map((line) => line.indent))
  for (let index = 0; index < props.length; index += 1) {
    const line = props[index]
    if (line.indent !== base) continue
    const match = /^([A-Za-z_][\w-]*)\s*:\s*(.*)$/.exec(line.content)
    if (match === null) {
      result.unknown = true
      continue
    }
    const [, key, rest] = match
    if (key === 'id' || key === 'include') {
      const scalar = parsePlainScalar(rest)
      if (scalar.kind === 'plain' || scalar.kind === 'quoted') result[key] = scalar.value
      else result.unknown = true
      continue
    }
    if (key !== 'config') continue
    const inline = stripYamlComment(rest).trim()
    if (inline === '{}') {
      result.config = emptyConfigMap()
      continue
    }
    if (inline !== '') {
      result.config = { kind: 'unknown' }
      result.unknown = true
      continue
    }
    const childLines = []
    let scan = index + 1
    while (scan < props.length && props[scan].indent > base) {
      childLines.push(props[scan])
      scan += 1
    }
    result.config = parseConfigBlock(childLines)
    if (result.config.kind === 'unknown') result.unknown = true
    index = scan - 1
  }
  result.target = result.id === 'git-tool' || result.include === 'git-tool'
  return result
}

function readProfileGitToolConfig(patchPath) {
  let text
  try {
    text = readFileSync(patchPath, 'utf8')
  } catch {
    return { ok: false, reason: 'the profile cordis.patch.yml could not be read' }
  }
  const lines = text.replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n')
  const entries = splitTopLevelEntries(lines)
  let effectiveConfig
  for (const entry of entries) {
    const rawText = entry.lines.join('\n')
    const parsed = entry.topLevelInvalid === true
      ? { target: false, unknown: true, config: { kind: 'unknown' } }
      : parsePatchEntry(entry.lines)
    if (!parsed.target) {
      if (parsed.unknown === true && rawText.includes('git-tool')) {
        return { ok: false, reason: 'the profile patch contains an unreadable git-tool entry' }
      }
      continue
    }
    if (parsed.unknown === true || parsed.config.kind === 'unknown') {
      return {
        ok: false,
        reason: 'the profile git-tool row uses YAML the restricted reader cannot resolve (anchor, tag, flow mapping, or complex value)',
      }
    }
    // Config is replaced wholesale by each higher layer: a row without a key
    // falls back to the plugin default instead of inheriting an earlier row.
    effectiveConfig = parsed.config.kind === 'map' ? parsed.config : undefined
  }
  return { ok: true, config: effectiveConfig }
}

function listProfileNames(home) {
  const root = path.join(home, 'profiles')
  let entries
  try {
    entries = readdirSync(root, { withFileTypes: true })
  } catch {
    return []
  }
  return entries
    .filter((entry) => entry.isDirectory() && (
      existsSync(path.join(root, entry.name, 'cordis.patch.yml'))
      || existsSync(path.join(root, entry.name, 'cordis.yml'))
      || existsSync(path.join(root, entry.name, 'package.json'))
    ))
    .map((entry) => entry.name)
    .sort()
}

function selectProfile(home, requestedProfile, envProfile) {
  const names = listProfileNames(home)
  let profile = typeof requestedProfile === 'string' && requestedProfile.trim() !== ''
    ? requestedProfile.trim()
    : undefined
  if (profile === undefined) {
    const envName = typeof envProfile === 'string' ? envProfile.trim() : ''
    if (envName !== '') profile = envName
  }
  if (profile !== undefined) return { profile }
  if (names.length === 1) return { profile: names[0] }
  return {
    profile: null,
    note: names.length === 0
      ? `no profile directory found under ${path.join(home, 'profiles')}`
      : `multiple profile directories exist (${names.join(', ')}) and neither --profile nor DSH_PROFILE selects one`,
  }
}

function preflightProfilePatch(home, profile) {
  const profileDir = path.join(home, 'profiles', profile)
  try {
    if (!statSync(profileDir).isDirectory()) throw new Error('not a directory')
  } catch {
    return {
      ok: false,
      note: `profile "${profile}" was not found under ${path.join(home, 'profiles')}`,
    }
  }
  return { ok: true, patchPath: path.join(profileDir, 'cordis.patch.yml') }
}

/**
 * Resolve the currently effective `compactOutput` without guessing:
 * explicit flag > the selected profile's cordis.patch.yml git-tool row >
 * plugin default true. Profile selection: `--profile` > `$DSH_PROFILE` >
 * the only profile directory; otherwise unconfirmed.
 */
export function resolveEffectiveCompactOutput(options = {}) {
  const home = typeof options.home === 'string' && options.home !== ''
    ? options.home
    : (process.env.DSH_HOME || path.join(os.homedir(), '.dsh'))
  if (typeof options.explicit === 'boolean') {
    return { value: options.explicit, source: 'explicit', profile: null, note: '' }
  }
  const selection = selectProfile(home, options.profile, options.envProfile)
  if (selection.profile === null) {
    return { value: null, source: 'unconfirmed', profile: null, note: selection.note }
  }
  const profile = selection.profile
  const located = preflightProfilePatch(home, profile)
  if (!located.ok) {
    return { value: null, source: 'unconfirmed', profile, note: located.note }
  }
  if (!existsSync(located.patchPath)) return { value: true, source: 'plugin-default', profile, note: '' }
  const parsed = readProfileGitToolConfig(located.patchPath)
  if (!parsed.ok) return { value: null, source: 'unconfirmed', profile, note: parsed.reason }
  if (parsed.config?.compactOutput !== undefined) {
    return { value: parsed.config.compactOutput, source: 'profile', profile, note: '' }
  }
  return { value: true, source: 'plugin-default', profile, note: '' }
}

/**
 * Resolve the effective compaction spill policy the same way: explicit
 * retention flag > the selected profile's git-tool row > plugin defaults.
 * Each field carries its own source; unconfirmed fields are null (never
 * presented as the plugin default).
 */
export function resolveEffectiveCompactSpillPolicy(options = {}) {
  const defaults = resolveCompactSpillPolicy()
  const explicitRetention = Number.isInteger(options.explicitRetentionHours)
    && options.explicitRetentionHours > 0
    ? options.explicitRetentionHours
    : undefined
  const explicitPolicy = explicitRetention === undefined
    ? undefined
    : resolveCompactSpillPolicy({ compactSpillRetentionHours: explicitRetention })
  const explicitRetentionField = {
    value: explicitPolicy?.retentionHours ?? null,
    source: explicitPolicy === undefined ? 'unconfirmed' : 'explicit',
  }
  const unconfirmed = (profile, note) => ({
    profile,
    note,
    retentionHours: explicitRetentionField,
    maxBytes: { value: null, source: 'unconfirmed' },
    totalBytes: { value: null, source: 'unconfirmed' },
  })
  const home = typeof options.home === 'string' && options.home !== ''
    ? options.home
    : (process.env.DSH_HOME || path.join(os.homedir(), '.dsh'))
  const selection = selectProfile(home, options.profile, options.envProfile)
  if (selection.profile === null) return unconfirmed(null, selection.note)
  const profile = selection.profile
  const located = preflightProfilePatch(home, profile)
  if (!located.ok) return unconfirmed(profile, located.note)
  if (!existsSync(located.patchPath)) {
    return {
      profile,
      note: '',
      retentionHours: {
        value: explicitPolicy?.retentionHours ?? defaults.retentionHours,
        source: explicitPolicy === undefined ? 'plugin-default' : 'explicit',
      },
      maxBytes: { value: defaults.maxBytes, source: 'plugin-default' },
      totalBytes: { value: defaults.totalBytes, source: 'plugin-default' },
    }
  }
  const parsed = readProfileGitToolConfig(located.patchPath)
  if (!parsed.ok) return unconfirmed(profile, parsed.reason)
  const config = parsed.config ?? {}
  const policy = resolveCompactSpillPolicy({
    compactSpillRetentionHours: explicitPolicy === undefined ? config.compactSpillRetentionHours : explicitRetention,
    compactSpillMaxBytes: config.compactSpillMaxBytes,
    compactSpillTotalBytes: config.compactSpillTotalBytes,
  })
  const sourceOf = (configured, explicit) => explicit
    ? 'explicit'
    : configured !== undefined ? 'profile' : 'plugin-default'
  return {
    profile,
    note: '',
    retentionHours: { value: policy.retentionHours, source: sourceOf(config.compactSpillRetentionHours, explicitPolicy !== undefined) },
    maxBytes: { value: policy.maxBytes, source: sourceOf(config.compactSpillMaxBytes, false) },
    totalBytes: { value: policy.totalBytes, source: sourceOf(config.compactSpillTotalBytes, false) },
  }
}

export function runAnalyzer(argv = process.argv.slice(2), write = (text) => process.stdout.write(text)) {
  const opts = parseArgs(argv)
  const compactSetting = resolveEffectiveCompactOutput({
    home: opts.home,
    profile: opts.profile,
    explicit: opts.compactOutput,
    envProfile: process.env.DSH_PROFILE,
  })
  const spillSetting = resolveEffectiveCompactSpillPolicy({
    home: opts.home,
    profile: opts.profile,
    explicitRetentionHours: opts.spillRetentionHours,
    envProfile: process.env.DSH_PROFILE,
  })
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
        call.compactable = call.error !== true
          && (call.mode === 'args' || call.mode === 'queries')
          && Array.isArray(call.units)
          && call.units.some((unit) => COMPACTABLE_COMMANDS.has(commandOf(unit)))
        if (call.compactable) call.resultText = resultText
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
  const compaction = {
    compactableCalls: 0,
    explicitTrue: 0,
    explicitFalse: 0,
    omitted: 0,
    omittedCompacted: 0,
    compactedResults: 0,
    compactedOutputs: 0,
    estimatedSamples: 0,
    unreadableSpills: 0,
    estimatedTokensSaved: 0,
  }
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
    if (call.compactable === true) {
      compaction.compactableCalls += 1
      if (call.compactParam === 'true') compaction.explicitTrue += 1
      else if (call.compactParam === 'false') compaction.explicitFalse += 1
      else {
        compaction.omitted += 1
        if (call.compacted === true) compaction.omittedCompacted += 1
      }
      if (call.compacted === true) compaction.compactedResults += 1
      const estimate = estimateCompactionForCall(call)
      compaction.compactedOutputs += estimate.compactedOutputs
      compaction.estimatedSamples += estimate.estimatedSamples
      compaction.unreadableSpills += estimate.unreadableSpills
      compaction.estimatedTokensSaved += estimate.estimatedTokensSaved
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
    compaction: {
      effectiveCompactOutput: compactSetting.value,
      effectiveCompactOutputSource: compactSetting.source,
      effectiveCompactOutputProfile: compactSetting.profile,
      spillRetentionHours: spillSetting.retentionHours.value,
      spillRetentionSource: spillSetting.retentionHours.source,
      spillMaxBytes: spillSetting.maxBytes.value,
      spillMaxBytesSource: spillSetting.maxBytes.source,
      spillTotalBytes: spillSetting.totalBytes.value,
      spillTotalBytesSource: spillSetting.totalBytes.source,
      spillPolicyProfile: spillSetting.profile,
      spillPolicyNote: spillSetting.note,
      ...compaction,
    },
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
  push(`Total git calls: ${summary.totalCalls}`)

  const spill = spillSetting
  const formatBytes = (value) => {
    if (value === null || value === undefined) return 'unconfirmed'
    if (value >= 1024 * 1024 && value % (1024 * 1024) === 0) return `${value / (1024 * 1024)} MiB`
    if (value >= 1024 && value % 1024 === 0) return `${value / 1024} KiB`
    return `${value} bytes`
  }
  const spillSourceText = (field) => {
    if (field.source === 'explicit') return 'explicit `--spill-retention-hours`'
    if (field.source === 'profile') return `profile \`${spill.profile}\` configuration`
    if (field.source === 'plugin-default') return 'plugin default'
    return `unconfirmed — ${spill.note}`
  }
  const retentionDetail = spill.retentionHours.value === null
    ? `unconfirmed — ${spill.note}; plugin default is ${resolveCompactSpillPolicy().retentionHours}h`
    : `${spill.retentionHours.value}h (source: ${spillSourceText(spill.retentionHours)})`
  const capsUnconfirmed = spill.maxBytes.value === null || spill.totalBytes.value === null
  const capsDetail = capsUnconfirmed
    ? `unconfirmed${spill.note ? ` — ${spill.note}` : ''}`
    : `${formatBytes(spill.maxBytes.value)} per file / ${formatBytes(spill.totalBytes.value)} total (source: ${[...new Set([spillSourceText(spill.maxBytes), spillSourceText(spill.totalBytes)])].join('; ')})`
  push(`Spill retention: ${retentionDetail}; caps: ${capsDetail}.`, '')

  const setting = compactSetting
  const compactionStats = summary.compaction
  const settingSource = setting.source === 'explicit'
    ? 'explicit `--compact-output`'
    : setting.source === 'profile'
      ? `profile \`${setting.profile}\` configuration`
      : setting.source === 'plugin-default'
        ? `plugin default${setting.profile ? ` (profile \`${setting.profile}\` sets no \`compactOutput\`)` : ''}`
        : `unconfirmed — ${setting.note}`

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
  if (setting.value === null) {
    push(`The effective \`compactOutput\` could not be confirmed (source: ${settingSource}). The plugin default is \`true\`, but profile configuration may override it; inspect the \`git-tool\` row's \`compactOutput\` in the current profile, or pass \`--compact-output true|false\` to this report.`, '')
  } else if (setting.value === true) {
    push(`\`compactOutput\` (plugin config; per-call \`compact\` overrides it) is currently \`true\` (source: ${settingSource}).`)
    push('Effect: in `args` / `queries`, long `status` / `log` / `diff` / `show` output is compacted by default — the model receives a summary and the full original text goes to a temp spill file; pass `compact: false` on one call to disable it; `chain` does not support compaction.', '')
  } else {
    push(`\`compactOutput\` (plugin config; per-call \`compact\` overrides it) is currently \`false\` (source: ${settingSource}).`)
    push('Effect: output is not compacted by default; only `args` / `queries` calls that explicitly pass `compact: true` are compacted, and omitting `compact` returns raw output; `chain` does not support compaction.', '')
  }
  push('Expired spill files are deleted lazily before later spill writes (at most once per hour); the total cap is enforced on every spill write by evicting the oldest files first when the incoming spill would exceed it; a compacted original larger than the single-file cap is returned raw instead of being spilled.', '')

  if (compactionStats.compactableCalls === 0) {
    push('In this window there were no compactable calls (successful `args` / `queries` calls containing at least one `status` / `log` / `diff` / `show` command), so no compaction was observed and no token savings could be estimated.', '')
  } else {
    push(`In this window, compactable calls (successful \`args\` / \`queries\` calls containing at least one \`status\` / \`log\` / \`diff\` / \`show\` command) totaled ${compactionStats.compactableCalls}: explicit \`compact: true\` ${compactionStats.explicitTrue}, explicit \`compact: false\` ${compactionStats.explicitFalse}, \`compact\` omitted ${compactionStats.omitted}. Actual compaction markers appeared in ${compactionStats.compactedResults} result(s) / ${compactionStats.compactedOutputs} output segment(s); ${compactionStats.omittedCompacted} omitted-parameter call(s) were compacted in practice.`)
    if (compactionStats.compactedOutputs === 0) {
      push('No compacted output was found in this window, so there is no token-savings estimate.', '')
    } else if (compactionStats.estimatedSamples === 0) {
      push(`Token savings could not be estimated: the ${compactionStats.unreadableSpills} spill file(s) named by compacted results were missing, expired or evicted by the total-size cap, oversized, invalid, or outside the temp directory (this does not mean nothing was saved).`, '')
    } else {
      const average = Math.round(compactionStats.estimatedTokensSaved / compactionStats.estimatedSamples)
      push(`Estimated token savings from ${compactionStats.estimatedSamples} of ${compactionStats.compactedOutputs} compacted output(s) with a readable spill: about ${compactionStats.estimatedTokensSaved} tokens (average ${average} per sample; ASCII ≈ 4 chars/token, non-ASCII ≈ 1 char/token; a rough estimate, not an official tokenizer).${compactionStats.unreadableSpills > 0 ? ` ${compactionStats.unreadableSpills} spill file(s) could not be read (missing, expired or evicted by the total-size cap, oversized, invalid, or outside the temp directory) and were not counted.` : ''}`, '')
    }
  }
  push('Archives do not record the setting in force at call time, so the omitted row is labeled with the current setting; the observed compacted count is read from the result markers.', '')
  table(['Usage', 'Calls'], [
    ['explicit `compact: true`', compactionStats.explicitTrue],
    ['explicit `compact: false`', compactionStats.explicitFalse],
    [`\`compact\` omitted (current setting: ${setting.value === null ? 'unconfirmed' : setting.value ? 'on' : 'off'}; compacted in practice: ${compactionStats.omittedCompacted})`, compactionStats.omitted],
  ])
  push('', '> Scope: successful `args` / `queries` calls containing at least one `status` / `log` / `diff` / `show` command; `chain` does not support compaction and is excluded; failed calls are excluded. Token estimates pair each compaction marker with its command block and compare the spill file against the model-facing block; missing, expired, evicted, oversized, or invalid spills are skipped and reported, never guessed.', '')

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
