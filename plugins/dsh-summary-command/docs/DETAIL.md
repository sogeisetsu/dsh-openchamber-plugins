# Session summary command

Adds a `/summary` row to the composer's `/` menu. `/summary` with an optional
topic submits one model-visible user message asking the current session for a
compact, non-destructive summary suitable for handing work off to a new session.

![The Summary row in the slash menu with its description](summary-row.png)

## Features

- Type `/summary` (optionally followed by a topic) and pick the localized
  **Summary** row (Chinese: **总结**); it has its own icon and description and
  reads like a first-party slash command.
- The user's draft stays untouched, and the request goes through the session's
  own prompt path.
- Attachments and file-shaped inline references are refused with a localized
  message instead of being dropped silently or smuggled in as topic text.
  Recognized shapes include a quoted `@"…"` token, an `@` token with a dot or
  backslash, starting or ending with `/`, and `dsh-resource://…` tokens.
- Everything the bundle depends on fails soft: without the input-trigger
  service there is no row, and a failed session prompt surfaces as a composer
  notice while keeping the draft.

## Usage

- Open the `/` menu in a Web/Desktop composer, type `/summary`, and optionally
  add a topic to focus the summary.
- `/summary` is a Client trigger source, so CLI and other non-Web surfaces
  cannot run it.

## Limits and notes

- The row is a Client trigger source, not a Host `CommandDefinition`: a Host
  command cannot carry a localized label or icon in the `/` menu, and the
  `commandUi` contribution form accepts bare invocations only.
- The reference check is conservative: plain mentions such as `@types/node` and
  `@张三`, and extension-less POSIX files such as `@LICENSE` or
  `@src/Makefile`, pass through as topic text.

## License

MIT
