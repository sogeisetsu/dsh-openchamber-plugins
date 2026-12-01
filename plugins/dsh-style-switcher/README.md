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
| `claude` | Claude | Claude Desktop's real ladder: `#fcfcfb` light canvas / `#151515` dark, ivory `#f0efec` text, clay `#d97757` fills with the deeper `#c6613f` brand, and a separate blue link role (`#184f95` / `#8ab4f8`) |
| `opencode` | Open Code | The official `oc-2` desktop palette: dark `#161616` canvas, `#1c1c1c` surface, `#ededed`/`#a0a0a0` text ladder and peach `#fab283`; light `#ffffff` canvas with cobalt `#3b5cf6` |
| `jinan` | Jinan / 济南 | Spring-city teal with line-art Baotu spring and Guanlan pavilion watermark |
| `paris` | Paris / 巴黎 | Seine twilight with line-art Eiffel Tower and bridge watermark |
| `terminal` | Terminal / 终端 | CRT phosphor green (`#33ff66`), zero radius, scanlines |

## How it works

- **Client half (`client.js`)**:
  - Registers a `sidebar.panellist` launcher (`id: 'style-switcher'`, `order: 60`)
    and a corresponding `main` panel (`key: 'style-switcher'`).
  - Expands each look's compact role palette (`bg`, `surface`, `ink`, `accent`,
    an optional separate `link`, status colors, radius scale, elevation style,
    font stacks) into a full `{ light, dark }` token map and applies it through
    `ctx.theme.overrideTokens('@local/dsh-style-switcher', tokens)`. The map
    covers the host's skin layer: aliases, `--dsw-specific-*` fills, the menu
    surface, radii, shadows, elevation, focus and the Shiki syntax variables, so
    menus, cards and code blocks follow the look instead of staying host blue.
  - Keeps the composer's `--dsw-specific-input-major` on an opaque neutral
    derived from the look's lightness, so the input box is never tinted by the
    palette and the decorative art behind the pane cannot show through it.
  - Lifts dark-mode `ink-3` and `caption` until they clear 4.5:1 against the
    surface. Several looks had carried their light-mode low-emphasis steps into
    the dark palette; light mode only enforces a "not below the host" floor so a
    quiet paper look keeps its character.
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
  - Enumerates installed system font families behind
    `GET /style-switcher/system-fonts` and `connection.authorizeIndex(req, res)`:
    the Windows font registry, `system_profiler` (with a stock-directory scan as
    fallback) on macOS, and `fc-list : family` on Linux. A platform that yields
    nothing is not an error — only a failed request reports one.

## Regenerating the host token snapshot

`client.js` carries a generated table of the host's own token values, which a
split light/dark pick needs for whichever side is set to "default". It is
produced from the installed theme package, never edited by hand:

```sh
node scripts/gen-default-tokens.mjs --asar "<DSH install>/resources/app.asar"
```

Re-run it after a DeepSeek Harness upgrade and commit the result. The generated
block sits between the `GENERATED:BEGIN/END default-tokens` markers and records
the host version it came from.

## Bundled assets and licenses

See [`assets/README.md`](assets/README.md) for the full font and artwork inventory.
All bundled fonts are distributed under the **SIL Open Font License 1.1** with
license texts included under `assets/licenses/`.

## Uninstall

Disable or remove the bundle in **Settings → Plugins**. The token override
layer, `<style>` element, and `data-dsh-style` attribute are cleaned up
immediately and the interface returns to the default DSH appearance.
