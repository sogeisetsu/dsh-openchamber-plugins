/**
 * dsh-composer-draft-refine — Client half.
 *
 * Contributes one sparkle button to `conversation.input.right`. Clicking it
 * sends the current plain-text draft to the Host route, which returns a
 * rewritten prompt for the same request; the button then replaces the
 * whole draft through `inputActions.insertText` and turns into Undo.
 *
 * Safety rules that shape the code below:
 * - Only plain drafts are rewritten. A draft carrying reference
 *   occurrences (file/skill/quote chips) is refused with a status hint,
 *   because `InputState.draft` is the clipboard projection while
 *   `insertText` spans use detect coordinates — mixing the two could
 *   delete the wrong range.
 * - The result is applied only when sessionId, draftRev and the draft
 *   text are all unchanged since the click. Any edit, send or session
 *   switch discards it instead of overwriting newer input.
 * - Undo restores the cached original only while the draft still equals
 *   the enhanced text exactly; any later edit invalidates the cache.
 * - Attachments are never touched: only draft text is replaced.
 */

window.__ModuleLoader__.load({
	id: "dsh-composer-draft-refine",
	factory(require) {
		const React = require("react");
		const h = React.createElement;
		// A body-level portal keeps the fixed status toast outside the docked
		// composer's overflow/transform context. Without react-dom, the toast
		// still renders as a fixed node in the tree (out of flow).
		let createPortal = null;
		try {
			const reactDom = require("react-dom");
			if (reactDom && typeof reactDom.createPortal === "function") createPortal = reactDom.createPortal;
		} catch {
			// keep the fallback
		}
		const NS = "composerDraftRefine";
		const PLUGIN = "dsh-composer-draft-refine";
		const ENHANCE_PATH = "api/dsh-composer-draft-refine/enhance";
		const STATUS_MS = 3000;
		const SETTINGS_KEY = "dsh.composer-draft-refine.settings.v1";

		const DICTS = {
			en: {
				optimize: "Refine draft",
				pending: "Refining draft…",
				undo: "Undo refinement",
				failed: "Refinement failed; draft unchanged.",
				stale: "Draft changed; result not applied.",
				hasRefs: "The draft contains references; whole-draft refinement is not supported yet. Remove the references and try again.",
				applyFailed: "The draft changed or could not be written; the result was not applied.",
				unavailable: "Refinement is unavailable right now; try again.",
				hintBadRequest: "Refinement request was rejected.",
				hintEmptyDraft: "Nothing to refine yet.",
				hintTooLong: "The draft is too long to refine; shorten it and try again.",
				hintNotFound: "The session does not exist or is closed.",
				hintNoModel: "No model is available; choose a model for the conversation first.",
				hintAiUnavailable: "The AI service is temporarily unavailable; try again later.",
				hintEmptyOutput: "The model returned no rewrite; draft unchanged. Try again.",
				hintTokenLimit: "The rewrite did not finish; draft unchanged. Try again or shorten the draft.",
				hintTimeout: "Refinement timed out; draft unchanged. Try again.",
				hintProviderError: "The model request failed; draft unchanged. Try again.",
				hintContextError: "Could not read the session context; draft unchanged. Try again.",
				hintImagesUnsupported: "The current model does not accept images; only the text was refined.",
				hintImagesUnread: "The images could not be read; only the text was refined.",
				settingsTitle: "Draft refinement style",
				settingsDescription: "How the sparkle button rewrites your draft. Conservative polish keeps the draft's scope and only clarifies what it already says. Expand adds task-relevant scope, requirements and expected output.",
				settingsAria: "Draft refinement style",
				modePolish: "Conservative polish",
				modeExpand: "Expand requirements",
			},
			zh: {
				optimize: "优化草稿",
				pending: "正在优化草稿…",
				undo: "撤销优化",
				failed: "优化失败，草稿未改动。",
				stale: "草稿已变化，结果没有应用。",
				hasRefs: "草稿里有引用，暂不支持整稿优化；请移除引用后再试。",
				applyFailed: "草稿已变化或无法写入，结果没有应用。",
				unavailable: "当前无法优化，请稍后重试。",
				hintBadRequest: "优化请求被拒绝。",
				hintEmptyDraft: "还没有可优化的内容。",
				hintTooLong: "草稿太长，无法优化；请精简后再试。",
				hintNotFound: "会话不存在或已关闭。",
				hintNoModel: "没有可用的模型，请先在会话里选择模型。",
				hintAiUnavailable: "AI 服务暂时不可用，请稍后重试。",
				hintEmptyOutput: "模型没有返回改写，草稿未改动；请重试。",
				hintTokenLimit: "改写没有写完，草稿未改动；请重试或缩短草稿。",
				hintTimeout: "优化超时，草稿未改动；请重试。",
				hintProviderError: "模型请求失败，草稿未改动；请重试。",
				hintContextError: "读取会话上下文失败，草稿未改动；请重试。",
				hintImagesUnsupported: "当前模型不支持图片，本次只优化了文字。",
				hintImagesUnread: "图片未能读取，本次只优化了文字。",
				settingsTitle: "草稿优化风格",
				settingsDescription: "决定星星按钮如何改写草稿。保守润色只在草稿已有内容内做清晰化，不扩展范围；扩写会补全任务范围、执行要求与期望产出。",
				settingsAria: "草稿优化风格",
				modePolish: "保守润色",
				modeExpand: "扩写需求",
			},
		};

		/** The locale service's active language id, or "" when unavailable. */
		const activeLocaleName = () => {
			try {
				const snapshot = services.locale && services.locale.getLocale ? services.locale.getLocale() : null;
				return typeof snapshot?.active === "string" ? snapshot.active : "";
			} catch {
				return "";
			}
		};

		const fallbackDict = () => (/^zh/i.test(activeLocaleName()) ? DICTS.zh : DICTS.en);

		const fallbackTranslate = (key) => {
			const dict = fallbackDict();
			return dict[key] ?? DICTS.en[key] ?? key;
		};

		/** Live faces captured in `apply`. */
		const services = {
			ctx: null,
			locale: null,
			translate: fallbackTranslate,
		};

		/* BEGIN PURE REFINE */
		// Everything in this section operates on plain data only, so
		// `scripts/test-client.mjs` can lift it out and exercise it in Node.

		const ENHANCE_MODES = ["polish", "expand"];
		const DEFAULT_ENHANCE_MODE = "polish";
		const MAX_DRAFT_IMAGES = 2;
		const IMAGE_MEDIA_TYPES = ["image/png", "image/jpeg", "image/webp", "image/gif"];

		/** True when the draft carries no reference occurrences. */
		function isPlainDraft(state) {
			if (state === null || typeof state !== "object") return false;
			return !Array.isArray(state.occurrences) || state.occurrences.length === 0;
		}

		/** Whole-draft insert span (detect coordinates equal plain-text offsets). */
		function wholeDraftSpan(draft, draftRev) {
			if (typeof draft !== "string" || typeof draftRev !== "number") return null;
			return { start: 0, end: draft.length, draftRev };
		}

		/** Normalize a stored or requested rewrite mode; unknown falls back to polish. */
		function normalizeEnhanceMode(value) {
			return value === "expand" ? "expand" : DEFAULT_ENHANCE_MODE;
		}

		/** Stable key for the composer's attachment list, so an in-flight result is dropped when it changes. */
		function draftAttachmentKey(ids) {
			return Array.isArray(ids) ? ids.join("\u0000") : "";
		}

		/** Ids of the image drafts to read, in draft order, capped at the image budget. */
		function pickDraftImageIds(attachments, limit = MAX_DRAFT_IMAGES) {
			if (!Array.isArray(attachments)) return [];
			const ids = [];
			for (const attachment of attachments) {
				if (ids.length >= limit) break;
				if (attachment && attachment.kind === "image" && typeof attachment.id === "string" && attachment.id !== "") {
					ids.push(attachment.id);
				}
			}
			return ids;
		}

		/** Keep only usable serialized images in the wire shape the Host accepts. */
		function normalizeDraftImagePayloads(serialized, limit = MAX_DRAFT_IMAGES) {
			const list = Array.isArray(serialized?.attachments) ? serialized.attachments : [];
			const images = [];
			for (const item of list) {
				if (images.length >= limit) break;
				if (item === null || typeof item !== "object" || item.type !== "image") continue;
				if (typeof item.mediaType !== "string" || !IMAGE_MEDIA_TYPES.includes(item.mediaType)) continue;
				if (typeof item.data !== "string" || item.data === "") continue;
				images.push({
					mediaType: item.mediaType,
					data: item.data,
					...(typeof item.name === "string" && item.name !== "" ? { name: item.name } : {}),
				});
			}
			return images;
		}

		/**
		 * Why a captured snapshot no longer matches the live input, if at
		 * all. `snapshot` is `{ sessionId, draft, draftRev }` at click time.
		 */
		function discardReason(snapshot, now) {
			if (snapshot === null || now === null || typeof now !== "object") return "session";
			if (now.sessionId !== snapshot.sessionId) return "session";
			if (now.draft !== snapshot.draft || now.draftRev !== snapshot.draftRev) return "draft";
			if (snapshot.attachmentKey !== undefined && now.attachmentKey !== snapshot.attachmentKey) return "draft";
			return null;
		}

		/** Host reason code → locale hint key. */
		function hintKeyFor(reason) {
			switch (reason) {
				case "bad-request": return "hintBadRequest";
				case "empty-draft": return "hintEmptyDraft";
				case "too-long": return "hintTooLong";
				case "not-found": return "hintNotFound";
				case "no-model": return "hintNoModel";
				case "ai-unavailable": return "hintAiUnavailable";
				case "empty-output": return "hintEmptyOutput";
				case "token-limit": return "hintTokenLimit";
				case "timeout": return "hintTimeout";
				case "provider-error": return "hintProviderError";
				case "context-error": return "hintContextError";
				default: return "failed";
			}
		}

		/* END PURE REFINE */

		// Browser-local preference store: one rewrite mode, one subscription
		// list. Mirrors the General-settings rows of other bundles.
		function readStoredMode() {
			if (typeof localStorage === "undefined") return DEFAULT_ENHANCE_MODE;
			try {
				const raw = localStorage.getItem(SETTINGS_KEY);
				if (raw === null) return DEFAULT_ENHANCE_MODE;
				const parsed = JSON.parse(raw);
				return normalizeEnhanceMode(parsed && typeof parsed === "object" ? parsed.mode : parsed);
			} catch {
				return DEFAULT_ENHANCE_MODE;
			}
		}

		let currentEnhanceMode = readStoredMode();
		const enhanceModeListeners = new Set();

		function getEnhanceMode() {
			return currentEnhanceMode;
		}

		function emitEnhanceMode() {
			for (const listener of [...enhanceModeListeners]) {
				try {
					listener();
				} catch {
					// one listener's failure must not strand the others
				}
			}
		}

		function setEnhanceMode(value) {
			const next = normalizeEnhanceMode(value);
			if (next === currentEnhanceMode) return;
			currentEnhanceMode = next;
			try {
				localStorage.setItem(SETTINGS_KEY, JSON.stringify({ mode: next }));
			} catch {
				// storage can be unavailable (private mode); the in-memory choice still applies
			}
			emitEnhanceMode();
		}

		function syncEnhanceModeFromStorage() {
			const next = readStoredMode();
			if (next === currentEnhanceMode) return;
			currentEnhanceMode = next;
			emitEnhanceMode();
		}

		function subscribeEnhanceMode(listener) {
			enhanceModeListeners.add(listener);
			return () => {
				enhanceModeListeners.delete(listener);
			};
		}

		function useEnhanceMode() {
			const [mode, setMode] = React.useState(getEnhanceMode);
			React.useEffect(() => {
				setMode(getEnhanceMode());
				return subscribeEnhanceMode(() => setMode(getEnhanceMode()));
			}, []);
			return mode;
		}

		/** Resolve the live conversation service lazily, so a replaced service is never held stale. */
		function conversationService() {
			try {
				const ctx = services.ctx;
				if (!ctx || typeof ctx.get !== "function") return undefined;
				return ctx.get("conversation");
			} catch {
				return undefined;
			}
		}

		/**
		 * Read the current draft's image attachments through the conversation
		 * service. Returns `{ images, failed }`: missing draft helpers degrade to
		 * no images without failing the refinement; a known image list that
		 * cannot be serialized reports `failed` so the caller can hint once.
		 */
		async function collectDraftImages(attachmentIds, limit = MAX_DRAFT_IMAGES) {
			if (!Array.isArray(attachmentIds) || attachmentIds.length === 0) return { images: [], failed: false };
			const conversation = conversationService();
			if (!conversation
				|| typeof conversation.resolveDraftAttachments !== "function"
				|| typeof conversation.serializeDraftAttachments !== "function") {
				return { images: [], failed: false };
			}
			let attachments;
			try {
				attachments = conversation.resolveDraftAttachments(attachmentIds);
			} catch {
				return { images: [], failed: false };
			}
			const imageIds = pickDraftImageIds(attachments, limit);
			if (imageIds.length === 0) return { images: [], failed: false };
			try {
				const serialized = await conversation.serializeDraftAttachments(imageIds);
				const images = normalizeDraftImagePayloads(serialized, limit);
				return { images, failed: images.length === 0 };
			} catch {
				return { images: [], failed: true };
			}
		}

		const STYLES = [
			".dsh-cdr-wrap{display:inline-flex;align-items:center;gap:4px}",
			".dsh-cdr-btn{display:inline-flex;align-items:center;justify-content:center;width:28px;height:28px;padding:0;border:0;border-radius:8px;background:transparent;color:var(--dsw-alias-label-secondary);cursor:pointer}",
			".dsh-cdr-btn:hover:not(:disabled){background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary)}",
			".dsh-cdr-btn:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:1px}",
			".dsh-cdr-btn:disabled{opacity:.45;cursor:default}",
			".dsh-cdr-btn svg{width:16px;height:16px;display:block}",
			".dsh-cdr-spin{width:13px;height:13px;border-radius:50%;border:2px solid var(--dsw-alias-border-l2);border-top-color:var(--dsw-alias-label-secondary);animation:dsh-cdr-rot .8s linear infinite}",
			"@keyframes dsh-cdr-rot{to{transform:rotate(360deg)}}",
			"@keyframes dsh-cdr-toast-in{from{opacity:0;transform:translateY(4px)}to{opacity:1;transform:translateY(0)}}",
			// Host menu fill (dark alpha 0.64, light 0.70) is scaled down with
			// color-mix so the draft underneath visibly shows through; the
			// host's 40px menu blur reads as a solid tint at that alpha, so this
			// lighter 14px blur keeps the glass legible as frosted.
			".dsh-cdr-toast{position:fixed;z-index:1100;box-sizing:border-box;pointer-events:none;display:flex;align-items:center;gap:10px;width:max-content;max-width:min(360px,calc(100vw - 16px));padding:10px 14px;border:1px solid color-mix(in srgb,var(--dsw-alias-border-l2) 70%,transparent);border-radius:var(--dsw-radius-lg);background:var(--dsw-menu-surface-fill,var(--dsw-specific-menu,var(--dsw-alias-bg-layer-1)));background:color-mix(in srgb,var(--dsw-menu-surface-fill,var(--dsw-specific-menu,var(--dsw-alias-bg-layer-1))) 58%,transparent);color:var(--dsw-alias-label-primary);font-size:13px;line-height:20px;-webkit-backdrop-filter:blur(14px) saturate(150%);backdrop-filter:blur(14px) saturate(150%);--dsw-elevation-stroke-color:var(--dsw-alias-border-l2);box-shadow:var(--dsw-elevation-prominent,0 3px 8px rgba(0,0,0,.04),0 0 20px rgba(0,0,0,.05));animation:dsh-cdr-toast-in 160ms ease-out;white-space:normal;text-align:left;overflow-wrap:anywhere}",
			"@media (prefers-reduced-motion:reduce){.dsh-cdr-toast{animation:none}}",
			".dsh-cdr-settings-row{display:flex;align-items:center;gap:8px;padding:16px 0;border-bottom:0.5px solid var(--dsw-alias-border-l2)}",
			".dsh-cdr-settings-text{flex:1;min-width:0;display:flex;flex-direction:column;gap:4px;padding-right:32px}",
			".dsh-cdr-settings-title{font-size:14px;font-weight:400;line-height:22px;color:var(--dsw-alias-label-primary)}",
			".dsh-cdr-settings-desc{font-size:12px;font-weight:400;line-height:18px;color:var(--dsw-alias-label-tertiary)}",
			".dsh-cdr-settings-select{flex:none;height:36px;min-width:150px;max-width:220px;padding:0 10px;border:0;border-radius:var(--dsw-radius-md);background:var(--dsw-alias-bg-module-platform);color:var(--dsw-alias-label-primary);font:inherit;font-size:14px;line-height:22px;cursor:pointer}",
			".dsh-cdr-settings-select option{background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary)}",
			".dsh-cdr-settings-select:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:1px}",
		].join("\n");

		function SparkleIcon() {
			return h("svg", { viewBox: "0 0 16 16", fill: "currentColor", "aria-hidden": true },
				h("path", { d: "M8 1.6 9.4 5.4 13.2 6.8 9.4 8.2 8 12 6.6 8.2 2.8 6.8 6.6 5.4Z" }),
				h("path", { d: "M12.8 10.6l.5 1.4 1.4.5-1.4.5-.5 1.4-.5-1.4-1.4-.5 1.4-.5z" }));
		}

		function UndoIcon() {
			return h("svg", { viewBox: "0 0 16 16", fill: "none", stroke: "currentColor", strokeWidth: 1.5, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true },
				h("path", { d: "M6 9.5 2.5 6l3.5-3.5" }),
				h("path", { d: "M2.5 6h7A3.8 3.8 0 0 1 13.3 9.8v1" }));
		}

		function currentLocale() {
			return /^zh/i.test(activeLocaleName()) ? "zh" : "en";
		}

		const useIsoLayoutEffect = React.useLayoutEffect ?? React.useEffect;

		/**
		 * Transient feedback in a separate fixed popup anchored just above the
		 * refine button, so it lands next to the action the user clicked and
		 * never widens the composer toolbar. It uses the host menu's frosted
		 * material (translucent fill + backdrop blur) so the composer stays
		 * legible underneath during its 3-second life. Portaled to
		 * document.body when react-dom is available; clamped to the viewport,
		 * flipping below the button if there is no room above.
		 */
		function StatusToast({ text, anchorRef }) {
			const toastRef = React.useRef(null);
			const [coords, setCoords] = React.useState(null);
			useIsoLayoutEffect(() => {
				if (typeof window === "undefined" || typeof document === "undefined") return undefined;
				const update = () => {
					const anchor = anchorRef?.current;
					const node = toastRef.current;
					if (anchor === null || anchor === undefined || node === null) return;
					const rect = anchor.getBoundingClientRect();
					const box = node.getBoundingClientRect();
					const margin = 8;
					const gap = 8;
					const vw = window.innerWidth || document.documentElement.clientWidth;
					const vh = window.innerHeight || document.documentElement.clientHeight;
					const maxLeft = Math.max(margin, vw - margin - box.width);
					const left = Math.min(Math.max(rect.left + rect.width / 2 - box.width / 2, margin), maxLeft);
					let top = rect.top - gap - box.height;
					if (top < margin) top = Math.min(rect.bottom + gap, vh - margin - box.height);
					top = Math.max(margin, top);
					setCoords((prev) => (prev !== null && prev.left === left && prev.top === top ? prev : { left, top }));
				};
				update();
				window.addEventListener("resize", update);
				window.addEventListener("scroll", update, true);
				return () => {
					window.removeEventListener("resize", update);
					window.removeEventListener("scroll", update, true);
				};
			}, [text, anchorRef]);
			if (typeof text !== "string" || text === "") return null;
			const node = h("div", {
				ref: toastRef,
				className: "dsh-cdr-toast",
				role: "status",
				"aria-live": "polite",
				style: coords === null
					? { visibility: "hidden", left: "8px", top: "8px" }
					: { left: `${coords.left}px`, top: `${coords.top}px` },
			}, text);
			if (createPortal !== null && typeof document !== "undefined" && document.body) {
				return createPortal(node, document.body);
			}
			return node;
		}

		function RefineSettingsRow() {
			const mode = useEnhanceMode();
			const [, setTick] = React.useState(0);
			React.useEffect(() => {
				if (!services.locale || typeof services.locale.subscribe !== "function") return undefined;
				try {
					return services.locale.subscribe(() => setTick((n) => n + 1));
				} catch {
					return undefined;
				}
			}, []);
			const translate = services.translate;
			return h("div", { className: "dsh-cdr-settings-row" },
				h("div", { className: "dsh-cdr-settings-text" },
					h("div", { className: "dsh-cdr-settings-title" }, translate("settingsTitle")),
					h("div", { className: "dsh-cdr-settings-desc" }, translate("settingsDescription"))),
				h("select", {
					className: "dsh-cdr-settings-select",
					"aria-label": translate("settingsAria"),
					value: mode,
					onChange: (event) => setEnhanceMode(event.target.value),
				}, ENHANCE_MODES.map((value) => h(
					"option",
					{ key: value, value },
					translate(value === "expand" ? "modeExpand" : "modePolish")
				))));
		}

		function RefineButton(props) {
			const [, setTick] = React.useState(0);
			const [mode, setMode] = React.useState("optimize");
			const [status, setStatus] = React.useState(null);
			const enhanceMode = useEnhanceMode();
			const cacheRef = React.useRef(null);
			const abortRef = React.useRef(null);
			const mountedRef = React.useRef(true);
			const buttonRef = React.useRef(null);

			const useInputHook = props.useInput;
			const draft = useInputHook ? useInputHook((state) => state.draft) : "";
			const draftRev = useInputHook ? useInputHook((state) => state.draftRev) : undefined;
			const phase = useInputHook ? useInputHook((state) => state.phase) : undefined;
			const occurrences = useInputHook ? useInputHook((state) => state.occurrences) : undefined;
			const attachmentIds = useInputHook ? useInputHook((state) => state.attachmentIds) : undefined;

			const latestRef = React.useRef(null);
			latestRef.current = {
				sessionId: props.sessionId,
				draft: typeof draft === "string" ? draft : "",
				draftRev,
				occurrences,
				attachmentIds,
				attachmentKey: draftAttachmentKey(attachmentIds),
				inputActions: props.inputActions,
			};

			React.useEffect(() => {
				mountedRef.current = true;
				if (!services.locale || typeof services.locale.subscribe !== "function") return undefined;
				try {
					return services.locale.subscribe(() => setTick((n) => n + 1));
				} catch {
					return undefined;
				}
			}, []);

			React.useEffect(() => () => {
				mountedRef.current = false;
				try { abortRef.current?.abort(); } catch { /* already settled */ }
			}, []);

			React.useEffect(() => {
				if (!status) return undefined;
				const timer = setTimeout(() => { if (mountedRef.current) setStatus(null); }, STATUS_MS);
				return () => clearTimeout(timer);
			}, [status]);

			// Any edit after a successful refinement invalidates the undo
			// cache: the draft no longer equals the text we produced.
			React.useEffect(() => {
				if (mode !== "undo") return;
				const cache = cacheRef.current;
				if (cache === null) { setMode("optimize"); return; }
				if (props.sessionId !== cache.sessionId || draft !== cache.enhanced) {
					cacheRef.current = null;
					setMode("optimize");
				}
			}, [mode, draft, props.sessionId]);

			const showStatus = (key) => setStatus({ text: services.translate(key) });

			const insertWhole = (actions, text, snapshot) => {
				const span = wholeDraftSpan(snapshot.draft, snapshot.draftRev);
				if (span === null || !actions || typeof actions.insertText !== "function") return false;
				try {
					return actions.insertText(text, span) === true;
				} catch {
					return false;
				}
			};

			const runOptimize = async () => {
				const atClick = latestRef.current;
				const actions = atClick.inputActions;
				if (!actions || typeof actions.insertText !== "function") { showStatus("unavailable"); return; }
				if (!isPlainDraft(atClick)) { showStatus("hasRefs"); return; }
				const original = atClick.draft;
				if (original.trim() === "") return;
				const snapshot = {
					sessionId: atClick.sessionId,
					draft: original,
					draftRev: atClick.draftRev,
					attachmentKey: draftAttachmentKey(atClick.attachmentIds),
				};
				const requestedMode = getEnhanceMode();
				setMode("pending");
				setStatus(null);
				const controller = new AbortController();
				abortRef.current = controller;
				try {
					const draftImageResult = await collectDraftImages(atClick.attachmentIds, MAX_DRAFT_IMAGES);
					if (!mountedRef.current) return;
					if (discardReason(snapshot, latestRef.current) !== null) {
						setMode("optimize");
						showStatus("stale");
						return;
					}
					const draftImages = draftImageResult.images;
					const response = await fetch(ENHANCE_PATH, {
						method: "POST",
						headers: { "content-type": "application/json" },
						body: JSON.stringify({
							sessionId: atClick.sessionId,
							draft: original,
							locale: currentLocale(),
							mode: requestedMode,
							draftImages,
						}),
						signal: controller.signal,
					});
					const data = await response.json().catch(() => ({}));
					if (!mountedRef.current) return;
					if (discardReason(snapshot, latestRef.current) !== null) {
						setMode("optimize");
						showStatus("stale");
						return;
					}
					if (!response.ok || data.ok !== true || typeof data.text !== "string" || data.text.trim() === "") {
						setMode("optimize");
						showStatus(hintKeyFor(typeof data.error === "string" ? data.error : undefined));
						return;
					}
					const enhanced = data.text;
					let applied = insertWhole(actions, enhanced, snapshot);
					if (!applied) {
						// One retry at the fresh revision, only when the text
						// itself is still exactly what was sent.
						const fresh = latestRef.current;
						if (discardReason(snapshot, { ...fresh, draftRev: snapshot.draftRev }) === null) {
							applied = insertWhole(actions, enhanced, fresh);
						}
					}
					if (!applied) {
						setMode("optimize");
						showStatus("applyFailed");
						return;
					}
					cacheRef.current = { sessionId: snapshot.sessionId, original, enhanced };
					setMode("undo");
					if (draftImageResult.failed) {
						showStatus("hintImagesUnread");
					} else if (draftImages.length > 0 && (typeof data.draftImagesUsed !== "number" || data.draftImagesUsed === 0)) {
						showStatus(data.imageSkipReason === "unsupported" ? "hintImagesUnsupported" : "hintImagesUnread");
					}
				} catch {
					if (!mountedRef.current) return;
					setMode("optimize");
					showStatus(controller.signal.aborted ? "unavailable" : "failed");
				}
			};

			const runUndo = () => {
				const cache = cacheRef.current;
				const now = latestRef.current;
				const actions = now.inputActions;
				cacheRef.current = null;
				setMode("optimize");
				if (cache === null || !actions || typeof actions.insertText !== "function") return;
				if (now.sessionId !== cache.sessionId || now.draft !== cache.enhanced) {
					showStatus("stale");
					return;
				}
				if (!insertWhole(actions, cache.original, now)) showStatus("applyFailed");
			};

			const isUndo = mode === "undo";
			const label = mode === "pending" ? services.translate("pending") : isUndo ? services.translate("undo") : services.translate("optimize");
			const enhanceModeLabel = services.translate(enhanceMode === "expand" ? "modeExpand" : "modePolish");
			const title = isUndo || mode === "pending" ? label : `${label} · ${enhanceModeLabel}`;
			const disabled = mode === "pending"
				|| (!isUndo && (typeof draft !== "string" || draft.trim() === ""))
				|| (phase !== undefined && phase !== "plain" && !isUndo);

			return h(React.Fragment, null,
				h("span", { className: "dsh-cdr-wrap" },
					h("button", {
						type: "button",
						ref: buttonRef,
						className: "dsh-cdr-btn",
						title,
						"aria-label": label,
						disabled,
						onClick: isUndo ? runUndo : runOptimize,
					},
						mode === "pending"
							? h("span", { className: "dsh-cdr-spin", "aria-hidden": true })
							: isUndo ? h(UndoIcon) : h(SparkleIcon))),
				status ? h(StatusToast, { text: status.text, anchorRef: buttonRef }) : null);
		}

		return {
			inject: ["slots", "locale"],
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
						styleElement.setAttribute("data-dsh-cdr-style", "");
						styleElement.dataset.dshPlugin = PLUGIN;
						styleElement.textContent = STYLES;
						(document.head ?? document.documentElement).appendChild(styleElement);
						return () => { styleElement.remove(); };
					});
				} catch {
					// a stylesheet failure leaves the feature inert, not broken
				}

				ctx.slots.inject("conversation.input.right", () => ctx.slots.register({
					name: "conversation.input.right",
					id: "composer-draft-refine",
					order: 120,
					label: () => services.translate("optimize"),
				}, RefineButton));

				try {
					ctx.slots.inject("settings.general.item", () => ctx.slots.register({
						name: "settings.general.item",
						id: "composer-draft-refine",
						order: 33,
					}, RefineSettingsRow));
				} catch {
					// the refine button still works with the default style on older Harness builds
				}

				ctx.effect(() => {
					if (typeof window === "undefined" || typeof window.addEventListener !== "function") {
						return () => {};
					}
					const onStorage = (event) => {
						if (event.key !== null && event.key !== SETTINGS_KEY) return;
						syncEnhanceModeFromStorage();
					};
					window.addEventListener("storage", onStorage);
					return () => {
						window.removeEventListener("storage", onStorage);
					};
				});
			},
		};
	},
});
