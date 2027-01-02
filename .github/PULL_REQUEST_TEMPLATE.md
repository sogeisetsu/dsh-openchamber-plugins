## Summary

<!-- What changed and why. -->

## Related issue

<!-- e.g. Closes #123, or "None" for a small fix / docs change. -->

## Checks run

- [ ] `node scripts/check-contributing.mjs` (touched `CONTRIBUTING.md`, `README.md`, or `ZH/README-zh.md`)
- [ ] `node scripts/check-skills.mjs` (touched a `SKILL.md`)
- [ ] `node scripts/check-reference-guard.mjs` (always)
- [ ] `node .dsh/skills/zh-doc-sync/scripts/check-sync.mjs` (EN↔ZH pair changed)
- [ ] `node scripts/check-readme-versions.mjs` (version pins or manifests changed)
- [ ] `node scripts/check-plugin-docs.mjs` (plugin docs, locales, or manifests changed)
- [ ] `node --check <file>.js` / bundle checks in `plugins/<bundle>/scripts/` (touched JS or a bundle)

## Live verification

- Installed with (bundle directory or packed tarball):
- `cordis_inspect` result:
- UI interactions or checks not exercised (and why):

## Notes for reviewer

<!-- Anything that needs special attention, or "None". -->
