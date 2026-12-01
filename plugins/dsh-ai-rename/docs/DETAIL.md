# Session AI rename

Adds an **AI rename** action to the sidebar Session menu, shared by row
right-click and the row's `⋯` button.

When opened, the menu checks whether the session has completed turns and whether
a model route is available. On confirmation, the action takes the last three
completed turns and two turns drawn at random from the older history, asks the
model for a 2–4 word title in the language of the latest user message, and
writes the cleaned result back as a user rename. The conversation content is
not modified. A failed generation leaves the existing title unchanged.

If several runs are started for the same session, the newest one wins: older
requests are aborted and their results are discarded.
