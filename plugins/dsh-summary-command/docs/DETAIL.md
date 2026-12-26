# Session summary command

Adds a `/summary` row to the composer's `/` menu. `/summary <topic>` submits one
model-visible user message asking the current session for a compact,
non-destructive summary suitable for handing the work off to a new session.

## Usage

- Type `/summary` (optionally followed by a topic) and pick the row: it is
  localized (`总结` / `Summary`) with its own icon, so it reads like a
  first-party slash command.
- The user's draft is left untouched; the request goes through the session's
  own prompt path. Attachments and inline file references are refused with a
  localized message instead of being dropped or smuggled in as topic text — a
  reference is recognised by shape (a quoted `@"…"` token, or an `@` token
  containing a dot or a backslash, starting with or ending with `/`).
- `/summary` exists in Web/Desktop sessions only; CLI and other non-Web
  surfaces cannot run it (there is no Client module there).

## Notes

- The row is a Client trigger source, not a Host command: a Host
  `CommandDefinition` cannot carry a localized label or icon in the `/` menu.
- Everything the bundle depends on fails soft: without the input-trigger
  service there is no row; a failed session prompt surfaces as a composer
  notice and keeps the draft. The row icon is a local inline SVG, so there is
  no icon-module lookup to fail.

## License

MIT License — see the repository [LICENSE](../../../LICENSE).
