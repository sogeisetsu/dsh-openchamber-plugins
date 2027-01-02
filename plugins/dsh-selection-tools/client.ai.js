/**
 * AI-translation presentation for dsh-selection-tools.
 *
 * Kept apart from the card layout: this module owns one opt-in request, the
 * three bands that render its answer, and the token accounting readout. It
 * never starts a request on its own — the caller renders a button and invokes
 * `run` from its click handler.
 */
window.__ModuleLoader__.load({
	id: 'dsh-selection-tools',
	chunk: 'client.ai.js',
	factory(require) {
		const React = require('react');
		const h = React.createElement;

		function createAi(api, shared) {
			const { muted, divider } = shared;
			const section = { borderTop: divider, marginTop: 10, paddingTop: 10 };
			const header = { alignItems: 'center', display: 'flex', flexWrap: 'wrap', gap: 6 };
			/**
			 * The context note is deliberately a level below the answer: one smaller
			 * step than the 14px body, the secondary label colour, and a light rule
			 * above it, so no reader mistakes it for part of the translation.
			 */
			const noteStyle = {
				borderTop: '1px solid var(--dsw-alias-border-l1)',
				color: 'var(--dsw-alias-label-secondary)',
				fontSize: 12,
				lineHeight: '18px',
				marginTop: 8,
				paddingTop: 8,
			};
			const usageStyle = {
				...muted, borderTop: divider, fontSize: 11,
				marginTop: 8, paddingTop: 6, userSelect: 'none',
			};
			/** The thinking-level line sits under the usage line, quieter than it. */
			const effortStyle = { ...muted, fontSize: 11, marginTop: 2, userSelect: 'none' };
			const pill = {
				background: 'var(--dsw-alias-bg-layer-2)', borderRadius: 999, color: 'var(--dsw-alias-label-secondary)',
				fontSize: 11, lineHeight: '18px', padding: '0 8px', whiteSpace: 'nowrap',
			};

			/** Thousands-separated count; token numbers are read, never estimated. */
			function count(value) {
				try {
					return Number(value).toLocaleString();
				} catch {
					return String(value);
				}
			}

			/**
			 * Strip the Markdown a model emits despite being asked for plain text.
			 * The card renders raw text, so `**` would otherwise reach the reader.
			 */
			function plain(text) {
				return String(text)
					.replace(/```[a-zA-Z]*\n?/gu, '')
					.replace(/`([^`]+)`/gu, '$1')
					.replace(/\*\*([^*]+)\*\*/gu, '$1')
					.replace(/__([^_]+)__/gu, '$1')
					.replace(/(^|[\s(])\*([^*\n]+)\*(?=[\s).,;:!?]|$)/gu, '$1$2')
					.replace(/^#{1,6}\s+/gmu, '')
					.replace(/^\s*[-*+]\s+/gmu, '')
					.replace(/^\s*>\s?/gmu, '')
					.trim();
			}

			/** Non-empty trimmed lines, Markdown already removed. */
			function lines(text) {
				return plain(text).split('\n').map(line => line.trim()).filter(line => line !== '');
			}

			/**
			 * Split the word answer into its translation and its context note.
			 *
			 * The `OUT:`/`NOTE:` labels are what make this deterministic: models
			 * frequently put both sentences on one line, and a line-based split then
			 * renders the note exactly like the answer. Labels survive that; line
			 * breaks are only the fallback when a model ignores the format.
			 */
			function splitAnswer(text) {
				const clean = plain(text);
				const noteIndex = clean.search(/(?:^|\s)NOTE\s*[:：]/iu);
				if (noteIndex >= 0) {
					const noteAt = clean.search(/NOTE\s*[:：]/iu);
					const note = clean.slice(noteAt).replace(/^NOTE\s*[:：]\s*/iu, '').trim();
					const primary = clean.slice(0, noteIndex).replace(/^OUT\s*[:：]\s*/iu, '').trim();
					if (primary !== '' && note !== '') return { primary, note };
				}
				const parts = lines(clean);
				return {
					primary: (parts[0] ?? clean).replace(/^OUT\s*[:：]\s*/iu, '').trim(),
					note: parts.length > 1 ? parts.slice(1).join(' ') : '',
				};
			}

			/**
			 * Usage line. The word "tokens" is always present: bare "in / out"
			 * numbers read as anything but a token count.
			 */
			function splitTrailingNote(text) {
				const clean = plain(text);
				const parts = clean.split('\n').map(line => line.trim()).filter(line => line !== '');
				if (parts.length >= 2) {
					const last = parts[parts.length - 1];
					const match = last.match(/^NOTE\s*[:：]\s*(.+)$/iu);
					if (match !== null && match[1].trim() !== '') {
						const primary = parts.slice(0, -1).join('\n').trim();
						const note = match[1].trim();
						if (primary !== '' && note !== '') return { primary, note };
					}
				}
				return { primary: clean, note: '' };
			}

			function usageText(usage, hadReasoning, includeReasoning = true) {
				if (usage === null || usage === undefined) return '';
				const input = count(usage.inputTokens ?? 0);
				const output = count(usage.outputTokens ?? 0);
				const total = usage.totalTokens === undefined ? null : count(usage.totalTokens);
				const text = api.t(total === null ? 'card.aiUsageNoTotal' : 'card.aiUsage')
					.replace('{total}', total ?? '').replace('{input}', input).replace('{output}', output);
				const cached = (usage.cacheReadTokens ?? 0) + (usage.cacheWriteTokens ?? 0);
				const base = cached === 0 ? text : text + ' · ' + api.t('card.aiCached').replace('{count}', count(cached));
				const reasoning = usage.reasoningTokens;
				if (includeReasoning && typeof reasoning === 'number' && Number.isFinite(reasoning) && reasoning > 0) {
					return base + ' · ' + api.t('card.aiReasoning').replace('{count}', count(reasoning));
				}
				// A provider may fold the thinking into `outputTokens` without
				// reporting the split; say that thinking happened, never invent a count.
				return includeReasoning && hadReasoning === true ? base + ' · ' + api.t('card.aiReasoningUnreported') : base;
			}

			/**
			 * The thinking level actually sent, and — when none was sent — why not.
			 * A lookup failure and "this route exposes no level" are different
			 * facts, so they get different lines instead of one vague "none".
			 */
			function effortNote(ai) {
				if (ai.effortMode === 'min' && typeof ai.effort === 'string' && ai.effort !== '') {
					return api.t('card.aiEffortMin').replace('{effort}', ai.effort);
				}
				if (ai.effortReason === 'no-service') return api.t('card.aiEffortNoService');
				if (ai.effortReason === 'error') {
					return api.t('card.aiEffortFailed')
						+ (typeof ai.effortDetail === 'string' && ai.effortDetail !== '' ? ' — ' + ai.effortDetail : '');
				}
				if (ai.effortReason === 'no-metadata' || ai.effortReason === 'empty-efforts') return api.t('card.aiEffortNone');
				if (ai.effortMode === 'none') return api.t('card.aiEffortNone');
				return '';
			}

			function Pill({ children, title }) {
				return h('span', { style: pill, title }, children);
			}

			/** One AI request state; fields not overridden keep their idle values. */
			function aiState(state, extra) {
				return {
					state, text: '', model: '', providerName: '', modelName: '',
					usage: null, error: null, phase: 'connecting', ...extra,
				};
			}

			function useAiTranslation(request) {
				const [ai, setAi] = React.useState(() => aiState('idle'));
				const controller = React.useRef(null);
				React.useEffect(() => () => controller.current?.abort(), []);
				const enabled = api.settings().aiTranslate;
				const run = async (language) => {
					controller.current?.abort();
					const abort = new AbortController();
					controller.current = abort;
					setAi(aiState('running'));
					const setPhase = (phase) => {
						if (!abort.signal.aborted) setAi(prev => prev.state === 'running' ? { ...prev, phase } : prev);
					};
					try {
						let value;
						try {
							value = await api.net.aiTranslateStream(
								{ ...request, targetLanguage: language, aiModel: api.settings().aiModel }, abort.signal, setPhase);
						} catch (streamFailure) {
							if (abort.signal.aborted) return;
							if (streamFailure?.code !== 'ROUTE_UNAVAILABLE') throw streamFailure;
							value = await api.net.aiTranslate(
								{ ...request, targetLanguage: language, aiModel: api.settings().aiModel }, abort.signal);
						}
						if (abort.signal.aborted) return;
						setAi(aiState('done', {
							text: value.text, model: value.model,
							providerName: typeof value.providerName === 'string' ? value.providerName : '',
							modelName: typeof value.modelName === 'string' ? value.modelName : '',
							usage: value.usage,
							hadReasoning: value.hadReasoning === true,
							effort: typeof value.effort === 'string' ? value.effort : undefined,
							effortMode: value.effortMode === 'min' || value.effortMode === 'none' ? value.effortMode : undefined,
							effortReason: typeof value.effortReason === 'string' ? value.effortReason : undefined,
							effortDetail: typeof value.effortDetail === 'string' ? value.effortDetail : undefined,
						}));
					} catch (failure) {
						if (abort.signal.aborted) return;
						setAi(aiState('failed', { error: failure }));
					}
				};
				const reset = () => {
					controller.current?.abort();
					setAi(aiState('idle'));
				};
				return { ai, enabled, run, reset };
			}

			/** The trigger, labelled by its own state. */
			function AiButton({ ai, onClick }) {
				if (ai.state === 'running') {
					const phase = ai.phase === 'thinking' ? 'thinking' : ai.phase === 'outputting' ? 'outputting' : 'connecting';
					const label = phase === 'thinking' ? api.t('card.aiThinking')
						: phase === 'outputting' ? api.t('card.aiOutputting') : api.t('card.aiConnecting');
					return h('button', {
						type: 'button', className: 'sr-btn sr-text-btn', onClick, disabled: true, 'aria-live': 'polite',
					},
					h('span', { className: 'sr-spin sr-spin-' + phase, 'aria-hidden': 'true' }),
					' ' + label);
				}
				const label = ai.state === 'failed' ? api.t('card.aiRetry') : api.t('card.ai');
				return h('button', {
					type: 'button', className: 'sr-btn sr-text-btn', onClick, disabled: false,
				}, label);
			}
			/**
			 * The answer block. Three bands, in reading order: title with the model
			 * and the copy action, the answer, then the usage line on its own — never
			 * beside the copy button, where it would look like the copied thing.
			 *
			 * `splitNote` separates the leading translation from the meaning note:
			 * `true` keeps the word path (label search via splitAnswer), while
			 * `'trailing'` uses the phrase/sentence path (last-line NOTE only).
			 */
			function AiSection({ ai, splitNote = false }) {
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
				// An `off` effort plus unreported reasoning chunks is a single
				// diagnostic fact, not two contradictory lines.
				const reasoningTokens = ai.usage?.reasoningTokens;
				const reasoningReported = typeof reasoningTokens === 'number'
					&& Number.isFinite(reasoningTokens) && reasoningTokens > 0;
				const offButReasoning = ai.state === 'done' && ai.effortMode === 'min' && ai.effort === 'off'
					&& ai.hadReasoning === true;
				const usage = usageText(ai.usage, ai.hadReasoning, !offButReasoning);
				const effort = offButReasoning
					? api.t(reasoningReported ? 'card.aiOffButReasoningDetail' : 'card.aiOffButReasoning')
						.replace('{detail}', reasoningReported ? api.t('card.aiReasoning').replace('{count}', count(reasoningTokens)) : '')
					: effortNote(ai);
				// The word prompt labels the two parts, so the split does not depend on
				// where the model put its line breaks; the trailing path only honors
				// a final NOTE: line.
				const answer = splitNote === true && ai.state === 'done' ? splitAnswer(ai.text)
					: splitNote === 'trailing' && ai.state === 'done' ? splitTrailingNote(ai.text)
					: null;
				const primary = answer === null ? plain(ai.text) : answer.primary;
				const note = answer === null ? '' : answer.note;
				// Provider and model display names can change while the ids stay
				// the same, so show both names and keep the raw id in the tooltip.
				const slash = ai.model.indexOf('/');
				const providerId = slash > 0 ? ai.model.slice(0, slash) : '';
				const providerLabel = ai.providerName || providerId;
				const modelLabel = ai.modelName
					? (providerLabel === '' ? ai.modelName : providerLabel + ' · ' + ai.modelName)
					: ai.model;
				return h('div', { style: section },
					h('div', { style: header },
						h('span', { style: { ...muted, fontWeight: 600 } }, api.t('card.ai')),
						ai.model ? h(Pill, { title: api.t('card.aiModel') + ': ' + ai.model }, modelLabel) : null,
						h('span', { style: { flex: 1 } }),
						ai.state === 'done'
							? h('button', {
								type: 'button', className: 'sr-btn sr-text-btn', style: { height: 22, padding: '0 6px' },
								onClick: copy,
							}, copied ? api.t('card.copied') : api.t('card.copy'))
							: null),
					ai.state === 'done'
						? h('div', null,
							h('div', { style: shared.body }, primary),
							note === '' ? null : h('div', { style: noteStyle }, note))
						: h('div', { style: { ...muted, color: 'var(--dsw-alias-state-error-primary)', marginTop: 6 } },
							api.t('card.aiFailed') + ': ' + (ai.error?.code ?? 'AI_FAILED') + ' — ' + (ai.error?.message ?? '')),
					ai.state === 'done' && usage !== ''
						? h('div', { style: usageStyle, title: api.t('card.aiUsageTitle') }, usage)
						: null,
					// Always state the thinking level that was sent, and when none
					// was sent, which of the two reasons applies. This is the only
					// way a reader can tell "no level was sent" from "the lookup
					// failed" without opening DevTools.
					ai.state === 'done' && effort !== ''
						? h('div', { style: effortStyle }, effort)
						: null);
			}

			return { useAiTranslation, AiSection, AiButton };
		}

		return { createAi };
	},
});
