/**
 * Adds a `git` model tool that runs Git through the mounted shell executor
 * under the session's file policy. On Windows the tool forces Git's OpenSSL
 * TLS backend because the DSH ACL sandbox lowers child processes to Low
 * integrity, where Windows Schannel cannot acquire user credentials.
 *
 * The plugin uses only Node built-ins and the Cordis services on `ctx`; it
 * deliberately avoids importing `@deepseek-ai/*` so a locally installed
 * bundle resolves without extra package resolution.
 */

import { execFile } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { copyFileSync, existsSync, mkdtempSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { homedir, tmpdir } from 'node:os'
import { isAbsolute, join, relative, resolve, sep } from 'node:path'
import { repairWorkspaceLabels } from './assets/repair-workspace-labels.mjs'

export const name = 'git-tool'
export const inject = ['tools', 'shell', 'workingDirectory', 'systemPrompt']

const TOOL_NAME = 'git'
const PROMPT_SECTION = 'tool:git'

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

/* -------------------------------------------------------------------------- *
 * Read-only batch. Several independent Git queries share ONE shell process on
 * Windows confined sessions, where shell startup (not Git itself) dominates
 * the latency. Each query stays a verbatim argv list: no shell metacharacters
 * are ever interpreted, and no network or mutating command is allowed.
 * -------------------------------------------------------------------------- */

export const BATCH_MAX = 4
export const CHAIN_MAX = 4
export const BATCH_LIMIT_MAX = 8

const BATCH_COMMANDS = new Set([
  'status', 'log', 'diff', 'show', 'branch', 'remote', 'tag', 'stash',
  'rev-list', 'merge-base', 'rev-parse', 'worktree', 'config', 'ls-files',
  'check-ignore', 'for-each-ref', 'ls-tree', 'show-ref', 'symbolic-ref',
  'reflog', 'cat-file', 'describe', 'shortlog', 'name-rev', 'blame',
])

/** `git config` flags that write, edit, or read an arbitrary file/blob. */
const CONFIG_WRITE_FLAGS = new Set([
  '--add', '--unset', '--unset-all', '--replace-all', '--rename-section',
  '--remove-section', '--edit', '-e', '--file', '-f', '--blob',
])

/** `git config` flags that make the invocation a query rather than a write. */
const CONFIG_READ_FLAGS = new Set(['--get', '--get-all', '--get-regexp', '--list', '-l'])

/** Mutating options that must never appear in a read-only batch query. */
const TAG_DENIED_OPTIONS = new Set([
  '-d', '--delete', '-a', '--annotate', '-s', '--sign', '-f', '--force',
  '-m', '--message', '-F', '--file', '--edit',
])

/** Options that turn `git tag` into a listing rather than a mutation. */
const TAG_READ_ANCHORS = new Set([
  '--list', '-l', '--points-at', '--merged', '--no-merged', '--contains',
  '--sort', '--format', '--column', '--refs', '--dereference', '-n',
])

/* Local commands that may appear in a fail-fast chain. Network commands are
 * deliberately absent: credentials are scoped to a single invocation and
 * cannot be attributed to one segment of a chain. `tag` (creation) and `stash`
 * (push/pop/apply) are local writes; their forms are restricted below. */
const CHAIN_COMMANDS = new Set([
  'add', 'commit', 'switch', 'checkout', 'merge', 'mv', 'rm', 'apply', 'restore',
  'tag', 'stash', 'branch',
])

/** Option values that are pure text or refs, never filesystem paths. */
const CHAIN_TEXT_OPTIONS = new Set([
  '-m', '--message', '--author', '--date', '--fixup', '--squash', '--trailer', '--cleanup',
])

/**
 * Option values that name a file to read. Unlike text values, these MUST be
 * validated as workspace-contained paths: a `commit -F ..\..\secret.txt`
 * would otherwise read a file outside the workspace into the commit message.
 */
const CHAIN_FILE_OPTIONS = new Set([
  '-F', '--file', '-t', '--template',
])

/**
 * Global Git options that consume the following token as their value. Shared
 * by `splitGlobalOptions` (to find the subcommand) and by the batch/chain
 * denylists, so the "redirects Git at another repo/config/executable" set has
 * one definition.
 */
const GLOBAL_VALUE_OPTIONS = [
  '-c', '-C', '--config-env', '--git-dir', '--work-tree', '--namespace',
  '--super-prefix', '--exec-path', '--attr-source', '--shallow-file',
]

/** Options that could run another program, read/write a file, or escape the workspace. */
const BATCH_DENIED_OPTIONS = new Set([
  ...GLOBAL_VALUE_OPTIONS,
  '--no-index', '--ext-diff', '--external-diff', '--textconv', '--no-textconv',
  '--output', '--paginate', '--contents', '--exclude-from', '--exclude-per-directory',
])

/** Inline (`--opt=value`) forms of the same escape hatches. */
const BATCH_DENIED_PREFIXES = [
  '--output=', '--git-dir=', '--work-tree=', '--config-env=', '--exec-path=',
  '--namespace=', '--super-prefix=', '--attr-source=', '--shallow-file=',
  '--color=', '--contents=', '--exclude-from=', '--exclude-per-directory=',
]

/** True when any argument is a denied option, in bare or inline form. */
function hasDeniedOption(args) {
  return args.some((item) => BATCH_DENIED_OPTIONS.has(item)
    || BATCH_DENIED_PREFIXES.some((prefix) => item.startsWith(prefix))
    // `ls-files -X<file>` reads an arbitrary exclude file.
    || item.startsWith('-X'))
}

/** Exact, conservative validation for one batched read-only query. */
export function isAllowedBatchQuery(args) {
  if (!Array.isArray(args) || args.length === 0) return false
  if (args.some((item) => typeof item !== 'string' || item.includes('\0'))) return false
  if (args[0].startsWith('-')) return false
  const command = args[0]
  if (!BATCH_COMMANDS.has(command)) return false
  if (hasDeniedOption(args)) return false
  if (command === 'branch') {
    // Read-only listing flags. Positional args are allowed only as a pattern
    // after a listing flag; mutating flags (-D/-d/-m/-M/-c/-C/--set-upstream-to)
    // are not in this set, so they can never pass.
    const BRANCH_READ_FLAGS = new Set([
      '--show-current', '--list', '-l', '-a', '--all', '-r', '--remotes',
      '-v', '-vv', '-avv', '-rvv',
      '--verbose', '--no-color', '--sort', '--format', '--merged', '--no-merged',
      '--contains', '--points-at', '--abbrev',
    ])
    // Commit/object filters take their value as `--flag=<value>` or as the
    // following token. Both forms put `git branch` into listing mode, so bare
    // patterns after them can never be read as a branch to create.
    const BRANCH_FILTER_FLAGS = new Set([
      '--merged', '--no-merged', '--contains', '--points-at',
    ])
    const BRANCH_LIST_PREFIXES = [
      '--list=', '--merged=', '--no-merged=', '--contains=', '--points-at=',
    ]
    let sawList = false
    for (const item of args.slice(1)) {
      if (item.startsWith('-')) {
        const isListPrefix = BRANCH_LIST_PREFIXES.some((prefix) => item.startsWith(prefix))
        if (!BRANCH_READ_FLAGS.has(item)
          && !item.startsWith('--sort=')
          && !item.startsWith('--format=')
          && !isListPrefix) return false
        if (item === '--list' || item === '-l' || isListPrefix
          || BRANCH_FILTER_FLAGS.has(item)) sawList = true
      } else if (!sawList) {
        return false // a bare name would be a mutation target
      }
    }
    return true
  }
  if (command === 'tag') {
    // Plain `git tag` and explicit listing options are read-only; anything
    // that creates/deletes/signs a tag is rejected.
    if (args.slice(1).some((item) => TAG_DENIED_OPTIONS.has(item))) return false
    const rest = args.slice(1)
    if (rest.length === 0 || rest.every((item) => item.startsWith('-'))) return true
    return rest.some((item) => TAG_READ_ANCHORS.has(item)
      || item.startsWith('--sort=')
      || item.startsWith('--format=')
      || item.startsWith('--points-at='))
  }
  if (command === 'check-ignore') {
    // Reports which .gitignore rule matches a path; it never opens the files, so
    // bare path arguments are safe. `--stdin` is rejected because the batch
    // runner supplies no stdin: the query would block instead of failing fast.
    // `--no-index` is already rejected by hasDeniedOption.
    const CHECK_IGNORE_FLAGS = new Set([
      '-q', '--quiet', '-v', '--verbose', '-z', '-n', '--non-matching', '--',
    ])
    const rest = args.slice(1)
    if (rest.includes('--stdin')) return false
    // A path argument is required: without one Git prints usage and exits 128.
    if (!rest.some((item) => !item.startsWith('-'))) return false
    return rest.every((item) => !item.startsWith('-') || CHECK_IGNORE_FLAGS.has(item))
  }
  if (command === 'stash') {
    // `git stash` with no subcommand is a WRITE (push); only list/ls are safe.
    const rest = args.slice(1)
    return rest.length > 0 && (rest[0] === 'list' || rest[0] === 'ls')
      && rest.slice(1).every((item) => item.startsWith('-'))
  }
  if (command === 'worktree') {
    // `git worktree list` only reports; add/remove/move/prune/repair/lock
    // mutate the repository or its worktree metadata.
    const rest = args.slice(1)
    if (rest.length === 0 || rest[0] !== 'list') return false
    const WORKTREE_LIST_FLAGS = new Set([
      '-v', '--verbose', '--porcelain', '-z', '--expire',
    ])
    return rest.slice(1).every((item) => WORKTREE_LIST_FLAGS.has(item)
      || item.startsWith('--expire='))
  }
  if (command === 'config') {
    // A bare `git config key value` writes local config, so every accepted form
    // must carry an explicit read flag; write/edit/file flags are rejected.
    const rest = args.slice(1)
    if (rest.some((item) => CONFIG_WRITE_FLAGS.has(item)
      || item.startsWith('--file=')
      || item.startsWith('--blob='))) return false
    return rest.some((item) => CONFIG_READ_FLAGS.has(item))
  }
  if (command === 'remote') {
    const rest = args.slice(1)
    if (rest.length === 0) return false
    if (rest.every((item) => item === '-v' || item === '--verbose')) return true
    // get-url is read-only; credentials in its output are redacted later.
    return rest[0] === 'get-url' && rest.length <= 3
      && rest.slice(1).every((item) => item === '--push' || !item.startsWith('-'))
  }
  if (command === 'symbolic-ref') {
    // Reading a symbolic ref needs exactly one name. A second positional (or
    // -d/--delete) writes or deletes the ref.
    const rest = args.slice(1)
    const READ_FLAGS = new Set(['-q', '--quiet', '--short', '--recurse', '--no-recurse'])
    let positional = 0
    let afterSeparator = false
    for (const item of rest) {
      if (item === '--') {
        afterSeparator = true
        continue
      }
      if (!afterSeparator && item.startsWith('-')) {
        if (!READ_FLAGS.has(item)) return false
      } else {
        positional += 1
      }
    }
    return positional === 1
  }
  if (command === 'reflog') {
    // `show`/`list`/`exists` and the default display are read-only; the
    // expire/delete/drop subcommands rewrite history metadata.
    const rest = args.slice(1)
    const WRITE_SUBCOMMANDS = new Set(['expire', 'delete', 'drop'])
    const WRITE_OPTIONS = new Set(['--rewrite', '--updateref', '--stale-fix'])
    let firstPositional
    let afterSeparator = false
    for (const item of rest) {
      if (item === '--') {
        afterSeparator = true
        continue
      }
      if (!afterSeparator && item.startsWith('-')) {
        if (WRITE_OPTIONS.has(item) || item === '--expire' || item.startsWith('--expire=')) return false
        continue
      }
      if (firstPositional === undefined) firstPositional = item
    }
    return firstPositional === undefined || !WRITE_SUBCOMMANDS.has(firstPositional)
  }
  if (command === 'cat-file') {
    // Batch modes feed no stdin, and `--filters` can execute configured
    // clean/smudge drivers. Only explicit object reads are allowed.
    const rest = args.slice(1)
    if (rest.some((item) => item.startsWith('--batch')
      || item.startsWith('--filters') || item === '--stdin')) {
      return false
    }
    return rest.some((item) => !item.startsWith('-'))
  }
  if (command === 'shortlog') {
    return !args.slice(1).some((item) => item === '--stdin')
  }
  return true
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
 * Validate one link in a fail-fast chain. Only local write commands are
 * allowed; global options that could escape the workspace or run another
 * program are rejected, as are interactive editors and path arguments that
 * resolve outside the session workspace.
 */
export function isAllowedChainCommand(args, workdir, workspaceRoot) {
  if (!Array.isArray(args) || args.length === 0) return false
  if (args.some((item) => typeof item !== 'string' || item.includes('\0'))) return false
  const command = args[0]
  if (!CHAIN_COMMANDS.has(command)) return false
  // `switch -c/-C <name>` means create/reset a branch, not a global -c config
  // option. Only these two subcommands may use -c/-C.
  const createFlag = command === 'switch'
  const allowed = (item) => !BATCH_DENIED_OPTIONS.has(item)
    || (createFlag && (item === '-c' || item === '-C'))
  if (args.some((item) => !allowed(item)
    || BATCH_DENIED_PREFIXES.some((prefix) => item.startsWith(prefix)))) return false
  if (command === 'commit' && args.some((item) => ['-e', '--edit', '--no-verify'].includes(item))) return false
  if (command === 'apply' && args.some((item) => ['--index', '--3way', '-3'].includes(item))) return false
  if (command === 'tag') {
    // Creating/annotating a tag is a local write; deleting, editing, or signing
    // is not allowed in a chain (signing shells out to pinentry).
    if (args.slice(1).some((item) => ['-d', '--delete', '-e', '--edit', '-s', '--sign'].includes(item))) return false
  }
  if (command === 'stash') {
    // Only push/pop/apply (or bare `git stash`, which is push) may run here;
    // the interactive and destructive subcommands are rejected.
    const rest = args.slice(1)
    if (rest.some((item) => ['-p', '--patch'].includes(item))) return false
    const sub = rest.find((item) => !item.startsWith('-'))
    if (sub !== undefined && !['push', 'pop', 'apply'].includes(sub)) return false
  }
  if (command === 'branch') {
    // Only safe local deletion (`-d`/`--delete`, which refuses unmerged
    // branches) is a chain write. Force `-D`, `--force`, renames and copy move
    // or overwrite branches and stay rejected.
    const rest = args.slice(1)
    if (!rest.some((item) => item === '-d' || item === '--delete')) return false
    if (rest.some((item) => item !== '--' && item.startsWith('-')
      && item !== '-d' && item !== '--delete')) return false
    if (!rest.some((item) => !item.startsWith('-'))) return false
  }
  const root = workspaceRoot ?? workdir ?? process.cwd()
  const validatePath = (value) => {
    const target = isAbsolute(value) ? resolve(value) : resolve(workdir ?? process.cwd(), value)
    return isInside(root, target)
  }
  // Any path-looking argument must stay inside the workspace. Text option
  // values (commit messages) are skipped by their position; file option values
  // (`-F <file>`, `--template <file>`, inline or separate) are ALWAYS paths and
  // are validated as such — a separate-form `commit -F ..\..\x` must not slip
  // through just because it is not an inline value.
  for (let index = 1; index < args.length; index += 1) {
    const item = args[index]
    // `-F -` makes Git read the message from stdin, which a chain never
    // provides; reject the bare dash right after a file option.
    if (item === '-' && CHAIN_FILE_OPTIONS.has(args[index - 1])) return false
    if (!item.startsWith('-')) {
      const previous = args[index - 1]
      if (CHAIN_TEXT_OPTIONS.has(previous)) continue
      if (CHAIN_FILE_OPTIONS.has(previous)) {
        if (!validatePath(item)) return false
        continue
      }
      if (looksLikePath(item) && !validatePath(item)) return false
      continue
    }
    const inline = inlineOptionPath(item)
    if (inline !== undefined && !validatePath(inline)) return false
  }
  return true
}

/**
 * Validate the optional final `push` link of a chain. `push` is the only
 * network command a chain accepts, and only as its last link; it runs as its
 * own sandboxed Git invocation with Host-provided credentials after every
 * local link has succeeded, so credentials never reach the local commands.
 */
/** Positional arguments of `git push`: option values (`-o`, `--push-option`) are skipped. */
function chainPushPositionals(rest) {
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
function isLocalPushTarget(token) {
  const text = String(token ?? '').trim()
  if (text === '' || text.startsWith('-') || text.startsWith('+')) return false
  if (looksLikeRemote(text)) return false
  if (/^[a-zA-Z]:/.test(text)) return true
  if (text.includes(':') && !text.startsWith('.')) return false
  return text.includes('/') || text.includes('\\') || text === '.' || text === '..' || text.startsWith('.')
}

export function isAllowedChainPushCommand(args, workdir, workspaceRoot) {
  if (!Array.isArray(args) || args.length === 0) return false
  if (args.some((item) => typeof item !== 'string' || item.includes('\0'))) return false
  if (args[0] !== 'push') return false
  if (args.some((item) => BATCH_DENIED_OPTIONS.has(item)
    || BATCH_DENIED_PREFIXES.some((prefix) => item.startsWith(prefix))
    || /^--(?:receive-pack|exec|repo)(?:=|$)/.test(item))) return false
  const positionals = chainPushPositionals(args.slice(1))
  if (positionals.length > 0 && /^file:/i.test(positionals[0])) return false
  // The workdir/root pair is supplied by execute(); validateArgs() checks the
  // option surface only because it has no workdir yet.
  if (workdir === undefined && workspaceRoot === undefined) return true
  const root = workspaceRoot ?? workdir ?? process.cwd()
  const validatePath = (value) => {
    // Drive-relative Windows paths (`C:..\x`) depend on the per-drive cwd;
    // reject them instead of resolving to an ambiguous location.
    if (/^[a-zA-Z]:(?![\\/])/.test(value)) return false
    const target = isAbsolute(value) ? resolve(value) : resolve(workdir ?? process.cwd(), value)
    return isInside(root, target)
  }
  if (positionals.length === 0) return true
  const repository = positionals[0]
  return !isLocalPushTarget(repository) || validatePath(repository)
}

/**
 * Extract the path-like value of an inline option (`--file=…`, `-F…`, `-t…`).
 * Returns undefined when the option carries no filesystem value.
 */
function inlineOptionPath(arg) {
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

function looksLikePath(value) {
  const text = String(value)
  if (text === '') return false
  if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(text) && !/^[a-zA-Z]:[\\/]/.test(text)) return false
  return text.includes('/') || text.includes('\\') || text === '.' || text === '..'
    || text.startsWith('.') || /^[a-zA-Z]:/.test(text)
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

function markerRegex(nonce, pattern) {
  return new RegExp(`^${nonce.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}_${pattern}$`)
}

/**
 * Split the two captured streams back into per-query data. Pure: it reads
 * only the shell result and the nonce, and returns plain arrays. Rendering,
 * hints, and redaction belong to the callers.
 */
export function parseSegments(result, count, nonce) {
  const stdout = typeof result.stdout?.text === 'string' ? result.stdout.text : ''
  const stderr = typeof result.stderr?.text === 'string' ? result.stderr.text : ''
  const out = Array.from({ length: count }, () => [])
  const err = Array.from({ length: count }, () => [])
  const codes = Array.from({ length: count }, () => undefined)
  const started = Array.from({ length: count }, () => false)
  let desync = false

  const startO = markerRegex(nonce, 'S_(\\d+)_O')
  const startE = markerRegex(nonce, 'S_(\\d+)_E')
  const dataMark = markerRegex(nonce, '([OE])_(\\d+)_(.*)')
  const exitMark = markerRegex(nonce, 'X_(\\d+)_(-?\\d+)')
  const inRange = (index) => index >= 0 && index < count

  const consume = (line, stream) => {
    let match = (stream === 'o' ? startO : startE).exec(line)
    if (match !== null) {
      const index = Number(match[1])
      if (inRange(index)) started[index] = true
      else desync = true
      return
    }
    match = dataMark.exec(line)
    if (match !== null) {
      const index = Number(match[2])
      if (inRange(index)) (match[1] === 'O' ? out[index] : err[index]).push(match[3])
      else desync = true
      return
    }
    if (stream === 'o') {
      match = exitMark.exec(line)
      if (match !== null) {
        const index = Number(match[1])
        if (inRange(index)) codes[index] = Number(match[2])
        else desync = true
        return
      }
    }
    desync = true
  }

  for (const raw of stdout.split(/\r?\n/)) {
    const line = raw.endsWith('\r') ? raw.slice(0, -1) : raw
    if (line !== '') consume(line, 'o')
  }
  for (const raw of stderr.split(/\r?\n/)) {
    const line = raw.endsWith('\r') ? raw.slice(0, -1) : raw
    if (line !== '') consume(line, 'e')
  }

  const unsupported = stderr.split(/\r?\n/).some((line) => line.trim() === `${nonce}_UNSUPPORTED`)
  const missingExit = codes.some((code, index) => started[index] && code === undefined)
  return {
    out, err, codes, started, desync: desync || missingExit, unsupported,
  }
}

/**
 * Rendering policies for the two forms that share the marker protocol. They
 * differ only in wording and in the trailing footnote, so the parsing core
 * stays shared while each caller's language stays declarative.
 */
const BATCH_MODES = {
  batch: {
    prefix: 'batch',
    notRun: '整批超时、取消或沙箱拒绝',
    footnote: () => undefined,
  },
  chain: {
    prefix: 'chain',
    notRun: '前一条命令失败，fail-fast 已停止，本条未执行',
    footnote: (failedCount) => (failedCount > 0
      ? '[chain: 失败点之前的命令已生效；Git 不提供事务回滚。暂存区/工作区状态需自行检查。]'
      : undefined),
  },
}

/**
 * Turn one shell result back into per-command text for `queries` or `chain`.
 * The caller is responsible for redacting the final string before returning
 * it to the model; this function renders unfiltered text.
 */
function renderBatchBlocks(result, queries, nonce, options = {}) {
  const {
    mode, platform = process.platform, kind = 'batch', compact = false,
    startIndex = 0, total = queries.length,
  } = options
  const flavor = BATCH_MODES[kind] ?? BATCH_MODES.batch
  const { prefix } = flavor
  const segments = parseSegments(result, queries.length, nonce)
  const { out, err, codes, started } = segments

  if (segments.unsupported) return { unsupported: true }

  const base = renderGitResult(result)
  if (segments.desync) return { desync: true, base }

  const failed = []
  let notRunCount = 0
  const blocks = []
  queries.forEach((args, index) => {
    const label = `[${startIndex + index + 1}/${total}] git ${args.join(' ')}`
    if (!started[index]) {
      notRunCount += 1
      blocks.push(`${label}\n[not run: ${flavor.notRun}]`)
      return
    }
    const output = {
      stdout: { text: out[index].join('\n') },
      stderr: { text: err[index].join('\n') },
      exitCode: codes[index],
    }
    const renderOutput = compact && result.stdout?.truncated !== true && result.stderr?.truncated !== true
      ? compactResultForCommand(args, output)
      : output
    const rendered = renderGitResult(renderOutput)
    const hints = buildFailureHints({ ...output, sandbox: result.sandbox, timedOut: result.timedOut }, {
      mode, platform, command: args[0], retried: false, credentialHintAdded: false,
    })
    if (output.exitCode !== 0) failed.push(index)
    blocks.push(`${label} (exit ${output.exitCode})\n${rendered}${hints}`)
  })

  const notes = []
  if (result.timedOut) notes.push(`[${prefix}: timed out after ${result.timeoutMs}ms; 未执行的段已标 not run]`)
  if (result.aborted) notes.push(`[${prefix}: aborted; 未执行的段已标 not run]`)
  if (result.sandbox?.denied) notes.push(`[${prefix}: 沙箱拒绝文件访问]`)
  if (result.sandbox?.runnerFailed) notes.push(`[${prefix}: sandbox runner failed]`)
  if (result.stdout?.truncated || result.stderr?.truncated) {
    const spills = [result.stdout?.spillPath, result.stderr?.spillPath].filter((value) => typeof value === 'string')
    notes.push(`[${prefix}: output truncated${spills.length > 0 ? `; 完整输出: ${spills.join(', ')}` : ''}; spill 可能覆盖多段]`)
  }
  return { prefix, flavor, blocks, failed, notRunCount, notes }
}

export function parseBatchResult(result, queries, nonce, options = {}) {
  const { kind = 'batch' } = options
  const flavor = BATCH_MODES[kind] ?? BATCH_MODES.batch
  const parts = renderBatchBlocks(result, queries, nonce, options)
  if (parts.unsupported) return `[${flavor.prefix}: requires PowerShell 7; use args]`
  if (parts.desync) return `${parts.base}\n[${flavor.prefix}: parse desync]`
  const notes = [...parts.notes]
  const footnote = flavor.footnote(parts.failed.length)
  if (footnote !== undefined) notes.push(footnote)
  const counts = `${queries.length} commands, ${parts.failed.length} failed`
    + (parts.notRunCount > 0 ? `, ${parts.notRunCount} not run` : '')
  return `${parts.blocks.join('\n')}\n[${parts.prefix}: ${counts}]`
    + (notes.length > 0 ? `\n${notes.join('\n')}` : '')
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

const NETWORK_COMMANDS = new Set(['clone', 'fetch', 'pull', 'push', 'ls-remote', 'submodule'])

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

/**
 * Positional arguments that look like local filesystem paths, not remotes.
 * Git for Windows runs local/file transports through sh.exe, which cannot
 * start in the sandbox; that failure is unrelated to credentials.
 */
export function localPathTargets(args) {
  if (!Array.isArray(args) || args.length === 0) return []
  const { command, rest } = splitGlobalOptions(args)
  if (command === undefined || !NETWORK_COMMANDS.has(command)) return []
  return rest.filter((value) => {
    const text = String(value ?? '').trim()
    if (text === '' || text.startsWith('-') || text.startsWith('+') || looksLikeRemote(text)) return false
    // A refspec such as HEAD:refs/heads/main contains slashes but is not a path.
    if (text.includes(':') && !/^[a-zA-Z]:[\\/]/.test(text)) return false
    return text.includes('\\') || text.includes('/') || /^[a-zA-Z]:/.test(text) || text.startsWith('.')
  })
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

/** Run a helper Git command in the Host process (medium integrity). */
function runHostGit(args, options = {}) {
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

/** Build the `git remote get-url` argv for one direction; push honors pushurl. */
export function remoteUrlCommand(workdir, name, direction) {
  const args = ['-C', workdir ?? process.cwd(), 'remote', 'get-url']
  if (direction === 'push') args.push('--push')
  args.push('--all', name)
  return args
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
  if (!Array.isArray(rest)) return undefined
  let skipValue = false
  for (let index = 0; index < rest.length; index += 1) {
    const token = rest[index]
    if (skipValue) {
      skipValue = false
      continue
    }
    if (typeof token !== 'string') continue
    if (token === '--') {
      const next = rest[index + 1]
      return isNetworkRemoteToken(next) ? next : undefined
    }
    if (token.startsWith('-') && token !== '-') {
      if (NETWORK_VALUE_OPTIONS.has(token)) skipValue = true
      continue
    }
    return isNetworkRemoteToken(token) ? token : undefined
  }
  return undefined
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
async function credentialConfig(args, workdir, confined, cache) {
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


/**
 * Resolve configurable batch/chain limits (1..BATCH_LIMIT_MAX, default 4).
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

const WORKSPACE_LABEL_FAILURE_PATTERNS = [
  /unable to unlink old .*(?:invalid argument|permission denied|access is denied)/i,
  /unable to (?:create|write) (?:file|directory) .*(?:permission denied|access is denied)/i,
  /could not (?:create|write|open) .*(?:permission denied|access is denied)/i,
]

const WORKTREE_MUTATING_COMMANDS = new Set([
  'switch', 'checkout', 'merge', 'rebase', 'reset', 'restore', 'revert',
  'cherry-pick', 'pull', 'am', 'apply', 'stash', 'clean', 'mv', 'rm', 'worktree',
])

/** True when a confined Windows Git failure looks like a missing workspace write label. */
export function isWorkspaceLabelFailure(result, context = {}) {
  const { mode, platform = process.platform } = context
  if (platform !== 'win32' || mode !== 'workspace-write') return false
  const stdout = typeof result?.stdout?.text === 'string' ? result.stdout.text : ''
  const stderr = typeof result?.stderr?.text === 'string' ? result.stderr.text : ''
  const text = `${stdout}\n${stderr}`
  return WORKSPACE_LABEL_FAILURE_PATTERNS.some((pattern) => pattern.test(text))
}

/** Model-facing hint for missing workspace write labels (detect mode or failed auto). */
export function buildWorkspaceLabelHint(context = {}) {
  if (context.auto === true) {
    return '\n[hint: 已尝试自动修复工作区文件沙箱标签，但 Git 仍无法写入/替换文件；请运行随包的 windows-workspace-write-repair 技能检查具体路径，或临时切到完全权限会话。]'
  }
  return '\n[hint: Git 无法替换工作区里的已有文件：目标文件或目录可能缺少 Windows 沙箱在 workspace-write 下需要的低完整性标签。可运行随包的 windows-workspace-write-repair 技能按引导修复，或在插件配置里设置 workspaceLabelRepair: "auto" 后重试（设为 "off" 可关闭此提示）。]'
}

async function gitWorktreeTargets(workdir, workspaceRoot) {
  if (process.platform !== 'win32' || typeof workdir !== 'string' || typeof workspaceRoot !== 'string') return undefined
  const top = await runHostGit(['-C', workdir, 'rev-parse', '--show-toplevel'], { timeoutMs: 3000 })
  if (top.error) return undefined
  const repoRoot = top.stdout.trim().split(/\r?\n/)[0]
  if (repoRoot === undefined || repoRoot === '' || !isInside(workspaceRoot, repoRoot)) return undefined
  const listing = await runHostGit(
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

async function ensureWorkspaceLabels(workdir, workspaceRoot, cache) {
  const info = await gitWorktreeTargets(workdir, workspaceRoot)
  if (info === undefined) return undefined
  const key = `${resolve(workspaceRoot).toLowerCase()}\u0000${resolve(info.repoRoot).toLowerCase()}`
  const cached = cache.get(key)
  if (cached !== undefined) return { repaired: 0, failed: cached.failed, missing: 0, cached: true }
  const summary = await repairWorkspaceLabels({
    root: workspaceRoot,
    targets: info.targets,
    apply: true,
  })
  const result = { repaired: summary.repaired, failed: summary.failed, missing: summary.missing }
  if (summary.failed === 0) cache.set(key, result)
  return result
}

/** Validate the raw model arguments before any work starts. */
export function validateArgs(value, limits = {}) {
  const { batchMax, chainMax } = resolveBatchLimits(limits)
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new Error('invalid arguments: expected an object')
  }
  const hasArgs = value.args !== undefined
  const hasQueries = value.queries !== undefined
  const hasChain = value.chain !== undefined
  if ([hasArgs, hasQueries, hasChain].filter(Boolean).length !== 1) {
    throw new Error('invalid arguments: provide exactly one of args, queries, or chain')
  }
  if (hasArgs) {
    if (!Array.isArray(value.args) || !value.args.every((item) => typeof item === 'string')) {
      throw new Error('invalid arguments: args must be an array of strings')
    }
    if (value.args.some((item) => item.includes('\0'))) {
      throw new Error('invalid arguments: args must not contain NUL bytes')
    }
  } else if (hasQueries) {
    if (!Array.isArray(value.queries) || value.queries.length < 1 || value.queries.length > batchMax) {
      throw new Error(`invalid arguments: queries must be an array of 1 to ${batchMax} arrays`)
    }
    for (const query of value.queries) {
      if (!Array.isArray(query) || query.length === 0 || !query.every((item) => typeof item === 'string')) {
        throw new Error('invalid arguments: each query must be a non-empty array of strings')
      }
      if (query.some((item) => item.includes('\0'))) {
        throw new Error('invalid arguments: args must not contain NUL bytes')
      }
      if (!isAllowedBatchQuery(query)) {
        throw new Error(`invalid arguments: query is not an allowed read-only Git command: ${query.join(' ')}`)
      }
    }
    if (process.platform !== 'win32') {
      throw new Error('invalid arguments: queries are only supported on Windows')
    }
  } else {
    if (!Array.isArray(value.chain) || value.chain.length < 1 || value.chain.length > chainMax) {
      throw new Error(`invalid arguments: chain must be an array of 1 to ${chainMax} arrays`)
    }
    value.chain.forEach((link, index) => {
      if (!Array.isArray(link) || link.length === 0 || !link.every((item) => typeof item === 'string')) {
        throw new Error('invalid arguments: each chain link must be a non-empty array of strings')
      }
      if (link.some((item) => item.includes('\0'))) {
        throw new Error('invalid arguments: args must not contain NUL bytes')
      }
      if (link[0] === 'push') {
        if (index !== value.chain.length - 1 || value.chain.length === 1) {
          throw new Error(`invalid arguments: only a final push may end a chain after a local write command: ${link.join(' ')}`)
        }
        if (!isAllowedChainPushCommand(link)) {
          throw new Error(`invalid arguments: chain push command is not allowed: ${link.join(' ')}`)
        }
        return
      }
      if (!CHAIN_COMMANDS.has(link[0])) {
        throw new Error(`invalid arguments: chain command is not a local write command: ${link.join(' ')}`)
      }
    })
    if (process.platform !== 'win32') {
      throw new Error('invalid arguments: chain is only supported on Windows')
    }
  }
  if (value.cwd !== undefined && typeof value.cwd !== 'string') {
    throw new Error('invalid arguments: cwd must be a string')
  }
  if (value.stdin !== undefined) {
    if (hasQueries || hasChain || typeof value.stdin !== 'string') {
      throw new Error('invalid arguments: stdin must be a string and is not allowed with queries or chain')
    }
  }
  if (value.timeoutMs !== undefined
    && (typeof value.timeoutMs !== 'number' || !Number.isFinite(value.timeoutMs) || value.timeoutMs <= 0)) {
    throw new Error('invalid arguments: timeoutMs must be a positive number')
  }
  if (value.compact !== undefined && typeof value.compact !== 'boolean') {
    throw new Error('invalid arguments: compact must be a boolean')
  }
}

/** Resolve a model-provided cwd against the session workspace. */
export function resolveWorkdir(cwd, sessionCwd) {
  if (cwd === undefined) return sessionCwd
  if (isAbsolute(cwd)) return resolve(cwd)
  return resolve(sessionCwd ?? process.cwd(), cwd)
}

/** Signatures of Git falling back to a credential helper it cannot run. */
const HELPER_FAILURE = /could not read Username for '([^']+)'|couldn't create signal pipe/i

/** Format the push-URL advice shared by credential and failure hints. */
function pushUrlAdvice(assist) {
  const https = sshUrlToHttps(assist.nonHttpsUrl)
  const name = assist.remoteName ?? 'origin'
  return https !== undefined
    ? `git remote set-url --push ${name} ${https}`
    : 'git remote set-url --push origin <https-url>'
}

/**
 * Explain a helper failure instead of leaving "could not read Username" alone.
 * That message reads like "you are not signed in", but inside the Windows
 * sandbox the helper never ran: MSYS2 sh.exe cannot create its signal pipe.
 * Only append the hint when the Host really had no credential to inject.
 */
export function buildCredentialHint(text, assist, mode, context = {}) {
  if (mode === undefined || mode === 'danger-full-access' || assist === undefined) return text
  const match = HELPER_FAILURE.exec(text)
  if (match === null) return text
  // A local path makes Git for Windows use sh.exe for its transport too, so
  // this signature does not mean the credential helper was the problem.
  if (context.localPath === true) return text
  const target = assist.url !== undefined
    ? `${assist.url.protocol}//${assist.url.host}`
    : (match[1] ?? 'the HTTPS remote')
  const cause = 'Git\'s credential helper cannot run inside the Windows file sandbox (sh.exe cannot create its signal pipe)'
  if (assist.skipped === undefined) {
    return `${text}\n[hint: a stored credential for ${target} was injected into this Git call but the server did not accept it; `
      + 'refresh it under full access (run an authenticated Git operation in a danger-full-access session), '
      + 'or use an SSH remote. The sandboxed credential helper cannot run, so Git could not ask for another one.]'
  }
  if (assist.skipped === 'no-credential') {
    return `${text}\n[hint: ${cause}, and the Host has no saved credential for ${target}. `
      + 'Save it once with full access (run an authenticated Git operation in a danger-full-access session) '
      + 'or use an SSH remote; local Git commands are unaffected.]'
  }
  if (assist.skipped === 'helper-failed') {
    return `${text}\n[hint: ${cause}, and the Host credential lookup for ${target} failed `
      + '(the stored helper exited with an error, so this is not proof that no credential is saved). '
      + 'Check the helper in a full-access session, then retry; an SSH remote bypasses this path.]'
  }
  if (assist.skipped === 'non-https-remote') {
    return `${text}\n[hint: ${cause}. This command's remote is not HTTPS, so the credential path does not apply; `
      + `SSH remotes rely on your SSH agent or key. To let the Host inject a credential, switch the push URL: ${pushUrlAdvice(assist)}.]`
  }
  if (assist.skipped === 'no-remote') {
    return `${text}\n[hint: ${cause}, and the credential lookup could not resolve an HTTPS remote for this command. `
      + 'Pass an HTTPS remote name or URL explicitly, for example ["push","origin","HEAD:main"].]'
  }
  return text
}

/** A 403 means the Host credential worked; the account simply lacks rights. */
const NO_PERMISSION = /\b403\b|\bAccess forbidden\b/i

/** Authentication errors that are not "no permission" and not path denials. */
const AUTH_FAILURE = /\b401\b|\bAuthentication failed\b|could not read Username|terminal prompts disabled|Permission denied \(publickey\)|\bpublickey\b/i

/** sh.exe failing during local/file transport, not during credential lookup. */
const LOCAL_TRANSPORT_FAILURE = /couldn't create signal pipe|fatal: Could not read from remote repository/i

/** A concrete `<path>: Permission denied` line, excluding SSH key denials. */
const PATH_PERMISSION_DENIED = /(?:^|\r?\n)([^\r\n]*:\s*Permission denied\b[^\r\n]*)/i

/** Transient connection failures seen with the flaky direct route to GitHub. */
const TRANSIENT_NETWORK = [
  /Could not connect to server/i,
  /RPC failed;\s*curl\s*28\b/i,
  /\bcurl\s+28\b/i,
  /Connection was reset/i,
  /Failed to connect[^\r\n]*\bport\s+443\b/i,
]

/** Return the concrete denial line, or undefined for an SSH publickey denial. */
export function sandboxDeniedPath(text) {
  const match = PATH_PERMISSION_DENIED.exec(String(text ?? ''))
  if (match === null) return undefined
  const line = match[1].trim()
  if (/\bpublickey\b|\bpassword\b|keyboard-interactive/i.test(line)) return undefined
  return line
}

export function isTransientNetworkFailure(text) {
  const value = String(text ?? '')
  return TRANSIENT_NETWORK.some((pattern) => pattern.test(value))
}

export function buildNoPermissionHint(text) {
  const value = String(text ?? '')
  if (!NO_PERMISSION.test(value)) return undefined
  const who = /\bdenied to\s+([^\s.!]+)/i.exec(value)
  const user = who === null ? '该账号' : who[1]
  return `[hint: 服务器返回 403（denied to ${user}）：认证已成功，仅是该账号对目标仓库/操作没有权限；请申请权限或改用有权限的账号，这不是登录失效。]`
}

export function buildSandboxPathHint(text, denied = false) {
  const line = sandboxDeniedPath(text)
  if (line === undefined && !denied) return undefined
  const evidence = line !== undefined ? `（${line}）` : ''
  return `[hint: 目标路径对沙箱不可写${evidence}。这不是「仓库必须在工作区内」的问题：路径可能就在工作区内，但沙箱把子进程降到 Low 完整性，已存在的子目录若带较高完整性标签就无法写入（DSH 上游缺陷 #9559/#9903/#11154/#8421/#8383/#10463）。处置：1) 把本会话切到 danger-full-access 后重试；2) 由 DSH 核心按上游缺陷修复该路径的完整性与 DACL；本插件只检测并说明，不会改文件权限。]`
}

export function buildLocalTransportHint(localPaths = []) {
  const target = Array.isArray(localPaths) && localPaths.length > 0 ? localPaths[0] : '本地路径'
  return `[hint: ${target} 是本地路径，不是 HTTPS 远端；Git for Windows 的本地/file 传输会通过 sh.exe 启动上传/接收子进程，而沙箱不允许 sh.exe 创建 signal pipe，因此传输失败。这与凭据无关，也不表示需要重新登录。请改用 HTTPS 远端，例如 ["ls-remote","https://github.com/owner/repo.git"]；必须用本地路径时请在 danger-full-access 会话执行。]`
}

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
  let note = '下面 http://proxy.example:8080 只是示例地址（不是你的真实代理）；请先查看环境变量 HTTPS_PROXY/HTTP_PROXY 或系统代理设置，换成准确地址后再试'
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
      note = '已检测到本机代理，但地址包含凭据，这里不显示完整地址；请从本机代理设置取得完整地址后再试'
    } else {
      example = normalized
      note = '已检测到本机可用代理，可直接使用下面的地址'
    }
  }
  return `[hint: 网络连接失败（直连远端时可能时通时断）。可在 args 前面加 "-c", "http.proxy=<你的代理地址>" 再试一次，例如 ["-c", "http.proxy=${example}", "push", "origin", "main"] 或 ["-c", "http.proxy=${example}", "fetch", "origin"]；${note}；也可设置 HTTPS_PROXY 环境变量；不要把代理配置写进全局 git config。]`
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

/** Git can exit 0 after pushing even when the local remote-tracking ref fails. */
export function isPartialPushFailure(result) {
  if (result === null || typeof result !== 'object' || result.exitCode !== 0) return false
  const stderr = typeof result.stderr?.text === 'string' ? result.stderr.text : ''
  return /update_ref failed|cannot lock ref/i.test(stderr)
}

export function isConfinedMode(mode, platform = process.platform) {
  return platform === 'win32' && mode !== undefined && mode !== 'danger-full-access'
}

/* -------------------------------------------------------------------------- *
 * Direct argv execution (Windows fast path for single `args` commands).
 *
 * A Git invocation does not need a shell interpreter. Running the resolved
 * `git` argv straight through the sandboxed subprocess seam skips the fresh
 * PowerShell process every `args` call otherwise pays, while keeping the same
 * workspace sandbox, per-call credential environment, output caps, timeout,
 * cancellation, and shell fallback when those optional services are absent.
 * -------------------------------------------------------------------------- */

export const DIRECT_GRACE_MS = 3000
export const DIRECT_SPILL_MAX_BYTES = 64 * 1024 * 1024

/** Read an optional Cordis service without failing when it is not mounted. */
function optionalService(ctx, name) {
  try {
    return typeof ctx.get === 'function' ? ctx.get(name) : undefined
  } catch {
    return undefined
  }
}

/** True when a failed run matches the active sandbox backend's denial dialect. */
export function matchesSandboxDenial(exitCode, stderr, signatures) {
  if (exitCode === null || exitCode === 0 || !Array.isArray(signatures)) return false
  const lowered = String(stderr ?? '').toLowerCase()
  return signatures.some((signature) => typeof signature === 'string'
    && signature.trim() !== ''
    && lowered.includes(signature.toLowerCase()))
}

/**
 * Classify a failed run against structured sandbox runner-failure rules.
 * Mirrors the shell sandbox classifier: a fatal line wins over a denial, and
 * informational lines are excluded before signature matching.
 */
export function classifySandboxRunnerFailure(exitCode, stderr, rules) {
  if (exitCode === null || exitCode === 0 || !Array.isArray(rules)) return undefined
  const lines = String(stderr ?? '').split(/\r?\n/)
  for (const rule of rules) {
    if (rule === null || typeof rule !== 'object') continue
    if (Array.isArray(rule.allowedExitCodes) && !rule.allowedExitCodes.includes(exitCode)) continue
    const informational = new Set((rule.informationalLines ?? []).map((line) => String(line).toLowerCase()))
    const fatal = (rule.fatalSignatures ?? [])
      .filter((signature) => typeof signature === 'string' && signature.trim().length > 0)
      .map((signature) => signature.toLowerCase())
    for (const line of lines) {
      const lowered = line.toLowerCase()
      if (informational.has(lowered)) continue
      if (fatal.some((signature) => lowered.includes(signature))) return { detail: line }
    }
  }
  return undefined
}

function readDirectOutput(reader) {
  if (reader === undefined || typeof reader.readFrom !== 'function') {
    return { text: '', truncated: false }
  }
  const read = reader.readFrom(0)
  return {
    text: typeof read.text === 'string' ? read.text : '',
    truncated: read.lossy === true,
    ...(typeof read.spillPath === 'string' ? { spillPath: read.spillPath } : {}),
  }
}

function directRuntimeFor(ctx, mode) {
  if (process.platform !== 'win32') return undefined
  const subprocess = optionalService(ctx, 'subprocess')
  if (subprocess === undefined || typeof subprocess.spawn !== 'function'
    || typeof subprocess.resolveExecutable !== 'function') return undefined
  if (mode === 'danger-full-access') return { subprocess, sandbox: undefined }
  const sandbox = optionalService(ctx, 'sandbox')
  if (sandbox === undefined || typeof sandbox.confine !== 'function') return undefined
  return { subprocess, sandbox }
}

function createDirectDeadline(signal, timeoutMs) {
  const controller = new AbortController()
  let timedOut = false
  let outerAborted = false
  let timer
  const abortFromOuter = () => {
    outerAborted = true
    if (!controller.signal.aborted) controller.abort(signal.reason ?? new Error('aborted'))
  }
  if (signal !== undefined) {
    if (signal.aborted) abortFromOuter()
    else signal.addEventListener('abort', abortFromOuter, { once: true })
  }
  if (!controller.signal.aborted && timeoutMs > 0) {
    timer = setTimeout(() => {
      timedOut = true
      if (!controller.signal.aborted) controller.abort(new Error('timeout'))
    }, timeoutMs)
  }
  return {
    signal: controller.signal,
    timedOut: () => timedOut,
    outerAborted: () => outerAborted,
    dispose() {
      if (timer !== undefined) clearTimeout(timer)
      if (signal !== undefined) signal.removeEventListener('abort', abortFromOuter)
    },
  }
}

function directSandboxFacts(mode, confined, exitCode, stderrText) {
  if (mode === 'danger-full-access' || confined === undefined) {
    return { sandbox: { mode, denied: false }, runnerFailure: undefined }
  }
  const runnerFailure = classifySandboxRunnerFailure(exitCode, stderrText, confined.runnerFailureRules)
  const denied = runnerFailure === undefined
    && matchesSandboxDenial(exitCode, stderrText, confined.denialSignatures)
  return {
    sandbox: { mode, denied, enforcement: confined.enforcement },
    runnerFailure,
  }
}

function directTimeoutResult(mode, timeoutMs) {
  return {
    exitCode: null,
    timedOut: true,
    timeoutMs,
    stdout: { text: '', truncated: false },
    stderr: { text: '', truncated: false },
    sandbox: { mode, denied: false },
  }
}

/**
 * Run one Git argv directly through the sandboxed subprocess seam.
 * `options.runtime` is the result of `directRuntimeFor`; callers pass the
 * resolved shell spec so timeout and output budgets match the shell path.
 */
export async function runDirectGit(options) {
  const {
    runtime, spec, gitArgs, workdir, env, policy, signal, stdin,
  } = options
  const mode = policy?.mode ?? 'danger-full-access'
  const timeoutMs = spec.timeoutMs
  const deadline = createDirectDeadline(signal, timeoutMs)
  let confined
  try {
    const program = await runtime.subprocess.resolveExecutable('git', env, deadline.signal)
    const argv = [program, ...gitArgs]
    if (runtime.sandbox !== undefined && mode !== 'danger-full-access') {
      confined = await runtime.sandbox.confine(argv, policy, deadline.signal)
    }
    const spawnArgv = confined !== undefined ? confined.argv : argv
    const maxBytes = typeof spec.stdoutMaxBytes === 'number' && spec.stdoutMaxBytes > 0
      ? spec.stdoutMaxBytes
      : 64000
    const collect = { maxBytes, spill: { maxBytes: DIRECT_SPILL_MAX_BYTES } }
    const handle = runtime.subprocess.spawn({
      argv: spawnArgv,
      cwd: workdir,
      stdio: {
        stdin: stdin !== undefined ? { data: stdin } : 'ignore',
        stdout: collect,
        stderr: { maxBytes, spill: { maxBytes: DIRECT_SPILL_MAX_BYTES } },
      },
      graceMs: DIRECT_GRACE_MS,
      signal: deadline.signal,
      env,
    })
    let outcome
    try {
      outcome = await handle.done
    } catch (error) {
      if (deadline.outerAborted()) throw abortError()
      if (deadline.timedOut()) return directTimeoutResult(mode, timeoutMs)
      throw error
    }
    const stdout = readDirectOutput(handle.collected?.stdout)
    const stderr = readDirectOutput(handle.collected?.stderr)
    const exitCode = typeof outcome?.exitCode === 'number' ? outcome.exitCode : null
    if (deadline.outerAborted()) throw abortError()
    const facts = directSandboxFacts(mode, confined, exitCode, stderr.text)
    if (facts.runnerFailure !== undefined) {
      throw new Error(`sandbox runner failed: ${facts.runnerFailure.detail}`)
    }
    return {
      exitCode,
      ...(typeof outcome?.signal === 'string' ? { signal: outcome.signal } : {}),
      ...(deadline.timedOut() ? { timedOut: true } : {}),
      timeoutMs,
      stdout,
      stderr,
      sandbox: facts.sandbox,
    }
  } catch (error) {
    if (deadline.outerAborted()) throw abortError()
    if (error && error.name === 'AbortError') throw error
    if (deadline.timedOut()) return directTimeoutResult(mode, timeoutMs)
    throw error
  } finally {
    deadline.dispose()
  }
}

/** Append only the explanations that apply to a confined Windows sandbox run. */
export function buildFailureHints(result, context = {}) {
  const {
    mode, assist, command, retried = false, credentialHintAdded = false, platform,
    localPath = false, localPaths = [], proxyRetried = false, proxy, proxySource = 'configured',
  } = context
  const confined = isConfinedMode(mode, platform)
  const stdout = typeof result.stdout?.text === 'string' ? result.stdout.text : ''
  const stderr = typeof result.stderr?.text === 'string' ? result.stderr.text : ''
  const text = `${stdout}\n${stderr}`
  const denied = result.sandbox?.denied === true
  const localTransportFailed = localPath && LOCAL_TRANSPORT_FAILURE.test(text)
  const lines = []

  if (confined && localTransportFailed) lines.push(buildLocalTransportHint(localPaths))

  if (confined) {
    const sandboxHint = buildSandboxPathHint(text, denied)
    if (sandboxHint !== undefined) lines.push(sandboxHint)
  }

  const noPermissionHint = buildNoPermissionHint(text)
  if (noPermissionHint !== undefined) lines.push(noPermissionHint)

  const networkFailed = isTransientNetworkFailure(text)
  if (networkFailed) {
    lines.push(buildNetworkHint(proxy))
    if (command === 'push') lines.push('[hint: push 未自动重试；确认是瞬时网络失败后可原样重试本命令。]')
  }

  // buildCredentialHint already supplied the concrete set-url command when it
  // matched a helper failure; do not print the same advice twice.
  if (confined && assist?.skipped === 'non-https-remote' && NETWORK_COMMANDS.has(command) && !credentialHintAdded) {
    lines.push(`[hint: 远端不是 HTTPS，Host 无法注入凭据；SSH 请用 agent/key，或改用 HTTPS push URL：${pushUrlAdvice(assist)}。]`)
  }

  if (confined && !localTransportFailed && noPermissionHint === undefined && !credentialHintAdded
      && (AUTH_FAILURE.test(text) || HELPER_FAILURE.test(text))) {
    lines.push('[hint: 认证失败：沙箱内 Git 的 credential helper 无法启动（sh.exe 不能创建 signal pipe）；请先在完整权限会话里对目标主机保存凭据，并确认 token 有效。若是 403，则是权限不足而非认证失败。]')
  }

  if (retried) {
    if (proxyRetried) {
      const via = proxySource === 'configured' ? '通过配置的 fallback 代理' : '通过检测到的代理'
      lines.push(networkFailed
        ? `[note: 已因瞬时网络失败${via}自动重试一次，仍然失败。]`
        : `[note: 首次调用遇到瞬时网络失败，已${via}自动重试一次并成功。]`)
    } else {
      lines.push(networkFailed
        ? '[note: 已因瞬时网络失败自动重试一次，仍然失败。]'
        : '[note: 首次调用遇到瞬时网络失败，已自动重试一次并成功。]')
    }
  }

  if (command === 'push' && isPartialPushFailure(result)) {
    lines.push('[partial success: 远端已更新，本地跟踪引用未更新（exit code 0；stderr 含 update_ref failed / cannot lock ref）。可稍后重跑 fetch 修正 refs/remotes/*，已推送内容不受影响。]')
  }

  return lines.length === 0 ? '' : `\n${lines.join('\n')}`
}

/* -------------------------------------------------------------------------- *
 * Optional output compaction (config `compactOutput`, default true; per-call
 * `compact: boolean` overrides it).
 *
 * The model-facing text of `status` / `log` / `diff` / `show` is filtered
 * deterministically before it reaches the model. The original output is kept
 * in a spill file (URL userinfo redacted) and its path is appended to the
 * result, so no information is lost — only moved out of the context window.
 * Compaction is on by default (`compactOutput` defaults to true) and a
 * per-call `compact: boolean` overrides it; when disabled raw git passes
 * through unchanged.
 * -------------------------------------------------------------------------- */

export const COMPACT_STATUS_MAX_LINES = 20
export const COMPACT_LOG_MAX_COMMITS = 10
export const COMPACT_LOG_EXTENDED_MAX_LINES = 60
export const COMPACT_DIFF_MAX_LINES = 60
export const COMPACT_DIFF_PREVIEW_LINES = 15
export const COMPACT_DIFF_SUMMARY_MAX_FILES = 20
export const COMPACT_SHOW_HEADER_LINES = 20
export const COMPACTED_OUTPUT_MARKER = '[output compacted: stdout (full output:'

function splitOutputLines(text) {
  const normalized = String(text ?? '').replace(/\r\n/g, '\n').replace(/\r/g, '\n')
  const trimmed = normalized.replace(/\n+$/, '')
  if (trimmed === '') return []
  return trimmed.split('\n')
}

function appendedLineMarker(omitted) {
  return `[... 省略 ${omitted} 行]`
}

function statusCountsFromLines(lines) {
  const short = { staged: 0, unstaged: 0, untracked: 0, unmerged: 0 }
  const long = { staged: 0, unstaged: 0, untracked: 0, unmerged: 0 }
  const conflicts = new Set(['DD', 'AU', 'UD', 'UA', 'DU', 'AA', 'UU'])
  let shortEntries = 0
  let section
  for (const line of lines) {
    if (line.startsWith('##')) continue
    const match = /^([ MADRCU?!]{2}) /.exec(line)
    if (match) {
      shortEntries += 1
      const code = match[1]
      if (code === '??') short.untracked += 1
      else if (code === '!!') continue
      else if (conflicts.has(code)) short.unmerged += 1
      else {
        if (code[0] !== ' ') short.staged += 1
        if (code[1] !== ' ') short.unstaged += 1
      }
    }
    if (line.startsWith('Changes to be committed:')) section = 'staged'
    else if (line.startsWith('Changes not staged for commit:')) section = 'unstaged'
    else if (line.startsWith('Untracked files:')) section = 'untracked'
    else if (line.startsWith('Unmerged paths:')) section = 'unmerged'
    else if (section !== undefined && line.startsWith('\t')) long[section] += 1
  }
  return shortEntries > 0 ? short : long
}

function formatStatusCounts(counts) {
  const parts = []
  if (counts.staged > 0) parts.push(`staged ${counts.staged}`)
  if (counts.unstaged > 0) parts.push(`unstaged ${counts.unstaged}`)
  if (counts.untracked > 0) parts.push(`untracked ${counts.untracked}`)
  if (counts.unmerged > 0) parts.push(`unmerged ${counts.unmerged}`)
  return parts.join(', ')
}

function compactStatusOutput(stdout) {
  const lines = splitOutputLines(stdout)
  if (lines.length <= COMPACT_STATUS_MAX_LINES) return { text: stdout, changed: false }
  const kept = lines.slice(0, COMPACT_STATUS_MAX_LINES)
  const omitted = lines.length - kept.length
  const counts = formatStatusCounts(statusCountsFromLines(lines))
  const detail = counts === '' ? `共 ${lines.length} 行` : `共 ${lines.length} 行；${counts}`
  return {
    text: [...kept, `[... 省略 ${omitted} 行（${detail}）]`].join('\n'),
    changed: true,
  }
}

function parseMediumLog(stdout) {
  const commits = []
  let current
  let sawAuthor = false
  for (const line of splitOutputLines(stdout)) {
    const header = /^commit ([0-9a-f]{7,})\b/.exec(line)
    if (header) {
      if (current !== undefined) {
        if (current.subject === undefined) return undefined
        commits.push(current)
      }
      current = { hash: header[1].slice(0, 7), subject: undefined }
      continue
    }
    if (line.startsWith('Author: ')) {
      sawAuthor = true
      continue
    }
    if (current === undefined) {
      if (line.trim() !== '') return undefined
      continue
    }
    if (line.startsWith('Date: ')) continue
    if (current.subject === undefined && /^ {4}\S/.test(line)) current.subject = line.trim()
  }
  if (current === undefined || current.subject === undefined || !sawAuthor) return undefined
  commits.push(current)
  return commits.map((commit) => `${commit.hash} ${commit.subject}`)
}

const LOG_EXTENDED_FLAGS = new Set([
  '--stat', '--numstat', '--shortstat', '--name-only', '--name-status', '--raw',
  '--summary', '--patch', '-p', '-u', '--unified', '--cc', '--dirstat',
  '--compact-summary',
])

function logRequestsExtendedOutput(args) {
  if (!Array.isArray(args)) return false
  return args.some((arg) => {
    if (typeof arg !== 'string') return false
    if (LOG_EXTENDED_FLAGS.has(arg)) return true
    if (arg.startsWith('--stat=') || arg.startsWith('--unified=')
      || arg.startsWith('--dirstat=') || arg.startsWith('--compact-summary=')
      || /^-U\d+$/.test(arg) || /^-u\d+$/.test(arg)) return true
    return /^-[A-Za-z]*p[A-Za-z]*$/.test(arg)
  })
}

function logOutputHasExtendedSections(lines) {
  return lines.some((line) => (
    /^\s+\S.*\|\s+(?:\d+\s+[+-]+|Bin\b)/.test(line)
    || /^\d+\t\d+\t/.test(line)
    || /^\s+\d+ files? changed(?:,|$)/.test(line)
    || line.startsWith('diff --git ')
    || line.startsWith('diff --cc ')
  ))
}

function compactLogOutput(stdout, args = []) {
  const lines = splitOutputLines(stdout)
  if (lines.length === 0) return { text: stdout, changed: false }
  // `--stat`/`--numstat`/`--name-only`/`-p` logs carry more than commit
  // headers; collapsing them to one line per commit would drop the stat or
  // patch the caller asked for. Keep the output and only cap very long logs.
  if (logRequestsExtendedOutput(args) || logOutputHasExtendedSections(lines)) {
    if (lines.length <= COMPACT_LOG_EXTENDED_MAX_LINES) return { text: stdout, changed: false }
    const kept = lines.slice(0, COMPACT_LOG_EXTENDED_MAX_LINES)
    return {
      text: [...kept, appendedLineMarker(lines.length - kept.length)].join('\n'),
      changed: true,
    }
  }
  const parsed = parseMediumLog(stdout)
  if (parsed !== undefined) {
    const kept = parsed.slice(0, COMPACT_LOG_MAX_COMMITS)
    const omitted = parsed.length - kept.length
    const text = [...kept, ...(omitted > 0 ? [`[... 省略 ${omitted} 个提交]`] : [])].join('\n')
    return { text, changed: text !== lines.join('\n') }
  }
  if (lines.length <= COMPACT_LOG_MAX_COMMITS) return { text: stdout, changed: false }
  const kept = lines.slice(0, COMPACT_LOG_MAX_COMMITS)
  return {
    text: [...kept, appendedLineMarker(lines.length - kept.length)].join('\n'),
    changed: true,
  }
}

function parseUnifiedDiffSections(lines) {
  const sections = []
  let current
  for (const line of lines) {
    if (line.startsWith('diff --git ')) {
      const match = /^diff --git a\/(.+) b\/(.+)$/.exec(line)
      current = {
        path: undefined,
        sourcePath: undefined,
        fallbackPath: match === null ? undefined : match[2],
        adds: 0,
        dels: 0,
        binary: false,
        inHunk: false,
      }
      sections.push(current)
      continue
    }
    if (current === undefined) continue
    if (line.startsWith('@@')) {
      current.inHunk = true
      continue
    }
    if (!current.inHunk) {
      if (line.startsWith('+++ ')) {
        const target = line.slice(4).trim()
        if (target !== '/dev/null' && target.startsWith('b/')) current.path = target.slice(2)
      } else if (line.startsWith('--- ')) {
        const source = line.slice(4).trim()
        if (source !== '/dev/null' && source.startsWith('a/') && current.sourcePath === undefined) {
          current.sourcePath = source.slice(2)
        }
      } else if (line.startsWith('Binary files ') && line.endsWith(' differ')) {
        current.binary = true
      }
      // Other extended-header lines (index, mode, rename) are not content.
      continue
    }
    if (line.startsWith('+')) current.adds += 1
    else if (line.startsWith('-')) current.dels += 1
  }
  return sections.map((section) => ({
    path: section.path ?? section.sourcePath ?? section.fallbackPath ?? '(unknown file)',
    adds: section.adds,
    dels: section.dels,
    binary: section.binary,
  }))
}

function compactDiffOutput(stdout) {
  const lines = splitOutputLines(stdout)
  if (lines.length <= COMPACT_DIFF_MAX_LINES) return { text: stdout, changed: false }
  const hasSections = lines.some((line) => line.startsWith('diff --git '))
  if (!hasSections) {
    const kept = lines.slice(0, COMPACT_DIFF_MAX_LINES)
    return {
      text: [...kept, appendedLineMarker(lines.length - kept.length)].join('\n'),
      changed: true,
    }
  }
  const sections = parseUnifiedDiffSections(lines)
  const summary = sections.slice(0, COMPACT_DIFF_SUMMARY_MAX_FILES).map((section) => (
    section.binary
      ? `${section.path} | binary`
      : `${section.path} | +${section.adds} -${section.dels}`
  ))
  if (sections.length > COMPACT_DIFF_SUMMARY_MAX_FILES) {
    summary.push(`[... 省略 ${sections.length - COMPACT_DIFF_SUMMARY_MAX_FILES} 个文件]`)
  }
  const preview = lines.slice(0, COMPACT_DIFF_PREVIEW_LINES)
  const text = [
    'diff summary:',
    ...summary,
    `diff preview (first ${preview.length} of ${lines.length} lines):`,
    ...preview,
    appendedLineMarker(lines.length - preview.length),
  ].join('\n')
  return { text, changed: true }
}

function compactShowOutput(stdout) {
  const lines = splitOutputLines(stdout)
  if (lines.length <= COMPACT_DIFF_MAX_LINES) return { text: stdout, changed: false }
  const diffIndex = lines.findIndex((line) => line.startsWith('diff --git '))
  if (diffIndex === -1) {
    const kept = lines.slice(0, COMPACT_DIFF_MAX_LINES)
    return {
      text: [...kept, appendedLineMarker(lines.length - kept.length)].join('\n'),
      changed: true,
    }
  }
  const header = lines.slice(0, diffIndex)
  let changed = false
  let headerOut = header
  if (header.length > COMPACT_SHOW_HEADER_LINES) {
    headerOut = [
      ...header.slice(0, COMPACT_SHOW_HEADER_LINES),
      appendedLineMarker(header.length - COMPACT_SHOW_HEADER_LINES),
    ]
    changed = true
  }
  const diff = compactDiffOutput(lines.slice(diffIndex).join('\n'))
  if (diff.changed) changed = true
  const text = [...headerOut, ...splitOutputLines(diff.text)].join('\n')
  return { text, changed }
}

/** Compact one read-only command's stdout; returns the input untouched otherwise. */
export function compactGitStdout(command, stdout, args = []) {
  if (typeof stdout !== 'string' || stdout.trim() === '') return { text: stdout, changed: false }
  switch (command) {
    case 'status': return compactStatusOutput(stdout)
    case 'log': return compactLogOutput(stdout, args)
    case 'diff': return compactDiffOutput(stdout)
    case 'show': return compactShowOutput(stdout)
    default: return { text: stdout, changed: false }
  }
}

function resultSpillText(result) {
  const stdout = typeof result?.stdout?.text === 'string' ? result.stdout.text : ''
  const stderr = typeof result?.stderr?.text === 'string' ? result.stderr.text : ''
  const parts = []
  if (stdout.trim() !== '') parts.push(stdout.replace(/[\r\n]+$/, ''))
  if (stderr.trim() !== '') {
    if (parts.length > 0) parts.push('[stderr]')
    parts.push(stderr.replace(/[\r\n]+$/, ''))
  }
  return parts.join('\n')
}

const COMPACT_SPILL_PREFIX = 'dsh-git-compact-'
const COMPACT_SPILL_MAX_AGE_MS = 24 * 60 * 60 * 1000
const COMPACT_SPILL_PRUNE_INTERVAL_MS = 60 * 60 * 1000
let compactSpillPrunedAt = 0

/** Best-effort cleanup of spill files from earlier sessions (throttled to 1/hour). */
function pruneCompactSpills(now = Date.now()) {
  if (now - compactSpillPrunedAt < COMPACT_SPILL_PRUNE_INTERVAL_MS) return
  compactSpillPrunedAt = now
  try {
    for (const entry of readdirSync(tmpdir(), { withFileTypes: true })) {
      if (!entry.isFile() || !entry.name.startsWith(COMPACT_SPILL_PREFIX)
        || !entry.name.endsWith('.txt')) continue
      const file = join(tmpdir(), entry.name)
      try {
        if (now - statSync(file).mtimeMs > COMPACT_SPILL_MAX_AGE_MS) rmSync(file, { force: true })
      } catch {}
    }
  } catch {}
}

/**
 * Write the uncompacted output to a private temp spill file, with URL userinfo
 * redacted. The random name + `wx` flag avoid following a pre-created path,
 * and mode 0600 keeps the raw Git output readable by the current user only.
 */
export function writeCompactSpill(text) {
  pruneCompactSpills()
  const file = join(tmpdir(), `${COMPACT_SPILL_PREFIX}${randomUUID()}.txt`)
  writeFileSync(file, redactRemoteUrls(text), { encoding: 'utf8', mode: 0o600, flag: 'wx' })
  return file
}

/**
 * Compact one rendered command result when `compactOutput` is enabled. The
 * original output is written to a spill file and its path travels on the
 * returned result as `compactSpillPath`, which `renderGitResult` prints.
 */
export function compactResultForCommand(args, result, options = {}) {
  if (!Array.isArray(args) || result === null || typeof result !== 'object') return result
  // The host already truncated stdout and spilled the full text; compacting
  // the truncated remainder would create a second, misleading "full output".
  if (result.stdout?.truncated === true) return result
  const { command } = splitGlobalOptions(args)
  if (command === undefined) return result
  const stdout = result.stdout?.text
  if (typeof stdout !== 'string' || stdout === '') return result
  const compacted = compactGitStdout(command, stdout, args)
  if (!compacted.changed) return result
  const writeSpill = typeof options.writeSpill === 'function' ? options.writeSpill : writeCompactSpill
  let spillPath
  try {
    spillPath = writeSpill(resultSpillText(result))
  } catch {
    // Compaction is an optimization; a spill-write failure must not fail Git.
    return result
  }
  return {
    ...result,
    stdout: { ...result.stdout, text: compacted.text },
    compactSpillPath: spillPath,
  }
}

/** Render a shell result as model-facing text with the shared exit marker. */
export function renderGitResult(result) {
  const parts = []
  const stdout = result.stdout && typeof result.stdout.text === 'string' ? result.stdout.text : ''
  const stderr = result.stderr && typeof result.stderr.text === 'string' ? result.stderr.text : ''
  const trimmedStdout = stdout.replace(/[\r\n]+$/, '')
  const trimmedStderr = stderr.replace(/[\r\n]+$/, '')
  if (trimmedStdout !== '') parts.push(trimmedStdout)
  if (trimmedStderr !== '') {
    if (parts.length > 0) parts.push('[stderr]')
    parts.push(trimmedStderr)
  }
  if (result.timedOut) parts.push(`[timed out after ${result.timeoutMs}ms]`)
  if (result.sandbox && result.sandbox.runnerFailed) parts.push('[sandbox: runner failed]')
  if (result.sandbox && result.sandbox.denied) {
    parts.push(`[sandbox: file access denied under ${result.sandbox.mode} mode; 目标路径对沙箱不可写]`)
  }
  if (result.signal) parts.push(`[killed by signal: ${result.signal}]`)
  const truncated = []
  if (result.stdout && result.stdout.truncated) {
    truncated.push(result.stdout.spillPath ? `stdout (full output: ${result.stdout.spillPath})` : 'stdout')
  }
  if (result.stderr && result.stderr.truncated) {
    truncated.push(result.stderr.spillPath ? `stderr (full output: ${result.stderr.spillPath})` : 'stderr')
  }
  if (truncated.length > 0) parts.push(`[output truncated: ${truncated.join(', ')}]`)
  if (typeof result.compactSpillPath === 'string' && result.compactSpillPath !== '') {
    parts.push(`${COMPACTED_OUTPUT_MARKER} ${result.compactSpillPath})]`)
  }
  if (typeof result.exitCode === 'number' && result.exitCode !== 0) parts.push(`[exit code: ${result.exitCode}]`)
  return parts.length > 0 ? parts.join('\n') : '(no output)'
}

/**
 * The single output boundary: every mode passes its final text through here,
 * so credentials in a remote URL are redacted once, for args, queries, and
 * chain alike.
 */
export function finalizeToolText(text) {
  return redactRemoteUrls(text)
}

function abortError() {
  const error = new Error('tool call aborted')
  error.name = 'AbortError'
  return error
}

function wrapFailure(error) {
  const detail = error instanceof Error ? error.message : String(error)
  const wrapped = new Error(`git: ${detail}`)
  wrapped.cause = error
  return wrapped
}

function checkWorkdir(workdir, policy) {
  if (workdir === undefined) return
  if (policy !== undefined && policy.mode !== 'danger-full-access' && !isInside(policy.workspaceRoot, workdir)) {
    throw new Error(
      `invalid cwd: ${workdir} is outside the session workspace (${policy.workspaceRoot}) under ${policy.mode}; `
      + 'open that folder as the session workspace or switch this session to full access',
    )
  }
  let stat
  try {
    stat = statSync(workdir)
  } catch (error) {
    if (error && error.code === 'ENOENT') throw new Error(`invalid cwd: ${workdir} does not exist`)
    throw new Error(`invalid cwd: ${workdir} cannot be inspected (${error instanceof Error ? error.message : String(error)})`)
  }
  if (!stat.isDirectory()) throw new Error(`invalid cwd: ${workdir} is not a directory`)
}

/**
 * Register the `git` tool and its short routing prompt. Disposal follows the
 * plugin fiber: both registrations are effect-owned by the Cordis context.
 */
export function apply(ctx, config = {}) {
  const sandboxPolicy = ctx.get('sandboxPolicy')
  const remoteUrlCache = createRemoteUrlCache()
  const limits = resolveBatchLimits(config)
  const compactDefault = typeof config?.compactOutput === 'boolean' ? config.compactOutput : true
  const workspaceLabelRepair = resolveWorkspaceLabelRepair(config)
  const labelRepairCache = new Map()
  const fallbackProxy = normalizeFallbackProxy(config?.fallbackProxy)
    ?? normalizeFallbackProxy(process.env.DSH_GIT_FALLBACK_PROXY)
  let systemProxyResolved = false
  let systemProxy
  const resolveNetworkProxy = async () => {
    if (fallbackProxy !== undefined) return { proxy: fallbackProxy, source: 'configured' }
    if (!systemProxyResolved) {
      systemProxyResolved = true
      systemProxy = await detectSystemProxy()
    }
    return systemProxy === undefined ? undefined : { proxy: systemProxy, source: 'system' }
  }

  ctx.systemPrompt.section({
    name: PROMPT_SECTION,
    order: 1011,
    text: 'Use the `git` tool for Git commands; it runs Git under the current file policy. '
      + `When several independent read-only inspections are needed on Windows in one step, pass them as \`queries\` `
      + `(at most ${limits.batchMax}; status/log/diff/show/branch/remote/tag/stash-list/reflog-show/rev-list/rev-parse/`
      + 'worktree-list/config-get/ls-files/ls-tree/for-each-ref/show-ref/symbolic-ref-read/cat-file/describe/'
      + 'shortlog/name-rev/blame/check-ignore/merge-base only) '
      + 'so they share one shell process and finish faster. '
      + 'Before issuing several local Git calls in one step, combine all independent read-only checks into one `queries` call; '
      + '`status -sb` already reports the branch. '
      + `For dependent local write steps (add then commit, switch then merge), pass them as \`chain\` `
      + `(at most ${limits.chainMax}; branch -d after merge is allowed, -D is rejected) `
      + 'so a failed step stops the rest. A final `push` link is allowed and runs only after every local step succeeds; '
      + 'keep other network commands in `args` one at a time. '
      + 'Read-only status/log/diff/show output is compacted by default with full output in a spill file; '
      + 'pass `compact: false` when you need raw output. '
      + 'Prefer Git\'s own combined flags (`status -sb`, `log --stat -n 5`, `diff --stat`) '
      + 'to remove a call entirely.',
  })

  ctx.tools.register({
    name: TOOL_NAME,
    description: 'Run Git commands in the session workspace. Use this tool instead of pwsh or bash for Git: '
      + 'it uses an HTTPS setup that works inside the file sandbox and keeps writes inside the workspace. '
      + `Provide exactly one of \`args\` (one Git command), \`queries\` (up to ${limits.batchMax} independent read-only commands `
      + `in one shell call), or \`chain\` (up to ${limits.chainMax} dependent local write commands that stop on first failure). `
      + 'Batch modes work in any Windows session; network commands are not allowed in batch modes, except a final `push` link in `chain`. '
      + 'Arguments are passed to Git verbatim; use `-c key=value` in `args` for per-command configuration '
      + 'because global/system config writes are outside the sandbox. '
      + 'status/log/diff/show output in args and queries is compacted by default (full output goes to a spill file); '
      + 'pass compact: false for raw output.',
    parameters: {
      type: 'object',
      properties: {
        args: {
          type: 'array',
          items: { type: 'string' },
          description: 'Git arguments after the executable, for example ["status","--short"] '
            + 'or ["clone","--depth","1","https://example.com/repo.git","checkout"]. '
            + 'Mutually exclusive with queries.',
        },
        queries: {
          type: 'array',
          items: { type: 'array', items: { type: 'string' } },
          description: `Up to ${limits.batchMax} independent read-only Git commands to run in one shell call on Windows, `
            + 'for example [["status","--short"],["log","--oneline","-3"]]. '
            + 'Allowed: status/log/diff/show/branch/remote/tag (list forms), stash list/ls, reflog show/list/exists, rev-list, '
            + 'rev-parse, worktree list, config --get/--list, ls-files, ls-tree, for-each-ref, show-ref, '
            + 'symbolic-ref (read form), cat-file (explicit objects, no --batch), describe, shortlog, name-rev, '
            + 'blame, check-ignore <path>, merge-base. '
            + '`branch --list --all <pattern>` and `branch --remotes` are listing forms. '
            + 'No leading global options, stdin, network commands, or write commands; tag creation/deletion '
            + 'and bare branch names are rejected. Results are returned per command with exit codes. '
            + 'Mutually exclusive with args.',
        },
        chain: {
          type: 'array',
          items: { type: 'array', items: { type: 'string' } },
          description: `Up to ${limits.chainMax} dependent Git commands in one shell call on Windows, `
            + 'for example [["add","README.md"],["commit","-m","update"]]. '
            + 'Runs in order and STOPS at the first non-zero exit; later commands are not run. '
            + 'Allowed: add/commit/switch/checkout/merge/mv/rm/apply/restore, tag (creation only: no -d/-s), '
            + 'stash push/pop/apply (no clear/drop/--patch), branch -d/--delete (--force/-D rejected); '
            + 'switch -c/-C create a branch and are accepted. '
            + 'A single final `push` link is allowed: it runs as a separate credentialed Git invocation only after every local link succeeds. '
            + 'No network commands besides the final push, no global config options, no interactive editors; file-option values '
            + '(-F/--file/-t/--template) and path arguments must stay inside the workspace '
            + '(inside the cwd repo under full access). '
            + 'Git has no transaction rollback: changes from earlier successful steps remain. '
            + 'Mutually exclusive with args and queries.',
        },
        cwd: {
          type: 'string',
          description: 'Working directory for the command. Defaults to the session workspace; '
            + 'a relative path resolves against it.',
        },
        timeoutMs: {
          type: 'number',
          description: 'Timeout in milliseconds. The shell executor applies its configured default and cap; '
            + 'use a larger value for long clones.',
        },
        stdin: {
          type: 'string',
          description: 'Text to write to Git\'s stdin, then close it.',
        },
        compact: {
          type: 'boolean',
          description: 'For args and queries, compact status/log/diff/show output and write the full text '
            + 'to a spill file. Omit to use the plugin config compactOutput (default true); '
            + 'false forces raw output, true forces compaction. Ignored for chain.',
        },
      },
      additionalProperties: false,
    },
    output: {
      schema: { type: 'string' },
      render: (_args, value) => [{ type: 'text', text: value }],
    },
    async execute(args, exec) {
      validateArgs(args, limits)
      const compact = args.compact === undefined ? compactDefault : args.compact
      const signal = exec.signal
      if (signal && signal.aborted) throw abortError()

      const sessionCwd = exec.agent === undefined
        ? undefined
        : await ctx.workingDirectory.ensure(exec.agent, signal)
      const workdir = resolveWorkdir(args.cwd, sessionCwd)
      const policy = sandboxPolicy === undefined
        ? undefined
        : sandboxPolicy.resolve(exec.agent === undefined ? {} : { session: exec.agent.session })
      checkWorkdir(workdir, policy)

      const mode = policy === undefined ? undefined : policy.mode
      // Confinement is decided once, here, from both the policy and the shell's
      // own mode, so the credential helper never has to reach into ctx.shell.
      const confined = isConfinedMode(mode) && ctx.shell.sandboxMode !== undefined
      const batched = Array.isArray(args.queries)
      const chained = Array.isArray(args.chain)
      const chainHasPush = chained && args.chain.at(-1)?.[0] === 'push'
      const localChain = chainHasPush ? args.chain.slice(0, -1) : (chained ? args.chain : undefined)
      const pushArgs = chainHasPush ? args.chain.at(-1) : undefined
      // Batch modes work in ANY Windows session: the speed win comes from
      // sharing one shell process, not from confinement, and no credential is
      // involved. (Non-Windows is rejected earlier in validateArgs.)
      // In a confined session, chain paths are fenced to the session
      // workspace; under full access the cwd may sit outside the workspace,
      // so paths are validated against the cwd repo itself instead.
      const chainRoot = confined ? policy?.workspaceRoot : undefined
      if (chained) {
        args.chain.forEach((link, index) => {
          const isTrailingPush = index === args.chain.length - 1 && link[0] === 'push'
          const ok = isTrailingPush
            ? isAllowedChainPushCommand(link, workdir, chainRoot)
            : isAllowedChainCommand(link, workdir, chainRoot)
          if (!ok) {
            throw new Error(`invalid chain command: ${link.join(' ')}`)
          }
        })
      }
      const nonce = batched || chained ? randomUUID() : undefined
      const assist = batched || chained
        ? { config: [], skipped: undefined }
        : await credentialConfig(args.args, workdir, confined, remoteUrlCache)
      const command = batched || chained ? undefined : splitGlobalOptions(args.args).command
      const localPaths = batched || chained ? [] : localPathTargets(args.args)
      const env = batched || chained
        ? { ...buildGitEnv(process.platform, assist.config), GIT_PAGER: 'cat', NO_COLOR: '1' }
        : buildGitEnv(process.platform, assist.config)
      const directEnv = { NO_COLOR: '1', PAGER: 'cat', GIT_PAGER: 'cat', ...env }
      // Only `args` uses the direct argv fast path; batch and chain keep their
      // one-shell-process protocol, and non-Windows sessions fall back to the
      // shell executor unchanged.
      const directRuntime = batched || chained || policy === undefined
        ? undefined
        : directRuntimeFor(ctx, mode)
      const requestBase = {
        env,
        ...(workdir !== undefined ? { workdir } : {}),
        ...(args.timeoutMs !== undefined ? { timeoutMs: args.timeoutMs } : {}),
        ...(args.stdin !== undefined ? { stdin: args.stdin } : {}),
        ...(policy !== undefined ? { sandboxPolicy: policy } : {}),
      }
      const buildArgsRequest = (argv) => ({
        command: buildCommand(process.platform, argv),
        ...requestBase,
      })
      let request
      if (chained) {
        request = {
          command: buildChainCommand(process.platform, localChain, nonce, limits.chainMax),
          ...requestBase,
        }
      } else if (batched) {
        request = {
          command: buildBatchCommand(process.platform, args.queries, nonce, limits.batchMax),
          ...requestBase,
        }
      } else {
        request = buildArgsRequest(args.args)
      }

      let labelRepairNote = ''
      if (workspaceLabelRepair === 'auto' && process.platform === 'win32'
        && mode === 'workspace-write' && typeof policy?.workspaceRoot === 'string') {
        const needsPreflight = chained || (command !== undefined && WORKTREE_MUTATING_COMMANDS.has(command))
        if (needsPreflight) {
          try {
            const prepared = await ensureWorkspaceLabels(workdir, policy.workspaceRoot, labelRepairCache)
            if (prepared !== undefined && prepared.repaired > 0) {
              labelRepairNote = `\n[note: 已自动修复工作区文件沙箱写入标签 ${prepared.repaired} 项，继续执行 Git 命令。]`
            } else if (prepared !== undefined && prepared.failed > 0) {
              labelRepairNote = `\n[note: 自动修复工作区文件沙箱写入标签时有 ${prepared.failed} 项失败；若命令因此失败，请运行 windows-workspace-write-repair 技能。]`
            }
          } catch {}
        }
      }

      const runOnce = async (attemptRequest = request, attemptArgs = args.args) => {
        let spec
        try {
          spec = ctx.shell.resolve(attemptRequest)
        } catch (error) {
          throw signal && signal.aborted ? abortError() : wrapFailure(error)
        }
        if (directRuntime !== undefined) {
          try {
            return await runDirectGit({
              runtime: directRuntime,
              spec,
              gitArgs: attemptArgs,
              workdir: spec.workdir,
              env: directEnv,
              policy,
              signal,
              stdin: args.stdin,
            })
          } catch (error) {
            if (signal && signal.aborted) throw abortError()
            if (error && error.name === 'AbortError') throw error
            throw wrapFailure(error)
          }
        }
        let handle
        try {
          handle = await ctx.shell.execute(spec)
        } catch (error) {
          throw signal && signal.aborted ? abortError() : wrapFailure(error)
        }
        let value
        try {
          value = await handle.result()
        } catch (error) {
          throw signal && signal.aborted ? abortError() : wrapFailure(error)
        }
        if (value.aborted) throw abortError()
        return value
      }

      const runPushStep = async (argv) => {
        const pushAssist = await credentialConfig(argv, workdir, confined, remoteUrlCache)
        const pushEnv = {
          ...buildGitEnv(process.platform, pushAssist.config),
          GIT_PAGER: 'cat',
          NO_COLOR: '1',
        }
        const pushRequest = {
          command: buildCommand(process.platform, argv),
          env: pushEnv,
          ...(workdir !== undefined ? { workdir } : {}),
          ...(args.timeoutMs !== undefined ? { timeoutMs: args.timeoutMs } : {}),
          ...(policy !== undefined ? { sandboxPolicy: policy } : {}),
        }
        let pushSpec
        try {
          pushSpec = ctx.shell.resolve(pushRequest)
        } catch (error) {
          throw signal && signal.aborted ? abortError() : wrapFailure(error)
        }
        const pushDirectRuntime = policy === undefined ? undefined : directRuntimeFor(ctx, mode)
        if (pushDirectRuntime !== undefined) {
          try {
            const pushResult = await runDirectGit({
              runtime: pushDirectRuntime,
              spec: pushSpec,
              gitArgs: argv,
              workdir: pushSpec.workdir,
              env: { NO_COLOR: '1', PAGER: 'cat', GIT_PAGER: 'cat', ...pushEnv },
              policy,
              signal,
              stdin: undefined,
            })
            return { result: pushResult, assist: pushAssist }
          } catch (error) {
            if (signal && signal.aborted) throw abortError()
            if (error && error.name === 'AbortError') throw error
            throw wrapFailure(error)
          }
        }
        let pushHandle
        try {
          pushHandle = await ctx.shell.execute(pushSpec)
        } catch (error) {
          throw signal && signal.aborted ? abortError() : wrapFailure(error)
        }
        let pushValue
        try {
          pushValue = await pushHandle.result()
        } catch (error) {
          throw signal && signal.aborted ? abortError() : wrapFailure(error)
        }
        if (pushValue.aborted) throw abortError()
        return { result: pushValue, assist: pushAssist }
      }

      const finishChainWithPush = async (localResult) => {
        const total = args.chain.length
        const flavor = BATCH_MODES.chain
        const pushLabel = `[${total}/${total}] git ${pushArgs.join(' ')}`
        const parts = renderBatchBlocks(localResult, localChain, nonce, {
          mode, platform: process.platform, kind: 'chain', compact: false,
          startIndex: 0, total,
        })
        if (parts.unsupported) {
          return `[${flavor.prefix}: requires PowerShell 7; use args]\n${pushLabel}\n[not run: ${flavor.notRun}]`
        }
        if (parts.desync) {
          return `${parts.base}\n[${flavor.prefix}: parse desync]\n${pushLabel}\n[not run: ${flavor.notRun}]`
        }
        const blocks = [...parts.blocks]
        const notes = [...parts.notes]
        let failedCount = parts.failed.length
        let notRunCount = parts.notRunCount
        const localSucceeded = failedCount === 0
          && notRunCount === 0
          && localResult.exitCode === 0
          && localResult.timedOut !== true
          && localResult.aborted !== true
          && localResult.sandbox?.denied !== true
          && localResult.sandbox?.runnerFailed !== true
        if (!localSucceeded) {
          notRunCount += 1
          blocks.push(`${pushLabel}\n[not run: ${flavor.notRun}]`)
        } else {
          let pushResult
          let pushAssist
          let pushLaunchError
          try {
            ({ result: pushResult, assist: pushAssist } = await runPushStep(pushArgs))
          } catch (error) {
            if (signal && signal.aborted) throw abortError()
            if (error && error.name === 'AbortError') throw error
            pushLaunchError = error instanceof Error ? error.message : String(error)
          }
          if (pushLaunchError !== undefined) {
            blocks.push(`${pushLabel}\n[push failed to run: ${pushLaunchError}]`)
            failedCount += 1
          } else {
            const pushLocalPaths = localPathTargets(pushArgs)
            const pushBase = renderGitResult(pushResult)
            const pushWithCredential = buildCredentialHint(pushBase, pushAssist, mode, {
              localPath: pushLocalPaths.length > 0,
            })
            const pushText = `${pushResult.stdout?.text ?? ''}\n${pushResult.stderr?.text ?? ''}`
            const pushProxyInfo = isTransientNetworkFailure(pushText)
              ? await resolveNetworkProxy()
              : undefined
            const pushHints = buildFailureHints(pushResult, {
              mode,
              assist: pushAssist,
              command: 'push',
              platform: process.platform,
              localPath: pushLocalPaths.length > 0,
              localPaths: pushLocalPaths,
              credentialHintAdded: pushWithCredential !== pushBase,
              proxy: pushProxyInfo?.proxy,
            })
            blocks.push(`${pushLabel} (exit ${pushResult.exitCode})\n${pushWithCredential}${pushHints}`)
            if (pushResult.exitCode !== 0) failedCount += 1
          }
        }
        const footnote = flavor.footnote(failedCount)
        if (footnote !== undefined) notes.push(footnote)
        const counts = `${total} commands, ${failedCount} failed`
          + (notRunCount > 0 ? `, ${notRunCount} not run` : '')
        return `${blocks.join('\n')}\n[${flavor.prefix}: ${counts}]`
          + (notes.length > 0 ? `\n${notes.join('\n')}` : '')
      }

      let result = await runOnce()
      const workspaceLabelHint = workspaceLabelRepair !== 'off'
        && isWorkspaceLabelFailure(result, { mode, platform: process.platform })
        ? buildWorkspaceLabelHint({ auto: workspaceLabelRepair === 'auto' })
        : ''
      if (chained) {
        const text = chainHasPush
          ? await finishChainWithPush(result)
          : parseBatchResult(result, args.chain, nonce, {
            mode, platform: process.platform, kind: 'chain', compact: false,
          })
        return finalizeToolText(text + workspaceLabelHint + labelRepairNote)
      }
      if (batched) {
        return finalizeToolText(parseBatchResult(result, args.queries, nonce, {
          mode, platform: process.platform, compact,
        }) + labelRepairNote)
      }
      let retried = false
      let proxyRetried = false
      let proxyInfo
      const retryable = command === 'fetch' || command === 'ls-remote'
      if (retryable && !(signal && signal.aborted)) {
        const stdout = typeof result.stdout?.text === 'string' ? result.stdout.text : ''
        const stderr = typeof result.stderr?.text === 'string' ? result.stderr.text : ''
        // A hard timeoutMs kill leaves exitCode null and no curl-28 text, so
        // `timedOut` alone must count as both the failure and its transient
        // cause; otherwise the classic flaky-network timeout would never retry.
        const timedOut = result.timedOut === true
        const failed = timedOut
          || (typeof result.exitCode === 'number' && result.exitCode !== 0)
        if (failed && !result.sandbox?.denied
          && (timedOut || isTransientNetworkFailure(`${stdout}\n${stderr}`))) {
          retried = true
          proxyInfo = await resolveNetworkProxy()
          const proxyArgs = buildProxyRetryArgs(args.args, proxyInfo?.proxy)
          if (proxyArgs !== undefined) {
            proxyRetried = true
            result = await runOnce(buildArgsRequest(proxyArgs), proxyArgs)
          } else {
            result = await runOnce()
          }
        }
      }

      const renderResult = compact ? compactResultForCommand(args.args, result) : result
      const base = renderGitResult(renderResult)
      const withCredential = buildCredentialHint(base, assist, mode, { localPath: localPaths.length > 0 })
      let hintProxyInfo = proxyInfo
      if (hintProxyInfo === undefined) {
        const finalText = `${result.stdout?.text ?? ''}\n${result.stderr?.text ?? ''}`
        if (isTransientNetworkFailure(finalText)) hintProxyInfo = await resolveNetworkProxy()
      }
      return finalizeToolText(withCredential + buildFailureHints(result, {
        mode, assist, command, retried, proxyRetried, proxySource: proxyInfo?.source,
        proxy: hintProxyInfo?.proxy, credentialHintAdded: withCredential !== base,
        localPath: localPaths.length > 0, localPaths,
      }) + workspaceLabelHint + labelRepairNote)
    },
  })
}
