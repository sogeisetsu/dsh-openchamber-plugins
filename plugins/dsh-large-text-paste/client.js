/**
 * dsh-large-text-paste — turn a large pasted plain-text block into a file attachment.
 *
 * Pasting a log, an error dump, or a whole document into the composer floods
 * the draft and then the conversation with one huge user bubble. This plugin
 * watches the composer's paste event: when the pasted plain text is large
 * (more than 2000 characters or more than 25 lines), it stops the native
 * insertion and applies the reader's preference:
 *
 *   - ask    (default): offer "Attach as file" / "Paste inline" above the card;
 *   - attach: build `pasted-context-N.txt` and add it to the draft attachments;
 *   - inline: do nothing, so the browser/editor paste behaves as before.
 *
 * An attachment travels the composer's own pipeline: the draft raises a File,
 * the existing background upload stores it, and the Host gives the model one
 * read-only path it can read on demand. The draft keeps only the file card, so
 * the input stays small.
 *
 * Feature originated in OpenChamber's composer (`largeTextPaste.ts`), adapted
 * to DSH's slot and input-action contracts.
 *
 * Version coupling: creating draft attachments is not on the public
 * `IConversation` face; this plugin feature-detects
 * `ctx.conversation.createDrafts` and degrades to inline insertion when a DSH
 * build does not expose it. Verified against DSH 0.2.2-rc.3.
 */

window.__ModuleLoader__.load({
	id: "dsh-large-text-paste",
	factory(require) {
		const React = require("react");
		const h = React.createElement;

		const NS = "largeTextPaste";
		const STYLE_SCOPE = "dsh-large-text-paste";
		const STORAGE_KEY = "dsh.large-text-paste.settings.v1";
		const DEFAULT_BEHAVIOR = "ask";
		const BEHAVIORS = ["ask", "attach", "inline"];
		const CHAR_THRESHOLD = 2000;
		const LINE_THRESHOLD = 25;
		const CARD_SELECTOR = "[data-composer-card]";
		const INPUT_SELECTOR = "[data-composer-input]";

		// ---------------------------------------------------------------------------
		// Locale
		// ---------------------------------------------------------------------------
		const DICTS = {
			en: {
				"choice.summary": "{chars} characters · {lines} lines",
				"choice.ariaLabel": "Large text pasted. Attach as a file or paste inline; Enter attaches, Escape pastes inline.",
				"choice.attach": "Attach as file",
				"choice.attachHint": "Save as pasted-context-N.txt and add it to the draft",
				"choice.inline": "Paste inline",
				"choice.inlineHint": "Insert the text into the composer",
				"settings.title": "Large paste",
				"settings.description": "When pasted plain text is large, attach it as a .txt file instead of filling the composer.",
				"settings.ariaLabel": "Large-text paste behavior",
				"settings.ask": "Ask every time",
				"settings.attach": "Always attach as file",
				"settings.inline": "Always paste inline",
				"notice.attachUnavailable": "The file attachment could not be added; the text was pasted inline instead.",
				"notice.insertFailed": "The pasted text could not be inserted. Paste it again.",
				"notice.unsupported": "This DSH build does not expose the draft-attachment API; the text was pasted inline.",
			},
			zh: {
				"choice.summary": "{chars} 字符 · {lines} 行",
				"choice.ariaLabel": "已粘贴大段文本。附加为文件或直接粘贴；Enter 附加，Esc 直接粘贴。",
				"choice.attach": "附加为文件",
				"choice.attachHint": "保存为 pasted-context-N.txt 并挂到草稿",
				"choice.inline": "直接粘贴",
				"choice.inlineHint": "把文本插入输入框",
				"settings.title": "大段粘贴",
				"settings.description": "粘贴的纯文本较大时，转成 .txt 文件附件，而不是塞满输入框。",
				"settings.ariaLabel": "大段文本粘贴行为",
				"settings.ask": "每次询问",
				"settings.attach": "总是附加为文件",
				"settings.inline": "总是直接粘贴",
				"notice.attachUnavailable": "附件添加失败，已改为直接粘贴。",
				"notice.insertFailed": "粘贴的文本没能插入，请重新粘贴。",
				"notice.unsupported": "当前 DSH 版本没有暴露草稿附件接口，已改为直接粘贴。",
			},
		};

		function fallbackDict() {
			let active = "";
			try {
				const snapshot = services.locale && services.locale.getLocale ? services.locale.getLocale() : null;
				active = typeof snapshot?.active === "string" ? snapshot.active : "";
			} catch {
				active = "";
			}
			return /^zh/i.test(active) ? DICTS.zh : DICTS.en;
		}

		function format(text, params) {
			if (text === undefined || params === undefined || params === null) return text;
			return text.replace(/\{(\w+)\}/g, (match, key) => (
				Object.prototype.hasOwnProperty.call(params, key) ? String(params[key]) : match
			));
		}

		function fallbackTranslate(key, params) {
			const dict = fallbackDict();
			return format(dict[key] ?? DICTS.en[key] ?? key, params);
		}

		/** Services and live lookups captured at apply(); components close over this record. */
		const services = {
			ctx: null,
			locale: null,
			translate: fallbackTranslate,
		};

		// ---------------------------------------------------------------------------
		// Preference store (browser-local, one small subscription list)
		// ---------------------------------------------------------------------------
		function normalizeBehavior(value) {
			return BEHAVIORS.includes(value) ? value : DEFAULT_BEHAVIOR;
		}

		function readStoredBehavior() {
			if (typeof localStorage === "undefined") return DEFAULT_BEHAVIOR;
			try {
				const raw = localStorage.getItem(STORAGE_KEY);
				if (raw === null) return DEFAULT_BEHAVIOR;
				const parsed = JSON.parse(raw);
				if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) return DEFAULT_BEHAVIOR;
				return normalizeBehavior(parsed.behavior);
			} catch {
				return DEFAULT_BEHAVIOR;
			}
		}

		let currentBehavior = readStoredBehavior();
		const behaviorListeners = new Set();

		function getBehavior() {
			return currentBehavior;
		}

		function emitBehavior() {
			for (const listener of [...behaviorListeners]) {
				try {
					listener();
				} catch {
					// one listener's failure must not strand the others
				}
			}
		}

		function setBehavior(next) {
			const normalized = normalizeBehavior(next);
			if (normalized === currentBehavior) return;
			currentBehavior = normalized;
			try {
				localStorage.setItem(STORAGE_KEY, JSON.stringify({ behavior: normalized }));
			} catch {
				// storage can be unavailable (private mode); the in-memory choice still applies
			}
			emitBehavior();
		}

		function syncBehaviorFromStorage() {
			const next = readStoredBehavior();
			if (next === currentBehavior) return;
			currentBehavior = next;
			emitBehavior();
		}

		function subscribeBehavior(listener) {
			behaviorListeners.add(listener);
			return () => {
				behaviorListeners.delete(listener);
			};
		}

		// ---------------------------------------------------------------------------
		// Paste analysis and attachment naming
		// ---------------------------------------------------------------------------
		function countLines(text) {
			return text.split(/\r\n|\r|\n/).length;
		}

		/** Whether one pasted plain-text block crosses either OpenChamber threshold (OR). */
		function isLargeText(text) {
			if (typeof text !== "string" || text.trim() === "") return false;
			if (text.length > CHAR_THRESHOLD) return true;
			return countLines(text) > LINE_THRESHOLD;
		}

		const nameCounters = new Map();

		/** Next display name in this session; attachments are stored by digest, so reuse is harmless. */
		function nextAttachmentName(sessionId) {
			const next = (nameCounters.get(sessionId) ?? 0) + 1;
			nameCounters.set(sessionId, next);
			return "pasted-context-" + String(next) + ".txt";
		}

		// ---------------------------------------------------------------------------
		// Styles (theme tokens only; copied rhythm from the composer chrome)
		// ---------------------------------------------------------------------------
		const STYLES = [
			`.${STYLE_SCOPE}-bar{`,
			"position:absolute;left:12px;bottom:calc(100% + 8px);z-index:2;",
			"display:flex;flex-direction:column;gap:8px;",
			"max-width:min(420px,calc(100% - 24px));padding:10px 12px;",
			"border:1px solid var(--dsw-alias-border-l2);border-radius:var(--dsw-radius-md);",
			"background:var(--dsw-alias-bg-layer-1);box-shadow:var(--dsw-elevation-panel);",
			"color:var(--dsw-alias-label-primary);font:inherit;font-size:12px;line-height:18px;",
			"pointer-events:auto;",
			"}",
			`.${STYLE_SCOPE}-summary{color:var(--dsw-alias-label-secondary);}`,
			`.${STYLE_SCOPE}-options{display:flex;flex-wrap:wrap;gap:8px;}`,
			`.${STYLE_SCOPE}-option{`,
			"display:inline-flex;align-items:center;justify-content:center;",
			"min-height:28px;padding:0 12px;",
			"border:1px solid var(--dsw-alias-border-l2);border-radius:var(--dsw-radius-sm);",
			"background:transparent;color:var(--dsw-alias-label-primary);",
			"font:inherit;font-size:12px;line-height:20px;cursor:pointer;",
			"}",
			`.${STYLE_SCOPE}-option[data-active='true']{`,
			"background:var(--dsw-alias-interactive-bg-hover);border-color:var(--dsw-alias-border-l3);font-weight:600;",
			"}",
			"@media (hover:hover){",
			`.${STYLE_SCOPE}-option:hover{background:var(--dsw-alias-interactive-bg-hover);}`,
			"}",
			`.${STYLE_SCOPE}-option:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:1px;}`,
			`.${STYLE_SCOPE}-row{`,
			"display:flex;align-items:center;gap:8px;padding:16px 0;",
			"border-bottom:0.5px solid var(--dsw-alias-border-l2);",
			"}",
			`.${STYLE_SCOPE}-rowText{flex:1;min-width:0;display:flex;flex-direction:column;gap:4px;padding-right:32px;}`,
			`.${STYLE_SCOPE}-title{font-size:14px;font-weight:400;line-height:22px;color:var(--dsw-alias-label-primary);}`,
			`.${STYLE_SCOPE}-desc{font-size:12px;font-weight:400;line-height:18px;color:var(--dsw-alias-label-tertiary);}`,
			`.${STYLE_SCOPE}-select{`,
			"flex:none;height:36px;min-width:150px;max-width:220px;padding:0 10px;",
			"border:0;border-radius:var(--dsw-radius-md);",
			"background:var(--dsw-alias-bg-module-platform);color:var(--dsw-alias-label-primary);",
			"font:inherit;font-size:14px;line-height:22px;cursor:pointer;",
			"}",
			`.${STYLE_SCOPE}-select:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:1px;}`,
		].join("");

		// ---------------------------------------------------------------------------
		// Shared helpers
		// ---------------------------------------------------------------------------
		let warnedUnsupported = false;

		function warnUnsupported() {
			if (warnedUnsupported) return;
			warnedUnsupported = true;
			console.warn("[dsh-large-text-paste] ctx.conversation.createDrafts is unavailable in this DSH build; large pastes stay inline.");
		}

		/** Resolve the live conversation service lazily, so a replaced service is never held stale. */
		function conversationService() {
			try {
				const ctx = services.ctx;
				if (!ctx || typeof ctx.get !== "function") return undefined;
				return ctx.get("conversation");
			} catch {
				return undefined;
			}
		}

		/** Surface one failure in the composer's own notice row when the session facade is reachable. */
		function notifyError(text, sessionId) {
			try {
				const ctx = services.ctx;
				if (ctx && sessionId !== undefined && ctx.sessions && typeof ctx.sessions.scope === "function") {
					const scope = ctx.sessions.scope(sessionId);
					const conversation = scope && typeof scope.get === "function" ? scope.get("conversation") : undefined;
					const facade = conversation && conversation.input ? conversation.input.for(scope) : undefined;
					if (facade && typeof facade.notify === "function") {
						facade.notify("error", text);
						return;
					}
				}
			} catch {
				// fall through to the console
			}
			console.warn("[dsh-large-text-paste] " + text);
		}

		// ---------------------------------------------------------------------------
		// Composer overlay: paste interception plus the ask choice bar
		// ---------------------------------------------------------------------------
		function LargeTextPasteOverlay(props) {
			const anchorRef = React.useRef(null);
			const barRef = React.useRef(null);
			const [pending, setPending] = React.useState(null);
			const pendingRef = React.useRef(null);
			const [active, setActive] = React.useState("attach");
			const activeRef = React.useRef("attach");
			const [behavior, setBehaviorState] = React.useState(getBehavior);
			const [, forceLocaleRender] = React.useReducer((value) => value + 1, 0);

			const useInputHook = props.useInput;
			const phase = useInputHook ? useInputHook((state) => state.phase) : "plain";

			// One latest-value cell keeps the long-lived native listeners free of
			// stale React closures.
			const latest = React.useRef({ props, behavior, phase });
			latest.current = { props, behavior, phase };

			// Follow the preference store and another window's edits.
			React.useEffect(() => {
				setBehaviorState(getBehavior());
				return subscribeBehavior(() => {
					setBehaviorState(getBehavior());
				});
			}, []);

			// Re-render localized copy when the reader switches language.
			React.useEffect(() => {
				const locale = services.locale;
				if (!locale || typeof locale.subscribe !== "function") return undefined;
				return locale.subscribe(forceLocaleRender);
			}, []);

			const t = services.translate;

			const showPending = (entry) => {
				pendingRef.current = entry;
				setPending(entry);
			};

			const hidePending = (entry) => {
				if (pendingRef.current === entry) {
					pendingRef.current = null;
					setPending(null);
				}
			};

			const setActiveOption = (value) => {
				activeRef.current = value;
				setActive(value);
			};

			const toggleActive = () => {
				setActiveOption(activeRef.current === "attach" ? "inline" : "attach");
			};

			/** Insert one pasted block through the public input actions, retrying at a fresh caret. */
			const insertInline = (entry) => {
				const actions = latest.current.props.inputActions;
				if (!actions || typeof actions.insertText !== "function") {
					notifyError(t("notice.insertFailed"), entry.sessionId);
					return;
				}
				let inserted = false;
				try {
					inserted = actions.insertText(entry.text, entry.span) === true;
				} catch {
					inserted = false;
				}
				if (!inserted) {
					try {
						const fresh = actions.captureInsertion();
						inserted = actions.insertText(entry.text, fresh) === true;
					} catch {
						inserted = false;
					}
				}
				if (!inserted) notifyError(t("notice.insertFailed"), entry.sessionId);
			};

			/** Register the pasted block as a draft file attachment; fall back to inline text. */
			const attachText = (entry) => {
				const sessionId = entry.sessionId;
				const conversation = conversationService();
				if (sessionId === undefined || !conversation || typeof conversation.createDrafts !== "function") {
					warnUnsupported();
					insertInline(entry);
					return;
				}
				let file;
				try {
					file = new File([entry.text], nextAttachmentName(sessionId), { type: "text/plain" });
				} catch {
					insertInline(entry);
					return;
				}
				let drafts;
				try {
					drafts = conversation.createDrafts(sessionId, [file], true);
				} catch {
					warnUnsupported();
					insertInline(entry);
					return;
				}
				const ids = Array.isArray(drafts) ? drafts.map((draft) => draft.id) : [];
				let accepted = false;
				try {
					const actions = latest.current.props.inputActions;
					accepted = actions !== undefined && actions.addAttachments(ids) === true;
				} catch {
					accepted = false;
				}
				if (accepted) return;
				try {
					if (typeof conversation.releaseDraftAttachments === "function") {
						conversation.releaseDraftAttachments(drafts);
					}
				} catch {
					// a failed release only leaks browser-owned state; the text still goes inline
				}
				notifyError(t("notice.attachUnavailable"), sessionId);
				insertInline(entry);
			};

			const settleInline = (entry) => {
				if (entry === null) return;
				hidePending(entry);
				insertInline(entry);
			};

			const settleAttach = (entry) => {
				if (entry === null) return;
				hidePending(entry);
				attachText(entry);
			};

			const resolveChoice = (entry) => {
				if (activeRef.current === "attach") settleAttach(entry);
				else settleInline(entry);
			};

			// The paste listener: one per mounted composer card, installed for the
			// component's lifetime.
			React.useEffect(() => {
				const anchor = anchorRef.current;
				if (anchor === null) return undefined;
				const card = anchor.closest(CARD_SELECTOR);
				if (card === null) return undefined;
				const onPaste = (event) => {
					// A previous offer always resolves first, so two pastes never share one bar.
					if (pendingRef.current !== null) settleInline(pendingRef.current);
					const editor = card.querySelector(INPUT_SELECTOR);
					if (editor === null || event.defaultPrevented) return;
					const path = typeof event.composedPath === "function" ? event.composedPath() : [];
					if (path.length > 0) {
						if (!path.includes(editor)) return;
					} else if (!(event.target instanceof Node) || !editor.contains(event.target)) {
						return;
					}
					const data = event.clipboardData;
					if (data === null || data === undefined) return;
					// File and image pastes keep the composer's own intake path.
					let hasFile = false;
					try {
						for (const item of data.items ?? []) {
							if (item.kind === "file") {
								hasFile = true;
								break;
							}
						}
					} catch {
						hasFile = false;
					}
					if (hasFile) return;
					let text = "";
					try {
						text = data.getData("text/plain") || "";
					} catch {
						return;
					}
					if (!isLargeText(text)) return;
					const current = latest.current;
					if (current.behavior === "inline") return;
					// The attachment path refuses while the input machine is busy, so leave
					// those pastes to the composer instead of swallowing the text.
					if (current.phase !== "plain") return;
					if (!current.props.inputActions || typeof current.props.inputActions.captureInsertion !== "function") return;
					let span;
					try {
						span = current.props.inputActions.captureInsertion();
					} catch {
						return;
					}
					if (!span || typeof span.start !== "number") return;
					event.preventDefault();
					event.stopPropagation();
					const entry = {
						text,
						span,
						chars: text.length,
						lines: countLines(text),
						sessionId: current.props.sessionId,
					};
					if (current.behavior === "attach") {
						attachText(entry);
						return;
					}
					setActiveOption("attach");
					showPending(entry);
				};
				card.addEventListener("paste", onPaste, true);
				return () => {
					card.removeEventListener("paste", onPaste, true);
				};
				// The handlers above read the latest cell, so the card binding is stable.
				// eslint-disable-next-line react-hooks/exhaustive-deps
			}, []);

			// While an offer is open, its keyboard and pointer gestures are captured
			// ahead of the editor so Enter/Escape/Tab really belong to the bar.
			React.useEffect(() => {
				if (pending === null) return undefined;
				const onKeyDown = (event) => {
					const entry = pendingRef.current;
					if (entry === null || event.isComposing) return;
					const key = event.key;
					if (event.ctrlKey || event.metaKey || event.altKey) {
						// A modifier shortcut acts on the draft, so the text lands first.
						if (key !== "Control" && key !== "Meta" && key !== "Alt" && key !== "Shift") settleInline(entry);
						return;
					}
					if (key === "Enter") {
						if (event.shiftKey) {
							settleInline(entry);
							return;
						}
						event.preventDefault();
						event.stopPropagation();
						resolveChoice(entry);
						return;
					}
					if (key === "Escape") {
						event.preventDefault();
						event.stopPropagation();
						settleInline(entry);
						return;
					}
					if (key === "Tab" || key === "ArrowLeft" || key === "ArrowRight") {
						event.preventDefault();
						event.stopPropagation();
						toggleActive();
						return;
					}
					const editKey = key.length === 1
						|| key === "Backspace" || key === "Delete"
						|| key === "ArrowUp" || key === "ArrowDown"
						|| key === "Home" || key === "End"
						|| key === "PageUp" || key === "PageDown";
					if (editKey) settleInline(entry);
				};
				const onPointerDown = (event) => {
					const entry = pendingRef.current;
					if (entry === null) return;
					const bar = barRef.current;
					const path = typeof event.composedPath === "function" ? event.composedPath() : [];
					if (bar !== null && (path.includes(bar) || bar.contains(event.target))) return;
					settleInline(entry);
				};
				document.addEventListener("keydown", onKeyDown, true);
				document.addEventListener("pointerdown", onPointerDown, true);
				return () => {
					document.removeEventListener("keydown", onKeyDown, true);
					document.removeEventListener("pointerdown", onPointerDown, true);
				};
				// eslint-disable-next-line react-hooks/exhaustive-deps
			}, [pending]);

			// A submission that locks the composer cannot take the text anymore.
			React.useEffect(() => {
				if (pending === null) return;
				if (phase === "plain") return;
				const entry = pendingRef.current;
				hidePending(entry);
				notifyError(t("notice.insertFailed"), entry === null ? undefined : entry.sessionId);
				// eslint-disable-next-line react-hooks/exhaustive-deps
			}, [phase, pending]);

			return h(
				React.Fragment,
				null,
				h("style", null, STYLES),
				h("div", { ref: anchorRef, hidden: true, "data-large-text-paste-anchor": "" }),
				pending !== null && h(
					"div",
					{
						ref: barRef,
						className: `${STYLE_SCOPE}-bar`,
						role: "group",
						"aria-label": t("choice.ariaLabel"),
						"data-large-text-paste-bar": ""
					},
					h("div", { className: `${STYLE_SCOPE}-summary` }, t("choice.summary", { chars: pending.chars, lines: pending.lines })),
					h(
						"div",
						{ className: `${STYLE_SCOPE}-options` },
						h(
							"button",
							{
								type: "button",
								className: `${STYLE_SCOPE}-option`,
								"data-active": active === "attach" ? "true" : "false",
								title: t("choice.attachHint"),
								onPointerDown: (event) => {
									event.preventDefault();
								},
								onClick: () => {
									setActiveOption("attach");
									resolveChoice(pendingRef.current);
								}
							},
							t("choice.attach")
						),
						h(
							"button",
							{
								type: "button",
								className: `${STYLE_SCOPE}-option`,
								"data-active": active === "inline" ? "true" : "false",
								title: t("choice.inlineHint"),
								onPointerDown: (event) => {
									event.preventDefault();
								},
								onClick: () => {
									setActiveOption("inline");
									resolveChoice(pendingRef.current);
								}
							},
							t("choice.inline")
						)
					)
				)
			);
		}

		// ---------------------------------------------------------------------------
		// General-settings preference row
		// ---------------------------------------------------------------------------
		function PasteBehaviorRow() {
			const [behavior, setBehaviorState] = React.useState(getBehavior);
			const [, forceLocaleRender] = React.useReducer((value) => value + 1, 0);

			React.useEffect(() => {
				setBehaviorState(getBehavior());
				return subscribeBehavior(() => {
					setBehaviorState(getBehavior());
				});
			}, []);

			React.useEffect(() => {
				const locale = services.locale;
				if (!locale || typeof locale.subscribe !== "function") return undefined;
				return locale.subscribe(forceLocaleRender);
			}, []);

			const t = services.translate;
			return h(
				React.Fragment,
				null,
				h("style", null, STYLES),
				h(
					"div",
					{ className: `${STYLE_SCOPE}-row` },
					h(
						"div",
						{ className: `${STYLE_SCOPE}-rowText` },
						h("div", { className: `${STYLE_SCOPE}-title` }, t("settings.title")),
						h("div", { className: `${STYLE_SCOPE}-desc` }, t("settings.description"))
					),
					h(
						"select",
						{
							className: `${STYLE_SCOPE}-select`,
							"aria-label": t("settings.ariaLabel"),
							value: behavior,
							onChange: (event) => {
								const next = event.target.value;
								setBehavior(next);
								setBehaviorState(getBehavior());
							}
						},
						BEHAVIORS.map((value) => h(
							"option",
							{ key: value, value },
							t("settings." + value)
						))
					)
				)
			);
		}

		// ---------------------------------------------------------------------------
		// Module wiring
		// ---------------------------------------------------------------------------
		return {
			// `conversation` and `fileUpload` keep the package-internal draft-attachment
			// path (createDrafts -> ctx.fileUpload) available to this consumer context.
			inject: ["slots", "locale", "sessions", "conversation", "fileUpload"],
			apply(ctx) {
				services.ctx = ctx;
				services.locale = ctx.locale ?? null;
				try {
					ctx.locale.register(NS, DICTS);
				} catch {
					// dictionary registration must never block activation
				}
				try {
					const bound = ctx.locale.bind(NS);
					services.translate = (key, params) => {
						try {
							const text = bound(key, params);
							if (typeof text === "string" && text.length > 0 && text !== key) return text;
						} catch {
							// fall through to the bundled dictionary
						}
						return fallbackTranslate(key, params);
					};
				} catch {
					services.translate = fallbackTranslate;
				}

				// Another window's preference change reaches this page through storage.
				ctx.effect(() => {
					if (typeof window === "undefined" || typeof window.addEventListener !== "function") {
						return () => {};
					}
					const onStorage = (event) => {
						if (event.key !== null && event.key !== STORAGE_KEY) return;
						syncBehaviorFromStorage();
					};
					window.addEventListener("storage", onStorage);
					return () => {
						window.removeEventListener("storage", onStorage);
					};
				});

				ctx.slots.inject("conversation.input.overlay", () => ctx.slots.register({
					name: "conversation.input.overlay",
					id: "large-text-paste",
					order: 130,
				}, LargeTextPasteOverlay));

				ctx.slots.inject("settings.general.item", () => ctx.slots.register({
					name: "settings.general.item",
					id: "large-text-paste",
					order: 30,
				}, PasteBehaviorRow));
			}
		};
	}
});
