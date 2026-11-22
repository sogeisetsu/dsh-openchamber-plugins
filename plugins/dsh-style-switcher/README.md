# @local/dsh-style-switcher

Adds a **Visual styles** (`视觉风格`) panel to the left Sidebar with twenty
curated visual looks for the whole DeepSeek Harness interface, independent light
and dark picks, twelve bundled SIL OFL 1.1 webfont files across eleven families,
and an optional custom-font override that can also select fonts installed on
this machine for interface text, code blocks, and the sidebar terminal.

## Looks

| ID | Name (`en` / `zh`) | Character |
| --- | --- | --- |
| `pixel` | Pixel / 像素风 | 8-bit arcade monospace, 0px radius, hard offset shadows, scanlines |
| `minimal` | Minimal / 极简 | Near-plain paper surfaces, restrained shadows |
| `neon` | Neon / 霓虹 | Deep-space background with cyan/magenta glow |
| `forest` | Forest / 森系 | Mossy green and warm sand |
| `dusk` | Dusk / 暮霞 | Terracotta and dusk violet |
| `pixel-core` | Pixel HD / 像素·硬核 | Fusion Pixel 12px bitmap font, 0px radius, hard shadows, no scanlines |
| `github` | GitHub | GitHub light and dark palettes with Fira Code |
| `vscode` | VS Code | Classic VS Code dark and light chrome with Cascadia Code |
| `blue` | Blue | Calm monochrome blue palette |
| `eyecare` | Eye comfort / 护眼 | Low-contrast bean-green reading surface |
| `mario` | Mushroom Kingdom / 蘑菇王国 | Blue sky / night sky, pixel coins, and an 8-bit plumber watermark (dark) |
| `gta` | Los Santos / 洛圣都 | Sunset orange and night violet gradient |
| `sakura` | Sakura / 樱花 | Warm paper and low-alpha drifting sakura blossom tile |
| `ocean` | Deep sea / 深海 | Deep blue water with thin line-art wave and bubble watermark |
| `newsprint` | Newsprint / 报纸 | Cream paper, Noto Serif SC, and halftone dot grid |
| `claude` | Claude | Warm paper / `#151515` dark surface, terracotta `#c96442` / `#d97757` accent, sans-serif reading stack |
| `opencode` | Open Code | Neutral `#1c1c1c` / `#f8f8f8` greys with `#fab283` peach / `#3b5cf6` cobalt accent |
| `jinan` | Jinan / 济南 | Spring-city teal with line-art Baotu spring and Guanlan pavilion watermark |
| `paris` | Paris / 巴黎 | Seine twilight with line-art Eiffel Tower and bridge watermark |
| `terminal` | Terminal / 终端 | CRT phosphor green (`#33ff66`), zero radius, scanlines |

## How it works

- **Client half (`client.js`)**:
  - Registers a `sidebar.panellist` launcher (`id: 'style-switcher'`, `order: 60`)
    and a corresponding `main` panel (`key: 'style-switcher'`).
  - Expands each look's compact role palette (`bg`, `surface`, `ink`, `accent`,
    status colors, radius scale, elevation style, font stacks) into a full
    `{ light, dark }` token map and applies it through
    `ctx.theme.overrideTokens('@local/dsh-style-switcher', tokens)`.
  - Sets `html[data-dsh-style="<id>"]` for the currently active scheme so
    decorative conversation-area `background-image` watermarks and brand-mark
    tinting (`--dshss-brand-tint`) follow light/dark switches.
  - Keeps `[data-composer-card]` on an opaque neutral surface (`#ffffff` in
    light, `#2c2c2e` in dark) and excludes `[data-phase="plain"]` (the composer
    editable surface) from decorative background rules so the input box is never
    tinted or covered by artwork.
  - Persists the user's selection in `localStorage` under
    `dsh-style-switcher.active` (`{ v: 3, same, light, dark, font }`).
- **Host half (`index.js`)**:
  - Serves bundled `.woff2` and `.svg` files from `assets/` at
    `GET /style-switcher/assets/<name>` with `Cache-Control: public, max-age=31536000, immutable`
    (bump `ASSET_VERSION` / `FONT_FACE_VERSION` in `client.js` whenever an asset
    changes).
  - Enumerates installed system font families on Windows via registry queries at
    `GET /style-switcher/system-fonts` behind `connection.authorizeIndex(req, res)`.

## Bundled assets and licenses

See [`assets/README.md`](assets/README.md) for the full font and artwork inventory.
All bundled fonts are distributed under the **SIL Open Font License 1.1** with
license texts included under `assets/licenses/`.

## Uninstall

Disable or remove the bundle in **Settings → Plugins**. The token override
layer, `<style>` element, and `data-dsh-style` attribute are cleaned up
immediately and the interface returns to the default DSH appearance.
