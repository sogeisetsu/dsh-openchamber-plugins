# docs/ — index

Durable notes about DSH behaviour that cost real time to discover and will be
needed again. Each file records a mechanism of the **installed** DSH, the
consequence for plugin code, and the DSH version it was verified against.

Rules for adding a note live in [`../AGENTS.md`](../AGENTS.md#docs--durable-knowledge-notes):
one topic per file, English, evidence over memory, and this index updated in the
same commit.

| File | What it answers | Verified against |
| --- | --- | --- |
| [`dsh-slash-menu-rows.md`](dsh-slash-menu-rows.md) | How a third-party command joins the composer `/` menu looking like a built-in row, which route supports free-form arguments, and what a colliding contribution breaks | DSH 0.2.2-rc.3, installed sources |
| [`dsh-selection-text-interactions.md`](dsh-selection-text-interactions.md) | Why a second action in the selected-text bar never renders, how to shadow the shipped `quote` occupant at a lower priority, and why a result card belongs in `shell.overlay` | DSH 0.2.2-rc.5, installed sources |
| [`dsh-calling-a-model-from-a-plugin.md`](dsh-calling-a-model-from-a-plugin.md) | How a plugin streams the conversation's own model through `ctx.llm` without an Agent turn, how to resolve the current selection, and why Harness packages cannot be imported from a profile plugin | DSH 0.2.2-rc.5, installed sources (call path not yet exercised in a running app) |
| [`session-row-seats.md`](session-row-seats.md) | Why a plugin progress mark in `sidebar.session.row.leading` disappears while the model runs, how the leading/trailing/hover-card seats differ, and how to de-duplicate a mark registered in two seats | DSH 0.2.2-rc.5, installed sources (applied in `dsh-ai-rename` 0.2.4; visual result not yet observed in a reloaded page) |

## What does not belong here

- Proposed work and ideas: [`../todo/`](../todo/README.md).
- Paused plugins or skills: [`../archive/`](../archive/README.md).
- Plugin-facing instructions and conventions: [`../AGENTS.md`](../AGENTS.md).
- Per-plugin usage, limits and verification state: that plugin's own `README.md`.
