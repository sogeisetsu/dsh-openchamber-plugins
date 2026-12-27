/**
 * Plain-Node checks for the Client pure helpers of dsh-composer-draft-refine
 * plus locale completeness. Lifts the section between the
 * `BEGIN PURE REFINE` / `END PURE REFINE` markers out of the real
 * `client.js` (which otherwise needs the DSH page), mirroring the
 * markdown-table plugin's serializer test. Not shipped in the bundle.
 *
 * Run from the repository root:
 *   node plugins/dsh-composer-draft-refine/scripts/test-client.mjs
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const scriptDir = dirname(fileURLToPath(import.meta.url));
const source = readFileSync(resolve(scriptDir, '..', 'client.js'), 'utf8');

const BEGIN = '/* BEGIN PURE REFINE */';
const END = '/* END PURE REFINE */';
const beginAt = source.indexOf(BEGIN);
const endAt = source.indexOf(END);
assert.ok(beginAt !== -1 && endAt > beginAt, 'PURE REFINE markers not found in client.js');
const build = new Function(
  `${source.slice(beginAt + BEGIN.length, endAt)}\nreturn { isPlainDraft, wholeDraftSpan, discardReason, hintKeyFor, normalizeEnhanceMode, draftAttachmentKey, pickDraftImageIds, normalizeDraftImagePayloads }`,
);
const {
  isPlainDraft,
  wholeDraftSpan,
  discardReason,
  hintKeyFor,
  normalizeEnhanceMode,
  draftAttachmentKey,
  pickDraftImageIds,
  normalizeDraftImagePayloads,
} = build();

let passed = 0;
function check(name, fn) {
  fn();
  passed += 1;
  console.log(`ok ${passed} - ${name}`);
}

check('plain draft detection: empty/missing occurrences are plain, chips are not', () => {
  assert.equal(isPlainDraft({ draft: 'hi', occurrences: [] }), true);
  assert.equal(isPlainDraft({ draft: 'hi' }), true);
  assert.equal(isPlainDraft({ draft: 'hi', occurrences: [{ offset: 0, length: 1 }] }), false);
  assert.equal(isPlainDraft(null), false);
});

check('whole-draft span covers the full text at the captured revision', () => {
  assert.deepEqual(wholeDraftSpan('héllo', 7), { start: 0, end: 5, draftRev: 7 });
  assert.equal(wholeDraftSpan('x', undefined), null);
  assert.equal(wholeDraftSpan(42, 1), null);
});

check('discard reasons: session switch and any draft/rev change discard', () => {
  const snap = { sessionId: 's1', draft: 'abc', draftRev: 3 };
  assert.equal(discardReason(snap, { sessionId: 's1', draft: 'abc', draftRev: 3 }), null);
  assert.equal(discardReason(snap, { sessionId: 's2', draft: 'abc', draftRev: 3 }), 'session');
  assert.equal(discardReason(snap, { sessionId: 's1', draft: 'abc!', draftRev: 4 }), 'draft');
  assert.equal(discardReason(snap, { sessionId: 's1', draft: 'abc', draftRev: 4 }), 'draft');
  assert.equal(discardReason(snap, null), 'session');
  const withAttachments = { ...snap, attachmentKey: 'a' };
  assert.equal(discardReason(withAttachments, { ...snap, attachmentKey: 'a' }), null);
  assert.equal(discardReason(withAttachments, { ...snap, attachmentKey: 'b' }), 'draft');
});

check('every host reason maps to a hint key, unknown falls back to failed', () => {
  for (const code of ['bad-request', 'empty-draft', 'too-long', 'not-found', 'no-model', 'ai-unavailable', 'empty-output', 'token-limit', 'timeout', 'provider-error', 'context-error']) {
    assert.match(hintKeyFor(code), /^hint[A-Z]/, code);
  }
  assert.equal(hintKeyFor('context-error'), 'hintContextError');
  assert.equal(hintKeyFor(undefined), 'failed');
  assert.equal(hintKeyFor('whatever'), 'failed');
});

check('mode normalization defaults to polish and accepts only expand', () => {
  assert.equal(normalizeEnhanceMode(undefined), 'polish');
  assert.equal(normalizeEnhanceMode('polish'), 'polish');
  assert.equal(normalizeEnhanceMode('expand'), 'expand');
  assert.equal(normalizeEnhanceMode('aggressive'), 'polish');
  assert.equal(normalizeEnhanceMode(null), 'polish');
  assert.equal(normalizeEnhanceMode({ mode: 'expand' }), 'polish');
});

check('draft image helpers pick images in order, cap them, and keep only valid payloads', () => {
  const attachments = [
    { kind: 'image', id: 'i1' },
    { kind: 'file', id: 'f1' },
    { kind: 'image', id: 'i2' },
    { kind: 'image', id: 'i3' },
  ];
  assert.deepEqual(pickDraftImageIds(attachments), ['i1', 'i2']);
  assert.deepEqual(pickDraftImageIds(attachments, 1), ['i1']);
  assert.deepEqual(pickDraftImageIds(undefined), []);
  const serialized = {
    attachments: [
      { type: 'image', mediaType: 'image/png', data: 'AAA', name: 'a.png' },
      { type: 'image', mediaType: 'text/plain', data: 'BBB' },
      { type: 'file', receiptId: 'r' },
      { type: 'image', mediaType: 'image/jpeg', data: '' },
      { type: 'image', mediaType: 'image/webp', data: 'CCC' },
    ],
  };
  assert.deepEqual(normalizeDraftImagePayloads(serialized, 2), [
    { mediaType: 'image/png', data: 'AAA', name: 'a.png' },
    { mediaType: 'image/webp', data: 'CCC' },
  ]);
  assert.deepEqual(normalizeDraftImagePayloads(undefined), []);
  assert.equal(draftAttachmentKey(['a', 'b']), 'a\u0000b');
  assert.equal(draftAttachmentKey(undefined), '');
});

check('Settings row is registered in Interaction & shortcuts, defaults to polish, and the request carries the mode', () => {
  assert.match(source, /name: "settings\.general\.group\.interaction\.item"/);
  assert.match(source, /id: "composer-draft-refine"/);
  assert.match(source, /const DEFAULT_ENHANCE_MODE = "polish";/);
  assert.match(source, /const ENHANCE_MODES = \["polish", "expand"\];/);
  assert.match(source, /localStorage\.getItem\(SETTINGS_KEY\)/);
  assert.match(source, /localStorage\.setItem\(SETTINGS_KEY, JSON\.stringify\(\{ mode: next \}\)\)/);
  assert.match(source, /mode: requestedMode/);
  assert.match(source, /const requestedMode = getEnhanceMode\(\);/);
  assert.match(source, /draftImages/);
  assert.match(source, /resolveDraftAttachments/);
  assert.match(source, /serializeDraftAttachments/);
  assert.match(source, /conversationService\(\)/);
  assert.match(source, /className: "dsh-cdr-settings-row"/);
  assert.match(source, /\.dsh-cdr-settings-select\{display:inline-flex/);
  assert.match(source, /\.dsh-cdr-select-menu\{/);
  assert.match(source, /\.dsh-cdr-select-item\{/);
  assert.match(source, /role: "menuitem"/);
  assert.match(source, /"aria-haspopup": "menu"/);
  // No extra composer control is added: only the existing sparkle slot remains.
  const inputSlots = source.match(/name: "conversation\.input\.[a-z]+"/g) ?? [];
  assert.deepEqual([...new Set(inputSlots)], ['name: "conversation.input.right"']);
});

check('client reads draft images and no longer displays the context-trim notice', () => {
  assert.ok(!source.includes('contextTruncated'), 'context trim notice must be gone from the client');
  assert.ok(!source.includes('本次优化已裁剪较早的上下文'));
  assert.match(source, /hintImagesUnsupported/);
  assert.match(source, /hintImagesUnread/);
  assert.match(source, /draftAttachmentKey/);
  assert.match(source, /attachmentIds/);
});

check('en and zh dictionaries carry identical keys and cover every used key', () => {
  const dictStart = source.indexOf('const DICTS = {');
  const dictEnd = source.indexOf('\n\t\t};', dictStart);
  assert.ok(dictStart !== -1 && dictEnd > dictStart, 'DICTS block not found');
  const block = source.slice(dictStart, dictEnd);
  const enBlock = block.slice(block.indexOf('en: {'), block.indexOf('zh: {'));
  const zhBlock = block.slice(block.indexOf('zh: {'));
  const keysOf = (text) => [...text.matchAll(/^\s*(\w+):/gmu)].map((m) => m[1]).filter((k) => k !== 'en' && k !== 'zh').sort();
  const enKeys = keysOf(enBlock);
  const zhKeys = keysOf(zhBlock);
  assert.deepEqual(enKeys, zhKeys);
  assert.ok(enKeys.includes('hintContextError'));
  assert.ok(!enKeys.includes('contextTruncated'));
  for (const key of ['hintImagesUnsupported', 'hintImagesUnread']) {
    assert.ok(enKeys.includes(key), `missing image hint key: ${key}`);
  }
  for (const key of ['settingsTitle', 'settingsDescription', 'settingsAria', 'modePolish', 'modeExpand']) {
    assert.ok(enKeys.includes(key), `missing settings locale key: ${key}`);
  }
  const used = new Set([...source.matchAll(/(?:translate|showStatus)\("(\w+)"/g)].map((m) => m[1]));
  for (const key of used) assert.ok(enKeys.includes(key), `missing locale key: ${key}`);
  for (const key of enKeys) {
    if (key.startsWith('hint')) assert.ok(source.includes(`"${key}"`) || used.has(key) || key === 'failed', key);
  }
});

check('factory inject declares every ctx service apply touches (slots, locale)', () => {
  // Regression guard: 0.1.0 shipped with inject: ["locale"] only, so
  // `ctx.slots` threw "cannot get property \"slots\" without inject" and
  // the whole Client half failed to apply.
  const match = source.match(/inject:\s*\[([^\]]*)\]/);
  assert.ok(match, 'factory inject list not found');
  for (const service of ['slots', 'locale']) {
    assert.match(match[1], new RegExp(`["']${service}["']`), `inject missing ${service}`);
  }
});

check('status feedback renders in a button-anchored body portal, not inline in the composer toolbar', () => {
  assert.ok(!source.includes('dsh-cdr-status'), 'inline status class should be gone');
  assert.match(source, /function StatusToast\(/);
  assert.match(source, /className: "dsh-cdr-toast"/);
  assert.match(source, /role: "status",\s*"aria-live": "polite"/);
  assert.match(source, /createPortal\(node, document\.body\)/);
  assert.match(source, /\.dsh-cdr-toast\{position:fixed;/);
  assert.match(source, /anchorRef/);
  assert.match(source, /getBoundingClientRect\(\)/);
  assert.ok(!source.includes('top:40px'), 'toast must not be pinned to the top of the window');
  assert.match(source, /max-width:min\(360px,calc\(100vw - 16px\)\)/);
  assert.match(source, /const STATUS_MS = 3000;/);
  assert.match(source, /background:var\(--dsw-menu-surface-fill/);
  assert.match(source, /background:color-mix\(in srgb,var\(--dsw-menu-surface-fill/);
  assert.match(source, /\) 58%,transparent\)/);
  assert.match(source, /backdrop-filter:blur\(14px\) saturate\(150%\)/);
  assert.ok(!source.includes('background:var(--dsw-alias-toast-bg)'), 'toast must not be an opaque toast fill');
});

console.log(`\n${passed} client checks passed`);
