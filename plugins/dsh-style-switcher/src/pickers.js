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
      code: 'panel.fontSlotCode',
      terminal: 'panel.fontSlotTerminal',
    };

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
          strokeWidth: 1.6,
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

      const options = fontOptions(props.slot, false, props.systemFonts);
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
      const role = FONT_NATIVE_ROLES[slot] || 'text';
      const stack = lookStack(slot, look);
      if (stack !== null) {
        // A role keyword at the head cannot be named; followLabel renders it as
        // a system default instead.
        return familyOnDuty(stack) || firstFamily(stack) || firstFamily(nativeBaseline[role]);
      }
      return firstFamily(nativeBaseline[role]);
    }

    /**
     * Label for a slot that follows the look.
     *
     * Both "the look names a role keyword" and "the look names no font at all"
     * mean the same thing: the system decides. Reporting them as different
     * phrases ("system UI font" vs "system default") made two looks that both
     * leave fonts alone read as if they behaved differently, so the label is now
     * chosen by slot kind only: plain default for text, default monospace for
     * code and terminal.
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
      const picked = familyOfValue(font.slots.code.latin);
      if (picked !== null) return picked;
      const stack = lookStack('code', look);
      if (stack !== null) {
        // Null when a role keyword leads the stack: the face is the platform's
        // choice, so no name and no ligature claim is made about it.
        return familyOnDuty(stack);
      }
      // A look that carries no code font (minimal, neon, blue) leaves the host's
      // own setting in charge, under the same rule.
      return familyOnDuty(nativeBaseline.code);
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

    /**
     * Where a slot's stack came from, and what it is.
     *
     * `fallback` means nothing else supplied a stack — neither the slot, nor the
     * look, nor the host — so this is the plugin's own constant. The chain line
     * says so instead of presenting the plugin's fallback as the live value.
     */
    function effectiveStackInfo(slot, pick, look) {
      const own = fontStack(slot, pick);
      if (own !== null) return { stack: own, source: 'slot' };
      const fromLook = lookStack(slot, look);
      if (typeof fromLook === 'string' && fromLook !== '') return { stack: fromLook, source: 'look' };
      const role = FONT_NATIVE_ROLES[slot];
      const baseline = role === undefined ? '' : nativeBaseline[role];
      if (typeof baseline === 'string' && baseline !== '') return { stack: baseline, source: 'host' };
      return { stack: FONT_FALLBACKS[FONT_SLOT_KINDS[slot] || 'text'], source: 'fallback' };
    }

    /**
     * The stack a slot's sample must be painted with.
     *
     * Falling back to `undefined` makes the sample inherit the panel's own font,
     * which is the look's interface face — that is why the terminal sample came
     * out in a pixel font while the slot read "system monospace": no look sets a
     * terminal font, so the chain has to continue into the host's own value and
     * then the plugin's fallbacks instead of stopping at nothing.
     */
    function effectiveStack(slot, pick, look) {
      return effectiveStackInfo(slot, pick, look).stack;
    }

    /** The CSS stack a slot falls back to when it follows the current look. */
    function lookStack(slot, look) {
      if (look === null || look === undefined) return null;
      const stack = slot === 'code' ? look.codeFontFamily : slot === 'terminal' ? undefined : look.fontFamily;
      return typeof stack === 'string' && stack !== '' ? stack : null;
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
      if (families.length === 0) {
        return t('panel.fontFollowLook') + '\uff08' + followLabel(slot, look, t) + '\uff09';
      }
      return families.join(' \u00b7 ');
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
      const sampleStyle = { fontFamily: effectiveStack(slot, pick, look) };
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
                t(FONT_NATIVE_ROLES[slot] === undefined ? 'panel.fontSyncLocal' : 'panel.fontSync' + slot.charAt(0).toUpperCase() + slot.slice(1))
              ),
              // One picker per slot, because a slot stores one family: the rest of
              // the chain is the bundled fallbacks. The chain is printed instead
              // of explained, which is also how the reader can see which Chinese
              // family will draw.
              (function () {
                // The same stack the sample is painted with, so the chain line
                // and the preview never disagree. When nothing supplies a stack
                // (the terminal: no look sets one, the host holds no value) the
                // line says where the value comes from instead of listing a
                // candidate chain the plugin never applies.
                const info = effectiveStackInfo(slot, pick, look);
                if (info.source === 'fallback') {
                  return h('span', { className: 'dshss-slotHint' }, t('panel.fontChainHostUnset'));
                }
                const stack = info.stack;
                if (stack === null) return null;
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
                      'label',
                      { className: 'dshss-tweak' },
                      h('span', null, t('panel.fontWeight')),
                      h(
                        'select',
                        {
                          className: 'dshss-tweakSelect',
                          value: String(font.codeWeight),
                          onChange: function (event) {
                            props.onWeight(Number(event.currentTarget.value));
                          },
                        },
                        [
                          { value: 0, label: t('panel.fontWeightAuto') },
                          { value: 300, label: '300' },
                          { value: 400, label: '400' },
                          { value: 500, label: '500' },
                          { value: 600, label: '600' },
                          { value: 700, label: '700' },
                        ].map(function (item) {
                          return h('option', { key: item.value, value: String(item.value) }, item.label);
                        })
                      )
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
        return effectiveStack(slot, font.slots[slot], look);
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
            { className: 'dshss-specimenHeadings', style: headingStack === null ? undefined : { fontFamily: headingStack } },
            h('span', { className: 'dshss-specimenH1' }, t('panel.fontSample.heading')),
            h('span', { className: 'dshss-specimenH2' }, t('panel.fontSample.headingShort'))
          )
        ),
        h(
          'div',
          { key: 'code', className: 'dshss-specimenRow' },
          h('span', { className: 'dshss-specimenLabel' }, t(FONT_SLOT_LABEL.code)),
          h('span', { className: 'dshss-specimenText dshss-specimenCode', style: codeStyle }, t('panel.fontSample.code'))
        ),
        h(
          'div',
          { key: 'terminal', className: 'dshss-specimenRow' },
          h('span', { className: 'dshss-specimenLabel' }, t(FONT_SLOT_LABEL.terminal)),
          h(
            'span',
            {
              className: 'dshss-specimenText dshss-specimenTerminal',
              style: { fontFamily: effectiveStack('terminal', font.slots.terminal, look) },
            },
            t('panel.fontSample.terminal')
          )
        )
      );
    }

    /** Match the host's own help marker: a text glyph in a 16px ring. */
    const INFO_CLOSE_DELAY_MS = 160;

    /**
     * Info marker with a fixed-position disclosure bubble, copied from the
     * shared pattern in `dsh-large-text-paste` (the repository's reference
     * implementation) so every bundle's ⓘ looks and behaves the same.
     */
    function InfoTip(props) {
      const [open, setOpen] = React.useState(false);
      const [pinned, setPinned] = React.useState(false);
      const [placement, setPlacement] = React.useState(null);
      const buttonRef = React.useRef(null);
      const tipRef = React.useRef(null);
      const closeTimer = React.useRef(0);

      const cancelClose = function () {
        if (closeTimer.current === 0) return;
        clearTimeout(closeTimer.current);
        closeTimer.current = 0;
      };
      const measure = function () {
        const button = buttonRef.current;
        if (button === null || typeof window === 'undefined') return;
        const box = button.getBoundingClientRect();
        const width = Math.min(320, Math.max(200, window.innerWidth - 16));
        const left = Math.max(8, Math.min(box.right - width, window.innerWidth - width - 8));
        if (box.top > 200) setPlacement({ left: left, width: width, bottom: window.innerHeight - box.top + 8 });
        else setPlacement({ left: left, width: width, top: box.bottom + 8 });
      };
      const showTip = function () {
        cancelClose();
        measure();
        setOpen(true);
      };
      const scheduleClose = function () {
        if (pinned) return;
        cancelClose();
        closeTimer.current = setTimeout(function () {
          closeTimer.current = 0;
          setOpen(false);
        }, INFO_CLOSE_DELAY_MS);
      };
      const closeTip = function () {
        setPinned(false);
        setOpen(false);
      };

      React.useEffect(function () {
        if (!open) return undefined;
        const onKeyDown = function (event) {
          if (event.key !== 'Escape') return;
          event.preventDefault();
          event.stopPropagation();
          closeTip();
        };
        const onPointerDown = function (event) {
          const target = event.target;
          if (buttonRef.current !== null && buttonRef.current.contains(target)) return;
          if (tipRef.current !== null && tipRef.current.contains(target)) return;
          closeTip();
        };
        const onViewportChange = function () { closeTip(); };
        document.addEventListener('keydown', onKeyDown, true);
        document.addEventListener('pointerdown', onPointerDown, true);
        window.addEventListener('scroll', onViewportChange, true);
        window.addEventListener('resize', onViewportChange);
        return function () {
          document.removeEventListener('keydown', onKeyDown, true);
          document.removeEventListener('pointerdown', onPointerDown, true);
          window.removeEventListener('scroll', onViewportChange, true);
          window.removeEventListener('resize', onViewportChange);
        };
      }, [open]);

      React.useEffect(function () {
        return function () {
          if (closeTimer.current !== 0) clearTimeout(closeTimer.current);
        };
      }, []);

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
            'aria-expanded': open ? 'true' : 'false',
            'aria-describedby': open ? 'dshss-info-tip' : undefined,
            onPointerEnter: showTip,
            onPointerLeave: scheduleClose,
            onFocus: showTip,
            onBlur: scheduleClose,
            onClick: function (event) {
              event.preventDefault();
              if (open && pinned) { closeTip(); return; }
              setPinned(true);
              showTip();
            },
          },
          'i'
        ),
        open && placement !== null
          ? h(
              'div',
              {
                ref: tipRef,
                id: 'dshss-info-tip',
                role: 'tooltip',
                className: 'dshss-infoTip',
                style: Object.assign(
                  { left: placement.left + 'px', width: placement.width + 'px' },
                  placement.top === undefined ? { bottom: placement.bottom + 'px' } : { top: placement.top + 'px' }
                ),
                onPointerEnter: showTip,
                onPointerLeave: scheduleClose,
              },
              props.paragraphs.map(function (paragraph, index) {
                return h('p', { key: index }, paragraph);
              })
            )
          : null
      );
    }

    function FontSection(props) {
      const t = props.t;
      const font = props.font;
      const look = props.look;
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

