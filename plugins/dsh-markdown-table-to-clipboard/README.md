# Markdown table copy button

Adds a small two-button toolbar at the top-right of every Markdown table in an
assistant reply and in the right-sidebar Markdown file preview:

- **Copy** copies **only that table** as Markdown text, so it pastes cleanly
  into documents, issues, or spreadsheets without the surrounding explanation.
- **Copy as image** paints the rendered table onto a canvas as a 2x PNG image,
  using the page's effective background and the table's own fonts, colours,
  borders, and alignment, and writes that PNG to the clipboard.

Each button turns into a check mark for 2 seconds on success, or a cross when
the clipboard write fails.

This is the DSH port of the table tool of the backlog idea in
[`todo/table-copy-button.md`](../../todo/table-copy-button.md); the reference
behaviour is OpenChamber's `MarkdownTable` controls.

## Usage

- Hover a table in an assistant reply or in the right-sidebar Markdown file
  preview (or reach it with the keyboard); the toolbar appears at its
  top-right corner. On touch devices (`hover: none`) it is always visible.
- Click the copy icon to copy the table as Markdown text, or the picture icon
  to copy it as a PNG image. Both are built in the browser from the rendered
  cells; nothing leaves the machine.
- Regenerating/streaming is safe: while a reply streams (or the preview is
  still loading pages), the button copies the table as currently rendered.

Out of scope (by design): CSV/TSV formats, table download, tables in reasoning
content, tool results, spreadsheet/PDF/Office previews, and product UI.

## Serializer rules

Aligned with OpenChamber's table copy:

- Links survive as `[label](url)`; inline code keeps its backticks.
- Bold/italic markers are dropped — cells copy as plain text.
- Column alignment is preserved (`:---`, `:---:`, `---:`) when the renderer
  marks it (via the `align` attribute or an inline `text-align` style);
  otherwise the separator row is plain `---`.
- `|` and `\` inside cells are escaped; whitespace runs collapse to single
  spaces; `colspan`/`rowspan` flatten to ordinary cells.
- Ragged rows are padded with empty cells to the widest row.

## Image copy

The image copy is painted from the same rendered DOM the Markdown serializer
reads:

- Column widths, cell padding, borders, text alignment, fonts, colours, and the
  page's effective background are read from `getComputedStyle` at click time,
  so the image follows the active theme and custom fonts.
- Inline formatting is preserved: bold/italic faces, link colours and
  underlines, and inline-code background pills. Text wraps inside its cell;
  CJK breaks per character and over-long words split.
- The output is a 2x PNG (downscaled when the longest side would exceed
  8192 px). Cells are measured and wrapped for the canvas rather than
  screenshotting the live table, and the DOM toolbar is never drawn.
- Writing an image needs `navigator.clipboard.write` and `ClipboardItem`; when
  either is unavailable the button shows the failure cross. The clipboard item
  is created synchronously from the click with a promise-valued blob so the
  browser's user activation is kept while the canvas renders.

## How it works

Client-only. A `MutationObserver` on `document.body` (rAF-throttled) scans
assistant-step seats and the sidebar Markdown preview body for `<table>`
elements and inserts a toolbar into a `<caption>` — the table's own first
child — so the shipped renderer never has to wrap or move the table, and a
rebuilt table is simply re-decorated on the next scan. The caption is
sticky-pinned to the right edge, keeping the button reachable while a wide
table scrolls horizontally. A single delegated click listener dispatches the
two actions on both surfaces: Markdown goes rendered rows → Markdown text →
Clipboard API with a temporary-textarea `execCommand` fallback; image goes
computed layout → 2x canvas → PNG blob → Clipboard API image write.

The DSH Chat contracts expose no table-level slot (the only Markdown seat,
`conversation.chat.markdown.fence`, intercepts code fences), so the DOM seams
are, verified against the shipped `0.3.0-rc.1` sources:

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

A DSH upgrade that renames these seams fails soft — no buttons appear and
messages are unaffected. Uninstalling the plugin removes every caption it
inserted.

## Not the same as

- `dsh-table-copy` (community): hover toolbar on **every** Markdown table,
  with PNG image export. This plugin targets assistant replies and the
  right-sidebar Markdown preview and copies Markdown text (preserving links)
  or a PNG image to the clipboard, with no file download or preview surface.
- `dsh-plugin-table-zoom` (community): an oversized-table preview popup with
  copy. This plugin adds no preview surface.

## Requirements

- DSH `>= 0.3.0-rc.1` with the shipped Chat view (see `engines.dsh`).
- No Host routes, no settings, no storage. The Host half is an empty stub so
  the package enters the Client boot graph.

## Development checks

Zero-dependency, run from the repository root:

```sh
node --check plugins/dsh-markdown-table-to-clipboard/client.js
node --check plugins/dsh-markdown-table-to-clipboard/index.js
node plugins/dsh-markdown-table-to-clipboard/scripts/test-serializer.mjs
node plugins/dsh-markdown-table-to-clipboard/scripts/check-calls.mjs
```

`test-serializer.mjs` lifts the pure section out of `client.js` (between the
`BEGIN/END PURE SERIALIZER` markers) and exercises it under Node: the Markdown
serializer, the DOM walker against fake nodes, CSS colour parsing/compositing,
the styled line wrapper, and the table-scope predicate. Breaking the cell
escaping flips 3 cases red — keep it that way.

## Install

```sh
dsh plugin --profile <profile> add dsh-markdown-table-to-clipboard@0.2.0
```

Or install the release tarball from
<https://github.com/sogeisetsu/dsh-openchamber-plugins/releases> by passing the
downloaded `.tgz` path to the same command. Requires DSH `>= 0.3.0-rc.1`;
the plugin is Client-only, so installing or updating it does not need a DSH
restart.

## Uninstall

Remove via **Plugins** in Settings, or `plugin_manager` `remove_bundle`
`dsh-markdown-table-to-clipboard`.

## License

MIT — see the repository [LICENSE](../../LICENSE).
