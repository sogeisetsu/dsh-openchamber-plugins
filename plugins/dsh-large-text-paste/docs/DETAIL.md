# Large-text paste to file

Turns a large pasted plain-text block into a `pasted-context-N.txt` attachment
instead of filling the composer, so the draft stays short and the model reads
the block only when it needs it.

## Usage

- Paste as usual. Small text (≤ the configured threshold and ≤ 25 lines) pastes
  unchanged; a large block opens a choice bar above the composer (default
  **Ask every time**): click **Attach as file** or press `Enter` to attach,
  **Paste inline** or `Escape` to insert at the caret, `Tab`/arrows to switch.
  Typing, IME and voice input never resolve the bar; clicking away cancels, and
  the clipboard always keeps the original text.
- Attached files go through the composer's normal background upload and send
  like paperclip files. After sending, clicking the `pasted-context-N.txt` card
  opens a read-only preview of the stored text (works after a reload too).
- Unsent draft attachments survive conversation switches: while a draft still
  holds attachments, the plugin keeps the session loaded so the typed text and
  the attachments come back when you return (turn the switch off to restore
  DSH's default; a full reload still clears them).

## Settings

- **Settings → Interaction & shortcuts → Large paste**: `Ask every time` (default),
  `Always attach as file`, or `Always paste inline` (never intercept).
- **Large-text threshold** (same group): 500 / 1000 / 2000 (default) / 5000 characters —
  or more than 25 lines, whichever comes first.
- **Session preferences → Keep unsent attachments** (default on): keeps conversations with unsent
  paste-created attachments loaded in the background across navigation. The
  ⓘ button beside it explains the trade-off in place.

All preferences are browser-local and apply immediately.

## Requirements and notes

- DSH `>= 0.4.0-rc.1` with the Web composer, General settings and the Web host's
  local attachment store. Verified live on `0.2.2-rc.5`.
- The Host half serves a same-origin, content-addressed preview route for this
  feature's `pasted-context-N.txt` cards (sha256 re-verified, 8 MiB cap).
- Creating draft attachments is not part of the public `IConversation`
  interface; the plugin feature-detects `createDrafts` /
  `releaseDraftAttachments` and degrades to inline pastes if a DSH build renames
  them. The coupling is recorded in the repository README.

## License

MIT License — see the repository [LICENSE](../../../LICENSE).
