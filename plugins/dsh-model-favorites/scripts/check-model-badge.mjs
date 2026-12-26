#!/usr/bin/env node
/**
 * Exercise the model.badge fallback used by the label seat.
 *
 * DSH's shipped selector renders the provider-published catalog badge beside
 * the model name when no plugin contributes to conversation.input.model.label:
 * before the name in the trigger, after it in menus. Replacing the seat must
 * keep that fallback, or OpenCode Go loses its quota multiplier.
 *
 * Usage: node plugins/dsh-model-favorites/scripts/check-model-badge.mjs [client.js]
 */
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import vm from 'node:vm'
import path from 'node:path'

const here = path.dirname(fileURLToPath(import.meta.url))
const sourcePath = process.argv[2] === undefined
  ? path.resolve(here, '..', 'client.js')
  : path.resolve(process.argv[2])
const source = readFileSync(sourcePath, 'utf8')
const anchor = "    return {\n      inject: ['slots', 'locale'],"
if (!source.includes(anchor)) {
  console.error('check-model-badge: cannot locate the factory return')
  process.exit(1)
}
const instrumented = source.replace(anchor,
  "    globalThis.__mfpModelBadgeForCheck = { resolveModelBadgeText, modelBadgeView, renderModelLabelFallback };\n" + anchor)
if (instrumented === source) {
  console.error('check-model-badge: failed to instrument the factory')
  process.exit(1)
}

const loader = { definition: null, load(definition) { this.definition = definition } }
const sandbox = { console, window: { __ModuleLoader__: loader } }
vm.createContext(sandbox)
vm.runInContext(instrumented, sandbox, { filename: sourcePath })
const fakeReact = {
  createElement(type, props, ...children) {
    return { type, props: props ?? {}, children }
  }
}
loader.definition.factory(name => {
  if (name === 'react') return fakeReact
  if (name === 'react-dom') return {}
  throw new Error(`unexpected require: ${name}`)
})
const { resolveModelBadgeText, modelBadgeView, renderModelLabelFallback } = sandbox.__mfpModelBadgeForCheck

const failures = []
let checks = 0
function expect(label, actual, wanted) {
  checks += 1
  if (!Object.is(actual, wanted)) failures.push(`${label}: expected ${String(wanted)}, got ${String(actual)}`)
}
function expectEqual(label, actual, wanted) {
  expect(label, JSON.stringify(actual), JSON.stringify(wanted))
}

expect('string badge text passes through', resolveModelBadgeText('8.40×', 'zh'), '8.40×')
expect('Chinese locale resolves Free', resolveModelBadgeText({ en: 'Free', zh: '免费' }, 'zh'), '免费')
expect('English locale resolves Free', resolveModelBadgeText({ en: 'Free', zh: '免费' }, 'en'), 'Free')
expect('base locale tag matches active language', resolveModelBadgeText({ 'zh-CN': '免费' }, 'zh'), '免费')
expect('empty badge text resolves to nothing', resolveModelBadgeText({ en: '', zh: '' }, 'zh'), '')

expectEqual('free badge keeps host tone', modelBadgeView({ text: { en: 'Free', zh: '免费' }, tone: 'success' }, 'zh'),
  { text: '免费', tone: 'success' })
expectEqual('quota multiplier keeps host tone', modelBadgeView({ text: '8.40×', tone: 'warning' }, 'en'),
  { text: '8.40×', tone: 'warning' })
expectEqual('missing tone falls back to outline', modelBadgeView({ text: 'New' }, 'en'),
  { text: 'New', tone: 'outline' })
expectEqual('unknown tone falls back to outline', modelBadgeView({ text: 'New', tone: 'unknown' }, 'en'),
  { text: 'New', tone: 'outline' })
expect('malformed badge is ignored', modelBadgeView({ text: [], tone: 'success' }, 'en'), null)
expect('missing badge is ignored', modelBadgeView(undefined, 'en'), null)

const plain = renderModelLabelFallback({ model: { name: 'DeepSeek V4.1 Flash' } }, 'trigger', 'fallback', 'en')
expect('plain fallback uses the label class', plain.props.className, 'mfp-trigger-label')
expect('plain fallback renders the model name', plain.children[0], 'DeepSeek V4.1 Flash')
expect('plain fallback keeps ellipsis', plain.props.style.textOverflow, 'ellipsis')

const flash = {
  model: {
    name: 'DeepSeek V4.1 Flash',
    badge: { text: { en: 'Free', zh: '免费' }, tone: 'success' }
  }
}
const trigger = renderModelLabelFallback(flash, 'trigger', 'fallback', 'zh')
expect('trigger badge adds the flex label class', trigger.props.className, 'mfp-trigger-label mfp-label-badged')
expect('trigger badge is first', trigger.children[0].props.className, 'mfp-model-badge')
expect('trigger badge tone is forwarded', trigger.children[0].props['data-tone'], 'success')
expect('trigger badge text is localized', trigger.children[0].children[0], '免费')
expect('trigger name follows the badge', trigger.children[1].props.className, 'mfp-label-name')
expect('trigger name stays intact', trigger.children[1].children[0], 'DeepSeek V4.1 Flash')

const option = renderModelLabelFallback(flash, 'option', 'fallback', 'en')
expect('menu option puts the name first', option.children[0].props.className, 'mfp-label-name')
expect('menu option puts the badge last', option.children[1].props.className, 'mfp-model-badge')
expect('menu option keeps the English badge text', option.children[1].children[0], 'Free')

const malformed = renderModelLabelFallback(
  { model: { name: 'Plain', badge: { text: null, tone: 'success' } } },
  'option',
  'fallback',
  'en'
)
expect('malformed badge falls back to the plain label', malformed.props.className, 'mfp-trigger-label')
expect('malformed badge keeps the model name', malformed.children[0], 'Plain')

if (!source.includes('const fallback = renderModelLabelFallback(')) {
  failures.push('the picker label seat must use renderModelLabelFallback as its fallback')
}
for (const tone of ['outline', 'solid', 'neutral', 'quiet', 'success', 'info', 'warning', 'danger']) {
  if (!source.includes(`.mfp-model-badge[data-tone="${tone}"]`)) {
    failures.push(`missing shipped-badge tone style: ${tone}`)
  }
}

if (failures.length > 0) {
  for (const failure of failures) console.error(`check-model-badge: ${failure}`)
  process.exit(1)
}
console.log(`check-model-badge: OK (${checks} cases; badge placement, locale and tone fallback)`)
