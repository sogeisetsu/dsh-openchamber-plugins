// GENERATED FILE — do not edit. Built from src/ by `node scripts/build-client.mjs`.
window.__ModuleLoader__.load({
  id: 'dsh-style-switcher',
  factory(require) {
    const React = require('react');
    const h = React.createElement;
    let createPortal = null;
    try {
      const reactDom = require('react-dom');
      if (reactDom && typeof reactDom.createPortal === 'function') createPortal = reactDom.createPortal;
    } catch { /* keep the disclosure bubble inline when react-dom is unavailable */ }

    const NS = 'styleSwitcher';
    const SOURCE = 'dsh-style-switcher';
    const STORAGE_KEY = 'dsh-style-switcher.active';
    /** Legacy memory from versions that wrote DSH's own font settings; read once for migration. */
    const NATIVE_FONT_KEY = 'dsh-style-switcher.native-fonts';
    const SAFE_MODE_KEY = 'dsh-style-switcher.safe';
    const STYLE_ATTR = 'data-dsh-style';
    const FONTS_ATTR = 'data-dsh-fonts';
    const PANEL_KEY = 'style-switcher';
    /* ------------------------------------------------------------------ *
     * Small color helpers: the style header is a compact role palette, and *
     * every alias token below is derived from it, so the five looks stay   *
     * internally consistent instead of hand-tuning hundreds of hex values. *
     * ------------------------------------------------------------------ */

    function parseHex(value) {
      let text = String(value).replace('#', '');
      if (text.length === 3) text = text[0] + text[0] + text[1] + text[1] + text[2] + text[2];
      const num = parseInt(text, 16);
      return { r: (num >> 16) & 255, g: (num >> 8) & 255, b: num & 255 };
    }

    function toHex(color) {
      const part = (input) => Math.max(0, Math.min(255, Math.round(input))).toString(16).padStart(2, '0');
      return '#' + part(color.r) + part(color.g) + part(color.b);
    }

    function mix(from, to, weight) {
      const a = parseHex(from);
      const b = parseHex(to);
      return toHex({
        r: a.r + (b.r - a.r) * weight,
        g: a.g + (b.g - a.g) * weight,
        b: a.b + (b.b - a.b) * weight,
      });
    }

    function alpha(value, opacity) {
      const color = parseHex(value);
      return 'rgba(' + color.r + ', ' + color.g + ', ' + color.b + ', ' + opacity + ')';
    }

    function channel(value) {
      const unit = value / 255;
      return unit <= 0.03928 ? unit / 12.92 : Math.pow((unit + 0.055) / 1.055, 2.4);
    }

    function luminance(value) {
      const color = parseHex(value);
      return 0.2126 * channel(color.r) + 0.7152 * channel(color.g) + 0.0722 * channel(color.b);
    }

    function toLab(value) {
      const color = parseHex(value);
      const x = (channel(color.r) * 0.4124564 + channel(color.g) * 0.3575761 + channel(color.b) * 0.1804375) / 0.95047;
      const y = channel(color.r) * 0.2126729 + channel(color.g) * 0.7151522 + channel(color.b) * 0.072175;
      const z = (channel(color.r) * 0.0193339 + channel(color.g) * 0.119192 + channel(color.b) * 0.9503041) / 1.08883;
      const f = function (t) { return t > 216 / 24389 ? Math.cbrt(t) : ((24389 / 27) * t + 16) / 116; };
      return [116 * f(y) - 16, 500 * (f(x) - f(y)), 200 * (f(y) - f(z))];
    }

    function deltaE(a, b) {
      const left = toLab(a);
      const right = toLab(b);
      return Math.hypot(left[0] - right[0], left[1] - right[1], left[2] - right[2]);
    }

    /**
     * Syntax colours have to stay apart from each other: two tokens that render
     * the same colour read as "no highlighting at all". Push a colour along its
     * own lightness until it clears `minimum` from everything already used.
     */
    function distinctColor(color, taken, background, minimum) {
      const goal = minimum === undefined ? 14 : minimum;
      const farEnough = function (candidate) {
        return taken.every(function (other) { return deltaE(candidate, other) >= goal; });
      };
      if (farEnough(color)) return color;
      const towards = luminance(background) > 0.5 ? '#000000' : '#ffffff';
      let candidate = color;
      for (let step = 1; step <= 24; step += 1) {
        candidate = mix(color, towards, step / 24);
        if (farEnough(candidate)) return candidate;
      }
      // A very low-chroma palette can run out of lightness room. Borrow a hue
      // from a fixed ladder instead of collapsing to pure black.
      const anchors = ['#e05a5a', '#4fa86a', '#4f7fd8', '#c08a2a', '#a05fc0', '#2f9aa8'];
      for (let index = 0; index < anchors.length; index += 1) {
        for (const weight of [0.35, 0.55, 0.75]) {
          candidate = mix(color, anchors[index], weight);
          if (farEnough(candidate)) return candidate;
        }
      }
      return mix(color, towards, 0.9);
    }

    function readableOn(value) {
      return luminance(value) > 0.52 ? '#111310' : '#ffffff';
    }

    function contrastOn(foreground, background) {
      const high = Math.max(luminance(foreground), luminance(background));
      const low = Math.min(luminance(foreground), luminance(background));
      return (high + 0.05) / (low + 0.05);
    }

    /**
     * Lift a low-emphasis text colour toward the ink until it clears `target`
     * against `background`. Dark mode needs it: the host itself ships a readable
     * secondary ladder there, and several looks had carried light-mode steps
     * into their dark palette. Light mode only enforces a floor, so a quiet
     * "paper" look keeps the character it was designed for.
     */
    function ensureContrast(color, background, ink, target) {
      if (contrastOn(color, background) >= target) return color;
      let candidate = color;
      for (let step = 1; step <= 20; step += 1) {
        candidate = mix(color, ink, step / 20);
        if (contrastOn(candidate, background) >= target) return candidate;
      }
      return candidate;
    }

    /**
     * The same floor for a status colour, but along its own hue: blend toward
     * black on a light surface and toward white on a dark one, so a warning
     * stays yellow instead of turning grey.
     */
    function ensureStateContrast(color, background, target) {
      const goal = target === undefined ? 3 : target;
      if (contrastOn(color, background) >= goal) return color;
      const towards = luminance(background) > 0.5 ? '#000000' : '#ffffff';
      let candidate = color;
      for (let step = 1; step <= 20; step += 1) {
        candidate = mix(color, towards, step / 20);
        if (contrastOn(candidate, background) >= goal) return candidate;
      }
      return candidate;
    }

    /* ------------------------------------------------------------------ *
     * The six base looks. Each carries a light and a dark palette so the   *
     * user's light/dark/system preference keeps working; the named roles   *
     * are expanded into every alias token by modeTokens(). A look's        *
     * `fonts` object may define any of the five font slots independently:  *
     * ui, body, heading, sessionTitle and code. A missing slot leaves the  *
     * host baseline in charge.                                             *
     * ------------------------------------------------------------------ */

    const BASE_STYLES = [
      {
        id: 'minimal',
        shadow: 'soft',
        radiusScale: { xs: 2, sm: 3, md: 4, lg: 6, xl: 8, panel: 10 },
        light: {
          dark: false,
          bg: '#fdfdfc', surface: '#f6f6f4', surface2: '#efefec', surface3: '#e7e7e3',
          ink: '#1a1a18', ink2: '#4a4a46', ink3: '#6e6e68', caption: '#9b9b94',
          accent: '#2f6feb', accent2: '#7a4fe0',
          success: '#2e9e5b', warn: '#b8801f', error: '#d14343', idle: '#c2c2bc',
          primaryFill: '#1a1a18', onPrimary: '#ffffff',
          codeBg: '#f4f4f2', inlineCodeBg: '#ecece8', module: '#f2f2ef',
        },
        dark: {
          dark: true,
          bg: '#141416', surface: '#1b1b1e', surface2: '#222226', surface3: '#2a2a2f',
          ink: '#ececee', ink2: '#b9b9be', ink3: '#8c8c93', caption: '#63636a',
          accent: '#8fb4ff', accent2: '#b99bff',
          success: '#5fd08a', warn: '#e8c06a', error: '#ff8080', idle: '#3a3a40',
          primaryFill: '#ececee', onPrimary: '#141416',
          codeBg: '#101012', inlineCodeBg: '#26262b', module: '#1f1f23',
        },
      },
      {
        id: 'neon',
        shadow: 'glow',
        radiusScale: { xs: 8, sm: 12, md: 16, lg: 20, xl: 24, panel: 30 },
        light: {
          dark: false,
          bg: '#f4f2ff', surface: '#fbfaff', surface2: '#eae6ff', surface3: '#ddd6ff',
          ink: '#1b1240', ink2: '#3b2f6e', ink3: '#5c4f93', caption: '#7f74ab',
          // The neon identity is a cyan/magenta pair, but cyan only reads on a
          // dark canvas: #22e0ff measures 1.44:1 on this look's light page and
          // looks like a dirty wash rather than a glow. Light mode therefore
          // keeps the same pair one octave down — violet #6c2bff and fuchsia
          // #a21caf, both above 4.5:1 — while dark mode keeps the cyan.
          accent: '#6c2bff', accent2: '#a21caf',
          success: '#1fae83', warn: '#c07a00', error: '#d63c76', idle: '#c3bce0',
          primaryFill: '#6c2bff', onPrimary: '#ffffff',
          codeBg: '#f0edff', inlineCodeBg: '#cfbcff', module: '#efeaff',
        },
        dark: {
          dark: true,
          bg: '#17141f', surface: '#1d1a2a', surface2: '#241f33', surface3: '#2c2640',
          ink: '#ece9ff', ink2: '#bdb5e8', ink3: '#8f87bd', caption: '#6a6392',
          accent: '#22e0ff', accent2: '#ff4fd8',
          success: '#3ce6a4', warn: '#ffc24a', error: '#ff5c8a', idle: '#4a4466',
          primaryFill: '#22e0ff', onPrimary: '#04101a',
          codeBg: '#141120', inlineCodeBg: '#1f4a61', module: '#1a1628',
        },
      },
      {
        id: 'pixel-core',
        shadow: 'hard',
        fonts: {
          ui: '"Fusion Pixel 12px Mono zh-Hans", "SimSun", ui-monospace, monospace',
          body: '"Fusion Pixel 12px Mono zh-Hans", "SimSun", ui-monospace, monospace',
          heading: '"Fusion Pixel 12px Mono zh-Hans", "SimSun", ui-monospace, monospace',
          sessionTitle: '"Fusion Pixel 12px Mono zh-Hans", "SimSun", ui-monospace, monospace',
          code: '"Fira Code", "Sarasa Mono SC", Consolas, "Courier New", monospace',
        },
        radiusScale: { xs: 0, sm: 0, md: 0, lg: 0, xl: 0, panel: 0 },
        light: {
          dark: false,
          bg: '#f8f8f8', surface: '#ffffff', surface2: '#efefef', surface3: '#e2e2e2',
          ink: '#141414', ink2: '#3a3a3a', ink3: '#5c5c5c', caption: '#8a8a8a',
          accent: '#d03050', accent2: '#3050d0',
          success: '#2f8a46', warn: '#b07a12', error: '#c02626', idle: '#bdbdbd',
          primaryFill: '#141414', onPrimary: '#ffffff',
          codeBg: '#f0f0f0', inlineCodeBg: '#e6e6e6', module: '#f2f2f2',
        },
        dark: {
          dark: true,
          bg: '#1d1d1d', surface: '#242424', surface2: '#2b2b2b', surface3: '#333333',
          ink: '#ededed', ink2: '#c4c4c4', ink3: '#9a9a9a', caption: '#6f6f6f',
          accent: '#ff5a76', accent2: '#6a8cff',
          success: '#5ec97a', warn: '#e6b34a', error: '#ff6b6b', idle: '#4a4a4a',
          primaryFill: '#ededed', onPrimary: '#141414',
          codeBg: '#191919', inlineCodeBg: '#2c2c2c', module: '#232323',
        },
      },
      {
        id: 'github',
        shadow: 'soft',
        fonts: {
          ui: '"Noto Sans SC", sans-serif',
          body: '"Noto Sans SC", sans-serif',
          heading: '"Noto Sans SC", sans-serif',
          sessionTitle: '"Times New Roman", "Liberation Serif", "Noto Serif SC", serif',
          code: '"Fira Code", "Sarasa Mono SC", "SFMono-Regular", "SF Mono", Menlo, Consolas, "Liberation Mono", monospace',
        },
        radiusScale: { xs: 4, sm: 6, md: 8, lg: 12, xl: 16, panel: 20 },
        light: {
          dark: false,
          bg: '#ffffff', surface: '#f6f8fa', surface2: '#eaeef2', surface3: '#d0d7de',
          ink: '#1f2328', ink2: '#424a53', ink3: '#656d76', caption: '#8c959f',
          accent: '#0969da', accent2: '#8250df',
          success: '#1a7f37', warn: '#9a6700', error: '#cf222e', idle: '#d0d7de',
          primaryFill: '#1f883d', onPrimary: '#ffffff',
          codeBg: '#f6f8fa', inlineCodeBg: '#eff1f3', module: '#f6f8fa',
          syntax: {
            keyword: '#cf222e', constant: '#0550ae', string: '#0a3069', function: '#8250df',
            parameter: '#953800', comment: '#6e7781', punctuation: '#24292f',
          },
        },
        dark: {
          dark: true,
          bg: '#212a35', surface: '#27313d', surface2: '#303b48', surface3: '#3b4756',
          ink: '#e6edf3', ink2: '#b6c2d0', ink3: '#8b98a7', caption: '#6b7887',
          accent: '#58a6ff', accent2: '#bc8cff',
          success: '#3fb950', warn: '#d29922', error: '#f85149', idle: '#3d4855',
          primaryFill: '#238636', onPrimary: '#ffffff',
          codeBg: '#1b242f', inlineCodeBg: '#2c3744', module: '#252f3b',
          syntax: {
            keyword: '#ff7b72', constant: '#79c0ff', string: '#a5d6ff', function: '#d2a8ff',
            parameter: '#ffa657', comment: '#8b949e', punctuation: '#c9d1d9',
          },
          sidebarFill: '#1a232e',
        },
      },
      {
        id: 'vscode',
        shadow: 'soft',
        fonts: {
          ui: '"Noto Sans SC", system-ui, -apple-system, sans-serif',
          body: '"Noto Sans SC", system-ui, -apple-system, sans-serif',
          heading: '"Noto Sans SC", system-ui, -apple-system, sans-serif',
          sessionTitle: '"Noto Sans SC", system-ui, -apple-system, sans-serif',
          code: '"Cascadia Code", "Sarasa Mono SC", "Cascadia Mono", Consolas, "Courier New", monospace',
        },
        radiusScale: { xs: 2, sm: 4, md: 6, lg: 8, xl: 10, panel: 12 },
        light: {
          dark: false,
          bg: '#ffffff', surface: '#f3f3f3', surface2: '#ececec', surface3: '#e0e0e0',
          ink: '#333333', ink2: '#5f5f5f', ink3: '#7d7d7d', caption: '#9d9d9d',
          accent: '#005fb8', accent2: '#007acc',
          success: '#17863a', warn: '#b8891b', error: '#c72e2e', idle: '#cfcfcf',
          primaryFill: '#005fb8', onPrimary: '#ffffff',
          codeBg: '#f3f3f3', inlineCodeBg: '#eaeaea', module: '#f3f3f3',
          syntax: {
            keyword: '#0000ff', constant: '#0070c1', string: '#a31515', function: '#795e26',
            parameter: '#001080', comment: '#008000', punctuation: '#000000',
          },
        },
        dark: {
          dark: true,
          bg: '#232326', surface: '#2b2b2e', surface2: '#333336', surface3: '#3f3f43',
          ink: '#cccccc', ink2: '#b0b0b0', ink3: '#8f8f8f', caption: '#6e6e6e',
          accent: '#007acc', accent2: '#ce9178', link: '#4195ea',
          success: '#4ec9b0', warn: '#cca700', error: '#f44747', idle: '#4d4d4d',
          primaryFill: '#0e639c', onPrimary: '#ffffff',
          codeBg: '#1c1c1e', inlineCodeBg: '#313134', module: '#28282a',
          sidebarFill: '#252528',
          syntax: {
            keyword: '#569cd6', constant: '#4fc1ff', string: '#ce9178', function: '#dcdcaa',
            parameter: '#9cdcfe', comment: '#6a9955', punctuation: '#d4d4d4',
          },
        },
      },
      {
        id: 'blue',
        shadow: 'soft',
        radiusScale: { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, panel: 26 },
        light: {
          dark: false,
          bg: '#f3f7ff', surface: '#ffffff', surface2: '#e7efff', surface3: '#d6e4ff',
          ink: '#102a43', ink2: '#334e68', ink3: '#526d8a', caption: '#7b93ad',
          accent: '#1d4ed8', accent2: '#0ea5e9',
          success: '#15803d', warn: '#b45309', error: '#b91c1c', idle: '#c3d4e8',
          primaryFill: '#1d4ed8', onPrimary: '#ffffff',
          codeBg: '#eef4ff', inlineCodeBg: '#e2ecff', module: '#eaf1ff',
        },
        dark: {
          dark: true,
          bg: '#0f1c2e', surface: '#14253a', surface2: '#1a2e47', surface3: '#223a57',
          ink: '#dbeafe', ink2: '#a9c7e8', ink3: '#7fa3c9', caption: '#5f7f9f',
          accent: '#60a5fa', accent2: '#38bdf8',
          success: '#34d399', warn: '#fbbf24', error: '#f87171', idle: '#2f4a68',
          primaryFill: '#2563eb', onPrimary: '#ffffff',
          codeBg: '#0c1929', inlineCodeBg: '#1d3552', module: '#122338',
        },
      },
    ];
    /* ------------------------------------------------------------------ *
     * The twelve added looks: one comfort palette, four playful ones, two  *
     * brand homages, two cities, a newsprint paper and two workspace       *
     * palettes (IBM's Carbon, and Z.ai's ZCode). Each look may define any  *
     * of the five font slots independently; a missing slot follows the     *
     * host baseline.                                                       *
     * ------------------------------------------------------------------ */

    const ADDED_STYLES = [
      {
        id: 'eyecare',
        shadow: 'soft',
        fonts: {
          ui: '"Noto Sans SC", "Microsoft YaHei", "PingFang SC", system-ui, sans-serif',
          body: '"Noto Sans SC", "Microsoft YaHei", "PingFang SC", system-ui, sans-serif',
          heading: '"Noto Sans SC", "Microsoft YaHei", "PingFang SC", system-ui, sans-serif',
          sessionTitle: '"Noto Sans SC", "Microsoft YaHei", "PingFang SC", system-ui, sans-serif',
          code: '"Sarasa Mono SC", ui-monospace, Consolas, "Courier New", monospace',
        },
        radiusScale: { xs: 10, sm: 12, md: 14, lg: 16, xl: 18, panel: 22 },
        light: {
          dark: false,
          bg: '#dfe7d3', surface: '#e9efdf', surface2: '#d5dfc7', surface3: '#c8d4b8',
          ink: '#2c3a2c', ink2: '#46543f', ink3: '#64715a', caption: '#7f8a75',
          accent: '#4c7a4c', accent2: '#8a7a3c',
          success: '#3f8a4f', warn: '#a9761c', error: '#b0523f', idle: '#b3bfa3',
          primaryFill: '#3f6b3f', onPrimary: '#f5faf0',
          codeBg: '#d8e2ca', inlineCodeBg: '#cfdac0', module: '#e2e9d6',
          sidebarFill: '#d5e0c6',
        },
        dark: {
          dark: true,
          bg: '#1f231d', surface: '#252a22', surface2: '#2b3128', surface3: '#333a2e',
          ink: '#d9e2cf', ink2: '#b3bda8', ink3: '#8d9883', caption: '#6b7562',
          accent: '#a8c98a', accent2: '#d3b06a',
          success: '#7cc98a', warn: '#e0bd72', error: '#e08a76', idle: '#4a5442',
          primaryFill: '#a8c98a', onPrimary: '#12160f',
          codeBg: '#1a1e18', inlineCodeBg: '#262d23', module: '#22271f',
          sidebarFill: '#191d17',
        },
      },
      {
        id: 'mario',
        shadow: 'hard',
        fonts: {
          ui: '"Fusion Pixel 12px Mono zh-Hans", "Microsoft YaHei", system-ui, sans-serif',
          body: '"Fusion Pixel 12px Mono zh-Hans", "Microsoft YaHei", system-ui, sans-serif',
          heading: '"Fusion Pixel 12px Mono zh-Hans", "Microsoft YaHei", system-ui, sans-serif',
          sessionTitle: '"Fusion Pixel 12px Mono zh-Hans", "Microsoft YaHei", system-ui, sans-serif',
          code: '"Sarasa Mono SC", ui-monospace, Consolas, monospace',
        },
        radiusScale: { xs: 0, sm: 0, md: 0, lg: 0, xl: 0, panel: 0 },
        light: {
          dark: false,
          bg: '#dceeff', surface: '#eaf4ff', surface2: '#cfe4fb', surface3: '#b9d6f5',
          ink: '#101a2c', ink2: '#33455f', ink3: '#5b6f88', caption: '#8296ad',
          accent: '#c8430c', accent2: '#e6a700',
          success: '#2f8a46', warn: '#b07a12', error: '#c02626', idle: '#a9c4e2',
          primaryFill: '#1f6fd0', onPrimary: '#f4faff',
          codeBg: '#cfe6fb', inlineCodeBg: '#c3ddf6', module: '#dcecfc',
          sidebarFill: '#cfe2f7',
        },
        dark: {
          dark: true,
          bg: '#0f1b2d', surface: '#16233a', surface2: '#1d2d48', surface3: '#263956',
          ink: '#eaf2ff', ink2: '#bccbe2', ink3: '#8fa3c0', caption: '#66799a',
          accent: '#ff6b3d', accent2: '#ffd23f',
          success: '#5ec97a', warn: '#e6b34a', error: '#ff6b6b', idle: '#3c4d6b',
          primaryFill: '#ff6b3d', onPrimary: '#1a0d06',
          codeBg: '#0b1626', inlineCodeBg: '#1c2a42', module: '#142135',
          sidebarFill: '#0c1626',
        },
      },
      {
        id: 'gta',
        shadow: 'hard',
        fonts: {
          ui: 'system-ui, "Segoe UI", "Microsoft YaHei", sans-serif',
          body: 'system-ui, "Segoe UI", "Microsoft YaHei", sans-serif',
          heading: 'system-ui, "Segoe UI", "Microsoft YaHei", sans-serif',
          sessionTitle: 'system-ui, "Segoe UI", "Microsoft YaHei", sans-serif',
          code: '"JetBrains Mono", "Sarasa Mono SC", Consolas, monospace',
        },
        radiusScale: { xs: 2, sm: 3, md: 4, lg: 6, xl: 8, panel: 10 },
        light: {
          dark: false,
          bg: '#fff1e6', surface: '#fff7f0', surface2: '#ffe0cf', surface3: '#f5cdb8',
          ink: '#2a1d28', ink2: '#4f3a44', ink3: '#75585f', caption: '#9a7d80',
          accent: '#c2410c', accent2: '#7c3aed',
          success: '#2f8a46', warn: '#a9761c', error: '#b03a2e', idle: '#e0c4b0',
          primaryFill: '#a3341a', onPrimary: '#fff6ef',
          codeBg: '#ffe8d8', inlineCodeBg: '#fbdcc9', module: '#fdece0',
          sidebarFill: '#f3ddcd',
        },
        dark: {
          dark: true,
          bg: '#221826', surface: '#2a1e2f', surface2: '#33253a', surface3: '#3e2d46',
          ink: '#f7e6dc', ink2: '#cfb6b0', ink3: '#a68b90', caption: '#7d656d',
          accent: '#ff8b3d', accent2: '#ff4f8b',
          success: '#7cc98a', warn: '#e0bd72', error: '#ff7a6a', idle: '#544150',
          primaryFill: '#ff8b3d', onPrimary: '#26120a',
          codeBg: '#1b1322', inlineCodeBg: '#2c2031', module: '#241a2b',
          sidebarFill: '#1b121f',
        },
      },
      {
        id: 'sakura',
        shadow: 'soft',
        fonts: {
          ui: '"Noto Sans SC", "Microsoft YaHei", system-ui, sans-serif',
          body: '"Noto Sans SC", "Microsoft YaHei", system-ui, sans-serif',
          heading: '"Noto Sans SC", "Microsoft YaHei", system-ui, sans-serif',
          sessionTitle: '"Noto Sans SC", "Microsoft YaHei", system-ui, sans-serif',
          code: '"JetBrains Mono", "Sarasa Mono SC", Consolas, monospace',
        },
        radiusScale: { xs: 12, sm: 14, md: 16, lg: 18, xl: 20, panel: 26 },
        light: {
          dark: false,
          bg: '#fff5f8', surface: '#fffafc', surface2: '#ffe8ef', surface3: '#ffd9e4',
          ink: '#3a2430', ink2: '#5d4450', ink3: '#82666f', caption: '#a88d95',
          accent: '#d6336c', accent2: '#8a5cc7',
          success: '#2f8a4f', warn: '#a9761c', error: '#b03a3a', idle: '#f0cfd8',
          primaryFill: '#b02a5b', onPrimary: '#fff5f9',
          codeBg: '#ffe9f0', inlineCodeBg: '#fcdde7', module: '#fff0f4',
          sidebarFill: '#f7dfe8',
        },
        dark: {
          dark: true,
          bg: '#1f161b', surface: '#261b22', surface2: '#2e2029', surface3: '#382731',
          ink: '#f8e8ee', ink2: '#d4b7c2', ink3: '#aa8b96', caption: '#806670',
          accent: '#ff8fb1', accent2: '#c9a0ff',
          success: '#7cc98a', warn: '#e0bd72', error: '#e08a76', idle: '#543e49',
          primaryFill: '#ff8fb1', onPrimary: '#26121a',
          codeBg: '#191217', inlineCodeBg: '#2f222b', module: '#261b22',
          sidebarFill: '#1a1217',
        },
      },
      {
        id: 'ocean',
        shadow: 'soft',
        fonts: {
          ui: '"Noto Sans SC", "Microsoft YaHei", system-ui, sans-serif',
          body: '"Noto Sans SC", "Microsoft YaHei", system-ui, sans-serif',
          heading: '"Noto Sans SC", "Microsoft YaHei", system-ui, sans-serif',
          sessionTitle: '"Noto Sans SC", "Microsoft YaHei", system-ui, sans-serif',
          code: '"JetBrains Mono", "Sarasa Mono SC", Consolas, monospace',
        },
        radiusScale: { xs: 10, sm: 12, md: 14, lg: 16, xl: 18, panel: 24 },
        light: {
          dark: false,
          bg: '#eef7fb', surface: '#f6fbfe', surface2: '#ddeef7', surface3: '#c9e2ef',
          ink: '#0b2b3c', ink2: '#2e5163', ink3: '#547a8c', caption: '#7d9dab',
          accent: '#0e7490', accent2: '#0ea5e9',
          success: '#2f8a56', warn: '#a9761c', error: '#b03a2e', idle: '#bcd8e6',
          primaryFill: '#0f5f78', onPrimary: '#f2fbff',
          codeBg: '#e3f2fa', inlineCodeBg: '#d8ecf7', module: '#edf6fb',
          sidebarFill: '#dcecf6',
        },
        dark: {
          dark: true,
          bg: '#051620', surface: '#0a1f2c', surface2: '#0f2939', surface3: '#153548',
          ink: '#dcf1fb', ink2: '#aac9db', ink3: '#7fa2b6', caption: '#5b7d91',
          accent: '#38bdf8', accent2: '#2dd4bf',
          success: '#8ae0b0', warn: '#e0bd72', error: '#fa6a6a', idle: '#2b4b60',
          primaryFill: '#38bdf8', onPrimary: '#04121a',
          codeBg: '#061722', inlineCodeBg: '#102e40', module: '#0a2231',
          sidebarFill: '#020f17',
        },
      },
      {
        id: 'newsprint',
        shadow: 'none',
        fonts: {
          ui: '"Noto Serif SC", "Songti SC", SimSun, Georgia, serif',
          body: '"Noto Serif SC", "Songti SC", SimSun, Georgia, serif',
          heading: '"Noto Serif SC", "Songti SC", SimSun, Georgia, serif',
          sessionTitle: '"Noto Serif SC", "Songti SC", SimSun, Georgia, serif',
          code: '"IBM Plex Mono", "Sarasa Mono SC", Consolas, monospace',
        },
        radiusScale: { xs: 2, sm: 2, md: 3, lg: 4, xl: 4, panel: 6 },
        light: {
          dark: false,
          bg: '#f6f2e8', surface: '#fbf8f0', surface2: '#efe9dc', surface3: '#e3dccd',
          ink: '#1e1c18', ink2: '#453f35', ink3: '#6b6355', caption: '#938b7c',
          accent: '#8a3324', accent2: '#3c5a72',
          success: '#2f8a4f', warn: '#a9761c', error: '#b03a2e', idle: '#d6cdbb',
          primaryFill: '#2b2a26', onPrimary: '#f8f5ee',
          codeBg: '#f0ebdf', inlineCodeBg: '#e8e1d2', module: '#f2ecdf',
          sidebarFill: '#efe9db',
        },
        dark: {
          dark: true,
          bg: '#1a1917', surface: '#201f1c', surface2: '#262521', surface3: '#2e2c27',
          ink: '#ece7db', ink2: '#c6bfae', ink3: '#9d9686', caption: '#777162',
          accent: '#d98a5f', accent2: '#8fb0c8',
          success: '#7cc98a', warn: '#e0bd72', error: '#e08a76', idle: '#4a463d',
          primaryFill: '#c9c3b6', onPrimary: '#141311',
          codeBg: '#141311', inlineCodeBg: '#292722', module: '#1e1d1a',
          sidebarFill: '#131210',
        },
      },
      {
        id: 'claude',
        shadow: 'soft',
        fonts: {
          ui: '"Anthropic Sans", "Inter", "Noto Sans SC", sans-serif',
          body: '"Anthropic Sans", "Inter", "Noto Sans SC", sans-serif',
          heading: '"Anthropic Sans", "Inter", "Noto Sans SC", sans-serif',
          sessionTitle: '"Anthropic Serif", "Source Serif 4", "Noto Serif SC", serif',
          code: '"Anthropic Mono", "JetBrains Mono", "PlemoCJK Term SC", monospace',
        },
        radiusScale: { xs: 10, sm: 12, md: 16, lg: 20, xl: 24, panel: 28 },
        light: {
          dark: false,
          bg: '#fcfcfb', surface: '#ffffff', surface2: '#f9f9f7', surface3: '#f2f1ee',
          ink: '#161616', ink2: '#52514e', ink3: '#898781', caption: '#a9a7a1',
          accent: '#d97757', accent2: '#c6613f', link: '#184f95',
          success: '#3f8a4f', warn: '#a9761c', error: '#b03a2e', idle: '#d8d2c6',
          primaryFill: '#b85635', onPrimary: '#ffffff',
          codeBg: '#f7f6f3', inlineCodeBg: '#efeee9', module: '#fbfaf8',
          sidebarFill: '#f9f9f7',
          syntax: {
            keyword: '#b85635', constant: '#184f95', string: '#3f8a4f', function: '#c6613f',
            parameter: '#8a6a12', comment: '#898781', punctuation: '#52514e',
          },
        },
        dark: {
          dark: true,
          bg: '#151515', conversationBg: '#1c1c1b',
          surface: '#1a1a19', surface2: '#20201f', surface3: '#282725',
          ink: '#f0efec', ink2: '#c3c2b7', ink3: '#898781', caption: '#6e6c66',
          accent: '#d97757', accent2: '#c6613f', link: '#8ab4f8',
          success: '#7cc98a', warn: '#e0bd72', error: '#e08a76', idle: '#3a3936',
          primaryFill: '#b85635', onPrimary: '#fbfbfb',
          codeBg: '#101010', inlineCodeBg: '#222221', module: '#1a1a19',
          sidebarFill: '#111111',
          syntax: {
            keyword: '#d97757', constant: '#8ab4f8', string: '#7cc98a', function: '#e0a087',
            parameter: '#e0bd72', comment: '#898781', punctuation: '#c3c2b7',
          },
        },
      },
      {
        id: 'opencode',
        shadow: 'soft',
        fonts: {
          ui: '"Inter", "Noto Sans SC", system-ui, "Segoe UI", "Microsoft YaHei", sans-serif',
          body: '"Inter", "Noto Sans SC", system-ui, "Segoe UI", "Microsoft YaHei", sans-serif',
          heading: '"Inter", "Noto Sans SC", system-ui, "Segoe UI", "Microsoft YaHei", sans-serif',
          sessionTitle: '"Inter", "Noto Sans SC", system-ui, "Segoe UI", "Microsoft YaHei", sans-serif',
          code: '"Sarasa Mono SC", ui-monospace, Consolas, monospace',
        },
        radiusScale: { xs: 4, sm: 6, md: 8, lg: 10, xl: 12, panel: 16 },
        light: {
          dark: false,
          bg: '#ffffff', surface: '#f8f8f8', surface2: '#f2f2f2', surface3: '#eeeeee',
          ink: '#171717', ink2: '#6f6f6f', ink3: '#8f8f8f', caption: '#8f8f8f',
          accent: '#3b5cf6', accent2: '#dcde8d', link: '#3250df',
          success: '#2eaf5a', warn: '#cb9f34', error: '#d92e3c', idle: '#dcdcdc',
          primaryFill: '#3b5cf6', onPrimary: '#ffffff',
          codeBg: '#f7f7f7', inlineCodeBg: '#efefef', module: '#f5f5f5',
          sidebarFill: '#f3f3f3',
          syntax: {
            keyword: '#c83d8b', constant: '#5230c2', string: '#198b43', function: '#3b7dd8',
            parameter: '#007b80', comment: '#5c5c5c', punctuation: '#6f6f6f',
          },
        },
        dark: {
          dark: true,
          bg: '#161616', surface: '#1c1c1c', surface2: '#232323', surface3: '#2e2e2e',
          ink: '#ededed', ink2: '#a0a0a0', ink3: '#707070', caption: '#505050',
          accent: '#fab283', accent2: '#a2bcff', link: '#a2bcff',
          success: '#6bd586', warn: '#f2cf76', error: '#f17471', idle: '#3a3a3a',
          primaryFill: '#fab283', onPrimary: '#241a12',
          codeBg: '#161616', inlineCodeBg: '#262626', module: '#202020',
          sidebarFill: '#1f1f1f',
          syntax: {
            keyword: '#f799c6', constant: '#9e99f7', string: '#96e3a6', function: '#a2bcff',
            parameter: '#93e9f6', comment: '#aeaeae', punctuation: '#707070',
          },
        },
      },
      {
        id: 'jinan',
        shadow: 'soft',
        fonts: {
          ui: '"Noto Sans SC", "Microsoft YaHei", system-ui, sans-serif',
          body: '"Noto Sans SC", "Microsoft YaHei", system-ui, sans-serif',
          heading: '"Noto Sans SC", "Microsoft YaHei", system-ui, sans-serif',
          sessionTitle: '"Noto Sans SC", "Microsoft YaHei", system-ui, sans-serif',
          code: '"JetBrains Mono", ui-monospace, Consolas, monospace',
        },
        radiusScale: { xs: 10, sm: 12, md: 14, lg: 18, xl: 20, panel: 26 },
        light: {
          dark: false,
          bg: '#f0f5f2', surface: '#f8fbf8', surface2: '#e2ece7', surface3: '#d3e2dc',
          ink: '#1c3230', ink2: '#3a5450', ink3: '#5d7671', caption: '#829691',
          accent: '#2f7f78', accent2: '#7fae63',
          success: '#2f8a4f', warn: '#a9761c', error: '#b03a2e', idle: '#c3d6cf',
          primaryFill: '#246a64', onPrimary: '#f4fbf8',
          codeBg: '#e6f0eb', inlineCodeBg: '#dcebe4', module: '#ecf3ef',
          sidebarFill: '#e6efea',
        },
        dark: {
          dark: true,
          bg: '#0f1a18', surface: '#14211e', surface2: '#1a2a26', surface3: '#22342f',
          ink: '#d9ece5', ink2: '#adc9c0', ink3: '#86a49a', caption: '#647f76',
          accent: '#5fd3c0', accent2: '#a8d08a',
          success: '#7cc98a', warn: '#e0bd72', error: '#e08a76', idle: '#3f544e',
          primaryFill: '#5fd3c0', onPrimary: '#04120f',
          codeBg: '#0b1513', inlineCodeBg: '#1b2c27', module: '#12201c',
          sidebarFill: '#0d1715',
        },
      },
      {
        id: 'paris',
        shadow: 'soft',
        fonts: {
          ui: '"Noto Serif SC", Georgia, "Songti SC", serif',
          body: '"Noto Serif SC", Georgia, "Songti SC", serif',
          heading: '"Noto Serif SC", Georgia, "Songti SC", serif',
          sessionTitle: '"Noto Serif SC", Georgia, "Songti SC", serif',
          code: '"JetBrains Mono", ui-monospace, Consolas, monospace',
        },
        radiusScale: { xs: 8, sm: 10, md: 14, lg: 18, xl: 22, panel: 26 },
        light: {
          dark: false,
          bg: '#f6f1e7', surface: '#fcfaf4', surface2: '#ece4d6', surface3: '#ded3c2',
          ink: '#2a2320', ink2: '#4c423c', ink3: '#72665d', caption: '#9a8d82',
          accent: '#a8576a', accent2: '#5b6f9e',
          success: '#2f8a4f', warn: '#a9761c', error: '#b03a2e', idle: '#d8cbb8',
          primaryFill: '#8a3f52', onPrimary: '#fff7f2',
          codeBg: '#f2ece0', inlineCodeBg: '#eae2d3', module: '#f5efe4',
          sidebarFill: '#efe8dc',
        },
        dark: {
          dark: true,
          bg: '#14121a', surface: '#1a1721', surface2: '#221e2b', surface3: '#2c2737',
          ink: '#efe6dc', ink2: '#c6b9b0', ink3: '#9c918c', caption: '#736a6d',
          accent: '#e3a3a3', accent2: '#d9b877',
          success: '#7cc98a', warn: '#e0bd72', error: '#e08a76', idle: '#453e51',
          primaryFill: '#e3a3a3', onPrimary: '#1a1116',
          codeBg: '#100e15', inlineCodeBg: '#262130', module: '#1a1721',
          sidebarFill: '#110f16',
        },
      },
      // IBM's own Carbon Design System: one interactive blue (#0f62fe) on the
      // ten-step grey ladder, square corners and no decorative wash. The type is
      // IBM Plex, which this bundle ships, so the look is complete on a machine
      // that has never installed an IBM font. Chinese text falls back to Noto
      // Sans SC: IBM Plex Sans SC's Regular strokes read too light beside the
      // bundled Latin Plex at UI text sizes.
      {
        id: 'ibm',
        shadow: 'soft',
        fonts: {
          ui: '"IBM Plex Sans", "Noto Sans SC", "Microsoft YaHei", system-ui, sans-serif',
          body: '"IBM Plex Sans", "Noto Sans SC", "Microsoft YaHei", system-ui, sans-serif',
          heading: '"IBM Plex Sans", "Noto Sans SC", "Microsoft YaHei", system-ui, sans-serif',
          sessionTitle: '"IBM Plex Sans", "Noto Sans SC", "Microsoft YaHei", system-ui, sans-serif',
          code: '"IBM Plex Mono", "Sarasa Mono SC", Consolas, "Courier New", monospace',
        },
        radiusScale: { xs: 0, sm: 0, md: 0, lg: 0, xl: 0, panel: 0 },
        light: {
          dark: false,
          // The light rungs stay close to white: a canvas a hair below the
          // white sidebar, mid surfaces for cards and settings panels, and a
          // soft third step for selected tiles. The older #f4f4f4/#e0e0e0/#c6c6c6
          // ladder read as harsh blocks against the white controls everywhere.
          bg: '#fafafa', surface: '#ffffff', surface2: '#f4f4f4', surface3: '#ebebeb',
          // Softer hairlines and a gentler selected-appearance outline than the
          // host's fixed dark blue-grey, so fields do not draw hard edges on the
          // near-white panel.
          lines: [0.04, 0.07, 0.12, 0.16],
          appearanceSelectedBorder: '#8d8d8d',
          ink: '#161616', ink2: '#393939', ink3: '#525252', caption: '#6f6f6f',
          accent: '#0f62fe', accent2: '#8a3ffc', link: '#0043ce',
          // Status colours are foregrounds here (dots and labels), so they take
          // Carbon's text-safe steps rather than the lighter support colours,
          // which are meant as backgrounds behind dark text: yellow-50 and
          // green-60 both clear 4.5:1 on the page, yellow-20 and green-50 do not.
          success: '#198038', warn: '#8e6a00', error: '#da1e28', idle: '#c6c6c6',
          primaryFill: '#0f62fe', onPrimary: '#ffffff',
          codeBg: '#f2f2f2', inlineCodeBg: '#e9e9e9', module: '#ffffff',
          sidebarFill: '#ffffff',
          syntax: {
            keyword: '#8a3ffc', constant: '#0043ce', string: '#24a148', function: '#ee5396',
            parameter: '#007d79', comment: '#6f6f6f', punctuation: '#393939',
          },
        },
        dark: {
          dark: true,
          bg: '#161616', surface: '#262626', surface2: '#393939', surface3: '#525252',
          ink: '#f4f4f4', ink2: '#c6c6c6', ink3: '#a8a8a8', caption: '#8d8d8d',
          accent: '#78a9ff', accent2: '#be95ff', link: '#78a9ff',
          success: '#42be65', warn: '#f1c21b', error: '#ff8389', idle: '#525252',
          primaryFill: '#0f62fe', onPrimary: '#ffffff',
          codeBg: '#262626', inlineCodeBg: '#393939',
          sidebarFill: '#131313',
          syntax: {
            keyword: '#be95ff', constant: '#33b1ff', string: '#42be65', function: '#ff7eb6',
            parameter: '#08bdba', comment: '#8d8d8d', punctuation: '#c6c6c6',
          },
        },
      },
      {
        id: 'zcode',
        shadow: 'soft',
        fonts: {
          ui: '"Noto Sans SC", sans-serif',
          body: '"Noto Sans SC", sans-serif',
          heading: '"Noto Sans SC", sans-serif',
          sessionTitle: '"Linux Biolinum", "Noto Serif SC", serif',
          code: '"Sarasa Mono SC", monospace',
        },
        radiusScale: { xs: 4, sm: 6, md: 8, lg: 12, xl: 16, panel: 16 },
        light: {
          dark: false,
          bg: '#f8f8f8', surface: '#ffffff', surface2: '#f0f0f0', surface3: '#e6e6e6',
          ink: '#0d0d0d', ink2: '#4f4f4f', ink3: '#8f8f8f', caption: '#aaaaaa',
          accent: '#000000', accent2: '#4099ff', link: '#0284c7',
          quote: '#075985',
          success: '#1e8a3e', warn: '#e07b00', error: '#e03131', idle: '#d6d6d6',
          primaryFill: '#000000', onPrimary: '#ffffff',
          codeBg: '#eaeaea', inlineCodeBg: '#e6e6e6', module: '#f8f8f8',
          sidebarFill: '#f0f0f0',
          syntax: {
            keyword: '#7b5ce5', constant: '#0284c7', string: '#1e8a3e', function: '#2563eb',
            parameter: '#b45309', comment: '#8f8f8f', punctuation: '#5c5c5c',
          },
        },
        dark: {
          dark: true,
          bg: '#161616', conversationBg: '#1b1b1c',
          surface: '#202020', surface2: '#2b2b2b', surface3: '#363636',
          ink: '#f8f8f8', ink2: '#adadad', ink3: '#8a8a8a', caption: '#6b6b6b',
          accent: '#ffffff', accent2: '#80beff', link: '#80beff',
          quote: '#80beff',
          success: '#46bf72', warn: '#ff8a30', error: '#ff5c5c', idle: '#3a3a3a',
          primaryFill: '#ffffff', onPrimary: '#000000',
          codeBg: '#242424', inlineCodeBg: '#2b2b2b', module: '#1b1b1b',
          sidebarFill: '#161616',
          syntax: {
            keyword: '#a888f2', constant: '#80beff', string: '#87d9a4', function: '#ffb26b',
            parameter: '#ff8a30', comment: '#8a8a8a', punctuation: '#adadad',
          },
        },
      },
    ];

    const STYLES = BASE_STYLES.concat(ADDED_STYLES);

    function findStyle(id) {
      if (id === 'default') return null;
      return STYLES.find((style) => style.id === id) || null;
    }
    /* ------------------------------------------------------------------ *
     * Alias-token expansion. Only values are computed; token names are the *
     * host's own --dsw-alias-* / radius / font / shadow variables.         *
     * ------------------------------------------------------------------ */

    function modeTokens(style, mode) {
      const out = {};
      const put = (name, value) => {
        out[name] = value;
      };

      const bg = mode.bg;
      const surface = mode.surface;
      const surface2 = mode.surface2;
      const surface3 = mode.surface3;
      const ink = mode.ink;
      // The added looks only declare the role colors they care about; the
      // secondary text steps stay a fixed distance from ink toward bg.
      const ink2 = mode.ink2 || mix(ink, bg, 0.18);
      const ink3 = ensureContrast(mode.ink3 || mix(ink, bg, 0.34), surface, ink, mode.dark ? 4.5 : 3);
      const caption = ensureContrast(mode.caption || mix(ink, bg, 0.52), surface, ink, mode.dark ? 4.5 : 2.15);
      const accent = mode.accent;
      const accent2 = mode.accent2 || mode.accent;
      const quote = mode.quote || accent;
      // Status colours also paint 4-6px dots in the sidebar and the approval
      // panel, where contrast alone is not enough: a hue that is too dark to
      // read at that size reads as a grey smudge. Keep them above the 3:1 UI
      // floor by lightening or darkening along their own hue.
      const success = ensureStateContrast(mode.success, surface);
      const warn = ensureStateContrast(mode.warn, surface);
      const error = ensureStateContrast(mode.error, surface);
      const moduleBg = mode.module || mix(bg, ink, 0.05);
      // A code block whose fill matches the page loses both its shape and its
      // hairline border, which is what happened to Open Code's dark look after
      // its canvas moved to the official #161616. Keep a visible step away from
      // the canvas even when a look declares a code fill of its own.
      const declaredCodeBg = mode.codeBg || mix(bg, ink, 0.06);
      const codeBg = contrastOn(declaredCodeBg, bg) < 1.04
        ? mix(bg, ink, mode.dark ? 0.09 : 0.055)
        : declaredCodeBg;
      const declaredInlineCodeBg = mode.inlineCodeBg || mix(bg, ink, 0.09);
      const inlineCode = contrastOn(declaredInlineCodeBg, codeBg) < 1.03
        ? mix(codeBg, ink, 0.06)
        : declaredInlineCodeBg;
      const primary = mode.primaryFill || ink;
      const onPrimary = mode.onPrimary || readableOn(primary);
      // Links are their own role: several looks (Claude, Open Code) keep the
      // interactive blue apart from the brand accent that paints fills.
      const link = mode.link || accent;
      const tooltipBg = mode.tooltipBg || (mode.dark ? mix(bg, ink, 0.24) : mix(ink, '#000000', 0.12));
      const toastBg = mode.dark ? surface3 : mix(ink, '#000000', 0.06);
      // A look may soften its hairline ladder with four ink-alpha strengths
      // for border-l1..l4. The IBM light mode uses a gentler set so controls
      // and row dividers do not draw hard lines on its near-white surfaces.
      const lineWeights = Array.isArray(mode.lines) && mode.lines.length === 4
        && mode.lines.every(function (value) { return typeof value === 'number' && value >= 0 && value <= 1; })
        ? mode.lines
        : [0.06, 0.10, 0.16, 0.22];
      const line1 = alpha(ink, lineWeights[0]);
      const line2 = alpha(ink, lineWeights[1]);
      const line3 = alpha(ink, lineWeights[2]);
      const line4 = alpha(ink, lineWeights[3]);
      // The host paints the selected appearance tile with its static blue-grey
      // outline; a look may name a softer one that suits its own grey ladder.
      if (typeof mode.appearanceSelectedBorder === 'string' && mode.appearanceSelectedBorder !== '') {
        put('--dsw-alias-appearance-selected-border', mode.appearanceSelectedBorder);
      }

      // Surfaces.
      put('--dsw-alias-bg-base', bg);
      // Claude's dark conversation canvas is intentionally a step lighter than
      // its app chrome; keep it a separate token so the sidebar and the pages
      // outside the transcript keep their own depth.
      if (typeof mode.conversationBg === 'string' && mode.conversationBg !== '') {
        put('--dshss-conversation-bg', mode.conversationBg);
      }
      put('--dsw-alias-bg-layer-1', surface);
      put('--dsw-alias-bg-layer-2', surface2);
      put('--dsw-alias-bg-layer-3', surface3);
      put('--dsw-alias-bg-overlay', surface2);
      put('--dsw-alias-bg-module-platform', moduleBg);
      put('--dsw-alias-bg-multi-select', surface3);
      put('--dsw-alias-bg-skeleton', alpha(ink, 0.07));
      put('--dsw-alias-bg-document-preview', mix(bg, ink, 0.05));
      put('--dsw-alias-bg-document-selection', alpha(accent, 0.32));
      // Cards, chips and the composer's raised surfaces. The host derives
      // these from its own neutral ramp; a look has to carry them or the
      // card/menu/selector fills stay cold blue-grey inside a warm palette.
      put('--dsw-alias-card-fill', surface2);
      put('--dsw-alias-card-fill-hover', surface3);
      put('--dsw-alias-border-selected', accent);
      put('--dsw-specific-selector', mix(surface2, accent, 0.08));
      put('--dsw-specific-tip', mix(surface2, accent, 0.06));
      // The composer keeps a neutral fill on purpose: it is the one surface the
      // reader types on, so it follows the look's lightness but not its hue.
      put('--dsw-specific-input-major', mode.dark ? mix(bg, '#ffffff', 0.045) : mix(bg, '#ffffff', 0.88));
      put('--dsw-alias-bg-mask-1', alpha(ink, 0.3));
      put('--dsw-alias-bg-mask-2', alpha(ink, 0.16));
      put('--dsw-alias-bg-mask-3', alpha(ink, 0.62));
      put('--dsw-alias-bg-mask-drop', alpha(surface2, 0.76));
      put('--dsw-alias-bg-mask-photo', 'rgba(0, 0, 0, 0.88)');

      // The sidebar column and the Windows title row share this fill; without
      // an override the host paints them with its near-black neutral, which
      // reads as a black bar next to a tinted palette.
      const sidebarFill = mode.sidebarFill || mix(bg, ink, mode.dark ? 0.06 : 0.035);
      put('--dsw-specific-sidebar-fill', sidebarFill);
      put('--dsw-specific-sidebar-tint', alpha(sidebarFill, 0.5));
      put('--dsw-specific-sidebar-nav-item-active', mix(surface2, accent, 0.18));
      put('--dsw-specific-sidebar-nav-item-active-accent', alpha(accent, 0.22));

      // User message bubbles: the host leaves them on its own neutral, which
      // reads as a grey slab next to a tinted palette. Tie them to the look and
      // give them a visible hairline, since their border is not drawn by the
      // chat component itself.
      put('--dsw-specific-bubble', mix(surface2, accent, 0.12));
      put('--dsw-specific-bubble-highlight', mix(surface3, accent, 0.2));

      // Lines.
      put('--dsw-alias-border-l1', line1);
      put('--dsw-alias-border-l2', line2);
      put('--dsw-alias-border-l3', line3);
      put('--dsw-alias-border-l4', line4);
      put('--dsw-alias-border-l2-darkmode-thin', line1);
      put('--dsw-alias-border-inverted', alpha(ink, 0.05));
      put('--dsw-alias-border-inverted2', alpha(ink, 0.1));

      // Text and icons.
      put('--dsw-alias-label-primary', ink);
      put('--dsw-alias-label-primary-dimmed', mix(ink, bg, 0.16));
      put('--dsw-alias-label-primary-bluish', ink);
      put('--dsw-alias-label-primary-foreground', onPrimary);
      put('--dsw-alias-label-on-color', onPrimary);
      put('--dsw-alias-label-primary-inverted', bg);
      put('--dsw-alias-label-secondary', ink2);
      put('--dsw-alias-label-tertiary', ink3);
      put('--dsw-alias-label-caption', caption);
      put('--dsw-alias-label-dimmed', mix(ink, bg, 0.42));
      put('--dsw-alias-label-document-preview', ink2);
      put('--dsw-alias-label-shimmer', alpha(ink, 0.35));
      put('--dsw-alias-label-deep-diving', accent);
      put('--dsw-alias-label-deep-diving-shimmer', alpha(accent, 0.5));
      put('--dsw-alias-link', link);
      put('--dsw-alias-menu-icon', ink2);
      // Shared by draft and sent quote previews. A look may set an explicit
      // quote role; otherwise it keeps the accent it has always used there.
      put('--dshss-quote-color', quote);

      // Brand and primary actions.
      put('--dsw-alias-brand-primary', primary);
      put('--dsw-alias-brand-primary-invert', primary);
      put('--dsw-alias-brand-text', ink);
      put('--dsw-alias-brand-primary-new-colorprimary-new-color', accent);
      put('--dsw-alias-button-primary-fill', primary);
      put('--dsw-alias-button-primary-hover', mix(primary, ink, 0.16));
      put('--dsw-alias-button-primary-dimmed', mix(primary, bg, 0.36));
      put('--dsw-alias-button-contrast-fill', primary);
      put('--dsw-alias-button-info-fill', accent);
      put('--dsw-alias-button-info-hover', mix(accent, ink, 0.15));
      put('--dsw-alias-button-elevated-fill', surface);
      put('--dsw-alias-button-floating-fill', surface);
      put('--dsw-alias-button-floating-hover', surface3);
      put('--dsw-alias-button-ghost-active-fill', surface3);
      put('--dsw-alias-button-ghost-active-hover', surface2);
      put('--dsw-alias-button-ghost-active-border', mix(ink, bg, 0.55));

      // Interaction tints.
      put('--dsw-alias-interactive-bg-hover', alpha(ink, 0.07));
      put('--dsw-alias-interactive-bg-active', alpha(ink, 0.11));
      put('--dsw-alias-interactive-bg-hover-accent', alpha(accent, 0.16));
      put('--dsw-alias-interactive-bg-hover-danger', alpha(error, 0.12));
      put('--dsw-alias-interactive-bg-hover-solid', surface3);

      // Panels, menus, notices.
      put('--dsw-alias-menu-group-header-fill', alpha(surface2, 0.94));
      put('--dsw-menu-surface-fill', alpha(surface2, mode.dark ? 0.64 : 0.7));
      put('--dsw-specific-menu', alpha(surface2, mode.dark ? 0.64 : 0.7));
      put('--dsw-alias-settings-card-fill', surface2);
      put('--dsw-alias-settings-card-stroke', alpha(ink, 0.12));
      put('--dsw-alias-turn-trigger-bg', surface2);
      put('--dsw-alias-turn-trigger-bg-hover', surface3);
      put('--dsw-alias-tooltip-bg', tooltipBg);
      put('--dsw-alias-tooltip-key-bg', mix(tooltipBg, '#ffffff', 0.18));
      put('--dsw-alias-toast-bg', toastBg);
      put('--dsw-alias-toast-label', mode.dark ? ink : '#ffffff');

      // State colors.
      put('--dsw-alias-state-business-primary', accent);
      put('--dsw-alias-state-business-tertiary', mix(accent, bg, 0.82));
      put('--dsw-alias-state-done-primary', accent2);
      put('--dsw-alias-state-success-primary', success);
      put('--dsw-alias-state-success-secondary', mix(success, ink, 0.28));
      put('--dsw-alias-state-success-tertiary', mix(success, bg, 0.82));
      put('--dsw-alias-state-warn-label', mix(warn, ink, 0.12));
      put('--dsw-alias-state-warn-primary', warn);
      put('--dsw-alias-state-warn-secondary', mix(warn, ink, 0.28));
      put('--dsw-alias-state-warn-tertiary', mix(warn, bg, 0.82));
      put('--dsw-alias-state-error-primary', error);
      put('--dsw-alias-state-error-secondary', mix(error, ink, 0.28));
      put('--dsw-alias-state-idle-primary', mix(ink, bg, 0.6));

      // Code and diffs.
      put('--dsw-alias-markdown-code-block', codeBg);
      put('--dsw-alias-markdown-code-block-banner', mix(codeBg, ink, 0.05));
      put('--dsw-alias-markdown-inline-code', inlineCode);
      put('--dsw-alias-markdown-code-segment-selected', surface);
      put('--dsw-alias-markdown-code-segment-unselected', surface2);
      put('--dsw-alias-markdown-citation', surface2);
      put('--dsw-alias-markdown-placeholder', surface3);
      put('--dsw-alias-markdown-tag', surface3);
      put('--dsw-alias-code-diff-added', alpha(success, 0.14));
      put('--dsw-alias-code-diff-deleted', alpha(error, 0.14));
      put('--dsw-alias-file-diff-added-bg', mix(bg, success, 0.15));
      put('--dsw-alias-file-diff-added-gutter', mix(bg, success, 0.22));
      put('--dsw-alias-file-diff-added-marker', success);
      put('--dsw-alias-file-diff-deleted-bg', mix(bg, error, 0.15));
      put('--dsw-alias-file-diff-deleted-gutter', mix(bg, error, 0.22));
      put('--dsw-alias-file-diff-deleted-marker', error);

      // Syntax highlighting. The host ships a fixed blue/violet/pink Shiki
      // palette, which reads as a foreign block inside a phosphor or newsprint
      // look; derive one from the look's own roles instead. A look may pin the
      // signature colours of its replica (`syntax`), otherwise they come from
      // the palette and are pushed apart so no two tokens render the same hue.
      const syntax = mode.syntax !== null && typeof mode.syntax === 'object' ? mode.syntax : {};
      const syntaxTaken = [];
      const syntaxColor = function (seed, minimum) {
        const value = distinctColor(seed, syntaxTaken, bg, minimum);
        syntaxTaken.push(value);
        return value;
      };
      put('--shiki-background', codeBg);
      put('--shiki-token-keyword', syntaxColor(typeof syntax.keyword === 'string' ? syntax.keyword : accent, 14));
      put('--shiki-token-constant', syntaxColor(typeof syntax.constant === 'string' ? syntax.constant : accent2, 12));
      put('--shiki-token-string', syntaxColor(typeof syntax.string === 'string' ? syntax.string : success, 12));
      put('--shiki-token-function', syntaxColor(typeof syntax.function === 'string' ? syntax.function : link, 12));
      put('--shiki-token-parameter', syntaxColor(typeof syntax.parameter === 'string' ? syntax.parameter : warn, 10));
      put('--shiki-token-string-expression', syntaxColor(typeof syntax.stringExpression === 'string' ? syntax.stringExpression : mix(success, ink, 0.25), 8));
      put('--shiki-token-comment', syntaxColor(typeof syntax.comment === 'string' ? syntax.comment : ink3, 6));
      put('--shiki-token-punctuation', syntaxColor(typeof syntax.punctuation === 'string' ? syntax.punctuation : ink2, 6));
      put('--shiki-token-link', syntaxColor(typeof syntax.link === 'string' ? syntax.link : link, 10));
      // The shell stylesheet pins the block background on `pre` with
      // !important, so --shiki-background alone cannot move it.
      put('--dsl-code-block-background', codeBg);

      // Scrollbars and thumb controls.
      put('--dsw-alias-scrollbar-bg-l1', alpha(ink, 0.2));
      put('--dsw-alias-scrollbar-bg-l2', alpha(ink, 0.28));
      put('--dsw-alias-scrollbar-hover-l1', alpha(ink, 0.34));
      put('--dsw-alias-scrollbar-hover-l2', alpha(ink, 0.44));
      put('--dsw-alias-switch-thumb', mode.dark ? mix(ink, bg, 0.4) : surface);

      // Elevation: the look's own signature (hard offset, glow, soft, none).
      const shadow = style.shadow;
      if (shadow === 'hard') {
        put('--dsw-shadow-lv1', '2px 2px 0 0 ' + alpha(ink, 0.82));
        put('--dsw-shadow-lv1-blur', '2px 2px 0 0 ' + alpha(ink, 0.78));
        put('--dsw-shadow-lv2', '3px 3px 0 0 ' + alpha(ink, 0.86) + ', 0 0 0 1px ' + line3);
        put('--dsw-shadow-lv3', '5px 5px 0 0 ' + alpha(ink, 0.9) + ', 0 0 0 1px ' + line4);
      } else if (shadow === 'glow') {
        put('--dsw-shadow-lv1', '0 0 0 1px ' + alpha(accent, 0.16) + ', 0 0 12px ' + alpha(accent, 0.28));
        put('--dsw-shadow-lv1-blur', '0 0 18px ' + alpha(accent, 0.2));
        put('--dsw-shadow-lv2', '0 0 0 1px ' + alpha(accent, 0.22) + ', 0 0 22px ' + alpha(accent, 0.3));
        put('--dsw-shadow-lv3', '0 0 0 1px ' + alpha(accent, 0.28) + ', 0 0 34px ' + alpha(accent, 0.34) + ', 0 0 64px ' + alpha(accent2, 0.18));
      } else if (shadow === 'soft') {
        put('--dsw-shadow-lv1', '0 1px 2px ' + alpha(ink, 0.06));
        put('--dsw-shadow-lv1-blur', '0 4px 12px ' + alpha(ink, 0.05));
        put('--dsw-shadow-lv2', '0 2px 8px ' + alpha(ink, 0.08) + ', 0 1px 2px ' + alpha(ink, 0.05));
        put('--dsw-shadow-lv3', '0 8px 26px ' + alpha(ink, 0.13) + ', 0 1px 3px ' + alpha(ink, 0.06));
      } else {
        put('--dsw-shadow-lv1', 'none');
        put('--dsw-shadow-lv1-blur', 'none');
        put('--dsw-shadow-lv2', 'none');
        put('--dsw-shadow-lv3', 'none');
      }
      put('--dsw-elevation-stroke-color', line4);

      return out;
    }

    /**
     * The colours a look card paints with, read from the same token map the
     * live override receives. The card must never maintain a second palette.
     */
    function previewPalette(style, scheme) {
      if (style === null || style === undefined) return null;
      const mode = scheme === 'dark' ? style.dark : style.light;
      if (mode === null || typeof mode !== 'object') return null;
      const tokens = modeTokens(style, mode);
      return {
        conversation: tokens['--dshss-conversation-bg'] || tokens['--dsw-alias-bg-base'],
        sidebar: tokens['--dsw-specific-sidebar-fill'],
        ink: tokens['--dsw-alias-label-primary'],
        accent: tokens['--dsw-alias-state-business-primary'],
        accent2: tokens['--dsw-alias-state-done-primary'],
      };
    }
    /* ------------------------------------------------------------------ *
     * Host default alias values: the untouched skin layer of the installed
     * @deepseek-ai/dsh-client-ui-theme. A split light/dark choice needs it for
     * the side set to "default", because theme.overrideTokens() always carries
     * both schemes. Generated by `node scripts/gen-default-tokens.mjs --asar
     * <DSH install>/resources/app.asar`; never edit the block by hand.        *
     * ------------------------------------------------------------------ */

    // GENERATED:BEGIN default-tokens
    const DEFAULT_ALIAS_ROWS = `
--dsw-alias-appearance-selected-border|var(--dsw-static-neutral-bluish-700)|var(--dsw-static-neutral-bluish-500)
--dsw-alias-appearance-selected-fill|var(--dsw-alias-button-ghost-active-fill)|var(--dsw-alias-button-ghost-active-fill)
--dsw-alias-bg-base|var(--dsw-static-neutral-bluish-00)|var(--dsw-static-neutral-bluish-950)
--dsw-alias-bg-document-preview|var(--dsw-static-neutral-bluish-100)|var(--dsw-static-neutral-bluish-950)
--dsw-alias-bg-document-selection|color-mix(in srgb, var(--dsw-static-blue-500) 40%, transparent)|color-mix(in srgb, var(--dsw-static-blue-500) 40%, transparent)
--dsw-alias-bg-layer-1|var(--dsw-static-neutral-bluish-00)|var(--dsw-static-neutral-bluish-875)
--dsw-alias-bg-layer-2|var(--dsw-static-neutral-bluish-00)|var(--dsw-static-neutral-bluish-850)
--dsw-alias-bg-layer-3|var(--dsw-static-neutral-bluish-00)|var(--dsw-static-neutral-bluish-800)
--dsw-alias-bg-mask-1|rgba(0, 0, 0, 0.24)|rgba(0, 0, 0, 0.5)
--dsw-alias-bg-mask-2|rgba(0, 0, 0, 0.12)|rgba(0, 0, 0, 0.2)
--dsw-alias-bg-mask-3|rgba(0, 0, 0, 0.48)|rgba(0, 0, 0, 0.48)
--dsw-alias-bg-mask-drop|rgba(255, 255, 255, 0.7)|rgba(39, 39, 48, 0.7)
--dsw-alias-bg-mask-photo|rgba(0, 0, 0, 0.88)|rgba(0, 0, 0, 0.88)
--dsw-alias-bg-module-platform|var(--dsw-static-neutral-bluish-60)|var(--dsw-static-neutral-bluish-800)
--dsw-alias-bg-multi-select|var(--dsw-static-neutral-bluish-60)|var(--dsw-static-neutral-850)
--dsw-alias-bg-overlay|var(--dsw-static-neutral-bluish-150)|var(--dsw-static-neutral-bluish-700)
--dsw-alias-bg-presentation-stage|var(--dsw-static-neutral-1000)|var(--dsw-static-neutral-1000)
--dsw-alias-bg-skeleton|rgba(0, 0, 0, 0.04)|rgba(255, 255, 255, 0.08)
--dsw-alias-border-inverted|rgba(0, 0, 0, 0)|rgba(255, 255, 255, 0.06)
--dsw-alias-border-inverted2|rgba(0, 0, 0, 0)|rgba(255, 255, 255, 0.08)
--dsw-alias-border-l1|rgba(0, 0, 0, 0.04)|rgba(255, 255, 255, 0.06)
--dsw-alias-border-l2|rgba(0, 0, 0, 0.1)|rgba(255, 255, 255, 0.12)
--dsw-alias-border-l2-darkmode-thin|rgba(0, 0, 0, 0.1)|rgba(255, 255, 255, 0.06)
--dsw-alias-border-l3|rgba(0, 0, 0, 0.12)|rgba(255, 255, 255, 0.16)
--dsw-alias-border-l4|rgba(0, 0, 0, 0.16)|rgba(255, 255, 255, 0.2)
--dsw-alias-border-selected|var(--dsw-static-neutral-bluish-400)|var(--dsw-static-neutral-bluish-400)
--dsw-alias-brand-primary|var(--dsw-static-neutral-bluish-1000)|var(--dsw-static-neutral-bluish-50)
--dsw-alias-brand-primary-invert|var(--dsw-static-neutral-bluish-1000)|var(--dsw-static-neutral-bluish-50)
--dsw-alias-brand-primary-new-colorprimary-new-color|rgb(65, 118, 230)|var(--dsw-static-deepseek-450)
--dsw-alias-brand-text|var(--dsw-static-neutral-bluish-1000)|var(--dsw-static-neutral-bluish-50)
--dsw-alias-button-contrast-fill|var(--dsw-static-neutral-bluish-700)|var(--dsw-static-neutral-bluish-50)
--dsw-alias-button-elevated-fill|var(--dsw-static-neutral-bluish-00)|var(--dsw-static-neutral-bluish-750)
--dsw-alias-button-floating-fill|var(--dsw-static-neutral-bluish-00)|var(--dsw-static-neutral-bluish-850)
--dsw-alias-button-floating-hover|var(--dsw-static-neutral-bluish-75)|var(--dsw-static-neutral-bluish-800)
--dsw-alias-button-ghost-active-border|var(--dsw-static-neutral-bluish-500)|var(--dsw-static-neutral-bluish-600)
--dsw-alias-button-ghost-active-fill|var(--dsw-static-neutral-bluish-100)|var(--dsw-static-neutral-bluish-750)
--dsw-alias-button-ghost-active-hover|var(--dsw-static-neutral-bluish-150)|var(--dsw-static-neutral-bluish-700)
--dsw-alias-button-info-fill|var(--dsw-static-deepseek-500)|var(--dsw-static-deepseek-400)
--dsw-alias-button-info-hover|var(--dsw-static-deepseek-400)|var(--dsw-static-deepseek-500)
--dsw-alias-button-primary-dimmed|var(--dsw-static-neutral-bluish-100)|var(--dsw-static-neutral-bluish-750)
--dsw-alias-button-primary-fill|var(--dsw-alias-brand-primary)|var(--dsw-alias-brand-primary)
--dsw-alias-button-primary-hover|var(--dsw-static-neutral-bluish-750)|var(--dsw-static-neutral-bluish-100)
--dsw-alias-button-tool-bar-fill|rgba(84, 85, 87, 0.5)|rgba(84, 85, 87, 0.5)
--dsw-alias-button-tool-bar-fill-invisible|rgba(31, 31, 31, 0.36)|rgba(31, 31, 31, 0.36)
--dsw-alias-button-tool-bar-hover|rgba(84, 85, 87, 0.6)|rgba(84, 85, 87, 0.6)
--dsw-alias-card-fill|var(--dsw-static-neutral-50)|var(--dsw-static-neutral-850)
--dsw-alias-card-fill-hover|var(--dsw-static-neutral-100)|var(--dsw-static-neutral-800)
--dsw-alias-card-tile-fill|color-mix(in srgb, var(--dsw-static-neutral-00) 50%, transparent)|color-mix(in srgb, var(--dsw-static-neutral-00) 5%, transparent)
--dsw-alias-chart-messages|var(--dsw-static-blue-450)|var(--dsw-static-blue-450)
--dsw-alias-chart-system|var(--dsw-static-neutral-bluish-400)|var(--dsw-static-neutral-bluish-400)
--dsw-alias-chart-tools|var(--dsw-static-violet-400)|var(--dsw-static-violet-400)
--dsw-alias-code-diff-added|var(--dsw-static-green-500-a08)|var(--dsw-static-green-500-a12)
--dsw-alias-code-diff-deleted|var(--dsw-static-red-600-a08)|var(--dsw-static-red-400-a12)
--dsw-alias-file-diff-added-bg|rgb(230, 244, 231)|rgb(31, 49, 36)
--dsw-alias-file-diff-added-gutter|rgb(237, 247, 237)|rgb(19, 32, 22)
--dsw-alias-file-diff-added-marker|rgb(1, 162, 65)|rgb(65, 201, 119)
--dsw-alias-file-diff-deleted-bg|rgb(252, 230, 226)|rgb(60, 31, 27)
--dsw-alias-file-diff-deleted-gutter|rgb(253, 236, 233)|rgb(40, 19, 14)
--dsw-alias-file-diff-deleted-marker|rgb(186, 39, 35)|rgb(250, 66, 62)
--dsw-alias-hovercard-bg|var(--dsw-static-neutral-bluish-850)|var(--dsw-static-neutral-bluish-850)
--dsw-alias-hovercard-label-primary|var(--dsw-static-neutral-bluish-00)|var(--dsw-static-neutral-bluish-00)
--dsw-alias-hovercard-label-secondary|var(--dsw-static-neutral-bluish-300)|var(--dsw-static-neutral-bluish-300)
--dsw-alias-hovercard-label-tertiary|var(--dsw-static-neutral-bluish-400)|var(--dsw-static-neutral-bluish-400)
--dsw-alias-hovercard-state-done|var(--dsw-static-violet-400)|var(--dsw-static-violet-400)
--dsw-alias-hovercard-state-error|var(--dsw-static-red-400)|var(--dsw-static-red-400)
--dsw-alias-illustration-background|var(--dsw-static-neutral-bluish-55)|var(--dsw-static-neutral-bluish-850)
--dsw-alias-illustration-backing|var(--dsw-static-neutral-bluish-310)|var(--dsw-static-neutral-bluish-750)
--dsw-alias-illustration-detail|var(--dsw-static-neutral-bluish-310)|var(--dsw-static-neutral-bluish-600)
--dsw-alias-illustration-inset|var(--dsw-alias-illustration-surface)|var(--dsw-alias-illustration-backing)
--dsw-alias-illustration-shadow|var(--dsw-alias-illustration-surface)|var(--dsw-alias-illustration-backing)
--dsw-alias-illustration-surface|var(--dsw-static-neutral-bluish-90)|var(--dsw-static-neutral-bluish-700)
--dsw-alias-interactive-bg-active|rgba(38, 49, 72, 0.1)|rgba(255, 255, 255, 0.14)
--dsw-alias-interactive-bg-hover|rgba(38, 49, 72, 0.06)|rgba(255, 255, 255, 0.08)
--dsw-alias-interactive-bg-hover-accent|rgba(38, 49, 72, 0.14)|rgba(255, 255, 255, 0.24)
--dsw-alias-interactive-bg-hover-danger|rgba(236, 19, 19, 0.05)|rgba(242, 90, 90, 0.15)
--dsw-alias-interactive-bg-hover-solid|var(--dsw-static-neutral-bluish-75)|var(--dsw-static-neutral-bluish-800)
--dsw-alias-json-tree-hover|rgb(60 64 67 / 4%)|rgb(232 234 237 / 5%)
--dsw-alias-json-tree-icon|#5f6368|#9aa0a6
--dsw-alias-json-tree-keyword|#1c00cf|#99c8ff
--dsw-alias-json-tree-number|#1c00cf|#99c8ff
--dsw-alias-json-tree-property|#881391|#5db0d7
--dsw-alias-json-tree-punctuation|#202124|#e8eaed
--dsw-alias-json-tree-string|#c41a16|#f28b82
--dsw-alias-label-caption|var(--dsw-static-neutral-bluish-400)|var(--dsw-static-neutral-bluish-600)
--dsw-alias-label-deep-diving|color-mix(in srgb, var(--dsw-static-deepseek-500) 70%, var(--dsw-static-blue-950))|color-mix(in srgb, var(--dsw-static-deepseek-450) 55%, var(--dsw-static-neutral-bluish-400))
--dsw-alias-label-deep-diving-shimmer|color-mix(in srgb, var(--dsw-static-deepseek-500) 30%, var(--dsw-static-blue-950))|color-mix(in srgb, var(--dsw-static-blue-300) 65%, var(--dsw-static-deepseek-400))
--dsw-alias-label-dimmed|var(--dsw-static-neutral-bluish-200)|var(--dsw-static-neutral-bluish-750)
--dsw-alias-label-document-preview|var(--dsw-static-neutral-bluish-700)|var(--dsw-static-neutral-bluish-300)
--dsw-alias-label-on-color|var(--dsw-static-neutral-bluish-00)|var(--dsw-static-neutral-bluish-00)
--dsw-alias-label-primary|var(--dsw-static-neutral-bluish-1000)|var(--dsw-static-neutral-bluish-50)
--dsw-alias-label-primary-bluish|var(--dsw-static-blue-900)|var(--dsw-static-neutral-bluish-50)
--dsw-alias-label-primary-dimmed|var(--dsw-static-neutral-bluish-950)|var(--dsw-static-neutral-bluish-100)
--dsw-alias-label-primary-foreground|var(--dsw-static-neutral-bluish-00)|var(--dsw-static-neutral-bluish-1000)
--dsw-alias-label-primary-inverted|var(--dsw-static-neutral-bluish-00)|var(--dsw-static-neutral-bluish-800)
--dsw-alias-label-secondary|var(--dsw-static-neutral-bluish-700)|var(--dsw-static-neutral-bluish-300)
--dsw-alias-label-shimmer|color-mix(in srgb, var(--dsw-static-neutral-1000) 30%, transparent)|color-mix(in srgb, var(--dsw-static-neutral-00) 45%, transparent)
--dsw-alias-label-tertiary|var(--dsw-static-neutral-bluish-600)|var(--dsw-static-neutral-bluish-400)
--dsw-alias-link|var(--dsw-static-deepseek-500)|var(--dsw-static-deepseek-400)
--dsw-alias-markdown-citation|var(--dsw-static-neutral-bluish-100)|var(--dsw-static-neutral-bluish-800)
--dsw-alias-markdown-code-block|var(--dsw-static-neutral-bluish-50)|var(--dsw-static-neutral-bluish-900)
--dsw-alias-markdown-code-block-banner|var(--dsw-static-neutral-bluish-50)|var(--dsw-static-neutral-bluish-850)
--dsw-alias-markdown-code-segment-selected|var(--dsw-static-neutral-bluish-00)|var(--dsw-static-neutral-bluish-800)
--dsw-alias-markdown-code-segment-unselected|var(--dsw-static-neutral-bluish-75)|var(--dsw-static-neutral-bluish-900)
--dsw-alias-markdown-inline-code|var(--dsw-static-neutral-50)|var(--dsw-static-neutral-800)
--dsw-alias-markdown-placeholder|var(--dsw-static-neutral-bluish-60)|var(--dsw-static-neutral-bluish-850)
--dsw-alias-markdown-tag|var(--dsw-static-neutral-bluish-75)|var(--dsw-static-neutral-bluish-850)
--dsw-alias-menu-group-header-fill|rgba(248, 249, 250, 0.94)|rgba(48, 49, 54, 0.94)
--dsw-alias-menu-icon|var(--dsw-static-neutral-bluish-800)|var(--dsw-alias-label-primary-dimmed)
--dsw-alias-scrollbar-bg-l1|var(--dsw-static-neutral-200)|var(--dsw-static-neutral-700)
--dsw-alias-scrollbar-bg-l2|var(--dsw-static-neutral-200)|var(--dsw-static-neutral-600)
--dsw-alias-scrollbar-hover-l1|var(--dsw-static-neutral-300)|var(--dsw-static-neutral-600)
--dsw-alias-scrollbar-hover-l2|var(--dsw-static-neutral-300)|var(--dsw-static-neutral-550)
--dsw-alias-settings-card-fill|var(--dsw-alias-bg-layer-2)|var(--dsw-alias-bg-layer-2)
--dsw-alias-settings-card-stroke|var(--dsw-alias-border-l4)|var(--dsw-alias-border-l4)
--dsw-alias-state-business-primary|var(--dsw-static-deepseek-500)|var(--dsw-static-deepseek-400)
--dsw-alias-state-business-tertiary|var(--dsw-static-deepseek-100)|var(--dsw-static-deepseek-800)
--dsw-alias-state-done-primary|var(--dsw-static-violet-600)|var(--dsw-static-violet-400)
--dsw-alias-state-error-primary|var(--dsw-static-red-600)|var(--dsw-static-red-400)
--dsw-alias-state-error-secondary|var(--dsw-static-red-400)|var(--dsw-static-red-400)
--dsw-alias-state-idle-primary|var(--dsw-static-neutral-300)|var(--dsw-static-neutral-600)
--dsw-alias-state-success-primary|var(--dsw-static-green-500)|var(--dsw-static-green-500)
--dsw-alias-state-success-secondary|var(--dsw-static-green-400)|var(--dsw-static-green-400)
--dsw-alias-state-success-tertiary|var(--dsw-static-green-100)|var(--dsw-static-green-900)
--dsw-alias-state-warn-label|var(--dsw-static-amber-600)|var(--dsw-static-amber-600)
--dsw-alias-state-warn-primary|var(--dsw-static-amber-500)|var(--dsw-static-amber-500)
--dsw-alias-state-warn-secondary|var(--dsw-static-amber-400)|var(--dsw-static-amber-400)
--dsw-alias-state-warn-tertiary|var(--dsw-static-amber-100)|var(--dsw-static-amber-900)
--dsw-alias-switch-thumb|var(--dsw-static-neutral-bluish-00)|var(--dsw-static-neutral-bluish-400)
--dsw-alias-toast-action|var(--dsw-static-deepseek-400)|var(--dsw-static-deepseek-400)
--dsw-alias-toast-bg|var(--dsw-static-neutral-bluish-800)|var(--dsw-static-neutral-bluish-750)
--dsw-alias-toast-label|var(--dsw-static-neutral-bluish-00)|var(--dsw-static-neutral-bluish-00)
--dsw-alias-tooltip-bg|var(--dsw-static-neutral-bluish-850)|var(--dsw-static-neutral-bluish-750)
--dsw-alias-tooltip-key-bg|color-mix(in srgb, var(--dsw-alias-tooltip-bg), white 18%)|color-mix(in srgb, var(--dsw-alias-tooltip-bg), white 18%)
--dsw-alias-tooltip-label|var(--dsw-static-neutral-bluish-00)|var(--dsw-static-neutral-bluish-00)
--dsw-alias-trajectory-accent|var(--dsw-static-blue-500)|var(--dsw-static-blue-500)
--dsw-alias-turn-trigger-bg|var(--dsw-alias-markdown-code-block)|var(--dsw-alias-interactive-bg-hover)
--dsw-alias-turn-trigger-bg-hover|var(--dsw-alias-interactive-bg-hover)|var(--dsw-alias-interactive-bg-active)
--dsw-elevation-panel|var(--dsw-elevation-stroke), 0 3px 8px 0 rgba(0, 0, 0, 0.03), 0 0 16px 0 rgba(0, 0, 0, 0.02)|var(--dsw-elevation-stroke), 0 3px 8px 0 rgba(0, 0, 0, 0.03), 0 0 16px 0 rgba(0, 0, 0, 0.02)
--dsw-elevation-prominent|var(--dsw-elevation-stroke), 0 3px 8px 0 rgba(0, 0, 0, 0.04), 0 0 20px 0 rgba(0, 0, 0, 0.05)|var(--dsw-elevation-stroke), 0 3px 8px 0 rgba(0, 0, 0, 0.04), 0 0 20px 0 rgba(0, 0, 0, 0.05)
--dsw-elevation-soft|var(--dsw-elevation-stroke), 0 4px 16px 0 rgba(0, 0, 0, 0.03), 0 0 24px 0 rgba(0, 0, 0, 0.03)|var(--dsw-elevation-stroke), 0 4px 16px 0 rgba(0, 0, 0, 0.03), 0 0 24px 0 rgba(0, 0, 0, 0.03)
--dsw-elevation-stroke|0 0 0 0.5px var(--dsw-elevation-stroke-color)|0 0 0 0.5px var(--dsw-elevation-stroke-color)
--dsw-elevation-stroke-color|var(--dsw-alias-border-l4)|var(--dsw-alias-border-l3)
--dsw-focus-ring-width|2px|2px
--dsw-linear-gradient-think|linear-gradient(180deg, #fff 20.19%, rgba(255, 255, 255, 0) 100%)|linear-gradient(180deg, #151517 20.19%, rgba(21, 21, 23, 0) 100%)
--dsw-linear-think-select|linear-gradient(180deg, #f5f6f7 20.19%, rgba(245, 246, 247, 0) 100%)|linear-gradient(180deg, #232325 20.19%, rgba(35, 35, 37, 0) 100%)
--dsw-mask-blur|none|none
--dsw-menu-backdrop-filter|blur(40px) saturate(150%)|blur(40px) saturate(150%)
--dsw-menu-surface-fill|rgba(252, 253, 254, 0.7)|rgba(48, 49, 54, 0.64)
--dsw-radius-lg|16px|16px
--dsw-radius-md|12px|12px
--dsw-radius-panel|28px|28px
--dsw-radius-sm|8px|8px
--dsw-radius-xl|20px|20px
--dsw-radius-xs|4px|4px
--dsw-shadow-lv1|0 2px 4px 0 rgba(0, 0, 0, 0.05)|0 2px 4px 0 rgba(0, 0, 0, 0.05)
--dsw-shadow-lv1-blur|0 4px 12px 0 rgba(0, 0, 0, 0.02)|0 4px 12px 0 rgba(0, 0, 0, 0.02)
--dsw-shadow-lv2|0 4px 12px 0 rgba(0, 0, 0, 0.02), 0 2px 8px 0 rgba(0, 0, 0, 0.04)|0 4px 12px 0 rgba(0, 0, 0, 0.02), 0 2px 8px 0 rgba(0, 0, 0, 0.04)
--dsw-shadow-lv3|0 0 1px 0 rgba(0, 0, 0, 0.2), 0 0 4px 0 rgba(0, 0, 0, 0.02), 0 12px 32px 0 rgba(0, 0, 0, 0.08)|0 0 1px 0 rgba(0, 0, 0, 0.2), 0 0 4px 0 rgba(0, 0, 0, 0.02), 0 12px 32px 0 rgba(0, 0, 0, 0.08)
--dsw-specific-bubble|var(--dsw-static-deepseek-50)|var(--dsw-static-neutral-bluish-850)
--dsw-specific-bubble-highlight|var(--dsw-static-deepseek-200)|var(--dsw-static-neutral-bluish-750)
--dsw-specific-file-upload-track|rgba(0, 0, 0, 0.08)|rgba(0, 0, 0, 0.08)
--dsw-specific-guide-hero|var(--dsw-static-neutral-200)|var(--dsw-static-neutral-700)
--dsw-specific-input-major|var(--dsw-static-neutral-bluish-00)|var(--dsw-static-neutral-bluish-850)
--dsw-specific-login-input|var(--dsw-static-neutral-bluish-50)|var(--dsw-static-neutral-bluish-900)
--dsw-specific-menu|var(--dsw-menu-surface-fill)|rgba(48, 49, 54, 0.94)
--dsw-specific-selector|var(--dsw-static-neutral-bluish-60)|var(--dsw-static-neutral-bluish-800)
--dsw-specific-sidebar-fill|var(--dsw-static-neutral-bluish-50)|var(--dsw-static-neutral-bluish-900)
--dsw-specific-sidebar-glass-collapsed-fill|var(--dsw-specific-sidebar-glass-fill)|var(--dsw-specific-sidebar-glass-fill)
--dsw-specific-sidebar-glass-collapsed-hover|var(--dsw-specific-sidebar-glass-hover)|var(--dsw-specific-sidebar-glass-hover)
--dsw-specific-sidebar-glass-fill|rgb(255 255 255 / 0.15)|rgb(255 255 255 / 0.15)
--dsw-specific-sidebar-glass-hover|rgb(255 255 255 / 0.2)|rgb(255 255 255 / 0.2)
--dsw-specific-sidebar-nav-item-active|var(--dsw-static-neutral-bluish-100)|var(--dsw-static-neutral-bluish-750)
--dsw-specific-sidebar-nav-item-active-accent|var(--dsw-static-deepseek-100)|var(--dsw-static-neutral-bluish-800)
--dsw-specific-sidebar-right-flash|var(--dsw-alias-brand-primary-new-colorprimary-new-color)|var(--dsw-static-neutral-00)
--dsw-specific-sidebar-tint|color-mix(in srgb, var(--dsw-specific-sidebar-fill) 50%, transparent)|color-mix(in srgb, var(--dsw-specific-sidebar-fill) 50%, transparent)
--dsw-specific-sidebar-wash-bottom|rgb(143 137 184 / 0.07)|rgb(143 137 184 / 0.07)
--dsw-specific-sidebar-wash-top|rgb(122 155 240 / 0.08)|rgb(122 155 240 / 0.08)
--dsw-specific-tip|var(--dsw-static-neutral-bluish-60)|var(--dsw-static-neutral-bluish-800)
`.trim().split('\n');
    // GENERATED:END default-tokens

    const DEFAULT_TOKENS = (function buildDefaultTokens() {
      const tokens = {};
      for (const row of DEFAULT_ALIAS_ROWS) {
        const parts = row.split('|');
        tokens[parts[0]] = { light: parts[1], dark: parts[2] };
      }
      // Declared by the host shell stylesheet rather than by the theme package,
      // so the generated table does not carry them.
      const shellTokens = {
        '--dsw-alias-settings-card-fill': 'var(--dsw-alias-bg-layer-2)',
        '--dsw-alias-settings-card-stroke': 'var(--dsw-alias-border-l4)',
      };
      for (const name of Object.keys(shellTokens)) {
        if (tokens[name] === undefined) tokens[name] = { light: shellTokens[name], dark: shellTokens[name] };
      }
      return tokens;
    })();

    /** Flat token map for one style in one scheme, or null for the default look. */
    function tokensForScheme(style, scheme) {
      if (style === null || style === undefined) return null;
      const mode = scheme === 'dark' ? style.dark : style.light;
      const tokens = modeTokens(style, mode);
      const radii = style.radiusScale;
      if (radii !== undefined) {
        tokens['--dsw-radius-xs'] = radii.xs + 'px';
        tokens['--dsw-radius-sm'] = radii.sm + 'px';
        tokens['--dsw-radius-md'] = radii.md + 'px';
        tokens['--dsw-radius-lg'] = radii.lg + 'px';
        tokens['--dsw-radius-xl'] = radii.xl + 'px';
        tokens['--dsw-radius-panel'] = radii.panel + 'px';
      }
      // Font families are deliberately absent: they go through the host's own
      // font settings (syncNativeFonts) so Settings -> General and the look
      // agree. Writing --dsw-font-family here would shadow the host's own
      // rebinding to --dsh-font-family-text and make the native setting inert.
      return tokens;
    }

    /* ------------------------------------------------------------------ *
     * Fonts. Eight OFL families ship with the plugin; the Host serves      *
     * them from /style-switcher/assets/fonts and lists installed fonts     *
     * on this machine. Open-source families that are not bundled are       *
     * declared from public CDNs instead of being downloaded into the       *
     * plugin; closed-source families stay plain names in the look stacks.  *
     * One role stores exactly one of:                                      *
     *   default          follow the selected look                          *
     *   builtin:<id>     one bundled family                                *
     *   system:<family>  an installed family, or a typed family name       *
     * ------------------------------------------------------------------ */

    const FONT_FACE_VERSION = '1.9.0';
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
      // so it carries the real Medium/SemiBold steps instead. Bold 700 serves
      // the host's Markdown h1-h3 tokens (weight 700), keeping them distinct
      // from h4 and strong text at 600.
      { family: 'IBM Plex Sans', file: 'ibm-plex-sans-500.woff2', weight: 500 },
      { family: 'IBM Plex Sans', file: 'ibm-plex-sans-600.woff2', weight: 600 },
      { family: 'IBM Plex Sans', file: 'ibm-plex-sans-700.woff2', weight: 700 },
      { family: 'JetBrains Mono', file: 'jetbrains-mono-400.woff2', weight: 400 },
      { family: 'Fira Code', file: 'fira-code-400.woff2', weight: 400 },
      { family: 'IBM Plex Mono', file: 'ibm-plex-mono-400.woff2', weight: 400 },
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
      // Source Serif 4, Latin subsets.
      'https://cdn.jsdelivr.net/npm/@fontsource/source-serif-4@5.3.2/400.css',
      'https://cdn.jsdelivr.net/npm/@fontsource/source-serif-4@5.3.2/500.css',
      'https://cdn.jsdelivr.net/npm/@fontsource/source-serif-4@5.3.2/600.css',
      // The bundled CJK families end at 400/500 (Noto Sans SC) and 400
      // (Noto Serif SC); only their missing 600 or 500 faces are fetched.
      'https://cdn.jsdelivr.net/npm/@fontsource/noto-sans-sc@5.3.2/600.css',
      'https://cdn.jsdelivr.net/npm/@fontsource/noto-serif-sc@5.3.2/500.css',
      'https://cdn.jsdelivr.net/npm/@fontsource/noto-serif-sc@5.3.2/600.css',
      // PlemoCJK Term SC (IBM Plex Mono + IBM Plex Sans SC, SIL OFL), Regular.
      'https://cdn.jsdelivr.net/npm/plemocjk-term-sc@0.0.5/PlemoCJK-Term-SC-Regular.css',
    ].map(function (href) {
      return '@import url("' + href + '");';
    }).join('\n');

    const REMOTE_FONT_FACES = [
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
    ];

    const REMOTE_FONT_FAMILIES = [
      'Linux Biolinum',
      'Liberation Serif',
      'Source Serif 4',
      'Sarasa Mono SC',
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
      { id: 'noto-sans-sc', family: 'Noto Sans SC', kinds: ['text'], cjk: true },
      { id: 'noto-serif-sc', family: 'Noto Serif SC', kinds: ['text', 'heading'], cjk: true },
      { id: 'fusion-pixel', family: 'Fusion Pixel 12px Mono zh-Hans', kinds: ['text', 'code', 'mono'], cjk: true },
      { id: 'jetbrains-mono', family: 'JetBrains Mono', kinds: ['code', 'mono'] },
      { id: 'fira-code', family: 'Fira Code', kinds: ['code', 'mono'] },
      { id: 'ibm-plex-mono', family: 'IBM Plex Mono', kinds: ['code', 'mono'] },
      { id: 'cascadia-code', family: 'Cascadia Code', kinds: ['code', 'mono'] },
      { id: 'consolas', family: 'Consolas', kinds: ['code', 'mono'] },
      // Remote-declared open-source families, pickable from the custom font list.
      { id: 'linux-biolinum', family: 'Linux Biolinum', kinds: ['text'] },
      { id: 'liberation-serif', family: 'Liberation Serif', kinds: ['text'] },
      { id: 'source-serif-4', family: 'Source Serif 4', kinds: ['text'] },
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
     * The base stack follows one direction shared by the stylesheet and the
     * panel: the look's own stack, then the host setting, then the host's
     * built-in stack. A custom pick does not replace that base stack; its
     * families are prepended to it, so the configured font leads the chain and
     * the look's (or host's) families remain as fallbacks.
     */
    function resolveSlot(slot, font, look) {
      const source = font !== null && typeof font === 'object' ? font : DEFAULT_FONT;
      const pick = source.on === true && source.slots !== null && typeof source.slots === 'object'
        ? source.slots[slot]
        : null;
      const base = baseSlot(slot, look);
      const custom = pick !== null && pick !== undefined ? customFamilies(pick) : [];
      if (custom.length > 0) {
        return { stack: custom.join(', ') + ', ' + base.stack, source: 'custom' };
      }
      return base;
    }

    /** The stack a slot would use without a custom pick. */
    function baseSlot(slot, look) {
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

    /** Custom families for one pick, quoted for CSS, in priority order. */
    function customFamilies(pick) {
      const value = pick !== null && typeof pick === 'object' ? pick : {};
      const families = [];
      for (const family of [familyOfValue(value.latin), familyOfValue(value.cjk)]) {
        if (family === null || families.indexOf(family) !== -1) continue;
        families.push(family);
      }
      return families.map(function (family) { return '"' + family.replace(/"/g, '') + '"'; });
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
    /* ------------------------------------------------------------------ *
     * Neon drift path.                                                     *
     *                                                                      *
     * The stylesheet carries one fixed fallback path. On every load this    *
     * file replaces it with a freshly generated one: the two glows leave    *
     * the top corners, wander through random waypoints in the upper half of *
     * the pane, meet just above the middle, linger there, and drift back.   *
     *                                                                      *
     * The geometry is fixed by the stylesheet: each glow is an oversized    *
     * layer (170%) whose centre sits at 50% / 50%, so a background-position *
     * of p% puts its centre at 85 - 0.7·p percent of the pane. Working in   *
     * pane percentages lets the generator clamp every control point to the  *
     * region we want the light to live in: no centre is ever placed below   *
     * 50% of the height, and every emitted position stays inside 0-100 so   *
     * no layer can expose an edge.                                          *
     * ------------------------------------------------------------------ */

    /** Small seeded PRNG (mulberry32): one path per page load, never a re-roll. */
    function neonRandom(seed) {
      let state = seed >>> 0;
      return function () {
        state = (state + 0x6d2b79f5) >>> 0;
        let t = state;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      };
    }

    /** Centre (pane %) -> background-position (%) for a 170% layer at 50%/50%. */
    function neonPositionFor(centre) {
      const p = (85 - centre) / 0.7;
      return Math.max(0, Math.min(100, p));
    }

    /**
     * Cubic Hermite through control points with uneven times. Tangents come from
     * the neighbouring secants (Catmull-Rom), which keeps the path smooth across
     * every waypoint — the reason the movement reads as a continuous drift rather
     * than as a list of stops.
     */
    function neonSamplePath(points, at) {
      const n = points.length;
      if (n === 0) return 50;
      if (at <= points[0][0]) return points[0][1];
      if (at >= points[n - 1][0]) return points[n - 1][1];
      let i = 0;
      while (i < n - 2 && at > points[i + 1][0]) i++;
      const p0 = points[i];
      const p1 = points[i + 1];
      const m = function (index) {
        if (index === 0) return (points[1][1] - points[0][1]) / Math.max(1e-6, points[1][0] - points[0][0]);
        if (index === n - 1) return (points[n - 1][1] - points[n - 2][1]) / Math.max(1e-6, points[n - 1][0] - points[n - 2][0]);
        return (points[index + 1][1] - points[index - 1][1]) / Math.max(1e-6, points[index + 1][0] - points[index - 1][0]);
      };
      const h = p1[0] - p0[0];
      const u = (at - p0[0]) / h;
      const u2 = u * u;
      const u3 = u2 * u;
      return (
        (2 * u3 - 3 * u2 + 1) * p0[1]
        + (u3 - 2 * u2 + u) * h * m(i)
        + (-2 * u3 + 3 * u2) * p1[1]
        + (u3 - u2) * h * m(i + 1)
      );
    }

    /**
     * One glow's control points, in pane-percent centres. `side` is -1 for the
     * left glow and +1 for the right one; `turn` jitters how far out the midpoint
     * waypoints sit. Times encode the rhythm: a quick departure, a meeting just
     * above the middle, a long linger (two close points with almost no movement)
     * and a slower way home.
     */
    function neonControlPoints(rand, side) {
      const jitter = function (amount) {
        return (rand() - 0.5) * 2 * amount;
      };
      const cornerX = 50 + side * (30 + jitter(4));
      const cornerY = 15 + jitter(3);
      const meetX = 50 + jitter(7);
      const meetY = 41 + jitter(5);
      const lingerX = meetX + jitter(6);
      const lingerY = Math.min(49, meetY + jitter(3));
      const home = rand() < 0.5 ? 0.74 + rand() * 0.1 : 0.78 + rand() * 0.08;
      return [
        [0, cornerX, cornerY],
        [0.10 + rand() * 0.08, 50 + side * (24 + jitter(12)), 18 + jitter(8)],
        [0.26 + rand() * 0.08, 50 + side * (12 + jitter(9)), 30 + jitter(9)],
        [0.42 + rand() * 0.05, meetX, meetY],
        [0.60 + rand() * 0.06, lingerX, lingerY],
        [home, 50 + side * (18 + jitter(10)), 26 + jitter(9)],
        [0.90 + rand() * 0.03, 50 + side * (27 + jitter(8)), 18 + jitter(6)],
        [1, cornerX, cornerY],
      ];
    }

    /**
     * Build the replacement `@keyframes dshss-neon-drift` for one page load.
     * `applyNeonPath` keeps the stylesheet's fixed keyframes as a fallback when
     * there is no document to inject into.
     */
    function neonDriftKeyframes() {
      const rand = neonRandom((Date.now() ^ Math.floor(Math.random() * 0x7fffffff)) >>> 0);
      const left = neonControlPoints(rand, -1);
      const right = neonControlPoints(rand, 1);
      const tracks = [left, right].map(function (points) {
        return points.map(function (p, i) {
          if (i === 0 || i === points.length - 1) return p;
          // Clamp after the jitter so no waypoint can cross the middle line or
          // leave the pane in a way that would push a layer past 0/100%.
          return [p[0], Math.max(16, Math.min(50, p[1])), Math.max(15, Math.min(50, p[2]))];
        });
      });
      const trackAxis = function (track, axis) {
        return tracks[track].map(function (point) {
          return [point[0], point[axis]];
        });
      };
      const leftX = trackAxis(0, 1);
      const leftY = trackAxis(0, 2);
      const rightX = trackAxis(1, 1);
      const rightY = trackAxis(1, 2);
      const stops = [];
      const samples = 28;
      for (let step = 0; step <= samples; step += 1) {
        const at = step / samples;
        const percent = Math.round(at * 1000) / 10;
        const xa = neonSamplePath(leftX, at);
        const ya = neonSamplePath(leftY, at);
        const xb = neonSamplePath(rightX, at);
        const yb = neonSamplePath(rightY, at);
        const pa = neonPositionFor(xa).toFixed(2) + '% ' + neonPositionFor(ya).toFixed(2) + '%';
        const pb = neonPositionFor(xb).toFixed(2) + '% ' + neonPositionFor(yb).toFixed(2) + '%';
        stops.push(percent + '%{background-position:0 0,' + pa + ',' + pb + '}');
      }
      return '@keyframes dshss-neon-drift{' + stops.join('') + '}';
    }

    /** Inject the generated path after the main stylesheet so it wins the name. */
    function applyNeonPath() {
      try {
        if (typeof document === 'undefined' || document.head === null) return null;
        const element = document.createElement('style');
        element.dataset.plugin = SOURCE;
        element.dataset.pluginCss = SOURCE + '/style-switcher-neon-path.css';
        element.textContent = neonDriftKeyframes() || '';
        document.head.appendChild(element);
        return function () {
          element.remove();
        };
      } catch (_error) {
        return null;
      }
    }
    /* ------------------------------------------------------------------ *
     * Stylesheet: the panel's own chrome (host tokens only) plus the few    *
     * decorative overlays that give a look its texture.                    *
     * ------------------------------------------------------------------ */

    // A look with a dedicated conversation canvas rebinds the base token at
    // the transcript root, leaving the app chrome and left sidebar on the
    // look's original background.
    const CONVERSATION_CANVAS_RULES = [];
    for (const style of STYLES) {
      for (const scheme of ['light', 'dark']) {
        const mode = style[scheme];
        if (mode === null || typeof mode !== 'object') continue;
        if (typeof mode.conversationBg !== 'string' || mode.conversationBg === '') continue;
        const schemeScope = scheme === 'dark'
          ? ' body[data-ds-dark-theme]'
          : ' body:not([data-ds-dark-theme])';
        CONVERSATION_CANVAS_RULES.push(
          'html[data-dsh-style="' + style.id + '"]' + schemeScope
          + ' [data-phase]:not([data-phase="plain"]):not([contenteditable]){--dsw-alias-bg-base:var(--dshss-conversation-bg)}'
        );
      }
    }

    const STYLESHEET_RAW = [
      '.dshss-page{height:100%;overflow:auto;box-sizing:border-box;background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);font-family:var(--dsw-font-family);padding:32px 44px 56px}',
      '.dshss-inner{max-width:960px;margin:0 auto}',
      '.dshss-headerRow{display:flex;align-items:flex-start;justify-content:space-between;gap:16px}',
      '.dshss-title{margin:0;font-size:20px;line-height:28px;font-weight:600}',
      '.dshss-subtitle{margin:6px 0 0;max-width:62ch;font-size:13px;line-height:20px;color:var(--dsw-alias-label-tertiary)}',
      '.dshss-close{flex:none;display:inline-flex;align-items:center;justify-content:center;width:32px;height:32px;padding:0;border:1px solid transparent;border-radius:var(--dsw-radius-sm);background:transparent;color:var(--dsw-alias-label-secondary);cursor:pointer;transition:background-color 150ms ease,color 150ms ease}',
      '.dshss-close:hover{background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-primary)}',
      '.dshss-close:focus-visible{outline:2px solid var(--dsw-alias-state-business-primary);outline-offset:1px}',
      '.dshss-sameRow{display:flex;align-items:flex-start;gap:10px;margin-top:20px;padding:12px 14px;border:1px solid var(--dsw-alias-border-l2);border-radius:var(--dsw-radius-md);background:var(--dsw-alias-bg-layer-1);cursor:pointer;transition:border-color 150ms ease}',
      '.dshss-sameRow:hover{border-color:var(--dsw-alias-border-l3)}',
      '.dshss-check{flex:none;width:16px;height:16px;margin:2px 0 0;accent-color:var(--dsw-alias-brand-primary);cursor:pointer}',
      '.dshss-checkText{display:flex;flex-direction:column;gap:3px;min-width:0}',
      '.dshss-checkTitle{font-size:13px;line-height:20px;font-weight:600}',
      '.dshss-checkHint{font-size:12px;line-height:18px;color:var(--dsw-alias-label-tertiary)}',
      '.dshss-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(236px,1fr));gap:14px;margin-top:20px}',
      // Rest state is a hairline and no shadow; hover lifts the card by 1px and
      // hands it the look's own elevation signature (soft, hard offset, glow).
      // Depth comes from the look rather than a fixed Fluent shadow, so a pixel
      // look lifts with an offset block and a soft look with a blur.
      '.dshss-card{position:relative;display:flex;flex-direction:column;padding:0;border:1px solid var(--dsw-alias-border-l2);border-radius:var(--dsw-radius-lg);background:var(--dsw-alias-bg-layer-1);color:inherit;font:inherit;text-align:left;cursor:pointer;overflow:hidden;transition:border-color 150ms ease,box-shadow 150ms ease,transform 150ms ease}',
      '.dshss-card:hover{border-color:var(--dsw-alias-border-l4);box-shadow:var(--dsw-shadow-lv1-blur);transform:translateY(-1px)}',
      '.dshss-card:active{transform:translateY(0)}',
      '.dshss-card:focus-visible{outline:2px solid var(--dsw-alias-state-business-primary);outline-offset:2px}',
      '.dshss-card[data-active="true"]{border-color:var(--dsw-alias-brand-primary);box-shadow:0 0 0 1.5px var(--dsw-alias-brand-primary)}',
      '.dshss-preview{display:flex;height:86px;width:100%;overflow:hidden}',
      '.dshss-previewRail{display:flex;flex-direction:column;justify-content:center;gap:6px;width:36%;padding:12px}',
      '.dshss-previewMain{display:flex;flex:1;flex-direction:column;justify-content:space-between;gap:10px;padding:12px}',
      '.dshss-bar{display:block;height:6px;border-radius:999px}',
      '.dshss-swatch{display:block;width:14px;height:14px;border-radius:4px}',
      '.dshss-cardBody{display:flex;flex-direction:column;gap:4px;padding:12px 14px 14px}',
      '.dshss-cardName{display:flex;align-items:center;gap:8px;font-size:14px;font-weight:600;line-height:22px}',
      '.dshss-active{font-size:11px;font-weight:500;line-height:16px;padding:0 7px;border-radius:999px;background:var(--dsw-alias-brand-primary);color:var(--dsw-alias-label-primary-foreground)}',
      '.dshss-cardDesc{font-size:12px;line-height:18px;color:var(--dsw-alias-label-tertiary)}',
      '.dshss-footer{display:flex;align-items:center;flex-wrap:wrap;gap:14px;margin-top:26px;padding-top:18px;border-top:1px solid var(--dsw-alias-border-l2)}',
      '.dshss-reset{font:inherit;font-size:13px;line-height:20px;padding:7px 14px;border:1px solid var(--dsw-alias-border-l3);border-radius:var(--dsw-radius-sm);background:transparent;color:var(--dsw-alias-label-primary);cursor:pointer}',
      '.dshss-reset:hover:not(:disabled){background:var(--dsw-alias-interactive-bg-hover)}',
      '.dshss-reset:disabled{opacity:.45;cursor:default}',
      '.dshss-note{font-size:12px;line-height:18px;color:var(--dsw-alias-label-caption)}',
      '.dshss-split{display:flex;flex-direction:column;gap:12px;margin-top:20px}',
      '.dshss-splitRow{border:1px solid var(--dsw-alias-border-l2);border-radius:var(--dsw-radius-md);background:var(--dsw-alias-bg-layer-1);padding:12px 14px 14px}',
      '.dshss-splitHead{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:10px}',
      '.dshss-splitTitle{font-size:13px;line-height:20px;font-weight:600}',
      '.dshss-combo{display:inline-flex;gap:4px}',
      '.dshss-comboDot{display:block;width:10px;height:10px;border-radius:3px;box-shadow:inset 0 0 0 1px rgba(0,0,0,.1)}',
      '.dshss-chips{display:flex;flex-wrap:wrap;gap:8px}',
      '.dshss-chip{display:inline-flex;align-items:center;gap:7px;padding:6px 11px;border:1px solid var(--dsw-alias-border-l2);border-radius:999px;background:transparent;color:var(--dsw-alias-label-secondary);font:inherit;font-size:12px;line-height:18px;cursor:pointer;transition:border-color 150ms ease,background-color 150ms ease,color 150ms ease}',
      '.dshss-chip:hover{border-color:var(--dsw-alias-border-l4);color:var(--dsw-alias-label-primary)}',
      '.dshss-chip:focus-visible{outline:2px solid var(--dsw-alias-state-business-primary);outline-offset:1px}',
      '.dshss-chip[data-on="true"]{border-color:var(--dsw-alias-brand-primary);color:var(--dsw-alias-label-primary);background:var(--dsw-alias-interactive-bg-hover-accent)}',
      '.dshss-chipDot{flex:none;width:10px;height:10px;border-radius:50%;box-shadow:inset 0 0 0 1px rgba(0,0,0,.12)}',
      '.dshss-chipMark{font-size:11px;line-height:1;color:var(--dsw-alias-brand-primary)}',
      '.dshss-fontSection{margin-top:24px;padding-top:20px;border-top:1px solid var(--dsw-alias-border-l2)}',
      '.dshss-fontSection .dshss-sameRow{margin-top:0}',
      '.dshss-slotList{display:flex;flex-direction:column;gap:8px;margin-top:12px}',
      '.dshss-fontActions{display:flex;align-items:center;gap:8px;margin-top:12px}',
      '.dshss-slot{border:1px solid var(--dsw-alias-border-l2);border-radius:var(--dsw-radius-md);background:var(--dsw-alias-bg-layer-1);overflow:hidden;transition:border-color 150ms ease}',
      '.dshss-slot[data-open="true"]{border-color:var(--dsw-alias-border-l3)}',
      '.dshss-slotHead{display:flex;align-items:center;gap:10px;width:100%;padding:10px 12px;border:0;background:transparent;color:inherit;font:inherit;text-align:left;cursor:pointer;transition:background-color 150ms ease}',
      '.dshss-slotHead:hover{background:var(--dsw-alias-interactive-bg-hover)}',
      '.dshss-slotHead:focus-visible{outline:2px solid var(--dsw-alias-state-business-primary);outline-offset:-2px}',
      '.dshss-slotName{flex:none;font-size:13px;line-height:20px;font-weight:600}',
      '.dshss-slotValue{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:12px;line-height:18px;color:var(--dsw-alias-label-tertiary);text-align:right}',
      '.dshss-chevron{flex:none;display:block;color:var(--dsw-alias-label-tertiary);transition:transform 150ms ease}',
      '.dshss-slotBody{display:flex;flex-direction:column;gap:10px;padding:0 12px 12px}',
      '.dshss-slotSample{display:block;padding:10px 12px;border:1px dashed var(--dsw-alias-border-l3);border-radius:var(--dsw-radius-sm);background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);font-size:15px;line-height:24px;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}',
      '.dshss-pickerRow{display:flex;flex-wrap:wrap;gap:10px}',
      '.dshss-picker{display:flex;flex:1 1 220px;flex-direction:column;gap:5px;min-width:0}',
      '.dshss-pickerLabel{font-size:11px;line-height:16px;font-weight:500;color:var(--dsw-alias-label-tertiary)}',
      '.dshss-pickerTrigger{display:flex;align-items:center;justify-content:space-between;gap:8px;width:100%;padding:6px 10px;border:1px solid var(--dsw-alias-border-l2);border-radius:var(--dsw-radius-sm);background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);font:inherit;font-size:12px;line-height:18px;text-align:left;cursor:pointer;transition:border-color 150ms ease}',
      '.dshss-pickerTrigger:hover{border-color:var(--dsw-alias-border-l4)}',
      '.dshss-pickerTrigger:focus-visible{outline:2px solid var(--dsw-alias-state-business-primary);outline-offset:1px}',
      '.dshss-pickerValue{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
      // Fluent acrylic: a translucent menu material with a 1px lit top edge over
      // the look's own panel shadow. The fill is the host's own menu surface (a
      // semi-transparent surface2), so the material still belongs to the theme
      // instead of being a plugin-scoped tint. The inset highlight is a material
      // cue like the existing rgba(0,0,0,.1) hairline on the preview swatches,
      // not a text colour. `backdrop-filter` degrades to the opaque-ish fill in
      // engines that do not support it, so the list never becomes unreadable.
      '.dshss-pickerPanel{border:1px solid var(--dsw-alias-border-l3);border-radius:var(--dsw-radius-sm);background:var(--dsw-menu-surface-fill);backdrop-filter:blur(18px) saturate(1.25);box-shadow:inset 0 1px 0 rgba(255,255,255,.28),var(--dsw-shadow-lv2);overflow:hidden}',
      '.dshss-pickerSearch{display:block;width:100%;box-sizing:border-box;padding:7px 10px;border:0;border-bottom:1px solid var(--dsw-alias-border-l2);background:transparent;color:var(--dsw-alias-label-primary);font:inherit;font-size:12px;line-height:18px;outline:none}',
      '.dshss-pickerList{display:flex;flex-direction:column;max-height:220px;overflow:auto;overscroll-behavior:contain}',
      '.dshss-pickerOption{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:6px 10px;border:0;background:transparent;color:var(--dsw-alias-label-primary);font:inherit;font-size:13px;line-height:20px;text-align:left;cursor:pointer}',
      '.dshss-pickerOption[data-active="true"]{background:var(--dsw-alias-interactive-bg-hover)}',
      '.dshss-pickerOption[data-on="true"]{color:var(--dsw-alias-state-business-primary);font-weight:600}',
      '.dshss-pickerMark{flex:none;color:var(--dsw-alias-state-business-primary)}',
      '.dshss-pickerEmpty{padding:10px;font-size:12px;line-height:18px;color:var(--dsw-alias-label-tertiary)}',
      '.dshss-tweaks{display:flex;flex-wrap:wrap;align-items:center;gap:16px}',
      '.dshss-tweak{display:inline-flex;align-items:center;gap:7px;font-size:12px;line-height:18px;color:var(--dsw-alias-label-secondary)}',
      '.dshss-tweakNote{font-size:11px;line-height:16px;color:var(--dsw-alias-label-caption)}',
      '.dshss-slotHint{font-size:11px;line-height:16px;color:var(--dsw-alias-label-caption)}',
      '.dshss-tweakSelect{display:inline-flex;align-items:center;gap:12px;flex:none;height:36px;padding:0 14px;border:none;border-radius:var(--dsw-radius-md);background:var(--dsw-alias-bg-module-platform);font:inherit;font-size:14px;line-height:22px;color:var(--dsw-alias-label-primary);cursor:pointer}',
      '@media (hover:hover){.dshss-tweakSelect:hover:not(:disabled){background:var(--dsw-alias-interactive-bg-hover)}}',
      '.dshss-tweakSelect:disabled{opacity:.55;cursor:not-allowed}',
      '.dshss-tweakSelectChevron{flex:none;display:block}',
      '.dshss-selectMenu{position:fixed;z-index:1100;box-sizing:border-box;display:flex;flex-direction:column;gap:0;width:max-content;min-width:min(144px,calc(100vw - 24px));max-width:min(360px,calc(100vw - 24px));max-height:calc(100vh - 24px);overflow-y:auto;padding:4px;border:0;border-radius:var(--dsw-radius-lg);background:var(--dsw-menu-surface-fill);-webkit-backdrop-filter:var(--dsw-menu-backdrop-filter);backdrop-filter:var(--dsw-menu-backdrop-filter);box-shadow:var(--dsw-elevation-prominent);--dsw-elevation-stroke-color:var(--dsw-alias-border-l1);font-size:13px;line-height:20px;animation:dshss-select-in 40ms ease-out}',
      '.dshss-selectItem{display:flex;align-items:center;gap:6px;width:100%;min-height:34px;padding:6px 8px;border:none;border-radius:var(--dsw-radius-md);background:transparent;cursor:pointer;font:inherit;font-size:13px;line-height:20px;color:var(--dsw-alias-label-primary);text-align:left}',
      '@media (hover:hover){.dshss-selectItem:hover:not(:disabled){background:var(--dsw-alias-interactive-bg-hover)}}',
      '.dshss-selectItem:focus-visible{background:var(--dsw-alias-interactive-bg-hover);outline:none}',
      '.dshss-selectItem:disabled{opacity:.4;cursor:not-allowed}',
      '.dshss-selectItemLabel{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
      '.dshss-selectItemCheck{flex:none;width:14px;height:14px;color:var(--dsw-alias-label-primary)}',
      '@keyframes dshss-select-in{from{opacity:0}}',
      '@media (prefers-reduced-motion: reduce){.dshss-selectMenu{animation:none}}',
      '.dshss-specimen{display:flex;flex-direction:column;gap:8px;margin-top:20px;padding:14px;border:1px solid var(--dsw-alias-border-l2);border-radius:var(--dsw-radius-md);background:var(--dsw-alias-bg-layer-1)}',
      '.dshss-specimenTitle{font-size:12px;line-height:18px;font-weight:600;color:var(--dsw-alias-label-secondary)}',
      '.dshss-specimenRow{display:flex;gap:12px;align-items:baseline;min-width:0}',
      '.dshss-specimenLabel{flex:none;width:96px;font-size:11px;line-height:16px;color:var(--dsw-alias-label-tertiary)}',
      '.dshss-specimenText{flex:1;min-width:0;font-size:14px;line-height:22px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
      '.dshss-specimenHeadings{display:flex;flex-direction:column;gap:2px;flex:1;min-width:0}',
      '.dshss-specimenH1{font-size:20px;line-height:28px;font-weight:600}',
      '.dshss-specimenH2{font-size:15px;line-height:22px;font-weight:600}',
      '.dshss-specimenSessionTitle{font-size:14px;line-height:20px}',
      '.dshss-specimenCode{font-size:13px;line-height:20px}',
      '.dshss-specimenTerminal{font-size:13px;line-height:20px}',
      '.dshss-fontNote{font-size:12px;line-height:18px;color:var(--dsw-alias-label-caption)}',
      '.dshss-fontError{display:flex;align-items:center;flex-wrap:wrap;gap:8px;margin-top:10px}',
      '.dshss-fontSource{display:flex;align-items:center;flex-wrap:wrap;gap:8px;margin-top:12px}',
      '.dshss-inlineAction{flex:none;font:inherit;font-size:12px;line-height:18px;padding:2px 9px;border:1px solid var(--dsw-alias-border-l3);border-radius:var(--dsw-radius-xs);background:transparent;color:var(--dsw-alias-label-secondary);cursor:pointer;transition:background-color 150ms ease,color 150ms ease}',
      '.dshss-inlineAction:hover{background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-primary)}',
      '.dshss-inlineAction:focus-visible{outline:2px solid var(--dsw-alias-state-business-primary);outline-offset:1px}',
      '.dshss-reset[data-confirm="true"]{background:var(--dsw-alias-interactive-bg-hover-danger);border-color:var(--dsw-alias-label-tertiary)}',
      '.dshss-info{display:inline-flex;align-items:center;justify-content:center;gap:4px;box-sizing:border-box;flex:none;width:20px;height:20px;padding:0;border:none;border-radius:var(--dsw-radius-sm);background:transparent;color:var(--dsw-alias-label-caption);font-size:12px;line-height:18px;cursor:pointer}',
      '@media (hover:hover){.dshss-info:hover:not(:disabled){background:var(--dsw-alias-interactive-bg-hover)}}',
      '.dshss-info:active:not(:disabled){background:var(--dsw-alias-interactive-bg-active)}',
      '.dshss-info:disabled{cursor:not-allowed;opacity:.4}',
      '.dshss-infoTip{display:inline-flex;align-items:safe center;gap:8px;position:fixed;z-index:1100;width:max-content;box-sizing:border-box;max-width:min(50vw,calc(100vw - 24px));max-height:calc(100vh - 24px);overflow:auto;padding:3px 7px;border-radius:var(--dsw-radius-sm);background:var(--dsw-alias-tooltip-bg);color:var(--dsw-alias-tooltip-label);font-size:13px;line-height:20px;white-space:pre-line;overflow-wrap:break-word;pointer-events:none;animation:dshss-tooltip-in 150ms var(--ds-ease-in-out)}',
      '.dshss-infoTip[data-pinned]{pointer-events:auto}',
      '.dshss-infoTipLabel{min-width:0}',
      ".dshss-infoTip[data-side='right'],.dshss-infoTip[data-side='left']{transform:translateY(-50%)}",
      ".dshss-infoTip[data-side='bottom']{transform:translateX(-50%)}",
      ".dshss-infoTip[data-side='top']{transform:translate(-50%,-100%)}",
      '@keyframes dshss-tooltip-in{from{opacity:0}}',
      '@media (prefers-reduced-motion: reduce){.dshss-infoTip{animation:none}}',
      // Fluent's motion fundamental is a 150 ms ease; honour the reader who asked
      // the system for less. One block, every panel transition and the hover
      // lift, so a reduced-motion preference never leaves a half-animated panel.
      '@media (prefers-reduced-motion: reduce){.dshss-page .dshss-card,.dshss-page .dshss-chip,.dshss-page .dshss-slot,.dshss-page .dshss-slotHead,.dshss-page .dshss-sameRow,.dshss-page .dshss-close,.dshss-page .dshss-inlineAction,.dshss-page .dshss-pickerTrigger,.dshss-page .dshss-chevron{transition:none}.dshss-page .dshss-card:hover,.dshss-page .dshss-card:active{transform:none}}',
      // Decorative layers paint on the conversation root's own background, i.e.
      // behind every message: sidebars, the caption row and the style panel stay
      // clean and the art never tints text.
      //
      // --dshss-veil is the FIRST layer of every style's background: an opaque
      // fade to the style's base colour across the last ~236px of the pane. The
      // composer is a translucent card, so any drawing painted beneath it shows
      // through it; the veil keeps the art (and the pattern repeats) away from
      // the input area entirely and leaves the last lines of the transcript easy
      // to read. Art anchored to the bottom is offset above the veil instead.
      'html[data-dsh-style] [data-phase]:not([data-phase="plain"]):not([contenteditable]){--dshss-veil:none}',
      'html[data-dsh-style] [data-message-bubble]{border:1px solid var(--dsw-alias-border-l4);box-sizing:border-box}',
      // QuotePreview paints its marker and excerpt from the business accent.
      // A look can give quotes their own role without changing status colours;
      // the fallback preserves the host's previous accent for unthemeable pages.
      'html[data-dsh-style] [data-quote-preview]{color:var(--dshss-quote-color,var(--dsw-alias-state-business-primary))}',
      // ZCode's monochrome accent makes composer reference tokens black, while
      // an interactive skill chip in a sent bubble uses --dsw-alias-link. Give
      // the composer side the same link role across all three DOM shapes:
      // claimed command chips, atomic reference chips, and editable plain-text
      // references (such as a /skill picked from the menu). Invalid chips keep
      // their error colour, and --dsw-alias-state-business-primary stays intact
      // for other controls (such as the active tab).
      'html[data-dsh-style="zcode"] [data-composer-text-ref],html[data-dsh-style="zcode"] [data-composer-command] span[class*="_reference"]:not([class*="_invalid"]),html[data-dsh-style="zcode"] [data-composer-chip] span[class*="_reference"]:not([class*="_invalid"]){color:var(--dsw-alias-link)}',
      // Brand mark. The official whale and wordmark artwork stay in place: they
      // are the product's own mark and the mark slot is sized by the host, so
      // swapping its geometry is what broke the hero before. Each look only
      // tints them through the inherited colour, which keeps pixel / mario /
      // claude / opencode inside their palette while github-dark, vscode,
      // minimal, blue and eyecare keep the untouched ink colour.
      'html[data-dsh-style]{--dshss-brand-tint:currentColor}',
      // The desktop shell rounds the conversation column's top-left corner with
      // its own `--dsh-windows-content-radius` (16px) on the layout frame, so a
      // zero-radius look still showed a rounded corner inside the window frame.
      // Set the variable on the element that *consumes* it (`_centerCol`), which
      // avoids a specificity fight with the shell's `.frame` rule or any guess
      // about where the shell puts `data-windows-titlebar`; the installation
      // contains exactly one `_centerCol` class.
      'html[data-dsh-style] [class*="_centerCol"]{--dsh-windows-content-radius:var(--dsw-radius-lg,16px)}',
      'html[data-dsh-style] [data-slot="sidebar.brand.mark"],html[data-dsh-style] [data-slot="sidebar.brand.name"],html[data-dsh-style] [data-slot="conversation.hero.brand.mark"]{color:var(--dshss-brand-tint)}',
      'html[data-dsh-style="mario"]{--dshss-brand-tint:#b07a12}',
      'html[data-dsh-style="mario"] body[data-ds-dark-theme]{--dshss-brand-tint:#ffd23f}',
      'html[data-dsh-style="pixel-core"]{--dshss-brand-tint:#101010}',
      'html[data-dsh-style="pixel-core"] body[data-ds-dark-theme]{--dshss-brand-tint:#d8ffd8}',
      'html[data-dsh-style="ibm"]{--dshss-brand-tint:#0f62fe}',
      'html[data-dsh-style="ibm"] body[data-ds-dark-theme]{--dshss-brand-tint:#78a9ff}',
      'html[data-dsh-style="claude"]{--dshss-brand-tint:#c96442}',
      'html[data-dsh-style="claude"] body[data-ds-dark-theme]{--dshss-brand-tint:#d97757}',
      // The official Claude canvas #151515 is too black for the transcript in
      // this build. Rebind the canvas token only on the conversation root, so
      // the sidebar (#111111) and every page outside the transcript keep the
      // look's original depth. #1c1c1b is the perceptual midpoint between
      // Claude's #151515 and VS Code's #232326.
      ...CONVERSATION_CANVAS_RULES,
      // ZCode's block-level code sits a visible step from the page canvas,
      // and a hairline around the whole block (banner + code body) keeps that
      // boundary readable at either end of the light/dark ladder. The stable
      // `md-code-block` hook is the host's own root class; inline code chips
      // keep their own fill and hairline.
      'html[data-dsh-style="zcode"] .md-code-block{border:1px solid var(--dsw-alias-border-l3)}',
      // The mode picker prints each preset's description at 12px in the
      // caption role. ZCode light's caption is a quiet metadata step that
      // lands near 2:1 on the menu surface, so only that description is
      // promoted to the look's secondary label in light mode; the caption
      // token and every other use of it stay unchanged. `itemDesc` is the
      // stable local class name of the preset picker's row description.
      'html[data-dsh-style="zcode"] body:not([data-ds-dark-theme]) [role="menu"] [class*="_itemDesc"]{color:var(--dsw-alias-label-secondary)}',
      // The right sidebar is the preview surface beside the transcript, not
      // app chrome. In Claude dark it joins the conversation canvas while the
      // left sidebar keeps #111111 and pages outside both keep #151515. Only
      // the open panel gets this token: the collapsed shell stays mounted, and
      // giving it an opaque background or unconditional token would cover the
      // transcript. The docked pane bodies already ask for --dsw-alias-bg-base.
      'html[data-dsh-style="claude"] body[data-ds-dark-theme] [data-sidebar-right-panel][data-sidebar-right-open]{--dsw-alias-bg-base:var(--dshss-conversation-bg,#1c1c1b)}',
      'html[data-dsh-style="opencode"]{--dshss-brand-tint:#3b5cf6}',
      'html[data-dsh-style="opencode"] body[data-ds-dark-theme]{--dshss-brand-tint:#fab283}',
      'html[data-dsh-style="jinan"]{--dshss-brand-tint:#2f7f78}',
      'html[data-dsh-style="jinan"] body[data-ds-dark-theme]{--dshss-brand-tint:#5fd3c0}',
      'html[data-dsh-style="ocean"]{--dshss-brand-tint:#0e7490}',
      'html[data-dsh-style="ocean"] body[data-ds-dark-theme]{--dshss-brand-tint:#38bdf8}',
      'html[data-dsh-style="sakura"]{--dshss-brand-tint:#d6336c}',
      'html[data-dsh-style="sakura"] body[data-ds-dark-theme]{--dshss-brand-tint:#ffb3c9}',
      'html[data-dsh-style="paris"]{--dshss-brand-tint:#a8576a}',
      'html[data-dsh-style="paris"] body[data-ds-dark-theme]{--dshss-brand-tint:#e3a3a3}',
      'html[data-dsh-style="newsprint"]{--dshss-brand-tint:#1e1c18}',
      'html[data-dsh-style="newsprint"] body[data-ds-dark-theme]{--dshss-brand-tint:#ece7db}',
      // Light mode takes the look one octave down: the cyan mark measured
      // 1.44:1 on the pale lavender canvas and read as a smudge, so the mark is
      // violet there and keeps its cyan in the dark, where the glow is the point.
      'html[data-dsh-style="neon"]{--dshss-brand-tint:#6c2bff}',
      'html[data-dsh-style="neon"] body[data-ds-dark-theme]{--dshss-brand-tint:#22e0ff}',
      'html[data-dsh-style="gta"]{--dshss-brand-tint:#c2410c}',
      'html[data-dsh-style="gta"] body[data-ds-dark-theme]{--dshss-brand-tint:#ff8b3d}',
      // The composer card is glass in the host and paints
      // `--dsw-specific-input-major`, which every look now derives as an opaque
      // neutral (see modeTokens). Keeping that rule in tokens means no literal
      // colour and no !important is needed here; the editable surface stays
      // transparent so the card's own fill shows through.
      'html[data-dsh-style] [data-composer-card] textarea,html[data-dsh-style] [data-composer-card] [contenteditable="true"]{background-color:transparent}',
      // A little more than a recolour where the look has a texture of its own.
      'html[data-dsh-style="neon"] [data-slot="sidebar.brand.mark"] svg,html[data-dsh-style="neon"] [data-slot="conversation.hero.brand.mark"] svg{filter:drop-shadow(0 0 6px rgba(108,43,255,.45))}',
      'html[data-dsh-style="neon"] body[data-ds-dark-theme] [data-slot="sidebar.brand.mark"] svg,html[data-dsh-style="neon"] body[data-ds-dark-theme] [data-slot="conversation.hero.brand.mark"] svg{filter:drop-shadow(0 0 6px rgba(34,224,255,.55))}',
      'html[data-dsh-style="newsprint"] [data-slot="sidebar.brand.mark"] svg,html[data-dsh-style="newsprint"] [data-slot="conversation.hero.brand.mark"] svg{filter:sepia(.45) contrast(1.05)}',
      // Neon's wash is two oversized glow layers that the drift below carries
      // across the whole pane. Two numbers make that work.
      //
      // Both centres sit at `at 50% 50%` rather than at the old
      // corner anchors (10% -8%, 90% -2%). A background-position percentage
      // shifts an oversized layer by (size − 100)% of the box, and only in the
      // negative direction, so a glow anchored near an edge could only slide
      // further out of the pane: the first version moved visibly, but only along
      // the top corners, which is exactly how it read.
      //
      // 170% sizing gives the pair a travel window of 70% of the pane in each
      // axis, and every position stays inside 0%–100%, the only range in which an
      // oversized layer cannot wrap or expose a hard edge — so no seam can appear
      // at any point of the cycle. The ellipse radii are absolute, so oversizing
      // moves each glow's centre without changing how softly it falls off.
      'html[data-dsh-style="neon"] [data-phase]:not([data-phase="plain"]):not([contenteditable]){background-image:var(--dshss-veil),radial-gradient(70rem 48rem at 50% 50%,rgba(108,43,255,.13),transparent 64%),radial-gradient(64rem 44rem at 50% 50%,rgba(162,28,175,.11),transparent 64%);background-repeat:no-repeat,no-repeat,no-repeat;background-size:100% 100%,170% 170%,170% 170%;background-position:0 0,92% 92%,8% 92%}',
      // Dark keeps the cyan/magenta pair and its alphas exactly as they shipped.
      // The gradient *geometry* is shared with the rule above, so the centres must
      // be restated here too: the sizes and the drift keyframes are written for
      // `at 50% ...`, and leaving the old corner anchors would have the dark glows
      // start outside the pane now that the layers are oversized to 170%.
      'html[data-dsh-style="neon"] body[data-ds-dark-theme] [data-phase]:not([data-phase="plain"]):not([contenteditable]){background-image:var(--dshss-veil),radial-gradient(70rem 48rem at 50% 50%,rgba(34,224,255,.13),transparent 64%),radial-gradient(64rem 44rem at 50% 50%,rgba(255,79,216,.12),transparent 64%)}',
      // FALLBACK path only: on every page load src/neon-path.js injects a
      // freshly randomised @keyframes of this same name after this stylesheet,
      // which wins. This fixed one keeps the look alive when that generator
      // cannot run. It leaves the top corners, meets just above the middle and
      // settles there, so the lower half of the screen never moves.
      '@keyframes dshss-neon-drift{0%{background-position:0 0,92% 92%,8% 92%}35%{background-position:0 0,52% 52%,52% 52%}60%{background-position:0 0,55% 50%,49% 55%}100%{background-position:0 0,92% 92%,8% 92%}}',
      // Not gated on prefers-reduced-motion. That gate is the right default for
      // UI motion, but a machine whose Windows animation setting is off reports
      // `reduce`, and this wash then looked completely static — indistinguishable
      // from a bug. The drift is deliberately below the threshold of discomfort
      // (low alpha, long period, no text or layout movement), so it runs
      // unconditionally; the whole effect is one declaration to remove.
      'html[data-dsh-style="neon"] [data-phase]:not([data-phase="plain"]):not([contenteditable]){animation:dshss-neon-drift 36s ease-in-out infinite}',
      // Inline code needs to read as its own object on the neon canvas. The
      // look's inline-code fill is a tint of the accent (violet in light, cyan
      // in dark) instead of the near-page neutral it had; the border is raised
      // from the host's 6% hairline to the accent so the chip has an edge.
      // Both markdown roots are covered: DSH hashes its module class
      // (`*_markdown`), while the shared renderer also carries a plain
      // `.markdown` class.
      'html[data-dsh-style="neon"] [data-phase] [class*="_markdown"] :not(pre) > code,html[data-dsh-style="neon"] [data-phase] .markdown :not(pre) > code{border-color:color-mix(in srgb,var(--dsw-alias-brand-primary) 55%,transparent)}',
      // The thinking block's title row (DSH's `VJlF5q` disclosure header) stays
      // sticky while expanded, as the host intends, and paints itself with the
      // opaque `bg-base`, which cuts the drifting wash out behind it: on the neon
      // canvas the row reads as a black band over a lit pane. Under neon it
      // becomes a glass strip instead: a thin tint of the row's own base colour
      // with a backdrop blur, so the wash shows through and thought text that
      // scrolls behind it is blurred rather than legible. Specificity (0,5,1)
      // beats the host's (0,4,0).
      'html[data-dsh-style="neon"] [data-phase]:not([data-phase="plain"]):not([contenteditable]) [data-disclosure-header]{background:color-mix(in srgb,var(--dsw-alias-bg-base) 58%,transparent);backdrop-filter:blur(14px) saturate(1.2)}',
      'html[data-dsh-style="pixel-core"] [data-phase]:not([data-phase="plain"]):not([contenteditable]){background-image:none}',
      'html[data-dsh-style="pixel-core"] img,html[data-dsh-style="pixel-core"] video{image-rendering:pixelated}',
      'html[data-dsh-style="pixel-core"] ::-webkit-scrollbar-thumb{border-radius:0}',
      'html[data-dsh-style="blue"] [data-phase]:not([data-phase="plain"]):not([contenteditable]){background-image:var(--dshss-veil),radial-gradient(64rem 38rem at 50% -12%,rgba(29,78,216,.07),transparent 64%)}',
      'html[data-dsh-style="eyecare"] [data-phase]:not([data-phase="plain"]):not([contenteditable]){background-image:var(--dshss-veil),radial-gradient(70rem 38rem at 50% -12%,rgba(168,201,138,.12),transparent 64%)}',
      'html[data-dsh-style="mario"] [data-phase]:not([data-phase="plain"]):not([contenteditable]){background-image:var(--dshss-veil),url("style-switcher/assets/artwork/coin-light.svg"),radial-gradient(70rem 34rem at 50% -14%,rgba(255,255,255,.42),transparent 62%);background-repeat:no-repeat,repeat,no-repeat;background-position:0 0,0 0,0 0;background-size:100% 100%,168px 168px,100% 100%;image-rendering:pixelated}',
      'html[data-dsh-style="mario"] body[data-ds-dark-theme] [data-phase]:not([data-phase="plain"]):not([contenteditable]){background-image:var(--dshss-veil),url("style-switcher/assets/artwork/plumber.svg"),url("style-switcher/assets/artwork/coin.svg"),radial-gradient(70rem 34rem at 50% -10%,rgba(120,180,255,.12),transparent 60%);background-repeat:no-repeat,no-repeat,repeat,no-repeat;background-position:0 0,right 6% bottom 252px,0 0,0 0;background-size:100% 100%,min(16vw,148px) auto,168px 168px,100% 100%;image-rendering:pixelated}',
      'html[data-dsh-style="gta"] [data-phase]:not([data-phase="plain"]):not([contenteditable]){background-image:var(--dshss-veil),linear-gradient(180deg,rgba(255,139,61,.16) 0%,rgba(255,79,139,.07) 26%,transparent 46%),radial-gradient(120% 70% at 50% 118%,rgba(18,9,22,.40),transparent 62%)}',
      'html[data-dsh-style="gta"] body[data-ds-dark-theme] [data-phase]:not([data-phase="plain"]):not([contenteditable]){background-image:var(--dshss-veil),linear-gradient(180deg,rgba(255,139,61,.20) 0%,rgba(255,79,139,.10) 28%,transparent 52%),radial-gradient(120% 70% at 50% 118%,rgba(0,0,0,.50),transparent 60%)}',
      'html[data-dsh-style="sakura"] [data-phase]:not([data-phase="plain"]):not([contenteditable]){background-image:var(--dshss-veil),url("style-switcher/assets/artwork/sakura-light.svg"),radial-gradient(70rem 34rem at 50% -12%,rgba(255,143,177,.10),transparent 60%);background-repeat:no-repeat,repeat,no-repeat;background-position:0 0,0 0,0 0;background-size:100% 100%,300px 300px,100% 100%}',
      'html[data-dsh-style="sakura"] body[data-ds-dark-theme] [data-phase]:not([data-phase="plain"]):not([contenteditable]){background-image:var(--dshss-veil),url("style-switcher/assets/artwork/sakura.svg"),radial-gradient(70rem 34rem at 50% -12%,rgba(255,143,177,.12),transparent 60%);background-repeat:no-repeat,repeat,no-repeat;background-position:0 0,0 0,0 0;background-size:100% 100%,300px 300px,100% 100%}',
      'html[data-dsh-style="ocean"] [data-phase]:not([data-phase="plain"]):not([contenteditable]){background-image:var(--dshss-veil),url("style-switcher/assets/artwork/ocean-light.svg"),radial-gradient(70rem 40rem at 50% -12%,rgba(56,189,248,.10),transparent 60%);background-repeat:no-repeat,no-repeat,no-repeat;background-position:0 0,center bottom 240px,0 0;background-size:100% 100%,100% auto,100% 100%}',
      'html[data-dsh-style="ocean"] body[data-ds-dark-theme] [data-phase]:not([data-phase="plain"]):not([contenteditable]){background-image:var(--dshss-veil),url("style-switcher/assets/artwork/ocean.svg"),radial-gradient(70rem 40rem at 50% -12%,rgba(56,189,248,.14),transparent 60%);background-repeat:no-repeat,no-repeat,no-repeat;background-position:0 0,center bottom 240px,0 0;background-size:100% 100%,100% auto,100% 100%}',
      'html[data-dsh-style="newsprint"] [data-phase]:not([data-phase="plain"]):not([contenteditable]){background-image:var(--dshss-veil),linear-gradient(180deg,rgba(255,255,255,.45),transparent 34%),radial-gradient(circle,rgba(30,28,24,.04) 0 1.1px,transparent 1.6px);background-repeat:no-repeat,no-repeat,repeat;background-position:0 0,0 0,0 0;background-size:100% 100%,100% 100%,6px 6px}',
      'html[data-dsh-style="newsprint"] body[data-ds-dark-theme] [data-phase]:not([data-phase="plain"]):not([contenteditable]){background-image:var(--dshss-veil),radial-gradient(circle,rgba(236,231,219,.03) 0 1px,transparent 1.5px);background-repeat:no-repeat,repeat;background-position:0 0,0 0;background-size:100% 100%,6px 6px}',
      // No decorative wash for this look: Claude's own canvas is a flat warm
      // neutral, and a clay-tinted glow read as a dirty band behind the text.
      'html[data-dsh-style="opencode"] [data-phase]:not([data-phase="plain"]):not([contenteditable]){background-image:var(--dshss-veil),radial-gradient(56rem 32rem at 50% -12%,rgba(59,92,246,.06),transparent 60%)}',
      'html[data-dsh-style="opencode"] body[data-ds-dark-theme] [data-phase]:not([data-phase="plain"]):not([contenteditable]){background-image:var(--dshss-veil),radial-gradient(56rem 32rem at 50% -12%,rgba(250,178,131,.07),transparent 60%)}',
      'html[data-dsh-style="jinan"] [data-phase]:not([data-phase="plain"]):not([contenteditable]){background-image:var(--dshss-veil),url("style-switcher/assets/artwork/jinan-light.svg"),radial-gradient(70rem 36rem at 50% -12%,rgba(95,211,192,.12),transparent 62%);background-repeat:no-repeat,no-repeat,no-repeat;background-position:0 0,center bottom 240px,0 0;background-size:100% 100%,min(52%,660px) auto,100% 100%}',
      'html[data-dsh-style="jinan"] body[data-ds-dark-theme] [data-phase]:not([data-phase="plain"]):not([contenteditable]){background-image:var(--dshss-veil),url("style-switcher/assets/artwork/jinan.svg"),radial-gradient(70rem 36rem at 50% -12%,rgba(95,211,192,.12),transparent 62%);background-repeat:no-repeat,no-repeat,no-repeat;background-position:0 0,center bottom 240px,0 0;background-size:100% 100%,min(52%,660px) auto,100% 100%}',
      'html[data-dsh-style="paris"] [data-phase]:not([data-phase="plain"]):not([contenteditable]){background-image:var(--dshss-veil),url("style-switcher/assets/artwork/paris-light.svg"),radial-gradient(60rem 34rem at 80% 112%,rgba(227,163,163,.14),transparent 62%);background-repeat:no-repeat,no-repeat,no-repeat;background-position:0 0,right 3% bottom 240px,0 0;background-size:100% 100%,min(44%,520px) auto,100% 100%}',
      'html[data-dsh-style="paris"] body[data-ds-dark-theme] [data-phase]:not([data-phase="plain"]):not([contenteditable]){background-image:var(--dshss-veil),url("style-switcher/assets/artwork/paris.svg"),radial-gradient(60rem 34rem at 80% 112%,rgba(227,163,163,.14),transparent 62%);background-repeat:no-repeat,no-repeat,no-repeat;background-position:0 0,right 3% bottom 240px,0 0;background-size:100% 100%,min(44%,520px) auto,100% 100%}',
      // IBM's Carbon is a flat grey canvas with a single interactive blue; like
      // Claude it ships no decorative wash, so there is no background-image rule
      // for `ibm` at all. Adding a tint here would misrepresent Carbon, whose
      // whole point is that the greys carry the page.
    ].join('\n');

    // Bump ASSET_VERSION whenever an art file changes: the Host serves assets
    // as immutable, so a stable URL would keep an old drawing in the browser.
    const STYLESHEET = STYLESHEET_RAW.replace(
      /style-switcher\/assets\/artwork\/([a-z0-9.-]+)\.svg/g,
      'style-switcher/assets/artwork/$1.svg?v=' + ASSET_VERSION
    );
    /* ------------------------------------------------------------------ *
     * Copy. All eight built-in locales are registered so the panel follows  *
     * the interface language.                                               *
     * ------------------------------------------------------------------ */

    const DICTS = {
      zh: {
        'panel.label': '视觉风格',
        'panel.title': '视觉风格',
        'panel.subtitle': '为整个界面选择一套外观，切换后立即生效，并保存在本机。',
        'panel.active': '使用中',
        'panel.reset': '恢复默认外观',
        'panel.note': '选择会保存在本机，下次打开仍然生效。',
        'panel.close': '返回对话',
        'style.minimal.name': '极简',
        'style.minimal.desc': '近乎纯粹的纸白界面，收掉阴影，把注意力留给内容。',
        'style.neon.name': '霓虹',
        'style.neon.desc': '深空底色配青紫霓虹光晕，圆角与辉光。',
      },
      en: {
        'panel.label': 'Visual styles',
        'panel.title': 'Visual styles',
        'panel.subtitle': 'Choose a look for the whole interface. Changes apply instantly and are saved on this device.',
        'panel.active': 'In use',
        'panel.reset': 'Restore default look',
        'panel.note': 'Saved on this device and restored next time.',
        'panel.close': 'Back to conversation',
        'style.minimal.name': 'Minimal',
        'style.minimal.desc': 'Near-plain paper surfaces with shadows dialed back so content leads.',
        'style.neon.name': 'Neon',
        'style.neon.desc': 'Deep-space backdrop with cyan and magenta glow.',
      },
      ja: {
        'panel.label': 'ビジュアルスタイル',
        'panel.title': 'ビジュアルスタイル',
        'panel.subtitle': 'インターフェース全体の外観を選びます。選択はすぐに反映され、この端末に保存されます。',
        'panel.active': '使用中',
        'panel.reset': '既定の外観に戻す',
        'panel.note': 'この端末に保存され、次回も復元されます。',
        'panel.close': '会話に戻る',
        'style.minimal.name': 'ミニマル',
        'style.minimal.desc': 'ほぼ無装飾の紙のような画面。影を抑え、内容に集中。',
        'style.neon.name': 'ネオン',
        'style.neon.desc': '深宇宙の背景にシアンとマゼンタの輝き。',
      },
      es: {
        'panel.label': 'Estilo visual',
        'panel.title': 'Estilo visual',
        'panel.subtitle': 'Elige el aspecto de toda la interfaz. Se aplica al instante y se guarda en este dispositivo.',
        'panel.active': 'En uso',
        'panel.reset': 'Restaurar aspecto predeterminado',
        'panel.note': 'Se guarda en este dispositivo y se restaura la próxima vez.',
        'panel.close': 'Volver a la conversación',
        'style.minimal.name': 'Minimalista',
        'style.minimal.desc': 'Superficies casi lisas con sombras atenuadas para dar prioridad al contenido.',
        'style.neon.name': 'Neón',
        'style.neon.desc': 'Fondo de espacio profundo con brillo cian y magenta.',
      },
      fr: {
        'panel.label': 'Style visuel',
        'panel.title': 'Style visuel',
        'panel.subtitle': "Choisissez l'apparence de toute l'interface. Appliqué immédiatement et enregistré sur cet appareil.",
        'panel.active': 'Utilisé',
        'panel.reset': "Rétablir l'apparence par défaut",
        'panel.note': 'Enregistré sur cet appareil et restauré la prochaine fois.',
        'panel.close': 'Retour à la conversation',
        'style.minimal.name': 'Minimal',
        'style.minimal.desc': 'Surfaces presque nues, ombres discrètes pour laisser la place au contenu.',
        'style.neon.name': 'Néon',
        'style.neon.desc': 'Fond spatial profond avec des lueurs cyan et magenta.',
      },
      de: {
        'panel.label': 'Visueller Stil',
        'panel.title': 'Visueller Stil',
        'panel.subtitle': 'Wähle das Aussehen der gesamten Oberfläche. Änderungen gelten sofort und werden auf diesem Gerät gespeichert.',
        'panel.active': 'Aktiv',
        'panel.reset': 'Standardaussehen wiederherstellen',
        'panel.note': 'Wird auf diesem Gerät gespeichert und beim nächsten Mal wiederhergestellt.',
        'panel.close': 'Zurück zum Gespräch',
        'style.minimal.name': 'Minimal',
        'style.minimal.desc': 'Fast blanke Papierflächen, Schatten zurückgenommen, Inhalt im Vordergrund.',
        'style.neon.name': 'Neon',
        'style.neon.desc': 'Tiefraum-Hintergrund mit Cyan- und Magenta-Leuchten.',
      },
      ru: {
        'panel.label': 'Визуальный стиль',
        'panel.title': 'Визуальный стиль',
        'panel.subtitle': 'Выберите оформление всего интерфейса. Изменения применяются сразу и сохраняются на этом устройстве.',
        'panel.active': 'Используется',
        'panel.reset': 'Вернуть оформление по умолчанию',
        'panel.note': 'Сохраняется на этом устройстве и восстанавливается при следующем открытии.',
        'panel.close': 'Вернуться к диалогу',
        'style.minimal.name': 'Минимализм',
        'style.minimal.desc': 'Почти чистые бумажные поверхности, тени приглушены, главное — контент.',
        'style.neon.name': 'Неон',
        'style.neon.desc': 'Глубокий космический фон с бирюзовым и пурпурным свечением.',
      },
      pt: {
        'panel.label': 'Estilo visual',
        'panel.title': 'Estilo visual',
        'panel.subtitle': 'Escolha a aparência de toda a interface. As alterações aplicam-se na hora e ficam guardadas neste dispositivo.',
        'panel.active': 'Em uso',
        'panel.reset': 'Restaurar aparência predefinida',
        'panel.note': 'Guardado neste dispositivo e restaurado da próxima vez.',
        'panel.close': 'Voltar à conversa',
        'style.minimal.name': 'Minimal',
        'style.minimal.desc': 'Superfícies quase lisas com sombras atenuadas para dar destaque ao conteúdo.',
        'style.neon.name': 'Neon',
        'style.neon.desc': 'Fundo de espaço profundo com brilho ciano e magenta.',
      },
    };

    /* ------------------------------------------------------------------ *
     * v1.1 copy: split light/dark picks and the four added looks.          *
     * ------------------------------------------------------------------ */

    const EXTRA_COPY = {
      zh: {
        'panel.same': '浅色和深色使用同一种风格',
        'panel.sameHint': '取消勾选后，可以分别给浅色和深色挑选风格。',
        'panel.light': '浅色时',
        'panel.dark': '深色时',
        'panel.defaultOption': '默认',
        'style.pixel-core.name': '像素',
        'style.pixel-core.desc': '点阵字体、零圆角、硬阴影与主色块，没有扫描线与插画。',
        'style.github.name': 'GitHub',
        'style.github.desc': 'GitHub 的浅色与深色配色，克制清晰，配 Fira Code 代码字体。',
        'style.vscode.name': 'VS Code',
        'style.vscode.desc': '编辑器经典的深色与浅色界面，配 Cascadia Code 代码字体。',
        'style.blue.name': 'Blue',
        'style.blue.desc': '以蓝色为主色的单色主题，清澈安静。',
      },
      en: {
        'panel.same': 'Use one style for light and dark',
        'panel.sameHint': 'Uncheck to pick a style for light and dark separately.',
        'panel.light': 'In light mode',
        'panel.dark': 'In dark mode',
        'panel.defaultOption': 'Default',
        'style.pixel-core.name': 'Pixel',
        'style.pixel-core.desc': 'Bitmap font, zero radius, hard shadows and primary colour blocks; no scanlines or artwork.',
        'style.github.name': 'GitHub',
        'style.github.desc': "GitHub's light and dark palettes, restrained and crisp, with Fira Code for code.",
        'style.vscode.name': 'VS Code',
        'style.vscode.desc': "The editor's classic dark and light chrome, with Cascadia Code for code.",
        'style.blue.name': 'Blue',
        'style.blue.desc': 'A monochrome blue palette, calm and clear.',
      },
      ja: {
        'panel.same': 'ライトとダークで同じスタイルを使う',
        'panel.sameHint': 'チェックを外すと、ライトとダークで別々のスタイルを選べます。',
        'panel.light': 'ライト時',
        'panel.dark': 'ダーク時',
        'panel.defaultOption': '既定',
        'style.pixel-core.name': 'ピクセル',
        'style.pixel-core.desc': 'ビットマップフォント、角丸なし、硬い影と主色のブロック。走査線もイラストもなし。',
        'style.github.name': 'GitHub',
        'style.github.desc': 'GitHub のライト／ダーク配色。抑制の効いた見やすさ、コードは Fira Code。',
        'style.vscode.name': 'VS Code',
        'style.vscode.desc': 'エディタ定番のダーク／ライト画面。コードは Cascadia Code。',
        'style.blue.name': 'Blue',
        'style.blue.desc': '青を基調にしたモノクロームテーマ。澄んで静か。',
      },
      es: {
        'panel.same': 'Un mismo estilo para claro y oscuro',
        'panel.sameHint': 'Desmarca para elegir un estilo distinto para claro y oscuro.',
        'panel.light': 'En modo claro',
        'panel.dark': 'En modo oscuro',
        'panel.defaultOption': 'Predeterminado',
        'style.pixel-core.name': 'Píxel',
        'style.pixel-core.desc': 'Fuente de mapa de bits, sin redondeo, sombras duras y bloques de color primario; sin líneas de barrido ni ilustraciones.',
        'style.github.name': 'GitHub',
        'style.github.desc': 'Paletas clara y oscura de GitHub, sobrias y nítidas, con Fira Code para el código.',
        'style.vscode.name': 'VS Code',
        'style.vscode.desc': 'La interfaz clásica clara y oscura del editor, con Cascadia Code para el código.',
        'style.blue.name': 'Blue',
        'style.blue.desc': 'Un tema monocromo azul, sereno y claro.',
      },
      fr: {
        'panel.same': 'Un seul style pour clair et sombre',
        'panel.sameHint': 'Décochez pour choisir un style différent en clair et en sombre.',
        'panel.light': 'En mode clair',
        'panel.dark': 'En mode sombre',
        'panel.defaultOption': 'Par défaut',
        'style.pixel-core.name': 'Pixel',
        'style.pixel-core.desc': 'Police bitmap, aucun arrondi, ombres dures et blocs de couleur primaire ; sans lignes de balayage ni illustrations.',
        'style.github.name': 'GitHub',
        'style.github.desc': 'Les palettes claire et sombre de GitHub, sobres et nettes, avec Fira Code pour le code.',
        'style.vscode.name': 'VS Code',
        'style.vscode.desc': "L'interface claire et sombre classique de l'éditeur, avec Cascadia Code pour le code.",
        'style.blue.name': 'Blue',
        'style.blue.desc': 'Un thème monochrome bleu, calme et limpide.',
      },
      de: {
        'panel.same': 'Ein Stil für Hell und Dunkel',
        'panel.sameHint': 'Häkchen entfernen, um Hell und Dunkel getrennt zu wählen.',
        'panel.light': 'Im hellen Modus',
        'panel.dark': 'Im dunklen Modus',
        'panel.defaultOption': 'Standard',
        'style.pixel-core.name': 'Pixel',
        'style.pixel-core.desc': 'Bitmap-Schrift, keine Rundungen, harte Schatten und Primärfarbflächen; ohne Scanlines oder Illustrationen.',
        'style.github.name': 'GitHub',
        'style.github.desc': 'GitHubs helle und dunkle Palette, zurückhaltend und klar, mit Fira Code für Code.',
        'style.vscode.name': 'VS Code',
        'style.vscode.desc': 'Die klassische helle und dunkle Editor-Oberfläche, mit Cascadia Code für Code.',
        'style.blue.name': 'Blue',
        'style.blue.desc': 'Ein monochromes Blau-Thema, ruhig und klar.',
      },
      ru: {
        'panel.same': 'Один стиль для светлой и тёмной темы',
        'panel.sameHint': 'Снимите галочку, чтобы выбрать разные стили для светлой и тёмной темы.',
        'panel.light': 'В светлой теме',
        'panel.dark': 'В тёмной теме',
        'panel.defaultOption': 'По умолчанию',
        'style.pixel-core.name': 'Пиксель',
        'style.pixel-core.desc': 'Точечный шрифт, без скруглений, жёсткие тени и блоки основного цвета; без развёртки и иллюстраций.',
        'style.github.name': 'GitHub',
        'style.github.desc': 'Светлая и тёмная палитры GitHub, сдержанные и чёткие, с Fira Code для кода.',
        'style.vscode.name': 'VS Code',
        'style.vscode.desc': 'Классический светлый и тёмный интерфейс редактора с Cascadia Code для кода.',
        'style.blue.name': 'Blue',
        'style.blue.desc': 'Монохромная синяя тема, спокойная и ясная.',
      },
      pt: {
        'panel.same': 'Um estilo para claro e escuro',
        'panel.sameHint': 'Desmarque para escolher um estilo diferente para claro e escuro.',
        'panel.light': 'No modo claro',
        'panel.dark': 'No modo escuro',
        'panel.defaultOption': 'Predefinido',
        'style.pixel-core.name': 'Píxel',
        'style.pixel-core.desc': 'Fonte bitmap, sem cantos arredondados, sombras duras e blocos de cor primária; sem linhas de varredura nem ilustrações.',
        'style.github.name': 'GitHub',
        'style.github.desc': 'As paletas clara e escura do GitHub, sóbrias e nítidas, com Fira Code para código.',
        'style.vscode.name': 'VS Code',
        'style.vscode.desc': 'A interface clássica clara e escura do editor, com Cascadia Code para código.',
        'style.blue.name': 'Blue',
        'style.blue.desc': 'Um tema monocromático azul, calmo e límpido.',
      },
    };

    const DICTS_V11 = (function mergeDictionaries() {
      const merged = {};
      for (const locale of Object.keys(DICTS)) {
        merged[locale] = Object.assign({}, DICTS[locale], EXTRA_COPY[locale]);
      }
      return merged;
    })();

    /* ------------------------------------------------------------------ *
     * v1.2 copy: eleven added looks and the custom-font section.           *
     * ------------------------------------------------------------------ */

    const EXTRA_COPY_V12 = {
      zh: {
        'panel.fonts': '使用自定义字体',
        'panel.fontRoleText': '界面与对话',
        'panel.fontRoleCode': '代码',
        'panel.fontRoleTerminal': '终端',
        'panel.fontPreview': '预览',
        'panel.fontsNote': '自带字体随插件分发（SIL OFL 1.1）；系统字体列表读取自本机，仅在本机使用。',
        'panel.fontSystemGroup': '本机已安装',
        'panel.fontBuiltinGroup': '插件自带',
        'panel.fontInputPlaceholder': '输入或选择字体名',
        'panel.fontSystemFailed': '读取本机字体失败，仅显示自带字体。',
        'style.eyecare.name': '护眼',
        'style.eyecare.desc': '低对比豆沙绿，长时间阅读也不刺眼。',
        'style.mario.name': '蘑菇王国',
        'style.mario.desc': '蓝天、金币与像素水管工，8-bit 街机怀旧。',
        'style.gta.name': '洛圣都',
        'style.gta.desc': '落日橙粉与深夜紫，霓虹海岸的犯罪都市。',
        'style.sakura.name': '樱花',
        'style.sakura.desc': '淡粉花瓣与暖白纸面，春日京都的柔光。',
        'style.ocean.name': '深海',
        'style.ocean.desc': '幽蓝水波与青绿冷光，安静地下潜。',
        'style.newsprint.name': '报纸',
        'style.newsprint.desc': '米色纸张与半调网点，老式铅印的阅读感。',
        'style.claude.name': 'Claude',
        'style.claude.desc': '暖白纸面与陶土橙，安静的无衬线阅读界面。',
        'style.opencode.name': 'Open Code',
        'style.opencode.desc': '中性灰底配蜜桃橙强调，克制的工具感。',
        'style.jinan.name': '济南',
        'style.jinan.desc': '泉城青碧：泉城广场泉标、趵突泉三股水与千佛山。',
        'style.paris.name': '巴黎',
        'style.paris.desc': '塞纳河暮色：铁塔线稿与玫瑰金天际。',
        'style.ibm.name': 'IBM',
        'style.ibm.desc': 'IBM Plex 字体与 Carbon 灰阶：克制的交互蓝、纯灰画布与利落直角。',
        'style.zcode.name': 'ZCode',
        'style.zcode.desc': 'Z.ai 的 ZCode 工作台配色：中性灰画布、纯黑白品牌色、克制的蓝色强调，紧凑且不用装饰渐变。',
      },
      en: {
        'panel.fonts': 'Use custom fonts',
        'panel.fontRoleText': 'Interface & conversation',
        'panel.fontRoleCode': 'Code',
        'panel.fontRoleTerminal': 'Terminal',
        'panel.fontPreview': 'Preview',
        'panel.fontsNote': 'Bundled fonts ship with the plugin (SIL OFL 1.1); the system list is read from this machine and never leaves it.',
        'panel.fontSystemGroup': 'Installed on this machine',
        'panel.fontBuiltinGroup': 'Bundled with the plugin',
        'panel.fontInputPlaceholder': 'Type or pick a family name',
        'panel.fontSystemFailed': 'Could not read installed fonts; showing bundled fonts only.',
        'style.eyecare.name': 'Eye comfort',
        'style.eyecare.desc': 'Low-contrast bean green that stays gentle over long readings.',
        'style.mario.name': 'Mushroom Kingdom',
        'style.mario.desc': 'Blue skies, coins and a pixel plumber; 8-bit arcade nostalgia.',
        'style.gta.name': 'Los Santos',
        'style.gta.desc': 'Sunset orange and night violet over a neon coastline.',
        'style.sakura.name': 'Sakura',
        'style.sakura.desc': 'Pale petals on warm white paper, soft Kyoto spring light.',
        'style.ocean.name': 'Deep sea',
        'style.ocean.desc': 'Quiet blue water, teal caustics and a slow dive.',
        'style.newsprint.name': 'Newsprint',
        'style.newsprint.desc': 'Cream paper and halftone dots, the feel of hot-metal type.',
        'style.claude.name': 'Claude',
        'style.claude.desc': 'Warm paper and terracotta, a calm sans-serif reading surface.',
        'style.opencode.name': 'Open Code',
        'style.opencode.desc': 'Neutral greys with a peach accent, understated tooling.',
        'style.jinan.name': 'Jinan',
        'style.jinan.desc': 'Spring-city teal: the Quancheng Square spring mark, the Baotu springs and the Qianfo ridge.',
        'style.paris.name': 'Paris',
        'style.paris.desc': 'Seine twilight: an Eiffel line drawing and a rose-gold skyline.',
        'style.ibm.name': 'IBM',
        'style.ibm.desc': "IBM Plex type on Carbon's grey ladder: one restrained interactive blue, flat greys and crisp square corners.",
        'style.zcode.name': 'ZCode',
        'style.zcode.desc': "Z.ai's ZCode workspace palette: neutral grey canvas, a monochrome black/white brand, restrained blue accents, tight and gradient-free.",
      },
      ja: {
        'panel.fonts': 'カスタムフォントを使う',
        'panel.fontRoleText': 'インターフェースと会話',
        'panel.fontRoleCode': 'コード',
        'panel.fontRoleTerminal': 'ターミナル',
        'panel.fontPreview': 'プレビュー',
        'panel.fontsNote': '同梱フォントはプラグインに含まれます（SIL OFL 1.1）。システムの一覧はこの端末から読み取り、外部送信しません。',
        'panel.fontSystemGroup': 'この端末にインストール済み',
        'panel.fontBuiltinGroup': 'プラグイン同梱',
        'panel.fontInputPlaceholder': 'フォント名を入力または選択',
        'panel.fontSystemFailed': '端末のフォントを読み取れませんでした。同梱フォントのみ表示します。',
        'style.eyecare.name': 'アイケア',
        'style.eyecare.desc': '低コントラストの豆沙色で長時間読んでも目に優しい。',
        'style.mario.name': 'キノコ王国',
        'style.mario.desc': '青空とコイン、ピクセルの配管工。8 ビットの懐かしさ。',
        'style.gta.name': 'ロスサントス',
        'style.gta.desc': '夕日のオレンジと夜の紫、ネオン海岸の犯罪都市。',
        'style.sakura.name': '桜',
        'style.sakura.desc': '淡い花びらと温かな白い紙、春の京都の柔らかな光。',
        'style.ocean.name': '深海',
        'style.ocean.desc': '静かな青い水と青緑の光、ゆっくり潜る。',
        'style.newsprint.name': '新聞',
        'style.newsprint.desc': '生成りの紙とハーフトーンの網点、活版印刷の読後感。',
        'style.claude.name': 'Claude',
        'style.claude.desc': '温かな紙色とテラコッタ、静かなサンセリフの読書面。',
        'style.opencode.name': 'Open Code',
        'style.opencode.desc': 'ニュートラルグレーにピーチのアクセント、抑制の効いた道具感。',
        'style.jinan.name': '済南',
        'style.jinan.desc': '泉城の青緑：千佛山の稜線と趵突泉の湧き水。',
        'style.paris.name': 'パリ',
        'style.paris.desc': 'セーヌ川の夕暮れ：エッフェル塔の線画とローズゴールドの街並み。',
        'style.ibm.name': 'IBM',
        'style.ibm.desc': 'IBM Plex の書体と Carbon のグレー階調：抑制された単一のインタラクティブブルー、フラットなグレー、角の立った直角。',
        'style.zcode.name': 'ZCode',
        'style.zcode.desc': 'Z.ai の ZCode ワークスペース配色：ニュートラルグレーのキャンバス、モノクロのブランド色、控えめなブルーのアクセント、装飾的なグラデーションなし。',
      },
      es: {
        'panel.fonts': 'Usar fuentes personalizadas',
        'panel.fontRoleText': 'Interfaz y conversación',
        'panel.fontRoleCode': 'Código',
        'panel.fontRoleTerminal': 'Terminal',
        'panel.fontPreview': 'Vista previa',
        'panel.fontsNote': 'Las fuentes incluidas viajan con el plugin (SIL OFL 1.1); la lista del sistema se lee en este equipo y no sale de él.',
        'panel.fontSystemGroup': 'Instaladas en este equipo',
        'panel.fontBuiltinGroup': 'Incluidas con el plugin',
        'panel.fontInputPlaceholder': 'Escribe o elige un nombre de fuente',
        'panel.fontSystemFailed': 'No se pudieron leer las fuentes del sistema; solo se muestran las incluidas.',
        'style.eyecare.name': 'Descanso visual',
        'style.eyecare.desc': 'Superficies verde haba de bajo contraste para leer mucho rato.',
        'style.mario.name': 'Reino Champiñón',
        'style.mario.desc': 'Cielo azul, monedas y un fontanero de píxeles; nostalgia de 8 bits.',
        'style.gta.name': 'Los Santos',
        'style.gta.desc': 'Naranja de atardecer y violeta nocturno en una costa de neón.',
        'style.sakura.name': 'Sakura',
        'style.sakura.desc': 'Pétalos pálidos sobre papel cálido, luz suave de primavera.',
        'style.ocean.name': 'Mar profundo',
        'style.ocean.desc': 'Agua azul tranquila y cáusticas turquesa.',
        'style.newsprint.name': 'Periódico',
        'style.newsprint.desc': 'Papel crema y tramas de semitono, sabor de imprenta.',
        'style.claude.name': 'Claude',
        'style.claude.desc': 'Papel cálido y terracota, una superficie de lectura serena sin serifas.',
        'style.opencode.name': 'Open Code',
        'style.opencode.desc': 'Grises neutros con acento melocotón, herramienta sobria.',
        'style.jinan.name': 'Jinan',
        'style.jinan.desc': 'Verde de la ciudad de las fuentes: la cresta de Qianfo y los manantiales de Baotu.',
        'style.paris.name': 'París',
        'style.paris.desc': 'Crepúsculo del Sena: la torre Eiffel a línea y un horizonte rosa dorado.',
        'style.ibm.name': 'IBM',
        'style.ibm.desc': 'Tipografía IBM Plex sobre la escala de grises de Carbon: un azul interactivo contenido, grises planos y esquinas rectas.',
        'style.zcode.name': 'ZCode',
        'style.zcode.desc': 'Paleta del espacio de trabajo ZCode de Z.ai: lienzo gris neutro, marca monocroma en blanco y negro, acentos azules contenidos, sin degradados decorativos.',
      },
      fr: {
        'panel.fonts': 'Utiliser des polices personnalisées',
        'panel.fontRoleText': 'Interface et conversation',
        'panel.fontRoleCode': 'Code',
        'panel.fontRoleTerminal': 'Terminal',
        'panel.fontPreview': 'Aperçu',
        'panel.fontsNote': "Les polices fournies accompagnent le plugin (SIL OFL 1.1) ; la liste système est lue sur cette machine et n'en sort pas.",
        'panel.fontSystemGroup': 'Installées sur cette machine',
        'panel.fontBuiltinGroup': 'Fournies avec le plugin',
        'panel.fontInputPlaceholder': 'Saisir ou choisir un nom de police',
        'panel.fontSystemFailed': 'Impossible de lire les polices installées ; seules les polices fournies sont affichées.',
        'style.eyecare.name': 'Confort visuel',
        'style.eyecare.desc': 'Surfaces vert pois à faible contraste pour de longues lectures.',
        'style.mario.name': 'Royaume Champignon',
        'style.mario.desc': 'Ciel bleu, pièces et plombier en pixels ; nostalgie 8 bits.',
        'style.gta.name': 'Los Santos',
        'style.gta.desc': 'Orange couchant et violet nocturne sur un littoral néon.',
        'style.sakura.name': 'Sakura',
        'style.sakura.desc': 'Pétales pâles sur papier chaud, douce lumière de printemps.',
        'style.ocean.name': 'Grand bleu',
        'style.ocean.desc': 'Eau bleue paisible et caustiques turquoise.',
        'style.newsprint.name': 'Journal',
        'style.newsprint.desc': "Papier crème et trame demi-teinte, saveur d'imprimerie.",
        'style.claude.name': 'Claude',
        'style.claude.desc': 'Papier chaud et terre cuite, une surface de lecture sereine sans empattement.',
        'style.opencode.name': 'Open Code',
        'style.opencode.desc': 'Gris neutres et accent pêche, outillage discret.',
        'style.jinan.name': 'Jinan',
        'style.jinan.desc': 'Vert de la ville des sources : la crête de Qianfo et les sources de Baotu.',
        'style.paris.name': 'Paris',
        'style.paris.desc': 'Crépuscule sur la Seine : la tour Eiffel au trait et un horizon rose doré.',
        'style.ibm.name': 'IBM',
        'style.ibm.desc': "La typographie IBM Plex sur l'échelle de gris de Carbon : un seul bleu interactif discret, des gris plats et des angles nets.",
        'style.zcode.name': 'ZCode',
        'style.zcode.desc': "Palette de l'espace de travail ZCode de Z.ai : canevas gris neutre, marque monochrome noir et blanc, accents bleus discrets, sans dégradés décoratifs.",
      },
      de: {
        'panel.fonts': 'Eigene Schriften verwenden',
        'panel.fontRoleText': 'Oberfläche und Gespräch',
        'panel.fontRoleCode': 'Code',
        'panel.fontRoleTerminal': 'Terminal',
        'panel.fontPreview': 'Vorschau',
        'panel.fontsNote': 'Mitgelieferte Schriften gehören zum Plugin (SIL OFL 1.1); die Systemliste wird lokal gelesen und verlässt das Gerät nicht.',
        'panel.fontSystemGroup': 'Auf diesem Gerät installiert',
        'panel.fontBuiltinGroup': 'Im Plugin enthalten',
        'panel.fontInputPlaceholder': 'Schriftnamen eingeben oder wählen',
        'panel.fontSystemFailed': 'Installierte Schriften konnten nicht gelesen werden; es werden nur mitgelieferte angezeigt.',
        'style.eyecare.name': 'Augenschonend',
        'style.eyecare.desc': 'Kontrastarme bohnengrüne Flächen für langes Lesen.',
        'style.mario.name': 'Pilzkönigreich',
        'style.mario.desc': 'Blauer Himmel, Münzen und ein Pixel-Klempner; 8-Bit-Nostalgie.',
        'style.gta.name': 'Los Santos',
        'style.gta.desc': 'Sonnenuntergangsorange und Nachtviolett an einer Neonküste.',
        'style.sakura.name': 'Sakura',
        'style.sakura.desc': 'Blasse Blüten auf warmem Papier, weiches Frühlingslicht.',
        'style.ocean.name': 'Tiefsee',
        'style.ocean.desc': 'Ruhiges blaues Wasser und türkise Lichtmuster.',
        'style.newsprint.name': 'Zeitung',
        'style.newsprint.desc': 'Cremepapier und Rasterpunkte, Gefühl von Bleisatz.',
        'style.claude.name': 'Claude',
        'style.claude.desc': 'Warmes Papier und Terrakotta, eine ruhige serifenlose Lesefläche.',
        'style.opencode.name': 'Open Code',
        'style.opencode.desc': 'Neutrale Grautöne mit Pfirsich-Akzent, zurückhaltendes Werkzeug.',
        'style.jinan.name': 'Jinan',
        'style.jinan.desc': 'Quellstadt-Grün: Qianfo-Grat und Baotu-Quellen.',
        'style.paris.name': 'Paris',
        'style.paris.desc': 'Seine-Dämmerung: Eiffelturm als Strichzeichnung, roségoldene Skyline.',
        'style.ibm.name': 'IBM',
        'style.ibm.desc': 'IBM Plex auf der Graustufenleiter von Carbon: ein zurückhaltendes Interaktionsblau, flache Grautöne und kantige Ecken.',
        'style.zcode.name': 'ZCode',
        'style.zcode.desc': 'Arbeitsbereich-Palette von Z.ai ZCode: neutraler grauer Canvas, monochrome Schwarz-Weiß-Marke, zurückhaltende blaue Akzente, ohne dekorative Verläufe.',
      },
      ru: {
        'panel.fonts': 'Свои шрифты',
        'panel.fontRoleText': 'Интерфейс и диалог',
        'panel.fontRoleCode': 'Код',
        'panel.fontRoleTerminal': 'Терминал',
        'panel.fontPreview': 'Предпросмотр',
        'panel.fontsNote': 'Встроенные шрифты поставляются с плагином (SIL OFL 1.1); список системных читается на этом устройстве и никуда не отправляется.',
        'panel.fontSystemGroup': 'Установлены на этом устройстве',
        'panel.fontBuiltinGroup': 'Встроены в плагин',
        'panel.fontInputPlaceholder': 'Введите или выберите название шрифта',
        'panel.fontSystemFailed': 'Не удалось прочитать системные шрифты; показаны только встроенные.',
        'style.eyecare.name': 'Комфорт для глаз',
        'style.eyecare.desc': 'Малоконтрастные бобово-зелёные поверхности для долгого чтения.',
        'style.mario.name': 'Грибное королевство',
        'style.mario.desc': 'Синее небо, монеты и пиксельный сантехник; ностальгия 8 бит.',
        'style.gta.name': 'Лос-Сантос',
        'style.gta.desc': 'Закатный оранжевый и ночной фиолетовый на неоновом побережье.',
        'style.sakura.name': 'Сакура',
        'style.sakura.desc': 'Бледные лепестки на тёплой бумаге, мягкий весенний свет.',
        'style.ocean.name': 'Глубина',
        'style.ocean.desc': 'Спокойная синяя вода и бирюзовые блики.',
        'style.newsprint.name': 'Газета',
        'style.newsprint.desc': 'Кремовая бумага и полутоновая сетка, дух типографии.',
        'style.claude.name': 'Claude',
        'style.claude.desc': 'Тёплая бумага и терракота, спокойная поверхность для чтения без засечек.',
        'style.opencode.name': 'Open Code',
        'style.opencode.desc': 'Нейтральные серые с персиковым акцентом, сдержанный инструмент.',
        'style.jinan.name': 'Цзинань',
        'style.jinan.desc': 'Зелень города источников: хребет Цяньфо и ключи Баоту.',
        'style.paris.name': 'Париж',
        'style.paris.desc': 'Сумерки на Сене: Эйфелева башня линией и розово-золотой горизонт.',
        'style.ibm.name': 'IBM',
        'style.ibm.desc': 'Гарнитура IBM Plex на серой шкале Carbon: один сдержанный интерактивный синий, плоские серые тона и строгие прямые углы.',
        'style.zcode.name': 'ZCode',
        'style.zcode.desc': 'Палитра рабочего пространства ZCode от Z.ai: нейтральный серый холст, монохромный бренд, сдержанные синие акценты, без декоративных градиентов.',
      },
      pt: {
        'panel.fonts': 'Usar fontes personalizadas',
        'panel.fontRoleText': 'Interface e conversa',
        'panel.fontRoleCode': 'Código',
        'panel.fontRoleTerminal': 'Terminal',
        'panel.fontPreview': 'Pré-visualização',
        'panel.fontsNote': 'As fontes incluídas acompanham o plugin (SIL OFL 1.1); a lista do sistema é lida nesta máquina e não sai dela.',
        'panel.fontSystemGroup': 'Instaladas nesta máquina',
        'panel.fontBuiltinGroup': 'Incluídas no plugin',
        'panel.fontInputPlaceholder': 'Digite ou escolha o nome da fonte',
        'panel.fontSystemFailed': 'Não foi possível ler as fontes do sistema; apenas as incluídas são exibidas.',
        'style.eyecare.name': 'Conforto visual',
        'style.eyecare.desc': 'Superfícies verde-feijão de baixo contraste para leituras longas.',
        'style.mario.name': 'Reino Cogumelo',
        'style.mario.desc': 'Céu azul, moedas e um encanador em pixels; nostalgia 8 bits.',
        'style.gta.name': 'Los Santos',
        'style.gta.desc': 'Laranja de pôr do sol e violeta noturno numa costa neon.',
        'style.sakura.name': 'Sakura',
        'style.sakura.desc': 'Pétalas pálidas em papel quente, luz suave de primavera.',
        'style.ocean.name': 'Mar profundo',
        'style.ocean.desc': 'Água azul tranquila e cáusticas turquesa.',
        'style.newsprint.name': 'Jornal',
        'style.newsprint.desc': 'Papel creme e retícula de meio-tom, sabor de tipografia.',
        'style.claude.name': 'Claude',
        'style.claude.desc': 'Papel quente e terracota, uma superfície de leitura serena sem serifa.',
        'style.opencode.name': 'Open Code',
        'style.opencode.desc': 'Cinzas neutros com acento pêssego, ferramenta discreta.',
        'style.jinan.name': 'Jinan',
        'style.jinan.desc': 'Verde da cidade das fontes: a crista de Qianfo e as fontes de Baotu.',
        'style.paris.name': 'Paris',
        'style.paris.desc': 'Crepúsculo no Sena: a torre Eiffel em traço e um horizonte rosa-dourado.',
        'style.ibm.name': 'IBM',
        'style.ibm.desc': 'Tipografia IBM Plex sobre a escala de cinzas do Carbon: um azul interativo contido, cinzas planos e cantos retos.',
        'style.zcode.name': 'ZCode',
        'style.zcode.desc': 'Paleta do workspace ZCode da Z.ai: tela cinza neutra, marca monocromática em preto e branco, acentos azuis discretos, sem gradientes decorativos.',
      },
    };

    const DICTS_V12 = (function mergeV12() {
      const merged = {};
      for (const locale of Object.keys(DICTS_V11)) {
        merged[locale] = Object.assign({}, DICTS_V11[locale], EXTRA_COPY_V12[locale]);
      }
      return merged;
    })();

    /* Copy for the font panel (v1.4–v1.15). Chinese and English are the
       authored pair and every other locale carries the same keys, so the panel
       never falls back to another language mid-sentence. */
    const EXTRA_COPY_V14 = {
      zh: {
        'panel.fontsHint': '默认沿用所选风格自带的字体；勾选后可分别设置界面骨架、对话正文、正文标题、会话标题、代码与工具五个区域的字体。每个区域只选一款，中文沿字体链回退到下一款能画它的字体。终端字体仍由 设置 → 通用 管理。',
        'panel.fontSlotUi': '界面骨架',
        'panel.fontSlotBody': '对话正文',
        'panel.fontSlotHeading': '正文标题',
        'panel.fontSlotSessionTitle': '会话标题',
        'panel.fontSlotCode': '代码与工具',
        'panel.fontSlotTerminal': '侧栏终端',
        'panel.fontSample.ui': '侧栏 · 菜单 · 按钮 · 设置',
        'panel.fontSample.body': '对话正文样张：中文与 English 混排，数字 0123，标点「，。？！」。',
        'panel.fontSample.heading': '正文标题样张 Heading',
        'panel.fontSample.sessionTitle': '会话标题示例 Session title',
        'panel.fontSample.headingShort': '二级标题 Heading',
        'panel.fontSample.code': 'const greet = (name) => "hi " + name; // 注释',
        'panel.fontSample.terminal': 'PS> npm run build',
        'panel.fontFollowLook': '跟随当前风格',
        'panel.fontFollow': '跟随',
        'panel.fontSystemDefault': '系统默认',
        'panel.fontGenericSans': '系统界面字体',
        'panel.fontGenericMono': '系统等宽字体',
        'panel.fontSyncUi': '同时写入 设置 → 通用 的「正文字体」',
        'panel.fontSyncCode': '同时写入 设置 → 通用 的「代码字体」',
        'panel.fontSyncTerminal': '同时写入 设置 → 通用 的「终端字体」',
        'panel.fontSyncLocal': '只作用于本插件，不写入设置',
        'panel.fontLigaturesUnsupported': '当前代码字体不支持连字',
        'panel.fontLigaturesUnknown': '是否支持连字取决于该字体',
        'panel.fontLatin': '字体',
        'panel.fontSearch': '搜索字体',
        'panel.fontNoMatch': '没有匹配的字体',
        'panel.fontLigatures': '代码连字（=> !== 等）',
        'panel.fontWeight': '代码字重',
        'panel.fontTitleWeight': '粗细',
        'panel.fontWeightAuto': '自动',
        'panel.specimenTitle': '整体预览',
        'panel.fontsNativeNote': 'DSH 的 设置 → 通用 是字体基线：本插件只读取它，不再写入。这里选择的字体只在对应区域覆盖基线；侧栏终端继续跟随 设置 → 通用。',
        'panel.fontsSaved': '自定义字体设置已保存，重新勾选即可恢复；想彻底清空请点下面的「清除自定义字体」。',
        'panel.fontResetInfo': '点一下会清空：五个区域的字体选择、会话标题字重、连字开关、代码字重，并关闭「使用自定义字体」。',
        'panel.fontResetPlan': '「设置 → 通用」不会被改动；清空后各区域回到当前风格或设置基线。',
        'panel.fontResetTerminal': '恢复为原来的设置（风格不涉及终端字体）',
        'panel.fontChain': '当前字体链：',
        'panel.fontChainHostUnset': '没有设置，跟随 设置 → 通用 的值。',
        'panel.fontResetRestoreBefore': '原来的值',
        'panel.fontResetConfirm': '确认清除？',
        'panel.fontResetMore': '这个按钮会做什么',
        'panel.fontSystemRetry': '重试',
        'panel.fontRefresh': '重新读取本机字体',
        'panel.fontSourceLoading': '正在读取本机字体…',
        'panel.fontPickerUse': '使用该字体名',
        'panel.fontReset': '清除自定义字体',
      },
      en: {
        'panel.fontsHint': 'By default each look brings its own fonts. Turn this on to set a family for the interface chrome, conversation body, body headings, session title, and code & tools. One family per area; Chinese text falls through the chain to the next family that can draw it. The sidebar terminal stays under Settings → General.',
        'panel.fontSlotUi': 'Interface chrome',
        'panel.fontSlotBody': 'Conversation body',
        'panel.fontSlotHeading': 'Body headings',
        'panel.fontSlotSessionTitle': 'Session title',
        'panel.fontSlotCode': 'Code & tools',
        'panel.fontSlotTerminal': 'Sidebar terminal',
        'panel.fontSample.ui': 'Sidebar · menus · buttons · settings',
        'panel.fontSample.body': 'Body sample: mixed 中文 and English, digits 0123, punctuation “, . ? !”.',
        'panel.fontSample.heading': 'Body heading sample',
        'panel.fontSample.sessionTitle': 'Session title sample',
        'panel.fontSample.headingShort': 'Second level heading',
        'panel.fontSample.code': 'const greet = (name) => "hi " + name; // comment',
        'panel.fontSample.terminal': 'PS> npm run build',
        'panel.fontFollowLook': 'Follow the current look',
        'panel.fontFollow': 'Follow',
        'panel.fontSystemDefault': 'System default',
        'panel.fontGenericSans': 'System UI font',
        'panel.fontGenericMono': 'System monospace',
        'panel.fontSyncUi': 'Also written to Settings → General (body font)',
        'panel.fontSyncCode': 'Also written to Settings → General (code font)',
        'panel.fontSyncTerminal': 'Also written to Settings → General (terminal font)',
        'panel.fontSyncLocal': 'Only affects this plugin; not written to Settings',
        'panel.fontLigaturesUnsupported': 'This code font has no ligatures',
        'panel.fontLigaturesUnknown': 'Ligature support depends on the font',
        'panel.fontLatin': 'Font',
        'panel.fontSearch': 'Search fonts',
        'panel.fontNoMatch': 'No matching font',
        'panel.fontLigatures': 'Code ligatures (=> !== …)',
        'panel.fontWeight': 'Code weight',
        'panel.fontTitleWeight': 'Weight',
        'panel.fontWeightAuto': 'Auto',
        'panel.specimenTitle': 'Full preview',
        'panel.fontsNativeNote': 'DSH Settings → General is the baseline: this plugin reads it and never writes it. A face chosen here only overrides the matching area; the sidebar terminal keeps following Settings → General.',
        'panel.fontsSaved': 'Your custom font settings are kept: turn this back on to restore them. To clear them completely, use Clear custom fonts below.',
        'panel.fontResetInfo': 'Clears the font choice in all five slots, the session title weight, the ligature switch and the code weight, then turns "Use custom fonts" off.',
        'panel.fontResetPlan': 'Settings → General is left untouched; cleared slots fall back to the current look or the Settings baseline.',
        'panel.fontResetTerminal': 'restored to its previous value (looks do not style the terminal)',
        'panel.fontChain': 'Font chain: ',
        'panel.fontChainHostUnset': 'Not set; follows Settings → General.',
        'panel.fontResetRestoreBefore': 'the previous value',
        'panel.fontResetConfirm': 'Confirm clear',
        'panel.fontResetMore': 'What this button does',
        'panel.fontSystemRetry': 'Retry',
        'panel.fontRefresh': 'Reload installed fonts',
        'panel.fontSourceLoading': 'Reading installed fonts…',
        'panel.fontPickerUse': 'Use this family',
        'panel.fontReset': 'Clear custom fonts',
      },
      ja: {
        'panel.fontsHint': '選択したスタイルのフォントを既定で使います。チェックすると、インターフェース、会話本文、本文の見出し、会話タイトル、コードとツールの5つの領域にそれぞれフォントを指定できます。1領域につき1つ選び、中国語はフォントチェーンをたどって描ける次のフォントに切り替わります。サイドバーのターミナルは「設定 → 一般」のままです。',
        'panel.fontSlotUi': 'インターフェース',
        'panel.fontSlotBody': '会話本文',
        'panel.fontSlotHeading': '本文の見出し',
        'panel.fontSlotSessionTitle': '会話タイトル',
        'panel.fontSlotCode': 'コードとツール',
        'panel.fontSlotTerminal': 'サイドバーのターミナル',
        'panel.fontSample.ui': 'サイドバー · メニュー · ボタン · 設定',
        'panel.fontSample.body': '会話本文の見本：中文と English の混在、数字 0123、約物「，。？！」。',
        'panel.fontSample.heading': '本文見出しの見本 Heading',
        'panel.fontSample.sessionTitle': '会話タイトル見本 Session title',
        'panel.fontSample.headingShort': '第2見出し Heading',
        'panel.fontSample.code': 'const greet = (name) => "hi " + name; // コメント',
        'panel.fontSample.terminal': 'PS> npm run build',
        'panel.fontFollowLook': '現在のスタイルに従う',
        'panel.fontFollow': '従う',
        'panel.fontSystemDefault': 'システム既定',
        'panel.fontGenericSans': 'システム UI フォント',
        'panel.fontGenericMono': 'システム等幅フォント',
        'panel.fontSyncUi': '設定 → 一般 の「本文フォント」にも書き込みます',
        'panel.fontSyncCode': '設定 → 一般 の「コードフォント」にも書き込みます',
        'panel.fontSyncTerminal': '設定 → 一般 の「ターミナルフォント」にも書き込みます',
        'panel.fontSyncLocal': '本プラグインのみに適用され、設定には書き込みません',
        'panel.fontLigaturesUnsupported': 'このコードフォントは合字に対応していません',
        'panel.fontLigaturesUnknown': '合字の対応はフォント次第です',
        'panel.fontLatin': 'フォント',
        'panel.fontSearch': 'フォントを検索',
        'panel.fontNoMatch': '一致するフォントがありません',
        'panel.fontLigatures': 'コード合字（=> !== など）',
        'panel.fontWeight': 'コードの太さ',
        'panel.fontTitleWeight': '太さ',
        'panel.fontWeightAuto': '自動',
        'panel.specimenTitle': '全体プレビュー',
        'panel.fontsNativeNote': 'DSH の「設定 → 一般」はベースラインです。このプラグインは読み取るだけで、書き込みません。ここで選んだフォントは対応する領域だけを上書きし、サイドバーのターミナルは「設定 → 一般」に従います。',
        'panel.fontsSaved': 'カスタムフォントの設定は保存されています。再びチェックすると復元されます。完全に消すには下の「カスタムフォントを消去」を押してください。',
        'panel.fontResetInfo': '消去されるもの：5 つの領域のフォント選択、会話タイトルの太さ、リガチャの切り替え、コードの太さ。「カスタムフォントを使う」もオフになります。',
        'panel.fontResetPlan': '「設定 → 一般」は変更されません。消去後は各領域が現在のスタイルまたは設定のベースラインに戻ります。',
        'panel.fontResetTerminal': '元の設定に戻る（スタイルはターミナルフォントを扱いません）',
        'panel.fontChain': 'フォントの連鎖：',
        'panel.fontChainHostUnset': '未設定。設定 → 一般 の値に従います。',
        'panel.fontResetRestoreBefore': '元の値',
        'panel.fontResetConfirm': '消去を確認',
        'panel.fontResetMore': 'このボタンの動作',
        'panel.fontSystemRetry': '再試行',
        'panel.fontRefresh': '端末のフォントを再読み込み',
        'panel.fontSourceLoading': '端末のフォントを読み取り中…',
        'panel.fontPickerUse': 'このフォント名を使う',
        'panel.fontReset': 'カスタムフォントを消去',
      },
      es: {
        'panel.fontsHint': 'Por defecto se usan las fuentes del estilo elegido. Actívalo para dar su propia fuente a la interfaz, el cuerpo de la conversación, los títulos del cuerpo, el título de la sesión y el código y las herramientas. Una sola fuente por área; el chino baja por la cadena hasta la siguiente que pueda dibujarlo. La terminal lateral sigue en Ajustes → General.',
        'panel.fontSlotUi': 'Interfaz',
        'panel.fontSlotBody': 'Cuerpo de la conversación',
        'panel.fontSlotHeading': 'Títulos del cuerpo',
        'panel.fontSlotSessionTitle': 'Título de la sesión',
        'panel.fontSlotCode': 'Código y herramientas',
        'panel.fontSlotTerminal': 'Terminal lateral',
        'panel.fontSample.ui': 'Barra lateral · menús · botones · ajustes',
        'panel.fontSample.body': 'Muestra del cuerpo: 中文 y English mezclados, dígitos 0123, puntuación «, . ? !».',
        'panel.fontSample.heading': 'Muestra de título del cuerpo',
        'panel.fontSample.sessionTitle': 'Muestra de título de la sesión',
        'panel.fontSample.headingShort': 'Título de segundo nivel',
        'panel.fontSample.code': 'const greet = (name) => "hi " + name; // comentario',
        'panel.fontSample.terminal': 'PS> npm run build',
        'panel.fontFollowLook': 'Seguir el estilo actual',
        'panel.fontFollow': 'Seguir',
        'panel.fontSystemDefault': 'Predeterminada del sistema',
        'panel.fontGenericSans': 'Fuente del sistema',
        'panel.fontGenericMono': 'Monoespaciada del sistema',
        'panel.fontSyncUi': 'También se escribe en Ajustes → General (fuente del cuerpo)',
        'panel.fontSyncCode': 'También se escribe en Ajustes → General (fuente del código)',
        'panel.fontSyncTerminal': 'También se escribe en Ajustes → General (fuente de la terminal)',
        'panel.fontSyncLocal': 'Solo afecta a este plugin; no se escribe en Ajustes',
        'panel.fontLigaturesUnsupported': 'Esta fuente de código no tiene ligaduras',
        'panel.fontLigaturesUnknown': 'Las ligaduras dependen de la fuente',
        'panel.fontLatin': 'Fuente',
        'panel.fontSearch': 'Buscar fuentes',
        'panel.fontNoMatch': 'Ninguna fuente coincide',
        'panel.fontLigatures': 'Ligaduras de código (=> !== …)',
        'panel.fontWeight': 'Grosor del código',
        'panel.fontTitleWeight': 'Grosor',
        'panel.fontWeightAuto': 'Automático',
        'panel.specimenTitle': 'Vista completa',
        'panel.fontsNativeNote': 'Ajustes → General de DSH es la base: este plugin la lee y nunca la escribe. La fuente elegida aquí solo sustituye el área correspondiente; la terminal lateral sigue usando Ajustes → General.',
        'panel.fontsSaved': 'Tu configuración de fuentes se conserva: vuelve a marcarlo para restaurarla. Para borrarla del todo, usa «Borrar fuentes personalizadas» abajo.',
        'panel.fontResetInfo': 'Borra: la fuente de las cinco áreas, el grosor del título de la sesión, el interruptor de ligaduras y el grosor del código, y desactiva «Usar fuentes personalizadas».',
        'panel.fontResetPlan': 'Ajustes → General no se modifica; al borrar, cada área vuelve al estilo actual o a la base de Ajustes.',
        'panel.fontResetTerminal': 'vuelve a su valor anterior (los estilos no tocan la terminal)',
        'panel.fontChain': 'Cadena de fuentes: ',
        'panel.fontChainHostUnset': 'Sin definir; sigue Ajustes → General.',
        'panel.fontResetRestoreBefore': 'el valor anterior',
        'panel.fontResetConfirm': 'Confirmar borrado',
        'panel.fontResetMore': 'Qué hace este botón',
        'panel.fontSystemRetry': 'Reintentar',
        'panel.fontRefresh': 'Recargar fuentes del sistema',
        'panel.fontSourceLoading': 'Leyendo las fuentes instaladas…',
        'panel.fontPickerUse': 'Usar esta familia',
        'panel.fontReset': 'Borrar fuentes personalizadas',
      },
      fr: {
        'panel.fontsHint': "Par défaut, chaque style apporte ses propres polices. Cochez pour donner sa police à l'interface, au corps de la conversation, aux titres du corps, au titre de la session et au code et aux outils. Une seule police par zone ; le chinois descend la chaîne jusqu'à la suivante capable de le dessiner. Le terminal latéral reste géré dans Paramètres → Général.",
        'panel.fontSlotUi': 'Interface',
        'panel.fontSlotBody': 'Corps de la conversation',
        'panel.fontSlotHeading': 'Titres du corps',
        'panel.fontSlotSessionTitle': 'Titre de la session',
        'panel.fontSlotCode': 'Code et outils',
        'panel.fontSlotTerminal': 'Terminal latéral',
        'panel.fontSample.ui': 'Barre latérale · menus · boutons · réglages',
        'panel.fontSample.body': 'Aperçu du corps : 中文 et English mêlés, chiffres 0123, ponctuation « , . ? ! ».',
        'panel.fontSample.heading': 'Aperçu de titre du corps',
        'panel.fontSample.sessionTitle': 'Aperçu de titre de session',
        'panel.fontSample.headingShort': 'Titre de deuxième niveau',
        'panel.fontSample.code': 'const greet = (name) => "hi " + name; // commentaire',
        'panel.fontSample.terminal': 'PS> npm run build',
        'panel.fontFollowLook': 'Suivre le style actuel',
        'panel.fontFollow': 'Suivre',
        'panel.fontSystemDefault': 'Police système par défaut',
        'panel.fontGenericSans': "Police système de l'interface",
        'panel.fontGenericMono': 'Police à chasse fixe système',
        'panel.fontSyncUi': 'Écrit aussi dans Paramètres → Général (police du corps)',
        'panel.fontSyncCode': 'Écrit aussi dans Paramètres → Général (police du code)',
        'panel.fontSyncTerminal': 'Écrit aussi dans Paramètres → Général (police du terminal)',
        'panel.fontSyncLocal': 'Ne concerne que ce plugin ; non écrit dans les paramètres',
        'panel.fontLigaturesUnsupported': "Cette police de code n'a pas de ligatures",
        'panel.fontLigaturesUnknown': 'Les ligatures dépendent de la police',
        'panel.fontLatin': 'Police',
        'panel.fontSearch': 'Rechercher des polices',
        'panel.fontNoMatch': 'Aucune police correspondante',
        'panel.fontLigatures': 'Ligatures de code (=> !== …)',
        'panel.fontWeight': 'Graisse du code',
        'panel.fontTitleWeight': 'Graisse',
        'panel.fontWeightAuto': 'Automatique',
        'panel.specimenTitle': 'Aperçu complet',
        'panel.fontsNativeNote': "Paramètres → Général de DSH sert de base : ce plugin la lit sans jamais l’écrire. La police choisie ici ne remplace que la zone correspondante ; le terminal latéral continue de suivre Paramètres → Général.",
        'panel.fontsSaved': 'Votre configuration de polices est conservée : recochez pour la restaurer. Pour tout effacer, utilisez « Effacer les polices personnalisées » ci-dessous.',
        'panel.fontResetInfo': 'Efface : le choix de police des cinq zones, la graisse du titre de la session, l’option de ligatures et la graisse du code, puis désactive « Utiliser des polices personnalisées ».',
        'panel.fontResetPlan': 'Paramètres → Général n’est pas modifié ; après l’effacement, chaque zone revient au style actuel ou à la base des paramètres.',
        'panel.fontResetTerminal': 'revient à sa valeur précédente (les styles ne touchent pas au terminal)',
        'panel.fontChain': 'Chaîne de polices : ',
        'panel.fontChainHostUnset': 'Non défini ; suit Paramètres → Général.',
        'panel.fontResetRestoreBefore': 'la valeur précédente',
        'panel.fontResetConfirm': 'Confirmer l’effacement',
        'panel.fontResetMore': 'Ce que fait ce bouton',
        'panel.fontSystemRetry': 'Réessayer',
        'panel.fontRefresh': 'Recharger les polices installées',
        'panel.fontSourceLoading': 'Lecture des polices installées…',
        'panel.fontPickerUse': 'Utiliser cette famille',
        'panel.fontReset': 'Effacer les polices personnalisées',
      },
      de: {
        'panel.fontsHint': 'Standardmäßig bringt jeder Stil seine eigenen Schriften mit. Aktiviert bekommen Oberfläche, Gesprächstext, Textüberschriften, Sitzungstitel sowie Code und Werkzeuge jeweils eine eigene Schrift. Eine Schrift pro Bereich; chinesischer Text fällt die Kette hinab zur nächsten, die ihn darstellen kann. Das Seitenleisten-Terminal bleibt unter Einstellungen → Allgemein.',
        'panel.fontSlotUi': 'Oberfläche',
        'panel.fontSlotBody': 'Gesprächstext',
        'panel.fontSlotHeading': 'Textüberschriften',
        'panel.fontSlotSessionTitle': 'Sitzungstitel',
        'panel.fontSlotCode': 'Code und Werkzeuge',
        'panel.fontSlotTerminal': 'Seitenleisten-Terminal',
        'panel.fontSample.ui': 'Seitenleiste · Menüs · Schaltflächen · Einstellungen',
        'panel.fontSample.body': 'Textmuster: 中文 und English gemischt, Ziffern 0123, Zeichen „, . ? !“.',
        'panel.fontSample.heading': 'Textüberschriften-Muster',
        'panel.fontSample.sessionTitle': 'Sitzungstitel-Muster',
        'panel.fontSample.headingShort': 'Überschrift zweiter Ebene',
        'panel.fontSample.code': 'const greet = (name) => "hi " + name; // Kommentar',
        'panel.fontSample.terminal': 'PS> npm run build',
        'panel.fontFollowLook': 'Aktuellem Stil folgen',
        'panel.fontFollow': 'Folgen',
        'panel.fontSystemDefault': 'Systemstandard',
        'panel.fontGenericSans': 'System-Oberflächenschrift',
        'panel.fontGenericMono': 'System-Monospace',
        'panel.fontSyncUi': 'Wird auch in Einstellungen → Allgemein geschrieben (Textschrift)',
        'panel.fontSyncCode': 'Wird auch in Einstellungen → Allgemein geschrieben (Codeschrift)',
        'panel.fontSyncTerminal': 'Wird auch in Einstellungen → Allgemein geschrieben (Terminalschrift)',
        'panel.fontSyncLocal': 'Gilt nur für dieses Plugin, nicht für die Einstellungen',
        'panel.fontLigaturesUnsupported': 'Diese Codeschrift hat keine Ligaturen',
        'panel.fontLigaturesUnknown': 'Ligaturen hängen von der Schrift ab',
        'panel.fontLatin': 'Schrift',
        'panel.fontSearch': 'Schriften suchen',
        'panel.fontNoMatch': 'Keine passende Schrift',
        'panel.fontLigatures': 'Code-Ligaturen (=> !== …)',
        'panel.fontWeight': 'Code-Schriftstärke',
        'panel.fontTitleWeight': 'Schriftstärke',
        'panel.fontWeightAuto': 'Automatisch',
        'panel.specimenTitle': 'Gesamtvorschau',
        'panel.fontsNativeNote': 'Einstellungen → Allgemein von DSH ist die Basis: Dieses Plugin liest sie nur und schreibt sie nie. Die hier gewählte Schrift überschreibt nur den passenden Bereich; das Seitenleisten-Terminal folgt weiterhin Einstellungen → Allgemein.',
        'panel.fontsSaved': 'Deine Schriftauswahl bleibt gespeichert: erneut aktivieren stellt sie wieder her. Zum vollständigen Löschen unten „Eigene Schriften löschen“ verwenden.',
        'panel.fontResetInfo': 'Löscht: die Schriftwahl in allen fünf Bereichen, die Stärke des Sitzungstitels, den Ligatur-Schalter und das Code-Gewicht; „Eigene Schriften verwenden“ wird ausgeschaltet.',
        'panel.fontResetPlan': 'Einstellungen → Allgemein bleibt unverändert; nach dem Löschen fallen die Bereiche auf den aktuellen Stil oder die Einstellungsbasis zurück.',
        'panel.fontResetTerminal': 'wird auf den vorherigen Wert zurückgesetzt (Stile betreffen das Terminal nicht)',
        'panel.fontChain': 'Schriftkette: ',
        'panel.fontChainHostUnset': 'Nicht gesetzt; folgt Einstellungen → Allgemein.',
        'panel.fontResetRestoreBefore': 'der vorherige Wert',
        'panel.fontResetConfirm': 'Löschen bestätigen',
        'panel.fontResetMore': 'Was dieser Knopf tut',
        'panel.fontSystemRetry': 'Erneut versuchen',
        'panel.fontRefresh': 'Installierte Schriften neu laden',
        'panel.fontSourceLoading': 'Installierte Schriften werden gelesen…',
        'panel.fontPickerUse': 'Diese Familie verwenden',
        'panel.fontReset': 'Eigene Schriften löschen',
      },
      ru: {
        'panel.fontsHint': 'По умолчанию используются шрифты выбранного стиля. Включите, чтобы задать собственную гарнитуру интерфейсу, тексту беседы, заголовкам текста, заголовку сессии, а также коду и инструментам. По одной гарнитуре на область; китайский текст спускается по цепочке к следующей, которая его нарисует. Терминал на боковой панели по-прежнему в Настройки → Общие.',
        'panel.fontSlotUi': 'Интерфейс',
        'panel.fontSlotBody': 'Текст беседы',
        'panel.fontSlotHeading': 'Заголовки текста',
        'panel.fontSlotSessionTitle': 'Заголовок сессии',
        'panel.fontSlotCode': 'Код и инструменты',
        'panel.fontSlotTerminal': 'Терминал на боковой панели',
        'panel.fontSample.ui': 'Боковая панель · меню · кнопки · настройки',
        'panel.fontSample.body': 'Образец текста: 中文 и English вместе, цифры 0123, знаки «, . ? !».',
        'panel.fontSample.heading': 'Образец заголовка текста',
        'panel.fontSample.sessionTitle': 'Образец заголовка сессии',
        'panel.fontSample.headingShort': 'Заголовок второго уровня',
        'panel.fontSample.code': 'const greet = (name) => "hi " + name; // комментарий',
        'panel.fontSample.terminal': 'PS> npm run build',
        'panel.fontFollowLook': 'Следовать текущему стилю',
        'panel.fontFollow': 'Следовать',
        'panel.fontSystemDefault': 'Системный по умолчанию',
        'panel.fontGenericSans': 'Системный шрифт интерфейса',
        'panel.fontGenericMono': 'Системный моноширинный',
        'panel.fontSyncUi': 'Также записывается в Настройки → Общие (шрифт текста)',
        'panel.fontSyncCode': 'Также записывается в Настройки → Общие (шрифт кода)',
        'panel.fontSyncTerminal': 'Также записывается в Настройки → Общие (шрифт терминала)',
        'panel.fontSyncLocal': 'Действует только в этом плагине и не пишется в настройки',
        'panel.fontLigaturesUnsupported': 'У этого шрифта кода нет лигатур',
        'panel.fontLigaturesUnknown': 'Поддержка лигатур зависит от шрифта',
        'panel.fontLatin': 'Гарнитура',
        'panel.fontSearch': 'Поиск шрифтов',
        'panel.fontNoMatch': 'Подходящих шрифтов нет',
        'panel.fontLigatures': 'Лигатуры кода (=> !== …)',
        'panel.fontWeight': 'Насыщенность кода',
        'panel.fontTitleWeight': 'Насыщенность',
        'panel.fontWeightAuto': 'Авто',
        'panel.specimenTitle': 'Общий предпросмотр',
        'panel.fontsNativeNote': 'Настройки → Общие в DSH — это базовая линия: плагин только читает её и никогда не записывает. Выбранный здесь шрифт заменяет только соответствующую область; терминал на боковой панели продолжает следовать Настройки → Общие.',
        'panel.fontsSaved': 'Настройки шрифтов сохранены: включите снова, чтобы вернуть их. Чтобы очистить их полностью, нажмите «Очистить свои шрифты» ниже.',
        'panel.fontResetInfo': 'Удаляет: выбор шрифтов во всех пяти областях, насыщенность заголовка сессии, переключатель лигатур и насыщенность кода; «Свои шрифты» выключается.',
        'panel.fontResetPlan': 'Настройки → Общие не изменяются; после очистки области возвращаются к текущему стилю или базовой линии настроек.',
        'panel.fontResetTerminal': 'возвращается к прежнему значению (стили не задают шрифт терминала)',
        'panel.fontChain': 'Цепочка шрифтов: ',
        'panel.fontChainHostUnset': 'Не задано; берётся из Настройки → Общие.',
        'panel.fontResetRestoreBefore': 'прежнее значение',
        'panel.fontResetConfirm': 'Подтвердить сброс',
        'panel.fontResetMore': 'Что делает эта кнопка',
        'panel.fontSystemRetry': 'Повторить',
        'panel.fontRefresh': 'Обновить системные шрифты',
        'panel.fontSourceLoading': 'Читаем системные шрифты…',
        'panel.fontPickerUse': 'Использовать это семейство',
        'panel.fontReset': 'Очистить свои шрифты',
      },
      pt: {
        'panel.fontsHint': 'Por padrão, cada estilo traz as próprias fontes. Ative para dar uma fonte própria à interface, ao corpo da conversa, aos títulos do corpo, ao título da sessão e ao código e ferramentas. Uma fonte por área; o chinês percorre a cadeia até a próxima capaz de desenhá-lo. O terminal lateral continua em Configurações → Geral.',
        'panel.fontSlotUi': 'Interface',
        'panel.fontSlotBody': 'Corpo da conversa',
        'panel.fontSlotHeading': 'Títulos do corpo',
        'panel.fontSlotSessionTitle': 'Título da sessão',
        'panel.fontSlotCode': 'Código e ferramentas',
        'panel.fontSlotTerminal': 'Terminal lateral',
        'panel.fontSample.ui': 'Barra lateral · menus · botões · configurações',
        'panel.fontSample.body': 'Amostra do corpo: 中文 e English misturados, dígitos 0123, pontuação «, . ? !».',
        'panel.fontSample.heading': 'Amostra de título do corpo',
        'panel.fontSample.sessionTitle': 'Amostra de título da sessão',
        'panel.fontSample.headingShort': 'Título de segundo nível',
        'panel.fontSample.code': 'const greet = (name) => "hi " + name; // comentário',
        'panel.fontSample.terminal': 'PS> npm run build',
        'panel.fontFollowLook': 'Seguir o estilo atual',
        'panel.fontFollow': 'Seguir',
        'panel.fontSystemDefault': 'Padrão do sistema',
        'panel.fontGenericSans': 'Fonte do sistema',
        'panel.fontGenericMono': 'Monoespaçada do sistema',
        'panel.fontSyncUi': 'Também é gravado em Configurações → Geral (fonte do corpo)',
        'panel.fontSyncCode': 'Também é gravado em Configurações → Geral (fonte do código)',
        'panel.fontSyncTerminal': 'Também é gravado em Configurações → Geral (fonte do terminal)',
        'panel.fontSyncLocal': 'Afeta apenas este plugin; não é gravado nas configurações',
        'panel.fontLigaturesUnsupported': 'Esta fonte de código não tem ligaduras',
        'panel.fontLigaturesUnknown': 'As ligaduras dependem da fonte',
        'panel.fontLatin': 'Fonte',
        'panel.fontSearch': 'Pesquisar fontes',
        'panel.fontNoMatch': 'Nenhuma fonte encontrada',
        'panel.fontLigatures': 'Ligaduras de código (=> !== …)',
        'panel.fontWeight': 'Peso do código',
        'panel.fontTitleWeight': 'Peso',
        'panel.fontWeightAuto': 'Automático',
        'panel.specimenTitle': 'Pré-visualização completa',
        'panel.fontsNativeNote': 'Configurações → Geral do DSH é a base: este plugin apenas a lê, nunca a grava. A fonte escolhida aqui substitui apenas a área correspondente; o terminal lateral continua seguindo Configurações → Geral.',
        'panel.fontsSaved': 'Suas configurações de fonte foram mantidas: marque de novo para restaurá-las. Para apagar tudo, use «Limpar fontes personalizadas» abaixo.',
        'panel.fontResetInfo': 'Limpa: a fonte das cinco áreas, o peso do título da sessão, a opção de ligaduras e o peso do código; «Usar fontes personalizadas» é desativado.',
        'panel.fontResetPlan': 'Configurações → Geral não é alterado; após a limpeza, cada área volta ao estilo atual ou à base das configurações.',
        'panel.fontResetTerminal': 'volta ao valor anterior (os estilos não definem a fonte do terminal)',
        'panel.fontChain': 'Cadeia de fontes: ',
        'panel.fontChainHostUnset': 'Não definido; segue Configurações → Geral.',
        'panel.fontResetRestoreBefore': 'o valor anterior',
        'panel.fontResetConfirm': 'Confirmar limpeza',
        'panel.fontResetMore': 'O que este botão faz',
        'panel.fontSystemRetry': 'Tentar de novo',
        'panel.fontRefresh': 'Recarregar fontes do sistema',
        'panel.fontSourceLoading': 'Lendo as fontes instaladas…',
        'panel.fontPickerUse': 'Usar esta família',
        'panel.fontReset': 'Limpar fontes personalizadas',
      },
    };

    const DICTS_V14 = (function mergeV14() {
      const merged = {};
      for (const locale of Object.keys(DICTS_V12)) {
        merged[locale] = Object.assign({}, EXTRA_COPY_V14.en, DICTS_V12[locale], EXTRA_COPY_V14[locale] || {});
      }
      return merged;
    })();
    /* ------------------------------------------------------------------ *
     * Hero slogans. Fifteen looks carry a localized headline; Minimal,    *
     * Blue and Eye comfort deliberately fall back to the host's own       *
     * headline. Official brand lines (GitHub, VS Code, Claude, IBM,       *
     * ZCode) stay as their official text; every other string is an        *
     * original or a literary, non-official translation.                   *
     * ------------------------------------------------------------------ */

    const SLOGAN_KEYS = {
      github: 'slogan.github',
      vscode: 'slogan.vscode',
      claude: 'slogan.claude',
      opencode: 'slogan.opencode',
      ibm: 'slogan.ibm',
      zcode: 'slogan.zcode',
      neon: 'slogan.neon',
      'pixel-core': 'slogan.pixel-core',
      mario: 'slogan.mario',
      gta: 'slogan.gta',
      sakura: 'slogan.sakura',
      ocean: 'slogan.ocean',
      newsprint: 'slogan.newsprint',
      jinan: 'slogan.jinan',
      paris: 'slogan.paris',
    };

    const EXTRA_SLOGAN_COPY = {
      zh: {
        'slogan.github': '肇造自兹',
        'slogan.vscode': '打造未来',
        'slogan.claude': '思之毋辍',
        'slogan.opencode': '开以为常，码以载道',
        'slogan.ibm': '一起创造',
        'slogan.zcode': '简单、迅捷、氛围十足！',
        'slogan.neon': '流光游走',
        'slogan.pixel-core': '按下开始',
        'slogan.mario': '先跳再说',
        'slogan.gta': '残阳既没，警笛斯鸣',
        'slogan.sakura': '樱方盛兮零如雪',
        'slogan.ocean': '水面之下',
        'slogan.newsprint': '字里行间',
        'slogan.jinan': '源头活水',
        'slogan.paris': '绕路看风景',
      },
      en: {
        'slogan.github': "Let's build from here",
        'slogan.vscode': 'Build what comes next',
        'slogan.claude': 'Keep thinking.',
        'slogan.opencode': 'Open by default',
        'slogan.ibm': "Let's create",
        'slogan.zcode': 'Simple, Fast, Vibe‑Ready !',
        'slogan.neon': 'Where the glow drifts',
        'slogan.pixel-core': 'Press start',
        'slogan.mario': 'Jump in',
        'slogan.gta': 'Sunset to sirens',
        'slogan.sakura': 'Fall in full bloom',
        'slogan.ocean': 'Below the surface',
        'slogan.newsprint': 'Between the lines',
        'slogan.jinan': 'From the spring',
        'slogan.paris': 'Take the scenic route',
      },
      ja: {
        'slogan.github': 'ここから、ともに築こう',
        'slogan.vscode': 'その先を、つくる',
        'slogan.claude': '考え続けよう',
        'slogan.opencode': 'はじめから、開かれている',
        'slogan.ibm': 'ともに創ろう',
        'slogan.zcode': 'シンプル、軽快、バイブ感たっぷり！',
        'slogan.neon': '光がたゆたう場所',
        'slogan.pixel-core': 'スタートを押して',
        'slogan.mario': 'まずは飛び込もう',
        'slogan.gta': '夕焼けから、サイレンへ',
        'slogan.sakura': '満開のまま、散る',
        'slogan.ocean': '水面の下へ',
        'slogan.newsprint': '行間を読む',
        'slogan.jinan': '泉より、湧く',
        'slogan.paris': '遠回りして、景色を見よう',
      },
      es: {
        'slogan.github': 'Construyamos desde aquí',
        'slogan.vscode': 'Construye lo que viene',
        'slogan.claude': 'Sigue pensando',
        'slogan.opencode': 'Abierto por defecto',
        'slogan.ibm': 'Creemos juntos',
        'slogan.zcode': '¡Simple, veloz, listo para el vibe!',
        'slogan.neon': 'Donde el resplandor se desliza',
        'slogan.pixel-core': 'Pulsa Start',
        'slogan.mario': 'Salta primero',
        'slogan.gta': 'Del ocaso a las sirenas',
        'slogan.sakura': 'Cae en plena floración',
        'slogan.ocean': 'Bajo la superficie',
        'slogan.newsprint': 'Entre líneas',
        'slogan.jinan': 'Desde el manantial',
        'slogan.paris': 'Toma la ruta panorámica',
      },
      fr: {
        'slogan.github': "Construisons à partir d'ici",
        'slogan.vscode': 'Bâtir la suite',
        'slogan.claude': 'Continuez à penser',
        'slogan.opencode': "Ouvert d'emblée",
        'slogan.ibm': 'Créons',
        'slogan.zcode': 'Simple, rapide, prêt à vibrer !',
        'slogan.neon': 'Là où la lueur flotte',
        'slogan.pixel-core': 'Appuyez sur Start',
        'slogan.mario': 'Sautez !',
        'slogan.gta': 'Du crépuscule aux sirènes',
        'slogan.sakura': 'Tomber en pleine floraison',
        'slogan.ocean': 'Sous la surface',
        'slogan.newsprint': 'Entre les lignes',
        'slogan.jinan': 'De la source',
        'slogan.paris': 'Prenez la route panoramique',
      },
      de: {
        'slogan.github': 'Lass uns von hier aus bauen',
        'slogan.vscode': 'Baue, was kommt',
        'slogan.claude': 'Weiterdenken',
        'slogan.opencode': 'Offen von Anfang an',
        'slogan.ibm': 'Lass uns gestalten',
        'slogan.zcode': 'Einfach, flott, bereit für den Vibe!',
        'slogan.neon': 'Wo das Glühen wandert',
        'slogan.pixel-core': 'Drück Start',
        'slogan.mario': 'Spring rein!',
        'slogan.gta': 'Von Abendrot zu Sirenen',
        'slogan.sakura': 'In voller Blüte fallen',
        'slogan.ocean': 'Unter der Oberfläche',
        'slogan.newsprint': 'Zwischen den Zeilen',
        'slogan.jinan': 'Aus der Quelle',
        'slogan.paris': 'Nimm den Umweg mit Aussicht',
      },
      ru: {
        'slogan.github': 'Строим отсюда',
        'slogan.vscode': 'Строй то, что впереди',
        'slogan.claude': 'Думайте дальше',
        'slogan.opencode': 'Открыто с самого начала',
        'slogan.ibm': 'Создадим',
        'slogan.zcode': 'Просто, быстро, вайб на максимум!',
        'slogan.neon': 'Там, где сияние плывёт',
        'slogan.pixel-core': 'Нажми «Старт»',
        'slogan.mario': 'Сначала прыгни',
        'slogan.gta': 'От заката до сирен',
        'slogan.sakura': 'Опадать в полном цвету',
        'slogan.ocean': 'Под поверхностью',
        'slogan.newsprint': 'Между строк',
        'slogan.jinan': 'Из родника',
        'slogan.paris': 'Выбери живописный путь',
      },
      pt: {
        'slogan.github': 'Construamos a partir daqui',
        'slogan.vscode': 'Constrói o que vem a seguir',
        'slogan.claude': 'Continua a pensar',
        'slogan.opencode': 'Aberto desde o início',
        'slogan.ibm': 'Vamos criar',
        'slogan.zcode': 'Simples, rápido, cheio de vibe!',
        'slogan.neon': 'Onde o brilho flutua',
        'slogan.pixel-core': 'Carrega no Start',
        'slogan.mario': 'Salta primeiro',
        'slogan.gta': 'Do crepúsculo às sirenes',
        'slogan.sakura': 'Cair em plena floração',
        'slogan.ocean': 'Sob a superfície',
        'slogan.newsprint': 'Nas entrelinhas',
        'slogan.jinan': 'Da nascente',
        'slogan.paris': 'Escolhe o caminho com vista',
      },
    };

    for (const locale of Object.keys(DICTS_V14)) {
      Object.assign(DICTS_V14[locale], EXTRA_SLOGAN_COPY[locale] || {});
    }
    /* ------------------------------------------------------------------ *
     * Selection state. Persisted per browser, applied through the theme    *
     * service's override layer so it composes with the host palette.      *
     * ------------------------------------------------------------------ */

    let store = null;
    let applyActive = function () {};
    /** The look in effect, for the panel's labels. */
    let activeLook = null;

    const DEFAULT_SELECTION = Object.freeze({ same: true, light: 'default', dark: 'default', font: DEFAULT_FONT });

    function normalizeStyleId(value) {
      return value === 'default' || STYLES.some((style) => style.id === value) ? value : 'default';
    }

    function normalizeSelection(value) {
      const source = value !== null && typeof value === 'object' ? value : {};
      const same = source.same !== false;
      const light = normalizeStyleId(source.light);
      const dark = normalizeStyleId(source.dark);
      const font = normalizeFont(source.font);
      if (same) {
        const unified = light === 'default' ? dark : light;
        return { same: true, light: unified, dark: unified, font: font };
      }
      return { same: false, light: light, dark: dark, font: font };
    }

    function readStoredSelection() {
      try {
        const raw = window.localStorage.getItem(STORAGE_KEY);
        if (raw === null || raw === '') return normalizeSelection(DEFAULT_SELECTION);
        // v1 stored a bare style id; v2-v6 store {v, same, light, dark[, font]}.
        if (raw === 'default' || STYLES.some((style) => style.id === raw)) {
          return normalizeSelection({ same: true, light: raw, dark: raw });
        }
        const parsed = JSON.parse(raw);
        const version = parsed !== null && typeof parsed === 'object' ? parsed.v : undefined;
        if (version === 2 || version === 3 || version === 4 || version === 5 || version === 6) {
          if (version < 5) {
            // v4 and older wrote `ligatures: false` for "never touched"; read it
            // as "follow the font" so an upgrade does not silently turn code
            // ligatures off for someone who never opened the checkbox.
            const legacyFont = parsed.font !== null && typeof parsed.font === 'object' ? parsed.font : null;
            return normalizeSelection({ same: parsed.same, light: parsed.light, dark: parsed.dark, font: legacyFont === null ? parsed.font : Object.assign({}, legacyFont, { ligatures: null }) });
          }
          return normalizeSelection(parsed);
        }
      } catch (_error) {
        // Unreadable storage or malformed JSON: fall back to the default look.
      }
      return normalizeSelection(DEFAULT_SELECTION);
    }

    function currentScheme() {
      return typeof document !== 'undefined' && document.body !== null && document.body.hasAttribute('data-ds-dark-theme')
        ? 'dark'
        : 'light';
    }

    /** The look in effect: a unified pick, or the pick for the live scheme. */
    function styleIdForScheme(selection, scheme) {
      if (selection.same) return selection.light;
      return scheme === 'dark' ? selection.dark : selection.light;
    }

    function createStore(initial) {
      let state = normalizeSelection(initial);
      const listeners = new Set();
      const commit = (next) => {
        state = next;
        try {
          window.localStorage.setItem(
            STORAGE_KEY,
            JSON.stringify({ v: 6, same: state.same, light: state.light, dark: state.dark, font: state.font })
          );
        } catch (_error) {
          // Storage can be unavailable in restricted contexts; the session keeps working.
        }
        for (const listener of Array.from(listeners)) {
          try {
            listener();
          } catch (_error) {
            // A broken subscriber must not stop the others.
          }
        }
      };
      return {
        getSnapshot: function () {
          return state;
        },
        subscribe: function (listener) {
          listeners.add(listener);
          return function () {
            listeners.delete(listener);
          };
        },
        setSame: function (nextSame) {
          if (state.same === nextSame) return;
          if (nextSame) {
            // Adopt the style currently in effect so checking the box does not jump.
            const picked = currentScheme() === 'dark' ? state.dark : state.light;
            commit({ same: true, light: picked, dark: picked, font: state.font });
            return;
          }
          commit({ same: false, light: state.light, dark: state.dark, font: state.font });
        },
        setLight: function (id) {
          const next = normalizeStyleId(id);
          if (next === state.light) return;
          commit({ same: state.same, light: next, dark: state.same ? next : state.dark, font: state.font });
        },
        setDark: function (id) {
          const next = normalizeStyleId(id);
          if (next === state.dark) return;
          commit({ same: state.same, light: state.same ? next : state.light, dark: next, font: state.font });
        },
        selectBoth: function (id) {
          const next = normalizeStyleId(id);
          if (state.light === next && state.dark === next) return;
          commit({ same: true, light: next, dark: next, font: state.font });
        },
        setFontOn: function (nextOn) {
          const on = nextOn === true;
          if (state.font.on === on) return;
          commit({
            same: state.same,
            light: state.light,
            dark: state.dark,
            font: normalizeFont(Object.assign({}, state.font, { on: on })),
          });
        },
        setFontPick: function (slot, kind, value) {
          if (FONT_SLOTS.indexOf(slot) === -1) return;
          if (kind !== 'latin' && kind !== 'cjk') return;
          const next = fontValueOf(value);
          if (state.font.slots[slot][kind] === next) return;
          const font = normalizeFont(state.font);
          font.slots[slot][kind] = next;
          commit({ same: state.same, light: state.light, dark: state.dark, font: normalizeFont(font) });
        },
        setFontLigatures: function (nextValue) {
          const ligatures = nextValue === true ? true : nextValue === false ? false : null;
          if (state.font.ligatures === ligatures) return;
          commit({ same: state.same, light: state.light, dark: state.dark, font: normalizeFont(Object.assign({}, state.font, { ligatures: ligatures })) });
        },
        setFontCodeWeight: function (nextValue) {
          const weight = normalizeWeight(nextValue);
          if (state.font.codeWeight === weight) return;
          commit({ same: state.same, light: state.light, dark: state.dark, font: normalizeFont(Object.assign({}, state.font, { codeWeight: weight })) });
        },
        setFontSessionTitleWeight: function (nextValue) {
          const weight = normalizeWeight(nextValue);
          if (state.font.sessionTitleWeight === weight) return;
          commit({ same: state.same, light: state.light, dark: state.dark, font: normalizeFont(Object.assign({}, state.font, { sessionTitleWeight: weight })) });
        },
        reset: function () {
          if (state.same && state.light === 'default' && state.dark === 'default' && fontIsDefault(state.font)) return;
          commit({ same: true, light: 'default', dark: 'default', font: DEFAULT_FONT });
        },
        resetFonts: function () {
          if (fontIsDefault(state.font)) return;
          commit({ same: state.same, light: state.light, dark: state.dark, font: DEFAULT_FONT });
        },
      };
    }

    /** Picking a look is an explicit instruction: apply it immediately. */
    function selectBoth(id) {
      if (store === null) return;
      store.selectBoth(id);
      applyActive();
    }

    function selectLight(id) {
      if (store === null) return;
      store.setLight(id);
      applyActive();
    }

    function selectDark(id) {
      if (store === null) return;
      store.setDark(id);
      applyActive();
    }

    function toggleSame(nextSame) {
      if (store === null) return;
      store.setSame(nextSame);
      applyActive();
    }

    function resetStyles() {
      if (store === null) return;
      store.reset();
      applyActive();
    }

    /** Clear the font section only; the look keeps its own fonts again. */
    function resetFonts() {
      if (store === null) return;
      store.resetFonts();
      applyActive();
    }

    function toggleFonts(nextOn) {
      if (store === null) return;
      store.setFontOn(nextOn);
      applyActive();
    }

    function pickFontSlot(slot, kind, value) {
      if (store === null) return;
      store.setFontPick(slot, kind, value);
      if (slot === 'code' && kind === 'latin') {
        // A family without ligature support cannot honour a ticked box; clear it
        // rather than leave a setting that silently does nothing.
        const font = store.getSnapshot().font;
        if (font.ligatures && ligatureSupport(font, activeLook) === false) store.setFontLigatures(false);
      }
      applyActive();
    }

    function setFontLigatures(nextValue) {
      if (store === null) return;
      store.setFontLigatures(nextValue);
      applyActive();
    }

    function setFontCodeWeight(nextValue) {
      if (store === null) return;
      store.setFontCodeWeight(nextValue);
      applyActive();
    }

    function setFontSessionTitleWeight(nextValue) {
      if (store === null) return;
      store.setFontSessionTitleWeight(nextValue);
      applyActive();
    }

    function useSelection() {
      const [value, setValue] = React.useState(function () {
        return store === null ? DEFAULT_SELECTION : store.getSnapshot();
      });
      React.useEffect(function () {
        if (store === null) return undefined;
        return store.subscribe(function () {
          setValue(store.getSnapshot());
        });
      }, []);
      return value;
    }

    /** Panel-side listeners for host scheme flips; read-only, never writes. */
    const schemeListeners = new Set();

    /**
     * The host's current scheme, re-rendering the panel when it flips. The style
     * grid previews each look in the scheme that is actually on screen, so the
     * gallery must follow a light/dark switch without reopening the panel.
     */
    function useScheme() {
      const [scheme, setScheme] = React.useState(currentScheme());
      React.useEffect(function () {
        const listener = function () {
          const next = currentScheme();
          setScheme(function (previous) {
            return previous === next ? previous : next;
          });
        };
        schemeListeners.add(listener);
        listener();
        return function () {
          schemeListeners.delete(listener);
        };
      }, []);
      return scheme;
    }
    /* ------------------------------------------------------------------ *
     * Components.                                                          *
     * ------------------------------------------------------------------ */

    function StyleGlyph(props) {
      const size = props && typeof props.size === 'number' ? props.size : 16;
      return h(
        'svg',
        {
          width: size,
          height: size,
          viewBox: '0 0 16 16',
          fill: 'none',
          'aria-hidden': 'true',
          focusable: 'false',
        },
        h('rect', {
          x: 2.2,
          y: 2.2,
          width: 11.6,
          height: 11.6,
          rx: 3,
          stroke: 'currentColor',
          strokeWidth: 1.5,
        }),
        h('circle', { cx: 6, cy: 6.2, r: 1.4, fill: 'currentColor' }),
        h('circle', { cx: 10, cy: 6.2, r: 1.4, fill: 'currentColor', opacity: 0.55 }),
        h('circle', { cx: 6, cy: 10, r: 1.4, fill: 'currentColor', opacity: 0.55 }),
        h('circle', { cx: 10, cy: 10, r: 1.4, fill: 'currentColor' })
      );
    }

    function StyleCard(props) {
      const style = props.style;
      const active = props.active;
      const t = props.t;
      const preview = previewPalette(style, props.scheme);
      return h(
        'button',
        {
          type: 'button',
          role: 'radio',
          'aria-checked': active,
          'data-active': active ? 'true' : 'false',
          className: 'dshss-card',
          onClick: function () {
            if (typeof props.onPick === 'function') props.onPick(style.id);
          },
        },
        h(
          'span',
          { className: 'dshss-preview', 'aria-hidden': 'true', style: { background: preview.conversation } },
          h(
            'span',
            { className: 'dshss-previewRail', style: { background: preview.sidebar } },
            h('span', { className: 'dshss-bar', style: { background: preview.ink, opacity: 0.9, width: '82%' } }),
            h('span', { className: 'dshss-bar', style: { background: preview.ink, opacity: 0.45, width: '58%' } }),
            h('span', { className: 'dshss-bar', style: { background: preview.accent, width: '36%' } })
          ),
          h(
            'span',
            { className: 'dshss-previewMain' },
            h(
              'span',
              { style: { display: 'flex', gap: '6px' } },
              h('span', { className: 'dshss-swatch', style: { background: preview.accent } }),
              h('span', { className: 'dshss-swatch', style: { background: preview.accent2 || preview.ink } }),
              h('span', { className: 'dshss-swatch', style: { background: preview.ink } })
            ),
            h(
              'span',
              { style: { display: 'flex', flexDirection: 'column', gap: '5px' } },
              h('span', { className: 'dshss-bar', style: { background: preview.ink, opacity: 0.78, width: '70%' } }),
              h('span', { className: 'dshss-bar', style: { background: preview.ink, opacity: 0.34, width: '46%' } })
            )
          )
        ),
        h(
          'span',
          { className: 'dshss-cardBody' },
          h(
            'span',
            { className: 'dshss-cardName' },
            t('style.' + style.id + '.name'),
            active && h('span', { className: 'dshss-active' }, t('panel.active'))
          ),
          h('span', { className: 'dshss-cardDesc' }, t('style.' + style.id + '.desc'))
        )
      );
    }

    function StyleChip(props) {
      const style = props.style;
      const selected = props.selected;
      const t = props.t;
      const label = style === null ? t('panel.defaultOption') : t('style.' + style.id + '.name');
      const dot = style === null ? 'var(--dsw-alias-label-caption)' : previewPalette(style, props.scheme).accent;
      return h(
        'button',
        {
          type: 'button',
          role: 'radio',
          'aria-checked': selected,
          className: 'dshss-chip',
          'data-on': selected ? 'true' : 'false',
          onClick: function () {
            props.onPick();
          },
        },
        h('span', { className: 'dshss-chipDot', style: { background: dot } }),
        h('span', null, label),
        selected && h('span', { className: 'dshss-chipMark', 'aria-hidden': 'true' }, '\u2713')
      );
    }

    function ComboDots(props) {
      const style = props.style;
      const palette = previewPalette(style, props.scheme);
      const colors =
        palette === null
          ? ['var(--dsw-alias-bg-base)', 'var(--dsw-alias-bg-layer-2)', 'var(--dsw-alias-label-caption)']
          : [palette.conversation, palette.sidebar, palette.accent];
      return h(
        'span',
        { className: 'dshss-combo', 'aria-hidden': 'true' },
        colors.map(function (color, index) {
          return h('span', { key: index, className: 'dshss-comboDot', style: { background: color } });
        })
      );
    }

    function SplitPicker(props) {
      const t = props.t;
      const options = [null].concat(STYLES);
      const chips = options.map(function (style) {
        const id = style === null ? 'default' : style.id;
        return h(StyleChip, {
          key: id,
          style: style,
          scheme: props.scheme,
          selected: props.selectedId === id,
          t: t,
          onPick: function () {
            props.onPick(id);
          },
        });
      });
      return h(
        'section',
        { className: 'dshss-splitRow' },
        h(
          'div',
          { className: 'dshss-splitHead' },
          h('span', { className: 'dshss-splitTitle' }, props.title),
          h(ComboDots, { style: findStyle(props.selectedId), scheme: props.scheme })
        ),
        h('div', { className: 'dshss-chips', role: 'radiogroup', 'aria-label': props.title }, chips)
      );
    }

    /* ------------------------------------------------------------------ *
     * Custom-font section. Bundled families are listed as chips, while the  *
     * input plus datalist exposes the fonts the Host found on this machine  *
     * and still accepts a typed family name.                               *
     * ------------------------------------------------------------------ */

    const FONT_LABELS_ZH = {
      'fusion-pixel': '缝合像素 12px',
      'noto-sans-sc': '思源黑体',
      'noto-serif-sc': '思源宋体',
      'sarasa-mono-sc': '更纱黑体等宽 SC',
    };

    let systemFontCache = null;
    let systemFontRequest = null;
    let systemFontCacheAt = 0;

    /**
     * The installed-family list ages out like the Host's own cache (ten
     * minutes) instead of living for the whole session: a family installed
     * after the panel first opened would otherwise stay invisible until the
     * page was reloaded.
     */
    const SYSTEM_FONT_TTL_MS = 10 * 60 * 1000;

    function systemFontsFresh() {
      return systemFontCache !== null && Date.now() - systemFontCacheAt < SYSTEM_FONT_TTL_MS;
    }

    function fontLabel(font) {
      const lang = typeof document !== 'undefined' && document.documentElement !== null
        ? String(document.documentElement.lang || '').toLowerCase()
        : '';
      if (lang.indexOf('zh') === 0 && FONT_LABELS_ZH[font.id] !== undefined) return FONT_LABELS_ZH[font.id];
      return font.family;
    }

    /**
     * Installed font families plus the request state. A look that loads them may
     * simply have none (a fresh request, a platform the Host cannot enumerate),
     * which is not an error: only a failed request reports `error`, so the panel
     * never flashes a failure message while the list is still loading.
     *
     * `code` carries the HTTP status when there was one: "the server said 404"
     * and "the network died" are different problems, and a message that hides
     * the difference cannot be acted on. `retry` clears the cache and re-runs
     * the request so a reader is never stuck on a stale failure.
     */
    function useSystemFonts(enabled) {
      const [state, setState] = React.useState(function () {
        return systemFontsFresh()
          ? { families: systemFontCache, status: 'ready', code: null }
          : { families: [], status: 'idle', code: null };
      });
      const [attempt, setAttempt] = React.useState(0);
      React.useEffect(function () {
        if (!enabled) return undefined;
        if (systemFontsFresh()) {
          setState({ families: systemFontCache, status: 'ready', code: null });
          return undefined;
        }
        let alive = true;
        setState(function (previous) {
          return { families: previous.families, status: 'loading', code: null };
        });
        if (systemFontRequest === null) {
          // Relative on purpose: the bundled font-face URLs resolve the same
          // way, so a Harness mounted under a sub-path keeps both working.
          systemFontRequest = fetch('style-switcher/system-fonts', { credentials: 'same-origin' })
            .then(function (response) {
              if (!response.ok) throw Object.assign(new Error('HTTP ' + response.status), { code: response.status });
              return response.json();
            })
            .then(function (data) {
              systemFontCache = data !== null && typeof data === 'object' && Array.isArray(data.families)
                ? data.families
                : [];
              systemFontCacheAt = Date.now();
              return { families: systemFontCache, status: 'ready', code: null };
            })
            .catch(function (error) {
              // Forgotten on purpose: the next time the panel opens it retries.
              systemFontRequest = null;
              const code = error !== null && typeof error === 'object' && typeof error.code === 'number' ? error.code : null;
              return { families: [], status: 'error', code: code };
            });
        }
        systemFontRequest.then(function (result) {
          if (alive) setState(result);
        });
        return function () {
          alive = false;
        };
      }, [enabled, attempt]);
      return {
        families: state.families,
        status: state.status,
        code: state.code,
        retry: function () {
          systemFontCache = null;
          systemFontCacheAt = 0;
          systemFontRequest = null;
          setState({ families: [], status: 'loading', code: null });
          setAttempt(function (count) { return count + 1; });
        },
      };
    }
    /* ------------------------------------------------------------------ *
     * Font pickers. A native <datalist> is the wrong control here: it
     * cannot scroll, cannot be searched, and its arrow is drawn by the
     * browser in a position CSS cannot reach. The panel owns the list
     * instead — a trigger with a centred chevron, an inline search box and
     * a scrollable option list. It expands inline so it stays inside the
     * panel's own scroller and needs no portal or z-index bookkeeping.
     * ------------------------------------------------------------------ */

    const FONT_SLOT_LABEL = {
      ui: 'panel.fontSlotUi',
      body: 'panel.fontSlotBody',
      heading: 'panel.fontSlotHeading',
      sessionTitle: 'panel.fontSlotSessionTitle',
      code: 'panel.fontSlotCode',
    };

    // Matches the shipped preference-row dropdown (dsh-client-ui-chat's
    // PreferenceRow): a 36px selector pill with a chevron and a portalled
    // Menu (4px padded translucent card, 34px check-marked rows). The host
    // Menu primitive cannot be imported, so its markup, tokens, and keyboard
    // model are copied here.
    function createMenuSelect(classes) {
      function ChevronDown() {
        return h(
          'svg',
          {
            width: 14,
            height: 14,
            viewBox: '1 1 14 14',
            fill: 'none',
            strokeWidth: 1,
            'aria-hidden': 'true',
            className: classes.chevron,
          },
          h('path', {
            d: 'M4 6L7.29289 9.29289C7.68342 9.68342 8.31658 9.68342 8.70711 9.29289L12 6',
            stroke: 'currentColor',
            vectorEffect: 'non-scaling-stroke',
          })
        );
      }
      function Check() {
        return h(
          'svg',
          {
            width: 14,
            height: 14,
            viewBox: '0 0 16 16',
            fill: 'none',
            strokeWidth: 1,
            'aria-hidden': 'true',
            className: classes.check,
          },
          h('path', {
            d: 'M2.25 8.5L5.49732 11.7473C5.90519 12.1552 6.57263 12.1344 6.95426 11.7018L13.75 4',
            stroke: 'currentColor',
            vectorEffect: 'non-scaling-stroke',
          })
        );
      }
      return function MenuSelect({ value, options, onChange, ariaLabel, disabled, className }) {
        const [open, setOpen] = React.useState(false);
        const buttonRef = React.useRef(null);
        const menuRef = React.useRef(null);
        const menuId = React.useId();
        const selected = value === undefined || value === null ? '' : String(value);
        const current = options.find((option) => String(option.value) === selected);

        const close = function (returnFocus) {
          setOpen(false);
          if (returnFocus && buttonRef.current !== null) buttonRef.current.focus({ preventScroll: true });
        };
        const pick = function (next) {
          if (buttonRef.current !== null) buttonRef.current.focus({ preventScroll: true });
          setOpen(false);
          if (String(next) !== selected) onChange(next);
        };
        const place = function () {
          const button = buttonRef.current;
          const menu = menuRef.current;
          if (button === null || menu === null || typeof window === 'undefined') return;
          const anchor = button.getBoundingClientRect();
          const rect = menu.getBoundingClientRect();
          const margin = 12;
          const gap = 4;
          const width = Math.min(rect.width, window.innerWidth - margin * 2);
          const height = Math.min(rect.height, window.innerHeight - margin * 2);
          const left = Math.max(margin, Math.min(anchor.right - width, window.innerWidth - margin - width));
          let top = anchor.bottom + gap;
          if (top + height > window.innerHeight - margin) {
            const above = anchor.top - gap - height;
            top = above >= margin ? above : Math.max(margin, window.innerHeight - margin - height);
          }
          menu.style.left = left + 'px';
          menu.style.top = top + 'px';
          menu.style.visibility = 'visible';
        };

        React.useLayoutEffect(function () {
          if (!open) return undefined;
          const menu = menuRef.current;
          if (menu === null) return undefined;
          place();
          const first = menu.querySelector('[role="menuitem"]');
          if (first !== null && typeof first.focus === 'function') first.focus({ preventScroll: true });
          window.addEventListener('resize', place);
          window.addEventListener('scroll', place, true);
          const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(place) : null;
          if (observer !== null) observer.observe(menu);
          return function () {
            window.removeEventListener('resize', place);
            window.removeEventListener('scroll', place, true);
            if (observer !== null) observer.disconnect();
          };
        }, [open]);

        React.useEffect(function () {
          if (!open) return undefined;
          const onPointerDown = function (event) {
            const target = event.target;
            if (target instanceof Node) {
              if (buttonRef.current !== null && buttonRef.current.contains(target)) return;
              if (menuRef.current !== null && menuRef.current.contains(target)) return;
            }
            close(false);
          };
          const onKeyDown = function (event) {
            if (event.defaultPrevented || event.ctrlKey || event.altKey || event.metaKey) return;
            const menu = menuRef.current;
            if (menu === null) return;
            const items = Array.from(menu.querySelectorAll('[role="menuitem"]:not(:disabled)'));
            const focused = document.activeElement;
            const inMenu = focused instanceof Element && menu.contains(focused);
            const onAnchor = focused === buttonRef.current;
            if (!inMenu && !onAnchor) return;
            if (event.key === 'Escape' && !event.shiftKey) {
              event.preventDefault();
              close(true);
              return;
            }
            if (event.key === 'Tab') {
              if (event.shiftKey) {
                event.preventDefault();
                close(true);
                return;
              }
              if (inMenu && focused instanceof HTMLButtonElement) {
                event.preventDefault();
                focused.click();
                return;
              }
              if (onAnchor && items.length > 0) {
                event.preventDefault();
                items[0].focus({ preventScroll: true });
              }
              return;
            }
            if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp' && event.key !== 'Home' && event.key !== 'End') return;
            if (items.length === 0) return;
            event.preventDefault();
            let next;
            if (event.key === 'Home') next = 0;
            else if (event.key === 'End') next = items.length - 1;
            else {
              const index = items.indexOf(focused);
              if (index < 0) next = event.key === 'ArrowDown' ? 0 : items.length - 1;
              else next = (index + (event.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length;
            }
            items[next].focus({ preventScroll: true });
          };
          document.addEventListener('pointerdown', onPointerDown);
          document.addEventListener('keydown', onKeyDown);
          return function () {
            document.removeEventListener('pointerdown', onPointerDown);
            document.removeEventListener('keydown', onKeyDown);
          };
        }, [open]);

        const menu = open ? h(
          'div',
          {
            ref: menuRef,
            id: menuId,
            role: 'menu',
            className: classes.menu,
            'aria-label': ariaLabel,
            style: { left: '0px', top: '0px', visibility: 'hidden' },
          },
          options.map(function (option) {
            const selectedOption = String(option.value) === selected;
            return h(
              'button',
              {
                key: String(option.value),
                type: 'button',
                role: 'menuitem',
                className: classes.item,
                disabled: option.disabled === true,
                onClick: function () { pick(option.value); },
              },
              h('span', { className: classes.label }, option.label),
              selectedOption ? h(Check) : null
            );
          })
        ) : null;

        return h(
          React.Fragment,
          null,
          h(
            'button',
            {
              ref: buttonRef,
              type: 'button',
              className: classes.button + (className ? ' ' + className : ''),
              disabled: disabled === true,
              'aria-label': ariaLabel,
              'aria-haspopup': 'menu',
              'aria-expanded': open ? 'true' : 'false',
              'aria-controls': open ? menuId : undefined,
              onClick: function () { setOpen(function (value) { return !value; }); },
            },
            current !== undefined ? current.label : selected,
            h(ChevronDown)
          ),
          menu !== null && createPortal !== null && typeof document !== 'undefined' && document.body
            ? createPortal(menu, document.body)
            : menu
        );
      };
    }

    const MenuSelect = createMenuSelect({
      button: 'dshss-tweakSelect',
      chevron: 'dshss-tweakSelectChevron',
      menu: 'dshss-selectMenu',
      item: 'dshss-selectItem',
      label: 'dshss-selectItemLabel',
      check: 'dshss-selectItemCheck',
    });

    function fontWeightOptions(t) {
      return [0, 300, 400, 500, 600, 700].map(function (value) {
        return { value: String(value), label: value === 0 ? t('panel.fontWeightAuto') : String(value) };
      });
    }

    function Chevron(props) {
      return h(
        'svg',
        {
          width: 14,
          height: 14,
          viewBox: '0 0 16 16',
          fill: 'none',
          'aria-hidden': 'true',
          className: 'dshss-chevron',
          style: props.open ? { transform: 'rotate(180deg)' } : undefined,
        },
        h('path', {
          d: 'M4 6.2 8 10.2 12 6.2',
          stroke: 'currentColor',
          strokeWidth: 1.5,
          strokeLinecap: 'round',
          strokeLinejoin: 'round',
        })
      );
    }

    function FontPicker(props) {
      const t = props.t;
      const [open, setOpen] = React.useState(false);
      const [query, setQuery] = React.useState('');
      const [active, setActive] = React.useState(0);
      const rootRef = React.useRef(null);
      const searchRef = React.useRef(null);

      const options = fontOptions(props.slot, props.systemFonts);
      const needle = query.trim().toLowerCase();
      const matches = function (option) {
        if (needle === '') return true;
        return option.label.toLowerCase().indexOf(needle) !== -1 || option.family.toLowerCase().indexOf(needle) !== -1;
      };
      const followText = t('panel.fontFollowLook') + '\uff08' + (props.follow || t('panel.fontSystemDefault')) + '\uff09';
      const entries = [{ value: 'default', label: followText, family: null }]
        .concat(options.builtin.filter(matches))
        .concat(options.system.filter(matches));
      // A family the Host could not list (installed after the list was cached, a
      // private build, an alias) is still a legitimate pick: a typed name that
      // matches nothing becomes a selectable entry of its own.
      const typed = query.trim();
      const known = typed === '' || entries.some(function (entry) {
        return entry.family !== null && entry.family.toLowerCase() === typed.toLowerCase();
      });
      if (!known) entries.splice(1, 0, {
        value: 'system:' + typed,
        label: t('panel.fontPickerUse') + ' (' + typed + ')',
        family: typed,
      });
      const selected = entries.filter(function (entry) { return entry.value === props.value; })[0];
      const selectedLabel = selected === undefined
        ? (props.value.indexOf('system:') === 0 ? props.value.slice('system:'.length) : t('panel.fontFollowLook'))
        : selected.label;
      const selectedFamily = selected !== undefined && selected.family !== null ? selected.family : null;

      React.useEffect(function () {
        if (!open || searchRef.current === null) return undefined;
        searchRef.current.focus();
        return undefined;
      }, [open]);

      React.useEffect(function () {
        if (!open) return undefined;
        const onDocumentDown = function (event) {
          if (rootRef.current !== null && !rootRef.current.contains(event.target)) setOpen(false);
        };
        document.addEventListener('mousedown', onDocumentDown);
        return function () {
          document.removeEventListener('mousedown', onDocumentDown);
        };
      }, [open]);

      const pick = function (value) {
        props.onPick(value);
        setOpen(false);
        setQuery('');
      };

      const onSearchKeyDown = function (event) {
        if (event.key === 'Escape') {
          event.preventDefault();
          setOpen(false);
          return;
        }
        if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
          event.preventDefault();
          if (entries.length === 0) return;
          const step = event.key === 'ArrowDown' ? 1 : -1;
          setActive(function (previous) { return (previous + step + entries.length) % entries.length; });
          return;
        }
        if (event.key === 'Enter') {
          event.preventDefault();
          if (entries[active] !== undefined) pick(entries[active].value);
        }
      };

      return h(
        'div',
        { className: 'dshss-picker', ref: rootRef },
        h('span', { className: 'dshss-pickerLabel' }, props.label),
        h(
          'button',
          {
            type: 'button',
            className: 'dshss-pickerTrigger',
            'aria-haspopup': 'listbox',
            'aria-expanded': open ? 'true' : 'false',
            onClick: function () {
              setOpen(!open);
              setQuery('');
              setActive(0);
            },
          },
          h(
            'span',
            {
              className: 'dshss-pickerValue',
              style: selectedFamily === null ? undefined : { fontFamily: '"' + selectedFamily.replace(/"/g, '') + '"' },
            },
            selectedLabel
          ),
          h(Chevron, { open: open })
        ),
        open
          ? h(
              'div',
              { className: 'dshss-pickerPanel' },
              h('input', {
                ref: searchRef,
                type: 'search',
                className: 'dshss-pickerSearch',
                value: query,
                placeholder: t('panel.fontSearch'),
                spellCheck: false,
                autoComplete: 'off',
                'aria-label': props.label + ' — ' + t('panel.fontSearch'),
                onChange: function (event) {
                  setQuery(event.currentTarget.value);
                  setActive(0);
                },
                onKeyDown: onSearchKeyDown,
              }),
              h(
                'div',
                { className: 'dshss-pickerList', role: 'listbox', 'aria-label': props.label },
                entries.length === 0 ? h('span', { className: 'dshss-pickerEmpty' }, t('panel.fontNoMatch')) : null,
                entries.map(function (entry, index) {
                  const on = entry.value === props.value;
                  return h(
                    'button',
                    {
                      key: entry.value,
                      type: 'button',
                      role: 'option',
                      'aria-selected': on ? 'true' : 'false',
                      className: 'dshss-pickerOption',
                      'data-active': index === active ? 'true' : 'false',
                      'data-on': on ? 'true' : 'false',
                      style: entry.family === null ? undefined : { fontFamily: '"' + entry.family.replace(/"/g, '') + '"' },
                      onMouseEnter: function () {
                        setActive(index);
                      },
                      onClick: function () {
                        pick(entry.value);
                      },
                    },
                    h('span', null, entry.label),
                    on ? h('span', { className: 'dshss-pickerMark', 'aria-hidden': 'true' }, '\u2713') : null
                  );
                })
              )
            )
          : null
      );
    }

    /** First family of a CSS stack, or null. */
    function firstFamily(stack) {
      if (typeof stack !== 'string' || stack === '') return null;
      const first = stack.split(',')[0].trim().replace(/^["']|["']$/g, '');
      return first === '' ? null : first;
    }

    /**
     * Generic CSS font keywords (`ui-sans-serif`, `ui-monospace`, `system-ui`)
     * are not families: they mean "whatever the platform uses". Showing the raw
     * keyword in a label reads like a font name, so name the role instead.
     */
    function genericFamilyLabel(family, t) {
      const key = family.toLowerCase();
      if (key === 'ui-monospace' || key === 'monospace' || key === 'ui-rounded') return t('panel.fontGenericMono');
      if (
        key === 'ui-sans-serif' || key === 'sans-serif' || key === 'system-ui'
        || key === '-apple-system' || key === 'blinkmacsystemfont'
      ) {
        return t('panel.fontGenericSans');
      }
      return family;
    }

    /** The family a slot falls back to when it is left on "follow the look". */
    function followFamily(slot, look) {
      const stack = lookStack(slot, look);
      if (stack !== null) {
        // A role keyword at the head cannot be named; followLabel renders it as
        // a system default instead.
        return familyOnDuty(stack) || firstFamily(stack);
      }
      return firstFamily(hostFontFamilies[FONT_HOST_ROLES[slot] || 'text']);
    }

    /**
     * Label for a slot that follows the look.
     *
     * Both "the look names a role keyword" and "the look names no font at all"
     * mean the same thing: the system decides. Reporting them as different
     * phrases ("system UI font" vs "system default") made two looks that both
     * leave fonts alone read as if they behaved differently, so the label is now
     * chosen by slot kind only: plain default for text, default monospace for
     * code.
     */
    function followLabel(slot, look, t) {
      const family = followFamily(slot, look);
      const kind = FONT_SLOT_KINDS[slot] || 'text';
      if (family === null || isGenericFamily(family)) {
        return kind === 'text' ? t('panel.fontSystemDefault') : t('panel.fontGenericMono');
      }
      return family;
    }

    /**
     * The family the code slot really resolves to, or null when only generic
     * keywords are left (`ui-monospace` and friends name a role, not a face).
     */
    function resolvedCodeFamily(font, look) {
      // Null when a role keyword leads the stack: the face is the platform's
      // choice, so no name and no ligature claim is made about it.
      return familyOnDuty(resolveSlot('code', font, look).stack);
    }

    /**
     * True/false when the resolved code family's ligature support is known, null
     * when it is not.
     *
     * Nothing here measures the rendered result any more, and nothing guesses
     * from font files: see `LIGATURE_KNOWN`. A measured answer was wrong for the
     * fonts that matter most — a monospace ligature keeps the advance width of
     * the characters it replaces, so the probe reported "unsupported" for
     * Cascadia Code while the code was visibly ligated, and the checkbox blocked
     * the reader from turning them off.
     */
    function ligatureSupport(font, look) {
      return ligatureVerdict(resolvedCodeFamily(font, look));
    }

    /** The stack a slot's sample must be painted with. */
    function effectiveStack(slot, font, look) {
      return resolveSlot(slot, font, look).stack;
    }

    /**
     * One-line summary of a slot's pick for the collapsed row.
     *
     * The separate CJK picker is gone; a slot now stores one family. A `cjk`
     * value written by an older version is still honoured (and shown here) so
     * an existing setup does not change under the reader.
     */
    function fontSlotSummary(font, slot, t, look) {
      const pick = font.slots[slot];
      const families = [familyOfValue(pick.latin), familyOfValue(pick.cjk)].filter(function (name) {
        return name !== null;
      });
      const family = families.length === 0
        ? t('panel.fontFollowLook') + '\uff08' + followLabel(slot, look, t) + '\uff09'
        : families.join(' \u00b7 ');
      return slot === 'sessionTitle' && font.sessionTitleWeight > 0 ? family + ' \u00b7 ' + font.sessionTitleWeight : family;
    }

    function FontSlotRow(props) {
      const t = props.t;
      const font = props.font;
      const slot = props.slot;
      const look = props.look;
      const pick = font.slots[slot];
      // Installed-family probes run before the bundled webfonts finish loading,
      // which makes a shipped family look missing; remeasure once they are in.
      const [, refreshProbe] = React.useState(0);
      React.useEffect(function () {
        let alive = true;
        const fonts = typeof document !== 'undefined' ? document.fonts : undefined;
        if (fonts === undefined || typeof fonts.ready?.then !== 'function') return undefined;
        fonts.ready.then(function () {
          if (!alive) return;
          familyProbe.clear();
          refreshProbe(function (tick) { return tick + 1; });
        });
        return function () {
          alive = false;
        };
      }, []);
      const sampleStyle = { fontFamily: effectiveStack(slot, font, look) };
      if (slot === 'sessionTitle' && font.sessionTitleWeight > 0) sampleStyle.fontWeight = font.sessionTitleWeight;
      if (slot === 'code') {
        if (font.codeWeight > 0) sampleStyle.fontWeight = font.codeWeight;
        if (font.ligatures === true) sampleStyle.fontVariantLigatures = 'common-ligatures';
        else if (font.ligatures === false) sampleStyle.fontVariantLigatures = 'none';
      }
      const ligatures = slot === 'code' ? ligatureSupport(font, look) : null;
      const codeFamily = slot === 'code' ? resolvedCodeFamily(font, look) : null;
      return h(
        'div',
        { className: 'dshss-slot', 'data-open': props.open ? 'true' : 'false' },
        h(
          'button',
          {
            type: 'button',
            className: 'dshss-slotHead',
            'aria-expanded': props.open ? 'true' : 'false',
            onClick: props.onToggle,
          },
          h('span', { className: 'dshss-slotName' }, t(FONT_SLOT_LABEL[slot])),
          h('span', { className: 'dshss-slotValue' }, fontSlotSummary(font, slot, t, look)),
          h(Chevron, { open: props.open })
        ),
        props.open
          ? h(
              'div',
              { className: 'dshss-slotBody' },
              h('span', { className: 'dshss-slotSample', style: sampleStyle }, t('panel.fontSample.' + slot)),
              h(
                'div',
                { className: 'dshss-pickerRow' },
                h(FontPicker, {
                  slot: slot,
                  label: t('panel.fontLatin'),
                  value: pick.latin,
                  follow: followLabel(slot, look, t),
                  systemFonts: props.systemFonts,
                  onPick: function (value) {
                    props.onPick(slot, 'latin', value);
                  },
                  t: t,
                })
              ),
              h(
                'span',
                { className: 'dshss-slotHint' },
                t('panel.fontSyncLocal')
              ),
              // One picker per slot, because a slot stores one family: the rest of
              // the chain is the look, the host baseline or the bundled fallbacks.
              // Print the same resolved chain for every source, so a look that
              // carries no face never collapses into a "not set" line while a
              // look that does carries one.
              (function () {
                const stack = resolveSlot(slot, font, look).stack;
                const names = stack.split(',').map(function (part) {
                  return part.trim().replace(/^["']|["']$/g, '');
                }).filter(function (name) { return name !== ''; });
                if (names.length === 0) return null;
                const shown = names.slice(0, 5).join(' \u2192 ') + (names.length > 5 ? ' \u2192 \u2026' : '');
                return h('span', { className: 'dshss-slotHint' }, t('panel.fontChain') + shown);
              })(),
              slot === 'code'
                ? h(
                    'div',
                    { className: 'dshss-tweaks' },
                    // The switch exists only where it can keep its promise: a
                    // family known to draw ligatures. Offering it over a font that
                    // cannot produced a ticked box with no effect; disabling it
                    // over a font that did ligate blocked the reader instead.
                    ligatures === true
                      ? h(
                          'label',
                          { className: 'dshss-tweak' },
                          h('input', {
                            type: 'checkbox',
                            className: 'dshss-check',
                            checked: font.ligatures !== false,
                            onChange: function (event) {
                              props.onLigatures(event.currentTarget.checked);
                            },
                          }),
                          h('span', null, t('panel.fontLigatures'))
                        )
                      : ligatures === false
                        ? h('span', { className: 'dshss-tweakNote' },
                            t('panel.fontLigaturesUnsupported')
                            + (codeFamily === null ? '' : '\uff08' + codeFamily + '\uff09'))
                        : null,
                    h(
                      'div',
                      { className: 'dshss-tweak' },
                      h('span', null, t('panel.fontWeight')),
                      h(MenuSelect, {
                        value: String(font.codeWeight),
                        options: fontWeightOptions(t),
                        ariaLabel: t('panel.fontWeight'),
                        onChange: function (value) {
                          props.onWeight(Number(value));
                        },
                      })
                    )
                  )
                : slot === 'sessionTitle'
                  ? h(
                      'div',
                      { className: 'dshss-tweaks' },
                      h(
                        'div',
                        { className: 'dshss-tweak' },
                        h('span', null, t('panel.fontTitleWeight')),
                        h(MenuSelect, {
                          value: String(font.sessionTitleWeight),
                          options: fontWeightOptions(t),
                          ariaLabel: t('panel.fontTitleWeight'),
                          onChange: function (value) {
                            props.onSessionTitleWeight(Number(value));
                          },
                        })
                      )
                    )
                  : null
            )
          : null
      );
    }

    /** All five slots rendered side by side, the way the reader asked to see them. */
    function FontSpecimen(props) {
      const t = props.t;
      const font = props.font;
      const look = props.look;
      // A slot left on "follow the look" has no stack of its own; previewing it
      // with `undefined` fell back to the interface font, so the specimen showed
      // the chrome face no matter what the row said.
      const sampleStack = function (slot) {
        return effectiveStack(slot, font, look);
      };
      const row = function (slot, text, extra) {
        return h(
          'div',
          { key: slot, className: 'dshss-specimenRow' },
          h('span', { className: 'dshss-specimenLabel' }, t(FONT_SLOT_LABEL[slot])),
          h(
            'span',
            {
              className: 'dshss-specimenText',
              style: Object.assign({ fontFamily: sampleStack(slot) || undefined }, extra),
            },
            text
          )
        );
      };
      const headingStack = sampleStack('heading');
      const sessionTitleStyle = { fontFamily: sampleStack('sessionTitle') || undefined };
      if (font.sessionTitleWeight > 0) sessionTitleStyle.fontWeight = font.sessionTitleWeight;
      const codeStyle = { fontFamily: sampleStack('code') || undefined };
      if (font.codeWeight > 0) codeStyle.fontWeight = font.codeWeight;
      if (font.ligatures === true) codeStyle.fontVariantLigatures = 'common-ligatures';
      else if (font.ligatures === false) codeStyle.fontVariantLigatures = 'none';
      return h(
        'div',
        { className: 'dshss-specimen' },
        h('span', { className: 'dshss-specimenTitle' }, t('panel.specimenTitle')),
        row('ui', t('panel.fontSample.ui')),
        row('body', t('panel.fontSample.body')),
        h(
          'div',
          { key: 'heading', className: 'dshss-specimenRow' },
          h('span', { className: 'dshss-specimenLabel' }, t(FONT_SLOT_LABEL.heading)),
          h(
            'span',
            { className: 'dshss-specimenHeadings', style: { fontFamily: headingStack } },
            h('span', { className: 'dshss-specimenH1' }, t('panel.fontSample.heading')),
            h('span', { className: 'dshss-specimenH2' }, t('panel.fontSample.headingShort'))
          )
        ),
        h(
          'div',
          { key: 'sessionTitle', className: 'dshss-specimenRow' },
          h('span', { className: 'dshss-specimenLabel' }, t(FONT_SLOT_LABEL.sessionTitle)),
          h(
            'span',
            { className: 'dshss-specimenText dshss-specimenSessionTitle', style: sessionTitleStyle },
            t('panel.fontSample.sessionTitle')
          )
        ),
        h(
          'div',
          { key: 'code', className: 'dshss-specimenRow' },
          h('span', { className: 'dshss-specimenLabel' }, t(FONT_SLOT_LABEL.code)),
          h('span', { className: 'dshss-specimenText dshss-specimenCode', style: codeStyle }, t('panel.fontSample.code'))
        )
      );
    }

    // Matches the shipped Information button (dsh-client-ui-action-cards'
    // SettingsRow and dsh-client-ui-sidebar-files' SearchNotes): a ghost 20px
    // button with the 11px info glyph, wrapped in a portalled Tooltip bubble
    // that opens after a 300ms hover, on keyboard focus, and pins by click.
    // The host primitives cannot be imported from a standalone bundle, so the
    // same markup, tokens, placement, and dismissal rules are copied here.
    const INFO_HOVER_DELAY_MS = 300;
    const INFO_GAP = 8;
    const INFO_MAX_WIDTH = 300;
    let infoPointerModality = false;
    if (typeof window !== 'undefined') {
      window.addEventListener('pointerdown', function () { infoPointerModality = true; }, true);
      window.addEventListener('keydown', function (event) {
        if (!event.isComposing) infoPointerModality = false;
      }, true);
    }

    /** Copy of the host placeTooltip(): requested side, opposite, then perpendicular sides. */
    function placeInfoTooltip(input) {
      const anchor = input.anchor;
      const viewportWidth = input.viewportWidth;
      const viewportHeight = input.viewportHeight;
      const side = input.side;
      const align = input.align;
      const gap = input.gap;
      let width = Math.min(input.width, Math.max(0, viewportWidth - 24));
      let height = Math.min(input.height, Math.max(0, viewportHeight - 24));
      const margin = 12;
      const clampX = function (x) { return Math.max(margin, Math.min(x, viewportWidth - margin - width)); };
      const clampY = function (y) { return Math.max(margin, Math.min(y, viewportHeight - margin - height)); };
      const horizontal = side === 'right' || side === 'left';
      const opposite = { right: 'left', left: 'right', top: 'bottom', bottom: 'top' }[side];
      const candidates = [side, opposite].concat(horizontal ? ['bottom', 'top'] : ['right', 'left']);
      const positions = {
        right: { left: anchor.right + 10, top: clampY((anchor.top + anchor.bottom - height) / 2) },
        left: { left: anchor.left - 10 - width, top: clampY((anchor.top + anchor.bottom - height) / 2) },
        bottom: { left: clampX(align === 'end' ? anchor.right - width : (anchor.left + anchor.right - width) / 2), top: anchor.bottom + gap },
        top: { left: clampX(align === 'end' ? anchor.right - width : (anchor.left + anchor.right - width) / 2), top: anchor.top - gap - height },
      };
      for (const candidate of candidates) {
        const position = positions[candidate];
        if (position.left >= margin && position.top >= margin
          && position.left + width <= viewportWidth - margin && position.top + height <= viewportHeight - margin) {
          return Object.assign({}, position, { side: candidate, width: width, height: height });
        }
      }
      const position = positions[side];
      return { left: clampX(position.left), top: clampY(position.top), side: side, width: width, height: height };
    }

    /** The host's regular-weight info glyph (info-outline artwork, 1px stroke). */
    function InfoGlyph() {
      return h(
        'svg',
        {
          width: 11,
          height: 11,
          viewBox: '0 0 16 16',
          fill: 'none',
          strokeWidth: 1,
          'data-icon': 'dsw-icon-info-outline-regular',
          'aria-hidden': 'true',
        },
        h('circle', { cx: 8, cy: 8, r: 6.5, stroke: 'currentColor', vectorEffect: 'non-scaling-stroke' }),
        h('path', { d: 'M8 7V11M8 4.5V5.5', stroke: 'currentColor', vectorEffect: 'non-scaling-stroke' })
      );
    }

    /**
     * Information button with the host Tooltip behavior: 300ms hover delay,
     * immediate keyboard focus, click/tap pins and unpins, Escape, Tab, and
     * outside pointer presses dismiss. The bubble is fixed and portalled to
     * <body> so the settings panel cannot clip it.
     */
    function InfoTip(props) {
      const text = props.paragraphs.join('\n\n');
      const reactId = React.useId();
      const tipId = 'dshss-info-tip-' + String(reactId).replace(/[^\w-]/g, '');
      const [pinned, setPinned] = React.useState(false);
      const [anchorRect, setAnchorRect] = React.useState(null);
      const buttonRef = React.useRef(null);
      const bubbleRef = React.useRef(null);
      const showTimer = React.useRef(null);
      const triggers = React.useRef({ hover: false, focus: false });

      const cancelShow = React.useCallback(function () {
        if (showTimer.current !== null) {
          clearTimeout(showTimer.current);
          showTimer.current = null;
        }
      }, []);
      const withdraw = React.useCallback(function () {
        setPinned(false);
        setAnchorRect(null);
      }, []);
      const dismiss = React.useCallback(function () {
        cancelShow();
        triggers.current = { hover: false, focus: false };
        withdraw();
      }, [cancelShow, withdraw]);
      const show = function () {
        const button = buttonRef.current;
        if (button === null) return;
        setAnchorRect(button.getBoundingClientRect());
      };
      const showAfterDelay = function (delay) {
        cancelShow();
        if (delay <= 0) { show(); return; }
        showTimer.current = setTimeout(function () {
          showTimer.current = null;
          show();
        }, delay);
      };
      const hide = function () {
        cancelShow();
        if (!triggers.current.hover && !triggers.current.focus && !pinned) withdraw();
      };
      const visible = anchorRect !== null;

      // Fit the bubble from its measured border box after it mounts.
      React.useEffect(function () {
        if (anchorRect === null) return undefined;
        const bubble = bubbleRef.current;
        if (bubble === null) return undefined;
        let size = null;
        let anchor = anchorRect;
        const fit = function () {
          if (size === null) return;
          const placement = placeInfoTooltip({
            anchor: anchor,
            width: size.inlineSize,
            height: size.blockSize,
            viewportWidth: window.innerWidth,
            viewportHeight: window.innerHeight,
            side: 'bottom',
            align: 'center',
            gap: INFO_GAP,
          });
          const horizontal = placement.side === 'right' || placement.side === 'left';
          const offsetX = horizontal ? 0 : placement.width / 2;
          const offsetY = horizontal ? placement.height / 2 : placement.side === 'top' ? placement.height : 0;
          bubble.style.left = (placement.left + offsetX) + 'px';
          bubble.style.top = (placement.top + offsetY) + 'px';
          bubble.dataset.side = placement.side;
          bubble.style.visibility = 'visible';
        };
        const onResize = function () {
          if (buttonRef.current !== null) anchor = buttonRef.current.getBoundingClientRect();
          fit();
        };
        let observer = null;
        if (typeof ResizeObserver === 'function') {
          observer = new ResizeObserver(function (entries) {
            const entry = entries[0];
            const box = entry && (Array.isArray(entry.borderBoxSize) ? entry.borderBoxSize[0] : entry.borderBoxSize);
            size = box ? { inlineSize: box.inlineSize, blockSize: box.blockSize } : null;
            fit();
          });
          observer.observe(bubble, { box: 'border-box' });
        } else {
          const box = bubble.getBoundingClientRect();
          size = { inlineSize: box.width, blockSize: box.height };
          fit();
        }
        window.addEventListener('resize', onResize);
        return function () {
          if (observer !== null) observer.disconnect();
          window.removeEventListener('resize', onResize);
        };
      }, [anchorRect]);

      React.useEffect(function () {
        if (!visible) return undefined;
        const onKeyDown = function (event) {
          if (event.key !== 'Escape' && event.key !== 'Tab') return;
          if (event.key === 'Escape') {
            event.preventDefault();
            event.stopPropagation();
          }
          dismiss();
        };
        const onPointerDown = function (event) {
          if (!(event.target instanceof Node)) return;
          if (buttonRef.current !== null && buttonRef.current.contains(event.target)) return;
          if (bubbleRef.current !== null && bubbleRef.current.contains(event.target)) return;
          dismiss();
        };
        document.addEventListener('keydown', onKeyDown, true);
        document.addEventListener('pointerdown', onPointerDown);
        return function () {
          document.removeEventListener('keydown', onKeyDown, true);
          document.removeEventListener('pointerdown', onPointerDown);
        };
      }, [visible, dismiss]);

      React.useEffect(function () {
        return function () { cancelShow(); };
      }, [cancelShow]);

      const bubble = visible ? h(
        'span',
        {
          ref: bubbleRef,
          id: tipId,
          role: 'tooltip',
          className: 'dshss-infoTip',
          'data-side': 'bottom',
          'data-portal': '',
          'data-pinned': pinned ? 'true' : undefined,
          style: {
            left: anchorRect.left + 'px',
            top: anchorRect.top + 'px',
            visibility: 'hidden',
            maxWidth: 'min(' + INFO_MAX_WIDTH + 'px, calc(100vw - 24px))',
          },
        },
        h('span', { className: 'dshss-infoTipLabel' }, text)
      ) : null;

      return h(
        React.Fragment,
        null,
        h(
          'button',
          {
            ref: buttonRef,
            type: 'button',
            className: 'dshss-info',
            'aria-label': props.label,
            'aria-describedby': visible ? tipId : undefined,
            onPointerEnter: function (event) {
              if (event.pointerType === 'touch') return;
              if (event.pointerType === 'mouse' && typeof window.matchMedia === 'function'
                && !window.matchMedia('(any-hover: hover)').matches) return;
              triggers.current.hover = true;
              showAfterDelay(INFO_HOVER_DELAY_MS);
            },
            onPointerLeave: function () {
              triggers.current.hover = false;
              cancelShow();
              if (!pinned) withdraw();
            },
            onPointerDown: function (event) {
              if (event.pointerType === 'touch' && !pinned) dismiss();
            },
            onFocus: function () {
              if (infoPointerModality) return;
              triggers.current.focus = true;
              showAfterDelay(0);
            },
            onBlur: function () {
              triggers.current.focus = false;
              hide();
            },
            onClick: function () {
              triggers.current.focus = false;
              cancelShow();
              if (!pinned) {
                setPinned(true);
                show();
              } else {
                withdraw();
              }
            },
          },
          h(InfoGlyph)
        ),
        bubble !== null && createPortal !== null && typeof document !== 'undefined' && document.body
          ? createPortal(bubble, document.body)
          : bubble
      );
    }

    /** Re-render the panel when DSH's own font settings change. */
    function useHostFontRefresh() {
      const [, setRevision] = React.useState(0);
      React.useEffect(function () {
        const refresh = function () { setRevision(function (value) { return value + 1; }); };
        hostFontListeners.add(refresh);
        return function () {
          hostFontListeners.delete(refresh);
        };
      }, []);
    }

    function FontSection(props) {
      const t = props.t;
      const font = props.font;
      const look = props.look;
      useHostFontRefresh();
      const system = useSystemFonts(font.on);
      const [openSlot, setOpenSlot] = React.useState(null);
      // Saved picks survive the switch being off, so the section can say so.
      const custom = !fontIsDefault(font);
      // Clearing is not reversible, so the button asks once: the first click
      // arms it for five seconds, the second one clears.
      const [confirming, setConfirming] = React.useState(false);
      const confirmTimer = React.useRef(0);
      React.useEffect(function () {
        return function () {
          if (confirmTimer.current !== 0) clearTimeout(confirmTimer.current);
        };
      }, []);
      const onResetClick = function () {
        if (!confirming) {
          setConfirming(true);
          confirmTimer.current = setTimeout(function () {
            confirmTimer.current = 0;
            setConfirming(false);
          }, 5000);
          return;
        }
        if (confirmTimer.current !== 0) clearTimeout(confirmTimer.current);
        confirmTimer.current = 0;
        setConfirming(false);
        resetFonts();
      };
      // Two plain sentences: what gets cleared, and that the host's own settings
      // follow the current look. Naming individual families here read as a
      // promise about fonts the plugin does not own.
      const resetParagraphs = [t('panel.fontResetInfo'), t('panel.fontResetPlan')];
      const rows = font.on
        ? FONT_SLOTS.map(function (slot) {
            return h(FontSlotRow, {
              key: slot,
              slot: slot,
              t: t,
              font: font,
              look: look,
              open: openSlot === slot,
              systemFonts: system.families,
              onToggle: function () {
                setOpenSlot(openSlot === slot ? null : slot);
              },
              onPick: pickFontSlot,
              onLigatures: setFontLigatures,
              onWeight: setFontCodeWeight,
              onSessionTitleWeight: setFontSessionTitleWeight,
            });
          })
        : [];
      return h(
        'section',
        { className: 'dshss-fontSection' },
        h(
          'label',
          { className: 'dshss-sameRow' },
          h('input', {
            type: 'checkbox',
            className: 'dshss-check',
            checked: font.on,
            onChange: function (event) {
              toggleFonts(event.currentTarget.checked);
            },
          }),
          h(
            'span',
            { className: 'dshss-checkText' },
            h('span', { className: 'dshss-checkTitle' }, t('panel.fonts')),
            h('span', { className: 'dshss-checkHint' }, t('panel.fontsHint'))
          )
        ),
        !font.on && custom ? h('span', { className: 'dshss-fontNote' }, t('panel.fontsSaved')) : null,
        // One line that says where the installed list stands and offers the
        // action next to it: a bare button with no feedback looked dead, and a
        // failure note parked at the bottom of the section pointed at nothing.
        font.on
          ? h(
              'div',
              { className: 'dshss-fontSource', role: 'status' },
              h(
                'span',
                { className: 'dshss-fontNote' },
                system.status === 'error'
                  ? t('panel.fontSystemFailed') + (system.code === null ? '' : ' (HTTP ' + system.code + ')')
                  : system.status === 'loading' || system.status === 'idle'
                    ? t('panel.fontSourceLoading')
                    : t('panel.fontSystemGroup') + ' ' + system.families.length
              ),
              h(
                'button',
                { type: 'button', className: 'dshss-inlineAction', onClick: system.retry },
                system.status === 'error' ? t('panel.fontSystemRetry') : t('panel.fontRefresh')
              )
            )
          : null,
        font.on ? h('div', { className: 'dshss-slotList' }, rows) : null,
        font.on ? h(FontSpecimen, { t: t, font: font, look: look }) : null,
        font.on ? h('span', { className: 'dshss-fontNote' }, t('panel.fontsNativeNote')) : null,
        font.on ? h('span', { className: 'dshss-fontNote' }, t('panel.fontsNote')) : null,
        custom
          ? h(
              'div',
              { className: 'dshss-fontActions' },
              h(
                'button',
                {
                  type: 'button',
                  className: 'dshss-reset',
                  'data-confirm': confirming ? 'true' : 'false',
                  onClick: onResetClick,
                },
                confirming ? t('panel.fontResetConfirm') : t('panel.fontReset')
              ),
              h(InfoTip, {
                label: t('panel.fontResetMore'),
                paragraphs: resetParagraphs,
              })
            )
          : null
      );
    }

    function StylePanel(props) {
      const t = props.t;
      const closePanel = props.closePanel;
      const selection = useSelection();
      // Follow the live scheme: every preview tile is painted in the scheme that
      // is actually on screen, and the panel re-renders when the host flips.
      const scheme = useScheme();
      const look = scheme === 'dark'
        ? (selection.same ? findStyle(selection.light) : findStyle(selection.dark))
        : findStyle(selection.light);
      const isDefault = selection.light === 'default' && selection.dark === 'default' && fontIsDefault(selection.font);
      const grid = STYLES.map(function (style) {
        return h(StyleCard, {
          key: style.id,
          style: style,
          scheme: scheme,
          active: selection.light === style.id,
          t: t,
          onPick: selectBoth,
        });
      });
      const sameRow = h(
        'label',
        { className: 'dshss-sameRow' },
        h('input', {
          type: 'checkbox',
          className: 'dshss-check',
          checked: selection.same,
          onChange: function (event) {
            toggleSame(event.currentTarget.checked);
          },
        }),
        h(
          'span',
          { className: 'dshss-checkText' },
          h('span', { className: 'dshss-checkTitle' }, t('panel.same')),
          h('span', { className: 'dshss-checkHint' }, t('panel.sameHint'))
        )
      );
      const body = selection.same
        ? h('div', { className: 'dshss-grid', role: 'radiogroup', 'aria-label': t('panel.title') }, grid)
        : h(
            'div',
            { className: 'dshss-split' },
            h(SplitPicker, { t: t, scheme: 'light', title: t('panel.light'), selectedId: selection.light, onPick: selectLight }),
            h(SplitPicker, { t: t, scheme: 'dark', title: t('panel.dark'), selectedId: selection.dark, onPick: selectDark })
          );
      return h(
        'div',
        { className: 'dshss-page' },
        h(
          'div',
          { className: 'dshss-inner' },
          h(
            'div',
            { className: 'dshss-headerRow' },
            h(
              'div',
              null,
              h('h1', { className: 'dshss-title' }, t('panel.title')),
              h('p', { className: 'dshss-subtitle' }, t('panel.subtitle'))
            ),
            h(
              'button',
              {
                type: 'button',
                className: 'dshss-close',
                'aria-label': t('panel.close'),
                title: t('panel.close'),
                onClick: function () {
                  if (typeof closePanel === 'function') closePanel();
                },
              },
              h(
                'svg',
                { width: 16, height: 16, viewBox: '0 0 16 16', fill: 'none', 'aria-hidden': 'true' },
                h('path', {
                  d: 'M3.6 3.6 12.4 12.4M12.4 3.6 3.6 12.4',
                  stroke: 'currentColor',
                  strokeWidth: 1.5,
                  strokeLinecap: 'round',
                })
              )
            )
          ),
          sameRow,
          body,
          h(FontSection, { key: 'fonts', t: t, font: selection.font, look: look }),
          h(
            'div',
            { className: 'dshss-footer' },
            h(
              'button',
              {
                type: 'button',
                className: 'dshss-reset',
                disabled: selection.same && isDefault,
                onClick: function () {
                  resetStyles();
                },
              },
              t('panel.reset')
            ),
            h('span', { className: 'dshss-note' }, t('panel.note'))
          )
        )
      );
    }
    /* ------------------------------------------------------------------ *
     * Plugin body.                                                         *
     * ------------------------------------------------------------------ */

    const inject = ['slots', 'theme', 'locale', 'layout'];

    function apply(ctx) {
      // Emergency switch: `localStorage.setItem('dsh-style-switcher.safe', '1')`
      // makes the plugin completely inert, so a bad build can be neutralised
      // from the console without touching files.
      try {
        if (window.localStorage.getItem(SAFE_MODE_KEY) === '1') {
          console.warn('style-switcher: safe mode is on, the plugin stays inactive');
          return;
        }
      } catch (_error) {
        // Storage unavailable: carry on.
      }

      ctx.effect(function () {
        return ctx.locale.register(NS, DICTS_V14);
      }, 'style-switcher: panel dictionaries');

      const t = ctx.locale.bind(NS);

      // A HOC layer on the host's blank-home headline slot. Returning the
      // host's own children keeps the official headline for the default look
      // and for the three looks that deliberately have no slogan of their own.
      const SloganHeadline = function (props) {
        const selection = useSelection();
        const scheme = useScheme();
        const locale = ctx.locale.getSnapshot().active;
        const key = SLOGAN_KEYS[styleIdForScheme(selection, scheme)];
        if (typeof key !== 'string' || !Object.prototype.hasOwnProperty.call(EXTRA_SLOGAN_COPY, locale)) {
          return props.children;
        }
        const text = t(key);
        if (text === key) return props.children;
        return h('span', null, text);
      };

      ctx.effect(function () {
        const element = document.createElement('style');
        element.dataset.plugin = SOURCE;
        element.dataset.pluginCss = SOURCE + '/style-switcher.css';
        // @import rules must precede every other rule, so remote font imports
        // come before the panel stylesheet and the local @font-face list.
        element.textContent = REMOTE_FONT_IMPORTS + '\n' + STYLESHEET + '\n' + FONT_CSS;
        document.head.appendChild(element);
        return function () {
          element.remove();
        };
      }, 'style-switcher: stylesheet');

      // One randomised drift path per page load, injected after the stylesheet
      // so its @keyframes of the same name replaces the fixed fallback. A load
      // with no usable randomness keeps the fallback rather than losing the
      // animation.
      ctx.effect(function () {
        return applyNeonPath() || undefined;
      }, 'style-switcher: neon drift path');

      store = createStore(readStoredSelection());
      let disposeLayer = null;
      let fontStyleElement = null;
      /** The one-time cleanup below runs once per page load. */
      let legacyFontsRestored = false;

      /**
       * A family list as a comparable set. The host normalises whatever we write
       * (it re-quotes families and may reorder generic keywords), so comparing
       * raw strings would report a difference after every write and the plugin
       * would mistake its own write for a manual edit. Generic CSS keywords
       * carry no identity, so they never count as a user edit.
       */
      const familySet = function (value) {
        return String(value === undefined || value === null ? '' : value)
          .split(',')
          .map(function (part) { return part.trim().replace(/^["']|["']$/g, '').toLowerCase(); })
          .filter(function (part) { return part !== '' && !isGenericFamily(part); })
          .sort()
          .join('|');
      };

      /**
       * The old versions wrote the look's families into DSH's own font settings.
       * That is the coupling this version removes. The memory key is kept for
       * one load only: if the live value is still exactly what the old version
       * wrote, restore the value it replaced; if the reader has edited Settings
       * since then, leave their choice alone.
       */
      const readLegacyNativeMemory = function () {
        try {
          const raw = window.localStorage.getItem(NATIVE_FONT_KEY);
          if (raw === null || raw === '') return null;
          const parsed = JSON.parse(raw);
          if (parsed === null || typeof parsed !== 'object' || parsed.saved === null || typeof parsed.saved !== 'object') return null;
          const saved = {};
          const written = {};
          for (const role of ['text', 'code', 'terminal']) {
            saved[role] = typeof parsed.saved[role] === 'string' ? parsed.saved[role] : '';
            if (parsed.written !== null && typeof parsed.written === 'object' && typeof parsed.written[role] === 'string') {
              written[role] = parsed.written[role];
            }
          }
          return { saved: saved, written: written };
        } catch (_error) {
          return null;
        }
      };

      const restoreLegacyNativeFonts = function () {
        if (legacyFontsRestored) return;
        const theme = ctx.theme;
        if (theme === null || typeof theme !== 'object') return;
        if (typeof theme.getTheme !== 'function' || typeof theme.setFontFamily !== 'function') return;
        const memory = readLegacyNativeMemory();
        if (memory === null) {
          legacyFontsRestored = true;
          return;
        }
        let current = null;
        try {
          const snapshot = theme.getTheme();
          current = snapshot !== null && typeof snapshot === 'object'
            && snapshot.fontFamilies !== null && typeof snapshot.fontFamilies === 'object'
            ? snapshot.fontFamilies
            : null;
        } catch (error) {
          reportOnce('legacy-font-read', error);
          return;
        }
        if (current === null) return;
        let failed = false;
        for (const role of ['text', 'code', 'terminal']) {
          const written = memory.written[role];
          if (typeof written !== 'string' || written === '') continue;
          if (familySet(current[role]) !== familySet(written)) continue;
          try {
            theme.setFontFamily(role, memory.saved[role] || '');
          } catch (error) {
            failed = true;
            reportOnce('legacy-font-restore', error);
            break;
          }
        }
        legacyFontsRestored = true;
        if (!failed) {
          try {
            window.localStorage.removeItem(NATIVE_FONT_KEY);
          } catch (_error) {
            // Storage may be unavailable; the write itself is already undone.
          }
        }
      };

      /** Read the host's baseline without ever writing it back. */
      const readHostFontFamilies = function () {
        const theme = ctx.theme;
        if (theme === null || typeof theme !== 'object' || typeof theme.getTheme !== 'function') {
          setHostFontFamilies({ text: '', code: '' });
          return;
        }
        try {
          const snapshot = theme.getTheme();
          const families = snapshot !== null && typeof snapshot === 'object'
            && snapshot.fontFamilies !== null && typeof snapshot.fontFamilies === 'object'
            ? snapshot.fontFamilies
            : {};
          setHostFontFamilies(families);
        } catch (error) {
          setHostFontFamilies({ text: '', code: '' });
          reportOnce('host-fonts', error);
        }
      };

      const syncAttribute = function () {
        const selection = store.getSnapshot();
        const activeId = styleIdForScheme(selection, currentScheme());
        if (activeId === 'default') document.documentElement.removeAttribute(STYLE_ATTR);
        else document.documentElement.setAttribute(STYLE_ATTR, activeId);
      };

      // overrideTokens publishes theme/change too, so re-registering on every
      // sync would feed itself. One layer per selection, nothing more.
      let lastLayerKey = null;
      const syncLayer = function () {
        const selection = store.getSnapshot();
        const key = selection.light + '\u0000' + selection.dark + '\u0000' + (selection.same ? '1' : '0');
        if (key === lastLayerKey) return;
        const lightStyle = findStyle(selection.light);
        const darkStyle = selection.same ? lightStyle : findStyle(selection.dark);
        if (lightStyle === null && darkStyle === null) {
          lastLayerKey = key;
          if (disposeLayer !== null) {
            disposeLayer();
            disposeLayer = null;
          }
          return;
        }
        // Re-registering the same source replaces its layer (no flash from
        // dropping the old layer first) and returns the new disposer.
        disposeLayer = ctx.theme.overrideTokens(SOURCE, buildLayerTokens(lightStyle, darkStyle));
        lastLayerKey = key;
      };

      const syncFonts = function () {
        const selection = store.getSnapshot();
        const font = selection.font;
        const scheme = currentScheme();
        const lightLook = findStyle(selection.light);
        const darkLook = selection.same ? lightLook : findStyle(selection.dark);
        const look = scheme === 'dark' ? darkLook : lightLook;
        activeLook = look;
        readHostFontFamilies();

        const ui = resolveSlot('ui', font, look);
        const body = resolveSlot('body', font, look);
        const heading = resolveSlot('heading', font, look);
        const sessionTitle = resolveSlot('sessionTitle', font, look);
        const code = resolveSlot('code', font, look);
        const uiOwned = ui.source === 'custom' || ui.source === 'look';
        const bodyOwned = body.source === 'custom' || body.source === 'look';
        const headingOwned = heading.source === 'custom' || heading.source === 'look';
        const sessionTitleOwned = sessionTitle.source === 'custom' || sessionTitle.source === 'look';
        const codeOwned = code.source === 'custom' || code.source === 'look';
        const prefix = 'html[' + FONTS_ATTR + ']';
        const rules = [];

        // The interface owns the body variable only when the theme itself has a
        // face for it. Otherwise DSH's own setting stays in charge.
        if (uiOwned) rules.push(prefix + ' body{--dsw-font-family:' + ui.stack + '}');

        // The conversation body must be re-stated on the transcript itself:
        // assistant Markdown uses a `font:` shorthand, so an ancestor family
        // alone never reaches it. When only the interface was overridden, reset
        // the transcript to the host's own baseline rather than letting the
        // interface face leak into messages. Target the text containers rather
        // than the whole chat column, so action labels and timestamps stay on
        // the interface face.
        const chatStack = bodyOwned ? body.stack : (uiOwned ? hostStack('body') : null);
        if (chatStack !== null) {
          rules.push(prefix + ' [data-message-bubble]{font-family:' + chatStack + '}');
          rules.push(prefix + ' [data-phase] [class*="_markdown"]{font-family:' + chatStack + '}');
          rules.push(prefix + ' [data-phase] [class*="_markdown"] :is(th,td){font-family:' + chatStack + '}');
        }

        // Body headings are their own slot. If the body was overridden, pin them
        // so the body stack cannot bleed into h1–h4; without a body override they
        // already inherit the interface or look face.
        const headingStack = headingOwned ? heading.stack : (bodyOwned ? hostStack('heading') : null);
        if (headingStack !== null) {
          rules.push(prefix + ' [data-phase] [class*="_markdown"] :is(h1,h2,h3,h4){font-family:' + headingStack + '}');
        }

        // The conversation header's session title is shell chrome, outside
        // [data-chat-flow]. Match the CSS-module local name because the hash
        // prefix changes with every DSH build. The host sets the current crumb
        // itself to font-weight 500, so an explicit title weight has to override
        // that child rather than rely on inheritance from the cluster.
        const titleParts = [];
        if (sessionTitleOwned) titleParts.push('font-family:' + sessionTitle.stack);
        if (font.on && font.sessionTitleWeight > 0) titleParts.push('font-weight:' + font.sessionTitleWeight);
        if (titleParts.length > 0) {
          rules.push(prefix + ' [class*="_titleCluster"]{' + titleParts.join(';') + '}');
        }
        if (font.on && font.sessionTitleWeight > 0) {
          rules.push(prefix + ' [class*="_titleCluster"] [class*="_crumbCurrent"]{font-weight:' + font.sessionTitleWeight + '}');
        }

        // Code has one global token. Writing it on the body covers Markdown
        // code, inline code, tool output and the code-block banner without
        // touching the host's persisted code-font setting.
        if (codeOwned) rules.push(prefix + ' body{--ds-font-family-code:' + code.stack + '}');

        if (font.on) {
          const codeScope = prefix + ' [data-chat-flow] :is(pre,code), ' + prefix + ' [data-phase] [class*="_markdown"] :is(pre,code)';
          // Always state the ligature preference. A ligature-capable family (Fira
          // Code, JetBrains Mono) draws ligatures by default, so "off" has to be
          // written out; omitting the rule leaves the family's own default on and
          // the checkbox looks dead in real code blocks while the inline-styled
          // panel sample still changes.
          // `ligatures === null` means "follow the font": emitting nothing
          // keeps each family's own default (Fira Code ligates, Consolas does not).
          const codeParts = [];
          if (font.ligatures === true) {
            codeParts.push('font-variant-ligatures:common-ligatures');
            codeParts.push('font-feature-settings:"liga" 1,"calt" 1');
          } else if (font.ligatures === false) {
            codeParts.push('font-variant-ligatures:none');
            codeParts.push('font-feature-settings:"liga" 0,"calt" 0');
          }
          if (font.codeWeight > 0) codeParts.push('font-weight:' + font.codeWeight);
          if (codeParts.length > 0) rules.push(codeScope + '{' + codeParts.join(';') + '}');
        }
        if (rules.length > 0) document.documentElement.setAttribute(FONTS_ATTR, 'on');
        else document.documentElement.removeAttribute(FONTS_ATTR);
        if (fontStyleElement !== null) fontStyleElement.textContent = rules.join('\n');
      };

      /*
       * Crash containment. Two guarantees:
       *  - a failure inside one phase never stops the others or escapes to the
       *    host (fail closed, the interface keeps the host's own look);
       *  - a sync storm (a listener re-triggering itself) trips a breaker and
       *    suspends the plugin instead of spinning until the renderer dies.
       */
      const breaker = { windowStart: 0, count: 0, trips: 0, lastTrip: 0, halted: false, cooldownUntil: 0 };
      const reported = {};
      const reportOnce = function (key, error) {
        if (reported[key] === true) return;
        reported[key] = true;
        try {
          console.warn('style-switcher: ' + key + ' failed, this part is skipped', error);
        } catch (_ignored) {
          // Logging must never throw.
        }
      };
      const runPhase = function (key, phase) {
        try {
          phase();
        } catch (error) {
          reportOnce(key, error);
        }
      };

      const suspend = function () {
        if (breaker.halted) return;
        breaker.halted = true;
        try {
          console.warn('style-switcher: sync storm detected, plugin suspended for this page load');
        } catch (_ignored) {
          // Logging must never throw.
        }
        try {
          document.documentElement.removeAttribute(STYLE_ATTR);
          document.documentElement.removeAttribute(FONTS_ATTR);
        } catch (_ignored) {
          // A missing document means nothing to clean.
        }
      };

      const allowSync = function () {
        if (breaker.halted) return false;
        const now = Date.now();
        if (now < breaker.cooldownUntil) return false;
        if (now - breaker.windowStart > 1000) {
          breaker.windowStart = now;
          breaker.count = 0;
        }
        breaker.count += 1;
        if (breaker.count <= 40) return true;
        // Too many syncs in one second: cool down first, and only give up when
        // it keeps happening. A one-off burst (page startup, a theme flip) must
        // not leave the plugin dead for the whole page load.
        breaker.trips = now - breaker.lastTrip < 60000 ? breaker.trips + 1 : 1;
        breaker.lastTrip = now;
        breaker.cooldownUntil = now + 5000;
        breaker.windowStart = now;
        breaker.count = 0;
        try {
          console.warn('style-switcher: sync storm, cooling down 5s (trip ' + breaker.trips + ')');
        } catch (_ignored) {
          // Logging must never throw.
        }
        if (breaker.trips >= 3) suspend();
        return false;
      };

      const sync = function () {
        if (!allowSync()) return;
        runPhase('attribute', syncAttribute);
        runPhase('layer', syncLayer);
        runPhase('fonts', syncFonts);
      };

      // theme/change is emitted synchronously by setFontFamily and by our own
      // overrideTokens registration; scheduling the reaction keeps our writes
      // from re-entering the sync that caused them. Only the scheme-dependent
      // parts run here — the token layer is scheme-agnostic and is handled by
      // syncLayer's own signature check.
      let syncScheduled = false;
      const scheduleSync = function () {
        if (syncScheduled || breaker.halted || Date.now() < breaker.cooldownUntil) return;
        syncScheduled = true;
        queueMicrotask(function () {
          syncScheduled = false;
          if (breaker.halted) return;
          runPhase('attribute', syncAttribute);
          runPhase('fonts', syncFonts);
        });
      };

      applyActive = sync;

      ctx.effect(function () {
        const element = document.createElement('style');
        element.dataset.plugin = SOURCE;
        element.dataset.pluginCss = SOURCE + '/style-switcher-fonts.css';
        document.head.appendChild(element);
        fontStyleElement = element;
        return function () {
          element.remove();
          fontStyleElement = null;
        };
      }, 'style-switcher: font stylesheet');

      ctx.effect(function () {
        // One-time migration from the versions that mirrored look fonts into
        // DSH's own settings. After this the plugin only reads those settings.
        restoreLegacyNativeFonts();
        sync();
        // The attribute names the look of the scheme currently in effect; the
        // layer is scheme-agnostic, so a scheme flip only moves the attribute.
        const off = ctx.on('theme/change', scheduleSync);
        // The open panel mirrors a scheme flip too (the style grid previews each
        // look in the live scheme). This listener only reads the attribute.
        const offScheme = ctx.on('theme/change', function () {
          if (schemeListeners.size === 0) return;
          for (const listener of Array.from(schemeListeners)) {
            try {
              listener();
            } catch (_error) {
              // One broken panel listener must not stop the others.
            }
          }
        });
        return function () {
          off();
          offScheme();
          if (disposeLayer !== null) {
            try {
              disposeLayer();
            } catch (error) {
              reportOnce('dispose', error);
            }
            disposeLayer = null;
          }
          document.documentElement.removeAttribute(STYLE_ATTR);
          document.documentElement.removeAttribute(FONTS_ATTR);
        };
      }, 'style-switcher: active style layer');

      ctx.slots.inject('sidebar.panellist', function () {
        return ctx.slots.register(
          {
            name: 'sidebar.panellist',
            id: PANEL_KEY,
            order: 60,
            label: function () {
              return t('panel.label');
            },
          },
          StyleGlyph
        );
      });

      ctx.slots.inject('main', function () {
        return ctx.slots.register(
          {
            name: 'main',
            key: PANEL_KEY,
            locale: NS,
            inject: function () {
              return {
                closePanel: function () {
                  ctx.layout.selectPanel(null);
                },
              };
            },
          },
          StylePanel
        );
      });

      ctx.slots.inject('conversation.hero.headline', function () {
        return ctx.slots.register(
          {
            name: 'conversation.hero.headline',
            id: 'style-switcher-slogan',
            order: 0,
            locale: NS,
          },
          SloganHeadline
        );
      });
    }
    return {
      inject: inject,
      apply: apply,
    };
  },
});

