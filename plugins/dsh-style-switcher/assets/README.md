# Bundled assets

Everything in this folder ships with the `dsh-style-switcher` bundle and is
served (to the page only) by the Host half at
`/style-switcher/assets/fonts/<name>` and
`/style-switcher/assets/artwork/<name>`.

## Fonts (SIL Open Font License 1.1)

| File | Family | Source | Bytes |
| --- | --- | --- | --- |
| `fonts/fusion-pixel-12px-mono-zh-hans.woff2` | Fusion Pixel 12px Mono zh-Hans | [Fusion Pixel 2026.11.10](https://github.com/TakWolf/fusion-pixel-font/releases/tag/2026.11.10) | 957,056 |
| `fonts/noto-sans-sc-400.woff2` | Noto Sans SC 400 | `@fontsource/noto-sans-sc@5.2.5` | 1,142,704 |
| `fonts/noto-sans-sc-500.woff2` | Noto Sans SC 500 | `@fontsource/noto-sans-sc@5.2.5` | 1,159,068 |
| `fonts/noto-serif-sc-400.woff2` | Noto Serif SC 400 | `@fontsource/noto-serif-sc@5.2.5` | 1,506,904 |
| `fonts/inter-400.woff2` | Inter 400 | `@fontsource/inter@5.2.5` | 23,692 |
| `fonts/inter-500.woff2` | Inter 500 | `@fontsource/inter@5.2.5` | 24,368 |
| `fonts/inter-600.woff2` | Inter 600 | `@fontsource/inter@5.2.5` | 24,304 |
| `fonts/ibm-plex-sans-400.woff2` | IBM Plex Sans 400 | `@fontsource/ibm-plex-sans@5.2.5` | 22,588 |
| `fonts/ibm-plex-sans-500.woff2` | IBM Plex Sans 500 | `@fontsource/ibm-plex-sans@5.2.5` | 24,184 |
| `fonts/ibm-plex-sans-600.woff2` | IBM Plex Sans 600 | `@fontsource/ibm-plex-sans@5.2.5` | 24,252 |
| `fonts/lexend-400.woff2` | Lexend 400 | `@fontsource/lexend@5.2.5` | 14,476 |
| `fonts/atkinson-hyperlegible-400.woff2` | Atkinson Hyperlegible 400 | `@fontsource/atkinson-hyperlegible@5.2.5` | 17,184 |
| `fonts/jetbrains-mono-400.woff2` | JetBrains Mono 400 | `@fontsource/jetbrains-mono@5.2.5` | 21,168 |
| `fonts/fira-code-400.woff2` | Fira Code 400 | `@fontsource/fira-code@5.2.5` | 23,352 |
| `fonts/ibm-plex-mono-400.woff2` | IBM Plex Mono 400 | `@fontsource/ibm-plex-mono@5.2.5` | 14,812 |
| `fonts/source-code-pro-400.woff2` | Source Code Pro 400 | `@fontsource/source-code-pro@5.2.5` | 11,048 |

The licence texts are in `licenses/<package>-OFL.txt`. `Cascadia Code` and
`Consolas` are offered by the picker through the system font family name; they
are not bundled.

IBM Plex Sans ships three weights (400/500/600) because the `ibm` look is built
on it and the host draws headings at 600: a 400-only family would have been
synthesised into a fake bold on every heading in that look.

Inter ships 400/500/600 for the same reason: the Claude look uses Inter when
Anthropic Sans is not installed, and headings and strong labels should not be
rendered as synthetic bold.

The Chinese faces are the `chinese-simplified` subsets published by Fontsource
(roughly GB2312 coverage); rare characters fall through to the next family in
the stack. Fusion Pixel is the 12 px monospaced zh-Hans build, chosen because
its Latin block keeps the ASCII backslash instead of the Japanese yen glyph that
`MS Gothic` substitutes at U+005C.

## Artwork

All artwork is original vector work drawn for this plugin, in a **thin line-art
("简笔画") language**: no fills, a handful of strokes, and a low baked alpha so
the drawing reads as a watermark behind the copy rather than as an illustration.

Each look paints its art as the conversation root's own `background-image`, so it
sits behind the messages and never reaches the sidebars or the caption row. The
composer card is glass in the host (its fill sits at low alpha over whatever is
behind it), so the stylesheet fills `[data-composer-card]` with the look's raised
surface; that keeps the input clean without cutting the drawing short above it.
Earlier attempts to fade the drawing away under the composer left every tiling
look with a visibly truncated pattern, which is why the veil is gone.

| File | Used by | Notes |
| --- | --- | --- |
| `artwork/jinan.svg` / `artwork/jinan-light.svg` | Jinan (dark / light) | Guanlan pavilion on the bank, three Baotu spring surges breaking the surface with splash drops, stone railing and pool ripples |
| `artwork/paris.svg` / `artwork/paris-light.svg` | Paris (dark / light) | Outline Eiffel Tower (arch, two platforms, spire), the Seine bank with two bridge arches and a small boat |
| `artwork/sakura.svg` / `artwork/sakura-light.svg` | Sakura (dark / light) | Tiling tile: one large and one small five-petal blossom with notched tips, filled at low alpha, plus two drifting petals |
| `artwork/ocean.svg` / `artwork/ocean-light.svg` | Deep sea (dark / light) | Three wave lines with curling crests and rising bubbles |
| `artwork/coin.svg` / `artwork/coin-light.svg` | Mushroom Kingdom | 16x16 pixel outline coin on a padded 24x24 grid so the repeats keep their spacing |
| `artwork/plumber.svg` | Mushroom Kingdom, dark only | 16x24 original pixel plumber built to the 8-bit conventions: wide red cap, tan face, brown moustache, red shirt, blue overalls with yellow buttons, brown boots; painted above the coin repeats |
| `artwork/whale-line.svg` | Brand mark (reserved) | Whale silhouette, drawn as an alpha-mask source for a future slot-based mark; not referenced by the current stylesheet |
| `artwork/whale-pixel.svg` | Brand mark (reserved) | 16x16 rasterised from `artwork/whale-line.svg`, kept in step with it; not referenced yet |

The Minecraft-style block and cloud layers of the Mushroom Kingdom look are pure
CSS gradients, not files. The brand mark is **not** swapped at the moment: the
two mark slots (`sidebar.brand.mark`, `conversation.hero.brand.mark`) are sized
by the host — the hero passes `size: 34` and its own class — so replacing the
artwork from CSS pushes a wrongly-sized box into the layout. The stylesheet only
tints the official mark and wordmark through `--dshss-brand-tint`; swapping the
artwork properly needs a registered slot component that consumes the host's
`size` prop.

## Refreshing

Download a replacement with the same file name into `fonts/` (`.woff2`) or
`artwork/` (`.svg`), keep `src/fonts.js`'s `FONT_FACES` and
`FONT_FACE_VERSION` in sync, and update this table. **Bump `ASSET_VERSION` in
`src/fonts.js` with every artwork change**, then rebuild the bundle
(`node scripts/build-client.mjs`) — the Host serves assets as immutable, so a
stable URL keeps the old drawing in the page cache. The Host route only accepts
lower-case `[a-z0-9-]` file names under `fonts/` (`.woff2`) or `artwork/`
(`.svg`).
