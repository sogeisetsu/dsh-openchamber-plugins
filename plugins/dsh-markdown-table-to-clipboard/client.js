// GENERATED FILE — do not edit. Built from src/ by `node scripts/build-client.mjs`.
/**
 * dsh-markdown-table-to-clipboard — copy one rendered Markdown table.
 *
 * A MutationObserver watches the conversation DOM and the right-sidebar
 * Markdown file preview. Every table that the shipped Markdown renderer
 * produced inside an assistant reply or inside that preview gets a small
 * toolbar in its `<caption>`: one copy button that serializes the rendered
 * rows back to Markdown text and writes it to the clipboard, and a second one
 * that paints the rendered table onto a canvas and copies it as a PNG image.
 *
 * Why a `<caption>` and not a wrapper element: the table tree belongs to the
 * shipped renderer, and a wrapper inserted around or before the table is torn
 * out by the next streaming re-render. A caption is the table's own child, so
 * it travels with the table; when the renderer rebuilds the table element the
 * observer simply decorates the new node on its next scan. The caption is
 * sticky-pinned to the right edge so the button stays reachable while a wide
 * table scrolls horizontally.
 *
 * The copy toolbar is additive and fails soft: it never moves or rewrites
 * shipped nodes beyond inserting its own caption, and a DSH upgrade that
 * renames the row seams below just leaves tables undecorated. The separate
 * line-break pass rewrites only literal `<br>` text in scoped table cells and
 * restores it on cleanup.
 *
 * Serializer rules (aligned with OpenChamber's table copy): links survive as
 * `[label](url)`, inline code keeps its backticks, bold/italic markers are
 * dropped (cells copy as plain text), column alignment is carried over when
 * the renderer marks it, and `colspan`/`rowspan` are flattened: spans render
 * as ordinary cells.
 *
 * The second toolbar button paints the same rendered table onto a 2x canvas
 * (effective background, computed column widths/fonts/colours/borders, wrapped
 * inline runs) and writes the PNG blob to the clipboard as `image/png`.
 *
 * The same plugin also occupies the Chat footer's `conversation.chat.assistant-actions`
 * slot with a small React component: it shows the completed turn's duration
 * (formatted like OpenChamber's footer) and a button that copies the closing
 * assistant answer as a PNG image. The answer capture clones the rendered
 * answer DOM, inlines its computed styles, embeds the used fonts and images,
 * and rasterizes the clone through an SVG `foreignObject` onto a canvas before
 * writing the PNG to the clipboard.
 */

window.__ModuleLoader__.load({
	id: "dsh-markdown-table-to-clipboard",
	factory(require) {
		const React = require("react");
		const h = React.createElement;
		let createPortal = null;
		try {
			const reactDom = require("react-dom");
			if (reactDom && typeof reactDom.createPortal === "function") createPortal = reactDom.createPortal;
		} catch {
			// a composition without react-dom keeps the panel inline
		}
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
		/** Wrapper the right-sidebar document preview puts around its Markdown body. */
		const PREVIEW_SELECTOR = "[data-document-markdown]";
		const FLASH_MS = 2000;

		const DICTS = {
			en: {
				copyTable: "Click to copy this table",
				copyImage: "Copy table as image",
				copyAnswerImage: "Copy answer as image",
				copying: "Copying…",
				"duration.label": "Duration",
				copied: "Copied",
				copyFailed: "Copy failed",
				toolbar: "Table actions",
				"settings.hideFeedbackTitle": "Message feedback buttons",
				"settings.hideFeedbackDesc": "Hide the like and dislike buttons under assistant answers. Turn this off to show them again.",
				"settings.hideFeedbackLabel": "Hide like and dislike buttons",
				"settings.hideFeedbackAria": "Hide like and dislike buttons",
				"duration.hourUnit": "h ",
				"duration.minuteUnit": "m ",
				"duration.secondUnit": "s",
				"durationPanel.title": "Time for this turn",
				"durationPanel.model": "Model time",
				"durationPanel.ttft": "First token wait",
				"durationPanel.decode": "Generation time",
				"durationPanel.speed": "Tokens per second (TPS)",
				"durationPanel.tools": "Tool time",
				"durationPanel.other": "Other"
			},
			zh: {
				copyTable: "点击复制这张表格",
				copyImage: "复制为图片",
				copyAnswerImage: "复制回答为图片",
				copying: "正在复制…",
				"duration.label": "用时",
				copied: "已复制",
				copyFailed: "复制失败",
				toolbar: "表格操作",
				"settings.hideFeedbackTitle": "回答的点赞与点踩",
				"settings.hideFeedbackDesc": "隐藏助手回答下方的点赞和点踩按钮；关闭此项后恢复显示。",
				"settings.hideFeedbackLabel": "隐藏点赞和点踩按钮",
				"settings.hideFeedbackAria": "隐藏点赞和点踩按钮",
				"duration.hourUnit": "小时",
				"duration.minuteUnit": "分",
				"duration.secondUnit": "秒",
				"durationPanel.title": "本轮用时",
				"durationPanel.model": "模型用时",
				"durationPanel.ttft": "首 token 等待",
				"durationPanel.decode": "生成用时",
				"durationPanel.speed": "输出速度（TPS）",
				"durationPanel.tools": "工具用时",
				"durationPanel.other": "其他"
			}
		};

		/** Bundled fallback dictionary; the bound locale service wins when available. */
		const fallbackTranslate = (key) => DICTS.en[key] ?? key;

		/** Locale face captured in `apply`; DOM controls are created outside React. */
		const services = {
			ctx: null,
			locale: null,
			translate: fallbackTranslate
		};
		/* BEGIN PURE SERIALIZER */
		// Everything in this section operates on plain strings/nodes and never
		// touches `document` or `window`, so `scripts/test-serializer.mjs` can
		// lift it out of this file and exercise it under Node.
		const CAPTION_CLASS = "dsh-mtc-caption";
		const GROUP_CLASS = "dsh-mtc-group";
		const TABLE_BR_RE = /<\s*br\s*\/?\s*>/giu;

		/** Convert literal `<br>` tags inside one text value to line breaks. */
		function replaceTableBrWithNewline(text) {
			return String(text ?? "").replace(TABLE_BR_RE, "\n");
		}

		/** Collapse spaces per line while preserving explicit line breaks. */
		function normalizeCellText(text) {
			return String(text ?? "")
				.replace(/\r\n?/g, "\n")
				.split("\n")
				.map((line) => line.replace(/\s+/g, " ").trim())
				.join("\n");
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
		 * - `<br>` becomes a newline; images contribute their alt text;
		 * - script/style/our own toolbar nodes contribute nothing;
		 * - every other element (bold, italic, spans, paragraphs, …) is
		 *   unwrapped to its children, so inline styling is dropped.
		 */
		function cellNodeToMarkdown(node) {
			if (node === null || node === undefined) return "";
			if (node.nodeType === 3) return node.textContent ?? "";
			if (node.nodeType !== 1) return "";
			const name = String(node.nodeName ?? "").toUpperCase();
			if (name === "BR") return "\n";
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
					cells.push(escapeMarkdownCell(normalizeCellText(value).replace(/\n/g, "<br>")));
				}
				return `| ${cells.join(" | ")} |`;
			};
			const separator = [];
			for (let i = 0; i < width; i += 1) separator.push(separatorFor(i));
			const out = [line(rows[0]), `| ${separator.join(" | ")} |`];
			for (let i = 1; i < rows.length; i += 1) out.push(line(rows[i]));
			return out.join("\n");
		}

		/** Parse the `rgb()` / `rgba()` / hex colour forms computed styles return. */
		function parseCssColor(value) {
			if (typeof value !== "string") return null;
			const text = value.trim().toLowerCase();
			if (text === "") return null;
			if (text === "transparent") return { r: 0, g: 0, b: 0, a: 0 };
			if (text.startsWith("#")) {
				const hex = text.slice(1);
				if (!/^[0-9a-f]+$/.test(hex)) return null;
				if (hex.length === 3 || hex.length === 4) {
					const channel = (index) => parseInt(hex[index] + hex[index], 16);
					return {
						r: channel(0),
						g: channel(1),
						b: channel(2),
						a: hex.length === 4 ? channel(3) / 255 : 1
					};
				}
				if (hex.length === 6 || hex.length === 8) {
					const channel = (index) => parseInt(hex.slice(index, index + 2), 16);
					return {
						r: channel(0),
						g: channel(2),
						b: channel(4),
						a: hex.length === 8 ? channel(6) / 255 : 1
					};
				}
				return null;
			}
			const match = text.match(
				/^rgba?\(\s*(-?[\d.]+)[\s,]+(-?[\d.]+)[\s,]+(-?[\d.]+)(?:[\s,/]+(-?[\d.]+%?))?\s*\)$/
			);
			if (match === null) return null;
			const channel = (raw) => Math.max(0, Math.min(255, Math.round(Number(raw))));
			const rawAlpha = match[4];
			let alpha = 1;
			if (rawAlpha !== undefined) {
				alpha = rawAlpha.endsWith("%") ? parseFloat(rawAlpha) / 100 : parseFloat(rawAlpha);
				if (!Number.isFinite(alpha)) alpha = 1;
			}
			return {
				r: channel(match[1]),
				g: channel(match[2]),
				b: channel(match[3]),
				a: Math.max(0, Math.min(1, alpha))
			};
		}

		/** Source-over composite `top` onto an opaque-ish `bottom` colour. */
		function compositeColor(top, bottom) {
			const topAlpha = top ? top.a : 0;
			const bottomAlpha = bottom ? bottom.a : 0;
			const alpha = topAlpha + bottomAlpha * (1 - topAlpha);
			if (alpha <= 0) return { r: 0, g: 0, b: 0, a: 0 };
			const mix = (t, b) => Math.round((t * topAlpha + b * bottomAlpha * (1 - topAlpha)) / alpha);
			return {
				r: mix(top.r, bottom.r),
				g: mix(top.g, bottom.g),
				b: mix(top.b, bottom.b),
				a: Math.round(alpha * 1000) / 1000
			};
		}

		/** Format a parsed colour back into a canvas-safe `rgb()`/`rgba()` string. */
		function cssColor(color) {
			if (!color) return "rgba(0, 0, 0, 0)";
			if (color.a >= 1) return `rgb(${color.r}, ${color.g}, ${color.b})`;
			return `rgba(${color.r}, ${color.g}, ${color.b}, ${color.a})`;
		}

		const CJK_BREAK_RE =
			/[\u2E80-\u2FFF\u3000-\u303F\u3040-\u30FF\u3100-\u312F\u31A0-\u31BF\u3200-\u32FF\u3300-\u33FF\u3400-\u4DBF\u4E00-\u9FFF\uF900-\uFAFF\uFE30-\uFE4F\uFF00-\uFFEF]/;

		/**
		 * Wrap styled text runs into lines that fit `maxWidth`.
		 *
		 * Each run is `{ text, font, ... }` and keeps its object identity so the
		 * painter can read font/colour/background from the segment. `break: true`
		 * forces a new line. Whitespace collapses to single spaces; spaces at the
		 * start/end of a line are dropped. CJK characters break per character,
		 * Latin words break at spaces, and an over-wide word splits by character.
		 * `measure(text, font)` returns the advance width in CSS pixels.
		 */
		function wrapStyledRuns(runs, maxWidth, measure) {
			const lines = [];
			let line = [];
			let lineWidth = 0;
			let pendingSpace = false;
			const appendSpace = (font) => {
				if (line.length === 0) return;
				const last = line[line.length - 1];
				const width = measure(" ", font);
				last.text += " ";
				last.width += width;
				lineWidth += width;
			};
			const appendSegment = (text, run, width) => {
				if (text === "") return;
				const last = line.length > 0 ? line[line.length - 1] : null;
				if (last !== null && last.run === run) {
					last.text += text;
					last.width += width;
				} else {
					line.push({ text, run, width });
				}
				lineWidth += width;
			};
			const finishLine = () => {
				lines.push(line);
				line = [];
				lineWidth = 0;
				pendingSpace = false;
			};
			for (const run of runs) {
				if (!run) continue;
				if (run.break) {
					finishLine();
					continue;
				}
				const pieces = String(run.text ?? "").split(/\r\n?|\n/);
				for (let pieceIndex = 0; pieceIndex < pieces.length; pieceIndex += 1) {
					if (pieceIndex > 0) finishLine();
					const normalized = pieces[pieceIndex].replace(/\s+/g, " ");
					if (normalized === "") continue;
					const font = run.font ?? "";
					let index = 0;
					while (index < normalized.length) {
						const ch = normalized[index];
						if (ch === " ") {
							pendingSpace = true;
							index += 1;
							continue;
						}
						let token = ch;
						if (CJK_BREAK_RE.test(ch)) {
							index += 1;
						} else {
							let next = index + 1;
							while (next < normalized.length) {
								const cj = normalized[next];
								if (cj === " " || CJK_BREAK_RE.test(cj)) break;
								token += cj;
								next += 1;
							}
							index = next;
						}
						const tokenWidth = measure(token, font);
						const spaceWidth = pendingSpace && line.length > 0 ? measure(" ", font) : 0;
						if (line.length > 0 && lineWidth + spaceWidth + tokenWidth > maxWidth + 0.01) {
							finishLine();
						}
						if (pendingSpace && line.length > 0) appendSpace(font);
						pendingSpace = false;
						if (maxWidth > 0 && line.length === 0 && tokenWidth > maxWidth + 0.01) {
							for (const char of token) {
								const charWidth = measure(char, font);
								if (line.length > 0 && lineWidth + charWidth > maxWidth + 0.01) finishLine();
								appendSegment(char, run, charWidth);
							}
						} else {
							appendSegment(token, run, tokenWidth);
						}
					}
				}
			}
			if (line.length > 0 || lines.length === 0) lines.push(line);
			return lines;
		}

		/**
		 * Decide from DOM ancestry facts whether a table sits in a surface this
		 * plugin decorates: an assistant reply or the right-sidebar Markdown
		 * file preview. `scope` carries:
		 * - `inCode`: inside `pre`, `code`, or a contenteditable host;
		 * - `inPreview`: inside the sidebar preview's Markdown body;
		 * - `chatFlowKind`: nearest `[data-chat-flow-kind]` value, when any;
		 * - `groupPart`: that host's `data-chat-group-part` value, when any;
		 * - `compact`: inside the compact Markdown variant.
		 */
		function isCopyableTableScope(scope) {
			if (!scope || scope.inCode === true) return false;
			if (scope.inPreview === true) return true;
			if (scope.chatFlowKind !== "assistant-step") return false;
			if (scope.groupPart === "reasoning") return false;
			if (scope.compact === true) return false;
			return true;
		}

		const EXPORT_FROZEN_BOX_PROPERTIES = new Set([
			"width", "height", "inline-size", "block-size",
			"min-width", "min-height", "min-inline-size", "min-block-size",
			"max-width", "max-height", "max-inline-size", "max-block-size"
		]);
		const EXPORT_REPLACED_TAGS = new Set([
			"IMG", "SVG", "CANVAS", "VIDEO", "AUDIO", "IFRAME", "OBJECT", "EMBED", "INPUT", "TEXTAREA", "SELECT"
		]);

		/**
		 * Whether one computed box-size property must not be frozen on an
		 * inline code pill or file-link button. Those boxes shrink to their
		 * content in the live answer; copying their used width/height pins a
		 * size that SVG rasterization can outgrow by a fraction, forcing text
		 * inside the fixed box to wrap or spill. Replaced elements (the link
		 * and copy icons, images, inputs) keep their explicit size because
		 * they have no text layout to re-fit from.
		 */
		function shouldSkipFrozenBoxProperty(property, tagName, unfrozen) {
			if (!unfrozen) return false;
			if (EXPORT_REPLACED_TAGS.has(String(tagName ?? "").toUpperCase())) return false;
			return EXPORT_FROZEN_BOX_PROPERTIES.has(property);
		}

		/** Elapsed milliseconds between two epoch stamps, or null when unusable. */
		function elapsedBetween(start, end) {
			if (typeof start !== "number" || typeof end !== "number") return null;
			if (!Number.isFinite(start) || !Number.isFinite(end) || end < start) return null;
			return end - start;
		}

		/** Provider-reported completion tokens, guarded like DSH's stats projection. */
		function usageOutputTokens(usage) {
			if (typeof usage !== "object" || usage === null) return null;
			const value = usage.outputTokens;
			return typeof value === "number" && Number.isFinite(value) && value >= 0 ? value : null;
		}

		/**
		 * Same rounding as DSH's decode-throughput reading: whole tokens from
		 * ten up, one decimal below.
		 */
		function formatTokensPerSecond(tps) {
			const clamped = Math.max(0, tps);
			return clamped >= 10 ? String(Math.round(clamped)) : String(Math.round(clamped * 10) / 10);
		}

		/** Recorded generation speed as `45 tok/s`, or empty when not derivable. */
		function formatTokenSpeed(tokens, decodeMs) {
			if (typeof tokens !== "number" || !Number.isFinite(tokens) || tokens <= 0) return "";
			if (typeof decodeMs !== "number" || !Number.isFinite(decodeMs) || decodeMs <= 0) return "";
			return `${formatTokensPerSecond(tokens / (decodeMs / 1000))} tok/s`;
		}

		/**
		 * Format an elapsed duration exactly as the shipped Chat turn header does:
		 * whole seconds floored, hours/minutes only when nonzero, units supplied by
		 * the active locale. Missing units fall back to the English labels.
		 */
		function formatAnswerDuration(durationMs, units) {
			if (typeof durationMs !== "number" || !Number.isFinite(durationMs) || durationMs < 0) return "";
			const hourUnit = units && typeof units.hourUnit === "string" ? units.hourUnit : "h ";
			const minuteUnit = units && typeof units.minuteUnit === "string" ? units.minuteUnit : "m ";
			const secondUnit = units && typeof units.secondUnit === "string" ? units.secondUnit : "s";
			const total = Math.max(0, Math.floor(durationMs / 1000));
			const hours = Math.floor(total / 3600);
			const minutes = Math.floor(total / 60) % 60;
			const seconds = total % 60;
			let text = "";
			if (hours > 0) text += `${hours}${hourUnit}`;
			if (total >= 60) text += `${minutes}${minuteUnit}`;
			text += `${seconds}${secondUnit}`;
			return text;
		}

		/**
		 * Allocate whole displayed seconds so they sum to `totalSeconds`.
		 * Each part starts at its floored exact share; remaining seconds go to
		 * the largest fractional remainders (stable order on ties).
		 */
		function allocateDisplayedSeconds(parts, totalSeconds) {
			const seconds = Math.max(0, Math.floor(totalSeconds));
			const weights = parts.map((ms) => (
				typeof ms === "number" && Number.isFinite(ms) ? Math.max(0, ms) : 0
			));
			const sum = weights.reduce((total, value) => total + value, 0);
			if (sum <= 0) return parts.map((_, index) => (index === 0 ? seconds : 0));
			const exact = weights.map((value) => (value / sum) * seconds);
			const out = exact.map((value) => Math.floor(value));
			const left = seconds - out.reduce((total, value) => total + value, 0);
			const order = exact
				.map((value, index) => ({ index, fraction: value - Math.floor(value) }))
				.sort((a, b) => b.fraction - a.fraction || a.index - b.index);
			for (let i = 0; i < left; i += 1) out[order[i % order.length].index] += 1;
			return out;
		}

		/**
		 * Build the display rows for one completed turn's timing breakdown.
		 * Unrecorded readings are omitted instead of shown as "not recorded";
		 * whole-second display values are allocated so the top-level rows add
		 * up to the total and first-token wait + generation equal model time.
		 */
		function formatDurationBreakdown(breakdown, units) {
			const info = breakdown && typeof breakdown === "object" ? breakdown : {};
			const hasTotal = typeof info.totalMs === "number" && Number.isFinite(info.totalMs);
			const totalSeconds = hasTotal ? Math.max(1, Math.floor(Math.max(0, info.totalMs) / 1000)) : 0;
			const modelAvailable = typeof info.modelRecorded === "number" && info.modelRecorded > 0;
			const toolAvailable = typeof info.toolCalls === "number"
				&& (info.toolCalls === 0 || (typeof info.toolRecorded === "number" && info.toolRecorded > 0));
			const otherAvailable = info.complete === true && hasTotal;
			const modelMs = typeof info.modelMs === "number" && Number.isFinite(info.modelMs) ? info.modelMs : 0;
			const toolMs = typeof info.toolMs === "number" && Number.isFinite(info.toolMs) ? info.toolMs : 0;
			const otherMs = otherAvailable ? Math.max(0, info.totalMs - modelMs - toolMs) : 0;
			const topMs = [
				modelAvailable ? modelMs : 0,
				toolAvailable ? toolMs : 0,
				otherAvailable ? otherMs : 0
			];
			const topSeconds = otherAvailable && totalSeconds > 0
				? allocateDisplayedSeconds(topMs, totalSeconds)
				: [
					modelAvailable ? Math.floor(modelMs / 1000) : 0,
					toolAvailable ? Math.floor(toolMs / 1000) : 0,
					otherAvailable ? Math.floor(otherMs / 1000) : 0
				];
			const rows = [];
			const addRow = (key, seconds, sub = false) => {
				rows.push({ key, seconds, text: formatAnswerDuration(seconds * 1000, units), sub });
			};
			if (modelAvailable) addRow("model", topSeconds[0]);
			const steps = typeof info.modelRecorded === "number" ? info.modelRecorded : 0;
			const subAvailable = modelAvailable && steps > 0
				&& info.ttftRecorded === steps && info.decodeRecorded === steps;
			if (subAvailable) {
				const ttftMs = typeof info.ttftMs === "number" && Number.isFinite(info.ttftMs) ? info.ttftMs : 0;
				const decodeMs = typeof info.decodeMs === "number" && Number.isFinite(info.decodeMs) ? info.decodeMs : 0;
				const subSeconds = allocateDisplayedSeconds([ttftMs, decodeMs], topSeconds[0]);
				addRow("ttft", subSeconds[0], true);
				addRow("decode", subSeconds[1], true);
			}
			const decodeTokenRecorded = typeof info.decodeTokenRecorded === "number" ? info.decodeTokenRecorded : 0;
			if (modelAvailable && steps > 0 && info.decodeRecorded === steps && decodeTokenRecorded === steps) {
				const speedText = formatTokenSpeed(info.decodeTokens, info.decodeMs);
				if (speedText !== "") rows.push({ key: "speed", text: speedText, sub: true });
			}
			if (toolAvailable) addRow("tools", topSeconds[1]);
			if (otherAvailable) addRow("other", topSeconds[2]);
			return rows;
		}

		/**
		 * Whether one model stream chunk carries the first output token.
		 * Mirrors `isTokenDelta` in DSH's LLM stream package.
		 */
		function isTokenDeltaChunk(chunk) {
			if (!chunk || typeof chunk !== "object") return false;
			if (chunk.type === "text-delta" || chunk.type === "reasoning-delta") return chunk.text !== "";
			if (chunk.type === "tool-call-delta") return chunk.argumentsDelta !== "" || chunk.name !== undefined;
			return false;
		}

		/** Reconstruct the first matching packed-run member's timestamp. */
		function firstRunMemberTime(run, predicate) {
			const fragments = run.type === "tool-call-chunks" ? run.args : run.texts;
			if (!Array.isArray(fragments)) return undefined;
			if (typeof run.time0 !== "number" || !Number.isFinite(run.time0)) return undefined;
			const gaps = Array.isArray(run.dt) ? run.dt : [];
			let time = run.time0;
			for (let index = 0; index < fragments.length; index += 1) {
				if (index > 0) {
					const gap = gaps[index - 1];
					if (typeof gap !== "number" || !Number.isFinite(gap)) return undefined;
					time += gap;
				}
				const fragment = fragments[index];
				if (typeof fragment === "string" && predicate(fragment)) return time;
			}
			return undefined;
		}

		/**
		 * First token timestamp in one durable Assistant compact stream.
		 * Mirrors `assistantStreamFirstTokenTime` from DSH's LLM package: the
		 * Chat snapshot drops the live first-token reading when a Step settles,
		 * while the durable `assistant/message` and `assistant/attempt` events
		 * keep the exact timed stream used by the shipped statistics view.
		 */
		function assistantStreamFirstTokenTime(stream) {
			if (!Array.isArray(stream)) return undefined;
			for (const record of stream) {
				if (!record || typeof record !== "object") continue;
				if (record.type === "chunk") {
					if (isTokenDeltaChunk(record.chunk)
						&& typeof record.time === "number" && Number.isFinite(record.time)) {
						return record.time;
					}
					continue;
				}
				if (record.type === "text-chunks" || record.type === "reasoning-chunks") {
					const time = firstRunMemberTime(record, (fragment) => fragment !== "");
					if (time !== undefined) return time;
					continue;
				}
				if (record.type === "tool-call-chunks") {
					if (record.name !== undefined) {
						if (typeof record.time0 === "number" && Number.isFinite(record.time0)) return record.time0;
						continue;
					}
					const time = firstRunMemberTime(record, (fragment) => fragment !== "");
					if (time !== undefined) return time;
				}
			}
			return undefined;
		}

		/** Normalize one Session event-window entry to its event, ignoring transient rows. */
		function durableEventOfEntry(entry) {
			if (!entry || typeof entry !== "object") return null;
			if (entry.type === "transient") return null;
			if (entry.type === "event" && entry.event && typeof entry.event === "object") return entry.event;
			return typeof entry.type === "string" && entry.data !== undefined ? entry : null;
		}

		/**
		 * Fold a contiguous Session event window into per-turn first-token and
		 * generation timings. Mirrors the `sessionStats` projection: retries in a
		 * Step keep the earliest recorded first token, and only assembled
		 * `assistant/message` events contribute a Step's timing.
		 */
		function turnTokenTimingsFromEvents(entries) {
			const turnTimings = new Map();
			if (!Array.isArray(entries)) return turnTimings;
			const openSteps = new Map();
			const stepKey = (turn, step) => `${turn}:${step}`;
			for (const entry of entries) {
				const event = durableEventOfEntry(entry);
				if (!event || typeof event.type !== "string") continue;
				const data = event.data && typeof event.data === "object" ? event.data : null;
				if (event.type === "step/start") {
					if (!data || typeof data.turn !== "number" || typeof data.step !== "number") continue;
					if (typeof event.time !== "number" || !Number.isFinite(event.time)) continue;
					openSteps.set(stepKey(data.turn, data.step), {
						startTime: event.time,
						firstTokenTime: null
					});
				} else if (event.type === "assistant/attempt") {
					if (!data || typeof data.turn !== "number" || typeof data.step !== "number") continue;
					const open = openSteps.get(stepKey(data.turn, data.step));
					if (!open || open.firstTokenTime !== null) continue;
					const first = assistantStreamFirstTokenTime(data.stream);
					if (typeof first === "number" && Number.isFinite(first)) open.firstTokenTime = first;
				} else if (event.type === "assistant/message") {
					if (!data || typeof data.turn !== "number" || typeof data.step !== "number") continue;
					const key = stepKey(data.turn, data.step);
					const open = openSteps.get(key);
					if (!open) continue;
					openSteps.delete(key);
					if (typeof event.time !== "number" || !Number.isFinite(event.time)) continue;
					let first = open.firstTokenTime;
					if (typeof first !== "number" || !Number.isFinite(first)) {
						first = assistantStreamFirstTokenTime(data.stream);
					}
					const current = turnTimings.get(data.turn) || {
						modelMs: 0,
						modelRecorded: 0,
						ttftMs: 0,
						ttftRecorded: 0,
						decodeMs: 0,
						decodeRecorded: 0,
						decodeTokens: 0,
						decodeTokenRecorded: 0
					};
					const next = {
						modelMs: current.modelMs + Math.max(0, event.time - open.startTime),
						modelRecorded: current.modelRecorded + 1,
						ttftMs: current.ttftMs,
						ttftRecorded: current.ttftRecorded,
						decodeMs: current.decodeMs,
						decodeRecorded: current.decodeRecorded,
						decodeTokens: current.decodeTokens,
						decodeTokenRecorded: current.decodeTokenRecorded
					};
					if (typeof first === "number" && Number.isFinite(first)) {
						next.ttftMs += Math.max(0, first - open.startTime);
						next.ttftRecorded += 1;
						next.decodeMs += Math.max(0, event.time - first);
						next.decodeRecorded += 1;
						const tokens = usageOutputTokens(data.usage);
						if (tokens !== null) {
							next.decodeTokens += tokens;
							next.decodeTokenRecorded += 1;
						}
					}
					turnTimings.set(data.turn, next);
				} else if (event.type === "step/end") {
					if (!data || typeof data.turn !== "number" || typeof data.step !== "number") continue;
					openSteps.delete(stepKey(data.turn, data.step));
				}
			}
			return turnTimings;
		}

		/**
		 * Merge stream-derived token timings into a turn breakdown. Keep the
		 * snapshot reading when it recorded more Steps, and prefer the durable
		 * stream reading when the snapshot dropped the settled first token.
		 */
		function mergeBreakdownTokenTimings(breakdown, timing) {
			if (!breakdown || typeof breakdown !== "object") return breakdown;
			if (!timing || typeof timing !== "object") return breakdown;
			const merged = { ...breakdown };
			let changed = false;
			// DSH 0.3.0-rc.2 removed `timing` from the Chat snapshot's
			// `finalNode`, so the durable event window is the only source for
			// model time on current DSH. An older snapshot reading wins when it
			// recorded at least as many model steps.
			const snapshotModel = typeof breakdown.modelRecorded === "number" ? breakdown.modelRecorded : 0;
			const eventModel = typeof timing.modelRecorded === "number" ? timing.modelRecorded : 0;
			if (eventModel > snapshotModel && typeof timing.modelMs === "number") {
				merged.modelMs = timing.modelMs;
				merged.modelRecorded = eventModel;
				changed = true;
			}
			const snapshotTtft = typeof breakdown.ttftRecorded === "number" ? breakdown.ttftRecorded : 0;
			if (typeof timing.ttftRecorded === "number" && timing.ttftRecorded > snapshotTtft) {
				merged.ttftMs = timing.ttftMs;
				merged.ttftRecorded = timing.ttftRecorded;
				changed = true;
			}
			const snapshotDecode = typeof breakdown.decodeRecorded === "number" ? breakdown.decodeRecorded : 0;
			const eventDecode = typeof timing.decodeRecorded === "number" ? timing.decodeRecorded : 0;
			if (eventDecode > snapshotDecode) {
				merged.decodeMs = timing.decodeMs;
				merged.decodeRecorded = eventDecode;
				merged.decodeTokens = typeof timing.decodeTokens === "number" ? timing.decodeTokens : 0;
				merged.decodeTokenRecorded = typeof timing.decodeTokenRecorded === "number" ? timing.decodeTokenRecorded : 0;
				changed = true;
			} else if (eventDecode === snapshotDecode) {
				const snapshotTokens = typeof breakdown.decodeTokenRecorded === "number" ? breakdown.decodeTokenRecorded : 0;
				const eventTokens = typeof timing.decodeTokenRecorded === "number" ? timing.decodeTokenRecorded : 0;
				if (eventTokens > snapshotTokens) {
					merged.decodeTokens = timing.decodeTokens;
					merged.decodeTokenRecorded = eventTokens;
					changed = true;
				}
			}
			if (changed) {
				const assistantSteps = typeof merged.assistantSteps === "number" ? merged.assistantSteps : 0;
				const modelRecorded = typeof merged.modelRecorded === "number" ? merged.modelRecorded : 0;
				const toolCalls = typeof merged.toolCalls === "number" ? merged.toolCalls : 0;
				const toolRecorded = typeof merged.toolRecorded === "number" ? merged.toolRecorded : 0;
				merged.complete = assistantSteps > 0
					&& modelRecorded === assistantSteps
					&& toolRecorded === toolCalls;
			}
			return changed ? merged : breakdown;
		}

		/** Scale an export canvas below OpenChamber's 16384px squash limit. */
		function resolveExportScale(width, height, preferred = 2) {
			const longest = Math.max(1, width, height);
			const limit = 16384 / longest;
			const bounded = Math.floor(limit * 100) / 100;
			return Math.max(0.5, Math.min(preferred, bounded));
		}

		/**
		 * Derive one closing answer's DOM key and elapsed duration from a Chat
		 * snapshot. The result is cached per snapshot because every mounted
		 * footer selector asks for it on each snapshot publication.
		 */
		function createTurnBreakdown() {
			return {
				startTime: null,
				endTime: null,
				durationMs: null,
				stoppedOrFailed: false,
				assistantSteps: 0,
				modelMs: 0,
				modelRecorded: 0,
				ttftMs: 0,
				ttftRecorded: 0,
				decodeMs: 0,
				decodeRecorded: 0,
				decodeTokens: 0,
				decodeTokenRecorded: 0,
				toolMs: 0,
				toolRecorded: 0,
				toolCalls: 0
			};
		}

		const answerFactsCache = new WeakMap();
		function answerFactsFor(snapshot, messageId) {
			if (!snapshot || !snapshot.nodes || typeof snapshot.nodes.values !== "function") return null;
			let cache = answerFactsCache.get(snapshot);
			if (cache === undefined) {
				const byMessage = new Map();
				const byTurn = new Map();
				const recordFor = (turnNumber) => {
					let record = byTurn.get(turnNumber);
					if (record === undefined) {
						record = createTurnBreakdown();
						byTurn.set(turnNumber, record);
					}
					return record;
				};
				for (const node of snapshot.nodes.values()) {
					if (!node || typeof node !== "object") continue;
					const location = node.location;
					const turn = location && (location.kind === "turn" || location.kind === "step")
						? location.turn
						: undefined;
					const turnNumber = turn && typeof turn.turn === "number"
						? turn.turn
						: node.kind === "turn-tail" && node.data && typeof node.data.turn === "number"
							? node.data.turn
							: undefined;
					if (turnNumber !== undefined) {
						const record = recordFor(turnNumber);
						if (turn && turn.start && typeof turn.start.time === "number" && turn.end && typeof turn.end.time === "number") {
							record.startTime = turn.start.time;
							record.endTime = turn.end.time;
						}
						if (turn && turn.end && turn.end.data && turn.end.data.reason) {
							const reason = turn.end.data.reason.kind;
							record.stoppedOrFailed = reason === "aborted" || reason === "interrupted" || reason === "error";
						}
						if (node.kind === "assistant-step" && node.data) {
							record.assistantSteps += 1;
							const finalNode = node.data.finalNode;
							const timing = finalNode && finalNode.timing;
							if (timing && typeof timing === "object") {
								if (typeof timing.stepStartTime === "number" && typeof timing.completedTime === "number") {
									record.modelMs += Math.max(0, timing.completedTime - timing.stepStartTime);
									record.modelRecorded += 1;
								}
								if (typeof timing.stepStartTime === "number" && typeof timing.firstTokenTime === "number") {
									record.ttftMs += Math.max(0, timing.firstTokenTime - timing.stepStartTime);
									record.ttftRecorded += 1;
								}
								if (typeof timing.firstTokenTime === "number" && typeof timing.completedTime === "number") {
									record.decodeMs += Math.max(0, timing.completedTime - timing.firstTokenTime);
									record.decodeRecorded += 1;
									const tokens = usageOutputTokens(finalNode.usage ?? node.data.usage);
									if (tokens !== null) {
										record.decodeTokens += tokens;
										record.decodeTokenRecorded += 1;
									}
								}
							}
						} else if (node.kind === "tool-call" && node.data && node.data.root) {
							const root = node.data.root;
							if (root.kind === "tool-result") {
								record.toolCalls += 1;
								if (typeof root.callTime === "number" && typeof root.time === "number") {
									record.toolMs += Math.max(0, root.time - root.callTime);
									record.toolRecorded += 1;
								}
							}
						}
					}
					if (node.kind === "turn-tail" && node.data && node.data.closing) {
						const closing = node.data.closing;
						const id = closing.finalNode ? closing.finalNode.messageId : undefined;
						if (id !== undefined) {
							const existing = byMessage.get(id) || {};
							byMessage.set(id, { ...existing, turnNumber });
						}
					} else if (node.kind === "assistant-step" && node.data && node.data.finalNode) {
						const id = node.data.finalNode.messageId;
						if (id !== undefined) {
							const existing = byMessage.get(id) || {};
							byMessage.set(id, { ...existing, answerKey: node.key });
						}
					}
				}
				for (const [id, facts] of byMessage) {
					const record = facts.turnNumber !== undefined ? byTurn.get(facts.turnNumber) : undefined;
					if (record === undefined) {
						byMessage.set(id, { ...facts });
						continue;
					}
					let start = record.startTime;
					let end = record.endTime;
					let stoppedOrFailed = record.stoppedOrFailed;
					if (typeof start !== "number" || typeof end !== "number") {
						const timelineTurns = snapshot.timeline && snapshot.timeline.turns;
						const timelineTurn = timelineTurns && typeof timelineTurns.get === "function"
							? timelineTurns.get(facts.turnNumber)
							: undefined;
						if (timelineTurn) {
							if (typeof start !== "number" && timelineTurn.start
								&& typeof timelineTurn.start.time === "number") {
								start = timelineTurn.start.time;
							}
							if (typeof end !== "number" && timelineTurn.end
								&& typeof timelineTurn.end.time === "number") {
								end = timelineTurn.end.time;
							}
							const reason = timelineTurn.end && timelineTurn.end.data
								&& timelineTurn.end.data.reason
								? timelineTurn.end.data.reason.kind
								: undefined;
							if (reason === "aborted" || reason === "interrupted" || reason === "error") {
								stoppedOrFailed = true;
							}
						}
						if (typeof start !== "number" || typeof end !== "number") {
							// DSH <= 0.3.0-rc.1 exposed `snapshot.legacy.turnTimings`.
							const timings = snapshot.legacy && snapshot.legacy.turnTimings;
							const timing = timings && typeof timings.get === "function"
								? timings.get(facts.turnNumber)
								: undefined;
							if (timing) {
								if (typeof start !== "number") start = timing.startTime;
								if (typeof end !== "number") end = timing.endTime;
							}
						}
					}
					const durationMs = stoppedOrFailed ? null : elapsedBetween(start, end);
					byMessage.set(id, {
						...facts,
						durationMs,
						breakdown: {
							totalMs: durationMs,
							modelMs: record.modelMs,
							modelRecorded: record.modelRecorded,
							assistantSteps: record.assistantSteps,
							ttftMs: record.ttftMs,
							ttftRecorded: record.ttftRecorded,
							decodeMs: record.decodeMs,
							decodeRecorded: record.decodeRecorded,
							decodeTokens: record.decodeTokens,
							decodeTokenRecorded: record.decodeTokenRecorded,
							toolMs: record.toolMs,
							toolRecorded: record.toolRecorded,
							toolCalls: record.toolCalls,
							complete: record.assistantSteps > 0
								&& record.modelRecorded === record.assistantSteps
								&& record.toolRecorded === record.toolCalls
						}
					});
				}
				cache = byMessage;
				answerFactsCache.set(snapshot, cache);
			}
			return cache.get(messageId) || null;
		}
		/* END PURE SERIALIZER */

		// ---------------------------------------------------------------------------
		// Message feedback visibility preference (like / dislike buttons)
		// ---------------------------------------------------------------------------
		const HIDE_FEEDBACK_STORAGE_KEY = "dsh.markdown-table-to-clipboard.hide-feedback.v1";
		const hideFeedbackListeners = new Set();

		function readHideFeedbackPreference() {
			try {
				if (typeof window === "undefined" || !window.localStorage) return false;
				return window.localStorage.getItem(HIDE_FEEDBACK_STORAGE_KEY) === "true";
			} catch {
				return false;
			}
		}

		let hideFeedbackEnabled = readHideFeedbackPreference();

		function applyHideFeedbackAttribute() {
			if (typeof document === "undefined") return;
			const root = document.documentElement;
			if (!root) return;
			if (hideFeedbackEnabled) root.setAttribute("data-dsh-mtc-hide-feedback", "");
			else root.removeAttribute("data-dsh-mtc-hide-feedback");
		}

		function notifyHideFeedback() {
			for (const listener of [...hideFeedbackListeners]) {
				try {
					listener();
				} catch {
					// one broken listener must not block the preference update
				}
			}
		}

		function setHideFeedbackPreference(value) {
			const next = value === true;
			if (next === hideFeedbackEnabled) {
				applyHideFeedbackAttribute();
				return;
			}
			hideFeedbackEnabled = next;
			try {
				if (typeof window !== "undefined" && window.localStorage) {
					window.localStorage.setItem(HIDE_FEEDBACK_STORAGE_KEY, next ? "true" : "false");
				}
			} catch {
				// storage may be unavailable; the in-memory preference still works
			}
			applyHideFeedbackAttribute();
			notifyHideFeedback();
		}

		function subscribeHideFeedback(listener) {
			hideFeedbackListeners.add(listener);
			return () => {
				hideFeedbackListeners.delete(listener);
			};
		}

		function syncHideFeedbackFromStorage() {
			const next = readHideFeedbackPreference();
			if (next === hideFeedbackEnabled) return;
			hideFeedbackEnabled = next;
			applyHideFeedbackAttribute();
			notifyHideFeedback();
		}

		// ---------------------------------------------------------------------------
		// Table-cell literal <br> line breaks
		// ---------------------------------------------------------------------------
		const LINE_BREAK_ATTR = "data-dsh-mtc-linebreak";
		const LINE_BREAK_ORIGINALS = new WeakMap();
		const LINE_BREAK_SKIP_TAGS = new Set([
			"CODE", "PRE", "SCRIPT", "STYLE", "BUTTON", "TEXTAREA", "INPUT", "SELECT", "TABLE"
		]);

		function isLineBreakSkippedElement(element) {
			const name = String(element.nodeName ?? "").toUpperCase();
			if (LINE_BREAK_SKIP_TAGS.has(name)) return true;
			const classText = typeof element.className === "string" ? element.className : "";
			return classText.includes(CAPTION_CLASS) || classText.includes(GROUP_CLASS);
		}

		function normalizeCellLineBreaks(cell) {
			let changed = false;
			const visit = (node) => {
				if (node.nodeType === 3) {
					const value = node.nodeValue ?? "";
					const next = replaceTableBrWithNewline(value);
					if (next !== value) {
						LINE_BREAK_ORIGINALS.set(node, { original: value, converted: next });
						node.nodeValue = next;
						changed = true;
					}
					return;
				}
				if (node.nodeType !== 1) return;
				if (isLineBreakSkippedElement(node)) return;
				const children = node.childNodes ?? [];
				for (let index = 0; index < children.length; index += 1) visit(children[index]);
			};
			const children = cell.childNodes ?? [];
			for (let index = 0; index < children.length; index += 1) visit(children[index]);
			if (changed) cell.setAttribute(LINE_BREAK_ATTR, "");
		}

		function normalizeTableLineBreaks(table) {
			for (const row of table.rows) {
				for (const cell of row.cells) normalizeCellLineBreaks(cell);
			}
		}

		function restoreCellLineBreaks(cell) {
			const visit = (node) => {
				if (node.nodeType === 3) {
					const record = LINE_BREAK_ORIGINALS.get(node);
					if (record !== undefined && node.nodeValue === record.converted) {
						node.nodeValue = record.original;
					}
					LINE_BREAK_ORIGINALS.delete(node);
					return;
				}
				if (node.nodeType !== 1) return;
				if (isLineBreakSkippedElement(node)) return;
				const children = node.childNodes ?? [];
				for (let index = 0; index < children.length; index += 1) visit(children[index]);
			};
			const children = cell.childNodes ?? [];
			for (let index = 0; index < children.length; index += 1) visit(children[index]);
			cell.removeAttribute(LINE_BREAK_ATTR);
		}

		function restoreAllTableLineBreaks() {
			if (typeof document === "undefined") return;
			for (const cell of document.querySelectorAll(`[${LINE_BREAK_ATTR}]`)) {
				restoreCellLineBreaks(cell);
			}
		}

		/** Replace text-node newlines with real <br> elements on an export clone only. */
		function expandCellLineBreaksForExport(root) {
			for (const cell of root.querySelectorAll(`th[${LINE_BREAK_ATTR}], td[${LINE_BREAK_ATTR}]`)) {
				const visit = (node) => {
					if (node.nodeType === 3) {
						const value = node.nodeValue ?? "";
						if (!value.includes("\n")) return;
						const parent = node.parentNode;
						if (parent === null) return;
						const parts = value.split("\n");
						for (let index = 0; index < parts.length; index += 1) {
							if (index > 0) parent.insertBefore(document.createElement("br"), node);
							if (parts[index] !== "") parent.insertBefore(document.createTextNode(parts[index]), node);
						}
						parent.removeChild(node);
						return;
					}
					if (node.nodeType !== 1) return;
					if (isLineBreakSkippedElement(node)) return;
					const children = [...(node.childNodes ?? [])];
					for (const child of children) visit(child);
				};
				const children = [...(cell.childNodes ?? [])];
				for (const child of children) visit(child);
			}
		}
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

		/** Walk composed ancestors until an opaque background gives the table its canvas backdrop. */
		function resolveEffectiveBackground(table) {
			const tableStyle = getComputedStyle(table);
			const textColor = parseCssColor(tableStyle.color);
			const lightText =
				textColor !== null &&
				0.2126 * textColor.r + 0.7152 * textColor.g + 0.0722 * textColor.b > 150;
			let base = lightText ? { r: 28, g: 28, b: 27, a: 1 } : { r: 255, g: 255, b: 255, a: 1 };
			const layers = [];
			let node = table;
			while (node && node.nodeType === 1) {
				const color = parseCssColor(getComputedStyle(node).backgroundColor);
				if (color !== null && color.a > 0) {
					layers.push(color);
					if (color.a >= 1) break;
				}
				node = node.parentElement;
			}
			for (let i = layers.length - 1; i >= 0; i -= 1) {
				base = compositeColor(layers[i], base);
			}
			return base;
		}

		/** Compose the CSS `font` shorthand canvas needs from a computed style. */
		function fontFromStyle(cs) {
			const style = cs.fontStyle || "normal";
			const weight = cs.fontWeight || "400";
			const size = cs.fontSize || "14px";
			const family = cs.fontFamily || "sans-serif";
			return `${style} ${weight} ${size} ${family}`;
		}

		/** Resolve a computed `line-height` to pixels. */
		function resolveLineHeight(cs) {
			const raw = String(cs.lineHeight ?? "").trim();
			const parsed = parseFloat(raw);
			if (Number.isFinite(parsed) && raw.endsWith("px")) return parsed;
			const fontSize = parseFloat(cs.fontSize) || 14;
			return Math.round(fontSize * 1.45);
		}

		/** Read one cell's computed border side as `{ width, color }`. */
		function readBorder(cs, side) {
			const style = cs[`border${side}Style`];
			if (!style || style === "none" || style === "hidden") return { width: 0, color: null };
			const width = parseFloat(cs[`border${side}Width`]) || 0;
			if (width <= 0) return { width: 0, color: null };
			let color = cs[`border${side}Color`];
			if (!color || color === "currentcolor") color = cs.color;
			return { width, color };
		}

		/**
		 * Collect the inline text runs of one cell with their computed fonts and
		 * colours. Inline `<code>` keeps its background pill; links keep their
		 * colour and underline; bold/italic keep their face. Our toolbar is
		 * skipped, and `<br>` or a newline inside text becomes an explicit line break.
		 */
		function collectCellRuns(cell) {
			const runs = [];
			const pushText = (value, element) => {
				if (typeof value !== "string" || value === "") return;
				const cs = getComputedStyle(element);
				const code =
					element && typeof element.closest === "function" ? element.closest("code") : null;
				const inlineCode = code !== null && typeof cell.contains === "function" && cell.contains(code) ? code : null;
				const codeStyle = inlineCode !== null ? getComputedStyle(inlineCode) : null;
				const codeBackground = codeStyle !== null ? parseCssColor(codeStyle.backgroundColor) : null;
				runs.push({
					text: value,
					font: fontFromStyle(cs),
					color: cs.color,
					fontSize: parseFloat(cs.fontSize) || 14,
					underline: String(cs.textDecorationLine ?? "").includes("underline"),
					background:
						codeBackground !== null && codeBackground.a > 0 ? codeStyle.backgroundColor : null
				});
			};
			const visit = (node) => {
				if (node.nodeType === 3) {
					pushText(node.nodeValue ?? "", node.parentElement ?? cell);
					return;
				}
				if (node.nodeType !== 1) return;
				const name = String(node.nodeName ?? "").toUpperCase();
				if (name === "BR") {
					runs.push({ break: true });
					return;
				}
				if (name === "SCRIPT" || name === "STYLE" || name === "BUTTON") return;
				if (name === "IMG") {
					const alt = typeof node.getAttribute === "function" ? node.getAttribute("alt") : null;
					if (typeof alt === "string" && alt !== "") pushText(alt, cell);
					return;
				}
				const classText = typeof node.className === "string" ? node.className : "";
				if (classText.includes(CAPTION_CLASS) || classText.includes(GROUP_CLASS)) return;
				const children = node.childNodes ?? [];
				for (let i = 0; i < children.length; i += 1) visit(children[i]);
			};
			visit(cell);
			return runs;
		}
		/**
		 * Read the rendered table into a measured layout: column widths from the
		 * DOM, per-cell padding/borders/fonts/colours, and wrapped lines.
		 */
		function readTableLayout(table, ctx) {
			const measure = (text, font) => {
				ctx.font = font;
				return ctx.measureText(text).width;
			};
			const rows = [];
			for (const row of table.rows) {
				const cells = [];
				for (const cell of row.cells) {
					const cs = getComputedStyle(cell);
					const rect = cell.getBoundingClientRect();
					const alignRaw = String(cs.textAlign || "left").toLowerCase();
					const textAlign =
						alignRaw === "right" || alignRaw === "center"
							? alignRaw
							: alignRaw === "end"
								? "right"
								: "left";
					const verticalRaw = String(cs.verticalAlign || "middle").toLowerCase();
					const verticalAlign =
						verticalRaw === "top" ? "top" : verticalRaw === "bottom" ? "bottom" : "middle";
					const backgroundColor = cs.backgroundColor;
					cells.push({
						col: 0,
						colSpan: Math.max(1, Number(cell.colSpan) || 1),
						width: rect.width,
						paddingTop: parseFloat(cs.paddingTop) || 0,
						paddingRight: parseFloat(cs.paddingRight) || 0,
						paddingBottom: parseFloat(cs.paddingBottom) || 0,
						paddingLeft: parseFloat(cs.paddingLeft) || 0,
						borderTop: readBorder(cs, "Top"),
						borderRight: readBorder(cs, "Right"),
						borderBottom: readBorder(cs, "Bottom"),
						borderLeft: readBorder(cs, "Left"),
						textAlign,
						verticalAlign,
						fontSize: parseFloat(cs.fontSize) || 14,
						lineHeight: resolveLineHeight(cs),
						color: cs.color,
						backgroundColor,
						backgroundParsed: parseCssColor(backgroundColor),
						runs: collectCellRuns(cell),
						lines: []
					});
				}
				if (cells.length > 0) {
					rows.push({ cells, originalHeight: row.getBoundingClientRect().height });
				}
			}
			if (rows.length === 0) throw new Error("table has no rows");
			let columnCount = 0;
			for (const row of rows) {
				let col = 0;
				for (const cell of row.cells) {
					cell.col = col;
					col += cell.colSpan;
				}
				if (col > columnCount) columnCount = col;
			}
			const tableRect = table.getBoundingClientRect();
			const fallbackWidth = columnCount > 0 && tableRect.width > 0 ? tableRect.width / columnCount : 120;
			const columnWidths = new Array(columnCount).fill(0);
			for (const row of rows) {
				for (const cell of row.cells) {
					if (cell.colSpan === 1 && cell.width > 0) {
						columnWidths[cell.col] = Math.max(columnWidths[cell.col], cell.width);
					}
				}
			}
			for (let c = 0; c < columnCount; c += 1) {
				if (!(columnWidths[c] > 0)) columnWidths[c] = fallbackWidth;
			}
			const spanWidth = (start, span) => {
				let total = 0;
				for (let c = start; c < start + span && c < columnCount; c += 1) total += columnWidths[c];
				return total;
			};
			for (const row of rows) {
				let height = 0;
				for (const cell of row.cells) {
					cell.boxWidth = spanWidth(cell.col, cell.colSpan);
					const innerWidth = Math.max(
						0,
						cell.boxWidth -
							cell.paddingLeft -
							cell.paddingRight -
							cell.borderLeft.width -
							cell.borderRight.width
					);
					cell.lines = wrapStyledRuns(cell.runs, innerWidth, measure);
					const textHeight = cell.lines.length * cell.lineHeight;
					const cellHeight =
						cell.paddingTop + cell.paddingBottom + textHeight + cell.borderTop.width + cell.borderBottom.width;
					if (cellHeight > height) height = cellHeight;
				}
				row.height = Math.max(height, row.originalHeight, 1);
			}
			return { rows, columnWidths };
		}

		/** Fill a rounded rectangle, falling back to arcs when `roundRect` is missing. */
		function fillRoundedRect(ctx, x, y, width, height, radius) {
			const w = Math.max(0, width);
			const h = Math.max(0, height);
			if (typeof ctx.roundRect === "function") {
				ctx.beginPath();
				ctx.roundRect(x, y, w, h, radius);
				ctx.fill();
				return;
			}
			const r = Math.max(0, Math.min(radius, w / 2, h / 2));
			ctx.beginPath();
			ctx.moveTo(x + r, y);
			ctx.arcTo(x + w, y, x + w, y + h, r);
			ctx.arcTo(x + w, y + h, x, y + h, r);
			ctx.arcTo(x, y + h, x, y, r);
			ctx.arcTo(x, y, x + w, y, r);
			ctx.closePath();
			ctx.fill();
		}

		/** Paint the four cell borders that computed styles actually ask for. */
		function drawCellBorders(ctx, cell, x, y, width, height) {
			const sides = [
				[cell.borderTop, x, y, width, cell.borderTop.width],
				[cell.borderBottom, x, y + height - cell.borderBottom.width, width, cell.borderBottom.width],
				[cell.borderLeft, x, y, cell.borderLeft.width, height],
				[cell.borderRight, x + width - cell.borderRight.width, y, cell.borderRight.width, height]
			];
			for (const [border, bx, by, bw, bh] of sides) {
				if (!border || !(border.width > 0)) continue;
				ctx.fillStyle = border.color || cell.color;
				ctx.fillRect(bx, by, bw, bh);
			}
		}

		/**
		 * Render the current rendered table into a PNG blob at 2x resolution.
		 * The image uses the page's effective background and the table's own
		 * computed fonts, colours, padding, alignment and borders.
		 */
		function renderTableToPng(table) {
			return new Promise((resolve, reject) => {
				try {
					const canvas = document.createElement("canvas");
					const ctx = canvas.getContext("2d");
					if (!ctx) throw new Error("2D canvas context unavailable");
					const { rows, columnWidths } = readTableLayout(table, ctx);
					const padding = 16;
					let tableWidth = 0;
					for (const width of columnWidths) tableWidth += width;
					let tableHeight = 0;
					for (const row of rows) tableHeight += row.height;
					const cssWidth = tableWidth + padding * 2;
					const cssHeight = tableHeight + padding * 2;
					if (!(cssWidth > 0) || !(cssHeight > 0)) throw new Error("table has no drawable size");
					const maxSide = 8192;
					let scale = 2;
					const longest = Math.max(cssWidth, cssHeight);
					if (longest * scale > maxSide) scale = Math.max(0.25, maxSide / longest);
					canvas.width = Math.max(1, Math.round(cssWidth * scale));
					canvas.height = Math.max(1, Math.round(cssHeight * scale));
					ctx.setTransform(scale, 0, 0, scale, 0, 0);
					ctx.fillStyle = cssColor(resolveEffectiveBackground(table));
					ctx.fillRect(0, 0, cssWidth, cssHeight);
					let y = padding;
					for (const row of rows) {
						let x = padding;
						for (const cell of row.cells) {
							if (cell.backgroundParsed !== null && cell.backgroundParsed.a > 0) {
								ctx.fillStyle = cell.backgroundColor;
								ctx.fillRect(x, y, cell.boxWidth, row.height);
							}
							x += cell.boxWidth;
						}
						y += row.height;
					}
					y = padding;
					for (const row of rows) {
						let x = padding;
						for (const cell of row.cells) {
							const cellWidth = cell.boxWidth;
							drawCellBorders(ctx, cell, x, y, cellWidth, row.height);
							const contentTop = y + cell.borderTop.width + cell.paddingTop;
							const availableHeight = Math.max(
								0,
								row.height -
									cell.borderTop.width -
									cell.borderBottom.width -
									cell.paddingTop -
									cell.paddingBottom
							);
							const totalTextHeight = cell.lines.length * cell.lineHeight;
							let textOffset = 0;
							if (cell.verticalAlign === "middle") textOffset = (availableHeight - totalTextHeight) / 2;
							else if (cell.verticalAlign === "bottom") textOffset = availableHeight - totalTextHeight;
							if (textOffset < 0) textOffset = 0;
							const textLeft = x + cell.borderLeft.width + cell.paddingLeft;
							const textRight = x + cellWidth - cell.borderRight.width - cell.paddingRight;
							const textBoxWidth = Math.max(0, textRight - textLeft);
							for (let li = 0; li < cell.lines.length; li += 1) {
								const line = cell.lines[li];
								const lineTop = contentTop + textOffset + li * cell.lineHeight;
								let lineWidth = 0;
								for (const segment of line) lineWidth += segment.width;
								let cursor =
									cell.textAlign === "right"
										? textRight - lineWidth
										: cell.textAlign === "center"
											? textLeft + (textBoxWidth - lineWidth) / 2
											: textLeft;
								const lineCenter = lineTop + cell.lineHeight / 2;
								for (const segment of line) {
									const run = segment.run;
									if (run.background && segment.text.trim() !== "") {
										ctx.fillStyle = run.background;
										fillRoundedRect(
											ctx,
											cursor - 3,
											lineTop + 1,
											segment.width + 6,
											Math.max(4, cell.lineHeight - 2),
											4
										);
									}
									ctx.font = run.font;
									ctx.fillStyle = run.color;
									ctx.textBaseline = "middle";
									ctx.fillText(segment.text, cursor, lineCenter);
									if (run.underline && segment.text.trim() !== "") {
										ctx.fillStyle = run.color;
										const underlineY = lineCenter + (run.fontSize || cell.fontSize) * 0.42;
										ctx.fillRect(cursor, underlineY, segment.width, 1);
									}
									cursor += segment.width;
								}
							}
							x += cellWidth;
						}
						y += row.height;
					}
					canvas.toBlob((blob) => {
						if (blob) resolve(blob);
						else reject(new Error("canvas.toBlob returned null"));
					}, "image/png");
				} catch (error) {
					reject(error);
				}
			});
		}

		/**
		 * Let the browser paint the busy state before a synchronous render
		 * starts. Two animation frames put a painted frame between the click
		 * and the canvas work; a hidden tab (where frames pause) falls back to
		 * a timeout so the copy never stalls.
		 */
		function waitForPaint() {
			return new Promise((resolve) => {
				let finished = false;
				const finish = () => {
					if (finished) return;
					finished = true;
					resolve();
				};
				const canAnimate = typeof requestAnimationFrame === "function"
					&& (typeof document === "undefined" || document.visibilityState !== "hidden");
				if (!canAnimate) {
					setTimeout(finish, 0);
					return;
				}
				requestAnimationFrame(() => requestAnimationFrame(finish));
				setTimeout(finish, 250);
			});
		}

		/**
		 * Copy the rendered table as a PNG image. The clipboard write starts
		 * synchronously with a promise-valued ClipboardItem so the click's user
		 * activation is not lost while the canvas renders.
		 */
		async function copyTableAsImage(table) {
			const clipboard = typeof window !== "undefined" ? window.navigator?.clipboard : null;
			if (
				!clipboard ||
				typeof clipboard.write !== "function" ||
				typeof ClipboardItem === "undefined"
			) {
				return false;
			}
			const blobPromise = waitForPaint().then(() => renderTableToPng(table));
			void blobPromise.catch(() => {});
			const item = new ClipboardItem({ "image/png": blobPromise });
			await clipboard.write([item]);
			return true;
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
		// ---------------------------------------------------------------------------
		// Closing-answer capture (whole rendered answer -> PNG)
		// ---------------------------------------------------------------------------
		const EXPORT_PADDING = 24;
		const EXPORT_SKIP_PROPERTIES = new Set([
			"animation", "animation-delay", "animation-direction", "animation-duration", "animation-fill-mode",
			"animation-iteration-count", "animation-name", "animation-play-state", "animation-timing-function",
			"transition", "transition-delay", "transition-duration", "transition-property", "transition-timing-function",
			"cursor", "pointer-events", "user-select", "-webkit-user-select", "will-change", "contain",
			"content-visibility", "caret-color", "scroll-behavior", "overscroll-behavior", "overscroll-behavior-x",
			"overscroll-behavior-y", "touch-action", "outline", "outline-color", "outline-offset", "outline-style",
			"outline-width", "scrollbar-width", "scrollbar-color", "-webkit-tap-highlight-color"
		]);
		const EXPORT_SKIP_PREFIXES = [
			"animation-", "transition-", "-webkit-animation", "-webkit-transition", "view-transition",
			"scroll-margin", "scroll-padding", "scroll-snap"
		];

		function shouldSkipExportProperty(property) {
			if (property.startsWith("--")) return true;
			if (EXPORT_SKIP_PROPERTIES.has(property)) return true;
			for (const prefix of EXPORT_SKIP_PREFIXES) {
				if (property.startsWith(prefix)) return true;
			}
			return false;
		}

		/** Copy every computed style property onto a cloned element. */
		function copyComputedStyle(source, target, unfreezeBox) {
			let style;
			try {
				style = getComputedStyle(source);
			} catch {
				return;
			}
			let cssText = "";
			for (let index = 0; index < style.length; index += 1) {
				const property = style[index];
				if (shouldSkipExportProperty(property)) continue;
				if (shouldSkipFrozenBoxProperty(property, source.tagName, unfreezeBox)) continue;
				const value = style.getPropertyValue(property);
				if (value === "") continue;
				cssText += `${property}:${value};`;
			}
			target.style.cssText = cssText;
		}

		/**
		 * Inline code pills and file-link buttons need to re-fit their content
		 * in the export instead of keeping their live used box. Code inside
		 * `<pre>` is a block code fence with its own layout and stays frozen.
		 */
		function isUnfrozenInlineControl(element) {
			if (!element || typeof element.closest !== "function") return false;
			if (element.closest("pre") !== null) return false;
			return element.closest("code, button") !== null;
		}

		/** Clone the answer subtree and freeze its computed styles in place. */
		function inlineCloneStyles(source, clone) {
			const sourceElements = [source, ...source.querySelectorAll("*")];
			const cloneElements = [clone, ...clone.querySelectorAll("*")];
			const length = Math.min(sourceElements.length, cloneElements.length);
			for (let index = 0; index < length; index += 1) {
				const sourceElement = sourceElements[index];
				const cloneElement = cloneElements[index];
				if (!cloneElement || cloneElement.nodeType !== 1) continue;
				copyComputedStyle(sourceElement, cloneElement, isUnfrozenInlineControl(sourceElement));
				const tag = sourceElement.tagName;
				if (tag === "INPUT") {
					cloneElement.checked = sourceElement.checked;
					if (sourceElement.checked) cloneElement.setAttribute("checked", "");
					else cloneElement.removeAttribute("checked");
					cloneElement.indeterminate = sourceElement.indeterminate;
					cloneElement.value = sourceElement.value;
				} else if (tag === "TEXTAREA" || tag === "SELECT") {
					cloneElement.value = sourceElement.value;
				}
			}
			return { sourceElements, cloneElements };
		}

		/** Reveal content inside scroll containers so wide tables/code are not clipped. */
		function revealExportOverflow(sourceElements, cloneElements) {
			const length = Math.min(sourceElements.length, cloneElements.length);
			for (let index = 0; index < length; index += 1) {
				const source = sourceElements[index];
				const clone = cloneElements[index];
				if (!source || !clone || clone.nodeType !== 1) continue;
				if (typeof source.scrollWidth !== "number" || typeof source.clientWidth !== "number") continue;
				const overflowsX = source.scrollWidth > source.clientWidth + 1;
				const overflowsY = source.scrollHeight > source.clientHeight + 1;
				if (!overflowsX && !overflowsY) continue;
				let style;
				try {
					style = getComputedStyle(source);
				} catch {
					continue;
				}
				if (overflowsX && style.overflowX !== "visible") {
					clone.style.overflowX = "visible";
					clone.style.maxWidth = "none";
				}
				if (overflowsY && style.overflowY !== "visible") {
					clone.style.overflowY = "visible";
					clone.style.maxHeight = "none";
				}
			}
		}

		function removeEmptyAncestors(node, root) {
			let current = node;
			while (current && current !== root) {
				if (current.textContent.trim() !== "") break;
				if (current.querySelector("img, svg, canvas, video, table, pre, hr, input, br") !== null) break;
				const parent = current.parentElement;
				current.remove();
				current = parent;
			}
		}

		/** Remove controls and reasoning rows that should not appear in the image. */
		function stripExportNoise(clone) {
			for (const element of clone.querySelectorAll(
				`caption.${CAPTION_CLASS}, [data-dsh-mtc-caption], [data-message-image-export-exclude], [data-export-ignore]`
			)) {
				element.remove();
			}
			for (const element of clone.querySelectorAll("[data-code-block-banner] button")) element.remove();
			for (const think of [...clone.querySelectorAll('[data-variant="think"]')]) {
				const parent = think.parentElement;
				think.remove();
				if (parent) removeEmptyAncestors(parent, clone);
			}
			for (const element of [...clone.querySelectorAll("[data-turn-process-inline]")]) element.remove();
		}

		async function readBlobAsDataUrl(blob) {
			return await new Promise((resolve, reject) => {
				const reader = new FileReader();
				reader.onload = () => resolve(String(reader.result));
				reader.onerror = () => reject(reader.error ?? new Error("file read failed"));
				reader.readAsDataURL(blob);
			});
		}

		async function fetchAsDataUrl(url, base) {
			const absolute = new URL(url, base ?? document.baseURI).href;
			const response = await fetch(absolute);
			if (!response.ok) throw new Error(`fetch failed: ${response.status}`);
			return await readBlobAsDataUrl(await response.blob());
		}

		async function imageElementToDataUrl(src) {
			const image = new Image();
			image.decoding = "async";
			await new Promise((resolve, reject) => {
				image.onload = () => resolve();
				image.onerror = () => reject(new Error("image load failed"));
				image.src = src;
			});
			const canvas = document.createElement("canvas");
			canvas.width = image.naturalWidth;
			canvas.height = image.naturalHeight;
			const context = canvas.getContext("2d");
			if (!context) throw new Error("2D canvas context unavailable");
			context.drawImage(image, 0, 0);
			return canvas.toDataURL("image/png");
		}

		function replaceImageWithAlt(image) {
			const span = document.createElement("span");
			span.textContent = image.getAttribute("alt") || "";
			const style = image.getAttribute("style");
			if (style) span.setAttribute("style", style);
			if (image.parentNode) image.parentNode.replaceChild(span, image);
		}

		/** Convert answer images to data URLs so the SVG image needs no network. */
		async function inlineExportImages(clone) {
			for (const sourceImage of [...clone.querySelectorAll("img")]) {
				const raw = sourceImage.getAttribute("src") || sourceImage.src || "";
				if (raw === "") {
					replaceImageWithAlt(sourceImage);
					continue;
				}
				if (raw.startsWith("data:")) {
					sourceImage.removeAttribute("srcset");
					sourceImage.removeAttribute("sizes");
					continue;
				}
				let dataUrl = null;
				try {
					dataUrl = await fetchAsDataUrl(raw);
				} catch {
					try {
						dataUrl = await imageElementToDataUrl(raw);
					} catch {
						dataUrl = null;
					}
				}
				if (dataUrl === null) {
					replaceImageWithAlt(sourceImage);
					continue;
				}
				sourceImage.setAttribute("src", dataUrl);
				sourceImage.removeAttribute("srcset");
				sourceImage.removeAttribute("sizes");
			}
		}

		function splitFontFamilies(fontFamily) {
			const families = [];
			let current = "";
			let quote = null;
			for (const character of String(fontFamily || "")) {
				if (quote !== null) {
					if (character === quote) quote = null;
					else current += character;
					continue;
				}
				if (character === '"' || character === "'") {
					quote = character;
					continue;
				}
				if (character === ",") {
					if (current.trim() !== "") families.push(current.trim().toLowerCase());
					current = "";
					continue;
				}
				current += character;
			}
			if (current.trim() !== "") families.push(current.trim().toLowerCase());
			return families;
		}

		/** Embed the @font-face rules actually used by the captured answer. */
		async function collectExportFontCss(elements) {
			const families = new Set();
			for (const element of elements) {
				let style;
				try {
					style = getComputedStyle(element);
				} catch {
					continue;
				}
				for (const family of splitFontFamilies(style.fontFamily)) families.add(family);
			}
			if (families.size === 0) return "";
			const rules = [];
			for (const sheet of Array.from(document.styleSheets)) {
				let sheetRules;
				try {
					sheetRules = sheet.cssRules;
				} catch {
					continue;
				}
				if (!sheetRules) continue;
				for (const rule of Array.from(sheetRules)) {
					if (!rule) continue;
					if (rule.type !== 5 && rule.constructor?.name !== "CSSFontFaceRule") continue;
					const familyRaw = rule.style ? rule.style.getPropertyValue("font-family") : "";
					const family = String(familyRaw).trim().replace(/^['"]|['"]$/g, "").toLowerCase();
					if (!families.has(family)) continue;
					let cssText = rule.cssText;
					const urlPattern = /url\(\s*(['"]?)([^'")]+)\1\s*\)/gi;
					const urls = [];
					let match;
					while ((match = urlPattern.exec(cssText)) !== null) {
						if (!urls.includes(match[2])) urls.push(match[2]);
					}
					let ok = true;
					for (const rawUrl of urls) {
						if (rawUrl.startsWith("data:")) continue;
						try {
							const dataUrl = await fetchAsDataUrl(rawUrl, sheet.href ?? document.baseURI);
							cssText = cssText.split(rawUrl).join(dataUrl);
						} catch {
							ok = false;
							break;
						}
					}
					if (ok) rules.push(cssText);
				}
			}
			return rules.join("\n");
		}

		/** Encode UTF-8 text as base64 for a same-origin SVG data URL. */
		function encodeBase64Utf8(text) {
			const bytes = new TextEncoder().encode(text);
			let binary = "";
			const chunkSize = 0x8000;
			for (let index = 0; index < bytes.length; index += chunkSize) {
				const chunk = bytes.subarray(index, index + chunkSize);
				let part = "";
				for (let offset = 0; offset < chunk.length; offset += 1) {
					part += String.fromCharCode(chunk[offset]);
				}
				binary += part;
			}
			return btoa(binary);
		}

		/**
		 * Rasterize one rendered DOM subtree into a PNG blob. The clone keeps the
		 * live column width, computed styles, used fonts and embedded images, and
		 * is painted through an SVG foreignObject so tables, code, lists, math
		 * and inline SVG keep their rendered appearance.
		 */
		async function renderElementToPng(source) {
			const sourceRect = source.getBoundingClientRect();
			const exportWidth = Math.round(sourceRect.width) || 720;
			const background = cssColor(resolveEffectiveBackground(source));
			const clone = source.cloneNode(true);
			const { sourceElements, cloneElements } = inlineCloneStyles(source, clone);
			revealExportOverflow(sourceElements, cloneElements);
			expandCellLineBreaksForExport(clone);
			stripExportNoise(clone);
			await inlineExportImages(clone);
			const fontCss = await collectExportFontCss(sourceElements);

			const wrapper = document.createElement("div");
			wrapper.setAttribute("xmlns", "http://www.w3.org/1999/xhtml");
			wrapper.style.cssText =
				`box-sizing:content-box;display:inline-block;width:${exportWidth}px;` +
				`padding:${EXPORT_PADDING}px;background-color:${background};` +
				`color:${getComputedStyle(source).color};`;
			if (fontCss !== "") {
				const fontStyle = document.createElement("style");
				fontStyle.textContent = fontCss;
				wrapper.appendChild(fontStyle);
			}
			clone.style.margin = "0";
			clone.style.width = `${exportWidth}px`;
			clone.style.maxWidth = "none";
			clone.style.transform = "none";
			clone.style.opacity = "1";
			clone.style.visibility = "visible";
			clone.style.contain = "none";
			wrapper.appendChild(clone);

			const holder = document.createElement("div");
			holder.style.cssText =
				"position:fixed;left:-100000px;top:0;visibility:hidden;pointer-events:none;z-index:-2147483648;";
			document.body.appendChild(holder);
			holder.appendChild(wrapper);
			try {
				const wrapperRect = wrapper.getBoundingClientRect();
				const cloneRect = clone.getBoundingClientRect();
				const contentLeft = wrapperRect.left + EXPORT_PADDING;
				const contentRight = contentLeft + exportWidth;
				const contentTop = wrapperRect.top + EXPORT_PADDING;
				const contentBottom = contentTop + cloneRect.height;
				let minLeft = contentLeft;
				let minTop = contentTop;
				let maxRight = contentRight;
				let maxBottom = contentBottom;
				for (const element of [clone, ...clone.querySelectorAll("*")]) {
					const rect = element.getBoundingClientRect();
					if (rect.width === 0 && rect.height === 0) continue;
					if (rect.left < minLeft) minLeft = rect.left;
					if (rect.top < minTop) minTop = rect.top;
					if (rect.right > maxRight) maxRight = rect.right;
					if (rect.bottom > maxBottom) maxBottom = rect.bottom;
				}
				const overflowLeft = Math.max(0, Math.ceil(contentLeft - minLeft));
				const overflowTop = Math.max(0, Math.ceil(contentTop - minTop));
				const overflowRight = Math.max(0, Math.ceil(maxRight - contentRight));
				const overflowBottom = Math.max(0, Math.ceil(maxBottom - contentBottom));
				wrapper.style.padding = `${EXPORT_PADDING + overflowTop}px ${EXPORT_PADDING + overflowRight}px ` +
					`${EXPORT_PADDING + overflowBottom}px ${EXPORT_PADDING + overflowLeft}px`;
				const finalRect = wrapper.getBoundingClientRect();
				const finalWidth = Math.max(1, Math.ceil(finalRect.width));
				const finalHeight = Math.max(1, Math.ceil(finalRect.height));

				const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
				svg.setAttribute("xmlns", "http://www.w3.org/2000/svg");
				svg.setAttribute("width", String(finalWidth));
				svg.setAttribute("height", String(finalHeight));
				svg.setAttribute("viewBox", `0 0 ${finalWidth} ${finalHeight}`);
				const foreignObject = document.createElementNS("http://www.w3.org/2000/svg", "foreignObject");
				foreignObject.setAttribute("x", "0");
				foreignObject.setAttribute("y", "0");
				foreignObject.setAttribute("width", String(finalWidth));
				foreignObject.setAttribute("height", String(finalHeight));
				foreignObject.appendChild(wrapper);
				svg.appendChild(foreignObject);
				const markup = new XMLSerializer().serializeToString(svg);
				// A data URL counts as same-origin for the canvas; a blob URL can
				// taint the export canvas in the Desktop custom-scheme origin.
				const imageUrl = `data:image/svg+xml;base64,${encodeBase64Utf8(markup)}`;
				const image = new Image();
				image.decoding = "async";
				await new Promise((resolve, reject) => {
					image.onload = () => resolve();
					image.onerror = () => reject(new Error("SVG export image failed to load"));
					image.src = imageUrl;
				});
				const scale = resolveExportScale(finalWidth, finalHeight, 2);
				const canvas = document.createElement("canvas");
				canvas.width = Math.max(1, Math.round(finalWidth * scale));
				canvas.height = Math.max(1, Math.round(finalHeight * scale));
				const context = canvas.getContext("2d");
				if (!context) throw new Error("2D canvas context unavailable");
				context.fillStyle = background;
				context.fillRect(0, 0, canvas.width, canvas.height);
				context.drawImage(image, 0, 0, canvas.width, canvas.height);
				return await new Promise((resolve, reject) => {
					canvas.toBlob((blob) => {
						if (blob) resolve(blob);
						else reject(new Error("canvas.toBlob returned null"));
					}, "image/png");
				});
			} finally {
				holder.remove();
			}
		}

		/** Locate the closing answer's visible Chat seat from its node key. */
		function answerSeatFor(answerKey) {
			if (typeof answerKey !== "string" || answerKey === "" || typeof document === "undefined") return null;
			const escaped =
				typeof CSS !== "undefined" && typeof CSS.escape === "function"
					? CSS.escape(answerKey)
					: answerKey.replace(/["\\]/g, "\\$&");
			const seats = Array.from(document.querySelectorAll(`[data-chat-node-key="${escaped}"]`));
			let fallback = null;
			for (const seat of seats) {
				if (seat.getAttribute("data-chat-group-part") === "reasoning") continue;
				if (seat.closest('[data-chat-group-part="reasoning"]') !== null) continue;
				if (seat.isConnected && seat.getClientRects().length > 0) return seat;
				if (fallback === null) fallback = seat;
			}
			return fallback;
		}

		async function renderAnswerToPng(answerKey) {
			const seat = answerSeatFor(answerKey);
			if (seat === null) throw new Error("answer element not found");
			return await renderElementToPng(seat);
		}
		const ICON_COPY =
			'<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
			'<rect x="5.6" y="5.6" width="7.9" height="7.9" rx="1.8"></rect>' +
			'<path d="M10.4 3.7A1.7 1.7 0 0 0 8.8 2H4.2A1.7 1.7 0 0 0 2.5 3.7v4.6c0 .7.4 1.3 1.1 1.5"></path>' +
			"</svg>";
		const ICON_IMAGE =
			'<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
			'<rect x="2.2" y="2.8" width="11.6" height="10.4" rx="1.8"></rect>' +
			'<circle cx="5.6" cy="6.2" r="1.1"></circle>' +
			'<path d="M2.7 11.2l3.1-3 2.3 2.2 1.7-1.6 3.5 3.2"></path>' +
			"</svg>";
		const ICON_CHECK =
			'<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
			'<path d="M3.5 8.4l3 3 6-6.2"></path>' +
			"</svg>";
		const ICON_CROSS =
			'<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
			'<path d="M4.2 4.2l7.6 7.6M11.8 4.2l-7.6 7.6"></path>' +
			"</svg>";
		const ICON_SPINNER =
			'<svg class="dsh-mtc-spinner" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" aria-hidden="true">' +
			'<path d="M8 1.5a6.5 6.5 0 1 0 6.5 6.5"></path>' +
			"</svg>";
		/** DSH's clock-outline artwork, inlined: the answer-duration pill glyph. */
		const ICON_TIME =
			'<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
			'<circle cx="8" cy="8" r="6.5"></circle>' +
			'<path d="M8 4V8.5L11 10"></path>' +
			"</svg>";

		const ACTIONS = {
			markdown: { labelKey: "copyTable", icon: ICON_COPY },
			image: { labelKey: "copyImage", icon: ICON_IMAGE }
		};

		function actionOf(button) {
			const action = button && button.dataset ? button.dataset.action : "";
			return action === "image" ? "image" : "markdown";
		}

		const STYLES = [
			`table > caption.${CAPTION_CLASS}{caption-side:top;position:sticky;right:0;width:100%;height:28px;margin:0;padding:0;line-height:0;text-align:right;border:0;z-index:2}`,
			`table :is(th, td)[${LINE_BREAK_ATTR}]{white-space:pre-line}`,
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
			`.${BTN_CLASS}[data-state="busy"]{opacity:.6;cursor:progress}`,
			`@keyframes dsh-mtc-spin{to{transform:rotate(360deg)}}`,
			`.${BTN_CLASS} svg.dsh-mtc-spinner,.dsh-mtc-answer-btn svg.dsh-mtc-spinner{animation:dsh-mtc-spin .8s linear infinite}`,
			`@media (prefers-reduced-motion:reduce){.${BTN_CLASS} svg.dsh-mtc-spinner,.dsh-mtc-answer-btn svg.dsh-mtc-spinner{animation:none}}`,
			`.dsh-mtc-answer-btn{display:inline-flex;align-items:center;justify-content:center;width:calc(28px + var(--dsh-content-font-delta,0px));height:calc(28px + var(--dsh-content-font-delta,0px));padding:6px;border:none;border-radius:var(--dsw-radius-sm);background:transparent;color:var(--dsw-alias-label-tertiary);cursor:pointer}`,
			`.dsh-mtc-answer-btn:hover{background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-secondary)}`,
			`.dsh-mtc-answer-btn:focus-visible{outline:2px solid var(--dsw-alias-brand-primary,#4d6bfe);outline-offset:1px}`,
			`.dsh-mtc-answer-btn svg{width:calc(16px + var(--dsh-content-font-delta,0px));height:calc(16px + var(--dsh-content-font-delta,0px));display:block;pointer-events:none}`,
			`.dsh-mtc-answer-btn[data-state="ok"]{color:var(--dsw-alias-state-success-primary,#3fb950)}`,
			`.dsh-mtc-answer-btn[data-state="err"]{color:var(--dsw-alias-state-error-primary,#f85149)}`,
			`.dsh-mtc-answer-btn[data-state="busy"]{opacity:.6;cursor:progress}`,
			`.dsh-mtc-duration-anchor{display:inline-flex;min-width:0;order:2}`,
			`.dsh-mtc-duration-trigger{display:inline-flex;align-items:center;gap:4px;min-width:0;height:calc(28px + var(--dsh-content-font-delta,0px));padding:6px 8px;border:none;border-radius:var(--dsw-radius-sm);background:transparent;color:var(--dsw-alias-label-tertiary);font-size:calc(var(--dsh-content-font-size-secondary,13px) - 1px);font-variant-numeric:tabular-nums;line-height:calc(24px + var(--dsh-content-font-delta,0px));white-space:nowrap;cursor:pointer}`,
			`.dsh-mtc-duration-trigger[aria-expanded="true"]{background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-tertiary)}`,
			`@media (hover:hover){.dsh-mtc-duration-trigger:hover{background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-tertiary)}}`,
			`.dsh-mtc-duration-trigger:focus-visible{outline:2px solid var(--dsw-alias-brand-primary,#4d6bfe);outline-offset:1px}`,
			`.dsh-mtc-duration-trigger svg{width:calc(15px + var(--dsh-content-font-delta,0px));height:calc(15px + var(--dsh-content-font-delta,0px));flex:none;display:block;pointer-events:none}`,
			`.dsh-mtc-duration-label{min-width:0;overflow:hidden;text-overflow:ellipsis}`,
			`.dsh-mtc-duration-value{min-width:0;overflow:hidden;text-overflow:ellipsis}`,
			`@media (max-width:480px){.dsh-mtc-duration-label{display:none}}`,
			`.dsh-mtc-duration-panel{position:fixed;z-index:1100;box-sizing:border-box;width:max-content;min-width:min(240px,calc(100vw - 24px));max-width:min(380px,calc(100vw - 24px));padding:14px 16px;border:0;border-radius:var(--dsw-radius-lg);background:var(--dsw-specific-menu);backdrop-filter:var(--dsw-menu-backdrop-filter);--dsw-elevation-stroke-color:var(--dsw-alias-border-l1);box-shadow:var(--dsw-elevation-prominent);font-size:12px;line-height:18px;color:var(--dsw-alias-label-secondary);cursor:default;max-height:calc(100dvh - 12px - max(12px,var(--dsh-frame-overlay-top,12px)));overflow-x:hidden;overflow-y:auto;position-area:none;top:max(12px,var(--dsh-frame-overlay-top,12px));bottom:calc(anchor(top) + 8px);left:anchor(left);right:12px;position-try-fallbacks:--dsh-mtc-stat-window,--dsh-mtc-stat-opposite,--dsh-mtc-stat-tall,--dsh-mtc-stat-viewport;align-self:end;justify-self:start;height:fit-content;min-height:0;margin:0}`,
			`.dsh-mtc-duration-title{display:flex;justify-content:space-between;gap:16px;margin-bottom:8px;color:var(--dsw-alias-label-primary);font-weight:500}`,
			`.dsh-mtc-duration-title-label{display:inline-flex;align-items:center;gap:6px;min-width:0}`,
			`.dsh-mtc-duration-title-label svg{width:14px;height:14px;flex:none;display:block}`,
			`.dsh-mtc-duration-title-value{font-variant-numeric:tabular-nums}`,
			`.dsh-mtc-duration-rule{margin-bottom:10px;border-top:0.5px solid var(--dsw-alias-border-l2)}`,
			`.dsh-mtc-duration-details{display:grid;grid-template-columns:minmax(76px,auto) minmax(0,1fr);gap:6px 16px;margin:0;color:var(--dsw-alias-label-tertiary)}`,
			`.dsh-mtc-duration-details dt,.dsh-mtc-duration-details dd{min-width:0;margin:0}`,
			`.dsh-mtc-duration-details dd{color:var(--dsw-alias-label-secondary);font-variant-numeric:tabular-nums;text-align:right}`,
			`.dsh-mtc-duration-details .dsh-mtc-duration-sub{padding-left:10px}`,
			`@position-try --dsh-mtc-stat-window{position-area:none;top:max(12px,var(--dsh-frame-overlay-top,12px));bottom:calc(anchor(top) + 8px);left:12px;right:12px;margin:0;align-self:safe end;justify-self:safe end}`,
			`@position-try --dsh-mtc-stat-opposite{top:calc(anchor(bottom) + 8px);bottom:12px;align-self:start}`,
			`@position-try --dsh-mtc-stat-tall{position-area:none;top:max(12px,var(--dsh-frame-overlay-top,12px));bottom:12px;left:anchor(left);right:12px;margin:0;align-self:safe start;justify-self:start}`,
			`@position-try --dsh-mtc-stat-viewport{position-area:none;inset:max(12px,var(--dsh-frame-overlay-top,12px)) 12px 12px;margin:0;align-self:safe start;justify-self:safe end}`,
			`[data-clock="end"] > span:last-child{order:3}`,
			`.dsh-mtc-settings-row{display:flex;align-items:center;gap:16px;padding:16px 0;border-bottom:0.5px solid var(--dsw-alias-border-l2);flex-wrap:wrap}`,
			`.dsh-mtc-settings-text{flex:1 1 260px;min-width:0;display:flex;flex-direction:column;gap:4px;padding-right:12px}`,
			`.dsh-mtc-settings-title{font-size:14px;font-weight:400;line-height:22px;color:var(--dsw-alias-label-primary)}`,
			`.dsh-mtc-settings-desc{font-size:12px;font-weight:400;line-height:18px;color:var(--dsw-alias-label-tertiary)}`,
			`.dsh-mtc-settings-controls{display:flex;align-items:center;gap:14px;flex-wrap:wrap}`,
			`.dsh-mtc-settings-check{display:inline-flex;align-items:center;gap:8px;font-size:13px;line-height:22px;color:var(--dsw-alias-label-primary);cursor:pointer}`,
			`.dsh-mtc-settings-check input{width:16px;height:16px;margin:0;accent-color:var(--dsw-alias-brand-primary);cursor:pointer}`,
			`html[data-dsh-mtc-hide-feedback] [data-clock="end"] [data-slot-item]:has(button[aria-pressed]){display:none !important}`
		].join("\n");

		/** Is this a Markdown table in a surface this plugin should decorate? */
		function isCopyableTable(table) {
			if (!table || !table.isConnected) return false;
			if (table.rows.length === 0) return false;
			// The *nearest* flow-kind ancestor must be the assistant step itself
			// for conversation tables: tool results render their own Markdown
			// tables under `tool-call`. Sidebar preview tables are scoped separately.
			const kindHost = table.closest("[data-chat-flow-kind]");
			return isCopyableTableScope({
				inCode: table.closest("pre, code, [contenteditable='true']") !== null,
				inPreview: table.closest(PREVIEW_SELECTOR) !== null,
				chatFlowKind: kindHost === null ? null : kindHost.dataset.chatFlowKind ?? null,
				groupPart: kindHost === null ? null : kindHost.dataset.chatGroupPart ?? null,
				// Ungrouped seats carry no group-part; their reasoning renders in the
				// compact variant, which must stay undecorated like grouped reasoning.
				compact: table.closest('[data-markdown-variant="compact"]') !== null
			});
		}

		/** Keep the accessible name and the hover hint (`title`) in sync. */
		function syncButtonLabel(button, key) {
			const text = services.translate(key);
			button.setAttribute("aria-label", text);
			button.title = text;
		}

		function makeButton(action) {
			const button = document.createElement("button");
			button.type = "button";
			button.className = BTN_CLASS;
			button.dataset.action = action;
			syncButtonLabel(button, ACTIONS[action].labelKey);
			button.innerHTML = ACTIONS[action].icon;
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
			group.appendChild(makeButton("markdown"));
			group.appendChild(makeButton("image"));
			caption.appendChild(group);
			table.insertBefore(caption, table.firstChild);
		}

		function scanTables() {
			const selector = `${ASSISTANT_STEP_SELECTOR} table, ${PREVIEW_SELECTOR} table`;
			for (const table of document.querySelectorAll(selector)) {
				if (!isCopyableTable(table)) continue;
				normalizeTableLineBreaks(table);
				decorateTable(table);
			}
		}

		/** Refresh visible labels after a locale change. */
		function refreshLabels() {
			for (const button of document.querySelectorAll(`.${BTN_CLASS}`)) {
				if (button.dataset.state !== "ok" && button.dataset.state !== "err" && button.dataset.state !== "busy") {
					syncButtonLabel(button, ACTIONS[actionOf(button)].labelKey);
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
			button.removeAttribute("aria-busy");
			button.dataset.state = ok ? "ok" : "err";
			button.innerHTML = ok ? ICON_CHECK : ICON_CROSS;
			syncButtonLabel(button, ok ? "copied" : "copyFailed");
			const timer = setTimeout(() => {
				flashTimers.delete(button);
				if (!button.isConnected) return;
				delete button.dataset.state;
				const meta = ACTIONS[actionOf(button)];
				button.innerHTML = meta.icon;
				syncButtonLabel(button, meta.labelKey);
			}, FLASH_MS);
			flashTimers.set(button, timer);
		}

		async function runCopy(button, table) {
			if (button.dataset.state === "busy") return;
			button.dataset.state = "busy";
			button.setAttribute("aria-busy", "true");
			button.innerHTML = ICON_SPINNER;
			syncButtonLabel(button, "copying");
			let ok = false;
			try {
				if (actionOf(button) === "image") {
					ok = await copyTableAsImage(table);
				} else {
					const { rows, aligns } = readRenderedTable(table);
					const markdown = rowsToMarkdown(rows, aligns);
					if (markdown !== "") ok = await writeTextToClipboard(markdown);
				}
			} catch (error) {
				console.error(`[${PLUGIN}] copy failed:`, error);
				ok = false;
			}
			if (button.isConnected) flashButton(button, ok);
			else {
				delete button.dataset.state;
				button.removeAttribute("aria-busy");
			}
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
		/** General-settings row controlling the like/dislike button visibility. */
		function FeedbackSettingsRow() {
			const [hidden, setHidden] = React.useState(readHideFeedbackPreference);
			const [, forceLocaleRender] = React.useReducer((value) => value + 1, 0);
			React.useEffect(() => subscribeHideFeedback(() => {
				setHidden(readHideFeedbackPreference());
			}), []);
			React.useEffect(() => {
				const locale = services.locale;
				if (!locale || typeof locale.subscribe !== "function") return undefined;
				return locale.subscribe(forceLocaleRender);
			}, []);
			const translate = services.translate;
			return h(
				"div",
				{ className: "dsh-mtc-settings-row" },
				h(
					"div",
					{ className: "dsh-mtc-settings-text" },
					h("div", { className: "dsh-mtc-settings-title" }, translate("settings.hideFeedbackTitle")),
					h("div", { className: "dsh-mtc-settings-desc" }, translate("settings.hideFeedbackDesc"))
				),
				h(
					"div",
					{ className: "dsh-mtc-settings-controls" },
					h(
						"label",
						{ className: "dsh-mtc-settings-check" },
						h("input", {
							type: "checkbox",
							checked: hidden,
							"aria-label": translate("settings.hideFeedbackAria"),
							onChange: (event) => setHideFeedbackPreference(event.target.checked)
						}),
						h("span", null, translate("settings.hideFeedbackLabel"))
					)
				)
			);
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
			observer.observe(root, { childList: true, subtree: true, characterData: true });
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
				restoreAllTableLineBreaks();
			};
		}

		return {
			inject: ["locale", "slots"],
			apply(ctx) {
				services.ctx = ctx;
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

				try {
					ctx.effect(() => {
						applyHideFeedbackAttribute();
						const onStorage = (event) => {
							if (event.key === HIDE_FEEDBACK_STORAGE_KEY || event.key === null) syncHideFeedbackFromStorage();
						};
						window.addEventListener("storage", onStorage);
						return () => {
							window.removeEventListener("storage", onStorage);
							document.documentElement?.removeAttribute("data-dsh-mtc-hide-feedback");
						};
					});
				} catch {
					// preference effects must never block the plugin
				}

				try {
					if (ctx.slots && typeof ctx.slots.inject === "function") {
						ctx.slots.inject("conversation.chat.assistant-actions", () =>
							ctx.slots.register(
								{
									name: "conversation.chat.assistant-actions",
									id: "dsh-markdown-table-to-clipboard.answer-actions",
									order: 20,
									locale: NS
								},
								AnswerActions
							)
						);
					}
				} catch (error) {
					console.error(`[${PLUGIN}] answer actions slot registration failed:`, error);
				}

				try {
					if (ctx.slots && typeof ctx.slots.inject === "function") {
						ctx.slots.inject("settings.general.group.display.item", () =>
							ctx.slots.register(
								{
									name: "settings.general.group.display.item",
									id: "markdown-table-to-clipboard-feedback",
									order: 16
								},
								FeedbackSettingsRow
							)
						);
					}
				} catch (error) {
					console.error(`[${PLUGIN}] feedback settings slot registration failed:`, error);
				}
			}
		};
	}
});
