/**
 * Host-side credential lookup and scoped credential configuration.
 *
 * Runs helper Git commands in the Host process (medium integrity), caches
 * userinfo-stripped remote URLs, and turns a Host credential into a
 * host-scoped Basic auth config for one sandboxed Git invocation.
 */

import { execFile } from 'node:child_process'
import { copyFileSync, existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { homedir, tmpdir } from 'node:os'
import { join } from 'node:path'
import {
  buildCredentialConfig,
  looksLikeRemote,
  parseCredentialFill,
  parseHttpsUrl,
  pickHttpsUrl,
  remoteUrlCommand,
  sanitizeCachedRemoteUrl,
} from './urls.js'
import {
  NETWORK_COMMANDS,
  firstNetworkRemote,
  splitGlobalOptions,
} from './args.js'

/** Run a helper Git command in the Host process (medium integrity). */
export function runHostGit(args, options = {}) {
  return new Promise((resolvePromise) => {
    let settled = false
    const settle = (value) => {
      if (settled) return
      settled = true
      resolvePromise(value)
    }
    let child
    try {
      child = execFile('git', args, {
        cwd: options.cwd,
        env: {
          ...process.env,
          ...options.env,
          GIT_TERMINAL_PROMPT: '0',
          GCM_INTERACTIVE: 'never',
        },
        timeout: options.timeoutMs ?? 5000,
        windowsHide: true,
        maxBuffer: options.maxBuffer ?? 64 * 1024,
      }, (error, stdout, stderr) => {
        settle({ error: error ?? undefined, stdout: stdout ?? '', stderr: stderr ?? '' })
      })
    } catch (error) {
      settle({ error, stdout: '', stderr: '' })
      return
    }
    if (options.input !== undefined && child.stdin !== null) {
      child.stdin.on('error', () => {})
      child.stdin.end(options.input)
    }
  })
}

/** Resolve the current branch's upstream remote name without a network call. */
async function defaultRemoteName(workdir) {
  const result = await runHostGit(
    ['-C', workdir ?? process.cwd(), 'rev-parse', '--abbrev-ref', '--symbolic-full-name', '@{u}'],
    { cwd: workdir, timeoutMs: 3000 },
  )
  if (result.error) return undefined
  const upstream = result.stdout.trim()
  const slash = upstream.indexOf('/')
  return slash > 0 ? upstream.slice(0, slash) : undefined
}

/** Resolve the URLs a remote uses for one direction. */
async function remoteUrls(workdir, name, direction, cache) {
  const cacheKey = `${workdir ?? ''}\u0000${name}\u0000${direction}`
  const cached = cache?.get(cacheKey)
  if (cached !== undefined) return [...cached]
  const result = await runHostGit(remoteUrlCommand(workdir, name, direction), { cwd: workdir, timeoutMs: 3000 })
  if (result.error) return []
  const urls = result.stdout.split(/\r?\n/).map((line) => line.trim()).filter((line) => line !== '')
  if (cache !== undefined && urls.length > 0) {
    cache.set(cacheKey, urls.map(sanitizeCachedRemoteUrl))
  }
  return urls
}

/**
 * Find the HTTPS remote a network-facing Git command targets. `sawRemote`
 * records that a remote URL was found but none was HTTPS, so the caller can
 * tell "no remote" apart from "SSH or plain-HTTP remote".
 */
async function resolveHttpsRemote(args, workdir, cache) {
  const none = { url: undefined, sawRemote: false, nonHttpsUrl: undefined, remoteName: undefined }
  if (!Array.isArray(args) || args.length === 0) return none
  const { command, rest } = splitGlobalOptions(args)
  if (command === undefined || !NETWORK_COMMANDS.has(command)) return none
  let directRemote
  for (const arg of rest) {
    const direct = parseHttpsUrl(arg)
    if (direct !== undefined) return { url: direct, sawRemote: false }
    if (directRemote === undefined && looksLikeRemote(arg)) directRemote = arg
  }
  if (command !== 'fetch' && command !== 'pull' && command !== 'push') {
    return { ...none, nonHttpsUrl: directRemote }
  }
  const direction = command === 'push' ? 'push' : 'fetch'
  const candidates = []
  const named = firstNetworkRemote(rest)
  if (named !== undefined) {
    candidates.push(named)
  } else {
    const upstream = await defaultRemoteName(workdir)
    if (upstream !== undefined) candidates.push(upstream)
  }
  let sawRemote = false
  let nonHttpsUrl = directRemote
  let remoteName
  for (const candidate of candidates) {
    const urls = await remoteUrls(workdir, candidate, direction, cache)
    if (urls.length > 0) sawRemote = true
    const resolved = pickHttpsUrl(urls)
    if (resolved !== undefined) return { url: resolved, sawRemote: true }
    if (nonHttpsUrl === undefined && urls.length > 0) {
      nonHttpsUrl = urls[0]
      remoteName = candidate
    }
  }
  return { url: undefined, sawRemote, nonHttpsUrl, remoteName }
}

/**
 * Fill one credential from the Host credential helper, if it has one.
 * Returns `{ ok: true, credential }` on success or `{ ok: false, reason }`
 * otherwise: "helper-failed" (the helper could not run or errored) and
 * "no-credential" (the helper ran but stored nothing) are different
 * diagnoses and must not collapse into one "you have no credential" message.
 */
async function readHostCredential(url) {
  let tempDir
  try {
    // GCM may persist provider settings into the global Git config. Give the
    // Host helper a throwaway copy so probing a host never edits the user's
    // real ~/.gitconfig; the copy is removed after the lookup.
    tempDir = mkdtempSync(join(tmpdir(), 'dsh-git-auth-'))
    const tempGlobal = join(tempDir, 'global.gitconfig')
    const source = join(homedir(), '.gitconfig')
    if (existsSync(source)) copyFileSync(source, tempGlobal)
    else writeFileSync(tempGlobal, '')
    const input = `protocol=https\nhost=${url.host}\n\n`
    const result = await runHostGit(['credential', 'fill'], {
      // Run outside any repository so a repo-local credential helper cannot
      // execute in the Host process with medium integrity.
      cwd: tempDir,
      input,
      timeoutMs: 5000,
      env: { GIT_CONFIG_GLOBAL: tempGlobal },
    })
    if (result.error) return { ok: false, reason: 'helper-failed' }
    const credential = parseCredentialFill(result.stdout)
    if (credential === undefined) return { ok: false, reason: 'no-credential' }
    return { ok: true, credential }
  } catch {
    return { ok: false, reason: 'lookup-error' }
  } finally {
    if (tempDir !== undefined) {
      try {
        rmSync(tempDir, { recursive: true, force: true })
      } catch {}
    }
  }
}

/**
 * Best-effort credential assistance for the Windows low-integrity sandbox:
 * Git cannot start its credential helper there (MSYS2 sh.exe cannot create its
 * signal pipe), so the Host asks the real helper and passes a host-scoped Basic
 * header to this one Git invocation. Never blocks or fails the Git command;
 * `skipped` records why no header was added so the caller can explain a later
 * authentication failure.
 */
export async function credentialConfig(args, workdir, confined, cache) {
  if (process.platform !== 'win32') return { config: [], skipped: 'platform' }
  if (!confined) return { config: [], skipped: 'not-confined' }
  try {
    const resolved = await resolveHttpsRemote(args, workdir, cache)
    if (resolved.url === undefined) {
      const skipped = resolved.sawRemote || resolved.nonHttpsUrl !== undefined ? 'non-https-remote' : 'no-remote'
      return { config: [], skipped, nonHttpsUrl: resolved.nonHttpsUrl, remoteName: resolved.remoteName }
    }
    const lookup = await readHostCredential(resolved.url)
    if (!lookup.ok) {
      const skipped = lookup.reason === 'helper-failed' ? 'helper-failed' : 'no-credential'
      return { config: [], skipped, url: resolved.url }
    }
    return { config: buildCredentialConfig(resolved.url, lookup.credential), url: resolved.url }
  } catch {
    return { config: [], skipped: 'error' }
  }
}
