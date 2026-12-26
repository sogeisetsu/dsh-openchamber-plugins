/**
 * Static retry-safety classification for `git push` arguments.
 *
 * A destructive push (force, delete, mirror, prune, or a forced/deleting
 * refspec) is never retried automatically: a transient network failure may
 * have reached the remote, and a second attempt could change remote state in
 * a way the caller did not intend. Unknown force-like long options are
 * classified conservatively, because a missed retry is cheaper than an
 * unintended second destructive attempt.
 */

import { splitGlobalOptions } from './args.js'

/** Push options whose following token is their value, not a positional argument. */
const PUSH_VALUE_OPTIONS = new Set([
  '--push-option', '--repo', '--receive-pack', '--exec',
])

/** Long options that make a push destructive, with the reason label reported. */
const DESTRUCTIVE_LONG_OPTIONS = [
  ['--force', '--force'],
  ['--force-with-lease', '--force-with-lease'],
  ['--force-if-includes', '--force-if-includes'],
  ['--delete', '--delete'],
  ['--mirror', '--mirror'],
  ['--prune', '--prune'],
]

/**
 * Git accepts unambiguous long-option prefixes; match prefixes of destructive
 * options (at least two characters after `--`) and every `--force-*` name.
 */
function destructiveLongReason(name) {
  if (name.startsWith('--force-')) return name
  for (const [option, reason] of DESTRUCTIVE_LONG_OPTIONS) {
    if (name === option) return reason
    if (name.length >= 5 && option.startsWith(name)) return reason
  }
  return undefined
}

function isDryRunLong(name) {
  return name === '--dry-run' || (name.length >= 6 && '--dry-run'.startsWith(name))
}

/**
 * Classify one full Git argv (including any `-c ...` global options) for retry
 * safety. Returns `destructive: false` for dry-run pushes because `--dry-run`
 * never updates the remote even when combined with a force option.
 */
export function analyzePushArgs(args) {
  if (!Array.isArray(args)) return { destructive: false, reasons: [], dryRun: false }
  const { command, rest } = splitGlobalOptions(args)
  if (command !== 'push') return { destructive: false, reasons: [], dryRun: false }

  const reasons = []
  let dryRun = false
  let afterSeparator = false
  const add = (reason) => {
    if (!reasons.includes(reason)) reasons.push(reason)
  }

  for (let index = 0; index < rest.length; index += 1) {
    const token = rest[index]
    if (typeof token !== 'string' || token === '') continue

    if (afterSeparator) {
      if (token.startsWith('+')) add('+refspec')
      else if (token.startsWith(':')) add(':refspec')
      continue
    }
    if (token === '--') {
      afterSeparator = true
      continue
    }

    if (token.startsWith('--')) {
      const equals = token.indexOf('=')
      const name = equals === -1 ? token : token.slice(0, equals)
      if (equals === -1 && PUSH_VALUE_OPTIONS.has(name)) {
        index += 1
        continue
      }
      if (isDryRunLong(name)) {
        dryRun = true
        continue
      }
      const reason = destructiveLongReason(name)
      if (reason !== undefined) add(reason)
      continue
    }

    if (token.startsWith('-') && token !== '-') {
      // Short-option cluster; `-o` consumes the rest of the token or the next
      // token as its value, so only scan until the first value-taking flag.
      for (let charIndex = 1; charIndex < token.length; charIndex += 1) {
        const flag = token[charIndex]
        if (flag === 'o') {
          if (charIndex === token.length - 1) index += 1
          break
        }
        if (flag === 'f') add('-f')
        else if (flag === 'd') add('-d')
        else if (flag === 'n') dryRun = true
      }
      continue
    }

    // Positional arguments: `<repository> [<refspec>...]`.
    if (token.startsWith('+')) add('+refspec')
    else if (token.startsWith(':')) add(':refspec')
  }

  if (dryRun) return { destructive: false, reasons: [], dryRun: true }
  return { destructive: reasons.length > 0, reasons, dryRun: false }
}
