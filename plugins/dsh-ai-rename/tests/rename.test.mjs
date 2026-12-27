import assert from 'node:assert/strict'
import test from 'node:test'
import { apply, readTitleTurns, selectTitleTurns } from '../index.js'

let seq = 0

function event(type, data = {}) {
  seq += 1
  return { type, data, seq }
}

function userMessage(text, source) {
  return event('user/message', {
    content: [{ type: 'text', text }],
    ...(source === undefined ? {} : { source }),
  })
}

function assistantMessage(text, route) {
  return event('assistant/message', {
    content: [{ type: 'text', text }],
    ...(route === undefined ? {} : { message: { source: route } }),
  })
}

function completedTurn(number, userText, assistantText) {
  return [
    event('turn/start', { turn: number }),
    userMessage(userText),
    assistantMessage(assistantText),
    event('turn/end', { reason: { kind: 'completed' } }),
  ]
}

test('a trailing open turn contributes its user message before the reply finishes', () => {
  const events = [
    ...completedTurn(1, 'Old request', 'Old answer'),
    event('turn/start', { turn: 2 }),
    userMessage('Rename this while the reply is still streaming'),
  ]
  const { turns } = readTitleTurns({ events })
  assert.equal(turns.length, 2)
  assert.equal(turns[1].turn, 2)
  assert.equal(turns[1].user, 'Rename this while the reply is still streaming')
  assert.equal(turns[1].assistant, '')
})

test('an open turn with only a user message is enough on its own', () => {
  const events = [
    event('turn/start', { turn: 1 }),
    userMessage('First message before any completed turn'),
  ]
  const { turns } = readTitleTurns({ events })
  assert.equal(turns.length, 1)
  assert.equal(turns[0].user, 'First message before any completed turn')
})

test('an open turn with committed assistant text keeps the user message', () => {
  const events = [
    event('turn/start', { turn: 1 }),
    userMessage('Plan the release'),
    assistantMessage('Working on it'),
  ]
  const { turns } = readTitleTurns({ events })
  assert.equal(turns.length, 1)
  assert.equal(turns[0].user, 'Plan the release')
  assert.equal(turns[0].assistant, 'Working on it')
})

test('empty open turns and synthetic context messages still do not count', () => {
  assert.equal(readTitleTurns({ events: [event('turn/start', { turn: 1 })] }).turns.length, 0)
  const synthetic = [
    event('turn/start', { turn: 1 }),
    userMessage('Injected context', { kind: 'system' }),
  ]
  assert.equal(readTitleTurns({ events: synthetic }).turns.length, 0)
})

test('the open turn takes its place among the last three sampled turns', () => {
  const events = []
  for (let number = 1; number <= 5; number += 1) {
    events.push(...completedTurn(number, `User ${number}`, `Assistant ${number}`))
  }
  events.push(event('turn/start', { turn: 6 }), userMessage('User 6'))
  const { turns } = readTitleTurns({ events })
  const sampled = selectTitleTurns(turns, () => 0)
  assert.equal(sampled.length, 5)
  assert.deepEqual(sampled.slice(-3).map(turn => turn.turn), [4, 5, 6])
  assert.equal(sampled.at(-1).user, 'User 6')
})

function createHost(snapshot, responseTitle = '发布流程整理') {
  const routes = new Map()
  const calls = { rename: [], prompts: [] }
  const ctx = {
    effect(fn) { return fn() },
    connection: { fetch: { register(route) { routes.set(route.path, route); return () => {} } } },
    sessionQuery: { async readSession() { return snapshot } },
    sessions: { get() { return undefined } },
    get() { return undefined },
    sessionController: { async rename(input) { calls.rename.push(input) } },
    llm: {
      async prepareCall() {
        return {
          config: {},
          async *stream(options) {
            calls.prompts.push(options.messages[0].content[0].text)
            yield { type: 'text-delta', text: responseTitle }
            yield { type: 'finish', reason: { kind: 'stop' } }
          },
        }
      },
    },
  }
  apply(ctx)
  return { routes, calls }
}

test('status and generate accept an in-progress user message through the routes', async () => {
  const snapshot = {
    events: [
      event('turn/start', { turn: 1 }),
      userMessage('请把发布流程整理清楚'),
      event('request/header', { header: { config: { provider: 'test', model: 'title-model' } } }),
    ],
  }
  const { routes, calls } = createHost(snapshot)

  const statusResponse = await routes.get('/api/dsh-ai-rename/status').fetch({
    url: 'http://local/api/dsh-ai-rename/status?sessionId=open-session',
  })
  const status = await statusResponse.json()
  assert.equal(status.available, true)
  assert.equal(status.turns, 1)

  const generateResponse = await routes.get('/api/dsh-ai-rename/generate').fetch({
    json: async () => ({ sessionId: 'open-session', runId: 1 }),
  })
  const generated = await generateResponse.json()
  assert.equal(generated.ok, true)
  assert.equal(generated.title, '发布流程整理')
  assert.equal(generated.attempts, 1)
  assert.match(calls.prompts[0], /请把发布流程整理清楚/)
  assert.deepEqual(calls.rename, [{ sessionId: 'open-session', title: '发布流程整理' }])
})

test('an unstarted turn reports the new no-turns reason', async () => {
  const { routes } = createHost({ events: [event('turn/start', { turn: 1 })] })
  const response = await routes.get('/api/dsh-ai-rename/status').fetch({
    url: 'http://local/api/dsh-ai-rename/status?sessionId=empty-session',
  })
  const status = await response.json()
  assert.equal(status.available, false)
  assert.equal(status.turns, 0)
  assert.equal(status.reason, 'no-turns')
})
