/**
 * Quote-comment staging for dsh-selection-tools.
 *
 * One staged comment is a reference chip in the session draft: the chip carries
 * a self-contained payload (base64url JSON: quote, comment, id), the dock row
 * above the composer is a projection over the draft's own occurrences, and the
 * model-visible text is produced by the codec at send time — a Markdown quote
 * block followed by a blank line and the comment. Because the draft holds the
 * payload, a persisted draft keeps working after a page reload with no plugin
 * memory involved, and the host's send lifecycle owns the clearing semantics
 * (an accepted message clears everything; a refused or failed send keeps the
 * draft, including these chips).
 *
 * Insert path (verified against DSH 0.2.2-rc.5 sources, and mirrored from the
 * installed dsh-large-text-paste / published dsh-selection-actions):
 *   sessions.scope(id).get('conversation').input.for(scope).insertReference(
 *     { source, ref, label, clipboardText }, span)
 * The span comes from `inputActions.captureInsertion()` — the composer caret in
 * detect coordinates, no arithmetic. The codec must live behind a registered
 * input-trigger source whose `name` equals the chip's `source`; serialize is
 * then called per occurrence on send, and a serialization failure blocks the
 * send while keeping the draft.
 *
 * Row edit/delete replaces or clears one chip through its detect span:
 * `inputActions.insertText('', span)` deletes, `insertReference(next, span)`
 * replaces. Detect coordinates treat every chip as one character while
 * `InputState.draft` is the clipboard projection, so the offset arithmetic only
 * holds while the draft carries no quote-shaped text — a quote chip expands
 * into `> ` lines there and `InputState` does not expose quotes. `hasQuotePollution`
 * gates every destructive row op on that condition: the feature hides instead
 * of ever deleting a wrong range. Editing re-reads the live snapshot and
 * re-locates the chip at submit time, so a stale snapshot can only fall back to
 * staging a fresh chip, never misaddress one.
 */
window.__ModuleLoader__.load({
	id: 'dsh-selection-tools',
	chunk: 'client.comments.js',
	factory(require) {
		const React = require('react');
		const h = React.createElement;

		/** Input-trigger source name; must equal every chip's `source` for serialize lookup. */
		const SRC = 'selection-tools-comment';
		/** Versioned ref prefix; lets rows and the codec recognise our chips. */
		const REF_PREFIX = 'stc1:';
		const LABEL_MAX = 40;
		const CLIPBOARD_MAX = 120;
		/** UserText node ID for the presentational hairline between sent quote blocks. */
		const DIVIDER_ID = 'selection-tools.quote-divider';
		const QUOTE_LINE_RE = /^ {0,3}>[^\r\n]*/gmu;
		const NEWLINE_RUN_RE = /(?:\r?\n){2,}/gu;

		function freshId() {
			return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
		}

		function toBase64Url(text) {
			const bytes = new TextEncoder().encode(text);
			let binary = '';
			for (const byte of bytes) binary += String.fromCharCode(byte);
			return btoa(binary).replace(/\+/gu, '-').replace(/\//gu, '_').replace(/=+$/u, '');
		}

		function fromBase64Url(encoded) {
			let body = encoded.replace(/-/gu, '+').replace(/_/gu, '/');
			while (body.length % 4 !== 0) body += '=';
			const binary = atob(body);
			const bytes = new Uint8Array(binary.length);
			for (let index = 0; index < binary.length; index++) bytes[index] = binary.charCodeAt(index);
			return new TextDecoder().decode(bytes);
		}

		function encodeRef(payload) {
			return REF_PREFIX + toBase64Url(JSON.stringify(payload));
		}

		/**
		 * Original-text offsets of block-boundary newline runs in a sent message.
		 * `blockFor` emits three newlines between comment blocks and before the typed
		 * body; native DSH quotes use two before a `>` line. Two newlines *after* a
		 * quote line are the quote-to-comment inline space, not a divider boundary.
		 */
		function dividerRanges(text) {
			const quotes = [];
			for (const match of text.matchAll(QUOTE_LINE_RE)) {
				quotes.push({ start: match.index, end: match.index + match[0].length });
			}
			if (quotes.length === 0) return [];
			const lastQuoteEnd = quotes[quotes.length - 1].end;
			const ranges = [];
			let bodyBoundary = false;
			for (const match of text.matchAll(NEWLINE_RUN_RE)) {
				const start = match.index;
				const end = start + match[0].length;
				const before = text.slice(0, start);
				const after = text.slice(end);
				if (before.trim() === '' || after.trim() === '') continue;
				if (/^ {0,3}>[^\r\n]/u.test(after)) {
					ranges.push({ start, end });
				} else if (!bodyBoundary && start >= lastQuoteEnd && match[0].length >= 3) {
					ranges.push({ start, end });
					bodyBoundary = true;
				}
			}
			return ranges;
		}

		/** Lower order than the built-in quote rule (-10) so same-start boundaries resolve to our divider node. */
		const quoteDividerRule = {
			id: DIVIDER_ID,
			order: -20,
			match(text, from) {
				for (const range of dividerRanges(text)) {
					if (range.start >= from) {
						return { id: DIVIDER_ID, start: range.start, end: range.end, data: { kind: 'divider' } };
					}
				}
				return undefined;
			},
		};

		/** Presentational hairline, rendered only inside sent user text. */
		function QuoteDivider() {
			return h('span', { className: 'sr-quote-divider', 'data-quote-divider': '', 'aria-hidden': 'true' });
		}

		/** Register the divider UserText rule and its slot node; both dispose with the plugin effect. */
		function createQuoteDivider(ctx) {
			ctx.effect(() => {
				const userText = ctx.uiConversation && ctx.uiConversation.userText;
				if (!userText || typeof userText.register !== 'function') return undefined;
				return userText.register(quoteDividerRule);
			}, 'selection-tools: quote divider rule');
			ctx.slots.inject('conversation.user.text.node', () => ctx.slots.register({
				name: 'conversation.user.text.node', key: DIVIDER_ID, priority: 100,
			}, QuoteDivider));
		}

		/** @returns `{ quote, comment, id, file? }` or undefined for anything unreadable. */
		function decodeRef(ref) {
			try {
				if (typeof ref !== 'string' || !ref.startsWith(REF_PREFIX)) return undefined;
				const payload = JSON.parse(fromBase64Url(ref.slice(REF_PREFIX.length)));
				if (payload === null || typeof payload !== 'object') return undefined;
				if (typeof payload.quote !== 'string' || typeof payload.comment !== 'string') return undefined;
				return {
					quote: payload.quote,
					comment: payload.comment,
					id: typeof payload.id === 'string' ? payload.id : '',
					file: typeof payload.file === 'string' && payload.file !== '' ? payload.file : undefined,
				};
			} catch {
				return undefined;
			}
		}

		function clip(text, max) {
			const value = String(text ?? '').replace(/\s+/gu, ' ').trim();
			return value.length > max ? value.slice(0, max - 1) + '…' : value;
		}

		/** Human-readable clipboard projection: what copy/paste and plain text carries. */
		function clipboardFor(ref) {
			const decoded = decodeRef(ref);
			if (decoded === undefined) return '[comment]';
			return '[' + clip(decoded.quote, 60) + '] ' + clip(decoded.comment, CLIPBOARD_MAX);
		}

		/**
		 * Model-visible text of one comment: every quote line prefixed, one blank
		 * line, then the comment, then three newlines. The transcript's quote
		 * rule displays a two-newline run beside a quote as an inline space and
		 * every further newline as a line break, so the third newline keeps the
		 * next staged comment's quote on its own line instead of running all
		 * comments together in one paragraph (the send trims the final block's
		 * trailing newlines). A comment that was staged from a file preview
		 * carries a provenance line naming the file, so the model never has to
		 * guess where the quote came from.
		 */
		function blockFor(ref) {
			const decoded = decodeRef(ref);
			if (decoded === undefined) throw new Error('selection-tools: unreadable comment reference');
			const quote = String(decoded.quote).replace(/\r\n?/gu, '\n');
			const body = quote.split('\n').map((line) => '> ' + line).join('\n');
			const comment = String(decoded.comment).trim();
			const provenance = typeof decoded.file === 'string' && decoded.file !== ''
				? '[评论位置: ' + decoded.file + ']\n'
				: '';
			return body + '\n\n' + provenance + comment + '\n\n\n';
		}

		/**
		 * The input-trigger source that owns the codec. Its candidate list is
		 * always empty, which the trigger menu renders as nothing (an all-empty
		 * menu even auto-closes), so registering it never adds a visible group.
		 */
		function createSource() {
			return {
				trigger: '@',
				name: SRC,
				showGroupTitle: false,
				candidates() {
					return Promise.resolve([]);
				},
				onPick() {
					return 'handled';
				},
				codec: {
					clipboardText(ref) {
						try {
							return clipboardFor(ref);
						} catch {
							return '[comment]';
						}
					},
					async serialize(ref) {
						return blockFor(ref);
					},
				},
			};
		}

		/**
		 * Resolve the per-session input facade. Same shape the installed
		 * dsh-large-text-paste uses; a missing service or an unretained session
		 * resolves to null and every op degrades to 'unavailable'.
		 */
		function inputFacade(sessions, sessionId) {
			try {
				const scope = sessions && typeof sessions.scope === 'function' ? sessions.scope(sessionId) : undefined;
				const conversation = scope && typeof scope.get === 'function' ? scope.get('conversation') : undefined;
				const input = conversation && conversation.input;
				const facade = input && typeof input.for === 'function' ? input.for(scope) : undefined;
				return facade && typeof facade.insertReference === 'function' ? facade : null;
			} catch {
				return null;
			}
		}

		/**
		 * Our chips as they sit in the draft, decoded, in draft order. The draft
		 * is the single source of truth: a chip the user deleted with Backspace
		 * simply stops producing a row.
		 */
		function commentRows(state) {
			if (!state || !Array.isArray(state.occurrences)) return [];
			const rows = [];
			for (const occurrence of state.occurrences) {
				if (occurrence === null || typeof occurrence !== 'object') continue;
				if (occurrence.source !== SRC || typeof occurrence.ref !== 'string') continue;
				if (!occurrence.ref.startsWith(REF_PREFIX)) continue;
				rows.push({
					offset: occurrence.offset,
					length: occurrence.length,
					ref: occurrence.ref,
					decoded: decodeRef(occurrence.ref),
				});
			}
			rows.sort((left, right) => left.offset - right.offset);
			return rows;
		}

		/**
		 * True when the draft's chip-free text carries quote-shaped lines. Quote
		 * chips expand into `> ` lines in the clipboard projection and are not
		 * listed in occurrences, so any such line breaks the detect-offset
		 * arithmetic below — including a plain `> ` line the user typed. Gating
		 * on this can only disable the row ops, never misaddress a span.
		 */
		function hasQuotePollution(state) {
			const draft = state && typeof state.draft === 'string' ? state.draft : '';
			const occurrences = Array.isArray(state?.occurrences) ? state.occurrences.slice() : [];
			occurrences.sort((left, right) => (left.offset | 0) - (right.offset | 0));
			let rest = '';
			let cursor = 0;
			for (const occurrence of occurrences) {
				const start = Math.max(cursor, occurrence.offset | 0);
				const end = Math.min(draft.length, (occurrence.offset | 0) + Math.max(0, occurrence.length | 0));
				rest += draft.slice(cursor, start);
				cursor = Math.max(cursor, end);
			}
			rest += draft.slice(cursor);
			return /^ {0,3}>/mu.test(rest);
		}

		/**
		 * Detect-coordinate span of one chip occurrence: every earlier chip
		 * collapses from its clipboard length to one character. Only valid while
		 * `hasQuotePollution` is false.
		 */
		function detectSpanOf(state, target) {
			const ordered = state.occurrences.slice().sort((left, right) => (left.offset | 0) - (right.offset | 0));
			let shrink = 0;
			for (const occurrence of ordered) {
				if ((occurrence.offset | 0) >= (target.offset | 0)) break;
				shrink += Math.max(0, (occurrence.length | 0) - 1);
			}
			const start = (target.offset | 0) - shrink;
			return { start, end: start + 1, draftRev: state.draftRev };
		}

		/**
		 * Detect-coordinate view of the composer draft: chips collapse to one
		 * placeholder character, and each chip's detect start is kept for source
		 * lookups. Used to decide what boundary sits directly before an insertion
		 * point (a prior comment chip already ends with its own trailing newlines).
		 */
		function detectViewOf(state) {
			const draft = typeof state?.draft === 'string' ? state.draft : '';
			const occurrences = Array.isArray(state?.occurrences) ? state.occurrences.slice() : [];
			occurrences.sort((left, right) => (left.offset | 0) - (right.offset | 0));
			const chips = [];
			let detect = '';
			let cursor = 0;
			for (const occurrence of occurrences) {
				const start = Math.max(cursor, occurrence.offset | 0);
				const end = Math.min(draft.length, (occurrence.offset | 0) + Math.max(0, occurrence.length | 0));
				detect += draft.slice(cursor, start);
				chips.push({ start: detect.length, source: occurrence.source });
				detect += '\uFFFC';
				cursor = Math.max(cursor, end);
			}
			detect += draft.slice(cursor);
			return { detect, chips };
		}

		/**
		 * Newline run needed before a staged comment chip so its `> quote` line
		 * starts its own block (and the boundary dividers exist):
		 *   - at the draft start, or directly after an earlier comment chip
		 *     (which already serializes with three trailing newlines): none;
		 *   - after two or more newlines: none;
		 *   - after one newline: one more;
		 *   - after any other character: two newlines.
		 * @returns the prefix string to insert before the chip.
		 */
		function commentPrefixFor(state, start) {
			const { detect, chips } = detectViewOf(state);
			const before = detect.slice(0, Math.max(0, start | 0));
			if (before === '') return '';
			if (before.endsWith('\uFFFC')) {
				const chip = chips.find((entry) => entry.start === before.length - 1);
				if (chip !== undefined && chip.source === SRC) return '';
			}
			if (/\r?\n\r?\n$/.test(before)) return '';
			if (/\r?\n$/.test(before)) return '\n';
			return '\n\n';
		}

		/** Per-session memory of decoded comments: ghost rows make an invisible
		 * chip's accidental Backspace deletion recoverable. */
		const commentCache = new Map();

		function ensureCache(sessionId) {
			let inner = commentCache.get(sessionId);
			if (inner === undefined) {
				inner = new Map();
				commentCache.set(sessionId, inner);
			}
			return inner;
		}

		/** Ids the user removed on purpose (× in a row); they never become ghosts. */
		const dismissedComments = new Map();

		function dismissedOf(sessionId) {
			let inner = dismissedComments.get(sessionId);
			if (inner === undefined) {
				inner = new Set();
				dismissedComments.set(sessionId, inner);
			}
			return inner;
		}

		/** Last observed submit phase per session: a completed send empties the
		 * draft on purpose, which must not read as an accidental deletion. */
		const lastPhase = new Map();

		/**
		 * Staging behaviour shared by the bubble and the dock. Every destructive
		 * op runs in the 'plain' phase only; anything else reports instead of
		 * acting.
		 */
		function createComments({ sessions }) {
			/**
			 * The queue-steering face. Only the session-scoped conversation service
			 * works here: `conversation` is a scope-addressed service, so its
			 * `updateQueue` throws on the root context ("requires a session
			 * scope") — the root branch that earlier versions preferred was the
			 * reason the gesture silently did nothing. This is the same face the
			 * host's own QueueDock Steer button uses.
			 */
			function conversationOf(sessionId) {
				try {
					const scope = sessions && typeof sessions.scope === 'function' ? sessions.scope(sessionId) : undefined;
					const conversation = scope && typeof scope.get === 'function' ? scope.get('conversation') : undefined;
					return conversation !== null && typeof conversation === 'object' && typeof conversation.updateQueue === 'function'
						? conversation : null;
				} catch {
					return null;
				}
			}

			/** Insert one comment chip at the composer caret. */
			async function stage({ sessionId, inputActions, quote, comment, file }) {
				const facade = inputFacade(sessions, sessionId);
				if (facade === null || !inputActions || typeof inputActions.captureInsertion !== 'function') return 'unavailable';
				const span = inputActions.captureInsertion();
				if (!span || typeof span.draftRev !== 'number') return 'unavailable';
				const payload = { id: freshId(), quote: String(quote ?? ''), comment: String(comment ?? ''), at: Date.now() };
				if (typeof file === 'string' && file !== '') payload.file = file;
				const ref = encodeRef(payload);
				const insert = { source: SRC, ref, label: clip(comment, LABEL_MAX), appearance: 'session', clipboardText: clipboardFor(ref) };
				const prefix = commentPrefixFor(facade.state.getSnapshot(), span.start);
				let target = span;
				if (prefix !== '') {
					if (typeof inputActions.insertText !== 'function') return 'unavailable';
					if (inputActions.insertText(prefix, { start: span.start, end: span.start, draftRev: span.draftRev }) !== true) return 'phase';
					const fresh = facade.state.getSnapshot();
					target = { start: span.start + prefix.length, end: span.end + prefix.length, draftRev: fresh.draftRev };
				}
				if (facade.insertReference(insert, target) !== true) return 'phase';
				// The host appends one separating space after a chip so typed text
				// never glues to a visible label; with chips hidden that space is the
				// only visible residue. Remove it when the arithmetic is trustworthy.
				try {
					const fresh = facade.state.getSnapshot();
					const occurrence = (fresh.occurrences ?? []).find((entry) => entry !== null && typeof entry === 'object' && entry.ref === ref);
					if (occurrence !== undefined && !hasQuotePollution(fresh)
						&& fresh.draft[occurrence.offset + occurrence.length] === ' ') {
						const chipStart = detectSpanOf(fresh, occurrence).start;
						inputActions.insertText('', { start: chipStart + 1, end: chipStart + 2, draftRev: fresh.draftRev });
					}
				} catch { /* the space is cosmetic; a failed cleanup is harmless */ }
				// Hand focus back to the composer: the editor overlay took it, and
				// without it the next Enter never reaches the composer's keymap.
				try { facade.focus(); } catch { /* best effort */ }
				return 'ok';
			}

			/** Delete one chip through its detect span. */
			function remove({ inputActions, state, target }) {
				if (!state || state.phase !== 'plain') return 'phase';
				if (!inputActions || typeof inputActions.insertText !== 'function') return 'unavailable';
				if (hasQuotePollution(state)) return 'polluted';
				return inputActions.insertText('', detectSpanOf(state, target)) === true ? 'ok' : 'phase';
			}

			/** Replace one chip's payload in place (edit). */
			function replace({ sessionId, state, target, quote, comment, file }) {
				if (!state || state.phase !== 'plain') return 'phase';
				const facade = inputFacade(sessions, sessionId);
				if (facade === null) return 'unavailable';
				if (hasQuotePollution(state)) return 'polluted';
				const payload = {
					id: target.decoded?.id || freshId(),
					quote: String(quote ?? ''),
					comment: String(comment ?? ''),
					at: Date.now(),
				};
				const source = target.decoded?.file;
				if (typeof file === 'string' && file !== '') payload.file = file;
				else if (typeof source === 'string' && source !== '') payload.file = source;
				const ref = encodeRef(payload);
				const insert = { source: SRC, ref, label: clip(comment, LABEL_MAX), appearance: 'session', clipboardText: clipboardFor(ref) };
				if (facade.insertReference(insert, detectSpanOf(state, target)) !== true) return 'phase';
				try { facade.focus(); } catch { /* best effort */ }
				return 'ok';
			}

			return { stage, remove, replace, conversationOf };
		}

		function sameSelectionRange(left, right) {
			return left !== null && right !== null
				&& left.startContainer === right.startContainer && left.startOffset === right.startOffset
				&& left.endContainer === right.endContainer && left.endOffset === right.endOffset;
		}

		function createCommentsUi({ api, shared, sessions, ops, commentStore }) {
			const { card, muted, divider } = shared;
			const selectionContext = typeof shared.selectionContext === 'function' ? shared.selectionContext : () => null;

			/** Force a re-render when the host language changes. */
			function useLocaleTick() {
				const [, bump] = React.useState(0);
				React.useEffect(() => {
					if (typeof api.onLocaleChange !== 'function') return undefined;
					return api.onLocaleChange(() => bump(n => n + 1));
				}, []);
			}

			/** The composer's InputState, read through the facade's snapshot store.
			 * A sending/submitting → plain transition clears the session's caches:
			 * the staged comments were just sent, so no ghost rows follow them. */
			function useInputState(sessionId) {
				const [state, setState] = React.useState(null);
				React.useEffect(() => {
					const facade = inputFacade(sessions, sessionId);
					if (facade === null) {
						setState(null);
						return undefined;
					}
					const read = () => {
						const fresh = facade.state.getSnapshot();
						const previous = lastPhase.get(sessionId) ?? null;
						lastPhase.set(sessionId, fresh.phase);
						if ((previous === 'sending' || previous === 'submitting') && fresh.phase === 'plain') {
							ensureCache(sessionId).clear();
							dismissedOf(sessionId).clear();
						}
						setState(fresh);
					};
					read();
					return facade.state.subscribe(read);
				}, [sessionId]);
				return state;
			}

			function useCommentEntry() {
				const [value, setValue] = React.useState(commentStore.get());
				React.useEffect(() => commentStore.subscribe(() => setValue(commentStore.get())), []);
				return value;
			}

			const EDITOR_WIDTH = 380;
			const EDITOR_MAX_HEIGHT = 280;

			/**
			 * The comment editor, in shell.overlay like the result card. Enter
			 * submits, Shift+Enter breaks a line, Escape cancels; IME composition
			 * never submits. A failed staging keeps the editor open with the reason.
			 */
			function CommentEditor() {
				const entry = useCommentEntry();
				useLocaleTick();
				const [text, setText] = React.useState('');
				const [error, setError] = React.useState('');
				const [busy, setBusy] = React.useState(false);
				const area = React.useRef(null);
				const box = React.useRef(null);

				React.useEffect(() => {
					if (entry === null) return undefined;
					setText(entry.comment ?? '');
					setError('');
					setBusy(false);
					const timer = setTimeout(() => area.current?.focus(), 0);
					const onKey = (event) => {
						if (event.key !== 'Escape') return;
						event.preventDefault();
						event.stopPropagation();
						commentStore.close();
					};
					const onDown = (event) => {
						const node = box.current;
						if (node !== null && node.contains(event.target)) return;
						commentStore.close();
					};
					document.addEventListener('keydown', onKey, true);
					document.addEventListener('pointerdown', onDown, true);
					return () => {
						clearTimeout(timer);
						document.removeEventListener('keydown', onKey, true);
						document.removeEventListener('pointerdown', onDown, true);
					};
				}, [entry === null ? null : entry.key]);

				if (entry === null) return null;

				const anchor = entry.rect ?? { left: window.innerWidth / 2, right: window.innerWidth / 2, top: 160, bottom: 160 };
				const vw = window.innerWidth;
				const vh = window.innerHeight;
				const left = Math.max(8, Math.min((anchor.left + anchor.right - EDITOR_WIDTH) / 2, vw - EDITOR_WIDTH - 8));
				const below = anchor.bottom + 10;
				const top = below + EDITOR_MAX_HEIGHT <= vh ? below : Math.max(8, anchor.top - EDITOR_MAX_HEIGHT - 10);

				const submit = async () => {
					if (busy) return;
					const value = text.trim();
					if (value === '') return;
					setBusy(true);
					setError('');
					let outcome;
					if (entry.id != null) {
						// Edit: re-read the live snapshot and re-locate the chip, so a
						// stale open-time snapshot can never misaddress the span. A chip
						// deleted while the editor was open falls back to staging fresh.
						const facade = inputFacade(sessions, entry.sessionId);
						const state = facade === null ? null : facade.state.getSnapshot();
						const row = state === null
							? null
							: commentRows(state).find((candidate) => candidate.decoded !== undefined && candidate.decoded.id === entry.id) ?? null;
						outcome = row === null
							? await ops.stage({
								sessionId: entry.sessionId, inputActions: entry.inputActions,
								quote: entry.quote, comment: value, file: entry.file,
							})
							: ops.replace({
								sessionId: entry.sessionId, state, target: row,
								quote: entry.quote, comment: value, file: entry.file,
							});
					} else {
						outcome = await ops.stage({
							sessionId: entry.sessionId, inputActions: entry.inputActions,
							quote: entry.quote, comment: value, file: entry.file,
						});
					}
					setBusy(false);
					if (outcome === 'ok') {
						commentStore.close();
						return;
					}
					setError(api.t(outcome === 'polluted' ? 'comment.errorPolluted'
						: outcome === 'phase' ? 'comment.errorPhase' : 'comment.errorUnavailable'));
				};

				const onKeyDown = (event) => {
					if (event.key !== 'Enter' || event.shiftKey) return;
					if (event.nativeEvent.isComposing || event.isComposing) return;
					event.preventDefault();
					void submit();
				};

				return h('div', {
					ref: box, role: 'dialog', 'aria-label': api.t('comment.title'),
					style: { left, pointerEvents: 'auto', position: 'fixed', top, zIndex: 100 },
				},
				h('div', { className: 'sr-card', style: { ...card, maxHeight: EDITOR_MAX_HEIGHT, overflowY: 'auto', width: EDITOR_WIDTH } },
					h('div', { style: { fontSize: 13, fontWeight: 600 } }, api.t('comment.title')),
					h('div', {
						style: { ...muted, marginTop: 6, display: '-webkit-box', WebkitBoxOrient: 'vertical', WebkitLineClamp: 2, overflow: 'hidden' },
					}, entry.quote),
					h('textarea', {
						ref: area, className: 'sr-comment-input', rows: 3,
						placeholder: api.t('comment.placeholder'),
						value: text, onChange: (event) => setText(event.target.value),
						onKeyDown,
						'aria-label': api.t('comment.title'),
					}),
					error !== '' ? h('div', { style: { ...muted, color: 'var(--dsw-alias-state-error-primary)', marginTop: 6 } }, error) : null,
					h('div', { style: { alignItems: 'center', display: 'flex', gap: 8, marginTop: 8, borderTop: divider, paddingTop: 8 } },
						h('span', { style: { ...muted, flex: 1 } }, api.t('comment.hint')),
						h('button', {
							type: 'button', className: 'sr-btn sr-text-btn', onClick: () => commentStore.close(),
						}, api.t('comment.cancel')),
						h('button', {
							type: 'button', className: 'sr-btn sr-btn-primary',
							disabled: text.trim() === '' || busy, onClick: () => void submit(),
						}, api.t('comment.submit')))));
			}

			/**
			 * The staged-comment rows above the composer: one narrow line per
			 * comment (quote excerpt · comment excerpt, ellipsized, full text on
			 * hover), scrolling after a few rows. The draft is the single source
			 * of truth: a chip the user deleted with Backspace simply stops
			 * producing a row.
			 */
			function CommentsDock(props) {
				useLocaleTick();
				const sessionId = props.sessionId;
				// Same availability check the host's own steer gesture uses.
				const steerable = typeof props.useSession === 'function'
					? props.useSession((s) => s === null || s === undefined
						? false
						: s.subagent === null || s.subagent.address?.mode === 'continuable')
					: true;
				const state = useInputState(sessionId);
				const [hint, setHint] = React.useState('');
				const [, forceRender] = React.useState(0);
				const hintTimer = React.useRef(0);
				React.useEffect(() => () => clearTimeout(hintTimer.current), []);
				const flash = (key) => {
					setHint(api.t(key));
					clearTimeout(hintTimer.current);
					hintTimer.current = setTimeout(() => setHint(''), 3200);
				};
				// OpenChamber-style second Enter: an empty draft while the session is
				// running is a host no-op, so the gesture steers the queue instead.
				// The gates keep every other Enter untouched: focus outside the
				// composer, a queue row's inline editor, an open trigger menu, typed
				// text, staged comment chips, or a busy machine all fall through.
				// The keydown here is a NATIVE event: `event.isComposing` is the
				// right read — `event.nativeEvent` does not exist on it.
				React.useEffect(() => {
					const onKey = (event) => {
						if (event.key !== 'Enter' || event.shiftKey || event.ctrlKey || event.metaKey || event.altKey) return;
						if (event.isComposing === true) return;
						try {
							const facade = inputFacade(sessions, sessionId);
							if (facade === null) return;
							const fresh = facade.state.getSnapshot();
							if (fresh === null || fresh.phase !== 'plain') return;
							if (typeof fresh.draft !== 'string' || fresh.draft.trim() !== '') return;
							if (Array.isArray(fresh.occurrences) && fresh.occurrences.length > 0) return;
							const rows = Array.isArray(fresh.queue) ? fresh.queue : [];
							if (rows.length === 0) return;
							const conversation = ops.conversationOf(sessionId);
							if (conversation === null) return;
							const active = document.activeElement;
							if (active === null || typeof active.closest !== 'function') return;
							if (active.closest('[data-composer-input]') === null) return;
							if (active.closest('[data-queue-dock]') !== null) return;
							if (document.querySelector('[data-trigger-menu]') !== null) return;
							if (steerable === false) return;
							event.preventDefault();
							event.stopPropagation();
							void (async () => {
								// Hub semantics: the session face stays silent for
								// converged errors (steer-unavailable, item not found)
								// and throws for real failures — stop at the first one.
								let failed = 0;
								for (const row of rows) {
									if (row === null || typeof row !== 'object' || row.id === undefined) continue;
									try {
										await conversation.updateQueue(row.id, { kind: 'steer' });
									} catch {
										failed += 1;
										break;
									}
								}
								if (failed > 0) flash('comment.steerFailed');
							})();
						} catch { /* leave Enter to the host */ }
					};
					document.addEventListener('keydown', onKey, true);
					return () => document.removeEventListener('keydown', onKey, true);
				}, [sessionId]);

				if (state === null) return null;
				const rows = commentRows(state);
				const dismissed = dismissedOf(sessionId);
				const cache = ensureCache(sessionId);
				// A completely empty draft means the chips left on purpose — a send
				// cleared it, or the user wiped it. Only a deletion that leaves other
				// content behind is an accidental loss worth a ghost row.
				const draftEmpty = typeof state.draft === 'string' && state.draft.trim() === ''
					&& Array.isArray(state.occurrences) && state.occurrences.length === 0;
				if (draftEmpty) {
					cache.clear();
					dismissed.clear();
				} else {
					for (const row of rows) {
						if (row.decoded !== undefined && row.decoded.id !== '') {
							cache.set(row.decoded.id, { quote: row.decoded.quote, comment: row.decoded.comment, file: row.decoded.file });
						}
					}
				}
				const ghosts = draftEmpty ? [] : [...cache.entries()]
					.filter(([id]) => !rows.some((row) => row.decoded !== undefined && row.decoded.id === id) && !dismissed.has(id));
				if (rows.length === 0 && ghosts.length === 0 && hint === '') return null;

				const editRow = (row, anchor) => {
					let rect = null;
					try {
						const box = anchor.getBoundingClientRect();
						rect = { left: box.left, top: box.top, right: box.right, bottom: box.bottom };
					} catch { /* placement falls back to centre */ }
					commentStore.open({
						key: row.ref + ':edit',
						id: row.decoded?.id ?? null,
						quote: row.decoded?.quote ?? '',
						comment: row.decoded?.comment ?? '',
						sessionId,
						inputActions: props.inputActions,
						rect,
					});
				};
				const removeRow = (row) => {
					const id = row.decoded !== undefined && row.decoded.id !== '' ? row.decoded.id : null;
					const wasDismissed = id !== null && dismissed.has(id);
					if (id !== null) dismissed.add(id);
					const outcome = ops.remove({ inputActions: props.inputActions, state, target: row });
					if (outcome === 'ok') return;
					if (id !== null && !wasDismissed) dismissed.delete(id);
					flash(outcome === 'polluted' ? 'comment.errorPolluted'
						: outcome === 'phase' ? 'comment.errorPhase' : 'comment.errorUnavailable');
				};
				const restore = async (id) => {
					const entry = cache.get(id);
					if (entry === undefined) return;
					const outcome = await ops.stage({
						sessionId, inputActions: props.inputActions, quote: entry.quote, comment: entry.comment, file: entry.file,
					});
					if (outcome === 'ok') cache.delete(id);
					else flash(outcome === 'polluted' ? 'comment.errorPolluted'
						: outcome === 'phase' ? 'comment.errorPhase' : 'comment.errorUnavailable');
				};

				return h('div', { className: 'sr-dock', role: 'list', 'aria-label': api.t('comment.dockTitle') },
					h('div', { className: 'sr-dock-head' },
						h('span', { className: 'sr-dock-title' }, api.t('comment.dockTitle')),
						h('span', { style: { flex: 1 } }),
						hint !== '' ? h('span', { className: 'sr-dock-hint' }, hint) : null),
					h('div', { className: 'sr-dock-rows' },
						rows.map((row) => {
							const decoded = row.decoded;
							const quote = decoded === undefined ? api.t('comment.broken') : decoded.quote;
							const comment = decoded === undefined ? row.ref : decoded.comment;
							const title = decoded === undefined
								? comment
								: (decoded.file !== undefined ? decoded.file + '\n' : '') + decoded.quote + '\n——\n' + decoded.comment;
							return h('div', { key: row.ref, className: 'sr-comment-row', role: 'listitem', title },
								h('span', { className: 'sr-comment-quote' }, quote),
								decoded === undefined ? null : h('span', { className: 'sr-comment-sep', 'aria-hidden': 'true' }, '·'),
								h('span', { className: 'sr-comment-text' }, comment),
								decoded === undefined ? null : h('button', {
									type: 'button', className: 'sr-btn sr-icon-btn',
									title: api.t('comment.edit'), 'aria-label': api.t('comment.edit'),
									onClick: (event) => editRow(row, event.currentTarget),
								}, '✎'),
								decoded === undefined ? null : h('button', {
									type: 'button', className: 'sr-btn sr-icon-btn',
									title: api.t('comment.remove'), 'aria-label': api.t('comment.remove'),
									onClick: () => removeRow(row),
								}, '×'));
						}),
						ghosts.map(([id, entry]) => h('div', {
							key: 'ghost:' + id, className: 'sr-comment-row sr-comment-ghost', role: 'listitem',
							title: entry.quote + '\n——\n' + entry.comment,
						},
							h('span', { className: 'sr-comment-quote' }, api.t('comment.ghost')),
							h('span', { className: 'sr-comment-sep', 'aria-hidden': 'true' }, '·'),
							h('span', { className: 'sr-comment-text' }, clip(entry.comment, 80)),
							h('button', {
								type: 'button', className: 'sr-btn sr-icon-btn',
								title: api.t('comment.restore'), 'aria-label': api.t('comment.restore'),
								onClick: () => void restore(id),
							}, '↺'),
							h('button', {
								type: 'button', className: 'sr-btn sr-icon-btn',
								title: api.t('comment.remove'), 'aria-label': api.t('comment.remove'),
								onClick: () => {
									dismissed.add(id);
									forceRender((value) => value + 1);
								},
							}, '×')))));
			}

			/**
			 * The Markdown preview has no host selection pipeline, so this
			 * component owns one: while a selection lives inside
			 * `[data-document-markdown]`, a small bar with 评论 and 翻译 floats
			 * beside it — the same select-then-act gesture the chat bar uses.
			 * Comments open the same editor and stage into the session composer;
			 * Translate opens the shared result card with the selection rect.
			 */
			function FileCommentAction(props) {
				useLocaleTick();
				const [pill, setPill] = React.useState(null);
				const pillRef = React.useRef(null);
				const dismissed = React.useRef(null);
				React.useLayoutEffect(() => {
					if (pill === null) return;
					const node = pillRef.current;
					if (node === null) return;
					const width = node.offsetWidth || 64;
					const height = node.offsetHeight || 28;
					const gap = 8;
					const vw = window.innerWidth;
					const vh = window.innerHeight;
					let left = pill.anchorX !== null ? pill.anchorX - width / 2 : pill.rect.right - width;
					left = Math.max(8, Math.min(left, vw - width - 8));
					let top = pill.rect.top - height - gap;
					if (top < 8) top = Math.min(pill.rect.bottom + gap, vh - height - 8);
					top = Math.max(8, top);
					node.style.left = left + 'px';
					node.style.top = top + 'px';
					node.style.visibility = 'visible';
				}, [pill]);
				React.useEffect(() => {
					let frame = 0;
					const qualify = () => {
						const selection = window.getSelection();
						if (selection === null || selection.rangeCount === 0 || selection.isCollapsed) return null;
						const range = selection.getRangeAt(0);
						const node = range.startContainer;
						const element = node.nodeType === Node.ELEMENT_NODE ? node : node.parentElement;
						if (element === null || element.closest('[data-document-markdown]') === null) return null;
						const text = String(selection.toString() ?? '').trim();
						if (text === '') return null;
						return { range, selection, text };
					};
					/** Place the pill above the selection block, like the chat bar; the
					 * mouse picks the horizontal spot, and a keyboard selection falls
					 * back to the selection's right edge. Flips below when there is no
					 * room above. */
					const update = (anchor) => {
						frame = 0;
						try {
							const qualified = qualify();
							if (qualified === null) {
								dismissed.current = null;
								setPill(null);
								return;
							}
							if (dismissed.current !== null && sameSelectionRange(dismissed.current, qualified.range)) {
								setPill(null);
								return;
							}
							dismissed.current = null;
							const union = qualified.range.getBoundingClientRect();
							if (union.width === 0 && union.height === 0) { setPill(null); return; }
							setPill({
								text: qualified.text,
								range: qualified.range.cloneRange(),
								rect: { left: union.left, top: union.top, right: union.right, bottom: union.bottom },
								anchorX: anchor !== null && typeof anchor.x === 'number' ? anchor.x : null,
							});
						} catch { setPill(null); }
					};
					const schedule = () => {
						// While a pointer drag is extending the selection the pill stays
						// hidden — the union rect keeps moving and the pill would jump.
						// It appears when the drag ends (pointerup anchors it at the
						// mouse) or for keyboard selections, which are discrete.
						if (dragging) return;
						if (frame !== 0) return;
						frame = requestAnimationFrame(() => update(null));
					};
					let dragging = false;
					const onUp = (event) => {
						dragging = false;
						update({ x: event.clientX, y: event.clientY });
					};
					const onDown = (event) => {
						const node = pillRef.current;
						if (node !== null && node.contains(event.target)) return;
						dragging = true;
						setPill(null);
					};
					const onKey = (event) => {
						if (event.key === 'Escape') setPill(null);
					};
					document.addEventListener('selectionchange', schedule, true);
					document.addEventListener('pointerup', onUp, true);
					document.addEventListener('pointerdown', onDown, true);
					document.addEventListener('keydown', onKey, true);
					window.addEventListener('scroll', schedule, true);
					window.addEventListener('resize', schedule);
					return () => {
						if (frame !== 0) cancelAnimationFrame(frame);
						document.removeEventListener('selectionchange', schedule, true);
						document.removeEventListener('pointerup', onUp, true);
						document.removeEventListener('pointerdown', onDown, true);
						document.removeEventListener('keydown', onKey, true);
						window.removeEventListener('scroll', schedule, true);
						window.removeEventListener('resize', schedule);
					};
				}, []);
				const openEditor = () => {
					if (pill === null) return;
					setPill(null);
					// Clear the page selection so the pill cannot re-qualify behind
					// the editor on the next selectionchange.
					try { window.getSelection()?.removeAllRanges(); } catch { /* keep the pill hidden regardless */ }
					commentStore.open({
						key: 'file:' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
						quote: pill.text,
						sessionId: props.sessionId,
						inputActions: props.inputActions,
						file: typeof props.absolutePath === 'string' ? props.absolutePath : undefined,
						rect: null,
					});
				};
				const translate = () => {
					if (pill === null) return;
					const value = pill.text.trim();
					if (value === '') { setPill(null); return; }
					const current = api.settings();
					const lookup = current.offlineDict ? api.lookup(value) : null;
					api.openCard(lookup
						? {
							kind: 'word',
							word: lookup.word, lemma: lookup.lemma, entry: lookup.entry, ipa: lookup.ipa,
							context: selectionContext(),
							sessionId: props.sessionId,
							rect: pill.rect,
						}
						: {
							kind: 'sentence',
							payload: { text: value, target: current.targetLanguage, sessionId: props.sessionId },
							rect: pill.rect,
						});
					dismissed.current = pill.range.cloneRange();
					setPill(null);
				};
				const translateOn = api.settings().translate !== false;
				return pill === null ? null : h('div', {
					ref: pillRef, 'data-selection-tools-file-bar': '',
					style: {
						alignItems: 'center', display: 'flex', gap: 6, left: '0px', pointerEvents: 'auto',
						position: 'fixed', top: '0px', visibility: 'hidden', zIndex: 9500,
					},
				},
				h('button', {
					type: 'button', className: 'sr-btn sr-floating',
					onPointerDown: event => event.preventDefault(),
					onClick: openEditor,
				}, api.t('comment.add')),
				translateOn ? h('button', {
					type: 'button', className: 'sr-btn sr-floating',
					onPointerDown: event => event.preventDefault(),
					onClick: translate,
				}, api.t('translate.add')) : null);
			}

			return { CommentEditor, CommentsDock, FileCommentAction };
		}

		return { createSource, createComments, createCommentsUi, createQuoteDivider };
	},
});
