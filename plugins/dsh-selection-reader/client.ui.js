/**
 * Selection-bar and settings components for dsh-selection-reader.
 *
 * The result card is a separate chunk (client.card.js): the bar is a tiny
 * surface the host dismisses often, while the card lives in shell.overlay and
 * owns a long-lived translation. Both receive the same `api` face and the same
 * card store, and this module publishes the style values they share.
 */
window.__ModuleLoader__.load({
	id: 'dsh-selection-reader',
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

			/** Two native-looking actions; the Quote action keeps the host behaviour. */
			function SelectionAction({ readText, dismiss, clearSelection, inputActions, useSession, sessionId, t }) {
				useLocaleTick();
				const enabled = typeof useSession === 'function'
					? useSession(s => !s.removed && (s.subagent === null || s.subagent.address.mode === 'continuable'))
					: true;
				React.useEffect(() => { if (!enabled) dismiss(); }, [enabled, dismiss]);
				if (!enabled) return null;

				const quote = () => {
					const text = readText();
					if (typeof text !== 'string' || text === '') { dismiss(); return; }
					if (typeof inputActions?.insertQuote !== 'function') return;
					if (!inputActions.insertQuote(text)) return;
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
				return h('div', { style: { display: 'flex', gap: 6, alignItems: 'center' } },
					h('button', {
						type: 'button', className: 'sr-btn sr-floating',
						onPointerDown: event => event.preventDefault(), onClick: quote,
					}, typeof t === 'function' ? t('quote.add') : 'Quote text'),
					h('button', {
						type: 'button', className: 'sr-btn sr-floating',
						onPointerDown: event => event.preventDefault(), onClick: translate,
					}, api.t('translate.add')));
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
				function Info({ note, id }) {
					// Floating ⓘ bubble, not a native title: hover/focus previews it,
					// click pins it for touch. No `title` so tooltips never double.
					// The bubble opens upward and picks the side with room, because a
					// centred bubble near the right edge is clipped by the card.
					const [hover, setHover] = React.useState(false);
					const [pinned, setPinned] = React.useState(false);
					const [side, setSide] = React.useState('left');
					const wrap = React.useRef(null);
					const visible = hover || pinned;
					const tipId = id;
					const show = () => {
						const node = wrap.current;
						if (node !== null && typeof node.getBoundingClientRect === 'function') {
							const rect = node.getBoundingClientRect();
							const room = window.innerWidth - rect.right;
							setSide(room < 260 ? 'right' : 'left');
						}
						setHover(true);
					};
					React.useEffect(() => {
						if (!visible) return undefined;
						const onKey = (event) => {
							if (event.key === 'Escape') { setHover(false); setPinned(false); }
						};
						const onDown = (event) => {
							const node = wrap.current;
							if (node !== null && node.contains(event.target)) return;
							setHover(false); setPinned(false);
						};
						document.addEventListener('keydown', onKey, true);
						document.addEventListener('pointerdown', onDown, true);
						return () => {
							document.removeEventListener('keydown', onKey, true);
							document.removeEventListener('pointerdown', onDown, true);
						};
					}, [visible]);
					return h('span', { className: 'sr-info-wrap', ref: wrap },
						h('button', {
							type: 'button', className: 'sr-btn sr-info',
							'aria-label': api.t(note),
							'aria-expanded': visible ? 'true' : 'false',
							'aria-describedby': visible ? tipId : undefined,
							onMouseEnter: show,
							onMouseLeave: () => setHover(false),
							onFocus: show,
							onBlur: () => setHover(false),
							onClick: () => { setPinned(p => !p); show(); },
						}, 'i'),
						visible
							? h('div', { className: 'sr-tip sr-tip-' + side, role: 'tooltip', id: tipId }, api.t(note))
							: null);
				}
				return h('div', { style: { ...card, height: 'auto', userSelect: 'auto' } },
					h('div', { style: { fontSize: 14, fontWeight: 600, marginBottom: 10 } }, api.t('settings.title')),
					rows.map(([labelKey, field, options]) => h('div', { key: field, style: rowStyle },
						label(labelKey),
						h('select', { className: 'sr-select', value: settings[field], onChange: change(field) },
							options.map(([value, text]) => h('option', { key: value, value }, text))))),
					toggle('settings.dict', 'offlineDict'),
					h('div', { key: 'aiTranslate', style: rowStyle },
						label('settings.ai'),
						h('input', { type: 'checkbox', checked: settings.aiTranslate, onChange: change('aiTranslate') }),
						h(Info, { note: 'settings.aiNote', id: 'sr-ai-note-tip' })),
					h('div', { key: 'aiModel', style: rowStyle },
						label('settings.aiModel'),
						h('select', {
							className: 'sr-select', style: { flex: 1, minWidth: 0 },
							value: settings.aiModel ?? '',
							onChange: change('aiModel'),
							'aria-label': api.t('settings.aiModel'),
						},
						h('option', { value: '' }, api.t('settings.aiModelFollow')),
						modelGroups === null
							? null
							: modelGroups.map((group) => h('optgroup', { key: group.provider, label: group.name },
								group.models.map((model) => h('option', {
									key: group.provider + '/' + model.id, value: group.provider + '/' + model.id,
								}, model.name === model.id ? model.id : model.name + ' — ' + model.id)))),
						// Keep a previously saved route selectable even when discovery
						// no longer lists it, so saving never silently rewrites the value.
						settings.aiModel !== '' && modelGroups !== null
							&& !modelGroups.some((group) => group.models.some((model) => group.provider + '/' + model.id === settings.aiModel))
							? h('option', { value: settings.aiModel }, settings.aiModel)
							: null),
						h(Info, { note: 'settings.aiModelNote', id: 'sr-ai-model-tip' })));
			}

			return { SelectionAction, SettingsSection };
		}

		return { createUI, SHARED, TARGETS };
	},
});
