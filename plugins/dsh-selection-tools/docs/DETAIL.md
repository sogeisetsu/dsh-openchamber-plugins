# Selection tools

Select text in a settled chat message: the floating bar shows **Comment** and
**Translate** side by side. Nothing is translated until you click Translate.

## Quote comments

**Comment** opens a small editor over the selection (Enter adds, Shift+Enter
breaks a line, Escape cancels; an IME composition never submits). Confirming
stages the quote and the comment as one reference chip in the draft — hidden
to zero width inside the input box, OpenChamber-style — and the comment row
above the composer lists every staged comment in draft order with in-place
edit and remove. On send, the plugin's codec serializes each chip into
a Markdown quote block, a blank line and the comment; the host clears the draft
only after the message is accepted, so a refused or failed send keeps every
comment. The draft is the single source of truth: the rows decode the chips'
self-contained payload, so a reloaded page rebuilds them and a chip deleted
with Backspace simply drops its row. Editing and removing a row are disabled
with a hint while the draft carries quote-shaped text, because the detect-span
arithmetic is only trustworthy without it.

The Markdown file preview carries no host selection pipeline, so the plugin
provides its own: selecting text inside the preview floats a small **Comment**
pill above the selection — the same select-then-act gesture as the chat bar.
Clicking the pill opens the same editor, and the staged comment flows into the
session composer; Escape or clicking elsewhere dismisses the pill. A comment
staged from a file carries the previewed file's absolute path in its payload,
and the send-time serialization emits a `[评论位置: <path>]` line ahead of the
comment, so the model knows where the quote came from without searching.

While the session is running, the input is empty and a queue exists, pressing
Enter steers the whole queue into the current turn — the same gesture the host
gives to Ctrl/Cmd+Enter. It stays out of the way whenever the focus is not on
the composer, a queue row is being edited, a trigger menu is open, or the draft
holds text or staged comments.

- **One English word** opens a word card: US and UK IPA, the currently selected
  default accent marked, a 🔊 button, and Chinese senses grouped by part of
  speech. Irregular forms such as `ran`, `mice` and `went` are looked up through
  the generated inflection map.
- **A sentence or paragraph** opens a translation card: source preview, target
  language selector, copy, retranslate, and a `Translating i/n` progress line
  when the text exceeds one request's limit. Completed fragments stay visible
  if a later fragment fails; retry starts from the failed one.
- The result card opens as a stand-alone overlay so its text stays selectable
  and clicking inside it never closes it. Escape or an outside click closes it.
- **Settings** → **Selection tools** holds the default accent, engine, target
  language, quote mode, the offline-dictionary switch and the AI-translation
  switch plus model choice. It follows the host theme. The
  AI-translation row carries a small ⓘ button instead of a permanent note
  line: hover or focus previews the explanation, a click pins it, and an
  outside click or Escape closes it.

Translation goes through this bundle's own same-origin Host route, which calls
`ctx.translator` without a session id. If that service is missing or fails, the
route uses the anonymous Bing endpoint, then Google, and the card labels the
answer as a fallback route. No source text or translation is written to disk;
only the eight settings are persisted in this browser profile.

## AI translation

With the switch on, the card offers **AI translation**, which sends the selection
to the model this conversation already uses — one instruction and one fragment,
never an Agent turn, so nothing lands in the session log.

- **Thinking cost.** Before the request the Host asks the model route for its
  reasoning levels and sends the **lowest** one. That is the only portable way to
  spend less: `reasoningEffort` is an adapter-owned value, absent on some models,
  and a model that cannot stop thinking still thinks — the request then goes out
  without the field at all.
- **Progress.** While it runs, the button shows a spinner and one of three
  states: connecting (amber), thinking (blue, once the model starts reasoning),
  writing (green, once the translation starts). Streaming is over
  server-sent events; if the Host half predates that route the card falls back
  to the plain request, which cannot show the thinking phase.
- **Token line.** The answer block reports what the call cost. Output includes
  reasoning, so the reasoning count is shown as "of which"; when the provider
  does not split it out, the line says "thinking included" rather than inventing
  a number, and hovering it names the thinking level actually sent. Closing the
  card aborts the call.
- **Context note.** A selected word always gets a short note explaining it in
  context. A phrase or sentence gets one only when the model judges the meaning
  ambiguous, domain-specific, or otherwise unclear from the translation alone;
  the note is a final `NOTE:` line, and the card splits it out only there.

Pronunciation uses the Youdao voice endpoint with a four-second deadline and
falls back to `speechSynthesis`. Offline, the word card still shows IPA and
meanings, while sentence translation reports the network failure.
