/**
 * Result rendering and the single credential-redacting output boundary.
 */

import { COMPACTED_OUTPUT_MARKER } from './compaction.js'
import { redactRemoteUrls } from './urls.js'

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
    parts.push(`[sandbox: file access denied under ${result.sandbox.mode} mode; the sandbox cannot write this path]`)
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
  const value = typeof text === 'string' ? text : String(text ?? '')
  // Redaction only changes URL authorities that contain userinfo, and every
  // such authority contains '@'. Skip the global regex pass for large outputs
  // that cannot contain a credential-bearing URL.
  if (!value.includes('@')) return value
  return redactRemoteUrls(value)
}
