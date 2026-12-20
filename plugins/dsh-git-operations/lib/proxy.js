/**
 * Proxy discovery and proxy-aware network hint construction.
 *
 * Reads environment variables and (on Windows) WinINet settings lazily; never
 * writes Git configuration.
 */

import { execFile } from 'node:child_process'

const WINDOWS_INTERNET_SETTINGS_KEY = 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Internet Settings'

function normalizeProxyUrl(raw) {
  if (typeof raw !== 'string') return undefined
  const trimmed = raw.trim()
  if (trimmed === '') return undefined
  return /^[a-z][a-z0-9+.-]*:\/\//i.test(trimmed) ? trimmed : `http://${trimmed}`
}

/**
 * Parse the Windows `ProxyServer` registry value into one proxy URL.
 * Per-protocol lists (`http=host:port;https=host:port`) prefer HTTPS.
 */
export function parseWindowsProxyServer(server) {
  if (typeof server !== 'string') return undefined
  const text = server.trim()
  if (text === '') return undefined
  if (text.includes('=')) {
    const entries = new Map()
    for (const part of text.split(';')) {
      const index = part.indexOf('=')
      if (index <= 0) continue
      entries.set(part.slice(0, index).trim().toLowerCase(), part.slice(index + 1).trim())
    }
    const raw = entries.get('https') || entries.get('http')
    return normalizeProxyUrl(raw)
  }
  return normalizeProxyUrl(text)
}

function queryWindowsRegistryValue(name) {
  return new Promise((resolve) => {
    // Proxy discovery is best-effort: a blocked `reg` spawn (sandbox) or a
    // missing executable must read as "no system proxy", never fail the call.
    try {
      execFile('reg', ['query', WINDOWS_INTERNET_SETTINGS_KEY, '/v', name], {
        timeout: 1500,
        windowsHide: true,
        encoding: 'utf8',
      }, (error, stdout) => {
        if (error) {
          resolve(undefined)
          return
        }
        const match = new RegExp(`^\\s*${name}\\s+REG_[A-Z_]+\\s+(.+?)\\s*$`, 'mi').exec(String(stdout ?? ''))
        resolve(match === null ? undefined : match[1].trim())
      })
    } catch {
      resolve(undefined)
    }
  })
}

/**
 * Resolve a proxy URL lazily, in preference order: environment variables, then
 * the Windows per-user WinINet proxy when enabled. Never writes Git config.
 */
export async function detectSystemProxy() {
  for (const key of ['HTTPS_PROXY', 'https_proxy', 'HTTP_PROXY', 'http_proxy', 'ALL_PROXY', 'all_proxy']) {
    const value = process.env[key]
    if (typeof value === 'string' && value.trim() !== '') return value.trim()
  }
  if (process.platform !== 'win32') return undefined
  const enabled = await queryWindowsRegistryValue('ProxyEnable')
  if (enabled === undefined || !/^(?:0x)?1$/i.test(enabled.trim())) return undefined
  return parseWindowsProxyServer(await queryWindowsRegistryValue('ProxyServer'))
}

/** Build a network-failure hint with an accurate proxy URL or a labeled example. */
export function buildNetworkHint(proxy) {
  const normalized = normalizeFallbackProxy(proxy)
  let example = 'http://proxy.example:8080'
  let note = 'http://proxy.example:8080 below is only an example address, not your real proxy; check HTTPS_PROXY/HTTP_PROXY or the system proxy settings and replace it with the real address before retrying'
  if (normalized !== undefined) {
    let credentials = /\/\/[^/@\s]+@/.test(normalized)
    if (!credentials) {
      try {
        const parsed = new URL(normalized.includes('://') ? normalized : `http://${normalized}`)
        credentials = parsed.username !== '' || parsed.password !== ''
      } catch {
        // keep the raw value; URL validation only decides whether to expose it
      }
    }
    if (credentials) {
      note = 'a local proxy was detected, but its address contains credentials and is not shown here; get the full address from the local proxy settings and retry'
    } else {
      example = normalized
      note = 'a usable local proxy was detected; use the address below directly'
    }
  }
  return `[hint: network connection failed (direct connections to the remote may be intermittent). Retry by prepending "-c", "http.proxy=<proxy-url>" to args, for example ["-c", "http.proxy=${example}", "push", "origin", "main"] or ["-c", "http.proxy=${example}", "fetch", "origin"]. ${note}. You can also set HTTPS_PROXY; do not write proxy settings into global git config.]`
}

/** Normalize an optional proxy value; empty or non-string means disabled. */
export function normalizeFallbackProxy(value) {
  if (typeof value !== 'string') return undefined
  const trimmed = value.trim()
  return trimmed === '' ? undefined : trimmed
}

/** True when the caller already passed a per-command HTTP proxy setting. */
export function hasProxyConfig(args) {
  if (!Array.isArray(args)) return false
  return args.some((token) => typeof token === 'string'
    && /^http\.(?:.+\.)?proxy(?:=|$)/i.test(token))
}

/**
 * Build args for a transient-network retry through a configured proxy.
 * An explicit caller proxy is never overridden, and an empty proxy disables
 * the fallback entirely.
 */
export function buildProxyRetryArgs(args, proxy) {
  const normalized = normalizeFallbackProxy(proxy)
  if (!Array.isArray(args) || normalized === undefined || hasProxyConfig(args)) return undefined
  return ['-c', `http.proxy=${normalized}`, ...args]
}
