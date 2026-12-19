import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { apply, inject, name, CANDIDATE, ASSETS_DIR, SKILL_NAME } from '../skill.js'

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
  const provider = state.factory({
    signal: new AbortController().signal,
    invalidate() {},
  })
  return provider
}

test('skill plugin exports a kebab-case unique name and injects skills', () => {
  assert.equal(name, 'git-usage-report')
  assert.deepEqual(inject, ['skills'])
  assert.equal(SKILL_NAME, 'git-usage-report')
  assert.match(SKILL_NAME, /^[a-z0-9]+(?:-[a-z0-9]+)*$/)
})

test('candidate describes a bundled, model- and user-invocable skill', () => {
  assert.equal(CANDIDATE.name, SKILL_NAME)
  assert.equal(CANDIDATE.provider, 'git-tool')
  assert.equal(CANDIDATE.source, 'bundled')
  assert.equal(CANDIDATE.rank, 600)
  assert.equal(CANDIDATE.invocation.modelInvocable, true)
  assert.equal(CANDIDATE.invocation.userInvocable, true)
  assert.ok(CANDIDATE.description.length > 40)
  assert.match(CANDIDATE.description, /git/)
})

test('resource base points at the packaged assets directory', () => {
  assert.equal(CANDIDATE.resourceBase.kind, 'directory')
  assert.equal(CANDIDATE.resourceBase.path, ASSETS_DIR)
  assert.ok(ASSETS_DIR.endsWith('assets') || ASSETS_DIR.endsWith('assets\\') || ASSETS_DIR.endsWith('assets/'))
  assert.equal(existsSync(join(ASSETS_DIR, 'analyze-git-usage.mjs')), true)
  assert.equal(existsSync(join(ASSETS_DIR, 'git-usage-report.md')), true)
})

await testAsync('list returns exactly one candidate', async () => {
  const provider = fakeSkillsContext()
  const list = await provider.list({})
  assert.equal(Array.isArray(list), true)
  assert.equal(list.length, 1)
  assert.equal(list[0].name, SKILL_NAME)
  assert.equal(list[0].locator, CANDIDATE.locator)
})

await testAsync('get returns the skill body and keeps the resource base', async () => {
  const provider = fakeSkillsContext()
  const [candidate] = await provider.list({})
  const definition = await provider.get(candidate, {})
  assert.equal(definition.name, SKILL_NAME)
  assert.equal(definition.provider, 'git-tool')
  assert.equal(definition.source, 'bundled')
  assert.deepEqual(definition.resourceBase, CANDIDATE.resourceBase)
  assert.match(definition.content, /analyze-git-usage\.mjs/)
  assert.match(definition.content, /--hours/)
  assert.match(definition.content, /Read-only/)
  assert.match(definition.content, /Output compaction/)
  assert.match(definition.content, /trailing `push`/)
  assert.match(definition.content, /compact must be a boolean/)
})

await testAsync('get tolerates being called for the same candidate repeatedly', async () => {
  const provider = fakeSkillsContext()
  const [candidate] = await provider.list({})
  const first = await provider.get(candidate, {})
  const second = await provider.get(candidate, {})
  assert.equal(first.content, second.content)
})

console.log(`\n${passed} passed, ${failed} failed`)
if (failed > 0) process.exitCode = 1
