/**
 * Result-card components for dsh-selection-tools.
 *
 * The card renders inside shell.overlay, outside the selection surface, so the
 * host's selection gesture cannot dismiss it and its text stays selectable.
 * Two bodies share one shell: the word card is a dictionary lookup, the
 * sentence card runs the translation. AI presentation lives in client.ai.js and
 * arrives through the `ai` parameter.
 */
window.__ModuleLoader__.load({
	id: 'dsh-selection-tools',
	chunk: 'client.card.js',
	factory(require) {
		const React = require('react');
		const h = React.createElement;

		/** Placement math and the card box must agree on these. */
		const CARD_WIDTH = 420;
		const CARD_MAX_HEIGHT = 340;

		function createCard(api, cardStore, shared, ai) {
			const { card, muted, divider, body } = shared;
			const { TARGETS, MenuSelect } = shared;
			const { useAiTranslation, AiSection, AiButton } = ai;
			const section = { borderTop: divider, marginTop: 10, paddingTop: 10 };
			const footer = { alignItems: 'center', borderTop: divider, display: 'flex', gap: 8, marginTop: 10, paddingTop: 8, userSelect: 'none' };
			const chipLine = { display: 'flex', flexWrap: 'wrap', gap: 14, padding: '8px 0' };
			const lemmaLine = { alignItems: 'baseline', display: 'flex', gap: 8 };
			const meaningRow = { display: 'flex', gap: 8, lineHeight: '22px', marginTop: 6 };
			const meaningPos = { ...muted, flex: '0 0 26px' };
			const sourcePreview = {
				...muted, display: '-webkit-box', paddingRight: 26,
				WebkitBoxOrient: 'vertical', WebkitLineClamp: 2, overflow: 'hidden',
			};
			/** Quiet provenance line: dictionary for a word, engine for a sentence. */
			const sourceLine = { ...muted, fontSize: 11, marginTop: 6, userSelect: 'none' };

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

			/**
			 * Which translator answered one fragment, always stated as a full
			 * sentence so a reader never has to infer what the bare engine name
			 * belongs to: the translation came from this service or vendor, and
			 * a degraded route says so.
			 */
			function engineLabel(route) {
				if (route === null || typeof route !== 'object') return null;
				if (route.provider === 'mymemory') return api.t('card.engineMyMemory');
				const vendor = route.provider === 'bing' ? api.t('card.engineBing')
					: route.provider === 'google' ? api.t('card.engineGoogle') : null;
				if (route.kind === 'fallback') {
					if (vendor === null) return null;
					return api.t('card.engineFromFallback').replace('{engine}', vendor);
				}
				if (vendor === null) return api.t('card.engineService');
				// The service is asked for one named provider, so name it here too.
				return api.t('card.engineServiceVendor').replace('{engine}', vendor);
			}

			function WordCard({ data }) {
				const [accent, setAccent] = React.useState(api.settings().accent);
				const [voice, setVoice] = React.useState('');
				const [target, setTarget] = React.useState(api.settings().targetLanguage);
				const [translation, setTranslation] = React.useState(null);
				const [busy, setBusy] = React.useState(false);
				const [error, setError] = React.useState(null);
				const [copied, setCopied] = React.useState(false);
				const [attempt, setAttempt] = React.useState(0);
				const timer = React.useRef(null);
				const copiedTimer = React.useRef(null);
				const controller = React.useRef(null);
				const { ai: answer, enabled: aiEnabled, run: runAi, reset: resetAi } = useAiTranslation({
					text: data.word,
					context: data.context ?? null,
					sessionId: data.sessionId ?? null,
				});
				React.useEffect(() => api.subscribe(() => setAccent(api.settings().accent)), []);
				React.useEffect(() => () => {
					clearTimeout(timer.current);
					clearTimeout(copiedTimer.current);
					controller.current?.abort();
				}, []);

				// The bundled dictionary only carries Chinese meanings; any other
				// target language goes through the normal translation route.
				React.useEffect(() => {
					controller.current?.abort();
					setTranslation(null);
					setError(null);
					setCopied(false);
					if (target === 'zh') {
						setBusy(false);
						return undefined;
					}
					const abort = new AbortController();
					controller.current = abort;
					setBusy(true);
					const engine = api.settings().engine;
					api.net.translateFragment({
						text: data.word, targetLanguage: target, sourceLanguage: 'auto',
						provider: engine === 'auto' ? undefined : engine,
					}, abort.signal).then((value) => {
						if (abort.signal.aborted) return;
						setTranslation(value);
						setBusy(false);
					}).catch((failure) => {
						if (abort.signal.aborted) return;
						setBusy(false);
						setError({ code: failure.code ?? 'TRANSLATION_FAILED', message: failure.message });
					});
					return () => abort.abort();
				}, [target, attempt]);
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

				const changeTarget = (next) => {
					if (String(next) === target) return;
					setTarget(next);
					resetAi();
				};
				const copy = async () => {
					if (translation === null) return;
					try {
						await navigator.clipboard.writeText(translation.text);
						setCopied(true);
						clearTimeout(copiedTimer.current);
						copiedTimer.current = setTimeout(() => setCopied(false), 1800);
					} catch { setCopied(false); }
				};
				const sameAsSource = translation !== null && translation.text.trim() === data.word.trim();
				const engineText = translation === null ? null : engineLabel(translation.route);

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
					h('div', { style: sourceLine }, api.t('card.sourceDict')),
					h('div', { style: section },
						h('div', { style: { alignItems: 'center', display: 'flex', gap: 8 } },
							h('span', { style: muted }, api.t('card.translation')),
							h('span', { style: { flex: 1 } }),
							h(MenuSelect, {
								value: target,
								options: TARGETS.map(([value, text]) => ({ value, label: text })),
								ariaLabel: api.t('card.target'),
								onChange: changeTarget,
							}),
							target !== 'zh' ? h('button', {
								type: 'button', className: 'sr-btn sr-btn-primary',
								onClick: copy, disabled: busy || translation === null,
							}, copied ? api.t('card.copied') : api.t('card.copy')) : null),
						target === 'zh'
							? h('div', { style: { ...muted, marginTop: 6 } }, api.t('card.machineZhNote'))
							: busy
								? h('div', {
									style: { ...muted, alignItems: 'center', display: 'inline-flex', marginTop: 6 },
									'aria-live': 'polite',
								},
								h('span', { className: 'sr-spin sr-spin-translating', 'aria-hidden': 'true' }),
								api.t('card.translating'))
								: h('div', { style: body }, translation === null ? '' : translation.text),
						target === 'zh' || engineText === null ? null
							: h('div', { style: sourceLine }, engineText),
						target !== 'zh' && sameAsSource
							? h('div', { style: { ...muted, marginTop: 6, userSelect: 'none' } }, api.t('card.sameAsSource'))
							: null,
						target !== 'zh' && error
							? h('div', { style: { ...muted, color: 'var(--dsw-alias-state-error-primary)', marginTop: 10 } },
								api.t('card.error') + ': ' + error.code + ' — ' + error.message,
								h('div', { style: { marginTop: 8 } },
									h('button', {
										type: 'button', className: 'sr-btn sr-btn-primary',
										onClick: () => setAttempt(n => n + 1),
									}, api.t('card.retry'))))
							: null),
					aiEnabled ? h('div', { style: footer },
						h('span', { style: { flex: 1 } }),
						h(AiButton, { ai: answer, onClick: () => runAi(target) })) : null,
					h(AiSection, { ai: answer, splitNote: true }));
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
				const { ai: answer, enabled: aiEnabled, run: runAi, reset: resetAi } = useAiTranslation({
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
				const engines = [...new Set(ordered.map((item) => engineLabel(item.route)).filter(Boolean))];

				const changeTarget = (next) => {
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
					} catch { setCopied(false); }
				};

				return h('div', null,
					h('div', { style: sourcePreview }, payload.text),
					h('div', { style: section },
						h('div', { style: { alignItems: 'center', display: 'flex', gap: 8 } },
							h('span', { style: muted }, api.t('card.translation')),
							h('span', { style: { flex: 1 } }),
							// Keep the target editable while machine translation runs: changing it
							// restarts machine translation, and AI translation can use the new target
							// without waiting for a stalled endpoint to time out.
							h(MenuSelect, {
								value: target,
								options: TARGETS.map(([value, text]) => ({ value, label: text })),
								ariaLabel: api.t('card.target'),
								onChange: changeTarget,
							}),
							h('button', {
								type: 'button', className: 'sr-btn sr-text-btn',
								onClick: () => run(payload.text, target), disabled: busy,
							}, api.t('card.retranslate')),
							h('button', {
								type: 'button', className: 'sr-btn sr-btn-primary',
								onClick: copy, disabled: busy || ordered.length === 0,
							}, copied ? api.t('card.copied') : api.t('card.copy'))),
						h('div', { style: body }, ordered.map((item) => h('div', { key: item.index }, item.text))),
						engines.length === 0
							? null
							: h('div', { style: sourceLine }, engines.join(' · ')),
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
					busy || (aiEnabled && answer.state !== 'done') ? h('div', { style: footer },
						h('span', {
							style: { ...muted, alignItems: 'center', display: 'inline-flex' },
							'aria-live': 'polite',
						},
						busy ? h('span', { className: 'sr-spin sr-spin-translating', 'aria-hidden': 'true' }) : null,
						status),
						h('span', { style: { flex: 1 } }),
						aiEnabled && answer.state !== 'done'
							? h(AiButton, { ai: answer, onClick: () => runAi(target) })
							: null) : null,
					h(AiSection, { ai: answer, splitNote: 'trailing' }));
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
						// A MenuSelect portal lives outside the card DOM but belongs to it;
						// pressing its rows must not count as an outside click.
						if (event.target instanceof Element
							&& event.target.closest('[data-selection-tools-menu]') !== null) return;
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
