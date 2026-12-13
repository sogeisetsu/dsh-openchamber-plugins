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

				const commentAction = () => {
					const text = readText();
					if (typeof text !== 'string' || text.trim() === '') { dismiss(); return; }
					let rect = null;
					try {
						const selection = window.getSelection();
						if (selection !== null && selection.rangeCount > 0) {
							const box = selection.getRangeAt(0).getBoundingClientRect();
							rect = { left: box.left, top: box.top, right: box.right, bottom: box.bottom };
						}
					} catch { /* placement falls back to centre */ }
					api.openComment({
						key: 'new:' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
						quote: text.trim(), sessionId, inputActions, rect,
					});
					clearSelection();
					dismiss();
				};
				const translate = () => {
					const selected = readText();
					if (typeof selected !== 'string' || selected.trim() === '') return;
					const value = selected.trim();
					let rect = null;
					try {
						const selection = window.getSelection();
						if (selection !== null && selection.rangeCount > 0) {
							const box = selection.getRangeAt(0).getBoundingClientRect();
							rect = { left: box.left, top: box.top, right: box.right, bottom: box.bottom };
						}
					} catch { /* placement falls back to centre */ }
					const lookup = api.settings().offlineDict ? api.lookup(value) : null;
					api.openCard(lookup
						? {
							kind: 'word',
							word: lookup.word, lemma: lookup.lemma, entry: lookup.entry, ipa: lookup.ipa,
							context: selectionContext(),
							sessionId,
							rect,
						}
						: {
							kind: 'sentence',
							payload: { text: value, target: api.settings().targetLanguage, sessionId },
							rect,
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
					const text = readText();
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
						['auto', api.t('settings.engineAuto')], ['bing', api.t('settings.engineBing')], ['google', api.t('settings.engineGoogle')],
					]],
					['settings.target', 'targetLanguage', TARGETS],
				];
				const rowStyle = { alignItems: 'center', display: 'flex', gap: 8, marginTop: 8 };
				const label = (key) => h('span', { style: { ...muted, flex: '0 0 110px' } }, api.t(key));
				const toggle = (key, field) => h('div', { key: field, style: rowStyle },
					label(key),
					h('input', { type: 'checkbox', checked: settings[field], onChange: change(field) }));
				/** DSH's own help marker is a text glyph in a 16px ring; match it instead of drawing an icon. */
				function InfoGlyph() {
					return 'i';
				}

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
						}, h(InfoGlyph)),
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
					const caption = value === '' ? api.t('settings.aiModelFollow') : (current?.label ?? value);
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

			return { SelectionAction, SettingsSection };
		}

		return { createUI, SHARED, TARGETS };
	},
});
