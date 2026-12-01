# Model picker with favorites

The composer's model selector, rebuilt in the spirit of OpenChamber's picker.

Click the model button under the input box: a searchable list opens with a **★ Favorites** section on top. Every model row has a star at its right — click an empty star to favorite the model, click a filled one to remove it. Starred models stay at the top, so switching back to a favourite takes one click.

## What to expect

- Favorites are saved in this browser profile and survive page reloads and DSH restarts.
- Clicking a star never switches models; clicking the row does.
- Every section caption is a toggle: click it to fold or unfold the group. Collapsed sections are remembered, and a search always expands them.
- The model button shows which group the current model belongs to, next to the model name.
- The reasoning-effort list is reachable from the picker footer.
- Other plugins that decorate model rows keep working: OpenCode Go's quota multiplier still appears inside each row, and the Agent Teams switch is still in the picker footer — with its info card readable above the menu.

## Limits

This plugin replaces DSH's built-in model selector while it is enabled; disable it to get the stock selector back. Favorites follow the Web GUI origin, so a different port or browser profile starts empty.
