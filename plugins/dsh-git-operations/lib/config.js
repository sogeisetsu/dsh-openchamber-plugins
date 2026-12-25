/**
 * Plugin configuration resolution and runtime mode predicates.
 */

import { isAbsolute, resolve } from 'node:path'
import { BATCH_LIMIT_MAX, BATCH_MAX, CHAIN_MAX } from './args.js'

/**
 * Resolve configurable batch/chain limits (1..BATCH_LIMIT_MAX; defaults BATCH_MAX / CHAIN_MAX).
 * Invalid values fall back to the default instead of widening the surface.
 */
export function resolveBatchLimits(config = {}) {
  const clamp = (value, fallback) => {
    if (value === undefined || value === null || value === '') return fallback
    const parsed = Number(value)
    if (!Number.isInteger(parsed)) return fallback
    return Math.min(BATCH_LIMIT_MAX, Math.max(1, parsed))
  }
  return {
    batchMax: clamp(config?.batchMax, BATCH_MAX),
    chainMax: clamp(config?.chainMax, CHAIN_MAX),
  }
}

/** Resolve the optional workspace-label repair mode; default is detect-only. */
export function resolveWorkspaceLabelRepair(config = {}) {
  const value = config?.workspaceLabelRepair
  return value === 'auto' || value === 'off' ? value : 'detect'
}

/** Resolve the Windows sandbox access provisioning mode; default is auto. */
export function resolveWorkspaceProvisioning(config = {}) {
  const value = config?.workspaceProvisioning
  return value === 'off' ? 'off' : 'auto'
}

/** Resolve automatic system-proxy discovery; default is enabled. */
export function resolveSystemProxy(config = {}) {
  return config?.systemProxy !== false
}

/** Resolve a model-provided cwd against the session workspace. */
export function resolveWorkdir(cwd, sessionCwd) {
  if (cwd === undefined) return sessionCwd
  if (isAbsolute(cwd)) return resolve(cwd)
  return resolve(sessionCwd ?? process.cwd(), cwd)
}

export function isConfinedMode(mode, platform = process.platform) {
  return platform === 'win32' && mode !== undefined && mode !== 'danger-full-access'
}
