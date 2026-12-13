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
| [`dsh-conversation-header-dom.md`](dsh-conversation-header-dom.md) | Where the conversation header's session title lives, why `[data-phase]` rules never reach it, and why its CSS-module class names must be matched by local-name substring instead of the build hash | DSH 0.2.2-rc.5, installed sources |
| [`dsh-desktop-window-chrome.md`](dsh-desktop-window-chrome.md) | The Windows title-bar overlay and the layout frame's content radius: where the rounded corner comes from, why `:root` overrides cannot reach it, and how a plugin sets it on the element that consumes it | DSH 0.2.2-rc.5, installed sources (macOS/Linux paths unverified) |

## What does not belong here

- Proposed work and ideas: [`../todo/`](../todo/README.md).
- Paused plugins or skills: [`../archive/`](../archive/README.md).
- Plugin-facing instructions and conventions: [`../AGENTS.md`](../AGENTS.md).
- Per-plugin usage, limits and verification state: that plugin's own `README.md`.
