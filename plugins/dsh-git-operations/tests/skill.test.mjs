import assert from 'node:assert/strict'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import zlib from 'node:zlib'
import { apply, inject, name, CANDIDATE, ASSETS_DIR, SKILL_NAME } from '../git-usage-report-skill.js'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')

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

test('subpath skill rows export localized display metadata', () => {
  const pkg = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8'))
  assert.ok(pkg.files.includes('locale'))
  for (const row of ['git-usage-report-skill', 'workspace-repair-skill']) {
    assert.equal(pkg.exports[`./${row}/locale/*.json`], `./locale/${row}/*.json`)
    for (const lang of ['en', 'zh']) {
      const meta = JSON.parse(readFileSync(join(ROOT, 'locale', row, `${lang}.json`), 'utf8')).meta
      assert.equal(typeof meta.title, 'string')
      assert.ok(meta.title.trim().length > 0)
      assert.equal(typeof meta.description, 'string')
      assert.ok(meta.description.trim().length > 0)
    }
  }
})

if (typeof zlib.zstdCompressSync === 'function' && typeof zlib.zstdDecompressSync === 'function') {
  const { runAnalyzer } = await import('../assets/analyze-git-usage.mjs')
  test('analyzer reports compaction, trailing push adoption, and push proxy retries, excluding rejected calls', () => {
    const home = mkdtempSync(join(tmpdir(), 'git-usage-skill-'))
    try {
      const sessionDir = join(home, 'sessions', 'ws1', 's1')
      mkdirSync(sessionDir, { recursive: true })
      const now = Date.now()
      const text = (value) => ({ type: 'text', text: value })
      const events = [
        { type: 'session', time: now - 10_000, cwd: 'X:\\work' },
        {
          type: 'tool/call', time: now - 9_000,
          data: { name: 'git', callId: 'c1', arguments: JSON.stringify({ args: ['log', '-5'] }) },
        },
        {
          type: 'tool/result', time: now - 8_000,
          data: {
            message: {
              toolCallId: 'c1',
              content: [text('aaaaaaa subject\n[output compacted: stdout (full output: C:\\tmp\\x)]')],
            },
          },
        },
        {
          type: 'tool/call', time: now - 7_000,
          data: { name: 'git', callId: 'c2', arguments: JSON.stringify({ args: ['log', '-5'], compact: false }) },
        },
        {
          type: 'tool/result', time: now - 6_000,
          data: { message: { toolCallId: 'c2', content: [text('raw log')] } },
        },
        {
          type: 'tool/call', time: now - 5_000,
          data: { name: 'git', callId: 'c3', arguments: JSON.stringify({ chain: [['push']] }) },
        },
        {
          type: 'tool/result', time: now - 4_000,
          data: {
            message: {
              toolCallId: 'c3',
              isError: true,
              content: [text('Error: invalid arguments: only a final push may end a chain after a local write command: push')],
            },
          },
        },
        {
          type: 'tool/call', time: now - 3_000,
          data: { name: 'git', callId: 'c4', arguments: JSON.stringify({ chain: [['add', 'x'], ['push']] }) },
        },
        {
          type: 'tool/result', time: now - 2_000,
          data: {
            message: {
              toolCallId: 'c4',
              content: [text('[1/2] git add x (exit 0)\n[2/2] git push (exit 0)\n[chain: 2 commands, 0 failed]\n[push-retry: transient network failure on the first attempt; retried once via the configured fallback proxy and succeeded.]')],
            },
          },
        },
        {
          type: 'tool/call', time: now - 1_500,
          data: { name: 'git', callId: 'c5', arguments: JSON.stringify({ args: ['push', 'origin', 'main'] }) },
        },
        {
          type: 'tool/result', time: now - 1_000,
          data: {
            message: {
              toolCallId: 'c5',
              content: [text('To https://example.com/o/r.git\n   abc..def  main -> main\n[push-retry: transient network failure on the first attempt; retried once via the detected proxy and succeeded.]')],
            },
          },
        },
        {
          type: 'tool/call', time: now - 500,
          data: {
            name: 'git',
            callId: 'c6',
            arguments: JSON.stringify({ args: ['-c', 'http.proxy=http://127.0.0.1:7897', 'push', 'origin', 'main'] }),
          },
        },
        {
          type: 'tool/result', time: now - 100,
          data: {
            message: {
              toolCallId: 'c6',
              content: [text('fatal: Could not connect to server\n[push-retry: transient network failure on the first attempt; retried once via the explicitly supplied proxy, still failing.]\n[first-push-attempt: fatal: Could not connect to server]')],
            },
          },
        },
      ]
      const archive = Buffer.from(`${events.map((event) => JSON.stringify(event)).join('\n')}\n`)
      writeFileSync(join(sessionDir, 'session.v4.jsonl.zstd'), zlib.zstdCompressSync(archive))
      let output = ''
      runAnalyzer(['--json', '--home', home, '--since', '2000-01-01'], (text) => { output += text })
      const summary = JSON.parse(output)
      assert.equal(summary.totalCalls, 6)
      assert.equal(summary.adoption.chainTrailingPush, 1)
      assert.deepEqual(summary.push, {
        standaloneCalls: 2,
        standaloneWithProxyPrefix: 1,
        standaloneProxyPrefixShare: 0.5,
        chainTrailingPush: 1,
        autoRetries: 3,
        autoRetriesSucceeded: 2,
        autoRetriesFailed: 1,
        autoRetrySuccessRate: 2 / 3,
      })
      assert.deepEqual(summary.compaction, {
        compactableCalls: 4,
        explicitTrue: 0,
        explicitFalse: 1,
        omitted: 3,
        compactedResults: 1,
      })
      assert.equal(summary.errors.length, 1)
      assert.match(summary.errors[0].message, /only a final push/)
      let markdown = ''
      runAnalyzer(['--home', home, '--since', '2000-01-01'], (text) => { markdown += text })
      assert.match(markdown, /## Push proxy retries/)
      assert.match(markdown, /manual proxy prefix share \| 50\.0%/)
      assert.match(markdown, /push auto-retry success rate \| 66\.7%/)
    } finally {
      rmSync(home, { recursive: true, force: true })
    }
  })
}

console.log(`\n${passed} passed, ${failed} failed`)
if (failed > 0) process.exitCode = 1
