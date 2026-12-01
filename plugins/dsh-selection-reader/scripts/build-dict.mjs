// Offline dictionary builder for dsh-selection-reader.
//
// Zero dependencies, deterministic, UTF-8 without BOM.
//
// Sources (downloaded into .tmp/dict-sources/; git-ignored):
//   - ECDICT  <https://github.com/skywind3000/ECDICT> ecdict.csv (MIT)
//   - ipa-dict <https://github.com/open-dict-data/ipa-dict> data/en_US.txt, data/en_UK.txt
//     (repo MIT; the UK data comes from ipacards and is GPL-3.0, so the merged
//     IPA data is redistributed as GPL-3.0. See THIRD-PARTY-NOTICES.md.)
//
// Usage: node plugins/dsh-selection-reader/scripts/build-dict.mjs
// Optional env: MAX_WORDS (default 40000), MAX_INFLECTIONS (default 8000),
//               MAX_BYTES (default 4000000).

import { createReadStream, mkdirSync, readFileSync, writeFileSync, statSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const PLUGIN = resolve(HERE, '..');
const REPO = resolve(PLUGIN, '../..');
const SRC = join(REPO, '.tmp', 'dict-sources');
// OUT_DIR is only for sandboxed rebuilds where the plugin directory is not
// shell-writable; the normal destination is always <plugin>/data.
const DATA = resolve(process.env.OUT_DIR || join(PLUGIN, 'data'));
mkdirSync(DATA, { recursive: true });

const MAX_WORDS = positiveInt(process.env.MAX_WORDS, 40_000);
const MAX_INFLECTIONS = positiveInt(process.env.MAX_INFLECTIONS, 8_000);
const MAX_BYTES = positiveInt(process.env.MAX_BYTES, 4_000_000);
const WORD_RE = /^[a-z]+(?:['’\-][a-z]+)*$/;
const POS_RE = /^([a-zA-Z]+\.?|\[[^\]]+\])\s*[:：.]?\s*(.*)$/;

function positiveInt(raw, fallback) {
  const n = Number(raw);
  return Number.isSafeInteger(n) && n > 0 ? n : fallback;
}

function normKey(s) {
  return String(s ?? '').trim().toLowerCase();
}

function validWord(s) {
  return WORD_RE.test(s) && s.length <= 40;
}

// ---------------------------------------------------------------------------
// Minimal streaming CSV reader. Handles quoted fields, "" escapes, embedded
// newlines and CRLF. The ECDICT CSV is ~66 MB, so chunked reading matters.
// ---------------------------------------------------------------------------
async function* parseCsv(path) {
  let field = '';
  let row = [];
  let quoted = false;
  for await (const chunk of createReadStream(path, { encoding: 'utf8' })) {
    for (let i = 0; i < chunk.length; i++) {
      const c = chunk[i];
      if (quoted) {
        if (c === '"') {
          if (chunk[i + 1] === '"') {
            field += '"';
            i++;
          } else {
            quoted = false;
          }
        } else {
          field += c;
        }
        continue;
      }
      if (c === '"') quoted = true;
      else if (c === ',') {
        row.push(field);
        field = '';
      } else if (c === '\n') {
        row.push(field);
        field = '';
        yield row;
        row = [];
      } else if (c === '\r') {
        // ignore CR; LF terminates the record
      } else field += c;
    }
  }
  if (field !== '' || row.length) {
    row.push(field);
    yield row;
  }
}

// ---------------------------------------------------------------------------
// Translation -> [[pos, meaning], ...]
// ---------------------------------------------------------------------------
const POS_ALIASES = new Map(
  Object.entries({
    n: 'n.',
    v: 'v.',
    vt: 'vt.',
    vi: 'vi.',
    a: 'a.',
    adj: 'a.',
    ad: 'ad.',
    adv: 'ad.',
    prep: 'prep.',
    conj: 'conj.',
    pron: 'pron.',
    num: 'num.',
    art: 'art.',
    int: 'int.',
    interj: 'int.',
    aux: 'aux.',
    vbl: 'v.',
    phr: 'phrase.',
    abbr: 'abbr.',
  })
);

function parseTranslation(text) {
  const out = [];
  const seen = new Set();
  // ECDICT stores line breaks either as real newlines or as a literal "\n".
  const lines = String(text ?? '').split(/\r?\n|\\n/);
  for (const raw of lines) {
    let line = raw.trim();
    if (!line) continue;
    let pos = 'misc';
    const m = line.match(POS_RE);
    if (m) {
      const tag = m[1].replace(/[.:]/g, '').toLowerCase();
      if (POS_ALIASES.has(tag)) {
        pos = POS_ALIASES.get(tag);
        line = m[2].trim();
      } else if (tag.startsWith('[')) {
        // Domain tag such as [医] / [网络]: keep it as part of the meaning.
        line = line.trim();
      }
    }
    line = line.replace(/\s+/g, ' ').trim();
    if (!line || line.length > 300) continue;
    const key = `${pos}\u0000${line}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push([pos, line]);
    if (out.length >= 10) break;
  }
  return out;
}

// ---------------------------------------------------------------------------
// Irregular-inflection detection: a form is "simple" when it can be produced
// by an ordinary -s/-es/-ed/-d/-ing/-er/-est spelling rule (including the
// usual y->i and doubled-consonant changes). Everything else is irregular.
// ---------------------------------------------------------------------------
const CONSONANT = /[^aeiouy]$/;

function isSimpleForm(base, form) {
  if (!base || !form || base === form) return true;
  const set = new Set();
  const add = (s) => set.add(s);
  add(`${base}s`);
  add(`${base}es`);
  add(`${base}ed`);
  add(`${base}d`);
  add(`${base}ing`);
  add(`${base}er`);
  add(`${base}est`);
  add(`${base}r`);
  add(`${base}st`);
  if (/e$/.test(base)) {
    const stem = base.slice(0, -1);
    add(`${stem}ing`);
    add(`${stem}ed`);
    add(`${stem}er`);
    add(`${stem}est`);
  }
  if (/y$/.test(base)) {
    const stem = base.slice(0, -1);
    add(`${stem}ies`);
    add(`${stem}ied`);
    add(`${stem}ier`);
    add(`${stem}iest`);
  }
  if (CONSONANT.test(base) && !/(?:[aeiouy][aeiouy]|[sxz]|[cs]h)$/.test(base)) {
    const dbl = `${base}${base.slice(-1)}`;
    add(`${dbl}ed`);
    add(`${dbl}ing`);
    add(`${dbl}er`);
    add(`${dbl}est`);
  }
  return set.has(form);
}

// ---------------------------------------------------------------------------
// Read ECDICT once: collect every plausible common word with its rank.
// ---------------------------------------------------------------------------
process.stdout.write('Reading ECDICT ...\n');
const ecdictPath = join(SRC, 'ecdict.csv');
if (!statSync(ecdictPath).isFile()) throw new Error(`missing ${ecdictPath}`);

const candidates = [];
let header = null;
let rowsSeen = 0;
for await (const row of parseCsv(ecdictPath)) {
  if (!header) {
    header = row;
    continue;
  }
  rowsSeen++;
  const word = normKey(row[header.indexOf('word')]);
  if (!validWord(word)) continue;
  const translation = row[header.indexOf('translation')] ?? '';
  if (!translation.trim()) continue;
  const posList = parseTranslation(translation);
  if (!posList.length) continue;
  const frqCol = header.indexOf('frq');
  const bncCol = header.indexOf('bnc');
  const frq = Number(row[frqCol] ?? 0) || 0;
  const bnc = Number(row[bncCol] ?? 0) || 0;
  if (frq <= 0 && bnc <= 0) continue;
  const rank = frq > 0 ? frq : bnc + 100_000;
  candidates.push({
    word,
    rank,
    pos: posList,
    exchange: row[header.indexOf('exchange')] ?? '',
  });
}
process.stdout.write(`ECDICT rows read: ${rowsSeen}, candidates: ${candidates.length}\n`);

candidates.sort((a, b) => a.rank - b.rank || a.word.localeCompare(b.word));

function buildEntries(limit) {
  const selected = candidates.slice(0, limit);
  const entries = {};
  for (const item of selected) entries[item.word] = { pos: item.pos };
  return { selected, entries };
}

function sortedObject(map) {
  const obj = {};
  for (const key of Object.keys(map).sort()) obj[key] = map[key];
  return obj;
}

function stringify(obj) {
  return JSON.stringify(obj) + '\n';
}

let limit = Math.min(MAX_WORDS, candidates.length);
let built = buildEntries(limit);
while (stringify(built.entries).length > MAX_BYTES && limit > 1000) {
  limit = Math.max(1000, Math.floor(limit * 0.85));
  built = buildEntries(limit);
}

// ---------------------------------------------------------------------------
// ECDICT exchange -> irregular inflection map
// ---------------------------------------------------------------------------
const lemmaOfSelected = new Set(built.selected.map((x) => x.word));
const rawInflections = new Map(); // form -> lemma
for (const item of built.selected) {
  for (const token of String(item.exchange).split('/')) {
    const idx = token.indexOf(':');
    if (idx < 1) continue;
    const type = token.slice(0, idx).trim();
    const form = normKey(token.slice(idx + 1));
    if (!validWord(form)) continue;
    if (type === '0') {
      if (!lemmaOfSelected.has(form)) continue;
      if (isSimpleForm(form, item.word)) continue;
      const prev = rawInflections.get(item.word);
      if (!prev || item.rank < prev.rank) rawInflections.set(item.word, { lemma: form, rank: item.rank });
    } else if (type === '1') {
      // "1" marks a transformation whose lemma is given by a 0: entry on the
      // same word; handled when that word is processed.
      continue;
    } else {
      if (!lemmaOfSelected.has(item.word)) continue;
      if (isSimpleForm(item.word, form)) continue;
      const prev = rawInflections.get(form);
      if (!prev || item.rank < prev.rank) rawInflections.set(form, { lemma: item.word, rank: item.rank });
    }
  }
}
const inflectionPairs = [...rawInflections.entries()]
  .sort((a, b) => a[1].rank - b[1].rank || a[0].localeCompare(b[0]))
  .slice(0, MAX_INFLECTIONS);
const inflections = {};
for (const [form, info] of inflectionPairs) inflections[form] = info.lemma;

// ---------------------------------------------------------------------------
// IPA: keep only words that are present in entries.json
// ---------------------------------------------------------------------------
function readIpa(path) {
  const map = new Map();
  const text = readFileSync(path, 'utf8');
  for (const line of text.split(/\r?\n/)) {
    const tab = line.indexOf('\t');
    if (tab < 1) continue;
    const key = normKey(line.slice(0, tab));
    if (!key || map.has(key)) continue;
    let ipa = line.slice(tab + 1).trim();
    ipa = ipa.replace(/^\/+|\/+$/g, '').trim();
    if (ipa) map.set(key, ipa);
  }
  return map;
}

const us = readIpa(join(SRC, 'en_US.txt'));
const uk = readIpa(join(SRC, 'en_UK.txt'));
const ipa = {};
for (const word of Object.keys(built.entries)) {
  const a = us.get(word) ?? '';
  const b = uk.get(word) ?? '';
  if (a || b) ipa[word] = { us: a, uk: b };
}

// ---------------------------------------------------------------------------
// Write deterministic, sorted, BOM-less output.
// ---------------------------------------------------------------------------
const files = [
  ['entries.json', stringify(sortedObject(built.entries))],
  ['ipa.json', stringify(sortedObject(ipa))],
  ['inflections.json', stringify(sortedObject(inflections))],
];
for (const [name, content] of files) {
  writeFileSync(join(DATA, name), Buffer.from(content, 'utf8'));
  process.stdout.write(
    `${name}: words=${Object.keys(name === 'entries.json' ? built.entries : name === 'ipa.json' ? ipa : inflections).length} bytes=${Buffer.byteLength(content, 'utf8')}\n`
  );
}
process.stdout.write(
  `selection: limit=${limit}, maxBytes=${MAX_BYTES}, topRank=${built.selected.at(-1)?.rank ?? 0}\n`
);
