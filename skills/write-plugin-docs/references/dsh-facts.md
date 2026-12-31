# DSH facts — 0.4.0-rc.2

Checked against the installed DSH 0.4.0-rc.2 sources: `dsh-plugin-detail`, `dsh-client-ui-plugin-manager`, and the installed authoring docs. Re-check after a DSH upgrade; these are signals, not a permanent contract. Only the DSH behavior here is a platform fact; the file paths and en/zh layout in `SKILL.md` are skill defaults.

## Metadata

- `meta.title` and `meta.description` come from exported locale JSON (`locale/<language>.json`). If missing, the plugin page falls back to the package's accessible `package.json` `name` and `description`; a subpath plugin never reads that manifest.
- The description is displayed as plain text in the Plugins list, the detail header, and install previews. Keep it free of links, images, HTML, and Markdown.
- Write English titles and UI labels in sentence case (for example `Git worktrees`).

## Detail document and Overview

- Document order: for each language in the resolution chain, read `locale/<language>.json` (or a region variant such as `locale/zh-CN.json` if present). If that locale declares `meta.detail`, use that file; otherwise continue to the next language. If no language declares `meta.detail`, use the package `README.md` (case variants included).
- Language chain: the lower-cased language, each shorter prefix, then `en` (for example `zh-Hans-CN` → `zh-hans-cn`, `zh-hans`, `zh`, `en`).
- If a locale declares `meta.detail` but the file is missing, malformed, or over the limit, the page shows an error with Retry; it does not fall back to README. Keep every declared file present. The detail size cap defaults to 1 MiB.
- `README.zh.md` is never read by DSH. Chinese plugin-page readers get the Chinese Detail document declared in `locale/zh.json`.
- Overview renders Markdown and local images. Raw HTML is omitted. Relative Markdown links render as plain text. Relative images resolve beside the document; supported types include PNG, JPEG, GIF, WebP, AVIF, and SVG.
- The right-side 16:9 hero preview is gated to official bundles and built-in connectors. A third-party bundle cannot use it through `meta.detail`, a single-image document, or any manifest field. A single-image Detail does not unlock the hero; the image still renders inline in the Overview tab.
- The Plugins page sources inspected here do not render a separate license field; keep a plain license line in Detail.

## Package and registry

- Include `locale` (or all locale JSON), `docs` (or the declared detail files), both READMEs, and every referenced image in `package.json` `files`; otherwise the installed/published package lacks them.
- `homepage` is not derived from `repository`. Without `homepage`, npm showed the repository root URL with `#readme`. Set `homepage` explicitly to the plugin's README.
- On npm, relative images in a published README were rewritten to `raw.githubusercontent.com/...`; homepage and image behavior should still be checked on the published page. This was observed on 2026-12-31.
- The official DSH authoring skill's template for bundles delivered with that skill favors an optional single-image detail and feature copy in the description. That is a template convention, not a restriction on general DSH plugins; the three-layer rules here are also a house choice. Use the three-layer defaults unless the repository says otherwise.

## When the host changes

Re-run these checks against the installed version:

1. Read the installed `dsh-plugin-detail` and `dsh-client-ui-plugin-manager` READMEs and source for the document order, fallback, size limits, HTML/link/image handling, and hero gating.
2. Check locale fallback and whether any new metadata field appears on the plugin page.
3. Check registry behavior for relative README images and the homepage field.
4. Update this file and the DSH-version heading here, plus any repository notes that repeat these facts.

The current behavior applies to DSH 0.4.0-rc.2. Do not apply it to another host without verifying that host's own rules.
