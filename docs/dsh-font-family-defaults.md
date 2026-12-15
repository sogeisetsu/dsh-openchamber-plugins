# Defaulting a plugin to Source Han Sans without ignoring DSH font settings

How a Client plugin can use its own preferred font by default while still
following the user's DSH font setting — and a beautification plugin's font.
Verified against the installed DSH `0.2.2-rc.5` sources in December 2026;
re-verify after a DSH upgrade.

## The variables DSH exposes

From `@deepseek-ai/dsh-client-ui-theme/src/styles/base.css` and the theme boot
script:

| Name | Where | Meaning |
| --- | --- | --- |
| `--dsh-font-family-text-default` | `:root` | Built-in text stack (`-apple-system, BlinkMacSystemFont, 'Segoe UI', 'PingFang SC', …`) |
| `--dsh-font-family-text` | `body` | The user's selected text font list; absent when unset |
| `--dsw-font-family` | `body` | Resolved list: `var(--dsh-font-family-text, var(--dsh-font-family-text-default)), var(--dsh-font-family-text-default)` |

`getComputedStyle(document.body).fontFamily` is the **computed** list (the
specified stacks), not the used glyph font. It is still the right source for a
beautification plugin that replaced `--dsw-font-family` or the body's
`font-family` directly.

## Detection recipe

1. Read `--dsh-font-family-text` on `document.body`.
   - Non-empty → the user (or a theme) chose a font: use the computed body font.
2. Otherwise compare the computed body font's first family with the first family
   of `--dsh-font-family-text-default`.
   - It matches → still the built-in stack: use Source Han Sans first and the
     computed list as the fallback.
   - It does not match → a beautification plugin replaced the resolved font: use
     the computed body font.
3. Publish the result as a **namespaced** variable (`--mfp-font-family`) on
   `<html>`; the plugin's CSS uses
   `font-family: var(--mfp-font-family, <Source Han stack>, var(--dsw-font-family))`
   so the stylesheet still works before JS runs or if the sync fails.

Do not overwrite `--dsh-font-family-text`, `--dsh-font-family-text-default`, or
`--dsw-font-family` when the goal is to follow the user's setting; they belong to
DSH and to other plugins. A theme that intentionally replaces the visible face
should read [`dsh-font-scope-and-markdown.md`](dsh-font-scope-and-markdown.md):
it can scope the override and must still leave the persisted settings alone.

## Keeping it in sync

The font setting is applied as body CSS variables and a beautification font can
arrive as a stylesheet change, so observe:

- `document.body` attribute changes (`style`, `class`);
- `document.documentElement` class changes;
- `document.head` subtree/style text changes;
- `document.fonts` `loadingdone`.

Throttle the actual `getComputedStyle`/write with `requestAnimationFrame`, and do
**not** observe `<html style>` if the sync writes the namespaced variable there —
that is a self-trigger. A value-equality guard before `setProperty` is cheap
insurance.

## Consequences

- A plugin can ship a preferred default (Source Han Sans, Noto Sans CJK, a brand
  font) without becoming a font island: any user or theme change wins.
- The preferred font must be installed; a font stack only requests it. Keep the
  DSH computed list after it so missing glyphs fall back normally.
- Font size, line height and weight are separate design decisions. Do not change
  them just to make the family look right.
- The CSS fallback must be valid without JS:
  `font-family: var(--mfp-font-family, var(--dsh-font-family-text, "Source Han Sans SC", …, var(--dsw-font-family)))`.

## Re-verify checklist after a DSH upgrade

- `--dsh-font-family-text`, `--dsh-font-family-text-default` and
  `--dsw-font-family` still exist and still resolve as above.
- The theme still writes the user text font to `--dsh-font-family-text` on
  `document.body`.
- `document.fonts` and `MutationObserver` still behave normally in the Web GUI.
