# dsh-selection-tools

[![DSH compatible | 0.4.x (>=0.4.0-rc.1)](https://img.shields.io/badge/DSH_compatible-0.4.x_%28%3E%3D0.4.0--rc.1%29-4D6BFE?style=flat-square&logo=deepseek&logoColor=white)](https://github.com/deepseek-ai/deepseek-harness)

English | [中文](README.zh.md)

![Overview: selection actions, word card, and comment editor](docs/overview.png)

Adds a floating action bar to text selected in DSH Chat messages and Markdown
file previews, offering **Comment** and **Translate** by default. Comments are
staged above the composer and written into the message with their quote on send;
translation offers an offline word card, chunked sentence translation, and
optional AI translation. Nothing is sent for translation until you click
**Translate**, and only settings are stored in this browser.

## Contents

- [Requirements and compatibility](#requirements-and-compatibility)
- [Install](#install)
- [Usage](#usage)
- [Settings](#settings)
- [Limits and data safety](#limits-and-data-safety)
- [How it works](#how-it-works)
- [Development checks](#development-checks)
- [Uninstall](#uninstall)
- [License](#license)

## Requirements and compatibility

- DSH `^0.4.0-rc.1` with the shipped Chat, Settings and General settings views
  (`@deepseek-ai/dsh-client-ui-conversation`,
  `@deepseek-ai/dsh-client-ui-settings`,
  `@deepseek-ai/dsh-client-ui-settings-general`) and the Client locale service.
- A browser with `localStorage` for settings to survive a restart. Selected text
  and translations are never written to disk in either case.
- Translation providers are external: MyMemory, DSH's built-in translation
  service, Bing/Google endpoints, and the selected model for AI translation.
  Offline word lookup uses the bundled dictionary chunk; offline sentence
  translation reports a network failure.
- Changing or adding a Host route requires restarting DSH; reloading the page
  only loads new Client code and leaves the old Host instance answering
  `ROUTE_UNAVAILABLE` for routes it does not have.

## Install

```sh
dsh plugin --profile <profile> add dsh-selection-tools@0.5.64
```

Or download the release tarball from
<https://github.com/sogeisetsu/dsh-openchamber-plugins/releases> and pass the
downloaded `.tgz` path to the same command.

For development you can also link the plugin directory directly instead of
installing a release package:

```sh
dsh plugin --profile desktop add link:"<absolute path to the plugin directory>"
```

Client changes take effect after a page reload; adding or changing a Host route
requires restarting DSH.

## Usage

### Selection bar

Selecting text in a Chat message or Markdown file preview shows a floating bar
with **Comment** and **Translate** by default. **Settings → Selection tools**
can switch the quote action to DSH's native **Quote text** or hide **Translate**.
A result card is a separate overlay: text inside stays selectable, clicking
inside never closes it, and Escape or a click outside closes it.

| Action | Chat message | Markdown file preview |
| --- | --- | --- |
| **Comment** | Opens the comment editor and stages the quote and comment in the current draft above the input. | Opens the same editor and stages the comment with the previewed file's path. |
| **Translate** | Opens the word card or translation card. | Opens the same card with the same target language and context. |
| **Quote text** | Available when **Quote action** is set to native quote; inserts the selection into the input as a DSH quote. | Not offered; preview comments always go through **Comment**. |

**Translate** is hidden in both places when the translation switch is off in
Settings.

### Quote comments

1. Select text and click **Comment**.
2. Write the comment in the editor; the quoted excerpt is shown above the input.
   Press Enter to add, Shift+Enter for a new line, or Escape to cancel. Pressing
   Enter while an input method is composing text does not submit.
3. Confirm to stage the quote and comment as one record in the current draft.
   The record appears in the **Comments** list above the input in draft order.
   Each row shows an excerpt of the quote and comment (hover for the full text),
   with edit (✎) and remove (×) controls.
4. Send the message as usual.

In the sent bubble, a thin themed hairline separates consecutive quote blocks
and the last block from your typed body text. It is display-only: model-visible
text is unchanged, and the divider hides while a collapsed bubble is clamped.

#### Draft behaviour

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
- If the plugin is removed while comments are still staged, those records can
  no longer be read and sending is blocked to protect the draft. Delete the
  records in the input with Backspace to send again.

#### Sent message text

On send, each comment becomes a Markdown quote block (every line prefixed with
`>`), a blank line, and the comment text, in draft order; your own typed text is
left as it is. Each block ends with three newlines: DSH's transcript quote rule
renders a two-newline run beside a quote as an inline space and each further
newline as a line break, so the third newline puts the next comment on its own
line instead of running comments together in one paragraph. Once sent, the quote
renders as a DSH quote card and the comment as ordinary text.

### Markdown file preview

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

### Word lookup and translation

- **One English word** opens a word card: US and UK IPA (the default accent
  chosen in Settings is marked), a pronunciation button, and Chinese meanings
  grouped by part of speech. Irregular forms such as `ran`, `mice`, and `went`
  resolve to their base form. The card always shows a **Machine translation**
  section with a target-language selector: Chinese keeps the bundled meanings
  with a note, while any other target is machine-translated with copy and retry.
  AI translation sits on its own row below. If the offline dictionary is off or
  lacks the word, the text goes to the translation card.
- **A sentence or paragraph** opens a translation card: source preview, target
  language selector, retranslate, and copy in the **Machine translation**
  header. Text longer than one request is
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

#### Pronunciation and offline behaviour

Pronunciation tries the Youdao voice endpoint first; if playback has not
started within four seconds it falls back to the browser's `speechSynthesis`
voice. Offline, a word card still shows IPA and meanings, while sentence
translation reports a network failure.

### AI translation

With **AI translation** on in Settings, both the word card and the translation
card show an **AI translation** button. The plugin never calls a model by
itself: click the button to send the selected text for a second translation to
compare with machine translation. By default it uses the current conversation's
model; you can pin another model in Settings. A pinned model affects only this
translation, not the conversation's model. The target-language selector on
either card controls both the machine translation and the AI request.

- **Less thinking:** before the request the plugin queries the model's thinking
  levels and sends the lowest one, leaving as much budget as possible for the
  translation. If the model exposes no adjustable levels or the lookup fails,
  no level is sent and the model may still think at its default level.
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

### Queue steering with Enter

While a conversation is running, the input is empty, and messages are waiting
in the queue, pressing Enter in the input steers the whole queue into the
current turn — the same effect as DSH's Ctrl/Cmd+Enter. It does not trigger when
focus is outside the input, while a queue message is being edited, while a
trigger menu is open, when the draft holds text or staged comments, while a
send is in progress, or when the session does not support steering; in those
cases the key reaches DSH as usual.

## Settings

Open **Settings → Selection tools**. Settings are saved in this browser under
`dsh.selection-tools.settings.v1` in `localStorage` and survive a restart;
apart from these settings, selected text and translations are not written to
disk. Settings saved under the old key `dsh.selection-reader.settings.v1` are
migrated once on first load and the old key is dropped.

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
names after selection. Pinned model ids may contain provider-owned slashes (for
example `nvidia/minimaxai/minimax-m3.1-flash`). If a pinned model emits no
reasoning or text within 15 seconds, the request is aborted and retried once
with the conversation's own model; other API errors are reported as-is.

## Limits and data safety

- No selected or translated text is written to disk or a Session log; the five
  same-origin Host routes pass no session id. Only the settings object lives in
  this browser's `localStorage`, scoped to the browser profile and not synced
  across devices.
- The offline dictionary covers only the common words selected for the bundled
  chunk; other words go to the translation service. If the dictionary chunk
  fails to load, only the word card degrades; translation keeps working.
- Youdao voice and the anonymous translation endpoints are not stable public
  APIs and may be affected by the network; fallback routes are not guaranteed.
  MyMemory has a 500-character query limit and a limited anonymous daily quota;
  the plugin splits long text and falls back to Bing/Google when it is
  exhausted.
- AI translation consumes tokens from the chosen model and is subject to that
  model's context and rate limits. Long paragraphs are sent as one block rather
  than chunked, so very long text may be rejected or truncated.
- Word-card context comes from the enclosing DOM block (`p`, `li`,
  `blockquote`, and so on); fragmented renderers may provide only part of a
  sentence, and missing context simply omits the context note.
- Only Markdown file previews show the selection bar; other preview types do
  not support comments or translation. Line numbers are not available for
  preview comments.
- Adding or changing a Host route requires restarting DSH; reloading only the
  page loads new Client code and leaves an old Host instance returning
  `ROUTE_UNAVAILABLE`.

## How it works

### Module structure

| File | Responsibility |
| --- | --- |
| `index.js` (Host) | Five same-origin routes: translation, limits, model list, AI translation, and AI streaming translation |
| `client.net.js` | Same-origin HTTP requests, text chunking, and voice playback |
| `client.dictionary.js` | Build-generated offline dictionary data (entries, IPA, inflections) |
| `client.js` | Composition entry: styles, i18n, settings, dictionary lookup, card state, slot registration |
| `client.ui.js` | Selection bar, shared selection context, and settings page |
| `client.card.js` | Word card and translation card overlays: positioning, dismissal, content rendering |
| `client.ai.js` | AI translation: request state, progress strip, model result, and token usage |
| `client.comments.js` | Comment draft records, send expansion, comment list/editor, and queue steering |

### Dictionary data

`client.dictionary.js` is a build-generated offline dictionary chunk shipped
with the package, about 5.1 MB (40,000 words with Chinese meanings, 36,181
words with US/UK IPA, and 680 irregular inflection reverse lookups). The
`data/*.json` files are build intermediates, git-ignored and excluded from the
repository and release package; their contents are embedded in
`client.dictionary.js`.

Regeneration (requires the raw corpora):

```sh
node plugins/dsh-selection-tools/scripts/build-dict.mjs
node plugins/dsh-selection-tools/scripts/build-chunk.mjs
```

### Coupling with DSH

- **Chat selection bar:** occupies the `quote` (`priority: -10`, overriding the
  built-in `messageQuotes` at `0`) and `translate` keys of
  `conversation.chat.text-interaction`. The host renders only the first open
  keyed occupant, so the plugin renders "Comment/Quote text + Translate" on
  `quote`. Uninstalling automatically restores the built-in button through the
  slot effect; using the same key with the same priority triggers a Loader
  error.
- **Comment draft records:** writes into the draft through
  `sessions.scope(id).get('conversation').input.for(scope)` `insertReference`
  and registers a source of the same name for expansion on send. If DSH changes
  this wiring, insertion fails and degrades to a "composer is not available"
  notice; translation is unaffected. A record that cannot be expanded blocks
  sending and keeps the draft.
- **File preview entry:** registered in `sidebar.right.tab.document.actions`,
  recognizing only `[data-document-markdown]` regions; changes to the Markdown
  preview DOM can affect selection positioning.
- **Sent quote dividers:** registers a `UserTextRule` (order `-20`, ahead of the
  built-in `quote` rule) and a `conversation.user.text.node` occupant to render
  a hairline at block-boundary newline runs. If DSH changes `uiConversation.userText`
  or its user-text anchor, the rule fails soft and the original line breaks show.
- **Host routes:** `GET selection-tools/limits`,
  `POST selection-tools/translate`, `GET selection-tools/models`,
  `POST selection-tools/ai-translate`, and
  `POST selection-tools/ai-translate/stream`. Their paths are written once in
  the Host and once in `client.js`'s `ROUTES`, so a rename must update both.
  Adding or modifying routes requires restarting DSH; when an older Host lacks
  the AI routes, the client automatically falls back to a plain request or
  reports `ROUTE_UNAVAILABLE`.

## Development checks

There is no dedicated `--check` script in this bundle. After touching Client or
Host JavaScript, run `node --check` on the changed files and
`node scripts/check-plugin-docs.mjs --only dsh-selection-tools` for the
bilingual docs. After changing the dictionary inputs, run the two build
scripts shown under [Dictionary data](#dictionary-data) and confirm the
regenerated `client.dictionary.js` chunk.

## Uninstall

Disable or remove the bundle in **Settings → Plugins**. The selection bar,
result cards, settings row, and Host routes disappear. If comments are still
staged in a draft, those records become unreadable and sending is blocked to
protect the draft; delete the hidden records in the input with Backspace to
send again. The `localStorage` settings key remains but is inert.

## License

Plugin source is MIT — see the repository [LICENSE](../../LICENSE), except for
the generated dictionary file [client.dictionary.js](client.dictionary.js),
which is distributed under **GPL-3.0-only**.

`client.dictionary.js` contains dictionary data generated from ECDICT (MIT) and
ipa-dict (MIT); because its UK IPA is derived from GPL-3.0-only ipacards, that
file as a whole is distributed under GPL-3.0-only, with the full license text
in [LICENSE-GPL-3.0.txt](LICENSE-GPL-3.0.txt). All other source files remain
MIT-licensed, matching the package metadata `MIT AND GPL-3.0-only`; upstream
sources and notices are in [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md).
