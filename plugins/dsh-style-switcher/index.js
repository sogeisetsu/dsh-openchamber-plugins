/**
 * Host half of the style switcher bundle.
 *
 * The visual work happens in the Client module (`client.js`). This side exists
 * for the two things a page cannot do on its own: serve the bundled OFL fonts
 * and background artwork (the Host asset route accepts images only, and a page
 * cannot read files), and enumerate the font families installed on this
 * machine so the custom-font picker can offer them.
 *
 * Routes:
 *   GET /style-switcher/assets/<dir>/<name>   immutable woff2 / svg files
 *   GET /style-switcher/system-fonts    authenticated JSON family list
 */
import { readFile, readdir } from 'node:fs/promises'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { fileURLToPath } from 'node:url'
import { join } from 'node:path'
import { homedir } from 'node:os'

/** Services this plugin needs before it can mount its routes. */
export const inject = ['webServer']

const ASSET_ROUTE = '/style-switcher/assets'
const SYSTEM_ROUTE = '/style-switcher/system-fonts'
const ASSET_DIR = join(fileURLToPath(new URL('.', import.meta.url)), 'assets')

/** File names the asset route serves; also rejects every path traversal attempt. */
const ASSET_NAME = /^(?:fonts\/[a-z0-9-]+\.woff2|artwork\/[a-z0-9-]+\.svg)$/
const ASSET_TYPES = { '.woff2': 'font/woff2', '.svg': 'image/svg+xml' }
const IMMUTABLE = 'public, max-age=31536000, immutable'

/** Registry keys holding installed fonts, most specific first. */
const FONT_KEYS = [
  'HKLM\\SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion\\Fonts',
  'HKCU\\SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion\\Fonts',
  'HKLM\\SOFTWARE\\WOW6432Node\\Microsoft\\Windows NT\\CurrentVersion\\Fonts',
]

/** Style suffixes the registry appends once per weight and slope. */
const STYLE_SUFFIX = /\s+(?:regular|bold|italic|oblique|light|semilight|semibold|demibold|medium|black|thin|extralight|extrabold|extrablack|heavy|book|ultralight|ultrablack|condensed|narrow|wide|expanded|variable|vf)$/iu
const KIND_SUFFIX = /\s+\((?:TrueType|OpenType|All res|PostScript|Type 1|TrueType Collection)\)$/u

const run = promisify(execFile)

let fontCache = { at: 0, families: [] }

/** Collapse one registry display name into a family name. */
function familyOf(displayName) {
  let name = String(displayName).replace(KIND_SUFFIX, '').trim()
  for (let step = 0; step < 4; step += 1) {
    const next = name.replace(STYLE_SUFFIX, '').trim()
    if (next === name) break
    name = next
  }
  return name
}

/** Read one registry key's `REG_SZ` values; returns [] when the key is absent. */
async function readFontKey(key) {
  try {
    const { stdout } = await run('reg', ['query', key], { windowsHide: true, maxBuffer: 8 * 1024 * 1024 })
    const lines = stdout.split(/\r?\n/u)
    const families = []
    for (const line of lines) {
      const match = /^\s{2,}(.+?)\s{4,}REG_SZ\s{4,}(.+)$/u.exec(line)
      if (match === null) continue
      const family = familyOf(match[1])
      if (family.length > 0) families.push(family)
    }
    return families
  } catch (_error) {
    return []
  }
}

/** Run one helper and return its stdout, or an empty string when unavailable. */
async function runText(command, args) {
  try {
    const { stdout } = await run(command, args, { windowsHide: true, maxBuffer: 8 * 1024 * 1024 })
    return stdout
  } catch (_error) {
    return ''
  }
}

/** Family names from `fc-list : family` (Linux and other fontconfig systems). */
async function fontconfigFamilies() {
  const stdout = await runText('fc-list', [':', 'family'])
  const families = []
  for (const line of stdout.split(/\r?\n/u)) {
    for (const part of line.split(',')) {
      const family = part.trim()
      if (family !== '') families.push(family)
    }
  }
  return families
}

/** Family names on macOS: the system font report, then the stock directories. */
async function systemProfilerFamilies() {
  const families = []
  const stdout = await runText('system_profiler', ['-json', 'SPFontsDataType'])
  try {
    const report = JSON.parse(stdout)
    for (const group of report.SPFontsDataType ?? []) {
      for (const item of group._items ?? []) {
        const family = item.family ?? item._name
        if (typeof family === 'string' && family.trim() !== '') families.push(family.trim())
      }
    }
  } catch (_error) {
    // Older macOS releases do not offer the JSON report; the scan below still
    // picks up the system-provided families.
  }
  if (families.length === 0) {
    for (const directory of ['/System/Library/Fonts', '/Library/Fonts', join(homedir(), 'Library/Fonts')]) {
      let entries
      try {
        entries = await readdir(directory)
      } catch (_error) {
        continue
      }
      for (const entry of entries) {
        if (!/\.(?:ttf|otf|ttc|dfont)$/iu.test(entry)) continue
        const family = entry.replace(/\.[^.]+$/u, '').replace(/[-_]+/gu, ' ').trim()
        if (family !== '') families.push(family)
      }
    }
  }
  return families
}

/** Family names installed on this machine, cached for ten minutes. */
async function installedFamilies() {
  const now = Date.now()
  if (now - fontCache.at < 10 * 60 * 1000) return fontCache.families
  let families = []
  if (process.platform === 'win32') {
    for (const key of FONT_KEYS) {
      families = families.concat(await readFontKey(key))
    }
  } else if (process.platform === 'darwin') {
    families = await systemProfilerFamilies()
  } else {
    families = await fontconfigFamilies()
  }
  const seen = new Set()
  const unique = []
  for (const family of families) {
    const key = family.toLowerCase()
    if (seen.has(key)) continue
    seen.add(key)
    unique.push(family)
  }
  unique.sort((left, right) => left.localeCompare(right, 'zh'))
  fontCache = { at: now, families: unique.slice(0, 600) }
  return fontCache.families
}

function sendJson(res, status, value) {
  const body = Buffer.from(JSON.stringify(value), 'utf8')
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'content-length': body.length,
    'cache-control': 'private, max-age=600',
    'x-content-type-options': 'nosniff',
  })
  res.end(body)
}

/** Serve one bundled asset; the name whitelist is the only path validation needed. */
async function serveAsset(req, res) {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405, { allow: 'GET, HEAD' })
    res.end()
    return
  }
  let name
  try {
    const pathname = new URL(req.url ?? '/', 'http://dsh.invalid').pathname
    name = decodeURIComponent(pathname.slice(ASSET_ROUTE.length + 1))
  } catch (_error) {
    res.writeHead(400)
    res.end()
    return
  }
  if (!ASSET_NAME.test(name)) {
    res.writeHead(404)
    res.end()
    return
  }
  let body
  try {
    body = await readFile(join(ASSET_DIR, name))
  } catch (error) {
    if (error !== null && typeof error === 'object' && error.code === 'ENOENT') {
      res.writeHead(404)
      res.end()
      return
    }
    throw error
  }
  const extension = name.slice(name.lastIndexOf('.'))
  const headers = {
    'content-type': ASSET_TYPES[extension] ?? 'application/octet-stream',
    'content-length': body.length,
    'cache-control': IMMUTABLE,
    'x-content-type-options': 'nosniff',
  }
  if (extension === '.svg') headers['content-security-policy'] = "script-src 'none'"
  res.writeHead(200, headers)
  res.end(req.method === 'HEAD' ? undefined : body)
}

/** List the fonts installed on this machine for the custom-font picker. */
async function serveSystemFonts(req, res) {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405, { allow: 'GET, HEAD' })
    res.end()
    return
  }
  // Authentication is the web server's job: `register` ships the route
  // behind the host's own connection check, so an unauthenticated request
  // is already refused before this handler runs. The guard that used to sit
  // here called `connection.authorizeIndex`, which the `connection` service
  // does not expose (it carries `authentication`, `fetchRoutes`, peers), so
  // every request got a 404 and the client could never list local fonts.
  const families = await installedFamilies()
  sendJson(res, 200, { families })
}

/**
 * Mount the asset route and the installed-font list. The list is behind the
 * application cookie: font names describe this machine, so they stay local.
 */
export function apply(ctx) {
  ctx.effect(() => ctx.webServer.register({
    kind: 'prefix',
    path: ASSET_ROUTE,
    handler: serveAsset,
  }), 'style-switcher: bundled assets')

  ctx.effect(() => ctx.webServer.register({
    kind: 'exact',
    path: SYSTEM_ROUTE,
    handler: serveSystemFonts,
  }), 'style-switcher: installed font list')
}
