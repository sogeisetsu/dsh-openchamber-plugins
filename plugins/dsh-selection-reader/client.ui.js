/**
 * React components for dsh-selection-reader.
 *
 * The selection bar only shows two actions; the result card lives in
 * shell.overlay so the host's selection gesture never dismisses it. Layout is
 * inline style on --dsw-alias-* tokens; interactive states live in the
 * package stylesheet injected by client.js (.sr-* classes).
 */
window.__ModuleLoader__.load({
	id: 'dsh-selection-reader',
	chunk: 'client.ui.js',
	factory(require) {
		const React = require('react');
		const h = React.createElement;

		/** Shared with the overlay placement math so width and clamp agree. */
		const CARD_WIDTH = 420;
		const CARD_MAX_HEIGHT = 340;

		const TARGETS = [
			['zh', '中文'], ['en', 'English'], ['ja', '日本語'], ['ko', '한국어'],
			['fr', 'Français'], ['de', 'Deutsch'], ['es', 'Español'],
		];

		const card = {
			background: 'var(--dsw-alias-bg-overlay)', border: '1px solid var(--dsw-alias-border-l1)',
			borderRadius: 10, boxShadow: 'var(--dsw-elevation-panel)', boxSizing: 'border-box',
			color: 'var(--dsw-alias-label-primary)', font: 'var(--dsw-font-sm-14)',
			maxHeight: CARD_MAX_HEIGHT, overflowX: 'hidden', overflowY: 'auto',
			padding: 12, scrollbarGutter: 'stable', userSelect: 'text', width: CARD_WIDTH,
		};
		const muted = { color: 'var(--dsw-alias-label-secondary)', fontSize: 12, lineHeight: '18px' };
		const divider = '1px solid var(--dsw-alias-border-l1)';
		const section = { borderTop: divider, marginTop: 10, paddingTop: 10 };
		const footer = {
			alignItems: 'center', borderTop: divider, display: 'flex',
			gap: 8, marginTop: 10, paddingTop: 8, userSelect: 'none',
		};
		const body = { lineHeight: '22px', marginTop: 6, whiteSpace: 'pre-wrap' };
		const chipLine = { display: 'flex', flexWrap: 'wrap', gap: 14, padding: '8px 0' };
		const lemmaLine = { alignItems: 'baseline', display: 'flex', gap: 8 };
		const meaningRow = { display: 'flex', gap: 8, lineHeight: '22px', marginTop: 6 };
		const meaningPos = { ...muted, flex: '0 0 26px' };

		function createUI(api) {
			const cardState = { value: null, listeners: new Set() };
			const cardStore = {
				get: () => cardState.value,
				subscribe(listener) {
					cardState.listeners.add(listener);
					return () => cardState.listeners.delete(listener);
				},
				open(value) {
					cardState.value = value;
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

			/** Force a re-render when the host language changes. */
			function useLocaleTick() {
				const [, bump] = React.useState(0);
				React.useEffect(() => {
					if (typeof api.onLocaleChange !== 'function') return undefined;
					return api.onLocaleChange(() => bump(n => n + 1));
				}, []);
			}

			/** Engine name of one route value: 'fallback:bing' → Bing. */
			function routeLabel(route) {
				if (typeof route !== 'string' || !route.startsWith('fallback:')) return null;
				const provider = route.slice('fallback:'.length);
				if (provider === 'bing') return api.t('card.viaBing');
				if (provider === 'google') return api.t('card.viaGoogle');
				return null;
			}

			function WordCard({ data }) {
				const [accent, setAccent] = React.useState(api.settings().accent);
				const [voice, setVoice] = React.useState('');
				const timer = React.useRef(null);
				React.useEffect(() => api.subscribe(() => setAccent(api.settings().accent)), []);
				React.useEffect(() => () => clearTimeout(timer.current), []);
				const ipa = data.ipa ?? {};

				const play = async (which) => {
					clearTimeout(timer.current);
					setVoice(api.t('card.playing'));
					const route = await api.net.speak(data.word, which ?? accent);
					const label = route === 'system' ? api.t('card.voiceSystem')
						: route === 'youdao' ? api.t('card.voiceYoudao') : api.t('card.voiceNone');
					setVoice(label);
					timer.current = setTimeout(() => setVoice(''), 1600);
				};

				/** One accent chip: click pronounces in that accent. */
				const chip = (key, label) => {
					const value = key === 'us' ? ipa.us : ipa.uk;
					const active = accent === key;
					return h('button', {
						type: 'button',
						className: 'sr-btn sr-chip' + (active ? ' sr-chip-on' : ''),
						onClick: () => play(key),
						title: api.t('word.play'),
					},
					h('span', { style: { ...muted, marginRight: 6 } }, label),
					h('span', null, value ? '/' + value + '/' : '—'));
				};

				return h('div', null,
					h('div', { style: { ...lemmaLine, paddingRight: 26 } },
						h('strong', { style: { fontSize: 20, fontWeight: 600, lineHeight: '28px' } }, data.word),
						data.lemma && data.lemma !== data.word
							? h('span', { style: muted }, api.t('word.lemma') + ' ' + data.lemma)
							: null),
					h('div', {
						style: {
							...chipLine,
							borderBottom: divider,
							borderTop: divider,
							marginTop: 8,
						},
					},
					chip('us', api.t('word.us')),
					chip('uk', api.t('word.uk')),
					h('button', {
						type: 'button',
						className: 'sr-btn sr-icon-btn',
						style: { marginLeft: 'auto', alignSelf: 'center' },
						onClick: () => play(),
						title: api.t('word.play'),
						'aria-label': api.t('word.play'),
					}, '🔊'),
					voice ? h('span', { style: { ...muted, alignSelf: 'center' } }, voice) : null),
					(data.entry?.pos ?? []).map((line, index) =>
						h('div', { key: index, style: meaningRow },
							h('span', { style: meaningPos }, line[0]),
							h('span', null, line[1]))),
					!data.fromDict ? h('div', { style: { ...muted, marginTop: 8 } }, api.t('word.noDict')) : null);
			}

			function SentenceCard({ payload }) {
				const [target, setTarget] = React.useState(payload.target ?? api.settings().targetLanguage);
				const [segments, setSegments] = React.useState([]);
				const [results, setResults] = React.useState([]);
				const [status, setStatus] = React.useState('');
				const [error, setError] = React.useState(null);
				const [copied, setCopied] = React.useState(false);
				const controller = React.useRef(null);
				const copiedTimer = React.useRef(null);

				React.useEffect(() => () => { clearTimeout(copiedTimer.current); controller.current?.abort(); }, []);

				/** Translate the stored segments from `fromIndex`; never re-split on retry. */
				const runSegments = React.useCallback(async (list, language, fromIndex) => {
					controller.current?.abort();
					const abort = new AbortController();
					controller.current = abort;
					setError(null);
					const done = fromIndex === 0 ? [] : results.slice(0, fromIndex);
					if (fromIndex === 0) setResults([]);
					for (let index = fromIndex; index < list.length; index++) {
						if (abort.signal.aborted) return;
						setStatus(api.t('card.progress').replace('{i}', String(index + 1)).replace('{n}', String(list.length)));
						const engine = api.settings().engine;
						try {
							const value = await api.net.translateFragment({
								text: list[index], targetLanguage: language, sourceLanguage: 'auto',
								provider: engine === 'auto' ? undefined : engine,
							}, abort.signal);
							done.push({ ...value, index });
						} catch (failure) {
							if (abort.signal.aborted) return;
							setResults(done.slice());
							setStatus('');
							setError({ index, code: failure.code ?? 'TRANSLATION_FAILED', message: failure.message });
							return;
						}
						setResults(done.slice());
					}
					setStatus('');
				}, [results]);

				const run = React.useCallback(async (text, language) => {
					controller.current?.abort();
					const abort = new AbortController();
					controller.current = abort;
					setError(null);
					try {
						const limits = await api.net.getLimits(abort.signal);
						if (abort.signal.aborted) return;
						const list = api.net.splitText(text, limits.maxTextChars);
						setSegments(list);
						setResults([]);
						await runSegments(list, language, 0);
					} catch (failure) {
						if (!abort.signal.aborted) setError({ index: 0, code: 'LIMITS_FAILED', message: failure.message });
					}
				}, [runSegments]);

				React.useEffect(() => { run(payload.text, payload.target ?? api.settings().targetLanguage); }, []);

				const ordered = results.slice().sort((a, b) => a.index - b.index);
				const busy = status !== '';
				const complete = segments.length > 0 && ordered.length === segments.length && error === null;
				const via = [...new Set(ordered.map((item) => routeLabel(item.route)).filter(Boolean))];

				const changeTarget = (event) => {
					const next = event.target.value;
					setTarget(next);
					setCopied(false);
					run(payload.text, next);
				};
				const copy = async () => {
					const merged = ordered.map((item) => item.text).join('\n');
					try {
						await navigator.clipboard.writeText(merged);
						setCopied(true);
						clearTimeout(copiedTimer.current);
						copiedTimer.current = setTimeout(() => setCopied(false), 1800);
					} catch {
						setCopied(false);
					}
				};

				return h('div', null,
					h('div', { style: { ...muted, display: '-webkit-box', paddingRight: 26, WebkitBoxOrient: 'vertical', WebkitLineClamp: 2, overflow: 'hidden' } }, payload.text),
					h('div', { style: section },
						h('div', { style: { alignItems: 'center', display: 'flex', gap: 8 } },
							h('span', { style: muted }, api.t('card.translation')),
							h('span', { style: { flex: 1 } }),
							h('select', {
								className: 'sr-select', style: { height: 28 }, value: target, onChange: changeTarget,
								'aria-label': api.t('card.target'), disabled: busy,
							}, TARGETS.map(([value, label]) => h('option', { key: value, value }, label))),
							h('button', {
								type: 'button',
								className: 'sr-btn sr-btn-primary',
								onClick: copy,
								disabled: busy || ordered.length === 0,
							}, copied ? api.t('card.copied') : api.t('card.copy'))),
						h('div', { style: body }, ordered.map((item) => h('div', { key: item.index }, item.text))),
						complete && ordered.map((item) => item.text).join('\n').trim() === payload.text.trim()
							? h('div', { style: { ...muted, marginTop: 6, userSelect: 'none' } }, api.t('card.sameAsSource'))
							: null,
						error ? h('div', { style: { ...muted, color: 'var(--dsw-alias-state-error-primary)', marginTop: 10 } },
							api.t('card.error') + ': ' + error.code + ' — ' + error.message,
							h('div', { style: { marginTop: 8 } },
								h('button', {
									type: 'button', className: 'sr-btn sr-btn-primary',
									onClick: () => runSegments(segments, target, error.index),
								}, api.t('card.retry')))) : null),
					h('div', { style: footer },
						h('span', { style: muted }, status || (complete ? via.join(' · ') : '')),
						h('span', { style: { flex: 1 } }),
						h('button', {
							type: 'button', className: 'sr-btn sr-text-btn',
							onClick: () => run(payload.text, target), disabled: busy,
						}, api.t('card.retranslate'))));
			}

			/** Two native-looking actions in the selection bar; the Quote action is kept intact. */
			function SelectionAction({ readText, dismiss, clearSelection, inputActions, useSession, t }) {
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
					cardStore.open(lookup
						? { kind: 'word', word: lookup.word, lemma: lookup.lemma, entry: lookup.entry, ipa: lookup.ipa, fromDict: true, rect }
						: { kind: 'sentence', payload: { text: value, target: api.settings().targetLanguage }, rect });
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

			/** Result card in shell.overlay: outside the selection surface, so it stays put. */
			function ResultOverlay() {
				const value = useCard();
				useLocaleTick();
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
				const anchor = value.rect ?? { left: window.innerWidth / 2, right: window.innerWidth / 2, top: 120, bottom: 120 };
				const vw = window.innerWidth;
				const vh = window.innerHeight;
				const left = Math.max(8, Math.min((anchor.left + anchor.right - CARD_WIDTH) / 2, vw - CARD_WIDTH - 8));
				const below = anchor.bottom + 10;
				const top = below + CARD_MAX_HEIGHT <= vh ? below : Math.max(8, anchor.top - CARD_MAX_HEIGHT - 10);
				return h('div', {
					ref, role: 'dialog', 'aria-label': api.t('card.title'),
					style: { left, pointerEvents: 'auto', position: 'fixed', top, zIndex: 100 },
				},
				h('div', { className: 'sr-card', style: card },
					h('button', {
						type: 'button', className: 'sr-btn sr-icon-btn sr-close',
						onClick: () => cardStore.close(),
						title: api.t('card.close'), 'aria-label': api.t('card.close'),
					}, '×'),
					value.kind === 'word'
						? h(WordCard, { data: value })
						: h(SentenceCard, { payload: value.payload })));
			}

			function SettingsSection() {
				const [settings, setSettings] = React.useState(api.settings());
				useLocaleTick();
				React.useEffect(() => api.subscribe(() => setSettings({ ...api.settings() })), []);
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
				return h('div', { style: { ...card, height: 'auto', maxHeight: 'none', position: 'relative' } },
					h('div', { style: { fontSize: 14, fontWeight: 600, marginBottom: 10 } }, api.t('settings.title')),
					rows.map(([labelKey, field, options]) => h('div', { key: field, style: rowStyle },
						h('span', { style: { ...muted, flex: '0 0 110px' } }, api.t(labelKey)),
						h('select', { className: 'sr-select', value: settings[field], onChange: change(field) },
							options.map(([value, label]) => h('option', { key: value, value }, label))))),
					h('div', { style: rowStyle },
						h('span', { style: { ...muted, flex: '0 0 110px' } }, api.t('settings.dict')),
						h('input', { type: 'checkbox', checked: settings.offlineDict, onChange: change('offlineDict') })),
					h('div', { style: { ...muted, marginTop: 10 } }, api.t('settings.note')));
			}

			return { SelectionAction, ResultOverlay, SettingsSection };
		}
		return { createUI };
	},
});
