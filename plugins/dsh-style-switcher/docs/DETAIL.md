# Visual styles

Eighteen curated looks for the whole DeepSeek Harness interface, picked
independently for light and dark, plus a five-slot font override.

![The style panel with two look cards and a font sample](preview.svg)

## Where it lives

The palette icon in the left sidebar opens **Visual styles**. A pick applies
immediately — tokens, code highlighting, menus and the window frame all follow —
and is saved on this device.

## What you get

- **Eighteen looks** — from a plain paper surface to Claude, Open Code, GitHub,
  VS Code, ZCode, pixel, terminal, city and illustrated themes.
- **Independent light and dark picks**: one look for both, or a different one per
  side.
- **Fonts, five slots** — interface chrome, conversation body, headings, code and
  tools, sidebar terminal. Each slot takes a primary family plus an optional CJK
  fallback, with a specimen that renders all five at once.
- **Twelve bundled OFL font files across eleven families** (Noto Sans/Serif SC,
  Fusion Pixel, JetBrains Mono, Fira Code, Inter and others) plus everything
  installed on this machine.
- **Settings stay in sync**: interface chrome, code and terminal fonts are
  written into **Settings → General**, so both pages show the same family.
- **Code ligatures and weight** are optional; the toggle is disabled when the
  resolved font cannot draw ligatures.

## Notes

- Three looks ship colour only (minimal, neon, blue) and keep the text font you
  already use; GitHub ships a code family but no text family. Every other look
  carries both.
- Switching custom fonts off stops applying them but keeps your picks; a scoped
  **Clear custom fonts** action clears them without changing the look. It asks
  for a second click and explains itself through the shared ⓘ control, because
  body and code fall back to the look's own fonts rather than to whatever was set
  before the plugin was installed.
- The CJK picker names the family the current look actually draws Chinese with —
  the first CJK family in the look's stack that is installed on this machine — so
  a row that follows the look never labels a font it cannot use.
- Ligature support is stated only when the resolved code family is in the
  plugin's verdict table; an unlisted family keeps the switch usable instead of
  claiming a "no" the browser cannot actually measure. With no stored
  preference the box is shown ticked only when that family really ligates.
- Everything is local: the panel reads installed font names through the plugin's
  own Host route and stores your choice in the page's storage.
