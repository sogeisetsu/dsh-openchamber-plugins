/**
 * Optional deterministic output compaction for read-only commands.
 *
 * Compacts status/log/diff/show output and spills the uncompacted original
 * to a private temp file with URL userinfo redacted.
 */

import { randomUUID } from 'node:crypto'
import { readdirSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { splitGlobalOptions } from './args.js'
import { resolveCompactSpillPolicy } from './config.js'
import { redactRemoteUrls } from './urls.js'

/* -------------------------------------------------------------------------- *
 * Optional output compaction (config `compactOutput`, default true; per-call
 * `compact: boolean` overrides it).
 *
 * The model-facing text of `status` / `log` / `diff` / `show` is filtered
 * deterministically before it reaches the model. The original output is kept
 * in a spill file (URL userinfo redacted) and its path is appended to the
 * result, so no information is lost — only moved out of the context window.
 * Compaction is on by default (`compactOutput` defaults to true) and a
 * per-call `compact: boolean` overrides it; when disabled raw git passes
 * through unchanged.
 * -------------------------------------------------------------------------- */

export const COMPACT_STATUS_MAX_LINES = 20
export const COMPACT_LOG_MAX_COMMITS = 10
export const COMPACT_LOG_EXTENDED_MAX_LINES = 60
export const COMPACT_DIFF_MAX_LINES = 60
export const COMPACT_DIFF_PREVIEW_LINES = 15
export const COMPACT_DIFF_SUMMARY_MAX_FILES = 20
export const COMPACT_SHOW_HEADER_LINES = 20
export const COMPACTED_OUTPUT_MARKER = '[output compacted: stdout (full output:'
const COMPACTED_OUTPUT_LINE = /^\[output compacted: stdout \(full output: (.+)\)\]$/

/** Return the spill path from one compaction marker line, or undefined. */
export function parseCompactedOutputMarker(line) {
  const match = COMPACTED_OUTPUT_LINE.exec(String(line ?? '').replace(/\r$/, ''))
  return match === null ? undefined : match[1]
}

/** Return every spill path named by compaction marker lines in a result text. */
export function extractCompactedOutputPaths(text) {
  const paths = []
  for (const line of String(text ?? '').split(/\r?\n/)) {
    const spillPath = parseCompactedOutputMarker(line)
    if (spillPath !== undefined) paths.push(spillPath)
  }
  return paths
}

function splitOutputLines(text) {
  const normalized = String(text ?? '').replace(/\r\n/g, '\n').replace(/\r/g, '\n')
  const trimmed = normalized.replace(/\n+$/, '')
  if (trimmed === '') return []
  return trimmed.split('\n')
}

function textCount(count, singular) {
  return `${count} ${singular}${count === 1 ? '' : 's'}`
}

function appendedLineMarker(omitted) {
  return `[... ${textCount(omitted, 'line')} omitted]`
}

function statusCountsFromLines(lines) {
  const short = { staged: 0, unstaged: 0, untracked: 0, unmerged: 0 }
  const long = { staged: 0, unstaged: 0, untracked: 0, unmerged: 0 }
  const conflicts = new Set(['DD', 'AU', 'UD', 'UA', 'DU', 'AA', 'UU'])
  let shortEntries = 0
  let section
  for (const line of lines) {
    if (line.startsWith('##')) continue
    const match = /^([ MADRCU?!]{2}) /.exec(line)
    if (match) {
      shortEntries += 1
      const code = match[1]
      if (code === '??') short.untracked += 1
      else if (code === '!!') continue
      else if (conflicts.has(code)) short.unmerged += 1
      else {
        if (code[0] !== ' ') short.staged += 1
        if (code[1] !== ' ') short.unstaged += 1
      }
    }
    if (line.startsWith('Changes to be committed:')) section = 'staged'
    else if (line.startsWith('Changes not staged for commit:')) section = 'unstaged'
    else if (line.startsWith('Untracked files:')) section = 'untracked'
    else if (line.startsWith('Unmerged paths:')) section = 'unmerged'
    else if (section !== undefined && line.startsWith('\t')) long[section] += 1
  }
  return shortEntries > 0 ? short : long
}

function formatStatusCounts(counts) {
  const parts = []
  if (counts.staged > 0) parts.push(`staged ${counts.staged}`)
  if (counts.unstaged > 0) parts.push(`unstaged ${counts.unstaged}`)
  if (counts.untracked > 0) parts.push(`untracked ${counts.untracked}`)
  if (counts.unmerged > 0) parts.push(`unmerged ${counts.unmerged}`)
  return parts.join(', ')
}

function compactStatusOutput(stdout) {
  const lines = splitOutputLines(stdout)
  if (lines.length <= COMPACT_STATUS_MAX_LINES) return { text: stdout, changed: false }
  const kept = lines.slice(0, COMPACT_STATUS_MAX_LINES)
  const omitted = lines.length - kept.length
  const counts = formatStatusCounts(statusCountsFromLines(lines))
  const detail = counts === '' ? `total ${lines.length} lines` : `total ${lines.length} lines; ${counts}`
  return {
    text: [...kept, `[... ${textCount(omitted, 'line')} omitted (${detail})]`].join('\n'),
    changed: true,
  }
}

function parseMediumLog(stdout) {
  const commits = []
  let current
  let sawAuthor = false
  for (const line of splitOutputLines(stdout)) {
    const header = /^commit ([0-9a-f]{7,})\b/.exec(line)
    if (header) {
      if (current !== undefined) {
        if (current.subject === undefined) return undefined
        commits.push(current)
      }
      current = { hash: header[1].slice(0, 7), subject: undefined }
      continue
    }
    if (line.startsWith('Author: ')) {
      sawAuthor = true
      continue
    }
    if (current === undefined) {
      if (line.trim() !== '') return undefined
      continue
    }
    if (line.startsWith('Date: ')) continue
    if (current.subject === undefined && /^ {4}\S/.test(line)) current.subject = line.trim()
  }
  if (current === undefined || current.subject === undefined || !sawAuthor) return undefined
  commits.push(current)
  return commits.map((commit) => `${commit.hash} ${commit.subject}`)
}

const LOG_EXTENDED_FLAGS = new Set([
  '--stat', '--numstat', '--shortstat', '--name-only', '--name-status', '--raw',
  '--summary', '--patch', '-p', '-u', '--unified', '--cc', '--dirstat',
  '--compact-summary',
])

function logRequestsExtendedOutput(args) {
  if (!Array.isArray(args)) return false
  return args.some((arg) => {
    if (typeof arg !== 'string') return false
    if (LOG_EXTENDED_FLAGS.has(arg)) return true
    if (arg.startsWith('--stat=') || arg.startsWith('--unified=')
      || arg.startsWith('--dirstat=') || arg.startsWith('--compact-summary=')
      || /^-U\d+$/.test(arg) || /^-u\d+$/.test(arg)) return true
    return /^-[A-Za-z]*p[A-Za-z]*$/.test(arg)
  })
}

function logOutputHasExtendedSections(lines) {
  return lines.some((line) => (
    /^\s+\S.*\|\s+(?:\d+\s+[+-]+|Bin\b)/.test(line)
    || /^\d+\t\d+\t/.test(line)
    || /^\s+\d+ files? changed(?:,|$)/.test(line)
    || line.startsWith('diff --git ')
    || line.startsWith('diff --cc ')
  ))
}

function compactLogOutput(stdout, args = []) {
  const lines = splitOutputLines(stdout)
  if (lines.length === 0) return { text: stdout, changed: false }
  // `--stat`/`--numstat`/`--name-only`/`-p` logs carry more than commit
  // headers; collapsing them to one line per commit would drop the stat or
  // patch the caller asked for. Keep the output and only cap very long logs.
  if (logRequestsExtendedOutput(args) || logOutputHasExtendedSections(lines)) {
    if (lines.length <= COMPACT_LOG_EXTENDED_MAX_LINES) return { text: stdout, changed: false }
    const kept = lines.slice(0, COMPACT_LOG_EXTENDED_MAX_LINES)
    return {
      text: [...kept, appendedLineMarker(lines.length - kept.length)].join('\n'),
      changed: true,
    }
  }
  const parsed = parseMediumLog(stdout)
  if (parsed !== undefined) {
    const kept = parsed.slice(0, COMPACT_LOG_MAX_COMMITS)
    const omitted = parsed.length - kept.length
    const text = [...kept, ...(omitted > 0 ? [`[... ${textCount(omitted, 'commit')} omitted]`] : [])].join('\n')
    return { text, changed: text !== lines.join('\n') }
  }
  if (lines.length <= COMPACT_LOG_MAX_COMMITS) return { text: stdout, changed: false }
  const kept = lines.slice(0, COMPACT_LOG_MAX_COMMITS)
  return {
    text: [...kept, appendedLineMarker(lines.length - kept.length)].join('\n'),
    changed: true,
  }
}

function parseUnifiedDiffSections(lines) {
  const sections = []
  let current
  for (const line of lines) {
    if (line.startsWith('diff --git ')) {
      const match = /^diff --git a\/(.+) b\/(.+)$/.exec(line)
      current = {
        path: undefined,
        sourcePath: undefined,
        fallbackPath: match === null ? undefined : match[2],
        adds: 0,
        dels: 0,
        binary: false,
        inHunk: false,
      }
      sections.push(current)
      continue
    }
    if (current === undefined) continue
    if (line.startsWith('@@')) {
      current.inHunk = true
      continue
    }
    if (!current.inHunk) {
      if (line.startsWith('+++ ')) {
        const target = line.slice(4).trim()
        if (target !== '/dev/null' && target.startsWith('b/')) current.path = target.slice(2)
      } else if (line.startsWith('--- ')) {
        const source = line.slice(4).trim()
        if (source !== '/dev/null' && source.startsWith('a/') && current.sourcePath === undefined) {
          current.sourcePath = source.slice(2)
        }
      } else if (line.startsWith('Binary files ') && line.endsWith(' differ')) {
        current.binary = true
      }
      // Other extended-header lines (index, mode, rename) are not content.
      continue
    }
    if (line.startsWith('+')) current.adds += 1
    else if (line.startsWith('-')) current.dels += 1
  }
  return sections.map((section) => ({
    path: section.path ?? section.sourcePath ?? section.fallbackPath ?? '(unknown file)',
    adds: section.adds,
    dels: section.dels,
    binary: section.binary,
  }))
}

function compactDiffOutput(stdout) {
  const lines = splitOutputLines(stdout)
  if (lines.length <= COMPACT_DIFF_MAX_LINES) return { text: stdout, changed: false }
  const hasSections = lines.some((line) => line.startsWith('diff --git '))
  if (!hasSections) {
    const kept = lines.slice(0, COMPACT_DIFF_MAX_LINES)
    return {
      text: [...kept, appendedLineMarker(lines.length - kept.length)].join('\n'),
      changed: true,
    }
  }
  const sections = parseUnifiedDiffSections(lines)
  const summary = sections.slice(0, COMPACT_DIFF_SUMMARY_MAX_FILES).map((section) => (
    section.binary
      ? `${section.path} | binary`
      : `${section.path} | +${section.adds} -${section.dels}`
  ))
  if (sections.length > COMPACT_DIFF_SUMMARY_MAX_FILES) {
    summary.push(`[... ${textCount(sections.length - COMPACT_DIFF_SUMMARY_MAX_FILES, 'file')} omitted]`)
  }
  const preview = lines.slice(0, COMPACT_DIFF_PREVIEW_LINES)
  const text = [
    'diff summary:',
    ...summary,
    `diff preview (first ${preview.length} of ${lines.length} lines):`,
    ...preview,
    appendedLineMarker(lines.length - preview.length),
  ].join('\n')
  return { text, changed: true }
}

function compactShowOutput(stdout) {
  const lines = splitOutputLines(stdout)
  if (lines.length <= COMPACT_DIFF_MAX_LINES) return { text: stdout, changed: false }
  const diffIndex = lines.findIndex((line) => line.startsWith('diff --git '))
  if (diffIndex === -1) {
    const kept = lines.slice(0, COMPACT_DIFF_MAX_LINES)
    return {
      text: [...kept, appendedLineMarker(lines.length - kept.length)].join('\n'),
      changed: true,
    }
  }
  const header = lines.slice(0, diffIndex)
  let changed = false
  let headerOut = header
  if (header.length > COMPACT_SHOW_HEADER_LINES) {
    headerOut = [
      ...header.slice(0, COMPACT_SHOW_HEADER_LINES),
      appendedLineMarker(header.length - COMPACT_SHOW_HEADER_LINES),
    ]
    changed = true
  }
  const diff = compactDiffOutput(lines.slice(diffIndex).join('\n'))
  if (diff.changed) changed = true
  const text = [...headerOut, ...splitOutputLines(diff.text)].join('\n')
  return { text, changed }
}

/** Compact one read-only command's stdout; returns the input untouched otherwise. */
export function compactGitStdout(command, stdout, args = []) {
  if (typeof stdout !== 'string' || stdout.trim() === '') return { text: stdout, changed: false }
  switch (command) {
    case 'status': return compactStatusOutput(stdout)
    case 'log': return compactLogOutput(stdout, args)
    case 'diff': return compactDiffOutput(stdout)
    case 'show': return compactShowOutput(stdout)
    default: return { text: stdout, changed: false }
  }
}

function resultSpillText(result) {
  const stdout = typeof result?.stdout?.text === 'string' ? result.stdout.text : ''
  const stderr = typeof result?.stderr?.text === 'string' ? result.stderr.text : ''
  const parts = []
  if (stdout.trim() !== '') parts.push(stdout.replace(/[\r\n]+$/, ''))
  if (stderr.trim() !== '') {
    if (parts.length > 0) parts.push('[stderr]')
    parts.push(stderr.replace(/[\r\n]+$/, ''))
  }
  return parts.join('\n')
}

const COMPACT_SPILL_PREFIX = 'dsh-git-compact-'
const COMPACT_SPILL_SUFFIX = '.txt'
const COMPACT_SPILL_PRUNE_INTERVAL_MS = 60 * 60 * 1000
let compactSpillPrunedAt = Number.NEGATIVE_INFINITY

/**
 * Best-effort cleanup of spill files: delete files older than the retention
 * window (unless `removeExpired` is false), then evict the oldest remaining
 * files until the incoming spill fits under the total-bytes cap. Only regular
 * files with the plugin's spill name in the chosen directory are touched.
 * Returns removal counts.
 */
export function pruneCompactSpills(options = {}) {
  const policy = options.policy ?? resolveCompactSpillPolicy()
  const dir = options.dir ?? tmpdir()
  const now = options.now ?? Date.now()
  const incomingBytes = options.incomingBytes ?? 0
  const removeExpired = options.removeExpired !== false
  let removedExpired = 0
  let removedForCapacity = 0
  const kept = []
  let total = 0
  try {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      if (!entry.isFile() || !entry.name.startsWith(COMPACT_SPILL_PREFIX)
        || !entry.name.endsWith(COMPACT_SPILL_SUFFIX)) continue
      const file = join(dir, entry.name)
      try {
        const stats = statSync(file)
        if (removeExpired && now - stats.mtimeMs > policy.retentionMs) {
          rmSync(file, { force: true })
          removedExpired += 1
          continue
        }
        kept.push({ file, mtimeMs: stats.mtimeMs, size: stats.size })
        total += stats.size
      } catch {}
    }
  } catch {}
  kept.sort((left, right) => left.mtimeMs - right.mtimeMs || left.file.localeCompare(right.file))
  while (kept.length > 0 && total + incomingBytes > policy.totalBytes) {
    const victim = kept.shift()
    try {
      rmSync(victim.file, { force: true })
      removedForCapacity += 1
      total -= victim.size
    } catch {}
  }
  return { removedExpired, removedForCapacity }
}

/**
 * Write the uncompacted output to a private temp spill file, with URL userinfo
 * redacted. The random name + `wx` flag avoid following a pre-created path,
 * and mode 0600 keeps the raw Git output readable by the current user only.
 * Cleanup is lazy: expired files are deleted at most once per hour before a
 * write, while the total cap is enforced on every write by evicting the oldest
 * files first when the incoming spill would exceed it.
 */
export function writeCompactSpill(text, options = {}) {
  const policy = options.policy ?? resolveCompactSpillPolicy()
  const dir = options.dir ?? tmpdir()
  const now = options.now ?? Date.now()
  const agePruneDue = options.forcePrune === true
    || now - compactSpillPrunedAt >= COMPACT_SPILL_PRUNE_INTERVAL_MS
  if (agePruneDue) compactSpillPrunedAt = now
  pruneCompactSpills({
    policy,
    dir,
    now,
    incomingBytes: Buffer.byteLength(text, 'utf8'),
    removeExpired: agePruneDue,
  })
  const file = join(dir, `${COMPACT_SPILL_PREFIX}${randomUUID()}.txt`)
  writeFileSync(file, redactRemoteUrls(text), { encoding: 'utf8', mode: 0o600, flag: 'wx' })
  return file
}

/**
 * Compact one rendered command result when `compactOutput` is enabled. The
 * original output is written to a spill file and its path travels on the
 * returned result as `compactSpillPath`, which `renderGitResult` prints.
 */
export function compactResultForCommand(args, result, options = {}) {
  if (!Array.isArray(args) || result === null || typeof result !== 'object') return result
  // The host already truncated stdout and spilled the full text; compacting
  // the truncated remainder would create a second, misleading "full output".
  if (result.stdout?.truncated === true) return result
  const { command } = splitGlobalOptions(args)
  if (command === undefined) return result
  const stdout = result.stdout?.text
  if (typeof stdout !== 'string' || stdout === '') return result
  const compacted = compactGitStdout(command, stdout, args)
  if (!compacted.changed) return result
  const policy = options.spillPolicy ?? resolveCompactSpillPolicy()
  const spillText = resultSpillText(result)
  // A spill the analyzer would refuse to read (or that would be huge) is
  // never written: return the raw output instead of losing the full text.
  if (Buffer.byteLength(spillText, 'utf8') > policy.maxBytes) return result
  const writeSpill = typeof options.writeSpill === 'function'
    ? options.writeSpill
    : (text) => writeCompactSpill(text, { policy, dir: options.spillDir })
  let spillPath
  try {
    spillPath = writeSpill(spillText)
  } catch {
    // Compaction is an optimization; a spill-write failure must not fail Git.
    return result
  }
  return {
    ...result,
    stdout: { ...result.stdout, text: compacted.text },
    compactSpillPath: spillPath,
  }
}
