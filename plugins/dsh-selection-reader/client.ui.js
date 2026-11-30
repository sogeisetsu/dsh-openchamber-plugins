/**
 * React components for dsh-selection-reader.
 *
 * The host Chat surface owns placement, flipping, Escape and outside-click
 * dismissal; this module only decides what is drawn inside that surface.
 * Every colour and border comes from a --dsw-alias-* theme token.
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

		const card = {
			background: 'var(--dsw-alias-bg-overlay)',
			border: '1px solid var(--dsw-alias-border-l1)',
			borderRadius: 10,
			boxShadow: '0 8px 24px rgba(0,0,0,.18)',
			color: 'var(--dsw-alias-label-primary)',
			fontSize: 13,
			maxWidth: 420,
			maxHeight: 360,
			overflow: 'auto',
			padding: 12,
		};
		const button = {
			background: 'var(--dsw-alias-bg-layer-2)',
			border: '1px solid var(--dsw-alias-border-l1)',
			borderRadius: 6,
			color: 'var(--dsw-alias-label-primary)',
			cursor: 'pointer',
			fontSize: 12,
			padding: '4px 10px',
		};
		const muted = { color: 'var(--dsw-alias-label-secondary)', fontSize: 11 };
		const row = { alignItems: 'center', display: 'flex', gap: 8, marginTop: 8 };
		const select = {
			background: 'var(--dsw-alias-bg-layer-1)',
			border: '1px solid var(--dsw-alias-border-l1)',
			borderRadius: 6,
			color: 'var(--dsw-alias-label-primary)',
			fontSize: 12,
			padding: '3px 6px',
		};

		function createUI(api) {
			function RouteBadge({ route }) {
				if (typeof route !== 'string' || route === '') return null;
				const fallback = route.startsWith('fallback:');
				return h('span', { style: { ...muted, color: fallback ? 'var(--dsw-alias-state-warn-primary)' : 'var(--dsw-alias-label-secondary)' } },
					fallback ? api.t('card.routeFallback') + ' · ' + route.slice(9) : api.t('card.routeHost'));
			}

			function WordCard({ data, onSentence }) {
				const [accent, setAccent] = React.useState(api.settings().accent);
				const [voice, setVoice] = React.useState('');
				React.useEffect(() => api.subscribe(() => setAccent(api.settings().accent)), []);
				const ipa = data.ipa ?? {};
				const play = async () => {
					setVoice(api.t('card.playing'));
					const route = await api.net.speak(data.word, accent);
					setVoice(route === 'system' ? api.t('card.voiceSystem') : route === 'youdao' ? api.t('card.voiceYoudao') : api.t('card.voiceNone'));
				};
				return h('div', { style: card },
					h('div', { style: { fontSize: 16, fontWeight: 600 } }, data.word,
						data.lemma && data.lemma !== data.word
							? h('span', { style: muted }, '  ' + api.t('word.lemma') + ': ' + data.lemma)
							: null),
					h('div', { style: { marginTop: 4 } },
						h('span', { style: muted }, api.t('word.us') + ' '),
						h('span', { style: accent === 'us' ? { fontWeight: 700 } : undefined }, ipa.us ? '/' + ipa.us + '/' : '—'),
						h('span', { style: muted }, '   ' + api.t('word.uk') + ' '),
						h('span', { style: accent === 'uk' ? { fontWeight: 700 } : undefined }, ipa.uk ? '/' + ipa.uk + '/' : '—'),
						h('button', { type: 'button', style: { ...button, marginLeft: 10 }, onClick: play, title: api.t('word.play') }, '🔊')),
					voice ? h('div', { style: muted }, voice) : null,
					(data.entry?.pos ?? []).map((line, index) =>
						h('div', { key: index, style: { marginTop: 6 } },
							h('span', { style: { ...muted, marginRight: 6 } }, line[0]), line[1])),
					h('div', { style: row },
						h('button', { type: 'button', style: button, onClick: onSentence }, api.t('card.toSentence'))),
					!data.fromDict ? h('div', { style: { ...muted, marginTop: 6 } }, api.t('word.noDict')) : null);
			}

			function SentenceCard({ initialText, initialTarget, onRetry }) {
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
									text: segments[index],
									targetLanguage: language,
									sourceLanguage: 'auto',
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
				return h('div', { style: card },
					h('div', { style: { ...muted, marginBottom: 6 } }, initialText.length > 180 ? initialText.slice(0, 180) + '…' : initialText),
					h('div', { style: row },
						h('span', { style: muted }, api.t('card.target')),
						h('select', { value: target, onChange: changed, style: select },
							TARGETS.map(([value, label]) => h('option', { key: value, value }, label))),
						h('span', { style: muted }, status),
						ordered.length > 0 ? h('button', { type: 'button', style: button, onClick: copy }, copied ? api.t('card.copied') : api.t('card.copy')) : null),
					h('div', { style: { marginTop: 8, whiteSpace: 'pre-wrap' } },
						ordered.map((item) => h('div', { key: item.index, style: { marginBottom: 6 } },
							item.text, h('span', { style: { ...muted, marginLeft: 6 } },
								item.route.startsWith('fallback:') ? api.t('card.routeFallback') : api.t('card.routeHost'))))),
					error ? h('div', { style: { ...muted, color: 'var(--dsw-alias-state-error-primary)', marginTop: 6 } },
						api.t('card.error') + ': ' + error.code + ' — ' + error.message,
						h('button', { type: 'button', style: { ...button, marginLeft: 8 },
							onClick: () => run(parts.join('\n'), target, error.index) }, api.t('card.retry'))) : null,
					ordered.length > 0 && error === null ? h('div', { style: row },
						h('button', { type: 'button', style: button, onClick: () => run(initialText, target, 0) }, api.t('card.retranslate'))) : null);
			}

			function SelectionAction(props) {
				const [mode, setMode] = React.useState('actions');
				const [text, setText] = React.useState('');
				const [word, setWord] = React.useState(null);
				const initialTarget = api.settings().targetLanguage;

				// The host's quote plugin opens first for every selection, so the
				// surface we render is keyed 'quote'. Keep its original Quote text
				// action working here, then add our Translate action beside it.
				const useSession = props.useSession;
				const enabled = typeof useSession === 'function'
					? useSession(s => !s.removed && (s.subagent === null || s.subagent.address.mode === 'continuable'))
					: true;
				React.useEffect(() => { if (!enabled) props.dismiss(); }, [enabled, props.dismiss]);

				const quote = () => {
					const selected = props.readText();
					if (typeof selected !== 'string' || selected === '') { props.dismiss(); return; }
					if (typeof props.inputActions?.insertQuote !== 'function') return;
					if (!props.inputActions.insertQuote(selected)) return;
					props.clearSelection();
					props.dismiss();
				};
				const openTranslate = () => {
					const selected = props.readText();
					if (typeof selected !== 'string' || selected.trim() === '') return;
					const value = selected.trim();
					setText(value);
					const lookup = api.settings().offlineDict ? api.lookup(value) : null;
					if (lookup) {
						setWord(lookup);
						setMode('word');
					} else {
						setMode('sentence');
					}
				};

				if (!enabled) return null;
				if (mode === 'actions') {
					return h('div', { style: { display: 'flex', gap: 6, alignItems: 'center' } },
						h('button', { type: 'button', style: button, onPointerDown: e => e.preventDefault(), onClick: quote }, api.t('quote.add')),
						h('button', { type: 'button', style: button, onPointerDown: e => e.preventDefault(), onClick: openTranslate }, api.t('translate.add')));
				}
				if (mode === 'word') {
					return h(WordCard, { data: word, onSentence: () => setMode('sentence') });
				}
				return h(SentenceCard, { initialText: text, initialTarget });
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

			return { SelectionAction, SettingsSection };
		}
		return { createUI };
	},
});
