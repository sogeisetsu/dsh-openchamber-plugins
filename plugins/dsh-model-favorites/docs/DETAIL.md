# OpenChamber-style Model Picker

An OpenChamber-style replacement for the DSH composer's model selector. Click
the model button under the input box to open a searchable picker with a
**★ Favorites** section on top, followed by **Recent** and the provider groups.
Every model row has a star: starred models get a top shortcut while staying in
their provider group, so their normal list position never disappears.

![Model picker with the Favorites shortcut and the hover details card](assets/model-picker.png)

## Features

- Literal tokenized search across model name, id and provider: ordinary words
  must match contiguous text, while consonant-only abbreviations may abbreviate
  one word (`dpsk` finds `DeepSeek`). Search appears when the catalog has more
  than eight models and expands collapsed sections automatically.
- Collapsible section captions (Favorites included) remember their state, the
  current-model check mark stays visible, and inline context badges (`1M`,
  `200K`) appear only when the Host discloses a context window.
- Drag handles reorder favorites and provider groups when the search is empty;
  `Alt+↑/↓` does the same from the keyboard.
- Hover a row, highlight it with the keyboard, or long-press/right-click on
  touch to open a details card with the provider, disclosed capabilities
  (reasoning today), maximum context window and input-kind icons (text, image,
  audio, video, PDF). Input icons show their own small label tooltips.
- The trigger follows the composer's width: provider first, then thinking
  level, then model name, ending as a model-catalog icon button whose tooltip
  and accessible name still carry the full selection. Narrowing never brings
  hidden text back.
- The menu uses DSH's own material, 34px rows, sticky tinted group labels with
  light separating rules, eased wheel scrolling that detents at group tops,
  and short fade/scale transitions disabled under `prefers-reduced-motion`.
- The selected, hovered or keyboard-highlighted row has a thinking chip that
  opens that model's thinking levels; the last explicit level is remembered
  per model and restored on later selection. A **Remember thinking levels**
  switch in Session preferences turns this memory on or off (on by default).
- Menu rows show the catalog's optional `model.badge` after the model name
  using the shipped locale resolution and Tag tones, while the composer
  trigger stays compact. Other plugins' child-seat contributions, including
  the Agent Teams row and its settings pane, keep working.
- Keyboard navigation (↑/↓, Home/End, Enter, Esc), search-miss and load-failure
  states with **Clear search** / **Retry**, cross-tab storage sync, and a
  font stack that defaults to Source Han Sans only while DSH's text font is
  untouched.

## Usage

- Click the model button under the input box, then click a row (or press Enter)
  to switch models. Click a star to favorite or unfavorite without switching
  models; clicking the row itself selects it.
- Open **Settings → Session preferences → Remember thinking levels** to turn
  per-model thinking-level memory on or off. The footer **Thinking** row
  remains the current-model shortcut.

## Limits and notes

- This plugin replaces DSH's built-in model selector while enabled; disable it
  to get the stock selector back. If it fails to render, the composer keeps a
  readable model label instead of a menu.
- Favorites, Recent, provider order, thinking memory and collapsed sections are
  stored in this browser profile's `localStorage`, scoped to the Web GUI origin;
  a different port or profile starts empty. No keys, URLs or credentials are
  stored.
- A favorite whose model leaves the provider catalog is kept but hidden until
  the model returns. Recent keeps at most eight selections and does not repeat
  favorites; the initial model is not recorded.
- The details card appears only when the provider discloses context window or
  input kinds through DSH's model registry; nothing is invented. Tool calling
  is omitted because DSH's resolved model info does not expose it, and
  provider logos are not bundled.
- Replacing the single model seat means every child seat declared by the
  shipped selector must be declared here too, so other plugins' contributions
  keep their home. If child-seat ownership conflicts with another occupant,
  this plugin skips registration rather than registering a broken shadow.

## License

MIT
