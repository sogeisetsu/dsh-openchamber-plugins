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
| [`dsh-calling-a-model-from-a-plugin.md`](dsh-calling-a-model-from-a-plugin.md) | How a plugin streams the conversation's own model through `ctx.llm` without an Agent turn, how to resolve the current selection, why `reasoningEffort` is an adapter-owned id per route, and why `reasoningTokens` is a slice of `outputTokens` | DSH 0.2.2-rc.5, installed sources and installed docs (live call path exercised only by `dsh-selection-reader`'s own manual checks) |
| [`dsh-reference-chips-from-plugins.md`](dsh-reference-chips-from-plugins.md) | How a plugin stages its own reference chips in the composer draft: the `sessions.scope → conversation.input.for(scope).insertReference` chain, the codec source behind an always-empty trigger menu, the detect/clipboard projection arithmetic and its quote-node boundary, single-chip edit/delete, and the absence of a send hook | DSH 0.2.2-rc.5 installed sources; access chain proven by installed `dsh-large-text-paste` and published `dsh-selection-actions` |
| [`dsh-composer-model-seat-and-menu-material.md`](dsh-composer-model-seat-and-menu-material.md) | How the composer sizes and collapses the model seat, which variables and container breakpoints an occupant must honour, how a shadowing occupant must mirror every child seat the shipped selector declares, which tokens make a plugin dropdown read as a DSH menu, why a native `<select>` needs explicit colours in dark mode, and why progress feedback must follow the run instead of a fixed-duration toast | DSH 0.3.0-rc.1, installed sources |
| [`dsh-model-capabilities-route.md`](dsh-model-capabilities-route.md) | Why the browser model catalog drops context capacity and input modalities, and how a Host route reaches `ctx.llm.resolveModelInfo` and serves the values to a Client plugin | DSH 0.2.2-rc.5, installed sources |
| [`dsh-font-family-defaults.md`](dsh-font-family-defaults.md) | How to default a plugin to its own font (Source Han Sans) while still following the DSH font setting and beautification fonts, using the theme's font variables | DSH 0.2.2-rc.5, installed sources |
| [`dsh-font-scope-and-markdown.md`](dsh-font-scope-and-markdown.md) | Why DSH's `text` role covers interface and conversation, why a container family never reaches assistant Markdown, and how a theme applies per-area faces without writing Settings | DSH 0.3.0-rc.2, installed sources and a DOM stub (no reloaded-GUI visual check yet) |
| [`session-row-seats.md`](session-row-seats.md) | Why a plugin progress mark in `sidebar.session.row.leading` disappears while the model runs, how the leading/trailing/hover-card seats differ, and how to de-duplicate a mark registered in two seats | DSH 0.2.2-rc.5, installed sources (applied in `dsh-ai-rename` 0.2.4; visual result not yet observed in a reloaded page) |
| [`dsh-plugin-link-install-removal.md`](dsh-plugin-link-install-removal.md) | Why replacing a `link:`-installed bundle with a packed tarball emptied the plugin's working tree, and the commit-before-you-replace rule that prevents it | DSH 0.2.2-rc.5, pnpm 11.28.5 — observed on 2026-12-01, cause unproven |
| [`dsh-conversation-header-dom.md`](dsh-conversation-header-dom.md) | Where the conversation header's session title lives, why `[data-phase]` rules never reach it, and why its CSS-module class names must be matched by local-name substring instead of the build hash | DSH 0.2.2-rc.5, installed sources |
| [`dsh-desktop-window-chrome.md`](dsh-desktop-window-chrome.md) | The Windows title-bar overlay and the layout frame's content radius: where the rounded corner comes from, why `:root` overrides cannot reach it, and how a plugin sets it on the element that consumes it | DSH 0.2.2-rc.5, installed sources (macOS/Linux paths unverified) |
| [`slot-anchor-inline-display.md`](slot-anchor-inline-display.md) | Why every Client slot outlet is an anchor with an **inline** `display:contents`, which `data-slot*` attributes identify them, why a stylesheet `display` declaration on one silently loses, and what a plugin must do to clamp or size a slot's content | DSH 0.3.0-rc.1, installed sources (clamp failure observed live) |
| [`dsh-git-direct-argv.md`](dsh-git-direct-argv.md) | How a Host tool bypasses the shell seam's string-only request to run Git argv directly on Windows through `ctx.sandbox.confine` and `ctx.subprocess.spawn`, what sandbox/timeout/output/credential facts it must carry over, and why `GIT_CONFIG_*` survives the subprocess env scrub | DSH 0.3.0-rc.2, installed sources; live `workspace-write` session observed direct git children with no pwsh and a successful authenticated `ls-remote` through a proxy |
| [`npm-publishing.md`](npm-publishing.md) | How the twelve bundles publish to npm on each GitHub Release: per-bundle names and versions, selective idempotent publishing, OIDC trusted publishing prerequisites, the one scoped rename (`@sogeisetsu/dsh-mermaid`), and what breaks when a trusted-publisher binding or a released version goes wrong | npm registry probes and pack dry-runs, 2026-12-14 (no automated publish exercised yet) |
| [`plugin-docs.md`](plugin-docs.md) | The three plugin documentation layers (description, Detail, README), the DSH 0.4.0-rc.2 rules for what each surface reads, the bilingual file layout, the templates, and the checks in `scripts/check-plugin-docs.mjs` | DSH 0.4.0-rc.2 installed sources (`dsh-plugin-detail`, `dsh-client-ui-plugin-manager`) |
| [`sticky-group-headers.md`](sticky-group-headers.md) | Why a sticky group heading covers the first row when a wheel step lands past the group top, which scrollport layout makes sticky engage, and the wheel-controller recipe (band-top clamp, one-notch detent, reduced-motion bypass) that keeps the heading and first row together | DSH menu material at 0.3.0-rc.1; implemented in `dsh-model-favorites` 2.4.6–2.4.10, wheel behaviour exercised in a Chromium fixture (live-picker visual regression still pending) |

## What does not belong here

- Proposed work and ideas: [`../todo/`](../todo/README.md).
- Paused plugins or skills: [`../archive/`](../archive/README.md).
- Plugin-facing instructions and conventions: [`../AGENTS.md`](../AGENTS.md)
  and the on-demand plugin references under
  [`../.dsh/skills/dsh-plugin-authoring/`](../.dsh/skills/dsh-plugin-authoring/SKILL.md).
- Per-plugin usage, limits and verification state: that plugin's own `README.md`.
