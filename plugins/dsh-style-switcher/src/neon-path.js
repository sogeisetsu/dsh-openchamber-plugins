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
     * Returns null when there is no document to rand in; the stylesheet's fixed
     * keyframes are a complete fallback in that case.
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
      const trackTimes = tracks.map(function (points) {
        return points.map(function (point) { return point[0]; });
      });
      const trackAxis = function (track, axis) {
        return tracks[track].map(function (point, index) {
          return [trackTimes[track][index], point[axis]];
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
