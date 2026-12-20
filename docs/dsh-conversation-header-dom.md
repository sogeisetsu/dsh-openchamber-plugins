# The conversation header's session title, and why its class names are hashed

Answers: where the "this conversation" title above the chat lives, why a
`[data-phase]`-scoped rule never reaches it, and how a plugin can style it
without pinning a build hash.

## What the DOM looks like

The panel that holds a conversation is rendered by
`@deepseek-ai/dsh-client-ui-conversation`. Its header is a grid:

```
.<hash>_header          the whole header (76px tall, hairline bottom border)
  .<hash>_headerLeading   leading controls (grid area 1/1)
  .<hash>_titleRow        title row (grid column 2, min-height 30px)
    .<hash>_titleCluster  flex row: the title plus its fade mask
      .<hash>_crumbs      breadcrumb container
        .<hash>_crumbSeg  one segment (workspace name, session title)
        .<hash>_crumbSep  the separator glyph
  .<hash>_headerUtilities / .<hash>_headerCorner / .<hash>_headerActions
  .<hash>_tabs
    .<hash>_viewTabs      the "对话 / 轨迹 / 统计 / …" strip
      .<hash>_tab         one tab
      .<hash>_tabLabel    the tab's text
```

The conversation's own message column is a separate subtree carrying
`[data-phase]`; the header sits **outside** it.

## The mechanism

The package ships its styles as CSS modules, so every class is emitted as
`<buildHash>_<localName>` (for example `an3WzG_titleCluster`). The build hash
changes on every DSH build, the local name does not.

## Consequences for plugins

- A rule scoped to `[data-phase]` does **not** reach the header: the phase
  attribute belongs to the message column only. Style the header from a
  document-scoped selector instead.
- Do not write the hash. Match the local name as a substring:
  `[class*="_titleCluster"]`. It survives a DSH upgrade; a hard-coded
  `.<hash>_titleCluster` silently stops applying.
- The header inherits `--dsw-font-family` (the host's text font); the current
  crumb alone sets `font-weight: 500` (`.crumbCurrent`). A plugin that wants the
  title in another family must set `font-family` on a container (`_titleCluster`
  covers the crumbs by inheritance). A weight override must target the current
  crumb itself, not only the cluster, or the host's own 500 wins on the child.
  Re-check both rules after a DSH upgrade, because a renamed local class is the
  one thing this match cannot survive.
- Prefer the narrowest container: `_titleCluster` holds the title only, while
  `_header` also holds the action buttons and the tab strip.

## Evidence

Verified against the installed DSH 0.2.2-rc.5 (Electron 44.7.0) by reading
`dsh/node_modules/@deepseek-ai/dsh-client-ui-conversation/lib/client.js` inside
`app.asar`: the CSS-module map lists `header`, `titleRow`, `titleCluster`,
`crumbs`, `crumbSeg`, `crumbSep`, `tabs`, `viewTabs`, `tab`, `tabLabel` under one
hash prefix, and the matching rules set colour, size and weight but never
`font-family`.
