# dsh-collapse-long-user-messages

[![DSH compatible | 0.4.x (>=0.4.0-rc.1)](https://img.shields.io/badge/DSH_compatible-0.4.x_%28%3E%3D0.4.0--rc.1%29-4D6BFE?style=flat-square&logo=deepseek&logoColor=white)](https://github.com/deepseek-ai/deepseek-harness)

English | [中文](README.zh.md)

![Overview: long user messages folded and expanded](docs/overview.png)

Collapses **long user message bubbles** in Chat to a configurable number of
lines (default **two**) and puts a small **Show more / Show less** control
directly underneath. Short messages keep their normal height and get no control.
Steering messages, including prompts sent with `/plan <message>`, are folded too,
and so are the answer bubbles the Question tool renders when you reply
(`data-question-reply`). `/goal` command bubbles fold as well, both in an
ordinary chat and while a goal is active and its continuation rounds are running.

This ports the reading behaviour of OpenChamber's collapsible user messages to
DeepSeek Harness.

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

- DSH `^0.4.0-rc.1` with the shipped Chat view
  (`@deepseek-ai/dsh-client-ui-chat`) and General settings
  (`@deepseek-ai/dsh-client-ui-settings-general`).
- A browser engine with CSS `:has()` (current Chromium, WebKit, and Firefox).
  Without it the stylesheet does not match, no control appears, and messages
  stay at their normal height.
- `localStorage` is optional. When it is unavailable (for example private mode),
  the setting still applies for the current page but resets after reload.
- Verified against DSH `0.2.2-rc.3`. Re-checked on `0.2.2-rc.5` (2026-12-12):
  settled user rows and steering rows (`/plan` prompts) both clamp to the
  configured lines, and the Show more / Show less control renders and toggles.
  An earlier build's shared ⓘ marker and its keyboard focus ring were checked
  live there too.
- `0.1.10` adapts the clamp to DSH `0.3.0-rc.1`, which renders the user text
  through the `conversation.user.text` factory: its slot anchor is the bubble's
  direct `span` but carries an **inline** `style="display:contents"`, and an
  inline declaration wins over the stylesheet, so the clamp had silently stopped
  applying. The clamp (and its expanded reset) now declares `display` with
  `!important`; the text lookup also falls back to the anchor's
  `data-slot-factory="conversation.user.text"` attribute.

## Install

```sh
dsh plugin --profile <profile> add dsh-collapse-long-user-messages@0.1.22
```

Or download the release tarball from
<https://github.com/sogeisetsu/dsh-openchamber-plugins/releases> and pass the
downloaded `.tgz` path to the same command. Restart DSH once after installing.

## Usage

- A durable user message that overflows is shown folded, with `Show more`
  (English) or `展开` (Chinese).
- A steering message that overflows is folded the same way. This includes the
  text sent after `/plan`, which the command handler delivers through
  `agent.steer` rather than through a normal user submission.
- A `/goal` command bubble is folded the same way. Its text is clamped whether
  or not the session currently has a goal; turning a goal on, editing it, or
  letting its continuation rounds run does not disable the fold.
- The bubble that echoes your answer to a Question (`ask_user_question`) is
  folded too. It lists each question with its answer in a `<dl>`, so the fold
  is applied to that body directly: instead of the engine's own line clamp
  (which left this body at its natural height), the plugin caps it by measured
  line height and draws its own `…`.
- Press the control to reveal the complete text; its label becomes `Show less` /
  `收起`. Press it again to collapse.
- Turning the feature off removes the clamp and every control immediately; all
  messages return to their full height.
- Copy still copies the complete text: clipping is visual only, and the shipped
  copy action receives the original message text.
- Settings apply immediately, and every open message row updates without a
  reload.

## Settings

Open **Settings → Session preferences** and find the **Long user messages** row.

- Turn the row on or off with **Enable**.
- Choose **Lines** from 2 to 10. The same number is both the trigger and the
  folded height: a message longer than `N` lines is shown as `N` lines. The
  default is `2`, which keeps the original behaviour.
- The small **ⓘ** button beside the selector explains that rule in place:
  hovering for 300ms or keyboard-focusing it shows the host-styled tooltip, a
  click pins it, and a second click, Escape, Tab, or an outside press closes it.
- The preference is stored in browser `localStorage` under
  `dsh.collapse-long-user-messages.settings.v1` (`{ enabled, maxLines }`). It is
  per browser profile, not synchronized across devices.

## Limits and data safety

The plugin only changes the rendered height of a message; what was sent to the
model and stored in the Session is unchanged.

- **Coverage.** Settled user rows use the chain seat. Steering rows, including
  `/plan <message>` prompts, use the DOM marker described below; pending
  steering rows are handled as soon as they appear. Question replies and `/goal`
  command bubbles use the same marker, with the Goal bubble clamped by its own
  CSS rule. Local submission echoes are replaced by their durable rows and do
  not need their own fold.
- **Shipped implementation details.** The stylesheet depends on
  `[data-slot="conversation.chat.user.before"]`, `[data-message-bubble]`, the
  direct `span` that carries the shipped user text, for steering rows
  `[data-chat-flow-kind="steering"]` / `[data-pending-steering]`, and for replies
  `[data-question-reply]` with a `dl`/`p` body, and for Goal bubbles
  `[data-chat-flow-kind="command-input"]`, `[data-command-input]`, and the
  `[data-slot-factory="conversation.user.text"]` anchor. They are stable
  renderer/shipped UI seams in the verified version but are not a public plugin
  API. If a later DSH renames them, the plugin fails soft: no clamp, no control,
  one console warning when the bubble element itself is unavailable, and
  messages otherwise unaffected. A renamed steering or reply marker only loses
  folding for that row kind; normal user rows keep working. A renamed Goal seam
  only loses folding for `/goal` bubbles.
- **Browser-local settings.** The preference is not stored in the DSH profile
  and does not sync between browsers or machines. Clearing site data resets it
  to enabled / two lines.
- **Line-count semantics.** The selected number is both the trigger and the
  folded height. A separate "only fold very long messages, but always to two
  lines" threshold is not implemented.
- **No click-to-expand on the bubble.** Clicking the text is left alone so text
  selection and copying keep working; use the small control.
- **Per-mount expansion state.** Expanding a message is component-local, so a
  remount (for example a scroll position that unmounts the row) returns it to
  the collapsed state. Nothing about expanded rows is persisted.
- **Clipped content remains in the DOM.** Copy, selection, and assistive
  technology still see the complete message. Browser find may locate text that
  is visually clipped without revealing it.
- Extra structured blocks next to the text (rare in user messages) stay outside
  the clamped span and remain visible; they never get their own control.

## How it works

The plugin is additive and does not replace any shipped component.

1. It registers one entry in the chain slot
   `conversation.chat.user.before`. That seat is rendered by the shipped user
   message row; the entry renders an addressable marker with
   `data-dsh-user-fold` and, when needed, the small text button.
2. A plugin-owned stylesheet uses the renderer's stable `[data-slot]` anchor to
   find the row this marker belongs to, then clamps the shipped user text span
   inside that row's `[data-message-bubble]` to the configured number of lines
   with `display: -webkit-box` / `-webkit-line-clamp: N`. Clamping the text span
   rather than the padded bubble clips whole lines without leaving a sliver of
   the next line in the bubble's bottom padding.
3. The stylesheet is rebuilt when the preference changes: disabling the feature
   removes the clamp rules, and changing `N` changes the clamp value.
4. The marker carries `data-expanded="true"` while open; a second rule removes
   the clamp.
5. The component finds its row's bubble, then the direct `span` that carries the
   user text, measures `scrollHeight > clientHeight` on that span, and only
   renders the control when text is really hidden. `ResizeObserver`,
   `MutationObserver`, and a window-resize listener keep that decision current.
   Nothing is written into the shipped bubble's DOM; the component only reads
   its dimensions.
6. The Session preferences row is registered through
   `settings.general.group.display.item`. It reads and writes the same small
   store and subscribes to locale changes. Same-window changes notify every
   mounted message row directly; changes from another window arrive through the
   browser `storage` event.
7. While the control is present, a scoped rule moves the shipped clock/copy row
   (`[data-clock]`) after it with `order`, so the control sits directly under
   the bubble. Without a control the rule is inert.
8. Steering rows do not expose the `conversation.chat.user.before` seat: the
   shipped renderer declares it for `user` rows, and a steering row renders the
   same bubble without that seat. A small DOM controller watches for
   `[data-chat-flow-kind="steering"]` and `[data-pending-steering]` rows, inserts
   a marker directly after the shipped bubble, and reuses the same clamp,
   measurement, observers, and control logic. It only annotates those rows; it
   does not replace the shipped renderer.
9. Question replies are the second seam the same controller covers. Their view
   renders `[data-question-reply]` → a width wrapper → a `UserMessageBubble` that
   carries **neither** `data-message-bubble` nor the `conversation.user.text`
   factory, so every seat- and attribute-based path above misses it. Its body is a
   `<dl>` of question/answer blocks (or a `<p>` for a free-text reply), and the
   fold is measured rather than clamped: the controller collects the rects of the
   body's **text nodes** (a range over the whole body also returns block boxes, and
   a `dt` that wraps two lines is one tall box), clusters them into visual lines
   using half the measured line height, and caps the body at the top of the first
   hidden line. That never cuts a glyph, and the controller places its own `…` at
   the end of the last visible line. The engine's `-webkit-line-clamp` is
   deliberately not used here: on the shipped card it was observed to leave the
   body at its natural height, so relying on it folded the wrong number of lines
   or none at all.
10. `/goal` echoes are the third seam. DSH projects each `/goal` run as a
    `command-input` Chat node, rendered by `GoalCommandInputView` as
    `[data-chat-flow-kind="command-input"]` → `[data-command-input]` → the same
    `conversation.user.text` Factory span a normal user row uses. It has neither
    `data-message-bubble` nor the user chain seat, so only the DOM controller
    reaches it. The controller mounts its marker inside the `[data-command-input]`
    view after the bubble stack, and a dedicated stylesheet rule clamps that
    Factory span through `:has(> [data-dsh-user-fold="goal"])`. Because the DOM
    observer keeps watching the flow, the fold applies in an ordinary chat and
    in goal mode (active goal with running continuation rounds) alike.

The plugin uses only `--dsw-alias-*` theme tokens and the host's existing
`--dsh-content-font-*` variables. Visible text is localized through the Client
locale service (`zh`, `en`).

## Development checks

`node scripts/check-calls.mjs` verifies that every helper call in `client.js`
whose name follows this bundle's verb-noun convention (`findText`,
`createBodyCap`, `scheduleMeasure`, …) has a declaration in the same file.
`node --check` cannot see a half-finished rename, and that failure is silent
here: the scan pass throws, so folding stops with no message. Run the check
after touching `client.js`.

## Uninstall

Disable or remove the bundle in **Settings → Plugins**. The style element, the
Session preferences row, and the slot entry disappear, and every message returns
to its original height. The `localStorage` preference key remains but is inert;
clear site data if you also want to remove it.

## License

MIT — see the repository [LICENSE](../../LICENSE).
