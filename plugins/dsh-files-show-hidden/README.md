# dsh-files-show-hidden

[![DSH compatible | 0.4.x (>=0.4.0-rc.1)](https://img.shields.io/badge/DSH_compatible-0.4.x_%28%3E%3D0.4.0--rc.1%29-4D6BFE?style=flat-square&logo=deepseek&logoColor=white)](https://github.com/deepseek-ai/deepseek-harness)

English | [中文](README.zh.md)

![Overview: hidden files off and on in the file tree](docs/overview.png)

Adds a Hidden files eye toggle to the right Sidebar's files page header that shows or hides dotfiles and dot-directories, plus a Collapse all folders button in the files page header and the file tree beside previews. Both drive the shipped file browser's own controls instead of storing a second preference; the eye toggle takes an unsupported path when a DSH build does not expose its DOM hooks.

## Contents

- [Requirements and compatibility](#requirements-and-compatibility)
- [Install](#install)
- [Usage](#usage)
- [Limits and data safety](#limits-and-data-safety)
- [How it works](#how-it-works)
- [Development checks](#development-checks)
- [Uninstall](#uninstall)
- [License](#license)

## Requirements and compatibility

- DSH `^0.4.0-rc.1` with the shipped file browser (`@deepseek-ai/dsh-client-ui-sidebar-files`) enabled.
- Verified live on DSH `0.2.2-rc.5`: the eye toggle shows and hides dotfiles and dot-directories, and the search bar stays collapsed. The three DOM hooks it drives (`data-files-page`, `data-files-search-toggle`, `data-files-show-hidden`) were also read in the rc.5 build; the eye control signals state with `aria-pressed`, the search toggle with `aria-expanded`. The toggle has since been confirmed working on the 0.3.0-rc.1 line (user-tested, 2026-12-14); on a build where the hooks were renamed the button takes its unsupported path and messages are unaffected.
- The collapse-all button was implemented against the shipped file browser of DSH `0.3.0-rc.4`. It uses `data-files-navigator`, `data-files-entry`, `data-files-search`, and the directory row button's `aria-expanded` state. User-confirmed live on DSH `0.3.0-rc.4` (2026-12-20): the button appears in the file tree beside a file preview and collapses all folders.
- The plugin is Client-only; its Host half is an empty `apply()`. It registers two entries in the Session-scoped slot `sidebar.right.tab.files.actions` (the eye at order `-10`, the collapse-all button at order `-5`), plus one entry in the root `shell.overlay` slot that portals the collapse-all button into preview navigators.

## Install

```sh
dsh plugin --profile <profile> add dsh-files-show-hidden@0.2.4
```

Or download the release tarball from <https://github.com/sogeisetsu/dsh-openchamber-plugins/releases> and pass the downloaded `.tgz` path to the same command. Restart DSH once after installing.

## Usage

1. Open a Session whose workspace you want to browse.
2. Open the files page in the right Sidebar (`workspace.files`).
3. Press the eye button after the search toggle. The button drives the browser's own eye for you and restores the search bar to the state it was in before the press: a collapsed bar stays collapsed, and an open bar stays open.
4. The choice persists per workspace root across reloads, because it is the file browser's own saved preference.
5. Press **Collapse all folders** to close every expanded directory. On the files page it sits in the header after the eye toggle; beside a file preview it sits inside the tree's search bar after the hidden-files eye. It presses the last expanded row in document order first. With nothing expanded it does nothing, as in OpenChamber.

The eye button shows the eye glyph while hidden entries are shown ("Show hidden files" / "Hide hidden files", Chinese: "显示隐藏文件" / "不再显示隐藏文件"), reflects `aria-pressed`, and follows changes made with the browser's own eye. The collapse-all button uses a pair of inward-pointing arrows drawn in the same 16px, 1.5px-stroke `currentColor` outline style as the eye glyph and the other plugin component icons in this repository.

## Limits and data safety

The plugin never writes the hidden-files preference; the file browser stays its single owner, and no plugin-specific preference needs cleanup on uninstall.

- The eye toggle only extends the files page header. Beside a file preview the search bar is always shown, so the browser's own eye is already reachable there.
- The collapse-all action collapses every expanded folder, matching OpenChamber; there is no expand-all action. With nothing expanded it is a no-op.
- While a search query shows a result tree, collapse-all closes the folders of that visible result tree; the underlying file tree's expansion is separate and is unchanged until the query is cleared.
- A folder that a reader collapsed manually while the browser retained expanded descendants in its saved state is not reachable from the DOM while closed; reopening it restores those descendants, and pressing collapse-all again clears them.
- The coupling to `data-files-search-toggle`, `data-files-show-hidden`, `data-files-search`, `data-files-navigator`, `data-files-entry`, `aria-expanded`, and the storage key `dsh.sidebar-files.workspace-search.v1` is intentional but not a public API: a DSH upgrade that renames them makes the eye take its unsupported path and leaves collapse-all inert.
- The preview navigator button needs `react-dom`'s `createPortal`. Without it, only the files page header button appears and one warning is logged.
- The pressed state can lag if another browser window changes the same preference; this mirrors the file browser's own multi-window limitation.
- The browser mounts its eye only while the search bar is open. When the bar starts collapsed, the button opens it for the click and restores it in the same task, forcing React to commit with `flushSync`, so no frame shows the open bar. If a build does not expose `flushSync`, the fallback may show a brief flash.

## How it works

The file browser can already show hidden entries: expand its search bar with the header's magnifier and press the eye inside it ("Show hidden entries"). That choice is saved per workspace root and also drives the workspace search. The files page starts with the search bar collapsed, so the control is easy to miss. This plugin puts the switch where readers look for it, in the page header, and keeps the file browser as the single owner of the preference: the button invokes the browser's own magnifier and eye controls instead of reimplementing the tree or storing a second setting.

OpenChamber's file tree has one folder-wide toolbar action: `collapse-all`, with the `collapse-vertical` glyph and the label "Collapse all folders". It clears the root's expanded-path list, closing every open folder; it has no separate expand-all action. This plugin ports that single action and closes every folder below the workspace root (DSH keeps the root level open and gives the root no row), instead of inventing an expand mode.

- It looks up the page that owns the button (`[data-files-page]`), so two docked panes never drive each other.
- It expands the search bar through `[data-files-search-toggle]` only to reach `[data-files-show-hidden]`, clicks the eye, and collapses the bar again when it was the one that opened it.
- It reads the pressed state from that control and, on first render, from the documented preference in browser storage (`dsh.sidebar-files.workspace-search.v1`). It **never writes** that value; the file browser keeps ownership of both the setting and its persistence.
- If the DSH build does not expose those controls, the button shows a localized "unsupported" tooltip, logs one warning, and leaves the page untouched.
- Collapse-all works in the scope that owns the pressed button: the files page (`[data-files-page]`) or the preview's navigator (`[data-files-navigator]`). It collects `[data-files-entry="directory"] > div > button[aria-expanded="true"]`, presses the last expanded row in document order, waits for the React commit, and repeats until none remain. Rows render in pre-order, so that last row cannot be an ancestor of another expanded row; pressing it first clears the stored expansion of later rows before their ancestor's row unmounts (otherwise reopening the ancestor would restore them expanded, as DSH does for a manual ancestor collapse).
- Beside previews, the `shell.overlay` component watches the document for `[data-files-navigator]` outside `[data-files-page]`, inserts a flex-item host into that navigator's search field after `[data-files-show-hidden]`, and portals the button into it. The host and observer are removed on unload. The files page is skipped there because its header action already covers it, so each tree view shows one button.

## Development checks

Zero-dependency, run from the repository root:

```sh
node --check plugins/dsh-files-show-hidden/client.js
node --check plugins/dsh-files-show-hidden/index.js
```

## Uninstall

Disable or remove the bundle in **Settings → Plugins**. The entry disappears and the files page returns to its unmodified state; no preference is written by the plugin, so nothing needs cleanup.

## License

MIT — see the repository [LICENSE](../../LICENSE).
