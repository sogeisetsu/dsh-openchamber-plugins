# Model picker with favorites

The composer's model selector, rebuilt in the spirit of OpenChamber's picker — and built out of DSH's own menu material and type scale so it reads like a shipped control.

Click the model button under the input box: a searchable list opens with a **★ Favorites** section on top. Every model row has a star at its right — click an empty star to favorite the model, click a filled one to remove it. Starred models stay at the top, so switching back to a favourite takes one click — and they also remain in their provider group, so favoriting never removes the model from the normal provider list.

The menu uses the same translucent surface, backdrop blur, elevation, 4px inset and 34px row rhythm as DSH's other dropdowns. Group labels are `14/20` medium text in the primary ink, in the provider's own casing — a step larger than the model rows and the footer controls — and they sit on a sticky header band so the group stays named while its rows scroll under it. A light hairline rules the group off from the previous one and a lighter one separates the label from its own rows; model names are `13/20`, and the current model is marked by a check rather than extra weight. The trigger follows the composer's width: on a narrow window it drops the provider first (≤ 640px row), then the reasoning effort (≤ 560px), then the model name (≤ 520px), ending as a model-catalog icon button whose tooltip and accessible name still carry the full selection. The stages are driven by the row width, so narrowing the window never brings the text back.

Hover a model row for a moment and a small details card appears with the model's maximum context window and the input kinds it accepts — text, image, audio, video and PDF — drawn as icons. The card stays open when the pointer moves onto it, and each icon shows its own tiny label tooltip. The data is read from DSH's resolved model info by the plugin's Host half; providers that do not disclose it show no card rather than an invented value.

The family defaults to **Source Han Sans** while DSH's text font is untouched, and follows the font selected in DSH Settings or set by a beautification plugin. Sizes and weights stay as designed. Menu and card entries fade in briefly, and the short transitions are disabled when the system asks for reduced motion.

## What to expect

- Favorites are saved in this browser profile and survive page reloads and DSH restarts.
- Clicking a star never switches models; clicking the row does. Favoriting adds the top shortcut and leaves the model in its provider group.
- Every section caption is a toggle: click it to fold or unfold the group. Collapsed sections are remembered, and a search always expands them.
- At full width the model button shows the provider group next to the model name; the provider (then the effort, then the name) is dropped as the composer narrows, and hovering the compact icon still names the full selection. The collapse only moves in one direction as the window narrows.
- The reasoning-effort list is reachable from the picker footer.
- Hovering a model row shows its context window and supported input kinds; the card stays open while you move to it, and its input icons explain themselves on hover.
- Other plugins that decorate model rows keep working: OpenCode Go's quota multiplier still appears inside each row, and the Agent Teams switch is still in the picker footer — with its info card readable above the menu.

## Limits

This plugin replaces DSH's built-in model selector while it is enabled; disable it to get the stock selector back. Favorites follow the Web GUI origin, so a different port or browser profile starts empty. The hover card depends on the provider disclosing its context window and input kinds through DSH's model registry; a provider that discloses neither shows no card.
