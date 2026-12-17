#!/usr/bin/env node
/**
 * Exercise the picker's real search helpers without a browser or dependencies.
 * Loads client.js in a VM with a capture-only module loader, then asks the
 * factory for its pure helpers through a test-only export appended in memory.
 *
 * Usage: node plugins/dsh-model-favorites/scripts/check-search.mjs [client.js]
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
  console.error('check-search: cannot locate the factory return');
  process.exit(1);
}
const instrumented = source.replace(anchor,
  "    globalThis.__mfpSearchForCheck = { matchesSearchToken, matchesModelQuery };\n" + anchor);
if (instrumented === source) {
  console.error('check-search: failed to instrument the factory');
  process.exit(1);
}

const loader = { definition: null, load(definition) { this.definition = definition; } };
const sandbox = { console, window: { __ModuleLoader__: loader } };
vm.createContext(sandbox);
vm.runInContext(instrumented, sandbox, { filename: sourcePath });
const definition = loader.definition;
const fakeReact = { createElement() { throw new Error('render was not expected'); } };
definition.factory(name => {
  if (name === 'react') return fakeReact;
  if (name === 'react-dom') return {};
  throw new Error(`unexpected require: ${name}`);
});
const { matchesSearchToken, matchesModelQuery } = sandbox.__mfpSearchForCheck;

const failures = [];
let checks = 0;
function expect(label, actual, wanted) {
  checks += 1;
  if (actual !== wanted) failures.push(`${label}: expected ${wanted}, got ${actual}`);
}
function model(name, id, providerName = 'Test Provider') {
  return { model: { name, id }, providerName };
}

// The reported regression: "Fast" must match the word Fast, never F...a...s...t
// gathered from "Flash" + "Lite" or another unrelated word.
const deepSeekFast = model('DeepSeek V4.1 Flash 1214 Fast', 'deepseek-v4-fast', 'DSH OpenCode Go');
const senseNova = model('SenseNova 6.8 Flash Lite', 'sensenova-6.8-flash-lite', '商汤 Token Plan');
expect('Fast finds the model ending in Fast', matchesModelQuery(deepSeekFast, 'Fast'), true);
expect('case-insensitive fast keeps Fast', matchesModelQuery(deepSeekFast, 'fast'), true);
expect('flash still finds Flash Lite', matchesModelQuery(senseNova, 'flash'), true);
expect('lite still finds Flash Lite', matchesModelQuery(senseNova, 'lite'), true);
expect('Fast does not match SenseNova Flash Lite', matchesModelQuery(senseNova, 'Fast'), false);
expect('Fast does not match provider 商汤 Token Plan', matchesModelQuery(senseNova, '商汤 Fast'), false);
expect('Fast does not match a concatenated FlashLite', matchesSearchToken('flashionlite', 'fast'), false);
expect('Fast does not match Fantastic', matchesSearchToken('fantastic', 'fast'), false);
expect('Fast only matches contiguous substrings', matchesSearchToken('breakfast', 'fast'), true);
expect('multi-token AND rejects the unrelated model', matchesModelQuery(senseNova, 'fas lite'), false);
expect('punctuation around Fast is tokenized', matchesModelQuery(deepSeekFast, ' Fast! '), true);
expect('short tokens have no abbreviation path', matchesSearchToken('deepseek', 'ds'), false);

// Word-local consonant abbreviations remain available, but cannot span words.
expect('dpsk abbreviates DeepSeek', matchesSearchToken('deepseek', 'dpsk'), true);
expect('dpsk finds DeepSeek V4', matchesModelQuery(model('DeepSeek V4', 'deepseek-v4'), 'dpsk'), true);
expect('cld abbreviates Claude', matchesSearchToken('claude', 'cld'), true);
expect('gpt4o matches gpt4 prefix', matchesSearchToken('gpt4o', 'gpt4'), true);
expect('dpsk cannot span two words', matchesModelQuery(model('Deep Storm Park Kit', 'deep-storm-park-kit'), 'dpsk'), false);
expect('fast is not treated as a consonant abbreviation', matchesSearchToken('fascist', 'fast'), false);

if (failures.length > 0) {
  for (const failure of failures) console.error(`check-search: ${failure}`);
  process.exit(1);
}
console.log(`check-search: OK (${checks} cases; literal Fast matches only contiguous text; dpsk -> DeepSeek preserved)`);
