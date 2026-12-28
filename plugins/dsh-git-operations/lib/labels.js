/**
 * Windows workspace write-label detection and optional repair.
 *
 * Detection and repair share the bundled assets/repair-workspace-labels.mjs
 * engine; only explicit opt-in config enables automatic repair.
 */

import { resolve } from 'node:path'
import { repairWorkspaceLabels } from '../assets/repair-workspace-labels.mjs'
import { runHostGit } from './credentials.js'
import { isSuccessfulResult } from './hints.js'
import { isInside } from './shell.js'

const WORKSPACE_LABEL_FAILURE_PATTERNS = [
  /unable to unlink old .*(?:invalid argument|permission denied|access is denied)/i,
  /unable to (?:create|write) (?:file|directory) .*(?:permission denied|access is denied)/i,
  /could not (?:create|write|open) .*(?:permission denied|access is denied)/i,
]

/* A failed repair is retried at most once per minute, so a workspace that
 * still has a broken label does not pay for a full `git ls-files` walk on
 * every single Git call. Successful repairs stay cached for the lifetime of
 * the plugin instance, matching the previous behaviour. */
const LABEL_REPAIR_NEGATIVE_TTL_MS = 60_000

export const WORKTREE_MUTATING_COMMANDS = new Set([
  'switch', 'checkout', 'merge', 'rebase', 'reset', 'restore', 'revert',
  'cherry-pick', 'pull', 'am', 'apply', 'stash', 'clean', 'mv', 'rm', 'worktree',
])

/** True when a confined Windows Git failure looks like a missing workspace write label. */
export function isWorkspaceLabelFailure(result, context = {}) {
  const { mode, platform = process.platform } = context
  if (platform !== 'win32' || mode !== 'workspace-write') return false
  if (isSuccessfulResult(result)) return false
  const stdout = typeof result?.stdout?.text === 'string' ? result.stdout.text : ''
  const stderr = typeof result?.stderr?.text === 'string' ? result.stderr.text : ''
  const text = `${stdout}\n${stderr}`
  return WORKSPACE_LABEL_FAILURE_PATTERNS.some((pattern) => pattern.test(text))
}

/** Model-facing hint for missing workspace write labels (detect mode or failed auto). */
export function buildWorkspaceLabelHint(context = {}) {
  if (context.auto === true) {
    return '\n[hint: automatic repair of workspace sandbox labels and directory access was attempted, but Git still cannot write or replace files; run the bundled windows-workspace-write-repair skill to check the path and effective WRITE_DAC/WRITE_OWNER rights, or switch to a full-access session temporarily.]'
  }
  return '\n[hint: Git cannot replace an existing file in the workspace: the target file or directory may lack the Low mandatory integrity label required by the Windows sandbox under workspace-write, or the current user may lack effective WRITE_DAC/WRITE_OWNER so the sandbox grant cannot be installed. Run the bundled windows-workspace-write-repair skill to check/repair it, or set workspaceLabelRepair: "auto" in the plugin config and retry ("off" disables this hint).]'
}

async function gitWorktreeTargets(workdir, workspaceRoot, runGit = runHostGit, platform = process.platform) {
  if (platform !== 'win32' || typeof workdir !== 'string' || typeof workspaceRoot !== 'string') return undefined
  const top = await runGit(['-C', workdir, 'rev-parse', '--show-toplevel'], { timeoutMs: 3000 })
  if (top.error) return undefined
  const repoRoot = top.stdout.trim().split(/\r?\n/)[0]
  if (repoRoot === undefined || repoRoot === '' || !isInside(workspaceRoot, repoRoot)) return undefined
  const listing = await runGit(
    ['-C', workdir, 'ls-files', '-z', '--cached', '--others', '--exclude-standard'],
    { timeoutMs: 5000, maxBuffer: 16 * 1024 * 1024 },
  )
  if (listing.error) return undefined
  const targets = []
  for (const entry of listing.stdout.split('\0')) {
    if (entry === '') continue
    const absolute = resolve(repoRoot, entry)
    if (isInside(workspaceRoot, absolute)) targets.push(absolute)
  }
  return { repoRoot, targets: targets.length > 0 ? targets : [repoRoot] }
}

function cachedLabelResult(cache, key) {
  const entry = cache?.get(key)
  if (entry === undefined) return undefined
  if (typeof entry.expiresAt === 'number' && entry.expiresAt <= Date.now()) {
    cache.delete(key)
    return undefined
  }
  return { repaired: 0, failed: entry.failed, missing: 0, cached: true }
}

/**
 * Cache the last resolved repository for a workdir so a hot cache does not
 * need `git rev-parse`/`git ls-files` just to discover the result key.
 */
function workdirCacheKey(workdir, workspaceRoot) {
  return `workdir\u0000${resolve(workspaceRoot).toLowerCase()}\u0000${resolve(workdir).toLowerCase()}`
}

export async function ensureWorkspaceLabels(workdir, workspaceRoot, cache, deps = {}) {
  const runGit = deps.runGit ?? runHostGit
  const repair = deps.repair ?? repairWorkspaceLabels
  const platform = deps.platform ?? process.platform
  const workKey = workdirCacheKey(workdir, workspaceRoot)
  const knownKey = cache?.get(workKey)
  let cached = typeof knownKey === 'string' ? cachedLabelResult(cache, knownKey) : undefined
  if (cached !== undefined) {
    return cached
  }
  const info = await gitWorktreeTargets(workdir, workspaceRoot, runGit, platform)
  if (info === undefined) return undefined
  const key = `${resolve(workspaceRoot).toLowerCase()}\u0000${resolve(info.repoRoot).toLowerCase()}`
  cached = cachedLabelResult(cache, key)
  if (cached !== undefined) {
    cache.set(workKey, key)
    return cached
  }
  const summary = await repair({
    root: workspaceRoot,
    targets: info.targets,
    apply: true,
  })
  const result = { repaired: summary.repaired, failed: summary.failed, missing: summary.missing }
  if (cache !== undefined) {
    cache.set(workKey, key)
    cache.set(key, summary.failed === 0
      ? result
      : { ...result, expiresAt: Date.now() + LABEL_REPAIR_NEGATIVE_TTL_MS })
  }
  return result
}
