# Exposing model capabilities to a Client plugin

How a Client plugin shows a model's context window and input modalities when the
browser model catalog does not carry them. Verified against the installed DSH
`0.2.2-rc.5` sources in December 2026; re-verify after a DSH upgrade.

## The browser catalog drops the fields

`@deepseek-ai/dsh-api-session-controller/src/catalog.ts` builds `ModelCatalog`
from `ctx.llm.listModels(...)` and `ctx.llm.resolveModelInfo(...)`, but the
client projection keeps only:

```text
id, name, description?, reasoning?, badge?
```

`LlmModelInfo` (`@deepseek-ai/dsh-llm/src/types.ts`) also has
`inputModalities`, and `LlmResolvedModelInfo` adds
`context?: LlmModelContext` with a `contextWindow`. Neither reaches
`ctx.modelDirectories` or the `conversation.input.model.label` owner. A Client
half therefore cannot render a context window or modality icons from the
catalog it already has.

## The Host half is the supported source

The resolved LLM registry is a Host service. A plugin can expose a small
read-only route from its Host half and fetch it from the Client; `dsh-ai-rename`
uses the same pattern for its status and generate endpoints.

Host:

```js
export const inject = ['connection', 'llm']

export function apply(ctx) {
  return ctx.effect(() => ctx.connection.fetch.register({
    path: '/api/<plugin>/model-info',
    methods: ['GET'],
    requestBody: 'buffered',
    fetch: async () => new Response(JSON.stringify({ ok: true, items }), {
      headers: { 'content-type': 'application/json; charset=utf-8' },
    }),
  }), '<plugin>: model info route')
}
```

- Iterate `ctx.llm.listProviders()` → `ctx.llm.listModels(provider.id)` →
  `ctx.llm.resolveModelInfo(provider.id, model.id)`.
- Read `resolved.context?.contextWindow` (positive integer) and
  `resolved.inputModalities ?? model.inputModalities`.
- Catch per provider/model: a failing adapter must not fail the whole route.
- `inputModalities` is `readonly ModelModality[]`. The core vocabulary is
  `text` and `image`; provider adapters merge-extend it. `dsh-opencode-go`
  declares `text`, `image`, `audio`, `video`, `pdf`. Treat unknown tokens as
  pass-through strings rather than dropping them.
- Cache the result (capabilities change with provider discovery, not per
  request), share one in-flight promise, and return only items that disclose at
  least one field.

Client:

```js
const response = await fetch('api/<plugin>/model-info', {
  cache: 'no-store',
  headers: { accept: 'application/json' },
})
const body = await response.json()
```

- The path is relative to the Web origin; the same-origin request carries the
  page's normal auth, so no token handling is needed.
- Treat a non-OK response, a malformed body, or a missing Host route as "no
  data": skip the card instead of inventing a value.
- Cache in the Client too, and refresh after a TTL rather than on every render.

## Consequences

- Do not try to read `contextWindow` / `inputModalities` from the browser
  catalog, and do not import Harness packages to reach the Host registry; the
  route is the public-enough bridge.
- The route is Host code: changing it needs a Host reload/restart, not just a
  page refresh. A Client-only reload will fetch the route and get a 404 until
  the Host half is live again.
- Provider adapters may omit both fields. A card that silently disappears for
  such a provider is correct; a guessed context window is not.
- The route is read-only metadata. Do not put credentials, session text, or
  model prompts in it.

## Re-verify checklist after a DSH upgrade

- `ctx.llm.listProviders`, `listModels` and `resolveModelInfo` still exist with
  the same signatures.
- `LlmModelInfo.inputModalities` and
  `LlmResolvedModelInfo.context.contextWindow` still exist.
- `ctx.connection.fetch.register({ path, methods, requestBody, fetch })` still
  returns a disposer and still accepts a same-origin Client `fetch`.
- The catalog projection still omits these fields; if it starts carrying them,
  the route can be retired.
