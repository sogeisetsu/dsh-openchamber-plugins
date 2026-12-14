#!/usr/bin/env node
/**
 * Guard the ligature table.
 *
 * The panel only ever states "this font has no ligatures" from `LIGATURE_KNOWN`,
 * so every code-capable family the bundle offers must have a verdict there.
 * The missing entry is exactly what shipped a disabled checkbox over visibly
 * ligated Cascadia Code, so this check exists to make that class of omission
 * fail loudly instead of silently falling back to "unknown".
 *
 * Zero dependencies; run from the repository root:
 *   node plugins/dsh-style-switcher/scripts/check-ligatures.mjs
 */
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const source = readFileSync(join(here, '..', 'src', 'fonts.js'), 'utf8')

const tableStart = source.indexOf('const LIGATURE_KNOWN = {')
if (tableStart === -1) {
  console.error('check-ligatures: LIGATURE_KNOWN not found in src/fonts.js')
  process.exit(1)
}
const tableEnd = source.indexOf('\n    };', tableStart)
if (tableEnd === -1) {
  console.error('check-ligatures: LIGATURE_KNOWN is not terminated')
  process.exit(1)
}
const table = source.slice(tableStart, tableEnd)

const known = new Map()
for (const match of table.matchAll(/'([^']+)':\s*(true|false)/g)) {
  known.set(match[1], match[2] === 'true')
}

const fontsStart = source.indexOf('const BUILTIN_FONTS = [')
const fontsEnd = source.indexOf('\n    ];', fontsStart)
if (fontsStart === -1 || fontsEnd === -1) {
  console.error('check-ligatures: BUILTIN_FONTS not found')
  process.exit(1)
}
const fonts = source.slice(fontsStart, fontsEnd)

const problems = []

for (const match of fonts.matchAll(/family: '([^']+)', kinds: \[([^\]]+)\]/g)) {
  const family = match[1]
  const kinds = match[2]
  if (!kinds.includes("'code'")) continue
  if (!known.has(family.toLowerCase())) {
    problems.push('missing verdict for code family: ' + family)
  }
}

for (const key of known.keys()) {
  if (key !== key.toLowerCase()) problems.push('table key is not lower-case: ' + key)
}

// The table is useless if it answers nothing; keep it honest about its size.
if (known.size < 10) problems.push('table looks truncated: only ' + known.size + ' entries')

if (problems.length > 0) {
  for (const problem of problems) console.error('check-ligatures: ' + problem)
  process.exit(1)
}

const positives = [...known.values()].filter(Boolean).length
console.log(
  'check-ligatures: ' + known.size + ' families (' + positives + ' with ligatures, '
  + (known.size - positives) + ' without), every code-capable bundled family covered'
)
