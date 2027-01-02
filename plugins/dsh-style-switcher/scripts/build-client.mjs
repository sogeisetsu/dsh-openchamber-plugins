#!/usr/bin/env node
/**
 * Build the plugin's client bundle.
 *
 * The Host serves `<plugin>/client.js` as-is: there is no bundler at install
 * time and the Module Loader cannot resolve relative imports, so the file has to
 * stay a single script. The sources live under `src/` and are concatenated here
 * in a fixed order inside one factory closure — the same shape the loader
 * expects. Behaviour is identical to hand-writing the bundle; the only
 * difference is that the bundle is generated instead of edited.
 *
 * Usage, from the plugin directory:
 *   node scripts/build-client.mjs           # write client.js
 *   node scripts/build-client.mjs --check    # exit 1 when client.js is stale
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
  'palette.js',
  'looks-base.js',
  'looks-added.js',
  'tokens.js',
  'host-tokens.js',
  'fonts.js',
  'neon-path.js',
  'styles.js',
  'copy-base.js',
  'copy-v11.js',
  'copy-v14.js',
  'slogans.js',
  'state.js',
  'components.js',
  'pickers.js',
  'plugin.js',
  '99-tail.js',
]

export const BANNER =
  '// GENERATED FILE — do not edit. Built from src/ by `node scripts/build-client.mjs`.\n'

/** Assemble the bundle text without writing anything. */
export async function buildBundle() {
  // `PARTS` is the only registry: a new src file that nobody added there would be
  // silently dropped, and `--check` would still pass. Refuse to build instead.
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
  // The bundle keeps the single trailing blank line the hand-written file had,
  // so rebuilding a pre-split tree changes exactly one line (the banner).
  return BANNER + chunks.join('') + '\n'
}

async function main() {
  const check = process.argv.includes('--check')
  const bundle = await buildBundle()
  const current = check ? await readFile(OUTPUT, 'utf8').catch(() => '') : ''
  if (check) {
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
