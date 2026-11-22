# dsh-large-text-paste

Turns a large pasted plain-text block into a `pasted-context-N.txt` attachment
instead of filling the composer.

## Why

Pasting a log, a stack trace, or a whole document into the composer leaves one
huge draft and then one huge user bubble. DSH already handles generic file
attachments well: the bytes are stored and the model receives one read-only path
it can read on demand, instead of the whole text sitting in the prompt.

This plugin moves large pastes from the message text to that attachment path,
so the composer stays short and the model reads the block only when it needs it.
It complements the separate "collapse long user messages" idea: that one changes
how a long message is shown, this one changes what enters the conversation.

## Usage

Paste plain text into the composer as usual.

- **Small text** (≤ 2000 characters and ≤ 25 lines): unchanged native paste.
- **Large text**: depends on the preference (below). With the default `Ask`,
  a small bar appears above the composer card:

  | Gesture | Result |
  | --- | --- |
  | Click **Attach as file** / press `Enter` | The block becomes `pasted-context-N.txt` in the draft attachment rail |
  | Click **Paste inline** / press `Escape` | The block is inserted at the caret, as before |
  | Press `Tab`, `←`, `→` | Switch the highlighted choice |
  | Start typing, move the caret, or click elsewhere | The block is pasted inline first, so nothing is lost |

The attachment is uploaded through the composer's normal background upload, so
the rail shows its own progress and failure states, and `Send` submits it like a
file picked with the paperclip. The draft text stays untouched; the file card in
the attachment rail is the reference.

After the message is sent, clicking its `pasted-context-N.txt` card opens a
read-only preview of the stored text (the model-facing name, size, and the exact
bytes are shown in a scrollable dialog; `Esc` or **Close** dismisses it). The
preview reads the durable attachment, so it also works after a reload and for
messages sent earlier.

## Unsent drafts survive conversation switches

DSH persists draft *text* per conversation, but the draft *attachments* (the
browser `File`/image objects and their ids) live in the live per-Session
composer. Navigating away closes that Session scope, which releases them: the
typed text comes back, the attachments do not. That is why a pasted
`pasted-context-N.txt` or a pasted image used to vanish after visiting another
conversation and returning.

While a conversation still has unsent attachments, this plugin holds one
temporary Session reference, so the composer and its file and image drafts
survive the switch. The hold is released when the attachments are sent or
removed, when the Session is deleted, when the preference below is turned off,
or when the plugin unloads. It covers every attachment in the draft, not only
the files this plugin creates.

A full page reload or app restart still clears unsent attachments, because
drafts are not persisted across reloads.

## Setting

**Settings → General → Large paste** (`settings.general.item`, order 30):

| Value | Behavior |
| --- | --- |
| `Ask every time` (default) | Show the choice bar above the composer |
| `Always attach as file` | Attach immediately, no bar |
| `Always paste inline` | Never intercept; the DSH paste path is untouched |

The preference is browser-local, stored in
`localStorage["dsh.large-text-paste.settings.v1"]` as
`{"behavior": "...", "keepDraftAttachments": true}`. It persists across reloads
and applies to the next paste immediately; no restart or reload is needed.
Another window's change arrives through the `storage` event. The plugin writes
no profile configuration and needs no Host round-trip.

**Settings → General → Keep unsent attachments** (order 31, default on):

| Value | Behavior |
| --- | --- |
| On | A conversation with unsent file or image attachments stays loaded in the background, so switching away and back keeps them. |
| Off | DSH's default: leaving a conversation discards its unsent attachments; the typed text is kept either way. |

The **Info** button beside the switch explains the trade-off on hover, focus, or
click: a kept conversation uses some memory until its attachments are sent or
removed, and reloading the app still clears unsent drafts. Turning the switch
off stops new holds; conversations already kept stay warm until you send/remove
their attachments or open them again, so flipping it does not silently destroy
a draft you left in another conversation. `Esc`, an outside click, or scrolling
dismisses the bubble.

## How it works

- Registers one entry in the Session-scoped `conversation.input.overlay` slot,
  which the composer renders inside its card. The entry finds its own card
  (`[data-composer-card]`) and editor (`[data-composer-input]`), so two mounted
  composers never address each other.
- Listens for `paste` in the capture phase on that card. Clipboard payloads that
  contain files or images are left alone; plain text is measured with the same
  thresholds as OpenChamber (more than 2000 characters **or** more than 25
  lines, an OR; whitespace-only text never counts).
- For a large block it calls `preventDefault()` and `stopPropagation()`, so
  Lexical's own paste handler never receives the event, and remembers the exact
  caret span through the public `inputActions.captureInsertion()`.
- `Attach as file` builds a browser `File` (`text/plain`), registers it through
  the conversation service's draft-attachment path, and appends its ids with the
  public `inputActions.addAttachments()`. Any failure falls back to inline
  insertion, with the composer's own notice row explaining it when available.
- `Paste inline` inserts through `inputActions.insertText(text, span)`. If the
  draft moved in the meantime, it retries at a freshly captured caret. If the
  editor is locked, it reports that the text could not be inserted.
- While the bar is open it captures `keydown`/`pointerdown` ahead of the editor;
  the handlers are removed as soon as the offer resolves or the component
  unmounts.
- The sent-message preview keeps one capture-phase `click` listener: a card
  inside `[data-message-attachments]` whose text names a `pasted-context-N.txt`
  is matched to its Chat node's `FileAttachmentRef` (the row's
  `data-chat-node-key` is resolved through the live Chat projection), and the
  reference is fetched from the Host preview route.
- The Host half registers one `webServer` resource at
  `/dsh-large-text-paste/attachment`. It is a content-addressed capability: the
  caller supplies the sha256 attachment id and byte length, the attachment store
  re-verifies both while reading, and only `pasted-context-N.txt` names within an
  8 MiB preview cap are served. A same-origin request header is required, and no
  CORS headers are returned, so a cross-site page cannot read the body.
- The unsent-draft keep-alive watches the public `InputState.attachmentIds` and,
  while the list is non-empty, holds one temporary
  `ctx.sessions.retain(sessionId, { source: "largeTextPasteDraft" })` reference.
  A module-level watcher on that Session's input state and Session snapshot
  releases the hold when the list empties, the Session is removed, or the plugin
  unloads, so a send that settles after navigation also cleans up. The General
  preference gates the hold; no Host code is involved.

## Requirements and compatibility

- DSH `>= 0.2.2-rc.3` with the Web conversation composer
  (`@deepseek-ai/dsh-client-ui-conversation`), General settings
  (`@deepseek-ai/dsh-client-ui-settings-general`), and the Web host
  (`@deepseek-ai/dsh-host-webserver`) with the local attachment store.
- The Client sessions service (`ctx.sessions.retain`) for the unsent-draft
  keep-alive; it is feature-detected, and a build without it simply keeps DSH's
  default navigation behavior.
- Verified against DSH `0.2.2-rc.3`.

The Host half changed with the preview feature (version `0.2.0`); version
`0.3.0` is Client-only but still needs the new bundle loaded: after upgrading an
installed copy, restart DSH (or reload the Web page) so the new route and Client
bundle are served.

**Version coupling:** creating draft attachments is not part of the public
`IConversation` interface; the composer itself uses
`ctx.conversation.createDrafts(...)` / `releaseDraftAttachments(...)`, and this
plugin feature-detects and calls the same methods. A DSH build that renames them
makes the plugin degrade: large pastes insert inline, the choice bar and the
setting still work, and one console warning is logged. The stable pieces are the
slot, the paste event, and the public input actions.

## Differences from OpenChamber

- OpenChamber inserts a `[name]` reference chip into the draft text. DSH's
  attachment rail already renders the file as its own card, so this plugin does
  not duplicate the name in the message text.
- OpenChamber's `inline-double-paste` behavior (press Ctrl/Cmd+V twice within a
  second to convert the already-inserted block) is not implemented. DSH exposes
  no public "remove this draft range" action, so converting inserted text back
  into a file cannot be done without rewriting the whole draft and dropping
  reference chips. Only `ask`, `attach`, and `inline` are offered.
- Thresholds are fixed, as upstream; there is no threshold UI.

## Known limitations

- Both preferences are per browser, not part of the DSH profile.
- A full page reload or app restart still clears unsent attachments in both
  modes; only navigation between conversations is covered.
- Keeping a conversation with unsent attachments alive uses some memory until
  those attachments are sent or removed. Turning the switch off does not
  retroactively release conversations kept in the background; they follow the
  new setting the next time you open them.
- Without the Client sessions service (an older or nonstandard DSH build), the
  keep-alive is inactive and the switch has no effect.
- A paste that is intercepted while the composer is busy (`adjudicating`,
  `submitting`, `sending`) is left to the native path instead of being held, so
  an attachment cannot fail after the text was swallowed.
- While a choice bar is open, a second large paste pastes the first block
  inline and then offers the second one; two pastes never stack into one bar.
- Switching sessions while the bar is open drops the offer without inserting the
  text; the composer that owned it is gone.
- Pasting with the Desktop application's native menu still arrives as a normal
  `paste` event and is handled; middle-click paste on X11 does not raise a
  `paste` event in every browser and is not covered.
- The bar is drawn inside the composer card; on a viewport so short that there
  is no room above the card it can be clipped by the scroll body. It still
  resolves with `Enter`/`Escape`.
- The sent-message preview applies to this feature's `pasted-context-N.txt`
  cards, not to other attachment types. Without the Host route (for example a
  profile without a Web host) the dialog reports that the attachment cannot be
  previewed.
- The preview route serves stored bytes by sha256 capability; it is not a general
  attachment browser. A missing or corrupted stored object answers 404 and the
  dialog shows the unavailable message.

## Uninstall

Disable or remove the bundle in **Settings → Plugins**. The overlay, the
preview route, and the General row disappear; the only stored value is the
browser-local preference key above, which becomes inert and can be deleted
manually. Already stored attachments stay in the DSH attachment store, as with
any other attachment.
