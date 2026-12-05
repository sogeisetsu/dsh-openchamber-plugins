# OpenChamber-style Model Picker

An OpenChamber-style replacement for the DSH composer's model selector.

Click the model button under the input box: a searchable picker opens with a **★ Favorites** section on top. Every model row has a star — click an empty one to favorite it, a filled one to remove it. A favorite appears in Favorites **and stays in its provider group**, so the normal list position never disappears. Search, collapsible groups, the current-model check mark and the thinking list are built in.

![Model picker with the Favorites shortcut and the hover details card](assets/model-picker.png)

The menu uses DSH's own material: the translucent surface and backdrop blur of the shipped menus, 4px inset, 34px rows, `14/20` medium group labels on a sticky band, and DSH's scrollbar skin. Group labels stay in the provider's own casing, with a light rule between groups and a lighter one before their rows. The trigger follows the composer's width: on a narrow window it drops the provider first (≤ 640px row), then the thinking level (≤ 560px), then the model name (≤ 520px), ending as a model-catalog icon button whose tooltip and accessible name still carry the full selection. The stages are driven by the row width, so narrowing the window never brings the text back.

Hover a model row for a moment and a small details card appears with the model's maximum context window and the input kinds it accepts — text, image, audio, video and PDF — drawn as icons. The labels and input-kind names follow the interface language. The card stays open when the pointer moves onto it, and each icon shows its own tiny label tooltip. The data is read from DSH's resolved model info by the plugin's Host half; providers that do not disclose it show no card rather than an invented value.

The family defaults to **Source Han Sans** while DSH's text font is untouched, and follows the font selected in DSH Settings or set by a beautification plugin. Sizes and weights stay as designed. Menu and card entries fade in briefly, and the short transitions are disabled when the OS or browser enables `prefers-reduced-motion`.

## What it does

- Favorites are saved in this browser profile and survive page reloads and DSH restarts.
- Clicking a star never switches models; clicking the row does. Favoriting adds the top shortcut and leaves the model in its provider group.
- Every section caption is a toggle: click it to fold or unfold the group. Collapsed sections are remembered, and a search always expands them.
- At full width the model button shows the provider group next to the model name; the provider (then the thinking level, then the name) is dropped as the composer narrows, and hovering the compact icon still names the full selection.
- The thinking list is reachable from the picker footer.
- Hovering a model row shows its context window and supported input kinds; the card stays open while you move to it, and its input icons explain themselves on hover.
- Other plugins that decorate model rows keep working: OpenCode Go's quota multiplier still appears inside each row, and the Agent Teams switch is still in the picker footer — with its info card readable above the menu.

## Limits

This plugin replaces DSH's built-in model selector while it is enabled; disable it to get the stock selector back. Favorites follow the Web GUI origin, so a different port or browser profile starts empty. The hover card depends on the provider disclosing its context window and input kinds through DSH's model registry; a provider that discloses neither shows no card.
