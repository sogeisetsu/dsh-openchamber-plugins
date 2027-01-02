# Mermaid diagrams

Renders Mermaid code fences as themed diagrams in the conversation and the
right-sidebar Markdown preview, and opens ordinary images from Markdown, chat,
message attachments, and composer draft attachments in one reusable zoom
preview. Diagrams follow DSH
theme tokens, work offline, and support a source toggle, right-click copy, and
SVG / PNG export.

![Overview: a rendered Mermaid diagram with its toolbar](overview.png)

## Features

- Conversation: `mermaid` / `mmd` fences render once streaming settles; raw
  code stays visible while streaming, for both user and assistant messages.
- Right-sidebar Markdown preview: diagrams appear below each recognized
  Mermaid code block and the block collapses once the diagram is ready.
- **View source / show diagram** toggle on both surfaces replaces rather than
  stacks, keeping diagram state.
- Click a diagram or supported image to open the zoom overlay: wheel zoom
  around the pointer, drag pan, Esc / backdrop click / close button to dismiss.
  Diagrams keep the card surface; images sit plain on the dimmed backdrop.
- Right-click a closed diagram for **copy image / zoom / save as SVG / save as
  PNG**, or a closed image for **copy image / zoom / save image as PNG**; the
  open overlay offers matching copy and save actions. Clipboard and exported
  PNGs use the current theme background.
- Images in the right-sidebar Markdown preview, chat Markdown body, and message
  attachment thumbnails, plus draft image attachments in the composer input,
  share the same preview, with wheel zoom, drag pan, and right-click copy/save.
- Light/dark switches redraw diagrams; syntax errors show a parse notice in
  chat (with the zoom control disabled until a diagram renders), while
  unparsable preview blocks stay as code.

## Usage

Write a fenced code block marked `mermaid` in any conversation or Markdown
file. Supported diagram types follow the bundled Mermaid 11 (flowchart,
sequence, class, state, ER, gantt, pie, gitGraph, mindmap, timeline, and more).
See the package README for the full syntax example and export details.

## Limits and notes

- Rendering is local and offline; diagram source is never sent anywhere.
  Rendering uses `securityLevel: 'strict'` and `htmlLabels: false`, so HTML
  inside diagrams is not executed.
- Clipboard copy needs a secure context and clipboard permission; cross-origin
  images without CORS permission cannot be copied. Images inside links and
  image drag gestures are left to the host.

## License

MIT
