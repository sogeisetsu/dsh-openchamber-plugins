/**
 * Model-facing failure explanations.
 *
 * Classifies credential, sandbox, permission, network, and partial-push
 * failures and appends only the hints that apply to the current run.
 */

import { NETWORK_COMMANDS } from './args.js'
import { isConfinedMode } from './config.js'
import { buildNetworkHint, proxySourceLabel } from './proxy.js'
import { sshUrlToHttps } from './urls.js'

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
  /RPC failed;\s*curl\s*(?:28|35|56)\b/i,
  /\bcurl\s+(?:28|35|56)\b/i,
  /Connection was reset/i,
  /Failed to connect[^\r\n]*\bport\s+443\b/i,
  /TLS connect error/i,
  /unexpected eof while reading/i,
]

/** Certificate verification errors are configuration/trust failures, not transient network faults. */
const CERTIFICATE_VERIFICATION_FAILURE = /SSL certificate problem|unable to get (?:the )?local issuer certificate|self[- ]signed certificate|certificate verify failed/i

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
  if (CERTIFICATE_VERIFICATION_FAILURE.test(value)) return false
  return TRANSIENT_NETWORK.some((pattern) => pattern.test(value))
}

/** True when a run finished cleanly; timeouts, aborts, and sandbox blocks are failures. */
export function isSuccessfulResult(result) {
  return result !== null && typeof result === 'object'
    && result.exitCode === 0
    && result.timedOut !== true
    && result.aborted !== true
    && result.sandbox?.denied !== true
    && result.sandbox?.runnerFailed !== true
}

/** True when a failed run names a transient network failure or a network command timed out. */
export function isNetworkFailure(result, context = {}) {
  const { command, localPath = false } = context
  if (localPath === true || !NETWORK_COMMANDS.has(command)) return false
  if (result?.timedOut === true) return true
  if (isSuccessfulResult(result)) return false
  const stdout = typeof result?.stdout?.text === 'string' ? result.stdout.text : ''
  const stderr = typeof result?.stderr?.text === 'string' ? result.stderr.text : ''
  return isTransientNetworkFailure(`${stdout}\n${stderr}`)
}

/** Stable prefix of the one-line marker emitted when a push was retried automatically. */
export const PUSH_RETRY_MARKER = '[push-retry:'

/** Stable prefix of the marker emitted when a destructive push skipped the automatic retry. */
export const PUSH_RETRY_SKIPPED_MARKER = '[push-retry-skipped:'

/**
 * Build the machine-readable retry line for a push retried once automatically.
 * The line states the proxy origin and the final retry outcome; usage reports
 * parse it as-is, so keep the wording stable.
 */
export function buildPushRetryNote({ proxySource = 'configured', succeeded = false, launchError } = {}) {
  const via = proxySourceLabel(proxySource)
  if (launchError !== undefined) {
    return `${PUSH_RETRY_MARKER} transient network failure on the first attempt; retried once via ${via}, but the retry could not start (${launchError}); the output shown is from the first attempt.]`
  }
  return succeeded
    ? `${PUSH_RETRY_MARKER} transient network failure on the first attempt; retried once via ${via} and succeeded.]`
    : `${PUSH_RETRY_MARKER} transient network failure on the first attempt; retried once via ${via}, still failing.]`
}

/**
 * Build the marker emitted when a destructive push was not retried.
 * Reasons come from `analyzePushArgs()` and name the force/delete option.
 */
export function buildPushRetrySkippedNote({ reasons = [] } = {}) {
  const detail = reasons.length > 0 ? ` (${reasons.join(', ')})` : ''
  return `${PUSH_RETRY_SKIPPED_MARKER} destructive push${detail}; not retried automatically. Check the remote refs read-only before retrying.]`
}

/**
 * Prefix lines that present a retried push in attempt order: attempt 1's
 * first error line, then the attempt 2 header. When the retry could not
 * start, the visible output still belongs to attempt 1.
 */
export function renderPushAttempts(pushRetry) {
  if (pushRetry === undefined || pushRetry === null) return ''
  if (pushRetry.launchError !== undefined) return '[push-attempt 1]\n'
  const lines = []
  if (typeof pushRetry.firstError === 'string' && pushRetry.firstError !== '') {
    lines.push(`[push-attempt 1] ${pushRetry.firstError}`)
  }
  lines.push(`[push-attempt 2: retried via ${proxySourceLabel(pushRetry.proxySource)}]`)
  return `${lines.join('\n')}\n`
}

export function buildNoPermissionHint(text) {
  const value = String(text ?? '')
  if (!NO_PERMISSION.test(value)) return undefined
  const who = /\bdenied to\s+([^\s.!]+)/i.exec(value)
  const user = who === null ? 'this account' : who[1]
  return `[hint: 403 denied to ${user}: authentication succeeded; this account lacks permission for the repository or operation. Request access or use an account with rights; this is not a login failure.]`
}

export function buildSandboxPathHint(text, denied = false) {
  const line = sandboxDeniedPath(text)
  if (line === undefined && !denied) return undefined
  const evidence = line !== undefined ? ` (${line})` : ''
  return `[hint: the sandbox cannot write this path${evidence}: the containing directory may lack the Low integrity label and DACL write grant the Windows sandbox requires, or — for a linked worktree — Git's shared directory (index, objects, refs) lies outside the workspace root and has no workspace write grant. Run the bundled windows-workspace-write-repair skill to check the path and DACL, or set workspaceLabelRepair: "auto" (labels) and workspaceProvisioning: "auto" (workspace and linked-worktree grants) and retry; if the repair is not possible, retry this exact call once with sandbox_permissions: "danger-full-access" + justification (the approval prompt asks the user) or use a danger-full-access session. This plugin only explains; its explicit repair paths change permissions.]`
}

export function buildLocalTransportHint(localPaths = []) {
  const target = Array.isArray(localPaths) && localPaths.length > 0 ? localPaths[0] : 'this local path'
  return `[hint: ${target} is a local path, not an HTTPS remote. Git for Windows runs local/file transport through sh.exe, which cannot create a signal pipe in the sandbox, so the transfer fails; this is not a credential or login problem. Use an HTTPS remote, for example ["ls-remote","https://github.com/owner/repo.git"], or run in a danger-full-access session if the local path is required.]`
}

/** Git can exit 0 after pushing even when the local remote-tracking ref fails. */
export function isPartialPushFailure(result) {
  if (result === null || typeof result !== 'object' || result.exitCode !== 0) return false
  const stderr = typeof result.stderr?.text === 'string' ? result.stderr.text : ''
  return /update_ref failed|cannot lock ref/i.test(stderr)
}

/** Append only the explanations that apply to a confined Windows sandbox run. */
export function buildFailureHints(result, context = {}) {
  const {
    mode, assist, command, retried = false, credentialHintAdded = false, platform,
    localPath = false, localPaths = [], proxyRetried = false, proxy, proxySource = 'configured',
    pushRetry, pushRetrySkipped,
  } = context
  const confined = isConfinedMode(mode, platform)
  const stdout = typeof result.stdout?.text === 'string' ? result.stdout.text : ''
  const stderr = typeof result.stderr?.text === 'string' ? result.stderr.text : ''
  const text = `${stdout}\n${stderr}`
  // Content from a successful command (for example `git diff`) is not a
  // diagnostic: never classify failure signatures out of its stdout/stderr.
  const failed = !isSuccessfulResult(result)
  const denied = result.sandbox?.denied === true
  const localTransportFailed = failed && localPath && LOCAL_TRANSPORT_FAILURE.test(text)
  const lines = []

  if (confined && localTransportFailed) lines.push(buildLocalTransportHint(localPaths))

  if (confined && failed) {
    const sandboxHint = buildSandboxPathHint(text, denied)
    if (sandboxHint !== undefined) lines.push(sandboxHint)
  }

  const noPermissionHint = failed ? buildNoPermissionHint(text) : undefined
  if (noPermissionHint !== undefined) lines.push(noPermissionHint)

  const networkFailed = isNetworkFailure(result, { command, localPath })
  if (networkFailed) {
    lines.push(buildNetworkHint(proxy))
    if (command === 'push' && pushRetry === undefined && pushRetrySkipped === undefined) {
      lines.push('[hint: push was not retried automatically because no usable proxy was available; after the network recovers, rerun the same command, or supply an explicit proxy ("pushProxy" for a chain trailing push; "-c http.proxy=<proxy-url>" in args).]')
    }
  }

  // buildCredentialHint already supplied the concrete set-url command when it
  // matched a helper failure; do not print the same advice twice.
  if (failed && confined && assist?.skipped === 'non-https-remote' && NETWORK_COMMANDS.has(command) && !credentialHintAdded) {
    lines.push(`[hint: the remote is not HTTPS, so the Host cannot inject a credential; for SSH use your agent/key, or switch the push URL to HTTPS: ${pushUrlAdvice(assist)}.]`)
  }

  if (failed && confined && !localTransportFailed && noPermissionHint === undefined && !credentialHintAdded
      && (AUTH_FAILURE.test(text) || HELPER_FAILURE.test(text))) {
    lines.push('[hint: authentication failed: the sandboxed Git credential helper cannot start (sh.exe cannot create its signal pipe). Save a credential for the host in a full-access session and check that the token is valid; a 403 is a permission problem, not an authentication failure.]')
  }

  if (command === 'push' && pushRetry !== undefined) {
    lines.push(buildPushRetryNote(pushRetry))
  } else if (command === 'push' && pushRetrySkipped !== undefined) {
    lines.push(buildPushRetrySkippedNote(pushRetrySkipped))
  } else if (retried) {
    const stillFailing = !isSuccessfulResult(result)
    if (proxyRetried) {
      const via = proxySourceLabel(proxySource)
      lines.push(stillFailing
        ? `[note: transient network failure; retried once via ${via}, still failing.]`
        : `[note: transient network failure on the first attempt; retried once via ${via} and succeeded.]`)
    } else {
      lines.push(stillFailing
        ? '[note: transient network failure; retried once, still failing.]'
        : '[note: transient network failure on the first attempt; retried once and succeeded.]')
    }
  }

  if (command === 'push' && isPartialPushFailure(result)) {
    lines.push('[partial success: the remote was updated, but the local remote-tracking ref was not updated (exit code 0; stderr contains update_ref failed / cannot lock ref). Rerun fetch later to fix refs/remotes/*; pushed content is unaffected.]')
  }

  return lines.length === 0 ? '' : `\n${lines.join('\n')}`
}
