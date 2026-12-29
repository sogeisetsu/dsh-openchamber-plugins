# Mermaid diagrams

Renders Mermaid code fences as diagrams in the conversation and in the
right-sidebar Markdown preview, and opens ordinary images from the Markdown
preview, chat Markdown body, and message attachment thumbnails in the same
reusable preview overlay. Diagrams are themed by DSH tokens and support a source
toggle, zoom, right-click copy, and SVG / PNG export; Mermaid rendering works
offline.

Requires DSH `^0.4.0-rc.1` (the 0.4.x line), declared in the top-level `engines.dsh`. DSH 0.4.0-rc.1 checks that range when installing or activating a plugin, so a Host outside it is rejected.

## Features

- **Conversation**: a fenced code block marked `mermaid` (or `mmd`) renders as
  a diagram once the message stops streaming; while streaming, the raw code
  stays visible. Applies to user and assistant messages alike.
- **Right-sidebar Markdown preview**: previewing an `.md` file renders the
  diagram below each Mermaid code block, and the block collapses once the
  diagram is ready.
- **Source toggle**: both surfaces offer "view source / show diagram"; the
  toggle replaces rather than stacks, and the diagram state is kept.
- **Zoom**: click a diagram (or the toolbar's zoom button) or a supported image
  to open the overlay: scroll to zoom around the pointer, drag to pan, Esc /
  background click / the close button to dismiss. Diagrams keep the card
  surface; images use the plain presentation and sit directly on the dimmed
  backdrop without a card frame.
- **Copy and export**: right-click a closed diagram for "copy image / zoom /
  save as SVG / save as PNG", or a closed image for "copy image / zoom / save
  image as PNG". Once the overlay is open, right-click the enlarged content for
  the matching copy and save actions. The clipboard PNG and the exported PNG
  are drawn on the current theme's background. Scrolling the wheel over the
  opened content keeps zooming even while its right-click menu is open.
- **Preview images**: images in the right-sidebar Markdown preview, images
  rendered by the chat Markdown body, and message attachment thumbnails enter
  the same reusable preview overlay, with wheel zoom, drag pan, and right-click
  copy/save both before and after opening. Images inside links are left to
  their link; drag gestures starting on an image remain available to the host.
- **Theme following**: light/dark switches redraw the diagrams.
- **Visible failures**: syntax errors show an error notice (with the parse
  message) in the conversation; in the preview an unparsable block stays as
  code, with no diagram injected.

## Colors

The diagrams do not use Mermaid's built-in `default` / `dark` themes. They use
the `base` theme derived from the live DSH theme variables (`--dsw-alias-*`):

- The accent comes from `--dsw-alias-link` (light `rgb(65,118,230)`, dark
  `rgb(122,170,255)`).
- Node fills mix the accent with `--dsw-alias-bg-layer-1` (about 13% light,
  26% dark), so both appearances read as blue-tinted surfaces rather than pure
  black.
- Text, borders, lines, notes, gantt and pie slices take
  `--dsw-alias-label-*`, `--dsw-alias-border-*` and the state colors.

Missing theme variables fall back to a built-in neutral palette.

## Usage

Write a fenced block in any conversation or Markdown file:

````text
```mermaid
flowchart LR
  A[Requirement] --> B{Renders?}
  B -->|yes| C[Diagram]
  B -->|no| D[Source]
```
````

Supported diagram types are whatever the bundled Mermaid 11 decides: flowchart,
sequence, class, state, ER, gantt, pie, gitGraph, mindmap, timeline and more.

## Implementation and limits

- Diagrams render locally in the browser with the bundled Mermaid 11.17; the
  plugin works offline and never sends source text anywhere.
- Rendering uses `securityLevel: 'strict'` with `htmlLabels: false`, so HTML
  inside a diagram is not executed.
- The modal preview is a reusable component (`src/preview-component.js`) with
  viewer adapters (`src/preview-viewers.js`) for diagrams and images. Both
  chat/preview diagrams and all preview images use the same open, close, zoom,
  pan, and context-menu code; new previewable content only supplies sizing,
  presentation, and actions. Diagrams keep the card surface; images use the
  plain presentation without it. Everything ships in the single `dsh-mermaid`
  plugin row: the preview surface and viewers are internal slices of that row,
  not separate Cordis plugin rows or separate npm packages.
- Image clicks and right-clicks are handled in the document capture phase and
  recognised by DSH structure: the `[data-document-markdown]` sidebar preview,
  MarkdownText roots (CSS-module class token ending `_markdown`), and attachment
  gallery frames (`button[data-variant]` inside a `*_gallery` wrapper). Images
  inside links, rendered Mermaid hosts, and the plugin overlay itself are
  skipped, and a click that follows an image drag is ignored so moving an image
  out of the conversation still works. If DSH changes these generated class
  suffixes, the takeover selectors need updating.
- Copying writes a PNG to the system clipboard through
  `navigator.clipboard.write` and `ClipboardItem`, so it needs a secure context
  and clipboard permission; when either is unavailable or the write is
  rejected, a status toast reports the failure. Cross-origin images that taint
  the canvas are retried with a CORS fetch, which still fails if the server
  does not allow CORS.
- The conversation side hooks the `conversation.chat.markdown.fence` slot and
  dispatches by fence language, so only blocks marked `mermaid` / `mmd` render.
- The right-sidebar Markdown preview has no fence slot and its code blocks do
  not expose the fence language, so it augments in place: a block is recognised
  only when it starts with a Mermaid diagram keyword and passes `mermaid.parse`;
  the diagram is inserted after the block, the block is collapsed by CSS once
  the diagram is ready, and uninstalling the plugin restores everything.
- The client module activates while the page parses `<head>`, before
  `document.body` exists; DOM work is deferred to `DOMContentLoaded`.
- PNG export loads the SVG through a data URL and draws it on a canvas (blob
  URLs are treated as cross-origin on some pages, which would reject the canvas
  export).
- The client bundle inlines Mermaid (about 3.4 MiB) and parses it once at first
  load; Mermaid itself compiles only when the first diagram renders.
- `client.js` is generated by `build.mjs` from ordered slices under `src/` and
  the vendored distribution (`vendor/mermaid.min.js`); the sources are kept in
  the repository and `node build.mjs --check` detects a stale bundle.

## License

MIT License — see the repository [LICENSE](../../../LICENSE).
