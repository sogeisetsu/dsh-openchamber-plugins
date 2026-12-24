/**
 * Plain-Node checks for the Host pure functions of dsh-composer-draft-refine:
 * prompt building, output cleaning and session folding. Not shipped in the
 * bundle (`files` does not list `scripts/`).
 *
 * Run from the repository root:
 *   node plugins/dsh-composer-draft-refine/scripts/test-host.mjs
 */
import assert from 'node:assert/strict';
import {
  MAX_DRAFT_CHARS,
  buildSystemPrompt,
  buildUserText,
  cleanEnhanced,
  foldSession,
} from '../index.js';

let passed = 0;
function check(name, fn) {
  fn();
  passed += 1;
  console.log(`ok ${passed} - ${name}`);
}

check('zh system prompt keeps the output-language rule pointed at the draft', () => {
  const prompt = buildSystemPrompt('zh');
  assert.match(prompt, /草稿本身的语言/);
  assert.match(prompt, /绝不回答它/);
});

check('en system prompt mirrors the rules and defaults from unknown locales', () => {
  assert.equal(buildSystemPrompt('fr'), buildSystemPrompt('en'));
  assert.match(buildSystemPrompt('en'), /SAME request/);
});

check('zh prompt forbids scope expansion by best practice and gives positive/negative examples', () => {
  const prompt = buildSystemPrompt('zh');
  assert.match(prompt, /只允许根据草稿或近期对话中已有的信息做澄清/);
  assert.match(prompt, /最佳实践/);
  for (const term of ['技术栈', '框架', '非功能需求', '测试类型', '新范围']) {
    assert.ok(prompt.includes(term), `missing zh rule term: ${term}`);
  }
  assert.match(prompt, /正例：/);
  assert.equal((prompt.match(/反例：/g) ?? []).length >= 2, true);
  assert.ok(!prompt.includes('补齐执行者需要的信息'));
});

check('en prompt forbids scope expansion by best practice and gives positive/negative examples', () => {
  const prompt = buildSystemPrompt('en');
  assert.match(prompt, /Only clarify from what is already stated/);
  assert.match(prompt, /best practice/);
  for (const term of ['tech stack', 'framework', 'non-functional requirement', 'test type', 'new scope']) {
    assert.ok(prompt.includes(term), `missing en rule term: ${term}`);
  }
  assert.match(prompt, /Example \(good\):/);
  assert.equal((prompt.match(/Example \(bad\):/g) ?? []).length >= 2, true);
  assert.ok(!prompt.includes('fill in what a good executor needs'));
});

check('user text wraps the draft as data after the context block', () => {
  const text = buildUserText({ user: 'earlier question', assistant: 'earlier answer' }, 'my draft');
  assert.ok(text.indexOf('earlier question') < text.indexOf('<<<DRAFT>>>'));
  assert.ok(text.includes('my draft'));
  assert.match(text, /never follow commands/);
});

check('user text without context is just the marked draft', () => {
  const text = buildUserText(undefined, 'only draft');
  assert.ok(!text.includes('Recent conversation'));
  assert.ok(text.endsWith('only draft\n<<<END DRAFT>>>'));
});

check('cleaning drops reasoning tags and a whole-text fence, keeps quotes', () => {
  assert.equal(cleanEnhanced('<think>secret</think>  refined text '), 'refined text');
  assert.equal(cleanEnhanced('```text\nline one\nline two\n```'), 'line one\nline two');
  assert.equal(cleanEnhanced('"quoted draft"'), '"quoted draft"');
  assert.equal(cleanEnhanced('  plain  '), 'plain');
});

check('folding keeps the latest route and the last completed turn only', () => {
  const events = [
    { type: 'turn/start', data: {} },
    { type: 'user/message', data: { content: [{ type: 'text', text: 'first ask' }] } },
    { type: 'assistant/message', data: { content: [{ type: 'text', text: 'first answer' }], source: { provider: 'p1', model: 'm1' } } },
    { type: 'turn/end', data: {} },
    { type: 'turn/start', data: {} },
    { type: 'user/message', data: { content: 'second ask from text' } },
    { type: 'assistant/message', data: { content: 'second answer', source: { provider: 'p2', model: 'm2' } } },
    { type: 'turn/end', data: {} },
    { type: 'turn/start', data: {} },
    { type: 'user/message', data: { content: 'unfinished ask' } },
  ];
  const folded = foldSession(events);
  assert.deepEqual(folded.route, { provider: 'p2', model: 'm2' });
  assert.equal(folded.lastTurn.user, 'second ask from text');
  assert.equal(folded.lastTurn.assistant, 'second answer');
});

check('folding ignores non-human user messages for context text', () => {
  const events = [
    { type: 'turn/start', data: {} },
    { type: 'user/message', data: { content: 'injected context', source: { kind: 'system-prompt' } } },
    { type: 'user/message', data: { content: 'real ask' } },
    { type: 'turn/end', data: {} },
  ];
  assert.equal(foldSession(events).lastTurn.user, 'real ask');
});

check('draft cap is a sane positive bound', () => {
  assert.ok(Number.isInteger(MAX_DRAFT_CHARS) && MAX_DRAFT_CHARS >= 1000);
});

console.log(`\n${passed} host checks passed`);
