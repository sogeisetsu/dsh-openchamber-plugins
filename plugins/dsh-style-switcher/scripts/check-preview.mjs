#!/usr/bin/env node
/**
 * Preview/theme consistency check.
 *
 * A card paints from the same token map as the live override. This check keeps
 * that invariant across both schemes, pins the deliberate Claude and ZCode
 * surfaces, and verifies that ZCode quote text stays legible on its bubble.
 *
 * Usage: node scripts/check-preview.mjs
 *
 * No dependencies, no network.
 */
import { readFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = dirname(fileURLToPath(import.meta.url))
const SRC = join(HERE, '..', 'src')
const SOURCES = ['palette.js', 'looks-base.js', 'looks-added.js', 'tokens.js', 'styles.js']
const text = (await Promise.all(SOURCES.map((name) => readFile(join(SRC, name), 'utf8')))).join('\n')

let model
try {
  model = new Function(
    `const ASSET_VERSION = 1;\n${text}\n`
    + 'return { STYLES, previewPalette, modeTokens, mix, contrastOn, deltaE, STYLESHEET_RAW };'
  )()
} catch (error) {
  console.error(`check-preview: could not evaluate theme sources: ${error instanceof Error ? error.message : String(error)}`)
  process.exit(1)
}

const { STYLES, previewPalette, modeTokens, mix, contrastOn, deltaE, STYLESHEET_RAW } = model
const problems = []
const expect = (condition, message) => {
  if (!condition) problems.push(message)
}
const byId = (id) => STYLES.find((style) => style.id === id)

expect(STYLES.length === 18, `expected 18 looks, found ${STYLES.length}`)

for (const style of STYLES) {
  expect(!Object.prototype.hasOwnProperty.call(style, 'preview'), `${style.id}: manual preview palette is still declared`)
  for (const scheme of ['light', 'dark']) {
    const mode = style[scheme]
    expect(mode !== null && typeof mode === 'object', `${style.id}/${scheme}: missing mode palette`)
    if (mode === null || typeof mode !== 'object') continue
    const tokens = modeTokens(style, mode)
    const preview = previewPalette(style, scheme)
    const expected = {
      conversation: tokens['--dshss-conversation-bg'] || tokens['--dsw-alias-bg-base'],
      sidebar: tokens['--dsw-specific-sidebar-fill'],
      ink: tokens['--dsw-alias-label-primary'],
      accent: tokens['--dsw-alias-state-business-primary'],
      accent2: tokens['--dsw-alias-state-done-primary'],
    }
    for (const key of Object.keys(expected)) {
      expect(
        preview !== null && preview[key] === expected[key],
        `${style.id}/${scheme}: preview ${key} is ${preview && preview[key]}, expected ${expected[key]}`
      )
    }
    if (style.id !== 'zcode') {
      expect(
        tokens['--dshss-quote-color'] === tokens['--dsw-alias-state-business-primary'],
        `${style.id}/${scheme}: quote colour drifted from the default accent`
      )
    }
  }
}

const claudeDark = modeTokens(byId('claude'), byId('claude').dark)
expect(claudeDark['--dsw-alias-bg-base'] === '#151515', 'Claude dark chrome must stay #151515')
expect(claudeDark['--dshss-conversation-bg'] === '#1c1c1b', 'Claude dark conversation must stay #1c1c1b')
expect(claudeDark['--dsw-specific-sidebar-fill'] === '#111111', 'Claude dark left sidebar must stay #111111')

const ibm = byId('ibm')
const ibmLight = modeTokens(ibm, ibm.light)
expect(ibmLight['--dsw-alias-bg-base'] === '#fafafa', 'IBM light canvas must stay #fafafa')
expect(ibmLight['--dsw-specific-sidebar-fill'] === '#ffffff', 'IBM light sidebar must stay #ffffff')
expect(ibmLight['--dsw-alias-bg-layer-2'] === '#f4f4f4', 'IBM light layer 2 must stay #f4f4f4')
expect(ibmLight['--dsw-alias-bg-layer-3'] === '#ebebeb', 'IBM light layer 3 must stay #ebebeb')
expect(ibmLight['--dsw-alias-appearance-selected-border'] === '#8d8d8d', 'IBM light selected-appearance outline must stay #8d8d8d')

const zcode = byId('zcode')
const zcodeLight = modeTokens(zcode, zcode.light)
const zcodeDark = modeTokens(zcode, zcode.dark)
expect(zcodeDark['--dsw-alias-bg-base'] === '#161616', 'ZCode dark app chrome must stay #161616')
expect(zcodeDark['--dshss-conversation-bg'] === '#1b1b1c', 'ZCode dark conversation must be #1b1b1c')
expect(zcodeDark['--dsw-specific-sidebar-fill'] === '#161616', 'ZCode dark left sidebar must stay #161616')
expect(zcodeLight['--dshss-conversation-bg'] === undefined, 'ZCode light must keep its original conversation canvas')
expect(zcodeLight['--dsw-alias-bg-base'] === '#f8f8f8', 'ZCode light conversation must stay #f8f8f8')
expect(zcodeLight['--dsw-specific-sidebar-fill'] === '#f0f0f0', 'ZCode light left sidebar must stay #f0f0f0')
expect(zcodeLight['--dsw-alias-markdown-code-block'] === '#eaeaea', 'ZCode light code block fill must stay #eaeaea')
expect(zcodeDark['--dsw-alias-markdown-code-block'] === '#242424', 'ZCode dark code block fill must stay #242424')
expect(zcodeLight['--dsw-alias-markdown-inline-code'] === '#e6e6e6', 'ZCode light inline code fill must stay #e6e6e6')
expect(zcodeDark['--dsw-alias-markdown-inline-code'] === '#2b2b2b', 'ZCode dark inline code fill must stay #2b2b2b')

for (const [scheme, tokens] of [['light', zcodeLight], ['dark', zcodeDark]]) {
  const canvas = tokens['--dshss-conversation-bg'] || tokens['--dsw-alias-bg-base']
  const codeBg = tokens['--dsw-alias-markdown-code-block']
  const body = tokens['--dsw-alias-label-primary']
  expect(
    contrastOn(codeBg, canvas) >= 1.1,
    `ZCode/${scheme}: code block fill ${codeBg} is too close to the conversation canvas ${canvas}`
  )
  expect(
    deltaE(codeBg, canvas) >= 4.4,
    `ZCode/${scheme}: code block fill ${codeBg} is only ΔE ${deltaE(codeBg, canvas).toFixed(1)} from the canvas ${canvas}`
  )
  expect(
    contrastOn(body, codeBg) >= 4.5,
    `ZCode/${scheme}: code text ${body} has insufficient contrast on ${codeBg}`
  )
}

expect(
  STYLESHEET_RAW.includes(
    'html[data-dsh-style="zcode"] .md-code-block{border:1px solid var(--dsw-alias-border-l3)}'
  ),
  'ZCode block-level code hairline rule is missing'
)
expect(
  STYLESHEET_RAW.includes(
    'html[data-dsh-style="zcode"] body:not([data-ds-dark-theme]) [role="menu"] [class*="_itemDesc"]'
    + '{color:var(--dsw-alias-label-secondary)}'
  ),
  'ZCode light mode-description contrast rule is missing'
)

for (const [scheme, mode, tokens] of [
  ['light', zcode.light, zcodeLight],
  ['dark', zcode.dark, zcodeDark],
]) {
  const bubble = mix(mode.surface2, mode.accent, 0.12)
  const body = tokens['--dsw-alias-label-primary']
  const quote = tokens['--dshss-quote-color']
  expect(quote === mode.quote, `ZCode/${scheme}: explicit quote colour did not reach the token map`)
  expect(contrastOn(quote, bubble) >= 4.5, `ZCode/${scheme}: quote ${quote} has insufficient contrast on ${bubble}`)
  expect(contrastOn(body, bubble) >= 4.5, `ZCode/${scheme}: body has insufficient contrast on ${bubble}`)
  expect(deltaE(quote, body) >= 10, `ZCode/${scheme}: quote ${quote} is too close to body ${body}`)
}

const conversationRule = (id) => (
  `html[data-dsh-style="${id}"] body[data-ds-dark-theme] `
  + '[data-phase]:not([data-phase="plain"]):not([contenteditable]){--dsw-alias-bg-base:var(--dshss-conversation-bg)}'
)
expect(STYLESHEET_RAW.includes(conversationRule('claude')), 'Claude conversation canvas rule is missing')
expect(STYLESHEET_RAW.includes(conversationRule('zcode')), 'ZCode conversation canvas rule is missing')
expect(
  STYLESHEET_RAW.includes(
    'html[data-dsh-style="claude"] body[data-ds-dark-theme] [data-sidebar-right-panel][data-sidebar-right-open]'
    + '{--dsw-alias-bg-base:var(--dshss-conversation-bg,#1c1c1b)}'
  ),
  'Claude dark right-sidebar canvas rule is missing its open-state guard'
)
expect(
  !STYLESHEET_RAW.includes('body[data-ds-dark-theme] [data-sidebar-right-panel]'
    + '{--dsw-alias-bg-base:var(--dshss-conversation-bg,#1c1c1b)'),
  'Claude dark right-sidebar token must not apply while collapsed'
)
expect(
  !STYLESHEET_RAW.includes('background-color:var(--dshss-conversation-bg,#1c1c1b)'),
  'The mounted right-sidebar shell must stay transparent while collapsed'
)
expect(
  STYLESHEET_RAW.includes(
    'html[data-dsh-style] [data-quote-preview]'
    + '{color:var(--dshss-quote-color,var(--dsw-alias-state-business-primary))}'
  ),
  'QuotePreview colour rule is missing'
)

if (problems.length > 0) {
  for (const problem of problems) console.error(`  ${problem}`)
  console.error(`check-preview: ${problems.length} problem(s)`)
  process.exit(1)
}

console.log('check-preview: 18 looks x 2 schemes use effective tokens; special canvases and quote contrast verified')
