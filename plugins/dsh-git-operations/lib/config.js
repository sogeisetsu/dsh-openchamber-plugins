/**
 * Plugin configuration resolution and runtime mode predicates.
 */

import { isAbsolute, resolve } from 'node:path'
import { BATCH_LIMIT_MAX, BATCH_MAX, CHAIN_MAX } from './args.js'

/**
 * Compaction spill policy defaults. Retention is 8 days (192h) so the
 * usage report's default 168h window is covered with a 24h boundary margin;
 * the per-file cap matches the analyzer's 4 MiB read cap, and a compacted
 * result whose original exceeds it is returned raw instead of spilled.
 */
export const COMPACT_SPILL_RETENTION_DEFAULT_HOURS = 192
export const COMPACT_SPILL_RETENTION_MIN_HOURS = 1
export const COMPACT_SPILL_RETENTION_MAX_HOURS = 24 * 30
export const COMPACT_SPILL_MAX_BYTES_DEFAULT = 4 * 1024 * 1024
export const COMPACT_SPILL_MAX_BYTES_FLOOR = 64 * 1024
export const COMPACT_SPILL_TOTAL_BYTES_DEFAULT = 64 * 1024 * 1024
export const COMPACT_SPILL_TOTAL_BYTES_FLOOR = 1024 * 1024
export const COMPACT_SPILL_TOTAL_BYTES_MAX = 1024 * 1024 * 1024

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

/**
 * Resolve the compaction spill policy. Invalid values fall back to defaults;
 * the single-file cap never exceeds the analyzer's 4 MiB readable spill cap,
 * and the total cap is kept at or above the single-file cap.
 */
export function resolveCompactSpillPolicy(config = {}) {
  const clampInt = (value, fallback, min, max) => {
    if (typeof value === 'boolean' || value === undefined || value === null || value === '') return fallback
    const parsed = Number(value)
    if (!Number.isInteger(parsed)) return fallback
    return Math.min(max, Math.max(min, parsed))
  }
  const retentionHours = clampInt(
    config?.compactSpillRetentionHours,
    COMPACT_SPILL_RETENTION_DEFAULT_HOURS,
    COMPACT_SPILL_RETENTION_MIN_HOURS,
    COMPACT_SPILL_RETENTION_MAX_HOURS,
  )
  const maxBytes = clampInt(
    config?.compactSpillMaxBytes,
    COMPACT_SPILL_MAX_BYTES_DEFAULT,
    COMPACT_SPILL_MAX_BYTES_FLOOR,
    COMPACT_SPILL_MAX_BYTES_DEFAULT,
  )
  const totalBytes = Math.max(
    maxBytes,
    clampInt(
      config?.compactSpillTotalBytes,
      COMPACT_SPILL_TOTAL_BYTES_DEFAULT,
      Math.max(maxBytes, COMPACT_SPILL_TOTAL_BYTES_FLOOR),
      COMPACT_SPILL_TOTAL_BYTES_MAX,
    ),
  )
  return {
    retentionHours,
    retentionMs: retentionHours * 60 * 60 * 1000,
    maxBytes,
    totalBytes,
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
