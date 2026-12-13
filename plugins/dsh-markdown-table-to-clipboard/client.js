/**
 * dsh-markdown-table-to-clipboard — copy one rendered Markdown table.
 *
 * A MutationObserver watches the conversation DOM. Every table that the
 * shipped Markdown renderer produced inside an assistant reply gets a small
 * toolbar in its `<caption>`: one copy button that serializes the rendered
 * rows back to Markdown text and writes it to the clipboard.
 *
 * Why a `<caption>` and not a wrapper element: the table tree belongs to the
 * shipped renderer, and a wrapper inserted around or before the table is torn
 * out by the next streaming re-render. A caption is the table's own child, so
 * it travels with the table; when the renderer rebuilds the table element the
 * observer simply decorates the new node on its next scan. The caption is
 * sticky-pinned to the right edge so the button stays reachable while a wide
 * table scrolls horizontally.
 *
 * The feature is additive and fails soft: it never moves or rewrites shipped
 * nodes beyond inserting its own caption, and a DSH upgrade that renames the
 * row seams below just leaves tables undecorated.
 *
 * Serializer rules (aligned with OpenChamber's table copy): links survive as
 * `[label](url)`, inline code keeps its backticks, bold/italic markers are
 * dropped (cells copy as plain text), column alignment is not carried over.
 * `colspan`/`rowspan` are flattened: spans render as ordinary cells.
 */

window.__ModuleLoader__.load({
	id: "dsh-markdown-table-to-clipboard",
	factory() {
		const NS = "markdownTableToClipboard";
		const PLUGIN = "dsh-markdown-table-to-clipboard";
		const BTN_CLASS = "dsh-mtc-btn";
		const STYLE_ATTR = "data-dsh-mtc-style";
		/**
		 * Assistant reply rows carry `data-chat-flow-kind="assistant-step"`.
		 * Reasoning content inside the same step is marked with
		 * `data-chat-group-part="reasoning"` (grouped seats) or renders through
		 * the compact Markdown variant (ungrouped seats); both are excluded.
		 * User messages never render `<table>` (plain-text factory) and tool
		 * results live under their own `tool-call` node kind, so this scope
		 * reaches assistant reply tables only.
		 */
		const ASSISTANT_STEP_SELECTOR =
			'[data-chat-flow-kind="assistant-step"]:not([data-chat-group-part="reasoning"])';
		const FLASH_MS = 2000;

		const DICTS = {
			en: {
				copyTable: "Click to copy this table",
				copied: "Copied",
				copyFailed: "Copy failed",
				toolbar: "Table actions"
			},
			zh: {
				copyTable: "点击复制这张表格",
				copied: "已复制",
				copyFailed: "复制失败",
				toolbar: "表格操作"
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

		/** Locale face captured in `apply`; DOM controls are created outside React. */
		const services = {
			locale: null,
			translate: fallbackTranslate
		};

		/* BEGIN PURE SERIALIZER */
		// Everything in this section operates on plain strings/nodes and never
		// touches `document` or `window`, so `scripts/test-serializer.mjs` can
		// lift it out of this file and exercise it under Node.
		const CAPTION_CLASS = "dsh-mtc-caption";
		const GROUP_CLASS = "dsh-mtc-group";

		/** Collapse every whitespace run (including NBSP) to one space and trim. */
		function normalizeCellText(text) {
			return String(text ?? "").replace(/\u00a0/g, " ").replace(/\s+/g, " ").trim();
		}

		/** Escape the two characters that would break a Markdown table cell. */
		function escapeMarkdownCell(text) {
			return String(text).replace(/\\/g, "\\\\").replace(/\|/g, "\\|");
		}

		/**
		 * Read one rendered cell back as Markdown-ish text.
		 *
		 * The walker intentionally uses only `nodeType`, `nodeName`,
		 * `childNodes`, `textContent`, and (for links) `getAttribute("href")`,
		 * which keeps it testable against plain-object fake nodes:
		 * - text nodes contribute their text;
		 * - `<a href>` becomes `[label](url)` (a bare URL becomes both parts);
		 * - `<code>` keeps backticks when its text has none;
		 * - `<br>` becomes a space; images contribute their alt text;
		 * - script/style/our own toolbar nodes contribute nothing;
		 * - every other element (bold, italic, spans, paragraphs, …) is
		 *   unwrapped to its children, so inline styling is dropped.
		 */
		function cellNodeToMarkdown(node) {
			if (node === null || node === undefined) return "";
			if (node.nodeType === 3) return node.textContent ?? "";
			if (node.nodeType !== 1) return "";
			const name = String(node.nodeName ?? "").toUpperCase();
			if (name === "BR") return " ";
			if (name === "SCRIPT" || name === "STYLE" || name === "BUTTON") return "";
			const classText = typeof node.className === "string" ? node.className : "";
			if (classText.includes(CAPTION_CLASS) || classText.includes(GROUP_CLASS)) return "";
			const walkChildren = () => {
				let out = "";
				const children = node.childNodes ?? [];
				for (let i = 0; i < children.length; i += 1) out += cellNodeToMarkdown(children[i]);
				return out;
			};
			if (name === "A") {
				const href = typeof node.getAttribute === "function" ? node.getAttribute("href") : null;
				const label = walkChildren();
				if (typeof href !== "string" || href.trim() === "") return label;
				const url = href.trim();
				const text = label.trim() === "" ? url : label.replace(/([[\]])/g, "\\$1");
				return `[${text}](${url})`;
			}
			if (name === "CODE") {
				const text = walkChildren();
				if (text.trim() === "" || text.includes("`")) return text;
				return `\`${text}\``;
			}
			if (name === "IMG") {
				const alt = typeof node.getAttribute === "function" ? node.getAttribute("alt") : null;
				return typeof alt === "string" ? alt : "";
			}
			return walkChildren();
		}

		/**
		 * Serialize rows of cell strings to a Markdown table.
		 *
		 * `aligns` holds per-column alignment (`"left" | "center" | "right"`)
		 * read from the header row, or nulls when the renderer set none.
		 * Ragged rows are padded with empty cells; each cell is normalized
		 * and escaped here.
		 */
		function rowsToMarkdown(rows, aligns) {
			if (!Array.isArray(rows) || rows.length === 0) return "";
			let width = 0;
			for (const row of rows) width = Math.max(width, Array.isArray(row) ? row.length : 0);
			if (width === 0) return "";
			const separatorFor = (index) => {
				const align = Array.isArray(aligns) ? aligns[index] : null;
				if (align === "center") return ":---:";
				if (align === "right") return "---:";
				if (align === "left") return ":---";
				return "---";
			};
			const line = (row) => {
				const cells = [];
				for (let i = 0; i < width; i += 1) {
					const value = Array.isArray(row) && i < row.length ? row[i] : "";
					cells.push(escapeMarkdownCell(normalizeCellText(value)));
				}
				return `| ${cells.join(" | ")} |`;
			};
			const separator = [];
			for (let i = 0; i < width; i += 1) separator.push(separatorFor(i));
			const out = [line(rows[0]), `| ${separator.join(" | ")} |`];
			for (let i = 1; i < rows.length; i += 1) out.push(line(rows[i]));
			return out.join("\n");
		}
		/* END PURE SERIALIZER */

		/** Read a rendered `<table>` into rows + header alignments for the serializer. */
		function readRenderedTable(table) {
			const rows = [];
			const aligns = [];
			for (let r = 0; r < table.rows.length; r += 1) {
				const cells = [];
				const row = table.rows[r];
				for (let c = 0; c < row.cells.length; c += 1) {
					const cell = row.cells[c];
					cells.push(cellNodeToMarkdown(cell));
					if (r === 0) {
						// The shipped renderer expresses alignment through the `align`
						// attribute or an inline `text-align` style; accept both.
						const raw =
							(typeof cell.getAttribute === "function" ? cell.getAttribute("align") : null) ??
							(typeof cell.align === "string" && cell.align !== "" ? cell.align : null) ??
							(typeof cell.style?.textAlign === "string" && cell.style.textAlign !== ""
								? cell.style.textAlign
								: null);
						const align = typeof raw === "string" ? raw.trim().toLowerCase() : "";
						aligns.push(align === "left" || align === "center" || align === "right" ? align : null);
					}
				}
				rows.push(cells);
			}
			return { rows, aligns };
		}

		/**
		 * Write text to the clipboard. Prefers the async Clipboard API; falls
		 * back to a temporary textarea + `execCommand` for contexts where the
		 * async API is unavailable or rejects.
		 */
		async function writeTextToClipboard(text) {
			const clipboard = typeof window !== "undefined" ? window.navigator?.clipboard : null;
			if (clipboard && typeof clipboard.writeText === "function") {
				try {
					await clipboard.writeText(text);
					return true;
				} catch {
					// fall through to the textarea path
				}
			}
			const area = document.createElement("textarea");
			area.value = text;
			area.setAttribute("readonly", "");
			area.style.position = "fixed";
			area.style.top = "-1000px";
			area.style.opacity = "0";
			document.body.appendChild(area);
			area.select();
			let ok = false;
			try {
				ok = document.execCommand("copy");
			} catch {
				ok = false;
			}
			area.remove();
			return ok;
		}

		const ICON_COPY =
			'<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
			'<rect x="5.6" y="5.6" width="7.9" height="7.9" rx="1.8"></rect>' +
			'<path d="M10.4 3.7A1.7 1.7 0 0 0 8.8 2H4.2A1.7 1.7 0 0 0 2.5 3.7v4.6c0 .7.4 1.3 1.1 1.5"></path>' +
			"</svg>";
		const ICON_CHECK =
			'<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
			'<path d="M3.5 8.4l3 3 6-6.2"></path>' +
			"</svg>";
		const ICON_CROSS =
			'<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
			'<path d="M4.2 4.2l7.6 7.6M11.8 4.2l-7.6 7.6"></path>' +
			"</svg>";

		const STYLES = [
			`table > caption.${CAPTION_CLASS}{caption-side:top;position:sticky;right:0;width:100%;height:28px;margin:0;padding:0;line-height:0;text-align:right;border:0;z-index:2}`,
			`table > caption.${CAPTION_CLASS} > .${GROUP_CLASS}{position:sticky;right:0;margin-left:auto;display:inline-flex;align-items:center;gap:2px;padding:3px;border-radius:10px;border:1px solid var(--dsw-alias-border-l3,rgba(128,128,128,.35));background:var(--dsw-alias-bg-layer-3,rgba(32,34,40,.92));box-shadow:0 8px 24px rgba(0,0,0,.22),0 1px 2px rgba(0,0,0,.16);-webkit-backdrop-filter:blur(12px);backdrop-filter:blur(12px);opacity:0;transform:translateY(2px);pointer-events:none;transition:opacity .12s ease,transform .12s ease;white-space:nowrap}`,
			`table:hover > caption.${CAPTION_CLASS} > .${GROUP_CLASS},table:focus-within > caption.${CAPTION_CLASS} > .${GROUP_CLASS},caption.${CAPTION_CLASS}:focus-within > .${GROUP_CLASS}{opacity:1;transform:none;pointer-events:auto}`,
			`@media (hover:none){table > caption.${CAPTION_CLASS} > .${GROUP_CLASS}{opacity:1;transform:none;pointer-events:auto}}`,
			`@media (prefers-reduced-motion:reduce){table > caption.${CAPTION_CLASS} > .${GROUP_CLASS}{transition:none}}`,
			`@media print{table > caption.${CAPTION_CLASS}{display:none}}`,
			`.${BTN_CLASS}{appearance:none;display:inline-flex;align-items:center;justify-content:center;width:26px;height:26px;padding:0;border:0;border-radius:var(--dsw-radius-sm,7px);background:transparent;color:var(--dsw-alias-label-secondary,#a9a9ae);cursor:pointer;transition:background .12s ease,color .12s ease}`,
			`.${BTN_CLASS}:hover{background:var(--dsw-alias-interactive-bg-hover,rgba(128,128,128,.18));color:var(--dsw-alias-label-primary,#f5f5f7)}`,
			`.${BTN_CLASS}:focus-visible{outline:2px solid var(--dsw-alias-brand-primary,#4d6bfe);outline-offset:1px}`,
			`.${BTN_CLASS} svg{width:15px;height:15px;display:block;pointer-events:none}`,
			`.${BTN_CLASS}[data-state="ok"]{color:var(--dsw-alias-state-success-primary,#3fb950)}`,
			`.${BTN_CLASS}[data-state="err"]{color:var(--dsw-alias-state-error-primary,#f85149)}`,
			`.${BTN_CLASS}[data-state="busy"]{opacity:.6}`
		].join("\n");

		/** Is this table an assistant-reply Markdown table this plugin should decorate? */
		function isCopyableTable(table) {
			if (!table || !table.isConnected) return false;
			if (table.rows.length === 0) return false;
			if (table.closest("pre, code, [contenteditable='true']") !== null) return false;
			// The *nearest* flow-kind ancestor must be the assistant step itself:
			// tool results render their own Markdown tables under `tool-call`.
			const kindHost = table.closest("[data-chat-flow-kind]");
			if (kindHost === null || kindHost.dataset.chatFlowKind !== "assistant-step") return false;
			if (kindHost.dataset.chatGroupPart === "reasoning") return false;
			// Ungrouped seats carry no group-part; their reasoning renders in the
			// compact variant, which must stay undecorated like grouped reasoning.
			if (table.closest('[data-markdown-variant="compact"]') !== null) return false;
			return true;
		}

		/** Keep the accessible name and the hover hint (`title`) in sync. */
		function syncButtonLabel(button, key) {
			const text = services.translate(key);
			button.setAttribute("aria-label", text);
			button.title = text;
		}

		function makeButton() {
			const button = document.createElement("button");
			button.type = "button";
			button.className = BTN_CLASS;
			syncButtonLabel(button, "copyTable");
			button.innerHTML = ICON_COPY;
			return button;
		}

		function decorateTable(table) {
			if (table.querySelector(`caption.${CAPTION_CLASS}`) !== null) return;
			const caption = document.createElement("caption");
			caption.className = CAPTION_CLASS;
			const group = document.createElement("span");
			group.className = GROUP_CLASS;
			group.setAttribute("role", "toolbar");
			group.setAttribute("aria-label", services.translate("toolbar"));
			group.appendChild(makeButton());
			caption.appendChild(group);
			table.insertBefore(caption, table.firstChild);
		}

		function scanTables() {
			for (const table of document.querySelectorAll(`${ASSISTANT_STEP_SELECTOR} table`)) {
				if (!isCopyableTable(table)) continue;
				decorateTable(table);
			}
		}

		/** Refresh visible labels after a locale change. */
		function refreshLabels() {
			for (const button of document.querySelectorAll(`.${BTN_CLASS}`)) {
				if (button.dataset.state !== "ok" && button.dataset.state !== "err") {
					syncButtonLabel(button, "copyTable");
				}
			}
			for (const group of document.querySelectorAll(`.${GROUP_CLASS}`)) {
				group.setAttribute("aria-label", services.translate("toolbar"));
			}
		}

		const flashTimers = new WeakMap();

		function flashButton(button, ok) {
			const previous = flashTimers.get(button);
			if (previous !== undefined) clearTimeout(previous);
			button.dataset.state = ok ? "ok" : "err";
			button.innerHTML = ok ? ICON_CHECK : ICON_CROSS;
			syncButtonLabel(button, ok ? "copied" : "copyFailed");
			const timer = setTimeout(() => {
				flashTimers.delete(button);
				if (!button.isConnected) return;
				delete button.dataset.state;
				button.innerHTML = ICON_COPY;
				syncButtonLabel(button, "copyTable");
			}, FLASH_MS);
			flashTimers.set(button, timer);
		}

		async function runCopy(button, table) {
			if (button.dataset.state === "busy") return;
			button.dataset.state = "busy";
			let ok = false;
			try {
				const { rows, aligns } = readRenderedTable(table);
				const markdown = rowsToMarkdown(rows, aligns);
				if (markdown !== "") ok = await writeTextToClipboard(markdown);
			} catch (error) {
				console.error(`[${PLUGIN}] copy failed:`, error);
				ok = false;
			}
			if (button.isConnected) flashButton(button, ok);
			else delete button.dataset.state;
		}

		function onDocumentClick(event) {
			const target = event.target;
			const button = target instanceof Element ? target.closest(`.${BTN_CLASS}`) : null;
			if (button === null) return;
			const table = button.closest("table");
			if (table === null) return;
			event.preventDefault();
			void runCopy(button, table);
		}

		function startDomObserver() {
			if (typeof document === "undefined" || typeof MutationObserver === "undefined") {
				return () => {};
			}
			const root = document.body ?? document.documentElement;
			if (!root) return () => {};
			let frame = null;
			const schedule = () => {
				if (frame !== null) return;
				if (typeof requestAnimationFrame !== "function") {
					scanTables();
					return;
				}
				frame = requestAnimationFrame(() => {
					frame = null;
					scanTables();
				});
			};
			scanTables();
			const observer = new MutationObserver(schedule);
			observer.observe(root, { childList: true, subtree: true });
			document.addEventListener("click", onDocumentClick, true);
			let unsubscribeLocale = () => {};
			if (services.locale && typeof services.locale.subscribe === "function") {
				try {
					unsubscribeLocale = services.locale.subscribe(() => refreshLabels());
				} catch {
					unsubscribeLocale = () => {};
				}
			}
			return () => {
				observer.disconnect();
				if (frame !== null && typeof cancelAnimationFrame === "function") cancelAnimationFrame(frame);
				document.removeEventListener("click", onDocumentClick, true);
				unsubscribeLocale();
				for (const caption of document.querySelectorAll(`caption.${CAPTION_CLASS}`)) caption.remove();
			};
		}

		return {
			inject: ["locale"],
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

				try {
					ctx.effect(() => {
						const styleElement = document.createElement("style");
						styleElement.setAttribute(STYLE_ATTR, "");
						styleElement.dataset.dshPlugin = PLUGIN;
						styleElement.textContent = STYLES;
						(document.head ?? document.documentElement).appendChild(styleElement);
						return () => {
							styleElement.remove();
						};
					});
				} catch {
					// a stylesheet failure leaves the feature inert, not broken
				}

				ctx.effect(() => startDomObserver());
			}
		};
	}
});
