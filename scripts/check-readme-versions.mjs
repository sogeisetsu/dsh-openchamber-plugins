#!/usr/bin/env node
/**
 * Check that the README install commands and plugin version tables match
 * `plugins/<bundle>/package.json`.
 *
 * The root README is the first thing a user copies from, and its install
 * commands pin exact npm versions. Version bumps that forget to refresh
 * those lines produce commands that 404. This check compares both the
 * English and Chinese README install blocks and plugin tables against the
 * current manifests, and exits non-zero on any missing, stale, duplicate,
 * or extra entry.
 *
 * Zero dependencies, Node >= 22. Run from the repository root:
 *   node scripts/check-readme-versions.mjs [--root <dir>]
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const defaultRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const COMMAND_PREFIX = 'dsh plugin --profile <profile> add ';
const TARGETS = [
  { file: 'README.md', heading: 'Plugins' },
  { file: 'ZH/README-zh.md', heading: '插件' },
];

function fail(message) {
  console.error(`check-readme-versions: ${message}`);
  process.exit(1);
}

function parseRoot(argv) {
  let root = defaultRoot;
  for (let index = 0; index < argv.length; index += 1) {
    const value = argv[index];
    if (value === '--help' || value === '-h') {
      console.log('Usage: node scripts/check-readme-versions.mjs [--root <dir>]');
      process.exit(0);
    } else if (value === '--root') {
      index += 1;
      if (index >= argv.length) fail('--root requires a directory');
      root = resolve(argv[index]);
    } else if (value.startsWith('--root=')) {
      root = resolve(value.slice('--root='.length));
    } else {
      fail(`unknown argument: ${value}`);
    }
  }
  return root;
}

function readBundles(root) {
  const pluginsDir = join(root, 'plugins');
  if (!existsSync(pluginsDir)) fail(`plugins directory not found under ${root}`);
  const bundles = new Map();
  for (const entry of readdirSync(pluginsDir, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const manifestPath = join(pluginsDir, entry.name, 'package.json');
    if (!existsSync(manifestPath)) continue;
    let manifest;
    try {
      manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
    } catch (error) {
      fail(`invalid JSON in ${manifestPath}: ${error.message}`);
    }
    if (typeof manifest.name !== 'string' || typeof manifest.version !== 'string') {
      fail(`manifest ${manifestPath} needs string name and version`);
    }
    if (bundles.has(manifest.name)) {
      fail(`duplicate package name in plugins/: ${manifest.name}`);
    }
    bundles.set(manifest.name, { version: manifest.version, dir: entry.name });
  }
  if (bundles.size === 0) fail(`no plugin manifests found under ${pluginsDir}`);
  return bundles;
}

function parseSpec(spec) {
  const at = spec.lastIndexOf('@');
  if (at <= 0 || at === spec.length - 1) return null;
  return { name: spec.slice(0, at), version: spec.slice(at + 1) };
}

function compareEntries({ errors, file, kind, found, bundles }) {
  for (const [name, bundle] of bundles) {
    const actual = found.get(name);
    if (!actual) {
      errors.push(`${file}: missing ${kind} for ${name}@${bundle.version}`);
    } else if (actual.version !== bundle.version) {
      errors.push(`${file}:${actual.lineNo}: ${kind} for ${name} has ${actual.version}, package.json has ${bundle.version}`);
    }
  }
  for (const [name, actual] of found) {
    if (!bundles.has(name)) {
      errors.push(`${file}:${actual.lineNo}: ${kind} for ${name}@${actual.version} has no matching plugins/*/package.json`);
    }
  }
}

function record(found, errors, file, kind, name, version, lineNo) {
  if (found.has(name)) {
    errors.push(`${file}:${lineNo}: duplicate ${kind} for ${name} (first at line ${found.get(name).lineNo})`);
    return;
  }
  found.set(name, { version, lineNo });
}

function checkReadme(root, target, bundles) {
  const errors = [];
  const filePath = join(root, target.file);
  if (!existsSync(filePath)) return [`${target.file}: file not found`];
  const lines = readFileSync(filePath, 'utf8').split(/\r?\n/);

  // Exact install commands (the fenced block under Quick install).
  const commands = new Map();
  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index].trim();
    if (!line.startsWith(COMMAND_PREFIX)) continue;
    const spec = line.slice(COMMAND_PREFIX.length).trim();
    const parsed = parseSpec(spec);
    if (parsed === null) {
      errors.push(`${target.file}:${index + 1}: malformed install command spec: ${spec}`);
      continue;
    }
    record(commands, errors, target.file, 'install command', parsed.name, parsed.version, index + 1);
  }
  compareEntries({ errors, file: target.file, kind: 'install command', found: commands, bundles });

  // Plugin version table under `## Plugins` / `## 插件`.
  const table = new Map();
  let inSection = false;
  let sectionFound = false;
  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index];
    if (/^##\s+/.test(line)) {
      inSection = line.trim() === `## ${target.heading}`;
      if (inSection) sectionFound = true;
      continue;
    }
    if (!inSection) continue;
    const match = line.match(/^\|\s*\[`([^`]+)`\]\([^)]*\)\s*\|\s*([^|]+?)\s*\|/);
    if (match === null) continue;
    record(table, errors, target.file, 'plugin table row', match[1], match[2].trim(), index + 1);
  }
  if (!sectionFound) {
    errors.push(`${target.file}: heading "## ${target.heading}" not found`);
  } else {
    compareEntries({ errors, file: target.file, kind: 'plugin table row', found: table, bundles });
  }

  return errors;
}

const root = parseRoot(process.argv.slice(2));
const bundles = readBundles(root);
const errors = [];
for (const target of TARGETS) {
  errors.push(...checkReadme(root, target, bundles));
}
if (errors.length > 0) {
  for (const error of errors) console.error(`FAIL ${error}`);
  console.error(`check-readme-versions: ${errors.length} issue(s)`);
  process.exit(1);
}
console.log(`check-readme-versions: OK (${bundles.size} bundles; ${TARGETS.map((target) => target.file).join(', ')})`);
