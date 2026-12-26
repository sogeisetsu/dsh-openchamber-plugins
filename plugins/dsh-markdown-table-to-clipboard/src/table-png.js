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
