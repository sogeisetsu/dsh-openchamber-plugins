# Adding an action to the selected-text bar

How a plugin puts its own button next to the built-in **Quote text** action, and
why the obvious approach silently shows nothing. Verified by reading the
installed DSH `0.2.2-rc.5` sources in November 2026; re-verify after a DSH
upgrade.

## The seat

`conversation.chat.text-interaction` is a **keyed**, session-scoped Slot declared
by `@deepseek-ai/dsh-client-ui-chat` (`src/client/contract/slots.ts`). A
registrant supplies `key`, receives the owner props from
`@deepseek-ai/dsh-client-ui-conversation`
(`src/client/contract/text-interaction.ts`):

| Prop | Meaning |
| --- | --- |
| `trigger` | `'selection'` or `'contextmenu'` |
| `readText()` | the selected text, already projected to visible text |
| `dismiss()` | hide the bar |
| `clearSelection()` | drop the browser selection |

## Why a second `key` never appears

Two independent mechanisms combine, and both have to be respected.

1. **Only the winner renders.** `ChatView.tsx` renders
   `renderSlot('conversation.chat.text-interaction', ..., { entryKey: textInteraction.active.id })`,
   and `active.id` is whatever `interaction-registry.ts` returned from
   `dispatch()`. `dispatch()` walks registrations in order and returns the **first
   definition whose `onInteraction` calls `open()`**.
2. **The built-in action always wins.** `@deepseek-ai/dsh-message-quotes`
   registers `id: 'quote'` and opens for **every** selection. A plugin that
   registers its own `key: 'translate'` after it is never reached, so its
   component is never rendered — with no error anywhere.

Replacing the built-in action is therefore not optional if you want a second
button: occupy the `quote` key as well.

## Occupying the same key

The Slot registry rejects a second entry with the same key **at the same
priority**:

```text
keyed slot "conversation.chat.text-interaction" already has an entry for key "quote"
at priority 0 (registered by message-quotes) — register at a different priority
to shadow it (lowest renders)
```

So a shadowing registration needs a distinct, **lower** priority. Entries are
sorted ascending by priority and the lowest renders:

```js
ctx.slots.inject('conversation.chat.text-interaction', () => ctx.slots.register({
  name: 'conversation.chat.text-interaction',
  key: 'quote',
  priority: -10,          // lower than the shipped 0
  locale: 'messageQuotes', // keep the built-in copy, including its translations
}, MyAction));
```

Consequences to plan for:

- **You now own the Quote button too.** Re-implement it (`inputActions.insertQuote`
  → `clearSelection()` → `dismiss()`) and keep the host's `messageQuotes` locale
  namespace so its label still follows the UI language. Bind your own copy to
  your own namespace only for your own button.
- **Registering a slot is an effect.** Unloading or disabling the plugin restores
  the shipped occupant automatically; do not try to re-register it yourself.
- Keep a second registration under a key of your own as a fallback for profiles
  where `message-quotes` is not mounted.

## The bar is a bad place for a long-lived card

The bar is one absolutely positioned element with `position: absolute` and
`width: max-content` (`ChatView.module.css`, `.column > .textInteraction`), and
`useTextInteraction` dismisses it on **every `selectionchange`**, pointer-down
outside, `Escape`, window blur, and scroll-driven re-placement.

Anything rendered inside it therefore: closes as soon as the user selects text
inside it, cannot keep text selected, and cannot survive a click that lands
outside its own subtree. For a card the user reads and interacts with, register
into `shell.overlay` instead — a root-scoped **list** Slot that is click-through
until the entry opts into pointer events:

```js
ctx.slots.inject('shell.overlay', () => ctx.slots.register({
  name: 'shell.overlay', id: 'my-plugin.card', locale: NS,
}, MyOverlay));   // returns null when idle

// inside MyOverlay
style: { position: 'fixed', pointerEvents: 'auto', zIndex: 100 }
```

`zIndex` matters: the shipped layers are menu `70`, hovercard/tooltip `100`,
modal scrim `1000`, toast `1100`. A card at selection-bar level belongs at `100`;
anything above `1000` covers dialogs and toasts.

If the card must sit near the selection, the bar component can read
`window.getSelection().getRangeAt(0).getBoundingClientRect()` and hand that
rectangle to the overlay through a small store before calling `dismiss()`.

## Related

- [`dsh-slash-menu-rows.md`](dsh-slash-menu-rows.md) — the same shadow-by-priority
  and host-owned-presentation pattern in the `/` menu.
