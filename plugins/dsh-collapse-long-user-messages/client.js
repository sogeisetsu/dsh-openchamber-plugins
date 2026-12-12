/**
 * dsh-collapse-long-user-messages — collapse long user message bubbles.
 *
 * DSH renders the user content stack through the `conversation.chat.user.content`
 * Factory. That Factory cannot be wrapped safely (a second definition of the same
 * name is rejected), and replacing it would mean reimplementing text, images,
 * file cards, references, and the shipped bubble. The additive chain seat
 * `conversation.chat.user.before` is rendered inside the same user row, so this
 * plugin uses it as an addressable marker and lets a small stylesheet clamp the
 * shipped user text span inside `[data-message-bubble]` to the configured number
 * of lines through the renderer's documented `[data-slot]` anchor. The component
 * measures the real overflow and owns the Show more / Show less control; it never
 * writes to the shipped bubble.
 *
 * The preference lives in General settings (`settings.general.item`) and is
 * stored in browser localStorage, matching the other feature-owned General rows.
 *
 * Feature originated in OpenChamber's collapsible user messages.
 */

window.__ModuleLoader__.load({
	id: "dsh-collapse-long-user-messages",
	factory(require) {
		const React = require("react");
		const h = React.createElement;
		const { useCallback, useEffect, useLayoutEffect, useReducer, useRef, useState } = React;

		const NS = "collapseLongUserMessages";
		const PLUGIN = "dsh-collapse-long-user-messages";
		const STYLE_SCOPE = PLUGIN;
		const BUBBLE_SELECTOR = "[data-message-bubble]";
		const ANCHOR_SELECTOR = '[data-slot="conversation.chat.user.before"]';
		const CONTENTS_STYLE = { display: "contents" };
		/** Steering rows do not receive the user chain seat; a small DOM controller marks them instead. */
		const STEERING_MARKER = "steering";
		const STEERING_BUBBLE_SELECTOR =
			'[data-chat-flow-kind="steering"] [data-message-bubble], ' +
			"[data-pending-steering] [data-message-bubble]";

		const SETTINGS_KEY = "dsh.collapse-long-user-messages.settings.v1";
		const MIN_LINES = 2;
		const MAX_LINES = 10;
		const DEFAULT_SETTINGS = Object.freeze({ enabled: true, maxLines: 2 });

		const DICTS = {
			en: {
				showMore: "Show more",
				showLess: "Show less",
				"settings.title": "Long user messages",
				"settings.description":
					"Collapse user messages longer than the selected number of lines. Short messages stay unchanged.",
				"settings.enabled": "Enable",
				"settings.linesLabel": "Lines",
				"settings.linesOption": "{n} lines",
				"settings.linesAria": "Lines before collapsing",
				"settings.linesHelpAria": "What the line count means",
				"settings.linesHelp":
					"How many lines a long user message keeps before it folds. The same number is both the folded height and the point where the Show more control appears; a message no longer than this keeps its normal height. It applies to messages longer than the chosen count, including /plan prompts.",
				"settings.enabledAria": "Enable long user message collapsing"
			},
			zh: {
				showMore: "展开",
				showLess: "收起",
				"settings.title": "长用户消息折叠",
				"settings.description":
					"超过所选行数的用户消息会折叠显示，可展开查看全文；短消息保持原样。",
				"settings.enabled": "启用",
				"settings.linesLabel": "折叠行数",
				"settings.linesOption": "{n} 行",
				"settings.linesAria": "折叠行数",
				"settings.linesHelpAria": "折叠行数是什么意思",
				"settings.linesHelp":
					"长消息在折叠前保留几行。这个数字既是折叠后的高度，也是出现「展开」控件的阈值；不超过这个行数的消息保持原样。它作用于超过所选行数的消息，/plan 这类提示同样适用。",
				"settings.enabledAria": "启用长用户消息折叠"
			}
		};

		/** Fallback dictionary that also expands `{name}` placeholders. */
		const fallbackTranslate = (key, params) => {
			let text = DICTS.en[key] ?? key;
			if (params && typeof text === "string") {
				for (const [name, value] of Object.entries(params)) {
					text = text.split(`{${name}}`).join(String(value));
				}
			}
			return text;
		};

		/** Locale face captured in `apply`; settings components receive no props. */
		const services = {
			locale: null,
			translate: fallbackTranslate
		};

		/** Prefer the slot-provided translator, then fall back to the module locale. */
		function makeTranslate(t) {
			if (typeof t !== "function") return services.translate;
			return (key, params) => {
				try {
					const text = t(key, params);
					if (typeof text === "string" && text.length > 0 && text !== key) return text;
				} catch {
					// fall through to the module dictionary
				}
				return services.translate(key, params);
			};
		}

		/** Stable chain election value: one marker per durable user row. */
		const MATCHED = Object.freeze({});

		let warnedMissingBubble = false;

		// ---------------------------------------------------------------------------
		// Preference store (browser-local, one small subscription list)
		// ---------------------------------------------------------------------------
		function normalizeMaxLines(value) {
			const number = typeof value === "number" ? value : Number(value);
			if (!Number.isInteger(number) || number < MIN_LINES || number > MAX_LINES) {
				return DEFAULT_SETTINGS.maxLines;
			}
			return number;
		}

		function normalizeSettings(value) {
			const source = typeof value === "object" && value !== null && !Array.isArray(value) ? value : {};
			return {
				enabled: typeof source.enabled === "boolean" ? source.enabled : DEFAULT_SETTINGS.enabled,
				maxLines: normalizeMaxLines(source.maxLines)
			};
		}

		function readStoredSettings() {
			if (typeof localStorage === "undefined") return { ...DEFAULT_SETTINGS };
			try {
				const raw = localStorage.getItem(SETTINGS_KEY);
				if (raw === null) return { ...DEFAULT_SETTINGS };
				return normalizeSettings(JSON.parse(raw));
			} catch {
				return { ...DEFAULT_SETTINGS };
			}
		}

		let currentSettings = readStoredSettings();
		const settingsListeners = new Set();

		function getSettings() {
			return currentSettings;
		}

		function emitSettings() {
			for (const listener of [...settingsListeners]) {
				try {
					listener();
				} catch {
					// one listener's failure must not strand the others
				}
			}
		}

		function writeStoredSettings(settings) {
			if (typeof localStorage === "undefined") return;
			try {
				localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
			} catch {
				// storage can be unavailable (private mode); the in-memory choice still applies
			}
		}

		function updateSettings(patch) {
			const next = normalizeSettings({ ...currentSettings, ...patch });
			if (next.enabled === currentSettings.enabled && next.maxLines === currentSettings.maxLines) return;
			currentSettings = next;
			writeStoredSettings(next);
			emitSettings();
		}

		function subscribeSettings(listener) {
			settingsListeners.add(listener);
			return () => {
				settingsListeners.delete(listener);
			};
		}

		function syncSettingsFromStorage() {
			const next = readStoredSettings();
			if (next.enabled === currentSettings.enabled && next.maxLines === currentSettings.maxLines) return;
			currentSettings = next;
			emitSettings();
		}

		// ---------------------------------------------------------------------------
		// The shipped bubble that belongs to this marker's user row
		// ---------------------------------------------------------------------------
		/**
		 * Walk up only as far as the first ancestor holding exactly one bubble.
		 * The marker sits inside the row; this never reaches another message's
		 * bubble (a user row owns exactly one).
		 * @param node - this marker's root element.
		 * @returns the row's bubble, or null when the attribute is unavailable.
		 */
		function findBubble(node) {
			let element = node;
			while (element && element !== document.body) {
				const bubbles = element.querySelectorAll(BUBBLE_SELECTOR);
				if (bubbles.length === 1) return bubbles[0];
				if (bubbles.length > 1) return null;
				element = element.parentElement;
			}
			return null;
		}

		/**
		 * The user text root inside the bubble. The shipped user text Factory
		 * renders one direct `span` with `display:contents`; clamping that span
		 * (instead of the padded bubble) clips whole lines without leaving a
		 * sliver of the next line inside the bubble's bottom padding.
		 * @param bubble - the shipped user bubble, or null.
		 * @returns the text span, or null for an attachment/extra-block-only message.
		 */
		function findText(bubble) {
			return bubble ? bubble.querySelector(":scope > span") : null;
		}

		/**
		 * Whether the row already shows attachments. An attachment-only message
		 * legitimately has no bubble, so it must not trigger the missing-bubble
		 * warning that points at a renamed DSH attribute.
		 * @param node - this marker's root element.
		 * @returns whether an attachment row is present in the owning row.
		 */
		function hasAttachmentRow(node) {
			let element = node;
			while (element && element !== document.body) {
				if (element.querySelector("[data-message-attachments]")) return true;
				element = element.parentElement;
			}
			return false;
		}

		/**
		 * The plugin stylesheet clamps the text span, so a taller scrollHeight than
		 * clientHeight means text is actually hidden. The one-pixel tolerance
		 * absorbs rounded layout values without hiding a short message's control.
		 * @param text - the shipped user text span.
		 * @returns whether the span currently hides content.
		 */
		function isTruncated(text) {
			return text.scrollHeight > text.clientHeight + 1;
		}

		// ---------------------------------------------------------------------------
		// Steering rows
		// ---------------------------------------------------------------------------
		// `/plan <message>` (and other steering submissions) call `agent.steer`
		// instead of creating a normal user node. The shipped steering renderer
		// deliberately does not consume `conversation.chat.user.before`, so the
		// React marker above cannot reach it. These rows still expose the same
		// `[data-message-bubble]` and text span, so a small DOM controller adds the
		// same marker/control without replacing the shipped renderer.
		let steeringObserver = null;
		let steeringScanFrame = null;
		let steeringRows = new WeakMap();
		const steeringControllers = new Set();

		function createSteeringFold(row, stack, bubble, text) {
			const marker = document.createElement("div");
			marker.dataset.dshUserFold = STEERING_MARKER;
			marker.style.display = "contents";
			stack.insertAdjacentElement("afterend", marker);

			let currentSettings = getSettings();
			let expanded = false;
			let overflowing = false;
			let button = null;
			let frame = null;
			let resizeObserver;
			let mutationObserver;

			const translate = makeTranslate();
			const cancelFrame = () => {
				if (frame !== null && typeof cancelAnimationFrame === "function") {
					cancelAnimationFrame(frame);
				}
				frame = null;
			};

			const render = () => {
				if (currentSettings.enabled && (overflowing || expanded)) {
					if (!button) {
						button = document.createElement("button");
						button.type = "button";
						button.className = `${STYLE_SCOPE}-toggle`;
						button.addEventListener("click", toggle);
						marker.appendChild(button);
					}
					button.textContent = translate(expanded ? "showLess" : "showMore");
					button.setAttribute("aria-expanded", expanded ? "true" : "false");
				} else if (button) {
					button.remove();
					button = null;
				}
				if (expanded) marker.dataset.expanded = "true";
				else delete marker.dataset.expanded;
			};

			const measure = () => {
				if (!currentSettings.enabled || expanded) return;
				const next = isTruncated(text);
				if (next === overflowing) return;
				overflowing = next;
				render();
			};

			const scheduleMeasure = () => {
				if (frame !== null) return;
				if (typeof requestAnimationFrame !== "function") {
					measure();
					return;
				}
				frame = requestAnimationFrame(() => {
					frame = null;
					measure();
				});
			};

			const toggle = () => {
				expanded = !expanded;
				render();
				if (!expanded) scheduleMeasure();
			};

			const unsubscribeSettings = subscribeSettings(() => {
				currentSettings = getSettings();
				if (!currentSettings.enabled) {
					expanded = false;
					overflowing = false;
				}
				render();
				if (currentSettings.enabled) scheduleMeasure();
			});

			let unsubscribeLocale = () => {};
			if (services.locale && typeof services.locale.subscribe === "function") {
				unsubscribeLocale = services.locale.subscribe(() => { render(); });
			}

			if (typeof ResizeObserver !== "undefined") {
				resizeObserver = new ResizeObserver(() => { scheduleMeasure(); });
				resizeObserver.observe(text);
			}
			if (typeof MutationObserver !== "undefined") {
				mutationObserver = new MutationObserver(() => { scheduleMeasure(); });
				mutationObserver.observe(text, { subtree: true, childList: true, characterData: true });
			}
			const onWindowResize = () => { scheduleMeasure(); };
			window.addEventListener("resize", onWindowResize, { passive: true });

			render();
			scheduleMeasure();

			return {
				row,
				text,
				destroy() {
					cancelFrame();
					unsubscribeSettings();
					unsubscribeLocale();
					resizeObserver?.disconnect();
					mutationObserver?.disconnect();
					window.removeEventListener("resize", onWindowResize);
					button?.remove();
					button = null;
					marker.remove();
				}
			};
		}

		function scanSteering() {
			for (const controller of [...steeringControllers]) {
				if (!controller.row.isConnected) {
					controller.destroy();
					steeringControllers.delete(controller);
					steeringRows.delete(controller.row);
				}
			}
			for (const bubble of document.querySelectorAll(STEERING_BUBBLE_SELECTOR)) {
				const stack = bubble.parentElement;
				const row = stack?.parentElement;
				if (!row || !row.isConnected) continue;
				const previous = steeringRows.get(row);
				if (previous) {
					if (previous.text.isConnected) continue;
					previous.destroy();
					steeringControllers.delete(previous);
					steeringRows.delete(row);
				}
				const existing = row.querySelector(`:scope > [data-dsh-user-fold="${STEERING_MARKER}"]`);
				if (existing) existing.remove();
				const text = findText(bubble);
				if (!text) continue;
				const controller = createSteeringFold(row, stack, bubble, text);
				steeringRows.set(row, controller);
				steeringControllers.add(controller);
			}
		}

		function scheduleSteeringScan() {
			if (steeringScanFrame !== null) return;
			if (typeof requestAnimationFrame !== "function") {
				scanSteering();
				return;
			}
			steeringScanFrame = requestAnimationFrame(() => {
				steeringScanFrame = null;
				scanSteering();
			});
		}

		function startSteeringObserver() {
			if (typeof document === "undefined" || typeof MutationObserver === "undefined") {
				return () => {};
			}
			const root = document.body ?? document.documentElement;
			if (!root) return () => {};
			scanSteering();
			steeringObserver = new MutationObserver(scheduleSteeringScan);
			steeringObserver.observe(root, { childList: true, subtree: true });
			return () => {
				steeringObserver?.disconnect();
				steeringObserver = null;
				if (steeringScanFrame !== null && typeof cancelAnimationFrame === "function") {
					cancelAnimationFrame(steeringScanFrame);
				}
				steeringScanFrame = null;
				for (const controller of [...steeringControllers]) controller.destroy();
				steeringControllers.clear();
				steeringRows = new WeakMap();
			};
		}

		// ---------------------------------------------------------------------------
		// The marker and its control
		// ---------------------------------------------------------------------------
		function UserMessageFold(props) {
			const rootRef = useRef(null);
			const textRef = useRef(null);
			const frameRef = useRef(null);
			const [overflowing, setOverflowing] = useState(false);
			const [expanded, setExpanded] = useState(false);
			const [settings, setSettings] = useState(getSettings);

			const enabled = settings.enabled;
			const maxLines = settings.maxLines;
			const translate = makeTranslate(props?.t);

			useEffect(() => subscribeSettings(() => {
				setSettings(getSettings());
			}), []);

			useEffect(() => {
				if (!enabled) {
					setExpanded(false);
					setOverflowing(false);
				}
			}, [enabled]);

			const cancelFrame = useCallback(() => {
				if (frameRef.current !== null && typeof cancelAnimationFrame === "function") {
					cancelAnimationFrame(frameRef.current);
				}
				frameRef.current = null;
			}, []);

			const measure = useCallback(() => {
				if (!enabled || expanded) return;
				const text = textRef.current;
				if (!text || !text.isConnected) return;
				const next = isTruncated(text);
				setOverflowing((current) => (current === next ? current : next));
			}, [enabled, expanded]);

			const scheduleMeasure = useCallback(() => {
				if (frameRef.current !== null) return;
				if (typeof requestAnimationFrame !== "function") {
					measure();
					return;
				}
				frameRef.current = requestAnimationFrame(() => {
					frameRef.current = null;
					measure();
				});
			}, [measure]);

			// Resolve the row's text span once and re-measure when its content,
			// width, or the configured line count changes. The marker and the slot
			// anchor are display:contents, so the control they carry is a flex item
			// of the shipped user row.
			useLayoutEffect(() => {
				if (!enabled) {
					textRef.current = null;
					return undefined;
				}
				const root = rootRef.current;
				const bubble = findBubble(root);
				const text = findText(bubble);
				if (!text) {
					if (!bubble && !hasAttachmentRow(root) && !warnedMissingBubble) {
						warnedMissingBubble = true;
						console.warn(
							`[${PLUGIN}] could not find the user message bubble (${BUBBLE_SELECTOR}); ` +
							"long messages will not be collapsed in this DSH build."
						);
					}
					return undefined;
				}
				textRef.current = text;
				scheduleMeasure();

				let resizeObserver;
				if (typeof ResizeObserver !== "undefined") {
					resizeObserver = new ResizeObserver(() => { scheduleMeasure(); });
					resizeObserver.observe(text);
				}
				let mutationObserver;
				if (typeof MutationObserver !== "undefined") {
					mutationObserver = new MutationObserver(() => { scheduleMeasure(); });
					mutationObserver.observe(text, { subtree: true, childList: true, characterData: true });
				}
				const onWindowResize = () => { scheduleMeasure(); };
				window.addEventListener("resize", onWindowResize, { passive: true });
				return () => {
					cancelFrame();
					resizeObserver?.disconnect();
					mutationObserver?.disconnect();
					window.removeEventListener("resize", onWindowResize);
				};
			}, [enabled, maxLines, scheduleMeasure, cancelFrame]);

			const toggle = useCallback(() => {
				setExpanded((current) => !current);
			}, []);

			return h(
				"div",
				{
					ref: rootRef,
					"data-dsh-user-fold": "",
					"data-expanded": expanded ? "true" : undefined,
					style: CONTENTS_STYLE
				},
				enabled && (overflowing || expanded)
					? h(
						"button",
						{
							type: "button",
							className: `${STYLE_SCOPE}-toggle`,
							"aria-expanded": expanded ? "true" : "false",
							onClick: toggle
						},
						translate(expanded ? "showLess" : "showMore")
					)
					: null
			);
		}

		// ---------------------------------------------------------------------------
		// General-settings preference row
		// ---------------------------------------------------------------------------
		/**
		 * The ⓘ bubble for one setting. It opens on hover or focus, pins on click
		 * for touch, and closes on Escape or an outside press. The popup is fixed
		 * to the viewport and clamped to it, so a narrow settings column cannot
		 * clip it the way an absolutely positioned bubble would.
		 */
		function InfoGlyph() {
			return h(
				"svg",
				{ width: 14, height: 14, viewBox: "0 0 16 16", "aria-hidden": "true", focusable: "false", fill: "none" },
				h("circle", { cx: 8, cy: 8, r: 6.4, stroke: "currentColor", strokeWidth: 1.3 }),
				h("path", { d: "M8 7.2v3.4", stroke: "currentColor", strokeWidth: 1.4, strokeLinecap: "round" }),
				h("circle", { cx: 8, cy: 5, r: 0.8, fill: "currentColor" })
			);
		}

		/** Grace period so a pointer crossing the gap between marker and bubble does not close it. */
		const INFO_CLOSE_DELAY_MS = 160;

		/**
		 * The repository's shared ⓘ control (see AGENTS.md): hover or focus opens a
		 * fixed-position bubble, a click pins it, Escape / outside press / scroll /
		 * resize close it. Fixed positioning keeps a scrolling settings column from
		 * clipping the copy.
		 */
		function InfoTip({ label, text }) {
			const [open, setOpen] = useState(false);
			const [pinned, setPinned] = useState(false);
			const [placement, setPlacement] = useState(null);
			const buttonRef = useRef(null);
			const tipRef = useRef(null);
			const closeTimer = useRef(0);

			const cancelClose = () => {
				if (closeTimer.current === 0) return;
				clearTimeout(closeTimer.current);
				closeTimer.current = 0;
			};

			const measure = () => {
				const button = buttonRef.current;
				if (button === null || typeof window === "undefined") return;
				const box = button.getBoundingClientRect();
				const width = Math.min(320, Math.max(200, window.innerWidth - 16));
				const left = Math.max(8, Math.min(box.right - width, window.innerWidth - width - 8));
				if (box.top > 200) setPlacement({ left, width, bottom: window.innerHeight - box.top + 8 });
				else setPlacement({ left, width, top: box.bottom + 8 });
			};

			const showTip = () => {
				cancelClose();
				measure();
				setOpen(true);
			};

			const scheduleClose = () => {
				if (pinned) return;
				cancelClose();
				closeTimer.current = setTimeout(() => {
					closeTimer.current = 0;
					setOpen(false);
				}, INFO_CLOSE_DELAY_MS);
			};

			const closeTip = () => {
				setPinned(false);
				setOpen(false);
			};

			useEffect(() => {
				if (!open) return undefined;
				const onKeyDown = (event) => {
					if (event.key !== "Escape") return;
					event.preventDefault();
					event.stopPropagation();
					closeTip();
				};
				const onPointerDown = (event) => {
					const target = event.target;
					if (buttonRef.current !== null && buttonRef.current.contains(target)) return;
					if (tipRef.current !== null && tipRef.current.contains(target)) return;
					closeTip();
				};
				const onViewportChange = () => { closeTip(); };
				document.addEventListener("keydown", onKeyDown, true);
				document.addEventListener("pointerdown", onPointerDown, true);
				window.addEventListener("scroll", onViewportChange, true);
				window.addEventListener("resize", onViewportChange);
				return () => {
					document.removeEventListener("keydown", onKeyDown, true);
					document.removeEventListener("pointerdown", onPointerDown, true);
					window.removeEventListener("scroll", onViewportChange, true);
					window.removeEventListener("resize", onViewportChange);
				};
			}, [open]);

			useEffect(() => () => {
				if (closeTimer.current !== 0) clearTimeout(closeTimer.current);
			}, []);

			return h(
				React.Fragment,
				null,
				h(
					"button",
					{
						ref: buttonRef,
						type: "button",
						className: `${STYLE_SCOPE}-info`,
						"aria-label": label,
						"aria-expanded": open ? "true" : "false",
						"aria-describedby": open ? "dsh-collapse-long-user-messages-info" : undefined,
						onPointerEnter: showTip,
						onPointerLeave: scheduleClose,
						onFocus: showTip,
						onBlur: scheduleClose,
						onClick: (event) => {
							event.preventDefault();
							if (open && pinned) {
								closeTip();
								return;
							}
							setPinned(true);
							showTip();
						}
					},
					h(InfoGlyph)
				),
				open && placement !== null && h(
					"div",
					{
						ref: tipRef,
						id: "dsh-collapse-long-user-messages-info",
						role: "tooltip",
						className: `${STYLE_SCOPE}-tip`,
						style: {
							left: placement.left + "px",
							width: placement.width + "px",
							...(placement.top === undefined ? { bottom: placement.bottom + "px" } : { top: placement.top + "px" })
						},
						onPointerEnter: showTip,
						onPointerLeave: scheduleClose
					},
					h("p", { style: { margin: 0 } }, text)
				)
			);
		}

		function FoldSettingsRow() {
			const [settings, setSettings] = useState(getSettings);
			const [, forceLocaleRender] = useReducer((value) => value + 1, 0);

			useEffect(() => subscribeSettings(() => {
				setSettings(getSettings());
			}), []);

			useEffect(() => {
				const locale = services.locale;
				if (!locale || typeof locale.subscribe !== "function") return undefined;
				return locale.subscribe(forceLocaleRender);
			}, []);

			const translate = services.translate;
			const lineOptions = [];
			for (let lines = MIN_LINES; lines <= MAX_LINES; lines += 1) lineOptions.push(lines);

			return h(
				"div",
				{ className: `${STYLE_SCOPE}-settingsRow` },
				h(
					"div",
					{ className: `${STYLE_SCOPE}-settingsText` },
					h("div", { className: `${STYLE_SCOPE}-settingsTitle` }, translate("settings.title")),
					h("div", { className: `${STYLE_SCOPE}-settingsDesc` }, translate("settings.description"))
				),
				h(
					"div",
					{ className: `${STYLE_SCOPE}-settingsControls` },
					h(
						"label",
						{ className: `${STYLE_SCOPE}-settingsCheck` },
						h("input", {
							type: "checkbox",
							checked: settings.enabled,
							"aria-label": translate("settings.enabledAria"),
							onChange: (event) => updateSettings({ enabled: event.target.checked })
						}),
						h("span", null, translate("settings.enabled"))
					),
					h(
						"label",
						{ className: `${STYLE_SCOPE}-settingsField` },
						h("span", null, translate("settings.linesLabel")),
						h(
							"select",
							{
								className: `${STYLE_SCOPE}-settingsSelect`,
								value: settings.maxLines,
								disabled: !settings.enabled,
								"aria-label": translate("settings.linesAria"),
								onChange: (event) => updateSettings({ maxLines: Number(event.target.value) })
							},
							lineOptions.map((lines) => h(
								"option",
								{ key: lines, value: lines },
								translate("settings.linesOption", { n: lines })
							))
						)
					),
					h(InfoTip, {
						label: translate("settings.linesHelpAria"),
						text: translate("settings.linesHelp")
					})
				)
			);
		}

		// ---------------------------------------------------------------------------
		// Styles
		// ---------------------------------------------------------------------------
		// The marker is a direct child of the renderer's `[data-slot]` anchor, which
		// is itself a direct child of the shipped user row. Clamping the user text
		// span from that structure keeps the rule scoped to rows this plugin
		// marked, and clips at the span's content edge instead of the bubble's
		// padding edge. The clamp rules are rebuilt when the preference changes.
		const TOGGLE_STYLES = [
			`.${STYLE_SCOPE}-toggle{`,
			"order:1;",
			"align-self:flex-end;",
			"margin:0 4px 0 0;",
			"padding:2px 6px;",
			"border:0;",
			"border-radius:var(--dsw-radius-sm);",
			"background:transparent;",
			"color:var(--dsw-alias-label-tertiary);",
			"font:inherit;",
			"font-size:var(--dsh-content-font-size-secondary,13px);",
			"line-height:calc(20px + var(--dsh-content-font-delta-secondary,0px));",
			"white-space:nowrap;",
			"cursor:pointer;",
			"}",
			"@media (hover:hover){",
			`.${STYLE_SCOPE}-toggle:hover{`,
			"color:var(--dsw-alias-label-secondary);",
			"background:var(--dsw-alias-interactive-bg-hover);",
			"text-decoration:underline;",
			"}",
			"}",
			`.${STYLE_SCOPE}-toggle:focus-visible{`,
			"outline:2px solid var(--dsw-alias-brand-primary);",
			"outline-offset:1px;",
			"}"
		].join("");

		const SETTINGS_ROW_STYLES = [
			`.${STYLE_SCOPE}-settingsRow{`,
			"display:flex;align-items:center;gap:16px;padding:16px 0;",
			"border-bottom:0.5px solid var(--dsw-alias-border-l2);",
			"flex-wrap:wrap;",
			"}",
			`.${STYLE_SCOPE}-settingsText{`,
			"flex:1 1 260px;min-width:0;display:flex;flex-direction:column;gap:4px;padding-right:12px;",
			"}",
			`.${STYLE_SCOPE}-settingsTitle{`,
			"font-size:14px;font-weight:400;line-height:22px;color:var(--dsw-alias-label-primary);",
			"}",
			`.${STYLE_SCOPE}-settingsDesc{`,
			"font-size:12px;font-weight:400;line-height:18px;color:var(--dsw-alias-label-tertiary);",
			"}",
			`.${STYLE_SCOPE}-settingsControls{`,
			"display:flex;align-items:center;gap:14px;flex-wrap:wrap;",
			"}",
			`.${STYLE_SCOPE}-settingsCheck{`,
			"display:inline-flex;align-items:center;gap:8px;",
			"font-size:13px;line-height:22px;color:var(--dsw-alias-label-primary);cursor:pointer;",
			"}",
			`.${STYLE_SCOPE}-settingsCheck input{`,
			"width:16px;height:16px;margin:0;accent-color:var(--dsw-alias-brand-primary);cursor:pointer;",
			"}",
			`.${STYLE_SCOPE}-settingsField{`,
			"display:inline-flex;align-items:center;gap:8px;",
			"font-size:13px;line-height:22px;color:var(--dsw-alias-label-secondary);",
			"}",
			`.${STYLE_SCOPE}-settingsSelect{`,
			"flex:none;height:36px;min-width:104px;max-width:180px;padding:0 10px;",
			"border:0;border-radius:var(--dsw-radius-md);",
			"background:var(--dsw-alias-bg-module-platform);color:var(--dsw-alias-label-primary);",
			"font:inherit;font-size:13px;line-height:22px;cursor:pointer;",
			"}",
			`.${STYLE_SCOPE}-settingsSelect:disabled{`,
			"opacity:.55;cursor:not-allowed;",
			"}",
			`.${STYLE_SCOPE}-settingsSelect:focus-visible{`,
			"outline:2px solid var(--dsw-alias-brand-primary);outline-offset:1px;",
			"}",
			`.${STYLE_SCOPE}-info{`,
			"flex:none;display:inline-flex;align-items:center;justify-content:center;",
			"width:22px;height:22px;padding:0;border:0;border-radius:50%;",
			"background:transparent;color:var(--dsw-alias-label-tertiary);cursor:pointer;",
			"}",
			"@media (hover:hover){",
			`.${STYLE_SCOPE}-info:hover{background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-primary);}`,
			"}",
			`.${STYLE_SCOPE}-info:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:1px;}`,
			`.${STYLE_SCOPE}-tip{`,
			"position:fixed;z-index:9500;box-sizing:border-box;padding:12px 14px;",
			"border:1px solid var(--dsw-alias-border-l2);border-radius:var(--dsw-radius-md);",
			"background:var(--dsw-alias-bg-layer-1);box-shadow:var(--dsw-elevation-panel);",
			"color:var(--dsw-alias-label-primary);font:inherit;font-size:12px;line-height:18px;",
			"}",
			`.${STYLE_SCOPE}-tip p{margin:0;}`,
			`.${STYLE_SCOPE}-settingsField{`,
			"display:inline-flex;align-items:center;gap:8px;",
			"font-size:13px;line-height:22px;color:var(--dsw-alias-label-secondary);",
			"}",
			`.${STYLE_SCOPE}-settingsSelect{`,
			"flex:none;height:36px;min-width:104px;max-width:180px;padding:0 10px;",
			"border:0;border-radius:var(--dsw-radius-md);",
			"background:var(--dsw-alias-bg-module-platform);color:var(--dsw-alias-label-primary);",
			"font:inherit;font-size:13px;line-height:22px;cursor:pointer;",
			"}",
			`.${STYLE_SCOPE}-settingsSelect:disabled{`,
			"opacity:.55;cursor:not-allowed;",
			"}",
			`.${STYLE_SCOPE}-settingsSelect:focus-visible{`,
			"outline:2px solid var(--dsw-alias-brand-primary);outline-offset:1px;",
			"}",
			`.${STYLE_SCOPE}-infoWrap{`,
			"position:relative;display:inline-flex;align-items:center;",
			"}",
			`.${STYLE_SCOPE}-info{`,
			"box-sizing:border-box;width:18px;height:18px;padding:0;",
			"display:inline-flex;align-items:center;justify-content:center;",
			"border:1px solid var(--dsw-alias-border-l2);border-radius:999px;",
			"background:transparent;color:var(--dsw-alias-label-tertiary);",
			"font:inherit;font-size:11px;line-height:1;cursor:help;",
			"}",
			`@media (hover:hover){.${STYLE_SCOPE}-info:hover{`,
			"border-color:var(--dsw-alias-border-l3);color:var(--dsw-alias-label-secondary);",
			"}}",
			`.${STYLE_SCOPE}-info:focus-visible{`,
			"outline:2px solid var(--dsw-alias-brand-primary);outline-offset:1px;",
			"}",
			`.${STYLE_SCOPE}-tip{`,
			"position:fixed;z-index:1200;box-sizing:border-box;",
			"padding:10px 12px;border-radius:var(--dsw-radius-md);",
			"border:1px solid var(--dsw-alias-border-l1);",
			"background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary);",
			"box-shadow:var(--dsw-elevation-panel);",
			"font-size:12px;font-weight:400;line-height:18px;white-space:normal;",
			"}"
		].join("");

		function buildClampStyles(maxLines) {
			return [
				`:has(> ${ANCHOR_SELECTOR} > [data-dsh-user-fold]) ${BUBBLE_SELECTOR} > span{`,
				"display:-webkit-box;",
				"-webkit-box-orient:vertical;",
				`-webkit-line-clamp:${maxLines};`,
				`line-clamp:${maxLines};`,
				"overflow:hidden;",
				"}",
				`:has(> ${ANCHOR_SELECTOR} > [data-dsh-user-fold][data-expanded="true"]) ${BUBBLE_SELECTOR} > span{`,
				"display:contents;",
				"-webkit-line-clamp:unset;",
				"line-clamp:unset;",
				"overflow:visible;",
				"}",
				// Put the control directly under the bubble and the shipped clock/copy
				// row after it. The row only has a control while the message overflows,
				// and `order` on the display:contents wrappers is inert otherwise.
				`:has(> ${ANCHOR_SELECTOR} > [data-dsh-user-fold]) > [data-clock]{order:2;}`,
				// Steering rows have no chain seat. Their marker is a direct child of
				// the shipped user row; the same clamp and clock placement apply.
				`:has(> [data-dsh-user-fold="${STEERING_MARKER}"]) ${BUBBLE_SELECTOR} > span{`,
				"display:-webkit-box;",
				"-webkit-box-orient:vertical;",
				`-webkit-line-clamp:${maxLines};`,
				`line-clamp:${maxLines};`,
				"overflow:hidden;",
				"}",
				`:has(> [data-dsh-user-fold="${STEERING_MARKER}"][data-expanded="true"]) ${BUBBLE_SELECTOR} > span{`,
				"display:contents;",
				"-webkit-line-clamp:unset;",
				"line-clamp:unset;",
				"overflow:visible;",
				"}",
				`:has(> [data-dsh-user-fold="${STEERING_MARKER}"]) > [data-clock]{order:2;}`
			].join("");
		}

		function buildStyles(settings) {
			return (settings.enabled ? buildClampStyles(settings.maxLines) : "") +
				TOGGLE_STYLES +
				SETTINGS_ROW_STYLES;
		}

		// ---------------------------------------------------------------------------
		// Module wiring
		// ---------------------------------------------------------------------------
		return {
			inject: ["slots", "locale"],
			apply(ctx) {
				services.locale = ctx.locale ?? null;
				try {
					ctx.effect(() => ctx.locale.register(NS, DICTS));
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

				let styleElement = null;
				const renderStyles = () => {
					if (styleElement) styleElement.textContent = buildStyles(getSettings());
				};
				try {
					ctx.effect(() => {
						styleElement = document.createElement("style");
						styleElement.dataset.dshPlugin = PLUGIN;
						(document.head ?? document.documentElement).appendChild(styleElement);
						renderStyles();
						const unsubscribe = subscribeSettings(renderStyles);
						return () => {
							unsubscribe();
							styleElement?.remove();
							styleElement = null;
						};
					});
				} catch {
					// a stylesheet failure leaves the feature inert, not broken
				}

				ctx.effect(() => {
					if (typeof window === "undefined" || typeof window.addEventListener !== "function") {
						return () => {};
					}
					const onStorage = (event) => {
						if (event.key !== null && event.key !== SETTINGS_KEY) return;
						syncSettingsFromStorage();
					};
					window.addEventListener("storage", onStorage);
					return () => {
						window.removeEventListener("storage", onStorage);
					};
				});

				ctx.effect(() => startSteeringObserver());

				try {
					ctx.slots.inject("conversation.chat.user.before", () =>
						ctx.slots.register(
							{
								name: "conversation.chat.user.before",
								select: () => MATCHED,
								locale: NS
							},
							UserMessageFold
						)
					);
				} catch {
					// an older Harness without this seat keeps the plugin inactive
				}
				try {
					ctx.slots.inject("settings.general.item", () =>
						ctx.slots.register(
							{
								name: "settings.general.item",
								id: "collapse-long-user-messages",
								order: 32
							},
							FoldSettingsRow
						)
					);
				} catch {
					// the folding feature still works with its defaults on older Harness builds
				}
			}
		};
	}
});
