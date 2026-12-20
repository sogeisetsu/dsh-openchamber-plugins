/**
 * Bundled `windows-workspace-write-repair` skill provider.
 *
 * This row is independent from the git tool and the usage-report skill: the
 * skill is useful whenever any command in a Windows workspace-write session
 * cannot write or replace an existing workspace file, even if the git tool is
 * not involved. The body and repair script live under assets/.
 */

import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { join } from 'node:path'

const PROVIDER_NAME = 'workspace-write-repair'
const SKILL_NAME = 'windows-workspace-write-repair'
const ASSETS_DIR = fileURLToPath(new URL('./assets/', import.meta.url))
const BODY_PATH = join(ASSETS_DIR, 'windows-workspace-write-repair.md')

/** `BUNDLED_SKILL_RANK` from @deepseek-ai/dsh-skill; hardcoded to stay dependency-free. */
const BUNDLED_SKILL_RANK = 600

const DESCRIPTION = 'Diagnose and repair Windows workspace-write sandbox write failures — "Access is denied", '
  + '"Permission denied", "unable to unlink old ...: Invalid argument", or git switch/merge/checkout '
  + 'failing to replace existing workspace files — caused by workspace files or directories missing the '
  + 'Low mandatory integrity label, effective WRITE_DAC/WRITE_OWNER, or the sandbox write grant. Check or '
  + 'grant the effective directory rights too when the first sandboxed command reports a windows-acl '
  + 'workspace grant failure (SetNamedSecurityInfoW failed). Use for any command inside a Windows DSH '
  + 'workspace-write session, including git, shell commands, build tools, package managers, and editors — '
  + 'not only the bundled git tool — when an existing workspace file cannot be written or replaced. '
  + 'Run the read-only diagnosis first; applying the label repair requires one explicit full-access approval.'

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
export const name = 'windows-workspace-write-repair'
/** The skill registry this provider registers on. */
export const inject = ['skills']

export function apply(ctx) {
  ctx.skills.registerProvider(() => provider)
}

export { CANDIDATE, ASSETS_DIR, SKILL_NAME }
