# Slot anchors are `display:contents` — and inline

Every slot outlet the Client renderer draws is wrapped in one anchor element, and
that anchor carries `style="display:contents"` as an **inline** declaration. A
plugin stylesheet that wants to lay out, size, or clip a slot anchor itself has
to win against that inline style, which means `!important` (or a different
target element). A plain stylesheet declaration loses silently: nothing throws,
nothing logs, the rule simply never applies.

## The mechanism

`@deepseek-ai/dsh-client-ui-renderer/src/client/scoped-slots.tsx` defines one
shared constant and passes it to every anchor it creates:

```ts
const ANCHOR_STYLE = { display: 'contents' } as const
```

The element is a `span` when the slot is declared `inline`, otherwise a `div`
(`<Anchor> = spec.inline === true ? 'span' : 'div'`). `display:contents` keeps
the wrapper out of layout, so grid and flex parents see the slot's own children
and the anchor is purely an addressable seam. The anchors that appear in the
tree, all with that inline style:

| Attribute | Meaning |
| --- | --- |
| `data-slot="<key>"` | One slot occurrence, the seam dynamic styles normally target |
| `data-slot-children="<key>"` | Wrapper around hoc-layer children |
| `data-slot-factory="<name>"` | Factory content root |
| `data-slot-factory-children="<key>"` | Factory-local slot child |
| `data-slot-item` | One list item root |
| `data-slot-error="<key>"` | Crash face |
| `data-chain-overlay-fallback="<key>"` | Chain overlay fallback |

A factory declared `inline: true` therefore puts a `span` with inline
`display:contents` inside its owner, and whatever the factory renders sits inside
that span. That is the shape that broke `dsh-collapse-long-user-messages` on DSH
0.3.0: the user text moved behind the `conversation.user.text` factory, the
bubble's direct child became the factory anchor, and the plugin's
`display:-webkit-box` clamp stopped applying because the anchor's inline
`display:contents` outranked it. No overflow, no control, no error.

## Consequences for a plugin

- Set `display` on an anchor only with `!important`, and reset the expanded state
  the same way (`display:contents !important`), or the reset will not run either.
- `overflow`, `-webkit-line-clamp` and `line-clamp` on a `display:contents`
  element are inert. They only take effect once something gives that element a
  box — either the `!important` override or a different target.
- Prefer targeting the element the slot *renders* over the anchor, when that
  element is stable. Anchors are the renderer's seam, not a promise about the
  shipped component's internal markup.
- Find a slot's anchor by its attribute (`[data-slot="…"]`,
  `[data-slot-factory="…"]`), never by tag or child index; the tag changes with
  the `inline` flag.
- A plugin that measures an anchor it did not clamp gets `scrollHeight ===
  clientHeight` and concludes "nothing overflows" — the same silent failure.

## Re-verify after a DSH upgrade

- `ANCHOR_STYLE` still exists and is still passed inline; if the renderer ever
  moves it to a stylesheet class, every `!important` workaround becomes
  unnecessary (and harmless) but the anchors gain box behaviour.
- The factory you rely on is still `inline: true`, so its anchor is still a
  `span`; a non-inline factory swaps the tag to `div` and changes which
  direct-child selectors match.
- The attribute names above still exist; the meta plans that they survive
  renderer refactors, but the attributes are the actual contract a plugin can
  observe.

Verified against DSH `0.3.0-rc.1`, installed `app.asar` sources of
`@deepseek-ai/dsh-client-ui-renderer` and `@deepseek-ai/dsh-client-ui-conversation`.
The clamp failure was observed live in the Desktop profile; the fix (marked
`display` declarations) was installed as `dsh-collapse-long-user-messages`
`0.1.10`.
