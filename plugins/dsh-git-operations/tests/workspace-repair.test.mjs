import assert from 'node:assert/strict'
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import {
  collectTargets,
  hasLowLabel,
  isInside,
  repairWorkspaceLabels,
} from '../assets/repair-workspace-labels.mjs'
import {
  apply,
  inject,
  name,
  CANDIDATE,
  ASSETS_DIR,
  SKILL_NAME,
} from '../workspace-repair-skill.js'

let failed = 0
let passed = 0

const accessResults = (status) => async (entries) => ({
  ok: true,
  results: entries.map((entry) => ({ path: entry.path, userAccess: status, error: null })),
})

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

function fakeSkillsContext() {
  const state = { factory: undefined }
  apply({
    skills: {
      registerProvider(create) {
        state.factory = create
      },
    },
  })
  assert.equal(typeof state.factory, 'function')
  return state.factory({
    signal: new AbortController().signal,
    invalidate() {},
  })
}

test('repair skill provider exposes the broad Windows workspace metadata', () => {
  assert.equal(name, 'windows-workspace-write-repair')
  assert.deepEqual(inject, ['skills'])
  assert.equal(SKILL_NAME, 'windows-workspace-write-repair')
  assert.equal(CANDIDATE.source, 'bundled')
  assert.equal(CANDIDATE.rank, 600)
  assert.equal(CANDIDATE.invocation.modelInvocable, true)
  assert.equal(CANDIDATE.invocation.userInvocable, true)
  assert.ok(CANDIDATE.description.length <= 500, 'description must fit DSH catalogDescriptionMaxLength')
  for (const pattern of [
    /Access is denied/,
    /Permission denied/,
    /unable to unlink old/,
    /workspace-write/,
    /shell/,
    /build tools/,
    /not only the bundled git tool/,
  ]) {
    assert.match(CANDIDATE.description, pattern)
  }
  assert.doesNotMatch(CANDIDATE.description, /[\u4e00-\u9fff]/)
})

test('repair skill resources point at the body and repair script', () => {
  assert.equal(CANDIDATE.resourceBase.kind, 'directory')
  assert.equal(CANDIDATE.resourceBase.path, ASSETS_DIR)
  assert.equal(existsSync(join(ASSETS_DIR, 'repair-workspace-labels.mjs')), true)
  assert.equal(existsSync(join(ASSETS_DIR, 'windows-workspace-write-repair.md')), true)
})

await testAsync('repair skill get returns the body and stays dependency-free', async () => {
  const provider = fakeSkillsContext()
  const [candidate] = await provider.list({})
  assert.equal(candidate.name, SKILL_NAME)
  const definition = await provider.get(candidate, {})
  assert.equal(definition.provider, 'workspace-write-repair')
  assert.equal(definition.source, 'bundled')
  assert.deepEqual(definition.resourceBase, CANDIDATE.resourceBase)
  assert.match(definition.content, /repair-workspace-labels\.mjs/)
  assert.match(definition.content, /--apply/)
  assert.match(definition.content, /Mandatory Label/)
  assert.match(definition.content, /full-access/)
})

test('repair module helpers recognize labels and workspace boundaries', () => {
  assert.equal(hasLowLabel('Mandatory Label\\Low Mandatory Level:(I)(NW)'), true)
  assert.equal(hasLowLabel('BUILTIN\\Users:(I)(RX)'), false)
  const root = join(tmpdir(), 'ws-repair-boundary')
  assert.equal(isInside(root, join(root, 'a')), true)
  assert.equal(isInside(root, join(root, '..', 'outside')), false)
})

await testAsync('repair module rejects targets outside the root and unsupported platforms', async () => {
  const root = mkdtempSync(join(tmpdir(), 'ws-repair-test-'))
  try {
    mkdirSync(join(root, 'nested'))
    writeFileSync(join(root, 'a.txt'), 'a')
    writeFileSync(join(root, 'nested', 'b.txt'), 'b')
    assert.throws(() => collectTargets(root, [join(root, '..', 'outside')]), /outside the workspace root/)
    const unsupported = await repairWorkspaceLabels({ root, platform: 'linux', apply: false })
    assert.equal(unsupported.supported, false)
    assert.match(unsupported.error, /only exist on Windows/)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

if (process.platform === 'win32') {
  await testAsync('repair module dry-run inventories a workspace with injected icacls', async () => {
    const root = mkdtempSync(join(tmpdir(), 'ws-repair-test-'))
    try {
      mkdirSync(join(root, 'nested'))
      writeFileSync(join(root, 'a.txt'), 'a')
      writeFileSync(join(root, 'nested', 'b.txt'), 'b')
      const { items } = collectTargets(root, [root])
      assert.ok(items.length >= 3)
      const calls = []
      const runIcacls = async (args) => {
        calls.push(args)
        return { ok: true, output: 'Mandatory Label\\Low Mandatory Level:(I)(NW)' }
      }
      const summary = await repairWorkspaceLabels({
        root,
        targets: [root],
        apply: false,
        runIcacls,
        runAccessHelper: accessResults('ok'),
      })
      assert.equal(summary.supported, true)
      assert.equal(summary.dryRun, true)
      assert.ok(summary.checked >= 3)
      assert.equal(summary.accessChecked, 2)
      assert.equal(summary.accessMissing, 0)
      assert.equal(summary.accessFailed, 0)
      assert.equal(summary.repaired, 0)
      assert.equal(summary.failed, 0)
      assert.equal(summary.missing, 0)
      assert.equal(calls.length, items.length)
      for (const item of summary.items) {
        assert.ok(['ok', 'would-repair'].includes(item.action))
      }
    } finally {
      rmSync(root, { recursive: true, force: true })
    }
  })

  await testAsync('repair module apply grants and labels missing items and verifies them', async () => {
    const root = mkdtempSync(join(tmpdir(), 'ws-repair-test-'))
    try {
      const file = join(root, 'a.txt')
      writeFileSync(file, 'a')
      const patched = new Set()
      const calls = []
      const runIcacls = async (args) => {
        calls.push(args)
        if (args.length === 1) {
          return {
            ok: true,
            output: patched.has(args[0])
              ? 'Mandatory Label\\Low Mandatory Level:(I)(NW)'
              : 'BUILTIN\\Users:(I)(RX)',
          }
        }
        if (args[1] === '/grant') {
          assert.match(args[2], /^\*S-1-\d+/)
          assert.match(args[2], /:\(F\)$/)
          return { ok: true, output: 'Successfully processed 1 files' }
        }
        if (args[1] === '/setintegritylevel') {
          assert.ok(args[2] === 'L' || args[2] === '(OI)(CI)L')
          patched.add(args[0])
          return { ok: true, output: 'Successfully processed 1 files' }
        }
        throw new Error(`unexpected icacls args: ${args.join(' ')}`)
      }
      const summary = await repairWorkspaceLabels({
        root, targets: [root, file], apply: true, runIcacls,
        userSid: 'S-1-5-21-0-0-0-1000',
        runAccessHelper: accessResults('present'),
      })
      assert.equal(summary.failed, 0)
      assert.equal(summary.repaired, summary.missing)
      assert.equal(summary.accessChecked, 1)
      assert.equal(summary.accessRepaired, 0)
      assert.ok(summary.repaired >= 2)
      assert.ok(calls.some((args) => args[1] === '/setintegritylevel' && args[2] === '(OI)(CI)L'))
      assert.ok(calls.some((args) => args[1] === '/setintegritylevel' && args[2] === 'L'))
      for (const item of summary.items) {
        assert.equal(item.action, 'repaired')
      }
    } finally {
      rmSync(root, { recursive: true, force: true })
    }
  })

  await testAsync('repair module dry-run reports directories whose effective write rights are missing', async () => {
    const root = mkdtempSync(join(tmpdir(), 'ws-repair-test-'))
    try {
      mkdirSync(join(root, 'nested'))
      const runIcacls = async () => ({ ok: true, output: 'Mandatory Label\\Low Mandatory Level:(I)(NW)' })
      const summary = await repairWorkspaceLabels({
        root,
        targets: [root],
        apply: false,
        runIcacls,
        runAccessHelper: async (entries) => ({
          ok: true,
          results: entries.map((entry, index) => ({
            path: entry.path,
            userAccess: index === 0 ? 'missing-write-owner' : 'ok',
            error: null,
          })),
        }),
      })
      assert.equal(summary.accessChecked, 2)
      assert.equal(summary.accessMissing, 1)
      assert.equal(summary.accessFailed, 1)
      assert.equal(summary.items.find((item) => item.isDirectory)?.access, 'missing-write-owner')
    } finally {
      rmSync(root, { recursive: true, force: true })
    }
  })

  await testAsync('repair module apply skips the user grant when the access helper already granted it', async () => {
    const root = mkdtempSync(join(tmpdir(), 'ws-repair-test-'))
    try {
      const file = join(root, 'a.txt')
      writeFileSync(file, 'a')
      const grants = []
      const labeled = new Set()
      const runIcacls = async (args) => {
        if (args.length === 1) {
          return { ok: true, output: labeled.has(args[0]) ? 'Mandatory Label\\Low Mandatory Level:(I)(NW)' : 'SU-DESK\\suyue:(F)' }
        }
        if (args[1] === '/grant') {
          grants.push(args[0])
          return { ok: true, output: 'Successfully processed 1 files' }
        }
        if (args[1] === '/setintegritylevel') {
          labeled.add(args[0])
          return { ok: true, output: 'Successfully processed 1 files' }
        }
        return { ok: false, output: `unexpected ${args.join(' ')}` }
      }
      const summary = await repairWorkspaceLabels({
        root,
        targets: [root],
        apply: true,
        runIcacls,
        userSid: 'S-1-5-21-0-0-0-1000',
        runAccessHelper: accessResults('granted'),
      })
      assert.equal(summary.failed, 0)
      assert.equal(summary.accessRepaired, 1)
      assert.deepEqual(grants, [file])
    } finally {
      rmSync(root, { recursive: true, force: true })
    }
  })

  await testAsync('repair module reports access helper failures separately from label failures', async () => {
    const root = mkdtempSync(join(tmpdir(), 'ws-repair-test-'))
    try {
      const summary = await repairWorkspaceLabels({
        root,
        targets: [root],
        apply: false,
        runIcacls: async () => ({ ok: true, output: 'Mandatory Label\\Low Mandatory Level:(I)(NW)' }),
        runAccessHelper: async () => ({ ok: false, results: [], error: 'powershell unavailable' }),
      })
      assert.equal(summary.failed, 0)
      assert.equal(summary.accessError, 'powershell unavailable')
      assert.equal(summary.accessFailed, 1)
    } finally {
      rmSync(root, { recursive: true, force: true })
    }
  })
}

console.log(`\n${passed} passed, ${failed} failed`)
if (failed > 0) process.exitCode = 1
