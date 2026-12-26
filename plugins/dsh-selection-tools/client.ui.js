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

		/** Values the settings page, the card and the AI block render with. */
		const SHARED = {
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
				/** Grace period so a pointer crossing the gap between marker and bubble does not close it. */
				const INFO_CLOSE_DELAY_MS = 160;

				/**
				 * The repository's shared ⓘ control (see AGENTS.md): hover or focus opens
				 * a fixed-position bubble, a click pins it, Escape / outside press /
				 * scroll / resize close it. Fixed positioning keeps the settings card from
				 * clipping the copy.
				 */
				function Info({ note, id }) {
					const [open, setOpen] = React.useState(false);
					const [pinned, setPinned] = React.useState(false);
					const [placement, setPlacement] = React.useState(null);
					const buttonRef = React.useRef(null);
					const tipRef = React.useRef(null);
					const closeTimer = React.useRef(0);

					const cancelClose = () => {
						if (closeTimer.current === 0) return;
						clearTimeout(closeTimer.current);
						closeTimer.current = 0;
					};

					const measure = () => {
						const button = buttonRef.current;
						if (button === null || typeof window === 'undefined') return;
						const box = button.getBoundingClientRect();
						const width = Math.min(320, Math.max(200, window.innerWidth - 16));
						const left = Math.max(8, Math.min(box.right - width, window.innerWidth - width - 8));
						if (box.top > 200) setPlacement({ left, width, bottom: window.innerHeight - box.top + 8 });
						else setPlacement({ left, width, top: box.bottom + 8 });
					};

					const showTip = () => {
						cancelClose();
						measure();
						setOpen(true);
					};

					const scheduleClose = () => {
						if (pinned) return;
						cancelClose();
						closeTimer.current = setTimeout(() => {
							closeTimer.current = 0;
							setOpen(false);
						}, INFO_CLOSE_DELAY_MS);
					};

					const closeTip = () => {
						setPinned(false);
						setOpen(false);
					};

					React.useEffect(() => {
						if (!open) return undefined;
						const onKeyDown = (event) => {
							if (event.key !== 'Escape') return;
							event.preventDefault();
							event.stopPropagation();
							closeTip();
						};
						const onPointerDown = (event) => {
							const target = event.target;
							if (buttonRef.current !== null && buttonRef.current.contains(target)) return;
							if (tipRef.current !== null && tipRef.current.contains(target)) return;
							closeTip();
						};
						const onViewportChange = () => { closeTip(); };
						document.addEventListener('keydown', onKeyDown, true);
						document.addEventListener('pointerdown', onPointerDown, true);
						window.addEventListener('scroll', onViewportChange, true);
						window.addEventListener('resize', onViewportChange);
						return () => {
							document.removeEventListener('keydown', onKeyDown, true);
							document.removeEventListener('pointerdown', onPointerDown, true);
							window.removeEventListener('scroll', onViewportChange, true);
							window.removeEventListener('resize', onViewportChange);
						};
					}, [open]);

					React.useEffect(() => () => {
						if (closeTimer.current !== 0) clearTimeout(closeTimer.current);
					}, []);

					return h(React.Fragment, null,
						h('button', {
							ref: buttonRef, type: 'button', className: 'sr-info',
							'aria-label': api.t(note),
							'aria-expanded': open ? 'true' : 'false',
							'aria-describedby': open ? id : undefined,
							onPointerEnter: showTip,
							onPointerLeave: scheduleClose,
							onFocus: showTip,
							onBlur: scheduleClose,
							onClick: (event) => {
								event.preventDefault();
								if (open && pinned) { closeTip(); return; }
								setPinned(true);
								showTip();
							},
						}, 'i'),
						open && placement !== null
							? h('div', {
								ref: tipRef, id, role: 'tooltip', className: 'sr-tip',
								style: {
									left: placement.left + 'px',
									width: placement.width + 'px',
									...(placement.top === undefined ? { bottom: placement.bottom + 'px' } : { top: placement.top + 'px' }),
								},
								onPointerEnter: showTip,
								onPointerLeave: scheduleClose,
							}, h('p', { style: { margin: 0 } }, api.t(note)))
							: null);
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
						h('select', { className: 'sr-select', value: settings.quoteMode ?? 'comment', onChange: change('quoteMode') },
							[['comment', api.t('settings.quoteModeComment')], ['native', api.t('settings.quoteModeNative')]]
								.map(([value, text]) => h('option', { key: value, value }, text))),
						h(Info, { note: 'settings.quoteModeNote', id: 'sr-quote-mode-tip' })),
					h('div', { key: 'translateEnabled', style: rowStyle },
						label('settings.translateEnabled'),
						h('input', { type: 'checkbox', checked: settings.translate !== false, onChange: change('translate') }),
						h(Info, { note: 'settings.translateNote', id: 'sr-translate-tip' })),
					h('div', { style: { opacity: dimmed ? 0.45 : 1 } },
						h('div', { style: { ...muted, fontSize: 11, fontWeight: 600, margin: '10px 0 2px' } }, api.t('settings.groupTranslate')),
						rows.map(([labelKey, field, options]) => h('div', { key: field, style: rowStyle },
							label(labelKey),
							h('select', { className: 'sr-select', value: settings[field], onChange: change(field) },
								options.map(([value, text]) => h('option', { key: value, value }, text))))),
						toggle('settings.dict', 'offlineDict'),
						h('div', { key: 'aiTranslate', style: rowStyle },
							label('settings.ai'),
							h('input', { type: 'checkbox', checked: settings.aiTranslate, onChange: change('aiTranslate') }),
							h(Info, { note: 'settings.aiNote', id: 'sr-ai-note-tip' })),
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
							h(Info, { note: 'settings.aiModelNote', id: 'sr-ai-model-tip' }))));
			}

			return { SelectionAction, LinkSelectionBar, SettingsSection };
		}

		return { createUI, SHARED, TARGETS, linkSelectionFor, selectionContext, selectedTextForAction };
	},
});
