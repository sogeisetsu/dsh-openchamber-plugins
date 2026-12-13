#!/usr/bin/env node
/**
 * Copy check for the eight shipped locales.
 *
 * Two failure modes motivated this script:
 *  - a locale missing keys another one has (ragged fallbacks mid-sentence), and
 *  - a key the panel asks for that no locale defines at all, which renders the
 *    raw key name (`t()` falls back to the key). A parity-only check cannot see
 *    that one, so this script also walks `src/` for every `t('…')` call.
 *
 * Usage, from the plugin directory:
 *   node scripts/check-copy.mjs
 *
 * Exit 1 on a missing/unpaired key, an empty value, or a used key with no entry.
 * No dependencies, no network.
 */
import { readFile, readdir } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = dirname(fileURLToPath(import.meta.url))
const PLUGIN = join(HERE, '..')
const SRC = join(PLUGIN, 'src')
const REFERENCE = 'zh'
const EXPECTED_LOCALES = ['de', 'en', 'es', 'fr', 'ja', 'pt', 'ru', 'zh']

const fail = (message) => {
  console.error(`check-copy: ${message}`)
  process.exit(1)
}

const read = (name) => readFile(join(SRC, name), 'utf8')

// The dictionaries are plain object literals merged in three source files.
const copySources = ['copy-base.js', 'copy-v11.js', 'copy-v14.js']
const copyText = (await Promise.all(copySources.map(read))).join('\n')
let dictionaries
try {
  dictionaries = new Function(`${copyText}\nreturn DICTS_V14;`)()
} catch (error) {
  fail(`could not evaluate the dictionaries: ${error instanceof Error ? error.message : String(error)}`)
}

const locales = Object.keys(dictionaries).sort()
if (locales.join(',') !== EXPECTED_LOCALES.join(',')) {
  fail(`expected locales ${EXPECTED_LOCALES.join(', ')}, found ${locales.join(', ')}`)
}

const reference = [...Object.keys(dictionaries[REFERENCE])].sort()
const problems = []

for (const locale of locales) {
  const table = dictionaries[locale]
  const keys = [...Object.keys(table)].sort()
  for (const key of reference.filter((name) => !keys.includes(name))) problems.push(`${locale}: missing key ${key}`)
  for (const key of keys.filter((name) => !reference.includes(name))) problems.push(`${locale}: extra key ${key}`)
  for (const key of keys) {
    const value = table[key]
    if (typeof value !== 'string' || value.trim() === '') problems.push(`${locale}: empty value for ${key}`)
    else if (value === key) problems.push(`${locale}: value is the raw key for ${key}`)
  }
}

// Keys the client asks for, including the ones it builds from data.
const lookIds = []
const looksText = (await Promise.all(['looks-base.js', 'looks-added.js'].map(read))).join('\n')
for (const match of looksText.matchAll(/^\s*id: '([^']+)',$/gmu)) lookIds.push(match[1])

const fontsText = await read('fonts.js')
const slotsMatch = /const FONT_SLOTS = \[([^\]]+)\]/u.exec(fontsText)
if (slotsMatch === null) fail('could not read FONT_SLOTS from src/fonts.js')
const slots = slotsMatch[1].split(',').map((part) => part.trim().replace(/^'|'$/gu, ''))
// Only slots with a native role get a `panel.fontSync<Slot>` hint; the rest use
// `panel.fontSyncLocal`.
const rolesMatch = /const FONT_NATIVE_ROLES = \{([^}]+)\}/u.exec(fontsText)
if (rolesMatch === null) fail('could not read FONT_NATIVE_ROLES from src/fonts.js')
const nativeSlots = [...rolesMatch[1].matchAll(/([a-z]+)\s*:/gu)].map((match) => match[1])
const capitalize = (value) => value.charAt(0).toUpperCase() + value.slice(1)

const used = new Set()
const sources = (await readdir(SRC)).filter((name) => name.endsWith('.js'))
for (const name of sources) {
  const text = await read(name)
  for (const match of text.matchAll(/\bt\(\s*'([^']+)'\s*\)/gu)) used.add(match[1])
  for (const match of text.matchAll(/\bt\(\s*"([^"]+)"\s*\)/gu)) used.add(match[1])
  // Any complete locale key quoted anywhere in the client counts, not only the
  // ones passed straight to `t()`: `FONT_SLOT_LABEL = { ui: 'panel.fontSlotUi', … }`
  // and the `panel.fontSyncLocal` branch of the sync hint live outside a `t(...)`
  // call. A literal followed by `+` is a prefix of a composed key, not a key.
  for (const match of text.matchAll(/'((?:panel|style)\.[A-Za-z0-9_-]+)'(?!\s*\+)/gu)) used.add(match[1])
  // Keys composed from data, which no literal scan can see.
  if (text.includes("'style.' + style.id")) {
    for (const id of lookIds) {
      used.add(`style.${id}.name`)
      used.add(`style.${id}.desc`)
    }
  }
  if (text.includes("'panel.fontSample.'")) {
    for (const slot of slots) used.add(`panel.fontSample.${slot}`)
  }
  if (text.includes("'panel.fontSync' +")) {
    for (const slot of nativeSlots) used.add(`panel.fontSync${capitalize(slot)}`)
  }
}

for (const key of [...used].sort()) {
  if (dictionaries[REFERENCE][key] === undefined) problems.push(`used but not defined: ${key}`)
}

if (problems.length > 0) {
  for (const line of problems) console.error(`  ${line}`)
  fail(`${problems.length} problem(s)`)
}

console.log(
  `check-copy: ${locales.length} locales x ${reference.length} keys, ${used.size} keys used by the client — no gaps`
)
