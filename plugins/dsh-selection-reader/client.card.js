/**
 * Result-card components for dsh-selection-reader.
 *
 * The card renders inside shell.overlay, outside the selection surface, so the
 * host's selection gesture cannot dismiss it and its text stays selectable.
 * Behaviour is split in two: the word card is a dictionary lookup, the sentence
 * card runs the translation, and the AI translation is a second, explicit
 * request the user must ask for.
 */
window.__ModuleLoader__.load({
	id: 'dsh-selection-reader',
	chunk: 'client.card.js',
	factory(require) {
		const React = require('react');
		const h = React.createElement;

		/** Placement math and the card box must agree on these. */
		const CARD_WIDTH = 420;
		const CARD_MAX_HEIGHT = 340;

		function createCard(api, cardStore, shared) {
			const { card, muted } = shared;
			const { TARGETS } = shared;
			const divider = '1px solid var(--dsw-alias-border-l1)';
			const section = { borderTop: divider, marginTop: 10, paddingTop: 10 };
			const footer = { alignItems: 'center', borderTop: divider, display: 'flex', gap: 8, marginTop: 10, paddingTop: 8, userSelect: 'none' };
			const body = { lineHeight: '22px', marginTop: 6, whiteSpace: 'pre-wrap' };
			const aiSection = { background: 'var(--dsw-alias-bg-layer-1)', border: divider, borderRadius: 8, marginTop: 10, padding: '8px 10px' };
			const aiHeader = { alignItems: 'center', display: 'flex', flexWrap: 'wrap', gap: 6 };
			const pill = {
				background: 'var(--dsw-alias-bg-layer-2)', borderRadius: 999, color: 'var(--dsw-alias-label-secondary)',
				fontSize: 11, lineHeight: '18px', padding: '0 8px', whiteSpace: 'nowrap',
			};
			const chipLine = { display: 'flex', flexWrap: 'wrap', gap: 14, padding: '8px 0' };
			const lemmaLine = { alignItems: 'baseline', display: 'flex', gap: 8 };
			const meaningRow = { display: 'flex', gap: 8, lineHeight: '22px', marginTop: 6 };
			const meaningPos = { ...muted, flex: '0 0 26px' };

			/** Force a re-render when the host language changes. */
			function useLocaleTick() {
				const [, bump] = React.useState(0);
				React.useEffect(() => {
					if (typeof api.onLocaleChange !== 'function') return undefined;
					return api.onLocaleChange(() => bump(n => n + 1));
				}, []);
			}

			function useCard() {
				const [value, setValue] = React.useState(cardStore.get());
				React.useEffect(() => cardStore.subscribe(() => setValue(cardStore.get())), []);
				return value;
			}

			/** Localized engine name for a fallback route; service routes stay silent. */
			function routeLabel(route) {
				if (route === null || typeof route !== 'object' || route.kind !== 'fallback') return null;
				if (route.provider === 'bing') return api.t('card.viaBing');
				if (route.provider === 'google') return api.t('card.viaGoogle');
				return null;
			}

			/**
			 * One opt-in AI request for the open card. Never starts on its own: the
			 * caller renders a button and invokes `run` from its click handler.
			 */
			function useAiTranslation(request) {
				const [ai, setAi] = React.useState({ state: 'idle', text: '', model: '', usage: null, error: null });
				const controller = React.useRef(null);
				React.useEffect(() => () => controller.current?.abort(), []);
				const enabled = api.settings().aiTranslate;
				const run = async (language) => {
					controller.current?.abort();
					const abort = new AbortController();
					controller.current = abort;
					setAi({ state: 'running', text: '', model: '', usage: null, error: null });
					try {
						const value = await api.net.aiTranslate({ ...request, targetLanguage: language }, abort.signal);
						if (abort.signal.aborted) return;
						setAi({ state: 'done', text: value.text, model: value.model, usage: value.usage, error: null });
					} catch (failure) {
						if (abort.signal.aborted) return;
						setAi({ state: 'failed', text: '', model: '', usage: null, error: failure });
					}
				};
				const reset = () => setAi({ state: 'idle', text: '', model: '', usage: null, error: null });
				return { ai, enabled, run, reset };
			}

			/** Thousands-separated count; token numbers are read, never estimated. */
			function count(value) {
				try {
					return Number(value).toLocaleString();
				} catch {
					return String(value);
				}
			}

			/** Compact usage line: the two counts every provider reports. */
			function usageText(usage) {
				if (usage === null || usage === undefined) return '';
				const text = api.t('card.aiUsage')
					.replace('{input}', count(usage.inputTokens ?? 0)).replace('{output}', count(usage.outputTokens ?? 0));
				const cached = (usage.cacheReadTokens ?? 0) + (usage.cacheWriteTokens ?? 0);
				return cached === 0 ? text : text + ' · ' + api.t('card.aiCached').replace('{count}', count(cached));
			}

			/** Small pill used for the model route and the token counts. */
			function Pill({ children, title }) {
				return h('span', { style: pill, title }, children);
			}

			/** The AI answer block, shared by the word card and the sentence card. */
			function AiSection({ ai }) {
				const [copied, setCopied] = React.useState(false);
				const timer = React.useRef(null);
				React.useEffect(() => () => clearTimeout(timer.current), []);
				if (ai.state !== 'done' && ai.state !== 'failed') return null;
				const copy = async () => {
					try {
						await navigator.clipboard.writeText(ai.text);
						setCopied(true);
						clearTimeout(timer.current);
						timer.current = setTimeout(() => setCopied(false), 1800);
					} catch { setCopied(false); }
				};
				const usage = usageText(ai.usage);
				return h('div', { style: aiSection },
					h('div', { style: aiHeader },
						h('span', { style: { ...muted, fontWeight: 600 } }, api.t('card.ai')),
						ai.model ? h(Pill, { title: api.t('card.aiModel') }, ai.model) : null,
						h('span', { style: { flex: 1 } }),
						usage ? h(Pill, { title: api.t('card.aiUsageTitle') }, usage) : null,
						ai.state === 'done'
							? h('button', {
								type: 'button', className: 'sr-btn sr-text-btn', style: { height: 22, padding: '0 6px' },
								onClick: copy,
							}, copied ? api.t('card.copied') : api.t('card.copy'))
							: null),
					ai.state === 'done'
						? h('div', { style: body }, ai.text)
						: h('div', { style: { ...muted, color: 'var(--dsw-alias-state-error-primary)', marginTop: 6 } },
							api.t('card.aiFailed') + ': ' + (ai.error?.code ?? 'AI_FAILED') + ' — ' + (ai.error?.message ?? '')));
			}

			/** The AI trigger, labelled by its own state. */
			function AiButton({ ai, onClick }) {
				const label = ai.state === 'running' ? api.t('card.aiRunning')
					: ai.state === 'failed' ? api.t('card.aiRetry') : api.t('card.ai');
				return h('button', {
					type: 'button', className: 'sr-btn sr-text-btn', onClick, disabled: ai.state === 'running',
				}, label);
			}

			function WordCard({ data }) {
				const [accent, setAccent] = React.useState(api.settings().accent);
				const [voice, setVoice] = React.useState('');
				const timer = React.useRef(null);
				const { ai, enabled: aiEnabled, run: runAi } = useAiTranslation({
					text: data.word,
					context: data.context ?? null,
					sessionId: data.sessionId ?? null,
				});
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
					h('div', { style: { ...chipLine, borderBottom: divider, borderTop: divider, marginTop: 8 } },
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
					aiEnabled ? h('div', { style: footer }, h('span', { style: { flex: 1 } }),
						h(AiButton, { ai, onClick: () => runAi(api.settings().targetLanguage) })) : null,
					h(AiSection, { ai }));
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
				const { ai, enabled: aiEnabled, run: runAi, reset: resetAi } = useAiTranslation({
					text: payload.text,
					context: null,
					sessionId: payload.sessionId ?? null,
				});

				React.useEffect(() => () => {
					clearTimeout(copiedTimer.current);
					controller.current?.abort();
				}, []);

				/** Translate the stored segments from `fromIndex`, reusing `done`. */
				const runSegments = React.useCallback(async (list, language, fromIndex, done) => {
					controller.current?.abort();
					const abort = new AbortController();
					controller.current = abort;
					setError(null);
					setResults(done.slice());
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
				}, []);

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
						await runSegments(list, language, 0, []);
					} catch (failure) {
						if (!abort.signal.aborted) setError({ index: 0, code: 'LIMITS_FAILED', message: failure.message });
					}
				}, [runSegments]);

				React.useEffect(() => { run(payload.text, payload.target ?? api.settings().targetLanguage); }, []);

				const ordered = results.slice().sort((a, b) => a.index - b.index);
				const mergedText = ordered.map((item) => item.text).join('\n');
				const busy = status !== '';
				const complete = segments.length > 0 && ordered.length === segments.length && error === null;
				const sameAsSource = complete && mergedText.trim() === payload.text.trim();
				const via = [...new Set(ordered.map((item) => routeLabel(item.route)).filter(Boolean))];

				const changeTarget = (event) => {
					const next = event.target.value;
					setTarget(next);
					setCopied(false);
					resetAi();
					run(payload.text, next);
				};

				const copy = async () => {
					try {
						await navigator.clipboard.writeText(mergedText);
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
								className: 'sr-select', value: target, onChange: changeTarget,
								'aria-label': api.t('card.target'), disabled: busy,
							}, TARGETS.map(([value, text]) => h('option', { key: value, value }, text))),
							h('button', {
								type: 'button',
								className: 'sr-btn sr-btn-primary',
								onClick: copy,
								disabled: busy || ordered.length === 0,
							}, copied ? api.t('card.copied') : api.t('card.copy'))),
						h('div', { style: body }, ordered.map((item) => h('div', { key: item.index }, item.text))),
						sameAsSource
							? h('div', { style: { ...muted, marginTop: 6, userSelect: 'none' } }, api.t('card.sameAsSource'))
							: null,
						error ? h('div', { style: { ...muted, color: 'var(--dsw-alias-state-error-primary)', marginTop: 10 } },
							api.t('card.error') + ': ' + error.code + ' — ' + error.message,
							h('div', { style: { marginTop: 8 } },
								h('button', {
									type: 'button', className: 'sr-btn sr-btn-primary',
									onClick: () => runSegments(segments, target, error.index, ordered.slice(0, error.index)),
								}, api.t('card.retry')))) : null),
					h('div', { style: footer },
						h('span', { style: muted }, status || (complete ? via.join(' · ') : '')),
						h('span', { style: { flex: 1 } }),
						aiEnabled && ai.state !== 'done'
							? h(AiButton, { ai, onClick: () => runAi(target) })
							: null,
						h('button', {
							type: 'button', className: 'sr-btn sr-text-btn',
							onClick: () => run(payload.text, target), disabled: busy,
						}, api.t('card.retranslate'))),
					h(AiSection, { ai }));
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
				h('div', { className: 'sr-card', style: { ...card, maxHeight: CARD_MAX_HEIGHT, overflowY: 'auto', scrollbarGutter: 'stable', width: CARD_WIDTH } },
					h('button', {
						type: 'button', className: 'sr-btn sr-icon-btn sr-close',
						onClick: () => cardStore.close(),
						title: api.t('card.close'), 'aria-label': api.t('card.close'),
					}, '×'),
					value.kind === 'word'
						? h(WordCard, { data: value })
						: h(SentenceCard, { payload: value.payload })));
			}

			return { ResultOverlay };
		}

		return { createCard };
	},
});
