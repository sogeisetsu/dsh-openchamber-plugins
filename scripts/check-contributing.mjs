#!/usr/bin/env node
/**
 * Guard the contributor entry point without asserting its prose:
 *   - CONTRIBUTING.md exists at the repo root and its local links resolve;
 *   - both English and Chinese READMEs point to CONTRIBUTING.md;
 *   - neither README's contributor section keeps the old duplicated workflow
 *     subsections or a <details> block.
 *
 * Usage: node scripts/check-contributing.mjs
 */
import { existsSync, readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const guidePath = join(root, 'CONTRIBUTING.md')
const readmes = [
  { path: join(root, 'README.md'), heading: /^## For contributors\s*$/ },
  { path: join(root, 'ZH', 'README-zh.md'), heading: /^## 贡献者须知\s*$/ },
]
const legacyMarkers = [
  '### Layout',
  '### Reference notes',
  '### Development and releases',
  '### 目录结构',
  '### 参考笔记',
  '### 开发与发布',
  '<details>',
]

const failures = []
let checks = 0
function expect(label, ok, detail = '') {
  checks += 1
  if (!ok) failures.push(`${label}${detail === '' ? '' : ` — ${detail}`}`)
}

function localLinks(text, baseDir) {
  const links = []
  for (const match of text.matchAll(/(?:^|[^!])\[[^\]]*\]\((\s*(?:<[^>]+>|[^)\s]+))\s*(?:"[^"]*")?\)/g)) {
    let target = match[1].trim()
    if (target.startsWith('<') && target.endsWith('>')) target = target.slice(1, -1)
    if (/^[a-z][a-z0-9+.-]*:/i.test(target) || target.startsWith('//')) continue
    const pathname = target.split('#')[0].split('?')[0]
    if (pathname !== '') links.push(resolve(baseDir, pathname))
  }
  return links
}

function contributorSection(text, heading) {
  const lines = text.split(/\r?\n/)
  const start = lines.findIndex(line => heading.test(line.trim()))
  if (start < 0) return null
  const end = lines.findIndex((line, index) => index > start && /^##\s+\S/.test(line))
  return lines.slice(start + 1, end < 0 ? lines.length : end).join('\n')
}

expect('CONTRIBUTING.md exists at the repo root', existsSync(guidePath))
if (!existsSync(guidePath)) {
  for (const failure of failures) console.error(`check-contributing: ${failure}`)
  process.exit(1)
}

const guide = readFileSync(guidePath, 'utf8')
for (const target of localLinks(guide, root)) {
  expect(`CONTRIBUTING.md link resolves: ${target.slice(root.length + 1)}`, existsSync(target))
}

for (const readme of readmes) {
  expect(`${readme.path.slice(root.length + 1)} exists`, existsSync(readme.path))
  const text = existsSync(readme.path) ? readFileSync(readme.path, 'utf8') : ''
  const links = localLinks(text, dirname(readme.path))
  expect(`${readme.path.slice(root.length + 1)} links to CONTRIBUTING.md`,
    links.includes(guidePath))
  const section = contributorSection(text, readme.heading)
  expect(`${readme.path.slice(root.length + 1)} has a contributor section`, section !== null)
  if (section !== null) {
    for (const marker of legacyMarkers) {
      expect(`${readme.path.slice(root.length + 1)} contributor section omits ${marker}`,
        !section.includes(marker))
    }
  }
}

if (failures.length > 0) {
  for (const failure of failures) console.error(`check-contributing: ${failure}`)
  console.error(`check-contributing: ${failures.length} of ${checks} checks failed`)
  process.exit(1)
}
console.log(`check-contributing: ${checks} checks passed`)
