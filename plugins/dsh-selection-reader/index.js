/**
 * Host half of dsh-selection-reader.
 *
 * The browser half cannot call a Host service directly, so this half exposes
 * two same-origin routes on the composition's webServer: one for the current
 * input limit, one for one bounded translation fragment. The translate route
 * delegates to ctx.translator when it is mounted (no sessionId, so nothing is
 * written to a Session log or to disk) and falls back to the two anonymous
 * endpoints only when the service is absent or fails. Paid routes are never
 * selected. Every failure is returned with its route label so the card can
 * say "fallback" instead of pretending the host service answered.
 */

const LIMITS_PATH = '/selection-reader/limits'
const TRANSLATE_PATH = '/selection-reader/translate'
const MAX_BODY_BYTES = 64 * 1024
const REQUEST_TIMEOUT_MS = 15_000
const ENDPOINTS = {
  bing: 'https://edge.microsoft.com/translate/translatetext',
  google: 'https://translate.googleapis.com/translate_a/single',
}

function sendJson(res, status, payload) {
  res.statusCode = status
  res.setHeader('content-type', 'application/json; charset=utf-8')
  res.setHeader('cache-control', 'no-store')
  res.end(JSON.stringify(payload))
}

/** Host/Origin fence and browser auth, identical to the other app routes. */
function rejected(ctx, req, res) {
  const connection = ctx.connection
  const code = connection?.requestRejection?.(req)
  if (code === undefined) return false
  res.statusCode = code
  res.end()
  return true
}

async function readJson(req) {
  const chunks = []
  let bytes = 0
  for await (const chunk of req) {
    bytes += chunk.length
    if (bytes > MAX_BODY_BYTES) throw new Error('request body too large')
    chunks.push(chunk)
  }
  const text = Buffer.concat(chunks).toString('utf8')
  const value = JSON.parse(text)
  if (value === null || typeof value !== 'object' || Array.isArray(value)) throw new Error('expected a JSON object')
  return value
}

function languageOf(tag, provider) {
  const lower = String(tag).toLowerCase()
  if (['zh', 'zh-cn', 'zh-sg', 'zh-hans'].includes(lower)) return provider === 'google' ? 'zh-CN' : 'zh-Hans'
  if (['zh-tw', 'zh-hk', 'zh-mo', 'zh-hant'].includes(lower)) return provider === 'google' ? 'zh-TW' : 'zh-Hant'
  return String(tag)
}

/** Minimal anonymous endpoint client, used only when ctx.translator cannot serve. */
async function fallbackOnce(text, target, source, provider, signal) {
  const targetTag = languageOf(target, provider)
  const sourceTag = source === 'auto' ? 'auto' : languageOf(source, provider)
  let url, init
  if (provider === 'google') {
    url = new URL(ENDPOINTS.google)
    const form = new URLSearchParams({ client: 'gtx', sl: sourceTag, tl: targetTag, dt: 't', q: text })
    for (const key of form.keys()) url.searchParams.delete(key)
    init = { method: 'POST', body: form.toString(), headers: { 'content-type': 'application/x-www-form-urlencoded' } }
  } else {
    url = new URL(ENDPOINTS.bing)
    if (sourceTag !== 'auto') url.searchParams.set('from', sourceTag)
    else url.searchParams.delete('from')
    url.searchParams.set('to', targetTag)
    url.searchParams.set('isEnterpriseClient', 'false')
    init = { method: 'POST', body: JSON.stringify([text]), headers: { 'content-type': 'application/json' } }
  }
  const response = await fetch(url, { ...init, redirect: 'error', credentials: 'omit', signal })
  if (!response.ok) throw Object.assign(new Error(`HTTP ${response.status}`), { code: 'TRANSLATION_HTTP_ERROR' })
  const payload = JSON.parse(await response.text())
  if (!Array.isArray(payload)) throw Object.assign(new Error('invalid response'), { code: 'TRANSLATION_INVALID_RESPONSE' })
  if (provider === 'google') {
    const segments = payload[0]
    if (!Array.isArray(segments)) throw new Error('invalid google response')
    const value = segments.map((segment) => Array.isArray(segment) && typeof segment[0] === 'string' ? segment[0] : '').join('')
    if (value === '') throw new Error('empty google response')
    return value
  }
  const first = payload[0]
  const value = first?.translations?.[0]?.text
  if (typeof value !== 'string' || value === '') throw new Error('invalid bing response')
  return value
}

function failureOf(error) {
  return {
    code: typeof error?.code === 'string' ? error.code : 'TRANSLATION_FAILED',
    message: typeof error?.message === 'string' ? error.message.slice(0, 300) : 'translation failed',
  }
}

/** One fragment: host service first, then the same anonymous endpoint, then the other one in auto mode. */
async function runTranslation(ctx, body, signal) {
  const text = body.text
  const target = body.targetLanguage
  const source = typeof body.sourceLanguage === 'string' ? body.sourceLanguage : 'auto'
  const chosen = body.provider === 'bing' || body.provider === 'google' ? body.provider : null
  const attempts = chosen === null ? ['bing', 'google'] : [chosen]
  const translator = ctx.get('translator')
  const failures = []
  for (const provider of attempts) {
    if (translator !== undefined) {
      try {
        const spec = translator.resolve({ text, targetLanguage: target, sourceLanguage: source, provider })
        const value = await translator.translate(spec, signal)
        if (typeof value === 'string') return { ok: true, text: value, route: `translator:${provider}` }
        throw new Error('translator returned no string')
      } catch (error) {
        failures.push({ route: `translator:${provider}`, ...failureOf(error) })
      }
    }
    try {
      const value = await fallbackOnce(text, target, source, provider, signal)
      return { ok: true, text: value, route: `fallback:${provider}` }
    } catch (error) {
      failures.push({ route: `fallback:${provider}`, ...failureOf(error) })
    }
  }
  return {
    ok: false,
    error: failures[0] ?? { code: 'TRANSLATION_UNAVAILABLE', message: 'no provider attempted' },
    failures,
  }
}

/** The route carrier and its trust fence must be mounted before this plugin. */
export const inject = ['webServer', 'connection']

export function apply(ctx) {
  const webServer = ctx.webServer
  if (webServer === undefined) return

  ctx.effect(() => webServer.register({
    kind: 'exact',
    path: LIMITS_PATH,
    handler(req, res) {
      if (rejected(ctx, req, res)) return
      if (req.method !== 'GET') {
        res.statusCode = 405
        res.end()
        return
      }
      const translator = ctx.get('translator')
      const limit = typeof translator?.maxTextChars === 'number' && translator.maxTextChars > 1
        ? translator.maxTextChars
        : 4000
      sendJson(res, 200, { maxTextChars: limit, translatorAvailable: translator !== undefined })
    },
  }), 'selection-reader: GET /selection-reader/limits')

  ctx.effect(() => webServer.register({
    kind: 'exact',
    path: TRANSLATE_PATH,
    handler: async (req, res) => {
      if (rejected(ctx, req, res)) return
      if (req.method !== 'POST') {
        res.statusCode = 405
        res.end()
        return
      }
      let body
      try {
        body = await readJson(req)
      } catch (error) {
        sendJson(res, 400, { ok: false, error: failureOf(error) })
        return
      }
      if (typeof body.text !== 'string' || body.text.length === 0 || body.text.length > 8000
        || typeof body.targetLanguage !== 'string' || !/^[A-Za-z][A-Za-z-]{1,18}$/.test(body.targetLanguage)) {
        sendJson(res, 400, { ok: false, error: { code: 'INVALID_REQUEST', message: 'invalid text or targetLanguage' } })
        return
      }
      const controller = new AbortController()
      const timer = setTimeout(() => controller.abort(new Error('translation timed out')), REQUEST_TIMEOUT_MS)
      try {
        const result = await runTranslation(ctx, body, controller.signal)
        sendJson(res, result.ok ? 200 : 502, result)
      } catch (error) {
        sendJson(res, 502, { ok: false, error: failureOf(error) })
      } finally {
        clearTimeout(timer)
      }
    },
  }), 'selection-reader: POST /selection-reader/translate')
}
