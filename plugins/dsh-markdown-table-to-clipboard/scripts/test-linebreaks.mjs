#!/usr/bin/env node
/**
 * Table-cell line-break tests for the `src/linebreaks.js` helpers.
 *
 * The generated `client.js` runs in the browser, so this zero-dependency test
 * evaluates the source slice with a minimal fake DOM and covers conversion,
 * code/pre exclusions, idempotence, cleanup, and the answer-export clone
 * expansion.
 */
import { readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const scriptDir = dirname(fileURLToPath(import.meta.url))
const pluginDir = resolve(scriptDir, '..')
const serializerSource = readFileSync(join(pluginDir, 'src', 'serializer.js'), 'utf8')
const lineBreaksSource = readFileSync(join(pluginDir, 'src', 'linebreaks.js'), 'utf8')
const { replaceTableBrWithNewline } = new Function(
  `${serializerSource}\nreturn { replaceTableBrWithNewline }`
)()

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
function deepEq(actual, expected) {
  const a = JSON.stringify(actual)
  const b = JSON.stringify(expected)
  if (a !== b) throw new Error(`expected ${b}, got ${a}`)
}

class FakeNode {
  constructor(nodeType, nodeName, nodeValue = null) {
    this.nodeType = nodeType
    this.nodeName = nodeName
    this.nodeValue = nodeValue
    this.childNodes = []
    this.parentNode = null
    this.className = ''
    this.attributes = new Map()
  }
  get textContent() {
    if (this.nodeType === 3) return this.nodeValue ?? ''
    return this.childNodes.map((child) => child.textContent).join('')
  }
  setAttribute(name, value) {
    this.attributes.set(name, String(value))
  }
  getAttribute(name) {
    return this.attributes.has(name) ? this.attributes.get(name) : null
  }
  removeAttribute(name) {
    this.attributes.delete(name)
  }
  appendChild(child) {
    return this.insertBefore(child, null)
  }
  insertBefore(child, reference) {
    if (child.parentNode !== null) child.parentNode.removeChild(child)
    const index = reference === null ? this.childNodes.length : this.childNodes.indexOf(reference)
    if (index === -1) throw new Error('reference node is not a child')
    this.childNodes.splice(index, 0, child)
    child.parentNode = this
    return child
  }
  removeChild(child) {
    const index = this.childNodes.indexOf(child)
    if (index === -1) throw new Error('node is not a child')
    this.childNodes.splice(index, 1)
    child.parentNode = null
    return child
  }
  querySelectorAll(selector) {
    const attrMatch = selector.match(/\[([^\]]+)\]/)
    const attr = attrMatch === null ? null : attrMatch[1]
    const tags = selector.includes('th') || selector.includes('td') ? new Set(['TH', 'TD']) : null
    const matched = []
    const visit = (node) => {
      if (node.nodeType !== 1) return
      const hasAttr = attr === null || node.getAttribute(attr) !== null
      const tagOk = tags === null || tags.has(node.nodeName.toUpperCase())
      if (hasAttr && tagOk) matched.push(node)
      for (const child of node.childNodes) visit(child)
    }
    for (const child of this.childNodes) visit(child)
    return matched
  }
}

const text = (value) => new FakeNode(3, '#text', value)
const el = (name, children = []) => {
  const node = new FakeNode(1, name.toUpperCase())
  for (const child of children) node.appendChild(child)
  return node
}
const code = (children) => {
  const node = el('code', children)
  node.className = 'inline-code'
  return node
}

let documentStub = {
  createElement: (name) => el(name),
  createTextNode: (value) => text(value),
  querySelectorAll: () => []
}
const api = new Function(
  'CAPTION_CLASS',
  'GROUP_CLASS',
  'replaceTableBrWithNewline',
  'document',
  `${lineBreaksSource}\nreturn { normalizeTableLineBreaks, restoreAllTableLineBreaks, expandCellLineBreaksForExport, LINE_BREAK_ATTR }`
)('dsh-mtc-caption', 'dsh-mtc-group', replaceTableBrWithNewline, documentStub)
const { normalizeTableLineBreaks, restoreAllTableLineBreaks, expandCellLineBreaksForExport, LINE_BREAK_ATTR } = api

test('literal br variants become newlines in table cells', () => {
  const cell = el('td', [
    text('a<br>b'),
    el('strong', [text('<BR/>c<br />d')]),
    code([text('<br>')])
  ])
  normalizeTableLineBreaks({ rows: [{ cells: [cell] }] })
  eq(cell.childNodes[0].nodeValue, 'a\nb')
  eq(cell.childNodes[1].childNodes[0].nodeValue, '\nc\nd')
  eq(cell.childNodes[2].childNodes[0].nodeValue, '<br>')
  eq(cell.getAttribute(LINE_BREAK_ATTR), '')
})

test('br inside code, pre, button, and script is left literal', () => {
  const cell = el('td', [
    code([text('<br>')]),
    el('pre', [text('<br>')]),
    el('button', [text('<br>')]),
    el('script', [text('<br>')]),
    text('x<br>y')
  ])
  normalizeTableLineBreaks({ rows: [{ cells: [cell] }] })
  eq(cell.childNodes[0].childNodes[0].nodeValue, '<br>')
  eq(cell.childNodes[1].childNodes[0].nodeValue, '<br>')
  eq(cell.childNodes[2].childNodes[0].nodeValue, '<br>')
  eq(cell.childNodes[3].childNodes[0].nodeValue, '<br>')
  eq(cell.childNodes[4].nodeValue, 'x\ny')
})

test('normalization is idempotent and marks each cell once', () => {
  const cell = el('td', [text('a<br>b')])
  const table = { rows: [{ cells: [cell] }] }
  normalizeTableLineBreaks(table)
  normalizeTableLineBreaks(table)
  eq(cell.childNodes[0].nodeValue, 'a\nb')
  eq(cell.getAttribute(LINE_BREAK_ATTR), '')
})

test('cells without literal br stay untouched and unmarked', () => {
  const keep = text('keep\nline')
  const cell = el('td', [keep])
  normalizeTableLineBreaks({ rows: [{ cells: [cell] }] })
  eq(keep.nodeValue, 'keep\nline')
  eq(cell.getAttribute(LINE_BREAK_ATTR), null)
})

test('cleanup restores only the converted text and removes the cell marker', () => {
  const keep = text('keep\nline')
  const converted = text('a<br />b')
  const cell = el('td', [keep, converted])
  normalizeTableLineBreaks({ rows: [{ cells: [cell] }] })
  eq(converted.nodeValue, 'a\nb')
  documentStub.querySelectorAll = (selector) => {
    eq(selector, '[data-dsh-mtc-linebreak]')
    return [cell]
  }
  restoreAllTableLineBreaks()
  eq(converted.nodeValue, 'a<br />b')
  eq(keep.nodeValue, 'keep\nline')
  eq(cell.getAttribute(LINE_BREAK_ATTR), null)
})

test('export clone expansion replaces newlines with real br elements', () => {
  const cell = el('td', [text('a\nb')])
  cell.setAttribute(LINE_BREAK_ATTR, '')
  expandCellLineBreaksForExport({
    querySelectorAll: (selector) => {
      eq(selector, 'th[data-dsh-mtc-linebreak], td[data-dsh-mtc-linebreak]')
      return [cell]
    }
  })
  deepEq(cell.childNodes.map((node) => [node.nodeType, node.textContent]), [
    [3, 'a'],
    [1, ''],
    [3, 'b']
  ])
  eq(cell.childNodes[1].nodeName, 'BR')
})

if (failures.length === 0) {
  console.log(`test-linebreaks: ${passed} passed, 0 failed`)
  process.exit(0)
}
for (const failure of failures) console.error(`test-linebreaks: ${failure}`)
process.exit(1)
