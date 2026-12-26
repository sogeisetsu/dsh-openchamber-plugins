/**
 * Bundled `git-usage-report` skill provider.
 *
 * The skill ships inside this package so installing the git tool also makes the
 * usage report available. It is a separate plugin row from the tool itself: a
 * profile without the skills service still gets the tool, and the skill can be
 * disabled without touching the tool.
 *
 * No `@deepseek-ai/*` import: a locally linked bundle resolves from its own
 * directory, and the provider contract is plain data.
 */

import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { join } from 'node:path'

const PROVIDER_NAME = 'git-tool'
const SKILL_NAME = 'git-usage-report'
const ASSETS_DIR = fileURLToPath(new URL('./assets/', import.meta.url))
const BODY_PATH = join(ASSETS_DIR, 'git-usage-report.md')

/** `BUNDLED_SKILL_RANK` from @deepseek-ai/dsh-skill; hardcoded to stay dependency-free. */
const BUNDLED_SKILL_RANK = 600

const DESCRIPTION = 'Analyze how the git tool has actually been used: call counts, args/queries/chain split, '
  + 'command mix, error rate, round-trip latency, and whether batching, fail-fast chains, trailing chain pushes, '
  + 'push proxy retries, or output compaction are being adopted, plus the currently effective compactOutput '
  + 'setting, its source and effect, and an estimated token saving with coverage. '
  + 'Use when the user asks how often the git tool is used, requests a usage or adoption report, asks why git '
  + 'calls are slow, or wants to know whether queries/chain/compaction are worth keeping.'

const CANDIDATE = {
  name: SKILL_NAME,
  description: DESCRIPTION,
  invocation: { modelInvocable: true, userInvocable: true },
  provider: PROVIDER_NAME,
  source: 'bundled',
  resourceBase: { kind: 'directory', path: ASSETS_DIR },
  rank: BUNDLED_SKILL_RANK,
  locator: BODY_PATH,
}

const provider = {
  name: PROVIDER_NAME,
  list: () => Promise.resolve([CANDIDATE]),
  async get() {
    return {
      name: CANDIDATE.name,
      description: CANDIDATE.description,
      invocation: CANDIDATE.invocation,
      provider: CANDIDATE.provider,
      source: CANDIDATE.source,
      resourceBase: CANDIDATE.resourceBase,
      content: await readFile(BODY_PATH, 'utf8'),
    }
  },
}

/** Cordis plugin name for this row. */
export const name = 'git-usage-report'
/** The skill registry this provider registers on. */
export const inject = ['skills']

/**
 * Register the bundled skill provider. Disposal follows the plugin fiber, so
 * disabling the row removes the catalog entry with it.
 */
export function apply(ctx) {
  ctx.skills.registerProvider(() => provider)
}

export { CANDIDATE, ASSETS_DIR, SKILL_NAME }
