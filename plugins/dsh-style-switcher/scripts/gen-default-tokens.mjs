#!/usr/bin/env node
/**
 * Regenerate the host-token snapshot inside `src/host-tokens.js`.
 *
 * A split light/dark pick needs the untouched host value for whichever side is
 * set to "default", because `theme.overrideTokens()` always carries both
 * schemes. Those defaults were hand-copied until now, which is exactly how the
 * table drifted four releases behind the host.
 *
 * This script reads the theme stylesheets from an installed DeepSeek Harness,
 * keeps the skin layer (aliases, specific fills, radii, shadows, elevation,
 * focus, menu and mask) and rewrites the block
 * between the `GENERATED:BEGIN/END default-tokens` markers in
 * `src/host-tokens.js`, then rebuilds `client.js` from `src/`.
 *
 * Usage (from the plugin directory):
 *   node scripts/gen-default-tokens.mjs --asar "<DSH install>/resources/app.asar"
 *   node scripts/gen-default-tokens.mjs --css  "<path to the theme src/styles>"
 *   node scripts/gen-default-tokens.mjs --check   # 1 when the snapshot or the bundle is stale
 *
 * Only Node built-ins are used, and no path is baked into the output; the
 * generator prints the host version it read, while the snapshot stores only the
 * token values.
 */
import { readFile, writeFile } from 'node:fs/promises'
import { buildBundle } from './build-client.mjs'
import { open } from 'node:fs/promises'
import { join, resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = dirname(fileURLToPath(import.meta.url))
const PLUGIN = resolve(HERE, '..')
const SOURCE = join(PLUGIN, 'src', 'host-tokens.js')
const BEGIN = '// GENERATED:BEGIN default-tokens'
const END = '// GENERATED:END default-tokens'
const THEME_PACKAGE = '@deepseek-ai/dsh-client-ui-theme'
const STYLE_DIR = 'src/styles'
/** Stylesheets that declare `--dsw-*` values, in cascade order. */
const STYLE_FILES = [
  'base.css',
  'corner-shape.css',
  'gradient-shadow-text.css',
  'scrollbar.css',
  'focus.css',
  'brand-font.css',
  'design-platform.css',
]
/** The skin layer a look is allowed to replace. */
const KEEP = [
  /^--dsw-alias-/u,
  /^--dsw-specific-/u,
  /^--dsw-radius-/u,
  /^--dsw-shadow-/u,
  /^--dsw-elevation-/u,
  /^--dsw-focus-/u,
  /^--dsw-linear-/u,
  /^--dsw-gradient-/u,
]
const KEEP_EXACT = new Set([
  '--dsw-menu-surface-fill',
  '--dsw-menu-backdrop-filter',
  '--dsw-mask-blur',
  '--dsw-corner-shape',
])

function fail(message) {
  process.stderr.write(`gen-default-tokens: ${message}\n`)
  process.exit(1)
}

function parseArgs(argv) {
  const options = { asar: null, css: null, check: false }
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index]
    if (arg === '--check') options.check = true
    else if (arg === '--asar') options.asar = argv[(index += 1)]
    else if (arg === '--css') options.css = argv[(index += 1)]
    else fail(`unknown argument: ${arg}`)
  }
  if (options.check) return options
  if (options.asar === null && options.css === null) {
    fail('pass --asar "<DSH install>/resources/app.asar" or --css "<theme src/styles>"')
  }
  return options
}

/** Read one file out of an Electron asar archive (Chromium pickle header). */
async function asarFiles(archive, wanted) {
  const handle = await open(archive, 'r')
  try {
    const head = Buffer.alloc(16)
    const headRead = await handle.read(head, 0, 16, 0)
    if (headRead.bytesRead < 16 || head.readUInt32LE(0) !== 4) fail('not an asar archive')
    const headerSize = head.readUInt32LE(4)
    const jsonSize = head.readUInt32LE(12)
    const json = Buffer.alloc(jsonSize)
    await handle.read(json, 0, jsonSize, 16)
    const tree = JSON.parse(json.toString('utf8'))
    const dataStart = 8 + headerSize
    const files = new Map()
    for (const [name, entry] of Object.entries(wanted)) {
      const node = entry.split('/').reduce((cursor, part) => cursor?.files?.[part], tree)
      if (node === undefined) continue
      // asar stores `offset` as a decimal string; `size` may be a number.
      const size = Number(node.size)
      const offset = Number(node.offset)
      if (!Number.isFinite(size) || !Number.isFinite(offset)) continue
      const body = Buffer.alloc(size)
      await handle.read(body, 0, size, dataStart + offset)
      files.set(name, body.toString('utf8'))
    }
    return files
  } finally {
    await handle.close()
  }
}

/** Every top-level rule in a stylesheet, with at-rules skipped. */
function* rules(css) {
  const source = css.replace(/\/\*[\s\S]*?\*\//gu, '')
  let index = 0
  while (index < source.length) {
    const open = source.indexOf('{', index)
    if (open < 0) return
    const selector = source.slice(index, open).trim()
    let depth = 1
    let cursor = open + 1
    while (cursor < source.length && depth > 0) {
      if (source[cursor] === '{') depth += 1
      else if (source[cursor] === '}') depth -= 1
      cursor += 1
    }
    const body = source.slice(open + 1, cursor - 1)
    index = cursor
    if (selector.startsWith('@')) continue
    yield { selector, body }
  }
}

/** `name: value` pairs of one rule body, ignoring nested functions' semicolons. */
function declarations(body) {
  const out = []
  let depth = 0
  let start = 0
  for (let index = 0; index < body.length; index += 1) {
    const char = body[index]
    if (char === '(') depth += 1
    else if (char === ')') depth -= 1
    else if (char === ';' && depth === 0) {
      out.push(body.slice(start, index))
      start = index + 1
    }
  }
  out.push(body.slice(start))
  const pairs = []
  for (const chunk of out) {
    const colon = chunk.indexOf(':')
    if (colon < 0) continue
    const name = chunk.slice(0, colon).trim()
    const value = chunk.slice(colon + 1).trim()
    if (name.startsWith('--') && value !== '') pairs.push([name, value])
  }
  return pairs
}

const MODE_INDEPENDENT = /(^|,)\s*(:root|html|body)\s*(,|$)/u
const DARK = '[data-ds-dark-theme]'

/** Greatest lower bound of every rule; a later rule wins over an earlier one. */
function collect(files) {
  const light = new Map()
  const dark = new Map()
  for (const css of files) {
    for (const { selector, body } of rules(css)) {
      const isDark = selector.includes(DARK)
      const both = !isDark && MODE_INDEPENDENT.test(selector) && !/[.#]/u.test(selector)
      if (!isDark && !both) continue
      for (const [name, raw] of declarations(body)) {
        if (!KEEP.some(pattern => pattern.test(name)) && !KEEP_EXACT.has(name)) continue
        const value = raw.replace(/\s+/gu, ' ').trim()
        if (both) {
          light.set(name, value)
          dark.set(name, value)
        } else if (isDark) dark.set(name, value)
        else light.set(name, value)
      }
    }
  }
  return { light, dark }
}

function renderTable({ light, dark }) {
  const names = [...new Set([...light.keys(), ...dark.keys()])].sort()
  const rows = names.map(name => {
    const lightValue = light.get(name) ?? dark.get(name) ?? ''
    const darkValue = dark.get(name) ?? lightValue
    return `${name}|${lightValue}|${darkValue}`
  })
  return rows.join('\n')
}

function replaceBlock(source, table) {
  const begin = source.indexOf(BEGIN)
  const end = source.indexOf(END)
  if (begin < 0 || end < begin) fail(`could not find the ${BEGIN} / ${END} markers in src/host-tokens.js`)
  const lineStart = source.lastIndexOf('\n', begin) + 1
  const lineAfterEnd = source.indexOf('\n', end)
  const block = [
    '    ' + BEGIN,
    '    const DEFAULT_ALIAS_ROWS = `',
    table,
    "`.trim().split('\\n');",
    '    ' + END,
    '',
  ].join('\n')
  const head = source.slice(0, lineStart)
  const tail = lineAfterEnd < 0 ? '' : source.slice(lineAfterEnd + 1)
  return head + block + tail
}

async function main() {
  const options = parseArgs(process.argv.slice(2))
  const source = await readFile(SOURCE, 'utf8')

  if (options.check) {
    const begin = source.indexOf(BEGIN)
    const end = source.indexOf(END)
    if (begin < 0 || end < begin) fail('src/host-tokens.js is missing the generated-token markers')
    const built = await buildBundle()
    const bundled = await readFile(join(PLUGIN, 'client.js'), 'utf8').catch(() => '')
    if (built !== bundled) fail('client.js is stale — run: node scripts/build-client.mjs')
    process.stdout.write('gen-default-tokens: snapshot present and client.js matches src/\n')
    return
  }

  let cssFiles = []
  let version = 'unknown'
  if (options.asar !== null) {
    const root = `dsh/node_modules/${THEME_PACKAGE}`
    const wanted = { version: `${root}/package.json` }
    for (const file of STYLE_FILES) wanted[file] = `${root}/${STYLE_DIR}/${file}`
    const files = await asarFiles(resolve(options.asar), wanted)
    const manifest = files.get('version')
    if (manifest === undefined) fail(`could not read ${THEME_PACKAGE}/package.json from the archive`)
    version = JSON.parse(manifest).version
    cssFiles = STYLE_FILES.filter(file => files.has(file)).map(file => files.get(file))
  } else {
    const dir = resolve(options.css)
    const manifest = JSON.parse(await readFile(join(dir, '..', '..', 'package.json'), 'utf8'))
    version = manifest.version
    for (const file of STYLE_FILES) {
      try {
        cssFiles.push(await readFile(join(dir, file), 'utf8'))
      } catch {
        // A stylesheet that does not exist in this release is simply skipped.
      }
    }
  }

  if (cssFiles.length === 0) fail('no theme stylesheets were found')
  const table = renderTable(collect(cssFiles))
  const rendered = replaceBlock(source, table)
  if (rendered === source) {
    process.stdout.write(`gen-default-tokens: up to date (${THEME_PACKAGE} ${version})\n`)
    return
  }
  await writeFile(SOURCE, rendered)
  await writeFile(join(PLUGIN, 'client.js'), await buildBundle(), 'utf8')
  const count = table.split('\n').length
  process.stdout.write(`gen-default-tokens: rewrote ${count} rows from ${THEME_PACKAGE} ${version}\n`)
}

await main()
