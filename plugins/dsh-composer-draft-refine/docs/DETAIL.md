# Composer draft refine

A sparkle button in the composer's right-hand controls. Click it and the
current draft is rewritten by the current session model into a clearer,
more specific version of the same request; the draft box is replaced in
place and the button becomes Undo.

- The draft is never sent as a message. The rewrite runs as an invisible
  auxiliary model call whose only output is the replacement text.
- The rewrite preserves intent, scope, facts and the draft's own language.
  It may add execution steps, coverage and output shape where the request
  implies them, but invents no facts the user did not state.
- The most recent completed turn is passed as reference-only context so
  pronouns and pointers in the draft resolve correctly.
- Drafts containing reference chips (files, skills, quotes) are not
  rewritten in this version, so no chip can be mangled by the model.
- Attachments are untouched: only the draft text is replaced.
- Drafts over 12,000 characters are refused rather than risk a truncated
  rewrite replacing them.
- Undo is offered only while the draft still equals the rewritten text
  exactly; editing after a refinement, or switching sessions mid-request,
  discards the pending result instead of overwriting newer input.

Requirements: DSH `>= 0.3.0-rc.1` with an `llm` route available.
