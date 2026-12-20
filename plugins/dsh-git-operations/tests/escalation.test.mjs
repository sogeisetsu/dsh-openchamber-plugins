import assert from 'node:assert/strict'
import {
  apply,
  approveGitEscalation,
  ESCALATION_TARGETS,
  validateArgs,
  validateEscalationArgs,
} from '../index.js'

let failed = 0
let passed = 0

function test(label, fn) {
  try {
    fn()
    passed += 1
    console.log(`ok - ${label}`)
  } catch (error) {
    failed += 1
    console.error(`not ok - ${label}`)
    console.error(error)
  }
}

async function testAsync(label, fn) {
  try {
    await fn()
    passed += 1
    console.log(`ok - ${label}`)
  } catch (error) {
    failed += 1
    console.error(`not ok - ${label}`)
    console.error(error)
  }
}

const AGENT = { session: { id: 's1' } }
const CONTEXT = { agent: AGENT, callId: 'call-1', signal: new AbortController().signal }

function approvalContext(outcome, calls) {
  return {
    get(key) {
      if (key === 'approval') {
        return {
          request: async (request) => {
            calls.push(request)
            return outcome
          },
        }
      }
      return undefined
    },
  }
}

test('escalation target vocabulary and argument pairing', () => {
  assert.deepEqual(ESCALATION_TARGETS, ['workspace-write', 'danger-full-access'])
  validateEscalationArgs(undefined, undefined)
  validateEscalationArgs('danger-full-access', 'need to write the linked worktree Git directory')
  assert.throws(() => validateEscalationArgs('danger-full-access', undefined), /requires a justification/)
  assert.throws(() => validateEscalationArgs(undefined, 'reason'), /only valid together/)
  assert.throws(() => validateEscalationArgs('danger-full-access', '   '), /non-empty sentence/)
  assert.throws(() => validateEscalationArgs('read-only', 'reason'), /unsupported sandbox_permissions/)
  assert.throws(
    () => validateArgs({ args: ['status'], sandbox_permissions: 'danger-full-access' }),
    /requires a justification/,
  )
})

await testAsync('approveGitEscalation is a no-op for the same or narrower mode', async () => {
  const calls = []
  const ctx = approvalContext('rejected', calls)
  assert.equal(await approveGitEscalation({
    sandboxPermissions: undefined, justification: undefined, effectiveMode: 'workspace-write', ctx, exec: CONTEXT,
  }), 'workspace-write')
  assert.equal(await approveGitEscalation({
    sandboxPermissions: 'workspace-write', justification: 'x', effectiveMode: 'workspace-write', ctx, exec: CONTEXT,
  }), 'workspace-write')
  assert.equal(await approveGitEscalation({
    sandboxPermissions: 'workspace-write', justification: 'x', effectiveMode: 'danger-full-access', ctx, exec: CONTEXT,
  }), 'danger-full-access')
  assert.equal(calls.length, 0)
})

await testAsync('approveGitEscalation routes a wider request through approval and maps outcomes', async () => {
  const calls = []
  const allowed = await approveGitEscalation({
    sandboxPermissions: 'danger-full-access',
    justification: 'write the worktree index outside the workspace',
    effectiveMode: 'workspace-write',
    ctx: approvalContext('allowed-once', calls),
    exec: CONTEXT,
  })
  assert.equal(allowed, 'danger-full-access')
  assert.equal(calls.length, 1)
  assert.deepEqual(Object.keys(calls[0]).sort(), ['agent', 'callId', 'reason', 'signal', 'toolName'])
  assert.equal(calls[0].agent, AGENT)
  assert.equal(calls[0].toolName, 'git')
  assert.equal(calls[0].callId, 'call-1')
  assert.equal(calls[0].signal, CONTEXT.signal)
  assert.match(calls[0].reason, /^escalate sandbox to danger-full-access: /)

  await assert.rejects(
    () => approveGitEscalation({
      sandboxPermissions: 'danger-full-access', justification: 'x', effectiveMode: 'workspace-write',
      ctx: approvalContext('rejected', []), exec: CONTEXT,
    }),
    /the user rejected escalating/,
  )
  await assert.rejects(
    () => approveGitEscalation({
      sandboxPermissions: 'danger-full-access', justification: 'x', effectiveMode: 'workspace-write',
      ctx: approvalContext('cancelled', []), exec: CONTEXT,
    }),
    /was cancelled/,
  )
  await assert.rejects(
    () => approveGitEscalation({
      sandboxPermissions: 'danger-full-access', justification: 'x', effectiveMode: 'workspace-write',
      ctx: approvalContext('unavailable', []), exec: CONTEXT,
    }),
    /no approval channel is available/,
  )
  await assert.rejects(
    () => approveGitEscalation({
      sandboxPermissions: 'danger-full-access', justification: 'x', effectiveMode: 'workspace-write',
      ctx: { get: () => undefined }, exec: CONTEXT,
    }),
    /no approval service is composed/,
  )
  await assert.rejects(
    () => approveGitEscalation({
      sandboxPermissions: 'danger-full-access', justification: 'x', effectiveMode: 'workspace-write',
      ctx: approvalContext('allowed-once', []), exec: {},
    }),
    /no agent/,
  )
})

await testAsync('approveGitEscalation rejects unsupported combinations', async () => {
  // read-only -> workspace-write asks for approval and succeeds when allowed.
  const calls = []
  assert.equal(await approveGitEscalation({
    sandboxPermissions: 'workspace-write', justification: 'need workspace write', effectiveMode: 'read-only',
    ctx: approvalContext('allowed-once', calls), exec: CONTEXT,
  }), 'workspace-write')
  assert.equal(calls.length, 1)
  await assert.rejects(
    () => approveGitEscalation({
      sandboxPermissions: 'danger-full-access', justification: 'x', effectiveMode: undefined,
      ctx: approvalContext('allowed-once', []), exec: CONTEXT,
    }),
    /requires a sandbox policy/,
  )
})

function fakeToolContext(options) {
  const state = { executions: 0, requests: [], tool: undefined }
  apply({
    get(key) {
      if (key === 'sandboxPolicy') {
        return { resolve: () => ({ mode: 'workspace-write', workspaceRoot: process.cwd() }) }
      }
      if (key === 'approval') {
        return {
          request: async (request) => {
            state.approvalRequest = request
            if (options.throwOnApproval) throw new Error('approval channel broke')
            return options.outcome ?? 'allowed-once'
          },
        }
      }
      return undefined
    },
    systemPrompt: { section() {} },
    tools: { register(tool) { state.tool = tool } },
    workingDirectory: { ensure: async () => process.cwd() },
    shell: {
      sandboxMode: 'workspace-write',
      resolve: (request) => {
        state.requests.push(request)
        return request
      },
      execute: async () => ({
        result: async () => {
          state.executions += 1
          return { stdout: { text: '' }, stderr: { text: '' }, exitCode: 0 }
        },
      }),
    },
  }, { workspaceProvisioning: 'off' })
  return state
}

await testAsync('git tool escalation widens the policy for this call after approval', async () => {
  const state = fakeToolContext({ outcome: 'allowed-once' })
  const text = await state.tool.execute({
    args: ['status', '--short'],
    sandbox_permissions: 'danger-full-access',
    justification: 'write the worktree index outside the workspace',
  }, CONTEXT)
  assert.equal(state.executions, 1)
  assert.equal(state.approvalRequest.toolName, 'git')
  assert.equal(state.approvalRequest.callId, 'call-1')
  assert.equal(state.requests[0].sandboxPolicy.mode, 'danger-full-access')
  assert.equal(text, '(no output)')
})

await testAsync('git tool escalation rejected or unavailable runs nothing', async () => {
  for (const options of [{ outcome: 'rejected' }, { outcome: 'cancelled' }, { outcome: 'unavailable' }, { throwOnApproval: true }]) {
    const state = fakeToolContext(options)
    await assert.rejects(
      () => state.tool.execute({
        args: ['status'],
        sandbox_permissions: 'danger-full-access',
        justification: 'reason',
      }, CONTEXT),
      /escalat|approval/,
    )
    assert.equal(state.executions, 0)
    assert.equal(state.requests.length, 0)
  }
})

await testAsync('git tool without sandbox_permissions never asks for approval', async () => {
  const state = fakeToolContext({ outcome: 'rejected' })
  await state.tool.execute({ args: ['status'] }, CONTEXT)
  assert.equal(state.approvalRequest, undefined)
  assert.equal(state.requests[0].sandboxPolicy.mode, 'workspace-write')
})

console.log(`\n${passed} passed, ${failed} failed`)
if (failed > 0) process.exitCode = 1
