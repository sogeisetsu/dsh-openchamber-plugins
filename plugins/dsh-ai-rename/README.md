# dsh-ai-rename

[![DSH compatible | 0.4.x (>=0.4.0-rc.1)](https://img.shields.io/badge/DSH_compatible-0.4.x_%28%3E%3D0.4.0--rc.1%29-4D6BFE?style=flat-square&logo=deepseek&logoColor=white)](https://github.com/deepseek-ai/deepseek-harness)

Adds **AI rename** to the sidebar Session menu. One action, registered through
the Client menu service, appears both on row right-click and on the row's ellipsis
(`⋯`) button. It generates a short title from a fixed sample of recent turns
and writes it back as a user rename; the conversation itself is never changed.

## Sampling rule (hard requirement)

`index.js` → `selectTitleTurns(turns, random)`:

1. Keep the **last three** turns (`turns.slice(-3)`). A trailing turn that has
   not received `turn/end` yet takes its place here once it already contains a
   human `user/message` or assistant text, so the message just sent is usable
   while its reply is still streaming.
2. From the **older** turns only (`turns.slice(0, length - 3)`), Fisher–Yates
   shuffle and take **two** — fewer when fewer exist.
3. Deduplicate by turn number and sort by log sequence.

This is deliberately neither "last three only" nor "whole conversation".
`readTitleTurns()` folds the log into turns closed by `turn/end` plus the
trailing open turn once it carries user or assistant text; it skips synthetic
`user/message` context and keeps the final assistant text per turn. The helper
is a pure exported function so the sampling can be unit-tested with an injected
`random()` source. The prompt receives exactly these five (or fewer) turns plus
the current title.

## Wording, budget, and cleanup

The system prompt is an adaptation of OpenChamber `sessionTitle.ts`: one plain
line, 2–4 words / ≤40 characters, the session's dominant language spelled out
explicitly (`Output language: …` from up to the last three human messages), no
leading verb or `-ing`, no paths, file names, commit hashes or issue numbers, and
a closing request names the work it advances.

**Token budget (measured, not guessed).** A probe against the real providers
showed that reasoning models spend the entire output budget thinking before they
emit any text: with `maxTokens: 64` every attempt ended `finish: max-tokens` and
produced **no** text at all, which is why most renames failed. With 1024 tokens
the same route finishes and returns a title. The plugin therefore uses a ladder
of `[1024, 2048, 4096]`: it climbs the ladder only when the finish reason is
`max-tokens` (an empty result with any other finish stops as `empty-output`),
and it stops as soon as a title is produced.

The stream loop accepts `text-delta` (plus a third-party adapter's typed text
chunk), drops DSH's duplicate full-text `block-end`, and rejects every reasoning
chunk. `cleanTitle()` strips `<think>` blocks, takes the first non-empty line,
skipping a fence-only opening line, removes wrapping punctuation and Markdown
fences, and truncates to 40 Unicode characters.

Failures are reported by cause — `no-turns`, `no-model`, `not-found`,
`token-limit`, `provider-error`, `empty-output`, `timeout` — each with its own
localized message, instead of one generic "temporarily unavailable". The last
failure is recorded in `<dshHome>/plugin-data/dsh-ai-rename/last-error.json`
(route, finish reason, chunk types, error message; never conversation text).

## Runtime APIs used (all inspected/read from the installed DSH)

| Need | API | Evidence |
| --- | --- | --- |
| Menu row on right-click **and** ellipsis | `ctx.contextMenus.register({ id, target: 'session', order, observe, resolve })` | `dsh-client-ui-context-menu/src/client/types.ts`, `.../registry.ts`, `.../src/client/context-menus.tsx` of `dsh-client-ui-workspace` |
| Toast | `ctx.contextMenus.notify(text, success?)` | same package README / source |
| Menu-open-only availability check | async `resolve(target, signal)` + `observe` stores; a lightweight GET route | menu registry calls `resolve` on each opening; this plugin probes only there |
| Session history (live and cold) | Host `ctx.sessionQuery.readSession(sessionId)` | Host `Service.listService` catalog, `dsh-session-query` package |
| Title-source turns | `turn/end` closes a completed turn; a trailing open turn with user or assistant text is also used; `user/message`, `assistant/message`, `request/header` carry content and route | `dsh-session/src/known-event-types.ts`, `dsh-session/src/types.ts`, `dsh-session-query/src/index.ts` (live-preferred read) |
| LLM call | `ctx.llm.prepareCall({ provider, model, maxTokens }, signal)` → `call.stream({ ...config, messages, system, sessionId, purpose, signal })` | `dsh-session-title-llm/src/index.ts` (DSH's own title provider) |
| Model route | latest assistant/request-header route, then `ctx.get('agentDefaultModel').currentSelection()` | `dsh-agent-default-model/src/index.ts` |
| Durable rename | live: `ctx.sessionTitle.rename(session, title)`; cold: `ctx.sessionController.rename({ sessionId, title })` (Remote rename resumes the Agent) | Host `Service.listService` catalog, `dsh-api-session-controller/src/commands.ts` |
| Client → Host | `ctx.connection.fetch.register({ path, methods, requestBody, fetch })` + same-origin `fetch('api/...')` | built-in `dsh-experimental-inspector` host/client sources |
| Row progress mark | `sidebar.session.row.leading` + `sidebar.session.row.trailing` + `sidebar.session.row.hover` list slots, owner prop `{ sessionId }` | `dsh-client-ui-workspace/src/client/contract/slots.ts`, `.../src/client/rows/Rows.tsx` (row seats) and `dsh-client-ui-schedule/src/client/SessionScheduleMark.tsx` / `SessionScheduleHover.tsx` (occupant patterns) |
| Run-bound start banner | `shell.overlay` root list slot; the banner positions itself `fixed` with the toast tokens | `dsh-client-ui-layout` slot declaration; `dsh-client-ui-context-menu/src/client/index.ts` registers its `MenuOverlay` in the same slot; `dsh-client-ui-primitives/src/Toast.module.css` for the surface tokens |

### Why not the other menu slots

`contextMenu.content` is a **keyed React row slot** owned by the workspace
adapter, and `sidebar.workspaces.session.menu.item` is the **legacy list slot**
for external React rows (rendered before Archive). DSH's v0.2.1-rc.2 context-menu
upgrade guide says new actions must use `ctx.contextMenus.register`; the legacy
slots do not receive the shared right-click/ellipsis target contract. Using the
data contribution is what makes one registration serve both gestures. This
plugin still draws its own original glyph by registering a `contextMenu.icon`
slot entry.

## Progress indicator (why it uses three seats)

DSH's Session row has one 16px leading cell. It shows the row's own status dot —
a grey rotating ring while the model runs — and **replaces** the
`sidebar.session.row.leading` slot whenever that dot is active. A rename that is
in flight exactly then used to be invisible: the old mark spun in the leading
cell, so it either never mounted (row running) or, when it did mount, reused the
same rotating-ring motion as the running dot, which made the two states read as
one.

The mark therefore:

1. Uses a **pulsing, brand-coloured sparkle**, not a ring. DSH's running
   indicator is a rotating grey ring; the shape, colour and motion differ on
   every axis, so the two can be told apart at a glance. `prefers-reduced-motion`
   drops the pulse instead of the mark.
2. Registers in the **leading seat** for quiet rows and in the **trailing seat**
   for rows whose status dot occupies the leading cell (model streaming, pending
   approval/question, unread stop). The trailing copy is drawn one step larger
   with a soft brand halo behind it, because it is the copy shown while the
   model streams. A `:has()` rule on the row's `data-row-key` hides the trailing
   copy while the leading copy is mounted, so only one mark is ever visible.
3. Adds the same outcome as a **line in the row hover card**, because the
   trailing seat is hidden while the row is hovered — the pointer position right
   after picking a menu action. The hover card is the one surface that is
   visible exactly in that moment.
4. Shows a **run-bound start banner** (`正在 AI 重命名…`) in the shell overlay,
   using the same surface tokens as a DSH toast. It is removed the moment the run
   settles, so a generation that finishes in under a second leaves no stale
   notice behind; a run that lasts longer drops it after the same four-second
   window. The menu-service notice (`ctx.contextMenus.notify`) has no dismiss
   API, which is why this is an overlay entry rather than a built-in toast.

Success stays a green check and failure a red mark; both keep their localized
tooltip/aria-label, and the hover-card line spells the state out in words.

### Why the seats cannot be merged

- Leading alone: not mounted while the row's own status is active.
- Trailing alone: hidden on hover/focus/menu-open and sits after the timestamp,
  so it would disappear precisely when the action was just picked.
- Hover card alone: only mounted while the card is open (800ms hover delay).

## Behaviour and limits

- **Model**: no separate "small model" configuration was verifiable. The plugin
  follows the most recent assistant message's provider/model, then the session
  `request/header` route, then DSH's configured default model
  (`agentDefaultModel.currentSelection()`). If none resolves, the menu item is
  disabled with a hint and no model call is made.
- **In-progress turns**: the availability probe and title generation use the
  trailing open turn as soon as its user message is recorded, without waiting
  for `turn/end`. A message that is still queued before the driver starts its
  step is not yet a `user/message` event, so it becomes available when that
  step begins; a turn that has not started (or has no user or assistant text)
  still reports `no-turns`.
- **Concurrency**: a monotonically increasing `runId` and a per-session
  `AbortController` live in `index.js` (`generate`). A newer run aborts the older
  one, and a stale result never reaches `applyTitle`. The Client also ignores a
  response whose `runId` is no longer current.
- **Failure**: the title is applied only after a non-empty cleaned title is
  produced. Any earlier failure leaves the original title untouched and shows a
  localized toast. Pending state is projected onto the row and its hover card as
  described above, and the menu row reads "AI renaming…" while the menu is open.
- **Availability**: the status probe runs when the menu opens; if it is slow or
  fails, the action stays enabled rather than disappearing.
- **Scope**: Web/Desktop only (the feature needs a Client half). Only the title
  is changed; sessions, contents and forks are untouched.

### Unverified items

- The cold-session rename path (`ctx.sessionController.rename`) has not been
  exercised on a session that is not currently open; live sessions use
  `ctx.sessionTitle.rename`.
- Clicking AI rename in the running Desktop UI while a reply is still streaming
  has not been observed directly; the folding, status probe, and generation
  paths are covered by `tests/rename.test.mjs`.
- Model behavior across providers is tested against the route a session actually
  used; a route whose provider has since been removed will surface as
  `provider-error`.

## Files

| Path | Purpose |
| --- | --- |
| `index.js` | Host routes, turn sampling, title prompt/call/cleanup, rename. |
| `client.js` | Session menu action, icon, status probe, row/hover progress mark, toasts. |
| `cordis.patch.yml` | Single insert row. |
| `locale/en.json`, `locale/zh.json` | Plugin Manager metadata. Visible UI strings live in `client.js` and go through `ctx.locale`. |
| `icon.svg` | Original bundle artwork. |
| `docs/DETAIL.md` | Detail-page copy. |
| `docs/DETAIL.zh.md` | Chinese detail-page copy. |
| `tests/rename.test.mjs` | Regression tests for turn folding, sampling, status, and generation (not packaged). |

## License

MIT — see the repository [LICENSE](../../LICENSE).
