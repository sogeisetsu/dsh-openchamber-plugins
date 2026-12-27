#!/usr/bin/env node
/**
 * Publish every bundle whose exact `name@version` is not on npm yet.
 *
 * Selective and idempotent by design: npm can never publish the same
 * name+version twice, so a repository release only ships the bundles
 * whose `package.json` version moved since the last publish; unchanged
 * bundles report `skip` and the job still succeeds. A bundle that fails
 * to publish fails the run (exit 1) after the rest were attempted, and a
 * re-run picks up exactly where it stopped.
 *
 * Authentication comes from the environment: in GitHub Actions the job
 * exchanges its OIDC token through npm trusted publishing (see
 * .github/workflows/publish-npm.yml) and stores no npm token; when run by
 * hand it uses a local `npm login` session. In Actions the publish also
 * requests a provenance attestation. `--dry-run` prints the plan
 * (including the registry existence check) without publishing.
 *
 * Zero dependencies, Node >= 22. Run from the repository root:
 *   node scripts/npm-publish.mjs [--dry-run]
 */
import { spawnSync } from 'node:child_process';
import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const dryRun = process.argv.includes('--dry-run');
const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';
// npm is a .cmd shim on Windows; spawning it without a shell fails to
// launch at all (and the failure is silent unless result.error is read).
const shell = process.platform === 'win32';

function npmViewExists(spec) {
  const result = spawnSync(npm, ['view', spec, 'version'], { encoding: 'utf8', shell });
  return result.status === 0 && typeof result.stdout === 'string' && result.stdout.trim().length > 0;
}

const results = [];
const pluginDirs = readdirSync(join(root, 'plugins'), { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map((entry) => entry.name)
  .sort();

for (const dir of pluginDirs) {
  const bundleDir = join(root, 'plugins', dir);
  const manifestPath = join(bundleDir, 'package.json');
  if (!existsSync(manifestPath)) continue;
  const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
  const { name, version } = manifest;
  if (typeof name !== 'string' || typeof version !== 'string') {
    results.push({ name: dir, version: '?', status: 'bad-manifest' });
    continue;
  }
  const spec = `${name}@${version}`;
  if (npmViewExists(spec)) {
    results.push({ name, version, status: 'skip (already on npm)' });
    continue;
  }
  if (dryRun) {
    results.push({ name, version, status: 'would publish' });
    continue;
  }
  const publishArgs = ['publish', '--access', 'public'];
  // Provenance attestations can only be minted from Actions (OIDC).
  if (process.env.GITHUB_ACTIONS) publishArgs.push('--provenance');
  const published = spawnSync(npm, publishArgs, {
    cwd: bundleDir,
    stdio: 'inherit',
    shell,
  });
  results.push({ name, version, status: published.status === 0 ? 'published' : 'FAILED' });
}

for (const row of results) {
  console.log(`${row.status.padEnd(24)} ${row.name}@${row.version}`);
}
const failed = results.filter((row) => row.status === 'FAILED' || row.status === 'bad-manifest');
if (failed.length > 0) {
  console.error(`\nnpm-publish: ${failed.length} bundle(s) failed`);
  process.exit(1);
}
console.log(`\nnpm-publish: ${results.length} bundle(s) considered${dryRun ? ' (dry run)' : ''}`);
