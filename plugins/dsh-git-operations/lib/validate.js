/**
 * Model-facing argument validation before any Git work starts.
 */

import { CHAIN_COMMANDS } from './args.js'
import { isAllowedBatchQuery } from './batch.js'
import { isAllowedChainPushCommand } from './chain.js'
import { resolveBatchLimits } from './config.js'
import { validateEscalationArgs } from './escalation.js'

/** Validate the raw model arguments before any work starts. */
export function validateArgs(value, limits = {}) {
  const { batchMax, chainMax } = resolveBatchLimits(limits)
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new Error('invalid arguments: expected an object')
  }
  const hasArgs = value.args !== undefined
  const hasQueries = value.queries !== undefined
  const hasChain = value.chain !== undefined
  if ([hasArgs, hasQueries, hasChain].filter(Boolean).length !== 1) {
    throw new Error('invalid arguments: provide exactly one of args, queries, or chain')
  }
  if (hasArgs) {
    if (!Array.isArray(value.args) || !value.args.every((item) => typeof item === 'string')) {
      throw new Error('invalid arguments: args must be an array of strings')
    }
    if (value.args.some((item) => item.includes('\0'))) {
      throw new Error('invalid arguments: args must not contain NUL bytes')
    }
  } else if (hasQueries) {
    if (!Array.isArray(value.queries) || value.queries.length < 1 || value.queries.length > batchMax) {
      const count = Array.isArray(value.queries) ? value.queries.length : 0
      const split = count > batchMax
        ? `; split the ${count} queries into ${Math.ceil(count / batchMax)} calls of at most ${batchMax}`
        : ''
      throw new Error(`invalid arguments: queries must be an array of 1 to ${batchMax} arrays${split}`)
    }
    for (const query of value.queries) {
      if (!Array.isArray(query) || query.length === 0 || !query.every((item) => typeof item === 'string')) {
        throw new Error('invalid arguments: each query must be a non-empty array of strings')
      }
      if (query.some((item) => item.includes('\0'))) {
        throw new Error('invalid arguments: args must not contain NUL bytes')
      }
      if (!isAllowedBatchQuery(query)) {
        throw new Error(`invalid arguments: query is not an allowed read-only Git command: ${query.join(' ')}`)
      }
    }
    if (process.platform !== 'win32') {
      throw new Error('invalid arguments: queries are only supported on Windows')
    }
  } else {
    if (!Array.isArray(value.chain) || value.chain.length < 1 || value.chain.length > chainMax) {
      const count = Array.isArray(value.chain) ? value.chain.length : 0
      const split = count > chainMax
        ? `; split the ${count} links into ${Math.ceil(count / chainMax)} chains of at most ${chainMax} links, keeping any trailing push last`
        : ''
      throw new Error(`invalid arguments: chain must be an array of 1 to ${chainMax} arrays${split}`)
    }
    value.chain.forEach((link, index) => {
      if (!Array.isArray(link) || link.length === 0 || !link.every((item) => typeof item === 'string')) {
        throw new Error('invalid arguments: each chain link must be a non-empty array of strings')
      }
      if (link.some((item) => item.includes('\0'))) {
        throw new Error('invalid arguments: args must not contain NUL bytes')
      }
      if (link[0] === 'push') {
        if (index !== value.chain.length - 1 || value.chain.length === 1) {
          throw new Error(`invalid arguments: only a final push may end a chain after a local write command: ${link.join(' ')}`)
        }
        if (!isAllowedChainPushCommand(link)) {
          throw new Error(`invalid arguments: chain push command is not allowed: ${link.join(' ')}`)
        }
        return
      }
      if (!CHAIN_COMMANDS.has(link[0])) {
        throw new Error(`invalid arguments: chain command is not a local write command: ${link.join(' ')}`)
      }
    })
    if (process.platform !== 'win32') {
      throw new Error('invalid arguments: chain is only supported on Windows')
    }
    if (value.pushProxy !== undefined
      && value.chain.at(-1)?.[0] !== 'push') {
      throw new Error('invalid arguments: pushProxy requires a chain ending in a trailing push')
    }
  }
  if (value.pushProxy !== undefined) {
    if (!hasChain) {
      throw new Error('invalid arguments: pushProxy is only allowed with a chain ending in a trailing push')
    }
    if (typeof value.pushProxy !== 'string'
      || value.pushProxy.trim() === ''
      || /[\0\r\n]/.test(value.pushProxy)) {
      throw new Error('invalid arguments: pushProxy must be a non-empty single-line string')
    }
  }
  if (value.cwd !== undefined && typeof value.cwd !== 'string') {
    throw new Error('invalid arguments: cwd must be a string')
  }
  if (value.stdin !== undefined) {
    if (hasQueries || hasChain || typeof value.stdin !== 'string') {
      throw new Error('invalid arguments: stdin must be a string and is not allowed with queries or chain')
    }
  }
  if (value.timeoutMs !== undefined
    && (typeof value.timeoutMs !== 'number' || !Number.isFinite(value.timeoutMs) || value.timeoutMs <= 0)) {
    throw new Error('invalid arguments: timeoutMs must be a positive number')
  }
  if (value.compact !== undefined && typeof value.compact !== 'boolean') {
    throw new Error('invalid arguments: compact must be a boolean')
  }
  validateEscalationArgs(value.sandbox_permissions, value.justification)
}
