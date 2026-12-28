/**
 * Windows sandbox access provisioning for the git tool.
 *
 * DSH's Windows `workspace-write` sandbox restricts writes to a capability SID
 * derived from the workspace root. Two real-world gaps break Git in linked
 * worktrees:
 *   1. The sandbox grant needs the current user to hold effective WRITE_DAC and
 *      WRITE_OWNER on the workspace root (setting the integrity label needs
 *      WRITE_OWNER). A workspace root that only carries an inherited Modify ACE
 *      cannot be granted, so the first Git call fails before Git starts.
 *   2. A linked worktree's Git directory lives outside the workspace root
 *      (under the main repository's `.git`). The sandbox child can write the
 *      worktree but not `index.lock`, objects, or refs.
 *
 * This module runs in the Host process (unconfined). It checks the effective
 * rights and the capability grant, and when needed calls the bundled
 * `assets/windows-sandbox-access.ps1` helper to add the current user's
 * full-control ACE for the directory itself, the workspace capability ACE
 * (same mask as the DSH sandbox), the ambient-delete deny, and the Low
 * mandatory label. It never moves Git execution out of the sandbox and never
 * changes file contents or owners.
 */

import { execFile } from 'node:child_process'
import { createHash } from 'node:crypto'
import {
  existsSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  realpathSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, dirname, isAbsolute, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { isInside } from './shell.js'

/** Access mask DSH grants its workspace capability SID on directories. */
export const SANDBOX_WRITE_MASK = 0x00110156
const LABEL_RE = /Mandatory Label\\Low Mandatory Level/i
const GITDIR_POINTER = /^gitdir:[ \t]*(.+?)[ \t\r]*$/m
const POINTER_MAX_BYTES = 8192
const HELPER_PATH = fileURLToPath(new URL('../assets/windows-sandbox-access.ps1', import.meta.url))
const identityCache = new WeakMap()

/** Canonical path where possible, resolved path otherwise. */
export function canonicalPath(value) {
  try {
    return realpathSync.native(value)
  } catch {
    return resolve(value)
  }
}

/**
 * The per-workspace capability SID. Mirrors DSH's `workspaceWriteSid`:
 * sha256 over the canonical workspace path, first two 32-bit words mapped to
 * positive 30-bit sub-authorities. The SID string is not a secret; its power
 * comes only from ACEs naming it.
 */
export function workspaceWriteSid(workspaceRoot) {
  const canonical = canonicalPath(workspaceRoot)
  const digest = createHash('sha256').update(canonical, 'utf8').digest()
  const first = (digest.readUInt32LE(0) % (2 ** 30 - 1)) + 1
  const second = (digest.readUInt32LE(4) % (2 ** 30 - 1)) + 1
  return `S-1-4-${first}-${second}`
}

/** Run one Host child process without rejecting; stdout/stderr are combined. */
export function runHostCommand(file, args, options = {}) {
  return new Promise((resolvePromise) => {
    let settled = false
    const settle = (value) => {
      if (!settled) {
        settled = true
        resolvePromise(value)
      }
    }
    try {
      execFile(file, args, {
        encoding: 'utf8',
        windowsHide: true,
        timeout: options.timeoutMs ?? 15000,
        maxBuffer: options.maxBuffer ?? 4 * 1024 * 1024,
        ...(options.env === undefined ? {} : { env: options.env }),
      }, (error, stdout, stderr) => {
        const out = typeof stdout === 'string' ? stdout : ''
        const err = typeof stderr === 'string' ? stderr : ''
        settle({
          ok: error === null || error === undefined,
          output: `${out}${err}`,
          stdout: out,
          stderr: err,
          ...(error === null || error === undefined ? {} : { error }),
        })
      })
    } catch (error) {
      settle({ ok: false, output: String(error?.message ?? error), stdout: '', stderr: '', error })
    }
  })
}

/** Current Windows account name and SID, or undefined when whoami fails. */
export async function currentUserIdentity(run = runHostCommand) {
  const result = await run('whoami', ['/user', '/fo', 'csv', '/nh'], { timeoutMs: 5000 })
  if (!result.ok) return undefined
  const line = String(result.stdout ?? result.output).trim().split(/\r?\n/).pop() ?? ''
  const columns = line.match(/"[^"]*"|[^,]+/g) ?? []
  const sid = String(columns.at(-1) ?? '').replace(/^"|"$/g, '').trim()
  const name = String(columns[0] ?? '').replace(/^"|"$/g, '').trim()
  if (!/^S-1-/.test(sid) || name === '') return undefined
  return { sid, name, sidLower: sid.toLowerCase(), nameLower: name.toLowerCase() }
}

/**
 * Resolve the current Windows account once per runner. Production uses the
 * module's stable runHostCommand function, so this caches one `whoami` for the
 * plugin process; tests that inject their own `run` get isolated entries.
 */
async function resolveUserIdentity(run, identity) {
  if (identity !== undefined) return identity
  const cached = identityCache.get(run)
  if (cached !== undefined) return cached
  const pending = currentUserIdentity(run)
  identityCache.set(run, pending)
  const resolved = await pending
  if (resolved === undefined) identityCache.delete(run)
  return resolved
}

/** Parse `icacls <path>` output into principal/rights ACE entries. */
export function parseIcaclsAceEntries(path, output) {
  const text = String(output ?? '')
  const prefix = String(path ?? '').toLowerCase()
  const entries = []
  const lines = text.split(/\r?\n/)
  for (let index = 0; index < lines.length; index += 1) {
    let line = lines[index].trim()
    if (line === '') continue
    if (index === 0 && prefix !== '' && line.toLowerCase().startsWith(prefix)) {
      line = line.slice(path.length).trim()
      if (line === '') continue
    }
    const colon = line.indexOf(':')
    if (colon <= 0) continue
    const principal = line.slice(0, colon).trim()
    const rights = line.slice(colon + 1).trim()
    if (principal === '' || rights === '') continue
    entries.push({ principal, rights })
  }
  return entries
}

export function hasLowLabel(output) {
  return LABEL_RE.test(String(output ?? ''))
}

/** True when the current account holds an allow FullControl ACE in the parsed ACL. */
export function hasUserFullControl(entries, identity) {
  if (!Array.isArray(entries) || identity === undefined) return false
  return entries.some((entry) => {
    const principal = entry.principal.toLowerCase()
    if (principal !== identity.nameLower && principal !== identity.sidLower) return false
    if (/\(DENY\)/i.test(entry.rights)) return false
    return /\((?:F|GA)\)/i.test(entry.rights)
  })
}

/** True when the parsed ACL carries an inheritable allow ACE for the capability SID. */
export function hasCapabilityAce(entries, sid) {
  if (!Array.isArray(entries) || typeof sid !== 'string') return false
  const wanted = sid.toLowerCase()
  return entries.some((entry) => {
    if (entry.principal.toLowerCase() !== wanted) return false
    if (/\(DENY\)/i.test(entry.rights)) return false
    if (!entry.rights.includes('(OI)') || !entry.rights.includes('(CI)')) return false
    return /\((?:W|M|F|GW|GA)(?:[,)])/i.test(entry.rights)
  })
}

/** Read the ACL of one directory with icacls. */
export async function readDirectoryAcl(path, run = runHostCommand) {
  const result = await run('icacls', [path], { timeoutMs: 10000 })
  return { ok: result.ok, output: result.output, error: result.error }
}

function powershellPath() {
  const root = process.env.SystemRoot ?? process.env.windir ?? 'C:\\Windows'
  const windowsPowerShell = join(root, 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe')
  return existsSync(windowsPowerShell) ? windowsPowerShell : 'pwsh.exe'
}

/**
 * Invoke the bundled PowerShell helper for a batch of directory entries.
 * The request travels through a temporary JSON file to avoid argv limits.
 */
export async function runSandboxAccessHelper(entries, options = {}) {
  const execute = options.run ?? runHostCommand
  if (!Array.isArray(entries) || entries.length === 0) return { ok: true, results: [] }
  let tempDir
  try {
    tempDir = mkdtempSync(join(tmpdir(), 'dsh-git-acl-'))
    const requestFile = join(tempDir, 'request.json')
    writeFileSync(requestFile, JSON.stringify({ entries }), 'utf8')
    const result = await execute(powershellPath(), [
      '-NoLogo', '-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass',
      '-File', HELPER_PATH, '-RequestFile', requestFile,
    ], { timeoutMs: options.timeoutMs ?? 60000, maxBuffer: 16 * 1024 * 1024 })
    if (!result.ok) {
      const detail = String(result.stderr || result.output || result.error?.message || 'helper failed').trim()
      return { ok: false, results: [], error: detail.slice(0, 600) }
    }
    const line = String(result.stdout ?? result.output).trim().split(/\r?\n/).filter((item) => item.trim() !== '').pop()
    try {
      const parsed = JSON.parse(line ?? '')
      return { ok: true, results: Array.isArray(parsed?.results) ? parsed.results : [parsed?.results].filter(Boolean) }
    } catch (error) {
      return { ok: false, results: [], error: `helper returned invalid JSON: ${String(error?.message ?? error)}` }
    }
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

function helperFailure(result) {
  if (result === undefined) return 'helper returned no result'
  if (result.error) return String(result.error)
  if (result.userAccess === 'missing-write-dac') return 'current user lacks WRITE_DAC'
  if (result.userAccess === 'granted-unverified') return 'current user WRITE_OWNER was not verified after the grant'
  if (result.userAccess === 'not-a-directory') return 'path is not a directory'
  return undefined
}

/**
 * Ensure the current user can exercise the sandbox's SetNamedSecurityInfoW
 * grant on `path`: effective WRITE_DAC and WRITE_OWNER. Adds an explicit
 * full-control ACE for the directory itself only when needed.
 */
export async function ensureDirectoryUserAccess(path, options = {}) {
  const run = options.run ?? runHostCommand
  const identity = await resolveUserIdentity(run, options.identity)
  if (identity === undefined) return { ok: false, changed: false, error: 'could not determine the current Windows account' }
  if (options.force !== true) {
    const before = await readDirectoryAcl(path, run)
    if (!before.ok) return { ok: false, changed: false, error: String(before.error?.message ?? 'icacls read failed') }
    if (hasUserFullControl(parseIcaclsAceEntries(path, before.output), identity)) {
      return { ok: true, changed: false, status: 'present' }
    }
  }
  const helper = options.runHelper ?? runSandboxAccessHelper
  const response = await helper([{ path, ensureUserAccess: true }])
  if (!response.ok) return { ok: false, changed: false, error: response.error ?? 'access helper failed' }
  const result = response.results?.[0]
  const failure = helperFailure(result)
  if (failure !== undefined) return { ok: false, changed: false, error: failure }
  if (result?.userAccess !== 'granted') {
    return { ok: true, changed: false, status: 'present' }
  }
  const after = await readDirectoryAcl(path, run)
  if (!after.ok || !hasUserFullControl(parseIcaclsAceEntries(path, after.output), identity)) {
    return { ok: false, changed: true, error: 'user full-control grant could not be verified' }
  }
  return { ok: true, changed: true, status: 'granted' }
}

/**
 * Collect every directory plus every non-object file under the given Git
 * roots. Existing loose objects under `<root>/objects` are immutable and
 * skipped; new objects inherit from their object directory. Reparse points
 * are never entered or modified.
 */
export function collectGitAccessTargets(rootDirs) {
  const roots = []
  const rootKeys = new Set()
  for (const dir of rootDirs ?? []) {
    if (typeof dir !== 'string' || dir === '' || !existsSync(dir)) continue
    const canonical = canonicalPath(dir)
    const key = canonical.toLowerCase()
    if (rootKeys.has(key)) continue
    rootKeys.add(key)
    roots.push(canonical)
  }
  const objectsRoots = roots.map((root) => join(root, 'objects').toLowerCase())
  const underObjects = (value) => {
    const lower = value.toLowerCase()
    return objectsRoots.some((objects) => lower === objects || lower.startsWith(`${objects}\\`))
  }
  const seen = new Set()
  const targets = []
  const add = (targetPath, directory) => {
    const key = targetPath.toLowerCase()
    if (seen.has(key)) return
    seen.add(key)
    targets.push({ path: targetPath, directory })
  }
  const walk = (dir) => {
    add(dir, true)
    let entries
    try {
      entries = readdirSync(dir, { withFileTypes: true })
    } catch {
      return
    }
    entries.sort((left, right) => left.name.localeCompare(right.name, 'en'))
    for (const entry of entries) {
      const full = join(dir, entry.name)
      let stats
      try {
        stats = lstatSync(full)
      } catch {
        continue
      }
      if (stats.isSymbolicLink()) continue
      if (stats.isDirectory()) {
        walk(full)
      } else if (stats.isFile() && !underObjects(full)) {
        add(full, false)
      }
    }
  }
  for (const root of roots) walk(root)
  return targets
}

function grantMarkerPath(capabilitySid, roots) {
  const key = `${String(capabilitySid).toLowerCase()}\u0000${roots.map((root) => root.toLowerCase()).sort().join('\u0000')}`
  const digest = createHash('sha256').update(key, 'utf8').digest('hex')
  return join(tmpdir(), 'dsh-git-operations', 'grants', `${digest}.json`)
}

/**
 * Ensure the external Git directories carry the workspace capability grant
 * the sandbox child needs. On Windows, SetNamedSecurityInfoW does not reach
 * pre-existing descendants (DSH issue #9559), so every existing directory and
 * non-object file is checked/applied explicitly once; a per-user temp marker
 * lets later plugin processes verify the roots with icacls and skip the walk.
 */
export async function ensureExternalGitDirectories(rootDirs, options = {}) {
  const { capabilitySid, cache } = options
  const roots = []
  const rootKeys = new Set()
  for (const dir of rootDirs ?? []) {
    if (typeof dir !== 'string' || dir === '' || !existsSync(dir)) continue
    const canonical = canonicalPath(dir)
    const key = canonical.toLowerCase()
    if (rootKeys.has(key)) continue
    rootKeys.add(key)
    roots.push(canonical)
  }
  if (roots.length === 0) return { ok: true, changed: false, directories: [], entries: 0 }
  const cacheKey = `tree\u0000${String(capabilitySid).toLowerCase()}\u0000${roots.map((root) => root.toLowerCase()).sort().join('\u0000')}`
  if (cache instanceof Map && cache.get(cacheKey) === 'ok') {
    return { ok: true, changed: false, cached: true, directories: roots, entries: 0 }
  }
  const run = options.run ?? runHostCommand
  const identity = await resolveUserIdentity(run, options.identity)
  if (identity === undefined) return { ok: false, changed: false, error: 'could not determine the current Windows account', directories: roots, entries: 0 }
  const marker = options.marker === false ? undefined : (options.markerPath ?? grantMarkerPath(capabilitySid, roots))
  if (marker !== undefined && existsSync(marker)) {
    let rootsReady = true
    for (const root of roots) {
      const read = await readDirectoryAcl(root, run)
      if (!read.ok) {
        rootsReady = false
        break
      }
      const entries = parseIcaclsAceEntries(root, read.output)
      if (!hasUserFullControl(entries, identity) || !hasCapabilityAce(entries, capabilitySid) || !hasLowLabel(read.output)) {
        rootsReady = false
        break
      }
    }
    if (rootsReady) {
      if (cache instanceof Map) cache.set(cacheKey, 'ok')
      return { ok: true, changed: false, status: 'present', directories: roots, entries: 0 }
    }
  }
  const targets = collectGitAccessTargets(roots)
  const entries = targets.map((target) => ({
    path: target.path,
    directory: target.directory,
    ensureUserAccess: false,
    capabilitySid,
    setLowLabel: true,
  }))
  const runHelper = options.runHelper ?? runSandboxAccessHelper
  const response = await runHelper(entries)
  if (!response.ok) return { ok: false, changed: false, error: response.error ?? 'access helper failed', directories: roots, entries: entries.length }
  const failures = (response.results ?? []).filter((result) => result?.error)
  if (failures.length > 0) {
    const detail = failures.slice(0, 3).map((result) => `${result.path}: ${result.error}`).join('; ')
    return {
      ok: false,
      changed: true,
      error: failures.length > 3 ? `${detail} (+${failures.length - 3} more)` : detail,
      directories: roots,
      entries: entries.length,
    }
  }
  const verify = [...roots]
  const childDirectory = targets.find((target) => target.directory
    && !roots.some((root) => target.path.toLowerCase() === root.toLowerCase()))
  if (childDirectory !== undefined) verify.push(childDirectory.path)
  for (const dir of verify) {
    const read = await readDirectoryAcl(dir, run)
    if (!read.ok) return { ok: false, changed: true, error: `icacls verification failed for ${dir}: ${String(read.error?.message ?? '')}`, directories: roots, entries: entries.length }
    const parsed = parseIcaclsAceEntries(dir, read.output)
    if (!hasUserFullControl(parsed, identity)) {
      return { ok: false, changed: true, error: `user full-control grant could not be verified for ${dir}`, directories: roots, entries: entries.length }
    }
    if (!hasCapabilityAce(parsed, capabilitySid)) {
      return { ok: false, changed: true, error: `workspace capability grant could not be verified for ${dir}`, directories: roots, entries: entries.length }
    }
    if (!hasLowLabel(read.output)) {
      return { ok: false, changed: true, error: `Low mandatory label could not be verified for ${dir}`, directories: roots, entries: entries.length }
    }
  }
  if (cache instanceof Map) cache.set(cacheKey, 'ok')
  if (marker !== undefined) {
    try {
      mkdirSync(dirname(marker), { recursive: true })
      writeFileSync(marker, JSON.stringify({ capabilitySid, directories: roots, checkedAt: new Date().toISOString() }), 'utf8')
    } catch {}
  }
  return { ok: true, changed: true, status: 'granted', directories: roots, entries: entries.length }
}

/**
 * Validate a linked-worktree layout starting at `workdir` and return the Git
 * directories outside the workspace root. Mirrors DSH's own linked-worktree
 * checks: `.git` is a pointer file to `<common>/worktrees/<name>`, whose
 * `commondir` and `gitdir` files point back consistently and whose common
 * directory has HEAD, objects, and refs. A plain repository, a subdirectory of
 * one, and a malformed pointer layout return undefined.
 */
export function discoverLinkedWorktreeGitDirs(workdir, workspaceRoot) {
  if (typeof workdir !== 'string' || typeof workspaceRoot !== 'string') return undefined
  if (!existsSync(workdir) || !existsSync(workspaceRoot)) return undefined
  const root = canonicalPath(workdir)
  const ws = canonicalPath(workspaceRoot)
  let current = root
  let found
  while (isInside(ws, current)) {
    const candidate = join(current, '.git')
    if (existsSync(candidate)) {
      found = { checkout: current, gitPath: candidate }
      break
    }
    if (current.toLowerCase() === ws.toLowerCase()) break
    const parent = dirname(current)
    if (parent === current) break
    current = parent
  }
  if (found === undefined) return undefined
  let gitStat
  try {
    gitStat = lstatSync(found.gitPath)
  } catch {
    return undefined
  }
  if (!gitStat.isFile() || gitStat.size > POINTER_MAX_BYTES) return undefined
  let text
  try {
    text = readFileSync(found.gitPath, 'utf8')
  } catch {
    return undefined
  }
  const target = GITDIR_POINTER.exec(text)?.[1]?.trim()
  if (target === undefined || target === '') return undefined
  let administration
  try {
    const resolved = isAbsolute(target) ? resolve(target) : resolve(found.checkout, target)
    if (!statSync(resolved).isDirectory()) return undefined
    administration = realpathSync.native(resolved)
  } catch {
    return undefined
  }
  if (basename(dirname(administration)).toLowerCase() !== 'worktrees') return undefined
  const commonRaw = dirname(dirname(administration))
  let common
  try {
    common = realpathSync.native(commonRaw)
  } catch {
    return undefined
  }
  const readPointer = (name, base) => {
    try {
      const file = join(base, name)
      const stats = lstatSync(file)
      if (!stats.isFile() || stats.size > POINTER_MAX_BYTES) return undefined
      const value = readFileSync(file, 'utf8').trim()
      if (value === '') return undefined
      const targetPath = isAbsolute(value) ? resolve(value) : resolve(base, value)
      return realpathSync.native(targetPath)
    } catch {
      return undefined
    }
  }
  const commonPointer = readPointer('commondir', administration)
  if (commonPointer === undefined || commonPointer.toLowerCase() !== common.toLowerCase()) return undefined
  const back = readPointer('gitdir', administration)
  if (back === undefined) return undefined
  let gitFileCanonical
  try {
    gitFileCanonical = realpathSync.native(join(found.checkout, '.git'))
  } catch {
    return undefined
  }
  if (back.toLowerCase() !== gitFileCanonical.toLowerCase()) return undefined
  const hasFile = (name) => {
    try {
      return lstatSync(join(common, name)).isFile()
    } catch {
      return false
    }
  }
  const hasDir = (name) => {
    try {
      return lstatSync(join(common, name)).isDirectory()
    } catch {
      return false
    }
  }
  if (!hasFile('HEAD') || !hasDir('objects') || !hasDir('refs')) return undefined
  if (isInside(common, found.checkout) || isInside(found.checkout, common)) return undefined
  const externalDirs = [...new Set([administration, common].filter((dir) => !isInside(ws, dir)))]
  if (externalDirs.length === 0) return undefined
  return { checkout: found.checkout, gitDir: administration, commonDir: common, externalDirs }
}

/**
 * Provision the sandbox workspace grant precondition for the workspace root.
 * Returns a note-worthy outcome; failures never throw to the caller.
 */
export async function provisionWorkspaceRootAccess(options = {}) {
  const platform = options.platform ?? process.platform
  if (platform !== 'win32') return { ok: true, changed: false, applicable: false }
  const workspaceRoot = options.workspaceRoot
  if (typeof workspaceRoot !== 'string' || workspaceRoot === '') return { ok: true, changed: false, applicable: false }
  const canonical = canonicalPath(workspaceRoot)
  const cache = options.cache instanceof Map ? options.cache : undefined
  const key = `user\u0000${canonical.toLowerCase()}`
  if (cache?.get(key) === 'ok') return { ok: true, changed: false, applicable: true, cached: true }
  const result = await ensureDirectoryUserAccess(canonical, options)
  if (result.ok && cache !== undefined) cache.set(key, 'ok')
  return { ...result, applicable: true, path: canonical }
}

/** Ensure a linked worktree's external Git directories carry the workspace grant. */
export async function provisionLinkedWorktreeAccess(options = {}) {
  const platform = options.platform ?? process.platform
  if (platform !== 'win32') return { ok: true, changed: false, applicable: false, directories: [] }
  const workspaceRoot = options.workspaceRoot
  const workdir = options.workdir
  if (typeof workspaceRoot !== 'string' || typeof workdir !== 'string') {
    return { ok: true, changed: false, applicable: false, directories: [] }
  }
  const layout = discoverLinkedWorktreeGitDirs(workdir, workspaceRoot)
  if (layout === undefined) return { ok: true, changed: false, applicable: false, directories: [] }
  const capabilitySid = workspaceWriteSid(workspaceRoot)
  const run = options.run ?? runHostCommand
  const cache = options.cache instanceof Map ? options.cache : undefined
  const result = await ensureExternalGitDirectories(layout.externalDirs, {
    ...options,
    capabilitySid,
    cache,
    run,
  })
  return {
    ok: result.ok,
    changed: result.changed,
    applicable: true,
    capabilitySid,
    directories: layout.externalDirs,
    entries: result.entries,
    ...(result.error === undefined ? {} : { error: result.error }),
  }
}
