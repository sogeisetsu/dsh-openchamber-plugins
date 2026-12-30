# Markdown table copy button

[![DSH compatible | 0.4.x (>=0.4.0-rc.1)](https://img.shields.io/badge/DSH_compatible-0.4.x_%28%3E%3D0.4.0--rc.1%29-4D6BFE?style=flat-square&logo=deepseek&logoColor=white)](https://github.com/deepseek-ai/deepseek-harness)

English | [中文](README.zh.md)

![Overview: table copy buttons and the answer timing footer](docs/overview.png)

Adds a small two-button toolbar at the top-right of every Markdown table in an
assistant reply and in the right-sidebar Markdown file preview:

- **Copy** copies **only that table** as Markdown text, so it pastes cleanly into
  documents, issues, or spreadsheets without the surrounding explanation.
- **Copy as image** paints the rendered table onto a canvas as a 2x PNG image,
  using the page's effective background and the table's own fonts, colours,
  borders, and alignment, and writes that PNG to the clipboard.

Each button shows a spinner while it works, turns into a check mark for 2 seconds
on success, or a cross when the clipboard write fails.

The bundle ships four components, each with its own display title, description
and icon:

- `markdown-table-to-clipboard` (the package root) owns the table copy buttons
  in assistant replies and the sidebar Markdown preview.
- `answer-footer` adds the answer footer to every finalized assistant answer:
  the turn's duration in the Chat header's exact format (full seconds, for
  example `2m 5s` / `2分5秒`) beside the usage and clock facts, clickable to
  open a timing breakdown, plus a picture button that copies the closing answer
  as a PNG image.
- `hide-message-feedback` adds a Session preferences setting that hides the like
  and dislike buttons under assistant answers.
- `markdown-table-linebreaks` renders literal `<br>`, `<br/>`, and `<br />`
  tags inside Markdown table cells in assistant replies and the right-sidebar
  Markdown preview as line breaks.

This is the DSH port of the table tool of the backlog idea in
[`todo/table-copy-button.md`](../../todo/table-copy-button.md); the reference
behaviour is OpenChamber's `MarkdownTable` controls.

## Contents

- [Requirements and compatibility](#requirements-and-compatibility)
- [Install](#install)
- [Usage](#usage)
- [Settings](#settings)
- [Limits and data safety](#limits-and-data-safety)
- [How it works](#how-it-works)
- [Development checks](#development-checks)
- [Uninstall](#uninstall)
- [License](#license)

## Requirements and compatibility

- DSH `^0.4.0-rc.1` with the shipped Chat view (see `engines.dsh`).
- The plugin is Client-only: installing or updating it does not need a DSH
  restart. There are no Host routes and no filesystem storage; all four Host
  halves are empty stubs so the package enters the Client boot graph. The only
  saved state is the hide-feedback preference in this browser profile's
  `localStorage`.
- DSH renders raw Markdown HTML as literal text, so table-cell line breaks are a
  DOM post-process over literal `<br>` tags rather than a Markdown parser
  feature. If a future DSH renderer exposes table-level Markdown hooks, this
  component can move to them or be removed.
- The answer footer subscribes to the Session binding's `eventSource` (through
  the Client `sessions` service, resolved lazily) to fold durable Assistant
  events into model, first-token, and generation timings and output-token
  counts; when that service or window is absent it falls back to the Chat
  snapshot's timing and usage on DSH <= 0.3.0-rc.1. The duration itself comes
  from the turn's `turn/start` and `turn/end` times, falling back to
  `snapshot.timeline.turns` (or `snapshot.legacy.turnTimings` on DSH
  <= 0.3.0-rc.1).
- The footer actions use the Chat `conversation.chat.assistant-actions` slot; a
  DSH version without that slot still gets the table buttons. The hide-feedback
  component uses the `settings.general.group.display.item` slot; a DSH version
  without it keeps the table and footer features.
- Each subcomponent row exports its own `locale/*.json` display metadata and
  icon, so the Plugins page shows a title and description for every row.

## Install

```sh
dsh plugin --profile <profile> add dsh-markdown-table-to-clipboard@0.6.3
```

Or install the release tarball from
<https://github.com/sogeisetsu/dsh-openchamber-plugins/releases> by passing the
downloaded `.tgz` path to the same command. Requires DSH `^0.4.0-rc.1`;
the plugin is Client-only, so installing or updating it does not need a DSH
restart.

## Usage

- Hover a table in an assistant reply or in the right-sidebar Markdown file
  preview (or reach it with the keyboard); the toolbar appears at its
  top-right corner. Hovering a button shows its hint ("Click to copy this table"
  for Markdown, "Copy table as image" for PNG). On touch devices (`hover: none`)
  it is always visible.
- Click the copy icon to copy the table as Markdown text, or the picture icon to
  copy it as a PNG image. Both are built in the browser from the rendered
  cells; nothing leaves the machine.
- Regenerating/streaming is safe: while a reply streams (or the preview is
  still loading pages), the button copies the table as currently rendered.
- A table cell written with literal `<br>` (or `<br/>` / `<br />`) displays
  each piece on its own line. Inline code, preformatted text, buttons, and the
  plugin's own toolbar keep `<br>` literal. Unloading the bundle restores the
  literal tag.
- Every finalized assistant answer gets a footer beside the usage facts: a
  clock-icon **Duration** pill (English label "Duration", Chinese "用时") in the
  Chat turn header's exact format, with the same label as its hint and
  accessible name. On narrow footers only the label is hidden, so the time
  stays readable. Click it to open the timing breakdown.
- The picture button in the footer copies the closing assistant answer
  (headings, paragraphs, lists, code blocks, tables, math, images and inline
  SVG), not reasoning content, tool calls, or the plugin's own toolbars. The
  export uses the page's effective background, the live column width, and a 2x
  PNG canvas (scaled down near the 16384 px limit). Wide tables and code widen
  the image instead of being clipped; images that cannot be fetched fall back to
  their alt text. Inline code pills and file-link buttons keep their
  content-fitted width and height rather than freezing the live used box, so
  their text and icons stay together instead of wrapping or spilling after SVG
  rasterization.
- The copy buttons spin while the clone and canvas are being built, then flash
  the check mark or failure cross. The render starts after the busy state has
  had a paint, so the spinner is visible. The footer picture button needs the
  closing answer's Chat seat to be mounted; a missing seat or unavailable
  `ClipboardItem` shows the failure cross.
- Stopped, interrupted, and failed turns hide the duration the same way the
  shipped Chat header does; it is shown only for completed turns with a
  renderable answer.

Out of scope (by design): CSV/TSV formats, table download, tables in reasoning
content, tool results, spreadsheet/PDF/Office previews, product UI, and preview
popups.

## Settings

Open **Settings → Session preferences → Message feedback buttons** and tick
**Hide like and dislike buttons** to hide the thumbs-up and thumbs-down controls
in assistant footers; untick to restore them.

- The preference is stored in this browser profile's `localStorage` under
  `dsh.markdown-table-to-clipboard.hide-feedback.v1`, is off by default, applies
  immediately to already-rendered and future answers, and does not sync across
  devices.
- All four components' browser halves ship in the package's `client.js`; their
  Host halves are no-op rows.

## Limits and data safety

The plugin reads rendered DOM in the browser and writes Markdown text or a PNG
image straight to the clipboard; no content is uploaded, and no Host routes or
filesystem storage are used. The only persisted value is the hide-feedback
preference in `localStorage`.

### Scope and DOM seams

The DSH Chat contracts expose no table-level slot (the only Markdown seat,
`conversation.chat.markdown.fence`, intercepts code fences), so the DOM seams
are verified against the shipped `0.4.0-rc.1` sources:

- Scope: the nearest `[data-chat-flow-kind]` ancestor must be
  `assistant-step` (ChatNodeSeat). User messages render plain text (no
  `<table>` is ever produced) and tool results live under `tool-call`, so
  both stay undecorated.
- Preview scope: any `<table>` inside `[data-document-markdown]`, the wrapper
  the shipped sidebar document preview puts around its Markdown body.
  Markdown tables there get the same two buttons; spreadsheet, PDF, Office,
  and code previews do not use that renderer and stay undecorated.
- Reasoning exclusion: grouped seats carry
  `data-chat-group-part="reasoning"`; ungrouped reasoning renders through the
  compact Markdown variant (`data-markdown-variant="compact"`). Both are
  skipped.
- Compat: module class hashes (e.g. `tableScroll`) are build-specific and
  deliberately not used as selectors.
- Line breaks: only literal `<br>`, `<br/>`, and `<br />` tags in the scoped
  table cells are converted. The cell is marked and styled with
  `white-space: pre-line`; copied Markdown emits `<br>` for cell line breaks,
  table PNG cell runs split at newlines, and the copied answer clone expands
  marked cells into real `<br>` nodes. Arbitrary Markdown HTML is not parsed.
  Because DSH puts raw HTML and decoded entities in the same literal text,
  `&lt;br&gt;` is treated like `<br>`; inline code and preformatted text are
  the supported ways to keep the tag visible.
- The subcomponent rows are display metadata in the Plugins page. Disabling
  only the `markdown-table-linebreaks` row removes that entry but does not
  unload the shared browser scan; unload or disable the bundle to restore
  literal `<br>` text. Likewise, disabling only `hide-message-feedback` removes
  the component entry while the client half still owns the preference.

A DSH upgrade that renames these seams fails soft — no buttons appear and
messages are unaffected. Uninstalling the plugin removes every caption it
inserted and restores any rewritten table-cell `<br>` text.

### Not the same as

- `dsh-table-copy` (community): hover toolbar on **every** Markdown table,
  with PNG image export. This plugin targets assistant replies and the
  right-sidebar Markdown preview and copies Markdown text (preserving links)
  or a PNG image to the clipboard, with no file download or preview surface.
- `dsh-plugin-table-zoom` (community): an oversized-table preview popup with
  copy. This plugin adds no preview surface.

## How it works

Client-only. A `MutationObserver` on `document.body` (rAF-throttled, watching
child-list and character-data changes) scans assistant-step seats and the
sidebar Markdown preview body for `<table>` elements and inserts a toolbar
into a `<caption>` — the table's own first child — so the shipped renderer
never has to wrap or move the table, and a rebuilt table is simply
re-decorated on the next scan. The caption is sticky-pinned to the right edge,
keeping the button reachable while a wide table scrolls horizontally. A single
delegated click listener dispatches the two actions on both surfaces: Markdown
goes rendered rows → Markdown text → Clipboard API with a temporary-textarea
`execCommand` fallback; image goes computed layout → 2x canvas → PNG blob →
Clipboard API image write.

### Serializer rules

Aligned with OpenChamber's table copy:

- Links survive as `[label](url)`; inline code keeps its backticks.
- Bold/italic markers are dropped — cells copy as plain text.
- Column alignment is preserved (`:---`, `:---:`, `---:`) when the renderer
  marks it (via the `align` attribute or an inline `text-align` style);
  otherwise the separator row is plain `---`.
- `|` and `\` inside cells are escaped; whitespace runs collapse to single
  spaces except cell line breaks, which serialize as `<br>`;
  `colspan`/`rowspan` flatten to ordinary cells.
- Ragged rows are padded with empty cells to the widest row.

### Image copy

The image copy is painted from the same rendered DOM the Markdown serializer
reads:

- Column widths, cell padding, borders, text alignment, fonts, colours, and the
  page's effective background are read from `getComputedStyle` at click time,
  so the image follows the active theme and custom fonts.
- Inline formatting is preserved: bold/italic faces, link colours and
  underlines, and inline-code background pills. Text wraps inside its cell;
  CJK breaks per character, Latin at spaces, over-long words split, and
  explicit cell line breaks start a new line. The output includes padding
  around the table and never draws the toolbar.
- The output is a 2x PNG (downscaled when the longest side would exceed
  8192 px). Cells are measured and wrapped for the canvas rather than
  screenshotting the live table.
- Writing an image needs `navigator.clipboard.write` and `ClipboardItem`; when
  either is unavailable the button shows the failure cross. The clipboard item
  is created synchronously from the click with a promise-valued blob so the
  browser's user activation is kept while the canvas renders. The button spins
  while it waits for that render, then flashes the check mark or cross.

### Answer duration and image copy

The answer footer component registers through the shipped
`conversation.chat.assistant-actions` list slot (the same seat as message
feedback). It receives the durable `messageId` and the session's `useChat`
selector, finds the closing assistant node's DOM key, and reads the turn's
start/end timestamps from the Chat snapshot. Copying the answer clones that
node, inlines computed styles, embeds the used `@font-face` fonts and images
as data URLs, removes plugin toolbars and reasoning rows, and rasterizes the
clone through an SVG `foreignObject` onto a canvas before writing the PNG to
the clipboard.

- **Duration**: shown only for completed turns with a renderable answer and
  formatted exactly like the shipped Chat turn header: whole seconds floored,
  locale units (`2m 5s` / `2分5秒`, with hours only when nonzero), the same
  minimum of one second, and hidden the same way for stopped, interrupted, or
  failed turns. The pill shows a clock icon, the label "Duration" / "用时",
  and the value; its hint and accessible name use that same label. On narrow
  footers only the label is hidden, so the time stays readable.
- **Timing breakdown**: clicking the duration opens a usage-panel-style dialog
  with the total time, model time (sum of `step/start` → assistant message),
  first-token wait (`step/start` → first token), generation time (first token
  → assistant message), tool time (`tool/call` → `tool/result`), and the
  remaining other time when all timings for the turn are recorded. Rows whose
  timing was not recorded (and partial first-token data) are omitted instead
  of showing "Not recorded" / "未记录"; when only model time is available its
  sub-rows are hidden too. Displayed whole seconds are allocated from the
  total's floored seconds (largest fractional remainders first), so the
  top-level rows add up to the shown total and first-token wait + generation
  equal model time. Each row uses the same locale units and flooring as the
  header. First-token wait and generation time are read from the durable
  `step/start`, `assistant/attempt`, and `assistant/message` events in the
  Session event window, the same source the shipped statistics view uses.
  DSH 0.3.0-rc.2 removed `finalNode.timing` from the Chat snapshot (see the
  `v0.3.0-rc.2/chat-session-stats` upgrade guide), so model time is no longer
  present on the snapshot either, and the snapshot also drops its live
  first-token reading when a Step settles. Under model time the two sub-rows
  (indented first-token wait and generation time) appear whenever every model
  Step of the turn carries the stream timing; a Chat snapshot timing from DSH
  <= 0.3.0-rc.1 is kept as the fallback when the event window is unavailable.
- **Output speed**: when every model Step also reports provider usage, the
  dialog adds an indented `输出速度（TPS）` / `Tokens per second (TPS)` row
  formatted like `45 tok/s`. It divides the summed `usage.outputTokens` over
  the summed first-token → assistant-message generation time with the shipped
  statistics rounding (whole tokens from ten up, one decimal below); any Step
  without a recorded token count hides the row. The durable event window is
  the current source; the Chat snapshot's per-Step `usage` is used only on DSH
  <= 0.3.0-rc.1 when the event window is unavailable.
- **Copy answer as image**: the picture button in the footer copies the
  closing assistant answer (headings, paragraphs, lists, code blocks, tables,
  math, images and inline SVG), not reasoning content, tool calls, or the
  plugin's own toolbars. The export uses the page's effective background, the
  live column width, and a 2x PNG canvas (scaled down near the 16384 px
  limit). Wide tables and code widen the image instead of being clipped;
  images that cannot be fetched fall back to their alt text. Inline code pills
  and file-link buttons keep their content-fitted width and height rather than
  freezing the live used box, so their text and icons stay together instead of
  wrapping or spilling after SVG rasterization.
- The SVG raster is loaded as a base64 data URL rather than a blob URL: a
  blob URL can taint the export canvas in the Desktop custom-scheme origin,
  which made every copy attempt fail while the canvas encoded its PNG.
- The button shows the same busy spinner and 2-second check mark / failure
  cross as the table buttons. The render starts after the busy state has had a
  paint, so the spinner is visible while the clone and canvas are built. It
  needs the closing answer's Chat seat to be mounted; a missing seat or
  unavailable `ClipboardItem` shows the failure cross.

### Table-cell line breaks

The `markdown-table-linebreaks` component shares that table scan. For each
`th`/`td` cell in the same two surfaces it replaces literal `<br>` tags in
text nodes — skipping `code`, `pre`, buttons, scripts/styles and the plugin's
own toolbar — with a newline, marks the cell with `data-dsh-mtc-linebreak`,
and applies `white-space: pre-line` to marked cells. The `characterData`
observation re-normalizes a cell if a streaming re-render restores the literal
tag. Cleanup restores exactly the text values that were rewritten and removes
the marker. This is the one place the plugin modifies rendered Markdown text
rather than only adding its own caption or toolbar; DSH renders raw Markdown
HTML as literal text, so no other HTML tag is interpreted.

## Development checks

Zero-dependency, run from the repository root:

```sh
node plugins/dsh-markdown-table-to-clipboard/scripts/build-client.mjs --check
node --check plugins/dsh-markdown-table-to-clipboard/client.js
node --check plugins/dsh-markdown-table-to-clipboard/index.js
node plugins/dsh-markdown-table-to-clipboard/scripts/test-serializer.mjs
node plugins/dsh-markdown-table-to-clipboard/scripts/test-linebreaks.mjs
node plugins/dsh-markdown-table-to-clipboard/scripts/check-calls.mjs
```

`client.js` is generated from ordered slices under `src/` by
`scripts/build-client.mjs` (the Host serves one script and the Module Loader
cannot resolve relative imports). The builder refuses to run when `src/` and
its `PARTS` list disagree; `--check` exits 1 when `client.js` is stale. Rebuild
after editing `src/`:

```sh
node plugins/dsh-markdown-table-to-clipboard/scripts/build-client.mjs
```

| Slice | Responsibility |
| --- | --- |
| `00-boot.js` | loader wrapper, constants, dictionaries |
| `serializer.js` | pure serializer, line-break text helpers, colour/wrapping helpers, duration/export facts |
| `hide-feedback.js` | hide-feedback preference store and attribute sync |
| `linebreaks.js` | literal `<br>` conversion in table cells, cleanup, export clone expansion |
| `table-read.js` | rendered-table/cell reads and computed-style helpers |
| `table-png.js` | table layout, canvas painting, PNG clipboard copy |
| `answer-export.js` | whole-answer DOM clone, style/font/image inlining, PNG render |
| `table-toolbar.js` | table buttons, decoration, scanning and clicks |
| `answer-footer.js` | answer duration breakdown and actions component |
| `settings.js` | Session-preferences feedback row |
| `plugin.js` | DOM observer and module registration |

`test-serializer.mjs` lifts the pure section out of the generated `client.js`
(between the `BEGIN/END PURE SERIALIZER` markers) and exercises it under Node: the Markdown
serializer, the DOM walker against fake nodes, CSS colour parsing/compositing,
the styled line wrapper, the table-scope predicate, and the answer footer
helpers (header-exact duration formatting, export scale, snapshot timing
facts, compact-stream first-token parsing, output-token speed folding, the
inline-code/file-link box unfreeze predicate, and event-window timing folds).
Breaking the cell escaping flips 3 cases red — keep it that way.

`test-linebreaks.mjs` evaluates the `linebreaks.js` slice against a minimal
fake DOM: literal `<br>` variants, code/pre/button exclusions, idempotence,
cleanup restoration, and export-clone expansion.

## Uninstall

Remove via **Plugins** in Settings, or `plugin_manager` `remove_bundle`
`dsh-markdown-table-to-clipboard`. Every inserted caption is removed and any
rewritten table-cell `<br>` text is restored; the hide-feedback preference key
remains in `localStorage` but is inert.

## License

MIT — see the repository [LICENSE](../../LICENSE).
