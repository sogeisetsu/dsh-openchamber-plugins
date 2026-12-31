import assert from 'node:assert/strict'
import {
  existsSync, mkdtempSync, readFileSync, rmSync, utimesSync, writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import {
  apply,
  analyzePushArgs,
  BATCH_LIMIT_MAX,
  BATCH_MAX,
  CHAIN_MAX,
  COMPACT_DIFF_MAX_LINES,
  COMPACT_DIFF_PREVIEW_LINES,
  COMPACT_LOG_MAX_COMMITS,
  COMPACT_LOG_EXTENDED_MAX_LINES,
  COMPACT_STATUS_MAX_LINES,
  buildAuthConfig,
  buildChainCommand,
  buildBasicAuthHeader,
  buildBatchCommand,
  buildCommand,
  buildCredentialConfig,
  buildCredentialHint,
  buildFailureHints,
  buildGitEnv,
  buildLocalTransportHint,
  buildNetworkHint,
  buildNoPermissionHint,
  buildPushRetryNote,
  buildPushRetrySkippedNote,
  buildProxyRetryArgs,
  buildSandboxPathHint,
  buildWorkspaceLabelHint,
  createRemoteUrlCache,
  createNetworkProxyResolver,
  DIRECT_GRACE_MS,
  ensureWorkspaceLabels,
  explicitProxyValue,
  firstNetworkRemote,
  hasProxyConfig,
  isConfinedMode,
  isInside,
  isAllowedBatchQuery,
  isAllowedChainCommand,
  isAllowedChainPushCommand,
  isWorkspaceLabelFailure,
  isPartialPushFailure,
  isNetworkFailure,
  isSuccessfulResult,
  classifySandboxRunnerFailure,
  compactGitStdout,
  compactResultForCommand,
  extractCompactedOutputPaths,
  finalizeToolText,
  matchesSandboxDenial,
  parseSegments,
  isTransientNetworkFailure,
  localPathTargets,
  parseBatchResult,
  looksLikeRemote,
  parseCredentialFill,
  parseCompactedOutputMarker,
  parseHttpsUrl,
  parseWindowsProxyServer,
  pruneCompactSpills,
  PUSH_RETRY_MARKER,
  PUSH_RETRY_SKIPPED_MARKER,
  pickHttpsUrl,
  proxySourceLabel,
  quotePosix,
  quotePowerShell,
  redactRemoteUrls,
  remoteUrlCommand,
  renderDirectBatchResult,
  renderGitResult,
  renderPushAttempts,
  resolveBatchLimits,
  resolveCompactSpillPolicy,
  resolveHttpsRemote,
  resolveSystemProxy,
  resolveWorkspaceLabelRepair,
  resolveWorkdir,
  runDirectGit,
  sanitizeCachedRemoteUrl,
  sandboxDeniedPath,
  splitGlobalOptions,
  sshUrlToHttps,
  validateArgs,
  writeCompactSpill,
} from '../index.js'

let failed = 0
let passed = 0

function test(name, fn) {
  try {
    fn()
    passed += 1
    console.log(`ok - ${name}`)
  } catch (error) {
    failed += 1
    console.error(`not ok - ${name}`)
    console.error(error)
  }
}

async function testAsync(name, fn) {
  try {
    await fn()
    passed += 1
    console.log(`ok - ${name}`)
  } catch (error) {
    failed += 1
    console.error(`not ok - ${name}`)
    console.error(error)
  }
}

test('quotePowerShell doubles apostrophes', () => {
  assert.equal(quotePowerShell("a'b"), "'a''b'")
})

test('quotePosix escapes apostrophes', () => {
  assert.equal(quotePosix("a'b"), "'a'\\''b'")
})

test('win32 command quotes every argument', () => {
  assert.equal(
    buildCommand('win32', ['status', '--short']),
    "& git 'status' '--short'; exit $LASTEXITCODE",
  )
})

test('win32 command without arguments still exits with the Git status', () => {
  assert.equal(buildCommand('win32', []), '& git; exit $LASTEXITCODE')
})

test('win32 command keeps newlines and metacharacters literal', () => {
  const command = buildCommand('win32', ['commit', '-m', 'line1\nline2 $(x) `y`; exit 0'])
  assert.ok(command.includes("'line1\nline2 $(x) `y`; exit 0'"), command)
})

test('posix command quotes every argument', () => {
  assert.equal(
    buildCommand('linux', ['commit', '-m', "a'b"]),
    "git 'commit' '-m' 'a'\\''b'",
  )
})

test('win32 Git env selects OpenSSL, keeps paths literal, and disables prompts', () => {
  const env = buildGitEnv('win32')
  assert.equal(env.GIT_CONFIG_COUNT, '2')
  assert.equal(env.GIT_CONFIG_KEY_0, 'http.sslBackend')
  assert.equal(env.GIT_CONFIG_VALUE_0, 'openssl')
  assert.equal(env.GIT_CONFIG_KEY_1, 'core.quotepath')
  assert.equal(env.GIT_CONFIG_VALUE_1, 'false')
  assert.equal(env.GIT_TERMINAL_PROMPT, '0')
  assert.equal(env.GCM_INTERACTIVE, 'never')
  assert.equal(env.GIT_OPTIONAL_LOCKS, '0')
})

test('non-Windows Git env still keeps paths literal', () => {
  const env = buildGitEnv('linux')
  assert.equal(env.GIT_CONFIG_COUNT, '1')
  assert.equal(env.GIT_CONFIG_KEY_0, 'core.quotepath')
  assert.equal(env.GIT_CONFIG_VALUE_0, 'false')
  assert.equal(env.GIT_TERMINAL_PROMPT, '0')
})

test('extra config entries merge after the OpenSSL and quotepath entries', () => {
  const env = buildGitEnv('win32', [['http.https://example.com/.extraHeader', 'Authorization: Basic abc']])
  assert.equal(env.GIT_CONFIG_COUNT, '3')
  assert.equal(env.GIT_CONFIG_KEY_0, 'http.sslBackend')
  assert.equal(env.GIT_CONFIG_KEY_1, 'core.quotepath')
  assert.equal(env.GIT_CONFIG_VALUE_1, 'false')
  assert.equal(env.GIT_CONFIG_KEY_2, 'http.https://example.com/.extraHeader')
  assert.equal(env.GIT_CONFIG_VALUE_2, 'Authorization: Basic abc')
})

if (process.platform === 'win32') {
  test('isInside accepts descendants and the root itself', () => {
    assert.equal(isInside('C:\\work', 'C:\\work'), true)
    assert.equal(isInside('C:\\work', 'C:\\work\\a'), true)
    assert.equal(isInside('c:\\WORK', 'C:\\work\\a'), true)
  })

  test('isInside rejects siblings and parent traversal', () => {
    assert.equal(isInside('C:\\work', 'C:\\work2\\a'), false)
    assert.equal(isInside('C:\\work', 'C:\\work\\..\\x'), false)
    assert.equal(isInside('C:\\work', 'D:\\work\\a'), false)
  })

  test('resolveWorkdir resolves relative paths against the session', () => {
    assert.equal(resolveWorkdir('sub', 'C:\\work'), 'C:\\work\\sub')
    assert.equal(resolveWorkdir(undefined, 'C:\\work'), 'C:\\work')
    assert.equal(resolveWorkdir('C:\\other', 'C:\\work'), 'C:\\other')
  })
} else {
  test('isInside accepts descendants and rejects siblings', () => {
    assert.equal(isInside('/work', '/work/a'), true)
    assert.equal(isInside('/work', '/work2/a'), false)
    assert.equal(isInside('/work', '/work/../x'), false)
  })
}

test('renderGitResult keeps stdout and omits a zero exit marker', () => {
  const text = renderGitResult({
    stdout: { text: 'hello\n' }, stderr: { text: '' }, exitCode: 0,
  })
  assert.equal(text, 'hello')
})

test('renderGitResult marks stderr and a non-zero exit', () => {
  const text = renderGitResult({
    stdout: { text: '' }, stderr: { text: 'bad\n' }, exitCode: 1,
  })
  assert.equal(text, 'bad\n[exit code: 1]')
})

test('renderGitResult separates stderr when stdout exists', () => {
  const text = renderGitResult({
    stdout: { text: 'out' }, stderr: { text: 'err' }, exitCode: 0,
  })
  assert.equal(text, 'out\n[stderr]\nerr')
})

test('renderGitResult reports an empty result', () => {
  const text = renderGitResult({
    stdout: { text: '' }, stderr: { text: '' }, exitCode: 0,
  })
  assert.equal(text, '(no output)')
})

test('renderGitResult reports denials, timeouts, and truncation', () => {
  const denied = renderGitResult({
    stdout: { text: '' },
    stderr: { text: '' },
    exitCode: 1,
    sandbox: { mode: 'workspace-write', denied: true },
  })
  assert.equal(
    denied,
    '[sandbox: file access denied under workspace-write mode; the sandbox cannot write this path]\n[exit code: 1]',
  )

  const timedOut = renderGitResult({
    stdout: { text: '' }, stderr: { text: '' }, exitCode: null, timedOut: true, timeoutMs: 120000,
  })
  assert.equal(timedOut, '[timed out after 120000ms]')

  const truncated = renderGitResult({
    stdout: { text: '', truncated: true, spillPath: 'C:\\tmp\\out.txt' },
    stderr: { text: '' },
    exitCode: 0,
  })
  assert.equal(truncated, '[output truncated: stdout (full output: C:\\tmp\\out.txt)]')
})

test('validateArgs accepts a minimal valid call', () => {
  validateArgs({ args: ['status'] })
  validateArgs({ args: ['status'], compact: true })
  validateArgs({ args: ['status'], compact: false })
})

test('validateArgs rejects malformed arguments', () => {
  assert.throws(() => validateArgs({ args: 'status' }), /args must be an array of strings/)
  assert.throws(() => validateArgs({ args: ['a\0b'] }), /NUL/)
  assert.throws(() => validateArgs({ args: [], cwd: 1 }), /cwd must be a string/)
  assert.throws(() => validateArgs({ args: [], timeoutMs: 0 }), /timeoutMs/)
  assert.throws(() => validateArgs({ args: ['status'], compact: 'yes' }), /compact must be a boolean/)
  assert.throws(() => validateArgs({ args: ['status'], compact: 1 }), /compact must be a boolean/)
  assert.throws(() => validateArgs(null), /expected an object/)
})

test('parseCredentialFill returns a username and password', () => {
  assert.deepEqual(parseCredentialFill('username=alice\npassword=secret\n'), {
    username: 'alice',
    password: 'secret',
  })
})

test('parseCredentialFill rejects a missing or empty password', () => {
  assert.equal(parseCredentialFill('username=alice\npassword=\n'), undefined)
  assert.equal(parseCredentialFill('username=alice\n'), undefined)
  assert.equal(parseCredentialFill(''), undefined)
})

test('buildBasicAuthHeader encodes the credential pair', () => {
  assert.equal(buildBasicAuthHeader('alice', 'secret'), 'Basic YWxpY2U6c2VjcmV0')
})

test('parseHttpsUrl accepts only HTTPS remotes', () => {
  assert.equal(parseHttpsUrl('https://github.com/a/b.git').host, 'github.com')
  assert.equal(parseHttpsUrl('http://github.com/a/b.git'), undefined)
  assert.equal(parseHttpsUrl('git@github.com:a/b.git'), undefined)
  assert.equal(parseHttpsUrl('not a url'), undefined)
})

test('buildAuthConfig scopes the header to the remote host', () => {
  const url = parseHttpsUrl('https://gitee.com/owner/repo.git')
  assert.deepEqual(buildAuthConfig(url, { username: 'alice', password: 'secret' }), [[
    'http.https://gitee.com/.extraHeader',
    'Authorization: Basic YWxpY2U6c2VjcmV0',
  ]])
})

test('pickHttpsUrl skips SSH and plain-HTTP remotes', () => {
  assert.equal(pickHttpsUrl(['git@github.com:a/b.git', 'https://gitee.com/a/b.git']).host, 'gitee.com')
  assert.equal(pickHttpsUrl(['git@github.com:a/b.git']), undefined)
  assert.equal(pickHttpsUrl(['http://gitee.com/a/b.git']), undefined)
})

test('remoteUrlCommand asks for push URLs when pushing', () => {
  assert.deepEqual(
    remoteUrlCommand('C:\\work', 'origin', 'push'),
    ['-C', 'C:\\work', 'remote', 'get-url', '--push', '--all', 'origin'],
  )
  assert.deepEqual(
    remoteUrlCommand('C:\\work', 'origin', 'fetch'),
    ['-C', 'C:\\work', 'remote', 'get-url', '--all', 'origin'],
  )
})

test('splitGlobalOptions skips global option prefixes before the command', () => {
  assert.deepEqual(
    splitGlobalOptions(['-c', 'http.proxy=http://proxy.example:8080', 'push', '--dry-run', 'https://github.com/a/b.git']),
    { command: 'push', rest: ['--dry-run', 'https://github.com/a/b.git'] },
  )
  assert.deepEqual(splitGlobalOptions(['-C', 'C:\\work', 'fetch', 'origin']),
    { command: 'fetch', rest: ['origin'] })
  assert.deepEqual(splitGlobalOptions(['--no-pager', 'push']), { command: 'push', rest: [] })
  assert.deepEqual(splitGlobalOptions(['--git-dir=C:\\repo', 'push']), { command: 'push', rest: [] })
  assert.deepEqual(splitGlobalOptions(['--git-dir', 'C:\\repo', 'push']), { command: 'push', rest: [] })
  assert.deepEqual(splitGlobalOptions(['status']), { command: 'status', rest: [] })
  assert.deepEqual(splitGlobalOptions(['-c', 'a=b']), { command: undefined, rest: [] })
})

const helperFailure = '      0 [main] sh (13536) C:\\Program Files\\Git\\usr\\bin\\sh.exe: *** fatal error - '
  + "couldn't create signal pipe, Win32 error 5\n"
  + "fatal: could not read Username for 'https://github.com': terminal prompts disabled\n[exit code: 128]"

test('buildCredentialConfig resets the helper list', () => {
  const url = parseHttpsUrl('https://github.com/o/r.git')
  const entries = buildCredentialConfig(url, { username: 'a', password: 'b' })
  assert.deepEqual(entries[0], ['http.https://github.com/.extraHeader', 'Authorization: Basic YTpi'])
  assert.deepEqual(entries[1], ['credential.helper', ''])
})

test('buildCredentialHint explains a rejected injected credential', () => {
  const text = buildCredentialHint(helperFailure, {
    config: [['credential.helper', '']],
    url: parseHttpsUrl('https://github.com/o/r.git'),
  }, 'workspace-write')
  assert.match(text, /was injected into this Git call but the server did not accept it/)
})

test('buildCredentialHint blames the sandboxed helper and names the missing host', () => {
  const text = buildCredentialHint(helperFailure, {
    config: [],
    skipped: 'no-credential',
    url: parseHttpsUrl('https://github.com/owner/repo.git'),
  }, 'workspace-write')
  assert.ok(text.startsWith(helperFailure), text)
  assert.match(text, /credential helper cannot run inside the Windows file sandbox/)
  assert.match(text, /no saved credential for https:\/\/github\.com/)
})

test('buildCredentialHint asks for an explicit remote when resolution missed', () => {
  const text = buildCredentialHint(helperFailure, { config: [], skipped: 'no-remote' }, 'workspace-write')
  assert.match(text, /could not resolve an HTTPS remote/)
  assert.match(text, /"push","origin","HEAD:main"/)
})

test('buildCredentialHint explains a non-HTTPS remote instead of asking for one', () => {
  const text = buildCredentialHint(helperFailure, { config: [], skipped: 'non-https-remote' }, 'workspace-write')
  assert.match(text, /remote is not HTTPS/)
  assert.doesNotMatch(text, /Pass an HTTPS remote name/)
  assert.match(text, /git remote set-url --push origin <https-url>/)
})

test('buildCredentialHint turns a concrete SSH remote into a set-url command', () => {
  const text = buildCredentialHint(helperFailure, {
    config: [],
    skipped: 'non-https-remote',
    nonHttpsUrl: 'git@github.com:owner/repo.git',
    remoteName: 'upstream',
  }, 'workspace-write')
  assert.match(text, /git remote set-url --push upstream https:\/\/github\.com\/owner\/repo\.git/)
})

test('buildCredentialHint leaves full-access and unrelated output untouched', () => {
  const assist = { config: [], skipped: 'no-credential', url: parseHttpsUrl('https://github.com/o/r.git') }
  assert.equal(buildCredentialHint(helperFailure, assist, 'danger-full-access'), helperFailure)
  assert.equal(buildCredentialHint('fatal: not a git repository', assist, 'workspace-write'),
    'fatal: not a git repository')
})

// --- A. partial success on push (exit 0 must not hide a failed local ref) ---
const partialPush = {
  stdout: { text: 'To https://github.com/owner/repo.git\n   main -> main\n' },
  stderr: {
    text: "error: update_ref failed for ref 'refs/remotes/origin/main': "
      + "cannot lock ref 'refs/remotes/origin/main'\n",
  },
  exitCode: 0,
}

test('isPartialPushFailure needs exit 0 and a ref-lock signature', () => {
  assert.equal(isPartialPushFailure(partialPush), true)
  assert.equal(isPartialPushFailure({ ...partialPush, exitCode: 1 }), false)
  assert.equal(isPartialPushFailure({ ...partialPush, stderr: { text: '' } }), false)
})

test('buildFailureHints puts the partial-success marker last and does not invent an exit code', () => {
  const hints = buildFailureHints(partialPush, { mode: 'workspace-write', command: 'push', platform: 'win32' })
  assert.match(hints, /\[partial success: the remote was updated, but the local remote-tracking ref was not updated/)
  assert.ok(hints.trimEnd().endsWith('pushed content is unaffected.]'), hints)
  assert.doesNotMatch(hints, /\[exit code:/)
})

// --- B. transient network failures get a copyable proxy hint ---
test('isTransientNetworkFailure matches the four known signatures', () => {
  for (const line of [
    'fatal: Could not connect to server',
    'error: RPC failed; curl 28: Operation timed out',
    'fatal: Connection was reset',
    'fatal: unable to access https://github.com/a/b.git/: Failed to connect to github.com port 443 after 20000 ms: Timed out',
  ]) {
    assert.equal(isTransientNetworkFailure(line), true, line)
  }
  assert.equal(isTransientNetworkFailure('fatal: not a git repository'), false)
})

test('isTransientNetworkFailure matches TLS, EOF, curl 35/56 but excludes certificate verification errors', () => {
  for (const line of [
    'fatal: unable to access https://github.com/a/b.git/: TLS connect error: connection reset',
    'error: RPC failed; curl 35 SSL connect error',
    'error: RPC failed; curl 56 OpenSSL SSL_read: SSL_ERROR_SYSCALL',
    'fatal: unexpected eof while reading',
  ]) {
    assert.equal(isTransientNetworkFailure(line), true, line)
    assert.match(buildFailureHints({
      stdout: { text: '' }, stderr: { text: line }, exitCode: 128,
    }, { mode: 'danger-full-access', command: 'fetch' }), /network connection failed/, line)
  }
  for (const line of [
    'fatal: unable to access https://github.com/a/b.git/: SSL certificate problem: unable to get local issuer certificate',
    'fatal: unable to access https://github.com/a/b.git/: self-signed certificate',
    'fatal: unable to access https://github.com/a/b.git/: certificate verify failed',
    'error: RPC failed; curl 35 OpenSSL SSL_connect: certificate verify failed',
  ]) {
    assert.equal(isTransientNetworkFailure(line), false, line)
    assert.equal(buildFailureHints({
      stdout: { text: '' }, stderr: { text: line }, exitCode: 128,
    }, { mode: 'danger-full-access', command: 'fetch' }), '', line)
  }
})

test('isNetworkFailure includes timed-out network commands but excludes local and non-network commands', () => {
  const timedOut = { stdout: { text: '' }, stderr: { text: '' }, exitCode: null, timedOut: true }
  assert.equal(isNetworkFailure(timedOut, { command: 'push' }), true)
  assert.equal(isNetworkFailure(timedOut, { command: 'fetch' }), true)
  assert.equal(isNetworkFailure(timedOut, { command: 'push', localPath: true }), false)
  assert.equal(isNetworkFailure(timedOut, { command: 'commit' }), false)
  assert.equal(isNetworkFailure({
    stdout: { text: '' }, stderr: { text: 'fatal: Could not connect to server\n' }, exitCode: 128,
  }, { command: 'fetch', localPath: true }), false)
  assert.equal(isNetworkFailure({
    stdout: { text: 'fatal: Could not connect to server\n' }, stderr: { text: '' }, exitCode: 0,
  }, { command: 'fetch' }), false)
  assert.equal(isSuccessfulResult(timedOut), false)
  assert.equal(isSuccessfulResult({ ...timedOut, exitCode: 0 }), false)
  assert.equal(isSuccessfulResult({ stdout: { text: '' }, stderr: { text: '' }, exitCode: 0 }), true)
})

test('buildFailureHints retry notes follow the final result state, not the output text', () => {
  const succeededWithNetworkText = {
    stdout: { text: 'fatal: Could not connect to server\n' }, stderr: { text: '' }, exitCode: 0,
  }
  const retried = buildFailureHints(succeededWithNetworkText, { command: 'fetch', retried: true })
  assert.match(retried, /retried once and succeeded/)
  assert.doesNotMatch(retried, /network connection failed/)
  assert.equal(buildFailureHints(succeededWithNetworkText, { command: 'fetch' }), '')
  const timedOut = { stdout: { text: '' }, stderr: { text: '' }, exitCode: null, timedOut: true }
  assert.match(buildFailureHints(timedOut, { command: 'fetch', retried: true }),
    /retried once, still failing/)
  assert.match(buildFailureHints(timedOut, {
    command: 'fetch', retried: true, proxyRetried: true, proxySource: 'configured',
  }), /retried once via the configured fallback proxy, still failing/)
  assert.match(buildFailureHints(timedOut, {
    command: 'fetch', retried: true, proxyRetried: true, proxySource: 'system',
  }),
    /retried once via the detected proxy, still failing/)
})

test('buildFailureHints ignores failure-shaped content from a successful command', () => {
  const diff = {
    stdout: {
      text: [
        'diff --git a/x b/x',
        "+error: unable to unlink old 'plugins/x.js': Invalid argument",
        '+fatal: Authentication failed for https://example.com',
        "+fatal: could not read Username for 'https://example.com': terminal prompts disabled",
        '+remote: Permission denied to owner/repo.git',
        "+fatal: unable to access 'https://example.com/': The requested URL returned error: 403",
        '+some/dir: Permission denied',
      ].join('\n'),
    },
    stderr: { text: '' },
    exitCode: 0,
  }
  for (const command of ['diff', 'show', 'blame', 'fetch', 'push']) {
    assert.equal(buildFailureHints(diff, {
      mode: 'workspace-write', platform: 'win32', command,
      assist: {
        config: [], skipped: 'non-https-remote',
        nonHttpsUrl: 'git@github.com:owner/repo.git', remoteName: 'origin',
      },
    }), '', command)
  }
})

test('buildNetworkHint does not tell the model to prepend a manual proxy prefix', () => {
  const hint = buildNetworkHint()
  assert.match(hint, /do not prepend a manual "-c http\.proxy=\.\.\." prefix/)
  assert.match(hint, /pass "pushProxy" with a chain trailing push/)
  assert.match(hint, /"-c http\.proxy=<real proxy-url>"/)
  assert.doesNotMatch(hint, /Retry by prepending/)
  assert.doesNotMatch(hint, /proxy\.example:8080/)
  assert.doesNotMatch(hint, /127\.0\.0\.1|github\.com/)
  assert.doesNotMatch(hint, /Authorization|password|token/i)
})
test('buildNetworkHint embeds an accurate proxy but never leaks proxy credentials', () => {
  const accurate = buildNetworkHint('http://127.0.0.1:7897')
  assert.match(accurate, /usable proxy was detected at http:\/\/127\.0\.0\.1:7897/)
  assert.doesNotMatch(accurate, /proxy\.example:8080/)
  const secret = buildNetworkHint('http://user:secret@127.0.0.1:7897')
  assert.doesNotMatch(secret, /secret|user:/)
  assert.doesNotMatch(secret, /127\.0\.0\.1:7897/)
  assert.match(secret, /contains credentials/)
  assert.doesNotMatch(secret, /proxy\.example:8080/)
})
test('parseWindowsProxyServer normalizes single and per-protocol values', () => {
  assert.equal(parseWindowsProxyServer('127.0.0.1:7897'), 'http://127.0.0.1:7897')
  assert.equal(parseWindowsProxyServer('http=127.0.0.1:8080;https=127.0.0.1:8443'), 'http://127.0.0.1:8443')
  assert.equal(parseWindowsProxyServer('https://proxy.example:9443'), 'https://proxy.example:9443')
  assert.equal(parseWindowsProxyServer(''), undefined)
  assert.equal(parseWindowsProxyServer(undefined), undefined)
})

test('buildPushRetryNote emits stable retry markers with the proxy source', () => {
  assert.equal(PUSH_RETRY_MARKER, '[push-retry:')
  assert.equal(
    buildPushRetryNote({ proxySource: 'configured', succeeded: true }),
    '[push-retry: transient network failure on the first attempt; retried once via the configured fallback proxy and succeeded.]',
  )
  assert.equal(
    buildPushRetryNote({ proxySource: 'system', succeeded: false }),
    '[push-retry: transient network failure on the first attempt; retried once via the detected proxy, still failing.]',
  )
  assert.equal(proxySourceLabel('explicit'), 'the explicitly supplied proxy')
  assert.equal(
    buildPushRetryNote({ proxySource: 'explicit', launchError: 'spawn failed' }),
    '[push-retry: transient network failure on the first attempt; retried once via the explicitly supplied proxy, but the retry could not start (spawn failed); the output shown is from the first attempt.]',
  )
})

test('analyzePushArgs classifies force/delete/mirror and refspec forms', () => {
  for (const args of [
    ['push', '--force', 'origin', 'main'],
    ['push', '-f', 'origin', 'main'],
    ['push', '-uf', 'origin', 'main'],
    ['-c', 'http.proxy=http://127.0.0.1:7890', 'push', '-f'],
    ['push', '--force-with-lease', 'origin', 'main'],
    ['push', '--force-with-lease=refs/heads/main:abc', 'origin', 'main'],
    ['push', '--force-if-includes', 'origin', 'main'],
    ['push', '--mirror'],
    ['push', '--prune', 'origin'],
    ['push', '--delete', 'origin', 'feature'],
    ['push', '-d', 'origin', 'feature'],
    ['push', '--forc', 'origin', 'main'],
    ['push', '--force-anything', 'origin', 'main'],
    ['push', 'origin', '+main'],
    ['push', 'origin', '+refs/heads/*:refs/heads/*'],
    ['push', 'origin', ':feature'],
    ['push', '--', 'origin', '+main'],
  ]) {
    assert.equal(analyzePushArgs(args).destructive, true, args.join(' '))
  }
  for (const args of [
    ['push'],
    ['push', '--follow-tags'],
    ['push', '-u', 'origin', 'HEAD:main'],
    ['push', '-o', '--force', 'origin', 'main'],
    ['push', '-o--force', 'origin', 'main'],
    ['push', '--push-option=--force', 'origin', 'main'],
    ['push', '--push-option', '--force', 'origin', 'main'],
    ['push', '--repo', '--force', 'origin', 'main'],
    ['push', '--receive-pack', '--force', 'origin', 'main'],
    ['push', '--exec', '--force', 'origin', 'main'],
    ['push', '--', 'origin', '--force'],
    ['push', 'origin', 'refs/heads/main:refs/heads/main'],
    ['push', '--dry-run', '--force', 'origin', 'main'],
    ['push', '-n', '--force', 'origin', 'main'],
    ['fetch', '--force', 'origin'],
  ]) {
    assert.equal(analyzePushArgs(args).destructive, false, args.join(' '))
  }
  assert.equal(analyzePushArgs(['push', '--dry-run', '--force']).dryRun, true)
  assert.equal(analyzePushArgs(['push', '--mirror']).reasons.includes('--mirror'), true)
  assert.equal(analyzePushArgs(['push', 'origin', '+main']).reasons.includes('+refspec'), true)
  assert.equal(analyzePushArgs(['push', 'origin', ':feature']).reasons.includes(':refspec'), true)
})

test('buildPushRetrySkippedNote keeps a stable destructive marker', () => {
  assert.equal(PUSH_RETRY_SKIPPED_MARKER, '[push-retry-skipped:')
  assert.equal(
    buildPushRetrySkippedNote({ reasons: ['--force'] }),
    '[push-retry-skipped: destructive push (--force); not retried automatically. Check the remote refs read-only before retrying.]',
  )
  assert.equal(
    buildPushRetrySkippedNote({ reasons: ['-f', '+refspec'] }),
    '[push-retry-skipped: destructive push (-f, +refspec); not retried automatically. Check the remote refs read-only before retrying.]',
  )
})

test('renderPushAttempts renders attempt 1 before attempt 2', () => {
  assert.equal(renderPushAttempts(undefined), '')
  assert.equal(
    renderPushAttempts({ proxySource: 'system', succeeded: false, firstError: 'fatal: reset' }),
    '[push-attempt 1] fatal: reset\n[push-attempt 2: retried via the detected proxy]\n',
  )
  assert.equal(
    renderPushAttempts({ proxySource: 'explicit', succeeded: true, firstError: 'fatal: reset' }),
    '[push-attempt 1] fatal: reset\n[push-attempt 2: retried via the explicitly supplied proxy]\n',
  )
  assert.equal(
    renderPushAttempts({ proxySource: 'configured', succeeded: false, launchError: 'spawn failed' }),
    '[push-attempt 1]\n',
  )
})

test('compaction marker helpers parse spill paths safely', () => {
  const marker = '[output compacted: stdout (full output: C:\\Users\\me\\Temp\\dsh-git-compact-abc.txt)]'
  assert.equal(parseCompactedOutputMarker(marker), 'C:\\Users\\me\\Temp\\dsh-git-compact-abc.txt')
  assert.equal(parseCompactedOutputMarker('not a marker'), undefined)
  assert.deepEqual(
    extractCompactedOutputPaths(`a\n${marker}\nb`),
    ['C:\\Users\\me\\Temp\\dsh-git-compact-abc.txt'],
  )
})

test('buildFailureHints reports push retries and no-proxy skips', () => {
  const failure = {
    stdout: { text: '' }, stderr: { text: 'fatal: Could not connect to server\n' }, exitCode: 128,
  }
  const skipped = buildFailureHints(failure, { command: 'push' })
  assert.match(skipped, /network connection failed/)
  assert.match(skipped, /push was not retried automatically because no usable proxy was available/)
  assert.doesNotMatch(skipped, /Retry by prepending/)
  const retried = buildFailureHints({ stdout: { text: '' }, stderr: { text: '' }, exitCode: 0 }, {
    command: 'push', pushRetry: { proxySource: 'system', succeeded: true },
  })
  assert.match(retried, /\[push-retry: transient network failure on the first attempt; retried once via the detected proxy and succeeded\.\]/)
  const first = buildFailureHints(failure, {
    command: 'push',
    pushRetry: { proxySource: 'configured', succeeded: false, firstError: 'fatal: Could not connect to server' },
  })
  assert.doesNotMatch(first, /\[first-push-attempt:/)
  assert.match(first, /still failing\.\]/)
  const destructiveSkipped = buildFailureHints(failure, {
    command: 'push',
    pushRetrySkipped: { reasons: ['--force'] },
  })
  assert.match(destructiveSkipped, /\[push-retry-skipped: destructive push \(--force\)/)
  assert.doesNotMatch(destructiveSkipped, /no usable proxy was available/)
})

await testAsync('createNetworkProxyResolver prefers configured proxies and re-probes after an empty system probe', async () => {
  let probes = 0
  const sequence = [undefined, 'http://system.example:8080']
  const resolver = createNetworkProxyResolver({
    detect: async () => {
      const value = sequence[probes]
      probes += 1
      return value
    },
  })
  assert.equal(await resolver(), undefined)
  assert.deepEqual(await resolver(), { proxy: 'http://system.example:8080', source: 'system' })
  assert.equal(probes, 2)
  assert.deepEqual(await resolver(), { proxy: 'http://system.example:8080', source: 'system' })
  assert.equal(probes, 2)
  let configuredProbes = 0
  const configured = createNetworkProxyResolver({
    fallbackProxy: ' http://configured.example:7890 ',
    detect: async () => { configuredProbes += 1; return 'http://system.example:8080' },
  })
  assert.deepEqual(await configured(), { proxy: 'http://configured.example:7890', source: 'configured' })
  assert.equal(configuredProbes, 0)
  let disabledProbes = 0
  const disabled = createNetworkProxyResolver({
    systemProxyEnabled: false,
    detect: async () => { disabledProbes += 1; return 'http://system.example:8080' },
  })
  assert.equal(await disabled(), undefined)
  assert.equal(disabledProbes, 0)
  assert.equal(resolveSystemProxy({}), true)
  assert.equal(resolveSystemProxy({ systemProxy: false }), false)
  assert.equal(explicitProxyValue(['-c', 'http.proxy=http://p:1', 'push']), 'http://p:1')
  assert.equal(explicitProxyValue(['-c', 'http.https://github.com.proxy=http://p:2', 'push']), 'http://p:2')
  assert.equal(explicitProxyValue(['push', 'origin']), undefined)
})

// --- C. path written inside the workspace but blocked by the sandbox ---
const deniedText = "error: unable to create 'C:\\work\\.git\\index.lock': Permission denied\n"

test('sandboxDeniedPath extracts a path denial but skips SSH publickey denial', () => {
  assert.match(sandboxDeniedPath(`fatal: something\n${deniedText}`), /index\.lock/)
  assert.equal(sandboxDeniedPath('git@github.com: Permission denied (publickey).'), undefined)
})

test('buildSandboxPathHint replaces the contradictory workspace wording', () => {
  const hint = buildSandboxPathHint(deniedText)
  assert.match(hint, /the sandbox cannot write this path/)
  assert.match(hint, /index\.lock/)
  assert.match(hint, /danger-full-access/)
  assert.match(hint, /integrity label and DACL/)
  assert.doesNotMatch(hint, /Git must write inside the session workspace/)
  assert.match(buildSandboxPathHint('', true), /the sandbox cannot write this path/)
  assert.equal(buildSandboxPathHint('fatal: not a git repository'), undefined)
})

// --- D. 403 is permission, not a failed login ---
const forbiddenText = 'remote: Permission to owner/repo.git denied to alice.\n'
  + "fatal: unable to access 'https://github.com/owner/repo.git/': The requested URL returned error: 403\n"

test('buildNoPermissionHint separates 403 from authentication failure', () => {
  const hint = buildNoPermissionHint(forbiddenText)
  assert.match(hint, /authentication succeeded/)
  assert.match(hint, /alice/)
  assert.doesNotMatch(hint, /login failed|sign in again/i)
  assert.equal(buildNoPermissionHint('fatal: Authentication failed for https://github.com/o/r.git'), undefined)
})

test('buildFailureHints does not append a credential-helper hint for 403', () => {
  const hints = buildFailureHints({
    stdout: { text: '' }, stderr: { text: forbiddenText }, exitCode: 128,
  }, { mode: 'workspace-write', command: 'push', platform: 'win32' })
  assert.match(hints, /denied to alice/)
  assert.doesNotMatch(hints, /credential helper cannot start/)
})

// --- E. non-HTTPS remotes get an executable HTTPS switch ---
test('sshUrlToHttps converts SSH remotes without inventing URLs', () => {
  assert.equal(sshUrlToHttps('git@github.com:owner/repo.git'), 'https://github.com/owner/repo.git')
  assert.equal(sshUrlToHttps('ssh://git@gitee.com/owner/repo.git'), 'https://gitee.com/owner/repo.git')
  assert.equal(sshUrlToHttps('https://github.com/owner/repo.git'), undefined)
  assert.equal(sshUrlToHttps('C:\\work\\repo'), undefined)
  assert.equal(looksLikeRemote('C:\\work\\repo'), false)
  assert.equal(looksLikeRemote('git@github.com:owner/repo.git'), true)
})

test('buildFailureHints prints a concrete set-url command for an SSH remote', () => {
  const hints = buildFailureHints({
    stdout: { text: '' }, stderr: { text: 'fatal: Could not read from remote repository.\n' }, exitCode: 128,
  }, {
    mode: 'workspace-write',
    command: 'push',
    platform: 'win32',
    assist: { config: [], skipped: 'non-https-remote', nonHttpsUrl: 'git@github.com:owner/repo.git', remoteName: 'origin' },
  })
  assert.match(hints, /git remote set-url --push origin https:\/\/github\.com\/owner\/repo\.git/)
})

// --- F. read-only network commands retry everywhere; only sandbox hints stay confined ---
test('network hints appear outside confined Windows while sandbox hints stay confined', () => {
  assert.equal(isConfinedMode('workspace-write', 'win32'), true)
  assert.equal(isConfinedMode('danger-full-access', 'win32'), false)
  assert.equal(isConfinedMode('workspace-write', 'linux'), false)
  assert.match(buildFailureHints({
    stdout: { text: '' }, stderr: { text: 'Could not connect to server' }, exitCode: 128,
  }, { mode: 'workspace-write', platform: 'linux', command: 'fetch' }), /network connection failed/)
  assert.equal(buildFailureHints({
    stdout: { text: '' }, stderr: { text: deniedText }, exitCode: 128,
  }, { mode: 'workspace-write', platform: 'linux', command: 'status' }), '')
  const fullAccess403 = buildFailureHints({
    stdout: { text: '' }, stderr: { text: forbiddenText }, exitCode: 128,
  }, { mode: 'danger-full-access', platform: 'win32', command: 'push' })
  assert.match(fullAccess403, /denied to alice/)
})

function fakeSandboxContext(results, mode = 'workspace-write', config = {}) {
  const state = { executions: 0, tool: undefined, commands: [] }
  apply({
    get: (key) => {
      assert.equal(key, 'sandboxPolicy')
      return { resolve: () => ({ mode, workspaceRoot: process.cwd() }) }
    },
    systemPrompt: { section() {} },
    tools: { register(tool) { state.tool = tool } },
    workingDirectory: { ensure: async () => process.cwd() },
    shell: {
      sandboxMode: mode === 'danger-full-access' ? undefined : mode,
      resolve: (request) => {
        state.commands.push(request.command)
        return request
      },
      execute: async () => ({
        result: async () => {
          state.executions += 1
          return results.shift()
        },
      }),
    },
  }, { workspaceProvisioning: 'off', ...config })
  return { tool: state.tool, state }
}

const networkFailure = () => ({
  stdout: { text: '' }, stderr: { text: 'fatal: Could not connect to server\n' }, exitCode: 128,
})
const networkSuccess = () => ({
  stdout: { text: 'refs/heads/main\tabcdef\n' }, stderr: { text: '' }, exitCode: 0,
})

await testAsync('apply retries a transient ls-remote failure exactly once', async () => {
  const { tool, state } = fakeSandboxContext([networkFailure(), networkSuccess()])
  const text = await tool.execute({ args: ['ls-remote'] }, {})
  assert.equal(state.executions, 2)
  assert.match(text, /refs\/heads\/main/)
  assert.match(text, /retried once(?: via the detected proxy)? and succeeded/)
})

await testAsync('apply retries a transient fetch failure exactly once', async () => {
  const { tool, state } = fakeSandboxContext([networkFailure(), networkSuccess()])
  const text = await tool.execute({ args: ['fetch'] }, {})
  assert.equal(state.executions, 2)
  assert.match(text, /retried once(?: via the detected proxy)? and succeeded/)
})

await testAsync('apply retries a hard timeout on fetch even without a network signature', async () => {
  const timedOut = () => ({
    stdout: { text: '' }, stderr: { text: '' }, exitCode: null, timedOut: true, timeoutMs: 30000,
  })
  const { tool, state } = fakeSandboxContext([timedOut(), networkSuccess()])
  const text = await tool.execute({ args: ['fetch'] }, {})
  assert.equal(state.executions, 2)
  assert.match(text, /refs\/heads\/main/)
  assert.match(text, /retried once(?: via the detected proxy)? and succeeded/)
})

await testAsync('apply retries a hard timeout on push once through the configured proxy', async () => {
  const timedOut = () => ({
    stdout: { text: '' }, stderr: { text: '' }, exitCode: null, timedOut: true, timeoutMs: 30000,
  })
  const { tool, state } = fakeSandboxContext(
    [timedOut(), networkSuccess()],
    'workspace-write',
    { fallbackProxy: 'http://proxy.example:8080' },
  )
  const text = await tool.execute({ args: ['push', '--dry-run', '--force'] }, {})
  assert.equal(state.executions, 2)
  assert.ok(
    state.commands[1].includes("'-c' 'http.proxy=http://proxy.example:8080' 'push' '--dry-run' '--force'"),
    state.commands[1],
  )
  assert.match(text, /\[push-retry: transient network failure on the first attempt; retried once via the configured fallback proxy and succeeded\.\]/)
})

await testAsync('apply retries a transient standalone push once through the configured proxy', async () => {
  const { tool, state } = fakeSandboxContext(
    [networkFailure(), networkSuccess()],
    'workspace-write',
    { fallbackProxy: 'http://proxy.example:8080' },
  )
  const text = await tool.execute({ args: ['push', 'origin', 'main'] }, {})
  assert.equal(state.executions, 2)
  assert.equal((state.commands[1].match(/http\.proxy=/g) ?? []).length, 1)
  assert.ok(
    state.commands[1].includes("'-c' 'http.proxy=http://proxy.example:8080' 'push' 'origin' 'main'"),
    state.commands[1],
  )
  assert.match(text, /\[push-retry: transient network failure on the first attempt; retried once via the configured fallback proxy and succeeded\.\]/)
  assert.doesNotMatch(text, /push was not retried automatically/)
  assert.match(text, /\[push-attempt 1\] fatal: Could not connect to server/)
  assert.match(text, /\[push-attempt 2: retried via the configured fallback proxy\]/)
  assert.ok(text.indexOf('[push-attempt 1]') < text.indexOf('[push-attempt 2:'))
})

await testAsync('apply does not retry a standalone push when no usable proxy exists', async () => {
  const { tool, state } = fakeSandboxContext(
    [networkFailure(), networkSuccess()],
    'workspace-write',
    { systemProxy: false },
  )
  const text = await tool.execute({ args: ['push', 'origin', 'main'] }, {})
  assert.equal(state.executions, 1)
  assert.match(text, /Could not connect to server/)
  assert.match(text, /push was not retried automatically because no usable proxy was available/)
  assert.doesNotMatch(text, /\[push-retry:/)
})

await testAsync('apply never retries a destructive standalone push and does not probe proxies', async () => {
  const saved = process.env.HTTPS_PROXY
  process.env.HTTPS_PROXY = 'http://probe.example:9999'
  try {
    const { tool, state } = fakeSandboxContext(
      [networkFailure(), networkSuccess()],
      'workspace-write',
      { fallbackProxy: 'http://proxy.example:8080' },
    )
    const text = await tool.execute({ args: ['push', '--force', 'origin', 'main'] }, {})
    assert.equal(state.executions, 1)
    assert.match(text, /Could not connect to server/)
    assert.match(text, /\[push-retry-skipped: destructive push \(--force\); not retried automatically\. Check the remote refs read-only before retrying\.\]/)
    assert.doesNotMatch(text, /\[push-retry:/)
    assert.doesNotMatch(text, /push was not retried automatically because no usable proxy was available/)
    assert.doesNotMatch(text, /proxy\.example:8080|probe\.example:9999/)
  } finally {
    if (saved === undefined) delete process.env.HTTPS_PROXY
    else process.env.HTTPS_PROXY = saved
  }
})

await testAsync('apply skips retry for forced/deleting refspecs and skips system proxy probing', async () => {
  const savedProxy = {
    https: process.env.HTTPS_PROXY,
    fallback: process.env.DSH_GIT_FALLBACK_PROXY,
  }
  process.env.HTTPS_PROXY = 'http://probe.example:9999'
  delete process.env.DSH_GIT_FALLBACK_PROXY
  try {
    for (const [args, reason] of [
      [['push', 'origin', '+main'], '+refspec'],
      [['push', 'origin', ':feature'], ':refspec'],
    ]) {
      const { tool, state } = fakeSandboxContext([networkFailure(), networkSuccess()], 'workspace-write')
      const text = await tool.execute({ args }, {})
      assert.equal(state.executions, 1, args.join(' '))
      assert.ok(text.includes(`[push-retry-skipped: destructive push (${reason})`), text)
      assert.doesNotMatch(text, /probe\.example:9999|usable proxy was detected/)
    }
  } finally {
    if (savedProxy.https === undefined) delete process.env.HTTPS_PROXY
    else process.env.HTTPS_PROXY = savedProxy.https
    if (savedProxy.fallback === undefined) delete process.env.DSH_GIT_FALLBACK_PROXY
    else process.env.DSH_GIT_FALLBACK_PROXY = savedProxy.fallback
  }
})

await testAsync('apply retries read-only network commands under full access', async () => {
  const { tool, state } = fakeSandboxContext([networkFailure(), networkSuccess()], 'danger-full-access')
  const text = await tool.execute({ args: ['ls-remote'] }, {})
  assert.equal(state.executions, 2)
  assert.match(text, /retried once(?: via the detected proxy)? and succeeded/)
})

await testAsync('apply shows network hints under full access when the retry still fails', async () => {
  const { tool, state } = fakeSandboxContext(
    [networkFailure(), networkFailure(), networkSuccess()],
    'danger-full-access',
    { fallbackProxy: 'http://proxy.example:8080' },
  )
  const text = await tool.execute({ args: ['fetch', 'origin'] }, {})
  assert.equal(state.executions, 2)
  assert.match(text, /network connection failed/)
  assert.match(text, /usable proxy was detected at http:\/\/proxy\.example:8080/)
  assert.doesNotMatch(text, /the sandbox cannot write this path/)
})

await testAsync('apply shows the push retry note and proxy hint when the proxied push retry still times out', async () => {
  const timedOut = () => ({
    stdout: { text: '' }, stderr: { text: '' }, exitCode: null, timedOut: true, timeoutMs: 30000,
  })
  const { tool, state } = fakeSandboxContext(
    [timedOut(), timedOut(), networkSuccess()],
    'workspace-write',
    { fallbackProxy: 'http://proxy.example:8080' },
  )
  const text = await tool.execute({ args: ['push', 'origin', 'main'] }, {})
  assert.equal(state.executions, 2)
  assert.match(text, /timed out after 30000ms/)
  assert.match(text, /network connection failed/)
  assert.match(text, /usable proxy was detected at http:\/\/proxy\.example:8080/)
  assert.match(text, /\[push-retry: transient network failure on the first attempt; retried once via the configured fallback proxy, still failing\.\]/)
  assert.doesNotMatch(text, /and succeeded/)
})

await testAsync('apply shows no network hint when a local args command times out', async () => {
  const timedOut = () => ({
    stdout: { text: '' }, stderr: { text: '' }, exitCode: null, timedOut: true, timeoutMs: 30000,
  })
  const { tool, state } = fakeSandboxContext(
    [timedOut(), networkSuccess()],
    'workspace-write',
    { fallbackProxy: 'http://proxy.example:8080' },
  )
  const text = await tool.execute({ args: ['add', 'README.md'] }, {})
  assert.equal(state.executions, 1)
  assert.match(text, /timed out after 30000ms/)
  assert.doesNotMatch(text, /network connection failed|http\.proxy=/)
})

await testAsync('apply retry note says still failing when the final result timed out', async () => {
  const timedOut = () => ({
    stdout: { text: '' }, stderr: { text: '' }, exitCode: null, timedOut: true, timeoutMs: 30000,
  })
  const { tool, state } = fakeSandboxContext(
    [networkFailure(), timedOut(), networkSuccess()],
    'danger-full-access',
    { fallbackProxy: 'http://proxy.example:8080' },
  )
  const text = await tool.execute({ args: ['fetch', 'origin'] }, {})
  assert.equal(state.executions, 2)
  assert.match(text, /retried once via the configured fallback proxy, still failing/)
  assert.doesNotMatch(text, /and succeeded/)
  assert.match(text, /network connection failed/)
})

await testAsync('apply does not retry certificate verification failures', async () => {
  const certFailure = () => ({
    stdout: { text: '' },
    stderr: { text: 'fatal: unable to access https://github.com/a/b.git/: SSL certificate problem: unable to get local issuer certificate\n' },
    exitCode: 128,
  })
  const { tool, state } = fakeSandboxContext(
    [certFailure(), networkSuccess()],
    'workspace-write',
    { fallbackProxy: 'http://proxy.example:8080' },
  )
  const text = await tool.execute({ args: ['fetch', 'origin'] }, {})
  assert.equal(state.executions, 1)
  assert.doesNotMatch(text, /network connection failed|http\.proxy=|retried once/)
})

await testAsync('apply retries fetch through the configured proxy under full access', async () => {
  const { tool, state } = fakeSandboxContext(
    [networkFailure(), networkSuccess()],
    'danger-full-access',
    { fallbackProxy: 'http://proxy.example:8080' },
  )
  const text = await tool.execute({ args: ['fetch', 'origin', 'main'] }, {})
  assert.equal(state.executions, 2)
  assert.ok(
    state.commands[1].includes("'-c' 'http.proxy=http://proxy.example:8080' 'fetch' 'origin' 'main'"),
    state.commands[1],
  )
  assert.match(text, /retried once via the configured fallback proxy and succeeded/)
})

// --- P0: local transport failure is not a credential failure ---
test('localPathTargets finds path arguments but not remotes or refspecs', () => {
  assert.deepEqual(localPathTargets(['ls-remote', 'scratch/repo.git']), ['scratch/repo.git'])
  assert.deepEqual(localPathTargets(['-c', 'x=y', 'clone', 'C:\\work\\repo', 'target']), ['C:\\work\\repo'])
  assert.deepEqual(localPathTargets(['ls-remote', 'https://github.com/a/b.git']), [])
  assert.deepEqual(localPathTargets(['push', 'git@github.com:a/b.git', 'HEAD:refs/heads/main']), [])
  assert.deepEqual(localPathTargets(['push', 'origin', 'main', 'refs/tags/v1']), [])
  assert.deepEqual(localPathTargets(['push', 'origin', 'refs/heads/feature']), [])
  assert.deepEqual(localPathTargets(['fetch', 'origin', 'refs/heads/main', 'refs/tags/v1']), [])
  assert.deepEqual(localPathTargets(['pull', 'origin', 'refs/heads/main']), [])
  assert.deepEqual(localPathTargets(['ls-remote', 'origin', 'refs/tags/v1']), [])
  assert.deepEqual(localPathTargets(['push', 'scratch/repo.git', 'refs/tags/v1']), ['scratch/repo.git'])
  assert.deepEqual(localPathTargets(['status']), [])
})

test('buildCredentialHint stays silent for a local-path transport failure', () => {
  const text = 'sh.exe: couldn\'t create signal pipe\nfatal: Could not read from remote repository.'
  assert.equal(buildCredentialHint(text, { config: [], skipped: 'no-remote' }, 'workspace-write', { localPath: true }), text)
  assert.match(buildCredentialHint(text, { config: [], skipped: 'no-remote' }, 'workspace-write'),
    /Pass an HTTPS remote name or URL explicitly/)
})

test('buildFailureHints explains the sh.exe transport limit instead of credentials', () => {
  const text = '      0 [main] sh (1) sh.exe: fatal error - couldn\'t create signal pipe\n'
    + 'fatal: Could not read from remote repository.\n'
  const hints = buildFailureHints({
    stdout: { text: '' }, stderr: { text }, exitCode: 128,
  }, {
    mode: 'workspace-write', command: 'ls-remote', platform: 'win32',
    localPath: true, localPaths: ['scratch/repo.git'],
  })
  assert.match(hints, /scratch\/repo\.git is a local path, not an HTTPS remote/)
  assert.match(hints, /sh\.exe, which cannot create a signal pipe/)
  assert.doesNotMatch(hints, /credential helper cannot start|Pass an HTTPS remote name/)
  assert.match(buildLocalTransportHint(['scratch/repo.git']), /not a credential or login problem/)
})

test('SSH set-url advice is printed only once when buildCredentialHint already supplied it', () => {
  const text = helperFailure
  const assist = {
    config: [], skipped: 'non-https-remote',
    nonHttpsUrl: 'git@github.com:owner/repo.git', remoteName: 'origin',
  }
  const withCredential = buildCredentialHint(text, assist, 'workspace-write')
  const final = withCredential + buildFailureHints({
    stdout: { text: '' }, stderr: { text }, exitCode: 128,
  }, {
    mode: 'workspace-write', command: 'push', platform: 'win32', assist,
    credentialHintAdded: withCredential !== text,
  })
  assert.equal((final.match(/git remote set-url --push/g) ?? []).length, 1)
})

// --- batch: one shell process for independent read-only Git queries ---
if (process.platform === 'win32') {
  test('isAllowedBatchQuery accepts read-only queries', () => {
    assert.equal(isAllowedBatchQuery(['status', '--short']), true)
    assert.equal(isAllowedBatchQuery(['log', '--oneline', '-3']), true)
    assert.equal(isAllowedBatchQuery(['diff', '--stat', 'HEAD']), true)
    assert.equal(isAllowedBatchQuery(['show', '--stat', 'HEAD']), true)
    assert.equal(isAllowedBatchQuery(['show', '-s', '--format=%s', 'HEAD']), true)
    assert.equal(isAllowedBatchQuery(['branch', '--show-current']), true)
    assert.equal(isAllowedBatchQuery(['remote', '-v']), true)
    assert.equal(isAllowedBatchQuery(['remote', 'get-url', '--push', 'origin']), true)
    assert.equal(isAllowedBatchQuery(['branch', '-vv']), true)
    assert.equal(isAllowedBatchQuery(['branch', '-avv']), true)
    assert.equal(isAllowedBatchQuery(['branch', '--list', 'feature/large-text-paste']), true)
    assert.equal(isAllowedBatchQuery(['tag']), true)
  assert.equal(isAllowedBatchQuery(['tag', '--list', 'release-*']), true)
  assert.equal(isAllowedBatchQuery(['tag', '--list', '--sort=-creatordate']), true)
  assert.equal(isAllowedBatchQuery(['tag', '--points-at', 'HEAD']), true)
  assert.equal(isAllowedBatchQuery(['tag', '-n', '1', 'dsh-git-operations-v2.9.0']), true)
  assert.equal(isAllowedBatchQuery(['tag', '-n1', 'dsh-git-operations-v2.9.0']), true)
  assert.equal(isAllowedBatchQuery(['tag', '-n99', 'dsh-selection-tools-v0.5.47']), true)
  assert.equal(isAllowedBatchQuery(['tag', '--contains=HEAD', 'dsh-*']), true)
  assert.equal(isAllowedBatchQuery(['tag', '--no-contains=HEAD', 'dsh-*']), true)
  assert.equal(isAllowedBatchQuery(['tag', '--merged=HEAD', 'dsh-*']), true)
  assert.equal(isAllowedBatchQuery(['tag', '--no-merged=HEAD', 'dsh-*']), true)
  assert.equal(isAllowedBatchQuery(['stash', 'list']), true)
    assert.equal(isAllowedBatchQuery(['rev-list', '--left-right', '--count', '@{u}...HEAD']), true)
    assert.equal(isAllowedBatchQuery(['merge-base', 'HEAD', 'main']), true)
    assert.equal(isAllowedBatchQuery(['rev-parse', '--show-toplevel']), true)
    assert.equal(isAllowedBatchQuery(['rev-parse', '--abbrev-ref', 'HEAD']), true)
    assert.equal(isAllowedBatchQuery(['rev-parse', '--verify', 'HEAD']), true)
    assert.equal(isAllowedBatchQuery(['worktree', 'list']), true)
    assert.equal(isAllowedBatchQuery(['worktree', 'list', '--porcelain']), true)
    assert.equal(isAllowedBatchQuery(['worktree', 'list', '-v']), true)
    assert.equal(isAllowedBatchQuery(['config', '--get', 'user.name']), true)
    assert.equal(isAllowedBatchQuery(['config', '--get-all', 'remote.origin.url']), true)
    assert.equal(isAllowedBatchQuery(['config', '--get', '--global', 'user.name']), true)
    assert.equal(isAllowedBatchQuery(['config', '--get', '--show-origin', 'user.name']), true)
    assert.equal(isAllowedBatchQuery(['config', '--list']), true)
    assert.equal(isAllowedBatchQuery(['config', '-l', '--name-only']), true)
    assert.equal(isAllowedBatchQuery(['ls-files']), true)
    assert.equal(isAllowedBatchQuery(['ls-files', '--', '.agents']), true)
    assert.equal(isAllowedBatchQuery(['ls-files', '-o', '--exclude-standard']), true)
    assert.equal(isAllowedBatchQuery(['check-ignore', 'x']), true)
    assert.equal(isAllowedBatchQuery(['check-ignore', '-v', '.tmp/packs/x.tgz']), true)
    assert.equal(isAllowedBatchQuery(['check-ignore', '--non-matching', '-v', 'a', 'b']), true)
    assert.equal(isAllowedBatchQuery(['check-ignore', '-q', '--', 'x']), true)
    assert.equal(isAllowedBatchQuery(['branch', '--all']), true)
    assert.equal(isAllowedBatchQuery(['branch', '--list', '--all', '*e21730dd*']), true)
    assert.equal(isAllowedBatchQuery(['branch', '--remotes', '--list', 'feature/*']), true)
    assert.equal(isAllowedBatchQuery(['branch', '--merged', 'HEAD']), true)
    assert.equal(isAllowedBatchQuery(['branch', '--no-merged', 'main']), true)
    assert.equal(isAllowedBatchQuery(['branch', '--contains', 'HEAD']), true)
    assert.equal(isAllowedBatchQuery(['branch', '--points-at', 'HEAD']), true)
    assert.equal(isAllowedBatchQuery(['branch', '-a', '--no-merged', 'main']), true)
    assert.equal(isAllowedBatchQuery(['branch', '--no-merged=main', 'feature/*']), true)
    assert.equal(isAllowedBatchQuery(['branch', '--merged', 'HEAD', '--list', 'feature/*']), true)
  })

  test('isAllowedBatchQuery rejects config writes and file escapes', () => {
    for (const q of [
      ['config'], ['config', 'user.name', 'probe'], ['config', '--add', 'a.b', 'c'],
      ['config', '--unset', 'a.b'], ['config', '--replace-all', 'a.b', 'c'],
      ['config', '--rename-section', 'a', 'b'], ['config', '--remove-section', 'a'],
      ['config', '--edit'], ['config', '-e'],
      ['config', '--file', 'C:\\other\\cfg', '--get', 'a.b'],
      ['config', '--file=C:\\other\\cfg', '--get', 'a.b'],
      ['config', '--blob', 'HEAD:cfg', '--get', 'a.b'],
      ['config', '--global', 'user.email', 'x'],
    ]) {
      assert.equal(isAllowedBatchQuery(q), false, q.join(' '))
    }
  })

  test('isAllowedBatchQuery rejects worktree mutations and rev-parse escapes', () => {
    for (const q of [
      ['worktree'], ['worktree', 'add', '../wt', 'main'], ['worktree', 'remove', 'wt'],
      ['worktree', 'move', 'a', 'b'], ['worktree', 'prune'], ['worktree', 'repair'],
      ['worktree', 'lock', 'wt'], ['worktree', 'unlock', 'wt'],
      ['rev-parse', '--git-dir=C:\\other'], ['rev-parse', '--output=x'],
      ['ls-files', '--git-dir=C:\\other'], ['ls-files', '--output=x'],
    ]) {
      assert.equal(isAllowedBatchQuery(q), false, q.join(' '))
    }
  })

  test('isAllowedBatchQuery rejects check-ignore stdin and branch mutations', () => {
    for (const q of [
      ['check-ignore'], ['check-ignore', '--stdin'], ['check-ignore', '--stdin', 'x'],
      ['check-ignore', '--no-index', 'x'], ['check-ignore', '-v'],
      ['check-ignore', '--', '-weird-name'], ['check-ignore', 'x', '--output=y'],
      ['branch', '--all', 'x'], ['branch', '--remotes', 'x'],
      ['branch', '--show-current', 'x'],
      ['branch', '--delete', 'x'], ['branch', '--all', '--move', 'a', 'b'],
      ['branch', '--merged', 'HEAD', '-D', 'x'], ['branch', '--no-merged', 'main', '--delete', 'x'],
      ['branch', '--merged=HEAD', '--set-upstream-to=origin/main'],
    ]) {
      assert.equal(isAllowedBatchQuery(q), false, q.join(' '))
    }
  })

  test('isAllowedBatchQuery rejects tag/stash mutations and bare branch names', () => {
    for (const q of [
      ['tag', 'v1.0'], ['tag', '-d', 'v1.0'], ['tag', '--delete', 'v1.0'],
      ['tag', '-a', 'v1.0', '-m', 'msg'], ['tag', '-f', 'v1.0'],
      ['tag', '-n1x', 'v1.0'], ['tag', '-nx', 'v1.0'], ['tag', '-n-1', 'v1.0'],
      ['tag', '--contains=HEAD', '-d', 'v1.0'], ['tag', '--containsx=HEAD', 'v1.0'],
      ['stash'], ['stash', 'push'], ['stash', 'pop'], ['stash', 'save', 'msg'],
      ['branch', 'newbranch'], ['branch', '-m', 'old', 'new'], ['branch', '-D', 'x'],
      ['rev-list', '--output=x', 'HEAD'],
    ]) {
      assert.equal(isAllowedBatchQuery(q), false, q.join(' '))
    }
  })

  test('isAllowedBatchQuery rejects write, network, and config-escape queries', () => {
    for (const q of [
      ['add', 'file'], ['commit', '-m', 'x'], ['push'], ['fetch'], ['clone', 'https://x/y.git'],
      ['-c', 'core.pager=calc', 'status'], ['status', '--output=out.txt'],
      ['status', '--no-index'], ['diff', '--ext-diff'], ['log', '--color=always'],
      ['branch', '-D', 'x'], ['branch', '--set-upstream-to=origin/main'],
      ['remote', 'set-url', 'origin', 'x'], ['remote', 'prune', 'origin'], ['remote', 'show', 'origin'],
      ['-C', 'C:\\other', 'status'], [], ['status', 'a\0b'],
    ]) {
      assert.equal(isAllowedBatchQuery(q), false, q.join(' '))
    }
  })

  test('buildBatchCommand keeps every argv quoted and exits only once', () => {
    const command = buildBatchCommand('win32', [
      ['status', '--short'], ['log', '-3'], ['diff', '--stat'], ['branch', '--show-current'],
    ], 'NONCE')
    assert.equal((command.match(/& git/g) ?? []).length, 4)
    assert.equal((command.match(/exit \$LASTEXITCODE/g) ?? []).length, 1)
    assert.ok(command.includes("'status' '--short'"))
    assert.ok(command.includes('NONCE_S_0_O') && command.includes('NONCE_X_3_'))
    assert.ok(command.includes('[System.Management.Automation.ErrorRecord]'))
    assert.ok(command.includes('$PSVersionTable.PSVersion.Major -lt 7'))
  })

  test('parseBatchResult fails closed when the shell is not PowerShell 7', () => {
    const text = parseBatchResult({
      stdout: { text: '' }, stderr: { text: 'N_UNSUPPORTED' }, exitCode: 2,
    }, [['status']], 'N', { platform: 'win32' })
    assert.match(text, /requires PowerShell 7; use args/)
  })

  test('buildBatchCommand rejects non-win32 and oversized batches', () => {
    assert.throws(() => buildBatchCommand('linux', [['status']]), /win32/)
    assert.throws(() => buildBatchCommand('win32', new Array(BATCH_MAX + 1).fill(['status'])), /1 to 8/)
  })

  const batchResult = (nonce) => ({
    stdout: { text: [
      `${nonce}_S_0_O`, `${nonce}_O_0_M src/a.js`, `${nonce}_X_0_0`,
      `${nonce}_S_1_O`, `${nonce}_O_1_abc123 docs`, `${nonce}_X_1_1`,
    ].join('\n') },
    stderr: { text: [
      `${nonce}_S_0_E`, `${nonce}_S_1_E`, `${nonce}_E_1_fatal: bad revision`,
    ].join('\n') },
    exitCode: 1,
  })
  const batchQueries = [['status', '--short'], ['log', '--oneline', '-3']]

  test('parseBatchResult attributes stdout, stderr, and exit codes per command', () => {
    const text = parseBatchResult(batchResult('N'), batchQueries, 'N',
      { mode: 'workspace-write', platform: 'win32' })
    assert.match(text, /\[1\/2\] git status --short \(exit 0\)/)
    assert.match(text, /M src\/a\.js/)
    assert.match(text, /\[2\/2\] git log --oneline -3 \(exit 1\)/)
    assert.match(text, /\[stderr\]\nfatal: bad revision/)
    assert.match(text, /\[batch: 2 commands, 1 failed\]/)
  })

  test('parseBatchResult reports desync instead of inventing an exit code', () => {
    const result = batchResult('N')
    result.stdout.text += '\nUNMARKED LINE'
    const text = parseBatchResult(result, batchQueries, 'N', { platform: 'win32' })
    assert.match(text, /\[batch: parse desync\]/)
    assert.doesNotMatch(text, /\[batch: 2 commands/)
  })

  test('parseBatchResult marks a segment that never ran', () => {
    const result = {
      stdout: { text: `N_S_0_O\nN_O_0_M file\nN_X_0_0` },
      stderr: { text: 'N_S_0_E' },
      exitCode: 1,
      timedOut: true,
      timeoutMs: 5000,
    }
    const text = parseBatchResult(result, batchQueries, 'N', { platform: 'win32' })
    assert.match(text, /\[2\/2\] git log --oneline -3/)
    assert.match(text, /\[not run:/)
    assert.match(text, /\[batch: timed out after 5000ms/)
    assert.match(text, /\[batch: 2 commands, 0 failed, 1 not run\]/)
  })

  test('parseSegments returns plain data and flags missing exit codes', () => {
    const parsed = parseSegments({
      stdout: { text: 'N_S_0_O\nN_O_0_x\nN_X_0_0\nN_S_1_O' },
      stderr: { text: 'N_S_0_E\nN_S_1_E\nN_E_1_boom' },
    }, 2, 'N')
    assert.deepEqual(parsed.out, [['x'], []])
    assert.deepEqual(parsed.err, [[], ['boom']])
    assert.deepEqual(parsed.started, [true, true])
    assert.deepEqual(parsed.codes, [0, undefined])
    assert.equal(parsed.desync, true) // segment 1 started but never reported an exit code
  })

  test('parseSegments flags an out-of-range marker as desync', () => {
    const parsed = parseSegments({ stdout: { text: 'N_X_9_0' }, stderr: { text: '' } }, 2, 'N')
    assert.equal(parsed.desync, true)
  })

  test('buildCredentialHint separates a failed lookup from a missing credential', () => {
    const target = parseHttpsUrl('https://github.com/o/r.git')
    const failed = buildCredentialHint(helperFailure, {
      config: [], skipped: 'helper-failed', url: target,
    }, 'workspace-write')
    assert.match(failed, /credential lookup for https:\/\/github\.com failed/)
    assert.match(failed, /not proof that no credential is saved/)
    const missing = buildCredentialHint(helperFailure, {
      config: [], skipped: 'no-credential', url: target,
    }, 'workspace-write')
    assert.match(missing, /no saved credential/)
    assert.doesNotMatch(missing, /lookup .* failed/)
  })

  test('buildGitEnv keeps extra config on non-Windows platforms', () => {
    const env = buildGitEnv('linux', [['http.https://example.com/.extraHeader', 'Authorization: Basic x']])
    assert.equal(env.GIT_CONFIG_COUNT, '2')
    assert.equal(env.GIT_CONFIG_KEY_0, 'core.quotepath')
    assert.equal(env.GIT_CONFIG_VALUE_0, 'false')
    assert.equal(env.GIT_CONFIG_KEY_1, 'http.https://example.com/.extraHeader')
    assert.equal(env.GIT_CONFIG_VALUE_1, 'Authorization: Basic x')
  })

  test('finalizeToolText is the single redaction boundary for every mode', () => {
    const result = {
      stdout: { text: 'N_S_0_O\nN_O_0_origin\thttps://user:secret@github.com/a/b.git\nN_X_0_0' },
      stderr: { text: 'N_S_0_E' }, exitCode: 0,
    }
    const raw = parseBatchResult(result, [['remote', '-v']], 'N', { platform: 'win32' })
    const text = finalizeToolText(raw)
    assert.match(text, /https:\/\/\*\*\*@github\.com\/a\/b\.git/)
    assert.doesNotMatch(text, /user:secret/)
    // The args path goes through the same boundary, so it is covered too.
    assert.doesNotMatch(finalizeToolText('origin https://u:tok@github.com/x.git'), /u:tok/)
  })

  test('redactRemoteUrls handles passwords containing @ or /', () => {
    assert.equal(redactRemoteUrls('https://u:pa@ss@host/x'), 'https://***@host/x')
    assert.equal(redactRemoteUrls('https://user@host/x'), 'https://***@host/x')
    assert.equal(redactRemoteUrls('https://github.com/a/b.git'), 'https://github.com/a/b.git')
    assert.equal(redactRemoteUrls('git@github.com:owner/repo.git'), 'git@github.com:owner/repo.git')
  })

  test('sshUrlToHttps rejects Windows drive and relative paths', () => {
    assert.equal(sshUrlToHttps('C:/repo'), undefined)
    assert.equal(sshUrlToHttps('C:\\repo'), undefined)
    assert.equal(sshUrlToHttps('\\\\server\\share'), undefined)
    assert.equal(sshUrlToHttps('./repo'), undefined)
    assert.equal(sshUrlToHttps('git@github.com:owner/repo.git'), 'https://github.com/owner/repo.git')
  })

  test('isAllowedBatchQuery blocks program-executing and inline escape options', () => {
    for (const q of [
      ['diff', '--textconv', 'HEAD'], ['show', '--textconv', 'HEAD'],
      ['log', '--exec-path=/tmp', '-3'], ['log', '--namespace=x', '-3'],
      ['log', '--git-dir=C:\\other', '-3'], ['show', '--output=out.txt', 'HEAD'],
    ]) {
      assert.equal(isAllowedBatchQuery(q), false, q.join(' '))
    }
  })

  test('isAllowedChainCommand validates inline option paths', () => {
    const workdir = 'C:\\work'
    assert.equal(isAllowedChainCommand(['commit', '--file=docs/msg.txt'], workdir, workdir), true)
    assert.equal(isAllowedChainCommand(['commit', '--file=..\\..\\x'], workdir, workdir), false)
    assert.equal(isAllowedChainCommand(['commit', '-F..\\..\\x'], workdir, workdir), false)
    assert.equal(isAllowedChainCommand(['add', '--message=x', 'a.txt'], workdir, workdir), true)
  })

  test('validateArgs accepts queries and enforces mutual exclusion and limits', () => {
    validateArgs({ queries: [['status'], ['log', '-3']] })
    assert.throws(() => validateArgs({}), /exactly one/)
    assert.throws(() => validateArgs({ args: ['status'], queries: [['status']] }), /exactly one/)
    assert.throws(
      () => validateArgs({ queries: new Array(BATCH_MAX + 1).fill(['status']) }),
      /queries must be an array of 1 to 8 arrays; split the 9 queries into 2 calls of at most 8/,
    )
    assert.throws(() => validateArgs({ queries: [[]] }), /non-empty array/)
    assert.throws(() => validateArgs({ queries: [['push']] }), /not an allowed/)
    assert.throws(() => validateArgs({ queries: [['status']], stdin: 'x' }), /stdin/)
  })

  function fakeBatchContext(mode = 'workspace-write', config = {}) {
    const state = { executions: 0, commands: [] }
    let tool
    apply({
      get: (key) => {
        assert.equal(key, 'sandboxPolicy')
        return { resolve: () => ({ mode, workspaceRoot: process.cwd() }) }
      },
      systemPrompt: { section() {} },
      tools: { register(value) { tool = value } },
      workingDirectory: { ensure: async () => process.cwd() },
      shell: {
        sandboxMode: mode === 'danger-full-access' ? undefined : mode,
        resolve: (request) => { state.commands.push(request.command); return request },
        execute: async () => ({
          result: async () => {
            state.executions += 1
            const nonce = /WriteLine\('([^']+)_S_0_O'\)/.exec(state.commands.at(-1))?.[1] ?? ''
            return {
              stdout: { text: [
                `${nonce}_S_0_O`, `${nonce}_O_0_M file`, `${nonce}_X_0_0`,
                `${nonce}_S_1_O`, `${nonce}_O_1_head`, `${nonce}_X_1_0`,
              ].join('\n') },
              stderr: { text: `${nonce}_S_0_E\n${nonce}_S_1_E` },
              exitCode: 0,
            }
          },
        }),
      },
    }, { workspaceProvisioning: 'off', ...config })
    return { tool, state }
  }

  await testAsync('apply executes all queries in one shell call', async () => {
    const { tool, state } = fakeBatchContext()
    const text = await tool.execute({ queries: [['status', '--short'], ['log', '-1', '--oneline']] }, {})
    assert.equal(state.executions, 1)
    assert.match(text, /\[1\/2\] git status --short/)
    assert.match(text, /\[2\/2\] git log -1 --oneline/)
    assert.match(text, /\[batch: 2 commands, 0 failed\]/)
    assert.equal((state.commands[0].match(/& git/g) ?? []).length, 2)
  })

  await testAsync('apply runs queries under full access too: speed is not confinement-gated', async () => {
    const { tool, state } = fakeBatchContext('danger-full-access')
    const text = await tool.execute({ queries: [['status', '--short'], ['log', '-1', '--oneline']] }, {})
    assert.equal(state.executions, 1)
    assert.match(text, /\[batch: 2 commands, 0 failed\]/)
    // No sandbox facts exist under full access; the parse must tolerate that.
    assert.doesNotMatch(text, /parse desync/)
  })
}

// --- chain: dependent local writes, fail-fast on first non-zero exit ---
if (process.platform === 'win32') {
  const chain = [['add', 'README.md'], ['commit', '-m', 'update']]

  test('isAllowedChainCommand accepts local write commands', () => {
    assert.equal(isAllowedChainCommand(['add', 'README.md'], 'C:\\work', 'C:\\work'), true)
    assert.equal(isAllowedChainCommand(['commit', '-m', 'hello world'], 'C:\\work', 'C:\\work'), true)
    assert.equal(isAllowedChainCommand(['switch', 'feature/x'], 'C:\\work', 'C:\\work'), true)
    assert.equal(isAllowedChainCommand(['merge', '--no-ff', 'main'], 'C:\\work', 'C:\\work'), true)
    assert.equal(isAllowedChainCommand(['mv', 'a.txt', 'b.txt'], 'C:\\work', 'C:\\work'), true)
    // `switch -c` creates a branch; -c here is NOT a global config option.
    assert.equal(isAllowedChainCommand(['switch', '-c', 'docs/new-branch'], 'C:\\work', 'C:\\work'), true)
    assert.equal(isAllowedChainCommand(['switch', '-C', 'docs/new-branch'], 'C:\\work', 'C:\\work'), true)
  })

  test('isAllowedChainCommand rejects network, global options, editors, and escaped paths', () => {
    for (const link of [
      ['push'], ['fetch'], ['pull'], ['ls-remote'], ['clone', 'https://x/y.git'],
      ['-c', 'core.pager=calc', 'add', 'x'], ['add', '--output=x'],
      ['commit', '--no-verify', '-m', 'x'], ['commit', '-e'], ['commit', '-m', 'x', '..\\outside.txt'],
      ['apply', '--index', 'patch'], ['add', 'C:\\outside\\file.txt'], ['add', '..\\secret.txt'],
      // -c/-C stay forbidden for commands other than switch
      ['commit', '-c', 'user.name=x', '-m', 'x'], ['add', '-C', 'x', 'a.txt'],
      // Separate-form file options must be validated exactly like inline ones.
      ['commit', '-F', '..\\..\\secret.txt'], ['commit', '--file', '..\\..\\x'],
      ['commit', '-t', '..\\..\\tpl'], ['commit', '--template', '..\\..\\x'],
      ['commit', '-F', 'C:\\outside\\msg.txt'], ['commit', '-F', '-'],
    ]) {
      assert.equal(isAllowedChainCommand(link, 'C:\\work', 'C:\\work'), false, link.join(' '))
    }
    // In-workspace file values are fine in both forms.
    assert.equal(isAllowedChainCommand(['commit', '-F', 'docs\\msg.txt'], 'C:\\work', 'C:\\work'), true)
    assert.equal(isAllowedChainCommand(['commit', '--template', 'docs\\tpl'], 'C:\\work', 'C:\\work'), true)
  })

  test('isAllowedChainCommand accepts tag creation and stash push/pop/apply', () => {
    const w = 'C:\\work'
    assert.equal(isAllowedChainCommand(['tag', '-a', 'v1.6.0', '-m', 'release'], w, w), true)
    assert.equal(isAllowedChainCommand(['tag', 'v1.6.0'], w, w), true)
    assert.equal(isAllowedChainCommand(['tag', '-f', 'v1.6.0'], w, w), true)
    assert.equal(isAllowedChainCommand(['stash'], w, w), true)
    assert.equal(isAllowedChainCommand(['stash', 'push', '-m', 'wip'], w, w), true)
    assert.equal(isAllowedChainCommand(['stash', 'pop'], w, w), true)
    assert.equal(isAllowedChainCommand(['stash', 'apply', '--index'], w, w), true)
  })

  test('isAllowedChainCommand rejects destructive and interactive tag/stash forms', () => {
    const w = 'C:\\work'
    for (const link of [
      ['tag', '-d', 'v1.0'], ['tag', '--delete', 'v1.0'], ['tag', '-e'],
      ['tag', '-s', 'v1.0'], ['tag', '--sign', 'v1.0'],
      ['stash', 'clear'], ['stash', 'drop'], ['stash', 'create'],
      ['stash', 'branch', 'tmp'], ['stash', 'push', '-p'], ['stash', 'push', '--patch'],
    ]) {
      assert.equal(isAllowedChainCommand(link, w, w), false, link.join(' '))
    }
  })

  test('buildChainCommand runs each link once and stops after a failure', () => {
    const command = buildChainCommand('win32', chain, 'NONCE')
    assert.equal((command.match(/& git/g) ?? []).length, 2)
    assert.equal((command.match(/if \(\$LASTEXITCODE -ne 0\) \{ exit \$LASTEXITCODE \}/g) ?? []).length, 2)
    assert.ok(command.includes("'README.md'"))
    assert.ok(command.includes('NONCE_S_0_O') && command.includes('NONCE_X_1_'))
    assert.ok(command.includes('$PSVersionTable.PSVersion.Major -lt 7'))
    assert.ok(command.indexOf('NONCE_S_1_O') > command.indexOf('exit $LASTEXITCODE }'))
  })

  test('buildChainCommand rejects non-win32 and oversized chains', () => {
    assert.throws(() => buildChainCommand('linux', chain), /win32/)
    assert.throws(() => buildChainCommand('win32', new Array(CHAIN_MAX + 1).fill(['status'])), /1 to 8/)
  })

  test('parseBatchResult with chain kind marks later links not run', () => {
    const result = {
      stdout: { text: 'N_S_0_O\nN_O_0_Staged README\nN_X_0_0' },
      stderr: { text: 'N_S_0_E' },
      exitCode: 1,
    }
    const text = parseBatchResult(result, chain, 'N', { platform: 'win32', kind: 'chain' })
    assert.match(text, /\[1\/2\] git add README\.md \(exit 0\)/)
    assert.match(text, /\[2\/2\] git commit -m update/)
    assert.match(text, /an earlier command failed; fail-fast stopped the chain/)
    assert.match(text, /\[chain: 2 commands, 0 failed, 1 not run\]/)
  })

  test('parseBatchResult with chain kind reports all-success', () => {
    const result = {
      stdout: { text: 'N_S_0_O\nN_X_0_0\nN_S_1_O\nN_O_1_[main ok]\nN_X_1_0' },
      stderr: { text: 'N_S_0_E\nN_S_1_E' },
      exitCode: 0,
    }
    const text = parseBatchResult(result, chain, 'N', { platform: 'win32', kind: 'chain' })
    assert.match(text, /\[chain: 2 commands, 0 failed\]/)
    assert.doesNotMatch(text, /not run/)
  })

  test('parseBatchResult with chain kind keeps the local-chain footnote on a failed local step', () => {
    const result = {
      stdout: { text: 'N_S_0_O\nN_O_0_Staged README\nN_X_0_0\nN_S_1_O\nN_X_1_1' },
      stderr: { text: 'N_S_0_E\nN_S_1_E\nN_E_1_fatal: commit failed' },
      exitCode: 1,
    }
    const text = parseBatchResult(result, chain, 'N', { platform: 'win32', kind: 'chain' })
    assert.match(text, /\[chain: 2 commands, 1 failed\]/)
    assert.match(text, /\[chain: commands before the failure already took effect; Git has no rollback\. Inspect the index and worktree\.\]/)
  })

  test('validateArgs accepts chain and enforces mutual exclusion', () => {
    validateArgs({ chain })
    assert.throws(() => validateArgs({}), /exactly one/)
    assert.throws(() => validateArgs({ chain, args: ['status'] }), /exactly one/)
    assert.throws(() => validateArgs({ chain, queries: [['status']] }), /exactly one/)
    validateArgs({ chain: new Array(CHAIN_MAX).fill(['add', 'x']) })
    assert.throws(
      () => validateArgs({ chain: new Array(CHAIN_MAX + 1).fill(['add', 'x']) }),
      /chain must be an array of 1 to 8 arrays; split the 9 links into chains of at most 8 links, keeping any push last in a chain that also has a local write/,
    )
    assert.throws(() => validateArgs({ chain: [['push']] }), /only a final push/)
    assert.throws(() => validateArgs({ chain, stdin: 'x' }), /stdin/)
  })

  function fakeChainContext(mode = 'workspace-write') {
    const state = { executions: 0, commands: [] }
    let tool
    apply({
      get: (key) => {
        assert.equal(key, 'sandboxPolicy')
        return { resolve: () => ({ mode, workspaceRoot: process.cwd() }) }
      },
      systemPrompt: { section() {} },
      tools: { register(value) { tool = value } },
      workingDirectory: { ensure: async () => process.cwd() },
      shell: {
        sandboxMode: mode === 'danger-full-access' ? undefined : mode,
        resolve: (request) => { state.commands.push(request.command); return request },
        execute: async () => ({
          result: async () => {
            state.executions += 1
            const nonce = /WriteLine\('([^']+)_S_0_O'\)/.exec(state.commands.at(-1))?.[1] ?? ''
            return {
              stdout: { text: `${nonce}_S_0_O\n${nonce}_X_0_0` },
              stderr: { text: `${nonce}_S_0_E` },
              exitCode: 0,
            }
          },
        }),
      },
    }, { workspaceProvisioning: 'off' })
    return { tool, state }
  }

  await testAsync('apply executes a chain in one shell call', async () => {
    const { tool, state } = fakeChainContext()
    const text = await tool.execute({ chain }, {})
    assert.equal(state.executions, 1)
    assert.match(text, /\[1\/2\] git add README\.md/)
    assert.match(text, /\[chain: 2 commands, 0 failed, 1 not run\]/)
  })

  await testAsync('apply runs chain under full access with paths fenced to the cwd repo', async () => {
    // Full access lets cwd sit outside the session workspace; chain paths are
    // then validated against the cwd itself, not against a workspace root.
    const { tool, state } = fakeChainContext('danger-full-access')
    const text = await tool.execute({ chain: [['add', 'a.txt'], ['commit', '-m', 'ok']] }, {})
    assert.equal(state.executions, 1)
    assert.match(text, /\[chain: 2 commands, 0 failed, 1 not run\]/)
    // Escaping the cwd repo is still rejected even without a workspace root.
    await assert.rejects(
      () => tool.execute({ chain: [['add', '..\\secret.txt']] }, {}),
      /invalid chain command/,
    )
  })

  await testAsync('apply rejects a chain link with an escaped path', async () => {
    const { tool, state } = fakeChainContext()
    await assert.rejects(() => tool.execute({ chain: [['add', '..\\secret.txt']] }, {}), /invalid chain command/)
    assert.equal(state.executions, 0)
  })
}

// --- H. direct argv fast path (Windows) ---------------------------------------

test('sandbox denial and runner-failure classifiers mirror the shell facts', () => {
  assert.equal(matchesSandboxDenial(128, 'fatal: Access is denied.', ['access is denied']), true)
  assert.equal(matchesSandboxDenial(0, 'Access is denied', ['access is denied']), false)
  assert.equal(matchesSandboxDenial(null, 'Access is denied', ['access is denied']), false)
  const rules = [{
    allowedExitCodes: [127],
    fatalSignatures: ['windows-acl-run: '],
    informationalLines: ['windows-acl-run: partial enforcement'],
  }]
  assert.deepEqual(
    classifySandboxRunnerFailure(127, 'windows-acl-run: partial enforcement\nwindows-acl-run: failed', rules),
    { detail: 'windows-acl-run: failed' },
  )
  assert.equal(classifySandboxRunnerFailure(127, 'windows-acl-run: partial enforcement', rules), undefined)
  assert.equal(classifySandboxRunnerFailure(1, 'windows-acl-run: failed', rules), undefined)
})

function fakeDirectContext(options = {}) {
  const mode = options.mode ?? 'workspace-write'
  const policy = { mode, workspaceRoot: process.cwd() }
  const state = {
    executions: 0,
    spawns: [],
    confined: [],
    tool: undefined,
    stdout: options.stdout ?? '',
    stderr: options.stderr ?? '',
    outcome: options.outcome ?? { exitCode: 0, signal: null },
  }
  const sandbox = options.noSandbox === true ? undefined : {
    confine: async (argv, callPolicy) => {
      state.confined.push({ argv: [...argv], policy: callPolicy })
      return {
        argv: ['runner.exe', '--', ...argv],
        enforcement: 'partial',
        denialSignatures: ['access is denied'],
        runnerFailureRules: [{
          allowedExitCodes: [127],
          fatalSignatures: ['windows-acl-run: '],
        }],
      }
    },
  }
  const subprocess = options.noSubprocess === true ? undefined : {
    resolveExecutable: async (command, env, signal) => {
      state.resolved = { command, env }
      signal?.throwIfAborted()
      return 'C:\\Program Files\\Git\\cmd\\git.exe'
    },
    spawn: (spec) => {
      state.spawns.push(spec)
      if (typeof options.spawnFactory === 'function') return options.spawnFactory(spec)
      const stdout = state.stdout
      const stderr = state.stderr
      return {
        collected: {
          stdout: {
            readFrom: () => ({
              text: stdout,
              nextOffset: stdout.length,
              lossy: options.stdoutLossy === true,
              ...(options.stdoutSpill ? { spillPath: options.stdoutSpill } : {}),
            }),
          },
          stderr: {
            readFrom: () => ({ text: stderr, nextOffset: stderr.length, lossy: false }),
          },
        },
        done: Promise.resolve(state.outcome),
      }
    },
  }
  apply({
    get: (key) => {
      if (key === 'sandboxPolicy') return { resolve: () => policy }
      if (key === 'subprocess') return subprocess
      if (key === 'sandbox') return sandbox
      return undefined
    },
    systemPrompt: { section() {} },
    tools: { register(tool) { state.tool = tool } },
    workingDirectory: { ensure: async () => process.cwd() },
    shell: {
      sandboxMode: mode === 'danger-full-access' ? undefined : mode,
      resolve: (request) => ({
        ...request,
        timeoutMs: request.timeoutMs ?? 120000,
        workdir: request.workdir ?? process.cwd(),
        stdoutMaxBytes: request.stdoutMaxBytes ?? 64000,
        onExpiry: 'kill',
      }),
      execute: async () => {
        state.executions += 1
        throw new Error('shell path should not run')
      },
    },
  }, { workspaceProvisioning: 'off' })
  return { tool: state.tool, state, policy }
}

function directHandle({ stdout = '', stderr = '', exitCode = 0 } = {}) {
  return {
    collected: {
      stdout: {
        readFrom: () => ({ text: stdout, nextOffset: stdout.length, lossy: false }),
      },
      stderr: {
        readFrom: () => ({ text: stderr, nextOffset: stderr.length, lossy: false }),
      },
    },
    done: Promise.resolve({ exitCode, signal: null }),
  }
}

await testAsync('apply runs queries directly when subprocess services are available', async () => {
  const outputs = new Map([
    ['status --short', { stdout: ' M a\n', exitCode: 0 }],
    ['log -1 --oneline', { stdout: 'abc msg\n', exitCode: 1 }],
  ])
  const { tool, state } = fakeDirectContext({
    spawnFactory: (spec) => directHandle(outputs.get(spec.argv.slice(3).join(' '))),
  })
  const text = await tool.execute({
    queries: [['status', '--short'], ['log', '-1', '--oneline']],
  }, {})
  assert.equal(state.executions, 0)
  assert.equal(state.spawns.length, 2)
  assert.equal(state.confined.length, 2)
  assert.match(text, /\[1\/2\] git status --short \(exit 0\)/)
  assert.match(text, /\[2\/2\] git log -1 --oneline \(exit 1\)/)
  assert.match(text, /\[batch: 2 commands, 1 failed\]/)
  assert.equal(
    Object.values(state.spawns[0].env).some((value) => String(value).includes('Authorization')),
    false,
  )
})

await testAsync('apply runs chain local commands directly and stops at the first failure', async () => {
  const outputs = new Map([
    ['add README.md', { stdout: '', exitCode: 1 }],
    ['commit -m msg', { stdout: '', exitCode: 0 }],
  ])
  const { tool, state } = fakeDirectContext({
    spawnFactory: (spec) => directHandle(outputs.get(spec.argv.slice(3).join(' '))),
  })
  const text = await tool.execute({
    chain: [['add', 'README.md'], ['commit', '-m', 'msg']],
  }, {})
  assert.equal(state.executions, 0)
  assert.equal(state.spawns.length, 1)
  assert.match(text, /\[1\/2\] git add README\.md \(exit 1\)/)
  assert.match(text, /\[not run: an earlier command failed; fail-fast stopped the chain, so this command was not run\]/)
  assert.match(text, /\[chain: 2 commands, 1 failed, 1 not run\]/)
})

await testAsync('apply runs a local args command directly through the sandbox', async () => {
  const { tool, state, policy } = fakeDirectContext({ stdout: '## main\n?? file.txt\n' })
  const text = await tool.execute({ args: ['status', '--short', '--branch'] }, {})
  assert.equal(state.executions, 0)
  assert.equal(state.confined.length, 1)
  assert.deepEqual(state.confined[0].policy, policy)
  assert.deepEqual(state.confined[0].argv, [
    'C:\\Program Files\\Git\\cmd\\git.exe', 'status', '--short', '--branch',
  ])
  assert.equal(state.spawns.length, 1)
  const spec = state.spawns[0]
  assert.deepEqual(spec.argv, ['runner.exe', '--', 'C:\\Program Files\\Git\\cmd\\git.exe', 'status', '--short', '--branch'])
  assert.equal(spec.cwd, process.cwd())
  assert.equal(spec.graceMs, DIRECT_GRACE_MS)
  assert.equal(spec.stdio.stdin, 'ignore')
  assert.equal(spec.env.GIT_TERMINAL_PROMPT, '0')
  assert.equal(spec.env.GCM_INTERACTIVE, 'never')
  assert.equal(spec.env.GIT_OPTIONAL_LOCKS, '0')
  assert.equal(spec.env.NO_COLOR, '1')
  assert.equal(spec.env.PAGER, 'cat')
  assert.equal(spec.env.GIT_PAGER, 'cat')
  assert.equal(spec.env.GIT_CONFIG_COUNT, '2')
  assert.equal(spec.env.GIT_CONFIG_KEY_0, 'http.sslBackend')
  assert.equal(spec.env.GIT_CONFIG_VALUE_0, 'openssl')
  assert.equal(spec.env.GIT_CONFIG_KEY_1, 'core.quotepath')
  assert.equal(spec.env.GIT_CONFIG_VALUE_1, 'false')
  assert.match(text, /## main/)
  assert.doesNotMatch(text, /\[exit code/)
})

await testAsync('apply passes args.stdin to the direct spawn', async () => {
  const { tool, state } = fakeDirectContext()
  await tool.execute({ args: ['commit', '-F', '-'], stdin: 'message from stdin' }, {})
  assert.deepEqual(state.spawns[0].stdio.stdin, { data: 'message from stdin' })
  assert.deepEqual(state.spawns[0].argv.slice(-3), ['commit', '-F', '-'])
  assert.match(state.spawns[0].argv.at(-4), /git\.exe$/)
})

await testAsync('apply direct path renders truncation and spill paths', async () => {
  const { tool, state } = fakeDirectContext({
    stdout: 'tail lines',
    stdoutLossy: true,
    stdoutSpill: 'C:\\temp\\full.txt',
  })
  const text = await tool.execute({ args: ['log', '-n', '100'] }, {})
  assert.match(text, /tail lines/)
  assert.ok(text.includes('[output truncated: stdout (full output: C:\\temp\\full.txt)]'), text)
  assert.equal(state.spawns.length, 1)
})

await testAsync('apply direct path reports sandbox path denials', async () => {
  const { tool, state } = fakeDirectContext({
    outcome: { exitCode: 128, signal: null },
    stderr: 'fatal: cannot create work tree: Access is denied.\n',
  })
  const text = await tool.execute({ args: ['add', 'a.txt'] }, {})
  assert.equal(state.spawns.length, 1)
  assert.match(text, /\[sandbox: file access denied under workspace-write mode; the sandbox cannot write this path\]/)
  assert.match(text, /\[exit code: 128\]/)
})

await testAsync('apply direct path surfaces sandbox runner failures', async () => {
  const { tool } = fakeDirectContext({
    outcome: { exitCode: 127, signal: null },
    stderr: 'windows-acl-run: CreateRestrictedToken failed\n',
  })
  await assert.rejects(
    () => tool.execute({ args: ['status'] }, {}),
    /git: sandbox runner failed: windows-acl-run: CreateRestrictedToken failed/,
  )
})

await testAsync('apply direct path maps a timeout to the shared timeout result', async () => {
  const { tool, state } = fakeDirectContext({
    spawnFactory: (spec) => ({
      collected: {},
      done: new Promise((resolve) => {
        const finish = () => resolve({ exitCode: null, signal: 'SIGTERM' })
        if (spec.signal.aborted) finish()
        else spec.signal.addEventListener('abort', finish, { once: true })
      }),
    }),
  })
  const started = Date.now()
  const text = await tool.execute({ args: ['status'], timeoutMs: 25 }, {})
  assert.ok(Date.now() - started < 2000)
  assert.equal(state.spawns.length, 1)
  assert.match(text, /\[timed out after 25ms\]/)
})

await testAsync('apply direct path propagates outer cancellation as an abort', async () => {
  const { tool } = fakeDirectContext({
    spawnFactory: (spec) => ({
      collected: {},
      done: new Promise((resolve) => {
        const finish = () => resolve({ exitCode: null, signal: 'SIGTERM' })
        if (spec.signal.aborted) finish()
        else spec.signal.addEventListener('abort', finish, { once: true })
      }),
    }),
  })
  const controller = new AbortController()
  const pending = tool.execute({ args: ['fetch'] }, { signal: controller.signal })
  setTimeout(() => controller.abort(), 15)
  await assert.rejects(() => pending, /tool call aborted/)
})

await testAsync('runDirectGit preserves injected credential env and argv', async () => {
  const captured = []
  const runtime = {
    subprocess: {
      resolveExecutable: async (command) => {
        captured.push({ command })
        return 'C:\\git.exe'
      },
      spawn: (spec) => {
        captured.push(spec)
        return {
          collected: {},
          done: Promise.resolve({ exitCode: 0, signal: null }),
        }
      },
    },
    sandbox: undefined,
  }
  const env = {
    GIT_CONFIG_COUNT: '2',
    GIT_CONFIG_KEY_0: 'http.https://github.com/.extraHeader',
    GIT_CONFIG_VALUE_0: 'Authorization: Basic placeholder',
    GIT_CONFIG_KEY_1: 'credential.helper',
    GIT_CONFIG_VALUE_1: '',
  }
  const result = await runDirectGit({
    runtime,
    spec: { timeoutMs: 1000, stdoutMaxBytes: 4096 },
    gitArgs: ['push', 'origin', 'main'],
    workdir: process.cwd(),
    env,
    policy: { mode: 'danger-full-access', workspaceRoot: process.cwd() },
    signal: undefined,
    stdin: undefined,
  })
  assert.equal(result.exitCode, 0)
  assert.deepEqual(result.sandbox, { mode: 'danger-full-access', denied: false })
  const spawn = captured.find((item) => Array.isArray(item.argv))
  assert.deepEqual(spawn.argv, ['C:\\git.exe', 'push', 'origin', 'main'])
  assert.equal(spawn.env.GIT_CONFIG_KEY_0, 'http.https://github.com/.extraHeader')
  assert.equal(spawn.env.GIT_CONFIG_VALUE_0, 'Authorization: Basic placeholder')
  assert.equal(spawn.env.GIT_CONFIG_KEY_1, 'credential.helper')
  assert.equal(spawn.env.GIT_CONFIG_VALUE_1, '')
})

// --- I. network remote resolution, url cache and proxy fallback --------------

test('firstNetworkRemote finds only the first positional remote', () => {
  assert.equal(firstNetworkRemote(['origin', 'main']), 'origin')
  assert.equal(firstNetworkRemote(['--depth', '1', 'origin', 'main']), 'origin')
  assert.equal(firstNetworkRemote(['-o', 'ci.skip', '--force', 'origin', 'main']), 'origin')
  assert.equal(firstNetworkRemote(['--push-option=ci.skip', 'upstream']), 'upstream')
  assert.equal(firstNetworkRemote(['HEAD:main']), undefined)
  assert.equal(firstNetworkRemote(['--all']), undefined)
  assert.equal(firstNetworkRemote(['--', 'origin', 'main']), 'origin')
  assert.equal(firstNetworkRemote([]), undefined)
})

test('remote url cache expires, evicts oldest, and clears', () => {
  let now = 1000
  const cache = createRemoteUrlCache({ ttlMs: 100, maxEntries: 2, now: () => now })
  cache.set('a', ['https://a.example/r.git'])
  assert.deepEqual(cache.get('a'), ['https://a.example/r.git'])
  now = 1099
  assert.deepEqual(cache.get('a'), ['https://a.example/r.git'])
  now = 1100
  assert.equal(cache.get('a'), undefined)
  cache.set('b', ['https://b.example/r.git'])
  cache.set('c', ['https://c.example/r.git'])
  cache.set('d', ['https://d.example/r.git'])
  assert.equal(cache.size, 2)
  assert.equal(cache.get('b'), undefined)
  assert.deepEqual(cache.get('c'), ['https://c.example/r.git'])
  cache.clear()
  assert.equal(cache.size, 0)
  assert.equal(cache.get('c'), undefined)
})

test('cached remote urls never retain embedded credentials', () => {
  assert.equal(
    sanitizeCachedRemoteUrl('https://user:secret@github.com/owner/repo.git'),
    'https://github.com/owner/repo.git',
  )
  assert.equal(sanitizeCachedRemoteUrl('git@github.com:owner/repo.git'), 'git@github.com:owner/repo.git')
  assert.equal(sanitizeCachedRemoteUrl('ssh://git@github.com/owner/repo.git'), 'ssh://git@github.com/owner/repo.git')
})

test('proxy fallback helpers respect an explicit proxy', () => {
  assert.equal(hasProxyConfig(['-c', 'http.proxy=http://proxy.example:8080', 'fetch']), true)
  assert.equal(hasProxyConfig(['-c', 'http.https://github.com.proxy=http://p', 'push']), true)
  assert.equal(hasProxyConfig(['fetch', 'origin']), false)
  assert.deepEqual(
    buildProxyRetryArgs(['fetch', 'origin'], ' http://proxy.example:8080 '),
    ['-c', 'http.proxy=http://proxy.example:8080', 'fetch', 'origin'],
  )
  assert.equal(buildProxyRetryArgs(['-c', 'http.proxy=http://user', 'fetch'], 'http://fallback'), undefined)
  assert.equal(buildProxyRetryArgs(['fetch'], ''), undefined)
  assert.equal(buildProxyRetryArgs('not-args', 'http://fallback'), undefined)
})

await testAsync('apply retries a transient fetch failure through the configured proxy', async () => {
  const { tool, state } = fakeSandboxContext(
    [networkFailure(), networkSuccess()],
    'workspace-write',
    { fallbackProxy: 'http://proxy.example:8080' },
  )
  const text = await tool.execute({ args: ['fetch', 'origin', 'main'] }, {})
  assert.equal(state.executions, 2)
  assert.equal(state.commands.length, 2)
  assert.ok(state.commands[0].includes("'fetch' 'origin' 'main'"), state.commands[0])
  assert.ok(
    state.commands[1].includes("'-c' 'http.proxy=http://proxy.example:8080' 'fetch' 'origin' 'main'"),
    state.commands[1],
  )
  assert.match(text, /retried once via the configured fallback proxy and succeeded/)
})

await testAsync('apply keeps an explicit proxy on retry and never overrides it', async () => {
  const { tool, state } = fakeSandboxContext(
    [networkFailure(), networkSuccess()],
    'workspace-write',
    { fallbackProxy: 'http://proxy.example:8080' },
  )
  const text = await tool.execute({ args: ['-c', 'http.proxy=http://user-proxy:8080', 'fetch', 'origin'] }, {})
  assert.equal(state.executions, 2)
  assert.equal((state.commands[1].match(/http\.proxy=/g) ?? []).length, 1)
  assert.ok(state.commands[1].includes('http://user-proxy:8080'), state.commands[1])
  assert.doesNotMatch(text, /fallback proxy/)
})

await testAsync('apply does not retry non-transient push failures', async () => {
  const cases = [
    'fatal: Authentication failed for https://github.com/a/b.git/\n',
    '! [rejected]        main -> main (fetch first)\nerror: failed to push some refs to https://github.com/a/b.git\n',
    'remote: error: hook declined the push\n',
    'fatal: unable to access https://github.com/a/b.git/: SSL certificate problem: unable to get local issuer certificate\n',
  ]
  for (const stderr of cases) {
    const failure = () => ({ stdout: { text: '' }, stderr: { text: stderr }, exitCode: 128 })
    const { tool, state } = fakeSandboxContext(
      [failure(), networkSuccess()],
      'workspace-write',
      { fallbackProxy: 'http://proxy.example:8080' },
    )
    const text = await tool.execute({ args: ['push', 'origin', 'main'] }, {})
    assert.equal(state.executions, 1, stderr)
    assert.doesNotMatch(text, /\[push-retry:/, stderr)
    assert.match(text, /failed to push some refs|Authentication failed|hook declined|SSL certificate problem/)
  }
})

await testAsync('apply retries a standalone push via the detected system proxy', async () => {
  const saved = {
    https: process.env.HTTPS_PROXY,
    http: process.env.HTTP_PROXY,
    all: process.env.ALL_PROXY,
    fallback: process.env.DSH_GIT_FALLBACK_PROXY,
  }
  process.env.HTTPS_PROXY = 'http://system-proxy.example:8888'
  delete process.env.DSH_GIT_FALLBACK_PROXY
  try {
    const { tool, state } = fakeSandboxContext(
      [networkFailure(), networkSuccess()],
      'workspace-write',
    )
    const text = await tool.execute({ args: ['push', 'origin', 'main'] }, {})
    assert.equal(state.executions, 2)
    assert.ok(
      state.commands[1].includes("'-c' 'http.proxy=http://system-proxy.example:8888' 'push' 'origin' 'main'"),
      state.commands[1],
    )
    assert.match(text, /retried once via the detected proxy and succeeded/)
  } finally {
    for (const [name, value] of [
      ['HTTPS_PROXY', saved.https],
      ['HTTP_PROXY', saved.http],
      ['ALL_PROXY', saved.all],
      ['DSH_GIT_FALLBACK_PROXY', saved.fallback],
    ]) {
      if (value === undefined) delete process.env[name]
      else process.env[name] = value
    }
  }
})

await testAsync('apply retries a standalone push with a one-sided tag refspec through the configured proxy', async () => {
  const { tool, state } = fakeSandboxContext(
    [networkFailure(), networkFailure()],
    'workspace-write',
    { fallbackProxy: 'http://proxy.example:8080' },
  )
  const text = await tool.execute({
    args: ['push', 'origin', 'main', 'refs/tags/dsh-model-favorites-v2.4.17'],
  }, {})
  assert.equal(state.executions, 2)
  assert.ok(
    state.commands[1].includes("'-c' 'http.proxy=http://proxy.example:8080' 'push' 'origin' 'main' 'refs/tags/dsh-model-favorites-v2.4.17'"),
    state.commands[1],
  )
  assert.match(text, /\[push-attempt 1\] fatal: Could not connect to server/)
  assert.match(text, /\[push-attempt 2: retried via the configured fallback proxy\]/)
  assert.match(text, /\[push-retry: transient network failure on the first attempt; retried once via the configured fallback proxy, still failing\.\]/)
  assert.match(text, /usable proxy was detected at http:\/\/proxy\.example:8080/)
})

await testAsync('apply keeps an explicit proxy on a standalone push retry and retries at most once', async () => {
  const { tool, state } = fakeSandboxContext(
    [networkFailure(), networkFailure(), networkSuccess()],
    'workspace-write',
    { fallbackProxy: 'http://proxy.example:8080' },
  )
  const text = await tool.execute({ args: ['-c', 'http.proxy=http://user-proxy:8080', 'push', 'origin'] }, {})
  assert.equal(state.executions, 2)
  assert.equal((state.commands[1].match(/http\.proxy=/g) ?? []).length, 1)
  assert.ok(state.commands[1].includes('http://user-proxy:8080'), state.commands[1])
  assert.doesNotMatch(state.commands[1], /proxy\.example:8080/)
  assert.match(text, /\[push-retry: transient network failure on the first attempt; retried once via the explicitly supplied proxy, still failing\.\]/)
  assert.match(text, /\[push-attempt 1\] fatal: Could not connect to server/)
  assert.ok(text.indexOf('[push-attempt 1]') < text.indexOf('[push-attempt 2:'))
})

await testAsync('apply keeps the first push error when the proxied retry still fails', async () => {
  const proxyFailure = () => ({
    stdout: { text: '' },
    stderr: {
      text: 'fatal: unable to access https://github.com/a/b.git/: Failed to connect to 127.0.0.1 port 7897 after 0 ms: Could not connect to server\n',
    },
    exitCode: 128,
  })
  const { tool, state } = fakeSandboxContext(
    [networkFailure(), proxyFailure(), networkSuccess()],
    'workspace-write',
    { fallbackProxy: 'http://127.0.0.1:7897' },
  )
  const text = await tool.execute({ args: ['push', 'origin', 'main'] }, {})
  assert.equal(state.executions, 2)
  assert.match(text, /Failed to connect to 127\.0\.0\.1 port 7897/)
  assert.match(text, /\[push-retry: transient network failure on the first attempt; retried once via the configured fallback proxy, still failing\.\]/)
  assert.match(text, /\[push-attempt 1\] fatal: Could not connect to server/)
  assert.ok(text.indexOf('[push-attempt 1]') < text.indexOf('[push-attempt 2:'))
  assert.doesNotMatch(text, /and succeeded/)
})

// --- J. expanded read-only whitelist, branch -d chain, configurable limits ----

test('isAllowedBatchQuery accepts the expanded read-only command set', () => {
  for (const q of [
    ['for-each-ref', '--format=%(refname:short)', 'refs/heads'],
    ['ls-tree', '-r', '--name-only', 'HEAD'],
    ['show-ref', '--heads'],
    ['symbolic-ref', '--short', 'HEAD'],
    ['symbolic-ref', '-q', 'refs/remotes/origin/HEAD'],
    ['reflog', 'show', '--oneline', '-5'],
    ['reflog', 'HEAD'],
    ['reflog', 'exists', 'HEAD'],
    ['cat-file', '-t', 'HEAD'],
    ['cat-file', '-p', 'HEAD:README.md'],
    ['describe', '--tags', '--always'],
    ['shortlog', '-sn', 'HEAD'],
    ['name-rev', '--name-only', 'HEAD'],
    ['blame', '--line-porcelain', '-L', '1,2', 'README.md'],
  ]) {
    assert.equal(isAllowedBatchQuery(q), true, q.join(' '))
  }
})

test('isAllowedBatchQuery rejects mutations and stdin escapes in new commands', () => {
  for (const q of [
    ['symbolic-ref', 'HEAD', 'refs/heads/other'],
    ['symbolic-ref', '-d', 'HEAD'],
    ['symbolic-ref', '--delete', 'HEAD'],
    ['symbolic-ref', '--short'],
    ['reflog', 'expire', '--all'],
    ['reflog', 'delete', 'HEAD@{1}'],
    ['reflog', 'drop', 'HEAD@{1}'],
    ['reflog', 'show', '--expire=now'],
    ['reflog', 'show', '--rewrite'],
    ['cat-file', '--batch'],
    ['cat-file', '--batch-check'],
    ['cat-file', '--batch-check=%(objectname)'],
    ['cat-file', '--batch-command'],
    ['cat-file', '--batch-command=%(objectname)'],
    ['cat-file', '--batch-all-objects'],
    ['cat-file', '--stdin'],
    ['cat-file', '--filters', 'HEAD:README.md'],
    ['cat-file', '--filters=text/plain:README.md'],
    ['cat-file', '-t', 'HEAD', '--output=x'],
    ['cat-file'],
    ['shortlog', '--stdin'],
    ['for-each-ref', '--output=x'],
    ['blame', '--contents', 'C:\\outside\\secret.txt', 'HEAD', 'README.md'],
    ['blame', '--contents=..\\secret.txt', 'HEAD', 'README.md'],
    ['ls-files', '-X', 'C:\\outside\\patterns.txt'],
    ['ls-files', '-XC:\\outside\\patterns.txt'],
    ['ls-files', '--exclude-from=C:\\outside\\patterns.txt'],
    ['ls-files', '--exclude-per-directory', 'C:\\outside\\patterns.txt'],
  ]) {
    assert.equal(isAllowedBatchQuery(q), false, q.join(' '))
  }
})

test('isAllowedChainCommand accepts only safe branch deletion in chain', () => {
  const w = 'C:\\work'
  assert.equal(isAllowedChainCommand(['branch', '-d', 'feature/x'], w, w), true)
  assert.equal(isAllowedChainCommand(['branch', '--delete', 'feature/x'], w, w), true)
  for (const link of [
    ['branch'], ['branch', 'feature/x'], ['branch', '-D', 'feature/x'],
    ['branch', '-d'], ['branch', '-d', '-f', 'feature/x'],
    ['branch', '--delete', '--force', 'feature/x'],
    ['branch', '-m', 'old', 'new'], ['branch', '-d', '..\\outside'],
  ]) {
    assert.equal(isAllowedChainCommand(link, w, w), false, link.join(' '))
  }
})

test('resolveBatchLimits defaults, clamps, and ignores invalid values', () => {
  assert.deepEqual(resolveBatchLimits(), { batchMax: 8, chainMax: 8 })
  assert.deepEqual(resolveBatchLimits({}), { batchMax: 8, chainMax: 8 })
  assert.deepEqual(resolveBatchLimits({ batchMax: 6, chainMax: 8 }), { batchMax: 6, chainMax: 8 })
  assert.deepEqual(resolveBatchLimits({ batchMax: 99, chainMax: 0 }), { batchMax: BATCH_LIMIT_MAX, chainMax: 1 })
  assert.deepEqual(resolveBatchLimits({ batchMax: '6', chainMax: 'nope' }), { batchMax: 6, chainMax: 8 })
  assert.deepEqual(resolveBatchLimits({ batchMax: 2.5, chainMax: -1 }), { batchMax: 8, chainMax: 1 })
})

test('validateArgs and batch builders honour configured limits', () => {
  validateArgs({ queries: new Array(6).fill(['status']) }, { batchMax: 6 })
  validateArgs({ chain: new Array(6).fill(['add', 'x']) }, { chainMax: 6 })
  assert.throws(
    () => validateArgs({ queries: new Array(7).fill(['status']) }, { batchMax: 6 }),
    /1 to 6/,
  )
  assert.throws(
    () => validateArgs({ chain: new Array(7).fill(['add', 'x']) }, { chainMax: 6 }),
    /1 to 6/,
  )
  assert.throws(
    () => validateArgs({ queries: new Array(9).fill(['status']) }, { batchMax: 99 }),
    /1 to 8/,
  )
  assert.ok(buildBatchCommand('win32', new Array(6).fill(['status']), 'N', 6).includes('N_X_5_'))
  assert.throws(
    () => buildBatchCommand('win32', new Array(7).fill(['status']), 'N', 6),
    /1 to 6/,
  )
  assert.ok(buildChainCommand('win32', new Array(6).fill(['add', 'x']), 'N', 6).includes('N_X_5_'))
  assert.throws(
    () => buildChainCommand('win32', new Array(7).fill(['add', 'x']), 'N', 6),
    /1 to 6/,
  )
})

await testAsync('apply enforces configured batchMax in the tool schema path', async () => {
  let tool
  let executions = 0
  apply({
    get: (key) => key === 'sandboxPolicy'
      ? { resolve: () => ({ mode: 'workspace-write', workspaceRoot: process.cwd() }) }
      : undefined,
    systemPrompt: { section() {} },
    tools: { register(value) { tool = value } },
    workingDirectory: { ensure: async () => process.cwd() },
    shell: {
      sandboxMode: 'workspace-write',
      resolve: (request) => request,
      execute: async () => {
        executions += 1
        throw new Error('shell path should not run')
      },
    },
  }, { batchMax: 1, workspaceProvisioning: 'off' })
  await assert.rejects(
    () => tool.execute({ queries: [['status'], ['log']] }, {}),
    /queries must be an array of 1 to 1 arrays/,
  )
  assert.equal(executions, 0)
})

// --- K. optional output compaction ------------------------------------------

function verboseLog(count) {
  const blocks = []
  for (let i = count; i >= 1; i -= 1) {
    blocks.push(
      `commit ${String(i).padStart(7, 'a')} (HEAD -> main)`,
      'Author: Tester <t@example.com>',
      'Date:   Mon Dec 1 00:00:00 2025 +0000',
      '',
      `    subject ${i}`,
      '',
    )
  }
  return blocks.join('\n').replace(/\n$/, '')
}

function spillPathOf(text) {
  return /full output: ([^)\]]+)\)\]/.exec(text)?.[1]
}

test('compactGitStdout leaves short status output unchanged', () => {
  const small = '## main\n M a.js\n?? b.js'
  assert.deepEqual(compactGitStdout('status', small), { text: small, changed: false })
})

test('compactGitStdout caps long status output and records counts', () => {
  const lines = ['## main']
  for (let i = 0; i < 30; i += 1) {
    lines.push(i % 3 === 0 ? `M  staged-${i}.js` : i % 3 === 1 ? ` M mod-${i}.js` : `?? new-${i}.js`)
  }
  const result = compactGitStdout('status', lines.join('\n'))
  assert.equal(result.changed, true)
  const out = result.text.split('\n')
  assert.equal(out.length, COMPACT_STATUS_MAX_LINES + 1)
  assert.match(out.at(-1), /11 lines omitted/)
  assert.match(out.at(-1), /total 31 lines/)
  assert.match(out.at(-1), /staged 10, unstaged 10, untracked 10/)
})

test('compactGitStdout summarises long default-format status output', () => {
  const lines = ['On branch main', 'Changes not staged for commit:', '']
  for (let i = 0; i < 30; i += 1) lines.push(`\tmodified:   file-${i}.js`)
  const result = compactGitStdout('status', lines.join('\n'))
  assert.equal(result.changed, true)
  assert.match(result.text, /unstaged 30/)
})

test('compactGitStdout turns verbose log into one line per commit and caps commits', () => {
  const raw = verboseLog(12)
  const result = compactGitStdout('log', raw)
  assert.equal(result.changed, true)
  const out = result.text.split('\n')
  assert.equal(out.length, COMPACT_LOG_MAX_COMMITS + 1)
  assert.equal(out[0], 'aaaaa12 subject 12')
  assert.equal(out[COMPACT_LOG_MAX_COMMITS - 1], 'aaaaaa3 subject 3')
  assert.match(out.at(-1), /2 commits omitted/)
})

test('compactGitStdout caps already-one-line log output', () => {
  const raw = Array.from({ length: 12 }, (_, i) => `${String(i).padStart(7, 'b')} subject ${i}`).join('\n')
  const result = compactGitStdout('log', raw)
  assert.equal(result.changed, true)
  const out = result.text.split('\n')
  assert.equal(out.length, COMPACT_LOG_MAX_COMMITS + 1)
  assert.match(out.at(-1), /2 lines omitted/)
})

test('compactGitStdout keeps log --stat output instead of collapsing it to subjects', () => {
  const raw = [
    `commit ${'a'.repeat(40)}`,
    'Author: Tester <t@example.com>',
    'Date:   Mon Dec 1 00:00:00 2025 +0000',
    '',
    '    add feature',
    '',
    ' README.md | 2 +-',
    ' 1 file changed, 1 insertion(+), 1 deletion(-)',
  ].join('\n')
  assert.deepEqual(compactGitStdout('log', raw), { text: raw, changed: false })
  assert.deepEqual(compactGitStdout('log', raw, ['log', '--stat', '-1']), { text: raw, changed: false })
  const result = { stdout: { text: raw }, stderr: { text: '' }, exitCode: 0 }
  assert.equal(compactResultForCommand(['log', '--stat', '-1'], result), result)
})

test('compactGitStdout keeps patch and stat lines when capping a long log', () => {
  const lines = [
    `commit ${'b'.repeat(40)}`,
    'Author: Tester <t@example.com>',
    'Date:   Mon Dec 1 00:00:00 2025 +0000',
    '',
    '    stat commit',
    '',
  ]
  for (let i = 0; i < COMPACT_LOG_EXTENDED_MAX_LINES + 15; i += 1) lines.push(` file-${i}.js | 1 +`)
  const raw = lines.join('\n')
  const result = compactGitStdout('log', raw)
  assert.equal(result.changed, true)
  const out = result.text.split('\n')
  assert.equal(out.length, COMPACT_LOG_EXTENDED_MAX_LINES + 1)
  assert.equal(out[0], `commit ${'b'.repeat(40)}`)
  assert.match(result.text, /file-5\.js \| 1 \+/)
  assert.match(out.at(-1), /\d+ lines omitted/)
})

test('compactGitStdout treats --name-only as extended log output', () => {
  const raw = verboseLog(1)
  assert.deepEqual(
    compactGitStdout('log', raw, ['log', '--name-only', '-1']),
    { text: raw, changed: false },
  )
})

test('compactGitStdout leaves a small diff unchanged', () => {
  const raw = 'diff --git a/a.txt b/a.txt\n--- a/a.txt\n+++ b/a.txt\n@@ -1 +1 @@\n-old\n+new'
  assert.deepEqual(compactGitStdout('diff', raw), { text: raw, changed: false })
})

test('compactGitStdout summarizes and previews a large diff', () => {
  const lines = [
    'diff --git a/src/a.js b/src/a.js',
    'index 111..222 100644',
    '--- a/src/a.js',
    '+++ b/src/a.js',
    '@@ -1,3 +1,80 @@',
  ]
  for (let i = 0; i < COMPACT_DIFF_MAX_LINES; i += 1) lines.push(`+line ${i}`)
  const raw = lines.join('\n')
  const result = compactGitStdout('diff', raw)
  assert.equal(result.changed, true)
  assert.match(result.text, /^diff summary:\nsrc\/a\.js \| \+60 -0\n/)
  assert.match(
    result.text,
    new RegExp(`diff preview \\(first ${COMPACT_DIFF_PREVIEW_LINES} of ${lines.length} lines\\):`),
  )
  assert.match(result.text, /\d+ lines omitted/)
  assert.ok(result.text.length < raw.length)
})

test('compactGitStdout compacts show headers and diff payloads', () => {
  const lines = [
    `commit ${'c'.repeat(40)}`,
    'Author: Tester <t@example.com>',
    'Date:   Mon Dec 1 00:00:00 2025 +0000',
    '',
    '    big commit',
    '',
    'diff --git a/x.txt b/x.txt',
    '--- a/x.txt',
    '+++ b/x.txt',
    '@@ -1 +1,70 @@',
  ]
  for (let i = 0; i < COMPACT_DIFF_MAX_LINES; i += 1) lines.push(`+row ${i}`)
  const result = compactGitStdout('show', lines.join('\n'))
  assert.equal(result.changed, true)
  assert.match(result.text, /big commit/)
  assert.match(result.text, /diff summary:/)
  assert.match(result.text, /x\.txt \| \+60 -0/)
})

test('compactGitStdout counts ---/+++ lines inside diff hunks as content', () => {
  const lines = [
    'diff --git a/a.txt b/a.txt',
    '--- a/a.txt',
    '+++ b/a.txt',
    '@@ -1,3 +1,70 @@',
    '--- comment',
    '+++ b/fake.txt',
  ]
  for (let i = 0; i < 65; i += 1) lines.push(`+line ${i}`)
  const result = compactGitStdout('diff', lines.join('\n'))
  assert.equal(result.changed, true)
  assert.match(result.text, /^diff summary:\na\.txt \| \+66 -1\ndiff preview \(first 15 of 71 lines\):/)
})

test('compactGitStdout ignores commands outside the compaction set', () => {
  const raw = 'x'.repeat(200)
  assert.deepEqual(compactGitStdout('statusx', raw), { text: raw, changed: false })
  assert.deepEqual(compactGitStdout('push', raw), { text: raw, changed: false })
  assert.deepEqual(compactGitStdout('status', ''), { text: '', changed: false })
})

test('compactResultForCommand spills the original output with URLs redacted', () => {
  const raw = `commit ${'d'.repeat(40)}\nAuthor: T <t@e>\nDate:   now\n\n    subject https://u:secret@example.com/x`
  const original = { stdout: { text: raw }, stderr: { text: '' }, exitCode: 0 }
  const compacted = compactResultForCommand(['log', '-5'], original)
  assert.notEqual(compacted, original)
  assert.equal(compacted.stdout.text, 'ddddddd subject https://u:secret@example.com/x')
  assert.equal(typeof compacted.compactSpillPath, 'string')
  try {
    const spill = readFileSync(compacted.compactSpillPath, 'utf8')
    assert.match(spill, /commit ddddd/)
    assert.match(spill, /https:\/\/\*\*\*@example\.com\/x/)
    assert.doesNotMatch(spill, /u:secret/)
  } finally {
    rmSync(compacted.compactSpillPath, { force: true })
  }
  const rendered = renderGitResult(compacted)
  assert.match(rendered, /\[output compacted: stdout \(full output: /)
})

test('compactResultForCommand honours global options before the subcommand', () => {
  const raw = verboseLog(11)
  const result = { stdout: { text: raw }, stderr: { text: '' }, exitCode: 0 }
  const compacted = compactResultForCommand(['-c', 'color.ui=false', 'log', '-5'], result)
  assert.notEqual(compacted, result)
  assert.match(compacted.stdout.text, /1 commit omitted/)
  rmSync(compacted.compactSpillPath, { force: true })
  const untouched = compactResultForCommand(['-c', 'color.ui=false', 'push'], result)
  assert.equal(untouched, result)
})

test('compactResultForCommand skips compaction when stdout was truncated by the host', () => {
  const raw = verboseLog(12)
  const result = {
    stdout: { text: raw, truncated: true, spillPath: 'C:\\host\\full.txt' },
    stderr: { text: '' },
    exitCode: 0,
  }
  assert.equal(compactResultForCommand(['log', '-5'], result), result)
  const rendered = renderGitResult(result)
  assert.match(rendered, /\[output truncated: stdout \(full output: C:\\host\\full\.txt\)\]/)
  assert.doesNotMatch(rendered, /output compacted/)
})

test('compactResultForCommand falls back to raw output when spill writing fails', () => {
  const result = { stdout: { text: verboseLog(1) }, stderr: { text: '' }, exitCode: 0 }
  const compacted = compactResultForCommand(['log', '-5'], result, {
    writeSpill: () => { throw new Error('disk full') },
  })
  assert.equal(compacted, result)
})

test('writeCompactSpill uses a private per-file temp path', () => {
  const spillPath = writeCompactSpill('raw output https://u:secret@example.com/x')
  try {
    assert.match(spillPath, /dsh-git-compact-[0-9a-f-]{36}\.txt$/)
    assert.equal(readFileSync(spillPath, 'utf8'), 'raw output https://***@example.com/x')
  } finally {
    rmSync(spillPath, { force: true })
  }
})

test('resolveCompactSpillPolicy applies defaults, clamps, and ignores invalid values', () => {
  const defaults = {
    retentionHours: 192,
    retentionMs: 192 * 3600_000,
    maxBytes: 4 * 1024 * 1024,
    totalBytes: 64 * 1024 * 1024,
  }
  assert.deepEqual(resolveCompactSpillPolicy(), defaults)
  assert.deepEqual(resolveCompactSpillPolicy({}), defaults)
  assert.deepEqual(
    resolveCompactSpillPolicy({
      compactSpillRetentionHours: '24',
      compactSpillMaxBytes: 1024 * 1024,
      compactSpillTotalBytes: 8 * 1024 * 1024,
    }),
    { retentionHours: 24, retentionMs: 24 * 3600_000, maxBytes: 1024 * 1024, totalBytes: 8 * 1024 * 1024 },
  )
  assert.deepEqual(
    resolveCompactSpillPolicy({
      compactSpillRetentionHours: 0,
      compactSpillMaxBytes: 999 * 1024 * 1024,
      compactSpillTotalBytes: 100,
    }),
    { retentionHours: 1, retentionMs: 3600_000, maxBytes: 4 * 1024 * 1024, totalBytes: 4 * 1024 * 1024 },
  )
  assert.deepEqual(
    resolveCompactSpillPolicy({
      compactSpillRetentionHours: 'nope',
      compactSpillMaxBytes: 'nope',
      compactSpillTotalBytes: 'nope',
    }),
    defaults,
  )
  assert.deepEqual(
    resolveCompactSpillPolicy({
      compactSpillRetentionHours: true,
      compactSpillMaxBytes: false,
      compactSpillTotalBytes: true,
    }),
    defaults,
  )
})

test('pruneCompactSpills removes expired spills, then evicts the oldest files for the total cap', () => {
  const hour = 3600_000
  const now = Date.now()
  const ageDir = mkdtempSync(join(tmpdir(), 'git-compact-age-'))
  const capDir = mkdtempSync(join(tmpdir(), 'git-compact-cap-'))
  try {
    const writeAged = (dir, name, bytes, ageMs) => {
      const file = join(dir, name)
      writeFileSync(file, 'x'.repeat(bytes))
      utimesSync(file, new Date(now - ageMs), new Date(now - ageMs))
      return file
    }
    const expired = writeAged(ageDir, 'dsh-git-compact-expired.txt', 10, 193 * hour)
    const boundary = writeAged(ageDir, 'dsh-git-compact-boundary.txt', 10, 191 * hour)
    const fresh = writeAged(ageDir, 'dsh-git-compact-fresh.txt', 10, 1 * hour)
    writeFileSync(join(ageDir, 'other.txt'), 'not a spill')
    assert.deepEqual(
      pruneCompactSpills({ policy: resolveCompactSpillPolicy(), dir: ageDir, now, incomingBytes: 0 }),
      { removedExpired: 1, removedForCapacity: 0 },
    )
    assert.equal(existsSync(expired), false)
    assert.equal(existsSync(boundary), true)
    assert.equal(existsSync(fresh), true)
    assert.equal(existsSync(join(ageDir, 'other.txt')), true)

    const oldest = writeAged(capDir, 'dsh-git-compact-oldest.txt', 10, 3 * hour)
    const middle = writeAged(capDir, 'dsh-git-compact-middle.txt', 10, 2 * hour)
    const newest = writeAged(capDir, 'dsh-git-compact-newest.txt', 10, 1 * hour)
    assert.deepEqual(
      pruneCompactSpills({
        policy: { retentionMs: 192 * hour, maxBytes: 10, totalBytes: 25 },
        dir: capDir,
        now,
        incomingBytes: 5,
      }),
      { removedExpired: 0, removedForCapacity: 1 },
    )
    assert.equal(existsSync(oldest), false)
    assert.equal(existsSync(middle), true)
    assert.equal(existsSync(newest), true)
  } finally {
    rmSync(ageDir, { recursive: true, force: true })
    rmSync(capDir, { recursive: true, force: true })
  }
})

test('writeCompactSpill honours the spill policy directory and prunes expired files', () => {
  const dir = mkdtempSync(join(tmpdir(), 'git-compact-write-'))
  try {
    const now = Date.now()
    const expired = join(dir, 'dsh-git-compact-expired.txt')
    writeFileSync(expired, 'old')
    utimesSync(expired, new Date(now - 193 * 3600_000), new Date(now - 193 * 3600_000))
    const spillPath = writeCompactSpill('raw output https://u:secret@example.com/x', {
      dir,
      now,
      forcePrune: true,
      policy: resolveCompactSpillPolicy(),
    })
    try {
      assert.ok(spillPath.startsWith(dir))
      assert.equal(existsSync(expired), false)
      assert.equal(readFileSync(spillPath, 'utf8'), 'raw output https://***@example.com/x')
    } finally {
      rmSync(spillPath, { force: true })
    }
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('writeCompactSpill enforces the total cap on every write while expired cleanup stays hourly', () => {
  const hour = 3600_000
  const now = Date.now()
  const throttleDir = mkdtempSync(join(tmpdir(), 'git-compact-throttle-'))
  const capDir = mkdtempSync(join(tmpdir(), 'git-compact-capwrite-'))
  try {
    const throttlePolicy = { retentionMs: 192 * hour, maxBytes: 100, totalBytes: 1000 }
    const expired = join(throttleDir, 'dsh-git-compact-expired.txt')
    writeFileSync(expired, 'old')
    utimesSync(expired, new Date(now - 193 * hour), new Date(now - 193 * hour))
    writeCompactSpill('a'.repeat(100), {
      dir: throttleDir, now, policy: throttlePolicy, forcePrune: true,
    })
    assert.equal(existsSync(expired), false)
    const laterExpired = join(throttleDir, 'dsh-git-compact-expired-later.txt')
    writeFileSync(laterExpired, 'old')
    utimesSync(laterExpired, new Date(now - 193 * hour), new Date(now - 193 * hour))
    const throttled = writeCompactSpill('b'.repeat(100), {
      dir: throttleDir, now: now + 1000, policy: throttlePolicy,
    })
    assert.equal(existsSync(laterExpired), true)
    assert.equal(existsSync(throttled), true)

    const capPolicy = { retentionMs: 192 * hour, maxBytes: 100, totalBytes: 150 }
    const first = writeCompactSpill('c'.repeat(100), {
      dir: capDir, now, policy: capPolicy, forcePrune: true,
    })
    const second = writeCompactSpill('d'.repeat(100), {
      dir: capDir, now: now + 1000, policy: capPolicy,
    })
    assert.equal(existsSync(first), false)
    assert.equal(existsSync(second), true)
  } finally {
    rmSync(throttleDir, { recursive: true, force: true })
    rmSync(capDir, { recursive: true, force: true })
  }
})

test('renderDirectBatchResult keeps the compaction marker for directly executed queries', () => {
  const dir = mkdtempSync(join(tmpdir(), 'git-compact-direct-'))
  try {
    const results = [{
      exitCode: 0,
      stdout: { text: verboseLog(1) },
      stderr: { text: '' },
    }]
    const text = renderDirectBatchResult(results, [['log', '-5']], {
      platform: 'win32', kind: 'batch', compact: true, spillDir: dir,
    })
    assert.match(text, /\[1\/1\] git log -5 \(exit 0\)/)
    assert.match(text, /\[output compacted: stdout \(full output: /)
    assert.doesNotMatch(text, /Author: Tester/)
    const spillPath = spillPathOf(text)
    assert.ok(spillPath)
    assert.match(readFileSync(spillPath, 'utf8'), /Author: Tester/)
    rmSync(spillPath, { force: true })
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('compactResultForCommand skips compaction when the original exceeds the single-file cap', () => {
  const raw = verboseLog(12)
  const result = { stdout: { text: raw }, stderr: { text: '' }, exitCode: 0 }
  let writes = 0
  const compacted = compactResultForCommand(['log', '-5'], result, {
    spillPolicy: { ...resolveCompactSpillPolicy(), maxBytes: 100 },
    writeSpill: () => { writes += 1; return 'unused' },
  })
  assert.equal(compacted, result)
  assert.equal(writes, 0)
})

test('parseBatchResult threads the spill policy and directory into compaction', () => {
  const dir = mkdtempSync(join(tmpdir(), 'git-compact-batch-'))
  const nonce = 'N'
  try {
    const stdout = {
      text: [
        `${nonce}_S_0_O`,
        ...verboseLog(1).split('\n').map((line) => `${nonce}_O_0_${line}`),
        `${nonce}_X_0_0`,
      ].join('\n'),
    }
    const result = { stdout, stderr: { text: `${nonce}_S_0_E` }, exitCode: 0 }
    const compacted = parseBatchResult(result, [['log', '-5']], nonce, {
      platform: 'win32', compact: true, spillDir: dir,
    })
    const spillPath = spillPathOf(compacted)
    assert.ok(spillPath)
    assert.ok(spillPath.startsWith(dir))
    assert.match(readFileSync(spillPath, 'utf8'), /Author: Tester/)
    rmSync(spillPath, { force: true })
    const skipped = parseBatchResult(result, [['log', '-5']], nonce, {
      platform: 'win32',
      compact: true,
      spillDir: dir,
      spillPolicy: { ...resolveCompactSpillPolicy(), maxBytes: 10 },
    })
    assert.match(skipped, /Author: Tester/)
    assert.doesNotMatch(skipped, /output compacted/)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('parseBatchResult compacts per-query output only when asked', () => {
  const nonce = 'N'
  const logLines = verboseLog(1).split('\n')
  const stdout = {
    text: [
      `${nonce}_S_0_O`,
      ...logLines.map((line) => `${nonce}_O_0_${line}`),
      `${nonce}_X_0_0`,
    ].join('\n'),
  }
  const result = { stdout, stderr: { text: `${nonce}_S_0_E` }, exitCode: 0 }
  const rawText = parseBatchResult(result, [['log', '-5']], nonce, { platform: 'win32' })
  assert.match(rawText, /Author: Tester/)
  const compacted = parseBatchResult(result, [['log', '-5']], nonce, { platform: 'win32', compact: true })
  assert.match(compacted, /\[1\/1\] git log -5 \(exit 0\)/)
  assert.match(compacted, /aaaaaa1 subject 1/)
  assert.doesNotMatch(compacted, /Author: Tester/)
  const spillPath = spillPathOf(compacted)
  assert.ok(spillPath)
  assert.match(readFileSync(spillPath, 'utf8'), /Author: Tester/)
  rmSync(spillPath, { force: true })
})

test('parseBatchResult skips compaction for host-truncated batch output', () => {
  const nonce = 'N'
  const logLines = verboseLog(1).split('\n')
  const result = {
    stdout: {
      text: [
        `${nonce}_S_0_O`,
        ...logLines.map((line) => `${nonce}_O_0_${line}`),
        `${nonce}_X_0_0`,
      ].join('\n'),
      truncated: true,
      spillPath: 'C:\\host\\batch.txt',
    },
    stderr: { text: `${nonce}_S_0_E` },
    exitCode: 0,
  }
  const text = parseBatchResult(result, [['log', '-5']], nonce, { platform: 'win32', compact: true })
  assert.match(text, /Author: Tester/)
  assert.doesNotMatch(text, /output compacted/)
  assert.match(text, /output truncated/)
})

await testAsync('apply compacts args output by default', async () => {
  const raw = verboseLog(12)
  const { tool } = fakeSandboxContext([
    { stdout: { text: raw }, stderr: { text: '' }, exitCode: 0 },
  ])
  const text = await tool.execute({ args: ['log', '-5'] }, {})
  assert.match(text, /subject 12/)
  assert.doesNotMatch(text, /Author: Tester/)
  assert.match(text, /\[output compacted: stdout \(full output: /)
  const spillPath = spillPathOf(text)
  assert.ok(spillPath)
  assert.match(readFileSync(spillPath, 'utf8'), /Author: Tester/)
  rmSync(spillPath, { force: true })
})

await testAsync('apply returns raw output when the configured single-file spill cap is exceeded', async () => {
  const raw = verboseLog(800)
  const { tool } = fakeSandboxContext([
    { stdout: { text: raw }, stderr: { text: '' }, exitCode: 0 },
  ], 'workspace-write', { compactSpillMaxBytes: 65536 })
  const text = await tool.execute({ args: ['log', '-5'] }, {})
  assert.match(text, /Author: Tester/)
  assert.doesNotMatch(text, /output compacted/)
})

await testAsync('apply leaves args output raw when compactOutput is false', async () => {
  const raw = verboseLog(1)
  const { tool } = fakeSandboxContext([
    { stdout: { text: raw }, stderr: { text: '' }, exitCode: 0 },
  ], 'workspace-write', { compactOutput: false })
  const text = await tool.execute({ args: ['log', '-5'] }, {})
  assert.match(text, /Author: Tester/)
  assert.doesNotMatch(text, /output compacted/)
})

await testAsync('apply compact false overrides the default-on compaction', async () => {
  const raw = verboseLog(1)
  const { tool } = fakeSandboxContext([
    { stdout: { text: raw }, stderr: { text: '' }, exitCode: 0 },
  ])
  const text = await tool.execute({ args: ['log', '-5'], compact: false }, {})
  assert.match(text, /Author: Tester/)
  assert.doesNotMatch(text, /output compacted/)
})

await testAsync('apply compact true overrides profile compactOutput false', async () => {
  const raw = verboseLog(1)
  const { tool } = fakeSandboxContext([
    { stdout: { text: raw }, stderr: { text: '' }, exitCode: 0 },
  ], 'workspace-write', { compactOutput: false })
  const text = await tool.execute({ args: ['log', '-5'], compact: true }, {})
  assert.match(text, /aaaaaa1 subject 1/)
  assert.doesNotMatch(text, /Author: Tester/)
  const spillPath = spillPathOf(text)
  assert.ok(spillPath)
  assert.match(readFileSync(spillPath, 'utf8'), /Author: Tester/)
  rmSync(spillPath, { force: true })
})

await testAsync('apply passes compact through to queries and lets a call override the default', async () => {
  const raw = verboseLog(1)
  let tool
  let nonce = ''
  apply({
    get: (key) => (key === 'sandboxPolicy'
      ? { resolve: () => ({ mode: 'workspace-write', workspaceRoot: process.cwd() }) }
      : undefined),
    systemPrompt: { section() {} },
    tools: { register(value) { tool = value } },
    workingDirectory: { ensure: async () => process.cwd() },
    shell: {
      sandboxMode: 'workspace-write',
      resolve: (request) => {
        nonce = /WriteLine\('([^']+)_S_0_O'\)/.exec(request.command)?.[1] ?? ''
        return {
          ...request,
          timeoutMs: 120000,
          workdir: process.cwd(),
          stdoutMaxBytes: 64000,
          onExpiry: 'kill',
        }
      },
      execute: async () => ({
        result: async () => ({
          stdout: {
            text: [
              `${nonce}_S_0_O`,
              ...raw.split('\n').map((line) => `${nonce}_O_0_${line}`),
              `${nonce}_X_0_0`,
            ].join('\n'),
          },
          stderr: { text: `${nonce}_S_0_E` },
          exitCode: 0,
        }),
      }),
    },
  }, { workspaceProvisioning: 'off' })
  const compacted = await tool.execute({ queries: [['log', '-5']] }, {})
  assert.match(compacted, /aaaaaa1 subject 1/)
  assert.doesNotMatch(compacted, /Author: Tester/)
  const spillPath = spillPathOf(compacted)
  assert.ok(spillPath)
  rmSync(spillPath, { force: true })
  const rawText = await tool.execute({ queries: [['log', '-5']], compact: false }, {})
  assert.match(rawText, /Author: Tester/)
  assert.doesNotMatch(rawText, /output compacted/)
})

await testAsync('tool schema exposes the optional compact boolean', async () => {
  const { tool } = fakeDirectContext()
  assert.equal(tool.parameters.properties.compact.type, 'boolean')
  assert.match(tool.parameters.properties.compact.description, /compactOutput/)
  assert.match(tool.guidance.text, /compacted by default/)
})

test('routing guidance is attached to the tool and matches platform, limits, and config reality', () => {
  let sectionCalls = 0
  let tool
  apply({
    get: () => undefined,
    systemPrompt: { section() { sectionCalls += 1 } },
    tools: { register(value) { tool = value } },
  }, {})
  assert.equal(sectionCalls, 0)
  assert.equal(tool.guidance.section, 'tool:git')
  assert.equal(tool.guidance.order, 'TOOL_PWSH')
  const guidance = tool.guidance.text
  assert.match(guidance, /Use the `git` tool instead of a shell for Git commands/)
  assert.match(tool.description, /instead of pwsh or bash for Git/)
  assert.ok(tool.description.includes('Pass exactly one of `args`'))
  assert.ok(tool.description.includes('up to 8 independent read-only commands'))
  assert.ok(tool.description.includes('up to 8 dependent local writes'))
  assert.ok(guidance.includes('prefer one `queries` call for several independent read-only checks'))
  assert.ok(guidance.includes('one `chain` call for dependent local writes'))
  assert.ok(guidance.includes('A clean-worktree release fits in one chain'))
  assert.ok(guidance.includes('never prepend `-c http.proxy=...`'))
  assert.ok(guidance.includes('check remote refs read-only before retrying a destructive push'))
  assert.match(guidance, /compacted by default/)
  assert.doesNotMatch(guidance, /stash-list|reflog-show|combine all/)
  assert.doesNotMatch(guidance, /pull\/push\/ls-remote/)
  if (process.platform === 'win32') {
    assert.match(guidance, /A push retries once on a transient network failure/)
    assert.match(guidance, /unless destructive/)
  } else {
    assert.ok(guidance.includes('`queries` and `chain` are unavailable'))
  }
})

test('git tool schema and guidance stay within the context budget', () => {
  let tool
  apply({
    get: () => undefined,
    systemPrompt: { section() {} },
    tools: { register(value) { tool = value } },
  }, {})
  const schema = JSON.stringify({ name: tool.name, description: tool.description, parameters: tool.parameters })
  const schemaTokens = Math.ceil(schema.length / 4) + 4
  const guidanceTokens = Math.ceil(tool.guidance.text.length / 4)
  const budget = process.platform === 'win32' ? 1250 : 1150
  assert.ok(
    schemaTokens + guidanceTokens <= budget,
    `git tool prompt uses ${schemaTokens + guidanceTokens} tokens, over the ${budget}-token budget`,
  )
})

// --- L. chain with an optional trailing push --------------------------------

test('isAllowedChainPushCommand accepts only a push with safe options', () => {
  assert.equal(isAllowedChainPushCommand(['push']), true)
  assert.equal(isAllowedChainPushCommand(['push', 'origin', 'main']), true)
  assert.equal(isAllowedChainPushCommand(['push', '-u', 'origin', 'HEAD:main']), true)
  for (const link of [
    [], ['fetch'], ['push', '--output=x'], ['push', '-c', 'x=y'],
    ['push', 'a\0b'], ['push', '--git-dir=C:\\other'],
    ['push', '--receive-pack=git-shell', 'origin'],
    ['push', '--exec', 'git-shell', 'origin'],
    ['push', '--repo=..\\outside', 'origin'],
    ['push', 'file:///C:/outside/repo.git', 'main'],
  ]) {
    assert.equal(isAllowedChainPushCommand(link), false, link.join(' '))
  }
})

if (process.platform === 'win32') {
  test('isAllowedChainPushCommand fences Windows path targets without rejecting push options', () => {
    const w = 'C:\\work'
    assert.equal(isAllowedChainPushCommand(['push', '.\\local.git', 'HEAD:main'], w, w), true)
    assert.equal(isAllowedChainPushCommand(['push', '-o', '/deep/path', 'origin', 'main'], w, w), true)
    assert.equal(isAllowedChainPushCommand(['push', '-o', '..\\..\\x', 'origin', 'main'], w, w), true)
    assert.equal(isAllowedChainPushCommand(['push', 'origin', 'file:main'], w, w), true)
    for (const link of [
      ['push', '--receive-pack=git-shell', 'origin'],
      ['push', '--exec', 'git-shell', 'origin'],
      ['push', '--repo=..\\outside', 'origin'],
      ['push', '--repo', 'C:\\outside', 'origin'],
      ['push', 'file:///C:/outside/repo.git', 'main'],
      ['push', 'C:\\outside\\repo', 'HEAD:main'],
      ['push', 'C:..\\outside\\repo', 'HEAD:main'],
      ['push', '..\\outside\\repo', 'HEAD:main'],
    ]) {
      assert.equal(isAllowedChainPushCommand(link, w, w), false, link.join(' '))
    }
  })

  test('validateArgs allows one trailing push and rejects misplaced push links', () => {
    validateArgs({ chain: [['add', 'a.txt'], ['push']] })
    validateArgs({ chain: [['commit', '-m', 'x'], ['push', 'origin', 'main']] })
    assert.throws(() => validateArgs({ chain: [['push']] }), /only a final push/)
    assert.throws(() => validateArgs({ chain: [['push'], ['add', 'x']] }), /only a final push/)
    assert.throws(
      () => validateArgs({ chain: [['add', 'x'], ['push'], ['commit', '-m', 'x']] }),
      /only a final push/,
    )
    assert.throws(
      () => validateArgs({ chain: [['add', 'x'], ['push', '--output=x']] }),
      /chain push command is not allowed/,
    )
  })

  test('validateArgs accepts pushProxy only for chains ending in a trailing push', () => {
    validateArgs({ chain: [['commit', '-m', 'x'], ['push', 'origin', 'main']], pushProxy: 'http://127.0.0.1:7897' })
    assert.throws(
      () => validateArgs({ args: ['push'], pushProxy: 'http://127.0.0.1:7897' }),
      /pushProxy is only allowed with a chain/,
    )
    assert.throws(
      () => validateArgs({ queries: [['status']], pushProxy: 'http://127.0.0.1:7897' }),
      /pushProxy is only allowed with a chain/,
    )
    assert.throws(
      () => validateArgs({ chain: [['commit', '-m', 'x']], pushProxy: 'http://127.0.0.1:7897' }),
      /pushProxy requires a chain ending in a trailing push/,
    )
    assert.throws(
      () => validateArgs({ chain: [['commit', '-m', 'x'], ['push']], pushProxy: '' }),
      /pushProxy must be a non-empty single-line string/,
    )
    assert.throws(
      () => validateArgs({ chain: [['commit', '-m', 'x'], ['push']], pushProxy: 'http://p\nx' }),
      /pushProxy must be a non-empty single-line string/,
    )
  })

  function chainLocalResult(command, codes) {
    const nonce = /WriteLine\('([^']+)_S_0_O'\)/.exec(command)?.[1] ?? ''
    const out = []
    const err = []
    codes.forEach((code, index) => {
      out.push(`${nonce}_S_${index}_O`, `${nonce}_O_${index}_local ${index}`, `${nonce}_X_${index}_${code}`)
      err.push(`${nonce}_S_${index}_E`)
    })
    return {
      stdout: { text: out.join('\n') },
      stderr: { text: err.join('\n') },
      exitCode: codes.at(-1),
    }
  }

  function fakeChainPushContext(options = {}) {
    const mode = options.mode ?? 'workspace-write'
    const localCodes = options.localCodes ?? [0]
    const pushResults = options.pushResults ?? [options.pushResult ?? {
      stdout: { text: 'To https://example.com/o/r.git\n   abc..def  main -> main\n' },
      stderr: { text: '' },
      exitCode: 0,
    }]
    const localResultFactory = options.localResultFactory
    const state = { executions: 0, commands: [], requests: [], tool: undefined }
    apply({
      get: (key) => (key === 'sandboxPolicy'
        ? { resolve: () => ({ mode, workspaceRoot: process.cwd() }) }
        : undefined),
      systemPrompt: { section() {} },
      tools: { register(tool) { state.tool = tool } },
      workingDirectory: { ensure: async () => process.cwd() },
      shell: {
        sandboxMode: mode === 'danger-full-access' ? undefined : mode,
        resolve: (request) => {
          state.commands.push(request.command)
          state.requests.push(request)
          return {
            ...request,
            timeoutMs: request.timeoutMs ?? 120000,
            workdir: request.workdir ?? process.cwd(),
            stdoutMaxBytes: request.stdoutMaxBytes ?? 64000,
            onExpiry: 'kill',
          }
        },
        execute: async (spec) => ({
          result: async () => {
            state.executions += 1
            if (state.executions === 1) {
              return localResultFactory
                ? localResultFactory(spec.command)
                : chainLocalResult(spec.command, localCodes)
            }
            if (options.pushThrows) throw new Error('spawn failed')
            const pushIndex = Math.max(0, state.executions - 2)
            const next = pushResults[Math.min(pushIndex, pushResults.length - 1)]
            if (next instanceof Error) throw next
            return next
          },
        }),
      },
    }, { workspaceProvisioning: 'off', ...options.config })
    return { tool: state.tool, state }
  }

  await testAsync('apply runs a chain local links then a separate credentialed push', async () => {
    const { tool, state } = fakeChainPushContext({ localCodes: [0, 0] })
    const text = await tool.execute({
      chain: [['add', 'README.md'], ['commit', '-m', 'msg'], ['push', 'origin', 'main']],
    }, {})
    assert.equal(state.executions, 2)
    assert.equal(state.commands.length, 2)
    assert.match(state.commands[0], /'add' 'README\.md'/)
    assert.match(state.commands[0], /'commit' '-m' 'msg'/)
    assert.doesNotMatch(state.commands[0], /'push'/)
    assert.match(state.commands[1], /'push' 'origin' 'main'/)
    assert.match(text, /\[1\/3\] git add README\.md \(exit 0\)/)
    assert.match(text, /\[2\/3\] git commit -m msg \(exit 0\)/)
    assert.match(text, /\[3\/3\] git push origin main \(exit 0\)/)
    assert.match(text, /\[chain: 3 commands, 0 failed\]/)
    assert.doesNotMatch(text, /not run/)
    // The local chain shell never receives a credential header.
    assert.equal(state.requests[0].env.GIT_CONFIG_COUNT, '2')
    assert.equal(
      Object.values(state.requests[0].env).some((value) => String(value).includes('Authorization')),
      false,
    )
  })

  await testAsync('apply does not run a trailing push when a local link fails', async () => {
    const { tool, state } = fakeChainPushContext({ localCodes: [0, 1] })
    const text = await tool.execute({
      chain: [['add', 'README.md'], ['commit', '-m', 'msg'], ['push']],
    }, {})
    assert.equal(state.executions, 1)
    assert.equal(state.commands.length, 1)
    assert.doesNotMatch(state.commands[0], /'push'/)
    assert.match(text, /\[2\/3\] git commit -m msg \(exit 1\)/)
    assert.match(text, /\[3\/3\] git push\n\[not run: an earlier command failed; fail-fast stopped the chain, so this command was not run\]/)
    assert.match(text, /\[chain: 3 commands, 1 failed, 1 not run\]/)
    assert.match(text, /commands before the failure already took effect/)
  })

  await testAsync('apply reports a failed trailing push inside the chain result', async () => {
    const { tool, state } = fakeChainPushContext({
      localCodes: [0],
      pushResult: {
        stdout: { text: '' },
        stderr: { text: 'fatal: failed to push some refs\n' },
        exitCode: 128,
      },
    })
    const text = await tool.execute({
      chain: [['commit', '-m', 'msg'], ['push']],
    }, {})
    assert.equal(state.executions, 2)
    assert.match(text, /\[2\/2\] git push \(exit 128\)/)
    assert.match(text, /failed to push some refs/)
    assert.match(text, /\[chain: 2 commands, 1 failed\]/)
    assert.match(text, /the trailing push failed; local steps above already took effect, remote state is unconfirmed/)
    assert.match(text, /Check the remote refs read-only \(for example \["ls-remote","origin"\]\)/)
    assert.doesNotMatch(text, /Inspect the index and worktree/)
  })

  await testAsync('apply retries a chain trailing push timeout once and keeps failing', async () => {
    const timedOut = () => ({
      stdout: { text: '' },
      stderr: { text: '' },
      exitCode: null,
      timedOut: true,
      timeoutMs: 30000,
    })
    const { tool, state } = fakeChainPushContext({
      localCodes: [0],
      config: { fallbackProxy: 'http://proxy.example:8080' },
      pushResults: [timedOut(), timedOut()],
    })
    const text = await tool.execute({
      chain: [['commit', '-m', 'msg'], ['push', 'origin', 'main']],
    }, {})
    assert.equal(state.executions, 3)
    assert.ok(
      state.commands[2].includes("'-c' 'http.proxy=http://proxy.example:8080' 'push' 'origin' 'main'"),
      state.commands[2],
    )
    assert.match(text, /\[2\/2\] git push origin main/)
    assert.match(text, /timed out after 30000ms/)
    assert.match(text, /network connection failed/)
    assert.match(text, /usable proxy was detected at http:\/\/proxy\.example:8080/)
    assert.match(text, /\[push-retry: transient network failure on the first attempt; retried once via the configured fallback proxy, still failing\.\]/)
    assert.doesNotMatch(text, /and succeeded/)
    assert.match(text, /\[chain: 2 commands, 1 failed\]/)
    assert.match(text, /the trailing push timed out; local steps above already took effect, remote state is unconfirmed/)
    assert.match(text, /Check the remote refs read-only \(for example \["ls-remote","origin"\]\)/)
    assert.doesNotMatch(text, /Inspect the index and worktree/)
  })

  await testAsync('apply retries a chain trailing push once through the configured proxy and succeeds', async () => {
    const { tool, state } = fakeChainPushContext({
      localCodes: [0, 0],
      config: { fallbackProxy: 'http://proxy.example:8080' },
      pushResults: [
        { stdout: { text: '' }, stderr: { text: 'fatal: Could not connect to server\n' }, exitCode: 128 },
        {
          stdout: { text: 'To https://example.com/o/r.git\n   abc..def  main -> main\n' },
          stderr: { text: '' },
          exitCode: 0,
        },
      ],
    })
    const text = await tool.execute({
      chain: [['add', 'README.md'], ['commit', '-m', 'msg'], ['push', 'origin', 'main']],
    }, {})
    assert.equal(state.executions, 3)
    assert.equal(state.commands.length, 3)
    assert.match(state.commands[0], /'add' 'README\.md'/)
    assert.doesNotMatch(state.commands[2], /'add'|'commit'/)
    assert.ok(
      state.commands[2].includes("'-c' 'http.proxy=http://proxy.example:8080' 'push' 'origin' 'main'"),
      state.commands[2],
    )
    assert.match(text, /\[3\/3\] git push origin main \(exit 0\)/)
    assert.match(text, /\[push-retry: transient network failure on the first attempt; retried once via the configured fallback proxy and succeeded\.\]/)
    assert.match(text, /\[push-attempt 1\] fatal: Could not connect to server/)
    assert.match(text, /\[push-attempt 2: retried via the configured fallback proxy\]/)
    assert.ok(text.indexOf('[push-attempt 1]') < text.indexOf('[push-attempt 2:'))
    assert.match(text, /\[chain: 3 commands, 0 failed\]/)
    assert.doesNotMatch(text, /the trailing push failed/)
    assert.doesNotMatch(text, /Check the remote refs read-only/)
  })

  await testAsync('apply retries a chain trailing push with a one-sided tag refspec through the configured proxy', async () => {
    const { tool, state } = fakeChainPushContext({
      localCodes: [0],
      config: { fallbackProxy: 'http://proxy.example:8080' },
      pushResults: [
        { stdout: { text: '' }, stderr: { text: 'fatal: Could not connect to server\n' }, exitCode: 128 },
        {
          stdout: { text: 'To https://example.com/o/r.git\n   abc..def  main -> main\n' },
          stderr: { text: '' },
          exitCode: 0,
        },
      ],
    })
    const text = await tool.execute({
      chain: [['commit', '-m', 'msg'], ['push', 'origin', 'main', 'refs/tags/dsh-model-favorites-v2.4.17']],
    }, {})
    assert.equal(state.executions, 3)
    assert.ok(
      state.commands[2].includes("'-c' 'http.proxy=http://proxy.example:8080' 'push' 'origin' 'main' 'refs/tags/dsh-model-favorites-v2.4.17'"),
      state.commands[2],
    )
    assert.match(text, /\[push-attempt 1\] fatal: Could not connect to server/)
    assert.match(text, /\[push-attempt 2: retried via the configured fallback proxy\]/)
    assert.match(text, /\[push-retry: transient network failure on the first attempt; retried once via the configured fallback proxy and succeeded\.\]/)
  })

  await testAsync('apply does not retry a chain trailing push without a usable proxy', async () => {
    const { tool, state } = fakeChainPushContext({
      localCodes: [0],
      config: { systemProxy: false },
      pushResult: {
        stdout: { text: '' },
        stderr: { text: 'fatal: Could not connect to server\n' },
        exitCode: 128,
      },
    })
    const text = await tool.execute({
      chain: [['commit', '-m', 'msg'], ['push', 'origin', 'main']],
    }, {})
    assert.equal(state.executions, 2)
    assert.match(text, /Could not connect to server/)
    assert.match(text, /push was not retried automatically because no usable proxy was available/)
    assert.match(text, /the trailing push failed; local steps above already took effect, remote state is unconfirmed/)
    assert.doesNotMatch(text, /\[push-retry:/)
  })

  await testAsync('apply does not retry a destructive chain trailing push', async () => {
    const saved = process.env.HTTPS_PROXY
    process.env.HTTPS_PROXY = 'http://probe.example:9999'
    try {
      const { tool, state } = fakeChainPushContext({
        localCodes: [0],
        config: { fallbackProxy: 'http://proxy.example:8080' },
        pushResult: {
          stdout: { text: '' },
          stderr: { text: 'fatal: Could not connect to server\n' },
          exitCode: 128,
        },
      })
      const text = await tool.execute({
        chain: [['commit', '-m', 'msg'], ['push', '--force', 'origin', 'main']],
      }, {})
      assert.equal(state.executions, 2)
      assert.match(text, /\[2\/2\] git push --force origin main \(exit 128\)/)
      assert.match(text, /\[push-retry-skipped: destructive push \(--force\); not retried automatically\. Check the remote refs read-only before retrying\.\]/)
      assert.doesNotMatch(text, /\[push-retry:/)
      assert.doesNotMatch(text, /push was not retried automatically because no usable proxy was available/)
      assert.doesNotMatch(text, /proxy\.example:8080|probe\.example:9999/)
      assert.match(text, /the trailing push failed; local steps above already took effect, remote state is unconfirmed/)
      assert.match(text, /\[chain: 2 commands, 1 failed\]/)
    } finally {
      if (saved === undefined) delete process.env.HTTPS_PROXY
      else process.env.HTTPS_PROXY = saved
    }
  })

  await testAsync('apply uses pushProxy only for the chain trailing push and keeps it out of the label', async () => {
    const { tool, state } = fakeChainPushContext({ localCodes: [0] })
    const text = await tool.execute({
      chain: [['commit', '-m', 'msg'], ['push', 'origin', 'main']],
      pushProxy: 'http://127.0.0.1:7897',
    }, {})
    assert.equal(state.executions, 2)
    assert.ok(
      state.commands[1].includes("'-c' 'http.proxy=http://127.0.0.1:7897' 'push' 'origin' 'main'"),
      state.commands[1],
    )
    assert.doesNotMatch(state.commands[0], /http\.proxy=/)
    assert.match(text, /\[2\/2\] git push origin main \(exit 0\)/)
    assert.doesNotMatch(text, /127\.0\.0\.1:7897/)
    assert.match(text, /\[chain: 2 commands, 0 failed\]/)
  })

  await testAsync('apply retries a chain pushProxy push once and never duplicates the prefix', async () => {
    const { tool, state } = fakeChainPushContext({
      localCodes: [0],
      pushResults: [
        { stdout: { text: '' }, stderr: { text: 'fatal: Could not connect to server\n' }, exitCode: 128 },
        {
          stdout: { text: 'To https://example.com/o/r.git\n   abc..def  main -> main\n' },
          stderr: { text: '' },
          exitCode: 0,
        },
        { stdout: { text: 'unused' }, stderr: { text: '' }, exitCode: 0 },
      ],
    })
    const text = await tool.execute({
      chain: [['commit', '-m', 'msg'], ['push', 'origin', 'main']],
      pushProxy: 'http://127.0.0.1:7897',
    }, {})
    assert.equal(state.executions, 3)
    assert.equal((state.commands[2].match(/http\.proxy=/g) ?? []).length, 1)
    assert.ok(
      state.commands[2].includes("'-c' 'http.proxy=http://127.0.0.1:7897' 'push' 'origin' 'main'"),
      state.commands[2],
    )
    assert.match(text, /\[push-retry: transient network failure on the first attempt; retried once via the explicitly supplied proxy and succeeded\.\]/)
    assert.match(text, /\[chain: 2 commands, 0 failed\]/)
    assert.doesNotMatch(text, /127\.0\.0\.1:7897/)
  })

  await testAsync('apply keeps the first chain push error when the retry cannot start', async () => {
    const { tool, state } = fakeChainPushContext({
      localCodes: [0],
      config: { fallbackProxy: 'http://proxy.example:8080' },
      pushResults: [
        { stdout: { text: '' }, stderr: { text: 'fatal: Could not connect to server\n' }, exitCode: 128 },
        new Error('spawn failed'),
      ],
    })
    const text = await tool.execute({
      chain: [['commit', '-m', 'msg'], ['push', 'origin', 'main']],
    }, {})
    assert.equal(state.executions, 3)
    assert.match(text, /Could not connect to server/)
    assert.match(text, /the retry could not start \(git: spawn failed\); the output shown is from the first attempt\.\]/)
    assert.match(text, /\[chain: 2 commands, 1 failed\]/)
    assert.match(text, /the trailing push failed; local steps above already took effect, remote state is unconfirmed/)
  })

  await testAsync('apply shows no network hint when a local chain times out', async () => {
    const { tool, state } = fakeChainPushContext({
      config: { fallbackProxy: 'http://proxy.example:8080' },
      localResultFactory: (command) => {
        const nonce = /WriteLine\('([^']+)_S_0_O'\)/.exec(command)?.[1] ?? ''
        return {
          stdout: { text: `${nonce}_S_0_O\n${nonce}_O_0_partial\n${nonce}_X_0_0` },
          stderr: { text: `${nonce}_S_0_E` },
          exitCode: null,
          timedOut: true,
          timeoutMs: 30000,
        }
      },
    })
    const text = await tool.execute({
      chain: [['add', 'README.md'], ['commit', '-m', 'msg'], ['push']],
    }, {})
    assert.equal(state.executions, 1)
    assert.match(text, /timed out after 30000ms/)
    assert.doesNotMatch(text, /network connection failed|http\.proxy=/)
  })

  await testAsync('apply reports a partial push success on a chain trailing push', async () => {
    const { tool } = fakeChainPushContext({
      localCodes: [0],
      pushResult: {
        stdout: { text: '' },
        stderr: { text: 'error: update_ref failed for ref refs/remotes/origin/main: cannot lock ref\n' },
        exitCode: 0,
      },
    })
    const text = await tool.execute({
      chain: [['commit', '-m', 'msg'], ['push']],
    }, {})
    assert.match(text, /\[chain: 2 commands, 0 failed\]/)
    assert.match(text, /\[partial success: the remote was updated/)
  })

  await testAsync('apply rejects a non-final push link before executing anything', async () => {
    const { tool, state } = fakeChainPushContext()
    await assert.rejects(
      () => tool.execute({ chain: [['push'], ['commit', '-m', 'x']] }, {}),
      /only a final push/,
    )
    assert.equal(state.executions, 0)
  })

  await testAsync('apply rejects a trailing push target outside the chain root', async () => {
    const { tool, state } = fakeChainPushContext()
    await assert.rejects(
      () => tool.execute({
        chain: [['add', 'README.md'], ['push', '..\\outside\\repo', 'HEAD:main']],
      }, {}),
      /invalid chain command/,
    )
    assert.equal(state.executions, 0)
  })

  await testAsync('apply keeps local chain results when the trailing push cannot start', async () => {
    const { tool } = fakeChainPushContext({ localCodes: [0], pushThrows: true })
    const text = await tool.execute({
      chain: [['add', 'README.md'], ['push']],
    }, {})
    assert.match(text, /\[1\/2\] git add README\.md \(exit 0\)/)
    assert.match(text, /\[2\/2\] git push\n\[push failed to run: git: spawn failed\]/)
    assert.match(text, /\[chain: 2 commands, 1 failed\]/)
    assert.match(text, /the trailing push did not start, so the remote is unchanged; local steps above already took effect/)
    assert.doesNotMatch(text, /Inspect the index and worktree/)
  })

  await testAsync('apply marks a trailing push not run when the local chain desyncs', async () => {
    const { tool, state } = fakeChainPushContext({
      localCodes: [0],
      localResultFactory: (command) => {
        const nonce = /WriteLine\('([^']+)_S_0_O'\)/.exec(command)?.[1] ?? ''
        return {
          stdout: { text: `${nonce}_S_0_O\n${nonce}_O_0_ok` },
          stderr: { text: `${nonce}_S_0_E` },
          exitCode: 0,
        }
      },
    })
    const text = await tool.execute({
      chain: [['add', 'README.md'], ['push']],
    }, {})
    assert.equal(state.executions, 1)
    assert.match(text, /\[chain: parse desync\]/)
    assert.match(text, /\[2\/2\] git push\n\[not run:/)
  })

await testAsync('apply runs a chain trailing push through the direct argv path when available', async () => {
    const state = { executions: 0, commands: [], requests: [], confined: [], spawns: [], tool: undefined }
    let tool
    apply({
      get: (key) => {
        if (key === 'sandboxPolicy') {
          return { resolve: () => ({ mode: 'workspace-write', workspaceRoot: process.cwd() }) }
        }
        if (key === 'sandbox') {
          return {
            confine: async (argv, policy) => {
              state.confined.push({ argv: [...argv], policy })
              return {
                argv: ['runner.exe', '--', ...argv],
                enforcement: 'partial',
                denialSignatures: [],
                runnerFailureRules: [],
              }
            },
          }
        }
        if (key === 'subprocess') {
          return {
            resolveExecutable: async () => 'C:\\git.exe',
            spawn: (spec) => {
              state.spawns.push(spec)
              return {
                collected: {
                  stdout: { readFrom: () => ({ text: 'To https://example.com\n', nextOffset: 0, lossy: false }) },
                  stderr: { readFrom: () => ({ text: '', nextOffset: 0, lossy: false }) },
                },
                done: Promise.resolve({ exitCode: 0, signal: null }),
              }
            },
          }
        }
        return undefined
      },
      systemPrompt: { section() {} },
      tools: { register(value) { tool = value } },
      workingDirectory: { ensure: async () => process.cwd() },
      shell: {
        sandboxMode: 'workspace-write',
        resolve: (request) => {
          state.commands.push(request.command)
          state.requests.push(request)
          return {
            ...request,
            timeoutMs: request.timeoutMs ?? 120000,
            workdir: request.workdir ?? process.cwd(),
            stdoutMaxBytes: request.stdoutMaxBytes ?? 64000,
            onExpiry: 'kill',
          }
        },
        execute: async (spec) => ({
          result: async () => {
            state.executions += 1
            return chainLocalResult(spec.command, [0])
          },
        }),
      },
    }, { workspaceProvisioning: 'off' })
    const text = await tool.execute({
      chain: [['add', 'README.md'], ['push', 'origin', 'main']],
    }, {})
    assert.equal(state.executions, 0)
    assert.equal(state.spawns.length, 2)
    assert.deepEqual(state.spawns[0].argv, ['runner.exe', '--', 'C:\\git.exe', 'add', 'README.md'])
    assert.deepEqual(state.spawns[1].argv, ['runner.exe', '--', 'C:\\git.exe', 'push', 'origin', 'main'])
    assert.match(text, /\[1\/2\] git add README\.md \(exit 0\)/)
    assert.match(text, /\[2\/2\] git push origin main \(exit 0\)/)
    assert.match(text, /\[chain: 2 commands, 0 failed\]/)
    assert.equal(state.spawns[1].env.GIT_TERMINAL_PROMPT, '0')
    assert.equal(state.spawns[1].env.NO_COLOR, '1')
  assert.equal(state.spawns[1].env.GIT_PAGER, 'cat')
})
}

test('resolveWorkspaceLabelRepair defaults to detect and normalizes values', () => {
  assert.equal(resolveWorkspaceLabelRepair(), 'detect')
  assert.equal(resolveWorkspaceLabelRepair({}), 'detect')
  assert.equal(resolveWorkspaceLabelRepair({ workspaceLabelRepair: 'auto' }), 'auto')
  assert.equal(resolveWorkspaceLabelRepair({ workspaceLabelRepair: 'off' }), 'off')
  assert.equal(resolveWorkspaceLabelRepair({ workspaceLabelRepair: 'detect' }), 'detect')
  assert.equal(resolveWorkspaceLabelRepair({ workspaceLabelRepair: 'nope' }), 'detect')
})

test('isWorkspaceLabelFailure recognizes label denials only on failed confined Windows workspace-write runs', () => {
  const unlink = {
    stdout: { text: '' },
    stderr: { text: "error: unable to unlink old 'plugins/x.js': Invalid argument\n" },
    exitCode: 1,
  }
  assert.equal(isWorkspaceLabelFailure(unlink, { mode: 'workspace-write', platform: 'win32' }), true)
  assert.equal(isWorkspaceLabelFailure(unlink, { mode: 'workspace-write', platform: 'linux' }), false)
  assert.equal(isWorkspaceLabelFailure(unlink, { mode: 'danger-full-access', platform: 'win32' }), false)
  assert.equal(isWorkspaceLabelFailure(unlink, { mode: 'read-only', platform: 'win32' }), false)
  assert.equal(isWorkspaceLabelFailure({
    stdout: { text: '' }, stderr: { text: 'fatal: Authentication failed for https://example.com\n' }, exitCode: 1,
  }, { mode: 'workspace-write', platform: 'win32' }), false)
  assert.equal(isWorkspaceLabelFailure({
    stdout: { text: '' },
    stderr: { text: "error: unable to create file 'a.txt': Permission denied\n" },
    exitCode: 1,
  }, { mode: 'workspace-write', platform: 'win32' }), true)
  assert.equal(isWorkspaceLabelFailure({
    stdout: { text: "N_E_0_error: unable to unlink old 'plugins/x.js': Invalid argument\n" },
    stderr: { text: '' },
    exitCode: 1,
  }, { mode: 'workspace-write', platform: 'win32' }), true)
  assert.equal(isWorkspaceLabelFailure({
    stdout: { text: "diff --git a/x b/x\n+error: unable to unlink old 'plugins/x.js': Invalid argument\n" },
    stderr: { text: '' },
    exitCode: 0,
  }, { mode: 'workspace-write', platform: 'win32' }), false)
  assert.equal(isWorkspaceLabelFailure({
    ...unlink,
    exitCode: 0,
  }, { mode: 'workspace-write', platform: 'win32' }), false)
})

test('buildWorkspaceLabelHint points at the repair skill and config', () => {
  assert.match(buildWorkspaceLabelHint(), /windows-workspace-write-repair/)
  assert.match(buildWorkspaceLabelHint(), /workspaceLabelRepair/)
  assert.match(buildWorkspaceLabelHint({ auto: true }), /windows-workspace-write-repair/)
})

await testAsync('ensureWorkspaceLabels skips Host git calls on a hot cache', async () => {
  const workdir = process.cwd()
  let gitCalls = 0
  let repairCalls = 0
  const runGit = async (args) => {
    gitCalls += 1
    if (args.includes('--show-toplevel')) {
      return { ok: true, stdout: `${workdir}\n`, stderr: '' }
    }
    return { ok: true, stdout: '', stderr: '' }
  }
  const repair = async () => {
    repairCalls += 1
    return { repaired: 1, failed: 0, missing: 0 }
  }
  const cache = new Map()
  const deps = { runGit, repair, platform: 'win32' }
  const first = await ensureWorkspaceLabels(workdir, workdir, cache, deps)
  assert.equal(first.repaired, 1)
  assert.equal(gitCalls, 2)
  assert.equal(repairCalls, 1)
  const second = await ensureWorkspaceLabels(workdir, workdir, cache, deps)
  assert.equal(second.cached, true)
  assert.equal(second.repaired, 0)
  assert.equal(gitCalls, 2)
  assert.equal(repairCalls, 1)
})

await testAsync('ensureWorkspaceLabels briefly caches a failed repair', async () => {
  const workdir = process.cwd()
  let gitCalls = 0
  let repairCalls = 0
  const runGit = async (args) => {
    gitCalls += 1
    if (args.includes('--show-toplevel')) {
      return { ok: true, stdout: `${workdir}\n`, stderr: '' }
    }
    return { ok: true, stdout: '', stderr: '' }
  }
  const repair = async () => {
    repairCalls += 1
    return { repaired: 0, failed: 2, missing: 0 }
  }
  const cache = new Map()
  const deps = { runGit, repair, platform: 'win32' }
  const first = await ensureWorkspaceLabels(workdir, workdir, cache, deps)
  assert.equal(first.failed, 2)
  assert.equal(repairCalls, 1)
  const second = await ensureWorkspaceLabels(workdir, workdir, cache, deps)
  assert.equal(second.cached, true)
  assert.equal(second.failed, 2)
  assert.equal(gitCalls, 2)
  assert.equal(repairCalls, 1)
})

await testAsync('resolveHttpsRemote resolves ls-remote named remotes', async () => {
  const calls = []
  const runGit = async (args) => {
    calls.push(args)
    if (args.includes('get-url')) {
      return { ok: true, stdout: 'https://github.com/owner/repo.git\n', stderr: '' }
    }
    return { ok: true, stdout: '', stderr: '' }
  }
  const resolved = await resolveHttpsRemote(['ls-remote', 'origin'], process.cwd(), new Map(), runGit)
  assert.equal(resolved.url?.host, 'github.com')
  assert.equal(calls.length, 1)
  assert.ok(calls[0].includes('get-url'))
})

await testAsync('resolveHttpsRemote resolves push --repo URL and named values', async () => {
  let calls = 0
  const runGit = async (args) => {
    calls += 1
    assert.ok(args.includes('get-url'))
    assert.ok(args.includes('origin'))
    return { ok: true, stdout: 'https://github.com/owner/repo.git\n', stderr: '' }
  }
  const direct = await resolveHttpsRemote(
    ['push', '--repo=https://example.com/a/b.git'],
    process.cwd(),
    new Map(),
    runGit,
  )
  assert.equal(direct.url?.host, 'example.com')
  assert.equal(calls, 0)
  const named = await resolveHttpsRemote(['push', '--repo', 'origin'], process.cwd(), new Map(), runGit)
  assert.equal(named.url?.host, 'github.com')
  assert.equal(calls, 1)
})

await testAsync('resolveHttpsRemote skips credential lookup for ls-remote --get-url', async () => {
  let calls = 0
  const runGit = async () => {
    calls += 1
    return { ok: true, stdout: 'https://example.invalid/repo.git\n', stderr: '' }
  }
  const resolved = await resolveHttpsRemote(['ls-remote', '--get-url', 'origin'], process.cwd(), new Map(), runGit)
  assert.equal(resolved.url, undefined)
  assert.equal(calls, 0)
})

await testAsync('resolveHttpsRemote caches upstream and remote URL lookups', async () => {
  let calls = 0
  const runGit = async (args) => {
    calls += 1
    if (args.includes('rev-parse')) {
      return { ok: true, stdout: 'origin/main\n', stderr: '' }
    }
    return { ok: true, stdout: 'https://github.com/owner/repo.git\n', stderr: '' }
  }
  const cache = new Map()
  const first = await resolveHttpsRemote(['fetch'], process.cwd(), cache, runGit)
  assert.equal(first.url?.host, 'github.com')
  const afterFirst = calls
  const second = await resolveHttpsRemote(['fetch'], process.cwd(), cache, runGit)
  assert.equal(second.url?.host, 'github.com')
  assert.equal(calls, afterFirst)
})

await testAsync('resolveHttpsRemote keeps a named remote when a refspec looks like an scp target', async () => {
  const runGit = async (args) => {
    assert.ok(args.includes('get-url'))
    assert.ok(args.includes('origin'))
    return { ok: true, stdout: 'https://github.com/owner/repo.git\n', stderr: '' }
  }
  const resolved = await resolveHttpsRemote(
    ['fetch', 'origin', 'feature@foo:bar'],
    process.cwd(),
    new Map(),
    runGit,
  )
  assert.equal(resolved.url?.host, 'github.com')
  const explicitSsh = await resolveHttpsRemote(
    ['fetch', 'git@github.com:owner/repo.git'],
    process.cwd(),
    new Map(),
    async () => { throw new Error('must not query a remote URL for an explicit SSH target') },
  )
  assert.equal(explicitSsh.nonHttpsUrl, 'git@github.com:owner/repo.git')
})

if (process.platform === 'win32') {
  await testAsync('apply appends the workspace label hint in detect mode and stays silent when off', async () => {
    const failure = {
      stdout: { text: '' },
      stderr: { text: "error: unable to unlink old 'plugins/x.js': Invalid argument\n" },
      exitCode: 1,
    }
    const detect = fakeSandboxContext([failure], 'workspace-write', { workspaceLabelRepair: 'detect' })
    const detectText = await detect.tool.execute({ args: ['switch', 'main'] }, {})
    assert.match(detectText, /windows-workspace-write-repair/)
    assert.match(detectText, /workspaceLabelRepair/)
    assert.match(detectText, /unable to unlink old/)
    const off = fakeSandboxContext([failure], 'workspace-write', { workspaceLabelRepair: 'off' })
    const offText = await off.tool.execute({ args: ['switch', 'main'] }, {})
    assert.doesNotMatch(offText, /windows-workspace-write-repair/)
  })

  await testAsync('apply keeps a successful diff free of failure hints', async () => {
    const diff = {
      stdout: {
        text: 'diff --git a/x b/x\n'
          + "+error: unable to unlink old 'plugins/x.js': Invalid argument\n"
          + '+fatal: Authentication failed for https://example.com\n'
          + '+remote: Permission denied to owner/repo.git\n'
          + "+fatal: unable to access 'https://example.com/': The requested URL returned error: 403\n",
      },
      stderr: { text: '' },
      exitCode: 0,
    }
    const { tool } = fakeSandboxContext([diff], 'workspace-write', { workspaceLabelRepair: 'detect' })
    const text = await tool.execute({ args: ['diff'] }, {})
    assert.match(text, /unable to unlink old/)
    assert.doesNotMatch(text, /\[hint:/)
    assert.doesNotMatch(text, /\[note:/)
  })
}

console.log(`\n${passed} passed, ${failed} failed`)
if (failed > 0) process.exitCode = 1
