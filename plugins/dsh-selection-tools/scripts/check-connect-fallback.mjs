#!/usr/bin/env node
/**
 * Exercise the Host AI translation route's connect deadline and single
 * conversation-model fallback with a fake llm service and SSE response.
 *
 * Usage: node plugins/dsh-selection-tools/scripts/check-connect-fallback.mjs
 */
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import path from 'node:path'
import vm from 'node:vm'

const here = path.dirname(fileURLToPath(import.meta.url))
const sourcePath = path.resolve(here, '..', 'index.js')
// Shorten the two real deadlines so the cases settle in milliseconds.
let source = readFileSync(sourcePath, 'utf8')
  .replace('const AI_TIMEOUT_MS = 120_000', 'const AI_TIMEOUT_MS = 400')
  .replace('const AI_CONNECT_TIMEOUT_MS = 15_000', 'const AI_CONNECT_TIMEOUT_MS = 40')
  .replace(/^export /gm, '')

const failures = []
let checks = 0
function expect(label, actual, wanted) {
  checks += 1
  if (actual !== wanted) failures.push(`${label}: expected ${JSON.stringify(wanted)}, got ${JSON.stringify(actual)}`)
}

const CONVERSATION = { provider: 'dsh-opencode-go', model: 'hy4-flash' }
const PINNED = 'nvidia/minimaxai/minimax-m3.1-flash'
const events = []

function makeResponse() {
  let buffer = ''
  return {
    statusCode: 0,
    writableEnded: false,
    headers: {},
    setHeader(name, value) { this.headers[name] = value },
    writeHead() {},
    flushHeaders() {},
    write(chunk) {
      buffer += String(chunk)
      const blocks = buffer.split(/\r?\n\r?\n/)
      buffer = blocks.pop() ?? ''
      for (const block of blocks) {
        let name = ''
        const dataLines = []
        for (const line of block.split(/\r?\n/)) {
          if (line.startsWith('event:')) name = line.slice(6).trim()
          else if (line.startsWith('data:')) dataLines.push(line.slice(5).trim())
        }
        if (name === '') continue
        let data = null
        try { data = JSON.parse(dataLines.join('\n')) } catch { /* keep null */ }
        events.push({ name, data })
      }
    },
    end(payload) { this.body = payload === undefined ? '' : String(payload); this.writableEnded = true },
    on() {},
    removeListener() {},
  }
}

function makeRequest(body) {
  return {
    method: 'POST',
    [Symbol.asyncIterator]: async function* () { yield Buffer.from(JSON.stringify(body)) },
    on() {},
    removeListener() {},
  }
}

async function invoke(body, stream, routePath = '/selection-tools/ai-translate/stream') {
  events.length = 0
  const routes = new Map()
  const ctx = {
    effect(fn) { fn() },
    get(service) {
      if (service === 'agents') return { get: () => ({ model: { current: () => CONVERSATION } }) }
      if (service === 'agentDefaultModel') return { currentSelection: () => CONVERSATION }
      if (service === 'llm') return {
        listProviders: () => [{ id: 'nvidia', name: 'NVIDIA' }, { id: 'dsh-opencode-go', name: 'DSH OpenCode Go' }],
        listModels: () => [],
        resolveModelInfo: async () => ({ reasoning: { efforts: [] } }),
        stream,
      }
      return undefined
    },
    webServer: { register(entry) { routes.set(entry.path, entry.handler) } },
  }
  const sandbox = { Buffer, setTimeout, clearTimeout, AbortController, Promise, JSON, Error, Object, Array, String, Number, Math }
  vm.createContext(sandbox)
  vm.runInContext(source + '\nthis.apply = apply;', sandbox)
  sandbox.apply(ctx)
  const handler = routes.get(routePath)
  const res = makeResponse()
  await handler(makeRequest(body), res)
  return events.map(event => event.name)
}

const baseBody = { text: '**GitHub Release**', targetLanguage: 'zh', sessionId: 'session-1' }
const hangUntilAbort = signal => new Promise((_, reject) => {
  signal.addEventListener('abort', () => reject(signal.reason ?? new Error('aborted')), { once: true })
})

// 1. Pinned model stalls -> single fallback to conversation model.
const stalled = []
const stalledResult = await invoke({ ...baseBody, aiModel: PINNED }, async function* (options) {
  stalled.push(`${options.provider}/${options.model}`)
  if (options.model.startsWith('minimaxai/')) await hangUntilAbort(options.signal)
  yield { type: 'text-delta', text: 'GitHub 发布版本' }
  yield { type: 'finish', reason: { kind: 'stop' } }
})
expect('stalled pinned model falls back once', stalledResult.filter(n => n === 'fallback').length, 1)
expect('stalled pinned model emits phases', stalledResult.join(','), 'connected,fallback,text,done')
expect('stalled pinned model tries both routes', stalled.join('|'), `${PINNED}|dsh-opencode-go/hy4-flash`)
expect('stalled fallback done carries conversation model', events.find(e => e.name === 'done')?.data?.model, 'dsh-opencode-go/hy4-flash')
expect('stalled fallback done carries translation', events.find(e => e.name === 'done')?.data?.text, 'GitHub 发布版本')

// 2. Pinned model emits reasoning then text -> no fallback, both phase events kept.
const okResult = await invoke({ ...baseBody, aiModel: PINNED }, async function* () {
  yield { type: 'reasoning-delta', text: 'thinking' }
  yield { type: 'text-delta', text: 'GitHub 发布版本' }
  yield { type: 'finish', reason: { kind: 'stop' } }
})
expect('working pinned model keeps both phase events', okResult.join(','), 'connected,reasoning,text,done')
expect('working pinned model does not fall back', okResult.includes('fallback'), false)
expect('working pinned model done carries pinned model', events.find(e => e.name === 'done')?.data?.model, PINNED)

// 3. Pinned model fails immediately -> no fallback, real error surfaced.
const failedResult = await invoke({ ...baseBody, aiModel: PINNED }, async function* () {
  throw Object.assign(new Error('invalid api key'), { code: 'AUTH_FAILED' })
})
expect('pinned auth failure does not fall back', failedResult.includes('fallback'), false)
expect('pinned auth failure reports error', failedResult.join(','), 'connected,error')
expect('pinned auth failure keeps code', events.find(e => e.name === 'error')?.data?.error?.code, 'AUTH_FAILED')

// 4. Follow-conversation model stalls -> no fallback, outer deadline reports error.
const plainResult = await invoke(baseBody, async function* (options) {
  await hangUntilAbort(options.signal)
})
expect('unpinned stall never falls back', plainResult.includes('fallback'), false)
expect('unpinned stall reports outer error', plainResult.join(','), 'connected,error')

// 5. Both pinned and conversation stall -> exactly one fallback, then error.
const bothResult = await invoke({ ...baseBody, aiModel: PINNED }, async function* (options) {
  await hangUntilAbort(options.signal)
})
expect('both stalled emits exactly one fallback', bothResult.filter(n => n === 'fallback').length, 1)
expect('both stalled ends with error', bothResult.at(-1), 'error')

// 6. Plain POST route shares the same connect fallback.
const routes = new Map()
const response = await (async () => {
  const ctx = {
    effect(fn) { fn() },
    get(service) {
      if (service === 'agents') return { get: () => ({ model: { current: () => CONVERSATION } }) }
      if (service === 'llm') return {
        listProviders: () => [],
        listModels: () => [],
        resolveModelInfo: async () => ({ reasoning: { efforts: [] } }),
        stream: async function* (options) {
          if (options.model.startsWith('minimaxai/')) await hangUntilAbort(options.signal)
          yield { type: 'text-delta', text: 'GitHub 发布版本' }
          yield { type: 'finish', reason: { kind: 'stop' } }
        },
      }
      return undefined
    },
    webServer: { register(entry) { routes.set(entry.path, entry.handler) } },
  }
  const sandbox = { Buffer, setTimeout, clearTimeout, AbortController, Promise, JSON, Error, Object, Array, String, Number, Math }
  vm.createContext(sandbox)
  vm.runInContext(source + '\nthis.apply = apply;', sandbox)
  sandbox.apply(ctx)
  const res = makeResponse()
  await routes.get('/selection-tools/ai-translate')(makeRequest({ ...baseBody, aiModel: PINNED }), res)
  return res
})()
const payload = JSON.parse(response.body)
expect('plain POST route falls back to conversation model', payload.model, 'dsh-opencode-go/hy4-flash')
expect('plain POST route returns translation', payload.text, 'GitHub 发布版本')

if (failures.length > 0) {
  for (const failure of failures) console.error(`check-connect-fallback: ${failure}`)
  console.error(`check-connect-fallback: ${failures.length} of ${checks} checks failed`)
  process.exit(1)
}
console.log(`check-connect-fallback: ${checks} checks passed`)
