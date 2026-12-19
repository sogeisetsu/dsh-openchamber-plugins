    // -------------------------------------------------------------------------
    // Star glyph (inline SVG, inherits currentColor)
    // -------------------------------------------------------------------------
    function starPath() {
      return 'M12 2.9l2.86 5.8 6.4.93-4.63 4.51 1.09 6.37L12 17.5l-5.72 3.01 1.09-6.37L2.74 9.63l6.4-.93z';
    }

    function StarIcon({ filled }) {
      return h('svg', {
        viewBox: '0 0 24 24', width: 14, height: 14, 'aria-hidden': true,
        style: {
          display: 'block', flex: '0 0 auto',
          fill: filled ? 'currentColor' : 'none',
          stroke: 'currentColor', strokeWidth: 1.6, strokeLinejoin: 'round'
        }
      }, h('path', { d: starPath() }));
    }

    function CheckIcon() {
      return h('svg', { viewBox: '0 0 24 24', width: 16, height: 16, 'aria-hidden': true,
        style: { display: 'block', flex: '0 0 auto', fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round' } },
      h('path', { d: 'M4.5 12.5l5 5 10-11' }));
    }

    function ClockIcon() {
      return h('svg', { viewBox: '0 0 24 24', width: 14, height: 14, 'aria-hidden': true,
        style: { display: 'block', flex: '0 0 auto', fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round' } },
      h('circle', { cx: 12, cy: 12, r: 8.5 }),
      h('path', { d: 'M12 7.5v5l3.2 2' }));
    }

    function DragHandleIcon() {
      return h('svg', { viewBox: '0 0 16 16', width: 12, height: 12, 'aria-hidden': true,
        style: { display: 'block', flex: '0 0 auto', fill: 'currentColor' } },
      h('circle', { cx: 5.5, cy: 4, r: 1.15 }), h('circle', { cx: 10.5, cy: 4, r: 1.15 }),
      h('circle', { cx: 5.5, cy: 8, r: 1.15 }), h('circle', { cx: 10.5, cy: 8, r: 1.15 }),
      h('circle', { cx: 5.5, cy: 12, r: 1.15 }), h('circle', { cx: 10.5, cy: 12, r: 1.15 }));
    }

    function ChevronIcon({ open }) {
      return h('svg', { viewBox: '0 0 24 24', width: 14, height: 14, 'aria-hidden': true,
        style: { display: 'block', flex: '0 0 auto', fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round',
          transform: open ? 'rotate(180deg)' : 'none', transition: 'transform 120ms ease' } },
      h('path', { d: 'M6 9.5l6 6 6-6' }));
    }

    function BackIcon() {
      return h('svg', { viewBox: '0 0 24 24', width: 14, height: 14, 'aria-hidden': true,
        style: { display: 'block', flex: '0 0 auto', fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round' } },
      h('path', { d: 'M14.5 5.5L8 12l6.5 6.5' }));
    }

    // The compact composer seat: DSH's shipped selector swaps the model text for
    // a 16px glyph when the row cannot fit it. This is the plugin's own model
    // catalog glyph, drawn here because plugins cannot import the Harness icon
    // set. A database silhouette reads as "model catalog"; a pin-ring chip was
    // mistaken for a settings gear at 16px.
    function ModelIcon() {
      return h('svg', { viewBox: '0 0 16 16', width: 16, height: 16, 'aria-hidden': true,
        style: { display: 'block', flex: '0 0 auto', fill: 'none', stroke: 'currentColor', strokeWidth: 1.4, strokeLinecap: 'round', strokeLinejoin: 'round' } },
      h('ellipse', { cx: 8, cy: 4.2, rx: 4.4, ry: 1.9 }),
      h('path', { d: 'M3.6 4.2v7.6c0 1.05 1.97 1.9 4.4 1.9s4.4-.85 4.4-1.9V4.2' }),
      h('path', { d: 'M3.6 8c0 1.05 1.97 1.9 4.4 1.9s4.4-.85 4.4-1.9' }));
    }

    function CloseIcon() {
      return h('svg', { viewBox: '0 0 16 16', width: 12, height: 12, 'aria-hidden': true,
        style: { display: 'block', fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round' } },
      h('path', { d: 'M4 4l8 8M12 4l-8 8' }));
    }

