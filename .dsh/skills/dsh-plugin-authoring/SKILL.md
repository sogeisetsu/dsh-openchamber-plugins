---
name: dsh-plugin-authoring
description: "Develop, change, verify, install, or release a DSH plugin bundle in this repository: plugin contracts, the UI pass, and install/release delivery. Use when editing a plugin under plugins/, building UI controls, running plugin verification, or preparing tags and releases beyond the always-on AGENTS.md rules."
---

# DSH Plugin Authoring

Always-on repository rules live in `AGENTS.md`. This skill holds the longer
checklists that are only needed while working on a plugin; load the reference
for the task at hand and leave the others unread.

## When to use

- Adding, changing, reviewing, verifying, installing, or releasing a bundle in
  `plugins/`.
- Touching plugin UI, controls, styles, install state, tags, or release assets.

## References

| Task | Read |
| --- | --- |
| Plugin contracts, decoupling, verification | [`references/plugin-development.md`](references/plugin-development.md) |
| UI pass, `ⓘ`, dropdowns, spinners | [`references/ui-pass.md`](references/ui-pass.md) |
| Git auth, install model, releasing | [`references/delivery.md`](references/delivery.md) |
| DSH version upgrade | `dsh-upgrade-audit` skill |
| Plugin naming | `plugin-name-audit` skill |
| English docs and `ZH/` sync | `zh-doc-sync` skill |

## Ground rules

- Follow `AGENTS.md`'s context discipline: extract only the named module files
  you need from `app.asar`; never grep or print minified client bundles.
- Every plugin change gets the applicable pre-commit checks from `AGENTS.md`;
  user-visible behaviour changes bump the plugin version.
- Install for real before claiming completion; see `references/delivery.md`.
