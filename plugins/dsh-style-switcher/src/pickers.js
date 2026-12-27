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
