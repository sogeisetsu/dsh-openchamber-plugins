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
 * The preference lives in Session preferences (`settings.general.group.display.item`)
 * and is stored in browser localStorage, matching the other feature-owned rows.
 *
 * Feature originated in OpenChamber's collapsible user messages.
 */

window.__ModuleLoader__.load({
	id: "dsh-collapse-long-user-messages",
	factory(require) {
		const React = require("react");
		const h = React.createElement;
		const { useCallback, useEffect, useLayoutEffect, useReducer, useRef, useState } = React;
		let createPortal = null;
		try {
			const reactDom = require("react-dom");
			if (reactDom && typeof reactDom.createPortal === "function") createPortal = reactDom.createPortal;
		} catch { /* keep the disclosure bubble inline when react-dom is unavailable */ }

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
		/**
		 * Question replies (`ask_user_question` answers) render through their own
		 * view: `[data-question-reply] > <bubbleWidth> > UserMessageBubble`. That
		 * bubble carries neither `data-message-bubble` nor the user text factory,
		 * so nothing in the seat-based path above can reach it.
		 */
		const REPLY_MARKER = "reply";
		const REPLY_ROW_SELECTOR = "[data-question-reply]";
		/**
		 * `/goal` command echoes render through the Goal-owned `command-input`
		 * Chat node: `[data-chat-flow-kind="command-input"]` wraps a
		 * `[data-command-input]` view whose bubble carries neither
		 * `data-message-bubble` nor the user chain seat. Its text is the same
		 * `conversation.user.text` Factory span a normal user row clamps, so the
		 * DOM controller can fold it wherever the Goal bar is shown — including
		 * while a goal is active and its continuation rounds are running.
		 */
		const GOAL_MARKER = "goal";
		const GOAL_ROW_SELECTOR = '[data-chat-flow-kind="command-input"]';
		const GOAL_VIEW_SELECTOR = "[data-command-input]";
		const GOAL_TEXT_SELECTOR = '[data-slot-factory="conversation.user.text"]';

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
					"How many lines a long user message keeps before it folds. The same number is both the folded height and the point where the Show more control appears; a message no longer than this keeps its normal height. It applies to messages longer than the chosen count, including /plan prompts and /goal command bubbles.",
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
					"长消息在折叠前保留几行。这个数字既是折叠后的高度，也是出现「展开」控件的阈值；不超过这个行数的消息保持原样。它作用于超过所选行数的消息，/plan 这类提示和 /goal 指令气泡同样适用。",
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

		/** Run a translator and fall back when it throws or has no entry for `key`. */
		function translateWith(t, key, params, fallback) {
			if (typeof t === "function") {
				try {
					const text = t(key, params);
					if (typeof text === "string" && text.length > 0 && text !== key) return text;
				} catch {
					// fall through to the fallback translator
				}
			}
			return fallback(key, params);
		}

		/** Prefer the slot-provided translator, then fall back to the module locale. */
		function makeTranslate(t) {
			if (typeof t !== "function") return services.translate;
			return (key, params) => translateWith(t, key, params, services.translate);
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
		 *
		 * The factory anchor is addressed by (a) the direct-child `span` the
		 * bubble has always carried and (b) its `data-slot-factory` attribute as
		 * a fallback, so a future release that nests the anchor one level deeper
		 * degrades to "no fold" instead of folding the wrong element.
		 * @param bubble - the shipped user bubble, or null.
		 * @returns the text span, or null for an attachment/extra-block-only message.
		 */
		function findText(bubble) {
			if (!bubble) return null;
			const direct = bubble.querySelector(":scope > span");
			if (direct) return direct;
			return bubble.querySelector('[data-slot-factory="conversation.user.text"]');
		}

		/**
		 * The clippable body of a question reply. A reply with questions renders a
		 * `<dl>` (one `dt`/`dd` pair per question); a free-text reply renders a
		 * single `<p>`. Both are block content, so the height cap below clips them.
		 * @param row - the `[data-question-reply]` row.
		 * @returns the body element, or null when the shipped structure differs.
		 */
		function findReplyContent(row) {
			const details = row.querySelector("dl");
			if (details) return details;
			const bubble = row.firstElementChild?.firstElementChild;
			return bubble?.querySelector("p") ?? null;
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
		// instead of creating a normal user node, and question replies render
		// through `[data-question-reply]` rather than the user text factory.
		// Neither shipped renderer consumes `conversation.chat.user.before`, so the
		// React marker above cannot reach them. A small DOM controller adds the
		// same marker/control instead of replacing the shipped renderers.
		let domObserver = null;
		let domScanFrame = null;
		let domRows = new WeakMap();
		const domControllers = new Set();

		/**
		 * Attach the fold control to one DOM-managed row.
		 * @param options.row - the shipped row that owns the content.
		 * @param options.mountPoint - the element the marker is inserted after; the
		 *   marker is `display:contents`, so the button becomes a row flex item.
		 * @param options.content - the element that is clipped and measured.
		 * @param options.markerName - this row kind's `data-dsh-user-fold` value.
		 * @param options.cap - optional height cap for block content; without it the
		 *   stylesheet's line clamp does the clipping.
		 * @returns the controller, or null when there is nothing to mount on.
		 */
		function createDomFold({ row, mountPoint, content, markerName, cap }) {
			if (!mountPoint || !mountPoint.isConnected || !content) return null;
			const marker = document.createElement("div");
			marker.dataset.dshUserFold = markerName;
			marker.style.display = "contents";
			mountPoint.insertAdjacentElement("afterend", marker);

			let settings = getSettings();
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
				// Block content is capped inline, before the overflow measurement, so
				// a collapsed reply reports truncation exactly like a clamped span.
				if (cap) cap.sync(settings.maxLines, settings.enabled && !expanded);
				if (settings.enabled && (overflowing || expanded)) {
					if (!button) {
						button = document.createElement("button");
						button.type = "button";
						button.className = markerName === REPLY_MARKER
							? `${STYLE_SCOPE}-toggle ${STYLE_SCOPE}-toggleEnd`
							: `${STYLE_SCOPE}-toggle`;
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
				if (!settings.enabled || expanded) return;
				if (cap) cap.sync(settings.maxLines, true);
				const next = isTruncated(content);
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
				settings = getSettings();
				if (!settings.enabled) {
					expanded = false;
					overflowing = false;
				}
				render();
				if (settings.enabled) scheduleMeasure();
			});

			let unsubscribeLocale = () => {};
			if (services.locale && typeof services.locale.subscribe === "function") {
				unsubscribeLocale = services.locale.subscribe(() => { render(); });
			}

			if (typeof ResizeObserver !== "undefined") {
				resizeObserver = new ResizeObserver(() => { scheduleMeasure(); });
				resizeObserver.observe(content);
			}
			if (typeof MutationObserver !== "undefined") {
				mutationObserver = new MutationObserver(() => { scheduleMeasure(); });
				mutationObserver.observe(content, { subtree: true, childList: true, characterData: true });
			}
			const onWindowResize = () => { scheduleMeasure(); };
			window.addEventListener("resize", onWindowResize, { passive: true });

			render();
			scheduleMeasure();

			return {
				row,
				content,
				destroy() {
					cancelFrame();
					unsubscribeSettings();
					unsubscribeLocale();
					resizeObserver?.disconnect();
					mutationObserver?.disconnect();
					window.removeEventListener("resize", onWindowResize);
					cap?.reset();
					button?.remove();
					button = null;
					marker.remove();
				}
			};
		}

		/**
		 * Cap a reply's block body at N measured lines.
		 *
		 * The cap is inline (this plugin owns the element) and is removed again on
		 * expand, on disable and on teardown. The ellipsis is placed by this function
		 * because the engine draws one only for its own line clamp.
		 * @param element - the reply body.
		 * @returns the cap controller: `sync(maxLines, collapsed)` and `reset()`.
		 */
		function createBodyCap(element) {
			let mode = null;
			let ellipsis = null;

			const dropEllipsis = () => {
				ellipsis?.remove();
				ellipsis = null;
				element.style.removeProperty("position");
			};

			/**
			 * Distance from the body's top to the top of the first line that must be
			 * hidden.
			 *
			 * Line boxes of one visual line are merged with a threshold derived from the
			 * measured line height (half a line), because neither a fixed 1px tolerance
			 * nor "does it overlap" is safe: a bold run beside normal text differs by a
			 * few pixels, while adjacent lines under a tight line-height overlap
			 * vertically. If that clustering still cannot see enough lines, the raw
			 * per-line rects are used, which are one rect per line in the common case.
			 * @param maxLines - the configured line budget.
			 * @returns `{ offset, right }`, or null when the body is not over budget.
			 */
			const hiddenLineOffset = (maxLines) => {
				// Only text nodes are measured. A range over the whole body also returns
				// the boxes of block children, and a `dt` that wraps two lines is one
				// 36px box — counting it as a "line" inflates the median height and makes
				// the clustering threshold swallow the next visual line.
				const rects = [];
				const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
				for (let node = walker.nextNode(); node !== null; node = walker.nextNode()) {
					// The cap's own ellipsis is positioned over the last visible line and
					// must not be measured as another text run.
					if (node.parentElement?.closest(`.${STYLE_SCOPE}-ellipsis`)) continue;
					if (!node.nodeValue || node.nodeValue.trim() === "") continue;
					const range = document.createRange();
					range.selectNodeContents(node);
					for (const rect of range.getClientRects()) {
						if (rect.height > 1) rects.push({ top: rect.top, bottom: rect.bottom, right: rect.right });
					}
					if (typeof range.detach === "function") range.detach();
				}
				if (rects.length === 0) return null;
				rects.sort((a, b) => a.top - b.top);
				const heights = rects.map((rect) => rect.bottom - rect.top).sort((a, b) => a - b);
				const median = heights[Math.floor(heights.length / 2)];
				const tolerance = Math.max(2, median * 0.5);
				const lines = [];
				for (const rect of rects) {
					const line = lines[lines.length - 1];
					if (line && rect.top - line.top < tolerance) {
						line.bottom = Math.max(line.bottom, rect.bottom);
						line.right = Math.max(line.right, rect.right);
						continue;
					}
					lines.push({ top: rect.top, bottom: rect.bottom, right: rect.right });
				}
				const origin = element.getBoundingClientRect().top;
				if (lines.length > maxLines) {
					return {
						offset: Math.round(lines[maxLines].top - origin),
						lastTop: Math.round(lines[maxLines - 1].top - origin),
						right: lines[maxLines - 1].right,
					};
				}
				// Clustering collapsed adjacent lines: fall back to the raw rect order.
				if (rects.length > maxLines) {
					return {
						offset: Math.round(rects[maxLines].top - origin),
						lastTop: Math.round(rects[maxLines - 1].top - origin),
						right: rects[maxLines - 1].right,
					};
				}
				return null;
			};

			/**
			 * The fallback cannot ask the engine for an ellipsis, so it places one where
			 * the last visible line's text actually ends. Absolute, out of flow, and
			 * removed again whenever the cap is cleared.
			 * @param line - the last visible line box.
			 */
			const placeEllipsis = (line) => {
				if (!ellipsis) {
					ellipsis = document.createElement("span");
					ellipsis.className = `${STYLE_SCOPE}-ellipsis`;
					ellipsis.setAttribute("aria-hidden", "true");
					ellipsis.textContent = "\u2026";
					if (window.getComputedStyle(element).position === "static") {
						element.style.position = "relative";
					}
					element.appendChild(ellipsis);
				}
				const bodyRect = element.getBoundingClientRect();
				const left = Math.max(0, Math.min(
					line.right - bodyRect.left + 2,
					Math.max(0, bodyRect.width - 18)
				));
				ellipsis.style.left = `${left}px`;
				ellipsis.style.top = `${line.lastTop}px`;
			};

			const clear = () => {
				if (mode === null) return;
				mode = null;
				element.style.removeProperty("max-height");
				element.style.removeProperty("overflow");
				dropEllipsis();
				delete element.dataset.dshFoldMode;
			};

			const sync = (maxLines, collapsed) => {
				if (!collapsed) {
					clear();
					return;
				}
				// The engine clamp is deliberately NOT used for this body. It applies to
				// block children in a clean page, but on the shipped reply card it was
				// observed to leave clientHeight at the natural height, so relying on it
				// meant the card either folded to the wrong count or not at all. The cap
				// below is measured here and always lands between two lines.
				const cut = hiddenLineOffset(maxLines);
				if (cut === null || cut.offset < 4) {
					clear();
					return;
				}
				element.style.maxHeight = `${cut.offset}px`;
				element.style.overflow = "hidden";
				placeEllipsis(cut);
				mode = "height";
				element.dataset.dshFoldMode = "height";
			};

			return { sync, reset: clear };
		}

		const domScanFailures = new Set();
		/**
		 * Keep one broken row seam from disabling the other. A throw inside a scan
		 * used to abort the whole pass silently: no clamp, no control, no message.
		 * @param kind - which seam failed.
		 * @param error - what it threw.
		 */
		function reportDomScanFailure(kind, error) {
			if (domScanFailures.has(kind)) return;
			domScanFailures.add(kind);
			try {
				console.error(`[${PLUGIN}] ${kind} row scan failed:`, error);
			} catch {
				// a failing console must not take the pass down with it
			}
		}

		/**
		 * Retire the controller tracked for `row` once its content left the DOM.
		 * @returns true when a live controller already owns `row`.
		 */
		function hasLiveController(row) {
			const previous = domRows.get(row);
			if (!previous) return false;
			if (previous.content.isConnected) return true;
			previous.destroy();
			domControllers.delete(previous);
			domRows.delete(row);
			return false;
		}

		function removeRowMarker(row, markerName) {
			const existing = row.querySelector(`[data-dsh-user-fold="${markerName}"]`);
			if (existing) existing.remove();
		}

		function trackController(row, controller) {
			if (!controller) return;
			domRows.set(row, controller);
			domControllers.add(controller);
		}

		function scanDomRows() {
			for (const controller of [...domControllers]) {
				if (!controller.row.isConnected) {
					controller.destroy();
					domControllers.delete(controller);
					domRows.delete(controller.row);
				}
			}
			// Steering rows: same bubble and text span as a normal user row.
			try {
				for (const bubble of document.querySelectorAll(STEERING_BUBBLE_SELECTOR)) {
					const stack = bubble.parentElement;
					const row = stack?.parentElement;
					if (!row || !row.isConnected) continue;
					if (hasLiveController(row)) continue;
					removeRowMarker(row, STEERING_MARKER);
					const content = findText(bubble);
					if (!content) continue;
					// Mount directly after the bubble, inside whatever wraps it:
					// the marker then sits between the bubble and the row's own
					// clock/copy actions. Mounting after `stack` instead lands
					// the control after the whole row whenever the bubble is a
					// direct child of the shipped user row (DSH 0.3.0-rc.1).
					const controller = createDomFold({
						row,
						mountPoint: bubble,
						content,
						markerName: STEERING_MARKER
					});
					trackController(row, controller);
				}
			} catch (error) {
				reportDomScanFailure(STEERING_MARKER, error);
			}
			// Question replies: engine clamp on a block body, height cap as fallback.
			try {
				for (const row of document.querySelectorAll(REPLY_ROW_SELECTOR)) {
					if (!row.isConnected) continue;
					const wrapper = row.firstElementChild;
					// Mount inside the width wrapper, directly under the bubble: the row's
					// own action row (time + copy) stays below the control, matching where
					// a normal folded message puts it.
					const mountPoint = wrapper?.firstElementChild ?? wrapper;
					const content = findReplyContent(row);
					if (!mountPoint || !content) continue;
					if (hasLiveController(row)) continue;
					removeRowMarker(row, REPLY_MARKER);
					const controller = createDomFold({
						row,
						mountPoint,
						content,
						markerName: REPLY_MARKER,
						cap: createBodyCap(content)
					});
					trackController(row, controller);
				}
			} catch (error) {
				reportDomScanFailure(REPLY_MARKER, error);
			}
			// `/goal` echoes: GoalCommandInputView has no `data-message-bubble`
			// and no user chain seat, so only this DOM path reaches them. The
			// marker mounts inside the `[data-command-input]` view, after its
			// bubble stack, where the view's column flex places the control
			// directly under the bubble. The same clamp/measure logic applies
			// whether or not a goal is currently active (goal mode).
			try {
				for (const row of document.querySelectorAll(GOAL_ROW_SELECTOR)) {
					if (!row.isConnected) continue;
					if (hasLiveController(row)) continue;
					removeRowMarker(row, GOAL_MARKER);
					const view = row.querySelector(GOAL_VIEW_SELECTOR);
					const text = view?.querySelector(GOAL_TEXT_SELECTOR);
					const mountPoint = view?.firstElementChild;
					if (!mountPoint || !text) continue;
					const controller = createDomFold({
						row,
						mountPoint,
						content: text,
						markerName: GOAL_MARKER
					});
					trackController(row, controller);
				}
			} catch (error) {
				reportDomScanFailure(GOAL_MARKER, error);
			}
		}

		function scheduleDomScan() {
			if (domScanFrame !== null) return;
			if (typeof requestAnimationFrame !== "function") {
				scanDomRows();
				return;
			}
			domScanFrame = requestAnimationFrame(() => {
				domScanFrame = null;
				scanDomRows();
			});
		}

		function startDomObserver() {
			if (typeof document === "undefined" || typeof MutationObserver === "undefined") {
				return () => {};
			}
			const root = document.body ?? document.documentElement;
			if (!root) return () => {};
			scanDomRows();
			domObserver = new MutationObserver(scheduleDomScan);
			domObserver.observe(root, { childList: true, subtree: true });
			return () => {
				domObserver?.disconnect();
				domObserver = null;
				if (domScanFrame !== null && typeof cancelAnimationFrame === "function") {
					cancelAnimationFrame(domScanFrame);
				}
				domScanFrame = null;
				for (const controller of [...domControllers]) controller.destroy();
				domControllers.clear();
				domRows = new WeakMap();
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
		// Matches the shipped Information button (dsh-client-ui-action-cards'
		// SettingsRow and dsh-client-ui-sidebar-files' SearchNotes): a ghost 20px
		// button with the 11px info glyph, wrapped in a portalled Tooltip bubble
		// that opens after a 300ms hover, on keyboard focus, and pins by click.
		// The host primitives cannot be imported from a standalone bundle, so the
		// same markup, tokens, placement, and dismissal rules are copied here.
		const INFO_HOVER_DELAY_MS = 300;
		const INFO_GAP = 8;
		const INFO_MAX_WIDTH = 300;
		let infoPointerModality = false;
		if (typeof window !== "undefined") {
			window.addEventListener("pointerdown", () => { infoPointerModality = true; }, true);
			window.addEventListener("keydown", (event) => {
				if (!event.isComposing) infoPointerModality = false;
			}, true);
		}

		/** Copy of the host placeTooltip(): requested side, opposite, then perpendicular sides. */
		function placeInfoTooltip(input) {
			const { anchor, viewportWidth, viewportHeight, side, align, gap } = input;
			let { width, height } = input;
			const margin = 12;
			const maxWidth = Math.max(0, viewportWidth - margin * 2);
			const maxHeight = Math.max(0, viewportHeight - margin * 2);
			width = Math.min(width, maxWidth);
			height = Math.min(height, maxHeight);
			const clampX = (x) => Math.max(margin, Math.min(x, viewportWidth - margin - width));
			const clampY = (y) => Math.max(margin, Math.min(y, viewportHeight - margin - height));
			const horizontal = side === "right" || side === "left";
			const opposite = { right: "left", left: "right", top: "bottom", bottom: "top" }[side];
			const candidates = [side, opposite, ...(horizontal ? ["bottom", "top"] : ["right", "left"])];
			const positions = {
				right: { left: anchor.right + 10, top: clampY((anchor.top + anchor.bottom - height) / 2) },
				left: { left: anchor.left - 10 - width, top: clampY((anchor.top + anchor.bottom - height) / 2) },
				bottom: { left: clampX(align === "end" ? anchor.right - width : (anchor.left + anchor.right - width) / 2), top: anchor.bottom + gap },
				top: { left: clampX(align === "end" ? anchor.right - width : (anchor.left + anchor.right - width) / 2), top: anchor.top - gap - height }
			};
			for (const candidate of candidates) {
				const position = positions[candidate];
				if (position.left >= margin && position.top >= margin
					&& position.left + width <= viewportWidth - margin && position.top + height <= viewportHeight - margin) {
					return { ...position, side: candidate, width, height };
				}
			}
			const position = positions[side];
			return { left: clampX(position.left), top: clampY(position.top), side, width, height };
		}

		/** The host's regular-weight info glyph (info-outline artwork, 1px stroke). */
		function InfoGlyph() {
			return h(
				"svg",
				{
					width: 11,
					height: 11,
					viewBox: "0 0 16 16",
					fill: "none",
					strokeWidth: 1,
					"data-icon": "dsw-icon-info-outline-regular",
					"aria-hidden": "true"
				},
				h("circle", { cx: 8, cy: 8, r: 6.5, stroke: "currentColor", vectorEffect: "non-scaling-stroke" }),
				h("path", { d: "M8 7V11M8 4.5V5.5", stroke: "currentColor", vectorEffect: "non-scaling-stroke" })
			);
		}

		/**
		 * Information button with the host Tooltip behavior: 300ms hover delay,
		 * immediate keyboard focus, click/tap pins and unpins, Escape, Tab, and
		 * outside pointer presses dismiss. The bubble is fixed-positioned and
		 * portalled to <body> so the settings scrollport cannot clip it.
		 */
		function InfoTip({ label, text }) {
			const reactId = React.useId();
			const tipId = "dsh-collapse-long-user-messages-info-" + String(reactId).replace(/[^\w-]/g, "");
			const [pinned, setPinned] = useState(false);
			const [anchorRect, setAnchorRect] = useState(null);
			const buttonRef = useRef(null);
			const bubbleRef = useRef(null);
			const showTimer = useRef(null);
			const triggers = useRef({ hover: false, focus: false });

			const cancelShow = useCallback(() => {
				if (showTimer.current !== null) {
					clearTimeout(showTimer.current);
					showTimer.current = null;
				}
			}, []);
			const withdraw = useCallback(() => {
				setPinned(false);
				setAnchorRect(null);
			}, []);
			const dismiss = useCallback(() => {
				cancelShow();
				triggers.current = { hover: false, focus: false };
				withdraw();
			}, [cancelShow, withdraw]);
			const show = () => {
				const button = buttonRef.current;
				if (button === null) return;
				setAnchorRect(button.getBoundingClientRect());
			};
			const showAfterDelay = (delay) => {
				cancelShow();
				if (delay <= 0) {
					show();
					return;
				}
				showTimer.current = setTimeout(() => {
					showTimer.current = null;
					show();
				}, delay);
			};
			const hide = () => {
				cancelShow();
				if (!triggers.current.hover && !triggers.current.focus && !pinned) withdraw();
			};
			const visible = anchorRect !== null;

			// Fit the bubble from its measured border box after it mounts.
			useEffect(() => {
				if (anchorRect === null) return undefined;
				const bubble = bubbleRef.current;
				if (bubble === null) return undefined;
				let size = null;
				let anchor = anchorRect;
				const fit = () => {
					if (size === null) return;
					const placement = placeInfoTooltip({
						anchor,
						width: size.inlineSize,
						height: size.blockSize,
						viewportWidth: window.innerWidth,
						viewportHeight: window.innerHeight,
						side: "bottom",
						align: "center",
						gap: INFO_GAP
					});
					const horizontal = placement.side === "right" || placement.side === "left";
					const offsetX = horizontal ? 0 : placement.width / 2;
					const offsetY = horizontal ? placement.height / 2 : placement.side === "top" ? placement.height : 0;
					bubble.style.left = (placement.left + offsetX) + "px";
					bubble.style.top = (placement.top + offsetY) + "px";
					bubble.dataset.side = placement.side;
					bubble.style.visibility = "visible";
				};
				const onResize = () => {
					if (buttonRef.current !== null) anchor = buttonRef.current.getBoundingClientRect();
					fit();
				};
				let observer = null;
				if (typeof ResizeObserver === "function") {
					observer = new ResizeObserver((entries) => {
						const entry = entries[0];
						const box = entry && (Array.isArray(entry.borderBoxSize) ? entry.borderBoxSize[0] : entry.borderBoxSize);
						size = box ? { inlineSize: box.inlineSize, blockSize: box.blockSize } : null;
						fit();
					});
					observer.observe(bubble, { box: "border-box" });
				} else {
					const box = bubble.getBoundingClientRect();
					size = { inlineSize: box.width, blockSize: box.height };
					fit();
				}
				window.addEventListener("resize", onResize);
				return () => {
					if (observer !== null) observer.disconnect();
					window.removeEventListener("resize", onResize);
				};
			}, [anchorRect]);

			useEffect(() => {
				if (!visible) return undefined;
				const onKeyDown = (event) => {
					if (event.key !== "Escape" && event.key !== "Tab") return;
					if (event.key === "Escape") {
						event.preventDefault();
						event.stopPropagation();
					}
					dismiss();
				};
				const onPointerDown = (event) => {
					if (!(event.target instanceof Node)) return;
					if (buttonRef.current !== null && buttonRef.current.contains(event.target)) return;
					if (bubbleRef.current !== null && bubbleRef.current.contains(event.target)) return;
					dismiss();
				};
				document.addEventListener("keydown", onKeyDown, true);
				document.addEventListener("pointerdown", onPointerDown);
				return () => {
					document.removeEventListener("keydown", onKeyDown, true);
					document.removeEventListener("pointerdown", onPointerDown);
				};
			}, [visible, dismiss]);

			useEffect(() => () => {
				cancelShow();
			}, [cancelShow]);

			const bubble = visible ? h(
				"span",
				{
					ref: bubbleRef,
					id: tipId,
					role: "tooltip",
					className: `${STYLE_SCOPE}-tip`,
					"data-side": "bottom",
					"data-portal": "",
					"data-pinned": pinned ? "true" : undefined,
					style: {
						left: anchorRect.left + "px",
						top: anchorRect.top + "px",
						visibility: "hidden",
						maxWidth: `min(${INFO_MAX_WIDTH}px, calc(100vw - 24px))`
					}
				},
				h("span", { className: `${STYLE_SCOPE}-tipLabel` }, text)
			) : null;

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
						"aria-describedby": visible ? tipId : undefined,
						onPointerEnter: (event) => {
							if (event.pointerType === "touch") return;
							if (event.pointerType === "mouse" && typeof window.matchMedia === "function"
								&& !window.matchMedia("(any-hover: hover)").matches) return;
							triggers.current.hover = true;
							showAfterDelay(INFO_HOVER_DELAY_MS);
						},
						onPointerLeave: () => {
							triggers.current.hover = false;
							cancelShow();
							if (!pinned) withdraw();
						},
						onPointerDown: (event) => {
							if (event.pointerType === "touch" && !pinned) dismiss();
						},
						onFocus: () => {
							if (infoPointerModality) return;
							triggers.current.focus = true;
							showAfterDelay(0);
						},
						onBlur: () => {
							triggers.current.focus = false;
							hide();
						},
						onClick: () => {
							triggers.current.focus = false;
							cancelShow();
							if (!pinned) {
								setPinned(true);
								show();
							} else {
								withdraw();
							}
						}
					},
					h(InfoGlyph)
				),
				bubble !== null && createPortal !== null && typeof document !== "undefined" && document.body
					? createPortal(bubble, document.body)
					: bubble
			);
		}

		// Matches the shipped preference-row dropdown (dsh-client-ui-chat's
		// PreferenceRow): a 36px selector pill with a chevron and a portalled
		// Menu (4px padded translucent card, 34px check-marked rows). The host
		// Menu primitive cannot be imported, so its markup, tokens, and keyboard
		// model are copied here.
		function createMenuSelect(classes) {
			function ChevronDown() {
				return h(
					"svg",
					{
						width: 14,
						height: 14,
						viewBox: "1 1 14 14",
						fill: "none",
						strokeWidth: 1,
						"aria-hidden": "true",
						className: classes.chevron
					},
					h("path", {
						d: "M4 6L7.29289 9.29289C7.68342 9.68342 8.31658 9.68342 8.70711 9.29289L12 6",
						stroke: "currentColor",
						vectorEffect: "non-scaling-stroke"
					})
				);
			}
			function Check() {
				return h(
					"svg",
					{
						width: 14,
						height: 14,
						viewBox: "0 0 16 16",
						fill: "none",
						strokeWidth: 1,
						"aria-hidden": "true",
						className: classes.check
					},
					h("path", {
						d: "M2.25 8.5L5.49732 11.7473C5.90519 12.1552 6.57263 12.1344 6.95426 11.7018L13.75 4",
						stroke: "currentColor",
						vectorEffect: "non-scaling-stroke"
					})
				);
			}
			return function MenuSelect({ value, options, onChange, ariaLabel, disabled, className }) {
				const [open, setOpen] = React.useState(false);
				const buttonRef = React.useRef(null);
				const menuRef = React.useRef(null);
				const menuId = React.useId();
				const selected = value === undefined || value === null ? "" : String(value);
				const current = options.find((option) => String(option.value) === selected);

				const close = (returnFocus) => {
					setOpen(false);
					if (returnFocus && buttonRef.current !== null) buttonRef.current.focus({ preventScroll: true });
				};
				const pick = (next) => {
					// PreferenceRow restores selector focus before publishing the value.
					if (buttonRef.current !== null) buttonRef.current.focus({ preventScroll: true });
					setOpen(false);
					if (String(next) !== selected) onChange(next);
				};
				const place = () => {
					const button = buttonRef.current;
					const menu = menuRef.current;
					if (button === null || menu === null || typeof window === "undefined") return;
					const anchor = button.getBoundingClientRect();
					const rect = menu.getBoundingClientRect();
					const margin = 12;
					const gap = 4;
					const width = Math.min(rect.width, window.innerWidth - margin * 2);
					const height = Math.min(rect.height, window.innerHeight - margin * 2);
					const left = Math.max(margin, Math.min(anchor.right - width, window.innerWidth - margin - width));
					let top = anchor.bottom + gap;
					if (top + height > window.innerHeight - margin) {
						const above = anchor.top - gap - height;
						top = above >= margin ? above : Math.max(margin, window.innerHeight - margin - height);
					}
					menu.style.left = left + "px";
					menu.style.top = top + "px";
					menu.style.visibility = "visible";
				};

				React.useLayoutEffect(() => {
					if (!open) return undefined;
					const menu = menuRef.current;
					if (menu === null) return undefined;
					place();
					const first = menu.querySelector('[role="menuitem"]');
					if (first !== null && typeof first.focus === "function") first.focus({ preventScroll: true });
					window.addEventListener("resize", place);
					window.addEventListener("scroll", place, true);
					const observer = typeof ResizeObserver === "function" ? new ResizeObserver(place) : null;
					if (observer !== null) observer.observe(menu);
					return () => {
						window.removeEventListener("resize", place);
						window.removeEventListener("scroll", place, true);
						if (observer !== null) observer.disconnect();
					};
				}, [open]);

				React.useEffect(() => {
					if (!open) return undefined;
					const onPointerDown = (event) => {
						const target = event.target;
						if (target instanceof Node) {
							if (buttonRef.current !== null && buttonRef.current.contains(target)) return;
							if (menuRef.current !== null && menuRef.current.contains(target)) return;
						}
						close(false);
					};
					const onKeyDown = (event) => {
						if (event.defaultPrevented || event.ctrlKey || event.altKey || event.metaKey) return;
						const menu = menuRef.current;
						if (menu === null) return;
						const items = Array.from(menu.querySelectorAll('[role="menuitem"]:not(:disabled)'));
						const focused = document.activeElement;
						const inMenu = focused instanceof Element && menu.contains(focused);
						const onAnchor = focused === buttonRef.current;
						if (!inMenu && !onAnchor) return;
						if (event.key === "Escape" && !event.shiftKey) {
							event.preventDefault();
							close(true);
							return;
						}
						if (event.key === "Tab") {
							if (event.shiftKey) {
								event.preventDefault();
								close(true);
								return;
							}
							if (inMenu && focused instanceof HTMLButtonElement) {
								event.preventDefault();
								focused.click();
								return;
							}
							if (onAnchor && items.length > 0) {
								event.preventDefault();
								items[0].focus({ preventScroll: true });
							}
							return;
						}
						if (event.key !== "ArrowDown" && event.key !== "ArrowUp" && event.key !== "Home" && event.key !== "End") return;
						if (items.length === 0) return;
						event.preventDefault();
						let next;
						if (event.key === "Home") next = 0;
						else if (event.key === "End") next = items.length - 1;
						else {
							const index = items.indexOf(focused);
							if (index < 0) next = event.key === "ArrowDown" ? 0 : items.length - 1;
							else next = (index + (event.key === "ArrowDown" ? 1 : -1) + items.length) % items.length;
						}
						items[next].focus({ preventScroll: true });
					};
					document.addEventListener("pointerdown", onPointerDown);
					document.addEventListener("keydown", onKeyDown);
					return () => {
						document.removeEventListener("pointerdown", onPointerDown);
						document.removeEventListener("keydown", onKeyDown);
					};
				}, [open]);

				const menu = open ? h(
					"div",
					{
						ref: menuRef,
						id: menuId,
						role: "menu",
						className: classes.menu,
						"aria-label": ariaLabel,
						style: { left: "0px", top: "0px", visibility: "hidden" }
					},
					options.map((option) => {
						const selectedOption = String(option.value) === selected;
						return h(
							"button",
							{
								key: String(option.value),
								type: "button",
								role: "menuitem",
								className: classes.item,
								disabled: option.disabled === true,
								onClick: () => pick(option.value)
							},
							h("span", { className: classes.label }, option.label),
							selectedOption ? h(Check) : null
						);
					})
				) : null;

				return h(
					React.Fragment,
					null,
					h(
						"button",
						{
							ref: buttonRef,
							type: "button",
							className: classes.button + (className ? " " + className : ""),
							disabled: disabled === true,
							"aria-label": ariaLabel,
							"aria-haspopup": "menu",
							"aria-expanded": open ? "true" : "false",
							"aria-controls": open ? menuId : undefined,
							onClick: () => setOpen((value) => !value)
						},
						current !== undefined ? current.label : selected,
						h(ChevronDown)
					),
					menu !== null && createPortal !== null && typeof document !== "undefined" && document.body
						? createPortal(menu, document.body)
						: menu
				);
			};
		}

		const MenuSelect = createMenuSelect({
			button: `${STYLE_SCOPE}-settingsSelect`,
			chevron: `${STYLE_SCOPE}-settingsSelectChevron`,
			menu: `${STYLE_SCOPE}-settingsMenu`,
			item: `${STYLE_SCOPE}-settingsMenuItem`,
			label: `${STYLE_SCOPE}-settingsMenuItemLabel`,
			check: `${STYLE_SCOPE}-settingsMenuItemCheck`
		});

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
						h(MenuSelect, {
							value: String(settings.maxLines),
							options: lineOptions.map((lines) => ({
								value: String(lines),
								label: translate("settings.linesOption", { n: lines })
							})),
							disabled: !settings.enabled,
							ariaLabel: translate("settings.linesAria"),
							onChange: (value) => updateSettings({ maxLines: Number(value) })
						})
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
			// Question replies mount the control inside the bubble's width wrapper,
			// which is a plain block, so the flex `align-self` above cannot move it.
			// Push it to the same right edge the shipped clock/copy row sits on.
			`.${STYLE_SCOPE}-toggleEnd{`,
			"display:block;",
			"margin-left:auto;",
			"}",
			// The height fallback draws its own ellipsis at the end of the last visible
			// line, so it must not enter the line clamp or intercept the pointer.
			`.${STYLE_SCOPE}-ellipsis{`,
			"position:absolute;",
			"pointer-events:none;",
			"user-select:none;",
			"color:var(--dsw-alias-label-secondary);",
			"font:inherit;",
			"line-height:inherit;",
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
			"display:inline-flex;align-items:center;gap:12px;flex:none;height:36px;padding:0 14px;",
			"border:none;border-radius:var(--dsw-radius-md);background:var(--dsw-alias-bg-module-platform);",
			"font:inherit;font-size:14px;line-height:22px;color:var(--dsw-alias-label-primary);cursor:pointer;",
			"}",
			`.${STYLE_SCOPE}-settingsSelect:disabled{`,
			"opacity:.55;cursor:not-allowed;",
			"}",
			"@media (hover:hover){",
			`.${STYLE_SCOPE}-settingsSelect:hover:not(:disabled){background:var(--dsw-alias-interactive-bg-hover);}`,
			"}",
			`.${STYLE_SCOPE}-settingsSelectChevron{flex:none;display:block;}`,
			`.${STYLE_SCOPE}-settingsMenu{`,
			"position:fixed;z-index:1100;box-sizing:border-box;display:flex;flex-direction:column;gap:0;",
			"width:max-content;min-width:min(144px,calc(100vw - 24px));max-width:min(360px,calc(100vw - 24px));",
			"max-height:calc(100vh - 24px);overflow-y:auto;padding:4px;border:0;border-radius:var(--dsw-radius-lg);",
			"background:var(--dsw-menu-surface-fill);-webkit-backdrop-filter:var(--dsw-menu-backdrop-filter);",
			"backdrop-filter:var(--dsw-menu-backdrop-filter);box-shadow:var(--dsw-elevation-prominent);",
			"--dsw-elevation-stroke-color:var(--dsw-alias-border-l1);",
			"font-size:13px;line-height:20px;animation:dsh-collapse-long-user-messages-select-in 40ms ease-out;",
			"}",
			`.${STYLE_SCOPE}-settingsMenuItem{`,
			"display:flex;align-items:center;gap:6px;width:100%;min-height:34px;padding:6px 8px;",
			"border:none;border-radius:var(--dsw-radius-md);background:transparent;cursor:pointer;",
			"font:inherit;font-size:13px;line-height:20px;color:var(--dsw-alias-label-primary);text-align:left;",
			"}",
			"@media (hover:hover){",
			`.${STYLE_SCOPE}-settingsMenuItem:hover:not(:disabled){background:var(--dsw-alias-interactive-bg-hover);}`,
			"}",
			`.${STYLE_SCOPE}-settingsMenuItem:focus-visible{background:var(--dsw-alias-interactive-bg-hover);outline:none;}`,
			`.${STYLE_SCOPE}-settingsMenuItem:disabled{opacity:.4;cursor:not-allowed;}`,
			`.${STYLE_SCOPE}-settingsMenuItemLabel{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}`,
			`.${STYLE_SCOPE}-settingsMenuItemCheck{flex:none;width:14px;height:14px;color:var(--dsw-alias-label-primary);}`,
			"@keyframes dsh-collapse-long-user-messages-select-in{from{opacity:0;}}",
			"@media (prefers-reduced-motion: reduce){",
			`.${STYLE_SCOPE}-settingsMenu{animation:none;}`,
			"}",
			`.${STYLE_SCOPE}-info{`,
			"display:inline-flex;align-items:center;justify-content:center;gap:4px;",
			"box-sizing:border-box;flex:none;width:20px;height:20px;padding:0;border:none;",
			"border-radius:var(--dsw-radius-sm);background:transparent;",
			"color:var(--dsw-alias-label-caption);font-size:12px;line-height:18px;cursor:pointer;",
			"}",
			"@media (hover:hover){",
			`.${STYLE_SCOPE}-info:hover:not(:disabled){background:var(--dsw-alias-interactive-bg-hover);}`,
			"}",
			`.${STYLE_SCOPE}-info:active:not(:disabled){background:var(--dsw-alias-interactive-bg-active);}`,
			`.${STYLE_SCOPE}-info:disabled{cursor:not-allowed;opacity:.4;}`,
			`.${STYLE_SCOPE}-tip{`,
			"display:inline-flex;align-items:safe center;gap:8px;position:fixed;z-index:1100;",
			"width:max-content;box-sizing:border-box;max-width:min(50vw,calc(100vw - 24px));",
			"max-height:calc(100vh - 24px);overflow:auto;padding:3px 7px;",
			"border-radius:var(--dsw-radius-sm);background:var(--dsw-alias-tooltip-bg);",
			"color:var(--dsw-alias-tooltip-label);font-size:13px;line-height:20px;",
			"white-space:pre-line;overflow-wrap:break-word;pointer-events:none;",
			"animation:dsh-collapse-long-user-messages-tooltip-in 150ms var(--ds-ease-in-out);",
			"}",
			`.${STYLE_SCOPE}-tip[data-pinned]{pointer-events:auto;}`,
			`.${STYLE_SCOPE}-tipLabel{min-width:0;}`,
			`.${STYLE_SCOPE}-tip[data-side='right'],.${STYLE_SCOPE}-tip[data-side='left']{transform:translateY(-50%);}`,
			`.${STYLE_SCOPE}-tip[data-side='bottom']{transform:translateX(-50%);}`,
			`.${STYLE_SCOPE}-tip[data-side='top']{transform:translate(-50%,-100%);}`,
			"@keyframes dsh-collapse-long-user-messages-tooltip-in{from{opacity:0;}}",
			"@media (prefers-reduced-motion: reduce){",
			`.${STYLE_SCOPE}-tip{animation:none;}`,
			"}",
		].join("");

		/** Clamp, expand-reset, and clock-order rules for one marker selector. */
		function clampRules(markerSelector, maxLines) {
			return [
				`:has(> ${markerSelector}) ${BUBBLE_SELECTOR} > span{`,
				// DSH 0.3.0 renders the user text through the `conversation.user.text`
				// factory, whose slot anchor sits inside the bubble with an INLINE
				// `style="display:contents"`. A stylesheet declaration without
				// `!important` loses to that inline style, so the clamp silently
				// stopped applying. Keep the declaration marked, both here and in
				// the expanded rule, so a future anchor style cannot win again.
				"display:-webkit-box !important;",
				"-webkit-box-orient:vertical;",
				`-webkit-line-clamp:${maxLines};`,
				`line-clamp:${maxLines};`,
				"overflow:hidden;",
				"}",
				`:has(> ${markerSelector}[data-expanded="true"]) ${BUBBLE_SELECTOR} > span{`,
				"display:contents !important;",
				"-webkit-line-clamp:unset;",
				"line-clamp:unset;",
				"overflow:visible;",
				"}",
				// Put the control directly under the bubble and the shipped clock/copy
				// row after it. The row only has a control while the message overflows,
				// and `order` on the display:contents wrappers is inert otherwise.
				`:has(> ${markerSelector}) > [data-clock]{order:2;}`
			].join("");
		}

		/**
		 * Clamp the shared user-text Factory span inside a `/goal` bubble. The
		 * marker is a direct child of the `[data-command-input]` view, so
		 * `:has(> marker)` selects exactly that view and the descendant anchor
		 * is the text the Goal command view rendered through the same Factory a
		 * normal user row uses. The expanded reset must override the Factory's
		 * `display:contents` root with `!important`, as in `clampRules`.
		 */
		function goalClampRules(maxLines) {
			const marker = `[data-dsh-user-fold="${GOAL_MARKER}"]`;
			const anchor = GOAL_TEXT_SELECTOR;
			return [
				`:has(> ${marker}) ${anchor}{`,
				"display:-webkit-box !important;",
				"-webkit-box-orient:vertical;",
				`-webkit-line-clamp:${maxLines};`,
				`line-clamp:${maxLines};`,
				"overflow:hidden;",
				"}",
				`:has(> ${marker}[data-expanded="true"]) ${anchor}{`,
				"display:contents !important;",
				"-webkit-line-clamp:unset;",
				"line-clamp:unset;",
				"overflow:visible;",
				"}"
			].join("");
		}

		function buildClampStyles(maxLines) {
			return (
				clampRules(`${ANCHOR_SELECTOR} > [data-dsh-user-fold]`, maxLines) +
				// Steering rows have no chain seat. Their marker sits directly
				// under the bubble inside the shipped user row; the same clamp
				// and clock placement apply.
				clampRules(`[data-dsh-user-fold="${STEERING_MARKER}"]`, maxLines) +
				goalClampRules(maxLines)
			);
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
					services.translate = (key, params) => translateWith(bound, key, params, fallbackTranslate);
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

				ctx.effect(() => startDomObserver());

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
					ctx.slots.inject("settings.general.group.display.item", () =>
						ctx.slots.register(
							{
								name: "settings.general.group.display.item",
								id: "collapse-long-user-messages",
								order: 14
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
