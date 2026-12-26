		/**
		 * Footer occupant for one finalized assistant message: the answer
		 * duration and a button that copies the closing answer as a PNG image.
		 */
		/** Clickable answer duration with a usage-panel-style timing breakdown. */
		function AnswerDuration({ durationMs, breakdown, translate }) {
			const [open, setOpen] = React.useState(false);
			const rootRef = React.useRef(null);
			const panelRef = React.useRef(null);
			const triggerRef = React.useRef(null);
			const idPart = String(React.useId()).replace(/[^\w-]/g, "");
			const anchorName = `--dsh-mtc-duration-${idPart}`;
			React.useEffect(() => {
				if (!open) return undefined;
				const close = () => setOpen(false);
				const onPointerDown = (event) => {
					const target = event.target;
					if (rootRef.current && target instanceof Node && rootRef.current.contains(target)) return;
					if (panelRef.current && target instanceof Node && panelRef.current.contains(target)) return;
					setOpen(false);
				};
				const onKeyDown = (event) => {
					if (event.key !== "Escape") return;
					setOpen(false);
					const trigger = triggerRef.current;
					if (trigger && typeof trigger.focus === "function") {
						try {
							trigger.focus();
						} catch {
							// focus restoration is best-effort
						}
					}
				};
				const onScroll = (event) => {
					const target = event.target;
					if (panelRef.current && target instanceof Node && panelRef.current.contains(target)) return;
					setOpen(false);
				};
				document.addEventListener("pointerdown", onPointerDown, true);
				document.addEventListener("keydown", onKeyDown, true);
				window.addEventListener("scroll", onScroll, true);
				window.addEventListener("resize", close);
				return () => {
					document.removeEventListener("pointerdown", onPointerDown, true);
					document.removeEventListener("keydown", onKeyDown, true);
					window.removeEventListener("scroll", onScroll, true);
					window.removeEventListener("resize", close);
				};
			}, [open]);

			const totalMs = Math.max(1000, durationMs);
			const units = {
				hourUnit: translate("duration.hourUnit"),
				minuteUnit: translate("duration.minuteUnit"),
				secondUnit: translate("duration.secondUnit")
			};
			const totalText = formatAnswerDuration(totalMs, units);
			const rows = formatDurationBreakdown(breakdown, units).map((row) => [
				translate(`durationPanel.${row.key}`),
				row.text,
				row.sub
			]);
			const panel = open
				? h(
					"div",
					{
						ref: panelRef,
						className: "dsh-mtc-duration-panel",
						role: "dialog",
						"aria-label": translate("durationPanel.title"),
						"data-dsh-mtc-duration-panel": "",
						style: { positionAnchor: anchorName }
					},
					h(
						"div",
						{ className: "dsh-mtc-duration-title" },
						h(
							"span",
							{ className: "dsh-mtc-duration-title-label" },
							h("span", {
								"aria-hidden": true,
								dangerouslySetInnerHTML: { __html: ICON_TIME }
							}),
							translate("durationPanel.title")
						),
						h("span", { className: "dsh-mtc-duration-title-value" }, totalText)
					),
					h("div", { className: "dsh-mtc-duration-rule", "aria-hidden": true }),
					h(
						"dl",
						{ className: "dsh-mtc-duration-details" },
						rows.flatMap(([label, value, sub], index) => [
							h(
								"dt",
								{ key: `dt-${index}`, className: sub ? "dsh-mtc-duration-sub" : undefined },
								label
							),
							h("dd", { key: `dd-${index}` }, value)
						])
					)
				)
				: null;
			return h(
				React.Fragment,
				null,
				h(
					"span",
					{ ref: rootRef, className: "dsh-mtc-duration-anchor", style: { anchorName } },
					h(
						"button",
						{
							ref: triggerRef,
							type: "button",
							className: "dsh-mtc-duration-trigger",
							"aria-haspopup": "dialog",
							"aria-expanded": open,
							"aria-label": `${translate("duration.label")} ${totalText}`,
							title: translate("duration.label"),
							"data-dsh-mtc-duration": "",
							onClick: () => setOpen((value) => !value)
						},
						h("span", {
							"aria-hidden": true,
							dangerouslySetInnerHTML: { __html: ICON_TIME }
						}),
						h(
							"span",
							{ className: "dsh-mtc-duration-label" },
							translate("duration.label")
						),
						h("span", { className: "dsh-mtc-duration-value" }, totalText)
					)
				),
				panel === null ? null : createPortal ? createPortal(panel, document.body) : panel
			);
		}

		/** Resolve the Client sessions service lazily, without a hard dependency. */
		function sessionsService() {
			const ctx = services.ctx;
			if (!ctx) return null;
			try {
				if (typeof ctx.get === "function") {
					const sessions = ctx.get("sessions");
					if (sessions !== undefined && sessions !== null) return sessions;
				}
			} catch {
				// an unavailable service leaves the snapshot timing as the fallback
			}
			try {
				const sessions = ctx.sessions;
				if (sessions !== undefined && sessions !== null) return sessions;
			} catch {
				// Property access requires an inject declaration; ctx.get is the optional path.
			}
			return null;
		}

		/** Resolve one Session's contiguous event window source. */
		function eventSourceFor(sessions, sessionId) {
			try {
				if (!sessions || typeof sessions.binding !== "function" || sessionId === undefined) return null;
				const binding = sessions.binding(sessionId);
				const source = binding && binding.eventSource;
				if (source
					&& typeof source.getSnapshot === "function"
					&& typeof source.subscribe === "function") {
					return source;
				}
			} catch {
				// an unavailable binding falls back to the Chat snapshot timing
			}
			return null;
		}

		/**
		 * Shared per-source cache of stream-derived token timings. Only durable
		 * Step and Assistant boundaries recompute it; transient live token rows
		 * leave the snapshot identity unchanged so mounted footers do not rerender
		 * on every streamed delta.
		 */
		const eventTimingStates = new WeakMap();
		const EMPTY_EVENT_TIMINGS = { turnTimings: new Map() };
		const TOKEN_TIMING_EVENT_TYPES = new Set(["step/start", "assistant/attempt", "assistant/message", "step/end"]);

		function eventTimingStateFor(source) {
			let state = eventTimingStates.get(source);
			if (state !== undefined) return state;
			state = {
				source,
				revision: null,
				snapshot: EMPTY_EVENT_TIMINGS,
				listeners: new Set(),
				unsubscribe: null
			};
			eventTimingStates.set(source, state);
			refreshEventTimingState(state);
			return state;
		}

		function sameTurnTimings(left, right) {
			if (left === right) return true;
			if (!left || !right || left.size !== right.size) return false;
			for (const [turn, timing] of left) {
				const other = right.get(turn);
				if (!other) return false;
				if (other.modelMs !== timing.modelMs || other.modelRecorded !== timing.modelRecorded
					|| other.ttftMs !== timing.ttftMs || other.ttftRecorded !== timing.ttftRecorded
					|| other.decodeMs !== timing.decodeMs || other.decodeRecorded !== timing.decodeRecorded
					|| other.decodeTokens !== timing.decodeTokens
					|| other.decodeTokenRecorded !== timing.decodeTokenRecorded) {
					return false;
				}
			}
			return true;
		}

		function refreshEventTimingState(state) {
			let window = null;
			try {
				window = state.source.getSnapshot();
			} catch {
				return false;
			}
			if (!window || window.revision === state.revision) return false;
			const change = window.change;
			if (change && change.kind === "append" && window.revision === state.revision + 1) {
				const entries = Array.isArray(change.entries) ? change.entries : [];
				const relevant = entries.some((entry) => {
					if (!entry || entry.type !== "event") return false;
					const event = entry.event;
					return event !== null && typeof event === "object"
						&& TOKEN_TIMING_EVENT_TYPES.has(event.type);
				});
				if (!relevant) {
					state.revision = window.revision;
					return false;
				}
			}
			const nextTimings = turnTokenTimingsFromEvents(window.entries);
			state.revision = window.revision;
			if (sameTurnTimings(state.snapshot.turnTimings, nextTimings)) return false;
			state.snapshot = { turnTimings: nextTimings };
			return true;
		}

		function subscribeEventTimingState(state, listener) {
			state.listeners.add(listener);
			if (state.unsubscribe === null) {
				state.unsubscribe = state.source.subscribe(() => {
					if (!refreshEventTimingState(state)) return;
					for (const item of [...state.listeners]) {
						try {
							item();
						} catch {
							// one broken footer listener must not block the others
						}
					}
				});
				refreshEventTimingState(state);
			}
			return () => {
				state.listeners.delete(listener);
				if (state.listeners.size === 0 && state.unsubscribe !== null) {
					try {
						state.unsubscribe();
					} catch {
						// the source may already be closed
					}
					state.unsubscribe = null;
				}
			};
		}

		/** Subscribe one footer to its turn's durable stream timings. */
		function useEventTurnTimings(sessions, sessionId, turnNumber) {
			const source = eventSourceFor(sessions, sessionId);
			const state = source === null ? null : eventTimingStateFor(source);
			const subscribe = React.useCallback((listener) => {
				if (state === null) return () => {};
				return subscribeEventTimingState(state, listener);
			}, [state]);
			const getSnapshot = React.useCallback(() => {
				if (state === null) return EMPTY_EVENT_TIMINGS;
				refreshEventTimingState(state);
				return state.snapshot;
			}, [state]);
			const snapshot = React.useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
			if (typeof turnNumber !== "number" || !snapshot || !snapshot.turnTimings) return null;
			return snapshot.turnTimings.get(turnNumber) || null;
		}

		function AnswerActions(props) {
			const messageId = props.messageId;
			const useChat = props.useChat;
			const translate = typeof props.t === "function" ? props.t : services.translate;
			const facts = useChat((snapshot) => answerFactsFor(snapshot, messageId));
			const answerKey = facts !== null && typeof facts.answerKey === "string" ? facts.answerKey : null;
			const durationMs = facts !== null && typeof facts.durationMs === "number" ? facts.durationMs : null;
			const breakdown = facts !== null && facts.breakdown ? facts.breakdown : null;
			const turnNumber = facts !== null && typeof facts.turnNumber === "number" ? facts.turnNumber : null;
			const eventTimings = useEventTurnTimings(sessionsService(), props.sessionId, turnNumber);
			const renderedBreakdown = mergeBreakdownTokenTimings(breakdown, eventTimings);
			const [state, setState] = React.useState("idle");
			const timerRef = React.useRef(null);
			const aliveRef = React.useRef(true);
			React.useEffect(() => {
				aliveRef.current = true;
				return () => {
					aliveRef.current = false;
					if (timerRef.current !== null) clearTimeout(timerRef.current);
				};
			}, []);
			const flash = (next) => {
				if (timerRef.current !== null) clearTimeout(timerRef.current);
				setState(next);
				timerRef.current = setTimeout(() => {
					timerRef.current = null;
					if (aliveRef.current) setState("idle");
				}, FLASH_MS);
			};
			const copy = () => {
				if (state === "busy" || !aliveRef.current) return;
				const clipboard = typeof window !== "undefined" ? window.navigator?.clipboard : null;
				if (
					!clipboard ||
					typeof clipboard.write !== "function" ||
					typeof ClipboardItem === "undefined" ||
					answerKey === null
				) {
					flash("err");
					return;
				}
				setState("busy");
				let blobPromise;
				try {
					blobPromise = waitForPaint().then(() => renderAnswerToPng(answerKey));
				} catch (error) {
					console.error(`[${PLUGIN}] answer image capture failed:`, error);
					flash("err");
					return;
				}
				void blobPromise.catch(() => {});
				let item;
				try {
					item = new ClipboardItem({ "image/png": blobPromise });
				} catch (error) {
					console.error(`[${PLUGIN}] answer image clipboard item failed:`, error);
					flash("err");
					return;
				}
				Promise.resolve(clipboard.write([item])).then(
					() => {
						if (aliveRef.current) flash("ok");
					},
					(error) => {
						console.error(`[${PLUGIN}] answer image copy failed:`, error);
						if (aliveRef.current) flash("err");
					}
				);
			};
			const labelKey = state === "busy" ? "copying" : state === "ok" ? "copied" : state === "err" ? "copyFailed" : "copyAnswerImage";
			const label = translate(labelKey);
			const icon = state === "busy" ? ICON_SPINNER : state === "ok" ? ICON_CHECK : state === "err" ? ICON_CROSS : ICON_IMAGE;
			return h(
				React.Fragment,
				null,
				h("button", {
					type: "button",
					className: "dsh-mtc-answer-btn",
					"data-state": state === "idle" ? undefined : state,
					"aria-busy": state === "busy" ? "true" : undefined,
					"aria-label": label,
					title: label,
					onClick: copy,
					dangerouslySetInnerHTML: { __html: icon }
				}),
				durationMs === null
					? null
					: h(AnswerDuration, { durationMs, breakdown: renderedBreakdown, translate })
			);
		}
