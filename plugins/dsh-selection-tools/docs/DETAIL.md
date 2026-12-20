# Selection tools

Select text in a sent chat message and a small floating bar appears above the
selection. By default it has **Comment** and **Translate** buttons; in Settings
you can change the quote button to **Quote text** (the same action as DSH's own
quote) or turn the Translate button off. Nothing is sent for translation until
you click Translate.

## Quote comments

Click **Comment** to open the comment editor; the quoted excerpt is shown
inside it. Press Enter to add, Shift+Enter for a new line, or Escape to cancel;
pressing Enter while an input method is composing text will not submit.

When you confirm, the quote and comment become one record staged in the current
draft and appear in the **Comments** list above the input:

- The record is hidden in the input box and takes up no space, so it does not
  interrupt what you are typing. It is still part of the draft and is saved with
  it, so the comment list comes back after a page reload.
- The list follows draft order. Each row shows an excerpt of the quote and
  comment (hover for the full text), with ✎ to edit and × to remove.
- If you delete a hidden record in the input with Backspace, its row turns grey
  and is marked "Removed from the input"; use ↺ to restore it, or × to discard it
  for good.
- If the draft contains quote-shaped text (a DSH quote or a line you typed
  starting with `>`), editing and removing rows pause with a hint so the plugin
  does not change the wrong place. Adding a new comment still works.

On send, the plugin turns each comment into a Markdown quote block (every line
prefixed with `>`), a blank line, and the comment text, then puts them in draft
order; your own typed text is left as it is. Each block ends with three newlines:
DSH's transcript quote rule displays the blank line beside a quote as an inline
space and each further newline as a line break, so the third newline puts the
next comment on its own line in the sent message. The host clears the draft
only after the message is accepted, so a refused or failed send keeps every
staged comment. Once sent, the quote renders as a DSH quote card and the
comment as ordinary text.

If the plugin is removed while comments are still staged, those records can no
longer be read and the send is blocked to protect the draft. Delete the records
in the input with Backspace to send again.

### Markdown file preview

Selecting text in a Markdown file preview shows a floating bar above the
selection: **Comment** and **Translate** (Translate is hidden when translation
is switched off in Settings). Translate opens the same word or translation
card as selecting text in chat, using the same target language and, for a
single word, the enclosing paragraph as context. Comment opens the same editor
and stages the comment into the current conversation. A comment from the file
preview records the previewed file's path, so on send it adds a
`[评论位置: <path>]` line before the comment, letting the model know where the
quote came from. Line numbers are not included because rendered Markdown has
no reliable line mapping to the source file; the quoted text is enough to
locate it.

## Link text in assistant messages

DSH renders local file links in assistant messages as buttons, and its built-in
text-selection interaction skips buttons. When you select text inside one of
those links, the plugin detects the selection itself and shows its own
**Comment** and **Translate** bar beside it (Translate follows the Settings
switch); plain HTTP(S) links and ordinary prose keep using DSH's own floating
bar.

## Steering the queue with Enter

While a conversation is running, the input is empty, and messages are waiting in
the queue, pressing Enter in the input steers the whole queue into the current
turn — the same effect as DSH's Ctrl/Cmd+Enter. It does not trigger when focus is
outside the input, while a queue message is being edited, while a trigger menu is
open, when the draft holds text or staged comments, while a send is in progress,
or when the session does not support steering; in those cases the key reaches DSH
as usual.

## Word lookup and translation

- **One English word** opens a word card: US and UK IPA (with the default accent
  chosen in Settings marked), a 🔊 pronunciation button, and Chinese meanings
  grouped by part of speech. Irregular forms such as `ran`, `mice` and `went`
  resolve to their base form through the inflection map. If the offline dictionary
  is off or does not have the word, the text goes to the translation card.
- **A sentence or paragraph** opens a translation card: source preview,
  target-language selector, copy, and retranslate. Text longer than one request
  is split into chunks with a `Translating i/n` progress line; if a later chunk
  fails, finished chunks stay visible and Retry starts from the failed one.
- The result card is a separate overlay, so text inside it stays selectable and
  clicking inside it never closes it. Press Escape or click outside to close it.
- **Settings → Selection tools** controls the quote action, whether Translate is
  shown, the default accent, translation engine, target language, offline
  dictionary, AI translation, and the model AI translation uses. Settings are
  saved in this browser and survive a restart; apart from these settings, selected
  text and translations are not written to disk.

Translation prefers the translation service provided by DSH. If that service is
missing or fails, the plugin tries the anonymous Bing endpoint and then Google;
the card names the route actually used, including when it was completed on a
fallback route. If translation fails, the card shows the reason instead of
presenting the result as coming from the built-in service.

## AI translation

With **AI translation** turned on in Settings, both the word card and the
translation card show an **AI translation** button. The plugin never calls a
model by itself: click the button to send the selected text to a model for a
second translation to compare with machine translation. By default it uses the
model of the current conversation; you can pin another model in Settings. A
pinned model affects only this translation and does not change the conversation's
model.

- **Less thinking.** Before the request, the plugin asks which thinking levels
  the model offers and sends the lowest one, leaving as much of the budget as
  possible for the translation. Some models expose no adjustable levels, or the
  lookup fails; in that case no level is sent and the model may still think at
  its default level.
- **Progress.** While waiting, the button shows a spinner and a stage label:
  Connecting…, Thinking… (once the model starts reasoning), and Writing… (once
  translation starts). Streaming is used when available; if the running DSH
  version has no streaming endpoint (or the browser cannot stream), the plugin
  falls back to a plain request and only shows the connecting and writing stages.
- **Model and usage.** The answer header names the model actually used and offers
  Copy. A separate line below reports the tokens used by the call (input, output
  and cached tokens; when the provider reports a reasoning count it adds "of which
  N reasoning", and when thinking was detected but not split out it says "thinking
  included" without inventing a number). Hover over the usage line to see the
  thinking level actually sent, or why none was sent. Closing the card aborts the
  call.
- **Context note.** If a single word is selected and its enclosing paragraph can
  be read (up to 2,000 characters), the request includes that paragraph as
  context and asks the model to explain in one sentence what the word means in
  that context; the note is laid out separately below the translation. A phrase
  or sentence gets such a note only when the model judges the meaning ambiguous,
  domain-specific, or otherwise unclear from the translation alone — for example
  a code identifier or abbreviation.

## Pronunciation and offline behaviour

Pronunciation tries the Youdao voice endpoint first; if playback has not started
within four seconds, it uses the browser's system voice (`speechSynthesis`).
Offline, a word card still shows IPA and meanings, while sentence translation
reports a network failure.

## License

MIT License — see the repository [LICENSE](../../../LICENSE).
