# Publishing the bundles to npm

How the twelve bundles under `plugins/` reach npm, what the automation
assumes, and what was verified by 2026-12-28. The short version: each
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
- **Auth is OIDC trusted publishing (no stored npm token).** The
  workflow holds only `id-token: write`; `npm publish` exchanges the
  GitHub Actions OIDC token for a short-lived npm credential, and the
  same permission lets npm attach provenance attestations to the public
  packages. Each package needs a one-time trusted-publisher entry on
  npmjs.com: provider GitHub Actions, Organization or user `sogeisetsu`,
  Repository `dsh-openchamber-plugins`, Workflow filename
  `publish-npm.yml`, Environment name empty, and the direct `npm publish`
  action allowed. The first successful publish validates the entry; it
  must happen within two days of creating the entry, or the entry
  expires and has to be deleted and recreated. Entries can also be
  managed with the npm CLI (`npm trust list`, `npm trust revoke`,
  `npm trust github ... --allow-publish`, npm >= 11.15); that CLI path
  also requires an interactive account 2FA challenge. The earlier
  bootstrap used a 2FA-bypassing `NPM_TOKEN` secret; that path is
  obsolete and the secret has been deleted now that OIDC is verified.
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

## Verifying a publish

Read-only status checks never need a browser or BSK; browser automation
is only for changing npmjs.com settings, which require an interactive
2FA challenge.

1. Read the run, not just its colour:
   `gh run view <run-id> -R sogeisetsu/dsh-openchamber-plugins --log`
   (or the Actions page) ends with a summary that marks every bundle
   `published`, `skip (already on npm)`, or `FAILED`. A green run may
   contain only skips, and a failed run may still have published most
   bundles; the publish log line `+ <name>@<version>` and the script's
   final summary are the success signal. A missing trusted-publisher
   entry shows up as an `E404` on that bundle's `npm publish`; add the
   entry and re-run, and the already-published bundles are skipped.
2. Wait for registry propagation. A freshly published version can
   still return 404 from the packument (`GET /<name>`) and from
   `npm view <name>@<version>` for a few minutes. Query the version
   document and the dist-tags endpoint directly (escape `/` in a
   scoped name as `%2f`, and append a cache-busting query parameter):
   - `https://registry.npmjs.org/<name>/<version>?cb=<timestamp>`
   - `https://registry.npmjs.org/-/package/<name>/dist-tags`
   A `200` from the first and `"latest": "<version>"` from the second
   confirm the publish. During the 2026-12-27/28 rollout some packages
   took several minutes to appear while their Actions log already
   showed success; a 404 inside that window is not a failed publish.
3. Inspect the published metadata: the version document should report
   `_npmUser.name: "GitHub Actions"` and a `dist.attestations`
   provenance entry (`https://slsa.dev/provenance/v1` for the bundles
   published here).

## Failure modes worth knowing

- A missing, expired, or mismatched trusted-publisher entry fails that
  package's publish with an auth error while the existence checks still
  pass; the job exits non-zero after attempting every bundle, and a
  re-run after fixing the entry publishes the rest. Nothing is
  half-published at the same version twice. A trusted-publisher entry
  that never had a successful publish expires two days after it was
  created; delete and recreate it, then publish within the two days.
  Locally, `npm publish` and the trust commands need an interactive
  `npm login` (web login, account 2FA); in Actions the OIDC token is
  the only credential and no `.npmrc` token is needed.
- Publishing is skipped, never forced, when the version exists — so
  a wrong tarball under a released version cannot be repaired in
  place; bump the bundle patch version instead. The
  `dsh-<bundle>-v<version>` tag marks where each version came from.
- The action runs after the release goes live, so for a few minutes
  the install commands in the notes can 404. That is the accepted
  trade-off for triggering on the release rather than on the tag.

## Adding a new package

Trusted publishing is configured per package and only after the package
exists, so a new bundle needs a one-time onboarding before the release
workflow can publish it. The workflow picks it up automatically
afterwards, like the other bundles.

1. Create the package. Since 2026-10-02 `npm stage publish` can create
   a new package (public scoped/unscoped or private scoped) using a
   local session or a granular access token, including a stage-only
   token; the first version is staged behind a public `0.0.0-stage`
   placeholder and becomes installable only after a maintainer approves
   it with 2FA on npmjs.com or with `npm stage approve`. A one-off
   `npm publish` with a bypass-2FA granular token also works until the
   targeted 2027-02-28 cutoff, when those tokens lose direct publishing
   and expire.
2. Add the trusted publisher for the new package on npmjs.com
   (GitHub Actions, `sogeisetsu`, `dsh-openchamber-plugins`,
   `publish-npm.yml`, direct `npm publish` allowed, environment empty),
   or with `npm trust github <pkg> --file publish-npm.yml --repo
   sogeisetsu/dsh-openchamber-plugins --allow-publish` (npm >= 11.15,
   interactive 2FA). The bundle's `package.json` must keep a
   `repository` field matching this GitHub repository; npm checks it
   when publishing from GitHub Actions. Validate the entry with a
   successful publish through it within two days, or it expires.
3. From then on `release: [published]` publishes every missing
   `name@version` and skips the rest. Trusted-publisher entries are not
   shared across packages: an existing package's entry does not cover a
   new one, and npm has no account-level trusted CI connection yet (it
   is listed as a 2027 roadmap exploration). Budget one interactive 2FA
   session per new package.

Sources: [trusted publishing](https://docs.npmjs.com/trusted-publishers),
[staged publishing](https://docs.npmjs.com/staged-publishing),
[creating new packages with npm stage publish (2026-10-02)](https://blog.github.com/changelog/2026-10-02-npm-staged-publishing-now-supports-creating-new-packages/),
[ending bypass-2FA direct publishing (2026-12-14)](https://blog.github.com/changelog/2026-12-14-npm-ending-bypass-2fa-direct-publishing-feb-28-2027-whats-next-ga/),
[npm roadmap discussion](https://github.com/orgs/community/discussions/215216).

## Verified state (2026-12-28)

- Registry probes (2026-12-14): the eleven unscoped names and
  `@sogeisetsu/dsh-mermaid` returned 404 (free); `dsh-mermaid` and
  `dsh-skills` are taken by other authors.
- Bootstrap publish (2026-12-13/14): `scripts/npm-publish.mjs --dry-run`
  reported all twelve bundles as "would publish" against the live
  registry, and `npm pack --dry-run` on the renamed bundle showed the
  scoped name with LICENSE and README inside. A plain token failed with
  `EOTP`, so a 2FA-bypassing `NPM_TOKEN` then published the first
  version of every package (each package now lists `0.0.0-stage` from
  the name-claim step plus that published version). Both bootstrap
  tokens appeared in conversation and are treated as compromised: the
  `github-actions-publish` token (id `6fda25`) is still active and must
  be revoked on npmjs.com (`npm token revoke` also needs an interactive
  2FA challenge). The `NPM_TOKEN` GitHub secret has been deleted.
- Trusted publishers (2026-12-27/28): each package needs a GitHub
  Actions entry for `sogeisetsu/dsh-openchamber-plugins` and
  `publish-npm.yml`, with direct `npm publish` allowed and no
  environment; saving one requires an interactive security-key 2FA
  challenge. All twelve entries are now present and validated by their
  first OIDC publish. `publish-npm.yml` on `main` has no stored npm
  token; authentication is `id-token: write` OIDC only.
- Verification publish (2026-12-27, run `52180752401`):
  `gh workflow run publish-npm.yml` on `main` published nine bundles at
  their current versions through OIDC, with provenance (`_npmUser` is
  `GitHub Actions`): `dsh-ai-rename@0.2.14`,
  `dsh-collapse-long-user-messages@0.1.20`,
  `dsh-composer-draft-refine@0.5.4`, `dsh-files-show-hidden@0.2.1`,
  `dsh-git-operations@2.9.7`, `dsh-large-text-paste@0.4.14`,
  `dsh-markdown-table-to-clipboard@0.6.1`,
  `@sogeisetsu/dsh-mermaid@1.1.3`, `dsh-model-favorites@2.4.20`. The
  remaining three failed with E404 because they had no trusted
  publisher at that point.
- Completion publish (2026-12-28, run `52290089193`): after the last
  three trusted-publisher entries were added, a second
  `gh workflow run publish-npm.yml` skipped the nine already on npm and
  published `dsh-selection-tools@0.5.51`, `dsh-style-switcher@1.19.7`,
  and `dsh-summary-command@2.1.9` through OIDC with provenance. All
  twelve packages now serve their current versions as `latest`, and
  every published version reports `_npmUser: GitHub Actions` with a
  SLSA provenance attestation. The README install commands were synced
  to those versions in the same change.
- Release publish (2026-12-28, run `52331596105`): the `v0.8.0`
  GitHub Release's workflow published `dsh-git-operations@2.10.0` and
  skipped the eleven versions already on npm, again through OIDC with
  provenance.
- Release publish (2026-12-29, run `52554961099`): the `v0.8.1`
  GitHub Release's workflow published all twelve new patch versions through
  OIDC with provenance: `dsh-ai-rename@0.2.15`,
  `dsh-collapse-long-user-messages@0.1.21`,
  `dsh-composer-draft-refine@0.5.5`, `dsh-files-show-hidden@0.2.2`,
  `dsh-git-operations@2.10.1`, `dsh-large-text-paste@0.4.15`,
  `dsh-markdown-table-to-clipboard@0.6.2`,
  `@sogeisetsu/dsh-mermaid@1.1.4`, `dsh-model-favorites@2.4.21`,
  `dsh-selection-tools@0.5.52`, `dsh-style-switcher@1.19.8`, and
  `dsh-summary-command@2.1.10`. The README install commands were already
  synced to those versions in the release commit; every package reports a
  `dist.attestations` provenance statement.
- Release publish (2026-12-31, run `52814913177`): the `v0.8.2`
  GitHub Release's workflow published all twelve new versions through OIDC
  with provenance: `dsh-ai-rename@0.2.16`,
  `dsh-collapse-long-user-messages@0.1.22`,
  `dsh-composer-draft-refine@0.5.6`, `dsh-files-show-hidden@0.2.3`,
  `dsh-git-operations@2.10.2`, `dsh-large-text-paste@0.4.16`,
  `dsh-markdown-table-to-clipboard@0.6.3`, `@sogeisetsu/dsh-mermaid@1.1.5`,
  `dsh-model-favorites@2.4.22`, `dsh-selection-tools@0.5.58`,
  `dsh-style-switcher@1.19.9`, and `dsh-summary-command@2.1.11`. The README
  install commands were already synced in the release commit.
