/**
 * dsh-ai-rename — Host half.
 *
 * Owns the two Client-callable HTTP routes, the session-log sampling, the
 * auxiliary title request, and the durable rename. No Harness package is
 * imported: every API is reached through the Cordis context so the bundle keeps
 * working across DSH versions that keep these service signatures.
 */

/** Host services this bundle reads through its Context. */
export const inject = [
  'connection',
  'llm',
  'sessions',
  'sessionController',
  'sessionQuery',
  'sessionTitle',
];

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

/** Namespace used for both routes. */
const ROUTE = '/api/dsh-ai-rename';

/** How many most-recent title-source turns are always kept. */
const RECENT_COUNT = 3;
/** How many additional turns are drawn at random from the older remainder. */
const RANDOM_OLDER_COUNT = 2;
/** Hard character cap applied after the model answers. */
const MAX_TITLE_CHARS = 40;
/**
 * Output-token ladder for the auxiliary title call.
 *
 * A probe against the real providers showed the first budget must cover the
 * model's private reasoning: with 64 tokens a reasoning model spends the whole
 * budget thinking and emits no text at all (`finish: max-tokens`). 1024 lets the
 * same route finish and produce a title, so every retry only ever increases this
 * budget.
 */
const TITLE_TOKEN_BUDGETS = [1024, 2048, 4096];
/** End-to-end deadline for the whole title generation (all attempts). */
const TITLE_TIMEOUT_MS = 90_000;

/** Count CJK characters per script so a mixed message still picks its dominant language. */
function scriptCounts(text) {
  const cjk = (text.match(/[\u4e00-\u9fff]/g) ?? []).length;
  const kana = (text.match(/[\u3040-\u30ff]/g) ?? []).length;
  const hangul = (text.match(/[\uac00-\ud7af]/g) ?? []).length;
  const latin = (text.match(/[A-Za-z]/g) ?? []).length;
  return { cjk, kana, hangul, latin };
}

/** Explicit output language, derived from up to the last three human messages. */
function languageInstruction(turns) {
  const texts = [];
  for (let i = turns.length - 1; i >= 0 && texts.length < 3; i -= 1) {
    if (typeof turns[i].user === 'string' && turns[i].user.trim() !== '') texts.push(turns[i].user);
  }
  const total = { cjk: 0, kana: 0, hangul: 0, latin: 0 };
  for (const text of texts) {
    const counts = scriptCounts(text);
    total.cjk += counts.cjk;
    total.kana += counts.kana;
    total.hangul += counts.hangul;
    total.latin += counts.latin;
  }
  if (total.hangul > 0 && total.hangul >= total.cjk && total.hangul >= total.kana) {
    return 'Output language: Korean. Write the title in Korean.';
  }
  if (total.kana > 0 && total.kana >= total.cjk) {
    return 'Output language: Japanese. Write the title in Japanese.';
  }
  if (total.cjk > 0) return 'Output language: Simplified Chinese. Write the title in Simplified Chinese.';
  return 'Output language: the language of the most recent user message.';
}

/** Title wording adapted from OpenChamber's `sessionTitle.ts` system prompt. */
function systemPrompt(turns) {
  return [
    'Create a concise title for an AI coding-assistant session from the supplied turns.',
    'Return only the title on one line: plain natural language, no quotes, prefix, explanation, Markdown, XML, paths or code.',
    `Use 2-4 words and at most ${MAX_TITLE_CHARS} characters.`,
    languageInstruction(turns),
    'The latest turn may still be in progress; its user message is valid source material for the title.',
    'Do not start with a verb or an -ing form; name the work or subject instead of the action of naming it.',
    'Do not include file names, paths, function names, commit hashes, issue numbers or tool output.',
    'If the latest request is a closing step such as "commit and push" or "summarize", name the work that step advances, not the step itself.',
    'If the turns give little to name, still return a short best-effort title instead of explaining.',
  ].join('\n');
}

/** Reasons surfaced to the Client; also used as stable error codes. */
const REASON = {
  NO_TURNS: 'no-turns',
  NO_MODEL: 'no-model',
  NOT_FOUND: 'not-found',
  TOKEN_LIMIT: 'token-limit',
  PROVIDER_ERROR: 'provider-error',
  EMPTY_OUTPUT: 'empty-output',
  TIMEOUT: 'timeout',
  FAILED: 'generate-failed',
};

/** Where the last failure is recorded (route and stream facts only, never session text). */
function errorLogPath() {
  const home = process.env.DSH_HOME ?? path.join(os.homedir(), '.dsh');
  return path.join(home, 'plugin-data', 'dsh-ai-rename', 'last-error.json');
}

/** Record one failure for later diagnosis; never throws. */
function recordFailure(details) {
  try {
    const file = errorLogPath();
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, `${JSON.stringify({ at: new Date().toISOString(), ...details }, null, 2)}\n`, 'utf8');
  } catch { /* diagnostics must never change the result */ }
}

/** In-flight auxiliary runs, keyed by session id. */
const runs = new Map();

/** Read the latest `session/title` text from a log snapshot without a live Session. */
function foldTitle(logSnapshot) {
  const events = Array.isArray(logSnapshot?.events) ? logSnapshot.events : [];
  for (let i = events.length - 1; i >= 0; i -= 1) {
    const event = events[i]?.event ?? events[i];
    if (event?.type !== 'session/title') continue;
    const title = event.data?.title;
    return typeof title === 'string' ? title : '';
  }
  return '';
}

/** Join text blocks of a message payload without guessing their nesting. */
function textOf(content) {
  if (typeof content === 'string') return content;
  if (!Array.isArray(content)) return '';
  const parts = [];
  for (const block of content) {
    if (typeof block === 'string') { parts.push(block); continue; }
    if (block === null || typeof block !== 'object') continue;
    if (typeof block.text === 'string') parts.push(block.text);
    else if (typeof block.content === 'string') parts.push(block.content);
  }
  return parts.join('\n').trim();
}

/** Whether a `user/message` came from the human, not injected context. */
function isHumanMessage(data) {
  const kind = data?.source?.kind ?? data?.source;
  if (kind === undefined || kind === null || kind === '') return true;
  return kind === 'human' || kind === 'user' || kind === 'direct' || kind === 'prompt';
}

/** Read `provider`/`model` from any of the shapes used by assistant events. */
function routeOf(data) {
  if (data === null || typeof data !== 'object') return undefined;
  // Assistant events carry the route on `message.source` (ModelMessageSource),
  // while request headers and some snapshots keep it at the top level.
  const candidates = [
    data, data.message, data.message?.source, data.source,
    data.header, data.header?.config, data.model, data.selection, data.modelSelection,
  ];
  for (const item of candidates) {
    if (item === null || typeof item !== 'object') continue;
    const provider = item.provider;
    const model = item.model;
    if (typeof provider === 'string' && provider.length > 0
      && typeof model === 'string' && model.length > 0) return { provider, model };
  }
  return undefined;
}

/**
 * Fold raw session events into turns usable as title source. Turns closed by
 * `turn/end` are included, and so is a trailing open turn that already carries
 * user or assistant text: a user message is persisted once its reply starts,
 * so it can name the session while that reply is still streaming. Synthetic
 * context messages are skipped.
 * @param logSnapshot - value returned by `sessionQuery.readSession`.
 * @returns ordered turns plus the original event list for model-route lookup.
 */
export function readTitleTurns(logSnapshot) {
  const events = Array.isArray(logSnapshot?.events)
    ? logSnapshot.events
    : Array.isArray(logSnapshot?.snapshot?.events) ? logSnapshot.snapshot.events : [];
  const turns = [];
  let current;
  for (const envelope of events) {
    const event = envelope?.event ?? envelope;
    const type = event?.type;
    const data = event?.data ?? {};
    const seq = typeof event?.seq === 'number' ? event.seq : turns.length;
    if (type === 'turn/start') {
      current = { turn: data.turn, seq, user: '', assistant: '', route: undefined };
      continue;
    }
    if (type === 'user/message' || type === 'assistant/message' || type === 'request/header') {
      current ??= { turn: data.turn, seq, user: '', assistant: '', route: undefined };
      if (type === 'user/message' && isHumanMessage(data)) {
        const text = textOf(data.content);
        if (text !== '') current.user += (current.user === '' ? '' : '\n') + text;
      } else if (type === 'assistant/message') {
        const text = textOf(data.content ?? data.message?.content);
        if (text !== '') current.assistant += (current.assistant === '' ? '' : '\n') + text;
      }
      current.route ??= routeOf(data);
      continue;
    }
    if (type === 'turn/end' && current !== undefined) {
      current.endSeq = seq;
      if (current.user !== '' || current.assistant !== '') turns.push(current);
      current = undefined;
    }
  }
  if (current !== undefined && (current.user !== '' || current.assistant !== '')) {
    turns.push(current);
  }
  return { turns, events };
}

/**
 * The hard sampling rule: last three title-source turns plus two turns drawn at
 * random from everything older. Exposed for direct unit testing.
 * @param turns - title-source turns in log order.
 * @param random - injectable [0,1) source; defaults to Math.random.
 * @returns deduplicated turns in log order.
 */
export function selectTitleTurns(turns, random = Math.random) {
  const list = Array.isArray(turns) ? turns : [];
  const recent = list.slice(-RECENT_COUNT);
  const recentIds = new Set(recent.map(turn => turn.turn));
  const older = list.length > RECENT_COUNT ? list.slice(0, list.length - RECENT_COUNT) : [];
  const pool = older.filter(turn => !recentIds.has(turn.turn));
  for (let i = pool.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    const swap = pool[i];
    pool[i] = pool[j];
    pool[j] = swap;
  }
  const seen = new Set();
  return [...recent, ...pool.slice(0, RANDOM_OLDER_COUNT)]
    .filter(turn => {
      if (seen.has(turn.turn)) return false;
      seen.add(turn.turn);
      return true;
    })
    .sort((left, right) => (left.seq ?? 0) - (right.seq ?? 0));
}

/** Excerpt one field so a long turn cannot blow the auxiliary input budget. */
function excerpt(text, limit = 1200) {
  const value = String(text ?? '');
  return value.length <= limit ? value : `${value.slice(0, limit)}…`;
}

/** Build the model input: a title prompt plus exactly the sampled turns. */
function buildInput(turns, currentTitle) {
  return [
    `Current title: ${excerpt(currentTitle, 200) || '(none)'}`,
    `Turns used for this title (${turns.length}): ${JSON.stringify(turns.map((turn, index) => ({
      index: index + 1,
      turn: turn.turn,
      user: excerpt(turn.user),
      assistant: excerpt(turn.assistant),
    })))}`,
  ].join('\n');
}

/** Remove reasoning tags, Markdown wrapping and extra lines from model output. */
export function cleanTitle(raw) {
  const lines = String(raw ?? '')
    .replace(/<think>[\s\S]*?<\/think>/gi, ' ')
    .replace(/<\/?think>/gi, ' ')
    .split(/\r?\n/)
    .map(line => line.trim())
    .filter(line => line.length > 0);
  // A fenced block puts its opening fence on a line of its own before the title.
  const fenced = /^```[A-Za-z]*$/.test(lines[0] ?? '');
  let text = fenced ? (lines[1] ?? '') : (lines[0] ?? '');
  text = text.replace(/^```[A-Za-z]*\s*|\s*```$/g, '')
    .replace(/^[\s"'*_`>#]+|[\s"'*_`>#]+$/g, '')
    .replace(/[*`]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  return Array.from(text).slice(0, MAX_TITLE_CHARS).join('').trimEnd();
}

/**
 * Collect only final text deltas from a stream chunk.
 *
 * DSH streams `{ type: 'text-delta', text }` and `{ type: 'reasoning-delta',
 * text }` through the same `text` field. Reasoning is private deliberation and
 * often repeats the instruction wording; concatenating it made generated titles
 * read like prompt fragments. Never fold reasoning chunks into the title.
 */
export function chunkText(chunk) {
  if (typeof chunk === 'string') return chunk;
  if (chunk === null || typeof chunk !== 'object') return '';
  // DSH's first-party adapters emit both incremental `text-delta` and a final
  // `block-end` with the whole text; taking both duplicates the title. Other
  // adapters may use their own typed text chunk, so accept a plain `text` field
  // for those while still rejecting reasoning and DSH's full-text block-end.
  if (chunk.type === 'block-end' || chunk.type === 'block-start'
    || chunk.type === 'reasoning-delta' || chunk.type === 'reasoning'
    || chunk.type === 'usage' || chunk.type === 'finish') return '';
  if (typeof chunk.text === 'string') return chunk.text;
  if (typeof chunk.delta === 'string') return chunk.delta;
  if (chunk.delta !== null && typeof chunk.delta === 'object' && typeof chunk.delta.text === 'string') {
    return chunk.delta.text;
  }
  if (Array.isArray(chunk.content)) return textOf(chunk.content);
  return '';
}

/** Read the session log once; tolerate a missing session. */
async function readSession(ctx, sessionId) {
  try {
    return await ctx.sessionQuery.readSession(sessionId);
  } catch (error) {
    const code = error?.code ?? error?.data?.code;
    if (code === 'SESSION_QUERY_SESSION_NOT_FOUND' || /not found/i.test(String(error?.message))) return undefined;
    throw error;
  }
}

/** Pick the route of the most recent assistant message, else the configured default. */
async function resolveModel(ctx, events, turns) {
  for (let i = turns.length - 1; i >= 0; i -= 1) {
    if (turns[i].route !== undefined) {
      return { ...turns[i].route, source: 'recent-assistant-message' };
    }
  }
  for (let i = events.length - 1; i >= 0; i -= 1) {
    const event = events[i]?.event ?? events[i];
    if (event?.type !== 'request/header') continue;
    const route = routeOf(event.data);
    if (route !== undefined) return { ...route, source: 'session-request-header' };
  }
  const defaults = ctx.get('agentDefaultModel');
  const selection = defaults?.currentSelection?.();
  if (selection?.provider && selection?.model) {
    return { provider: selection.provider, model: selection.model, source: 'default-model' };
  }
  return undefined;
}

/** Apply a generated title; live sessions take the direct projection path. */
async function applyTitle(ctx, sessionId, title) {
  const live = ctx.sessions?.get?.(sessionId);
  if (live !== undefined && typeof ctx.sessionTitle?.rename === 'function') {
    ctx.sessionTitle.rename(live, title);
    return;
  }
  if (typeof ctx.sessionController?.rename === 'function') {
    // Remote rename resumes a cold Agent first, then appends `session/title`.
    await ctx.sessionController.rename({ sessionId, title });
    return;
  }
  throw new Error('no session-title write path is mounted');
}

/**
 * Run one auxiliary title call and report what the stream actually contained.
 * @returns raw text (text deltas only), terminal finish kind, and chunk types.
 */
async function runTitleCall(ctx, sessionId, route, sampled, currentTitle, maxTokens, signal) {
  const call = await ctx.llm.prepareCall(
    { provider: route.provider, model: route.model, maxTokens },
    signal,
    // Auxiliary title calls ask for the least reasoning effort when the route
    // advertises one, so the budget goes to visible text.
    (controls, model) => {
      const effort = model?.reasoning?.efforts?.[0]?.id;
      return effort === undefined ? controls : { ...controls, reasoningEffort: effort };
    },
  );
  let text = '';
  let finishKind = 'unknown';
  const kinds = [];
  for await (const chunk of call.stream({
    ...call.config,
    messages: [{
      id: globalThis.crypto?.randomUUID?.() ?? `dsh-ai-rename-${sessionId}-${maxTokens}`,
      role: 'user',
      content: [{ type: 'text', text: buildInput(sampled, currentTitle) }],
      // Same auxiliary source kind DSH's own session-title providers use.
      source: { kind: 'dsh-session-title-llm' },
    }],
    system: systemPrompt(sampled),
    sessionId,
    purpose: 'session-title',
    signal,
  })) {
    const kind = chunk && typeof chunk === 'object' ? String(chunk.type ?? 'untyped') : typeof chunk;
    if (kinds.length < 40) kinds.push(kind);
    if (kind === 'finish') finishKind = String(chunk.reason?.kind ?? 'unknown');
    text += chunkText(chunk);
  }
  return { text, finishKind, kinds };
}

/** Generate and apply one title, honouring per-session run versions. */
async function generate(ctx, sessionId, runId) {
  const previous = runs.get(sessionId);
  previous?.controller.abort();
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), TITLE_TIMEOUT_MS);
  runs.set(sessionId, { runId, controller, timeout });
  let lastAttempt;
  let attempts = 0;
  try {
    const log = await readSession(ctx, sessionId);
    if (log === undefined) return { ok: false, error: REASON.NOT_FOUND };
    const { turns, events } = readTitleTurns(log);
    if (turns.length === 0) return { ok: false, error: REASON.NO_TURNS };
    const route = await resolveModel(ctx, events, turns);
    if (route === undefined) return { ok: false, error: REASON.NO_MODEL };

    const sampled = selectTitleTurns(turns);
    // The current title always comes from the log snapshot we already read.
    // Calling the title service needs a *live* Session object, and asking it
    // about a cold Session crashed the whole rename (snapshotEvents of
    // undefined), which is why cold sessions failed while open ones worked.
    const currentTitle = foldTitle(log);

    // Each attempt either yields a usable title or increases the budget; the
    // probe showed a reasoning model can consume a small budget entirely before
    // emitting any text, which is why this ladder exists.
    for (const budget of TITLE_TOKEN_BUDGETS) {
      const attempt = await runTitleCall(
        ctx, sessionId, route, sampled, currentTitle, budget, controller.signal,
      );
      attempts += 1;
      lastAttempt = attempt;
      const title = cleanTitle(attempt.text);
      if (title !== '') {
        const current = runs.get(sessionId);
        if (current === undefined || current.runId !== runId || controller.signal.aborted) {
          return { ok: false, stale: true };
        }
        await applyTitle(ctx, sessionId, title);
        return { ok: true, title, model: `${route.provider}/${route.model}`, attempts };
      }
      if (attempt.finishKind !== 'max-tokens') break;
    }

    const reason = lastAttempt?.finishKind === 'max-tokens'
      ? REASON.TOKEN_LIMIT
      : REASON.EMPTY_OUTPUT;
    recordFailure({
      sessionId,
      route: { provider: route.provider, model: route.model },
      reason,
      finish: lastAttempt?.finishKind,
      chunks: lastAttempt?.kinds,
      budgets: TITLE_TOKEN_BUDGETS.slice(0, attempts),
    });
    return { ok: false, error: reason };
  } catch (error) {
    if (controller.signal.aborted) {
      // An abort caused by our own deadline is a timeout, not a user supersession.
      if (runs.get(sessionId)?.runId === runId) {
        recordFailure({ sessionId, reason: REASON.TIMEOUT, finish: lastAttempt?.finishKind, chunks: lastAttempt?.kinds });
        return { ok: false, error: REASON.TIMEOUT };
      }
      return { ok: false, stale: true };
    }
    const message = String(error?.message ?? error);
    recordFailure({
      sessionId,
      reason: REASON.PROVIDER_ERROR,
      message,
      finish: lastAttempt?.finishKind,
      chunks: lastAttempt?.kinds,
    });
    return { ok: false, error: REASON.PROVIDER_ERROR, detail: message };
  } finally {
    clearTimeout(timeout);
    if (runs.get(sessionId)?.controller === controller) runs.delete(sessionId);
  }
}

/** Build a JSON response for the shared fetch carrier. */
function json(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8' },
  });
}

/** Host registration: two small same-origin routes and their cleanup. */
export function apply(ctx) {
  const stopStatus = ctx.effect(() => ctx.connection.fetch.register({
    path: `${ROUTE}/status`,
    methods: ['GET'],
    requestBody: 'buffered',
    fetch: async request => {
      const sessionId = new URL(request.url).searchParams.get('sessionId') ?? '';
      if (sessionId === '') return json({ available: false, reason: REASON.NOT_FOUND }, 400);
      try {
        const log = await readSession(ctx, sessionId);
        if (log === undefined) return json({ available: false, reason: REASON.NOT_FOUND });
        const { turns, events } = readTitleTurns(log);
        if (turns.length === 0) return json({ available: false, turns: 0, reason: REASON.NO_TURNS });
        const route = await resolveModel(ctx, events, turns);
        return json({
          available: route !== undefined,
          turns: turns.length,
          ...route === undefined ? { reason: REASON.NO_MODEL } : { modelSource: route.source },
        });
      } catch (error) {
        return json({ available: false, reason: REASON.FAILED, detail: String(error?.message ?? error) });
      }
    },
  }), 'ai-rename: status route');

  const stopGenerate = ctx.effect(() => ctx.connection.fetch.register({
    path: `${ROUTE}/generate`,
    methods: ['POST'],
    requestBody: 'buffered',
    fetch: async request => {
      let payload;
      try { payload = await request.json(); } catch { return json({ ok: false, error: REASON.FAILED }, 400); }
      const sessionId = typeof payload?.sessionId === 'string' ? payload.sessionId : '';
      const runId = payload?.runId;
      if (sessionId === '' || typeof runId !== 'number') {
        return json({ ok: false, error: REASON.FAILED }, 400);
      }
      return json(await generate(ctx, sessionId, runId));
    },
  }), 'ai-rename: generate route');

  return () => {
    stopStatus();
    stopGenerate();
    for (const run of runs.values()) {
      clearTimeout(run.timeout);
      run.controller.abort();
    }
    runs.clear();
  };
}
