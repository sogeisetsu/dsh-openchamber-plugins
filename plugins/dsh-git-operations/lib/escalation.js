/**
 * One-shot sandbox escalation for the git tool.
 *
 * Mirrors the shared escalation vocabulary used by DSH's other sandboxed
 * tools without importing them: `sandbox_permissions` plus `justification`
 * request a strictly wider mode for this one call, resolved through
 * `ctx.get('approval').request(...)` before anything executes. A request for
 * the effective mode or a narrower mode is a no-op; a wider request never runs
 * without an `allowed-once` approval.
 */

export const ESCALATION_TARGETS = ['workspace-write', 'danger-full-access']

const WIDER_MODES = {
  'read-only': ['workspace-write', 'danger-full-access'],
  'workspace-write': ['danger-full-access'],
}

/** Validate the argument pairing before any policy or approval work. */
export function validateEscalationArgs(sandboxPermissions, justification) {
  if (sandboxPermissions !== undefined && justification === undefined) {
    throw new Error('invalid escalation: sandbox_permissions requires a justification')
  }
  if (justification !== undefined && sandboxPermissions === undefined) {
    throw new Error('invalid escalation: justification is only valid together with sandbox_permissions')
  }
  if (justification !== undefined && justification.trim() === '') {
    throw new Error('invalid justification: expected a non-empty sentence')
  }
  if (sandboxPermissions !== undefined && !ESCALATION_TARGETS.includes(sandboxPermissions)) {
    throw new Error(`invalid escalation: unsupported sandbox_permissions "${String(sandboxPermissions)}"`)
  }
}

/**
 * Resolve one escalation request through the Host approval service. Returns
 * the effective mode for this call (possibly widened); throws on invalid,
 * rejected, cancelled, or unavailable requests before Git runs.
 */
export async function approveGitEscalation(options) {
  const {
    sandboxPermissions, justification, effectiveMode, ctx, exec,
    toolName = 'git',
  } = options
  validateEscalationArgs(sandboxPermissions, justification)
  if (sandboxPermissions === undefined) return effectiveMode
  if (effectiveMode === undefined) {
    throw new Error(`sandbox escalation to "${sandboxPermissions}" requires a sandbox policy`)
  }
  if (sandboxPermissions === effectiveMode
    || (WIDER_MODES[sandboxPermissions] ?? []).includes(effectiveMode)) {
    return effectiveMode
  }
  if (!(WIDER_MODES[effectiveMode] ?? []).includes(sandboxPermissions)) {
    throw new Error(`unsupported sandbox escalation from "${effectiveMode}" to "${sandboxPermissions}"`)
  }
  const approver = typeof ctx.get === 'function' ? ctx.get('approval') : undefined
  if (approver === undefined || typeof approver.request !== 'function') {
    throw new Error(`sandbox escalation to "${sandboxPermissions}" requires approval, but no approval service is composed`)
  }
  if (exec?.agent === undefined) {
    throw new Error(`sandbox escalation to "${sandboxPermissions}" requires approval, but the call has no agent to route it through`)
  }
  const reason = `escalate sandbox to ${sandboxPermissions}: ${justification}`
  let outcome
  try {
    outcome = await approver.request({
      agent: exec.agent,
      toolName,
      callId: exec.callId,
      reason,
      ...(exec.signal === undefined ? {} : { signal: exec.signal }),
    })
  } catch (error) {
    if (exec.signal?.aborted) throw error
    throw new Error(`sandbox escalation to "${sandboxPermissions}" failed: ${error instanceof Error ? error.message : String(error)}`)
  }
  switch (outcome) {
    case 'allowed-once':
      return sandboxPermissions
    case 'rejected':
      throw new Error(`the user rejected escalating this Git operation to "${sandboxPermissions}"; it stays denied, so stop and explain instead of working around it`)
    case 'cancelled':
      if (exec.signal?.aborted) exec.signal.throwIfAborted()
      throw new Error(`approval for escalating to "${sandboxPermissions}" was cancelled`)
    case 'unavailable':
      throw new Error(`sandbox escalation to "${sandboxPermissions}" requires approval, but no approval channel is available`)
    default:
      throw new Error(`approval for escalating to "${sandboxPermissions}" returned an unknown outcome: ${String(outcome)}`)
  }
}
