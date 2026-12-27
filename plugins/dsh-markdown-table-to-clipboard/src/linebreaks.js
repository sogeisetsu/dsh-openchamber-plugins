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
