# Publishing the bundles to npm

How the twelve bundles under `plugins/` reach npm, what the automation
assumes, and what was verified on 2026-12-14. The short version: each
bundle is an independent npm package at its own `package.json` version;
publishing a GitHub Release runs a workflow that publishes whichever
bundles are not on npm yet at their recorded version, using OIDC
trusted publishing (no stored token).

## Mechanism

- **One bundle, one package.** The package `name` in each
  `plugins/<dir>/package.json` is both the npm name and the DSH bundle
  identity, so names are not changed casually. Eleven bundles publish
  unscoped (`dsh-ai-rename`, …). `@sogeisetsu/dsh-mermaid` is the one
  exception: the unscoped `dsh-mermaid` name is already published on
  npm by another author (probed 2026-12-14, version 0.5.3 in a foreign
  repository), so this bundle renamed to the scoped name and bumped to
  1.0.2. The directory and the cordis patch row id stay `dsh-mermaid`;
  the Client factory id had to follow the package name, which for this
  bundle means editing `build.mjs` and rebuilding `client.js`.
- **Versions are per-bundle and untouched by whole-repo releases.** A
  repository release (`v0.7.x`) changes no bundle version by itself.
  The publish step is therefore selective: `scripts/npm-publish.mjs`
  probes `npm view <name>@<version>` and publishes only what is missing.
  This is forced by npm's rules, not a preference — the same
  name+version can never be published twice, even after an unpublish.
  A re-run after a partial failure resumes exactly where it stopped.
- **Trigger.** `.github/workflows/publish-npm.yml` runs on
  `release: [published]` (plus manual `workflow_dispatch`). It checks
  out the release tag, upgrades npm, and runs the script above.
- **Auth is a repository secret.** The workflow reads
  `NODE_AUTH_TOKEN` from the `NPM_TOKEN` secret, and the
  `id-token: write` permission additionally mints provenance
  attestations for public packages published from this public
  repository. The token must bypass 2FA (an automation token, or a
  granular token with 2FA bypass): a plain publish token fails every
  publish with `EOTP`, because CI cannot answer an authenticator
  prompt. Rotating the token means replacing the one secret; nothing
  else changes. (OIDC trusted publishing would avoid the stored
  token, at the price of a manual trusted-publisher entry per package
  on npmjs.com.)
- **First-publish shape.** Scoped packages default to restricted
  access on npm, so the scoped bundle declares
  `publishConfig.access: public` (and the script passes
  `--access public` regardless). Unscoped packages publish public by
  default.
- **Manifest prerequisites (already applied).** `private: true`
  removed (npm refuses to publish private packages), a `LICENSE` in
  every bundle directory and in `files`, a `repository` field pointing
  at this repo with the bundle's `directory`, and a README in the
  renamed bundle (the only one that lacked one). The `files`
  whitelists were already correct for tarball releases; `npm pack
  --dry-run` is the check that a new file actually ships.
- **Install side.** `dsh plugin add` is a `pnpm add` in the profile
  directory, so it takes registry specs directly:
  `dsh plugin --profile <profile> add <name>@<version>` installs the
  published bundle exactly like a tarball install installs from a
  file. `scripts/release-install-commands.mjs` generates those lines
  from the manifests for the release notes; the GitHub tarball assets
  remain as the offline fallback channel, publishing the same pack
  contents.
- **Skills are not packages.** The user-level skills under `skills/`
  install by copying a directory, not through the plugin system, so
  they stay out of npm (the obvious `dsh-skills` name is taken too).

## Failure modes worth knowing

- A missing, expired, or non-automation token fails every publish
  (auth error or `EOTP`) while the existence checks still pass; the
  job exits non-zero and a re-run after fixing the secret finishes
  the rest. Nothing is half-published at the same version twice.
  Locally, `NODE_AUTH_TOKEN` alone does nothing — npm only reads it
  through an `//registry.npmjs.org/:_authToken=${NODE_AUTH_TOKEN}`
  entry (setup-node writes one in Actions; a hand run needs the same
  placeholder line in the bundle's `.npmrc`).
- Publishing is skipped, never forced, when the version exists — so
  a wrong tarball under a released version cannot be repaired in
  place; bump the bundle patch version instead. The
  `dsh-<bundle>-v<version>` tag marks where each version came from.
- The action runs after the release goes live, so for a few minutes
  the install commands in the notes can 404. That is the accepted
  trade-off for triggering on the release rather than on the tag.

## Verified state (2026-12-14, before any publish)

- Registry probes: the eleven unscoped names and
  `@sogeisetsu/dsh-mermaid` returned 404 (free); `dsh-mermaid` and
  `dsh-skills` are taken by other authors.
- `scripts/npm-publish.mjs --dry-run` reported all twelve bundles as
  "would publish" against the live registry, and `npm pack --dry-run`
  on the renamed bundle showed the scoped name with LICENSE and
  README inside. A first real publish attempt with a non-automation
  token reached the registry and failed with `EOTP` (2FA required),
  which is what decided the token must bypass 2FA. No package has
  been published yet; the remaining manual prerequisite is replacing
  the `NPM_TOKEN` secret with a 2FA-bypassing token.
