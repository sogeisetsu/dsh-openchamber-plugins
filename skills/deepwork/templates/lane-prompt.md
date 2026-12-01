# Lane prompt

Copy this into the subagent prompt and fill every field. Delete nothing; a lane
that starts without these fields drifts.

- **Pass**: <N — one-line pass goal>
- **Lane**: <name> — <one-line responsibility>
- **Write scope**: <exact files or directories this lane may touch>
- **Do not touch**: <files owned by other lanes; shared interfaces; anything not
  listed in the write scope>
- **Acceptance artifact**: <the one artifact the parent will check: the source
  hunk, real command output, an opened screenshot>
- **Report back, in this order**:
  1. changed files (`git diff --name-only`);
  2. the exact commands you ran, with their exit codes;
  3. what you did not verify.
- **Out of scope**: <work you must not start>

If the scope turns out to be wrong or needs to grow: stop and say so. Do not
widen it yourself, and do not edit files outside the scope to make a check pass.
