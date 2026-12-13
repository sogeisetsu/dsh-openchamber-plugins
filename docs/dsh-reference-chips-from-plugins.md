# Staging reference chips from a Web client plugin

How a plugin puts its own reference chip into the composer draft without a
user-typed trigger, sends model-visible text with it, and edits or deletes that
chip later. Everything below was verified against the installed sources of
**DSH 0.2.2-rc.5** (paths under `<DSH install>/node_modules/@deepseek-ai/…`);
the access chain is additionally proven in production by the installed
`dsh-large-text-paste` (`client.js` `inputFacade()`) and by the published
`dsh-selection-actions` plugin.

## The insert chain

```js
const scope = sessions.scope(sessionId);            // `sessions` = ISessions service
const facade = scope.get('conversation').input.for(scope);
facade.insertReference({ source, ref, label, clipboardText }, span);
```

- `span` comes from the slot standard prop `inputActions.captureInsertion()`:
  the composer caret as a collapsed detect span plus the current `draftRev`,
  falling to the document end when nothing is focused. No arithmetic needed.
- `ReferenceInsert` is `{ source, ref, label, appearance?, clipboardText }`.
  There is **no** field for structured payloads — self-contained data has to be
  serialized into the opaque `ref` string (base64url over JSON keeps a persisted
  draft working after a reload, with no plugin memory).
- The face is public on the `uiConversation` service (`SessionInputResolver`),
  but DSH's contract comment marks the full `SessionInput` as wiring-layer.
  Consequence for plugin authors: guard every call with `typeof` checks and
  degrade gracefully; a DSH upgrade that moves this face breaks staging, not
  the session.
- The standard `InputActions` prop (what slot components get) has **no**
  `insertReference`; the trigger pipeline is the only fully public insert path.

## The codec must exist behind a registered source

At send time the host calls `codec.serialize(ref, signal)` per chip occurrence,
looking the codec up by the chip's `source` name among registered
`inputTriggers` sources. A missing source or codec **rejects the send and keeps
the draft** (no silent downgrade to `clipboardText`). So a plugin that inserts
chips programmatically must also `registerSource` a source carrying the codec:

- `trigger: '@'`, unique `name`, `candidates()` returning `[]`, plus `codec`.
- A source with no candidates renders nothing: an all-empty menu auto-closes
  and an empty ready group returns `null` before the group title
  (`dsh-client-ui-input-trigger` `core/menu.ts`, `client/MenuView.tsx`).
- `serialize` produces the model text itself — for a quote-shaped chip, the
  Markdown blockquote with a trailing blank line, because the host splices the
  returned string verbatim at the chip position.

## Detect vs clipboard coordinates

The draft exposes two projections of the same document:

| projection | chips look like | exposed as |
| --- | --- | --- |
| detect (editor) | one `U+FFFC` character each | spans of `insertText` / `insertReference` |
| clipboard (`InputState.draft`) | expanded `clipboardText` | `draft`, `occurrences` (offset + length), `draftRev` |

`InputState` lists **reference and command chips only** — built-in quote nodes
are also one detect character but expand in `draft` without appearing in
`occurrences`. Therefore the detect span of chip *k* is
`occ_k.offset − Σ_{j<k}(occ_j.length − 1)`, and this arithmetic **only holds
while no quote node precedes the chip**. Detect it by scanning the draft with
all occurrence spans cut out for `/^ {0,3}>/m`: quote chips always expand into
`> `-prefixed lines, so a hit means the arithmetic is untrustworthy (a
false positive can only be a user-typed `> ` line, which disables the feature
instead of deleting a wrong range). Insertion via `captureInsertion()` is
unaffected.

## Single-chip edit and delete

`inputActions.insertText('', span)` deletes exactly the chip the span covers
(`$replaceDetectSpanWithText` with empty text removes the atom);
`insertReference(next, span)` replaces it in place. There is **no** public
per-occurrence/node removal API — the alternative is `setDraft`, which degrades
every chip in the draft (own and foreign) to its clipboard text.

## No send hook exists

The machine's `enter` / `sink-settled` events are internal and cannot be
listened to from a plugin; the scoped bail events cover draft mutations only.
To observe a send, subscribe to the facade's `state` snapshot store: a
`plain → sending → plain` transition with a cleared draft is a successful send,
while an unchanged draft means refusal or failure. The draft (chips included)
is cleared only after the Host accepts the message; serialization failure also
keeps it.

## Where this repository uses it

`plugins/dsh-selection-tools/client.comments.js` stages quote comments with
this chain; see its header comment for the failure-mode notes and the
README's「为什么这样写」for the registered coupling.
