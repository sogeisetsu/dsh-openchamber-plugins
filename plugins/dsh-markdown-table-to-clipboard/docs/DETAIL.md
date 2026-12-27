# Markdown table copy button

Adds a small copy button at the top-right of every Markdown table in an
assistant reply and in the right-sidebar Markdown file preview. One click
copies **only that table** as Markdown text — no surrounding explanation —
ready to paste into a document, an issue, or a spreadsheet. A second button
beside it copies the table as a PNG image instead. Each button shows a spinner
while it works and briefly turns into a check mark on success (2 seconds) or a
cross when the clipboard write fails.

Every finalized assistant answer also gets a small footer component: the
answer's duration (formatted exactly like the shipped Chat turn header, e.g.
`2m 5s` / `2分5秒`) appears beside the usage facts as a clock-icon pill labeled
"Duration" / "用时", clicking it opens a timing breakdown, and a picture button
copies the closing answer as a PNG image.

A fourth component renders literal `<br>` tags inside Markdown table cells on
the same two surfaces as line breaks. Inline code, preformatted text, buttons,
and the plugin's own toolbar keep the tag literal.

## Usage

- Hover a table in an assistant reply or in the right-sidebar Markdown file
  preview (or focus it with the keyboard); the toolbar appears at the table's
  top-right corner, and hovering a button shows its hint ("Click to copy this
  table" for Markdown, "Copy table as image" for PNG). On touch devices the
  buttons are always visible.
- Click the copy icon and paste Markdown, or click the picture icon and paste
  the table as an image. Nothing is sent anywhere: the table is serialized or
  painted from the rendered cells in the browser and written straight to the
  clipboard.
- Tables in reasoning content, tool results, spreadsheet/PDF/Office previews,
  and product UI (settings, plugin lists) get no button. User messages render
  as plain text and cannot contain tables.
- The answer footer's picture button copies the rendered closing answer
  (headings, paragraphs, lists, code, tables, math, images and inline SVG).
  Reasoning rows, tool calls and plugin toolbars are excluded. The image uses
  the page's effective background, computed styles and live column width; used
  fonts and images are embedded, wide content widens the image, and any image
  that cannot be fetched falls back to its alt text.
- Inline code pills and file-link buttons keep their content-fitted width and
  height instead of freezing the live used box, so long file names, links and
  their icons stay on one line instead of wrapping or spilling out of the pill
  after SVG rasterization. The copy buttons spin while the clone and canvas are
  being built and then flash the check mark or failure cross.
- The duration opens a stat dialog modeled on the turn-usage panel: total,
  model time, first-token wait, generation time, output speed, tool time, and
  (when every timing is recorded) the remaining other time. Rows without
  recorded timing are omitted; whole-second values are allocated from the
  total's floored seconds so the top-level rows add up to the shown total and
  first-token wait + generation equal model time. Values use the same locale
  units and whole-second flooring as the header; stopped, interrupted, and
  failed turns hide the duration the same way the header does. Model time
  (`step/start` → assistant message), first-token wait and generation time
  come from the durable `step/start`, `assistant/attempt` and
  `assistant/message` events in the Session event window (the same source as
  the shipped statistics view). DSH 0.3.0-rc.2 removed `finalNode.timing` from
  the Chat snapshot (`v0.3.0-rc.2/chat-session-stats`), so the snapshot no
  longer carries per-Step model timing, and it drops its live first-token
  reading when a Step settles. The two indented sub-rows under model time
  appear whenever every model Step of the turn carries that stream timing; the
  Chat snapshot timing (DSH <= 0.3.0-rc.1) remains the fallback if the event
  window is unavailable. When every model Step also reports provider usage, an indented
  output-speed row (`45 tok/s`) divides the summed `usage.outputTokens` over
  the summed first-token → assistant-message time with the shipped statistics
  rounding; a Step without a token count hides it.
- A table cell written with literal `<br>`, `<br/>`, or `<br />` wraps onto
  multiple lines. The rendered text node becomes the source of truth for the
  line breaks: copying the table as Markdown writes `<br>` back into that cell,
  table PNG rows draw the break, and the copied answer image expands it into a
  real `<br>` element. Unloading the bundle restores the literal tag.
- **Settings → Session preferences → Message feedback buttons** offers **Hide like and
  dislike buttons**, which hides the like/dislike controls in assistant
  footers. The preference lives in this browser profile's `localStorage`
  (`dsh.markdown-table-to-clipboard.hide-feedback.v1`), applies immediately,
  and is off by default.

## Serializer rules

- Links survive as `[label](url)`; inline code keeps its backticks.
- Bold/italic markers are dropped — cells copy as plain text, like
  OpenChamber's table copy.
- Column alignment is preserved (`:---`, `:---:`, `---:`) when the renderer
  marks it; otherwise the separator is plain `---`.
- Pipes and backslashes inside cells are escaped. `colspan`/`rowspan` are
  flattened to ordinary cells.
- Cell line breaks — from a literal `<br>` tag or a rendered `<br>` element —
  serialize as `<br>` inside the Markdown cell.

## Image copy

- The PNG is painted on a 2x canvas from the rendered table: column widths,
  padding, borders, alignment, fonts, colours, and the page's effective
  background come from computed styles, so it matches the active theme and
  custom fonts.
- Inline formatting survives: bold/italic faces, link colours and underlines,
  and inline-code background pills. Text wraps inside its cell (CJK per
  character, Latin at spaces), over-long words split, and explicit cell line
  breaks start a new line.
- The image includes padding around the table and never includes the toolbar.
  Writing it needs the async Clipboard API with `ClipboardItem`; the item is
  created synchronously from the click with a promise-valued blob so user
  activation is preserved while the canvas renders.

## Requirements and notes

- DSH `>= 0.4.0-rc.1` with the shipped Chat view. The plugin is Client-only:
  a DOM observer inserts its own `<caption>` into rendered tables in assistant
  replies and the sidebar Markdown preview. The table-copy toolbar never moves
  or rewrites shipped nodes; the line-break component rewrites only literal
  `<br>` text inside scoped table cells, marks those cells, and restores the
  exact rewritten text values on cleanup.
- There is no public table slot in the shipped Chat contracts, so the plugin
  relies on the assistant row seam (`data-chat-flow-kind="assistant-step"`,
  excluding reasoning seats) and the sidebar Markdown preview body wrapper
  (`[data-document-markdown]`) documented in the repository README. A DSH
  upgrade that renames either seam fails soft: no buttons, messages and
  previews unaffected.
- DSH renders raw Markdown HTML as literal text, so the line-break component
  is a DOM post-process, not an HTML parser: only literal `<br>`, `<br/>`,
  and `<br />` in table-cell text nodes are recognized, with `code`, `pre`,
  buttons, scripts/styles, and the plugin's toolbar skipped. Marked cells use
  `white-space: pre-line`; cleanup removes the marker and restores the exact
  rewritten text values. DSH puts raw HTML and decoded entities in the same
  literal text node, so `&lt;br&gt;` is also treated as `<br>`; inline code and
  preformatted text are the supported ways to keep the tag visible. A future
  DSH table-level Markdown hook can replace this pass.
- Not the same as the community `dsh-table-copy` (hover toolbar on every
  Markdown table, Markdown + PNG image export) or `dsh-plugin-table-zoom`
  (oversized-table preview popup): this plugin decorates assistant replies
  and the right-sidebar Markdown preview, and copies Markdown text or a PNG
  image to the clipboard, with no file download or preview surface.
- The answer footer uses the Chat `conversation.chat.assistant-actions` slot
  and `useChat` snapshot; the duration comes from the turn's `turn/start` and
  `turn/end` times, falling back to `snapshot.timeline.turns` (or
  `snapshot.legacy.turnTimings` on DSH <= 0.3.0-rc.1). It also subscribes to
  the Session binding's `eventSource` through the Client `sessions` service
  (resolved lazily) to fold durable Assistant events into model, first-token
  and generation timings and output-token counts; when the service or window
  is absent it falls back to the Chat snapshot timing and usage on DSH
  <= 0.3.0-rc.1. A DSH upgrade that removes the slot leaves the table buttons
  working without footer actions, and one that renames `eventSource` fails
  soft to the snapshot timing.
- The bundle declares a component row `hide-message-feedback`, which registers
  the `settings.general.group.display.item` row in the browser half. Its Host module is a
  no-op stub like the first component; disabling that row removes the component
  entry but the client half still owns the preference.
- The bundle declares four component rows in total:
  `markdown-table-to-clipboard` (table copy), `answer-footer` (duration,
  breakdown, and answer image), `hide-message-feedback` (feedback visibility
  setting), and `markdown-table-linebreaks` (table-cell line breaks). Each
  subpath row exports its own locale display metadata and icon so the Plugins
  page shows a title and description for every row.
- The `markdown-table-linebreaks` row is display metadata like
  `hide-message-feedback`: disabling only that row removes the component entry
  but the shared browser scan keeps running. Unload or disable the bundle to
  restore literal `<br>` text.

## License

MIT License — see the repository [LICENSE](../../../LICENSE).
