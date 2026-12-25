/**
 * Proxy discovery and proxy-aware network hint construction.
 *
 * Reads environment variables and (on Windows) WinINet settings lazily; never
 * writes Git configuration. A failed (undefined) probe is not cached, so a
 * later retry can still discover a proxy that became available.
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

/**
 * Resolve the proxy used for automatic retries. Configured values win over
 * system discovery (environment variables, then Windows WinINet); an explicit
 * proxy already present in the caller's args is handled by the caller. A
 * successful system discovery is cached, while an empty probe is retried on the
 * next network failure.
 */
export function createNetworkProxyResolver(options = {}) {
  const fallbackProxy = normalizeFallbackProxy(options.fallbackProxy)
  const systemProxyEnabled = options.systemProxyEnabled !== false
  const detect = typeof options.detect === 'function' ? options.detect : detectSystemProxy
  let systemProxy
  return async () => {
    if (fallbackProxy !== undefined) return { proxy: fallbackProxy, source: 'configured' }
    if (!systemProxyEnabled) return undefined
    if (systemProxy === undefined) systemProxy = await detect()
    return systemProxy === undefined ? undefined : { proxy: systemProxy, source: 'system' }
  }
}

/** Human-readable proxy origin used in retry notes and hints. */
export function proxySourceLabel(source) {
  if (source === 'configured') return 'the configured fallback proxy'
  if (source === 'explicit') return 'the explicitly supplied proxy'
  return 'the detected proxy'
}

/** Extract the value of a caller-supplied per-command HTTP proxy, if any. */
export function explicitProxyValue(args) {
  if (!Array.isArray(args)) return undefined
  for (const token of args) {
    if (typeof token !== 'string') continue
    const match = /^http\.(?:.+\.)?proxy=(.+)$/i.exec(token)
    if (match !== null) return match[1]
  }
  return undefined
}

/**
 * Build a network-failure hint. It never asks the caller to prepend a manual
 * proxy prefix; when a proxy is known its URL is shown unless it contains
 * credentials.
 */
export function buildNetworkHint(proxy) {
  const normalized = normalizeFallbackProxy(proxy)
  let detected = ''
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
      detected = ' A local proxy was detected, but its address contains credentials and is not shown here.'
    } else {
      detected = ` A usable proxy was detected at ${normalized}.`
    }
  }
  return '[hint: network connection failed (direct connections to the remote may be intermittent).'
    + detected
    + ' Push uses a usable proxy automatically for its one retry when one is available, so do not prepend a manual "-c http.proxy=..." prefix.'
    + ' To set a proxy explicitly, pass "pushProxy" with a chain trailing push or "-c http.proxy=<real proxy-url>" in args; never write proxy settings into global git config.]'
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
