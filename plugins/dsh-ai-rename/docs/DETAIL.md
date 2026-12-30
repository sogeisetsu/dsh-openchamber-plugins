# Session AI rename

Adds an **AI rename** action to the sidebar Session menu, shared by row right-click and the row's `⋯` button. It generates a short title from a fixed sample of recent turns and writes it back as a user rename without changing the conversation.

![The session context menu with the AI rename action](session-menu.png)

## Features

- When the menu opens, checks whether the session has usable turns (completed turns, or an in-progress turn whose user message has been recorded) and whether a model route is available.
- Takes the last three turns plus two turns drawn at random from older history, asks the model for a 2–4 word title weighted toward the language of the last three human messages, and writes the cleaned result back as a user rename.
- The reply does not have to finish first: once the just-sent user message is recorded in a turn whose `turn/end` has not arrived yet, AI rename can already use it as the latest turn.
- A failed generation leaves the existing title unchanged; if several runs are started for the same session, the newest wins and older requests are aborted and discarded.
- While a rename is in flight, the sidebar row shows a pulsing brand-coloured sparkle — deliberately distinct from the grey rotating ring used for the row's own running state — followed by a green check or a red mark. A top banner acknowledges the start and is removed when the run settles or after four seconds, whichever comes first.

## Usage

- Right-click a session row or press its `⋯` button and choose **AI rename** (Chinese: **AI 重命名**).
- The mark appears in the row's leading cell for quiet rows, in its trailing seat while the row's own status dot occupies that cell (for example while the model is still streaming), and as a labelled line in the row hover card. The trailing copy is drawn a step larger with a soft brand halo.

## Limits and notes

- Only the title changes; conversation content stays untouched, and no separate small-model setting is available.
- The model route follows the session's latest assistant or `request/header` route, falling back to the configured default model; if none resolves, the action is disabled with a hint.
- Web/Desktop only, because the feature needs a Client half.
- Failures are reported by cause (no usable turns, no model, session not found, token limit, provider error, empty output, timeout) with a localized message; the last failure is logged to disk without conversation text.

## License

MIT
