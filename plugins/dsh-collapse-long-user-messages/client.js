/**
 * dsh-collapse-long-user-messages — collapse long user message bubbles.
 *
 * DSH renders the user content stack through the `conversation.chat.user.content`
 * Factory. That Factory cannot be wrapped safely (a second definition of the same
 * name is rejected), and replacing it would mean reimplementing text, images,
 * file cards, references, and the shipped bubble. The additive chain seat
 * `conversation.chat.user.before` is rendered inside the same user row, so this
 * plugin uses it as an addressable marker and lets a small stylesheet clamp the
 * shipped user text span inside `[data-message-bubble]` to two lines through the
 * renderer's documented `[data-slot]` anchor. The component measures the real
 * overflow and owns the Show more / Show less control; it never writes to the
 * shipped bubble.
 *
 * Feature originated in OpenChamber's collapsible user messages.
 */

window.__ModuleLoader__.load({
	id: "dsh-collapse-long-user-messages",
	factory(require) {
		const React = require("react");
		const h = React.createElement;
		const { useCallback, useLayoutEffect, useRef, useState } = React;

		const NS = "collapseLongUserMessages";
		const PLUGIN = "dsh-collapse-long-user-messages";
		const STYLE_SCOPE = PLUGIN;
		const BUBBLE_SELECTOR = "[data-message-bubble]";
		const ANCHOR_SELECTOR = '[data-slot="conversation.chat.user.before"]';
		const CONTENTS_STYLE = { display: "contents" };

		const DICTS = {
			en: {
				showMore: "Show more",
				showLess: "Show less"
			},
			zh: {
				showMore: "展开",
				showLess: "收起"
			}
		};

		const fallbackTranslate = (key) => DICTS.en[key] ?? key;

		/** Stable chain election value: one marker per durable user row. */
		const MATCHED = Object.freeze({});

		let warnedMissingBubble = false;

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
		// The marker and its control
		// ---------------------------------------------------------------------------
		function UserMessageFold(props) {
			const { t } = props;
			const rootRef = useRef(null);
			const textRef = useRef(null);
			const frameRef = useRef(null);
			const [overflowing, setOverflowing] = useState(false);
			const [expanded, setExpanded] = useState(false);

			const translate = useCallback((key) => {
				if (typeof t !== "function") return fallbackTranslate(key);
				try {
					const text = t(key);
					return typeof text === "string" && text.length > 0 && text !== key
						? text
						: fallbackTranslate(key);
				} catch {
					return fallbackTranslate(key);
				}
			}, [t]);

			const cancelFrame = useCallback(() => {
				if (frameRef.current !== null && typeof cancelAnimationFrame === "function") {
					cancelAnimationFrame(frameRef.current);
				}
				frameRef.current = null;
			}, []);

			const measure = useCallback(() => {
				if (expanded) return;
				const text = textRef.current;
				if (!text || !text.isConnected) return;
				const next = isTruncated(text);
				setOverflowing((current) => (current === next ? current : next));
			}, [expanded]);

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

			// Resolve the row's text span once and re-measure when its content or
			// width changes. The marker and the slot anchor are display:contents,
			// so the control they carry is a flex item of the shipped user row.
			useLayoutEffect(() => {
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
			}, [scheduleMeasure, cancelFrame]);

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
				(overflowing || expanded)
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
		// Styles
		// ---------------------------------------------------------------------------
		// The marker is a direct child of the renderer's `[data-slot]` anchor, which
		// is itself a direct child of the shipped user row. Clamping the user text
		// span from that structure keeps the rule scoped to rows this plugin
		// marked, and clips at the span's content edge instead of the bubble's
		// padding edge.
		const STYLES = [
			`:has(> ${ANCHOR_SELECTOR} > [data-dsh-user-fold]) ${BUBBLE_SELECTOR} > span{`,
			"display:-webkit-box;",
			"-webkit-box-orient:vertical;",
			"-webkit-line-clamp:2;",
			"line-clamp:2;",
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

		// ---------------------------------------------------------------------------
		// Module wiring
		// ---------------------------------------------------------------------------
		return {
			inject: ["slots", "locale"],
			apply(ctx) {
				try {
					ctx.effect(() => ctx.locale.register(NS, DICTS));
				} catch {
					// dictionary registration must never block activation
				}
				try {
					ctx.effect(() => {
						const style = document.createElement("style");
						style.dataset.dshPlugin = PLUGIN;
						style.textContent = STYLES;
						(document.head ?? document.documentElement).appendChild(style);
						return () => { style.remove(); };
					});
				} catch {
					// a stylesheet failure leaves the feature inert, not broken
				}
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
			}
		};
	}
});
