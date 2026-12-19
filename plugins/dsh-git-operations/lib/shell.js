/**
 * Shell command construction and Git process environment.
 *
 * Path containment, quoting, PowerShell marker segments, and the command
 * builders for args, read-only batches, and fail-fast chains.
 */

import { BATCH_MAX, CHAIN_MAX } from './args.js'
import { isAbsolute, relative, resolve, sep } from 'node:path'

/** Case-insensitive on Windows, separator-aware containment check. */
export function isInside(root, target) {
  if (typeof root !== 'string' || typeof target !== 'string') return false
  const normalize = (value) => {
    const resolved = resolve(value)
    return process.platform === 'win32' ? resolved.toLowerCase() : resolved
  }
  const from = normalize(root)
  const to = normalize(target)
  const rel = relative(from, to)
  return rel === '' || (!isAbsolute(rel) && rel !== '..' && !rel.startsWith(`..${sep}`))
}

/** Quote one value for a PowerShell single-quoted string. */
export function quotePowerShell(value) {
  return `'${String(value).replace(/'/g, "''")}'`
}

/** Quote one value for a POSIX shell single-quoted string. */
export function quotePosix(value) {
  return `'${String(value).replace(/'/g, `'\\''`)}'`
}

function powerShellGit(args) {
  const quoted = args.map((arg) => quotePowerShell(arg)).join(' ')
  return `& git${quoted === '' ? '' : ` ${quoted}`}`
}

function powerShell7Guard(nonce) {
  return `if ($PSVersionTable.PSVersion.Major -lt 7) { [Console]::Error.WriteLine('${nonce}_UNSUPPORTED'); exit 2 }`
}

function powerShellSegment(args, nonce, index) {
  return `${powerShellGit(args)} 2>&1 | ForEach-Object { `
    + `if ($_ -is [System.Management.Automation.ErrorRecord]) { [Console]::Error.WriteLine('${nonce}_E_${index}_' + $_.ToString()) } `
    + `else { [Console]::Out.WriteLine('${nonce}_O_${index}_' + $_.ToString()) } }`
}

/** Build the shell command that runs Git with the given arguments. */
export function buildCommand(platform, args) {
  if (platform === 'win32') return `${powerShellGit(args)}; exit $LASTEXITCODE`
  const quoted = args.map((arg) => quotePosix(arg)).join(' ')
  return `git${quoted === '' ? '' : ` ${quoted}`}`
}

/**
 * Build one PowerShell command that runs N read-only Git queries with separate
 * stdout/stderr markers. Every argv is single-quoted with quotePowerShell, so
 * shell metacharacters stay literal. Only the final `exit` runs; a per-query
 * exit code is captured into the stdout marker stream instead.
 */
export function buildBatchCommand(platform, queries, nonce, max = BATCH_MAX) {
  if (platform !== 'win32') throw new Error('batch commands require win32')
  if (!Array.isArray(queries) || queries.length === 0 || queries.length > max) {
    throw new Error(`batch requires 1 to ${max} queries`)
  }
  // PowerShell 5.1 delivers native stderr as strings, not ErrorRecord objects,
  // so the two-stream split below would silently misattribute it. Fail closed.
  const parts = [powerShell7Guard(nonce)]
  queries.forEach((args, index) => {
    parts.push(
      `[Console]::Out.WriteLine('${nonce}_S_${index}_O')`,
      `[Console]::Error.WriteLine('${nonce}_S_${index}_E')`,
      powerShellSegment(args, nonce, index),
      `[Console]::Out.WriteLine('${nonce}_X_${index}_' + $LASTEXITCODE)`,
    )
  })
  return `${parts.join('; ')}; exit $LASTEXITCODE`
}

/**
 * Build one PowerShell command that runs a fail-fast chain. A non-zero exit
 * stops the shell immediately, so later segments emit no markers and are
 * reported as not run. The nonce markers keep stdout/stderr attributable.
 */
export function buildChainCommand(platform, chain, nonce, max = CHAIN_MAX) {
  if (platform !== 'win32') throw new Error('chain commands require win32')
  if (!Array.isArray(chain) || chain.length === 0 || chain.length > max) {
    throw new Error(`chain requires 1 to ${max} commands`)
  }
  const parts = [powerShell7Guard(nonce)]
  chain.forEach((args, index) => {
    parts.push(
      `[Console]::Out.WriteLine('${nonce}_S_${index}_O')`,
      `[Console]::Error.WriteLine('${nonce}_S_${index}_E')`,
      powerShellSegment(args, nonce, index),
      `[Console]::Out.WriteLine('${nonce}_X_${index}_' + $LASTEXITCODE)`,
      `if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }`,
    )
  })
  return `${parts.join('; ')}; exit $LASTEXITCODE`
}

/**
 * Build the extra environment for the Git process. On Windows the OpenSSL
 * backend is always selected so the tool behaves the same in every sandbox
 * mode; `extraConfig` is reserved for host-scoped credential headers.
 * `core.quotepath=false` is set on every platform so non-ASCII paths print
 * literally instead of octal-escaped (`\346\226\207…`), which the model
 * cannot copy back into commands.
 */
export function buildGitEnv(platform, extraConfig = []) {
  const entries = [['core.quotepath', 'false'], ...extraConfig]
  if (platform === 'win32') entries.unshift(['http.sslBackend', 'openssl'])
  const env = {
    GIT_TERMINAL_PROMPT: '0',
    GCM_INTERACTIVE: 'never',
    GIT_OPTIONAL_LOCKS: '0',
  }
  env.GIT_CONFIG_COUNT = String(entries.length)
  entries.forEach(([key, value], index) => {
    env[`GIT_CONFIG_KEY_${index}`] = key
    env[`GIT_CONFIG_VALUE_${index}`] = value
  })
  return env
}
