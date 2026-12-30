/**
 * Selection-bar and settings components for dsh-selection-tools.
 *
 * The result card is a separate chunk (client.card.js): the bar is a tiny
 * surface the host dismisses often, while the card lives in shell.overlay and
 * owns a long-lived translation. Both receive the same `api` face and the same
 * card store, and this module publishes the style values they share.
 */
window.__ModuleLoader__.load({
	id: 'dsh-selection-tools',
	chunk: 'client.ui.js',
	factory(require) {
		const React = require('react');
		const h = React.createElement;
		let createPortal = null;
		try {
			const reactDom = require('react-dom');
			if (reactDom && typeof reactDom.createPortal === 'function') createPortal = reactDom.createPortal;
		} catch { /* a composition without react-dom keeps the bar inline */ }

		function selectionElement(node) {
			if (node === null || node === undefined) return null;
			if (node.nodeType === Node.ELEMENT_NODE) return node;
			return node.nodeType === Node.TEXT_NODE ? node.parentElement : null;
		}

		function sameRange(left, right) {
			return left !== null && right !== null
				&& left.startContainer === right.startContainer && left.startOffset === right.startOffset
				&& left.endContainer === right.endContainer && left.endOffset === right.endOffset;
		}

		/** A host-excluded link button inside one transcript text source. */
		function excludedLinkButton(element, source) {
			if (element === null || element === undefined) return null;
			const button = element.closest?.('button');
			if (button === null || button === undefined || !source.contains(button)) return null;
			// The host projection keeps buttons that live directly in code.
			if (button.parentElement?.tagName === 'CODE') return null;
			if (button.closest?.('[data-code-block-banner], [data-text-interaction-exclude], [hidden], [aria-hidden="true"]') !== null) return null;
			return button;
		}

		/** Whether the range touches a link button the host selection projection skips. */
		function selectionTouchesExcludedButton(range, source) {
			if (excludedLinkButton(selectionElement(range.startContainer), source) !== null) return true;
			if (excludedLinkButton(selectionElement(range.endContainer), source) !== null) return true;
			if (typeof source.querySelectorAll !== 'function') return false;
			for (const button of source.querySelectorAll('button')) {
				if (excludedLinkButton(button, source) !== button) continue;
				try {
					if (range.intersectsNode?.(button) === true) return true;
				} catch { /* detached node */ }
			}
			return false;
		}

		/** Whether the host already rendered its own selection bar. */
		function hostSelectionBarOpen() {
			if (typeof document === 'undefined' || typeof document.querySelectorAll !== 'function') return false;
			for (const surface of document.querySelectorAll('[data-text-interaction-surface]')) {
				if (surface.getAttribute('aria-hidden') === 'true') continue;
				const view = surface.ownerDocument?.defaultView ?? window;
				let style = null;
				try { style = view.getComputedStyle(surface); } catch { /* visibility unknown */ }
				if (style !== null && (style.visibility === 'hidden' || style.display === 'none')) continue;
				if (surface.childElementCount > 0) return true;
			}
			return false;
		}

		/**
		 * A selection fully inside one link control the transcript's built-in
		 * selection interaction skips. DSH renders local file links as
		 * `<button>`, and its text selection projection excludes BUTTON unless
		 * its parent is CODE, so selecting their label never dispatches the
		 * host interaction. Mixed selections that start or end inside such a
		 * link (and contain ordinary text too) fail the same projection check.
		 * Plain anchors and button-free selections remain the host's job.
		 */
		function linkSelectionFor(sessionId) {
			try {
				const selection = window.getSelection();
				if (selection === null || selection.isCollapsed || selection.rangeCount === 0) return null;
				const range = selection.getRangeAt(0);
				const startElement = selectionElement(range.startContainer);
				const endElement = selectionElement(range.endContainer);
				if (startElement === null || endElement === null) return null;
				const source = startElement.closest?.('[data-text-interaction-source]');
				if (source === null || source === undefined || !source.contains(endElement)) return null;
				if (sessionId !== undefined && sessionId !== null) {
					const scope = source.closest?.('[data-conversation-session]');
					if (scope !== null && scope !== undefined
						&& scope.getAttribute('data-conversation-session') !== String(sessionId)) return null;
				}
				if (!selectionTouchesExcludedButton(range, source)) return null;
				const text = String(selection.toString() ?? '').replace(/\s+/gu, ' ').trim();
				if (text === '') return null;
				const box = range.getBoundingClientRect();
				if (box.width === 0 && box.height === 0) return null;
				return {
					text,
					range: range.cloneRange(),
					rect: { left: box.left, top: box.top, right: box.right, bottom: box.bottom },
				};
			} catch {
				return null;
			}
		}

		/**
		 * Text for a selection action. When the selection touches a host-skipped
		 * link button, the host's projected text either drops the link label or
		 * the host never opens at all; use the browser selection text instead so
		 * mixed link+prose selections keep every character.
		 */
		function selectedTextForAction(fallback) {
			try {
				const selection = window.getSelection();
				if (selection !== null && !selection.isCollapsed && selection.rangeCount > 0) {
					const range = selection.getRangeAt(0);
					const startElement = selectionElement(range.startContainer);
					const source = startElement?.closest?.('[data-text-interaction-source]');
					if (source !== null && source !== undefined && selectionTouchesExcludedButton(range, source)) {
						const full = String(selection.toString() ?? '').replace(/\s+/gu, ' ').trim();
						if (full !== '') return full;
					}
				}
			} catch { /* use the caller's projection */ }
			return typeof fallback === 'function' ? fallback() : null;
		}

		/**
		 * Text around the current selection, for the AI path only: the host
		 * hands us the selection, never the message, so the enclosing block is
		 * read best-effort and capped. A missing context only costs nuance.
		 */
		function selectionContext() {
			try {
				const selection = window.getSelection();
				if (selection === null || selection.rangeCount === 0) return null;
				const start = selection.getRangeAt(0).startContainer;
				const element = start.nodeType === Node.ELEMENT_NODE ? start : start.parentElement;
				const block = element?.closest('p, li, blockquote, pre, td, th, h1, h2, h3, h4, h5, h6, figcaption')
					?? element;
				const text = (block?.innerText ?? '').replace(/\s+/gu, ' ').trim();
				return text === '' ? null : text.slice(0, 2000);
			} catch {
				return null;
			}
		}

		const TARGETS = [
			['zh', '中文'], ['en', 'English'], ['ja', '日本語'], ['ko', '한국어'],
			['fr', 'Français'], ['de', 'Deutsch'], ['es', 'Español'],
		];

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
						width: 14, height: 14, viewBox: '1 1 14 14', fill: 'none', strokeWidth: 1,
						'aria-hidden': 'true', className: classes.chevron,
					},
					h('path', {
						d: 'M4 6L7.29289 9.29289C7.68342 9.68342 8.31658 9.68342 8.70711 9.29289L12 6',
						stroke: 'currentColor', vectorEffect: 'non-scaling-stroke',
					}));
			}
			function Check() {
				return h(
					'svg',
					{
						width: 14, height: 14, viewBox: '0 0 16 16', fill: 'none', strokeWidth: 1,
						'aria-hidden': 'true', className: classes.check,
					},
					h('path', {
						d: 'M2.25 8.5L5.49732 11.7473C5.90519 12.1552 6.57263 12.1344 6.95426 11.7018L13.75 4',
						stroke: 'currentColor', vectorEffect: 'non-scaling-stroke',
					}));
			}
			return function MenuSelect({ value, options, onChange, ariaLabel, disabled, className }) {
				const [open, setOpen] = React.useState(false);
				const buttonRef = React.useRef(null);
				const menuRef = React.useRef(null);
				const menuId = React.useId();
				const selected = value === undefined || value === null ? '' : String(value);
				const current = options.find((option) => String(option.value) === selected);

				const close = (returnFocus) => {
					setOpen(false);
					if (returnFocus && buttonRef.current !== null) buttonRef.current.focus({ preventScroll: true });
				};
				const pick = (next) => {
					// PreferenceRow restores selector focus before publishing the value.
					if (buttonRef.current !== null) buttonRef.current.focus({ preventScroll: true });
					setOpen(false);
					if (String(next) !== selected) onChange(next);
				};
				const place = () => {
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

				React.useLayoutEffect(() => {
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
					return () => {
						window.removeEventListener('resize', place);
						window.removeEventListener('scroll', place, true);
						if (observer !== null) observer.disconnect();
					};
				}, [open]);

				React.useEffect(() => {
					if (!open) return undefined;
					const onPointerDown = (event) => {
						const target = event.target;
						if (target instanceof Node) {
							if (buttonRef.current !== null && buttonRef.current.contains(target)) return;
							if (menuRef.current !== null && menuRef.current.contains(target)) return;
						}
						close(false);
					};
					const onKeyDown = (event) => {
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
					return () => {
						document.removeEventListener('pointerdown', onPointerDown);
						document.removeEventListener('keydown', onKeyDown);
					};
				}, [open]);

				const menu = open ? h(
					'div',
					{
						ref: menuRef, id: menuId, role: 'menu', className: classes.menu,
						'aria-label': ariaLabel,
						'data-selection-tools-menu': '',
						style: { left: '0px', top: '0px', visibility: 'hidden' },
					},
					options.map((option) => {
						const selectedOption = String(option.value) === selected;
						return h(
							'button',
							{
								key: String(option.value), type: 'button', role: 'menuitem',
								className: classes.item, disabled: option.disabled === true,
								onClick: () => pick(option.value),
							},
							h('span', { className: classes.label }, option.label),
							selectedOption ? h(Check) : null);
					})) : null;

				return h(
					React.Fragment,
					null,
					h(
						'button',
						{
							ref: buttonRef, type: 'button',
							className: classes.button + (className ? ' ' + className : ''),
							disabled: disabled === true,
							'aria-label': ariaLabel,
							'aria-haspopup': 'menu',
							'aria-expanded': open ? 'true' : 'false',
							'aria-controls': open ? menuId : undefined,
							onClick: () => setOpen((value) => !value),
						},
						current !== undefined ? current.label : selected,
						h(ChevronDown)),
					menu !== null && createPortal !== null && typeof document !== 'undefined' && document.body
						? createPortal(menu, document.body)
						: menu);
			};
		}

		const MenuSelect = createMenuSelect({
			button: 'sr-select',
			chevron: 'sr-select-chevron',
			menu: 'sr-select-menu',
			item: 'sr-select-item',
			label: 'sr-select-item-label',
			check: 'sr-select-item-check',
		});

		/** Values the settings page, the card and the AI block render with. */
		const SHARED = {
			MenuSelect,
			card: {
				background: 'var(--dsw-alias-bg-layer-1)', border: '1px solid var(--dsw-alias-border-l1)',
				borderRadius: 10, boxShadow: 'var(--dsw-elevation-panel)', boxSizing: 'border-box',
				color: 'var(--dsw-alias-label-primary)', font: 'var(--dsw-font-sm-14)',
				overflowX: 'hidden', padding: 12, userSelect: 'text',
			},
			muted: { color: 'var(--dsw-alias-label-secondary)', fontSize: 12, lineHeight: '18px' },
			divider: '1px solid var(--dsw-alias-border-l1)',
			body: { lineHeight: '22px', marginTop: 6, whiteSpace: 'pre-wrap' },
		};

		function createUI(api) {
			const { card, muted } = SHARED;
			// Matches the shipped Information button (dsh-client-ui-action-cards'
			// SettingsRow and dsh-client-ui-sidebar-files' SearchNotes): a ghost
			// 20px button with the 11px info glyph, wrapped in a portalled Tooltip
			// bubble that opens after a 300ms hover, on keyboard focus, and pins
			// by click. The host primitives cannot be imported from a standalone
			// bundle, so the same markup, tokens, placement, and dismissal rules
			// are copied here. Registered once per plugin factory, not per render.
			const INFO_HOVER_DELAY_MS = 300;
			const INFO_GAP = 8;
			const INFO_MAX_WIDTH = 300;
			let infoPointerModality = false;
			if (typeof window !== 'undefined') {
				window.addEventListener('pointerdown', () => { infoPointerModality = true; }, true);
				window.addEventListener('keydown', (event) => {
					if (!event.isComposing) infoPointerModality = false;
				}, true);
			}

			/** Copy of the host placeTooltip(): requested side, opposite, then perpendicular sides. */
			function placeInfoTooltip(input) {
				const { anchor, viewportWidth, viewportHeight, side, align, gap } = input;
				let { width, height } = input;
				const margin = 12;
				const maxWidth = Math.max(0, viewportWidth - margin * 2);
				const maxHeight = Math.max(0, viewportHeight - margin * 2);
				width = Math.min(width, maxWidth);
				height = Math.min(height, maxHeight);
				const clampX = (x) => Math.max(margin, Math.min(x, viewportWidth - margin - width));
				const clampY = (y) => Math.max(margin, Math.min(y, viewportHeight - margin - height));
				const horizontal = side === 'right' || side === 'left';
				const opposite = { right: 'left', left: 'right', top: 'bottom', bottom: 'top' }[side];
				const candidates = [side, opposite, ...(horizontal ? ['bottom', 'top'] : ['right', 'left'])];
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
						return { ...position, side: candidate, width, height };
					}
				}
				const position = positions[side];
				return { left: clampX(position.left), top: clampY(position.top), side, width, height };
			}

			/** The host's regular-weight info glyph (info-outline artwork, 1px stroke). */
			function InfoGlyph() {
				return h('svg', {
					width: 11, height: 11, viewBox: '0 0 16 16', fill: 'none', strokeWidth: 1,
					'data-icon': 'dsw-icon-info-outline-regular', 'aria-hidden': 'true',
				},
				h('circle', { cx: 8, cy: 8, r: 6.5, stroke: 'currentColor', vectorEffect: 'non-scaling-stroke' }),
				h('path', { d: 'M8 7V11M8 4.5V5.5', stroke: 'currentColor', vectorEffect: 'non-scaling-stroke' }));
			}

			/** Viewport rectangle of the current selection, or null when it cannot be measured. */
			function selectionRect() {
				try {
					const selection = window.getSelection();
					if (selection === null || selection.rangeCount === 0) return null;
					const box = selection.getRangeAt(0).getBoundingClientRect();
					return { left: box.left, top: box.top, right: box.right, bottom: box.bottom };
				} catch {
					return null;
				}
			}

			/** Force a re-render when the host language changes. */
			function useLocaleTick() {
				const [, bump] = React.useState(0);
				React.useEffect(() => {
					if (typeof api.onLocaleChange !== 'function') return undefined;
					return api.onLocaleChange(() => bump(n => n + 1));
				}, []);
			}

			/**
			 * Two native-looking actions. The component still occupies the 'quote'
			 * key so the built-in quote surface never renders instead of it; the
			 * quote action itself is folded into Comment, which stages the quote
			 * together with the user's comment.
			 */
			function SelectionAction({ readText, dismiss, clearSelection, inputActions, useSession, sessionId, t }) {
				useLocaleTick();
				const enabled = typeof useSession === 'function'
					? useSession(s => !s.removed && (s.subagent === null || s.subagent.address.mode === 'continuable'))
					: true;
				React.useEffect(() => { if (!enabled) dismiss(); }, [enabled, dismiss]);
				if (!enabled) return null;
				const readSelected = () => selectedTextForAction(readText);

				const commentAction = () => {
					const text = readSelected();
					if (typeof text !== 'string' || text.trim() === '') { dismiss(); return; }
					api.openComment({
						key: 'new:' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
						quote: text.trim(), sessionId, inputActions, rect: selectionRect(),
					});
					clearSelection();
					dismiss();
				};
				const translate = () => {
					const selected = readSelected();
					if (typeof selected !== 'string' || selected.trim() === '') return;
					const value = selected.trim();
					const current = api.settings();
					const lookup = current.offlineDict ? api.lookup(value) : null;
					api.openCard(lookup
						? {
							kind: 'word',
							word: lookup.word, lemma: lookup.lemma, entry: lookup.entry, ipa: lookup.ipa,
							context: selectionContext(),
							sessionId,
							rect: selectionRect(),
						}
						: {
							kind: 'sentence',
							payload: { text: value, target: current.targetLanguage, sessionId },
							rect: selectionRect(),
						});
					dismiss();
				};
				// The quote button's behaviour follows the Quote-action setting:
				// the comment flow stages above the input, the native mode matches
				// DSH's own quote. Translation hides entirely when switched off.
				const settings = api.settings();
				const mode = settings.quoteMode === 'native' ? 'native' : 'comment';
				const translateOn = settings.translate !== false;
				const nativeQuote = () => {
					const text = readSelected();
					if (typeof text !== 'string' || text === '') { dismiss(); return; }
					if (typeof inputActions?.insertQuote !== 'function') return;
					if (!inputActions.insertQuote(text)) return;
					clearSelection();
					dismiss();
				};
				return h('div', { style: { display: 'flex', gap: 6, alignItems: 'center' } },
					h('button', {
						type: 'button', className: 'sr-btn sr-floating',
						onPointerDown: event => event.preventDefault(),
						onClick: mode === 'native' ? nativeQuote : commentAction,
					}, mode === 'native'
						? (typeof t === 'function' ? t('quote.add') : api.t('quote.native'))
						: api.t('comment.add')),
					translateOn ? h('button', {
						type: 'button', className: 'sr-btn sr-floating',
						onPointerDown: event => event.preventDefault(), onClick: translate,
					}, api.t('translate.add')) : null);
			}

			/**
			 * Fallback floating bar for selections inside link controls the host
			 * interaction skips (local file link buttons in chat messages). It
			 * reuses SelectionAction, portals to the body so the composer cannot
			 * trap fixed positioning, and yields to native host selections by
			 * matching only excluded link buttons.
			 */
			function LinkSelectionBar(props) {
				const sessionId = props.sessionId;
				const [bar, setBar] = React.useState(null);
				const panel = React.useRef(null);
				const barRef = React.useRef(null);
				const dismissed = React.useRef(null);
				const setCurrent = (value) => {
					barRef.current = value;
					setBar(value);
				};
				const dismiss = () => {
					const current = barRef.current;
					if (current !== null) dismissed.current = current.range.cloneRange();
					setCurrent(null);
				};

				React.useEffect(() => {
					let frame = 0;
					let dragging = false;
					let disposed = false;
					setCurrent(null);
					dismissed.current = null;
					const evaluate = () => {
						if (disposed) return;
						if (dragging) { setCurrent(null); return; }
						if (hostSelectionBarOpen()) { setCurrent(null); return; }
						const hit = linkSelectionFor(sessionId);
						if (hit === null) {
							dismissed.current = null;
							setCurrent(null);
							return;
						}
						if (dismissed.current !== null && sameRange(dismissed.current, hit.range)) {
							setCurrent(null);
							return;
						}
						dismissed.current = null;
						setCurrent(hit);
					};
					const schedule = () => {
						if (frame !== 0 || disposed) return;
						frame = requestAnimationFrame(() => {
							frame = 0;
							evaluate();
						});
					};
					const onPointerDown = (event) => {
						const node = panel.current;
						if (node !== null && node.contains(event.target)) return;
						if (barRef.current !== null) dismissed.current = barRef.current.range.cloneRange();
						setCurrent(null);
						if (event.button === 0) dragging = true;
					};
					const onPointerUp = () => {
						if (!dragging) return;
						dragging = false;
						schedule();
					};
					const onPointerCancel = () => {
						dragging = false;
						setCurrent(null);
					};
					const onSelectionChange = () => {
						if (!dragging) schedule();
					};
					const onKeyDown = (event) => {
						if (event.key !== 'Escape') return;
						if (barRef.current !== null) dismissed.current = barRef.current.range.cloneRange();
						setCurrent(null);
						dragging = false;
					};
					const onViewportChange = () => {
						if (!dragging) schedule();
					};
					const onBlur = () => {
						dragging = false;
						setCurrent(null);
					};
					document.addEventListener('pointerdown', onPointerDown, true);
					document.addEventListener('pointerup', onPointerUp, true);
					document.addEventListener('pointercancel', onPointerCancel, true);
					document.addEventListener('selectionchange', onSelectionChange, true);
					document.addEventListener('keydown', onKeyDown, true);
					window.addEventListener('scroll', onViewportChange, true);
					window.addEventListener('resize', onViewportChange);
					window.addEventListener('blur', onBlur);
					return () => {
						disposed = true;
						if (frame !== 0) cancelAnimationFrame(frame);
						document.removeEventListener('pointerdown', onPointerDown, true);
						document.removeEventListener('pointerup', onPointerUp, true);
						document.removeEventListener('pointercancel', onPointerCancel, true);
						document.removeEventListener('selectionchange', onSelectionChange, true);
						document.removeEventListener('keydown', onKeyDown, true);
						window.removeEventListener('scroll', onViewportChange, true);
						window.removeEventListener('resize', onViewportChange);
						window.removeEventListener('blur', onBlur);
					};
				}, [sessionId]);

				React.useLayoutEffect(() => {
					if (bar === null) return;
					const node = panel.current;
					if (node === null) return;
					const width = node.offsetWidth;
					const height = node.offsetHeight;
					const gap = 8;
					const vw = window.innerWidth;
					const vh = window.innerHeight;
					let left = (bar.rect.left + bar.rect.right) / 2 - width / 2;
					left = Math.max(8, Math.min(left, vw - width - 8));
					let top = bar.rect.top - height - gap;
					if (top < 8) top = bar.rect.bottom + gap;
					top = Math.max(8, Math.min(top, vh - height - 8));
					node.style.left = left + 'px';
					node.style.top = top + 'px';
					node.style.visibility = 'visible';
				}, [bar]);

				const node = bar === null ? null : h('div', {
					ref: panel, className: 'sr-link-bar', role: 'group', 'aria-label': api.t('card.title'),
					'data-selection-tools-link-bar': '',
					style: {
						alignItems: 'center', display: 'flex', gap: 6, position: 'fixed', visibility: 'hidden', zIndex: 9500,
					},
				}, h(SelectionAction, {
					sessionId,
					inputActions: props.inputActions,
					readText: () => (barRef.current === null ? null : barRef.current.text),
					clearSelection: () => {
						try { window.getSelection()?.removeAllRanges(); } catch { /* selection unavailable */ }
					},
					dismiss,
				}));
				if (node === null || typeof document === 'undefined' || document.body === null) return null;
				return createPortal !== null ? createPortal(node, document.body) : node;
			}

			function SettingsSection() {
				const [settings, setSettings] = React.useState(api.settings());
				const [modelGroups, setModelGroups] = React.useState(null);
				useLocaleTick();
				React.useEffect(() => api.subscribe(() => setSettings({ ...api.settings() })), []);
				React.useEffect(() => {
					const abort = new AbortController();
					if (typeof api.net.getModels !== 'function') { setModelGroups([]); return () => abort.abort(); }
					api.net.getModels(abort.signal).then((groups) => {
						if (!abort.signal.aborted) setModelGroups(groups);
					});
					return () => abort.abort();
				}, []);
				const change = (key) => (event) => {
					const value = event.target.type === 'checkbox' ? event.target.checked : event.target.value;
					api.updateSettings({ [key]: value });
				};
				const rows = [
					['settings.accent', 'accent', [['us', api.t('settings.accentUs')], ['uk', api.t('settings.accentUk')]]],
					['settings.engine', 'engine', [
						['auto', api.t('settings.engineAuto')], ['mymemory', api.t('settings.engineMyMemory')],
						['bing', api.t('settings.engineBing')], ['google', api.t('settings.engineGoogle')],
					]],
					['settings.target', 'targetLanguage', TARGETS],
				];
				const rowStyle = { alignItems: 'center', display: 'flex', gap: 8, marginTop: 8 };
				const label = (key) => h('span', { style: { ...muted, flex: '0 0 110px' } }, api.t(key));
				const toggle = (key, field) => h('div', { key: field, style: rowStyle },
					label(key),
					h('input', { type: 'checkbox', checked: settings[field], onChange: change(field) }));

				/**
				 * Information button with the host Tooltip behavior: 300ms hover
				 * delay, immediate keyboard focus, click/tap pins and unpins, Escape,
				 * Tab, and outside pointer presses dismiss. The bubble is fixed and
				 * portalled to <body> so the settings card cannot clip it.
				 */
				function Info({ note }) {
					const reactId = React.useId();
					const tipId = 'sr-info-tip-' + String(reactId).replace(/[^\w-]/g, '');
					const [pinned, setPinned] = React.useState(false);
					const [anchorRect, setAnchorRect] = React.useState(null);
					const buttonRef = React.useRef(null);
					const bubbleRef = React.useRef(null);
					const showTimer = React.useRef(null);
					const triggers = React.useRef({ hover: false, focus: false });

					const cancelShow = React.useCallback(() => {
						if (showTimer.current !== null) {
							clearTimeout(showTimer.current);
							showTimer.current = null;
						}
					}, []);
					const withdraw = React.useCallback(() => {
						setPinned(false);
						setAnchorRect(null);
					}, []);
					const dismiss = React.useCallback(() => {
						cancelShow();
						triggers.current = { hover: false, focus: false };
						withdraw();
					}, [cancelShow, withdraw]);
					const show = () => {
						const button = buttonRef.current;
						if (button === null) return;
						setAnchorRect(button.getBoundingClientRect());
					};
					const showAfterDelay = (delay) => {
						cancelShow();
						if (delay <= 0) {
							show();
							return;
						}
						showTimer.current = setTimeout(() => {
							showTimer.current = null;
							show();
						}, delay);
					};
					const hide = () => {
						cancelShow();
						if (!triggers.current.hover && !triggers.current.focus && !pinned) withdraw();
					};
					const visible = anchorRect !== null;

					// Fit the bubble from its measured border box after it mounts.
					React.useEffect(() => {
						if (anchorRect === null) return undefined;
						const bubble = bubbleRef.current;
						if (bubble === null) return undefined;
						let size = null;
						let anchor = anchorRect;
						const fit = () => {
							if (size === null) return;
							const placement = placeInfoTooltip({
								anchor,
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
						const onResize = () => {
							if (buttonRef.current !== null) anchor = buttonRef.current.getBoundingClientRect();
							fit();
						};
						let observer = null;
						if (typeof ResizeObserver === 'function') {
							observer = new ResizeObserver((entries) => {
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
						return () => {
							if (observer !== null) observer.disconnect();
							window.removeEventListener('resize', onResize);
						};
					}, [anchorRect]);

					React.useEffect(() => {
						if (!visible) return undefined;
						const onKeyDown = (event) => {
							if (event.key !== 'Escape' && event.key !== 'Tab') return;
							if (event.key === 'Escape') {
								event.preventDefault();
								event.stopPropagation();
							}
							dismiss();
						};
						const onPointerDown = (event) => {
							if (!(event.target instanceof Node)) return;
							if (buttonRef.current !== null && buttonRef.current.contains(event.target)) return;
							if (bubbleRef.current !== null && bubbleRef.current.contains(event.target)) return;
							dismiss();
						};
						document.addEventListener('keydown', onKeyDown, true);
						document.addEventListener('pointerdown', onPointerDown);
						return () => {
							document.removeEventListener('keydown', onKeyDown, true);
							document.removeEventListener('pointerdown', onPointerDown);
						};
					}, [visible, dismiss]);

					React.useEffect(() => () => {
						cancelShow();
					}, [cancelShow]);

					const bubble = visible ? h('span', {
						ref: bubbleRef,
						id: tipId,
						role: 'tooltip',
						className: 'sr-tip',
						'data-side': 'bottom',
						'data-portal': '',
						'data-pinned': pinned ? 'true' : undefined,
						style: {
							left: anchorRect.left + 'px',
							top: anchorRect.top + 'px',
							visibility: 'hidden',
							maxWidth: `min(${INFO_MAX_WIDTH}px, calc(100vw - 24px))`,
						},
					}, h('span', { className: 'sr-tipLabel' }, api.t(note))) : null;

					return h(React.Fragment, null,
						h('button', {
							ref: buttonRef, type: 'button', className: 'sr-info',
							'aria-label': api.t(note),
							'aria-describedby': visible ? tipId : undefined,
							onPointerEnter: (event) => {
								if (event.pointerType === 'touch') return;
								if (event.pointerType === 'mouse' && typeof window.matchMedia === 'function'
									&& !window.matchMedia('(any-hover: hover)').matches) return;
								triggers.current.hover = true;
								showAfterDelay(INFO_HOVER_DELAY_MS);
							},
							onPointerLeave: () => {
								triggers.current.hover = false;
								cancelShow();
								if (!pinned) withdraw();
							},
							onPointerDown: (event) => {
								if (event.pointerType === 'touch' && !pinned) dismiss();
							},
							onFocus: () => {
								if (infoPointerModality) return;
								triggers.current.focus = true;
								showAfterDelay(0);
							},
							onBlur: () => {
								triggers.current.focus = false;
								hide();
							},
							onClick: () => {
								triggers.current.focus = false;
								cancelShow();
								if (!pinned) {
									setPinned(true);
									show();
								} else {
									withdraw();
								}
							},
						}, h(InfoGlyph)),
						bubble !== null && createPortal !== null && typeof document !== 'undefined' && document.body
							? createPortal(bubble, document.body)
							: bubble);
				}

				/**
				 * Compact model picker: a button that opens a fixed-position panel
				 * with a search box and provider groups. Native <select> was both
				 * huge and clipped by the card; a fixed panel escapes that clip and
				 * stays readable when a profile registers dozens of models.
				 */
				function ModelPicker({ value, groups, disabled, onChange }) {
					const [open, setOpen] = React.useState(false);
					const [query, setQuery] = React.useState('');
					const [rect, setRect] = React.useState(null);
					const button = React.useRef(null);
					const panel = React.useRef(null);
					const close = () => { setOpen(false); setQuery(''); };
					// Switching the feature off while the list is open must not leave
					// a live picker floating over a disabled row.
					React.useEffect(() => { if (disabled === true) setOpen(false); }, [disabled]);
					const entries = React.useMemo(() => {
						const list = [];
						for (const group of groups ?? []) {
							for (const model of group.models) {
								const id = group.provider + '/' + model.id;
								list.push({ id, provider: group.provider, providerName: group.name, model, label: model.name === model.id ? model.id : model.name });
							}
						}
						if (value !== '' && !list.some((entry) => entry.id === value)) {
							list.push({ id: value, provider: '', providerName: '', model: { id: value, name: value }, label: value });
						}
						return list;
					}, [groups, value]);
					const needle = query.trim().toLowerCase();
					const visible = needle === ''
						? entries
						: entries.filter((entry) => (entry.label + ' ' + entry.id).toLowerCase().includes(needle));
					const toggle = () => {
						if (disabled === true) return;
						if (open) { close(); return; }
						const node = button.current;
						if (node !== null && typeof node.getBoundingClientRect === 'function') {
							const box = node.getBoundingClientRect();
							setRect({ left: box.left, top: box.bottom + 4, width: box.width });
						}
						setOpen(true);
					};
					React.useEffect(() => {
						if (!open) return undefined;
						const onKey = (event) => { if (event.key === 'Escape') close(); };
						const onDown = (event) => {
							const anchor = button.current;
							const pane = panel.current;
							if (anchor !== null && anchor.contains(event.target)) return;
							if (pane !== null && pane.contains(event.target)) return;
							close();
						};
						document.addEventListener('keydown', onKey, true);
						document.addEventListener('pointerdown', onDown, true);
						return () => {
							document.removeEventListener('keydown', onKey, true);
							document.removeEventListener('pointerdown', onDown, true);
						};
					}, [open]);
					const current = entries.find((entry) => entry.id === value);
					const caption = value === ''
						? api.t('settings.aiModelFollow')
						: current === undefined
							? value
							: current.providerName !== ''
								? current.providerName + ' · ' + current.label
								: current.label;
					const pick = (id) => { onChange(id); close(); };
					return h('span', { className: 'sr-picker', style: { flex: 1, minWidth: 0 } },
						h('button', {
							type: 'button', ref: button, className: 'sr-select sr-picker-button',
							disabled: disabled === true, onClick: toggle,
							'aria-haspopup': 'listbox', 'aria-expanded': open ? 'true' : 'false',
							title: value === '' ? '' : value,
						},
						h('span', { className: 'sr-picker-caption' }, caption),
						h('span', { className: 'sr-picker-caret', 'aria-hidden': 'true' }, '▾')),
						open && rect !== null
							? h('div', {
								ref: panel, className: 'sr-picker-panel', role: 'listbox',
								style: { left: rect.left, top: rect.top, width: Math.max(rect.width, 260) },
							},
							h('input', {
								className: 'sr-search', type: 'text', spellCheck: false, autoFocus: true,
								placeholder: api.t('settings.aiModelSearch'), value: query,
								onChange: (event) => setQuery(event.target.value),
							}),
							h('div', { className: 'sr-picker-list' },
								h('button', {
									type: 'button', className: 'sr-picker-item' + (value === '' ? ' is-active' : ''),
									onClick: () => pick(''),
								}, api.t('settings.aiModelFollow')),
								visible.length === 0
									? h('div', { className: 'sr-picker-empty' }, api.t('settings.aiModelEmpty'))
									: visible.map((entry, index) => {
										const previous = visible[index - 1];
										const newGroup = previous === undefined || previous.providerName !== entry.providerName;
										return h(React.Fragment, { key: entry.id },
											newGroup && entry.providerName !== ''
												? h('div', { className: 'sr-picker-group' }, entry.providerName)
												: null,
											h('button', {
												type: 'button', role: 'option',
												className: 'sr-picker-item' + (entry.id === value ? ' is-active' : ''),
												title: entry.id,
												'aria-selected': entry.id === value ? 'true' : 'false',
												onClick: () => pick(entry.id),
											}, entry.label));
									})))
						: null);
				}
				const dimmed = settings.translate === false;
				return h('div', { className: 'sr-settings', style: { ...card, height: 'auto', userSelect: 'auto' } },
					h('div', { style: { fontSize: 14, fontWeight: 600, marginBottom: 10 } }, api.t('settings.title')),
					h('div', { key: 'quoteMode', style: rowStyle },
						label('settings.quoteMode'),
						h(MenuSelect, {
							value: settings.quoteMode ?? 'comment',
							options: [['comment', api.t('settings.quoteModeComment')], ['native', api.t('settings.quoteModeNative')]]
								.map(([value, text]) => ({ value, label: text })),
							ariaLabel: api.t('settings.quoteMode'),
							onChange: (value) => api.updateSettings({ quoteMode: value }),
						}),
						h(Info, { note: 'settings.quoteModeNote' })),
					h('div', { key: 'translateEnabled', style: rowStyle },
						label('settings.translateEnabled'),
						h('input', { type: 'checkbox', checked: settings.translate !== false, onChange: change('translate') }),
						h(Info, { note: 'settings.translateNote' })),
					h('div', { style: { opacity: dimmed ? 0.45 : 1 } },
						h('div', { style: { ...muted, fontSize: 11, fontWeight: 600, margin: '10px 0 2px' } }, api.t('settings.groupTranslate')),
						rows.map(([labelKey, field, options]) => h('div', { key: field, style: rowStyle },
							label(labelKey),
							h(MenuSelect, {
								value: settings[field],
								options: options.map(([value, text]) => ({ value, label: text })),
								ariaLabel: api.t(labelKey),
								onChange: (value) => api.updateSettings({ [field]: value }),
							}))),
						toggle('settings.dict', 'offlineDict'),
						h('div', { key: 'aiTranslate', style: rowStyle },
							label('settings.ai'),
							h('input', { type: 'checkbox', checked: settings.aiTranslate, onChange: change('aiTranslate') }),
							h(Info, { note: 'settings.aiNote' })),
						// Configuring a model for a feature that is switched off is a
						// contradiction, so the whole row follows the switch.
						h('div', {
							key: 'aiModel',
							style: { ...rowStyle, opacity: settings.aiTranslate ? 1 : 0.45 },
						},
							label('settings.aiModel'),
							h(ModelPicker, {
								value: settings.aiModel ?? '',
								groups: modelGroups,
								disabled: settings.aiTranslate !== true,
								onChange: (value) => api.updateSettings({ aiModel: value }),
							}),
							h(Info, { note: 'settings.aiModelNote' }))));
			}

			return { SelectionAction, LinkSelectionBar, SettingsSection };
		}

		return { createUI, SHARED, TARGETS, linkSelectionFor, selectionContext, selectedTextForAction };
	},
});
