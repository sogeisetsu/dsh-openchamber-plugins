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
 * The feature is additive and fails soft: it never moves or rewrites shipped
 * nodes beyond inserting its own caption, and a DSH upgrade that renames the
 * row seams below just leaves tables undecorated.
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
		/** Wrapper the right-sidebar document preview puts around its Markdown body. */
		const PREVIEW_SELECTOR = "[data-document-markdown]";
		const FLASH_MS = 2000;

		const DICTS = {
			en: {
				copyTable: "Click to copy this table",
				copyImage: "Copy table as image",
				copied: "Copied",
				copyFailed: "Copy failed",
				toolbar: "Table actions"
			},
			zh: {
				copyTable: "点击复制这张表格",
				copyImage: "复制为图片",
				copied: "已复制",
				copyFailed: "复制失败",
				toolbar: "表格操作"
			}
		};

		/** Bundled fallback dictionary; the bound locale service wins when available. */
		const fallbackTranslate = (key) => DICTS.en[key] ?? key;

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
			return String(text ?? "").replace(/\s+/g, " ").trim();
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
				const normalized = String(run.text ?? "").replace(/\s+/g, " ");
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
		 * skipped, and `<br>` becomes an explicit line break.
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
			const blobPromise = renderTableToPng(table);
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

		const ICON_COPY =
			'<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
			'<rect x="5.6" y="5.6" width="7.9" height="7.9" rx="1.8"></rect>' +
			'<path d="M10.4 3.7A1.7 1.7 0 0 0 8.8 2H4.2A1.7 1.7 0 0 0 2.5 3.7v4.6c0 .7.4 1.3 1.1 1.5"></path>' +
			"</svg>";
		const ICON_IMAGE =
			'<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
			'<rect x="2.2" y="2.8" width="11.6" height="10.4" rx="1.8"></rect>' +
			'<circle cx="5.6" cy="6.2" r="1.1"></circle>' +
			'<path d="M2.7 11.2l3.1-3 2.3 2.2 1.7-1.6 3.5 3.2"></path>' +
			"</svg>";
		const ICON_CHECK =
			'<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
			'<path d="M3.5 8.4l3 3 6-6.2"></path>' +
			"</svg>";
		const ICON_CROSS =
			'<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
			'<path d="M4.2 4.2l7.6 7.6M11.8 4.2l-7.6 7.6"></path>' +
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
				decorateTable(table);
			}
		}

		/** Refresh visible labels after a locale change. */
		function refreshLabels() {
			for (const button of document.querySelectorAll(`.${BTN_CLASS}`)) {
				if (button.dataset.state !== "ok" && button.dataset.state !== "err") {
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
