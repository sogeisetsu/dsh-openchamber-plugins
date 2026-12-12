/**
 * dsh-model-favorites — Host half.
 *
 * The browser catalog projection carries only id, name, description, reasoning
 * and badge. Context capacity and input modalities live on the resolved LLM
 * model info and never reach the browser, so this half exposes them over one
 * read-only same-origin route for the picker's hover card. No Session,
 * permission, or credential is touched.
 *
 * No Harness package is imported: every API is reached through the Cordis
 * context so the bundle keeps working across DSH versions that keep these
 * service signatures.
 *
 * @module dsh-model-favorites
 */

/** Host services this bundle reads through its Context. */
export const inject = ['connection', 'llm'];

/** Route the Client fetches (relative to the Web origin). */
const ROUTE = '/api/dsh-model-favorites/model-info';

/** Model capabilities change with provider discovery, not per request. */
const CACHE_TTL_MS = 60_000;

/** Last successful read plus its timestamp. */
let cache = null;
/** Shared in-flight read so concurrent menu opens do not duplicate provider calls. */
let inflight = null;

/** Build a JSON response for the shared fetch carrier. */
function json(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8' },
  });
}

/** Positive finite number, or undefined. */
function positive(value) {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : undefined;
}

/** String modality list in provider order; undefined when nothing was declared. */
function modalities(value) {
  if (!Array.isArray(value)) return undefined;
  const out = value.filter(item => typeof item === 'string' && item.length > 0);
  return out.length === 0 ? undefined : out;
}

/**
 * Read the model capabilities the browser catalog drops.
 * @param llm - Host LLM registry (`ctx.llm`).
 * @returns one entry per model that discloses a context window or modalities.
 */
export async function collectModelInfo(llm) {
  const providers = typeof llm?.listProviders === 'function' ? llm.listProviders() : [];
  const items = [];
  for (const provider of Array.isArray(providers) ? providers : []) {
    if (provider === null || typeof provider !== 'object' || typeof provider.id !== 'string') continue;
    let models;
    try {
      models = await llm.listModels(provider.id);
    } catch { continue; }
    if (!Array.isArray(models)) continue;
    for (const model of models) {
      if (model === null || typeof model !== 'object' || typeof model.id !== 'string') continue;
      let resolved = model;
      try {
        if (typeof llm.resolveModelInfo === 'function') {
          resolved = await llm.resolveModelInfo(provider.id, model.id);
        }
      } catch { resolved = model; }
      const contextWindow = positive(resolved?.context?.contextWindow);
      const inputModalities = modalities(resolved?.inputModalities ?? model.inputModalities);
      if (contextWindow === undefined && inputModalities === undefined) continue;
      items.push({
        provider: provider.id,
        model: model.id,
        ...(contextWindow === undefined ? {} : { contextWindow }),
        ...(inputModalities === undefined ? {} : { inputModalities }),
      });
    }
  }
  return items;
}

/** Cached read, shared by concurrent requests. */
async function readModelInfo(ctx) {
  if (cache !== null && Date.now() - cache.at < CACHE_TTL_MS) return cache.items;
  if (inflight !== null) return inflight;
  inflight = collectModelInfo(ctx.llm)
    .then((items) => {
      cache = { at: Date.now(), items };
      return items;
    })
    .finally(() => { inflight = null; });
  return inflight;
}

/** Register the read-only capability route and return its cleanup. */
export function apply(ctx) {
  return ctx.effect(() => ctx.connection.fetch.register({
    path: ROUTE,
    methods: ['GET'],
    requestBody: 'buffered',
    fetch: async () => {
      try {
        return json({ ok: true, items: await readModelInfo(ctx) });
      } catch (error) {
        return json({ ok: false, error: String(error?.message ?? error) }, 500);
      }
    },
  }), 'dsh-model-favorites: model info route');
}
