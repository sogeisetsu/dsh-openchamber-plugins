    // -------------------------------------------------------------------------
    // Glyphs: inline SVG on one 16 grid, 1.5 stroke, inherits currentColor.
    // -------------------------------------------------------------------------
    function starPath() {
      return 'M8 1.8l1.9 3.9 4.3.6-3.1 3 .7 4.3L8 11.7l-3.8 2 .7-4.3-3.1-3 4.3-.6z';
    }

    function StarIcon({ filled }) {
      return h('svg', {
        viewBox: '0 0 16 16', width: 14, height: 14, 'aria-hidden': true,
        style: {
          display: 'block', flex: '0 0 auto',
          fill: filled ? 'currentColor' : 'none',
          stroke: 'currentColor', strokeWidth: 1.5, strokeLinejoin: 'round'
        }
      }, h('path', { d: starPath() }));
    }

    function CheckIcon() {
      return h('svg', { viewBox: '0 0 16 16', width: 16, height: 16, 'aria-hidden': true,
        style: { display: 'block', flex: '0 0 auto', fill: 'none', stroke: 'currentColor', strokeWidth: 1.5, strokeLinecap: 'round', strokeLinejoin: 'round' } },
      h('path', { d: 'M3.2 8.4l3 3 6.6-7.2' }));
    }

    function ClockIcon() {
      return h('svg', { viewBox: '0 0 16 16', width: 14, height: 14, 'aria-hidden': true,
        style: { display: 'block', flex: '0 0 auto', fill: 'none', stroke: 'currentColor', strokeWidth: 1.5, strokeLinecap: 'round', strokeLinejoin: 'round' } },
      h('circle', { cx: 8, cy: 8, r: 6.2 }),
      h('path', { d: 'M8 4.6v3.8l2.8 1.7' }));
    }

    function DragHandleIcon() {
      return h('svg', { viewBox: '0 0 16 16', width: 12, height: 12, 'aria-hidden': true,
        style: { display: 'block', flex: '0 0 auto', fill: 'currentColor' } },
      h('circle', { cx: 5.5, cy: 4, r: 1.15 }), h('circle', { cx: 10.5, cy: 4, r: 1.15 }),
      h('circle', { cx: 5.5, cy: 8, r: 1.15 }), h('circle', { cx: 10.5, cy: 8, r: 1.15 }),
      h('circle', { cx: 5.5, cy: 12, r: 1.15 }), h('circle', { cx: 10.5, cy: 12, r: 1.15 }));
    }

    function ChevronIcon({ open }) {
      return h('svg', { viewBox: '0 0 16 16', width: 14, height: 14, 'aria-hidden': true,
        style: { display: 'block', flex: '0 0 auto', fill: 'none', stroke: 'currentColor', strokeWidth: 1.5, strokeLinecap: 'round', strokeLinejoin: 'round',
          transform: open ? 'rotate(180deg)' : 'none', transition: 'transform 120ms ease' } },
      h('path', { d: 'M4 6.2 8 10.2 12 6.2' }));
    }

    function BackIcon() {
      return h('svg', { viewBox: '0 0 16 16', width: 14, height: 14, 'aria-hidden': true,
        style: { display: 'block', flex: '0 0 auto', fill: 'none', stroke: 'currentColor', strokeWidth: 1.5, strokeLinecap: 'round', strokeLinejoin: 'round' } },
      h('path', { d: 'M9.8 3.8 5.6 8l4.2 4.2' }));
    }

    // The compact composer seat: DSH's shipped selector swaps the model text for
    // a 16px glyph when the row cannot fit it. This is the plugin's own model
    // catalog glyph, drawn here because plugins cannot import the Harness icon
    // set. A database silhouette reads as "model catalog"; a pin-ring chip was
    // mistaken for a settings gear at 16px.
    function ModelIcon() {
      return h('svg', { viewBox: '0 0 16 16', width: 16, height: 16, 'aria-hidden': true,
        style: { display: 'block', flex: '0 0 auto', fill: 'none', stroke: 'currentColor', strokeWidth: 1.5, strokeLinecap: 'round', strokeLinejoin: 'round' } },
      h('ellipse', { cx: 8, cy: 4.4, rx: 4.6, ry: 1.9 }),
      h('path', { d: 'M3.4 4.4v7.2c0 1.05 2.06 1.9 4.6 1.9s4.6-.85 4.6-1.9V4.4' }),
      h('path', { d: 'M3.4 8c0 1.05 2.06 1.9 4.6 1.9s4.6-.85 4.6-1.9' }));
    }

    function CloseIcon() {
      return h('svg', { viewBox: '0 0 16 16', width: 12, height: 12, 'aria-hidden': true,
        style: { display: 'block', fill: 'none', stroke: 'currentColor', strokeWidth: 1.5, strokeLinecap: 'round' } },
      h('path', { d: 'M4.5 4.5l7 7M11.5 4.5l-7 7' }));
    }
