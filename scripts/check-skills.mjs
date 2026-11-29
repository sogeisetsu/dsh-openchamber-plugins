#!/usr/bin/env node
/**
 * Zero-dependency frontmatter check for user-level skills.
 *
 * DSH parses SKILL.md frontmatter strictly: an unquoted `: ` inside a plain
 * scalar makes the whole file invalid YAML and DSH drops that skill from its
 * catalog without a user-visible error. Two real skills in this setup broke
 * exactly that way (`deepwork`, `browser-window-close`), which is why this
 * check exists.
 *
 * This is deliberately not a YAML parser. It targets the failure modes we have
 * actually hit and that DSH rejects:
 *   - missing or misplaced `---` delimiters;
 *   - required keys missing, unknown keys (typo guard, e.g. `modelInvocable`);
 *   - an unquoted `: ` inside a scalar value (invalid YAML);
 *   - unterminated quoted values;
 *   - boolean keys whose value is not a boolean;
 *   - `name` not kebab-case or not matching the directory name.
 *
 * Usage: node scripts/check-skills.mjs [dir ...]   (default: skills)
 */

import { readdirSync, readFileSync, statSync } from 'node:fs'
import { basename, join, relative } from 'node:path'

const REQUIRED = ['name', 'description']
const ALLOWED = new Set([
  'name',
  'description',
  'whenToUse',
  'metadata',
  'disable-model-invocation',
  'user-invocable',
])
const BOOLEAN_KEYS = new Set(['disable-model-invocation', 'user-invocable'])
const TRUTHY = new Set(['true', 'yes', 'on', '1'])
const FALSEY = new Set(['false', 'no', 'off', '0'])
const KEBAB = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

const roots = process.argv.slice(2)
if (roots.length === 0) roots.push('skills')

const problems = []
const warnings = []
const checked = []

function report(file, message) {
  problems.push(`${file}: ${message}`)
}

function warn(file, message) {
  warnings.push(`${file}: ${message}`)
}

function checkFile(file, dirName) {
  const text = readFileSync(file, 'utf8')
    .replace(/^\uFEFF/, '')
    .replace(/\r\n?/g, '\n')
  const lines = text.split('\n')
  if (lines[0].trimEnd() !== '---') {
    report(file, 'does not start with a `---` frontmatter line')
    return
  }
  let end = -1
  for (let i = 1; i < lines.length; i += 1) {
    if (lines[i].trimEnd() === '---') {
      end = i
      break
    }
  }
  if (end === -1) {
    report(file, 'frontmatter is not closed by a second `---` line')
    return
  }

  const fields = new Map()
  for (let i = 1; i < end; i += 1) {
    const line = lines[i]
    if (line.trim() === '' || line.trimStart().startsWith('#')) continue
    if (/^\s/.test(line)) {
      // Continuation line of a plain scalar: the same `: ` trap applies.
      if (/:\s/.test(line) && !line.trimStart().startsWith('-')) {
        report(file, `line ${i + 1}: unquoted ": " inside a multi-line value — quote the value`)
      }
      continue
    }
    const match = /^([A-Za-z][A-Za-z0-9_-]*):\s*(.*)$/.exec(line)
    if (!match) {
      report(file, `line ${i + 1}: not a \`key: value\` line: ${line.trim().slice(0, 60)}`)
      continue
    }
    const [, key, rawValue] = match
    const value = rawValue.trim()
    if (fields.has(key)) report(file, `duplicate key \`${key}\``)
    fields.set(key, value)

    if (!ALLOWED.has(key)) {
      report(file, `unknown key \`${key}\` — DSH ignores it, and a camelCase typo kills the skill`)
    }

    const quoted = value.startsWith('"') || value.startsWith("'")
    if (quoted) {
      const quote = value[0]
      const closed = value.length >= 2 && value.endsWith(quote) && !value.endsWith(`\\${quote}`)
      if (!closed && end - i > 1) {
        report(file, `key \`${key}\`: quoted value is not terminated on the same line`)
      }
    } else if (/:\s/.test(value)) {
      report(
        file,
        `key \`${key}\`: unquoted ": " in the value makes the frontmatter invalid YAML — wrap the value in double quotes`,
      )
    }

    if (BOOLEAN_KEYS.has(key)) {
      const lower = value.toLowerCase()
      if (!TRUTHY.has(lower) && !FALSEY.has(lower)) {
        report(file, `key \`${key}\`: expected a boolean, got \`${value.slice(0, 40)}\``)
      }
    }
  }

  for (const key of REQUIRED) {
    if (!fields.has(key)) report(file, `missing required key \`${key}\``)
  }

  const name = (fields.get('name') ?? '').replace(/^["']|["']$/g, '')
  if (name && !KEBAB.test(name)) {
    report(file, `name \`${name}\` is not kebab-case`)
  }
  if (name && dirName && name !== dirName) {
    report(file, `name \`${name}\` does not match its directory \`${dirName}\``)
  }

  const description = fields.get('description') ?? ''
  if (description.length === 0) {
    report(file, 'empty `description`')
  } else if (description.replace(/^["']|["']$/g, '').length > 500) {
    warn(
      file,
      `description is ${description.length} chars; the session catalog truncates at 500 (catalogDescriptionMaxLength)`,
    )
  }

  checked.push(file)
}

for (const root of roots) {
  let entries
  try {
    entries = readdirSync(root)
  } catch {
    report(root, 'not a readable directory')
    continue
  }
  for (const entry of entries.sort()) {
    const dir = join(root, entry)
    if (!statSync(dir).isDirectory()) continue
    const file = join(dir, 'SKILL.md')
    try {
      statSync(file)
    } catch {
      continue // directories without SKILL.md are not skills
    }
    checkFile(file, entry)
  }
}

if (warnings.length > 0) {
  for (const warning of warnings) console.warn(`  warning: ${warning}`)
}

if (problems.length > 0) {
  console.error(`check-skills: ${problems.length} problem(s)`)
  for (const problem of problems) console.error(`  ${problem}`)
  process.exit(1)
}

console.log(
  `check-skills: ${checked.length} SKILL.md file(s) OK` +
    (roots.length === 1 ? ` under ${relative(process.cwd(), roots[0]) || '.'}` : '') +
    (warnings.length > 0 ? ` (${warnings.length} warning(s))` : ''),
)
