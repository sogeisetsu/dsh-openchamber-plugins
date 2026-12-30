# Markdown table copy button

Adds a two-button toolbar to the top-right of Markdown tables in assistant replies
and the right-sidebar Markdown file preview: copy only that table as Markdown text
or as a PNG image. Every finalized assistant answer also gets a footer with its
turn duration, a clickable timing breakdown, and a button that copies the closing
answer as a PNG image. A separate component renders literal HTML line-break tags
inside Markdown table cells on those same two surfaces.

![A Markdown table with the two copy buttons in its top-right corner](table-copy.png)

![The answer footer with Duration and Usage, and the open timing breakdown](answer-footer.png)

## Features

- **Copy** serializes just the hovered table to Markdown text; **Copy as image**
  paints the rendered table onto a 2x canvas as a PNG. Each button shows a spinner
  while working, a check mark for 2 seconds on success, or a cross when the
  clipboard write fails.
- The answer footer shows **Duration** in the exact format of the shipped Chat
  turn header (whole seconds, for example `2m 5s` / `2分5秒`) beside the usage
  facts, opens a usage-panel-style timing and output-speed breakdown on click,
  and copies the closing answer as a 2x PNG image.
- A **Hide like and dislike buttons** toggle hides the thumbs-up and thumbs-down
  controls under assistant answers.
- Literal `<br>`, `<br/>`, and `<br />` tags inside scoped table cells display as
  line breaks, and those breaks carry through Markdown copy, table PNG, and
  answer-image export. Inline code, preformatted text, buttons, and the plugin's
  own toolbar keep the tag literal.
- All table content is processed locally in the browser and written straight to
  the clipboard; nothing is uploaded.

## Usage

- Hover a table in an assistant reply or the right-sidebar Markdown file preview,
  or reach it with the keyboard; the toolbar appears at the table's top-right
  corner. Hovering a button shows its hint. On touch devices the buttons are
  always visible.
- Click the copy icon for Markdown text or the picture icon for a PNG image.
  While a reply streams or the preview is still loading pages, the buttons copy
  the table as currently rendered.
- Click the footer's **Duration** pill to see total time, model time, first-token
  wait, generation time, output speed, tool time, and remaining other time.
- Open **Settings → Session preferences → Message feedback buttons** and tick
  **Hide like and dislike buttons** to hide the feedback controls; untick to
  restore them. The preference applies immediately and is off by default.

## Limits and notes

- Tables in reasoning content, tool results, spreadsheet/PDF/Office previews, and
  product UI get no button. User messages render as plain text and cannot contain
  tables. CSV/TSV export, table download, preview popups, and extra surfaces are
  out of scope by design.
- Markdown copy keeps links as `[label](url)` and inline code backticks, drops
  bold/italic markers, escapes `|` and `\`, preserves column alignment when the
  renderer marks it, pads ragged rows, flattens `colspan`/`rowspan`, collapses
  whitespace runs, and writes cell line breaks as `<br>`.
- The table PNG uses computed styles, keeps inline formatting and cell wraps,
  adds padding around the table, and never draws the toolbar. Image copy requires
  the async Clipboard API with `ClipboardItem`; when unavailable the button shows
  the failure cross.
- The answer PNG covers rendered answer blocks, embeds used fonts and images,
  widens for wide tables and code, falls back to alt text for unfetchable images,
  and excludes reasoning rows, tool calls, and plugin toolbars. It needs the
  closing answer's mounted seat and `ClipboardItem`.
- Duration appears only for completed turns with a renderable answer and follows
  the header's rules for stopped, interrupted, and failed turns. Rows without
  recorded timing and an output-speed row without complete token counts are
  omitted; displayed whole seconds add up to the shown total. Timings come from
  durable Session events, with a Chat snapshot fallback on older releases.
- Only literal line-break tags in scoped table cells are converted; arbitrary
  Markdown HTML is not parsed, and decoded entities such as `&lt;br&gt;` are
  treated the same way. Use inline code or preformatted text to show the tag
  literally. Unloading the bundle restores the exact original text.
- There is no public table slot in the Chat contracts, so the toolbar relies on
  assistant-row and sidebar-preview DOM seams and fails soft if a future release
  renames them. The footer uses the shipped `conversation.chat.assistant-actions`
  slot; without it the table buttons still work.
- The hide-feedback preference lives in this browser profile's `localStorage`
  under `dsh.markdown-table-to-clipboard.hide-feedback.v1` and does not sync
  across devices. Each component row in the Plugins page carries its own display
  metadata; disabling a subcomponent row alone does not unload the shared browser
  scan.

## License

MIT
