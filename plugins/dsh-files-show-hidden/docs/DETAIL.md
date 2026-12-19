# Files hidden-files toggle

Adds an eye button to the right Sidebar's files page header that shows or hides
dotfiles and dot-directories in the workspace tree.

## Why

The file browser can already show hidden entries — expand its search bar and
press the eye inside it. That choice is saved per workspace root, but the files
page starts with the search bar collapsed, so the control is easy to miss.

## Usage

- Open a session, open the files page in the right Sidebar, and press the eye
  button after the search toggle. It drives the browser's own eye for you and
  restores the search bar to its previous state (collapsed stays collapsed).
- The choice persists per workspace root across reloads, because it is the file
  browser's own saved preference. The button reflects the current state
  (`aria-pressed`) and follows changes made with the browser's own eye.
- The plugin never writes the preference; the file browser stays its single
  owner. If the DSH build does not expose the controls, the button shows a
  localized "unsupported" tooltip and leaves the page untouched.

## Requirements and notes

- DSH `>= 0.3.0-rc.1` with the shipped file browser enabled. Client-only; the
  Host half is an empty `apply()`.
- Verified live on DSH `0.2.2-rc.5` (dotfiles show and hide, search bar stays
  collapsed); also user-confirmed working on the `0.3.0-rc.1` line.
- The coupling to the browser's DOM hooks (`data-files-page`,
  `data-files-search-toggle`, `data-files-show-hidden`) is intentional but not
  a public API; a DSH upgrade that renames them makes the button take its
  unsupported path.

## License

MIT License — see the repository [LICENSE](../../../LICENSE).
