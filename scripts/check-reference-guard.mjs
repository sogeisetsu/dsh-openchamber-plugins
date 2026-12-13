// Zero-dependency check for the /summary reference guard.
//
// The guard lives inside the plugin's module-loader factory, so it cannot be
// imported. This script reads the REFERENCE_RE literal out of the source (the
// single source of truth), rebuilds it, and pins the behaviour that matters:
// file-shaped references are refused on both entry points, ordinary @-mentions
// are not. It also asserts that both call sites still consult the guard.
//
// Run: node scripts/check-reference-guard.mjs

import { readFileSync } from 'node:fs';

const SOURCE = new URL('../plugins/dsh-summary-command/client.js', import.meta.url);
const source = readFileSync(SOURCE, 'utf8');

const match = source.match(/const REFERENCE_RE = (\/.*\/u);/u);
if (match === null) {
  console.error('check-reference-guard: REFERENCE_RE not found in plugins/dsh-summary-command/client.js');
  process.exit(1);
}

let referenceRe;
try {
  referenceRe = eval(match[1]); // the literal comes from our own source
} catch (error) {
  console.error(`check-reference-guard: REFERENCE_RE does not evaluate: ${error.message}`);
  process.exit(1);
}

const uses = source.match(/REFERENCE_RE\.test\(/gu) ?? [];
if (uses.length < 2) {
  console.error(`check-reference-guard: expected the guard at both entry points, found ${uses.length}`);
  process.exit(1);
}

const cases = [
  // Typed line: the whole draft, so the `(?:^|\s)` branch is the whitespace one.
  ['/summary @科技园客户营收表_2025.xlsx', true],
  ['/summary @"C:\\a b\\x.docx"', true],
  ['/summary 看 @README.md 这段', true],
  ['/summary [x](dsh-resource://file/x)', true],
  ['/summary @docs/', true],
  ['/summary @/etc/hosts', true],
  // Claim path: `args` only, so the `^` branch must work on its own.
  ['@README.md', true],
  ['@"C:\\a b\\x.docx"', true],
  ['@docs/', true],
  // Ordinary text must pass: a plain @mention is not a reference.
  ['/summary 主题', false],
  ['/summary 看 @types/node 的解析', false],
  ['/summary 让 @张三 补充', false],
  ['/summary foo@bar', false],
  ['@types/node', false],
  // Known, documented limit: extension-less POSIX paths look like mentions.
  ['@LICENSE', false],
  ['@src/Makefile', false],
];

let failures = 0;
for (const [text, expected] of cases) {
  const actual = referenceRe.test(text);
  if (actual !== expected) {
    failures += 1;
    console.error(`FAIL ${expected ? 'expected refuse' : 'expected pass  '}: ${text} (got ${actual ? 'refuse' : 'pass'})`);
  }
}

if (failures > 0) {
  console.error(`check-reference-guard: ${failures} case(s) failed`);
  process.exit(1);
}
console.log(`check-reference-guard: ${cases.length} cases OK, ${uses.length} call sites`);
