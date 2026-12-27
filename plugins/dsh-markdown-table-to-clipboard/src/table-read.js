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
