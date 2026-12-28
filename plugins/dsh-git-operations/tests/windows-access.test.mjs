import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import {
  canonicalPath,
  collectGitAccessTargets,
  discoverLinkedWorktreeGitDirs,
  ensureDirectoryUserAccess,
  ensureExternalGitDirectories,
  hasCapabilityAce,
  hasLowLabel,
  hasUserFullControl,
  parseIcaclsAceEntries,
  provisionLinkedWorktreeAccess,
  provisionWorkspaceRootAccess,
  resolveWorkspaceProvisioning,
  runSandboxAccessHelper,
  workspaceWriteSid,
} from '../index.js'
import { buildSandboxPathHint } from '../index.js'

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

const IDENTITY = { sid: 'S-1-5-21-1-2-3-1001', name: 'SU-DESK\\suyue', sidLower: 's-1-5-21-1-2-3-1001', nameLower: 'su-desk\\suyue' }
const CAP_SID = 'S-1-4-12345-67890'

const aclText = (path, { user = true, capability = '', low = true } = {}) => [
  `${path} Everyone:(I)(CI)(DENY)(DC)`,
  ...(capability === '' ? [] : [`         ${capability}:(OI)(CI)(W,D,DC)`]),
  ...(user ? ['         SU-DESK\\suyue:(F)'] : ['         BUILTIN\\Users:(I)(RX)']),
  ...(low ? ['         Mandatory Label\\Low Mandatory Level:(I)(OI)(CI)(NW)'] : []),
  '',
].join('\n')

function fakeRun(state) {
  const calls = []
  const run = async (file, args) => {
    calls.push({ file, args })
    if (file === 'whoami') {
      const stdout = '"SU-DESK\\suyue","S-1-5-21-1-2-3-1001"\r\n'
      return { ok: true, stdout, stderr: '', output: stdout }
    }
    if (file === 'icacls') {
      const output = state.acl(args[0])
      return { ok: true, stdout: output, stderr: '', output }
    }
    return { ok: false, stdout: '', stderr: `unexpected ${file}`, output: `unexpected ${file}` }
  }
  return { run, calls }
}

test('resolveWorkspaceProvisioning defaults to auto and only off disables it', () => {
  assert.equal(resolveWorkspaceProvisioning(), 'auto')
  assert.equal(resolveWorkspaceProvisioning({}), 'auto')
  assert.equal(resolveWorkspaceProvisioning({ workspaceProvisioning: 'off' }), 'off')
  assert.equal(resolveWorkspaceProvisioning({ workspaceProvisioning: 'nope' }), 'auto')
})

test('workspaceWriteSid mirrors the canonical-path DSH derivation', () => {
  const root = mkdtempSync(join(tmpdir(), 'dsh-wa-sid-'))
  try {
    const canonical = canonicalPath(root)
    const digest = createHash('sha256').update(canonical, 'utf8').digest()
    const expected = `S-1-4-${(digest.readUInt32LE(0) % (2 ** 30 - 1)) + 1}-${(digest.readUInt32LE(4) % (2 ** 30 - 1)) + 1}`
    assert.equal(workspaceWriteSid(root), expected)
    assert.match(workspaceWriteSid(root), /^S-1-4-\d+-\d+$/)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('parseIcaclsAceEntries and ACL classifiers recognize grants, denies, and labels', () => {
  const path = 'C:\\work'
  const output = aclText(path, { capability: CAP_SID })
  const entries = parseIcaclsAceEntries(path, output)
  assert.ok(entries.length >= 4)
  assert.equal(hasUserFullControl(entries, IDENTITY), true)
  assert.equal(hasUserFullControl(entries, { ...IDENTITY, sidLower: 's-1-5-21-9', nameLower: 'other\\user' }), false)
  assert.equal(hasCapabilityAce(entries, CAP_SID), true)
  assert.equal(hasCapabilityAce(entries, 'S-1-4-999-1'), false)
  assert.equal(hasLowLabel(output), true)
  assert.equal(hasLowLabel('SU-DESK\\suyue:(F)'), false)
  const denied = [
    `${path} Everyone:(CI)(DENY)(DC)`,
    '         S-1-4-12345-67890:(OI)(CI)(DENY)(W,D,DC)',
    '         SU-DESK\\suyue:(F)',
  ].join('\n')
  assert.equal(hasCapabilityAce(parseIcaclsAceEntries(path, denied), CAP_SID), false)
  const nonInheritable = [
    `${path} SU-DESK\\suyue:(F)`,
    '         S-1-4-12345-67890:(W,D,DC)',
  ].join('\n')
  assert.equal(hasCapabilityAce(parseIcaclsAceEntries(path, nonInheritable), CAP_SID), false)
})

test('ensureDirectoryUserAccess grants missing WRITE_OWNER via the helper and verifies icacls', async () => {
  let granted = false
  const state = { acl: () => aclText('C:\\work', { user: granted }) }
  const { run, calls } = fakeRun(state)
  const helperCalls = []
  const runHelper = async (entries) => {
    helperCalls.push(entries)
    granted = true
    return { ok: true, results: entries.map((entry) => ({ path: entry.path, userAccess: 'granted', error: null })) }
  }
  const result = await ensureDirectoryUserAccess('C:\\work', { run, identity: IDENTITY, runHelper })
  assert.equal(result.ok, true)
  assert.equal(result.changed, true)
  assert.equal(result.status, 'granted')
  assert.equal(helperCalls.length, 1)
  assert.deepEqual(helperCalls[0], [{ path: 'C:\\work', ensureUserAccess: true }])
  assert.equal(calls.filter((call) => call.file === 'icacls').length, 2)
})

test('ensureDirectoryUserAccess reports missing WRITE_DAC and helper failures', async () => {
  const state = { acl: () => aclText('C:\\work', { user: false }) }
  const { run } = fakeRun(state)
  const missingDac = await ensureDirectoryUserAccess('C:\\work', {
    run,
    identity: IDENTITY,
    runHelper: async (entries) => ({ ok: true, results: entries.map((entry) => ({ path: entry.path, userAccess: 'missing-write-dac', error: null })) }),
  })
  assert.equal(missingDac.ok, false)
  assert.match(missingDac.error, /WRITE_DAC/)
  const helperFailed = await ensureDirectoryUserAccess('C:\\work', {
    run,
    identity: IDENTITY,
    runHelper: async () => ({ ok: false, results: [], error: 'spawn failed' }),
  })
  assert.equal(helperFailed.ok, false)
  assert.match(helperFailed.error, /spawn failed/)
})

test('provisionWorkspaceRootAccess skips once the cache records success and returns notes data', async () => {
  let granted = false
  const state = { acl: () => aclText('C:\\work', { user: granted }) }
  const { run, calls } = fakeRun(state)
  const cache = new Map()
  let helperCalls = 0
  const runHelper = async (entries) => {
    helperCalls += 1
    granted = true
    return { ok: true, results: entries.map((entry) => ({ path: entry.path, userAccess: 'granted', error: null })) }
  }
  const first = await provisionWorkspaceRootAccess({ workspaceRoot: 'C:\\work', platform: 'win32', run, identity: IDENTITY, runHelper, cache })
  assert.equal(first.ok, true)
  assert.equal(first.changed, true)
  const count = calls.length
  const second = await provisionWorkspaceRootAccess({ workspaceRoot: 'C:\\work', platform: 'win32', run, identity: IDENTITY, runHelper, cache })
  assert.equal(second.ok, true)
  assert.equal(second.changed, false)
  assert.equal(calls.length, count)
  assert.equal(helperCalls, 1)
  assert.equal((await provisionWorkspaceRootAccess({ workspaceRoot: 'C:\\work', platform: 'linux' })).applicable, false)
})

function makeWorktreeFixture() {
  const base = mkdtempSync(join(tmpdir(), 'dsh-wa-wt-'))
  const repo = join(base, 'main')
  const common = join(repo, '.git')
  const admin = join(common, 'worktrees', 'wt')
  const worktree = join(base, 'wt')
  mkdirSync(join(common, 'objects', 'ab'), { recursive: true })
  mkdirSync(join(common, 'refs', 'heads'), { recursive: true })
  mkdirSync(admin, { recursive: true })
  mkdirSync(worktree, { recursive: true })
  writeFileSync(join(common, 'HEAD'), 'ref: refs/heads/main\n')
  writeFileSync(join(common, 'refs', 'heads', 'main'), '1111111111111111111111111111111111111111\n')
  writeFileSync(join(common, 'objects', 'ab', 'cdef'), 'object-bytes')
  writeFileSync(join(admin, 'commondir'), '../..\n')
  writeFileSync(join(admin, 'gitdir'), `${worktree}\\.git\n`)
  writeFileSync(join(admin, 'index'), 'index-bytes')
  writeFileSync(join(worktree, '.git'), `gitdir: ${admin}\n`)
  return { base, repo, common, admin, worktree }
}

test('discoverLinkedWorktreeGitDirs validates a linked worktree and rejects plain layouts', () => {
  const fixture = makeWorktreeFixture()
  try {
    const layout = discoverLinkedWorktreeGitDirs(fixture.worktree, fixture.worktree)
    assert.ok(layout)
    assert.equal(layout.commonDir.toLowerCase(), canonicalPath(fixture.common).toLowerCase())
    assert.equal(layout.gitDir.toLowerCase(), canonicalPath(fixture.admin).toLowerCase())
    assert.equal(layout.externalDirs.length, 2)
    assert.equal(discoverLinkedWorktreeGitDirs(fixture.repo, fixture.repo), undefined)
    writeFileSync(join(fixture.admin, 'gitdir'), `${fixture.repo}\\.git\n`)
    assert.equal(discoverLinkedWorktreeGitDirs(fixture.worktree, fixture.worktree), undefined)
  } finally {
    rmSync(fixture.base, { recursive: true, force: true })
  }
})

test('collectGitAccessTargets keeps directories and non-object files but skips loose object files', () => {
  const fixture = makeWorktreeFixture()
  try {
    const targets = collectGitAccessTargets([fixture.admin, fixture.common])
    const byKey = new Map(targets.map((target) => [target.path.toLowerCase(), target]))
    assert.equal(byKey.get(canonicalPath(fixture.admin).toLowerCase())?.directory, true)
    assert.equal(byKey.get(canonicalPath(join(fixture.common, 'objects')).toLowerCase())?.directory, true)
    assert.equal(byKey.get(canonicalPath(join(fixture.common, 'objects', 'ab')).toLowerCase())?.directory, true)
    assert.equal(byKey.has(canonicalPath(join(fixture.common, 'objects', 'ab', 'cdef')).toLowerCase()), false)
    assert.equal(byKey.get(canonicalPath(join(fixture.admin, 'index')).toLowerCase())?.directory, false)
    assert.equal(byKey.get(canonicalPath(join(fixture.common, 'refs', 'heads', 'main')).toLowerCase())?.directory, false)
  } finally {
    rmSync(fixture.base, { recursive: true, force: true })
  }
})

await testAsync('provisionLinkedWorktreeAccess grants the external tree once and caches it', async () => {
  const fixture = makeWorktreeFixture()
  try {
    let granted = false
    const state = {
      acl: (path) => aclText(path, {
        user: granted,
        capability: granted ? workspaceWriteSid(fixture.worktree) : '',
        low: granted,
      }),
    }
    const { run, calls } = fakeRun(state)
    const helperCalls = []
    const runHelper = async (entries) => {
      helperCalls.push(entries)
      granted = true
      return {
        ok: true,
        results: entries.map((entry) => ({
          path: entry.path,
          directory: entry.directory,
          userAccess: 'skipped',
          capability: 'granted+label',
          label: 'set',
          error: null,
        })),
      }
    }
    const cache = new Map()
    const result = await provisionLinkedWorktreeAccess({
      workspaceRoot: fixture.worktree,
      workdir: fixture.worktree,
      platform: 'win32',
      run,
      runHelper,
      cache,
      marker: false,
    })
    assert.equal(result.ok, true)
    assert.equal(result.changed, true)
    assert.equal(result.applicable, true)
    assert.equal(result.directories.length, 2)
    assert.equal(helperCalls.length, 1)
    assert.ok(helperCalls[0].length >= 8)
    assert.equal(helperCalls[0].every((entry) => entry.capabilitySid === workspaceWriteSid(fixture.worktree)), true)
    assert.equal(helperCalls[0].some((entry) => entry.path.toLowerCase().endsWith('ab\\cdef') || entry.path.toLowerCase().endsWith('ab/cdef')), false)
    assert.equal(result.entries, helperCalls[0].length)
    const readCount = calls.length
    assert.equal(calls.filter((call) => call.file === 'whoami').length, 1)
    const second = await provisionLinkedWorktreeAccess({
      workspaceRoot: fixture.worktree,
      workdir: fixture.worktree,
      platform: 'win32',
      run,
      runHelper,
      cache,
      marker: false,
    })
    assert.equal(second.ok, true)
    assert.equal(second.changed, false)
    assert.equal(helperCalls.length, 1)
    assert.equal(calls.length, readCount)
    assert.equal(calls.filter((call) => call.file === 'whoami').length, 1)
  } finally {
    rmSync(fixture.base, { recursive: true, force: true })
  }
})

await testAsync('ensureExternalGitDirectories fails when the capability grant cannot be verified', async () => {
  const fixture = makeWorktreeFixture()
  try {
    const root = canonicalPath(fixture.common)
    const state = { acl: (path) => aclText(path, { user: true, capability: '', low: true }) }
    const { run } = fakeRun(state)
    const runHelper = async (entries) => ({
      ok: true,
      results: entries.map((entry) => ({ path: entry.path, error: null })),
    })
    const result = await ensureExternalGitDirectories([root], {
      platform: 'win32',
      capabilitySid: CAP_SID,
      run,
      identity: IDENTITY,
      runHelper,
      marker: false,
    })
    assert.equal(result.ok, false)
    assert.equal(result.changed, true)
    assert.match(result.error, /capability grant could not be verified/)
  } finally {
    rmSync(fixture.base, { recursive: true, force: true })
  }
})

await testAsync('ensureExternalGitDirectories trusts a marker only after re-checking root ACLs', async () => {
  const fixture = makeWorktreeFixture()
  try {
    const root = canonicalPath(fixture.common)
    const markerPath = join(fixture.base, 'marker.json')
    let granted = false
    const state = { acl: (path) => aclText(path, { user: granted, capability: granted ? CAP_SID : '', low: granted }) }
    const { run } = fakeRun(state)
    let helperCalls = 0
    const runHelper = async (entries) => {
      helperCalls += 1
      granted = true
      return { ok: true, results: entries.map((entry) => ({ path: entry.path, error: null })) }
    }
    const first = await ensureExternalGitDirectories([root], {
      platform: 'win32', capabilitySid: CAP_SID, run, identity: IDENTITY, runHelper, markerPath,
    })
    assert.equal(first.ok, true)
    assert.equal(first.changed, true)
    assert.equal(existsSync(markerPath), true)
    assert.equal(helperCalls, 1)
    const second = await ensureExternalGitDirectories([root], {
      platform: 'win32', capabilitySid: CAP_SID, run, identity: IDENTITY, runHelper, markerPath, cache: new Map(),
    })
    assert.equal(second.ok, true)
    assert.equal(second.changed, false)
    assert.equal(second.status, 'present')
    assert.equal(helperCalls, 1)
    granted = false
    const third = await ensureExternalGitDirectories([root], {
      platform: 'win32', capabilitySid: CAP_SID, run, identity: IDENTITY, runHelper, markerPath, cache: new Map(),
    })
    assert.equal(third.ok, true)
    assert.equal(third.changed, true)
    assert.equal(helperCalls, 2)
  } finally {
    rmSync(fixture.base, { recursive: true, force: true })
  }
})

await testAsync('runSandboxAccessHelper short-circuits an empty request', async () => {
  assert.deepEqual(await runSandboxAccessHelper([]), { ok: true, results: [] })
})

test('sandbox path hint names linked-worktree Git directories and the provisioning config', () => {
  const hint = buildSandboxPathHint("fatal: Unable to create 'E:/repo/.git/worktrees/wt/index.lock': Permission denied\n")
  assert.match(hint, /linked worktree/)
  assert.match(hint, /workspaceProvisioning/)
  assert.match(hint, /index\.lock/)
  assert.match(hint, /integrity label and DACL/)
  assert.match(hint, /danger-full-access/)
})

console.log(`\n${passed} passed, ${failed} failed`)
if (failed > 0) process.exitCode = 1
