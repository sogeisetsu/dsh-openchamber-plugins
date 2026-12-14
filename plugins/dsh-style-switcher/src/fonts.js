    /* ------------------------------------------------------------------ *
     * Fonts. Eleven OFL families ship with the plugin; the Host serves     *
     * them from /style-switcher/assets and also lists the fonts installed  *
     * on this machine. One role stores exactly one of:                     *
     *   default          follow the selected look                          *
     *   builtin:<id>     one bundled family                                *
     *   system:<family>  an installed family, or a typed family name       *
     * ------------------------------------------------------------------ */

    const FONT_FACE_VERSION = '1.4.5';
    const ASSET_VERSION = '1.4.5';

    const FONT_FACES = [
      { family: 'Fusion Pixel 12px Mono zh-Hans', file: 'fusion-pixel-12px-mono-zh-hans.woff2', weight: 400 },
      { family: 'Noto Sans SC', file: 'noto-sans-sc-400.woff2', weight: 400 },
      { family: 'Noto Sans SC', file: 'noto-sans-sc-500.woff2', weight: 500 },
      { family: 'Noto Serif SC', file: 'noto-serif-sc-400.woff2', weight: 400 },
      { family: 'Inter', file: 'inter-400.woff2', weight: 400 },
      { family: 'IBM Plex Sans', file: 'ibm-plex-sans-400.woff2', weight: 400 },
      { family: 'Lexend', file: 'lexend-400.woff2', weight: 400 },
      { family: 'Atkinson Hyperlegible', file: 'atkinson-hyperlegible-400.woff2', weight: 400 },
      { family: 'JetBrains Mono', file: 'jetbrains-mono-400.woff2', weight: 400 },
      { family: 'Fira Code', file: 'fira-code-400.woff2', weight: 400 },
      { family: 'IBM Plex Mono', file: 'ibm-plex-mono-400.woff2', weight: 400 },
      { family: 'Source Code Pro', file: 'source-code-pro-400.woff2', weight: 400 },
    ];

    const FONT_CSS = FONT_FACES.map(function (face) {
      return '@font-face{font-family:"' + face.family + '";font-style:normal;font-weight:' + face.weight
        + ';font-display:swap;src:url("style-switcher/assets/' + face.file + '?v=' + FONT_FACE_VERSION + '") format("woff2")}';
    }).join('\n');

    /** Bundled families, plus three monospace families every desktop ships. */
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
     * Every bundled family whose kinds include `code` must appear here;
     * `scripts/check-ligatures.mjs` fails otherwise.
     */
    const LIGATURE_KNOWN = {
      'fira code': true,
      'jetbrains mono': true,
      'cascadia code': true,
      'ibm plex mono': false,
      'source code pro': false,
      'consolas': false,
      'cascadia mono': false,
      'courier new': false,
      'menlo': false,
      'monaco': false,
      'sf mono': false,
      'noto sans mono': false,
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
      mono: 'ui-monospace, "Cascadia Code", Consolas, "Courier New", monospace',
    };

    /*
     * Five independent font slots. Each one takes a Latin pick and an optional
     * CJK partner and composes `"Latin", "CJK", fallbacks`, so English glyphs
     * come from the first family and Chinese text falls through to the second.
     * The first three slots that map to a native role are mirrored into the
     * host's own font settings (see syncNativeFonts); the rest are CSS-only.
     */
    const FONT_SLOTS = ['ui', 'body', 'heading', 'code', 'terminal'];
    const FONT_SLOT_KINDS = { ui: 'text', body: 'text', heading: 'text', code: 'code', terminal: 'mono' };
    const FONT_NATIVE_ROLES = { ui: 'text', code: 'code', terminal: 'terminal' };
    /** Reverse of {@link FONT_NATIVE_ROLES}: native role → the slot that owns it. */
    const NATIVE_SLOT_OF = { text: 'ui', code: 'code', terminal: 'terminal' };
    const DEFAULT_FONT_PICK = Object.freeze({ latin: 'default', cjk: 'default' });
    const DEFAULT_FONT = Object.freeze({
      on: false,
      slots: Object.freeze({
        ui: DEFAULT_FONT_PICK,
        body: DEFAULT_FONT_PICK,
        heading: DEFAULT_FONT_PICK,
        code: DEFAULT_FONT_PICK,
        terminal: DEFAULT_FONT_PICK,
      }),
      ligatures: null,
      codeWeight: 0,
    });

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
      if (value.on || value.ligatures !== null || value.codeWeight !== 0) return false;
      for (const slot of FONT_SLOTS) {
        if (value.slots[slot].latin !== 'default' || value.slots[slot].cjk !== 'default') return false;
      }
      return true;
    }

    function normalizeCodeWeight(value) {
      const weight = Number(value);
      if (!Number.isFinite(weight) || weight <= 0) return 0;
      return Math.min(700, Math.max(300, Math.round(weight / 100) * 100));
    }

    function normalizeFont(value) {
      const source = value !== null && typeof value === 'object' ? value : {};
      const stored = source.slots !== null && typeof source.slots === 'object' ? source.slots : null;
      const slots = {};
      for (const slot of FONT_SLOTS) {
        const raw = stored !== null && stored[slot] !== null && typeof stored[slot] === 'object' ? stored[slot] : null;
        // v3 stored one family per role; read it as that slot's Latin pick.
        const legacy = slot === 'code' ? source.code : slot === 'terminal' ? source.terminal : source.text;
        slots[slot] = {
          latin: fontValueOf(raw !== null ? raw.latin : legacy),
          cjk: fontValueOf(raw !== null ? raw.cjk : 'default'),
        };
      }
      return {
        on: source.on === true,
        slots: slots,
        ligatures: source.ligatures === true ? true : source.ligatures === false ? false : null,
        codeWeight: normalizeCodeWeight(source.codeWeight),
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
     * The CJK family a look's stack actually resolves to: the first CJK-looking
     * family in the stack that this machine has installed.
     *
     * Naming the first CJK *name* was wrong. A stack may lead with a macOS-only
     * face ("PingFang SC") that Windows silently skips, so the panel labelled a
     * font that never drew a glyph while the reader believed it was in effect.
     */
    function installedCjkFamily(stack) {
      if (typeof stack !== 'string' || stack === '') return null;
      for (const part of stack.split(',')) {
        const family = part.trim().replace(/^["']|["']$/g, '');
        if (family === '' || !looksLikeCjk(family)) continue;
        if (familyAvailable(family)) return family;
      }
      return null;
    }

    /**
     * Families offered for one picker. Both pickers list the same faces: the
     * primary and the CJK fallback are roles, not scripts, so a Chinese face is a
     * legitimate primary (it covers Latin as well) and a Latin face is a
     * legitimate fallback. Only the order prefers one side; the slot kind still
     * keeps the code and terminal pickers on families built for them.
     */
    function fontOptions(slot, cjkOnly, systemFonts) {
      const kind = FONT_SLOT_KINDS[slot] || 'text';
      const rank = function (isCjk) {
        return cjkOnly ? (isCjk ? 0 : 1) : isCjk ? 1 : 0;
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

