# Plugin development

Use this checklist for creating, changing, or reviewing a plugin bundle. The
always-on rules are in `AGENTS.md`; UI work also needs
[`ui-pass.md`](ui-pass.md).

## Developing a plugin

- **Document it in three layers, in both languages:** plugin descriptions
  (`meta.description` in `locale/en.json` and `locale/zh.json`),
  `docs/DETAIL.md` + `docs/DETAIL.zh.md`, and `README.md` + `README.zh.md`
  follow [`docs/plugin-docs.md`](../../../../docs/plugin-docs.md); run
  `node scripts/check-plugin-docs.mjs` after touching any of them.
- **Name before building:** run `.dsh/skills/plugin-name-audit` against current
  popular bundles (OpenChamber/OpenCode, OMO Slim, Claude Code plugin markets,
  `@deepseek-ai/dsh-*`, GitHub, npm); avoid owned/confusable names; prefer
  `dsh-<specific-feature>`.
- Start from DSH docs and live inspection, not guesswork: `cordis_inspect` for
  Client `Slots`/`Service`, Host `Service`/`Config`/`Event`, `Theme` tokens.
- Use the `dsh-forensics` parsers when the skill is available (`asar.mjs` for
  `app.asar`, `sessions.mjs` for `session.v4.jsonl.zstd`) instead of ad-hoc
  extractors; throwaway scripts go in `%TEMP%` or `.tmp/` (git-ignored), never
  committed. Without it, follow the `AGENTS.md` context discipline and extract
  only the named module files you need.
- Never import Harness client packages; copy patterns, keeping only
  `--dsw-alias-*` tokens as styling dependency.
- Client: `window.__ModuleLoader__.load({ id, factory })`; register via
  `ctx.slots.inject(slotKey, () => ctx.slots.register(...))`; side-effect-free
  factories; localize via `ctx.locale` (`zh` + `en`).
- General-settings rows: register into the matching group slot
  (`settings.general.group.display.item` for Session preferences,
  `settings.general.group.interaction.item` for Interaction & shortcuts)
  instead of the legacy `settings.general.item` default group.
- `/` commands: Client `/` trigger source (or `commandUi` contribution), not
  Host `CommandDefinition`, for built-in label/icon; see
  [`docs/dsh-slash-menu-rows.md`](../../../../docs/dsh-slash-menu-rows.md).
- Host: `export function apply(ctx)`; register via `ctx.effect`/`ctx.on`,
  return cleanup.
- Bundle patches may insert own rows; **never override another bundle's row**
  from a plugin patch; deployment overrides in
  `~/.dsh/profiles/<profile>/cordis.patch.yml`; targeting a row by id = restate
  whole `config` + comment why. See
  [`archive/dsh-sidebar-search/POSTMORTEM.md`](../../../../archive/dsh-sidebar-search/POSTMORTEM.md).
- Never hand-write profile `package.json` or `cordis.patch.yml` (use
  `plugin_manager`); never append Session event types or require
  Harness-internal modules by deep path.

## Decoupling philosophy

All `plugins/` bundles and `archive/` content: judge boundaries by **deletion
radius**, not deployment unit.

- **One feature, one component:** don't couple multiple features; components
  meet only at host contracts: no cross-bundle imports, shared modules, file
  reads, or DOM styling (copy patterns); shared state has one owner via a host
  contract.
- **Deletion is local:** removing a component breaks only its own feature; the
  rest of the profile still installs, loads, and behaves as absent. Editing a
  neighbour requires moving the boundary.
- **Register unavoidable coupling** in plugin README or `docs/` with failure
  mode and mitigation. **Insert, never rewrite:** own rows/slots only; never
  replace another bundle's declaration, re-point a shared seat, or depend on
  order.

Test: remove a plugin with `plugin_manager` `remove_bundle`; confirm profile
starts, other bundles register; reinstall.

## Verify before claiming a plugin works

1. `node --check` every touched JS; parse every JSON. `package.json` has
   `name`, `version`, `files`, `dsh.bundle.patch`, promised icon/locale exports.
2. `install_bundle` returns `application: applied` with no warnings; confirm
   Client slots and Host rows via `cordis_inspect`, not just install result.
3. Exercise the feature in the running app including failure paths; report
   anything unverified.
4. Invert each new check once: break its guard, watch it fail, restore.
5. On renamed/moved symbols or changed counts, grep old name/number across
   `docs/`, bundle `README.md`, locales, `todo/`; fix stale references.
6. Run bundle-own checks (`plugins/<bundle>/scripts/`), e.g. style-switcher
   `build-client.mjs --check`, `gen-default-tokens.mjs --check`,
   `check-copy.mjs`.

**Never use BSK / browser-skill to verify DSH UI on Desktop** (`DSH_PROFILE=desktop`
or `DSH_PROFILE_DIR` on Desktop): bsk can't attach; don't fight the bsk daemon
or borrow user tabs. Verify via source reading, tests, `cordis_inspect`,
release-install checks; report in-app UI interaction as unverified.
