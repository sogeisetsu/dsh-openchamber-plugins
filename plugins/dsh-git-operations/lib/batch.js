/**
 * Read-only batch query validation.
 *
 * Accepts only conservative read-only forms of allowlisted commands and
 * rejects options that write, read files outside the repo, or run programs.
 */

import { hasDeniedOption } from './args.js'

/* -------------------------------------------------------------------------- *
 * Read-only batch. Several independent Git queries share ONE shell process on
 * Windows confined sessions, where shell startup (not Git itself) dominates
 * the latency. Each query stays a verbatim argv list: no shell metacharacters
 * are ever interpreted, and no network or mutating command is allowed.
 * -------------------------------------------------------------------------- */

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
  '--list', '-l', '--points-at', '--merged', '--no-merged', '--contains', '--no-contains',
  '--sort', '--format', '--column', '--refs', '--dereference', '-n',
])

/** Read-only tag filters/formatting that may carry an inline `=value`. */
const TAG_READ_PREFIXES = [
  '--sort=', '--format=', '--points-at=', '--contains=', '--no-contains=',
  '--merged=', '--no-merged=',
]

/** Compact `-n<number>` line count accepted for tag listings. */
const TAG_LINE_COUNT = /^-n\d+$/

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
      || TAG_LINE_COUNT.test(item)
      || TAG_READ_PREFIXES.some((prefix) => item.startsWith(prefix)))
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
