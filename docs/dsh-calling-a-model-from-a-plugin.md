# Calling a model from a plugin

How a plugin outside the Harness packages reaches the user's own model — the one
selected in the conversation — without starting an Agent turn. Verified by
reading the installed DSH `0.2.2-rc.5` sources
(`@deepseek-ai/dsh-llm`, `@deepseek-ai/dsh-agent`, `@deepseek-ai/dsh-experimental-translator`)
in November 2026. The call paths below are **source-verified, not yet exercised
in a running app** — say so if you rely on them before testing.

## Where the browser half cannot go

A Client plugin cannot read the model selection or stream a request. Its only
route is its own same-origin Host endpoint, and every Host route must ask the
composition's `connection` service for a rejection first, exactly like the
shipped app routes:

```js
const code = ctx.connection?.requestRejection?.(req)
if (code !== undefined) { res.statusCode = code; res.end(); return }
```

That fence supplies the Host/Origin check and the browser login cookie; skipping
it leaves the route open to any local page.

## Use `ctx.llm`, not a provider adapter

`@deepseek-ai/dsh-llm` is "the only supported path into provider adapters". A
minimal independent request is one `stream()` call that ends with a terminal
`finish` chunk:

```js
const stream = ctx.llm.stream({
  provider, model,                       // resolved route, see below
  system: 'Translate to Chinese. Return only the translation.',
  messages: [{ role: 'user', content: [{ type: 'text', text }] }],
  signal,
})
for await (const chunk of stream) {
  if (chunk.type === 'text-delta') text += chunk.text
  else if (chunk.type === 'finish') finish = chunk.reason
}
```

- Chunks are raw protocol, not text blocks: `block-start`, `text-delta`,
  `reasoning-delta`, `tool-call-delta`, `block-end`, `usage`, `finish`.
- Accept only `finish.reason.kind === 'stop'`; `'error'` means the attempt
  failed even if some text arrived.
- `prepareCall(config, signal)` is the alternative when you need the resolved
  config up front (the built-in translator uses it so it can record the exact
  request). It returns a single-use `stream()` that **rejects if the options
  differ in any config field** from the prepared config, so spread
  `prepared.config` rather than rebuilding the options.

## Resolving "the model this user is using"

The Session log owns the choice. Read it from the live Agent:

```js
const agent = ctx.agents.get(sessionId)     // SessionId from a Client standard prop
const selection = agent?.model?.current()   // { provider, model, reasoningEffort? }
```

`AgentModel.current()` returns the recorded selection (pending, else last used)
and falls back to the Agent's launch route. For a plugin with no Session in hand,
`ctx.agentDefaultModel.currentSelection()` gives the profile default. Treat both
as optional: a missing service or an unselected route is a normal state, not an
exception to throw.

## What "no Agent turn" actually means

Passing plain `{ role, content }` request-only inputs means the request is not
attached to the Session: nothing is appended to the log, the Agent does not wake,
and no tools or conversation history are sent. That is why this pattern is right
for a translation, a summary, or a title — and wrong for anything the user will
expect to find in the transcript later.

If the result must be durable, it belongs in the log through an ordinary Agent
turn or the mechanics the owning feature already provides; do not invent a
Session event type, and do not write request text to disk yourself.

## Reasoning effort belongs to the route, not to the model

`reasoningEffort` is an **adapter-owned opaque id** (`ReasoningEffortId`), not a
universal on/off switch. What exists, in which order, and what a request does
when the field is absent all belong to the adapter serving that exact
`provider/model` route:

- `ctx.llm.resolveModelInfo(provider, model, signal)` returns the route's
  metadata. When the route exposes levels, `info.reasoning.efforts` lists them
  **least to greatest** and is accompanied by an optional `defaultEffort`.
  No `reasoning` field means the model exposes no adjustable level at all.
- **Omitting** `reasoningEffort` does not disable thinking; it materializes the
  adapter default or leaves the provider's own behaviour in place. A
  reasoning model that cannot be switched off keeps thinking, and there is no
  harness-side way to turn it off.
- An id the route does not list is **rejected, not clamped or aliased** — so
  never forward a selection recorded for another model.

```js
// Minimum spend without guessing per-provider ids: ask the route itself.
async function minEffort(ctx, provider, model, signal) {
  try {
    const info = await ctx.llm.resolveModelInfo(provider, model, signal)
    const first = info?.reasoning?.efforts?.[0]
    return typeof first?.id === 'string' ? first.id : undefined
  } catch {
    return undefined            // unknown route: omit the field, never throw
  }
}
```

Pass the result as `reasoningEffort` when it is defined; omit the key entirely
otherwise. A translation of one word is exactly the call that should not inherit
a conversation's high-effort setting.

## Usage numbers: reasoning is a slice of output

`TokenUsage` counts are disjoint for **input**: `inputTokens` is uncached input
only, and cached input arrives separately as `cacheReadTokens` /
`cacheWriteTokens`. Output is different — `reasoningTokens` is a sub-count
**already included in** `outputTokens`, so a UI may show it as "of which
reasoning" but must not add it to a total again. That is why a one-line answer
can report ~1,400 output tokens: the visible text was a handful of them.

`reasoning-delta` chunks are the live signal for that hidden work. A plugin that
wants to show "thinking" versus "writing" can switch on the first
`reasoning-delta` versus the first `text-delta`; nothing else in the stream
distinguishes the two phases.

## A streamed route must watch the response, not the request

When a Host route streams model output (SSE), the abort path exists to stop a
call whose reader has gone away. The obvious hook is wrong: under Node's
`http`, a client that hangs up closes the **response**; `req` emits `'close'`
only once the request message itself settles, which for a fully consumed body
happens on quite another schedule. Measured on Node 22 with a consumed POST
body: a mid-stream hang-up fired `res` `'close'` after ~60 ms and `req`
`'close'` never fired at all.

Listen on the response, and keep the request listener only as a cheap extra:

```js
let finished = false
const onClose = () => { if (!finished) controller.abort(new Error('client left')) }
req.on('close', onClose)
res.on('close', onClose)
res.on('error', () => {})          // writes after the socket is gone
// …finally: finished = true; remove both listeners; res.end() guarded by res.writableEnded
```

Without this, closing the card leaves the model call running and billed —
precisely the cost problem a streaming route was meant to make visible.

## Reaching a service: `ctx.get()` works, `ctx.llm` needs `inject`

A plugin that was not declared to depend on `llm` cannot read it as a property.
`ctx.llm` throws at access time with `cannot get property "llm" without
inject`, and because the throw happens while building the request it reads like
a model failure rather than a wiring mistake. `ctx.get('llm')` returns the same
service without that dependency declaration, so a one-shot caller can stay
inject-free:

```js
const llm = ctx.get('llm')                    // undefined when not mounted
if (llm === undefined) return unavailable()
const info = await llm.resolveModelInfo(provider, model, signal)
```

Pass the object around instead of the context. Declaring `export const inject =
['llm']` is the other option, but then the whole plugin stays inactive in
profiles without the service — usually the wrong trade for an optional feature.

## Third-party plugins cannot import these packages

A bundle installed into a profile resolves its own dependencies from
`<profile>/node_modules`; the Harness packages resolve from the DSH installation
and are **not** reachable by bare specifier from `plugins/<name>/`. So:

- do not `import { BlockAssembler } from '@deepseek-ai/dsh-llm'` — assemble the
  text from `text-delta` chunks yourself, as above;
- reach every Host capability through `ctx.get('<service>')` and treat
  `undefined` as "this profile does not have it", returning a named error code
  the UI can display.

## A new Host route does not exist until DSH restarts

Registering a Host route is a Host-half change. Reloading the page loads the new
Client code but leaves the running Host instance — and therefore its route
table — untouched, and the client then calls a path the server never registered.

The shipped web server answers such a path with **status 404 and an empty
body**, so a client that does `await response.json()` reports the parser's
complaint (`Unexpected end of JSON input`) instead of "the route is missing".
Read the body as text first and turn an empty one into an explicit, actionable
code:

```js
const body = await response.text()
let payload = null
if (body !== '') { try { payload = JSON.parse(body) } catch { payload = null } }
if (payload?.ok !== true || !response.ok) {
  const error = new Error(body === ''
    ? `route ${path} answered ${response.status} with no body — restart DSH so the updated Host half loads`
    : `route ${path} answered ${response.status}`)
  error.code = payload?.error?.code ?? (body === '' ? 'ROUTE_UNAVAILABLE' : 'ROUTE_FAILED')
  throw error
}
```

Verify a Host-side change by restarting DSH, not by reloading the page: a page
reload is only sufficient for Client-half edits.

## Related


- [`dsh-selection-text-interactions.md`](dsh-selection-text-interactions.md) — the
  Client-side surface that typically triggers such a route.
