import assert from 'node:assert/strict'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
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
  assert.ok(CANDIDATE.description.length <= 500, 'description must fit DSH catalogDescriptionMaxLength')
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
  const {
    runAnalyzer,
    resolveEffectiveCompactOutput,
    resolveEffectiveCompactSpillPolicy,
    estimateTokens,
    compactionSpillRoots,
    isCompactionSpillPath,
  } = await import('../assets/analyze-git-usage.mjs')

  function withProfileEnvUnset(fn) {
    const saved = process.env.DSH_PROFILE
    delete process.env.DSH_PROFILE
    try {
      return fn()
    } finally {
      if (saved === undefined) delete process.env.DSH_PROFILE
      else process.env.DSH_PROFILE = saved
    }
  }

  function writeSession(home, events, session = 's1', workspace = 'ws1') {
    const sessionDir = join(home, 'sessions', workspace, session)
    mkdirSync(sessionDir, { recursive: true })
    const archive = Buffer.from(`${events.map((event) => JSON.stringify(event)).join('\n')}\n`)
    writeFileSync(join(sessionDir, 'session.v4.jsonl.zstd'), zlib.zstdCompressSync(archive))
  }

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
              content: [text('[push-attempt 1] fatal: Could not connect to server\n[push-attempt 2: retried via the detected proxy]\nTo https://example.com/o/r.git\n   abc..def  main -> main\n[push-retry: transient network failure on the first attempt; retried once via the detected proxy and succeeded.]')],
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
      withProfileEnvUnset(() => runAnalyzer(['--json', '--home', home, '--since', '2000-01-01'], (text) => { output += text }))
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
        effectiveCompactOutput: null,
        effectiveCompactOutputSource: 'unconfirmed',
        effectiveCompactOutputProfile: null,
        spillRetentionHours: null,
        spillRetentionSource: 'unconfirmed',
        spillMaxBytes: null,
        spillMaxBytesSource: 'unconfirmed',
        spillTotalBytes: null,
        spillTotalBytesSource: 'unconfirmed',
        spillPolicyProfile: null,
        spillPolicyNote: `no profile directory found under ${join(home, 'profiles')}`,
        compactableCalls: 2,
        explicitTrue: 0,
        explicitFalse: 1,
        omitted: 1,
        omittedCompacted: 1,
        compactedResults: 1,
        compactedOutputs: 1,
        estimatedSamples: 0,
        unreadableSpills: 1,
        estimatedTokensSaved: 0,
      })
      assert.equal(summary.errors.length, 1)
      assert.match(summary.errors[0].message, /only a final push/)
      let markdown = ''
      withProfileEnvUnset(() => runAnalyzer(['--home', home, '--since', '2000-01-01'], (text) => { markdown += text }))
      assert.ok(markdown.indexOf('## Mode split') < markdown.indexOf('## Output compaction'))
      assert.ok(markdown.indexOf('## Push proxy retries') < markdown.indexOf('## Output compaction'))
      assert.match(markdown, /could not be confirmed/)
      assert.match(markdown, /^Spill retention: unconfirmed — no profile directory found under /m)
      assert.match(markdown, /`compact` omitted \(current setting: unconfirmed; compacted in practice: 1\) \| 1/)
      assert.match(markdown, /Token savings could not be estimated: the 1 spill file\(s\)/)
      assert.match(markdown, /## Push proxy retries/)
      assert.match(markdown, /manual proxy prefix share \| 50\.0%/)
      assert.match(markdown, /push auto-retry success rate \| 66\.7%/)
    } finally {
      rmSync(home, { recursive: true, force: true })
    }
  })

  test('resolveEffectiveCompactOutput reads the profile git-tool row without guessing', () => {
    const home = mkdtempSync(join(tmpdir(), 'git-usage-profile-'))
    try {
      mkdirSync(join(home, 'profiles', 'desktop'), { recursive: true })
      const writePatch = (name, content) => writeFileSync(join(home, 'profiles', name, 'cordis.patch.yml'), content)
      writePatch('desktop', [
        '- id: git-tool',
        '  name: dsh-git-operations',
        '  config:',
        '    compactOutput: false # disabled by user',
        '',
      ].join('\n'))
      assert.deepEqual(
        resolveEffectiveCompactOutput({ home, envProfile: '' }),
        { value: false, source: 'profile', profile: 'desktop', note: '' },
      )
      assert.deepEqual(
        resolveEffectiveCompactOutput({ home, envProfile: '', explicit: true }),
        { value: true, source: 'explicit', profile: null, note: '' },
      )
      // A higher row replaces config wholesale: omitting compactOutput falls
      // back to the plugin default instead of inheriting the earlier false.
      writePatch('desktop', [
        '- id: git-tool',
        '  config:',
        '    compactOutput: false',
        '- id: git-tool',
        '  config: {}',
        '',
      ].join('\n'))
      assert.deepEqual(
        resolveEffectiveCompactOutput({ home, envProfile: '' }),
        { value: true, source: 'plugin-default', profile: 'desktop', note: '' },
      )
      writePatch('desktop', '- include: git-tool\n  config:\n    compactOutput: false\n')
      assert.equal(resolveEffectiveCompactOutput({ home, envProfile: '' }).value, false)

      for (const content of [
        '- id: git-tool\n  config:\n    compactOutput: !!js ctx.enabled\n',
        '- id: git-tool\n  config:\n    <<: *defaults\n',
        '- id: git-tool\n  config: { compactOutput: false }\n',
      ]) {
        writePatch('desktop', content)
        const resolved = resolveEffectiveCompactOutput({ home, envProfile: '' })
        assert.equal(resolved.value, null, content)
        assert.equal(resolved.source, 'unconfirmed', content)
      }

      mkdirSync(join(home, 'profiles', 'web'), { recursive: true })
      writePatch('web', '- id: git-tool\n  config:\n    compactOutput: false\n')
      const ambiguous = resolveEffectiveCompactOutput({ home, envProfile: '' })
      assert.equal(ambiguous.value, null)
      assert.equal(ambiguous.source, 'unconfirmed')
      assert.match(ambiguous.note, /multiple profile directories/)
      assert.deepEqual(
        resolveEffectiveCompactOutput({ home, envProfile: '', profile: 'web' }),
        { value: false, source: 'profile', profile: 'web', note: '' },
      )
      writePatch('desktop', '[]\n')
      assert.deepEqual(
        resolveEffectiveCompactOutput({ home, envProfile: '', profile: 'desktop' }),
        { value: true, source: 'plugin-default', profile: 'desktop', note: '' },
      )
    } finally {
      rmSync(home, { recursive: true, force: true })
    }
  })

  test('analyzer reports the resolved compactOutput and estimates savings from readable spills', () => {
    const home = mkdtempSync(join(tmpdir(), 'git-usage-compact-'))
    const spillFiles = []
    try {
      mkdirSync(join(home, 'profiles', 'desktop'), { recursive: true })
      writeFileSync(
        join(home, 'profiles', 'desktop', 'cordis.patch.yml'),
        '- id: git-tool\n  name: dsh-git-operations\n  config:\n    compactOutput: false\n    compactSpillRetentionHours: 24\n',
      )
      const makeSpill = (content) => {
        const file = join(tmpdir(), `dsh-git-compact-test-${Math.random().toString(36).slice(2)}.txt`)
        writeFileSync(file, content)
        spillFiles.push(file)
        return file
      }
      const spill1 = makeSpill(`commit 1\nAuthor: Tester\n\n    long log body\n${'x'.repeat(400)}\n`)
      const spill2 = makeSpill(`many status lines\n${'y'.repeat(200)}\n`)
      const result1 = `commit 1 subject\n[output compacted: stdout (full output: ${spill1})]`
      const queryResult = [
        '[1/2] git status --short (exit 0)',
        'M a.txt',
        '[2/2] git log -5 (exit 0)',
        'commit 1 subject',
        `[output compacted: stdout (full output: ${spill2})]`,
        '[queries: 2 commands, 0 failed]',
      ].join('\n')
      const segment2 = queryResult.slice(queryResult.indexOf('[2/2] git log -5'))
      const expectedSaved = Math.max(0, estimateTokens(readFileSync(spill1, 'utf8')) - estimateTokens(result1))
        + Math.max(0, estimateTokens(readFileSync(spill2, 'utf8')) - estimateTokens(segment2))

      const now = Date.now()
      const text = (value) => ({ type: 'text', text: value })
      writeSession(home, [
        { type: 'session', time: now - 10_000, cwd: 'X:\\work' },
        { type: 'tool/call', time: now - 9_000, data: { name: 'git', callId: 'c1', arguments: JSON.stringify({ args: ['log', '-5'] }) } },
        { type: 'tool/result', time: now - 8_000, data: { message: { toolCallId: 'c1', content: [text(result1)] } } },
        { type: 'tool/call', time: now - 7_000, data: { name: 'git', callId: 'c2', arguments: JSON.stringify({ args: ['push', 'origin', 'main'] }) } },
        { type: 'tool/result', time: now - 6_000, data: { message: { toolCallId: 'c2', content: [text('To https://example.com\nmain -> main\n')] } } },
        { type: 'tool/call', time: now - 5_000, data: { name: 'git', callId: 'c3', arguments: JSON.stringify({ queries: [['status', '--short'], ['log', '-5']], compact: true }) } },
        { type: 'tool/result', time: now - 4_000, data: { message: { toolCallId: 'c3', content: [text(queryResult)] } } },
        { type: 'tool/call', time: now - 3_000, data: { name: 'git', callId: 'c4', arguments: JSON.stringify({ args: ['log', '-5'] }) } },
        { type: 'tool/result', time: now - 2_000, data: { message: { toolCallId: 'c4', isError: true, content: [text('Error: invalid arguments')] } } },
      ])
      let output = ''
      withProfileEnvUnset(() => runAnalyzer(['--json', '--home', home, '--since', '2000-01-01'], (value) => { output += value }))
      const summary = JSON.parse(output)
      assert.deepEqual(summary.compaction, {
        effectiveCompactOutput: false,
        effectiveCompactOutputSource: 'profile',
        effectiveCompactOutputProfile: 'desktop',
        spillRetentionHours: 24,
        spillRetentionSource: 'profile',
        spillMaxBytes: 4 * 1024 * 1024,
        spillMaxBytesSource: 'plugin-default',
        spillTotalBytes: 64 * 1024 * 1024,
        spillTotalBytesSource: 'plugin-default',
        spillPolicyProfile: 'desktop',
        spillPolicyNote: '',
        compactableCalls: 2,
        explicitTrue: 1,
        explicitFalse: 0,
        omitted: 1,
        omittedCompacted: 1,
        compactedResults: 2,
        compactedOutputs: 2,
        estimatedSamples: 2,
        unreadableSpills: 0,
        estimatedTokensSaved: expectedSaved,
      })
      let markdown = ''
      withProfileEnvUnset(() => runAnalyzer(['--home', home, '--since', '2000-01-01'], (value) => { markdown += value }))
      assert.match(markdown, /is currently `false` \(source: profile `desktop` configuration\)/)
      assert.match(markdown, /omitting `compact` returns raw output/)
      assert.match(markdown, /^Spill retention: 24h \(source: profile `desktop` configuration\); caps: 4 MiB per file \/ 64 MiB total \(source: plugin default\)\.$/m)
      assert.match(markdown, /`compact` omitted \(current setting: off; compacted in practice: 1\) \| 1/)
      assert.match(markdown, new RegExp(`Estimated token savings from 2 of 2 compacted output\\(s\\) with a readable spill: about ${expectedSaved} tokens`))

      let explicitOutput = ''
      withProfileEnvUnset(() => runAnalyzer(
        ['--json', '--home', home, '--since', '2000-01-01', '--compact-output', 'true'],
        (value) => { explicitOutput += value },
      ))
      assert.equal(JSON.parse(explicitOutput).compaction.effectiveCompactOutput, true)
      assert.equal(JSON.parse(explicitOutput).compaction.effectiveCompactOutputSource, 'explicit')

      let explicitSpill = ''
      withProfileEnvUnset(() => runAnalyzer(
        ['--json', '--home', home, '--since', '2000-01-01', '--spill-retention-hours', '48'],
        (value) => { explicitSpill += value },
      ))
      assert.equal(JSON.parse(explicitSpill).compaction.spillRetentionHours, 48)
      assert.equal(JSON.parse(explicitSpill).compaction.spillRetentionSource, 'explicit')
      assert.equal(JSON.parse(explicitSpill).compaction.spillMaxBytesSource, 'plugin-default')

      let markdownExplicit = ''
      withProfileEnvUnset(() => runAnalyzer(
        ['--home', home, '--since', '2000-01-01', '--profile', 'desktop'],
        (value) => { markdownExplicit += value },
      ))
      assert.match(markdownExplicit, /is currently `false` \(source: profile `desktop` configuration\)/)
    } finally {
      for (const file of spillFiles) rmSync(file, { force: true })
      rmSync(home, { recursive: true, force: true })
    }
  })

  test('resolveEffectiveCompactSpillPolicy resolves profile values, defaults, and explicit retention without guessing', () => {
    const home = mkdtempSync(join(tmpdir(), 'git-usage-spill-policy-'))
    try {
      mkdirSync(join(home, 'profiles', 'desktop'), { recursive: true })
      const writePatch = (content) => writeFileSync(join(home, 'profiles', 'desktop', 'cordis.patch.yml'), content)
      const defaults = {
        profile: 'desktop',
        note: '',
        retentionHours: { value: 192, source: 'plugin-default' },
        maxBytes: { value: 4 * 1024 * 1024, source: 'plugin-default' },
        totalBytes: { value: 64 * 1024 * 1024, source: 'plugin-default' },
      }
      assert.deepEqual(resolveEffectiveCompactSpillPolicy({ home, envProfile: '', profile: 'desktop' }), defaults)
      assert.deepEqual(
        resolveEffectiveCompactSpillPolicy({ home, envProfile: '', profile: 'desktop', explicitRetentionHours: 48 }),
        {
          profile: 'desktop',
          note: '',
          retentionHours: { value: 48, source: 'explicit' },
          maxBytes: { value: 4 * 1024 * 1024, source: 'plugin-default' },
          totalBytes: { value: 64 * 1024 * 1024, source: 'plugin-default' },
        },
      )

      writePatch('- id: git-tool\n  config:\n    compactSpillRetentionHours: 24\n    compactSpillMaxBytes: 2097152\n    compactSpillTotalBytes: 8388608\n')
      assert.deepEqual(resolveEffectiveCompactSpillPolicy({ home, envProfile: '' }), {
        profile: 'desktop',
        note: '',
        retentionHours: { value: 24, source: 'profile' },
        maxBytes: { value: 2097152, source: 'profile' },
        totalBytes: { value: 8388608, source: 'profile' },
      })
      assert.deepEqual(
        resolveEffectiveCompactSpillPolicy({ home, envProfile: '', explicitRetentionHours: 48 }).retentionHours,
        { value: 48, source: 'explicit' },
      )

      // A higher row replaces config wholesale; omitted keys fall back to defaults.
      writePatch('- id: git-tool\n  config:\n    compactSpillRetentionHours: 24\n- id: git-tool\n  config: {}\n')
      assert.deepEqual(resolveEffectiveCompactSpillPolicy({ home, envProfile: '' }), defaults)

      writePatch('- include: git-tool\n  config:\n    compactSpillRetentionHours: "36"\n')
      assert.deepEqual(
        resolveEffectiveCompactSpillPolicy({ home, envProfile: '' }).retentionHours,
        { value: 36, source: 'profile' },
      )

      writePatch('- id: git-tool\n  config: { compactSpillRetentionHours: 24 }\n')
      const unconfirmed = resolveEffectiveCompactSpillPolicy({ home, envProfile: '' })
      assert.equal(unconfirmed.retentionHours.value, null)
      assert.equal(unconfirmed.retentionHours.source, 'unconfirmed')
      assert.equal(unconfirmed.maxBytes.value, null)
      assert.match(unconfirmed.note, /restricted reader/)
      const explicit = resolveEffectiveCompactSpillPolicy({ home, envProfile: '', explicitRetentionHours: 48 })
      assert.deepEqual(explicit.retentionHours, { value: 48, source: 'explicit' })
      assert.equal(explicit.maxBytes.source, 'unconfirmed')
    } finally {
      rmSync(home, { recursive: true, force: true })
    }
  })

  test('analyzer refuses spill markers outside the system temp directory', () => {
    const home = mkdtempSync(join(tmpdir(), 'git-usage-outside-'))
    try {
      const outside = join(process.cwd(), 'dsh-git-compact-outside.txt')
      const now = Date.now()
      const text = (value) => ({ type: 'text', text: value })
      writeSession(home, [
        { type: 'session', time: now - 5_000, cwd: 'X:\\work' },
        { type: 'tool/call', time: now - 4_000, data: { name: 'git', callId: 'c1', arguments: JSON.stringify({ args: ['log', '-5'] }) } },
        { type: 'tool/result', time: now - 3_000, data: { message: { toolCallId: 'c1', content: [text(`short\n[output compacted: stdout (full output: ${outside})]`)] } } },
      ])
      let output = ''
      withProfileEnvUnset(() => runAnalyzer(['--json', '--home', home, '--since', '2000-01-01'], (value) => { output += value }))
      const summary = JSON.parse(output)
      assert.equal(summary.compaction.compactedOutputs, 1)
      assert.equal(summary.compaction.estimatedSamples, 0)
      assert.equal(summary.compaction.unreadableSpills, 1)
      assert.equal(summary.compaction.estimatedTokensSaved, 0)
      let markdown = ''
      withProfileEnvUnset(() => runAnalyzer(['--home', home, '--since', '2000-01-01'], (value) => { markdown += value }))
      assert.match(markdown, /Token savings could not be estimated: the 1 spill file\(s\)/)
    } finally {
      rmSync(home, { recursive: true, force: true })
    }
  })

  test('compaction spill paths are limited to temp roots and spill names', () => {
    const root = tmpdir()
    assert.equal(isCompactionSpillPath(join(root, 'nested', 'dsh-git-compact-x.txt'), [root]), true)
    assert.equal(isCompactionSpillPath(join(root, '..', 'dsh-git-compact-x.txt'), [root]), false)
    assert.equal(isCompactionSpillPath(join(root, 'other.txt'), [root]), false)
    assert.equal(isCompactionSpillPath('relative/dsh-git-compact-x.txt', [root]), false)
  })

  if (process.platform === 'win32') {
    test('analyzer reads Host spills from the real user temp root when the shell has a session temp', () => {
      const fakeLocal = mkdtempSync(join(tmpdir(), 'git-usage-localappdata-'))
      const realTemp = join(fakeLocal, 'Temp')
      mkdirSync(realTemp, { recursive: true })
      const spill = join(realTemp, 'dsh-git-compact-host-spill.txt')
      writeFileSync(spill, `commit 1\nAuthor: Tester\n${'x'.repeat(800)}\n`)
      const home = mkdtempSync(join(tmpdir(), 'git-usage-host-temp-'))
      const savedLocal = process.env.LOCALAPPDATA
      process.env.LOCALAPPDATA = fakeLocal
      try {
        assert.ok(
          compactionSpillRoots().some((root) => root.toLowerCase() === realpathSync(realTemp).toLowerCase()),
          'LOCALAPPDATA\\Temp is a recognized spill root',
        )
        const now = Date.now()
        const text = (value) => ({ type: 'text', text: value })
        writeSession(home, [
          { type: 'session', time: now - 4_000, cwd: 'X:\\work' },
          { type: 'tool/call', time: now - 3_000, data: { name: 'git', callId: 'c1', arguments: JSON.stringify({ args: ['log', '-5'] }) } },
          { type: 'tool/result', time: now - 2_000, data: { message: { toolCallId: 'c1', content: [text(`commit 1 subject\n[output compacted: stdout (full output: ${spill})]`)] } } },
        ])
        let output = ''
        withProfileEnvUnset(() => runAnalyzer(['--json', '--home', home, '--since', '2000-01-01'], (value) => { output += value }))
        const summary = JSON.parse(output)
        assert.equal(summary.compaction.compactedOutputs, 1)
        assert.equal(summary.compaction.unreadableSpills, 0)
        assert.equal(summary.compaction.estimatedSamples, 1)
        assert.ok(summary.compaction.estimatedTokensSaved > 0)
      } finally {
        if (savedLocal === undefined) delete process.env.LOCALAPPDATA
        else process.env.LOCALAPPDATA = savedLocal
        rmSync(home, { recursive: true, force: true })
        rmSync(fakeLocal, { recursive: true, force: true })
      }
    })
  }
}

console.log(`\n${passed} passed, ${failed} failed`)
if (failed > 0) process.exitCode = 1
