/**
 * Fail-fast local write chain validation.
 *
 * Only local write commands are allowed, with an optional single trailing
 * push whose credentials stay scoped to that separate invocation.
 */

import { isInside } from './shell.js'
import { isAbsolute, resolve } from 'node:path'
import {
  BATCH_DENIED_OPTIONS,
  BATCH_DENIED_PREFIXES,
  CHAIN_COMMANDS,
  CHAIN_FILE_OPTIONS,
  CHAIN_TEXT_OPTIONS,
  chainPushPositionals,
  inlineOptionPath,
  isLocalPushTarget,
  looksLikePath,
} from './args.js'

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
