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
/** A hung provider must not pin the hover card or the route's shared promise. */
const MODEL_INFO_TIMEOUT_MS = 8_000;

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
 * @param signal - Optional abort signal for route shutdown or timeout.
 * @returns one entry per model that discloses a context window or modalities.
 */
export async function collectModelInfo(llm, signal) {
  const throwIfAborted = () => {
    if (signal?.aborted !== true) return;
    throw signal.reason instanceof Error ? signal.reason : new Error('model info aborted');
  };
  const providers = typeof llm?.listProviders === 'function' ? llm.listProviders() : [];
  const items = [];
  for (const provider of Array.isArray(providers) ? providers : []) {
    throwIfAborted();
    if (provider === null || typeof provider !== 'object' || typeof provider.id !== 'string') continue;
    let models;
    try {
      models = await llm.listModels(provider.id);
    } catch { continue; }
    if (!Array.isArray(models)) continue;
    for (const model of models) {
      throwIfAborted();
      if (model === null || typeof model !== 'object' || typeof model.id !== 'string') continue;
      let resolved = model;
      try {
        if (typeof llm.resolveModelInfo === 'function') {
          resolved = await llm.resolveModelInfo(provider.id, model.id, signal);
        }
      } catch { resolved = model; }
      throwIfAborted();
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

/** Register the read-only capability route and return its cleanup. */
export function apply(ctx) {
  // Cache/inflight belong to one plugin instance: a disable/re-enable or an
  // upgraded Host must not serve values collected by the previous instance.
  let cache = null;
  let inflight = null;
  let activeController = null;
  let disposed = false;
  let generation = 0;

  const readModelInfo = async () => {
    if (disposed) throw new Error('model info route disposed');
    if (cache !== null && Date.now() - cache.at < CACHE_TTL_MS) return cache.items;
    if (inflight !== null) return inflight;

    const controller = typeof AbortController === 'function' ? new AbortController() : null;
    activeController = controller;
    let timer = null;
    const ownGeneration = ++generation;
    const request = Promise.race([
      collectModelInfo(ctx.llm, controller?.signal),
      new Promise((_, reject) => {
        timer = setTimeout(() => {
          try { controller?.abort(new Error('model info timeout')); } catch { /* ignore */ }
          reject(new Error('model info timeout'));
        }, MODEL_INFO_TIMEOUT_MS);
      }),
    ])
      .then((items) => {
        if (!disposed && ownGeneration === generation) cache = { at: Date.now(), items };
        return items;
      })
      .finally(() => {
        if (timer !== null) clearTimeout(timer);
        if (activeController === controller) activeController = null;
        if (inflight === request) inflight = null;
      });
    inflight = request;
    return request;
  };

  return ctx.effect(() => {
    const route = ctx.connection.fetch.register({
      path: ROUTE,
      methods: ['GET'],
      requestBody: 'buffered',
      fetch: async () => {
        try {
          return json({ ok: true, items: await readModelInfo() });
        } catch (error) {
          try { ctx.logger?.warn?.('[dsh-model-favorites] model info failed:', error); } catch { /* ignore */ }
          return json({ ok: false, error: 'model-info-unavailable' }, 500);
        }
      },
    });
    return () => {
      disposed = true;
      generation += 1;
      cache = null;
      inflight = null;
      try { activeController?.abort(new Error('model info route disposed')); } catch { /* ignore */ }
      activeController = null;
      try { if (typeof route === 'function') route(); } catch { /* ignore */ }
    };
  }, 'dsh-model-favorites: model info route');
}
