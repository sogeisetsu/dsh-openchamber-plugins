# Large-text paste to file

Turns a large pasted plain-text block into a `pasted-context-N.txt` attachment
instead of filling the composer, so the draft stays short and the model reads
the block only when it needs it.

![The paste choice bar offering Attach as file and Paste inline](paste-choice.png)

## Features

- Small text (≤ the configured threshold and ≤ 25 lines) pastes unchanged; a
  larger block opens a choice bar above the composer by default.
- Click **Attach as file** or press `Enter` to attach; **Paste inline** or
  `Escape` to insert at the caret; `Tab` and arrow keys switch choices. Typing,
  IME, and voice input never resolve the bar; clicking away cancels, and the
  clipboard always keeps the original text.
- Attached files upload through the composer's normal background upload and
  send like paperclip files.
- Clicking a sent `pasted-context-N.txt` card opens a read-only preview of the
  stored text (works after a reload too).
- Unsent draft attachments survive conversation switches while the
  keep-unsent-attachments preference is on; typed text is always kept.

## Usage

- **Settings → Interaction & shortcuts → Large paste**: **Ask every time**
  (default), **Always attach as file**, or **Always paste inline** (never
  intercept).
- **Large-text threshold** (same group): 500 / 1000 / 2000 (default) / 5000
  characters, or more than 25 lines, whichever comes first.
- **Settings → Session preferences → Keep unsent attachments** (default on):
  keeps conversations with unsent attachments loaded across navigation; the
  **ⓘ** button explains the memory trade-off in place.
- All preferences are browser-local and apply immediately.

## Limits and notes

- A full page reload or app restart still clears unsent attachments; only
  switching between conversations is covered.
- The choice bar is cancelled by a click on empty conversation space, while
  sidebar navigation parks the pending block for that conversation.
- The preview serves only this feature's `pasted-context-N.txt` cards through a
  same-origin, content-addressed route (sha256 re-verified, 8 MiB cap); other
  attachment types cannot be previewed.

## License

MIT
