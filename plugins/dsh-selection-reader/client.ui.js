/**
 * React components for dsh-selection-reader.
 *
 * The selection bar only shows two actions; the result card lives in
 * shell.overlay so the host's selection gesture never dismisses it. All
 * colours, fonts and elevation come from --dsw-alias-* theme tokens.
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

		// Exact native floating-action style from message-quotes.
		const floatingAction = {
			background: 'var(--dsw-alias-button-floating-fill)',
			border: 'none',
			borderRadius: 999,
			boxShadow: 'var(--dsw-elevation-panel)',
			color: 'var(--dsw-alias-label-primary)',
			cursor: 'pointer',
			font: 'var(--dsw-font-xs-13)',
			padding: '5px 10px',
		};
		const card = {
			background: 'var(--dsw-alias-bg-overlay)',
			border: '1px solid var(--dsw-alias-border-l1)',
			borderRadius: 10,
			boxShadow: 'var(--dsw-elevation-panel)',
			color: 'var(--dsw-alias-label-primary)',
			font: 'var(--dsw-font-sm-14)',
			maxWidth: 420,
			maxHeight: 380,
			overflow: 'auto',
			padding: 14,
			userSelect: 'text',
		};
		const button = {
			background: 'var(--dsw-alias-button-floating-fill)',
			border: '1px solid var(--dsw-alias-border-l1)',
			borderRadius: 8,
			color: 'var(--dsw-alias-label-primary)',
			cursor: 'pointer',
			font: 'var(--dsw-font-xs-13)',
			padding: '5px 12px',
		};
		const muted = { color: 'var(--dsw-alias-label-secondary)', fontSize: 11 };
		const row = { alignItems: 'center', display: 'flex', gap: 8, marginTop: 10 };
		const select = {
			background: 'var(--dsw-alias-bg-layer-1)',
			border: '1px solid var(--dsw-alias-border-l1)',
			borderRadius: 8,
			color: 'var(--dsw-alias-label-primary)',
			font: 'var(--dsw-font-xs-13)',
			padding: '4px 8px',
		};
		const ipaBox = {
			background: 'var(--dsw-alias-bg-layer-2)',
			borderRadius: 8,
			marginTop: 10,
			padding: '10px 12px',
		};

		function createUI(api) {
			const cardState = { value: null, listeners: new Set() };
			const cardStore = {
				get: () => cardState.value,
				subscribe(listener) {
					cardState.listeners.add(listener);
					return () => cardState.listeners.delete(listener);
				},
				open(value, rect) {
					cardState.value = { ...value, rect };
					for (const listener of cardState.listeners) listener();
				},
				close() {
					cardState.value = null;
					for (const listener of cardState.listeners) listener();
				},
			};

			function useCard() {
				const [value, setValue] = React.useState(cardStore.get());
				React.useEffect(() => cardStore.subscribe(() => setValue(cardStore.get())), []);
				return value;
			}

			function RouteBadge({ route }) {
				if (typeof route !== 'string' || route === '') return null;
				const fallback = route.startsWith('fallback:');
				return h('span', { style: { ...muted, color: fallback ? 'var(--dsw-alias-state-warn-primary)' : 'var(--dsw-alias-label-secondary)' } },
					fallback ? api.t('card.routeFallback') + ' · ' + route.slice(9) : api.t('card.routeHost'));
			}

			function WordCard({ data }) {
				const [accent, setAccent] = React.useState(api.settings().accent);
				const [voice, setVoice] = React.useState('');
				React.useEffect(() => api.subscribe(() => setAccent(api.settings().accent)), []);
				const ipa = data.ipa ?? {};
				const play = async () => {
					setVoice(api.t('card.playing'));
					const route = await api.net.speak(data.word, accent);
					setVoice(route === 'system' ? api.t('card.voiceSystem') : route === 'youdao' ? api.t('card.voiceYoudao') : api.t('card.voiceNone'));
				};
				return h('div', null,
					h('div', { style: { display: 'flex', alignItems: 'baseline', gap: 8 } },
						h('strong', { style: { fontSize: 16 } }, data.word),
						data.lemma && data.lemma !== data.word
							? h('span', { style: muted }, api.t('word.lemma') + ': ' + data.lemma)
							: null),
					h('div', { style: ipaBox },
						h('div', { style: row },
							h('span', { style: { ...muted, minWidth: 22 } }, api.t('word.us')),
							h('span', { style: accent === 'us' ? { fontWeight: 700 } : undefined }, ipa.us ? '/' + ipa.us + '/' : '—'),
							h('span', { style: { ...muted, minWidth: 22, marginLeft: 10 } }, api.t('word.uk')),
							h('span', { style: accent === 'uk' ? { fontWeight: 700 } : undefined }, ipa.uk ? '/' + ipa.uk + '/' : '—'),
							h('button', {
								type: 'button', style: { ...button, marginLeft: 'auto', padding: '3px 9px' },
								onClick: play, title: api.t('word.play'), 'aria-label': api.t('word.play'),
							}, '🔊')),
						voice ? h('div', { style: { ...muted, marginTop: 6 } }, voice) : null),
					(data.entry?.pos ?? []).map((line, index) =>
						h('div', { key: index, style: { marginTop: 8 } },
							h('span', { style: { ...muted, marginRight: 8 } }, line[0]), line[1])),
					!data.fromDict ? h('div', { style: { ...muted, marginTop: 8 } }, api.t('word.noDict')) : null,
					h('div', { style: row },
						h('button', {
							type: 'button', style: button,
							onClick: () => cardStore.open({ kind: 'sentence', text: data.word }, data.rect),
						}, api.t('card.toSentence'))));
			}

			function SentenceCard({ initialText, initialTarget }) {
				const [target, setTarget] = React.useState(initialTarget);
				const [parts, setParts] = React.useState([]);
				const [results, setResults] = React.useState([]);
				const [status, setStatus] = React.useState('');
				const [error, setError] = React.useState(null);
				const [copied, setCopied] = React.useState(false);
				const controller = React.useRef(null);

				const run = React.useCallback(async (text, language, fromIndex = 0) => {
					controller.current?.abort();
					const abort = new AbortController();
					controller.current = abort;
					setError(null);
					try {
						const limits = await api.net.getLimits(abort.signal);
						const segments = api.net.splitText(text, limits.maxTextChars);
						setParts(segments);
						setStatus(api.t('card.progress').replace('{i}', String(fromIndex + 1)).replace('{n}', String(segments.length)));
						const done = fromIndex === 0 ? [] : results.slice(0, fromIndex);
						if (fromIndex === 0) setResults([]);
						for (let index = fromIndex; index < segments.length; index++) {
							if (abort.signal.aborted) return;
							setStatus(api.t('card.progress').replace('{i}', String(index + 1)).replace('{n}', String(segments.length)));
							const engine = api.settings().engine;
							try {
								const value = await api.net.translateFragment({
									text: segments[index], targetLanguage: language, sourceLanguage: 'auto',
									provider: engine === 'auto' ? undefined : engine,
								}, abort.signal);
								done.push({ ...value, index });
							} catch (failure) {
								setResults(done.slice());
								setError({ index, code: failure.code ?? 'TRANSLATION_FAILED', message: failure.message });
								return;
							}
							setResults(done.slice());
						}
						setStatus('');
					} catch (failure) {
						if (!abort.signal.aborted) setError({ index: 0, code: 'LIMITS_FAILED', message: failure.message });
					}
				}, [results]);

				React.useEffect(() => {
					run(initialText, initialTarget, 0);
					return () => controller.current?.abort();
				}, []);

				const changed = (event) => {
					const next = event.target.value;
					setTarget(next);
					setCopied(false);
					run(initialText, next, 0);
				};
				const copy = async () => {
					const merged = results.slice().sort((a, b) => a.index - b.index).map((item) => item.text).join('\n');
					try {
						await navigator.clipboard.writeText(merged);
						setCopied(true);
					} catch {
						setCopied(false);
					}
				};
				const ordered = results.slice().sort((a, b) => a.index - b.index);
				return h('div', null,
					h('div', { style: { ...muted, marginBottom: 8, maxWidth: 390, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } },
						initialText.length > 140 ? initialText.slice(0, 140) + '…' : initialText),
					h('div', { style: row },
						h('span', { style: muted }, api.t('card.target')),
						h('select', { value: target, onChange: changed, style: select },
							TARGETS.map(([value, label]) => h('option', { key: value, value }, label))),
						h('span', { style: muted }, status),
						ordered.length > 0 ? h('button', { type: 'button', style: button, onClick: copy }, copied ? api.t('card.copied') : api.t('card.copy')) : null),
					h('div', { style: { marginTop: 10, whiteSpace: 'pre-wrap' } },
						ordered.map((item) => h('div', { key: item.index, style: { marginBottom: 8 } },
							item.text, h('span', { style: { ...muted, marginLeft: 8 } },
								item.route.startsWith('fallback:') ? api.t('card.routeFallback') : api.t('card.routeHost'))))),
					error ? h('div', { style: { ...muted, color: 'var(--dsw-alias-state-error-primary)', marginTop: 8 } },
						api.t('card.error') + ': ' + error.code + ' — ' + error.message,
						h('button', { type: 'button', style: { ...button, marginLeft: 8 },
							onClick: () => run(parts.join('\n'), target, error.index) }, api.t('card.retry'))) : null,
					ordered.length > 0 && error === null ? h('div', { style: row },
						h('button', { type: 'button', style: button, onClick: () => run(initialText, target, 0) }, api.t('card.retranslate'))) : null);
			}

			/** Two native-looking actions in the selection bar; own Quote text untouched. */
			function SelectionAction({ readText, dismiss, clearSelection, inputActions, useSession, t }) {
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
					const data = lookup
						? { kind: 'word', word: lookup.word, lemma: lookup.lemma, entry: lookup.entry, ipa: lookup.ipa, fromDict: true, rect }
						: { kind: 'sentence', text: value, target: api.settings().targetLanguage, rect };
					cardStore.open(data, rect);
					dismiss();
				};
				return h('div', { style: { display: 'flex', gap: 6, alignItems: 'center' } },
					h('button', {
						type: 'button', style: floatingAction,
						onPointerDown: event => event.preventDefault(), onClick: quote,
					}, typeof t === 'function' ? t('quote.add') : 'Quote text'),
					h('button', {
						type: 'button', style: floatingAction,
						onPointerDown: event => event.preventDefault(), onClick: translate,
					}, api.t('translate.add')));
			}

			/** Result card in shell.overlay: outside the selection surface, so it stays put. */
			function ResultOverlay() {
				const value = useCard();
				const ref = React.useRef(null);
				React.useEffect(() => {
					if (value === null) return undefined;
					const onKey = (event) => { if (event.key === 'Escape') cardStore.close(); };
					const onDown = (event) => {
						const node = ref.current;
						if (node !== null && node.contains(event.target)) return;
						cardStore.close();
					};
					document.addEventListener('keydown', onKey, true);
					document.addEventListener('pointerdown', onDown, true);
					return () => {
						document.removeEventListener('keydown', onKey, true);
						document.removeEventListener('pointerdown', onDown, true);
					};
				}, [value]);
				if (value === null) return null;
				const anchor = value.rect ?? { left: window.innerWidth / 2 - 210, right: window.innerWidth / 2 + 210, top: 120, bottom: 120 };
				const width = 424;
				const vw = window.innerWidth;
				const vh = window.innerHeight;
				const left = Math.max(8, Math.min((anchor.left + anchor.right - width) / 2, vw - width - 8));
				const below = anchor.bottom + 10;
				const top = below + 380 <= vh ? below : Math.max(8, anchor.top - 390);
				return h('div', { ref, style: { left, pointerEvents: 'auto', position: 'fixed', top, zIndex: 2000 } },
					h('div', { style: card },
						value.kind === 'word'
							? h(WordCard, { data: value })
							: h(SentenceCard, { initialText: value.text, initialTarget: value.target ?? api.settings().targetLanguage })));
			}

			function SettingsSection() {
				const [settings, setSettings] = React.useState(api.settings());
				React.useEffect(() => api.subscribe(() => setSettings({ ...api.settings() })), []);
				const change = (key) => (event) => {
					const value = event.target.type === 'checkbox' ? event.target.checked : event.target.value;
					api.updateSettings({ [key]: value });
				};
				return h('div', { style: { ...card, maxWidth: 520, maxHeight: 'none' } },
					h('div', { style: { fontSize: 15, fontWeight: 600, marginBottom: 10 } }, api.t('settings.title')),
					h('div', { style: row }, h('span', { style: { minWidth: 110 } }, api.t('settings.accent')),
						h('select', { style: select, value: settings.accent, onChange: change('accent') },
							h('option', { value: 'us' }, api.t('settings.accentUs')),
							h('option', { value: 'uk' }, api.t('settings.accentUk')))),
					h('div', { style: row }, h('span', { style: { minWidth: 110 } }, api.t('settings.engine')),
						h('select', { style: select, value: settings.engine, onChange: change('engine') },
							h('option', { value: 'auto' }, api.t('settings.engineAuto')),
							h('option', { value: 'bing' }, api.t('settings.engineBing')),
							h('option', { value: 'google' }, api.t('settings.engineGoogle')))),
					h('div', { style: row }, h('span', { style: { minWidth: 110 } }, api.t('settings.target')),
						h('select', { style: select, value: settings.targetLanguage, onChange: change('targetLanguage') },
							TARGETS.map(([value, label]) => h('option', { key: value, value }, label)))),
					h('div', { style: row }, h('span', { style: { minWidth: 110 } }, api.t('settings.dict')),
						h('input', { type: 'checkbox', checked: settings.offlineDict, onChange: change('offlineDict') })),
					h('div', { style: { ...muted, marginTop: 10 } }, api.t('settings.note')));
			}

			return { SelectionAction, ResultOverlay, SettingsSection };
		}
		return { createUI };
	},
});
