---
name: verification-planning
description: "Plan a credible, project-specific evidence path before a non-trivial change: frame the claim, choose the minimum decisive evidence, add a verification affordance only when needed, and report established / limited / refuted after implementation. Use before a feature, bug fix, refactor, migration, or cross-system change, or when the user asks 怎么证明 / 验收路径 / 这个改动怎么验证. Small mechanical changes skip it."
---

# Verification planning — design the evidence path before the change

Before changing a non-trivial system, build an evidence path: a project-specific
route from the claim being made to evidence that can establish, limit, or refute
it. The purpose is not to pick a familiar technique; it is to decide how this
system can reveal the truth of this particular change.

## When to use

- Before a feature, bug fix, refactor, migration, or cross-system change.
- When the user asks 怎么证明 / 验收路径 / 这个改动怎么验证, or when a change's
  success would otherwise rest only on "the existing tests pass."
- Small mechanical changes: use ordinary project checks and skip this skill.

Read the repository's `AGENTS.md` and any release instructions first. Their
required checks remain mandatory; this skill decides what additional evidence
the claim needs.

## 1. Frame the claim

State the behavior that needs to become true and the conditions that could make
a confident conclusion wrong.

Consider:

- what must change;
- what must remain true;
- where the behavior crosses a boundary;
- which failure would matter most.

**Complete when:** the claim, its meaningful uncertainty, and its important
failure modes are concrete enough to investigate.

## 2. Design the evidence path

Derive candidate paths from the system itself:

- controllable inputs;
- observable effects;
- state transitions;
- invariants;
- boundaries;
- artifacts;
- the ability to repeat or reverse a scenario.

Generate alternatives before choosing. Prefer the path that produces a
trustworthy conclusion at proportionate cost, safety risk, and effort.

**Complete when:** there is a preferred path, its limitations are understood,
and a weaker or stronger alternative is available if circumstances change.

## 3. Set the verification budget

At the final state:

- state the distinct claims;
- assign one owner to establish or refute each;
- choose the minimum non-duplicative evidence that covers the claims and
  important boundaries;
- reuse evidence only while its relevant code, inputs, environment, and state
  remain valid;
- still run the repository's required checks; broaden or repeat verification
  only when a stated condition justifies it.

## 4. Add a verification affordance only when needed

When the existing system leaves the decisive truth too indirect or ambiguous,
extend the evidence path with a **verification affordance**: the smallest
capability that makes the relevant state controllable, observable, repeatable,
and diagnosable.

Ask what capability would let an agent establish the claim directly, repeat the
scenario from a known state, and explain a failure without inference. Prefer
affordances that strengthen directness, determinism, agent-legibility,
isolation, resetability, or future reuse.

Treat the affordance as part of the evidence path, not an automatic product
feature. Decide deliberately whether it is temporary or durable. Ask before
introducing dependencies, persistent diagnostic surfaces, or structural changes
whose only purpose is evidence gathering; remove temporary support once it has
served its purpose.

**Complete when:** the chosen path can establish the claim directly enough for
its stakes, and any needed affordance has a defined lifecycle.

## 5. Research when the path is unknown

When the right evidence path depends on an unfamiliar dependency, framework,
external service, or rapidly changing capability, do focused research before
committing:

- use a subagent, filesystem search, or web search; do not assume an explorer
  role exists;
- prefer official or project-specific facilities, constraints, and trade-offs;
- use existing project evidence directly when it already resolves the choice.

**Complete when:** the chosen path rests on known capabilities and real
constraints rather than assumption.

## 6. Make the path runnable

Prepare only the support needed to follow the evidence path reliably. Keep it
narrow, repeatable, and safe to inspect.

Decide whether that support has recurring value or exists only to resolve the
current uncertainty. Retain durable value deliberately; remove temporary support
when it has served its purpose. Ask before introducing dependencies, persistent
diagnostic surfaces, or structural changes whose sole purpose is evidence
gathering.

**Complete when:** the path can be followed without guessing about setup, state,
or interpretation.

## 7. Close the evidence path

After implementation, follow the planned path and interpret the evidence against
the original claim.

Report:

- whether the claim was established, limited, or refuted;
- the known facts;
- the remaining uncertainty and what is outside the path's reach.

**Complete when:** a future reader can see what supports the conclusion and what
remains outside its reach.

## Output

Use this template:

```
Claim: <the behavior that had to become true>
Evidence path: <the decisive route, including any affordance>
Result: established | limited | refuted — <what the evidence shows>
Unverified / limits: <what the evidence cannot reach>
```

## Guardrails

- Never reach a "known state" by destroying data you did not create. Repro from a
  throwaway copy instead: a temp `DSH_HOME`, a `create_worktree` checkout, a
  scratch database, or a copied artifact. Throwaway support goes in `%TEMP%` or
  the repository's git-ignored `.tmp/`, never in a tracked directory.
- `git reset --hard`, `git clean -fd`, `git checkout -- .`, dropping tables, and
  deleting caches or profile data are out of scope for evidence gathering. If a
  path truly needs one, ask the user, name every path it would touch, and wait
  for an explicit yes.
- Remove a temporary affordance only after the evidence is no longer needed.
  Never delete evidence or state to tidy up, and never tidy up by reverting the
  user's uncommitted work.
- "The tests passed" is not the same as "the behavior was proven."
- Never invent a command, service, or result.
- Do not add permanent diagnostics or dependencies without asking.
- Do not turn this into process theater for a small change; say ordinary checks
  are enough.
- Do not use this skill to gate an unrelated review; it plans evidence, not code
  review.

## Done when

The claim has a runnable evidence path before the change, and the final report
distinguishes what was established from what remains uncertain.
