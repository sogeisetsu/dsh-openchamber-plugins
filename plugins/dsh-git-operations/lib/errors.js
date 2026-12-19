/**
 * Shared error helpers for aborts and wrapped tool failures.
 */

export function abortError() {
  const error = new Error('tool call aborted')
  error.name = 'AbortError'
  return error
}

export function wrapFailure(error) {
  const detail = error instanceof Error ? error.message : String(error)
  const wrapped = new Error(`git: ${detail}`)
  wrapped.cause = error
  return wrapped
}
