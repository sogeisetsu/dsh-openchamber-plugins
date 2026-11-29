---
name: simplify
description: "Simplify code for clarity without changing behavior: preserve outputs, errors, side effects, and edge cases; follow the repo's conventions; change one place at a time; verify with the repo's own checks. Use only when the user asks to 简化 / 去掉重复代码 / 收拾代码 / simplify. Never refactor unprompted or change public APIs without confirmation."
---

# Simplify — behavior-preserving cleanup

Simplify code by reducing complexity while preserving exact behavior. The goal
is not fewer lines; it is code that is easier to read, understand, modify, and
debug. Every simplification must pass one test: would a new team member
understand this faster than the original?

## When to use

- After a feature works and tests pass, but the implementation feels heavier than
  it needs to be.
- During review when readability or complexity is flagged.
- When you encounter deeply nested logic, long functions, unclear names, or
  duplicated logic.
- When consolidating related logic after a merge.

Do not use it:

- to de-duplicate data rows or user-facing lists — this skill only rewrites code;
- when the code is already clean — do not simplify for its own sake;
- before you understand what the code does;
- when the code is performance-critical and the simpler version would be
  measurably slower;
- when the module is about to be rewritten;
- to change public APIs or behavior.

## Five principles

### 1. Preserve behavior exactly

Change how the code is expressed, not what it does. Inputs, outputs, side
effects, error behavior, and edge cases must remain identical. If you are not
sure a simplification preserves behavior, do not make it.

Before every change ask:

- Does this produce the same output for every input?
- Does it keep the same error behavior?
- Does it preserve the same side effects and ordering?
- What proportionate final-state verification would reveal a behavior change?

### 2. Follow project conventions

Read `AGENTS.md` and project conventions first, then study how neighboring code
handles similar patterns. Match the project's style for imports, naming, function
shape, error handling, and types. A simplification that breaks project
consistency is churn, not simplification.

### 3. Prefer clarity over cleverness

Explicit code is better than compact code when the compact version requires a
mental pause. Replace nested ternaries with readable control flow; replace dense
inline transforms with named intermediate steps when that clarifies intent; keep
helpful names even if they cost a few lines.

### 4. Maintain balance

Do not over-simplify:

- do not inline away names that carry meaning;
- do not merge unrelated logic into one larger function;
- do not remove abstractions that serve testability or extensibility;
- do not optimize for line count over comprehension.

### 5. Scope to what changed

Default to simplifying recently modified code. Avoid unrelated drive-by
refactors unless the user explicitly asks for them.

## Process

### Step 1 — Understand before touching

Before changing or removing anything, answer:

- What is this code's responsibility?
- What calls it, and what does it call?
- What are the edge cases and error paths?
- Are there tests that define expected behavior?
- Why might it have been written this way?

If you cannot answer these, read more context first.

### Step 2 — Look for opportunities

Signals: deep nesting, long functions with mixed responsibilities, nested
ternaries, boolean flag arguments, repeated conditionals, generic or misleading
names, duplicated logic, dead code, wrappers or abstractions that add no value.

### Step 3 — Apply changes incrementally

Make one simplification at a time. For each:

1. make the change;
2. run the proportionate final-state verification;
3. keep it only when the evidence supports preservation.

Separate refactoring from feature work whenever possible.

### Step 4 — Verify the result

Confirm:

- the code is genuinely easier to understand;
- the diff is clean and reviewable;
- project conventions still match;
- no behavior, error handling, or side effects changed.

## DSH guardrails

- Only simplify when the user asks, or when a feature is complete and the user
  wants cleanup. Do not refactor unprompted.
- Change one place at a time. Do not run a broad cleanup across the repository.
- Stop and confirm before cross-file renames, public API changes, or changes to
  shared interfaces.
- Never edit `~/.dsh` global configuration. Never commit or push.
- Verification must be reproducible evidence: run the repository's own test,
  lint, typecheck, and format checks in **check-only** mode (`prettier --check`,
  `eslint` without `--fix`, `cargo fmt --check`, `ruff format --check`,
  `gofmt -l`, `black --check`), and show each command plus its result. Never run
  a write-mode formatter during a simplification — it rewrites files outside the
  change; if the repository has no check mode, ask before running one.
- If the repository has no tests for the changed code, list the behavior-
  equivalence claims and ask the user to confirm them. Do not claim "I think it
  is equivalent."
- Keep the output to three blocks: changes, verification, risks. Do not write a
  long report.

## Behavior-equivalence checklist

Use the ones that apply:

- same output for the same inputs;
- same error behavior and messages;
- same side effects and ordering;
- same edge cases;
- same observable state after the operation;
- no material performance regression in a hot path;
- concurrency and cancellation behavior unchanged when relevant.

## Final-state verification

Use a proportionate final-state verification plan for the final diff. Run the
checks required by the repository and its release instructions. Add or repeat
evidence only when the changed scope or a stated uncertainty warrants it.

## Output

```
Changed: <files and one-line summary>
Verified: <commands + results; or the behavior-equivalence checklist the user confirmed>
Risks / not verified: <anything the evidence does not cover>
```

## Done when

The diff is smaller in complexity, behavior is unchanged by the available
evidence, the repository's checks pass, and `git diff --name-only` lists only the
files the simplification meant to change.
