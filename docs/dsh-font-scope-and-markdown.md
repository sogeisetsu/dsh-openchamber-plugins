# DSH font scope: interface, conversation body, and the Markdown shorthand

Answers: why writing DSH's `text` font role changes the interface **and** the
conversation, why a `font-family` on a conversation container only reaches user
bubbles, and how a theme plugin can style each area without becoming a second
writer of the host's font settings.

Verified against the installed DSH `0.3.0-rc.2` sources (December 2026); the
plugin behaviour was also exercised against a DOM stub, not yet in a reloaded
GUI.

## The host's three roles

`@deepseek-ai/dsh-client-ui-theme` defines exactly three font roles:

```ts
FONT_ROLES = ['text', 'code', 'terminal']
```

`text` is described as "Interface and body text fonts"; it is not a
conversation-only body role. The theme presenter writes the user lists as
`--dsh-font-family-text` / `--dsh-font-family-code` /
`--dsh-font-family-terminal` inline on `body`; `base.css` then computes:

```css
body {
  --dsw-font-family: var(--dsh-font-family-text, var(--dsh-font-family-text-default)), var(--dsh-font-family-text-default);
  --ds-font-family-code: var(--dsh-font-family-code, var(--dsh-font-family-code-default)), var(--dsh-font-family-code-default);
}
```

`body { font-family: var(--dsw-font-family) }` in the web shell means **every**
descendant inherits `text` unless it declares its own family. The assistant
Markdown root does exactly that:

```css
/* MarkdownText.module.css */
.markdown { font: var(--dsw-font-markdown-base); }
```

`--dsw-font-markdown-base` is declared on `body` with `var(--dsw-font-family)`
in its `font` shorthand. The user bubble
(`UserMessageBubble.module.css`) has `font-size`, line-height and colours but no
`font-family`, so it inherits the container/body.

## Consequences

- `ctx.theme.setFontFamily('text', value)` writes the durable `ui-theme`
  setting and therefore changes the interface, user bubbles and assistant
  Markdown together. A theme plugin that only wants to restyle its own
  interface must not write that role.
- A rule such as `[data-phase] { font-family: … }` changes the user bubble (it
  inherits) but **not** the assistant Markdown: the `.markdown` shorthand wins
  and still resolves the host `text` token. A theme that wants the whole
  conversation body must state its family on the Markdown root itself (and on
  the table cells/headings whose declarations also set `font`).
- The terminal is separate: `dsh-client-ui-sidebar-terminal` passes
  `theme.fontFamilies.terminal` to xterm's `fontFamily` option in JavaScript.
  No CSS variable contract reaches its glyphs; leave it to Settings unless the
  host exposes a non-persisted override seam.

## CSS-only theme recipe

For a theme that owns its faces without touching the user's Settings:

```css
/* Interface chrome: the body variable is what InputBar and other chrome read. */
html[data-theme] body { --dsw-font-family: <interface stack>; }

/* Transcript body: restate it where the host sets its own font. */
html[data-theme] [data-message-bubble] { font-family: <body stack>; }
html[data-theme] [data-phase] [class*="_markdown"] { font-family: <body stack>; }
html[data-theme] [data-phase] [class*="_markdown"] :is(th, td) { font-family: <body stack>; }

/* Headings are a separate slot. Pin them so the body face cannot bleed in. */
html[data-theme] [data-phase] [class*="_markdown"] :is(h1, h2, h3, h4) {
  font-family: <heading stack>;
}

/* Code is a token, not an inherited family. */
html[data-theme] body { --ds-font-family-code: <code stack>; }
```

`[data-phase]` is the conversation root (`hero`, `active`, `settling`), and
`[class*="_markdown"]` survives DSH's per-build class hash. Restate the
interface body face in the transcript whenever the two differ; otherwise the
interface stack leaks into the Markdown root through `--dsw-font-family`.

Do **not** use `ctx.theme.overrideTokens` for `--dsw-font-family` or
`--ds-font-family-code` when the goal is a scoped theme: the presenter writes
theme tokens as inline styles on `body`, after the font lists, so they shadow
the user's own Settings and make that setting inert. A plugin stylesheet that
targets the scopes above can be removed cleanly and leaves the host state
untouched.

## Re-verify checklist after a DSH upgrade

- `FONT_ROLES` still has `text`/`code`/`terminal` and `text` still means
  interface **and** body.
- `.markdown` still uses a `font:` shorthand, and user bubbles still omit
  `font-family`.
- `[data-phase]` still marks the conversation root and `[data-phase]
  [class*="_markdown"]` still reaches assistant text.
- The terminal still reads `theme.fontFamilies.terminal` rather than a CSS
  variable.
