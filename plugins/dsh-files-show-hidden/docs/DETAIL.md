# Files hidden-files and collapse-all controls

Adds a Hidden files eye button to the right Sidebar's files page header that shows or hides dotfiles and dot-directories in the workspace tree, and a **Collapse all folders** button to the files page header and the file tree beside file previews.

![The files page with hidden files off: no dotfiles are listed](hidden-off.png)

![The files page with hidden files on: dotfiles and dot-directories appear](hidden-on.png)

## Features

- The file browser can already show hidden entries — expand its search bar and press the eye inside it. That choice is saved per workspace root, but the files page starts with the search bar collapsed, so the control is easy to miss. This plugin puts the switch in the page header.
- The plugin never writes the preference; it drives the file browser's own magnifier and eye controls, so the file browser stays the single owner of both the setting and its persistence.
- Press the eye button after the search toggle: it restores the search bar to its previous state (a collapsed bar stays collapsed), reflects `aria-pressed`, and follows changes made with the browser's own eye.
- The choice persists per workspace root across reloads, because it is the file browser's own saved preference.
- **Collapse all folders** closes every expanded directory. It sits in the files page header after the eye toggle and inside the search bar of the navigator beside a preview. Like OpenChamber's single `collapse-all` file-tree action, it only collapses; there is no expand-all action, and with nothing expanded it does nothing.
- If the DSH build does not expose the controls, the eye button shows a localized "unsupported" tooltip and leaves the page untouched.

## Usage

- Open a session, open the files page in the right Sidebar, and press the eye button after the search toggle.
- Press **Collapse all folders** in the files page header or in the search bar of the tree beside a file preview.

## Limits and notes

- Requires the shipped file browser and a Client half; the Host side is inert.
- The eye toggle only extends the files page header; beside a file preview the search bar is always shown, so the browser's own eye is already reachable there.
- While a search query shows a result tree, collapse-all closes the folders of that visible result tree; the underlying file tree's expansion is unchanged until the query is cleared.
- Coupling to the file browser's DOM hooks and storage key is intentional but not a public API; a DSH upgrade that renames them makes the eye take its unsupported path and leaves collapse-all inert.

## License

MIT
