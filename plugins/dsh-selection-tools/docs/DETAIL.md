# Selection tools

Adds a floating action bar to text selected in DSH Chat messages and Markdown
file previews. The bar offers **Comment** and **Translate** by default; Settings
can switch the quote action to DSH's native **Quote text** or hide **Translate**.
Nothing is sent for translation until you click **Translate**.

![Overview: selection actions, word card, and comment editor](overview.png)

## Features

- **Quote comments:** stage the quote and your comment as one record above the
  input, edit or remove rows, and send them together. On send, each comment
  expands into a Markdown quote block followed by the comment text, with each
  comment on its own line and a thin themed hairline between blocks and before
  the typed body. Staged comments survive a page reload as part of the draft;
  a failed or refused send keeps the draft intact.
- **Offline word cards:** select one English word for US and UK IPA, a
  pronunciation button, Chinese meanings grouped by part of speech, and
  irregular base-form lookup such as `ran` or `mice`. Pronunciation uses the
  Youdao voice endpoint first and falls back to the browser's speech synthesis.
  A **Machine translation** section on the card carries the target-language
  selector: Chinese keeps the bundled meanings, while other targets are
  machine-translated with copy and retry. AI translation has its own row.
- **Sentence and paragraph translation:** target language picker, copy,
  retranslate, and chunked progress for long text; if a later chunk fails,
  finished chunks stay visible and Retry starts from the failed chunk. The card
  names the route actually used (MyMemory first, then DSH's built-in translation
  service and Bing/Google endpoints).
- **Opt-in AI translation:** when enabled in Settings, an **AI translation**
  button appears on both cards and only calls a model when clicked. It uses the
  current conversation model by default, translates into the target language
  selected on the card, shows progress and token usage, and can include the
  enclosing paragraph as context for a single word.
- **Markdown file previews:** the same bar appears in Markdown file previews;
  preview comments include the file's absolute path. Other preview types are
  not supported.
- **Queue steering with Enter:** while a session is running, the input is empty,
  and messages are queued, Enter steers the whole queue into the current turn
  like DSH's Ctrl/Cmd+Enter.

## Usage

- Select text in a Chat message or Markdown file preview and click **Comment**
  or **Translate** in the floating bar. Press Escape or click outside to dismiss
  a result card.
- Open **Settings → Selection tools** to change **Quote action**, **Translation**,
  **Default accent**, **Engine**, **Target language**, **Offline dictionary**,
  **AI translation**, and **AI model**.

## Limits and notes

- The offline dictionary covers only the common words included in the bundled
  data; other words go to the translation service. Offline, word cards still
  show IPA and meanings while sentence translation reports a network failure.
- MyMemory has a 500-character query limit and a limited anonymous daily quota;
  Youdao voice and anonymous translation endpoints are not stable public APIs,
  and fallback routes are not guaranteed.
- AI translation consumes tokens from the chosen model and is subject to its
  context and rate limits. Long paragraphs are sent as one block rather than
  chunked, so very long text may be rejected or truncated.
- Selected text and translations are not written to disk; only settings are
  saved in this browser's localStorage. If the plugin is uninstalled while
  comments are staged, sending is blocked until those hidden draft records are
  removed with Backspace.
- Only Markdown file previews are covered, and preview comments do not include
  line numbers. Adding or changing a Host route requires restarting DSH.

## License

MIT; bundled dictionary data is GPL-3.0-only — see the README.
