#!/usr/bin/env node
/**
 * Print the per-bundle npm install commands for a GitHub Release body.
 *
 * Reads every `plugins/<dir>/package.json` from the working tree (run it
 * on the tagged commit so the versions match the release), and prints one
 * `dsh plugin add` line per bundle in directory order — the same order
 * the CHANGELOG release table uses. Paste the block into the release
 * notes' Install section; the tarball assets stay as the fallback channel.
 *
 * Zero dependencies, Node >= 22. Run from the repository root:
 *   node scripts/release-install-commands.mjs
 */
import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const lines = [];
const dirs = readdirSync(join(root, 'plugins'), { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map((entry) => entry.name)
  .sort();

for (const dir of dirs) {
  const manifestPath = join(root, 'plugins', dir, 'package.json');
  if (!existsSync(manifestPath)) continue;
  const { name, version } = JSON.parse(readFileSync(manifestPath, 'utf8'));
  lines.push(`dsh plugin --profile <profile> add ${name}@${version}`);
}

console.log(lines.join('\n'));
