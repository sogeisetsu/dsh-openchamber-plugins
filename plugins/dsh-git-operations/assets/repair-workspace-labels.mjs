#!/usr/bin/env node
/**
 * Diagnose/repair Windows workspace-write sandbox labels.
 *
 * Shared by the git tool's optional automatic preflight and by the bundled
 * windows-workspace-write-repair skill. It only acts on Windows, only inside
 * the given workspace root, never deletes files, never changes owners, never
 * removes existing permissions, and never touches file contents.
 *
 * Default mode is a dry run; pass --apply to change permissions. Missing Low
 * mandatory integrity labels get the current user's full-control ACE (needed
 * to change the label) followed by the Low label: (OI)(CI)L for directories
 * and L for files. Every change is re-read and verified.
 */
import { execFile } from 'node:child_process'
import { existsSync, lstatSync, mkdtempSync, readdirSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'

const execFileAsync = promisify(execFile)
const LOW_LABEL = /Mandatory Label\\Low Mandatory Level/i
const FAILED_PROCESSING = /Failed processing [1-9]\d* files?/i
const SYSTEM32 = process.env.SystemRoot ? path.join(process.env.SystemRoot, 'System32') : undefined
const ICACLS_EXE = SYSTEM32 !== undefined && existsSync(path.join(SYSTEM32, 'icacls.exe'))
  ? path.join(SYSTEM32, 'icacls.exe')
  : 'icacls'
const ACCESS_HELPER_EXE = fileURLToPath(new URL('./windows-sandbox-access.ps1', import.meta.url))

export function isInside(root, target) {
  const normalize = (value) => {
    const resolved = path.resolve(value)
    return process.platform === 'win32' ? resolved.toLowerCase() : resolved
  }
  const from = normalize(root)
  const to = normalize(target)
  const rel = path.relative(from, to)
  return rel === '' || (!path.isAbsolute(rel) && rel !== '..' && !rel.startsWith(`..${path.sep}`))
}

export function hasLowLabel(icaclsOutput) {
  return LOW_LABEL.test(String(icaclsOutput ?? ''))
}

async function runIcacls(args) {
  try {
    const { stdout, stderr } = await execFileAsync(ICACLS_EXE, args, {
      encoding: 'utf8',
      windowsHide: true,
      timeout: 30000,
      maxBuffer: 4 * 1024 * 1024,
    })
    const output = `${stdout ?? ''}${stderr ?? ''}`
    return { ok: !FAILED_PROCESSING.test(output), output }
  } catch (error) {
    const output = `${error?.stdout ?? ''}${error?.stderr ?? ''}`
    return { ok: false, output: output || String(error?.message ?? error) }
  }
}

function powershellExecutable() {
  const root = process.env.SystemRoot ?? process.env.windir ?? 'C:\\Windows'
  const windowsPowerShell = path.join(root, 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe')
  return existsSync(windowsPowerShell) ? windowsPowerShell : 'pwsh.exe'
}

/** Run the shared Windows access helper (effective WRITE_DAC/WRITE_OWNER check/grant). */
export async function runWindowsAccessHelper(entries) {
  if (!Array.isArray(entries) || entries.length === 0) return { ok: true, results: [] }
  let tempDir
  try {
    tempDir = mkdtempSync(path.join(tmpdir(), 'dsh-ws-access-'))
    const requestFile = path.join(tempDir, 'request.json')
    writeFileSync(requestFile, JSON.stringify({ entries }), 'utf8')
    const { stdout } = await execFileAsync(powershellExecutable(), [
      '-NoLogo', '-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass',
      '-File', ACCESS_HELPER_EXE, '-RequestFile', requestFile,
    ], { encoding: 'utf8', windowsHide: true, timeout: 60000, maxBuffer: 16 * 1024 * 1024 })
    const line = String(stdout).trim().split(/\r?\n/).filter((item) => item.trim() !== '').pop() ?? ''
    const parsed = JSON.parse(line)
    return { ok: true, results: Array.isArray(parsed?.results) ? parsed.results : [parsed?.results].filter(Boolean) }
  } catch (error) {
    return { ok: false, results: [], error: String(error?.message ?? error) }
  } finally {
    if (tempDir !== undefined) {
      try {
        rmSync(tempDir, { recursive: true, force: true })
      } catch {}
    }
  }
}

async function currentUserSid() {
  const { stdout } = await execFileAsync('whoami', ['/user', '/fo', 'csv', '/nh'], {
    encoding: 'utf8',
    windowsHide: true,
    timeout: 10000,
  })
  const line = String(stdout).trim().split(/\r?\n/).pop() ?? ''
  const columns = line.match(/"[^"]*"|[^,]+/g) ?? []
  const sid = String(columns.at(-1) ?? '').replace(/^"|"$/g, '').trim()
  if (!/^S-1-/.test(sid)) throw new Error(`could not determine current user SID from whoami: ${line}`)
  return sid
}

/**
 * Collect existing paths under `root` for every requested target. A target
 * that does not exist yet contributes its nearest existing ancestors, which
 * is enough to make a parent directory writable for a creation operation.
 */
export function collectTargets(root, targets = [root]) {
  const resolvedRoot = path.resolve(root)
  const found = new Map()
  const skippedSymlinks = []
  const add = (filePath, isDirectory) => {
    const key = process.platform === 'win32' ? filePath.toLowerCase() : filePath
    if (!found.has(key)) found.set(key, { path: filePath, isDirectory })
  }
  const addAncestors = (start) => {
    let current = start
    while (isInside(resolvedRoot, current)) {
      if (!existsSync(current)) {
        const parent = path.dirname(current)
        if (parent === current) break
        current = parent
        continue
      }
      let stats
      try {
        stats = lstatSync(current)
      } catch {
        break
      }
      add(current, stats.isDirectory())
      if (path.resolve(current) === resolvedRoot) break
      const parent = path.dirname(current)
      if (parent === current) break
      current = parent
    }
  }
  const walk = (start) => {
    addAncestors(start)
    let stats
    try {
      stats = lstatSync(start)
    } catch {
      return
    }
    if (stats.isSymbolicLink()) {
      skippedSymlinks.push(start)
      return
    }
    add(start, stats.isDirectory())
    if (!stats.isDirectory()) return
    let entries
    try {
      entries = readdirSync(start, { withFileTypes: true })
    } catch {
      return
    }
    for (const entry of entries) {
      const child = path.join(start, entry.name)
      if (entry.isSymbolicLink()) {
        skippedSymlinks.push(child)
        continue
      }
      if (entry.isDirectory()) {
        walk(child)
      } else {
        add(child, false)
      }
    }
  }
  for (const target of targets) {
    const resolved = path.isAbsolute(target) ? path.resolve(target) : path.resolve(resolvedRoot, target)
    if (!isInside(resolvedRoot, resolved)) {
      throw new Error(`target is outside the workspace root (${resolvedRoot}): ${target}`)
    }
    walk(resolved)
  }
  return { items: [...found.values()], skippedSymlinks }
}

/**
 * Inspect (and with apply:true repair) Low mandatory integrity labels.
 * Returns a plain JSON-serializable summary for callers, CLI output, and tests.
 */
export async function repairWorkspaceLabels(options = {}) {
  const apply = options.apply === true
  const platform = options.platform ?? process.platform
  const targets = Array.isArray(options.targets) && options.targets.length > 0
    ? options.targets
    : [options.root]
  const summary = {
    supported: platform === 'win32',
    dryRun: !apply,
    root: options.root === undefined ? undefined : path.resolve(options.root),
    checked: 0,
    missing: 0,
    repaired: 0,
    failed: 0,
    skippedSymlinks: [],
    items: [],
    accessChecked: 0,
    accessMissing: 0,
    accessRepaired: 0,
    accessFailed: 0,
  }
  if (platform !== 'win32') {
    summary.error = 'workspace write labels only exist on Windows'
    return summary
  }
  if (typeof options.root !== 'string' || options.root === '') {
    throw new Error('root is required')
  }
  const resolvedRoot = path.resolve(options.root)
  if (!existsSync(resolvedRoot)) throw new Error(`root does not exist: ${resolvedRoot}`)
  const { items, skippedSymlinks } = collectTargets(resolvedRoot, targets)
  summary.skippedSymlinks = skippedSymlinks
  const run = typeof options.runIcacls === 'function' ? options.runIcacls : runIcacls
  const runAccessHelper = typeof options.runAccessHelper === 'function'
    ? options.runAccessHelper
    : runWindowsAccessHelper
  const accessKey = (value) => (process.platform === 'win32' ? String(value).toLowerCase() : String(value))
  const directoryItems = items.filter((item) => item.isDirectory)
  const accessByPath = new Map()
  if (options.checkAccess !== false && directoryItems.length > 0) {
    const accessEntries = directoryItems.map((item) => (apply
      ? { path: item.path, ensureUserAccess: true }
      : { path: item.path, inspectUserAccess: true }))
    const access = await runAccessHelper(accessEntries)
    if (access.ok) {
      for (const result of access.results ?? []) {
        if (result === null || typeof result !== 'object' || typeof result.path !== 'string') continue
        accessByPath.set(accessKey(result.path), {
          status: String(result.userAccess ?? 'unknown'),
          error: result.error === null || result.error === undefined ? undefined : String(result.error),
        })
      }
      const statuses = [...accessByPath.values()]
      summary.accessChecked = statuses.length
      summary.accessMissing = statuses.filter((entry) => !['present', 'ok', 'granted'].includes(entry.status)).length
      summary.accessRepaired = statuses.filter((entry) => entry.status === 'granted').length
      summary.accessFailed = statuses.filter((entry) => entry.error !== undefined || !['present', 'ok', 'granted'].includes(entry.status)).length
    } else {
      summary.accessError = access.error ?? 'access inspection failed'
      summary.accessChecked = directoryItems.length
      summary.accessFailed = directoryItems.length
    }
  }
  let sid
  for (const item of items) {
    summary.checked += 1
    const accessInfo = item.isDirectory ? accessByPath.get(accessKey(item.path)) : undefined
    const withAccess = (entry) => (accessInfo === undefined ? entry : { ...entry, access: accessInfo.status })
    const read = await run([item.path])
    if (!read.ok) {
      summary.failed += 1
      summary.items.push(withAccess({ path: item.path, isDirectory: item.isDirectory, action: 'failed', error: 'icacls read failed' }))
      continue
    }
    if (hasLowLabel(read.output)) {
      summary.items.push(withAccess({ path: item.path, isDirectory: item.isDirectory, action: 'ok' }))
      continue
    }
    summary.missing += 1
    if (!apply) {
      summary.items.push(withAccess({ path: item.path, isDirectory: item.isDirectory, action: 'would-repair' }))
      continue
    }
    if (sid === undefined) {
      try {
        sid = typeof options.userSid === 'string' && /^S-1-/.test(options.userSid)
          ? options.userSid
          : await currentUserSid()
      } catch (error) {
        summary.failed += 1
        summary.items.push(withAccess({
          path: item.path,
          isDirectory: item.isDirectory,
          action: 'failed',
          error: String(error?.message ?? error),
        }))
        continue
      }
    }
    if (accessInfo?.status !== 'granted') {
      const grant = await run([item.path, '/grant', `*${sid}:(F)`])
      if (!grant.ok) {
        summary.failed += 1
        summary.items.push(withAccess({
          path: item.path,
          isDirectory: item.isDirectory,
          action: 'failed',
          error: `grant failed: ${grant.output.trim().slice(0, 300)}`,
        }))
        continue
      }
    }
    const levelArgs = item.isDirectory ? ['(OI)(CI)L'] : ['L']
    const label = await run([item.path, '/setintegritylevel', ...levelArgs])
    if (!label.ok) {
      summary.failed += 1
      summary.items.push(withAccess({
        path: item.path,
        isDirectory: item.isDirectory,
        action: 'failed',
        error: `label failed: ${label.output.trim().slice(0, 300)}`,
      }))
      continue
    }
    const verify = await run([item.path])
    if (!verify.ok || !hasLowLabel(verify.output)) {
      summary.failed += 1
      summary.items.push(withAccess({
        path: item.path,
        isDirectory: item.isDirectory,
        action: 'failed',
        error: 'label verification failed',
      }))
      continue
    }
    summary.repaired += 1
    summary.items.push(withAccess({ path: item.path, isDirectory: item.isDirectory, action: 'repaired' }))
  }
  return summary
}

function parseCli(argv) {
  const options = { root: undefined, targets: [], apply: false, json: false }
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index]
    if (arg === '--root') {
      if (index + 1 >= argv.length) throw new Error('--root requires a directory')
      options.root = argv[++index]
    } else if (arg === '--target') {
      if (index + 1 >= argv.length) throw new Error('--target requires a path')
      options.targets.push(argv[++index])
    }
    else if (arg === '--apply') options.apply = true
    else if (arg === '--json') options.json = true
    else if (arg === '--help' || arg === '-h') options.help = true
    else throw new Error(`unknown argument: ${arg}`)
  }
  if (!options.help && (typeof options.root !== 'string' || options.root === '')) {
    throw new Error('--root <workspace directory> is required')
  }
  return options
}

function printHelp() {
  process.stdout.write([
    'Diagnose/repair Windows workspace-write sandbox file write labels.',
    '',
    'Usage:',
    '  node repair-workspace-labels.mjs --root <workspace-root> [--target <path>]... [--apply] [--json]',
    '',
    'Without --apply this is a dry run. With --apply it grants the current user',
    'full control (only where needed) and sets the Low mandatory integrity label',
    'on missing directories/files. It never changes file contents or owners and',
    'never leaves the workspace root.',
  ].join('\n'))
  process.stdout.write('\n')
}

function printHuman(summary) {
  const lines = []
  lines.push(`Workspace: ${summary.root}`)
  lines.push(`Mode: ${summary.dryRun ? 'dry-run' : 'apply'}; checked ${summary.checked}, missing ${summary.missing}, repaired ${summary.repaired}, failed ${summary.failed}`)
  lines.push(`Directory access: checked ${summary.accessChecked}, missing ${summary.accessMissing}, repaired ${summary.accessRepaired}, failed ${summary.accessFailed}${summary.accessError === undefined ? '' : `; helper error: ${summary.accessError}`}`)
  if (summary.skippedSymlinks.length > 0) lines.push(`Skipped symlinks: ${summary.skippedSymlinks.length}`)
  const changed = summary.items.filter((item) => item.action === 'repaired' || item.action === 'would-repair')
  if (changed.length > 0) {
    lines.push(`${summary.dryRun ? 'Would repair' : 'Repaired'}:`)
    for (const item of changed.slice(0, 100)) lines.push(`  ${item.isDirectory ? '[dir] ' : '[file]'} ${item.path}`)
    if (changed.length > 100) lines.push(`  ... and ${changed.length - 100} more`)
  }
  const failed = summary.items.filter((item) => item.action === 'failed')
  if (failed.length > 0) {
    lines.push('Failed:')
    for (const item of failed.slice(0, 50)) lines.push(`  ${item.path}: ${item.error}`)
    if (failed.length > 50) lines.push(`  ... and ${failed.length - 50} more`)
  }
  process.stdout.write(`${lines.join('\n')}\n`)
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
  let options
  try {
    options = parseCli(process.argv.slice(2))
  } catch (error) {
    process.stderr.write(`${error.message}\n`)
    process.exitCode = 2
  }
  if (options !== undefined) {
    if (options.help) {
      printHelp()
    } else {
      const summary = await repairWorkspaceLabels({
        root: options.root,
        targets: options.targets.length > 0 ? options.targets : [path.resolve(options.root)],
        apply: options.apply,
      })
      if (options.json) process.stdout.write(`${JSON.stringify(summary, null, 2)}\n`)
      else if (!summary.supported) process.stderr.write(`${summary.error ?? 'unsupported platform'}\n`)
      else printHuman(summary)
      if (!summary.supported || summary.failed > 0 || summary.accessFailed > 0 || summary.accessError !== undefined) process.exitCode = 1
    }
  }
}
