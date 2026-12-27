#!/usr/bin/env node
/**
 * Serializer, table-scope, and canvas-layout tests for `client.js`.
 *
 * `client.js` runs inside the DSH Web page, so it cannot be imported under
 * Node as-is. The pure section between the
 * `BEGIN PURE SERIALIZER` / `END PURE SERIALIZER` markers touches no DOM
 * globals, so this script lifts that section out of the real file, evaluates
 * it, and exercises it — including the DOM walker against plain-object fake
 * nodes, colour parsing/compositing, the line wrapper with a deterministic
 * measure function, and the table-scope predicate.
 *
 * Zero dependencies, Node >= 22. Exit 0 on all-pass, 1 otherwise.
 */
import { readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const scriptDir = dirname(fileURLToPath(import.meta.url))
const CLIENT = resolve(scriptDir, '..', 'client.js')
const source = readFileSync(CLIENT, 'utf8')

const BEGIN = '/* BEGIN PURE SERIALIZER */'
const END = '/* END PURE SERIALIZER */'
const beginAt = source.indexOf(BEGIN)
const endAt = source.indexOf(END)
if (beginAt === -1 || endAt === -1 || endAt <= beginAt) {
  console.error('test-serializer: PURE SERIALIZER markers not found in client.js')
  process.exit(1)
}
const section = source.slice(beginAt + BEGIN.length, endAt)
const build = new Function(
  `${section}\nreturn { replaceTableBrWithNewline, normalizeCellText, escapeMarkdownCell, cellNodeToMarkdown, rowsToMarkdown, parseCssColor, compositeColor, cssColor, wrapStyledRuns, isCopyableTableScope, shouldSkipFrozenBoxProperty, elapsedBetween, usageOutputTokens, formatTokensPerSecond, formatTokenSpeed, formatAnswerDuration, formatDurationBreakdown, assistantStreamFirstTokenTime, turnTokenTimingsFromEvents, mergeBreakdownTokenTimings, resolveExportScale, answerFactsFor }`
)
const {
  replaceTableBrWithNewline,
  normalizeCellText,
  escapeMarkdownCell,
  cellNodeToMarkdown,
  rowsToMarkdown,
  parseCssColor,
  compositeColor,
  cssColor,
  wrapStyledRuns,
  isCopyableTableScope,
  shouldSkipFrozenBoxProperty,
  elapsedBetween,
  usageOutputTokens,
  formatTokensPerSecond,
  formatTokenSpeed,
  formatAnswerDuration,
  formatDurationBreakdown,
  assistantStreamFirstTokenTime,
  turnTokenTimingsFromEvents,
  mergeBreakdownTokenTimings,
  resolveExportScale,
  answerFactsFor
} = build()

// --- tiny harness -----------------------------------------------------------
let passed = 0
const failures = []
function test(name, fn) {
  try {
    fn()
    passed += 1
  } catch (error) {
    failures.push(`${name}: ${error.message}`)
  }
}
function eq(actual, expected) {
  if (actual !== expected) {
    throw new Error(`expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`)
  }
}
function deepEq(actual, expected, label = '') {
  const a = JSON.stringify(actual)
  const b = JSON.stringify(expected)
  if (a !== b) throw new Error(`${label ? label + ': ' : ''}expected ${b}, got ${a}`)
}

// --- fake DOM nodes ---------------------------------------------------------
const text = (value) => ({ nodeType: 3, textContent: value })
const el = (name, children = [], attrs = {}) => ({
  nodeType: 1,
  nodeName: name.toUpperCase(),
  childNodes: children,
  className: attrs.class ?? '',
  getAttribute: (key) => (key in attrs ? attrs[key] : null)
})

// --- normalize / escape -----------------------------------------------------
test('replaceTableBrWithNewline handles literal br variants', () => {
  eq(replaceTableBrWithNewline('a<br>b<BR/>c<br />d'), 'a\nb\nc\nd')
  eq(replaceTableBrWithNewline('a < b > c'), 'a < b > c')
  eq(replaceTableBrWithNewline(null), '')
})
test('normalizeCellText collapses spaces and NBSP while preserving line breaks', () => {
  eq(normalizeCellText('  a \n\t b\u00a0 c '), 'a\nb c')
  eq(normalizeCellText('a\n\n b'), 'a\n\nb')
})
test('normalizeCellText tolerates nullish input', () => {
  eq(normalizeCellText(null), '')
  eq(normalizeCellText(undefined), '')
})
test('escapeMarkdownCell escapes backslash before pipe', () => {
  eq(escapeMarkdownCell('a|b'), 'a\\|b')
  eq(escapeMarkdownCell('a\\b'), 'a\\\\b')
  eq(escapeMarkdownCell('\\|'), '\\\\\\|')
})

// --- rowsToMarkdown ---------------------------------------------------------
test('basic table serializes with header separator', () => {
  eq(
    rowsToMarkdown([
      ['Name', 'Age'],
      ['Ada', '36'],
      ['Bo', '7']
    ]),
    '| Name | Age |\n| --- | --- |\n| Ada | 36 |\n| Bo | 7 |'
  )
})
test('cells are normalized and escaped', () => {
  eq(rowsToMarkdown([[' a  b ', 'x|y']]), '| a b | x\\|y |\n| --- | --- |')
})
test('cell line breaks serialize as literal br inside Markdown cells', () => {
  eq(rowsToMarkdown([['a\nb', 'c\n\nd']]), '| a<br>b | c<br><br>d |\n| --- | --- |')
})
test('ragged rows are padded to the widest row', () => {
  eq(
    rowsToMarkdown([
      ['A', 'B', 'C'],
      ['1']
    ]),
    '| A | B | C |\n| --- | --- | --- |\n| 1 |  |  |'
  )
})
test('alignments map to separator colons', () => {
  eq(
    rowsToMarkdown([
      ['L', 'C', 'R', 'N'],
      ['1', '2', '3', '4']
    ], ['left', 'center', 'right', null]),
    '| L | C | R | N |\n| :--- | :---: | ---: | --- |\n| 1 | 2 | 3 | 4 |'
  )
})
test('unknown alignment values fall back to ---', () => {
  eq(rowsToMarkdown([['A']], ['justify']), '| A |\n| --- |')
})
test('empty inputs serialize to empty string', () => {
  eq(rowsToMarkdown([]), '')
  eq(rowsToMarkdown([[]]), '')
  eq(rowsToMarkdown(null), '')
})

// --- cellNodeToMarkdown walker ---------------------------------------------
test('text node contributes its text', () => {
  eq(cellNodeToMarkdown(text('hello')), 'hello')
})
test('bold/italic unwrap to plain text', () => {
  eq(cellNodeToMarkdown(el('strong', [text('bold')])), 'bold')
  eq(cellNodeToMarkdown(el('p', [el('em', [text('it')]), text('!')])), 'it!')
})
test('link becomes [label](url)', () => {
  eq(
    cellNodeToMarkdown(el('a', [text('docs')], { href: 'https://example.com/a b' })),
    '[docs](https://example.com/a b)'
  )
})
test('link without href unwraps to its label', () => {
  eq(cellNodeToMarkdown(el('a', [text('plain')])), 'plain')
})
test('link with empty label uses the URL as label', () => {
  eq(
    cellNodeToMarkdown(el('a', [], { href: 'https://example.com' })),
    '[https://example.com](https://example.com)'
  )
})
test('link label brackets are escaped', () => {
  eq(cellNodeToMarkdown(el('a', [text('a]b')], { href: '/x' })), '[a\\]b](/x)')
})
test('inline code keeps backticks, drops them when text contains one', () => {
  eq(cellNodeToMarkdown(el('code', [text('x.y')])), '`x.y`')
  eq(cellNodeToMarkdown(el('code', [text('a`b')])), 'a`b')
})
test('br becomes a line break', () => {
  eq(cellNodeToMarkdown(el('div', [text('a'), el('br'), text('b')])), 'a\nb')
})
test('img contributes alt text or nothing', () => {
  eq(cellNodeToMarkdown(el('img', [], { alt: 'chart' })), 'chart')
  eq(cellNodeToMarkdown(el('img')), '')
})
test('script/style/button and our own toolbar nodes contribute nothing', () => {
  eq(cellNodeToMarkdown(el('script', [text('evil()')])), '')
  eq(cellNodeToMarkdown(el('button', [text('复制')])), '')
  eq(cellNodeToMarkdown(el('span', [text('x')], { class: 'dsh-mtc-group' })), '')
  eq(cellNodeToMarkdown(el('caption', [text('x')], { class: 'dsh-mtc-caption' })), '')
})
test('nullish and non-element nodes contribute nothing', () => {
  eq(cellNodeToMarkdown(null), '')
  eq(cellNodeToMarkdown({ nodeType: 8 }), '')
})

// --- integration: walker output through rowsToMarkdown ---------------------
test('link label pipe is escaped by the row serializer', () => {
  const rows = [
    [cellNodeToMarkdown(el('a', [text('a|b')], { href: '/x' }))],
    [cellNodeToMarkdown(el('code', [text('p|q')]))]
  ]
  eq(rowsToMarkdown(rows), '| [a\\|b](/x) |\n| --- |\n| `p\\|q` |')
})
test('full rendered table round-trips to Markdown', () => {
  const header = ['Item', 'Note'].map((label) => cellNodeToMarkdown(el('th', [text(label)])))
  const body = [
    cellNodeToMarkdown(el('td', [el('strong', [text('fast')])])),
    cellNodeToMarkdown(el('td', [text('see '), el('a', [text('docs')], { href: 'https://example.com' })]))
  ]
  eq(
    rowsToMarkdown([header, body]),
    '| Item | Note |\n| --- | --- |\n| fast | see [docs](https://example.com) |'
  )
})

// --- CSS colour parsing / compositing ---------------------------------------
test('parseCssColor reads rgb() and rgba()', () => {
  deepEq(parseCssColor('rgb(12, 34, 56)'), { r: 12, g: 34, b: 56, a: 1 })
  deepEq(parseCssColor('rgba(12, 34, 56, 0.5)'), { r: 12, g: 34, b: 56, a: 0.5 })
  deepEq(parseCssColor('rgb(12 34 56 / 50%)'), { r: 12, g: 34, b: 56, a: 0.5 })
})
test('parseCssColor reads hex and transparent', () => {
  deepEq(parseCssColor('#abc'), { r: 170, g: 187, b: 204, a: 1 })
  deepEq(parseCssColor('#11223380'), { r: 17, g: 34, b: 51, a: 128 / 255 })
  deepEq(parseCssColor('transparent'), { r: 0, g: 0, b: 0, a: 0 })
})
test('parseCssColor clamps channels and rejects junk', () => {
  deepEq(parseCssColor('rgb(999, -5, 0)'), { r: 255, g: 0, b: 0, a: 1 })
  eq(parseCssColor('not-a-colour'), null)
  eq(parseCssColor(''), null)
  eq(parseCssColor(null), null)
})
test('compositeColor layers translucent colours over an opaque base', () => {
  deepEq(
    compositeColor({ r: 0, g: 0, b: 0, a: 0.5 }, { r: 255, g: 255, b: 255, a: 1 }),
    { r: 128, g: 128, b: 128, a: 1 }
  )
  deepEq(
    compositeColor({ r: 10, g: 20, b: 30, a: 1 }, { r: 255, g: 255, b: 255, a: 1 }),
    { r: 10, g: 20, b: 30, a: 1 }
  )
  deepEq(
    compositeColor({ r: 10, g: 20, b: 30, a: 0 }, { r: 255, g: 255, b: 255, a: 1 }),
    { r: 255, g: 255, b: 255, a: 1 }
  )
})
test('cssColor formats opaque and translucent colours', () => {
  eq(cssColor({ r: 1, g: 2, b: 3, a: 1 }), 'rgb(1, 2, 3)')
  eq(cssColor({ r: 1, g: 2, b: 3, a: 0.5 }), 'rgba(1, 2, 3, 0.5)')
  eq(cssColor(null), 'rgba(0, 0, 0, 0)')
})

// --- wrapStyledRuns (unit-width measure: one unit per character) ------------
const measureUnit = (value) => value.length
const lineTexts = (lines) => lines.map((line) => line.map((segment) => segment.text).join(''))
const run = (text, font = 'f') => ({ text, font })

test('wrapStyledRuns keeps a fitting line as one merged segment', () => {
  const styleA = run('alpha beta')
  const lines = wrapStyledRuns([styleA], 10, measureUnit)
  eq(lines.length, 1)
  eq(lines[0].length, 1)
  eq(lines[0][0].text, 'alpha beta')
  eq(lines[0][0].width, 10)
})
test('wrapStyledRuns wraps at spaces and drops the boundary space', () => {
  const lines = wrapStyledRuns([run('alpha beta')], 7, measureUnit)
  deepEq(lineTexts(lines), ['alpha', 'beta'])
})
test('wrapStyledRuns keeps separate styles as separate segments', () => {
  const a = run('ab')
  const b = run('cd')
  const lines = wrapStyledRuns([a, b], 100, measureUnit)
  deepEq(
    lines[0].map((segment) => [segment.text, segment.run]),
    [['ab', a], ['cd', b]]
  )
})
test('wrapStyledRuns breaks CJK per character', () => {
  const lines = wrapStyledRuns([run('表格复制')], 2, measureUnit)
  deepEq(lineTexts(lines), ['表格', '复制'])
})
test('wrapStyledRuns wraps a Latin word after CJK characters', () => {
  const lines = wrapStyledRuns([run('ab中文')], 3, measureUnit)
  deepEq(lineTexts(lines), ['ab中', '文'])
})
test('wrapStyledRuns splits an over-wide word by character', () => {
  const lines = wrapStyledRuns([run('abcdef')], 3, measureUnit)
  deepEq(lineTexts(lines), ['abc', 'def'])
})
test('wrapStyledRuns honours explicit breaks and collapses whitespace', () => {
  const lines = wrapStyledRuns(
    [run('  a   b  '), { break: true }, run('c')],
    100,
    measureUnit
  )
  deepEq(lineTexts(lines), ['a b', 'c'])
})
test('wrapStyledRuns turns newlines inside a text run into line breaks', () => {
  const lines = wrapStyledRuns([run('a\nb\r\nc')], 100, measureUnit)
  deepEq(lineTexts(lines), ['a', 'b', 'c'])
})
test('wrapStyledRuns keeps an empty line between consecutive newlines', () => {
  const lines = wrapStyledRuns([run('a\n\nb')], 100, measureUnit)
  deepEq(lineTexts(lines), ['a', '', 'b'])
})
test('wrapStyledRuns returns one empty line for empty runs', () => {
  const lines = wrapStyledRuns([], 100, measureUnit)
  eq(lines.length, 1)
  eq(lines[0].length, 0)
})

// --- isCopyableTableScope ----------------------------------------------------
const inAssistant = { inCode: false, inPreview: false, chatFlowKind: 'assistant-step', groupPart: null, compact: false }

test('isCopyableTableScope accepts assistant-reply tables', () => {
  eq(isCopyableTableScope(inAssistant), true)
  eq(isCopyableTableScope({ ...inAssistant, groupPart: 'answer' }), true)
})
test('isCopyableTableScope accepts sidebar Markdown preview tables', () => {
  eq(isCopyableTableScope({ inCode: false, inPreview: true, chatFlowKind: null, groupPart: null, compact: false }), true)
  eq(isCopyableTableScope({ inCode: false, inPreview: true, chatFlowKind: null, groupPart: null, compact: true }), true)
})
test('isCopyableTableScope rejects code hosts everywhere', () => {
  eq(isCopyableTableScope({ ...inAssistant, inCode: true }), false)
  eq(isCopyableTableScope({ inCode: true, inPreview: true, chatFlowKind: null, groupPart: null, compact: false }), false)
})
test('isCopyableTableScope rejects reasoning, compact, tool, and product tables', () => {
  eq(isCopyableTableScope({ ...inAssistant, groupPart: 'reasoning' }), false)
  eq(isCopyableTableScope({ ...inAssistant, compact: true }), false)
  eq(isCopyableTableScope({ ...inAssistant, chatFlowKind: 'tool-call' }), false)
  eq(isCopyableTableScope({ inCode: false, inPreview: false, chatFlowKind: null, groupPart: null, compact: false }), false)
  eq(isCopyableTableScope(null), false)
  eq(isCopyableTableScope(undefined), false)
})
test('shouldSkipFrozenBoxProperty unfreezes inline code and file-link controls only', () => {
  eq(shouldSkipFrozenBoxProperty('width', 'CODE', true), true)
  eq(shouldSkipFrozenBoxProperty('max-height', 'button', true), true)
  eq(shouldSkipFrozenBoxProperty('min-width', 'code', true), true)
  eq(shouldSkipFrozenBoxProperty('width', 'code', false), false)
  eq(shouldSkipFrozenBoxProperty('width', 'svg', true), false)
  eq(shouldSkipFrozenBoxProperty('height', 'IMG', true), false)
  eq(shouldSkipFrozenBoxProperty('width', 'DIV', false), false)
  eq(shouldSkipFrozenBoxProperty('width', 'SPAN', true), true)
  eq(shouldSkipFrozenBoxProperty('color', 'button', true), false)
})

// --- answer footer helpers ---------------------------------------------------
test('elapsedBetween reads a valid turn span and rejects invalid spans', () => {
  eq(elapsedBetween(1000, 2500), 1500)
  eq(elapsedBetween(1000, 1000), 0)
  eq(elapsedBetween(2000, 1000), null)
  eq(elapsedBetween(undefined, 1000), null)
  eq(elapsedBetween(1000, NaN), null)
})
test('usageOutputTokens accepts non-negative finite token counts only', () => {
  eq(usageOutputTokens({ outputTokens: 12 }), 12)
  eq(usageOutputTokens({ outputTokens: 0 }), 0)
  eq(usageOutputTokens({ outputTokens: -1 }), null)
  eq(usageOutputTokens({ outputTokens: '12' }), null)
  eq(usageOutputTokens({ outputTokens: Infinity }), null)
  eq(usageOutputTokens(null), null)
  eq(usageOutputTokens(undefined), null)
})
test('formatTokenSpeed follows DSH TPS rounding and rejects missing parts', () => {
  eq(formatTokensPerSecond(3.24), '3.2')
  eq(formatTokensPerSecond(9.96), '10')
  eq(formatTokensPerSecond(10.4), '10')
  eq(formatTokensPerSecond(42.6), '43')
  eq(formatTokenSpeed(45, 1000), '45 tok/s')
  eq(formatTokenSpeed(9, 2000), '4.5 tok/s')
  eq(formatTokenSpeed(0, 1000), '')
  eq(formatTokenSpeed(10, 0), '')
  eq(formatTokenSpeed(undefined, 1000), '')
  eq(formatTokenSpeed(10, undefined), '')
})
test('formatAnswerDuration matches the shipped Chat turn format', () => {
  eq(formatAnswerDuration(0), '0s')
  eq(formatAnswerDuration(1234), '1s')
  eq(formatAnswerDuration(43210), '43s')
  eq(formatAnswerDuration(60000), '1m 0s')
  eq(formatAnswerDuration(125000), '2m 5s')
  eq(formatAnswerDuration(3_600_000), '1h 0m 0s')
  eq(formatAnswerDuration(125000, { hourUnit: '小时', minuteUnit: '分', secondUnit: '秒' }), '2分5秒')
  eq(formatAnswerDuration(-1), '')
  eq(formatAnswerDuration(undefined), '')
})
const durationUnits = { hourUnit: 'h ', minuteUnit: 'm ', secondUnit: 's' }
test('duration breakdown hides unrecorded rows and keeps top-level rows additive', () => {
  const breakdown = {
    totalMs: 890_400,
    modelMs: 694_300,
    modelRecorded: 1,
    assistantSteps: 1,
    ttftMs: 0,
    ttftRecorded: 0,
    decodeMs: 0,
    decodeRecorded: 0,
    toolMs: 177_200,
    toolRecorded: 1,
    toolCalls: 1,
    complete: true
  }
  const rows = formatDurationBreakdown(breakdown, durationUnits)
  eq(rows.map((row) => row.key).join(','), 'model,tools,other')
  eq(rows.reduce((sum, row) => sum + row.seconds, 0), 890)
  eq(rows.find((row) => row.key === 'model').text, '11m 34s')
  eq(rows.find((row) => row.key === 'tools').text, '2m 57s')
  eq(rows.find((row) => row.key === 'other').seconds, 19)
  eq(rows.find((row) => row.key === 'other').text, '19s')
})
test('duration breakdown splits model time into token wait and generation without losing a second', () => {
  const breakdown = {
    totalMs: 12_400,
    modelMs: 7_200,
    modelRecorded: 1,
    assistantSteps: 1,
    ttftMs: 1_600,
    ttftRecorded: 1,
    decodeMs: 5_600,
    decodeRecorded: 1,
    toolMs: 2_500,
    toolRecorded: 1,
    toolCalls: 1,
    complete: true
  }
  const rows = formatDurationBreakdown(breakdown, durationUnits)
  eq(rows.map((row) => row.key).join(','), 'model,ttft,decode,tools,other')
  const get = (key) => rows.find((row) => row.key === key)
  eq(get('model').seconds, get('ttft').seconds + get('decode').seconds)
  eq(get('model').seconds + get('tools').seconds + get('other').seconds, 12)
  eq(get('ttft').sub, true)
  eq(get('decode').sub, true)
})
test('duration breakdown hides partial or unavailable timing rows', () => {
  const partialTokens = {
    totalMs: 3_000,
    modelMs: 2_000,
    modelRecorded: 2,
    assistantSteps: 2,
    ttftMs: 500,
    ttftRecorded: 1,
    decodeMs: 1_500,
    decodeRecorded: 1,
    toolMs: 0,
    toolRecorded: 0,
    toolCalls: 0,
    complete: true
  }
  const partialRows = formatDurationBreakdown(partialTokens, durationUnits)
  eq(partialRows.map((row) => row.key).join(','), 'model,tools,other')
  const incomplete = {
    totalMs: 5_000,
    modelMs: 2_000,
    modelRecorded: 1,
    assistantSteps: 1,
    toolMs: 1_000,
    toolRecorded: 1,
    toolCalls: 2,
    complete: false
  }
  const incompleteRows = formatDurationBreakdown(incomplete, durationUnits)
  eq(incompleteRows.map((row) => row.key).join(','), 'model,tools')
  eq(incompleteRows.every((row) => row.text !== '未记录' && row.text !== 'Not recorded'), true)
})
test('duration breakdown shows output speed only when every model step records tokens', () => {
  const breakdown = {
    totalMs: 12_400,
    modelMs: 7_200,
    modelRecorded: 2,
    assistantSteps: 2,
    ttftMs: 1_600,
    ttftRecorded: 2,
    decodeMs: 4_000,
    decodeRecorded: 2,
    decodeTokens: 160,
    decodeTokenRecorded: 2,
    toolMs: 0,
    toolRecorded: 0,
    toolCalls: 0,
    complete: true
  }
  const rows = formatDurationBreakdown(breakdown, durationUnits)
  eq(rows.map((row) => row.key).join(','), 'model,ttft,decode,speed,tools,other')
  const speed = rows.find((row) => row.key === 'speed')
  eq(speed.text, '40 tok/s')
  eq(speed.sub, true)
  eq(rows.filter((row) => !row.sub).reduce((sum, row) => sum + (typeof row.seconds === 'number' ? row.seconds : 0), 0), 12)
  const partial = { ...breakdown, decodeTokenRecorded: 1 }
  eq(formatDurationBreakdown(partial, durationUnits).some((row) => row.key === 'speed'), false)
  const zeroTime = { ...breakdown, decodeMs: 0 }
  eq(formatDurationBreakdown(zeroTime, durationUnits).some((row) => row.key === 'speed'), false)
})
test('resolveExportScale caps long sides below the canvas limit', () => {
  eq(resolveExportScale(800, 600), 2)
  eq(resolveExportScale(10000, 1000), 1.63)
  eq(resolveExportScale(20000, 100), 0.81)
  eq(resolveExportScale(100000, 100), 0.5)
})
test('assistantStreamFirstTokenTime follows DSH packed and raw stream rules', () => {
  eq(assistantStreamFirstTokenTime([
    { type: 'chunk', time: 500, chunk: { type: 'block-start', index: 0, blockType: 'text' } },
    { type: 'text-chunks', time0: 1000, index: 0, dt: [100, 50], texts: ['', 'hi', ''] }
  ]), 1100)
  eq(assistantStreamFirstTokenTime([
    { type: 'reasoning-chunks', time0: 700, index: 0, dt: [], texts: ['', ''] },
    { type: 'reasoning-chunks', time0: 800, index: 1, dt: [25], texts: ['', 'think'] }
  ]), 825)
  eq(assistantStreamFirstTokenTime([
    { type: 'tool-call-chunks', time0: 2000, index: 1, dt: [10], id: 'c1', name: 'read', args: ['', '{}'] }
  ]), 2000)
  eq(assistantStreamFirstTokenTime([
    { type: 'tool-call-chunks', time0: 3000, index: 1, dt: [25], id: 'c1', args: ['', '{}'] }
  ]), 3025)
  eq(assistantStreamFirstTokenTime([
    { type: 'chunk', time: 50, chunk: { type: 'usage', usage: { outputTokens: 1 } } },
    { type: 'chunk', time: 60, chunk: { type: 'tool-call-delta', index: 0, id: 'c1', argumentsDelta: '' } }
  ]), undefined)
})
test('turnTokenTimingsFromEvents folds model, token timings, retries and ignores transient rows', () => {
  const entries = [
    { type: 'event', event: { type: 'step/start', time: 1000, data: { turn: 1, step: 1 } } },
    { type: 'transient', event: { type: 'assistant/live-chunk', time: 1100, data: { chunk: { type: 'text-delta', index: 0, text: 'x' } } } },
    { type: 'event', event: { type: 'assistant/attempt', time: 1150, data: { turn: 1, step: 1, stream: [
      { type: 'text-chunks', time0: 1200, index: 0, dt: [], texts: ['retry'] }
    ] } } },
    { type: 'event', event: { type: 'assistant/message', time: 3000, data: { turn: 1, step: 1, usage: { outputTokens: 100 }, stream: [
      { type: 'text-chunks', time0: 1500, index: 0, dt: [100], texts: ['a', 'b'] }
    ] } } },
    { type: 'event', event: { type: 'step/start', time: 4000, data: { turn: 1, step: 2 } } },
    { type: 'event', event: { type: 'assistant/message', time: 5000, data: { turn: 1, step: 2, usage: { outputTokens: 40 }, stream: [
      { type: 'reasoning-chunks', time0: 4200, index: 0, dt: [], texts: ['r'] }
    ] } } },
    { type: 'event', event: { type: 'step/start', time: 6000, data: { turn: 2, step: 1 } } },
    { type: 'event', event: { type: 'assistant/message', time: 7000, data: { turn: 2, step: 1, stream: [
      { type: 'chunk', time: 6100, chunk: { type: 'usage', usage: {} } }
    ] } } },
    { type: 'event', event: { type: 'assistant/message', time: 8000, data: { turn: 9, step: 1, stream: [
      { type: 'text-chunks', time0: 7500, index: 0, dt: [], texts: ['orphan'] }
    ] } } }
  ]
  const timings = turnTokenTimingsFromEvents(entries)
  const first = timings.get(1)
  eq(first.modelMs, (3000 - 1000) + (5000 - 4000))
  eq(first.modelRecorded, 2)
  eq(first.ttftMs, (1200 - 1000) + (4200 - 4000))
  eq(first.ttftRecorded, 2)
  eq(first.decodeMs, (3000 - 1200) + (5000 - 4200))
  eq(first.decodeRecorded, 2)
  eq(first.decodeTokens, 140)
  eq(first.decodeTokenRecorded, 2)
  const second = timings.get(2)
  eq(second.modelMs, 1000)
  eq(second.modelRecorded, 1)
  eq(second.ttftRecorded, 0)
  eq(second.decodeRecorded, 0)
  eq(timings.has(9), false)
})
test('mergeBreakdownTokenTimings restores model and token rows removed from the DSH 0.4.0 Chat snapshot', () => {
  const turn = { turn: 7, start: { time: 1000 }, end: { time: 12000 } }
  const snapshot = {
    nodes: {
      values: () => [
        {
          kind: 'assistant-step',
          key: 'answer-key',
          data: {
            finalNode: {
              messageId: 'm1',
              usage: { outputTokens: 90 }
            }
          },
          location: { kind: 'turn', turn }
        },
        {
          kind: 'turn-tail',
          key: 'tail-key',
          data: { turn: 7, closing: { finalNode: { messageId: 'm1' } } },
          location: { kind: 'turn', turn }
        }
      ]
    },
    timeline: { turns: new Map([[7, turn]]) }
  }
  const facts = answerFactsFor(snapshot, 'm1')
  eq(facts.durationMs, 11000)
  eq(facts.breakdown.modelMs, 0)
  eq(facts.breakdown.modelRecorded, 0)
  eq(facts.breakdown.ttftRecorded, 0)
  const entries = [
    { type: 'event', event: { type: 'step/start', time: 1000, data: { turn: 7, step: 1 } } },
    { type: 'event', event: { type: 'assistant/message', time: 7200, data: { turn: 7, step: 1, usage: { outputTokens: 90 }, stream: [
      { type: 'text-chunks', time0: 1600, index: 0, dt: [], texts: ['hello'] }
    ] } } }
  ]
  const timing = turnTokenTimingsFromEvents(entries).get(7)
  const merged = mergeBreakdownTokenTimings(facts.breakdown, timing)
  eq(merged.modelMs, 6200)
  eq(merged.modelRecorded, 1)
  eq(merged.ttftMs, 600)
  eq(merged.ttftRecorded, 1)
  eq(merged.decodeMs, 5600)
  eq(merged.decodeRecorded, 1)
  eq(merged.decodeTokens, 90)
  eq(merged.decodeTokenRecorded, 1)
  const rows = formatDurationBreakdown(merged, durationUnits)
  eq(rows.map((row) => row.key).join(','), 'model,ttft,decode,speed,tools,other')
  eq(rows.find((row) => row.key === 'model').text, '6s')
  eq(rows.find((row) => row.key === 'ttft').sub, true)
  eq(rows.find((row) => row.key === 'decode').sub, true)
  eq(rows.find((row) => row.key === 'speed').text, '16 tok/s')
  const kept = mergeBreakdownTokenTimings({
    ...facts.breakdown,
    ttftMs: 700,
    ttftRecorded: 2,
    decodeMs: 5500,
    decodeRecorded: 2
  }, timing)
  eq(kept.ttftRecorded, 2)
  eq(kept.ttftMs, 700)
})
test('answerFactsFor derives answer key and duration from a chat snapshot', () => {
  const turn = { start: { time: 1000 }, end: { time: 3500 } }
  const snapshot = {
    nodes: {
      values: () => [
        {
          kind: 'assistant-step',
          key: 'answer-key',
          data: { finalNode: { messageId: 'm1' } },
          location: { kind: 'turn', turn }
        },
        {
          kind: 'turn-tail',
          key: 'tail-key',
          data: { turn: 7, closing: { finalNode: { messageId: 'm1' } } },
          location: { kind: 'turn', turn }
        }
      ]
    },
    timeline: { turns: new Map([[7, turn]]) }
  }
  const facts = answerFactsFor(snapshot, 'm1')
  eq(facts.answerKey, 'answer-key')
  eq(facts.durationMs, 2500)
  eq(answerFactsFor(snapshot, 'missing'), null)
})
test('answerFactsFor reads turn boundaries from snapshot.timeline when location is unresolved', () => {
  const snapshot = {
    nodes: {
      values: () => [
        {
          kind: 'turn-tail',
          key: 'tail-key',
          data: { turn: 7, closing: { finalNode: { messageId: 'm2' } } },
          location: { kind: 'unresolved' }
        }
      ]
    },
    timeline: { turns: new Map([[7, { start: { time: 500 }, end: { time: 4000 } }]]) }
  }
  const facts = answerFactsFor(snapshot, 'm2')
  eq(facts.durationMs, 3500)
})
test('answerFactsFor hides the duration when snapshot.timeline marks the turn stopped', () => {
  const snapshot = {
    nodes: {
      values: () => [
        {
          kind: 'turn-tail',
          key: 'tail-key',
          data: { turn: 7, closing: { finalNode: { messageId: 'm2' } } },
          location: { kind: 'unresolved' }
        }
      ]
    },
    timeline: {
      turns: new Map([[7, {
        start: { time: 500 },
        end: { time: 4000, data: { reason: { kind: 'interrupted' } } }
      }]])
    }
  }
  const facts = answerFactsFor(snapshot, 'm2')
  eq(facts.durationMs, null)
})
test('answerFactsFor falls back to legacy turn timings on DSH <= 0.3.0-rc.1', () => {
  const snapshot = {
    nodes: {
      values: () => [
        {
          kind: 'turn-tail',
          key: 'tail-key',
          data: { turn: 7, closing: { finalNode: { messageId: 'm2' } } },
          location: { kind: 'unresolved' }
        }
      ]
    },
    legacy: { turnTimings: new Map([[7, { startTime: 500, endTime: 4000 }]]) }
  }
  const facts = answerFactsFor(snapshot, 'm2')
  eq(facts.durationMs, 3500)
})
test('answerFactsFor derives model, token and tool timing shares for the turn', () => {
  const turn = { turn: 7, start: { time: 1000 }, end: { time: 7000 } }
  const snapshot = {
    nodes: {
      values: () => [
        {
          kind: 'assistant-step',
          key: 'answer-key',
          data: {
            finalNode: {
              messageId: 'm9',
              usage: { outputTokens: 250 },
              timing: { stepStartTime: 1000, firstTokenTime: 1500, completedTime: 3000 }
            }
          },
          location: { kind: 'turn', turn }
        },
        {
          kind: 'tool-call',
          key: 'tool-key',
          data: { root: { kind: 'tool-result', callTime: 3100, time: 4100 } },
          location: { kind: 'turn', turn }
        },
        {
          kind: 'turn-tail',
          key: 'tail-key',
          data: { turn: 7, closing: { finalNode: { messageId: 'm9' } } },
          location: { kind: 'turn', turn }
        }
      ]
    },
    legacy: { turnTimings: new Map() }
  }
  const facts = answerFactsFor(snapshot, 'm9')
  eq(facts.durationMs, 6000)
  eq(facts.breakdown.totalMs, 6000)
  eq(facts.breakdown.modelMs, 2000)
  eq(facts.breakdown.ttftMs, 500)
  eq(facts.breakdown.decodeMs, 1500)
  eq(facts.breakdown.decodeTokens, 250)
  eq(facts.breakdown.decodeTokenRecorded, 1)
  eq(facts.breakdown.toolMs, 1000)
  eq(facts.breakdown.toolCalls, 1)
  eq(facts.breakdown.complete, true)
  const rows = formatDurationBreakdown(facts.breakdown, durationUnits)
  eq(rows.find((row) => row.key === 'speed').text, '167 tok/s')
})
test('answerFactsFor hides the duration for stopped or failed turns like the shipped header', () => {
  const turn = {
    turn: 8,
    start: { time: 1000 },
    end: { time: 3500, data: { reason: { kind: 'aborted' } } }
  }
  const snapshot = {
    nodes: {
      values: () => [
        {
          kind: 'assistant-step',
          key: 'answer-key',
          data: { finalNode: { messageId: 'm10' } },
          location: { kind: 'turn', turn }
        },
        {
          kind: 'turn-tail',
          key: 'tail-key',
          data: { turn: 8, closing: { finalNode: { messageId: 'm10' } } },
          location: { kind: 'turn', turn }
        }
      ]
    },
    legacy: { turnTimings: new Map() }
  }
  const facts = answerFactsFor(snapshot, 'm10')
  eq(facts.durationMs, null)
  eq(facts.breakdown.totalMs, null)
})

if (failures.length > 0) {
  for (const failure of failures) console.error(`FAIL ${failure}`)
  console.error(`test-serializer: ${passed} passed, ${failures.length} failed`)
  process.exit(1)
}
console.log(`test-serializer: ${passed} passed, 0 failed`)
