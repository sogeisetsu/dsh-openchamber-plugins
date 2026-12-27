# Session AI rename

Adds an **AI rename** action to the sidebar Session menu, shared by row
right-click and the row's `⋯` button.

When opened, the menu checks whether the session has any usable turns (completed
turns, or an in-progress turn whose user message has been recorded) and whether
a model route is available. On confirmation, the action takes the last three
turns and two turns drawn at random from the older history, asks the
model for a 2–4 word title weighted toward the language of the last three
user messages, and
writes the cleaned result back as a user rename. The conversation content is
not modified. A failed generation leaves the existing title unchanged.

The reply does not have to finish first: once the just-sent user message is
recorded in a turn whose `turn/end` has not arrived yet, AI rename can already
use it as the latest turn.

If several runs are started for the same session, the newest one wins: older
requests are aborted and their results are discarded.

While a rename is in flight, the sidebar row shows a pulsing brand-coloured
sparkle — deliberately not the grey rotating ring the row uses for its own
running state — followed by a green check or a red mark. The mark appears in
the row's leading cell for quiet rows, in its trailing seat while the row's own
status dot occupies that cell (for example when the model is still streaming),
and as a labelled line in the row hover card. The trailing copy is drawn a step
larger with a soft brand halo. A top banner acknowledges the start and is
removed as soon as the generation settles (or after four seconds, whichever is
first).

## License

MIT License — see the repository [LICENSE](../../../LICENSE).
