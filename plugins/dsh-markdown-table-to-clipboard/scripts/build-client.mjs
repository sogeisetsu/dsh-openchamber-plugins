#!/usr/bin/env node
/**
 * Build the Client bundle for dsh-markdown-table-to-clipboard.
 *
 * The Host serves `<plugin>/client.js` as-is: there is no bundler at install
 * time and the Module Loader cannot resolve relative imports, so the runtime
 * file must stay one script. The sources live under `src/` and are
 * concatenated here in a fixed order inside one factory closure.
 *
 * Usage, from the plugin directory:
 *   node scripts/build-client.mjs           # write client.js
 *   node scripts/build-client.mjs --check   # exit 1 when client.js is stale
 *
 * No dependencies, no network.
 */
import { readFile, writeFile, readdir } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = dirname(fileURLToPath(import.meta.url))
const PLUGIN = join(HERE, '..')
const OUTPUT = join(PLUGIN, 'client.js')

/** Concatenation order. Every file is a slice of the factory body. */
export const PARTS = [
  '00-boot.js',
  'serializer.js',
  'hide-feedback.js',
  'linebreaks.js',
  'table-read.js',
  'table-png.js',
  'answer-export.js',
  'table-toolbar.js',
  'answer-footer.js',
  'settings.js',
  'plugin.js',
]

export const BANNER =
  '// GENERATED FILE — do not edit. Built from src/ by `node scripts/build-client.mjs`.\n'

/** Assemble the bundle text without writing anything. */
export async function buildBundle() {
  const present = (await readdir(join(PLUGIN, 'src'))).filter((name) => name.endsWith('.js')).sort()
  const listed = [...PARTS].sort()
  const missing = present.filter((name) => !listed.includes(name))
  const absent = listed.filter((name) => !present.includes(name))
  if (missing.length > 0 || absent.length > 0) {
    throw new Error(
      `src/ and PARTS disagree — add to PARTS: [${missing.join(', ')}]; missing file: [${absent.join(', ')}]`
    )
  }
  const chunks = []
  for (const part of PARTS) {
    const text = await readFile(join(PLUGIN, 'src', part), 'utf8')
    chunks.push(text.endsWith('\n') ? text : text + '\n')
  }
  return BANNER + chunks.join('')
}

async function main() {
  const check = process.argv.includes('--check')
  const bundle = await buildBundle()
  if (check) {
    const current = await readFile(OUTPUT, 'utf8').catch(() => '')
    if (current === bundle) {
      console.log('client.js is up to date')
      return 0
    }
    console.error('client.js is stale — run `node scripts/build-client.mjs`')
    return 1
  }
  await writeFile(OUTPUT, bundle, 'utf8')
  console.log(`client.js rebuilt from ${PARTS.length} parts (${bundle.split('\n').length - 1} lines)`)
  return 0
}

if (process.argv[1] !== undefined && import.meta.url === new URL(`file://${process.argv[1].replace(/\\/gu, '/')}`).href) {
  process.exitCode = await main()
}
