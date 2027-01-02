# Visual styles

Eighteen curated looks for the whole DeepSeek Harness interface, with
independent light and dark picks, bundled OFL fonts, and a five-slot CSS-only
font override, and a blank-session headline that can carry a look-specific
slogan.

![Overview: the Visual styles panel](overview.png)

## Features

- **Eighteen looks** — from a plain paper surface to Claude, Open Code, GitHub,
  VS Code, IBM, ZCode, pixel, city and illustrated themes.
- **Look-specific hero headline** — fifteen looks replace the blank new-session
  headline with a slogan in all eight interface languages; Minimal, Blue and
  Eye comfort keep DSH's own. The official lines come from GitHub, VS Code,
  Claude, IBM and ZCode; only ZCode has an official Chinese line, so every
  other translation is literary and non-official. OpenCode has no official
  slogan and its line is original.
- **Independent light and dark picks**: use one look for both, or a different
  look per side. A pick applies immediately to tokens, code highlighting, menus
  and the window frame, and is saved on this device.
- **Five font slots** — interface chrome, conversation body, body headings,
  session title, and code and tools. Each slot takes one family; Chinese text
  falls through the chain, with a specimen that renders all five at once. The
  session title also has its own weight picker whose value shows up live in the
  preview.
- **Fourteen bundled OFL font files across eight families** (Noto Sans/Serif SC,
  Fusion Pixel, IBM Plex Sans/Mono, JetBrains Mono, Fira Code and Inter), plus
  open-source style fonts fetched on demand from public CDNs and fonts
  installed on this machine.
- **Settings stay in charge of their own fonts**: **Settings → General** is the
  baseline this panel reads, never writes. The sidebar terminal is managed
  there too, because DSH's xterm takes its family from the theme snapshot.
- **Code ligatures and weight** are optional. The ligature switch appears only
  for a family known to draw ligatures; a family known not to gets a note
  instead of a control, and an unlisted family gets neither.

## Usage

- Click the palette icon in the left Sidebar to open **Visual styles** and
  choose a look for light and/or dark.
- Start a blank new session with a look that carries a slogan; its headline
  follows the active light/dark look and the current interface language.
- Turn on custom fonts to set the five slots. Every expanded slot prints the
  chain it really uses — custom, look, Settings or built-in — so the family
  that draws Latin and Chinese is visible instead of described.

## Limits and notes

- Three looks ship colour only (minimal, neon, blue) and keep the host text
  font; every other look carries its own families per slot, with GitHub,
  Claude and ZCode giving the session title a separate serif stack.
- Turning custom fonts off stops applying them but keeps your picks; a scoped
  **Clear custom fonts** action clears them without changing the look. It asks
  for a second click and explains itself through the shared ⓘ control, because
  body and code fall back to the current look or the Settings baseline.
- Claude's dark right-side preview sidebar and ZCode's dark conversation use
  lifted reading surfaces without lightening app chrome; ZCode quote excerpts
  use their own blue so they stay distinct from body text in both schemes.
- ZCode code blocks use `#eaeaea` light / `#242424` dark fills plus a hairline
  around the block-level code box so they stay distinct from the page, while
  inline code keeps its own chip; in ZCode light the mode-picker descriptions
  use the look's secondary label step instead of the faint caption step.
- Installed font names are read locally through the plugin's Host route and
  your choice is stored in this browser's localStorage. Bundled fonts are
  served by the plugin, while open-source look fonts that are not bundled load
  from public CDNs on demand and fall back to the chain when offline.
- Five brand-derived headlines keep their official source language: GitHub's
  About page, VS Code's current site title, Claude's 2025 brand campaign, IBM's
  brand platform, and ZCode's bilingual homepage. Only ZCode's Chinese line is
  an official localisation; other-language renderings are non-official literary
  translations. OpenCode has no official slogan. Sources are listed in the
  README.

## License

MIT; bundled fonts are SIL OFL 1.1 — see the README.
