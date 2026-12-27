# Long user message collapsing

Collapses long user message bubbles in Chat to a configurable number of lines
(default two) and puts a small Show more / Show less control underneath. Short
messages keep their normal height and get no control; steering messages,
including prompts sent with `/plan <message>`, are folded too, as is the
bubble echoing your answer to a Question and every `/goal` command bubble, in a
plain chat or while a goal is active and its continuation rounds run.

## Usage

- **Settings → Session preferences → Long user messages**: turn the feature on with
  **Enable** and choose **Lines** from 2 to 10. The same number is both the
  trigger and the folded height; the default `2` keeps the original behaviour.
  A small ⓘ button beside the selector explains the rule in place.
- A durable user message that overflows shows folded with `Show more`; steering
  rows (`/plan` prompts) and `/goal` command bubbles fold the same way. The Goal
  fold is independent of whether a goal is currently set.
- The control reveals the complete text and toggles back. Copy still copies the
  complete text — clipping is visual only. Turning the feature off removes the
  clamp immediately.
- The preference is browser-local (`localStorage`), per profile, and applies
  immediately.

## Requirements and notes

- DSH `>= 0.4.0-rc.1` with the shipped Chat view and General settings; a browser
  engine with CSS `:has()`.
- The plugin is additive: it clamps the shipped user text span inside the
  message bubble and never writes into the shipped bubble's DOM beyond its own
  marker and control. Question-reply rows are the exception: their body gets
  an inline height cap and an ellipsis element. `/goal` rows use a dedicated
  clamp rule for the shared `conversation.user.text` Factory span, reached only
  through the DOM controller because that view has no `data-message-bubble`.
  The renderer seams it relies on are documented in the repository README; a
  DSH upgrade that renames them fails soft (no clamp, no control, messages
  otherwise unaffected).
- Verified live on DSH `0.2.2-rc.5`; re-verified for the `0.3.0-rc.1` line,
  including Question reply rows (see the repository README).

## License

MIT License — see the repository [LICENSE](../../../LICENSE).
