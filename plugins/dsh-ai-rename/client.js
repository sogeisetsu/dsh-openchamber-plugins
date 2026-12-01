/**
 * dsh-ai-rename — Client half.
 *
 * Contributes one data action to the shared Session context menu. The menu
 * service owns both the sidebar row's right-click gesture and its ellipsis
 * button, so this single registration covers both surfaces. Availability is
 * probed only when a menu opens; generation runs on the Host and writes the
 * durable title there, after which the title projection refreshes the sidebar.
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
				generating: "Generating a title…",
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
				generating: "正在生成标题…",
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
		 * Per-session rename outcome shown on the sidebar row itself:
		 * spinning ring while generating, then a green check or a red mark.
		 * Cleared by a timer so the row returns to its normal state.
		 */
		const outcome = createStore({});
		const outcomeTimers = {};
		const services = { locale: null, menus: null, translate: fallback };
		let sequence = 0;
		const currentRun = {};
		let alive = true;

		/** Write one row outcome and schedule its removal. */
		function setOutcome(sessionId, value, ttlMs) {
			const next = { ...outcome.getSnapshot() };
			if (value === null) delete next[sessionId];
			else next[sessionId] = { ...value, at: Date.now() };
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
					setOutcome(sessionId, { state: "failure", message }, 8000);
					services.menus?.notify(message);
					return;
				}
				setOutcome(sessionId, { state: "success", message: data.title ?? "" }, 3000);
			} catch {
				if (alive && currentRun[sessionId] === runId) {
					const message = services.translate("failed");
					setOutcome(sessionId, { state: "failure", message }, 8000);
					services.menus?.notify(message);
				}
			} finally {
				if (currentRun[sessionId] === runId) setPending(false);
			}
		}

		/** Sidebar-row mark: spinning ring, then a green check or a red mark. */
		function RenameMark({ sessionId }) {
			const marks = React.useSyncExternalStore(outcome.subscribe, outcome.getSnapshot);
			const mark = marks[sessionId];
			if (mark === undefined) return null;
			const label = mark.state === "pending"
				? services.translate("pending")
				: mark.state === "failure"
					? (mark.message || services.translate("failed"))
					: services.translate("success");
			const tone = mark.state === "failure" ? "ar-failure" : mark.state === "success" ? "ar-success" : "ar-pending";
			return h("span", { className: `ar-mark ${tone}`, title: label, "aria-label": label, role: "img" },
				h("svg", { viewBox: "0 0 16 16", fill: "none", "aria-hidden": "true", focusable: "false",
					style: { display: "block", width: 13, height: 13 } },
				mark.state === "success"
					? h("path", { d: "M3.2 8.4l3 3 6.4-7", stroke: "currentColor", "stroke-width": 1.8, "stroke-linecap": "round", "stroke-linejoin": "round" })
					: mark.state === "failure"
						? h("path", { d: "M4.6 4.6l6.8 6.8M11.4 4.6l-6.8 6.8", stroke: "currentColor", "stroke-width": 1.8, "stroke-linecap": "round" })
						: h("circle", { cx: 8, cy: 8, r: 5.6, stroke: "currentColor", "stroke-width": 1.6,
							"stroke-linecap": "round", "stroke-dasharray": "26 8" })));
		}

		/** Row-mark styles; animation only while generating. */
		const MARK_CSS = `
@keyframes ar-mark-spin{to{transform:rotate(360deg)}}
.ar-mark{display:inline-flex;align-items:center;justify-content:center;width:14px;height:14px;flex:0 0 auto;color:var(--dsw-alias-brand-primary)}
.ar-mark.ar-pending svg{animation:ar-mark-spin 900ms linear infinite}
.ar-mark.ar-failure{color:var(--dsw-alias-state-error-primary)}
.ar-mark.ar-success{color:var(--dsw-alias-state-success-primary)}
`;

		function installStyles() {
			if (typeof document === "undefined") return () => {};
			const id = "dsh-ai-rename/mark.css";
			if (document.querySelector(`style[data-plugin-css="${id}"]`) !== null) return () => {};
			const style = document.createElement("style");
			style.dataset.plugin = "dsh-ai-rename";
			style.dataset.pluginCss = id;
			style.textContent = MARK_CSS;
			document.head.appendChild(style);
			return () => { style.remove(); };
		}

		/** Thin outline sparkle, matching the surrounding DSH menu glyphs. */
		function SparkleIcon() {
			return h(
				"svg",
				{
					viewBox: "0 0 20 20", fill: "none", "aria-hidden": "true", focusable: "false",
					style: { display: "block", width: 16, height: 16, color: "currentColor" },
				},
				h("path", {
					d: "M9.3 2.5 10.8 6.7 15 8.2 10.8 9.7 9.3 13.9 7.8 9.7 3.6 8.2 7.8 6.7Z",
					stroke: "currentColor", "stroke-width": 1.25, "stroke-linejoin": "round",
				}),
				h("path", {
					d: "M15.1 12.2 15.7 14 17.5 14.6 15.7 15.2 15.1 17 14.5 15.2 12.7 14.6 14.5 14Z",
					stroke: "currentColor", "stroke-width": 1.1, "stroke-linejoin": "round",
				}),
			);
		}

		return {
			inject: ["slots", "locale", "contextMenus"],
			apply(ctx) {
				services.locale = ctx.locale ?? null;
				services.menus = ctx.contextMenus ?? null;
				try { ctx.locale.register(NS, DICTS); } catch { /* locale must not block activation */ }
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

				ctx.slots.inject("sidebar.session.row.leading", () =>
					ctx.slots.register({
						name: "sidebar.session.row.leading",
						id: "dsh-ai-rename.mark",
						order: 10,
					}, RenameMark)
				);

				ctx.slots.inject("contextMenu.icon", () =>
					ctx.slots.register({ name: "contextMenu.icon", key: "dsh-ai-rename.sparkle" }, SparkleIcon)
				);

				ctx.effect(() => {
					alive = true;
					return () => { alive = false; };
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
						const label = isPending
							? services.translate("pending")
							: verdict?.available === false
								? `${services.translate("unavailable")}: ${hint(verdict.reason)}`
								: services.translate("menu");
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
