/**
 * Remote URL, credential formatting, and URL cache helpers.
 *
 * Pure helpers shared by credential injection, failure hints, rendering, and
 * compaction. Nothing here performs I/O or reads plugin configuration.
 */

/**
 * Redact userinfo embedded in a remote URL before showing it to the model.
 * Works on the authority as a whole and cuts at its LAST `@`, so passwords
 * containing `@` or `/` cannot leave a tail behind:
 * `https://u:pa@ss@host/x` becomes `https://***@host/x`.
 */
export function redactRemoteUrls(text) {
  return String(text ?? '').replace(
    /\b([a-z][a-z0-9+.-]*:\/\/)([^\s/?#]+)/gi,
    (match, scheme, authority) => {
      const at = authority.lastIndexOf('@')
      if (at <= 0) return match
      return `${scheme}***@${authority.slice(at + 1)}`
    },
  )
}

/** Parse `git credential fill` output without exposing it anywhere else. */
export function parseCredentialFill(stdout) {
  const fields = {}
  for (const line of String(stdout).split(/\r?\n/)) {
    if (line === '') continue
    const index = line.indexOf('=')
    if (index <= 0) continue
    const key = line.slice(0, index)
    if (key === 'username' || key === 'password') fields[key] = line.slice(index + 1)
  }
  if (fields.password === undefined || fields.password === '') return undefined
  return { username: fields.username ?? '', password: fields.password }
}

/** Build a Basic authorization header value for one stored credential. */
export function buildBasicAuthHeader(username, password) {
  return `Basic ${Buffer.from(`${username}:${password}`, 'utf8').toString('base64')}`
}

/** Parse an HTTPS remote URL; SSH and plain-HTTP remotes are out of scope. */
export function parseHttpsUrl(value) {
  try {
    const url = new URL(value)
    return url.protocol === 'https:' && url.host !== '' ? url : undefined
  } catch {
    return undefined
  }
}

/** Recognize an SCP-style or scheme-based remote argument, not a local path. */
export function looksLikeRemote(value) {
  const text = String(value ?? '').trim()
  if (text === '') return false
  if (/^[a-z][a-z0-9+.-]*:\/\//i.test(text)) return true
  const scp = /^([^@\s]+)@([^:\s]+):(.+)$/.exec(text)
  return scp !== null && !scp[2].includes('\\') && !scp[3].startsWith('\\')
}

/** Turn an SSH remote into an HTTPS URL a `git remote set-url` can use. */
export function sshUrlToHttps(value) {
  const text = String(value ?? '').trim()
  if (/^[a-z][a-z0-9+.-]*:\/\//i.test(text)) {
    try {
      const url = new URL(text)
      if (url.protocol === 'ssh:' || url.protocol === 'git:') return `https://${url.host}${url.pathname}`
    } catch {}
    return undefined
  }
  // A Windows drive path (`C:/repo`, `C:\repo`) or a relative path is not a
  // remote; converting it would suggest a bogus `https://C/repo` URL.
  if (/^[a-zA-Z]:[\\/]/.test(text) || /^[\\/]{2}/.test(text) || /^\.{1,2}[\\/]/.test(text)) return undefined
  const scp = /^(?:[^@\s]+@)?([^:\s]+):(.+)$/.exec(text)
  if (scp !== null && !scp[1].includes('\\') && !scp[2].startsWith('\\')
    && !/^[a-zA-Z]$/.test(scp[1])) {
    return `https://${scp[1]}/${scp[2].replace(/^\/+/, '')}`
  }
  return undefined
}

/** Pick the first HTTPS URL from a list of remote URLs. */
export function pickHttpsUrl(urls) {
  for (const value of urls) {
    const parsed = parseHttpsUrl(String(value).trim())
    if (parsed !== undefined) return parsed
  }
  return undefined
}

/** Build the host-scoped Git config entry for one credential. */
export function buildAuthConfig(url, credential) {
  return [[
    `http.${url.protocol}//${url.host}/.extraHeader`,
    `Authorization: ${buildBasicAuthHeader(credential.username, credential.password)}`,
  ]]
}

/**
 * Build the config entries for an injected credential. The helper list is
 * reset because the sandboxed helper cannot run: without this, a rejected
 * header makes Git retry the helper and report the cygwin pipe failure.
 */
export function buildCredentialConfig(url, credential) {
  return [...buildAuthConfig(url, credential), ['credential.helper', '']]
}

/** Build the `git remote get-url` argv for one direction; push honors pushurl. */
export function remoteUrlCommand(workdir, name, direction) {
  const args = ['-C', workdir ?? process.cwd(), 'remote', 'get-url']
  if (direction === 'push') args.push('--push')
  args.push('--all', name)
  return args
}

/** Strip userinfo before a remote URL is retained in the in-memory cache. */
export function sanitizeCachedRemoteUrl(value) {
  const text = String(value ?? '')
  try {
    const parsed = new URL(text)
    if ((parsed.protocol === 'https:' || parsed.protocol === 'http:')
      && (parsed.username !== '' || parsed.password !== '')) {
      parsed.username = ''
      parsed.password = ''
      return parsed.toString()
    }
  } catch {}
  return text
}

/**
 * Small per-instance cache of resolved remote URLs. It stores only URLs with
 * userinfo removed, expires entries after a short TTL, and is discarded with
 * the plugin fiber (unless explicitly cleared earlier).
 */
export function createRemoteUrlCache(options = {}) {
  const ttlMs = Number.isFinite(options.ttlMs) && options.ttlMs > 0 ? options.ttlMs : 60_000
  const maxEntries = Number.isInteger(options.maxEntries) && options.maxEntries > 0 ? options.maxEntries : 64
  const now = typeof options.now === 'function' ? options.now : () => Date.now()
  const entries = new Map()
  return {
    ttlMs,
    get size() {
      return entries.size
    },
    get(key) {
      const entry = entries.get(key)
      if (entry === undefined) return undefined
      if (entry.expiresAt <= now()) {
        entries.delete(key)
        return undefined
      }
      return entry.value
    },
    set(key, value) {
      entries.delete(key)
      if (entries.size >= maxEntries) {
        const oldest = entries.keys().next().value
        if (oldest !== undefined) entries.delete(oldest)
      }
      entries.set(key, { value, expiresAt: now() + ttlMs })
    },
    clear() {
      entries.clear()
    },
  }
}
