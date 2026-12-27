# OpenChamber-style Model Picker

An OpenChamber-style replacement for the DSH composer's model selector.

Click the model button under the input box: a searchable picker opens with a **★ Favorites** section on top, followed by **Recent** and the provider groups. Every model row has a star — click an empty one to favorite it, a filled one to remove it. A favorite appears in Favorites **and stays in its provider group**, so the normal list position never disappears. Search, collapsible groups, the current-model check mark, inline context badges, literal tokenized search with word-local consonant abbreviations, drag reordering and the thinking controls are built in.

![Model picker with the Favorites shortcut and the hover details card](assets/model-picker.png)

The menu uses DSH's own material: the translucent surface and backdrop blur of the shipped menus, 4px inset, 34px rows, `14/20` semibold group labels on a sticky band, and DSH's scrollbar skin. Group labels stay in the provider's own casing, with a light rule between groups and a lighter one before their rows. Wheel scrolling is eased by the picker, and a downward wheel step that would cross the next group's top stops exactly there so the sticky label and its first model appear together; the next notch stays at the detent and one more scrolls into the group, while touch, keyboard and programmatic scrolling stay native. The trigger follows the composer's width: on a narrow window it drops the provider first (≤ 640px row), then the thinking level (≤ 560px), then the model name (≤ 520px), ending as a model-catalog icon button whose tooltip and accessible name still carry the full selection. The stages are driven by the row width, so narrowing the window never brings the text back.

Hover a model row for a moment, move the keyboard highlight, or long-press/right-click on touch, and a small details card appears with the provider, the capabilities the Host actually discloses (reasoning today; tool calling is not in DSH's resolved model info), the maximum context window, and the input kinds — text, image, audio, video and PDF — drawn as icons. The labels and input-kind names follow the interface language. The card stays open when the pointer moves onto it, and each icon shows its own tiny label tooltip. Data is read from DSH's resolved model info by the plugin's Host half; providers that do not disclose it show no card rather than an invented value.

The family defaults to **Source Han Sans** while DSH's text font is untouched, and follows the font selected in DSH Settings or set by a beautification plugin. Sizes and weights stay as designed. Menu and card entries fade in briefly, and the short transitions are disabled when the OS or browser enables `prefers-reduced-motion`.

## What it does

- Favorites and Recent are saved in this browser profile and survive page reloads and DSH restarts.
- Clicking a star never switches models; clicking the row does. Favoriting adds the top shortcut and leaves the model in its provider group.
- Recent keeps the last eight selections, newest first. Favorites do not repeat there; the initial model is not recorded.
- Inline context badges (`1M`, `200K`) appear only when the Host discloses a context window.
- Search requires each token to appear contiguously in the model name, id or provider name. A consonant-only abbreviation may abbreviate one word (`dpsk` finds `DeepSeek`); ordinary words never match scattered letters, so `Fast` does not find `Flash Lite`.
- A background refresh of the shared model catalog keeps the last good provider groups and current menu visible. Only a cold load with no groups replaces the body with the loading panel.
- Every section caption is a toggle: click it to fold or unfold the group. Collapsed sections are remembered, and a search always expands them.
- With an empty search, drag a favorite drag handle or a provider header's grip to reorder that section; `Alt+↑/↓` does the same from the keyboard.
- At full width the model button shows the provider group next to the model name; the provider (then the thinking level, then the name) is dropped as the composer narrows, and hovering the compact icon still names the full selection.
- The selected, pointer-hovered or keyboard-highlighted row has a thinking chip (touch rows always show it); clicking it opens that model's thinking levels. The last explicit level is remembered per model and restored when you select that model again from the picker, Favorites or Recent, but only after the selection succeeds; when a level is remembered, choosing Default clears it and follows the provider default. A **Remember thinking levels** row in Session preferences turns the memory on or off (on by default). The footer still opens the current model's list.
- Details cards open on pointer dwell, keyboard highlight or a touch long press/right-click; input icons explain themselves on hover.
- A model row shows the provider-published catalog `model.badge` after its name when no plugin contributes to the label seat, using the shipped locale resolution and Tag tones — so OpenCode Go's quota multiplier and `Free` remain visible while choosing a model without any quota calculation in this plugin. The composer trigger intentionally omits catalog badges and stays provider + model name + thinking level. Other plugins that decorate model rows also keep working, and the Agent Teams row is still in the picker footer — with its info card readable above the menu. A row that asks for its own settings pane opens it inside the picker; its Back control, `Esc` and `Shift+Tab` return focus to that entry row (falling back to the search box or menu when the row is gone), while `Tab` leaves and closes the menu like the shipped selector.

## Limits

This plugin replaces DSH's built-in model selector while it is enabled; disable it to get the stock selector back. Favorites, Recent and provider order follow the Web GUI origin, so a different port or browser profile starts empty. The details card depends on the provider disclosing its context window and input kinds through DSH's model registry; a provider that discloses neither shows no card. Tool calling is omitted because DSH's resolved model info does not expose it. The plugin does not bundle provider logos; provider identity is text in the card.

## License

MIT License — see the repository [LICENSE](../../../LICENSE).
