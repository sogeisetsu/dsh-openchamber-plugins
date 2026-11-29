# Gate prompt

Fill every field. The attempt line is mandatory.

- **Pass <N> gate — attempt <M> of 3**
- **Scope**: this pass only (<one-line pass goal>). Findings for a later pass go
  to the known-issues list, not into a fix loop.
- **Claimed**: <acceptance criteria this pass set out to meet>
- **Changed**: <lanes accepted; the decisive artifact checked for each; current
  `git status --short`>
- **What to review**: is the whole picture right at this fidelity? Point at
  concrete files and behaviors, not at style.
- **Not in scope**: code this pass did not touch; earlier passes already accepted.
- **Output format**:
  1. verdict — pass / pass with known issues / blocked;
  2. blockers — file plus what is wrong;
  3. findings for a later pass;
  4. what you could not check.
- **You review only**: do not edit files. If the tree changes during your review,
  say so in the verdict.
