    /* ------------------------------------------------------------------ *
     * Fonts. Eleven OFL families ship with the plugin; the Host serves     *
     * them from /style-switcher/assets/fonts and lists installed fonts     *
     * on this machine. Open-source families that are not bundled are       *
     * declared from public CDNs instead of being downloaded into the       *
     * plugin; closed-source families stay plain names in the look stacks.  *
     * One role stores exactly one of:                                      *
     *   default          follow the selected look                          *
     *   builtin:<id>     one bundled family                                *
     *   system:<family>  an installed family, or a typed family name       *
     * ------------------------------------------------------------------ */

    const FONT_FACE_VERSION = '1.7.0';
    const ASSET_VERSION = '1.4.6';

    const FONT_FACES = [
      { family: 'Fusion Pixel 12px Mono zh-Hans', file: 'fusion-pixel-12px-mono-zh-hans.woff2', weight: 400 },
      { family: 'Noto Sans SC', file: 'noto-sans-sc-400.woff2', weight: 400 },
      { family: 'Noto Sans SC', file: 'noto-sans-sc-500.woff2', weight: 500 },
      { family: 'Noto Serif SC', file: 'noto-serif-sc-400.woff2', weight: 400 },
      { family: 'Inter', file: 'inter-400.woff2', weight: 400 },
      { family: 'Inter', file: 'inter-500.woff2', weight: 500 },
      { family: 'Inter', file: 'inter-600.woff2', weight: 600 },
      { family: 'IBM Plex Sans', file: 'ibm-plex-sans-400.woff2', weight: 400 },
      // The headings role draws at weight 600, and a 400-only family would be
      // synthesised into a fake bold. The `ibm` look is built on IBM Plex Sans,
      // so it carries the real SemiBold steps instead.
      { family: 'IBM Plex Sans', file: 'ibm-plex-sans-500.woff2', weight: 500 },
      { family: 'IBM Plex Sans', file: 'ibm-plex-sans-600.woff2', weight: 600 },
      { family: 'Lexend', file: 'lexend-400.woff2', weight: 400 },
      { family: 'Atkinson Hyperlegible', file: 'atkinson-hyperlegible-400.woff2', weight: 400 },
      { family: 'JetBrains Mono', file: 'jetbrains-mono-400.woff2', weight: 400 },
      { family: 'Fira Code', file: 'fira-code-400.woff2', weight: 400 },
      { family: 'IBM Plex Mono', file: 'ibm-plex-mono-400.woff2', weight: 400 },
      { family: 'Source Code Pro', file: 'source-code-pro-400.woff2', weight: 400 },
    ];

    const LOCAL_FONT_CSS = FONT_FACES.map(function (face) {
      return '@font-face{font-family:"' + face.family + '";font-style:normal;font-weight:' + face.weight
        + ';font-display:swap;src:url("style-switcher/assets/fonts/' + face.file + '?v=' + FONT_FACE_VERSION + '") format("woff2")}';
    }).join('\n');

    /*
     * Open-source families the plugin does not bundle. They are fetched at
     * runtime from public CDNs and never copied into the package. Families
     * already present in FONT_FACES (Noto Sans SC, Noto Serif SC, Fira Code,
     * JetBrains Mono, Inter, IBM Plex Sans/Mono, Fusion Pixel) stay local and
     * are not fetched a second time.
     *
     * The @import rules must come before every other rule in the stylesheet,
     * so plugin.js prepends REMOTE_FONT_IMPORTS before STYLESHEET.
     */
    const REMOTE_FONT_IMPORTS = [
      // Sarasa Mono SC, split into unicode-range woff2 slices.
      'https://cdn.jsdelivr.net/npm/rune-ui-font@0.2.1/sarasa-mono-sc.css',
      // DM Sans and Source Serif 4, Latin subsets.
      'https://cdn.jsdelivr.net/npm/@fontsource/dm-sans@5.3.1/400.css',
      'https://cdn.jsdelivr.net/npm/@fontsource/dm-sans@5.3.1/600.css',
      'https://cdn.jsdelivr.net/npm/@fontsource/source-serif-4@5.3.2/400.css',
      'https://cdn.jsdelivr.net/npm/@fontsource/source-serif-4@5.3.2/600.css',
      // The bundled CJK families end at 400/500 (Noto Sans SC) and 400
      // (Noto Serif SC); only their missing 600 face is fetched remotely.
      'https://cdn.jsdelivr.net/npm/@fontsource/noto-sans-sc@5.3.2/600.css',
      'https://cdn.jsdelivr.net/npm/@fontsource/noto-serif-sc@5.3.2/600.css',
      // PlemoCJK Term SC (IBM Plex Mono + IBM Plex Sans SC, SIL OFL), Regular.
      'https://cdn.jsdelivr.net/npm/plemocjk-term-sc@0.0.5/PlemoCJK-Term-SC-Regular.css',
    ].map(function (href) {
      return '@import url("' + href + '");';
    }).join('\n');

    const REMOTE_FONT_FACES = [
      // Nimbus Sans L (URW Ghostscript fonts), via cdnfonts.
      {
        family: 'Nimbus Sans L', weight: 400, format: 'woff',
        url: 'https://fonts.cdnfonts.com/s/27440/NimbusSanL-Reg.woff',
      },
      {
        family: 'Nimbus Sans L', weight: 700, format: 'woff',
        url: 'https://fonts.cdnfonts.com/s/27440/NimbusSanL-Bol.woff',
      },
      // Linux Biolinum, via the TypoPRO npm package on jsDelivr.
      {
        family: 'Linux Biolinum', weight: 400, format: 'woff',
        url: 'https://cdn.jsdelivr.net/npm/@typopro/web-linux-biolinum@3.7.5/TypoPRO-LinuxBiolinum-Regular.woff',
      },
      {
        family: 'Linux Biolinum', weight: 700, format: 'woff',
        url: 'https://cdn.jsdelivr.net/npm/@typopro/web-linux-biolinum@3.7.5/TypoPRO-LinuxBiolinum-RegularBold.woff',
      },
      // Liberation Serif (SIL OFL), via the @docx-editor.dev/fonts package.
      {
        family: 'Liberation Serif', weight: 400, format: 'truetype',
        url: 'https://cdn.jsdelivr.net/npm/@docx-editor.dev/fonts@2.46.0/assets/LiberationSerif-Regular.ttf',
      },
      {
        family: 'Liberation Serif', weight: 700, format: 'truetype',
        url: 'https://cdn.jsdelivr.net/npm/@docx-editor.dev/fonts@2.46.0/assets/LiberationSerif-Bold.ttf',
      },
      // WenQuanYi Micro Hei (Apache-2.0 / GPL with font exception).
      {
        family: 'WenQuanYi Micro Hei', weight: 400, format: 'truetype',
        url: 'https://cdn.jsdelivr.net/gh/lgnliu/wqy-microhei@main/wqy-microhei.ttf',
      },
    ];

    const REMOTE_FONT_FAMILIES = [
      'Nimbus Sans L',
      'Linux Biolinum',
      'Liberation Serif',
      'DM Sans',
      'Source Serif 4',
      'Sarasa Mono SC',
      'WenQuanYi Micro Hei',
      'PlemoCJK Term SC',
    ];

    const REMOTE_FONT_CSS = REMOTE_FONT_FACES.map(function (face) {
      return '@font-face{font-family:"' + face.family + '";font-style:normal;font-weight:' + face.weight
        + ';font-display:swap;src:url("' + face.url + '") format("' + face.format + '")}';
    }).join('\n');

    const FONT_CSS = LOCAL_FONT_CSS + '\n' + REMOTE_FONT_CSS;

    /**
     * Pickable families: bundled families, three monospace families every
     * desktop ships, and the open-source families this plugin declares from
     * remote CDNs (their faces are in REMOTE_FONT_IMPORTS / REMOTE_FONT_FACES
     * above, so they are listed here without adding font files to the bundle).
     */
    const BUILTIN_FONTS = [
      { id: 'inter', family: 'Inter', kinds: ['text'] },
      { id: 'ibm-plex-sans', family: 'IBM Plex Sans', kinds: ['text'] },
      { id: 'lexend', family: 'Lexend', kinds: ['text'] },
      { id: 'atkinson-hyperlegible', family: 'Atkinson Hyperlegible', kinds: ['text'] },
      { id: 'noto-sans-sc', family: 'Noto Sans SC', kinds: ['text'], cjk: true },
      { id: 'noto-serif-sc', family: 'Noto Serif SC', kinds: ['text', 'heading'], cjk: true },
      { id: 'fusion-pixel', family: 'Fusion Pixel 12px Mono zh-Hans', kinds: ['text', 'code', 'mono'], cjk: true },
      { id: 'jetbrains-mono', family: 'JetBrains Mono', kinds: ['code', 'mono'] },
      { id: 'fira-code', family: 'Fira Code', kinds: ['code', 'mono'] },
      { id: 'ibm-plex-mono', family: 'IBM Plex Mono', kinds: ['code', 'mono'] },
      { id: 'source-code-pro', family: 'Source Code Pro', kinds: ['code', 'mono'] },
      { id: 'cascadia-code', family: 'Cascadia Code', kinds: ['code', 'mono'] },
      { id: 'consolas', family: 'Consolas', kinds: ['code', 'mono'] },
      // Remote-declared open-source families, pickable from the custom font list.
      { id: 'nimbus-sans-l', family: 'Nimbus Sans L', kinds: ['text'] },
      { id: 'linux-biolinum', family: 'Linux Biolinum', kinds: ['text'] },
      { id: 'liberation-serif', family: 'Liberation Serif', kinds: ['text'] },
      { id: 'dm-sans', family: 'DM Sans', kinds: ['text'] },
      { id: 'source-serif-4', family: 'Source Serif 4', kinds: ['text'] },
      { id: 'wenquanyi-micro-hei', family: 'WenQuanYi Micro Hei', kinds: ['text'], cjk: true },
      { id: 'sarasa-mono-sc', family: 'Sarasa Mono SC', kinds: ['code', 'mono'], cjk: true },
      { id: 'plemocjk-term-sc', family: 'PlemoCJK Term SC', kinds: ['code', 'mono'], cjk: true },
    ];

    /**
     * Families whose ligature support is known, keyed by lower-case family name.
     *
     * This table is the only source of a yes/no answer; everything else is
     * "unknown". That is deliberate, because the browser cannot measure it. A
     * width probe sees nothing when a ligature occupies exactly the cells of the
     * characters it replaces — which is how programming ligatures are designed —
     * so it reported "no ligatures" for Cascadia Code while the code on screen
     * was visibly ligated. Font-file inspection is no better: Consolas and
     * Courier New both declare `calt`/`liga` for ordinary f‑i ligatures, so a
     * feature tag cannot separate them from a ligature-rich code face.
     *
     * Every pickable family whose kinds include `code` must appear here;
     * `scripts/check-ligatures.mjs` fails otherwise.
     */
    const LIGATURE_KNOWN = {
      'fira code': true,
      'jetbrains mono': true,
      'cascadia code': true,
      'sarasa mono sc': true,
      'ibm plex mono': false,
      'source code pro': false,
      'consolas': false,
      'cascadia mono': false,
      'courier new': false,
      'menlo': false,
      'monaco': false,
      'sf mono': false,
      'noto sans mono': false,
      'plemocjk term sc': false,
      'fusion pixel 12px mono zh-hans': false,
    };

    /** True/false when the family's ligature support is known, null when it is not. */
    function ligatureVerdict(family) {
      if (typeof family !== 'string' || family === '') return null;
      const known = LIGATURE_KNOWN[family.toLowerCase()];
      return known === undefined ? null : known;
    }

    /** CSS keywords that name a role rather than a face. */
    const GENERIC_FAMILIES = [
      'serif', 'sans-serif', 'monospace', 'cursive', 'fantasy', 'system-ui',
      'ui-serif', 'ui-sans-serif', 'ui-monospace', 'ui-rounded', 'math', 'emoji',
      '-apple-system', 'blinkmacsystemfont',
    ];

    function isGenericFamily(family) {
      return GENERIC_FAMILIES.indexOf(String(family).toLowerCase()) !== -1;
    }

    /**
     * The first real, installed family a stack names.
     *
     * Only meaningful behind a concrete head: with a role keyword in front,
     * nothing later in the stack can apply, and `familyOnDuty` reports null.
     */
    function concreteFamilyInStack(stack) {
      if (typeof stack !== 'string' || stack === '') return null;
      for (const part of stack.split(',')) {
        const family = part.trim().replace(/^["']|["']$/g, '');
        if (family === '' || isGenericFamily(family)) continue;
        if (familyAvailable(family)) return family;
      }
      return null;
    }

    /**
     * The family that will actually win in a stack, or null when it cannot be
     * named.
     *
     * A stack is a fallback chain: a family the machine does not have is skipped,
     * so the first *installed* concrete family is a fact and may be named. A role
     * keyword (`ui-monospace`, `system-ui`) is different — it always resolves, so
     * the families after it never apply, and the browser exposes no way to ask
     * which face it chose. Naming a candidate there would present a guess as a
     * fact, so this returns null and the panel says "system default" instead.
     */
    function familyOnDuty(stack) {
      if (typeof stack !== 'string' || stack === '') return null;
      const head = stack.split(',')[0].trim().replace(/^["']|["']$/g, '');
      if (head === '') return null;
      if (isGenericFamily(head)) return null;
      if (familyAvailable(head)) return head;
      return concreteFamilyInStack(stack);
    }

    const FONT_FALLBACKS = {
      text: '"Segoe UI", "Microsoft YaHei", system-ui, sans-serif',
      code: 'ui-monospace, "Cascadia Code", Consolas, "Courier New", monospace',
    };

    /*
     * Five independent font slots. Each one takes a Latin pick and an optional
     * CJK partner and composes `"Latin", "CJK", fallbacks`, so English glyphs
     * come from the first family and Chinese text falls through to the second.
     *
     * The terminal is deliberately not a slot: DSH's xterm reads its family
     * from the theme snapshot in JavaScript, so a CSS-only plugin cannot style
     * it. Settings -> General already owns that role.
     *
     * All five slots are CSS-only. The host's own font settings are read as a
     * baseline, never written: one role has one owner.
     */
    const FONT_SLOTS = ['ui', 'body', 'heading', 'sessionTitle', 'code'];
    const FONT_SLOT_KINDS = { ui: 'text', body: 'text', heading: 'text', sessionTitle: 'text', code: 'code' };
    /** Host role whose setting supplies a slot's baseline. */
    const FONT_HOST_ROLES = { ui: 'text', body: 'text', heading: 'text', sessionTitle: 'text', code: 'code' };
    const DEFAULT_FONT_PICK = Object.freeze({ latin: 'default', cjk: 'default' });
    const DEFAULT_FONT = Object.freeze({
      on: false,
      slots: Object.freeze({
        ui: DEFAULT_FONT_PICK,
        body: DEFAULT_FONT_PICK,
        heading: DEFAULT_FONT_PICK,
        sessionTitle: DEFAULT_FONT_PICK,
        code: DEFAULT_FONT_PICK,
      }),
      ligatures: null,
      codeWeight: 0,
      sessionTitleWeight: 0,
    });

    /**
     * The host's current font lists, read-only. `''` means the host's built-in
     * stack is in charge; this plugin never writes these values.
     */
    let hostFontFamilies = { text: '', code: '' };
    const hostFontListeners = new Set();

    function setHostFontFamilies(next) {
      const source = next !== null && typeof next === 'object' ? next : {};
      const families = {
        text: typeof source.text === 'string' ? source.text : '',
        code: typeof source.code === 'string' ? source.code : '',
      };
      if (families.text === hostFontFamilies.text && families.code === hostFontFamilies.code) return;
      hostFontFamilies = families;
      for (const listener of Array.from(hostFontListeners)) {
        try {
          listener(families);
        } catch (_error) {
          // One broken subscriber must not stop the others.
        }
      }
    }

    /**
     * The host's built-in stack for a slot, read from the variables DSH owns.
     * Falling back to the plugin constant keeps the panel honest in a document
     * that has not installed the host stylesheet (tests, a detached node).
     */
    function hostDefaultStack(slot) {
      const kind = FONT_SLOT_KINDS[slot] || 'text';
      try {
        if (typeof document !== 'undefined' && document.documentElement !== null) {
          const name = kind === 'code' ? '--dsh-font-family-code-default' : '--dsh-font-family-text-default';
          const value = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
          if (value !== '') return value;
        }
      } catch (_error) {
        // A missing document or computed style falls through to the constant.
      }
      return FONT_FALLBACKS[kind];
    }

    /** The host's effective stack for a slot: user list first, built-in stack after it. */
    function hostStack(slot) {
      const list = hostFontFamilies[FONT_HOST_ROLES[slot] || 'text'];
      const fallback = hostDefaultStack(slot);
      return typeof list === 'string' && list !== '' ? list + ', ' + fallback : fallback;
    }

    /** The CSS stack a look supplies for a slot, or null when it has none. */
    function lookStack(slot, look) {
      if (look === null || look === undefined) return null;
      const fonts = look.fonts;
      const stack = fonts !== null && typeof fonts === 'object' ? fonts[slot] : null;
      return typeof stack === 'string' && stack !== '' ? stack : null;
    }

    /**
     * Resolve one slot to the stack that is actually in charge, plus its owner.
     *
     * Precedence is one-directional and shared by the stylesheet and the panel:
     * an explicit pick, then the look's own face, then the host setting, then
     * the host's built-in stack. The panel must never invent a second answer.
     */
    function resolveSlot(slot, font, look) {
      const source = font !== null && typeof font === 'object' ? font : DEFAULT_FONT;
      const pick = source.on === true && source.slots !== null && typeof source.slots === 'object'
        ? source.slots[slot]
        : null;
      const custom = pick !== null && pick !== undefined ? fontStack(slot, pick) : null;
      if (custom !== null) return { stack: custom, source: 'custom' };
      const fromLook = lookStack(slot, look);
      if (fromLook !== null) return { stack: fromLook, source: 'look' };
      if (hostFontFamilies[FONT_HOST_ROLES[slot] || 'text'] !== '') {
        return { stack: hostStack(slot), source: 'host' };
      }
      return { stack: hostDefaultStack(slot), source: 'default' };
    }

    const FAMILY_MAX_LENGTH = 120;

    function sanitizeFamily(value) {
      return String(value === undefined || value === null ? '' : value)
        .replace(/["'\\<>\r\n\t]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, FAMILY_MAX_LENGTH);
    }

    /** Coerce one stored role value into the accepted triple. */
    function fontValueOf(value) {
      if (typeof value !== 'string') return 'default';
      if (value.indexOf('builtin:') === 0) {
        const id = value.slice('builtin:'.length);
        return BUILTIN_FONTS.some(function (font) { return font.id === id; }) ? 'builtin:' + id : 'default';
      }
      if (value.indexOf('system:') === 0) {
        const family = sanitizeFamily(value.slice('system:'.length));
        return family === '' ? 'default' : 'system:' + family;
      }
      return 'default';
    }

    /** True when the font override carries no opinion at all. */
    function fontIsDefault(font) {
      const value = normalizeFont(font);
      if (value.on || value.ligatures !== null || value.codeWeight !== 0 || value.sessionTitleWeight !== 0) return false;
      for (const slot of FONT_SLOTS) {
        if (value.slots[slot].latin !== 'default' || value.slots[slot].cjk !== 'default') return false;
      }
      return true;
    }

    function normalizeWeight(value) {
      const weight = Number(value);
      if (!Number.isFinite(weight) || weight <= 0) return 0;
      return Math.min(700, Math.max(300, Math.round(weight / 100) * 100));
    }

    function normalizeFont(value) {
      const source = value !== null && typeof value === 'object' ? value : {};
      const stored = source.slots !== null && typeof source.slots === 'object' ? source.slots : null;
      const slots = {};
      for (const slot of FONT_SLOTS) {
        let raw = stored !== null && stored[slot] !== null && typeof stored[slot] === 'object' ? stored[slot] : null;
        // A v5 entry predates the split between body headings and the session
        // title: its heading pick was also painted on the header title, so seed
        // the new slot from it once to keep that saved appearance.
        if (raw === null && slot === 'sessionTitle' && stored !== null
          && stored.heading !== null && typeof stored.heading === 'object') {
          raw = stored.heading;
        }
        // v3 stored one family per role; read it as that slot's Latin pick.
        const legacy = slot === 'code' ? source.code : source.text;
        slots[slot] = {
          latin: fontValueOf(raw !== null ? raw.latin : legacy),
          cjk: fontValueOf(raw !== null ? raw.cjk : 'default'),
        };
      }
      return {
        on: source.on === true,
        slots: slots,
        ligatures: source.ligatures === true ? true : source.ligatures === false ? false : null,
        codeWeight: normalizeWeight(source.codeWeight),
        sessionTitleWeight: normalizeWeight(source.sessionTitleWeight),
      };
    }

    /** Family name behind one stored pick, or null for "follow the look". */
    function familyOfValue(value) {
      const normalized = fontValueOf(value);
      if (normalized.indexOf('builtin:') === 0) {
        const id = normalized.slice('builtin:'.length);
        const font = BUILTIN_FONTS.filter(function (item) { return item.id === id; })[0];
        return font === undefined ? null : font.family;
      }
      if (normalized.indexOf('system:') === 0) {
        const family = sanitizeFamily(normalized.slice('system:'.length));
        return family === '' ? null : family;
      }
      return null;
    }

    /** CSS font-family stack for one slot pick, or null for "follow the look". */
    function fontStack(slot, pick) {
      const value = pick !== null && typeof pick === 'object' ? pick : {};
      const families = [];
      for (const family of [familyOfValue(value.latin), familyOfValue(value.cjk)]) {
        if (family === null || families.indexOf(family) !== -1) continue;
        families.push(family);
      }
      if (families.length === 0) return null;
      const fallback = FONT_FALLBACKS[FONT_SLOT_KINDS[slot] || 'text'];
      return families.map(function (family) { return '"' + family.replace(/"/g, '') + '"'; }).join(', ') + ', ' + fallback;
    }

    /** True when an installed family name looks like a CJK face. */
    const CJK_FAMILY = /(?:cjk|\bsc\b|\btc\b|\bjp\b|\bkr\b|han|song|sung|hei|kai|ming|gothic|mincho|gungsuh|batang|malgun|yahei|jhenghei|dengxian|simsun|simhei|kaiti|fangsong|pingfang|noto\s+(?:sans|serif)\s+(?:sc|tc|jp|kr)|source\s+han|宋|黑|楷|仿宋|雅黑|思源|像素|缝合)/iu;

    function looksLikeCjk(family) {
      return CJK_FAMILY.test(family);
    }

    /**
     * True when this machine can really draw with `family`.
     *
     * `document.fonts.check()` cannot answer this for installed faces: an unknown
     * family there is not an error, it merely falls through, so the call reports
     * success for families that do not exist. Width measurement can tell — text
     * set in a missing family renders with the next fallback, so its advance width
     * equals the generic font's. The answer is cached per family, and anything the
     * probe cannot decide counts as available so a failed probe never hides a
     * working font.
     */
    const familyProbe = new Map();

    function familyAvailable(family) {
      if (typeof family !== 'string' || family === '') return false;
      // A family this bundle ships is declared by the stylesheet, so it is
      // available by definition. The width probe cannot see it before the webfont
      // has been used once, and reporting it missing made a pixel-font look claim
      // it was drawing with the system Chinese face.
      for (const bundled of BUILTIN_FONTS) {
        if (bundled.family === family) return true;
      }
      // Families in REMOTE_FONT_FACES / REMOTE_FONT_IMPORTS are declared by
      // the stylesheet as well, so they count as available without a probe.
      if (REMOTE_FONT_FAMILIES.indexOf(family) !== -1) return true;
      if (familyProbe.has(family)) return familyProbe.get(family);
      let answer = true;
      try {
        if (typeof document === 'undefined' || document.body === null) return answer;
        const canvas = document.createElement('canvas');
        const context = canvas.getContext('2d');
        if (context === null) return answer;
        const sample = 'mmmwwwiiiWWWMMM 中文测试 0123';
        context.font = '40px monospace';
        const base = context.measureText(sample).width;
        context.font = '40px "' + family.replace(/"/g, '') + '", monospace';
        const measured = context.measureText(sample).width;
        answer = Math.abs(measured - base) > 0.5;
      } catch (_error) {
        answer = true;
      }
      familyProbe.set(family, answer);
      return answer;
    }

    /**
     * Families offered for one picker. The slot kind keeps the code picker on
     * families built for it, while a Chinese face stays a legitimate
     * primary for a text slot (it covers Latin as well). Latin families are
     * listed first because that is what most drafts use.
     */
    function fontOptions(slot, systemFonts) {
      const kind = FONT_SLOT_KINDS[slot] || 'text';
      const rank = function (isCjk) {
        return isCjk ? 1 : 0;
      };
      const byRank = function (left, right) {
        return left.rank - right.rank;
      };
      const bundled = BUILTIN_FONTS.filter(function (font) {
        return font.kinds.indexOf(kind) !== -1 || font.cjk === true;
      }).map(function (font) {
        return {
          value: 'builtin:' + font.id,
          family: font.family,
          label: fontLabel(font),
          rank: rank(font.cjk === true),
        };
      }).sort(byRank);
      const system = (systemFonts || []).map(function (family) {
        return { value: 'system:' + family, family: family, label: family, rank: rank(looksLikeCjk(family)) };
      }).sort(byRank);
      return { builtin: bundled, system: system };
    }

    /**
     * Compose the override layer from two independent picks. A null pick means
     * "host default": that scheme receives the untouched alias value so the
     * other scheme can still carry its own style. Fonts are not part of this
     * layer any more: the slots drive CSS and the host's own font settings.
     */
    function buildLayerTokens(lightStyle, darkStyle) {
      const light = tokensForScheme(lightStyle, 'light');
      const dark = tokensForScheme(darkStyle, 'dark');
      const names = new Set(Object.keys(DEFAULT_TOKENS));
      if (light !== null) for (const name of Object.keys(light)) names.add(name);
      if (dark !== null) for (const name of Object.keys(dark)) names.add(name);
      const layer = {};
      for (const name of names) {
        const fallback = DEFAULT_TOKENS[name];
        // A token this plugin derives but the host snapshot does not carry (the
        // Shiki variables, for instance) has no host default: reuse the value of
        // whichever side is styled instead of reading `undefined.light`.
        const lightValue = light !== null && light[name] !== undefined
          ? light[name]
          : fallback !== undefined
            ? fallback.light
            : dark !== null ? dark[name] : undefined;
        const darkValue = dark !== null && dark[name] !== undefined
          ? dark[name]
          : fallback !== undefined
            ? fallback.dark
            : light !== null ? light[name] : undefined;
        if (lightValue === undefined || darkValue === undefined) continue;
        layer[name] = { light: lightValue, dark: darkValue };
      }
      return layer;
    }
