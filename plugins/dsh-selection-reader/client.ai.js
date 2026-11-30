/**
 * AI-translation presentation for dsh-selection-reader.
 *
 * Kept apart from the card layout: this module owns one opt-in request, the
 * three bands that render its answer, and the token accounting readout. It
 * never starts a request on its own — the caller renders a button and invokes
 * `run` from its click handler.
 */
window.__ModuleLoader__.load({
	id: 'dsh-selection-reader',
	chunk: 'client.ai.js',
	factory(require) {
		const React = require('react');
		const h = React.createElement;

		function createAi(api, shared) {
			const { muted, divider } = shared;
			const section = {
				background: 'var(--dsw-alias-bg-layer-1)', border: divider,
				borderRadius: 8, marginTop: 10, padding: '8px 10px',
			};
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
			function usageText(usage) {
				if (usage === null || usage === undefined) return '';
				const input = count(usage.inputTokens ?? 0);
				const output = count(usage.outputTokens ?? 0);
				const total = usage.totalTokens === undefined ? null : count(usage.totalTokens);
				const text = api.t(total === null ? 'card.aiUsageNoTotal' : 'card.aiUsage')
					.replace('{total}', total ?? '').replace('{input}', input).replace('{output}', output);
				const cached = (usage.cacheReadTokens ?? 0) + (usage.cacheWriteTokens ?? 0);
				return cached === 0 ? text : text + ' · ' + api.t('card.aiCached').replace('{count}', count(cached));
			}

			function Pill({ children, title }) {
				return h('span', { style: pill, title }, children);
			}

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

			/** The trigger, labelled by its own state. */
			function AiButton({ ai, onClick }) {
				const label = ai.state === 'running' ? api.t('card.aiRunning')
					: ai.state === 'failed' ? api.t('card.aiRetry') : api.t('card.ai');
				return h('button', {
					type: 'button', className: 'sr-btn sr-text-btn', onClick, disabled: ai.state === 'running',
				}, label);
			}

			/**
			 * The answer block. Three bands, in reading order: title with the model
			 * and the copy action, the answer, then the usage line on its own — never
			 * beside the copy button, where it would look like the copied thing.
			 *
			 * `splitNote` separates the leading translation from the meaning note the
			 * word prompt puts in a second, blank-line-separated block.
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
				const usage = usageText(ai.usage);
				// The word prompt labels the two parts, so the split does not depend on
				// where the model put its line breaks.
				const answer = splitNote && ai.state === 'done' ? splitAnswer(ai.text) : null;
				const primary = answer === null ? plain(ai.text) : answer.primary;
				const note = answer === null ? '' : answer.note;
				return h('div', { style: section },
					h('div', { style: header },
						h('span', { style: { ...muted, fontWeight: 600 } }, api.t('card.ai')),
						ai.model ? h(Pill, { title: api.t('card.aiModel') }, ai.model) : null,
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
						: null);
			}

			return { useAiTranslation, AiSection, AiButton };
		}

		return { createAi };
	},
});
