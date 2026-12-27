# Visual styles

Eighteen curated looks for the whole DeepSeek Harness interface, picked
independently for light and dark, plus a five-slot CSS-only font override.

![The style panel with two look cards and a font sample](preview.svg)

## Where it lives

The palette icon in the left sidebar opens **Visual styles**. A pick applies
immediately — tokens, code highlighting, menus and the window frame all follow —
and is saved on this device.

## What you get

- **Eighteen looks** — from a plain paper surface to Claude, Open Code, GitHub,
  VS Code, IBM, ZCode, pixel, city and illustrated themes.
- **Independent light and dark picks**: one look for both, or a different one per
  side.
- **Fonts, five slots** — interface chrome, conversation body, body headings,
  session title, and code and tools. Each slot takes one family; Chinese text
  falls through the chain, with a specimen that renders all five at once. The
  session title has its own weight picker whose value shows up live in the
  preview.
- **Fourteen bundled OFL font files across eight families** (Noto Sans/Serif SC,
  Fusion Pixel, IBM Plex Sans/Mono, JetBrains Mono, Fira Code and Inter)
  plus open-source style families fetched on demand from public CDNs (including
  IBM Plex Sans SC, which gives the IBM look its Chinese glyphs) and everything
  installed on this machine.
- **Settings stay in charge of their own fonts**: **Settings → General** is the
  baseline this panel reads, never writes. The sidebar terminal is managed there
  too, because DSH's xterm takes its family from the theme snapshot.
- **Code ligatures and weight** are optional; the toggle is disabled when the
  resolved font cannot draw ligatures.

## Notes

- Three looks ship colour only (minimal, neon, blue) and keep the host text font;
  every other look carries its own families per slot, with GitHub, Claude and
  ZCode giving the session title a separate serif stack.
- Switching custom fonts off stops applying them but keeps your picks; a scoped
  **Clear custom fonts** action clears them without changing the look. It asks
  for a second click and explains itself through the shared ⓘ control, because
  body and code fall back to the current look or the Settings baseline.
- Every expanded slot prints the chain it really uses — custom, look, Settings or
  built-in — so the family that draws (Latin and Chinese) is visible instead of
  described, whether or not the look ships a text face.
- The ligature switch appears only for a family known to draw ligatures; a
  family known not to gets a note instead of a control, and an unlisted family
  gets neither.
- Claude's dark right-side preview sidebar and ZCode's dark conversation use
  lifted reading surfaces without lightening app chrome; ZCode quote excerpts
  use their own blue so they stay distinct from body text in both schemes.
- Installed font names are read locally through the plugin's own Host route and
  your choice is stored in the page's storage; bundled fonts are served by the
  plugin, while open-source look fonts that are not bundled load from public
  CDNs on demand and fall back to the chain when offline.

## License

MIT License — see the repository [LICENSE](../../../LICENSE).
