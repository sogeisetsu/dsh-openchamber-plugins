#!/usr/bin/env node
/**
 * Guard background catalog refreshes. DSH's shared directory keeps its last good
 * groups while status is 'loading'; the picker must keep rendering them instead
 * of swapping the whole list for a loading panel (the idle-period flash).
 *
 * Usage: node plugins/dsh-model-favorites/scripts/check-directory-state.mjs [client.js]
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import path from 'node:path';

const here = path.dirname(fileURLToPath(import.meta.url));
const sourcePath = process.argv[2] === undefined
  ? path.resolve(here, '..', 'client.js')
  : path.resolve(process.argv[2]);
const source = readFileSync(sourcePath, 'utf8');
const anchor = "    return {\n      inject: ['slots', 'locale'],";
if (!source.includes(anchor)) {
  console.error('check-directory-state: cannot locate the factory return');
  process.exit(1);
}
const instrumented = source.replace(anchor,
  "    globalThis.__mfpDirectoryForCheck = { blocksCatalogWithLoadingState, showsColdCatalogLoader };\n" + anchor);
const loader = { definition: null, load(definition) { this.definition = definition; } };
const sandbox = { console, window: { __ModuleLoader__: loader } };
vm.createContext(sandbox);
vm.runInContext(instrumented, sandbox, { filename: sourcePath });
const fakeReact = { createElement() { throw new Error('render was not expected'); } };
loader.definition.factory(name => {
  if (name === 'react') return fakeReact;
  if (name === 'react-dom') return {};
  throw new Error(`unexpected require: ${name}`);
});
const { blocksCatalogWithLoadingState, showsColdCatalogLoader } = sandbox.__mfpDirectoryForCheck;
const failures = [];
let checks = 0;
function expect(label, actual, wanted) {
  checks += 1;
  if (actual !== wanted) failures.push(`${label}: expected ${wanted}, got ${actual}`);
}

// The captured real state: ready with 52 models -> loading with the same 52 retained.
expect('warm refresh with retained rows never blocks the list', blocksCatalogWithLoadingState('loading', 52, null), false);
expect('warm refresh with a smaller retained list stays visible', blocksCatalogWithLoadingState('loading', 4, null), false);
expect('cold loading with zero groups shows the loading panel', blocksCatalogWithLoadingState('loading', 0, null), true);
expect('idle with zero groups shows the loading panel', blocksCatalogWithLoadingState('idle', 0, null), true);
expect('idle with retained rows keeps them visible', blocksCatalogWithLoadingState('idle', 52, null), false);
expect('ready with an empty catalog uses the empty state, not loading', blocksCatalogWithLoadingState('ready', 0, null), false);
expect('error with an empty catalog uses the error state', blocksCatalogWithLoadingState('error', 0, null), false);
expect('a local error never selects the blocking loader', blocksCatalogWithLoadingState('loading', 52, 'failed'), false);

expect('warm refresh keeps the trigger chevron', showsColdCatalogLoader('loading', 52), false);
expect('cold loading shows the trigger busy dot', showsColdCatalogLoader('loading', 0), true);
expect('ready keeps the trigger chevron', showsColdCatalogLoader('ready', 52), false);
expect('selecting is owned by busy, not the cold loader', showsColdCatalogLoader('selecting', 52), false);

if ((source.match(/blocksCatalogWithLoadingState\(state\.status, groups\.length, error\)/g) || []).length !== 1) {
  failures.push('the menu body must render through blocksCatalogWithLoadingState(state.status, groups.length, error)');
}
if ((source.match(/showsColdCatalogLoader\(state\.status, groups\.length\)/g) || []).length !== 1) {
  failures.push('the trigger indicator must render through showsColdCatalogLoader(state.status, groups.length)');
}
if (/if \(error === null && \(state\.status === 'loading'/.test(source)) {
  failures.push('the old unconditional loading-state replacement returned to the menu body');
}

if (failures.length > 0) {
  for (const failure of failures) console.error(`check-directory-state: ${failure}`);
  process.exit(1);
}
console.log(`check-directory-state: OK (${checks} cases; retained models stay visible during refresh)`);
