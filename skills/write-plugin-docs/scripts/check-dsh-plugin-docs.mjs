#!/usr/bin/env node
/**
 * Minimal, repository-independent checker for DSH plugin documentation.
 *
 * Usage:
 *   node check-dsh-plugin-docs.mjs [plugin-dir ...] [--strict]
 *
 * The script reads each plugin's package.json and locale/*.json, follows the
 * meta.detail paths those locales declare, and validates the documentation
 * rules used by the write-plugin-docs skill. Defaults to the current directory.
 *
 * Errors mean content or DSH rendering is wrong. Warnings mean the skill's
 * default shape or package coverage is incomplete; --strict makes warnings
 * fail. Exit status is 1 on errors, or on warnings with --strict.
 *
 * Zero dependencies; Node built-ins only.
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { basename, dirname, join, relative as relPath, resolve, sep } from 'node:path';

const DETAIL_CAP_BYTES = 1024 * 1024;
const DETAIL_HEADINGS = { en: ['Features', 'License'], zh: ['功能', '许可证'] };
const README_HEADINGS = {
  en: ['Requirements and compatibility', 'Install', 'Usage', 'License'],
  zh: ['环境要求与兼容性', '安装', '使用', '许可证'],
};
const DESCRIPTION_LIMITS = { en: 450, zh: 240 };
const DESCRIPTION_MARKUP = /!\[|\]\(|\*\*|__|~~|`|<[A-Za-z!/][^>]*>|^#{1,6}\s/m;
const INLINE_CODE = /`[^`]*`/g;
const HTML_TAG = /<[A-Za-z!/][^>]*>/;
const MARKDOWN_LINK = /(?<!!)\[[^\]]*\]\(([^)]*)\)/g;
const MARKDOWN_IMAGE = /!\[[^\]]*\]\(([^)\s]+)(?:\s+[^)]*)?\)/g;
const INSTALL_PREFIX = 'dsh plugin --profile <profile> add ';
const CJK = /[\u3400-\u9fff]/;

function usage() {
  console.log('Usage: node check-dsh-plugin-docs.mjs [plugin-dir ...] [--strict]');
  console.log('');
  console.log('Checks DSH plugin docs: locale metadata, declared meta.detail files,');
  console.log('Overview renderer limits, and the write-plugin-docs house defaults.');
  console.log('With no plugin-dir, checks the current directory.');
  console.log('--strict  treat warnings as failures');
  console.log('Exit: 0 clean, 1 errors or strict warnings.');
}

function fail(message) {
  console.error(`check-dsh-plugin-docs: ${message}`);
  process.exit(1);
}

function parseArgs(argv) {
  const options = { dirs: [], strict: false, help: false };
  for (const value of argv) {
    if (value === '--help' || value === '-h') options.help = true;
    else if (value === '--strict') options.strict = true;
    else if (value.startsWith('-')) fail(`unknown argument: ${value}`);
    else options.dirs.push(resolve(value));
  }
  if (options.dirs.length === 0) options.dirs.push(process.cwd());
  return options;
}

function readText(file) {
  return readFileSync(file, 'utf8');
}

function readJson(file, label, errors) {
  try {
    return JSON.parse(readText(file));
  } catch (error) {
    errors.push(`${label} is missing or not valid JSON: ${error.message}`);
    return undefined;
  }
}

/** Headings and fences outside fenced blocks; inline code is blanked for prose scans. */
function scanMarkdown(text) {
  const headings = [];
  const proseLines = [];
  let fences = 0;
  let openFence;
  for (const raw of text.split(/\r?\n/)) {
    const fence = /^\s*(`{3,}|~{3,})/.exec(raw);
    if (openFence === undefined) {
      if (fence !== null) {
        fences += 1;
        openFence = fence[1][0];
        continue;
      }
    } else {
      if (fence !== null && fence[1][0] === openFence) openFence = undefined;
      continue;
    }
    const heading = /^(#{1,6})\s+(.+?)\s*#*\s*$/.exec(raw);
    if (heading !== null) headings.push({ level: heading[1].length, text: heading[2].trim() });
    proseLines.push(raw.replace(INLINE_CODE, ' '));
  }
  return { headings, fences, prose: proseLines.join('\n') };
}

function countSentences(text, lang) {
  if (lang === 'zh') return (text.match(/[。！？]/g) ?? []).length;
  const scrubbed = text.replace(/\b(?:e\.g|i\.e|etc|vs|al)\./gi, (match) => match.replace('.', '\0'));
  return (scrubbed.match(/[.!?](?=\s|$)/g) ?? []).length;
}

function checkDescription(text, lang, label, errors, warnings) {
  if (DESCRIPTION_MARKUP.test(text)) {
    errors.push(`${label} must be plain text (no Markdown, links, or HTML)`);
  }
  if (text !== text.trim()) warnings.push(`${label} has leading or trailing whitespace`);
  if (/[\r\n]/.test(text)) warnings.push(`${label} should be one line`);
  if (lang === 'zh' && !CJK.test(text)) warnings.push(`${label} contains no Chinese prose`);
  const limit = DESCRIPTION_LIMITS[lang];
  if (limit !== undefined && text.length > limit) {
    warnings.push(`${label} is ${text.length} characters; keep it at most ${limit}`);
  }
  if (lang === 'en' || lang === 'zh') {
    const sentences = countSentences(text, lang);
    if (sentences < 2 || sentences > 3) {
      warnings.push(`${label} has ${sentences} sentence(s); aim for 2-3`);
    }
  }
}

function hasHeading(scan, text) {
  return scan.headings.some((heading) => heading.level === 2 && heading.text === text);
}

function sameStructure(left, right) {
  return left.headings.map((heading) => heading.level).join(',')
    === right.headings.map((heading) => heading.level).join(',')
    && left.fences === right.fences;
}

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function globToRegExp(pattern) {
  const parts = pattern.split('**');
  const source = parts
    .map((part) => part.split('*').map(escapeRegExp).join('[^/]*'))
    .join('.*');
  return new RegExp(`^${source}$`);
}

function coversFile(files, root, target) {
  if (files.includes(target)) return true;
  for (const entry of files) {
    if (typeof entry !== 'string') continue;
    const pattern = entry.replace(/^\.\//, '').replace(/\/+$/, '');
    if (pattern === '') continue;
    if (globToRegExp(pattern).test(target)) return true;
    if (!pattern.includes('*')) {
      const absolute = join(root, pattern);
      if (existsSync(absolute) && statSync(absolute).isDirectory() && target.startsWith(`${pattern}/`)) {
        return true;
      }
    }
  }
  return false;
}

function isInside(root, target) {
  const base = resolve(root);
  const absolute = resolve(target);
  return absolute === base || absolute.startsWith(`${base}${sep}`);
}

function toPosix(value) {
  return value.split(sep).join('/');
}

function findReadmeFallback(root) {
  return readdirSync(root, { withFileTypes: true })
    .some((entry) => entry.isFile() && entry.name.toLowerCase() === 'readme.md');
}

function collectImages(scan, docPath, root, label, errors, warnings, warnRemote) {
  const found = new Set();
  for (const match of scan.prose.matchAll(MARKDOWN_IMAGE)) {
    const destination = match[1].trim();
    if (/^(?:[a-z][a-z0-9+.-]*:)?\/\//i.test(destination)) {
      if (warnRemote) warnings.push(`${label} references a remote image (${destination}); prefer a local file`);
      continue;
    }
    const clean = destination.split(/[?#]/)[0];
    if (clean === '') continue;
    const target = clean.startsWith('/')
      ? join(root, clean.slice(1))
      : join(dirname(docPath), clean);
    if (!isInside(root, target)) {
      errors.push(`${label} image escapes the plugin package: ${destination}`);
      continue;
    }
    if (!existsSync(target) || !statSync(target).isFile()) {
      errors.push(`${label} image is missing: ${destination}`);
      continue;
    }
    found.add(toPosix(relPath(root, target)));
  }
  return found;
}

function checkRelativeLinks(scan, label, errors) {
  for (const match of scan.prose.matchAll(MARKDOWN_LINK)) {
    const destination = match[1].trim();
    if (destination === '' || destination.startsWith('#')) continue;
    if (/^[a-z][a-z0-9+.-]*:/i.test(destination) || destination.startsWith('//')) continue;
    errors.push(`${label} has a relative Markdown link (${destination}); DSH renders it as plain text`);
  }
}

function checkInstallPin(text, label, name, version, errors, warnings) {
  if (typeof version !== 'string' || version === '') {
    warnings.push(`${label}: package.json has no version; cannot check the install pin`);
    return;
  }
  const prefix = `${INSTALL_PREFIX}${name}@`;
  const pattern = new RegExp(`${escapeRegExp(prefix)}([^\\s\`]+)`, 'g');
  const pins = [...text.matchAll(pattern)].map((match) => match[1].replace(/[.,;:)\]]+$/, ''));
  if (pins.length === 0) {
    warnings.push(`${label} has no install command for ${name} (skill default)`);
    return;
  }
  for (const pin of pins) {
    if (pin !== version) errors.push(`${label} pins ${pin} but package.json version is ${version}`);
  }
}

function checkPlugin(pluginDir) {
  const errors = [];
  const warnings = [];
  const root = resolve(pluginDir);
  const fallbackName = basename(root);
  const packagePath = join(root, 'package.json');
  if (!existsSync(packagePath) || !statSync(packagePath).isFile()) {
    errors.push('package.json is missing');
    return { name: fallbackName, errors, warnings };
  }

  const manifest = readJson(packagePath, 'package.json', errors);
  if (manifest === undefined) return { name: fallbackName, errors, warnings };
  const name = typeof manifest.name === 'string' && manifest.name !== '' ? manifest.name : fallbackName;

  const localeDir = join(root, 'locale');
  const localeFiles = existsSync(localeDir) && statSync(localeDir).isDirectory()
    ? readdirSync(localeDir).filter((file) => file.endsWith('.json')).sort()
    : [];
  for (const lang of ['en', 'zh']) {
    if (!localeFiles.includes(`${lang}.json`)) {
      warnings.push(`locale/${lang}.json is missing (skill default)`);
    }
  }

  const locales = new Map();
  for (const file of localeFiles) {
    const lang = file.slice(0, -'.json'.length);
    const locale = readJson(join(localeDir, file), `locale/${file}`, errors);
    if (locale !== undefined) locales.set(lang, locale);
  }

  const enMeta = locales.get('en')?.meta;
  if (typeof enMeta?.description === 'string' && enMeta.description.trim() !== ''
      && manifest.description !== enMeta.description) {
    errors.push('package.json description must equal locale/en.json meta.description');
  }

  const details = new Map();
  const images = new Set();
  for (const [lang, locale] of locales) {
    const label = `locale/${lang}.json`;
    const meta = locale?.meta;
    if (meta === null || typeof meta !== 'object' || Array.isArray(meta)) {
      warnings.push(`${label} has no meta object`);
      continue;
    }
    if (typeof meta.title !== 'string' || meta.title.trim() === '') {
      warnings.push(`${label} meta.title is missing`);
    }
    if (typeof meta.description !== 'string' || meta.description.trim() === '') {
      warnings.push(`${label} meta.description is missing; DSH falls back to package description`);
    } else {
      checkDescription(meta.description, lang, `${label} meta.description`, errors, warnings);
    }
    if (lang === 'zh') {
      if (typeof meta.title === 'string' && meta.title.trim() !== '' && !CJK.test(meta.title)) {
        warnings.push(`${label} meta.title contains no Chinese prose`);
      }
    }
    if (meta.detail === undefined) continue;
    if (typeof meta.detail !== 'string' || meta.detail.trim() === '') {
      errors.push(`${label} meta.detail must be a non-empty path`);
      continue;
    }
    const declared = meta.detail;
    const detailPath = resolve(root, declared);
    if (!isInside(root, detailPath)) {
      errors.push(`${label} meta.detail escapes the plugin package: ${declared}`);
      continue;
    }
    if (!existsSync(detailPath) || !statSync(detailPath).isFile()) {
      errors.push(`${label} declares meta.detail "${declared}" but that file is missing`);
      continue;
    }
    const size = statSync(detailPath).size;
    if (size > DETAIL_CAP_BYTES) {
      errors.push(`${label} meta.detail "${declared}" is ${size} bytes; DSH default cap is ${DETAIL_CAP_BYTES}`);
      continue;
    }
    const text = readText(detailPath);
    details.set(lang, { declared, path: detailPath, scan: scanMarkdown(text) });
  }

  if (details.size === 0) {
    warnings.push('no locale declares meta.detail; DSH falls back to README.md (skill default uses Detail docs)');
    if (!findReadmeFallback(root)) {
      errors.push('no locale declares meta.detail and README.md is missing; DSH has no Overview document');
    }
  } else if (locales.has('zh') && details.has('en') && locales.get('zh')?.meta?.detail === undefined) {
    warnings.push('locale/zh.json does not declare meta.detail; Chinese readers get the English fallback');
  }

  for (const [lang, detail] of details) {
    const label = detail.declared;
    const prose = detail.scan.prose.replace(/<[a-z][a-z0-9+.-]*:[^>\s]+>/gi, ' ');
    if (HTML_TAG.test(prose)) errors.push(`${label} contains raw HTML; DSH omits it`);
    checkRelativeLinks(detail.scan, label, errors);
    for (const image of collectImages(detail.scan, detail.path, root, label, errors, warnings, true)) {
      images.add(image);
    }
    for (const heading of DETAIL_HEADINGS[lang] ?? []) {
      if (!hasHeading(detail.scan, heading)) warnings.push(`${label} lacks "## ${heading}" (skill default)`);
    }
  }
  if (details.has('en') && details.has('zh') && !sameStructure(details.get('en').scan, details.get('zh').scan)) {
    const en = details.get('en').declared;
    const zh = details.get('zh').declared;
    warnings.push(`${en} and ${zh} differ in heading levels or fenced-code count (skill default)`);
  }

  const readmes = new Map();
  for (const [lang, filename] of [['en', 'README.md'], ['zh', 'README.zh.md']]) {
    const file = join(root, filename);
    if (!existsSync(file) || !statSync(file).isFile()) {
      warnings.push(`${filename} is missing (skill default)`);
      continue;
    }
    const text = readText(file);
    const scan = scanMarkdown(text);
    readmes.set(lang, { filename, text, scan });
    for (const heading of README_HEADINGS[lang]) {
      if (!hasHeading(scan, heading)) warnings.push(`${filename} lacks "## ${heading}" (skill default)`);
    }
    checkInstallPin(text, filename, name, manifest.version, errors, warnings);
    for (const image of collectImages(scan, file, root, filename, errors, warnings, false)) {
      images.add(image);
    }
  }
  if (readmes.has('en') && readmes.has('zh') && !sameStructure(readmes.get('en').scan, readmes.get('zh').scan)) {
    warnings.push('README.md and README.zh.md differ in heading levels or fenced-code count (skill default)');
  }

  const packaged = new Set();
  for (const file of localeFiles) packaged.add(`locale/${file}`);
  for (const filename of ['README.md', 'README.zh.md']) {
    if (existsSync(join(root, filename))) packaged.add(filename);
  }
  for (const detail of details.values()) packaged.add(toPosix(relPath(root, detail.path)));
  for (const image of images) packaged.add(image);
  if (!Array.isArray(manifest.files)) {
    warnings.push('package.json has no `files` array; verify the packed package contains docs and images');
  } else {
    for (const target of [...packaged].sort()) {
      if (!coversFile(manifest.files, root, target)) {
        warnings.push(`package.json \`files\` does not cover ${target}`);
      }
    }
  }

  if (typeof manifest.homepage !== 'string' || manifest.homepage.trim() === '') {
    warnings.push('package.json homepage is missing; npm links to the repository URL (skill default: plugin README)');
  }

  return { name, errors, warnings };
}

function main() {
  const options = parseArgs(process.argv.slice(2));
  if (options.help) {
    usage();
    return;
  }
  let errorsTotal = 0;
  let warningsTotal = 0;
  let failed = 0;
  for (const dir of options.dirs) {
    const result = checkPlugin(dir);
    for (const message of result.errors) console.error(`${result.name}: error: ${message}`);
    for (const message of result.warnings) console.warn(`${result.name}: warning: ${message}`);
    errorsTotal += result.errors.length;
    warningsTotal += result.warnings.length;
    if (result.errors.length > 0 || (options.strict && result.warnings.length > 0)) failed += 1;
  }
  console.log(`check-dsh-plugin-docs: ${options.dirs.length} plugin(s), ${errorsTotal} error(s), ${warningsTotal} warning(s)`);
  if (failed > 0) process.exitCode = 1;
}

main();
