# Long user message collapsing

Collapses long user message bubbles in Chat to a configurable number of lines
(default two) and shows a small Show more / Show less control underneath
overflowing rows. It also folds steering messages such as `/plan` prompts,
`/goal` command bubbles, and Question answer echoes.

![A long user message folded with the Show more control](collapsed.png)

![The same message expanded, with the control showing Show less](expanded.png)

## Features

- Folds only messages that actually overflow: a message longer than the chosen
  number of lines shows that many lines; short messages keep their normal
  height and get no control.
- Covers settled user rows, steering rows (including `/plan` prompts), `/goal`
  command bubbles in an ordinary chat or goal mode, and the bubble echoing a
  Question answer.
- Adds a **Show more / Show less** control (Chinese: **展开 / 收起**) that
  toggles the full text; copy still copies the complete message.
- Applies immediately when the setting changes; turning the feature off removes
  every clamp and control at once.
- Visual only: attachments, references, the message copy action, and what the
  model receives stay unchanged.
- Additive only; no shipped component is replaced. The fold fails soft if a
  future DSH release renames the DOM seams it relies on (no clamp, no control).

## Usage

- Open **Settings → Session preferences → Long user messages**.
- Turn the feature on with **Enable** and choose **Lines** from 2 to 10
  (default `2`). The number is both the trigger threshold and the folded height.
- The **ⓘ** button beside the selector explains the rule: hover for 300 ms or
  focus it to show the tooltip, click to pin, and click again, press Escape or
  Tab, or click outside to close.

## Limits and notes

- Requires the shipped Chat view and General settings, plus a browser with CSS
  `:has()`; without `:has()` messages stay at their normal height.
- The preference is stored in `localStorage`
  (`dsh.collapse-long-user-messages.settings.v1`, `{ enabled, maxLines }`),
  scoped to this browser profile, and does not sync across devices. Without
  `localStorage` it works until reload.
- Expansion is per mounted row; it is not persisted. Clicking the message text
  does not expand it.
- Clipped text stays in the DOM: selection, copy, find, and assistive technology
  still see the whole message.
- Extra structured blocks next to the text stay outside the clamp.

## License

MIT
