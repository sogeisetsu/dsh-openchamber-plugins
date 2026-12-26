// ---------------------------------------------------------------------------
// Colour helpers: turn DSH theme tokens into a Mermaid palette.
// ---------------------------------------------------------------------------

/** Parse `rgb()`, `rgba()`, or hex into channels; null for anything else. */
function parseColor(value) {
  if (typeof value !== 'string') return null;
  const text = value.trim();
  const functional = /^rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:\s*[,/]\s*([\d.]+%?))?\s*\)$/i.exec(text);
  if (functional !== null) {
    const alpha = functional[4] === undefined
      ? 1
      : functional[4].endsWith('%')
        ? Number(functional[4].slice(0, -1)) / 100
        : Number(functional[4]);
    return { r: Number(functional[1]), g: Number(functional[2]), b: Number(functional[3]), a: alpha };
  }
  const hex = /^#([0-9a-f]{3,8})$/i.exec(text);
  if (hex === null) return null;
  const digits = hex[1];
  const expand = value => (value.length === 1 ? `${value}${value}` : value);
  if (digits.length === 3 || digits.length === 4) {
    return {
      r: parseInt(expand(digits[0]), 16),
      g: parseInt(expand(digits[1]), 16),
      b: parseInt(expand(digits[2]), 16),
      a: digits.length === 4 ? parseInt(expand(digits[3]), 16) / 255 : 1,
    };
  }
  if (digits.length === 6 || digits.length === 8) {
    return {
      r: parseInt(digits.slice(0, 2), 16),
      g: parseInt(digits.slice(2, 4), 16),
      b: parseInt(digits.slice(4, 6), 16),
      a: digits.length === 8 ? parseInt(digits.slice(6, 8), 16) / 255 : 1,
    };
  }
  return null;
}

/** Composite one possibly translucent colour over an opaque one. */
function over(top, bottom) {
  const alpha = top.a === undefined ? 1 : top.a;
  return {
    r: Math.round(top.r * alpha + bottom.r * (1 - alpha)),
    g: Math.round(top.g * alpha + bottom.g * (1 - alpha)),
    b: Math.round(top.b * alpha + bottom.b * (1 - alpha)),
    a: 1,
  };
}

/** Mix two colours; `weight` is the share of `first`. */
function mix(first, second, weight) {
  const share = Math.min(1, Math.max(0, weight));
  return {
    r: Math.round(first.r * share + second.r * (1 - share)),
    g: Math.round(first.g * share + second.g * (1 - share)),
    b: Math.round(first.b * share + second.b * (1 - share)),
    a: 1,
  };
}

/** Render channels as a CSS colour Mermaid can consume. */
function css(color) {
  return `rgb(${color.r}, ${color.g}, ${color.b})`;
}

/**
 * Build Mermaid `base` theme variables from the live DSH tokens, so diagrams
 * follow the surrounding surfaces instead of Mermaid's own default/dark themes.
 * @returns the Mermaid theme variable map.
 */
function themeVariables() {
  const dark = darkAppearance();
  const style = getComputedStyle(document.body);
  const read = (name, fallback) => {
    const value = style.getPropertyValue(name).trim();
    return value === '' ? fallback : value;
  };
  const fallbackSurface = dark ? { r: 35, g: 35, b: 36, a: 1 } : { r: 255, g: 255, b: 255, a: 1 };
  const fallbackLabel = dark ? { r: 247, g: 247, b: 248, a: 1 } : { r: 15, g: 17, b: 21, a: 1 };
  const surface = parseColor(read('--dsw-alias-bg-layer-1', '')) ?? fallbackSurface;
  const surfaceAlt = parseColor(read('--dsw-alias-bg-layer-2', '')) ?? surface;
  const label = parseColor(read('--dsw-alias-label-primary', '')) ?? fallbackLabel;
  const labelSoft = parseColor(read('--dsw-alias-label-secondary', '')) ?? label;
  const border = over(parseColor(read('--dsw-alias-border-l2', '')) ?? { r: 0, g: 0, b: 0, a: 0.12 }, surface);
  const borderSoft = over(parseColor(read('--dsw-alias-border-l1', '')) ?? { r: 0, g: 0, b: 0, a: 0.06 }, surface);
  const accent = parseColor(read('--dsw-alias-link', '')) ?? { r: 65, g: 118, b: 230, a: 1 };
  const danger = parseColor(read('--dsw-alias-state-error-primary', '')) ?? { r: 239, g: 68, b: 68, a: 1 };
  const warn = parseColor(read('--dsw-alias-state-warn-primary', '')) ?? { r: 245, g: 158, b: 11, a: 1 };
  const success = parseColor(read('--dsw-alias-state-success-primary', '')) ?? { r: 34, g: 197, b: 94, a: 1 };
  const fill = mix(accent, surface, dark ? 0.26 : 0.13);
  const fillSoft = mix(accent, surface, dark ? 0.14 : 0.07);
  const stroke = mix(accent, surface, dark ? 0.62 : 0.55);
  const edge = mix(accent, labelSoft, dark ? 0.55 : 0.4);
  return {
    darkMode: dark,
    background: 'transparent',
    // DSH 0.4.0 renamed the content font family: user font lists live in
    // `--dsh-font-family-text` (body) and the resolved stack in
    // `--dsw-font-family`. Keep the old variable as a <= 0.3.0 fallback.
    fontFamily: read('--dsh-font-family-text', '')
      || read('--dsw-font-family', '')
      || read('--dsh-content-font-family', '')
      || 'sans-serif',
    fontSize: '14px',
    primaryColor: css(fill),
    primaryTextColor: css(label),
    primaryBorderColor: css(stroke),
    secondaryColor: css(fillSoft),
    secondaryTextColor: css(label),
    secondaryBorderColor: css(borderSoft),
    tertiaryColor: css(surfaceAlt),
    tertiaryTextColor: css(labelSoft),
    tertiaryBorderColor: css(borderSoft),
    mainBkg: css(fill),
    nodeBorder: css(stroke),
    nodeTextColor: css(label),
    lineColor: css(edge),
    textColor: css(label),
    edgeLabelBackground: css(surface),
    clusterBkg: css(mix(accent, surface, dark ? 0.1 : 0.05)),
    clusterBorder: css(borderSoft),
    titleColor: css(label),
    // Sequence diagrams
    actorBkg: css(fill),
    actorBorder: css(stroke),
    actorTextColor: css(label),
    actorLineColor: css(border),
    signalColor: css(labelSoft),
    signalTextColor: css(label),
    labelBoxBkgColor: css(fillSoft),
    labelBoxBorderColor: css(stroke),
    labelTextColor: css(label),
    loopTextColor: css(label),
    noteBkgColor: css(mix(warn, surface, dark ? 0.18 : 0.12)),
    noteTextColor: css(label),
    noteBorderColor: css(borderSoft),
    activationBkgColor: css(fillSoft),
    activationBorderColor: css(stroke),
    sequenceNumberColor: css(surface),
    // State / class / ER
    compositeBackground: css(surface),
    compositeTitleBackground: css(surfaceAlt),
    compositeBorder: css(borderSoft),
    classText: css(label),
    // Gantt
    sectionBkgColor: css(fillSoft),
    altSectionBkgColor: css(surfaceAlt),
    sectionBkgColor2: css(fillSoft),
    taskBkgColor: css(stroke),
    taskTextColor: css(surface),
    taskTextOutsideColor: css(label),
    taskTextLightColor: css(surface),
    taskTextDarkColor: css(label),
    activeTaskBkgColor: css(accent),
    activeTaskBorderColor: css(stroke),
    gridColor: css(borderSoft),
    doneTaskBkgColor: css(borderSoft),
    doneTaskBorderColor: css(border),
    critBkgColor: css(danger),
    critBorderColor: css(danger),
    todayLineColor: css(danger),
    // Pie / quadrant / git
    pie1: css(accent),
    pie2: css(mix(accent, surface, 0.72)),
    pie3: css(mix(accent, surface, 0.5)),
    pie4: css(mix(accent, surface, 0.3)),
    pie5: css(mix(success, surface, 0.55)),
    pie6: css(mix(success, surface, 0.3)),
    pie7: css(mix(warn, surface, 0.5)),
    pie8: css(mix(danger, surface, 0.5)),
    pieTitleTextColor: css(label),
    pieSectionTextColor: css(surface),
    pieLegendTextColor: css(label),
    pieStrokeColor: css(surface),
    quadrant1Fill: css(mix(success, surface, 0.16)),
    quadrant2Fill: css(fillSoft),
    quadrant3Fill: css(mix(warn, surface, 0.16)),
    quadrant4Fill: css(mix(danger, surface, 0.14)),
    quadrant1TextFill: css(label),
    quadrant2TextFill: css(label),
    quadrant3TextFill: css(label),
    quadrant4TextFill: css(label),
    quadrantPointFill: css(accent),
    quadrantPointTextFill: css(label),
    quadrantXAxisTextFill: css(labelSoft),
    quadrantYAxisTextFill: css(labelSoft),
    quadrantInternalBorderStrokeFill: css(borderSoft),
    quadrantExternalBorderStrokeFill: css(border),
    quadrantTitleFill: css(label),
    git0: css(accent),
    git1: css(mix(success, surface, 0.7)),
    git2: css(mix(warn, surface, 0.7)),
    git3: css(mix(danger, surface, 0.7)),
    git4: css(mix(accent, surface, 0.45)),
    git5: css(mix(success, surface, 0.4)),
    git6: css(mix(warn, surface, 0.4)),
    git7: css(mix(danger, surface, 0.4)),
    gitBranchLabel0: css(surface),
    gitBranchLabel1: css(surface),
    gitBranchLabel2: css(surface),
    gitBranchLabel3: css(surface),
    gitBranchLabel4: css(surface),
    gitBranchLabel5: css(surface),
    gitBranchLabel6: css(surface),
    gitBranchLabel7: css(surface),
    commitLabelColor: css(label),
    commitLabelBackground: css(surfaceAlt),
  };
}
