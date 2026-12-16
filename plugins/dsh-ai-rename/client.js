/**
 * dsh-ai-rename — Client half.
 *
 * Contributes one data action to the shared Session context menu. The menu
 * service owns both the sidebar row's right-click gesture and its ellipsis
 * button, so this single registration covers both surfaces. Availability is
 * probed only when a menu opens; generation runs on the Host and writes the
 * durable title there, after which the title projection refreshes the sidebar.
 *
 * The action's progress is projected onto the sidebar row through three seats:
 * the leading cell (quiet rows), a trailing copy for rows whose own status dot
 * occupies that cell, and the row hover card. None of them reuses DSH's
 * rotating running indicator; see the mark styles below.
 */

window.__ModuleLoader__.load({
	id: "dsh-ai-rename",
	factory(require) {
		const React = require("react");
		const h = React.createElement;
		const NS = "aiRename";
		const STATUS_PATH = "api/dsh-ai-rename/status";
		const GENERATE_PATH = "api/dsh-ai-rename/generate";

		const DICTS = {
			en: {
				menu: "AI rename",
				pending: "AI renaming…",
				success: "Session renamed",
				failed: "AI rename failed; the title was left unchanged.",
				unavailable: "AI rename unavailable",
				hintNoCompletedTurns: "No completed turns yet",
				hintNoModel: "No title model available",
				hintNotFound: "Session not found",
				hintFailed: "Temporarily unavailable",
				hintGenerateFailed: "Title generation failed; the title was left unchanged.",
				hintTokenLimit: "The title model ran out of output budget; try again.",
				hintProviderError: "The title model request failed.",
				hintEmptyOutput: "The title model returned no title; try again.",
				hintTimeout: "Title generation timed out.",
			},
			zh: {
				menu: "AI 重命名",
				pending: "正在 AI 重命名…",
				success: "会话已重命名",
				failed: "AI 重命名失败，原标题未改动。",
				unavailable: "暂不可用",
				hintNoCompletedTurns: "还没有已完成的轮次",
				hintNoModel: "没有可用的标题模型",
				hintNotFound: "找不到该会话",
				hintFailed: "暂时不可用",
				hintGenerateFailed: "标题生成失败，原标题未改动。",
				hintTokenLimit: "标题模型输出额度不足，请再试一次。",
				hintProviderError: "标题模型请求失败。",
				hintEmptyOutput: "标题模型没有返回标题，请再试一次。",
				hintTimeout: "标题生成超时。",
			},
		};
		const fallback = key => DICTS.en[key] ?? key;

		/** Tiny observable snapshot, sufficient for `observe` in a menu contribution. */
		function createStore(initial) {
			let value = initial;
			const listeners = new Set();
			return {
				getSnapshot: () => value,
				subscribe(listener) {
					listeners.add(listener);
					return () => { listeners.delete(listener); };
				},
				set(next) {
					if (Object.is(value, next)) return;
					value = next;
					for (const listener of [...listeners]) {
						try { listener(); } catch { /* a broken subscriber must not stop the rest */ }
					}
				},
			};
		}

		const status = createStore({});
		const pending = createStore({});
		/**
		 * Per-session rename outcome projected onto the sidebar row and its
		 * hover card: pulsing sparkle while generating, then a green check or a
		 * red mark. Cleared by a timer so the row returns to its normal state.
		 */
		const outcome = createStore({});
		const outcomeTimers = {};
		const SUCCESS_MARK_MS = 3000;
		const FAILURE_MARK_MS = 8000;
		const services = { locale: null, menus: null, translate: fallback };
		let sequence = 0;
		const currentRun = {};
		let alive = true;

		/**
		 * Start banner visible while a run is fresh. DSH's menu notice is a
		 * fixed 3s+1s toast with no dismiss API, so it outlives a generation
		 * that finishes sooner. This banner is driven by the run's own lifetime
		 * instead: shown when the action starts, cleared as soon as the run
		 * settles, and dropped on the same four-second window when it does not.
		 */
		const notice = createStore({ visible: false });
		let noticeTimer;
		const NOTICE_MS = 4000;

		/** Show the start banner, restarting its fallback lifetime. */
		function showNotice() {
			if (noticeTimer !== undefined) clearTimeout(noticeTimer);
			if (notice.getSnapshot().visible !== true) notice.set({ visible: true });
			noticeTimer = setTimeout(() => {
				noticeTimer = undefined;
				if (alive) notice.set({ visible: false });
			}, NOTICE_MS);
		}

		/** Hide the start banner early, once its run has already settled. */
		function hideNotice() {
			if (noticeTimer !== undefined) {
				clearTimeout(noticeTimer);
				noticeTimer = undefined;
			}
			if (notice.getSnapshot().visible === true) notice.set({ visible: false });
		}

		/** Write one row outcome and schedule its removal. */
		function setOutcome(sessionId, value, ttlMs) {
			const next = { ...outcome.getSnapshot() };
			if (value === null) delete next[sessionId];
			else next[sessionId] = { ...value };
			outcome.set(next);
			if (outcomeTimers[sessionId] !== undefined) {
				clearTimeout(outcomeTimers[sessionId]);
				delete outcomeTimers[sessionId];
			}
			if (ttlMs !== undefined && value !== null) {
				outcomeTimers[sessionId] = setTimeout(() => {
					delete outcomeTimers[sessionId];
					if (!alive) return;
					const cleared = { ...outcome.getSnapshot() };
					delete cleared[sessionId];
					outcome.set(cleared);
				}, ttlMs);
			}
		}

		/** Mark one result as failed and notify through the menu service when present. */
		function failOutcome(sessionId, message) {
			setOutcome(sessionId, { state: "failure", message }, FAILURE_MARK_MS);
			services.menus?.notify(message);
		}

		/** Graceful hint for a Host reason code. */
		function hint(reason) {
			switch (reason) {
				case "no-completed-turns": return services.translate("hintNoCompletedTurns");
				case "no-model": return services.translate("hintNoModel");
				case "not-found": return services.translate("hintNotFound");
				case "generate-failed": return services.translate("hintGenerateFailed");
				case "token-limit": return services.translate("hintTokenLimit");
				case "provider-error": return services.translate("hintProviderError");
				case "empty-output": return services.translate("hintEmptyOutput");
				case "timeout": return services.translate("hintTimeout");
				default: return services.translate("hintFailed");
			}
		}

		/** One GET per menu opening; an observed store update must not re-probe. */
		const probedSignals = new WeakSet();

		/** Probe availability for one menu opening; failures keep the action usable. */
		function probe(sessionId, signal) {
			if (probedSignals.has(signal)) return;
			probedSignals.add(signal);
			fetch(`${STATUS_PATH}?sessionId=${encodeURIComponent(sessionId)}`, { signal })
				.then(response => response.ok ? response.json() : Promise.reject(new Error("status")))
				.then(data => {
					if (!alive || signal.aborted) return;
					const verdict = {
						available: data.available === true,
						reason: typeof data.reason === "string" ? data.reason : undefined,
					};
					const previous = status.getSnapshot()[sessionId];
					if (previous && previous.available === verdict.available && previous.reason === verdict.reason) return;
					const next = { ...status.getSnapshot() };
					next[sessionId] = verdict;
					status.set(next);
				})
				.catch(() => { /* no verdict: leave the action enabled */ });
		}

		/** Run the Host operation; the sidebar row carries the visible progress. */
		async function rename(sessionId) {
			if (pending.getSnapshot()[sessionId] === true) return;
			const runId = ++sequence;
			currentRun[sessionId] = runId;
			const setPending = value => {
				const next = { ...pending.getSnapshot() };
				if (value) next[sessionId] = true;
				else delete next[sessionId];
				pending.set(next);
			};
			setPending(true);
			setOutcome(sessionId, { state: "pending" });
			// The row mark is persistent but small, and it can hand the leading
			// cell to the row's own running dot. The banner acknowledges the
			// start; it is bound to this run and disappears the moment the run
			// settles.
			showNotice();
			try {
				const response = await fetch(GENERATE_PATH, {
					method: "POST",
					headers: { "content-type": "application/json" },
					body: JSON.stringify({ sessionId, runId }),
				});
				const data = await response.json().catch(() => ({}));
				if (!alive || currentRun[sessionId] !== runId) return; // a newer run owns this session
				if (!response.ok || data.ok === false) {
					const message = data.error ? hint(data.error) : services.translate("failed");
					failOutcome(sessionId, message);
					return;
				}
				setOutcome(sessionId, { state: "success", message: data.title ?? "" }, SUCCESS_MARK_MS);
			} catch {
				if (alive && currentRun[sessionId] === runId) {
					const message = services.translate("failed");
					failOutcome(sessionId, message);
				}
			} finally {
				if (currentRun[sessionId] === runId) {
					setPending(false);
					// The start banner belongs to the whole in-flight set, so it
					// only goes away once the last run settles.
					if (Object.keys(pending.getSnapshot()).length === 0) hideNotice();
				}
			}
		}

		/** Label shared by the row marks and the hover-card line. */
		function outcomeLabel(mark) {
			if (mark.state === "pending") return services.translate("pending");
			if (mark.state === "failure") return mark.message || services.translate("failed");
			return services.translate("success");
		}

		/** Tone class shared by the row marks and the hover-card line. */
		function outcomeTone(mark) {
			return mark.state === "failure" ? "ar-failure" : mark.state === "success" ? "ar-success" : "ar-pending";
		}

		/**
		 * Two four-point stars, the AI-rename glyph. The row mark and the menu
		 * icon draw the same shape so the pulsing row indicator is recognisably
		 * this action, never the row's own status dot.
		 */
		function SparkleGlyph({ size }) {
			return h("svg", {
				viewBox: "0 0 20 20", fill: "none", "aria-hidden": "true", focusable: "false",
				style: { display: "block", width: size, height: size },
			},
				h("path", {
					d: "M9.3 2.5 10.8 6.7 15 8.2 10.8 9.7 9.3 13.9 7.8 9.7 3.6 8.2 7.8 6.7Z",
					stroke: "currentColor", "stroke-width": 1.25, "stroke-linejoin": "round",
				}),
				h("path", {
					d: "M15.1 12.2 15.7 14 17.5 14.6 15.7 15.2 15.1 17 14.5 15.2 12.7 14.6 14.5 14Z",
					stroke: "currentColor", "stroke-width": 1.1, "stroke-linejoin": "round",
				}));
		}

		/**
		 * Outcome glyph: a pulsing sparkle while generating, then a green check
		 * or a red mark. Deliberately not a spinning ring: DSH's own session
		 * status dot is a spinning ring, and the two running at once made the
		 * rename state unreadable.
		 */
		function OutcomeGlyph({ state, size = 13 }) {
			if (state === "pending") return h(SparkleGlyph, { size });
			return h("svg", { viewBox: "0 0 16 16", fill: "none", "aria-hidden": "true", focusable: "false",
				style: { display: "block", width: size, height: size } },
			state === "success"
				? h("path", { d: "M3.2 8.4l3 3 6.4-7", stroke: "currentColor", "stroke-width": 1.8, "stroke-linecap": "round", "stroke-linejoin": "round" })
				: h("path", { d: "M4.6 4.6l6.8 6.8M11.4 4.6l-6.8 6.8", stroke: "currentColor", "stroke-width": 1.8, "stroke-linecap": "round" }));
		}

		/**
		 * Sidebar-row mark for one seat.
		 *
		 * The leading 16px cell is the primary seat, but DSH does not mount
		 * `sidebar.session.row.leading` while the row's own status dot occupies
		 * that cell (the model streaming, a pending approval/question, an unread
		 * stop). The same mark is therefore also registered in the trailing
		 * seat, which keeps rendering regardless; `MARK_CSS` hides that trailing
		 * copy whenever the leading copy is mounted, so only one is ever shown.
		 */
		function createRenameMark(seat) {
			return function RenameMark({ sessionId }) {
				const marks = React.useSyncExternalStore(outcome.subscribe, outcome.getSnapshot);
				const mark = marks[sessionId];
				if (mark === undefined) return null;
				const label = outcomeLabel(mark);
				// The trailing copy sits after the time label, where the row is
				// denser than the leading cell; draw it one step larger so the
				// state reads without hunting for it.
				const glyphSize = seat === "trailing" ? (mark.state === "pending" ? 15 : 14) : 13;
				return h("span", {
					className: `ar-mark ${outcomeTone(mark)}`,
					"data-ar-seat": seat,
					title: label, "aria-label": label, role: "img",
				}, h(OutcomeGlyph, { state: mark.state, size: glyphSize }));
			};
		}

		/**
		 * Hover-card line with the same outcome spelled out. The trailing seat
		 * is hidden on hover, so this is what keeps the state readable while the
		 * pointer rests on the row (the common case right after picking the menu
		 * action).
		 */
		function RenameHoverLine({ sessionId }) {
			const marks = React.useSyncExternalStore(outcome.subscribe, outcome.getSnapshot);
			const mark = marks[sessionId];
			if (mark === undefined) return null;
			return h("div", { className: `ar-hover ${outcomeTone(mark)}` },
				h("span", { className: "ar-hover-glyph" }, h(OutcomeGlyph, { state: mark.state, size: 12 })),
				h("span", null, outcomeLabel(mark)));
		}

		/**
		 * Run-bound start banner. It reuses the toast surface tokens, but its
		 * lifetime follows the run instead of the fixed toast window: it stays
		 * only while at least one rename is in flight (capped at four seconds),
		 * so a fast generation does not leave a stale "AI renaming…" notice on
		 * screen.
		 */
		function RenameNotice() {
			const snapshot = React.useSyncExternalStore(notice.subscribe, notice.getSnapshot);
			if (snapshot.visible !== true) return null;
			return h("div", { className: "ar-notice", role: "status", "aria-live": "polite" },
				h("span", { className: "ar-notice-glyph", "aria-hidden": "true" }, h(SparkleGlyph, { size: 16 })),
				h("span", null, services.translate("pending")));
		}

		/**
		 * Mark styles and the seat de-duplication. The pulse is a slow
		 * opacity/scale breath rather than a rotation: the row's own running
		 * indicator is a rotating ring, and sharing that motion is exactly the
		 * ambiguity this mark must not repeat.
		 */
		const MARK_CSS = `
@keyframes ar-mark-pulse{0%,100%{opacity:.35;transform:scale(.84)}50%{opacity:1;transform:scale(1)}}
@keyframes ar-mark-pulse-strong{0%,100%{opacity:.55;transform:scale(.92)}50%{opacity:1;transform:scale(1.04)}}
.ar-mark{position:relative;display:inline-flex;align-items:center;justify-content:center;width:14px;height:14px;flex:0 0 auto;color:var(--dsw-alias-brand-primary)}
.ar-mark svg{transform-origin:center}
.ar-mark.ar-pending svg{animation:ar-mark-pulse 1.15s ease-in-out infinite}
/* The trailing copy is the one shown while the model streams; give it a soft
   brand halo and a stronger breath so it is not mistaken for a faint speck. */
.ar-mark[data-ar-seat="trailing"]{width:16px;height:16px}
.ar-mark[data-ar-seat="trailing"].ar-pending::before{content:"";position:absolute;inset:-1px;border-radius:50%;background:currentColor;opacity:.16}
.ar-mark[data-ar-seat="trailing"].ar-pending svg{animation:ar-mark-pulse-strong 1.15s ease-in-out infinite}
.ar-mark.ar-failure{color:var(--dsw-alias-state-error-primary)}
.ar-mark.ar-success{color:var(--dsw-alias-state-success-primary)}
/* Leading seat wins; the trailing copy exists only for rows whose own status
   dot occupies that seat, so never show both. */
[data-row-key^="session:"]:has(.ar-mark[data-ar-seat="leading"]) .ar-mark[data-ar-seat="trailing"]{display:none}
.ar-hover{display:flex;align-items:center;gap:8px;font-size:12px;line-height:20px;color:var(--dsw-alias-hovercard-label-tertiary)}
.ar-hover-glyph{display:inline-flex;flex:none;color:var(--dsw-alias-brand-primary)}
.ar-hover.ar-failure .ar-hover-glyph{color:var(--dsw-alias-state-error-primary)}
.ar-hover.ar-success .ar-hover-glyph{color:var(--dsw-alias-state-success-primary)}
/* Start banner: the built-in toast surface and metrics, so it reads as the
   same kind of feedback as DSH's own notices. */
@keyframes ar-notice-in{from{opacity:0;transform:translate(-50%,-6px)}to{opacity:1;transform:translate(-50%,0)}}
.ar-notice{position:fixed;top:40px;left:50%;z-index:1100;pointer-events:none;display:flex;align-items:center;gap:10px;width:max-content;max-width:min(640px,calc(100vw - 48px));padding:12px 16px;border-radius:var(--dsw-radius-lg);background:var(--dsw-alias-toast-bg);color:var(--dsw-alias-toast-label);font-size:14px;line-height:22px;box-shadow:var(--dsw-shadow-lv3);transform:translateX(-50%);animation:ar-notice-in 160ms ease-out}
.ar-notice-glyph{display:inline-flex;flex:none;color:var(--dsw-alias-brand-primary)}
@media (prefers-reduced-motion:reduce){.ar-mark.ar-pending svg,.ar-mark[data-ar-seat="trailing"].ar-pending svg{animation:none;opacity:1}.ar-notice{animation:none}}
`;

		function installStyles() {
			if (typeof document === "undefined") return () => {};
			const id = "dsh-ai-rename/mark.css";
			// A live plugin upgrade can mount this generation before the previous
			// generation is disposed, so an existing sheet may still hold the old
			// rules. Replace it instead of accepting it as final; the previous
			// generation's own cleanup removes only the element it created.
			document.querySelector(`style[data-plugin-css="${id}"]`)?.remove();
			const style = document.createElement("style");
			style.dataset.plugin = "dsh-ai-rename";
			style.dataset.pluginCss = id;
			style.textContent = MARK_CSS;
			document.head.appendChild(style);
			return () => { style.remove(); };
		}

		/** Thin outline sparkle icon for the menu row, matching the row mark. */
		function SparkleIcon() {
			return h(SparkleGlyph, { size: 16 });
		}

		return {
			inject: ["slots", "locale", "contextMenus"],
			apply(ctx) {
				services.locale = ctx.locale ?? null;
				services.menus = ctx.contextMenus ?? null;
				try {
					// ctx.effect owns the disposer, so disabling or upgrading the
					// bundle drops the old dictionary before the new generation registers.
					ctx.effect(() => ctx.locale.register(NS, DICTS), 'ai-rename: dictionaries');
				} catch { /* locale must not block activation */ }
				try {
					const bound = ctx.locale.bind(NS);
					services.translate = key => {
						try {
							const text = bound(key);
							// A dictionary registered by an earlier module generation may
							// not know a new key; `bind` then answers with the key itself.
							if (typeof text === "string" && text.length > 0 && text !== key) return text;
							return fallback(key);
						} catch { return fallback(key); }
					};
				} catch { services.translate = fallback; }

				ctx.effect(() => installStyles(), "ai-rename: mark styles");

				// Both mark seats share one registration shape.
				const registerMark = (slot, id, seat) => {
					ctx.slots.inject(slot, () =>
						ctx.slots.register({
							name: slot,
							id,
							order: 10,
						}, createRenameMark(seat))
					);
				};

				// Primary seat. DSH mounts this one only while the row's own
				// status occupies no cell, so it covers the quiet case.
				registerMark("sidebar.session.row.leading", "dsh-ai-rename.mark", "leading");

				// Fallback seat for the case that used to hide the state: the
				// model is streaming and the built-in rotating status dot owns the
				// leading cell. The trailing seat keeps rendering then; CSS hides
				// this copy whenever the leading one is mounted.
				registerMark("sidebar.session.row.trailing", "dsh-ai-rename.mark.trailing", "trailing");

				// The trailing seat is hidden while the row is hovered, which is
				// exactly where the pointer sits after picking the menu action.
				ctx.slots.inject("sidebar.session.row.hover", () =>
					ctx.slots.register({
						name: "sidebar.session.row.hover",
						id: "dsh-ai-rename.outcome",
						order: 10,
					}, RenameHoverLine)
				);

				// The start banner goes to the shell overlay rather than the menu
				// notice: it is run-bound, so a generation that finishes quickly
				// takes it away with it.
				ctx.slots.inject("shell.overlay", () =>
					ctx.slots.register({
						name: "shell.overlay",
						id: "dsh-ai-rename.notice",
						order: 50,
					}, RenameNotice)
				);

				ctx.slots.inject("contextMenu.icon", () =>
					ctx.slots.register({ name: "contextMenu.icon", key: "dsh-ai-rename.sparkle" }, SparkleIcon)
				);

				ctx.effect(() => {
					alive = true;
					return () => {
						alive = false;
						if (noticeTimer !== undefined) {
							clearTimeout(noticeTimer);
							noticeTimer = undefined;
						}
					};
				}, "ai-rename: lifetime");

				ctx.effect(() => ctx.contextMenus.register({
					id: "dsh-ai-rename.action",
					target: "session",
					order: 250,
					observe: () => [status, pending, services.locale].filter(Boolean),
					resolve(target, signal) {
						const sessionId = target.sessionId;
						if (sessionId === undefined || sessionId === "") return [];
						probe(sessionId, signal);
						const isPending = pending.getSnapshot()[sessionId] === true;
						const verdict = status.getSnapshot()[sessionId];
						const disabled = isPending || verdict?.available === false;
						let label;
						if (isPending) {
							label = services.translate("pending");
						} else if (verdict?.available === false) {
							label = `${services.translate("unavailable")}: ${hint(verdict.reason)}`;
						} else {
							label = services.translate("menu");
						}
						return [{
							id: "ai-rename",
							label,
							icon: { key: "dsh-ai-rename.sparkle" },
							disabled,
							failureLabel: services.translate("failed"),
							run: () => rename(sessionId),
						}];
					},
				}), "ai-rename: session menu action");
			},
		};
	}
});
