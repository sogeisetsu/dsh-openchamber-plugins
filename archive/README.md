# archive/

Paused or abandoned work that is worth keeping: a plugin bundle or a user-level
skill we are not continuing right now. Nothing here is installed, released, or
part of the shipped plugin or skill set. **A paused or discontinued skill or
plugin moves here** instead of staying under `skills/` or `plugins/`. Each entry
keeps its source plus the notes needed to resume or to avoid repeating a mistake.

| Entry | Status | Why it is here |
| --- | --- | --- |
| [`dsh-sidebar-search/`](dsh-sidebar-search) | paused 2026-11 | A bundle patch overrode another bundle's `session-query-sqlite` row and could leave the Host `sessionController` permanently unavailable. Source and full postmortem kept for a future restart. See [`POSTMORTEM.md`](dsh-sidebar-search/POSTMORTEM.md) and [`todo/sidebar-search.md`](../todo/sidebar-search.md). |
| [`dsh-plugin-ui-preview/`](dsh-plugin-ui-preview) | paused 2026-11 | The visual-verification skill was never verified end to end on a real plugin, and it depends on `bsk`, which needs full permissions rather than workspace-only ones — using it smoothly widens the sandbox. Skill body, `references/` and `templates/` kept for a future restart. See [`todo/dsh-plugin-ui-preview-skill.md`](../todo/dsh-plugin-ui-preview-skill.md). |

Conventions:

- Keep the archived entry intact so it can move back when work resumes: a plugin
  keeps `package.json`, `client.js`/`index.js`, locales and icon; a skill keeps
  its `SKILL.md` plus every `references/`, `templates/` and `scripts/` tree it
  ships.
- Remove or neutralise the part that caused the pause before archiving, and say
  why in the README. For `dsh-sidebar-search`, the unsafe row override was
  deleted from its patch.
- Record the pause reason, the resume conditions, and any unverified guesses in
  the entry's README/postmortem. Link the matching `todo/` entry.
- Archived skills are not installed into `<dshHome>/skills/`; archived plugins are
  not installed into any profile.
