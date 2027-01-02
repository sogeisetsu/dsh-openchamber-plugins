# dsh-style-switcher

[![DSH compatible | 0.4.x (>=0.4.0-rc.1)](https://img.shields.io/badge/DSH_compatible-0.4.x_%28%3E%3D0.4.0--rc.1%29-4D6BFE?style=flat-square&logo=deepseek&logoColor=white)](https://github.com/deepseek-ai/deepseek-harness)

English | [中文](README.zh.md)

![Overview: the Visual styles panel](docs/overview.png)

Adds a **Visual styles** (`视觉风格`) panel to the left Sidebar with eighteen
curated looks for the whole DeepSeek Harness interface, independent light and
dark picks, bundled OFL webfonts, and a five-slot CSS-only font override. DSH's
own **Settings → General** fonts stay the baseline: the plugin reads them and
writes them only once, to undo old versions' mirrored values during the upgrade;
the sidebar terminal remains theirs. On a blank new session, fifteen looks
replace the headline with a localized slogan, while Minimal, Blue and Eye
comfort keep DSH's own.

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

- DSH `^0.4.0-rc.1` with the shipped theme, layout, sidebar, conversation and
  locale views
  (`@deepseek-ai/dsh-client-ui-theme`,
  `@deepseek-ai/dsh-client-ui-layout`,
  `@deepseek-ai/dsh-client-ui-sidebar`,
  `@deepseek-ai/dsh-client-ui-conversation`,
  `@deepseek-ai/dsh-client-locale`).
- Restart DSH once after installing. The Host serves `client.js` as one script
  because the Module Loader cannot resolve relative imports, so the generated
  bundle stays a single file.
- `localStorage` holds the persisted selection and the inert recovery flag;
  no look or font picks are written to the DSH profile.
- The Host's font routes are registered without their own gate because
  `webServer.register` already refuses unauthenticated callers (verified: an
  unauthenticated request to the plugin's asset route gets 401 before any
  handler runs). An earlier version called
  `connection.authorizeIndex(req, res)`, which the `connection` service does
  not expose, so the handler returned 404 on every request and the client could
  never list local fonts.

## Install

```sh
dsh plugin --profile <profile> add dsh-style-switcher@1.20.0
```

Or install the release tarball from
<https://github.com/sogeisetsu/dsh-openchamber-plugins/releases> by passing
the downloaded `.tgz` path to the same command. Requires DSH `^0.4.0-rc.1`;
restart DSH once after installing.

## Usage

Click the palette icon in the left Sidebar to open **Visual styles** (`视觉风格`).
A pick applies immediately — tokens, code highlighting, menus and the window
frame all follow — and is saved on this device. Light and dark can share one
look or use different ones.

### Looks

| ID | Name (`en` / `zh`) | Character |
| --- | --- | --- |
| `minimal` | Minimal / 极简 | Near-plain paper surfaces, restrained shadows |
| `neon` | Neon / 霓虹 | Deep-space background whose cyan/magenta glows drift out of the top corners into the middle band and settle there, leaving the lower half still; light mode takes the same pair one octave down (violet/fuchsia) because cyan only reads on a dark canvas |
| `pixel-core` | Pixel / 像素 | Fusion Pixel 12px bitmap font, 0px radius, hard shadows and primary colour blocks; no scanlines or artwork |
| `github` | GitHub | GitHub light and dark palettes with Fira Code |
| `vscode` | VS Code | Classic VS Code dark and light chrome with Cascadia Code |
| `blue` | Blue | Calm monochrome blue palette |
| `eyecare` | Eye comfort / 护眼 | Low-contrast bean-green reading surface |
| `mario` | Mushroom Kingdom / 蘑菇王国 | Blue sky / night sky, pixel coins, and an 8-bit plumber watermark (dark) |
| `gta` | Los Santos / 洛圣都 | Sunset orange and night violet gradient |
| `sakura` | Sakura / 樱花 | Warm paper and low-alpha drifting sakura blossom tile |
| `ocean` | Deep sea / 深海 | Deep blue water with thin line-art wave and bubble watermark |
| `newsprint` | Newsprint / 报纸 | Cream paper, Noto Serif SC, and halftone dot grid |
| `claude` | Claude | Claude Desktop's real ladder: `#fcfcfb` light canvas / `#151515` dark, ivory `#f0efec` text, clay `#d97757` fills with the deeper `#c6613f` brand, and a separate blue link role (`#184f95` / `#8ab4f8`); in dark mode the conversation and the right-side preview sidebar share the lifted `#1c1c1b` canvas, while the left sidebar stays `#111111` and app chrome `#151515` |
| `opencode` | Open Code | The official `oc-2` desktop palette: dark `#161616` canvas, `#1c1c1c` surface, `#ededed`/`#a0a0a0` text ladder and peach `#fab283`; light `#ffffff` canvas with cobalt `#3b5cf6` |
| `jinan` | Jinan / 济南 | Spring-city teal with line-art Baotu spring and Guanlan pavilion watermark |
| `paris` | Paris / 巴黎 | Seine twilight with line-art Eiffel Tower and bridge watermark |
| `ibm` | IBM | Carbon Design System: IBM Plex type, one interactive blue `#0f62fe` on the ten-step grey ladder, square corners, no decorative wash |
| `zcode` | ZCode | Z.ai's ZCode workspace: neutral grey canvas (`#f8f8f8` / `#161616`), monochrome black/white brand, restrained sky accents, small radii; the dark conversation is lifted to `#1b1b1c` while app chrome stays `#161616`, and quote excerpts use `#075985` / `#80beff` so they separate from body text |

### Hero headline

On the blank home of a standalone session, the headline follows the look in
effect and the interface language. Fifteen looks carry a localized slogan:
GitHub, VS Code, Claude, IBM and ZCode keep their official source lines, while
OpenCode and the nine world looks use original slogans. Minimal, Blue and Eye
comfort keep DSH's own headline. With split light/dark picks, the slogan follows
whichever look is currently active.

Only ZCode has an official Chinese slogan; the Chinese and all other non-source
languages are literary, non-official translations. The official source lines
are:

| Look | Official source | Notes |
| --- | --- | --- |
| GitHub | `Let's build from here` | [About page](https://github.com/about); no official Chinese |
| VS Code | `Build what comes next` | [Current site title](https://code.visualstudio.com/); `Code editing. Redefined.` is historical; no official Chinese |
| Claude | `Keep thinking.` | [2025 brand campaign](https://www.youtube.com/watch?v=FDNkDBNR7AM); current homepage says `Question what's next`; no official Chinese |
| IBM | `Let's create` | [Current brand platform](https://newsroom.ibm.com/2022-02-16-With-Lets-create,-IBM-Launches-Brand-Campaign-to-Accelerate-Innovation-with-Clients-and-Partners); `THINK` is historical; no official Chinese |
| ZCode | `Simple, Fast, Vibe‑Ready !` / `简单、迅捷、氛围十足！` | [English](https://zcode.z.ai/en) / [Chinese](https://zcode.z.ai/cn); official bilingual |

OpenCode has no official slogan, so its line is original; the nine world looks
are original as well. Apart from the official source strings above, every
translation is non-official, not brand copy; `src/slogans.js` is the single copy
source. Hero headlines end without punctuation, except for a question mark or
exclamation mark; Claude's official final period is therefore omitted when
displayed.

### Custom fonts

Five independent slots — interface chrome, conversation body, body headings,
session title, and code and tools. Each takes **one** family and prepends it to
the active look/host chain, so the chosen family serves every glyph it has and
Chinese text falls through the unchanged fallback chain. The separate CJK
picker was removed: it was the second entry of the same chain but read as a
second independent setting, and the text pickers already list Chinese
families. A `cjk` value stored by an older version still applies; there is just
no control for it. The code slot still filters to families built for it.

Fourteen bundled SIL OFL 1.1 font files across eight families (Noto Sans SC,
Noto Serif SC, Fusion Pixel, IBM Plex Sans, IBM Plex Mono, JetBrains Mono,
Fira Code and Inter) are served locally; open-source look families that are not
bundled, plus families installed on this machine, are also offered. A full
specimen renders all five slots at once, and each slot previews its own sample
while expanded. The session title gets its own optional weight override with a
live preview, and code gets optional ligatures and a weight override.

The ligature switch is shown only for a family known to draw ligatures
(`LIGATURE_KNOWN` in `src/fonts.js`); a family known not to ligate gets a
one-line note instead of a control, and an unlisted family gets neither.
There is no disabled switch and no "depends on the font" sentence: a control
that cannot keep its promise is worse than no control.

### Panel design (Fluent, driven entirely by host tokens)

The settings panel reads as a **Fluent Design** surface — layered cards, a
shared menu material, depth on hover — while every value it paints still comes
from the host: the panel is recoloured by whichever look is active and by the
light/dark scheme, exactly like the rest of the interface.

| Fluent fundamental | How the panel expresses it | Where the value comes from |
| --- | --- | --- |
| Material (Acrylic) | The font picker's own popup uses the host's semi-transparent menu surface, `backdrop-filter: blur(18px) saturate(1.25)`, and a 1 px lit top edge | `--dsw-menu-surface-fill`, `--dsw-shadow-lv2` |
| Depth | A card rests as a hairline and no shadow; hover lifts it 1 px, brightens the border and hands it the **look's own** elevation | `--dsw-shadow-lv1-blur`, `--dsw-alias-border-l4` |
| Light | Hover, selected and active states are tint washes rather than new colours | `--dsw-alias-interactive-bg-hover`, `--dsw-alias-interactive-bg-hover-accent` |
| Motion | One 150 ms ease for hover, border, shadow and the slot chevron, disabled wholesale under `prefers-reduced-motion: reduce` | stylesheet only |
| Scale | A single spacing rhythm (32 px page inset, 20 px between groups) | stylesheet only |

**Geometry is not fixed.** Every radius in the panel is a
`var(--dsw-radius-*)` reference, so the cards and controls follow the active
look's own radius scale: a default look renders them rounded, the `pixel-core`,
`ibm` and other square looks render them with square corners. That is a
deliberate trade-off — a hardcoded Fluent 4/8 px radius would have flattened
the geometry of every look into one shape and contradicted the point of the
panel. The Fluent character therefore lives in the material, depth, motion and
spacing, none of which fight the look.

The shared ⓘ control and the font-weight dropdowns follow the shipped controls:
the ⓘ follows the Information button (ghost 20 px button, the 11 px info glyph,
portalled tooltip bubble with a 300 ms hover delay and click-to-pin), and the
selectors match the preference-row pill and portalled Menu (36 px pill,
translucent card, 34 px check-marked rows). Native checkbox controls keep their
host styling with an explicit `background` and `color` so they stay readable in
dark mode.

## Settings

The selection is persisted in `localStorage` under `dsh-style-switcher.active`
(`{ v: 6, same, light, dark, font }`). A `v2`/`v3` entry is migrated by reading
each old role as that slot's primary pick; a `v4` entry's `ligatures: false` is
read as "follow the font" so an upgrade never silently turns code ligatures
off; a `v5` entry's heading pick is copied into the new session-title slot once
so the saved appearance survives the split.

- **Settings → General stays in charge of its own fonts.** It is the baseline
  this panel reads from the theme snapshot, never writes, and the sidebar
  terminal is managed there too because DSH's xterm reads
  `theme.fontFamilies.terminal` in JavaScript and cannot be styled by a CSS
  contract. A one-time upgrade migration restores the interface, code and
  terminal values the old versions wrote through `ctx.theme.setFontFamily`,
  but only when the live value is still exactly that old write; a later edit in
  Settings wins.
- **Keeping and clearing custom picks.** Turning custom fonts off only stops
  applying them; the section says the picks are still saved. A scoped **Clear
  custom fonts** action clears the five slots, session title weight, ligature
  switch and code weight without touching the selected look (the footer's
  restore resets both). Because clearing is not reversible, it asks once — the
  first click arms it for five seconds — and the shared ⓘ control beside it
  states what is cleared and that body and code fall back to the current look
  or the Settings baseline.
- **Font availability.** Every expanded slot prints its resolved chain — custom
  pick, look face, host setting or built-in stack — so the reader can see which
  family draws and where Chinese sits; the line never disappears just because
  the source is the host baseline. Availability is measured with a canvas
  advance-width check for installed families (`document.fonts.check()` reports
  success for families that do not exist), while a family this bundle ships
  counts as available without a probe: an unused webfont would otherwise be
  reported missing. A typed family the Host could not enumerate becomes a
  selectable entry of its own.
- **Reloading installed fonts.** The installed list ages out after ten minutes
  and a **Reload installed fonts** action refetches it, so a family installed
  while the interface is open shows up without a page reload.

## Limits and data safety

- **Hero headline scope.** The slogan layer only touches the standalone blank-home
  title. An owner-provided `headline`, embedded conversations and session pages
  are untouched; the Preview badge, headline type and layout still come from the
  host. A host without the `conversation.hero.headline` slot keeps its own
  headline.
- Three looks ship colour only (minimal, neon, blue) and keep the host text
  font; every other look carries its own families per slot, with GitHub, Claude
  and ZCode giving the session title a separate serif stack. Claude's dark
  right-side preview sidebar and ZCode's dark conversation use lifted reading
  surfaces without lightening app chrome; ZCode quote excerpts use their own
  blue so they stay distinct from body text in both schemes.
- **Bundled versus remote fonts.** All bundled fonts are distributed under the
  SIL Open Font License 1.1; the full inventory is in `assets/README.md` and
  license texts live under `assets/licenses/`. IBM Plex Sans ships four weights
  (400/500/600/700) because the `ibm` look needs 700 for Markdown h1–h3 while
  the host draws headings at 600; its Chinese text stays on Noto Sans SC
  because IBM Plex Sans SC Regular reads too light at UI sizes. Inter ships
  400/500/600 so the Claude look's headings and strong labels do not render as
  synthetic bold. The Chinese faces are Fontsource's `chinese-simplified`
  subsets (roughly GB2312 coverage), so rare characters fall through to the
  next family. Fusion Pixel is the 12 px monospaced zh-Hans build, chosen
  because its Latin block keeps the ASCII backslash instead of the Japanese yen
  glyph that `MS Gothic` substitutes at U+005C.
- Open-source families that are not bundled (Linux Biolinum, Liberation Serif,
  Source Serif 4, Sarasa Mono SC, plus PlemoCJK Term SC for the Claude code
  stack) are declared from public CDNs (`@import` / remote `@font-face`) and
  are not downloaded into the package. Bundled CJK families also fetch missing
  faces remotely: Noto Sans SC gets 400/500 locally plus 600 from the CDN, and
  Noto Serif SC gets 400 locally plus 500/600 from the CDN; Source Serif 4
  ships 400/500/600 from the CDN. They fall back along the font chain when
  offline. Remote-declared families are also listed in `BUILTIN_FONTS` so the
  custom font picker offers and searches them. Sarasa Mono SC is marked as
  ligature-capable in `LIGATURE_KNOWN` (it is built on Iosevka), while
  PlemoCJK Term SC is marked as not supporting programming ligatures; every
  Chinese monospace slot uses Sarasa Mono SC. Claude's fallback stack uses
  Inter in place of the removed DM Sans. Closed-source families such as Times
  New Roman, Anthropic Sans/Serif/Mono, Segoe UI or Cascadia Code appear as
  plain names in the stacks only.
- **Artwork** is original vector line-art shipped under `assets/artwork/`,
  painted as the conversation root's own `background-image` behind messages
  (never in sidebars or the caption row). The composer card is glass in the
  host, so `[data-composer-card]` is filled with the look's raised surface to
  keep the input clean without cutting the drawing short above it. The brand
  mark is not swapped: the host sizes both mark slots, so the stylesheet only
  tints the official mark and wordmark through `--dshss-brand-tint`.
- **Crash containment** (a renderer must never die because of a theme):
  - `theme/change` is handled through a microtask, so a host snapshot change
    cannot re-enter the sync that observed it.
  - `overrideTokens` publishes `theme/change` as well, so the token layer is
    registered once per selection signature and the `theme/change` reaction
    only refreshes the scheme-dependent parts. Without that split the plugin
    re-registered its own layer forever.
  - A sync storm cools down for 5 s and only suspends the plugin permanently
    after three trips within a minute, so a startup burst does not leave the
    panel visible but inert.
  - Each sync phase runs in its own `try/catch`, so a failure in one part never
    escapes to the host and the rest of the interface keeps working.
  - `localStorage.setItem('dsh-style-switcher.safe', '1')` makes the plugin
    completely inert for the next load, which is the recovery path for a bad
    build.
- Ligature support is answered only from `LIGATURE_KNOWN`; everything else is
  "unknown" and keeps the switch usable. Two other approaches were tried and
  dropped because they lie: measuring rendered width misses every monospace
  ligature (the glyph occupies exactly the cells it replaces, which is how
  Cascadia Code got a disabled checkbox over visibly ligated code), and
  reading a font file's `calt`/`liga` features cannot separate Consolas or
  Courier New — both declare those features for ordinary f‑i ligatures — from
  a code face that actually ligates. The family judged is the one the slot
  really resolves to: the slot's own pick, else the first **installed
  concrete** family in the look's code stack (so a stack led by `ui-monospace`
  names Consolas rather than "system monospace"), else the host's own code
  setting — so a look with no fonts of its own (minimal, neon, blue) is judged
  on the font that will actually draw.
- Installed font names are read locally through the plugin's own Host route;
  picks stay in this browser's `localStorage`. A platform that yields no font
  list (Windows font registry, macOS `system_profiler` with a stock-directory
  scan fallback, Linux `fc-list : family`) is not an error — only a failed
  request reports one, with its HTTP status and a retry action.

## How it works

### Client half (`client.js`)

- Registers a `sidebar.panellist` launcher (`id: 'style-switcher'`,
  `order: 60`) and a corresponding `main` panel (`key: 'style-switcher'`).
- Registers a `conversation.hero.headline` HOC layer with `locale: NS`. For the
  active look it renders the slogan keyed in `src/slogans.js` in the current
  interface language; for a look without a slogan (default, Minimal, Blue and
  Eye comfort) or an interface locale outside the eight shipped dictionaries it
  returns the host's own children, leaving the official headline in place. A
  host without that slot never applies the layer. With split light/dark picks
  the layer follows the active scheme.
- Paints every style card from the same resolved token map as the live
  override: its rail is the look's left-sidebar fill and its main field is the
  effective conversation canvas, including a look's explicit `conversationBg`.
  Previews keep no second hand-maintained colour palette.
- Expands each look's compact role palette (`bg`, `surface`, `ink`, `accent`,
  an optional separate `link`, status colors, radius scale, elevation style,
  font stacks) into a full `{ light, dark }` token map and applies it through
  `ctx.theme.overrideTokens('dsh-style-switcher', tokens)`. The map covers the
  host's skin layer: aliases, `--dsw-specific-*` fills, the menu surface,
  radii, shadows, elevation, focus and the Shiki syntax variables, so menus,
  cards and code blocks follow the look instead of staying host blue.
- Keeps the composer's `--dsw-specific-input-major` on an opaque neutral
  derived from the look's lightness, so the input box is never tinted by the
  palette and the decorative art behind the pane cannot show through it.
- Lifts dark-mode `ink-3` and `caption` until they clear 4.5:1 against the
  surface. Several looks had carried their light-mode low-emphasis steps into
  the dark palette; light mode only enforces a "not below the host" floor so a
  quiet paper look keeps its character.
- Keeps a code block's fill a visible step away from the page canvas: a look
  whose declared code fill matched its background lost both the block and its
  hairline border. The step is enforced in `modeTokens`, not per look. ZCode
  declares its own `#eaeaea` light / `#242424` dark fills and draws a hairline
  around the block-level `md-code-block` (banner included), so the boundary
  survives on its lifted `#1b1b1c` dark conversation canvas; inline code keeps
  its own chip fill and hairline.
- Promotes the preset picker's row descriptions to the look's secondary label
  colour in ZCode light, where the caption step was too faint on the menu
  surface; the caption token stays unchanged everywhere else.
- Gives ZCode's composer reference tokens — claimed command chips, atomic
  reference chips, and editable plain-text `/skill` references — the same
  `--dsw-alias-link` accent as an interactive skill chip in a sent bubble, so a
  `/skill` keeps one colour across send; invalid chips keep their error colour.
- Keeps status colours legible at dot size. A status colour also paints 4–6px
  sidebar dots and the approval panel, so `modeTokens` lifts `warn`, `success`
  and `error` above 3:1 along their own hue (blend toward black on light, white
  on dark) instead of letting one fall below the UI floor. Open Code's light
  warning and VS Code's pale `#dcdcaa` were the two that needed it; the latter
  now uses VS Code's real `editorWarning` gold `#cca700`.
- Resolves every slot through one read-only ladder: the look's per-slot stack,
  DSH's current **Settings → General** list, then DSH's built-in stack; a
  custom pick is prepended to that base stack instead of replacing it, so the
  look's families stay as fallbacks behind the custom font. Each look stores
  `ui`, `body`, `heading`, `sessionTitle` and `code` separately, so a look can
  give the session title its own face (GitHub, Claude and ZCode do). A look
  with no font for a slot (minimal, neon and blue define none) therefore falls
  through to the host baseline instead of inventing a family, and the panel
  prints the same chain the stylesheet applies.
- **Never writes DSH's font settings.** The plugin used to mirror the
  interface, code and terminal slots into `ui-theme` through
  `ctx.theme.setFontFamily`, which made the panel's "interface" slot change
  the conversation body too. That coupling is gone: the host setting is a
  baseline read from the theme snapshot, and all plugin faces are applied with
  scoped CSS. The one-time upgrade migration described under Settings restores
  only values still matching the old writes.
- Shiki colours are separated, not just themed: every token is pushed at least
  ΔE 10 from the other core tokens (14 for keywords), so a code block reads as
  highlighted instead of one flat hue. GitHub, VS Code, Claude, Open Code and
  IBM pin their real syntax palettes; the rest derive from the look.
- Sets `html[data-dsh-style="<id>"]` for the currently active scheme so
  decorative conversation-area `background-image` watermarks and brand-mark
  tinting (`--dshss-brand-tint`) follow light/dark switches.
- Keeps `[data-phase="plain"]` (the composer's editable surface) out of
  decorative background rules, and also excludes `[contenteditable]` from every
  one of them. The composer's editable div carries `data-phase` too, driven by
  DSH's submit state machine: it is `plain` while typing and becomes
  `claimed` / `submitting` / `sending` for the length of a send. Before the
  `contenteditable` exclusion, clicking Send made the whole decorative wash —
  the neon glow, the sakura tiles, the newsprint dots — match the input box for
  that moment and paint it, then vanish when the phase returned to `plain`.
  That was the flash seen on send. The same exclusion is applied to the custom
  font scope in `src/plugin.js`.
- The thinking block's title row (`[data-disclosure-header]` in DSH's `VJlF5q`
  module) is sticky while expanded and paints itself with the opaque
  `var(--dsw-alias-bg-base)`; under neon that strip cut a black band out of the
  drifting wash. Under neon it turns into a glass strip instead: a 58% tint of
  its own `bg-base` plus `backdrop-filter: blur(14px) saturate(1.2)`, at
  specificity (0,5,1) to beat the host's (0,4,0). The row stays sticky, the
  wash shows through the tint, and thought text scrolling behind it is blurred
  instead of legible. The host's `--dsw-linear-gradient-think` /
  `--dsw-linear-think-select` tokens turned out to have no consumer in the
  current DSH build, so they are left alone.
- **Neon drifts, everything else stays still.** The neon wash is two glow
  layers sized at 170% and swept through positions that never leave 0%–100%,
  which is what makes a moving gradient safe: a layer only wraps or exposes a
  hard edge once its position passes those bounds, so the wash cannot show a
  seam at any point of the cycle.
- The two glows leave the **top corners** and converge on the band just above
  the middle of the pane, then settle. The lower half of the screen never
  moves: the lowest a glow centre reaches is 50% of the pane height. A 36 s
  cycle splits into a 12.6 s inbound leg at roughly 33 px/s (on a 1200×800
  pane), a hold from 35% to 60% that still drifts about 4 px/s, and a slower
  return so the light appears to linger.
- **The path is randomised per page load.** `src/neon-path.js` generates a
  fresh `@keyframes dshss-neon-drift` with a seeded PRNG, samples a smooth
  Hermite curve through random waypoints (28 stops), and injects it after the
  stylesheet so it wins the name; the fixed keyframes in `src/styles.js` are
  the fallback when the generator cannot run. Waypoints are chosen in pane
  percentages and clamped to a centre band no lower than 50%, so no random
  roll can put a glow in the lower half, and every emitted position stays in
  0–100 so no layer can expose an edge.
- The hold is a settle, **not a stop**. Freezing a gradient dead reads as a
  stalled animation, and each ellipse is 48rem tall with a long falloff, so
  the light is still fading into the transcript well below where the movement
  ended — that soft tail is the afterglow, with no edge for it to stop against.
- Both centres sit at `at 50% 50%`, **not** at corner anchors. A
  `background-position` percentage moves an oversized layer by
  `(size − 100)%` of the box and only in the negative direction, so a glow
  anchored near an edge can only slide further out of the pane. The first cut
  anchored them at `at 10% -8%` / `at 90% -2%`, moved at 0.3 px a second, and
  was reported twice: "nothing is moving", then "it changes, but only along
  the two top edges".
- The drift is **not** gated on `prefers-reduced-motion`. That gate is the
  right default for interface motion, but a machine whose Windows animation
  setting is off reports `reduce`, and the wash then looked exactly like a
  broken build. The movement is low-alpha, text-free and does not reflow
  anything, so it runs unconditionally: deleting the one `animation`
  declaration in `src/styles.js` removes the effect entirely.
- Light mode is deliberately violet/fuchsia rather than cyan: `#22e0ff`
  measures 1.44:1 on the look's own light canvas, so the cyan is reserved for
  the dark scheme, where it is the point.
- **Inline code reads as its own chip under neon.** Its fill is a tint of the
  accent instead of a near-page neutral: `#cfbcff` on light (1.55:1 against
  the page, 10.2:1 text contrast), `#1f4a61` on dark (1.91:1, 8.0:1 text
  contrast), and the host's 6% hairline border is raised to the accent at 55%.
  The border rule matches both the hashed `_markdown` module class and the
  shared renderer's plain `.markdown`.
- The five font slots are CSS-only under `html[data-dsh-fonts]`. The interface
  face writes `--dsw-font-family` on `body`; the conversation body re-states
  its family on `[data-message-bubble]` and on the assistant Markdown root
  itself, because `.markdown` uses a `font:` shorthand that would otherwise
  ignore an ancestor family. Body headings and the session title are pinned
  separately so a body face cannot bleed into either. The session title slot
  styles the conversation header (shell chrome outside `[data-phase]`) by
  matching the CSS-module local name `[class*="_titleCluster"]`, and its
  optional weight overrides the host's `_crumbCurrent` weight (500) — see
  [`docs/dsh-conversation-header-dom.md`](../../docs/dsh-conversation-header-dom.md).
  The code slot writes `--ds-font-family-code` on `body`; that reaches Markdown
  code, inline code and tool output without changing the host's persisted
  code-font setting.
- The picker is the plugin's own combobox (search field, scrollable list,
  keyboard navigation) rather than a native `<datalist>`, which cannot scroll
  or be searched and owns an unstyleable arrow. Panel copy ships complete in
  all eight locales (`zh`, `en`, `ja`, `es`, `fr`, `de`, `ru`, `pt`).

### Host half (`index.js`)

- Serves bundled `.woff2` fonts from `assets/fonts/` and `.svg` artwork from
  `assets/artwork/` at `GET /style-switcher/assets/fonts/<file>` and
  `GET /style-switcher/assets/artwork/<file>` with
  `Cache-Control: public, max-age=31536000, immutable` (bump `ASSET_VERSION` /
  `FONT_FACE_VERSION` in `src/fonts.js` whenever an asset changes, then
  rebuild the bundle). The route only accepts lower-case `[a-z0-9-]` names
  under `fonts/` (`.woff2`) or `artwork/` (`.svg`).
- Enumerates installed system font families behind
  `GET /style-switcher/system-fonts`: the Windows font registry,
  `system_profiler` (with a stock-directory scan as fallback) on macOS, and
  `fc-list : family` on Linux.
- **Authentication is the web server's job.** The route is registered without
  its own gate; `webServer.register` already refuses unauthenticated callers.

### Source layout and the generated bundle

The Host serves `client.js` as one script, so `client.js` is **generated** from
`src/` and committed; never edit it by hand. `scripts/gen-default-tokens.mjs`
writes `src/host-tokens.js` and then rebuilds the bundle, so the snapshot and
the artifact stay in one step.

| Path | What lives there | Lines |
| --- | --- | --- |
| `src/00-boot.js` | loader wrapper, React handle, shared constants | ~15 |
| `src/palette.js` | colour maths: contrast floors, hue steps, ΔE separation | ~130 |
| `src/looks-base.js`, `src/looks-added.js` | the eighteen looks' role palettes | ~570 |
| `src/tokens.js` | role palette → `--dsw-*` alias/radius/shadow tokens | ~260 |
| `src/host-tokens.js` | generated snapshot of the host's own token values | ~230 |
| `src/fonts.js` | font model: slots, stacks, resolver, ligature support | ~450 |
| `src/neon-path.js` | per-load randomised drift path for the neon glow | ~160 |
| `src/styles.js` | the panel's own stylesheet and decorative overlays | ~290 |
| `src/copy-base.js`, `src/copy-v11.js`, `src/copy-v14.js` | the eight locale dictionaries | ~940 |
| `src/slogans.js` | the fifteen hero slogans in eight locales, look-key map and provenance notes | ~170 |
| `src/state.js` | persisted selection, store, apply hooks | ~280 |
| `src/components.js` | shared panel pieces and the font specimen | ~280 |
| `src/pickers.js` | the combobox font pickers | ~880 |
| `src/plugin.js` | `apply()`: token layer, attribute, font CSS, slots | ~480 |
| `src/99-tail.js` | the exported `{ inject, apply }` | ~8 |

### Plugin page copy

The Plugin Manager detail page renders a **localized** document instead of this
README: `locale/en.json` declares `meta.detail: docs/DETAIL.md` and
`locale/zh.json` declares `docs/DETAIL.zh.md`, each with its own Overview image
(`docs/overview.png` and `docs/overview.zh.png`). Without that declaration the page falls back to this
README, which is why the bundle ships both. Keep the two documents in sync when
the feature set changes; `meta.description` in the same locale files carries the
one-paragraph summary the page shows above the image.

## Development checks

Rebuild after any edit under `src/`, and check the generated bundle, locale
copy, ligature verdicts and preview/theme parity:

```sh
node scripts/build-client.mjs           # write client.js
node scripts/build-client.mjs --check   # 1 when client.js is stale or src/ and PARTS disagree
node scripts/check-copy.mjs             # 1 on a missing, unpaired or used-but-undefined key
node scripts/check-ligatures.mjs        # 1 when a code-capable family has no verdict
node scripts/check-preview.mjs          # preview/theme parity, special canvases, quote contrast
```

`node scripts/check-plugin-docs.mjs --only dsh-style-switcher` checks the
bilingual three-layer documentation. `src/host-tokens.js` carries a generated
table of the host's own token values, which a split light/dark pick needs for
whichever side is set to "default". It is produced from the installed theme
package, never edited by hand:

```sh
node scripts/gen-default-tokens.mjs --asar "<DSH install>/resources/app.asar"
```

Re-run it after a DeepSeek Harness upgrade and commit the result. The generated
block sits between the `GENERATED:BEGIN/END default-tokens` markers. `--check`
verifies that the markers exist and that `client.js` matches `src/`; it does
**not** know whether the snapshot is older than the installed host. Only a run
with `--asar` recomputes it; the generator prints the host version it read, but
the snapshot itself stores only token values, so treat a post-upgrade run as
the freshness procedure rather than relying on a recorded version. The snapshot
was refreshed from DSH `0.4.0-rc.1` in 1.19.1, adding the three host tokens
introduced by that release: `--dsw-alias-appearance-selected-border`,
`--dsw-alias-appearance-selected-fill`, and
`--dsw-alias-bg-presentation-stage`.

## Uninstall

Disable or remove the bundle in **Settings → Plugins**. The token override
layer, `<style>` element, and `data-dsh-style` attribute are cleaned up
immediately and the interface returns to the default DSH appearance.

## License

MIT — see the repository [LICENSE](../../LICENSE). All bundled fonts under
`assets/fonts/` are distributed under the SIL Open Font License 1.1, with texts
in `assets/licenses/` and the full inventory in `assets/README.md`.
