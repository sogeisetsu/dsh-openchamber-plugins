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
