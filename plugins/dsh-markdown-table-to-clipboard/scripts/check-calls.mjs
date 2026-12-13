#!/usr/bin/env node
/**
 * Call/definition consistency check for `client.js`.
 *
 * `node --check` validates syntax only, so a renamed helper whose call site was
 * not updated passes it and throws at runtime — inside a scan pass that then
 * silently disables the feature. This check closes that gap for this bundle's
 * own helpers: every call whose name follows the bundle's verb-noun convention
 * (`findX`, `isX`, `createX`, `buildX`, …) must have a declaration in the file.
 *
 * Scope is deliberately narrow: only the bundle's helper naming convention is
 * checked, so globals (`document.querySelector`, `Math.round`, …) never produce
 * noise, at the cost of missing a hypothetical `window.someHelper()`.
 *
 * Pattern copied from `dsh-collapse-long-user-messages/scripts/check-calls.mjs`
 * with this bundle's verb list.
 *
 * Zero dependencies, Node >= 22. Exit 0 clean, 1 on a missing definition.
 */
import { readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const scriptDir = dirname(fileURLToPath(import.meta.url))
const CLIENT = resolve(scriptDir, '..', 'client.js')

const VERBS = [
  'find', 'is', 'create', 'build', 'make', 'normalize', 'write', 'read',
  'report', 'scan', 'schedule', 'start', 'stop', 'subscribe', 'apply',
  'measure', 'render', 'clamp', 'resolve', 'sync', 'escape', 'decorate',
  'refresh', 'flash', 'run', 'cell', 'rows', 'fallback',
]

const source = readFileSync(CLIENT, 'utf8')

const declared = new Set()
for (const match of source.matchAll(/\b(?:function|const|let|var|class)\s+([A-Za-z_$][\w$]*)/g)) {
  declared.add(match[1])
}
for (const match of source.matchAll(/\bfunction\s+([A-Za-z_$][\w$]*)\s*\(/g)) {
  declared.add(match[1])
}

const callPattern = new RegExp(`(?<![.\\w$])((?:${VERBS.join('|')})[A-Z][\\w$]*)\\s*\\(`, 'g')
const calls = new Map()
for (const match of source.matchAll(callPattern)) {
  const name = match[1]
  if (!calls.has(name)) {
    const line = source.slice(0, match.index).split('\n').length
    calls.set(name, line)
  }
}

const missing = [...calls].filter(([name]) => !declared.has(name))

if (missing.length === 0) {
  console.log(`check-calls: ${calls.size} helper call(s) in client.js, all defined`)
  process.exit(0)
}

for (const [name, line] of missing) {
  console.error(`check-calls: ${name}() is called at line ${line} but never defined in client.js`)
}
process.exit(1)
