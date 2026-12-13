# Markdown table copy button

Adds a small copy button at the top-right of every Markdown table in an
assistant reply. One click copies **only that table** as Markdown text — no
surrounding explanation — ready to paste into a document, an issue, or a
spreadsheet. The button briefly turns into a check mark on success (2 seconds)
or a cross when the clipboard write fails.

## Usage

- Hover a table in an assistant reply (or focus it with the keyboard); the
  copy button appears at the table's top-right corner, and hovering the
  button itself shows a "Click to copy this table" hint. On touch devices
  the button is always visible.
- Click it and paste. Nothing is sent anywhere: the table is serialized from
  the rendered cells in the browser and written straight to the clipboard.
- Tables in reasoning content, tool results, and product UI (settings,
  plugin lists) get no button. User messages render as plain text and cannot
  contain tables.

## Serializer rules

- Links survive as `[label](url)`; inline code keeps its backticks.
- Bold/italic markers are dropped — cells copy as plain text, like
  OpenChamber's table copy.
- Column alignment is preserved (`:---`, `:---:`, `---:`) when the renderer
  marks it; otherwise the separator is plain `---`.
- Pipes and backslashes inside cells are escaped. `colspan`/`rowspan` are
  flattened to ordinary cells.

## Requirements and notes

- DSH `>= 0.3.0-rc.1` with the shipped Chat view. The plugin is Client-only
  and additive: a DOM observer inserts its own `<caption>` into rendered
  assistant tables and never moves or rewrites shipped nodes.
- There is no public table slot in the shipped Chat contracts, so the plugin
  relies on the assistant row seam (`data-chat-flow-kind="assistant-step"`,
  excluding reasoning seats) documented in the repository README. A DSH
  upgrade that renames the seam fails soft: no buttons, messages unaffected.
- Not the same as the community `dsh-table-copy` (hover toolbar on every
  Markdown table, Markdown + PNG image export) or `dsh-plugin-table-zoom`
  (oversized-table preview popup): this plugin decorates assistant replies
  only and copies Markdown text only.
