---
name: deepwork
description: Run a large, high-risk, multi-phase coding effort in passes (sketch, structure, detail) using DSH Goal, Plan, Todo, Subagent, and optional Agent Team; each pass has lanes with disjoint write scopes, focused checks, an independent review gate, and a step-back. Use only for a whole product or subsystem, cross-cutting architecture, or an unsafe-to-partially-ship migration; skip routine multi-file changes, small bug fixes, and docs edits. 触发：大工程 / 分阶段 / 多 pass / 深度工作 / 大重构.
---

# Deepwork — passes, lanes, gates (DSH)

Deepwork is for heavy coding sessions: a whole product or subsystem, a
cross-cutting architectural change, a migration that is unsafe to ship partially,
or sustained coordination across specialist lanes. It is not for routine
multi-file changes.

## When to use

Use it only when the work has:

- multiple phases with real dependencies;
- a high cost of getting the architecture wrong;
- several workstreams that must stay coherent;
- a need for review gates between phases.

Do not use it for trivial edits, quick docs changes, simple bug fixes, or a
routine bounded feature. If the task is one file or one clear change, use the
normal workflow.

## Work like a painter

Build the whole picture in passes, each at a higher fidelity, keeping it easy to
adjust:

1. **Sketch** — every major flow works end to end, thinly. Rough is fine; faked
   or hidden is not.
2. **Structure** — real data model, real module boundaries, the main failure
   paths.
3. **Detail** — hardening, crash recovery, edge cases, polish. Repeat as needed.

Every pass ends with a usable state and a ranked known-issues list. Two things
are never deferred to a later pass: **security** and **money/data correctness**.
Everything else is judged against the current pass.

Stop when the task's goal is met at a fidelity that serves it, and hand the
remaining known issues over. Leftovers are expected, not failure.

## Map to DSH primitives

Do not rebuild what DSH already provides. Use the native surface and add only the
pass/lane/gate protocol on top.

| DSH capability | Use it for | Do not |
| --- | --- | --- |
| **Goal** (`create_goal` / `update_goal`) | Cross-round tasks: put the deliverable and acceptance criteria in the objective; update it at pass boundaries; use its continuation to carry the next pass. | Create a goal for a single-turn task; build your own continuation loop. |
| **Plan** (`/plan`, plan mode) | Present the pass goal, lane split, and acceptance when the user needs to approve; the plan is the single source of truth for the pass. | Invent a second plan format; use plan mode when no approval is needed. |
| **Todo** (`todo_write`) | One item per pass or lane; complete it after the gate. | Maintain a separate activity log. |
| **Subagent** | The default lane carrier: give each lane a write scope, acceptance criteria, and report format; the parent validates one decisive artifact. | Let lanes write the same files; let a lane review its own work. |
| **Agent Team** | Only when the user explicitly wants long-running, messaging teammates; the Lead orchestrates, teammates own lanes, the shared task board is the pass/lane board. | Default every lane to a team; redefine the roster or messaging. |
| **Workflow** | Pure parallel, no-interaction batch lanes inside one pass. | Put approval or cross-pass decisions into a workflow script. |
| **verification-planning** | Design the evidence path before each pass; follow it at the end. | Treat "the existing tests pass" as proof of the pass goal. |

## Pass shape

```
Pass N — <one-line goal>
- Create or update the goal (cross-round) or the plan section (needs approval).
- Write a todo per lane, each with a disjoint write scope and acceptance criteria.
- Dispatch each lane to a subagent (or an Agent Team only when the user asked).
  Each lane reports: changed files, exact commands + exit codes, what remains unverified.
- Accept each lane by checking one decisive artifact, not by trusting the report.
- Run the broad validation once, after reconciling all writers.
- Ask an independent reviewer to gate this pass.
- Fix blockers that belong to this pass in one bounded pass.
- Step back: run the product as a whole, look at it, replan the next pass.
```

## Lane rules

- Keep a pass to about four lanes or fewer.
- Agree the interfaces between lanes before dispatching them; expect them to move
  in later passes.
- Give every lane a disjoint write scope. If two lanes need the same file, merge
  them or split the file boundary first.
- Every lane report lists changed files, the exact commands run with their exit
  codes, and what was not verified.
- Accept a lane after checking one decisive artifact: source for interfaces,
  real output for runtime, an opened screenshot for UI. A passing build proves
  neither behavior nor visual quality.
- After two misses from a lane, change the boundary or the specialist instead of
  sending a longer version of the same prompt.
- Lanes run focused checks for their own scope. Run the broad suite once per
  pass, after reconciling all writers; reuse evidence while it stays valid.

## Gate and step back

1. Run the broad validation once on the reconciled state.
2. Request one independent review gate scoped to this pass: is the whole picture
   right at this fidelity? Use a fresh reviewer subagent with no write scope; if
   a different-family review skill is available, use it. Findings that belong to
   a later pass go to the known-issues list, not into a fix loop. Fix blockers in
   one bounded pass; allow at most two re-reviews, each only for materially
   changed risks. State the attempt in every gate prompt, for example
   `Pass 2 gate — attempt 2 of 3`.
3. Commit the pass only if the project's rules or the user allow it. Never commit
   automatically.
4. Step back: run the product as a whole, look at it, and replan the next pass
   from what you see rather than from the original plan. Review code organization
   too: if files grew huge or module boundaries blurred, make reorganization part
   of the next pass. If slow tests or builds noticeably dragged this pass, make
   speeding them up part of the next pass without dropping essential state,
   security, or real-service evidence.

## Autonomy

Run autonomously to the end by default. Make reasonable decisions yourself and
keep moving. Ask the user only when truly blocked:

- credentials;
- paid commitments;
- irreversible or public external actions;
- a decision with no safe default.

If the task asks for check-ins, honor them.

## State and compaction

- Use **Goal + Plan + todo + session history** as the state.
- Do not create a Deepwork-owned state file in v1. Do not create `.slim/deepwork/`
  or a separate progress log.
- Update the goal, plan, and todo at pass transitions, decisions, and blockers,
  not after every lane.
- Keep known issues in the plan or todo, marked as later-pass work.
- After compaction, reread the goal objective, the current plan section, and the
  todo list; resume from the current pass and do not redo completed passes.

## Completion

When the goal is met:

- run the final validation;
- give a concise summary of the delivered whole, the remaining known issues, and
  the next useful step;
- leave the workspace in a state the user can inspect and continue from.

## Do not

- Do not port OMO's seven-agent roster or its `.slim/deepwork/` state files.
- Do not add a `/deepwork` command plugin; this skill is the workflow.
- Do not default to Agent Teams; use subagents unless the user explicitly wants
  a team.
- Do not let the review gate be run by the lane that wrote the code.
- Do not treat a green test suite as proof of behavior or visual quality.
- Do not use Deepwork for a small task; say so and use the normal workflow.
- Do not commit or push unless the project rules or the user allow it.
