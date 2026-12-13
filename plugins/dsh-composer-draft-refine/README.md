# Composer draft refine

Adds a small sparkle button beside the composer input. One click sends the
current draft — and nothing else is sent as a message — to the current
session model for a rewrite into a clearer, more specific prompt for the
**same** request, replaces the draft in place, and turns the button into
**Undo** so the original restores with one more click.

This is the extracted "optimize prompt" capability of the community bundle
`dsh-agent-enhancer`, rebuilt as a single-purpose bundle per this
repository's one-capability rule; see
[`todo/prompt-enhance-button.md`](../../todo/prompt-enhance-button.md).

Status: Host half first slice. Usage and internals are documented in full
once the Client button lands (next slice).

## Requirements

- DSH `>= 0.3.0-rc.1` (see `engines.dsh`).
- An `llm` service with a usable route: the rewrite follows the current
  session's model, falling back to the configured default model.

## Development checks

Zero-dependency, run from the repository root:

```sh
node --check plugins/dsh-composer-draft-refine/index.js
node --check plugins/dsh-composer-draft-refine/client.js
node plugins/dsh-composer-draft-refine/scripts/test-host.mjs
```
