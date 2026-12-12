# Session-row decoration seats: leading, trailing, hover card

The sidebar Session row has three seats a plugin can fill, and they have
**different availability rules**. A plugin that projects a live progress state
onto a row must understand all three, or the state silently disappears exactly
when the row is busy — which is usually when it matters.

Verified against DSH **0.2.2-rc.5**, installed sources read from
`<DSH install>` → `resources/app.asar` →
`dsh/node_modules/@deepseek-ai/dsh-client-ui-workspace/src/client/rows/Rows.tsx`
(`SessionNodeItem`, `SessionHoverContent`), the slot declarations in
`.../src/client/contract/slots.ts`, and the compiled CSS of
`Rows.module.css`. Line numbers drift between releases; the package paths and
the behaviour do not.

## The three seats

| Slot | When it renders | What can hide it |
| --- | --- | --- |
| `sidebar.session.row.leading` | Only while the row's own **primary state is idle**. The row draws its own status dot into the same 16px cell whenever there is a pending interaction, live activity (`running`), a running subagent, or an unread completion; the slot is then **not mounted at all**. Archived rows leave the cell blank. | Any row activity. |
| `sidebar.session.row.trailing` | Every non-blank row, after the timestamp. | `display: none` on `.rowResting` while the row is hovered, focused, or has an open menu (hover-capable devices only). Hoverless devices always show it. |
| `sidebar.session.row.hover` | Only while the row's hover card is open (800 ms hover delay; the card is disabled while the row's context menu is open). | Card closed / menu open. |

`Rows.tsx` states the leading rule directly:

```tsx
{!row.archived && !row.blank && (showStatus
  ? <SessionStatusDots statuses={statuses} />
  : renderSlot('sidebar.session.row.leading', { sessionId: node.id }))}
```

## Consequence for a progress mark

A progress indicator placed only in `sidebar.session.row.leading` vanishes the
moment the model starts streaming, because the row's own status dot takes the
cell. In that state the user sees only DSH's running dot and cannot tell whether
the plugin's operation is still alive.

The seats also have complementary blind spots: trailing disappears on hover
(the pointer position right after picking a row menu action), and the hover card
is only mounted while hovering. So a state that must stay readable needs more
than one seat:

1. **Leading** for quiet rows — the primary, hover-stable seat.
2. **Trailing** for rows whose status dot occupies the leading cell — it is the
   only in-row seat that still renders there.
3. **Hover card** for the hovered case, where trailing is hidden. This is the
   surface that is visible precisely when the trailing copy is not.

De-duplicate (1) + (2) with a row-scoped `:has()` instead of re-deriving the
row's status: the row element carries `data-row-key="session:<id>"`, so
`[data-row-key^="session:"]:has(.my-leading-mark) .my-trailing-mark { display:
none }` shows the trailing copy only when the leading copy was not mounted.
`:has()` is already used by DSH's own row and sidebar CSS, so it is a safe
assumption in this UI.

## Do not reuse the running dot's motion

The running indicator is a 14 px, tertiary-grey SVG ring (`StateDot state:
"ongoing"` from `@deepseek-ai/dsh-client-ui-primitives`, `StateDot.module.css`):
a quiet track plus a breathing arc, rotating continuously. A plugin mark that is
also a rotating ring reads as *the same state*, so a second operation running at
the same time is indistinguishable. Give a plugin-owned progress mark its own
glyph, colour and motion (for example a brand-coloured pulsing sparkle) and keep
`success`/`failure` glyphs for the terminal states.
