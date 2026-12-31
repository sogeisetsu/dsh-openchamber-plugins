/**
 * Adds a `git` model tool that runs Git through the mounted shell executor
 * under the session's file policy. On Windows the tool forces Git's OpenSSL
 * TLS backend because the DSH ACL sandbox lowers child processes to Low
 * integrity, where Windows Schannel cannot acquire user credentials.
 *
 * The plugin uses only Node built-ins and the Cordis services on `ctx`; it
 * deliberately avoids importing `@deepseek-ai/*` so a locally installed
 * bundle resolves without extra package resolution.
 *
 * The implementation lives in focused modules under `lib/`: argument grammar
 * and option policy (`args`, `batch`, `chain`), shell command construction
 * (`shell`), Host credential resolution and URLs (`credentials`, `urls`),
 * failure hints and proxy discovery (`hints`, `proxy`), workspace-label
 * repair (`labels`), direct argv execution (`direct`), output compaction and
 * rendering (`compaction`, `render`, `batch-output`), and the tool flow itself
 * (`tool`, `validate`, `config`). This entry keeps the plugin metadata and the
 * public export surface.
 */

export const name = 'git-tool'
export const inject = ['tools', 'shell', 'workingDirectory']

export { apply } from './lib/tool.js'
export {
  buildBatchCommand,
  buildChainCommand,
  buildCommand,
  buildGitEnv,
  isInside,
  quotePosix,
  quotePowerShell,
} from './lib/shell.js'
export {
  BATCH_LIMIT_MAX,
  BATCH_MAX,
  CHAIN_MAX,
  firstNetworkRemote,
  localPathTargets,
  splitGlobalOptions,
} from './lib/args.js'
export { isAllowedBatchQuery } from './lib/batch.js'
export { isAllowedChainCommand, isAllowedChainPushCommand } from './lib/chain.js'
export {
  buildAuthConfig,
  buildBasicAuthHeader,
  buildCredentialConfig,
  createRemoteUrlCache,
  looksLikeRemote,
  parseCredentialFill,
  parseHttpsUrl,
  pickHttpsUrl,
  redactRemoteUrls,
  remoteUrlCommand,
  sanitizeCachedRemoteUrl,
  sshUrlToHttps,
} from './lib/urls.js'
export { resolveHttpsRemote } from './lib/credentials.js'
export {
  isConfinedMode,
  resolveBatchLimits,
  resolveCompactSpillPolicy,
  resolveSystemProxy,
  resolveWorkdir,
  resolveWorkspaceLabelRepair,
  resolveWorkspaceProvisioning,
} from './lib/config.js'
export {
  ESCALATION_TARGETS,
  approveGitEscalation,
  validateEscalationArgs,
} from './lib/escalation.js'
export { buildWorkspaceLabelHint, ensureWorkspaceLabels, isWorkspaceLabelFailure } from './lib/labels.js'
export { validateArgs } from './lib/validate.js'
export {
  buildCredentialHint,
  buildFailureHints,
  buildLocalTransportHint,
  buildNoPermissionHint,
  buildPushRetryNote,
  buildPushRetrySkippedNote,
  buildSandboxPathHint,
  isPartialPushFailure,
  isNetworkFailure,
  isSuccessfulResult,
  isTransientNetworkFailure,
  PUSH_RETRY_MARKER,
  PUSH_RETRY_SKIPPED_MARKER,
  renderPushAttempts,
  sandboxDeniedPath,
} from './lib/hints.js'
export { analyzePushArgs } from './lib/push-policy.js'
export {
  buildNetworkHint,
  buildProxyRetryArgs,
  createNetworkProxyResolver,
  detectSystemProxy,
  explicitProxyValue,
  hasProxyConfig,
  normalizeFallbackProxy,
  parseWindowsProxyServer,
  proxySourceLabel,
} from './lib/proxy.js'
export {
  DIRECT_GRACE_MS,
  DIRECT_SPILL_MAX_BYTES,
  classifySandboxRunnerFailure,
  matchesSandboxDenial,
  runDirectGit,
} from './lib/direct.js'
export {
  COMPACTED_OUTPUT_MARKER,
  COMPACT_DIFF_MAX_LINES,
  COMPACT_DIFF_PREVIEW_LINES,
  COMPACT_DIFF_SUMMARY_MAX_FILES,
  COMPACT_LOG_EXTENDED_MAX_LINES,
  COMPACT_LOG_MAX_COMMITS,
  COMPACT_SHOW_HEADER_LINES,
  COMPACT_STATUS_MAX_LINES,
  compactGitStdout,
  compactResultForCommand,
  extractCompactedOutputPaths,
  parseCompactedOutputMarker,
  pruneCompactSpills,
  writeCompactSpill,
} from './lib/compaction.js'
export { finalizeToolText, renderGitResult } from './lib/render.js'
export {
  parseBatchResult,
  parseSegments,
  renderDirectBatchBlocks,
  renderDirectBatchResult,
} from './lib/batch-output.js'
export {
  canonicalPath,
  collectGitAccessTargets,
  currentUserIdentity,
  discoverLinkedWorktreeGitDirs,
  ensureDirectoryUserAccess,
  ensureExternalGitDirectories,
  hasCapabilityAce,
  hasLowLabel,
  hasUserFullControl,
  parseIcaclsAceEntries,
  provisionLinkedWorktreeAccess,
  provisionWorkspaceRootAccess,
  runSandboxAccessHelper,
  workspaceWriteSid,
} from './lib/windows-access.js'
