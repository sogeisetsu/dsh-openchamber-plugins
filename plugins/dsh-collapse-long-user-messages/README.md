# dsh-collapse-long-user-messages

Collapses **long user message bubbles** in Chat to two lines and puts a small
**Show more / Show less** control directly underneath. Short messages keep their
normal height and get no control.

This ports the reading behaviour of OpenChamber's collapsible user messages to
DeepSeek Harness.

## Why

A pasted log, stack trace, or long requirement can fill the transcript with one
large bubble, hiding the conversation around it. Collapsing only messages that
actually overflow keeps the shape of the conversation readable without changing
what was sent to the model or stored in the Session.

## Usage

- A durable user message that needs more than two lines is shown as two lines
  plus `Show more` (English) or `展开` (Chinese).
- Press the control to reveal the complete text; its label becomes `Show less` /
  `收起`. Press it again to collapse.
- Copy still copies the complete text: clipping is visual only, and the shipped
  copy action receives the original message text.
- Short messages and messages that fit in two lines render exactly as before.

## Requirements and compatibility

- DSH `>= 0.2.2-rc.3` with the shipped Chat view
  (`@deepseek-ai/dsh-client-ui-chat`).
- A browser engine with CSS `:has()` (current Chromium, WebKit, and Firefox).
  Without it the stylesheet does not match, no control appears, and messages
  stay at their normal height.
- Verified against DSH `0.2.2-rc.3`.

## How it works

The plugin is additive and does not replace any shipped component.

1. It registers one entry in the chain slot
   `conversation.chat.user.before`. That seat is rendered by the shipped user
   message row; the entry renders an addressable marker with
   `data-dsh-user-fold` and, when needed, the small text button.
2. A plugin-owned stylesheet uses the renderer's stable `[data-slot]` anchor to
   find the row this marker belongs to, then clamps the shipped user text span
   inside that row's `[data-message-bubble]` to two lines with
   `display: -webkit-box` / `-webkit-line-clamp: 2`. Clamping the text span
   rather than the padded bubble clips whole lines without leaving a sliver of
   the next line in the bubble's bottom padding.
3. The marker carries `data-expanded="true"` while open; a second rule removes
   the clamp.
4. The component finds its row's bubble, then the direct `span` that carries the
   user text, measures `scrollHeight > clientHeight` on that span, and only
   renders the control when text is really hidden. `ResizeObserver`,
   `MutationObserver`, and a window-resize listener keep that decision current.
   Nothing is written into the shipped bubble's DOM; the component only reads
   its dimensions.
5. While the control is present, a scoped rule moves the shipped clock/copy row
   (`[data-clock]`) after it with `order`, so the control sits directly under
   the bubble. Without a control the rule is inert.

The plugin uses only `--dsw-alias-*` theme tokens and the host's existing
`--dsh-content-font-*` variables. Visible text is localized through the Client
locale service (`zh`, `en`).

## Known limitations

- **Durable user messages only.** The `conversation.chat.user.before` seat is
  rendered for settled user rows, not for local submission echoes or steering
  messages. An echo is replaced by its durable row and then collapses; a
  steering message (sent while the agent is running) is not collapsed.
- **Shipped implementation details.** The stylesheet depends on
  `[data-slot="conversation.chat.user.before"]`, `[data-message-bubble]`, and the
  direct `span` that carries the shipped user text. They are stable
  renderer/shipped UI seams in the verified version but are not a public plugin
  API. If a later DSH renames them, the plugin fails soft: no clamp, no control,
  one console warning when the bubble element itself is unavailable, and
  messages otherwise unaffected.
- **No setting.** Installing the plugin turns it on; disabling or removing the
  bundle restores the original transcript. A General-settings switch can be a
  follow-up slice.
- **No click-to-expand on the bubble.** Clicking the text is left alone so text
  selection and copying keep working; use the small control.
- **Per-mount expansion state.** Expanding a message is component-local, so a
  remount (for example a scroll position that unmounts the row) returns it to
  the collapsed state. Nothing is persisted.
- **Clipped content remains in the DOM.** Copy, selection, and assistive
  technology still see the complete message. Browser find may locate text that
  is visually clipped without revealing it.
- Extra structured blocks next to the text (rare in user messages) stay outside
  the clamped span and remain visible; they never get their own control.

## Uninstall

Disable or remove the bundle in **Settings → Plugins**. The style element and
the slot entry disappear, and every message returns to its original height. The
plugin stores no data, so nothing needs cleanup.
