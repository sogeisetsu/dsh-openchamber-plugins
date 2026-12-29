# dsh-summary-command

[![DSH compatible | 0.4.x (>=0.4.0-rc.1)](https://img.shields.io/badge/DSH_compatible-0.4.x_%28%3E%3D0.4.0--rc.1%29-4D6BFE?style=flat-square&logo=deepseek&logoColor=white)](https://github.com/deepseek-ai/deepseek-harness)

Adds a `/summary` row to the composer's `/` menu. `/summary <topic>` submits one
model-visible user message asking the current session for a compact,
non-destructive summary suitable for handing the work off to a new session
(OpenChamber's `session.summary` magic prompt).

The row is localized (`总结` / `Summary`) with its own icon and description, so
it reads like the first-party slash commands instead of a bare plugin entry.
The user's draft is left untouched, and the request is submitted through the
session's own prompt path. Attachments and inline file references are refused
with a localized message on both paths (typed line and picked claim) instead of
being dropped silently or smuggled in as topic text. A reference is recognised by its
shape — a quoted `@"…"` token, an `@` token that contains a dot or a
backslash, starts with `/`, or ends with `/`, or a `dsh-resource://…` token.
Directory mentions (`@dir/`) and
absolute POSIX paths are therefore refused. The claim API only hands over text,
so the heuristic stays conservative: plain mentions (`@types/node`, `@张三`) and
extension-less POSIX files (`@LICENSE`, `@src/Makefile`) pass through as topic
text. That gap is deliberate — refusing every `@token` would break normal topics.

## Why it is Client-side

A Host `CommandDefinition` carries only `name`, `description` and `input`;
the `/` menu gives a localized label, localized description and icon to the six
first-party commands alone (a hardcoded face table keyed by `definitionId`).
A third-party row can own that presentation only by registering as a Client
trigger source or a `commandUi` contribution. The contribution form accepts bare
invocations only, so `/summary <topic>` needs the trigger-source form. Both are
incompatible with a Host command of the same name, which is why this plugin no
longer registers one.

Consequence: `/summary` exists in Web/Desktop sessions only. CLI and other
non-Web surfaces, which have no Client module, cannot run it.

## Files

| Path | Purpose |
| --- | --- |
| `client.js` | The whole feature: `/` trigger source, menu row, claim, submission. |
| `index.js` | Host half; intentionally empty (`apply()` only). |
| `cordis.patch.yml` | Insert-only row, so the package enters the Web boot graph. |
| `locale/en.json`, `locale/zh.json` | Plugin metadata dictionaries (plugin list copy). |
| `docs/DETAIL.md`, `docs/DETAIL.zh.md` | Detail-page copy (English / Chinese). |
| `icon.svg` | The row icon's bundle artwork. |
| `LICENSE` | MIT license text. |

The menu copy itself lives in `client.js` (`DICTS`) and goes through the Client
locale service, so it follows the app language immediately.

## Requirements

- DSH `^0.4.0-rc.1`

The row icon is a local inline SVG component in `client.js` (the
`list-pen-outline` product glyph), so the plugin imports no
`@deepseek-ai/dsh-*` client module.

## Coupling and failure modes

Everything this bundle depends on is a host contract, and each one fails soft.
The coupling is recorded here because the repository rules require it.

| Dependency | Failure mode | Mitigation |
| --- | --- | --- |
| `inputTriggers.registerSource` (Client service) | Service absent in an older or non-Web build | `apply` returns before registering (`client.js`, `typeof ... !== "function"` guard); no row, no error |
| `sessions.binding(sessionId)` and `session.prompt(...)` | Session gone, binding unavailable, or prompt rejects | Returns a localized `{ kind: "error", text }` outcome that the composer shows as a notice; the draft stays |
| Client locale service | Registration or bind fails | English fallback dictionary; the dictionary disposer is owned by `ctx.effect` so disabling the bundle removes it |
| Claim `attachments` flag | Host stops honouring it | Attachments then pass `[]` to `submit`; the guard simply never fires, and the row still sends the summary |

## Install

```sh
dsh plugin --profile <profile> add dsh-summary-command@2.1.8
```

Or install the release tarball from
<https://github.com/sogeisetsu/dsh-openchamber-plugins/releases> by passing the
downloaded `.tgz` path to the same command. Restart DSH once after installing.

## Uninstall

Disable or remove the bundle in **Settings → Plugins**; the `/summary` row
leaves the menu with it.

## License

MIT — see the repository [LICENSE](../../LICENSE).
