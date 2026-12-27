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
