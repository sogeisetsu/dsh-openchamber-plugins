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
        preview: { bg: '#fdfdfc', surface: '#efefec', ink: '#1a1a18', accent: '#2f6feb', accent2: '#7a4fe0' },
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
        preview: { bg: '#17141f', surface: '#241f33', ink: '#ece9ff', accent: '#22e0ff', accent2: '#ff4fd8' },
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
        preview: { bg: '#1d1d1d', surface: '#2b2b2b', ink: '#ededed', accent: '#ff5a76', accent2: '#6a8cff' },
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
          ui: '"TeX Gyre Heros", "Noto Sans SC", sans-serif',
          body: '"TeX Gyre Heros", "Noto Sans SC", sans-serif',
          heading: '"TeX Gyre Heros", "Noto Sans SC", sans-serif',
          sessionTitle: '"Times New Roman", "Liberation Serif", "Noto Serif SC", serif',
          code: '"Fira Code", "Sarasa Mono SC", "SFMono-Regular", "SF Mono", Menlo, Consolas, "Liberation Mono", monospace',
        },
        radiusScale: { xs: 4, sm: 6, md: 8, lg: 12, xl: 16, panel: 20 },
        preview: { bg: '#ffffff', surface: '#f6f8fa', ink: '#1f2328', accent: '#0969da', accent2: '#8250df' },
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
          ui: '"TeX Gyre Heros", "Noto Sans SC", system-ui, -apple-system, sans-serif',
          body: '"TeX Gyre Heros", "Noto Sans SC", system-ui, -apple-system, sans-serif',
          heading: '"TeX Gyre Heros", "Noto Sans SC", system-ui, -apple-system, sans-serif',
          sessionTitle: '"TeX Gyre Heros", "Noto Sans SC", system-ui, -apple-system, sans-serif',
          code: '"Cascadia Code", "Sarasa Mono SC", "Cascadia Mono", Consolas, "Courier New", monospace',
        },
        radiusScale: { xs: 2, sm: 4, md: 6, lg: 8, xl: 10, panel: 12 },
        preview: { bg: '#1e1e1e', surface: '#2d2d30', ink: '#cccccc', accent: '#007acc', accent2: '#4ec9b0' },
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
        preview: { bg: '#f3f7ff', surface: '#e7efff', ink: '#102a43', accent: '#1d4ed8', accent2: '#0ea5e9' },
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
