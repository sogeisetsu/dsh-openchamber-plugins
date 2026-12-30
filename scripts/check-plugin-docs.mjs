#!/usr/bin/env node
/**
 * Check every plugin's bilingual documentation against docs/plugin-docs.md.
 *
 * Hard errors cover missing files, locale metadata, package metadata, `files`
 * inclusion, matching English/Chinese heading and code-fence structure, the
 * install command pins, the Detail License line, links/HTML in Detail, and
 * referenced relative images. Warnings cover the description, Detail and
 * README size budgets and README tables of contents.
 *
 * Zero dependencies, Node >= 22. Run from the repository root:
 *   node scripts/check-plugin-docs.mjs [--root <dir>] [--only <bundle>] [--strict]
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative as relativePath, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const defaultRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const CJK = /[\u3400-\u9fff]/;
const DETAIL_FILES = { en: 'docs/DETAIL.md', zh: 'docs/DETAIL.zh.md' };
const REQUIRED_README_SECTIONS = {
  en: ['Requirements and compatibility', 'Install', 'Usage', 'License'],
  zh: ['环境要求与兼容性', '安装', '使用', '许可证'],
};
const REQUIRED_DETAIL_SECTIONS = {
  en: ['Features', 'License'],
  zh: ['功能', '许可证'],
};
const DESCRIPTION_MARKUP = /!\[|\]\(|\*\*|__|~~|`|<[A-Za-z!/][^>]*>|^#{1,6}\s/m;
const INLINE_CODE = /`[^`]*`/g;
const HTML_TAG = /<[A-Za-z!/][^>]*>/;
const MARKDOWN_LINK = /(?<!!)\[[^\]]*\]\(([^)]*)\)/g;
const MARKDOWN_IMAGE = /!\[[^\]]*\]\(([^)\s]+)(?:\s+[^)]*)?\)/g;
const INSTALL_PREFIX = 'dsh plugin --profile <profile> add ';

function fail(message) {
  console.error(`check-plugin-docs: ${message}`);
  process.exit(1);
}

function parseArgs(argv) {
  const options = { root: defaultRoot, only: undefined, strict: false, help: false };
  for (let index = 0; index < argv.length; index += 1) {
    const value = argv[index];
    if (value === '--help' || value === '-h') {
      options.help = true;
    } else if (value === '--strict') {
      options.strict = true;
    } else if (value === '--root' || value === '--only') {
      index += 1;
      if (index >= argv.length) fail(`${value} requires a value`);
      if (value === '--root') options.root = resolve(argv[index]);
      else options.only = argv[index];
    } else if (value.startsWith('--root=')) {
      options.root = resolve(value.slice('--root='.length));
    } else if (value.startsWith('--only=')) {
      options.only = value.slice('--only='.length);
    } else {
      fail(`unknown argument: ${value}`);
    }
  }
  return options;
}

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function globToRegExp(pattern) {
  const parts = pattern.split('**');
  const source = parts.map((part) => part.split('*').map(escapeRegExp).join('[^/]*')).join('.*');
  return new RegExp(`^${source}$`);
}

function readText(file) {
  return readFileSync(file, 'utf8');
}

function readJson(file, label, errors) {
  if (!existsSync(file)) {
    errors.push(`${label} is missing`);
    return undefined;
  }
  try {
    return JSON.parse(readText(file));
  } catch (error) {
    errors.push(`${label} is not valid JSON: ${error.message}`);
    return undefined;
  }
}

/** Headings and code fences outside fenced blocks; inline code is blanked for prose scans. */
function scanMarkdown(text) {
  const headings = [];
  const proseLines = [];
  let fences = 0;
  let openFence = undefined;
  for (const raw of text.split(/\r?\n/)) {
    const fence = /^\s*(`{3,}|~{3,})/.exec(raw);
    if (openFence === undefined) {
      if (fence !== null) {
        fences += 1;
        openFence = fence[1][0];
        continue;
      }
    } else {
      if (fence !== null && fence[1][0] === openFence) {
        openFence = undefined;
        continue;
      }
      continue;
    }
    const heading = /^(#{1,6})\s+(.+?)\s*#*\s*$/.exec(raw);
    if (heading !== null) headings.push({ level: heading[1].length, text: heading[2].trim() });
    proseLines.push(raw.replace(INLINE_CODE, ' '));
  }
  return { headings, fences, prose: proseLines.join('\n') };
}

function hasHeading(scan, level, text) {
  return scan.headings.some((heading) => heading.level === level && heading.text === text);
}

function compareStructure(scanEn, scanZh) {
  const levelsEn = scanEn.headings.map((heading) => heading.level);
  const levelsZh = scanZh.headings.map((heading) => heading.level);
  return JSON.stringify(levelsEn) === JSON.stringify(levelsZh)
    && scanEn.fences === scanZh.fences;
}

function countSentences(text) {
  if (/[。！？]/.test(text)) return (text.match(/[。！？]/g) ?? []).length;
  const scrubbed = text.replace(/\b(?:e\.g|i\.e|etc|vs|al)\./gi, (match) => match.replace('.', '\u0000'));
  return (scrubbed.match(/[.!?](?=\s|$)/g) ?? []).length;
}

function checkDescription(description, label, lang, errors, warnings) {
  if (typeof description !== 'string' || description.trim() === '') {
    errors.push(`${label} is missing or empty`);
    return;
  }
  if (description !== description.trim()) errors.push(`${label} has leading or trailing whitespace`);
  if (/[\r\n]/.test(description)) errors.push(`${label} must be a single line`);
  if (DESCRIPTION_MARKUP.test(description)) errors.push(`${label} must be plain text (no Markdown, HTML, or links)`);
  if (lang === 'zh' && !CJK.test(description)) errors.push(`${label} must contain Chinese prose`);
  const sentences = countSentences(description);
  if (sentences < 2 || sentences > 3) {
    warnings.push(`${label} has ${sentences} sentence(s); aim for 2-3`);
  }
  const limit = lang === 'en' ? 450 : 240;
  if (description.length > limit) {
    warnings.push(`${label} is ${description.length} characters; aim for at most ${limit}`);
  }
}

function checkInstallPins(text, label, manifest, errors) {
  const prefix = `${INSTALL_PREFIX}${manifest.name}@`;
  if (!text.includes(`${prefix}${manifest.version}`)) {
    errors.push(`${label} lacks the install command \`${prefix}${manifest.version}\``);
  }
  const pattern = new RegExp(`${escapeRegExp(prefix)}([^\\s\`]+)`, 'g');
  for (const match of text.matchAll(pattern)) {
    if (match[1] !== manifest.version) {
      errors.push(`${label} install command pins ${match[1]}; package.json is ${manifest.version}`);
    }
  }
}

function checkFilesIncluded(files, manifestDir, required, errors) {
  if (!Array.isArray(files)) {
    errors.push('package.json has no `files` array');
    return;
  }
  const covers = (relative) => {
    if (files.includes(relative)) return true;
    for (const entry of files) {
      if (typeof entry !== 'string') continue;
      const pattern = entry.replace(/^\.\//, '').replace(/\/+$/, '');
      if (pattern === '') continue;
      if (globToRegExp(pattern).test(relative)) return true;
      if (!pattern.includes('*')) {
        const absolute = join(manifestDir, pattern);
        if (existsSync(absolute) && statSync(absolute).isDirectory()
          && relative.startsWith(`${pattern}/`)) return true;
      }
    }
    return false;
  };
  for (const relative of required) {
    if (!covers(relative)) errors.push(`package.json \`files\` does not include ${relative}`);
  }
}

function checkImagesInDetail(scan, detailPath, manifestDir, label, errors, warnings) {
  const included = [];
  for (const match of scan.prose.matchAll(MARKDOWN_IMAGE)) {
    const destination = match[1];
    if (/^(?:[a-z][a-z0-9+.-]*:)?\/\//i.test(destination)) {
      warnings.push(`${label} references a remote image (${destination}); prefer a local file`);
      continue;
    }
    const target = destination.startsWith('/')
      ? join(manifestDir, destination.slice(1))
      : join(manifestDir, dirname(detailPath), destination);
    const root = `${resolve(manifestDir)}${sep}`;
    if (!`${resolve(target)}`.startsWith(root)) {
      errors.push(`${label} image escapes the package: ${destination}`);
      continue;
    }
    if (!existsSync(target) || !statSync(target).isFile()) {
      errors.push(`${label} image is missing: ${destination}`);
      continue;
    }
    included.push(relativePath(manifestDir, target).replaceAll('\\', '/'));
  }
  return included;
}

function checkBundle(root, entry) {
  const errors = [];
  const warnings = [];
  const manifestDir = join(root, 'plugins', entry.name);
  const manifest = readJson(join(manifestDir, 'package.json'), 'package.json', errors);
  if (manifest === undefined) return { name: entry.name, errors, warnings };

  const localeEn = readJson(join(manifestDir, 'locale', 'en.json'), 'locale/en.json', errors);
  const localeZh = readJson(join(manifestDir, 'locale', 'zh.json'), 'locale/zh.json', errors);
  const metaEn = localeEn?.meta;
  const metaZh = localeZh?.meta;

  if (metaEn?.title === undefined || metaEn.title === '') errors.push('locale/en.json meta.title is missing');
  if (metaZh?.title === undefined || metaZh.title === '') errors.push('locale/zh.json meta.title is missing');
  if (metaZh?.title !== undefined && !CJK.test(metaZh.title)) {
    errors.push('locale/zh.json meta.title must contain Chinese prose');
  }
  if (metaEn?.description !== undefined && metaEn.description !== manifest.description) {
    errors.push('package.json description must equal locale/en.json meta.description');
  }
  checkDescription(metaEn?.description, 'locale/en.json meta.description', 'en', errors, warnings);
  checkDescription(metaZh?.description, 'locale/zh.json meta.description', 'zh', errors, warnings);

  const expectedDetail = { en: DETAIL_FILES.en, zh: DETAIL_FILES.zh };
  for (const lang of ['en', 'zh']) {
    const locale = lang === 'en' ? localeEn : localeZh;
    const declared = locale?.meta?.detail;
    if (declared !== expectedDetail[lang]) {
      errors.push(`locale/${lang}.json meta.detail must be "${expectedDetail[lang]}" (found ${JSON.stringify(declared)})`);
    }
  }

  const docs = {};
  const detailImages = [];
  for (const lang of ['en', 'zh']) {
    const relative = DETAIL_FILES[lang];
    const file = join(manifestDir, relative);
    if (!existsSync(file) || !statSync(file).isFile()) {
      errors.push(`${relative} is missing`);
      continue;
    }
    const text = readText(file);
    docs[lang] = { text, scan: scanMarkdown(text), relative };
    for (const heading of REQUIRED_DETAIL_SECTIONS[lang]) {
      if (!hasHeading(docs[lang].scan, 2, heading)) {
        errors.push(`${relative} lacks the required "## ${heading}" heading`);
      }
    }
    const license = docs[lang].scan.prose.split(/^##\s+(?:License|许可证)\s*$/m)[1] ?? '';
    if (!/\bMIT\b/i.test(license)) errors.push(`${relative} must state MIT under its License heading`);
    if (lang === 'zh' && !CJK.test(text)) errors.push(`${relative} must contain Chinese prose`);
    const lines = text.split(/\r?\n/).length;
    if (lines > 120) warnings.push(`${relative} is ${lines} lines; keep Detail to one or two screens`);
    if (/^##\s+(?:Install|安装)\s*$/m.test(text) || /dsh plugin\b/.test(text)) {
      warnings.push(`${relative} contains install material; keep installation in the README`);
    }
    for (const match of docs[lang].scan.prose.matchAll(MARKDOWN_LINK)) {
      errors.push(`${relative} contains a Markdown link (${match[1]}); links render as plain text in the plugin page`);
    }
    if (HTML_TAG.test(docs[lang].scan.prose)) {
      errors.push(`${relative} contains raw HTML, which the plugin page omits`);
    }
    detailImages.push(...checkImagesInDetail(docs[lang].scan, relative, manifestDir, relative, errors, warnings));
  }
  if (docs.en !== undefined && docs.zh !== undefined) {
    if (!compareStructure(docs.en.scan, docs.zh.scan)) {
      errors.push('docs/DETAIL.md and docs/DETAIL.zh.md must use the same heading levels and fenced-code count');
    }
  }

  const readmes = {};
  for (const lang of ['en', 'zh']) {
    const relative = lang === 'en' ? 'README.md' : 'README.zh.md';
    const file = join(manifestDir, relative);
    if (!existsSync(file) || !statSync(file).isFile()) {
      errors.push(`${relative} is missing`);
      continue;
    }
    const text = readText(file);
    readmes[lang] = { text, scan: scanMarkdown(text), relative };
    for (const heading of REQUIRED_README_SECTIONS[lang]) {
      if (!hasHeading(readmes[lang].scan, 2, heading)) {
        errors.push(`${relative} lacks the required "## ${heading}" heading`);
      }
    }
    if (lang === 'zh' && !CJK.test(text)) errors.push(`${relative} must contain Chinese prose`);
    checkInstallPins(text, relative, manifest, errors);
    const lines = text.split(/\r?\n/).length;
    if (lines > 150 && !/\]\(#/.test(text)) {
      warnings.push(`${relative} is ${lines} lines with no table of contents`);
    }
  }
  if (readmes.en !== undefined && readmes.zh !== undefined) {
    if (!compareStructure(readmes.en.scan, readmes.zh.scan)) {
      errors.push('README.md and README.zh.md must use the same heading levels and fenced-code count');
    }
  }

  checkFilesIncluded(manifest.files, manifestDir, [...new Set([
    'README.md', 'README.zh.md', DETAIL_FILES.en, DETAIL_FILES.zh, ...detailImages,
  ])], errors);
  return { name: entry.name, errors, warnings };
}

function main() {
  const options = parseArgs(process.argv.slice(2));
  if (options.help) {
    console.log('Usage: node scripts/check-plugin-docs.mjs [--root <dir>] [--only <bundle>] [--strict]');
    return;
  }
  const pluginsDir = join(options.root, 'plugins');
  if (!existsSync(pluginsDir)) fail(`plugins directory not found under ${options.root}`);
  let entries = readdirSync(pluginsDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && existsSync(join(pluginsDir, entry.name, 'package.json')))
    .sort((left, right) => left.name.localeCompare(right.name));
  if (options.only !== undefined) {
    entries = entries.filter((entry) => entry.name === options.only);
    if (entries.length === 0) fail(`unknown bundle: ${options.only}`);
  }
  const results = entries.map((entry) => checkBundle(options.root, entry));
  const errors = results.reduce((total, result) => total + result.errors.length, 0);
  const warnings = results.reduce((total, result) => total + result.warnings.length, 0);
  for (const result of results) {
    for (const message of result.errors) console.error(`${result.name}: error: ${message}`);
    for (const message of result.warnings) console.error(`${result.name}: warning: ${message}`);
  }
  console.log(`check-plugin-docs: ${results.length} bundle(s), ${errors} error(s), ${warnings} warning(s)`);
  if (errors > 0 || (options.strict && warnings > 0)) process.exit(1);
}

main();
