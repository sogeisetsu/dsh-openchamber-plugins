/**
 * Model-facing failure explanations.
 *
 * Classifies credential, sandbox, permission, network, and partial-push
 * failures and appends only the hints that apply to the current run.
 */

import { NETWORK_COMMANDS } from './args.js'
import { isConfinedMode } from './config.js'
import { buildNetworkHint } from './proxy.js'
import { sshUrlToHttps } from './urls.js'

/** Signatures of Git falling back to a credential helper it cannot run. */
const HELPER_FAILURE = /could not read Username for '([^']+)'|couldn't create signal pipe/i

/** Format the push-URL advice shared by credential and failure hints. */
function pushUrlAdvice(assist) {
  const https = sshUrlToHttps(assist.nonHttpsUrl)
  const name = assist.remoteName ?? 'origin'
  return https !== undefined
    ? `git remote set-url --push ${name} ${https}`
    : 'git remote set-url --push origin <https-url>'
}

/**
 * Explain a helper failure instead of leaving "could not read Username" alone.
 * That message reads like "you are not signed in", but inside the Windows
 * sandbox the helper never ran: MSYS2 sh.exe cannot create its signal pipe.
 * Only append the hint when the Host really had no credential to inject.
 */
export function buildCredentialHint(text, assist, mode, context = {}) {
  if (mode === undefined || mode === 'danger-full-access' || assist === undefined) return text
  const match = HELPER_FAILURE.exec(text)
  if (match === null) return text
  // A local path makes Git for Windows use sh.exe for its transport too, so
  // this signature does not mean the credential helper was the problem.
  if (context.localPath === true) return text
  const target = assist.url !== undefined
    ? `${assist.url.protocol}//${assist.url.host}`
    : (match[1] ?? 'the HTTPS remote')
  const cause = 'Git\'s credential helper cannot run inside the Windows file sandbox (sh.exe cannot create its signal pipe)'
  if (assist.skipped === undefined) {
    return `${text}\n[hint: a stored credential for ${target} was injected into this Git call but the server did not accept it; `
      + 'refresh it under full access (run an authenticated Git operation in a danger-full-access session), '
      + 'or use an SSH remote. The sandboxed credential helper cannot run, so Git could not ask for another one.]'
  }
  if (assist.skipped === 'no-credential') {
    return `${text}\n[hint: ${cause}, and the Host has no saved credential for ${target}. `
      + 'Save it once with full access (run an authenticated Git operation in a danger-full-access session) '
      + 'or use an SSH remote; local Git commands are unaffected.]'
  }
  if (assist.skipped === 'helper-failed') {
    return `${text}\n[hint: ${cause}, and the Host credential lookup for ${target} failed `
      + '(the stored helper exited with an error, so this is not proof that no credential is saved). '
      + 'Check the helper in a full-access session, then retry; an SSH remote bypasses this path.]'
  }
  if (assist.skipped === 'non-https-remote') {
    return `${text}\n[hint: ${cause}. This command's remote is not HTTPS, so the credential path does not apply; `
      + `SSH remotes rely on your SSH agent or key. To let the Host inject a credential, switch the push URL: ${pushUrlAdvice(assist)}.]`
  }
  if (assist.skipped === 'no-remote') {
    return `${text}\n[hint: ${cause}, and the credential lookup could not resolve an HTTPS remote for this command. `
      + 'Pass an HTTPS remote name or URL explicitly, for example ["push","origin","HEAD:main"].]'
  }
  return text
}

/** A 403 means the Host credential worked; the account simply lacks rights. */
const NO_PERMISSION = /\b403\b|\bAccess forbidden\b/i

/** Authentication errors that are not "no permission" and not path denials. */
const AUTH_FAILURE = /\b401\b|\bAuthentication failed\b|could not read Username|terminal prompts disabled|Permission denied \(publickey\)|\bpublickey\b/i

/** sh.exe failing during local/file transport, not during credential lookup. */
const LOCAL_TRANSPORT_FAILURE = /couldn't create signal pipe|fatal: Could not read from remote repository/i

/** A concrete `<path>: Permission denied` line, excluding SSH key denials. */
const PATH_PERMISSION_DENIED = /(?:^|\r?\n)([^\r\n]*:\s*Permission denied\b[^\r\n]*)/i

/** Transient connection failures seen with the flaky direct route to GitHub. */
const TRANSIENT_NETWORK = [
  /Could not connect to server/i,
  /RPC failed;\s*curl\s*28\b/i,
  /\bcurl\s+28\b/i,
  /Connection was reset/i,
  /Failed to connect[^\r\n]*\bport\s+443\b/i,
]

/** Return the concrete denial line, or undefined for an SSH publickey denial. */
export function sandboxDeniedPath(text) {
  const match = PATH_PERMISSION_DENIED.exec(String(text ?? ''))
  if (match === null) return undefined
  const line = match[1].trim()
  if (/\bpublickey\b|\bpassword\b|keyboard-interactive/i.test(line)) return undefined
  return line
}

export function isTransientNetworkFailure(text) {
  const value = String(text ?? '')
  return TRANSIENT_NETWORK.some((pattern) => pattern.test(value))
}

export function buildNoPermissionHint(text) {
  const value = String(text ?? '')
  if (!NO_PERMISSION.test(value)) return undefined
  const who = /\bdenied to\s+([^\s.!]+)/i.exec(value)
  const user = who === null ? '该账号' : who[1]
  return `[hint: 服务器返回 403（denied to ${user}）：认证已成功，仅是该账号对目标仓库/操作没有权限；请申请权限或改用有权限的账号，这不是登录失效。]`
}

export function buildSandboxPathHint(text, denied = false) {
  const line = sandboxDeniedPath(text)
  if (line === undefined && !denied) return undefined
  const evidence = line !== undefined ? `（${line}）` : ''
  return `[hint: 目标路径对沙箱不可写${evidence}。这不是「仓库必须在工作区内」的问题：路径可能就在工作区内，但沙箱把子进程降到 Low 完整性，已存在的子目录若带较高完整性标签就无法写入（DSH 上游缺陷 #9559/#9903/#11154/#8421/#8383/#10463）。处置：1) 把本会话切到 danger-full-access 后重试；2) 由 DSH 核心按上游缺陷修复该路径的完整性与 DACL；本插件只检测并说明，不会改文件权限。]`
}

export function buildLocalTransportHint(localPaths = []) {
  const target = Array.isArray(localPaths) && localPaths.length > 0 ? localPaths[0] : '本地路径'
  return `[hint: ${target} 是本地路径，不是 HTTPS 远端；Git for Windows 的本地/file 传输会通过 sh.exe 启动上传/接收子进程，而沙箱不允许 sh.exe 创建 signal pipe，因此传输失败。这与凭据无关，也不表示需要重新登录。请改用 HTTPS 远端，例如 ["ls-remote","https://github.com/owner/repo.git"]；必须用本地路径时请在 danger-full-access 会话执行。]`
}

/** Git can exit 0 after pushing even when the local remote-tracking ref fails. */
export function isPartialPushFailure(result) {
  if (result === null || typeof result !== 'object' || result.exitCode !== 0) return false
  const stderr = typeof result.stderr?.text === 'string' ? result.stderr.text : ''
  return /update_ref failed|cannot lock ref/i.test(stderr)
}

/** Append only the explanations that apply to a confined Windows sandbox run. */
export function buildFailureHints(result, context = {}) {
  const {
    mode, assist, command, retried = false, credentialHintAdded = false, platform,
    localPath = false, localPaths = [], proxyRetried = false, proxy, proxySource = 'configured',
  } = context
  const confined = isConfinedMode(mode, platform)
  const stdout = typeof result.stdout?.text === 'string' ? result.stdout.text : ''
  const stderr = typeof result.stderr?.text === 'string' ? result.stderr.text : ''
  const text = `${stdout}\n${stderr}`
  const denied = result.sandbox?.denied === true
  const localTransportFailed = localPath && LOCAL_TRANSPORT_FAILURE.test(text)
  const lines = []

  if (confined && localTransportFailed) lines.push(buildLocalTransportHint(localPaths))

  if (confined) {
    const sandboxHint = buildSandboxPathHint(text, denied)
    if (sandboxHint !== undefined) lines.push(sandboxHint)
  }

  const noPermissionHint = buildNoPermissionHint(text)
  if (noPermissionHint !== undefined) lines.push(noPermissionHint)

  const networkFailed = isTransientNetworkFailure(text)
  if (networkFailed) {
    lines.push(buildNetworkHint(proxy))
    if (command === 'push') lines.push('[hint: push 未自动重试；确认是瞬时网络失败后可原样重试本命令。]')
  }

  // buildCredentialHint already supplied the concrete set-url command when it
  // matched a helper failure; do not print the same advice twice.
  if (confined && assist?.skipped === 'non-https-remote' && NETWORK_COMMANDS.has(command) && !credentialHintAdded) {
    lines.push(`[hint: 远端不是 HTTPS，Host 无法注入凭据；SSH 请用 agent/key，或改用 HTTPS push URL：${pushUrlAdvice(assist)}。]`)
  }

  if (confined && !localTransportFailed && noPermissionHint === undefined && !credentialHintAdded
      && (AUTH_FAILURE.test(text) || HELPER_FAILURE.test(text))) {
    lines.push('[hint: 认证失败：沙箱内 Git 的 credential helper 无法启动（sh.exe 不能创建 signal pipe）；请先在完整权限会话里对目标主机保存凭据，并确认 token 有效。若是 403，则是权限不足而非认证失败。]')
  }

  if (retried) {
    if (proxyRetried) {
      const via = proxySource === 'configured' ? '通过配置的 fallback 代理' : '通过检测到的代理'
      lines.push(networkFailed
        ? `[note: 已因瞬时网络失败${via}自动重试一次，仍然失败。]`
        : `[note: 首次调用遇到瞬时网络失败，已${via}自动重试一次并成功。]`)
    } else {
      lines.push(networkFailed
        ? '[note: 已因瞬时网络失败自动重试一次，仍然失败。]'
        : '[note: 首次调用遇到瞬时网络失败，已自动重试一次并成功。]')
    }
  }

  if (command === 'push' && isPartialPushFailure(result)) {
    lines.push('[partial success: 远端已更新，本地跟踪引用未更新（exit code 0；stderr 含 update_ref failed / cannot lock ref）。可稍后重跑 fetch 修正 refs/remotes/*，已推送内容不受影响。]')
  }

  return lines.length === 0 ? '' : `\n${lines.join('\n')}`
}
