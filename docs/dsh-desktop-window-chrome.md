# The Windows desktop window chrome: title-bar overlay and content radius

Answers: why a zero-radius theme still shows a rounded corner inside the desktop
window, where that corner comes from, and how a plugin can own it.

## Two different surfaces

1. **Native title-bar overlay** — main process, `lib/main.js`:

   ```js
   titleBarStyle: "hidden",
   titleBarOverlay: {
     height: 40,
     color: chromeFallbackFill(),
     symbolColor: nativeTheme.shouldUseDarkColors ? "#f9fafb" : "#0f1115",
   },
   ```

   `chromeFallbackFill()` returns `#f9fafb` (light) / `#1b1b1c` (dark); its own
   comment calls it an approximation of `--dsw-static-neutral-bluish-50` / `-900`.
   The renderer may replace it at runtime over IPC
   `dsh-desktop:windows-appearance` → `setTitleBarOverlay({ color, symbolColor })`.

2. **Web-side layout frame** — `@deepseek-ai/dsh-client-ui-layout`, in its client
   bundle:

   ```css
   [data-windows-titlebar] .<hash>_frame    { --dsh-windows-content-radius: 16px;
                                             padding-top: var(--dsh-windows-titlebar-height);
                                             background: var(--dsw-specific-sidebar-fill) }
   [data-windows-titlebar] .<hash>_centerCol { background: var(--dsw-alias-bg-base);
                                             border-radius: var(--dsh-windows-content-radius) 0 0 0;
                                             corner-shape: round }
   ```

## The mechanism

- `data-windows-titlebar` is an attribute on `<html>` (`document.documentElement`),
  not on a wrapper element.
- `--dsh-windows-content-radius` is **defined on the frame element and consumed by
  its child** `_centerCol`. A theme that publishes variables on `:root` (for
  example `ctx.theme.overrideTokens`) cannot change a value assigned later on an
  element.
- Class names are CSS Modules: `<buildHash>_<localName>`. The hash changes on every
  build, so match the local name (`[class*="_centerCol"]`). The installation
  contains exactly one `_centerCol`.

## Consequences for plugins

- Override the variable on the element that **consumes** it, rather than on
  `:root` and rather than by out-specifying the shell's `.frame` rule:

  ```css
  html[data-dsh-style] [class*="_centerCol"]{--dsh-windows-content-radius:var(--dsw-radius-lg,16px)}
  ```

- Do not target `[class*="_frame"]`: more than ten other packages ship a `_frame`
  class and none of them consume the variable, so the rule spreads for no effect.
- A descendant selector that hangs `[data-windows-titlebar]` under `<html>` never
  matches when the attribute sits on `<html>` itself — write both spellings or
  skip the attribute.
- The overlay is a native layer: no CSS reaches it. Its colour stays the fixed
  fallback unless the renderer reports a measured one, so a theme whose canvas
  differs from that fallback shows a seam above the conversation header. That is
  a Host-side issue (reported as
  [deepseek-harness#15461](https://github.com/deepseek-ai/deepseek-harness/discussions/15461)),
  not something a theme plugin can paint over.

## Evidence

Verified against the installed DSH 0.2.2-rc.5 (Electron 44.7.0, Windows) by
reading `app.asar` → `lib/main.js` (window creation and the IPC handler) and
`dsh/node_modules/@deepseek-ai/dsh-client-ui-layout/lib/client.js` (the frame and
`centerCol` rules). Verified in the running app by the user after the fix: looks
with zero radius show a square corner, and looks with a large radius show their
own. **Not verified:** macOS and Linux (different `titleBarStyle` paths), and
whether the renderer re-measures the overlay colour on a theme change.
