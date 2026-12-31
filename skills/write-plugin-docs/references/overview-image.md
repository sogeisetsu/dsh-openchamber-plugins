# Overview image

Use one designed 16:9 figure per language at `docs/overview.png` (English) and `docs/overview.zh.png` (Chinese). It sits after the lead paragraph in Detail and at the top of README after the language switch. Both files go in `package.json` `files`.

DSH 0.4.0-rc.2 shows no hero preview for third-party bundles; this image renders inline in the Overview tab. Do not design around the hero slot. For official-only hero guidance, follow the host's current docs instead; this skill is for a DSH plugin's own documentation.

## Composition

- Canvas 16:9; a working size is 1600 x 900. Keep it legible at the width it will actually display.
- Background: one quiet, host-matched or neutral surface. A tested default is flat `#F5F6FC`.
- Left: benefit headline in a serif/display face, two lines maximum, then a short sans-serif subtitle of two or three lines. Use the image's language; do not simply repeat the plugin title.
- Right: one to three real UI captures framed as soft cards with rounded corners and a subtle border/shadow. Cards may overlap slightly. They must demonstrate the feature, not decorate.
- The headline states the user benefit, the subtitle says where it applies and what distinguishes it, and the image itself shows the real feature. Keep the claim within the docs: "no repeated escalation" not "never escalates".
- No fabricated UI, fake button states, or invented sample data presented as a product screen.
- Leave generous space on all edges. One idea per image.

Example default values, to adapt rather than copy blindly: flat `#F5F6FC` background, `#1F2433` headline, a 2-line 64–72 px serif headline, 24–26 px sans subtitle, 12–18 px card corner radius, soft shadow, ~10% margin.

## Capture and cleaning

- Use the current build and current UI, at native resolution. Capture the feature in the state the docs describe (closed/open, on/off, before/after as relevant).
- Crop to the relevant surfaces. Keep the header that locates the control (toolbar, button, dialog) and the content that shows its value. Drop unrelated chat, session lists, desktop chrome, and irrelevant sidebars.
- Before export, redact credentials, tokens, local paths, usernames, emails, private URLs, customer data, and unrelated conversation text.
- If a screenshot has its own card, crop inside it instead of nesting it in another frame.

## Language versions

- Separate images are required when the image contains words. Translate the headline, subtitle, state labels, and alt text. Keep product names, commands, code, and UI labels in the language of that version.
- Keep the same composition, facts, and crop level. Do not make one language's image smaller or lower quality.
- A text-free diagram may be shared between languages. Keep `docs/overview.png` / `docs/overview.zh.png` naming (or the repository's equivalent) and declare both files.

## Non-visual plugins

For a CLI or tool with no useful UI, use a clean flow or capability diagram rather than an empty frame or a fake shell:

- Show only the verified inputs, execution environment, output, and outcome.
- Label one primary path; keep supporting features visually separate from the flow.
- Use real branch names, commands, or environment terms where they make the diagram concrete and remain accurate.
- Do not turn exceptions into absolutes. An arrow from a sandbox to a result must reflect an actual consequence.

## Checks

- Does it read at display width? Are the headline, labels, and card text legible? Are there clipping, awkward line breaks, or typos?
- Does it still match the current UI and the exact controls your docs name? Does it still support the current claims and boundaries?
- Does it avoid leaking personal data in text, images, path bars, or editor chrome?
- Are both language variants present in `files` and referenced with localized alt text from the right language document?
- Is any old or unreferenced screenshot removed and are old references gone?
- Light/dark: the image is static. Use a background and contrast that read in the target theme; avoid white-on-white or dark-on-dark edge cases. Check the rendered page where possible.
- Images that fail to load can be a missing file or a packaging omission. Check the relative path, then the package `files` inclusion.
