#!/usr/bin/env node
/**
 * Serializer tests for `client.js`.
 *
 * `client.js` runs inside the DSH Web page, so it cannot be imported under
 * Node as-is. The pure serializer section between the
 * `BEGIN PURE SERIALIZER` / `END PURE SERIALIZER` markers touches no DOM
 * globals, so this script lifts that section out of the real file, evaluates
 * it, and exercises it — including the DOM walker, against plain-object fake
 * nodes that mimic the `nodeType`/`nodeName`/`childNodes`/`getAttribute`
 * surface the walker reads.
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
  `${section}\nreturn { normalizeCellText, escapeMarkdownCell, cellNodeToMarkdown, rowsToMarkdown }`
)
const { normalizeCellText, escapeMarkdownCell, cellNodeToMarkdown, rowsToMarkdown } = build()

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
test('normalizeCellText collapses whitespace and NBSP', () => {
  eq(normalizeCellText('  a \n\t b\u00a0 c '), 'a b c')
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
test('br becomes a space', () => {
  eq(cellNodeToMarkdown(el('div', [text('a'), el('br'), text('b')])), 'a b')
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

if (failures.length > 0) {
  for (const failure of failures) console.error(`FAIL ${failure}`)
  console.error(`test-serializer: ${passed} passed, ${failures.length} failed`)
  process.exit(1)
}
console.log(`test-serializer: ${passed} passed, 0 failed`)
