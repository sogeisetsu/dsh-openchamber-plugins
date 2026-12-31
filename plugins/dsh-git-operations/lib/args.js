/**
 * Git argument grammar and option policy shared across the plugin.
 *
 * Limits, denied option sets, global-option splitting, and remote/path
 * classification used by batch/chain validation, credentials, and compaction.
 */

import { looksLikeRemote } from './urls.js'

export const BATCH_MAX = 8
export const CHAIN_MAX = 8
export const BATCH_LIMIT_MAX = 8

/* Local commands that may appear in a fail-fast chain. Network commands are
 * deliberately absent: credentials are scoped to a single invocation and
 * cannot be attributed to one segment of a chain. `tag` (creation) and `stash`
 * (push/pop/apply) are local writes; their forms are restricted below. */
export const CHAIN_COMMANDS = new Set([
  'add', 'commit', 'switch', 'checkout', 'merge', 'mv', 'rm', 'apply', 'restore',
  'tag', 'stash', 'branch',
])

/** Option values that are pure text or refs, never filesystem paths. */
export const CHAIN_TEXT_OPTIONS = new Set([
  '-m', '--message', '--author', '--date', '--fixup', '--squash', '--trailer', '--cleanup',
])

/**
 * Option values that name a file to read. Unlike text values, these MUST be
 * validated as workspace-contained paths: a `commit -F ..\..\secret.txt`
 * would otherwise read a file outside the workspace into the commit message.
 */
export const CHAIN_FILE_OPTIONS = new Set([
  '-F', '--file', '-t', '--template',
])

/**
 * Global Git options that consume the following token as their value. Shared
 * by `splitGlobalOptions` (to find the subcommand) and by the batch/chain
 * denylists, so the "redirects Git at another repo/config/executable" set has
 * one definition.
 */
export const GLOBAL_VALUE_OPTIONS = [
  '-c', '-C', '--config-env', '--git-dir', '--work-tree', '--namespace',
  '--super-prefix', '--exec-path', '--attr-source', '--shallow-file',
]

/** Options that could run another program, read/write a file, or escape the workspace. */
export const BATCH_DENIED_OPTIONS = new Set([
  ...GLOBAL_VALUE_OPTIONS,
  '--no-index', '--ext-diff', '--external-diff', '--textconv', '--no-textconv',
  '--output', '--paginate', '--contents', '--exclude-from', '--exclude-per-directory',
])

/** Inline (`--opt=value`) forms of the same escape hatches. */
export const BATCH_DENIED_PREFIXES = [
  '--output=', '--git-dir=', '--work-tree=', '--config-env=', '--exec-path=',
  '--namespace=', '--super-prefix=', '--attr-source=', '--shallow-file=',
  '--color=', '--contents=', '--exclude-from=', '--exclude-per-directory=',
]

/** True when any argument is a denied option, in bare or inline form. */
export function hasDeniedOption(args) {
  return args.some((item) => BATCH_DENIED_OPTIONS.has(item)
    || BATCH_DENIED_PREFIXES.some((prefix) => item.startsWith(prefix))
    // `ls-files -X<file>` reads an arbitrary exclude file.
    || item.startsWith('-X'))
}

/** Positional arguments of `git push`: option values (`-o`, `--push-option`) are skipped. */
export function chainPushPositionals(rest) {
  const positional = []
  let afterSeparator = false
  for (let index = 0; index < rest.length; index += 1) {
    const token = rest[index]
    if (!afterSeparator && token === '--') {
      afterSeparator = true
      continue
    }
    if (!afterSeparator && token.startsWith('-')) {
      if (token === '-o' || token === '--push-option') index += 1
      continue
    }
    positional.push(token)
  }
  return positional
}

/** True when a push repository token names a local path rather than a URL/remote name. */
export function isLocalPushTarget(token) {
  const text = String(token ?? '').trim()
  if (text === '' || text.startsWith('-') || text.startsWith('+')) return false
  if (looksLikeRemote(text)) return false
  if (/^[a-zA-Z]:/.test(text)) return true
  if (text.includes(':') && !text.startsWith('.')) return false
  return text.includes('/') || text.includes('\\') || text === '.' || text === '..' || text.startsWith('.')
}

/**
 * Extract the path-like value of an inline option (`--file=…`, `-F…`, `-t…`).
 * Returns undefined when the option carries no filesystem value.
 */
export function inlineOptionPath(arg) {
  const text = String(arg)
  const eq = text.indexOf('=')
  if (eq > 2 && text.startsWith('--')) {
    const value = text.slice(eq + 1)
    if (value === '') return undefined
    // Only options whose value is expected to be a path/ref are validated as
    // paths; `--message=text` and `--author=...` must not be misread.
    if (/^--(file|template|pathspec|directory|work-tree|output|no-index)=/.test(text)) return value
    return looksLikePath(value) ? value : undefined
  }
  const short = /^-[Ft](.+)$/.exec(text)
  if (short !== null) return short[1]
  return undefined
}

export function looksLikePath(value) {
  const text = String(value)
  if (text === '') return false
  if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(text) && !/^[a-zA-Z]:[\\/]/.test(text)) return false
  return text.includes('/') || text.includes('\\') || text === '.' || text === '..'
    || text.startsWith('.') || /^[a-zA-Z]:/.test(text)
}

export const NETWORK_COMMANDS = new Set(['clone', 'fetch', 'pull', 'push', 'ls-remote', 'submodule'])

const VALUE_OPTIONS = new Set(GLOBAL_VALUE_OPTIONS)

/**
 * Split leading global options from a Git invocation. `-c` and `-C` take a
 * value, so the subcommand is not necessarily `args[0]`; a `-c` prefix must
 * not hide the network command from credential resolution.
 */
export function splitGlobalOptions(args) {
  let index = 0
  while (index < args.length) {
    const token = args[index]
    if (token === '') {
      index += 1
      continue
    }
    if (!token.startsWith('-')) break
    index += VALUE_OPTIONS.has(token) ? 2 : 1
  }
  if (index >= args.length) return { command: undefined, rest: [] }
  return { command: args[index], rest: args.slice(index + 1) }
}

/**
 * Positional arguments that look like local filesystem paths, not remotes.
 * Git for Windows runs local/file transports through sh.exe, which cannot
 * start in the sandbox; that failure is unrelated to credentials.
 */
export function localPathTargets(args) {
  if (!Array.isArray(args) || args.length === 0) return []
  const { command, rest } = splitGlobalOptions(args)
  if (command === undefined || !NETWORK_COMMANDS.has(command)) return []
  // push/fetch/pull/ls-remote take [<repository> [<refspec>...]]: only the
  // first positional can name a repository path. Refspecs such as
  // `refs/tags/v1` or `refs/heads/feature` contain slashes but are not local
  // targets. clone and submodule may take paths anywhere in their positionals.
  const values = command === 'clone' || command === 'submodule'
    ? rest
    : [firstNetworkPositional(rest)].filter(value => value !== undefined)
  return values.filter((value) => {
    const text = String(value ?? '').trim()
    if (text === '' || text.startsWith('-') || text.startsWith('+') || looksLikeRemote(text)) return false
    // A refspec such as HEAD:refs/heads/main contains slashes but is not a path.
    if (text.includes(':') && !/^[a-zA-Z]:[\\/]/.test(text)) return false
    return text.includes('\\') || text.includes('/') || /^[a-zA-Z]:/.test(text) || text.startsWith('.')
  })
}

/**
 * Options accepted by fetch / push / pull whose following token is a value,
 * not the remote name. Used to find the first real positional argument
 * without probing Git for option values such as a `--depth 1` number.
 */
const NETWORK_VALUE_OPTIONS = new Set([
  '--repo', '--receive-pack', '--exec', '--upload-pack', '-o', '--push-option',
  '--depth', '--shallow-since', '--shallow-exclude', '--negotiation-tip',
  '--filter', '--server-option', '-j', '--jobs',
])

/** First positional argument, skipping option values and honoring `--`. */
function firstNetworkPositional(rest) {
  if (!Array.isArray(rest)) return undefined
  let skipValue = false
  for (let index = 0; index < rest.length; index += 1) {
    const token = rest[index]
    if (skipValue) {
      skipValue = false
      continue
    }
    if (typeof token !== 'string') continue
    if (token === '--') return rest[index + 1]
    if (token.startsWith('-') && token !== '-') {
      if (NETWORK_VALUE_OPTIONS.has(token)) skipValue = true
      continue
    }
    return token
  }
  return undefined
}

function isNetworkRemoteToken(token) {
  return typeof token === 'string'
    && token !== ''
    && !token.startsWith('-')
    && !token.startsWith('+')
    && token !== 'HEAD'
    && !token.includes(':')
}

/**
 * Return the first positional argument that names a remote for a network
 * command, skipping option values. Refspecs (`HEAD:main`) and `HEAD` are not
 * remote names; an absent result lets the caller fall back to the upstream.
 */
export function firstNetworkRemote(rest) {
  const token = firstNetworkPositional(rest)
  return isNetworkRemoteToken(token) ? token : undefined
}
