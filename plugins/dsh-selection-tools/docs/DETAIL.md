# Selection tools

Selection tools adds a floating action bar to text selected in DSH chat
messages and in Markdown file previews. The bar offers **Comment** and
**Translate** by default; Settings can change the quote action to DSH's native
**Quote text** or hide **Translate**. Nothing is sent for translation until you
click Translate.

## Selection bar

| Action | Chat message | Markdown file preview |
| --- | --- | --- |
| **Comment** | Opens the comment editor and stages the quote and comment in the current draft above the input. | Opens the same editor and stages the comment with the previewed file's path. |
| **Translate** | Opens the word card or translation card. | Opens the same card with the same target language and context. |
| **Quote text** | Available when **Quote action** is set to native quote; inserts the selection into the input as a DSH quote. | Not offered; preview comments always go through **Comment**. |

**Translate** is hidden in both places when the translation switch is off in
Settings. A result card is a separate overlay: text inside stays selectable,
clicking inside never closes it, and Escape or a click outside closes it.

## Quote comments

1. Select text and click **Comment**.
2. Write the comment in the editor; the quoted excerpt is shown above the input.
   Press Enter to add, Shift+Enter for a new line, or Escape to cancel. Pressing
   Enter while an input method is composing text does not submit.
3. Confirm to stage the quote and comment as one record in the current draft.
   The record appears in the **Comments** list above the input in draft order.
   Each row shows an excerpt of the quote and comment (hover for the full text),
   with edit (✎) and remove (×) controls.
4. Send the message as usual.

### Draft behaviour

- The record is hidden in the input box and takes up no space, so it does not
  interrupt what you are typing. It is part of the draft and is saved with it,
  so the comment list returns after a page reload.
- Deleting a hidden record in the input with Backspace turns its row grey and
  marks it "Removed from the input"; use ↺ to restore it, or × to discard it for
  good.
- When the draft contains quote-shaped text (a native DSH quote or a line
  starting with `>`), the plugin pauses editing and removing rows instead of
  changing the wrong place; a hint explains why, and adding a new comment still
  works.
- Send and draft clearing are owned by DSH: a refused send, a failed send, or a
  record that cannot be expanded leaves the draft and its staged comments
  intact.

### Sent message text

On send, each comment becomes a Markdown quote block (every line prefixed with
`>`), a blank line, and the comment text, in draft order; your own typed text is
left as it is. Each block ends with three newlines: DSH's transcript quote rule
renders a two-newline run beside a quote as an inline space and each further
newline as a line break, so the third newline puts the next comment on its own
line instead of running comments together in one paragraph. Once sent, the
quote renders as a DSH quote card and the comment as ordinary text.

If the plugin is removed while comments are still staged, those records can no
longer be read and sending is blocked to protect the draft. Delete the records
in the input with Backspace to send again.

## Markdown file preview

Selecting text in a Markdown file preview shows the same floating bar above the
selection with **Comment** and **Translate** (Translate only while the
translation switch is on). Escape or clicking elsewhere dismisses it.

- **Comment** opens the same editor and stages the comment in the current
  session draft. The record includes the previewed file's absolute path, so on
  send it adds a `[评论位置: <path>]` line before the comment. Line numbers are
  not included because rendered Markdown has no reliable line mapping to the
  source file; the quoted text is enough to locate it.
- **Translate** opens the same word or translation card as selecting text in
  chat, uses the same target language, and for a single word includes the
  enclosing paragraph as context.
- Only Markdown previews are supported; other preview types do not show the
  bar.

## Word lookup and translation

- **One English word** opens a word card: US and UK IPA (the default accent
  chosen in Settings is marked), a pronunciation button, and Chinese meanings
  grouped by part of speech. Irregular forms such as `ran`, `mice`, and `went`
  resolve to their base form. If the offline dictionary is off or lacks the
  word, the text goes to the translation card.
- **A sentence or paragraph** opens a translation card: source preview, target
  language selector, copy, and retranslate. Text longer than one request is
  split into chunks with a `Translating i/n` progress line; if a later chunk
  fails, finished chunks stay visible and Retry starts from the failed chunk.
  The target language selector stays editable while a translation is running;
  changing it restarts machine translation, and AI translation uses the newly
  selected target without waiting for a stalled endpoint to time out.
- Translation first tries the anonymous MyMemory API: it needs no key and was
  reachable without a proxy from mainland China in testing. Each MyMemory query
  is limited to 500 characters, so longer text is split into sentence-sized
  pieces, and its anonymous daily quota is limited. If MyMemory fails or its
  quota is exhausted, the plugin tries the translation service provided by DSH
  (Bing, then Google) and the direct Bing/Google endpoints. The card names the
  route actually used, including fallback routes; on failure it shows the
  reason instead of presenting the result as coming from the built-in service.
  Each provider attempt — the built-in service or a direct endpoint — has a
  ten-second deadline, and the whole request has a hard 32-second deadline. A
  timeout or transport failure in the built-in service moves straight to the
  next provider, so a stalled Bing does not consume the budget Google needs; if
  every route fails, the card shows the real failure instead of an endless
  progress line.

### Pronunciation and offline behaviour

Pronunciation tries the Youdao voice endpoint first; if playback has not
started within four seconds it falls back to the browser's `speechSynthesis`
voice. Offline, a word card still shows IPA and meanings, while sentence
translation reports a network failure.

## AI translation

With **AI translation** on in Settings, both the word card and the translation
card show an **AI translation** button. The plugin never calls a model by itself:
click the button to send the selected text for a second translation to compare
with machine translation. By default it uses the current conversation's model;
you can pin another model in Settings. A pinned model affects only this
translation, not the conversation's model.

- **Less thinking:** before the request the plugin queries the model's thinking
  levels and sends the lowest one, leaving as much budget as possible for the
  translation. If the model exposes no adjustable levels or the lookup fails, no
  level is sent and the model may still think at its default level.
- **Progress:** while waiting, the button shows a spinner and a stage label:
  Connecting…, Thinking… (once the model starts reasoning), and Writing… (once
  translation starts). Streaming is used when available; if the running DSH
  version has no streaming endpoint or the browser cannot stream, the plugin
  falls back to a plain request and only shows the connecting and writing
  stages.
- **Model and usage:** the answer header shows the provider and model display
  names (hover it for the raw `provider/model` id) and offers Copy. A separate
  line reports the tokens used (input, output, cached; when the
  provider reports a reasoning count it adds "of which N reasoning", and when
  thinking was detected but not split out it says "thinking included" without
  inventing a number). Hover the usage line to see the thinking level actually
  sent, or why none was sent. Closing the card aborts the call.
- **Context note:** for a single word, if its enclosing paragraph can be read
  (up to 2,000 characters), the request includes the paragraph as context and
  asks the model to explain in one sentence what the word means there; the note
  renders separately below the translation. A phrase or sentence gets such a
  note only when the model judges the meaning ambiguous, domain-specific, or
  otherwise unclear from the translation alone.

## Queue steering with Enter

While a conversation is running, the input is empty, and messages are waiting
in the queue, pressing Enter in the input steers the whole queue into the
current turn — the same effect as DSH's Ctrl/Cmd+Enter. It does not trigger when
focus is outside the input, while a queue message is being edited, while a
trigger menu is open, when the draft holds text or staged comments, while a send
is in progress, or when the session does not support steering; in those cases
the key reaches DSH as usual.

## Settings

Open **Settings → Selection tools**. Settings are saved in this browser and
survive a restart; apart from these settings, selected text and translations
are not written to disk.

| Setting | Options | Default |
| --- | --- | --- |
| Quote action | Comment (staged above the input) / Native quote (into the input) | Comment |
| Translation | On / Off | On |
| Default accent | American / British | American |
| Engine | Auto (MyMemory → Bing → Google) / MyMemory / Bing / Google | Auto |
| Target language | Chinese, English, Japanese, Korean, French, German, Spanish | Chinese |
| Offline dictionary | On / Off | On |
| AI translation | On / Off | Off |
| AI model | Follow the conversation model / pinned model | Follow the conversation model |

Turning **Translation** off hides the Translate button but keeps the
translation options visible and dimmed. The **AI model** picker is disabled
while AI translation is off. The picker groups models by provider with sticky
group headings while scrolling, and its button shows the provider and model
names after selection.

## Notes and limitations

- The offline dictionary covers only the common words selected by the build
  script; other words go to the translation service.
- Youdao voice and the anonymous translation endpoints are not stable public
  APIs and may be affected by the network; fallback routes are not guaranteed.
  MyMemory has a 500-character query limit and a limited anonymous daily quota;
  the plugin splits long text and falls back to Bing/Google when it is
  exhausted.
- AI translation consumes tokens from the chosen model and is subject to that
  model's context and rate limits. Long paragraphs are sent as one block rather
  than chunked, so very long text may be rejected or truncated.
- Word-card context comes from the enclosing DOM block (`p`, `li`, `blockquote`,
  and so on); fragmented renderers may provide only part of a sentence, and
  missing context simply omits the context note.
- Adding or changing a Host route requires restarting DSH; reloading only the
  page loads new Client code and leaves an old Host instance returning
  `ROUTE_UNAVAILABLE`.

## License

Except for the generated dictionary file `client.dictionary.js`, the plugin's
own source code is MIT-licensed; see the repository
[LICENSE](../../../LICENSE). Source files outside `client.dictionary.js` remain
MIT-licensed.

`client.dictionary.js` bundles dictionary data generated from ECDICT (MIT) and
ipa-dict (MIT); because its UK IPA is derived from GPL-3.0-only ipacards, that
`client.dictionary.js` as a whole is distributed under GPL-3.0-only, with the
full license text in [LICENSE-GPL-3.0.txt](../LICENSE-GPL-3.0.txt). The package
metadata `MIT AND GPL-3.0-only` reflects this per-file mixed license; see
[THIRD-PARTY-NOTICES.md](../THIRD-PARTY-NOTICES.md) for sources and notices.
