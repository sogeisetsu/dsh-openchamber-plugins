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

