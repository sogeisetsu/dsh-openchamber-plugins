---
name: deepwork
description: Multi-pass workflow for a whole product or subsystem, cross-cutting architecture, or a migration unsafe to ship partially — sketch, structure, and detail passes with disjoint lanes, focused checks, and an independent review gate. Not for routine multi-file changes, bug fixes, or docs. 触发：大工程 / 分阶段 / 多 pass / 深度工作 / 跨模块重构.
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
| **Plan** (plan mode, entered by the user's `/plan`) | Ask the user to enter plan mode when the pass needs approval, and put the pass goal, lane split, and acceptance in that plan; the plan is the single source of truth for the pass. | Claim a plan exists when plan mode was never entered; try to enter plan mode yourself (it is a user command, not a tool you have). |
| **Todo** (`todo_write`) | One item per pass or lane; complete it after the gate. | Maintain a separate activity log. |
| **Subagent** | The default lane carrier: give each lane a declared write scope, acceptance criteria, and report format; the parent validates one decisive artifact. | Let lanes write the same files; let a lane review its own work; assume the write scope is enforced — it is not (see Lane rules). |
| **Agent Team** | Only when the user explicitly wants long-running, messaging teammates; the Lead orchestrates, teammates own lanes, the shared task board is the pass/lane board. | Default every lane to a team; redefine the roster or messaging; simulate a team when no team tool is exposed (fall back to subagents and say so). |
| **Workflow** | Pure parallel, no-interaction batch lanes inside one pass. | Put approval or cross-pass decisions into a workflow script. |
| **Verification** | Design the evidence path before each pass when a `verification-planning` skill is installed; otherwise state the decisive evidence inline before the pass. | Treat "the existing tests pass" as proof of the pass goal. |

## Assets

`templates/lane-prompt.md` and `templates/gate-prompt.md` are fill-in skeletons
for dispatching a lane and opening a gate. Fill them every time instead of
reinventing the fields; the missing field is usually the one that mattered.

## Pass shape

```
Pass N — <one-line goal>
- Create or update the goal (cross-round) or the plan section (needs approval).
- Write a todo per lane, each with a disjoint write scope and acceptance criteria.
- Dispatch each lane to a subagent (or an Agent Team only when the user asked),
  filling `templates/lane-prompt.md`: write scope, acceptance artifact, report
  format, out-of-scope line.
- Accept each lane by checking one decisive artifact, not by trusting the report.
  A lane's exit codes are self-reported: re-run the one decisive command yourself
  before accepting it.
- Run the broad validation as step 1 of the gate (`## Gate and step back`).
- Ask an independent reviewer to gate this pass.
- Fix blockers that belong to this pass in one bounded pass.
- Step back: run the product as a whole, look at it, replan the next pass.
```

## Lane rules

- Keep a pass to about four lanes or fewer.
- Agree the interfaces between lanes before dispatching them; expect them to move
  in later passes.
- Give every lane a **declared** write scope. Nothing enforces it: a subagent can
  write any file, so the scope is a claim to be checked, not a lock.
  - If two lanes need the same file, merge them or split the file boundary first.
  - If two lanes' scopes are not provably disjoint, run them one at a time and
    diff after each.
  - For genuine parallelism, give each lane its own `create_worktree` checkout and
    merge the results; never run two writers on one working tree.
- After every lane, check `git diff --name-only` and `git status --short`. A file
  outside the lane's declared scope rejects the lane, whatever the report says.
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
   right at this fidelity? Use a fresh reviewer subagent with a different model
   family (`subagent` with an explicit `provider`/`model`), or the `handoff-review`
   skill when it is installed; otherwise state that the gate used the same family.
   The reviewer must not edit: after the gate, confirm the tree is unchanged from
   what the lanes left. Findings that belong to
   a later pass go to the known-issues list, not into a fix loop. Fix blockers in
   one bounded pass; allow at most two re-reviews, each only for materially
   changed risks. Build every gate prompt from `templates/gate-prompt.md`; the
   attempt line (`Pass 2 gate — attempt 2 of 3`) is mandatory.
3. Commit the pass only if the project's rules or the user allow it. Never commit
   automatically.
4. End the pass at a checkpoint the user can inspect: report the pass goal, the
   lanes accepted, the gate verdict, and `git status --short`. Do not begin the
   next pass until the user replies or the goal explicitly authorized unattended
   passes.
5. Step back: run the product as a whole, look at it, and replan the next pass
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

When the user interrupts, says stop, or changes direction: stop immediately, do
not start another lane, and disarm the goal's continuation with `update_goal`
(`pause`, or `complete` / `blocked` if the objective is met or impossible).
`pause` requires a direct human request, so inside an automatic continuation the
call may be rejected — do not retry it in a loop; stop and report instead.

## State and compaction

- Use **Goal + Plan + todo + session history** as the state.
- Do not create a Deepwork-owned state file: Goal + Plan + todo + session history
  are the state. Do not create `.slim/deepwork/` or a separate progress log.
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
