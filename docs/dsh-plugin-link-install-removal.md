# Replacing a `link:` install can empty the plugin's working tree

What removing a link-installed bundle did to this repository on 2026-12-01,
against DSH `0.2.2-rc.5` with pnpm `11.28.5`, and what to do differently.

**Evidence level: observed, cause not proven.** The sequence below is from logs
and filesystem timestamps; the mechanism is the most consistent explanation, not
an established fact. Treat the recommended procedure as cheap insurance either
way.

## What happened

1. `dsh-selection-reader` was installed into the `desktop` profile as a
   development link: the profile dependency read
   `link:E:/DSH openchamber/plugins/dsh-selection-reader` and
   `<profile>/node_modules/dsh-selection-reader` was a **junction** pointing at
   that working tree.
2. The bundle was removed with `plugin_manager` `remove_bundle`, then reinstalled
   from a packed tarball (`~/.tmp/packs/<name>-<version>.tgz`).
3. During the reinstall, the **working tree directory was emptied** — all 18
   tracked files and the git-ignored `data/*.json` build intermediates were gone,
   while `git status` reported them as deleted and no `git stash` existed to
   recover them.

Timestamps line up with the install step, not with the removal: the emptied
directory's `LastWriteTime` fell inside the tarball install window, and the
removal step's `pnpm.log` shows only dependency pruning
(`- dsh-selection-reader link:...`), no file deletion.

## Most consistent explanation (unverified)

A `link:` dependency means pnpm's "package directory" **is** the developer's
working tree. Removing the dependency can make the package manager delete what
it believes is its own installed copy — following the junction into the linked
directory instead of unlinking it. Node's recursive delete and some Windows
tooling treat a directory junction as a directory, not as a link, which is
enough to explain the loss.

## What to do instead

- **Commit (or branch) the plugin's work before replacing a link install with a
  packed one.** The tarball only contains what `files` lists — it is not a backup
  of the working tree, and git-ignored build intermediates are not in it.
- Prefer a dedicated worktree or a copy of the plugin directory while
  experimenting with install shapes if the branch has uncommitted work.
- Keep `.tmp/packs/<name>-<version>.tgz` after a successful install: the profile
  dependency stores that exact `file:` path, and deleting it makes the next
  install fail with `ENOENT`.

## Recovery path that worked

1. `git checkout -- plugins/<name>` restores every tracked file (this returns the
   tree to `HEAD`, so uncommitted work is only recoverable from a packed
   artifact — see below).
2. If a packed tarball of the newer state exists, extract it and copy its
   `package/` contents over the directory; verify with
   `Get-FileHash` per file.
3. Regenerate git-ignored build intermediates from their cached sources (for
   `dsh-selection-reader`, `scripts/build-dict.mjs` reads
   `.tmp/dict-sources/`), then rerun the chunk builder and confirm the tracked
   artifact shows no diff — that proves the intermediates were rebuilt
   identically.

## Related

- [`dsh-calling-a-model-from-a-plugin.md`](dsh-calling-a-model-from-a-plugin.md) —
  the plugin whose install triggered this.
- [delivery.md](../.dsh/skills/dsh-plugin-authoring/references/delivery.md)
  (*Install model*) — the development-versus-release install rule this incident
  belongs to.
