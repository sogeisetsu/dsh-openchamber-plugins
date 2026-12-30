# Composer draft refine

A sparkle button in the composer's right-hand controls. Click it and the current session model rewrites the draft into a clearer, more specific version of the same request; the draft box is replaced in place and the button becomes **Undo refinement**.

![The composer toolbar with the sparkle Refine draft button outlined in blue](composer-refine.png)

## Features

- The draft is never sent as a message. The rewrite runs as an invisible auxiliary model call whose only output is the replacement text.
- Choose the rewrite style under **Settings → Interaction & shortcuts → Draft refinement style**: *Conservative polish* (default) only clarifies what the draft already says; *Expand requirements* fills in task-relevant scope, execution requirements and expected output. The style is sent with the next request, and no extra composer control is added.
- Status and error hints appear in a separate fixed popup anchored just above the refine button, never inline beside it, so the feedback lands where the user clicked and the composer toolbar keeps its width. The popup uses the host menu's frosted material at reduced opacity (about 37% dark / 41% light) with a lighter 14px blur, so the draft underneath stays visible and readable, and it dismisses itself after 3 seconds.
- The model route is read only from the session's `assistant/message` and `request/header` events (or the configured default model), and uses that model's lowest advertised reasoning effort when there is one; otherwise it lets the adapter default apply.
- The rewrite preserves intent, facts and the draft's own language. Conservative polish may only clarify from the draft or recent conversation (restoring the explicit topic and existing constraints), never expanding scope by "best practice" with a tech stack, framework, non-functional requirement or test type. Expand requirements adds task-relevant scope, execution requirements and expected output, while still introducing no tech stack, framework, vendor, business facts or metrics the user did not mention.
- Recent turns (the current in-progress turn plus completed turns, newest first, within a 6,000-character budget) are passed as reference-only context so pronouns and pointers in the draft resolve correctly. Older text is dropped or clue-preserving-excerpted; no popup is shown for trimming on a successful rewrite.
- A redacted tool/command summary rides along as tool data, reference-only. It is chosen from the most recent eight turns by matching the draft's clues (file paths, identifiers, error codes, numbers, phrases), with the newest tool-bearing turn as fallback. Each tool group carries a single redacted command/path line when the call had one, plus errors, failed tests, exit codes, key diff lines and file lists only; binary, base64 and oversized logs are skipped, and URL userinfo and token/credential patterns are redacted.
- A session read failure (other than "not found") stops the rewrite with a retryable `context-error` rather than sending partial context.
- Image reading is always on and has no separate setting. Image attachments on the current draft are read through the conversation service's draft attachment helpers and sent with the request; images in recent human user messages also ride along. At most 2 images are attached per refinement (draft images first, then newest conversation images); they are separate content blocks and never enter the 6,000-character text budget. Images from assistant messages, tool results and offloaded placeholders are ignored. Images are attached only when the resolved model route declares the `image` input modality; otherwise the refinement is text-only. Draft images are normalized and stored by DSH's attachment service before the model call.
- **Undo refinement** is there only while the box still holds the rewrite exactly as it came back. Type one character and the button turns back into the sparkle: that rewrite can no longer be undone.
- If the rewrite has not come back yet and you keep editing, send, or switch sessions, it is dropped and never replaces what you wrote afterwards.

## Usage

- Type a draft and click the sparkle (or Tab to it and press Enter); click **Undo refinement** to restore the original.
- Pick the style under **Settings → Interaction & shortcuts → Draft refinement style**.

## Limits and notes

- Requires an available `llm` route; draft-image reading also needs the conversation service's draft attachment helpers and the Host attachment service, otherwise the refinement is text-only.
- Plain-text drafts only: drafts containing reference chips (files, skills, quotes) are not rewritten in this version, so no chip can be mangled by the model.
- Attachments are untouched: only the draft text is replaced, and images are read but not modified.
- Drafts over 12,000 characters are refused rather than risk a truncated rewrite replacing them.
- The preference is stored in this browser (localStorage) and follows the browser profile.

## License

MIT
