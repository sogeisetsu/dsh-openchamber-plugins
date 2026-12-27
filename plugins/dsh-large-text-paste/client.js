/**
 * dsh-large-text-paste — turn a large pasted plain-text block into a file attachment.
 *
 * Pasting a log, an error dump, or a whole document into the composer floods
 * the draft and then the conversation with one huge user bubble. This plugin
 * watches the composer's paste event: when the pasted plain text is large
 * (more than 2000 characters or more than 25 lines), it stops the native
 * insertion and applies the reader's preference:
 *
 *   - ask    (default): offer "Attach as file" / "Paste inline" above the card;
 *   - attach: build `pasted-context-N.txt` and add it to the draft attachments;
 *   - inline: do nothing, so the browser/editor paste behaves as before.
 *
 * An attachment travels the composer's own pipeline: the draft raises a File,
 * the existing background upload stores it, and the Host gives the model one
 * read-only path it can read on demand. The draft keeps only the file card, so
 * the input stays small.
 *
 * Feature originated in OpenChamber's composer (`largeTextPaste.ts`), adapted
 * to DSH's slot and input-action contracts.
 *
 * Version coupling: creating draft attachments is not on the public
 * `IConversation` face; this plugin feature-detects
 * `ctx.conversation.createDrafts` and degrades to inline insertion when a DSH
 * build does not expose it. Verified against DSH 0.2.2-rc.3.
 */

window.__ModuleLoader__.load({
	id: "dsh-large-text-paste",
	factory(require) {
		const React = require("react");
		const h = React.createElement;
		let createPortal = null;
		try {
			const reactDom = require("react-dom");
			if (reactDom && typeof reactDom.createPortal === "function") createPortal = reactDom.createPortal;
		} catch { /* keep the disclosure bubble inline when react-dom is unavailable */ }

		const NS = "largeTextPaste";
		const STYLE_SCOPE = "dsh-large-text-paste";
		const STORAGE_KEY = "dsh.large-text-paste.settings.v1";
		const DEFAULT_BEHAVIOR = "ask";
		const BEHAVIORS = ["ask", "attach", "inline"];
		/** Selectable character thresholds, smallest first; 2000 keeps the upstream default. */
		const CHAR_THRESHOLDS = [500, 1000, 2000, 5000];
		const DEFAULT_CHAR_THRESHOLD = 2000;
		const LINE_THRESHOLD = 25;
		const CARD_SELECTOR = "[data-composer-card]";
		const INPUT_SELECTOR = "[data-composer-input]";
		// Navigation chrome whose activation switches the Session or leaves the
		// composer. A pointerdown here is navigation, not "dismiss the offer by
		// pasting inline", so the pending block must survive the unmount and be
		// restored when this conversation is opened again. Anchors verified in
		// the shipped DSH: sidebar scrollport/session rows (dsh-client-ui-workspace),
		// sidebar toggle/drawer (dsh-client-ui-sidebar/ui-layout), and the right
		// sidebar panels (dsh-client-ui-sidebar-right).
		const NAV_SELECTOR = [
			"[data-sidebar-scrollport]",
			"[data-sidebar-list-area]",
			"[data-row-key]",
			"[data-sidebar-workspace-header]",
			"[data-sidebar-toggle]",
			"[data-sidebar-opener]",
			"[data-sidebar-drawer]",
			"[data-sidebar-mask]",
			"[data-sidebar-right-panel]",
			"[data-sidebar-right-session]",
		].join(",");

		// ---------------------------------------------------------------------------
		// Locale
		// ---------------------------------------------------------------------------
		const DICTS = {
			en: {
				"choice.summary": "{chars} characters · {lines} lines",
				"choice.ariaLabel": "Large text pasted. Attach as a file or paste inline; Enter attaches, Escape pastes inline.",
				"choice.attach": "Attach as file",
				"choice.attachHint": "Save as pasted-context-N.txt and add it to the draft",
				"choice.inline": "Paste inline",
				"choice.inlineHint": "Insert the text into the composer",
				"choice.restored": "Restored the paste you left unhandled in this conversation.",
				"settings.title": "Large paste",
				"settings.description": "When pasted plain text is large, attach it as a .txt file instead of filling the composer.",
				"settings.ariaLabel": "Large-text paste behavior",
				"settings.ask": "Ask every time",
				"settings.attach": "Always attach as file",
				"settings.inline": "Always paste inline",
				"settings.threshold.title": "Large-text threshold",
				"settings.threshold.description": "How many pasted characters count as large (or more than 25 lines).",
				"settings.threshold.aria": "Large-text character threshold",
				"settings.threshold.option": "Over {n} characters",
				"settings.keep.title": "Keep unsent attachments",
				"settings.keep.description": "Only affects pasted content (images and .txt files from large pastes): it is still there when you come back, ready to send.",
				"settings.keep.aria": "Keep unsent attachments",
				"settings.keep.infoAria": "About keeping unsent attachments",
				"settings.keep.info.p1": "On: a conversation with unsent pasted attachments stays loaded in the background. Switch away and back, and the pasted images and the .txt files from large pastes are still there. A send you started before leaving can also finish.",
				"settings.keep.info.p2": "Cost: each kept conversation uses some memory until you send those attachments or remove them.",
				"settings.keep.info.p3": "Off: DSH's default. Leaving a conversation discards unsent pasted attachments. Files you add with the attach button or by dragging them in are stored by DSH and are not affected. Text you already typed is unaffected too: it is still there when you come back, with the switch on or off.",
				"settings.keep.info.p4": "A full page reload or app restart clears unsent attachments either way; this switch only covers switching between conversations.",
				"notice.attachUnavailable": "The file attachment could not be added; the text was pasted inline instead.",
				"notice.insertFailed": "Could not insert the pasted text. Press Ctrl/Cmd+V once more to paste it directly.",
				"preview.ariaLabel": "Pasted text preview",
				"preview.close": "Close",
				"preview.loading": "Loading preview…",
				"preview.unavailable": "This attachment cannot be previewed in this DSH build.",
				"preview.meta": "{name} · {size}",
			},
			zh: {
				"choice.summary": "{chars} 字符 · {lines} 行",
				"choice.ariaLabel": "已粘贴大段文本。附加为文件或直接粘贴；Enter 附加，Esc 直接粘贴。",
				"choice.attach": "附加为文件",
				"choice.attachHint": "保存为 pasted-context-N.txt 并挂到草稿",
				"choice.inline": "直接粘贴",
				"choice.inlineHint": "把文本插入输入框",
				"choice.restored": "已恢复上次在这段对话里未处理的粘贴文本。",
				"settings.title": "大段粘贴",
				"settings.description": "粘贴的纯文本较大时，转成 .txt 文件附件，而不是塞满输入框。",
				"settings.ariaLabel": "大段文本粘贴行为",
				"settings.ask": "每次询问",
				"settings.attach": "总是附加为文件",
				"settings.inline": "总是直接粘贴",
				"settings.threshold.title": "大段文字阈值",
				"settings.threshold.description": "粘贴多少字符算「大段」（或超过 25 行）。",
				"settings.threshold.aria": "大段文字字符阈值",
				"settings.threshold.option": "超过 {n} 字",
				"settings.keep.title": "保留未发送的附件",
				"settings.keep.description": "只影响粘贴进来的内容（图片、大段文字转成的 .txt）：切走再回来，它们还在，可以继续发送。",
				"settings.keep.aria": "保留未发送的附件",
				"settings.keep.infoAria": "关于「保留未发送的附件」",
				"settings.keep.info.p1": "开启：有未发送粘贴附件的对话会在后台保持加载。切走再回来，粘贴的图片、大段文字转成的 .txt 都还在；离开前已开始的发送也能继续完成。",
				"settings.keep.info.p2": "代价：每个被保留的对话会占用一些内存，直到你发送这些附件或手动移除。",
				"settings.keep.info.p3": "关闭：DSH 的默认行为。离开对话会丢弃未发送的粘贴附件。用「+」选择或拖进来的文件由 DSH 保存，不受影响。输入框里已经打好的文字也不受影响：开关开着还是关着，离开再回来都还在。",
				"settings.keep.info.p4": "整页刷新或重启 DSH 时，未发送的附件都会消失；这个开关只负责在对话之间切换时保留它们。",
				"notice.attachUnavailable": "附件添加失败，已改为直接粘贴。",
				"notice.insertFailed": "粘贴的文本没能插入。请再按一次 Ctrl/Cmd+V，会直接粘贴。",
				"preview.ariaLabel": "粘贴文本预览",
				"preview.close": "关闭",
				"preview.loading": "正在加载预览…",
				"preview.unavailable": "当前 DSH 版本无法预览这个附件。",
				"preview.meta": "{name} · {size}",
			},
		};

		function fallbackDict() {
			let active = "";
			try {
				const snapshot = services.locale && services.locale.getLocale ? services.locale.getLocale() : null;
				active = typeof snapshot?.active === "string" ? snapshot.active : "";
			} catch {
				active = "";
			}
			return /^zh/i.test(active) ? DICTS.zh : DICTS.en;
		}

		function format(text, params) {
			if (text === undefined || params === undefined || params === null) return text;
			return text.replace(/\{(\w+)\}/g, (match, key) => (
				Object.prototype.hasOwnProperty.call(params, key) ? String(params[key]) : match
			));
		}

		function fallbackTranslate(key, params) {
			const dict = fallbackDict();
			return format(dict[key] ?? DICTS.en[key] ?? key, params);
		}

		/** Services and live lookups captured at apply(); components close over this record. */
		const services = {
			ctx: null,
			locale: null,
			translate: fallbackTranslate,
		};

		/** Run every subscriber; one failure must not strand the others. */
		function notifyAll(listeners) {
			for (const listener of [...listeners]) {
				try {
					listener();
				} catch {
					// a broken subscriber must not block the rest
				}
			}
		}

		// ---------------------------------------------------------------------------
		// Preference store (browser-local; one settings record, one subscription list)
		// ---------------------------------------------------------------------------
		const DEFAULT_SETTINGS = Object.freeze({
			behavior: DEFAULT_BEHAVIOR,
			charThreshold: DEFAULT_CHAR_THRESHOLD,
			keepDraftAttachments: true,
		});

		function normalizeBehavior(value) {
			return BEHAVIORS.includes(value) ? value : DEFAULT_BEHAVIOR;
		}

		function normalizeCharThreshold(value) {
			const numeric = Number(value);
			return CHAR_THRESHOLDS.includes(numeric) ? numeric : DEFAULT_CHAR_THRESHOLD;
		}

		function readStoredSettings() {
			if (typeof localStorage === "undefined") return { ...DEFAULT_SETTINGS };
			try {
				const raw = localStorage.getItem(STORAGE_KEY);
				if (raw === null) return { ...DEFAULT_SETTINGS };
				const parsed = JSON.parse(raw);
				if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) return { ...DEFAULT_SETTINGS };
				return {
					behavior: normalizeBehavior(parsed.behavior),
					charThreshold: normalizeCharThreshold(parsed.charThreshold),
					keepDraftAttachments: parsed.keepDraftAttachments !== false,
				};
			} catch {
				return { ...DEFAULT_SETTINGS };
			}
		}

		let currentSettings = readStoredSettings();
		const settingsListeners = new Set();

		function getSettings() {
			return currentSettings;
		}

		function emitSettings() {
			notifyAll(settingsListeners);
		}

		function writeSettings(next) {
			currentSettings = next;
			try {
				localStorage.setItem(STORAGE_KEY, JSON.stringify({
					behavior: next.behavior,
					charThreshold: next.charThreshold,
					keepDraftAttachments: next.keepDraftAttachments,
				}));
			} catch {
				// storage can be unavailable (private mode); the in-memory choice still applies
			}
			emitSettings();
		}

		/** Whether two setting records carry the same typed values. */
		function sameSettings(left, right) {
			return left.behavior === right.behavior
				&& left.charThreshold === right.charThreshold
				&& left.keepDraftAttachments === right.keepDraftAttachments;
		}

		/** Merge one patch into the record and publish only when a value actually changed. */
		function updateSettings(patch) {
			const next = { ...currentSettings, ...patch };
			if (sameSettings(next, currentSettings)) return;
			writeSettings(next);
		}

		function setBehavior(next) {
			updateSettings({ behavior: normalizeBehavior(next) });
		}

		function setKeepDraftAttachments(next) {
			updateSettings({ keepDraftAttachments: next === true });
		}

		function setCharThreshold(next) {
			updateSettings({ charThreshold: normalizeCharThreshold(next) });
		}

		function syncSettingsFromStorage() {
			const next = readStoredSettings();
			if (sameSettings(next, currentSettings)) return;
			currentSettings = next;
			emitSettings();
		}

		function subscribeSettings(listener) {
			settingsListeners.add(listener);
			return () => {
				settingsListeners.delete(listener);
			};
		}

		/** Subscribe a component to the settings record (locale changes are separate). */
		function useSettings() {
			const [settings, setSettingsState] = React.useState(getSettings);
			React.useEffect(() => {
				setSettingsState(getSettings());
				return subscribeSettings(() => {
					setSettingsState(getSettings());
				});
			}, []);
			return settings;
		}

		/**
		 * Re-render this component whenever `subscribe` fires.
		 * @param subscribe - installs one subscription and returns its cleanup.
		 */
		function useForceRenderOn(subscribe) {
			const [, forceRender] = React.useReducer((value) => value + 1, 0);
			React.useEffect(() => subscribe(forceRender), []);
		}

		/** Subscribe a component to locale changes and return the live translate fn. */
		function useT() {
			useForceRenderOn((forceRender) => {
				const locale = services.locale;
				if (!locale || typeof locale.subscribe !== "function") return undefined;
				return locale.subscribe(forceRender);
			});
			return services.translate;
		}

		// ---------------------------------------------------------------------------
		// Unsent-draft keep-alive
		//
		// DSH keeps draft ATTACHMENT ids in the per-Session input shell
		// (`InputState.attachmentIds`), not in the persisted draft. Navigating
		// away releases the Session's mainView reference; when the last reference
		// drops, the Session scope is retired, the shell is disposed, and every
		// attachment id is released (`conversation.input: session shell` in
		// dsh-client-ui-conversation's hub). Draft text survives because it is
		// persisted, but the attached File/Image objects cannot be reconstructed.
		//
		// Holding one temporary Session reference while the composer has unsent
		// attachments keeps the scope (and therefore the shell) alive across
		// navigation, so returning shows the same drafts. The hold is released as
		// soon as the attachment list empties (sent or removed), when the Session
		// is removed, or when this plugin unloads.
		// ---------------------------------------------------------------------------
		// A consumer label for the reference; DSH counts it in `retainedBy`, and
		// only `mainView` drives UI decisions (verified across the packaged UI).
		const KEEPALIVE_SOURCE = "largeTextPasteDraft";
		/** sessionId -> { reference, teardown } while a Session is held open by unsent attachments. */
		const keptDraftSessions = new Map();

		/** Resolve the Client sessions service lazily (never hold a replaced service stale). */
		function sessionsService() {
			try {
				const ctx = services.ctx;
				if (!ctx) return undefined;
				if (ctx.sessions !== undefined) return ctx.sessions;
				if (typeof ctx.get === "function") return ctx.get("sessions");
				return undefined;
			} catch {
				return undefined;
			}
		}

		function releaseDraftKeepAlive(sessionId) {
			const entry = keptDraftSessions.get(sessionId);
			if (entry === undefined) return;
			keptDraftSessions.delete(sessionId);
			if (Array.isArray(entry.teardown)) {
				for (const off of entry.teardown) {
					try {
						off();
					} catch {
						// a subscription that already died must not block the release
					}
				}
			}
			try {
				if (entry.reference && typeof entry.reference.release === "function") entry.reference.release();
			} catch {
				// the Session may already be gone; nothing left to hold
			}
		}

		function releaseAllDraftKeepAlive() {
			for (const sessionId of [...keptDraftSessions.keys()]) releaseDraftKeepAlive(sessionId);
		}

		/**
		 * Resolve one Session's input face through the scope chain
		 * (sessions.scope → conversation → input.for). Every step is optional:
		 * older or nonstandard builds omit parts of the chain.
		 * @returns the resolved pieces; callers use only what they need.
		 */
		function inputFacade(sessions, sessionId) {
			try {
				const scope = sessions && typeof sessions.scope === "function" ? sessions.scope(sessionId) : undefined;
				const conversation = scope && typeof scope.get === "function" ? scope.get("conversation") : undefined;
				const input = conversation && conversation.input;
				const facade = input && typeof input.for === "function" ? input.for(scope) : undefined;
				return { conversation, input, facade };
			} catch {
				return { conversation: undefined, input: undefined, facade: undefined };
			}
		}

		/**
		 * Watch a held Session from the module, not from React: a send that finishes
		 * after the user navigated away must still release the hold.
		 */
		function watchKeptDraftSession(sessions, sessionId) {
			const teardown = [];
			let checkAttachments = () => {};
			let checkRemoved = () => {};
			try {
				const { input } = inputFacade(sessions, sessionId);
				const state = input && input.state;
				if (state && typeof state.subscribe === "function" && typeof state.getSnapshot === "function") {
					checkAttachments = () => {
						let snapshot;
						try {
							snapshot = state.getSnapshot();
						} catch {
							return;
						}
						if (snapshot && Array.isArray(snapshot.attachmentIds) && snapshot.attachmentIds.length === 0) {
							releaseDraftKeepAlive(sessionId);
						}
					};
					teardown.push(state.subscribe(checkAttachments));
				}
			} catch {
				// the shell face may differ on another DSH build; the overlay still syncs
			}
			try {
				const binding = typeof sessions.binding === "function" ? sessions.binding(sessionId) : undefined;
				const session = binding && binding.session;
				if (session && typeof session.subscribe === "function" && typeof session.getSnapshot === "function") {
					checkRemoved = () => {
						let snapshot;
						try {
							snapshot = session.getSnapshot();
						} catch {
							return;
						}
						if (snapshot && snapshot.removed === true) releaseDraftKeepAlive(sessionId);
					};
					teardown.push(session.subscribe(checkRemoved));
				}
			} catch {
				// removal cleanup is best effort
			}
			return {
				teardown,
				check: () => {
					checkAttachments();
					checkRemoved();
				},
			};
		}

		function ensureDraftKeepAlive(sessionId) {
			if (typeof sessionId !== "string" || sessionId === "") return;
			if (!getSettings().keepDraftAttachments) return;
			if (keptDraftSessions.has(sessionId)) return;
			const sessions = sessionsService();
			if (!sessions || typeof sessions.retain !== "function") return;
			if (typeof sessions.binding === "function" && sessions.binding(sessionId) === undefined) return;
			let reference;
			try {
				reference = sessions.retain(sessionId, { source: KEEPALIVE_SOURCE });
			} catch {
				return;
			}
			const entry = { reference, teardown: [] };
			keptDraftSessions.set(sessionId, entry);
			try {
				const watcher = watchKeptDraftSession(sessions, sessionId);
				entry.teardown = watcher.teardown;
				watcher.check();
			} catch {
				// watchers are optional; the overlay effect still releases on return
			}
			try {
				if (reference && reference.ready && typeof reference.ready.then === "function") {
					// release() rejects readiness, so a normal release lands here too.
					// Only drop the hold this call created, never a newer one.
					reference.ready.then(undefined, () => {
						if (keptDraftSessions.get(sessionId) === entry) releaseDraftKeepAlive(sessionId);
					});
				}
			} catch {
				// a non-promise ready face is simply ignored
			}
		}

		/** Hold or release one Session according to the live attachment count and preference. */
		function syncDraftKeepAlive(sessionId, count) {
			if (typeof sessionId !== "string" || sessionId === "") return;
			if (count > 0 && getSettings().keepDraftAttachments) ensureDraftKeepAlive(sessionId);
			else releaseDraftKeepAlive(sessionId);
		}

		// ---------------------------------------------------------------------------
		// Paste analysis and attachment naming
		// ---------------------------------------------------------------------------
		function countLines(text) {
			return text.split(/\r\n|\r|\n/).length;
		}

		/** Whether one pasted plain-text block crosses the configured character or line threshold (OR). */
		function isLargeText(text) {
			if (typeof text !== "string" || text.trim() === "") return false;
			if (text.length > getSettings().charThreshold) return true;
			return countLines(text) > LINE_THRESHOLD;
		}

		const nameCounters = new Map();

		/** Next display name in this session; attachments are stored by digest, so reuse is harmless. */
		function nextAttachmentName(sessionId) {
			const next = (nameCounters.get(sessionId) ?? 0) + 1;
			nameCounters.set(sessionId, next);
			return "pasted-context-" + String(next) + ".txt";
		}

		// ---------------------------------------------------------------------------
		// Sent-attachment preview
		// ---------------------------------------------------------------------------
		/** Host route that serves one stored pasted-text attachment (see index.js). */
		const PREVIEW_ROUTE = "/dsh-large-text-paste/attachment";
		/** Same-origin request header the Host route requires. */
		const PREVIEW_HEADERS = { "x-dsh-large-text-paste": "1" };

		/** Current preview, or null when closed. */
		let previewState = null;
		const previewListeners = new Set();

		function getPreviewState() {
			return previewState;
		}

		function setPreviewState(next) {
			previewState = next;
			notifyAll(previewListeners);
		}

		function subscribePreview(listener) {
			previewListeners.add(listener);
			return () => {
				previewListeners.delete(listener);
			};
		}

		function closePreview() {
			if (previewState !== null) setPreviewState(null);
		}

		/** Human-readable byte count for the preview header. */
		function formatBytes(bytes) {
			if (!Number.isFinite(bytes) || bytes < 0) return "";
			if (bytes < 1024) return String(bytes) + " B";
			if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + " KB";
			return (bytes / (1024 * 1024)).toFixed(1) + " MB";
		}

		/**
		 * Whether this preview still owns the store slot for the same reference.
		 * The name participates too: two different `pasted-context-N.txt` names can
		 * share one content digest, and the header must follow the card clicked.
		 */
		function previewIsCurrent(id, name) {
			return previewState !== null && previewState.id === id && previewState.name === name;
		}

		/**
		 * Read one stored pasted-text attachment back through the Host route.
		 * @param ref - durable file reference from the sent message.
		 */
		async function openPreview(ref) {
			if (ref === undefined || ref === null) return;
			if (previewIsCurrent(ref.attachmentId, ref.name) && previewState.status !== "unavailable") return;
			setPreviewState({ id: ref.attachmentId, name: ref.name, bytes: ref.bytes, status: "loading" });
			let text;
			try {
				const query = new URLSearchParams({
					id: ref.attachmentId,
					bytes: String(ref.bytes),
					name: ref.name,
				});
				const response = await fetch(PREVIEW_ROUTE + "?" + query.toString(), {
					headers: PREVIEW_HEADERS,
					cache: "no-store",
				});
				if (!previewIsCurrent(ref.attachmentId, ref.name)) return;
				if (!response.ok) {
					setPreviewState({ ...previewState, status: "unavailable" });
					return;
				}
				text = await response.text();
			} catch {
				if (previewIsCurrent(ref.attachmentId, ref.name)) setPreviewState({ ...previewState, status: "unavailable" });
				return;
			}
			if (!previewIsCurrent(ref.attachmentId, ref.name)) return;
			setPreviewState({ ...previewState, status: "ready", text });
		}

		// ---------------------------------------------------------------------------
		// Styles (theme tokens only; copied rhythm from the composer chrome)
		// ---------------------------------------------------------------------------
		const STYLES = [
			`.${STYLE_SCOPE}-bar{`,
			"position:absolute;left:12px;bottom:calc(100% + 8px);z-index:2;",
			"display:flex;flex-direction:column;gap:8px;",
			"max-width:min(420px,calc(100% - 24px));padding:10px 12px;",
			"border:1px solid var(--dsw-alias-border-l2);border-radius:var(--dsw-radius-md);",
			"background:var(--dsw-alias-bg-layer-1);box-shadow:var(--dsw-elevation-panel);",
			"color:var(--dsw-alias-label-primary);font:inherit;font-size:12px;line-height:18px;",
			"pointer-events:auto;",
			"}",
			`.${STYLE_SCOPE}-summary{color:var(--dsw-alias-label-secondary);}`,
			`.${STYLE_SCOPE}-options{display:flex;flex-wrap:wrap;gap:8px;}`,
			`.${STYLE_SCOPE}-option{`,
			"display:inline-flex;align-items:center;justify-content:center;",
			"min-height:28px;padding:0 12px;",
			"border:1px solid var(--dsw-alias-border-l2);border-radius:var(--dsw-radius-sm);",
			"background:transparent;color:var(--dsw-alias-label-primary);",
			"font:inherit;font-size:12px;line-height:20px;cursor:pointer;",
			"}",
			`.${STYLE_SCOPE}-option[data-active='true']{`,
			"background:var(--dsw-alias-interactive-bg-hover);border-color:var(--dsw-alias-border-l3);font-weight:600;",
			"}",
			"@media (hover:hover){",
			`.${STYLE_SCOPE}-option:hover{background:var(--dsw-alias-interactive-bg-hover);}`,
			"}",
			`.${STYLE_SCOPE}-option:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:1px;}`,
			`.${STYLE_SCOPE}-row{`,
			"display:flex;align-items:center;gap:8px;padding:16px 0;",
			"border-bottom:0.5px solid var(--dsw-alias-border-l2);",
			"}",
			`.${STYLE_SCOPE}-rowText{flex:1;min-width:0;display:flex;flex-direction:column;gap:4px;padding-right:32px;}`,
			`.${STYLE_SCOPE}-title{font-size:14px;font-weight:400;line-height:22px;color:var(--dsw-alias-label-primary);}`,
			`.${STYLE_SCOPE}-desc{font-size:12px;font-weight:400;line-height:18px;color:var(--dsw-alias-label-tertiary);}`,
			`.${STYLE_SCOPE}-select{`,
			"display:inline-flex;align-items:center;gap:12px;flex:none;height:36px;padding:0 14px;",
			"border:none;border-radius:var(--dsw-radius-md);background:var(--dsw-alias-bg-module-platform);",
			"font:inherit;font-size:14px;line-height:22px;color:var(--dsw-alias-label-primary);cursor:pointer;",
			"}",
			"@media (hover:hover){",
			`.${STYLE_SCOPE}-select:hover:not(:disabled){background:var(--dsw-alias-interactive-bg-hover);}`,
			"}",
			`.${STYLE_SCOPE}-select:disabled{opacity:.55;cursor:not-allowed;}`,
			`.${STYLE_SCOPE}-selectChevron{flex:none;display:block;}`,
			`.${STYLE_SCOPE}-selectMenu{`,
			"position:fixed;z-index:1100;box-sizing:border-box;display:flex;flex-direction:column;gap:0;",
			"width:max-content;min-width:min(144px,calc(100vw - 24px));max-width:min(360px,calc(100vw - 24px));",
			"max-height:calc(100vh - 24px);overflow-y:auto;padding:4px;border:0;border-radius:var(--dsw-radius-lg);",
			"background:var(--dsw-menu-surface-fill);-webkit-backdrop-filter:var(--dsw-menu-backdrop-filter);",
			"backdrop-filter:var(--dsw-menu-backdrop-filter);box-shadow:var(--dsw-elevation-prominent);",
			"--dsw-elevation-stroke-color:var(--dsw-alias-border-l1);",
			"font-size:13px;line-height:20px;animation:dsh-large-text-paste-select-in 40ms ease-out;",
			"}",
			`.${STYLE_SCOPE}-selectItem{`,
			"display:flex;align-items:center;gap:6px;width:100%;min-height:34px;padding:6px 8px;",
			"border:none;border-radius:var(--dsw-radius-md);background:transparent;cursor:pointer;",
			"font:inherit;font-size:13px;line-height:20px;color:var(--dsw-alias-label-primary);text-align:left;",
			"}",
			"@media (hover:hover){",
			`.${STYLE_SCOPE}-selectItem:hover:not(:disabled){background:var(--dsw-alias-interactive-bg-hover);}`,
			"}",
			`.${STYLE_SCOPE}-selectItem:focus-visible{background:var(--dsw-alias-interactive-bg-hover);outline:none;}`,
			`.${STYLE_SCOPE}-selectItem:disabled{opacity:.4;cursor:not-allowed;}`,
			`.${STYLE_SCOPE}-selectItemLabel{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}`,
			`.${STYLE_SCOPE}-selectItemCheck{flex:none;width:14px;height:14px;color:var(--dsw-alias-label-primary);}`,
			"@keyframes dsh-large-text-paste-select-in{from{opacity:0;}}",
			"@media (prefers-reduced-motion: reduce){",
			`.${STYLE_SCOPE}-selectMenu{animation:none;}`,
			"}",
			`.${STYLE_SCOPE}-rowControls{flex:none;display:flex;align-items:center;gap:8px;}`,
			// Same geometry, tokens, and rhythm as the host Switch primitive.
			`.${STYLE_SCOPE}-switch{`,
			"box-sizing:border-box;position:relative;flex:none;width:36px;height:20px;padding:2px;",
			"border:0;border-radius:999px;background:var(--dsw-alias-border-l3);cursor:pointer;",
			"transition:background-color .12s ease;",
			"}",
			`.${STYLE_SCOPE}-switch[aria-checked='true']{background:var(--dsw-alias-brand-primary);}`,
			`.${STYLE_SCOPE}-switch:focus-visible{`,
			"outline:var(--dsw-focus-ring-width) solid var(--dsw-focus-ring-color,var(--dsw-alias-state-business-primary));",
			"outline-offset:2px;",
			"}",
			`.${STYLE_SCOPE}-switchKnob{`,
			"display:block;width:16px;height:16px;border-radius:50%;",
			"background:var(--dsw-alias-switch-thumb);",
			"transition:transform .12s ease,background-color .12s ease;",
			"}",
			`.${STYLE_SCOPE}-switch[aria-checked='true'] .${STYLE_SCOPE}-switchKnob{`,
			"background:var(--dsw-alias-label-primary-foreground);transform:translateX(16px);",
			"}",
			`.${STYLE_SCOPE}-info{`,
			"display:inline-flex;align-items:center;justify-content:center;gap:4px;",
			"box-sizing:border-box;flex:none;width:20px;height:20px;padding:0;border:none;",
			"border-radius:var(--dsw-radius-sm);background:transparent;",
			"color:var(--dsw-alias-label-caption);font-size:12px;line-height:18px;cursor:pointer;",
			"}",
			"@media (hover:hover){",
			`.${STYLE_SCOPE}-info:hover:not(:disabled){background:var(--dsw-alias-interactive-bg-hover);}`,
			"}",
			`.${STYLE_SCOPE}-info:active:not(:disabled){background:var(--dsw-alias-interactive-bg-active);}`,
			`.${STYLE_SCOPE}-info:disabled{cursor:not-allowed;opacity:.4;}`,
			`.${STYLE_SCOPE}-infoTip{`,
			"display:inline-flex;align-items:safe center;gap:8px;position:fixed;z-index:1100;",
			"width:max-content;box-sizing:border-box;max-width:min(50vw,calc(100vw - 24px));",
			"max-height:calc(100vh - 24px);overflow:auto;padding:3px 7px;",
			"border-radius:var(--dsw-radius-sm);background:var(--dsw-alias-tooltip-bg);",
			"color:var(--dsw-alias-tooltip-label);font-size:13px;line-height:20px;",
			"white-space:pre-line;overflow-wrap:break-word;pointer-events:none;",
			"animation:dsh-large-text-paste-tooltip-in 150ms var(--ds-ease-in-out);",
			"}",
			`.${STYLE_SCOPE}-infoTip[data-pinned]{pointer-events:auto;}`,
			`.${STYLE_SCOPE}-infoTipLabel{min-width:0;}`,
			`.${STYLE_SCOPE}-infoTip[data-side='right'],.${STYLE_SCOPE}-infoTip[data-side='left']{transform:translateY(-50%);}`,
			`.${STYLE_SCOPE}-infoTip[data-side='bottom']{transform:translateX(-50%);}`,
			`.${STYLE_SCOPE}-infoTip[data-side='top']{transform:translate(-50%,-100%);}`,
			"@keyframes dsh-large-text-paste-tooltip-in{from{opacity:0;}}",
			"@media (prefers-reduced-motion: reduce){",
			`.${STYLE_SCOPE}-infoTip{animation:none;}`,
			"}",
			`.${STYLE_SCOPE}-previewBackdrop{`,
			"position:fixed;inset:0;z-index:9000;display:flex;align-items:center;justify-content:center;",
			"padding:24px;background:rgb(0 0 0 / 42%);",
			"}",
			`.${STYLE_SCOPE}-previewPanel{`,
			"box-sizing:border-box;display:flex;flex-direction:column;gap:10px;",
			"width:min(720px,calc(100vw - 48px));max-height:min(76vh,680px);padding:16px 18px;",
			"border:1px solid var(--dsw-alias-border-l2);border-radius:var(--dsw-radius-lg);",
			"background:var(--dsw-alias-bg-layer-1);box-shadow:var(--dsw-elevation-panel);",
			"color:var(--dsw-alias-label-primary);",
			"}",
			`.${STYLE_SCOPE}-previewHead{display:flex;align-items:flex-start;gap:12px;}`,
			`.${STYLE_SCOPE}-previewTitle{`,
			"flex:1;min-width:0;font-size:14px;font-weight:600;line-height:22px;",
			"overflow-wrap:anywhere;",
			"}",
			`.${STYLE_SCOPE}-previewClose{`,
			"flex:none;display:inline-flex;align-items:center;justify-content:center;",
			"width:28px;height:28px;padding:0;border:0;border-radius:var(--dsw-radius-sm);",
			"background:transparent;color:var(--dsw-alias-label-secondary);font-size:18px;line-height:1;cursor:pointer;",
			"}",
			"@media (hover:hover){",
			`.${STYLE_SCOPE}-previewClose:hover{background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-primary);}`,
			"}",
			`.${STYLE_SCOPE}-previewClose:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:1px;}`,
			`.${STYLE_SCOPE}-previewMeta{color:var(--dsw-alias-label-tertiary);font-size:12px;line-height:18px;}`,
			`.${STYLE_SCOPE}-previewBody{`,
			"margin:0;flex:1;min-height:80px;overflow:auto;padding:10px 12px;",
			"border:1px solid var(--dsw-alias-border-l2);border-radius:var(--dsw-radius-md);",
			"background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary);",
			"font-family:var(--dsw-font-family-code,ui-monospace,SFMono-Regular,Menlo,Consolas,monospace);",
			"font-size:12px;line-height:18px;white-space:pre-wrap;word-break:break-word;",
			"}",
			`.${STYLE_SCOPE}-previewEmpty{min-height:80px;display:flex;align-items:center;color:var(--dsw-alias-label-secondary);font-size:13px;line-height:20px;}`,
			`.${STYLE_SCOPE}-previewFoot{display:flex;justify-content:flex-end;gap:8px;}`,
		].join("");

		// ---------------------------------------------------------------------------
		// Shared helpers
		// ---------------------------------------------------------------------------
		let warnedUnsupported = false;

		function warnDraftPathUnavailable() {
			if (warnedUnsupported) return;
			warnedUnsupported = true;
			console.warn("[dsh-large-text-paste] the draft-attachment path is unavailable in this DSH build; large pastes stay inline.");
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

		/** Surface one failure in the composer's own notice row when the session facade is reachable. */
		function notifyError(text, sessionId) {
			try {
				const ctx = services.ctx;
				if (ctx && sessionId !== undefined) {
					const { facade } = inputFacade(ctx.sessions, sessionId);
					if (facade && typeof facade.notify === "function") {
						facade.notify("error", text);
						return;
					}
				}
			} catch {
				// fall through to the console
			}
			console.warn("[dsh-large-text-paste] " + text);
		}

		// ---------------------------------------------------------------------------
		// Pending-paste rescue
		//
		// The plugin intercepts a large paste before the editor sees it. That means
		// any path that drops the pending entry loses the text as far as the user is
		// concerned. Two guards keep it recoverable:
		//   1. an unmounted composer hands its pending block to a module-level
		//      buffer, which the same conversation's next composer picks back up;
		//   2. a failed public insertion arms a one-shot bypass, so the reader's
		//      next Ctrl/Cmd+V reaches the editor natively instead of being
		//      intercepted again (the clipboard still holds the original text).
		// ---------------------------------------------------------------------------
		const RESCUED_TTL_MS = 10 * 60 * 1000;
		const MAX_RESCUED_PASTES = 8;
		const BYPASS_TTL_MS = 60 * 1000;
		const rescuedPastes = new Map(); // sessionId -> { entry, at }
		let nativePasteBypass = null; // { sessionId, at } | null

		function pruneRescued(now) {
			for (const [sessionId, record] of rescuedPastes) {
				if (now - record.at > RESCUED_TTL_MS) rescuedPastes.delete(sessionId);
			}
		}

		function stashPending(sessionId, entry) {
			if (typeof sessionId !== "string" || sessionId === "" || entry === null) return;
			const now = Date.now();
			pruneRescued(now);
			if (!rescuedPastes.has(sessionId) && rescuedPastes.size >= MAX_RESCUED_PASTES) {
				let oldestKey = null;
				let oldestAt = Infinity;
				for (const [key, record] of rescuedPastes) {
					if (record.at < oldestAt) {
						oldestAt = record.at;
						oldestKey = key;
					}
				}
				if (oldestKey !== null) rescuedPastes.delete(oldestKey);
			}
			rescuedPastes.set(sessionId, { entry, at: now });
		}

		function takeRescuedPending(sessionId) {
			if (typeof sessionId !== "string" || sessionId === "") return null;
			const record = rescuedPastes.get(sessionId);
			if (record === undefined) return null;
			rescuedPastes.delete(sessionId);
			if (Date.now() - record.at > RESCUED_TTL_MS) return null;
			return record.entry;
		}

		function armNativePasteBypass(sessionId) {
			if (typeof sessionId !== "string" || sessionId === "") return;
			nativePasteBypass = { sessionId, at: Date.now() };
		}

		function consumeNativePasteBypass(sessionId) {
			const bypass = nativePasteBypass;
			if (bypass === null) return false;
			nativePasteBypass = null;
			return bypass.sessionId === sessionId && Date.now() - bypass.at <= BYPASS_TTL_MS;
		}

		// ---------------------------------------------------------------------------
		// Composer overlay: paste interception plus the ask choice bar
		// ---------------------------------------------------------------------------
		function LargeTextPasteOverlay(props) {
			const anchorRef = React.useRef(null);
			const barRef = React.useRef(null);
			const [pending, setPending] = React.useState(null);
			const pendingRef = React.useRef(null);
			const [active, setActive] = React.useState("attach");
			const activeRef = React.useRef("attach");
			const settings = useSettings();
			const behavior = settings.behavior;
			const keepDraftAttachments = settings.keepDraftAttachments;
			const t = useT();

			const useInputHook = props.useInput;
			const phase = useInputHook ? useInputHook((state) => state.phase) : "plain";
			// The draft's runtime attachment ids: while this Session owns any, the
			// keep-alive below must survive navigation.
			const attachmentIds = useInputHook ? useInputHook((state) => state.attachmentIds) : undefined;
			// Sent-message clicks resolve their attachment reference from the live
			// Chat projection.
			const useConversationHook = props.useConversation;
			const chat = useConversationHook ? useConversationHook((snapshot) => snapshot.views.get("chat")) : undefined;

			// One latest-value cell keeps the long-lived native listeners free of
			// stale React closures. Only the fields those listeners read live here.
			const latest = React.useRef(null);
			latest.current = {
				inputActions: props.inputActions,
				sessionId: props.sessionId,
				chat,
				behavior,
				phase,
			};

			// Hold the Session open while its composer owns unsent attachments.
			// `keepDraftAttachments` is a dependency so flipping the preference
			// releases the current hold immediately.
			React.useEffect(() => {
				if (!Array.isArray(attachmentIds)) return;
				syncDraftKeepAlive(props.sessionId, attachmentIds.length);
			}, [props.sessionId, attachmentIds, keepDraftAttachments]);

			const showPending = (entry) => {
				pendingRef.current = entry;
				setPending(entry);
			};

			const hidePending = (entry) => {
				if (pendingRef.current === entry) {
					pendingRef.current = null;
					setPending(null);
				}
			};

			const setActiveOption = (value) => {
				activeRef.current = value;
				setActive(value);
			};

			const toggleActive = () => {
				setActiveOption(activeRef.current === "attach" ? "inline" : "attach");
			};

			/** Insert one pasted block through the public input actions, retrying at a fresh caret. */
			const insertInline = (entry) => {
				const actions = latest.current.inputActions;
				if (!actions || typeof actions.insertText !== "function") {
					notifyError(t("notice.insertFailed"), entry.sessionId);
					return;
				}
				let inserted = false;
				try {
					inserted = actions.insertText(entry.text, entry.span) === true;
				} catch {
					inserted = false;
				}
				if (!inserted) {
					try {
						const fresh = actions.captureInsertion();
						inserted = actions.insertText(entry.text, fresh) === true;
					} catch {
						inserted = false;
					}
				}
				if (!inserted) {
					// The clipboard still holds the text. Let the next paste reach the
					// editor natively so a failed insertion cannot strand it here.
					armNativePasteBypass(entry.sessionId);
					notifyError(t("notice.insertFailed"), entry.sessionId);
				}
			};

			/** Register the pasted block as a draft file attachment; fall back to inline text. */
			const attachText = (entry) => {
				const sessionId = entry.sessionId;
				const conversation = conversationService();
				if (sessionId === undefined || !conversation || typeof conversation.createDrafts !== "function") {
					warnDraftPathUnavailable();
					insertInline(entry);
					return;
				}
				let file;
				try {
					file = new File([entry.text], nextAttachmentName(sessionId), { type: "text/plain" });
				} catch {
					insertInline(entry);
					return;
				}
				let drafts;
				try {
					// The trailing flag gates image drafts only; a text file always uploads.
					drafts = conversation.createDrafts(sessionId, [file], true);
				} catch {
					warnDraftPathUnavailable();
					insertInline(entry);
					return;
				}
				// The public addAttachments() treats an empty list as success, so a
				// malformed createDrafts result must not be read as "attached": an
				// accepted-but-empty outcome would drop the pasted text silently.
				const ids = Array.isArray(drafts)
					? drafts.map((draft) => (draft !== null && typeof draft === "object" ? draft.id : undefined))
					: [];
				const usableIds = ids.length > 0 && ids.every((id) => typeof id === "string");
				let accepted = false;
				if (usableIds) {
					try {
						const actions = latest.current.inputActions;
						accepted = actions !== undefined && actions.addAttachments(ids) === true;
					} catch {
						accepted = false;
					}
				}
				if (accepted) {
					// Hold the Session right away: a click on another conversation
					// can follow this paste before the next React render runs.
					ensureDraftKeepAlive(sessionId);
					return;
				}
				try {
					if (typeof conversation.releaseDraftAttachments === "function") {
						conversation.releaseDraftAttachments(drafts);
					}
				} catch {
					// a failed release only leaks browser-owned state; the text still goes inline
				}
				notifyError(t("notice.attachUnavailable"), sessionId);
				insertInline(entry);
			};

			const settleInline = (entry) => {
				if (entry === null) return;
				hidePending(entry);
				insertInline(entry);
			};

			const settleAttach = (entry) => {
				if (entry === null) return;
				hidePending(entry);
				attachText(entry);
			};

			const resolveChoice = (entry) => {
				if (activeRef.current === "attach") settleAttach(entry);
				else settleInline(entry);
			};

			// The paste listener: one per mounted composer card, installed for the
			// component's lifetime.
			React.useEffect(() => {
				// A composer that owns a pending block may have been unmounted by a
				// conversation switch; take back what its cleanup stashed.
				const restored = takeRescuedPending(latest.current.sessionId);
				if (restored !== null) showPending({ ...restored, restored: true });
				const anchor = anchorRef.current;
				if (anchor === null) return undefined;
				const card = anchor.closest(CARD_SELECTOR);
				if (card === null) return undefined;
				const onPaste = (event) => {
					// A previous offer always resolves first, so two pastes never share one bar.
					if (pendingRef.current !== null) settleInline(pendingRef.current);
					const editor = card.querySelector(INPUT_SELECTOR);
					if (editor === null || event.defaultPrevented) return;
					const path = typeof event.composedPath === "function" ? event.composedPath() : [];
					if (path.length > 0) {
						if (!path.includes(editor)) return;
					} else if (!(event.target instanceof Node) || !editor.contains(event.target)) {
						return;
					}
					const data = event.clipboardData;
					if (data === null || data === undefined) return;
					// File and image pastes keep the composer's own intake path.
					let hasFile = false;
					try {
						hasFile = Array.from(data.items ?? []).some((item) => item.kind === "file");
					} catch {
						hasFile = false;
					}
					if (hasFile) return;
					let text = "";
					try {
						text = data.getData("text/plain") || "";
					} catch {
						return;
					}
					if (!isLargeText(text)) return;
					const current = latest.current;
					// After a failed insertion, the retry must reach the editor untouched.
					if (consumeNativePasteBypass(current.sessionId)) return;
					if (current.behavior === "inline") return;
					// The attachment path refuses while the input machine is busy, so leave
					// those pastes to the composer instead of swallowing the text.
					if (current.phase !== "plain") return;
					if (!current.inputActions || typeof current.inputActions.captureInsertion !== "function") return;
					let span;
					try {
						span = current.inputActions.captureInsertion();
					} catch {
						return;
					}
					if (!span || typeof span.start !== "number") return;
					event.preventDefault();
					event.stopPropagation();
					const entry = {
						text,
						span,
						chars: text.length,
						lines: countLines(text),
						sessionId: current.sessionId,
					};
					if (current.behavior === "attach") {
						attachText(entry);
						return;
					}
					setActiveOption("attach");
					showPending(entry);
				};
				card.addEventListener("paste", onPaste, true);
				// A click on one of this feature's sent file cards opens its preview.
				// The host card is a plain span, so the click is matched through the
				// Chat node identity the row already carries; no host markup changes.
				const onDocumentClick = (event) => {
					if (event.defaultPrevented || event.button !== 0) return;
					const target = event.target;
					if (!(target instanceof Element)) return;
					if (target.closest("[data-large-text-paste-bar], [data-large-text-paste-preview]") !== null) return;
					const row = target.closest("[data-chat-node-key]");
					if (row === null) return;
					const flowKind = row.getAttribute("data-chat-flow-kind");
					if (flowKind !== "user" && flowKind !== "steering") return;
					const attachments = row.querySelector("[data-message-attachments]");
					if (attachments === null || !attachments.contains(target)) return;
					const cardElement = target.closest("[data-message-attachments] > span");
					if (cardElement === null) return;
					const name = /pasted-context-\d+\.txt/.exec(cardElement.textContent || "");
					if (name === null) return;
					const selection = window.getSelection();
					if (selection !== null && !selection.isCollapsed) return;
					const key = row.getAttribute("data-chat-node-key");
					const chatSnapshot = latest.current.chat;
					const node = key === null || chatSnapshot === undefined ? undefined : chatSnapshot.nodes.get(key);
					if (node === undefined || (node.kind !== "user" && node.kind !== "steering")) return;
					const content = node.data && Array.isArray(node.data.content) ? node.data.content : [];
					const block = content.find((candidate) => candidate !== null
						&& typeof candidate === "object"
						&& candidate.type === "file"
						&& candidate.attachment !== undefined
						&& candidate.attachment.name === name[0]);
					if (block === undefined) return;
					const ref = block.attachment;
					if (typeof ref.attachmentId !== "string" || typeof ref.bytes !== "number") return;
					void openPreview({ attachmentId: ref.attachmentId, name: ref.name, bytes: ref.bytes });
				};
				document.addEventListener("click", onDocumentClick, true);
				return () => {
					card.removeEventListener("paste", onPaste, true);
					document.removeEventListener("click", onDocumentClick, true);
					// Navigation can unmount this composer while the choice bar is
					// still open. Hand the block to the same conversation's next
					// composer instead of dropping the swallowed text.
					const entry = pendingRef.current;
					if (entry !== null) {
						stashPending(latest.current.sessionId, entry);
						pendingRef.current = null;
					}
				};
				// The handlers above read the latest cell, so the card binding is stable.
				// eslint-disable-next-line react-hooks/exhaustive-deps
			}, []);

			// While an offer is open, its keyboard and pointer gestures are captured
			// ahead of the editor so Enter/Escape/Tab really belong to the bar.
			React.useEffect(() => {
				if (pending === null) return undefined;
				const onKeyDown = (event) => {
					// Another capture listener may already have acted (e.g. the preview
					// dialog closing); never resolve the offer on the same keystroke.
					if (event.defaultPrevented) return;
					const entry = pendingRef.current;
					if (entry === null) return;
					// Input-method composition — including voice input that drives the
					// IME — owns its keystrokes. Never read them as an editing gesture:
					// that is what made Alt-based voice input insert the pending block.
					if (event.isComposing || event.keyCode === 229 || event.key === "Process") return;
					const key = event.key;
					// Only explicit bar gestures act on the offer. Ordinary typing,
					// shortcuts, and IME/voice text go to the editor untouched and the
					// bar stays open, so the reader can still choose afterwards.
					if (key === "Enter") {
						if (event.shiftKey) {
							settleInline(entry);
							return;
						}
						event.preventDefault();
						event.stopPropagation();
						resolveChoice(entry);
						return;
					}
					if (key === "Escape") {
						event.preventDefault();
						event.stopPropagation();
						settleInline(entry);
						return;
					}
					if (key === "Tab" || key === "ArrowLeft" || key === "ArrowRight") {
						event.preventDefault();
						event.stopPropagation();
						toggleActive();
						return;
					}
				};
				const onPointerDown = (event) => {
					const entry = pendingRef.current;
					if (entry === null) return;
					const bar = barRef.current;
					const path = typeof event.composedPath === "function" ? event.composedPath() : [];
					if (bar !== null && (path.includes(bar) || bar.contains(event.target))) return;
					// A click on navigation chrome switches the Session or leaves the
					// composer. Do not settle inline here: let the composer unmount so
					// its cleanup stashes the pending block, and the restored bar greets
					// the reader when they come back. Match against the composed path
					// so portalled menus and nested rows still resolve to their anchor;
					// the target check covers a runtime without composedPath().
					const clickedNav = path.length > 0
						? path.some((node) => node instanceof Element && node.closest(NAV_SELECTOR) !== null)
						: event.target instanceof Element && event.target.closest(NAV_SELECTOR) !== null;
					if (clickedNav) return;
					// A click elsewhere is a cancel, not "paste inline". Dropping the
					// offer changes nothing in the composer; the clipboard still holds
					// the original text, so the reader can paste it deliberately later.
					hidePending(entry);
				};
				document.addEventListener("keydown", onKeyDown, true);
				document.addEventListener("pointerdown", onPointerDown, true);
				return () => {
					document.removeEventListener("keydown", onKeyDown, true);
					document.removeEventListener("pointerdown", onPointerDown, true);
				};
				// eslint-disable-next-line react-hooks/exhaustive-deps
			}, [pending]);

			// A submission that locks the composer cannot take the text anymore.
			React.useEffect(() => {
				if (pending === null) return;
				if (phase === "plain") return;
				const entry = pendingRef.current;
				hidePending(entry);
				if (entry !== null) armNativePasteBypass(entry.sessionId);
				notifyError(t("notice.insertFailed"), entry === null ? undefined : entry.sessionId);
				// eslint-disable-next-line react-hooks/exhaustive-deps
			}, [phase, pending]);

			const choiceButton = (value, labelKey, hintKey) => h(
				"button",
				{
					type: "button",
					className: `${STYLE_SCOPE}-option`,
					"data-active": active === value ? "true" : "false",
					title: t(hintKey),
					onPointerDown: (event) => {
						event.preventDefault();
					},
					onClick: () => {
						setActiveOption(value);
						resolveChoice(pendingRef.current);
					}
				},
				t(labelKey)
			);

			return h(
				React.Fragment,
				null,
				h("div", { ref: anchorRef, hidden: true, "data-large-text-paste-anchor": "" }),
				pending !== null && h(
					"div",
					{
						ref: barRef,
						className: `${STYLE_SCOPE}-bar`,
						role: "group",
						"aria-label": t("choice.ariaLabel"),
						"data-large-text-paste-bar": ""
					},
					h("div", { className: `${STYLE_SCOPE}-summary` }, t("choice.summary", { chars: pending.chars, lines: pending.lines })),
					pending.restored === true && h("div", { className: `${STYLE_SCOPE}-summary` }, t("choice.restored")),
					h(
						"div",
						{ className: `${STYLE_SCOPE}-options` },
						choiceButton("attach", "choice.attach", "choice.attachHint"),
						choiceButton("inline", "choice.inline", "choice.inlineHint")
					)
				)
			);
		}

		// ---------------------------------------------------------------------------
		// Sent-attachment preview dialog
		// ---------------------------------------------------------------------------
		function PastedTextPreview() {
			const t = useT();
			useForceRenderOn(subscribePreview);
			const state = getPreviewState();
			const closeRef = React.useRef(null);
			const restoreRef = React.useRef(null);
			const open = state !== null;

			// Escape closes from anywhere; focus starts on Close and returns to the
			// card that opened the preview.
			React.useEffect(() => {
				if (!open) return undefined;
				restoreRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
				const onKeyDown = (event) => {
					if (event.key !== "Escape") return;
					event.preventDefault();
					event.stopPropagation();
					closePreview();
				};
				document.addEventListener("keydown", onKeyDown, true);
				const timer = setTimeout(() => {
					try {
						if (closeRef.current !== null) closeRef.current.focus({ preventScroll: true });
					} catch {
						// focus is best effort
					}
				}, 0);
				return () => {
					clearTimeout(timer);
					document.removeEventListener("keydown", onKeyDown, true);
					const restore = restoreRef.current;
					restoreRef.current = null;
					if (restore !== null && typeof restore.focus === "function") {
						try {
							restore.focus({ preventScroll: true });
						} catch {
							// the card may be gone
						}
					}
				};
			}, [open]);

			if (state === null) return null;
			return h(
				"div",
				{
					className: `${STYLE_SCOPE}-previewBackdrop`,
					"data-large-text-paste-preview": "",
					onPointerDown: () => {
						closePreview();
					}
				},
				h(
					"div",
					{
						className: `${STYLE_SCOPE}-previewPanel`,
						role: "dialog",
						"aria-modal": "true",
						"aria-label": t("preview.ariaLabel"),
						onPointerDown: (event) => {
							event.stopPropagation();
						}
					},
					h(
						"div",
						{ className: `${STYLE_SCOPE}-previewHead` },
						h("div", { className: `${STYLE_SCOPE}-previewTitle` }, state.name),
						h(
							"button",
							{
								ref: closeRef,
								type: "button",
								className: `${STYLE_SCOPE}-previewClose`,
								"aria-label": t("preview.close"),
								title: t("preview.close"),
								onClick: closePreview
							},
							"×"
						)
					),
					h(
						"div",
						{ className: `${STYLE_SCOPE}-previewMeta` },
						t("preview.meta", { name: state.name, size: formatBytes(state.bytes) })
					),
					state.status === "ready"
						? h("pre", { className: `${STYLE_SCOPE}-previewBody` }, state.text)
						: h(
							"div",
							{ className: `${STYLE_SCOPE}-previewEmpty` },
							t(state.status === "loading" ? "preview.loading" : "preview.unavailable")
						),
					h(
						"div",
						{ className: `${STYLE_SCOPE}-previewFoot` },
						h(
							"button",
							{ type: "button", className: `${STYLE_SCOPE}-option`, onClick: closePreview },
							t("preview.close")
						)
					)
				)
			);
		}

		// ---------------------------------------------------------------------------
		// General-settings preference rows
		// ---------------------------------------------------------------------------
		/**
		 * Shared row chrome: title and description on the left, one control on the
		 * right. A plain render helper (not a component) keeps the element tree flat.
		 */
		function settingsRow(title, description, control) {
			return h(
				"div",
				{ className: `${STYLE_SCOPE}-row` },
				h(
					"div",
					{ className: `${STYLE_SCOPE}-rowText` },
					h("div", { className: `${STYLE_SCOPE}-title` }, title),
					h("div", { className: `${STYLE_SCOPE}-desc` }, description)
				),
				control
			);
		}

		// Matches the shipped preference-row dropdown (dsh-client-ui-chat's
		// PreferenceRow): a 36px selector pill with a chevron and a portalled
		// Menu (4px padded translucent card, 34px check-marked rows). The host
		// Menu primitive cannot be imported, so its markup, tokens, and keyboard
		// model are copied here.
		function createMenuSelect(classes) {
			function ChevronDown() {
				return h(
					"svg",
					{
						width: 14,
						height: 14,
						viewBox: "1 1 14 14",
						fill: "none",
						strokeWidth: 1,
						"aria-hidden": "true",
						className: classes.chevron
					},
					h("path", {
						d: "M4 6L7.29289 9.29289C7.68342 9.68342 8.31658 9.68342 8.70711 9.29289L12 6",
						stroke: "currentColor",
						vectorEffect: "non-scaling-stroke"
					})
				);
			}
			function Check() {
				return h(
					"svg",
					{
						width: 14,
						height: 14,
						viewBox: "0 0 16 16",
						fill: "none",
						strokeWidth: 1,
						"aria-hidden": "true",
						className: classes.check
					},
					h("path", {
						d: "M2.25 8.5L5.49732 11.7473C5.90519 12.1552 6.57263 12.1344 6.95426 11.7018L13.75 4",
						stroke: "currentColor",
						vectorEffect: "non-scaling-stroke"
					})
				);
			}
			return function MenuSelect({ value, options, onChange, ariaLabel, disabled, className }) {
				const [open, setOpen] = React.useState(false);
				const buttonRef = React.useRef(null);
				const menuRef = React.useRef(null);
				const menuId = React.useId();
				const selected = value === undefined || value === null ? "" : String(value);
				const current = options.find((option) => String(option.value) === selected);

				const close = (returnFocus) => {
					setOpen(false);
					if (returnFocus && buttonRef.current !== null) buttonRef.current.focus({ preventScroll: true });
				};
				const pick = (next) => {
					// PreferenceRow restores selector focus before publishing the value.
					if (buttonRef.current !== null) buttonRef.current.focus({ preventScroll: true });
					setOpen(false);
					if (String(next) !== selected) onChange(next);
				};
				const place = () => {
					const button = buttonRef.current;
					const menu = menuRef.current;
					if (button === null || menu === null || typeof window === "undefined") return;
					const anchor = button.getBoundingClientRect();
					const rect = menu.getBoundingClientRect();
					const margin = 12;
					const gap = 4;
					const width = Math.min(rect.width, window.innerWidth - margin * 2);
					const height = Math.min(rect.height, window.innerHeight - margin * 2);
					const left = Math.max(margin, Math.min(anchor.right - width, window.innerWidth - margin - width));
					let top = anchor.bottom + gap;
					if (top + height > window.innerHeight - margin) {
						const above = anchor.top - gap - height;
						top = above >= margin ? above : Math.max(margin, window.innerHeight - margin - height);
					}
					menu.style.left = left + "px";
					menu.style.top = top + "px";
					menu.style.visibility = "visible";
				};

				React.useLayoutEffect(() => {
					if (!open) return undefined;
					const menu = menuRef.current;
					if (menu === null) return undefined;
					place();
					const first = menu.querySelector('[role="menuitem"]');
					if (first !== null && typeof first.focus === "function") first.focus({ preventScroll: true });
					window.addEventListener("resize", place);
					window.addEventListener("scroll", place, true);
					const observer = typeof ResizeObserver === "function" ? new ResizeObserver(place) : null;
					if (observer !== null) observer.observe(menu);
					return () => {
						window.removeEventListener("resize", place);
						window.removeEventListener("scroll", place, true);
						if (observer !== null) observer.disconnect();
					};
				}, [open]);

				React.useEffect(() => {
					if (!open) return undefined;
					const onPointerDown = (event) => {
						const target = event.target;
						if (target instanceof Node) {
							if (buttonRef.current !== null && buttonRef.current.contains(target)) return;
							if (menuRef.current !== null && menuRef.current.contains(target)) return;
						}
						close(false);
					};
					const onKeyDown = (event) => {
						if (event.defaultPrevented || event.ctrlKey || event.altKey || event.metaKey) return;
						const menu = menuRef.current;
						if (menu === null) return;
						const items = Array.from(menu.querySelectorAll('[role="menuitem"]:not(:disabled)'));
						const focused = document.activeElement;
						const inMenu = focused instanceof Element && menu.contains(focused);
						const onAnchor = focused === buttonRef.current;
						if (!inMenu && !onAnchor) return;
						if (event.key === "Escape" && !event.shiftKey) {
							event.preventDefault();
							close(true);
							return;
						}
						if (event.key === "Tab") {
							if (event.shiftKey) {
								event.preventDefault();
								close(true);
								return;
							}
							if (inMenu && focused instanceof HTMLButtonElement) {
								event.preventDefault();
								focused.click();
								return;
							}
							if (onAnchor && items.length > 0) {
								event.preventDefault();
								items[0].focus({ preventScroll: true });
							}
							return;
						}
						if (event.key !== "ArrowDown" && event.key !== "ArrowUp" && event.key !== "Home" && event.key !== "End") return;
						if (items.length === 0) return;
						event.preventDefault();
						let next;
						if (event.key === "Home") next = 0;
						else if (event.key === "End") next = items.length - 1;
						else {
							const index = items.indexOf(focused);
							if (index < 0) next = event.key === "ArrowDown" ? 0 : items.length - 1;
							else next = (index + (event.key === "ArrowDown" ? 1 : -1) + items.length) % items.length;
						}
						items[next].focus({ preventScroll: true });
					};
					document.addEventListener("pointerdown", onPointerDown);
					document.addEventListener("keydown", onKeyDown);
					return () => {
						document.removeEventListener("pointerdown", onPointerDown);
						document.removeEventListener("keydown", onKeyDown);
					};
				}, [open]);

				const menu = open ? h(
					"div",
					{
						ref: menuRef,
						id: menuId,
						role: "menu",
						className: classes.menu,
						"aria-label": ariaLabel,
						style: { left: "0px", top: "0px", visibility: "hidden" }
					},
					options.map((option) => {
						const selectedOption = String(option.value) === selected;
						return h(
							"button",
							{
								key: String(option.value),
								type: "button",
								role: "menuitem",
								className: classes.item,
								disabled: option.disabled === true,
								onClick: () => pick(option.value)
							},
							h("span", { className: classes.label }, option.label),
							selectedOption ? h(Check) : null
						);
					})
				) : null;

				return h(
					React.Fragment,
					null,
					h(
						"button",
						{
							ref: buttonRef,
							type: "button",
							className: classes.button + (className ? " " + className : ""),
							disabled: disabled === true,
							"aria-label": ariaLabel,
							"aria-haspopup": "menu",
							"aria-expanded": open ? "true" : "false",
							"aria-controls": open ? menuId : undefined,
							onClick: () => setOpen((value) => !value)
						},
						current !== undefined ? current.label : selected,
						h(ChevronDown)
					),
					menu !== null && createPortal !== null && typeof document !== "undefined" && document.body
						? createPortal(menu, document.body)
						: menu
				);
			};
		}

		const MenuSelect = createMenuSelect({
			button: `${STYLE_SCOPE}-select`,
			chevron: `${STYLE_SCOPE}-selectChevron`,
			menu: `${STYLE_SCOPE}-selectMenu`,
			item: `${STYLE_SCOPE}-selectItem`,
			label: `${STYLE_SCOPE}-selectItemLabel`,
			check: `${STYLE_SCOPE}-selectItemCheck`
		});

		function PasteBehaviorRow() {
			const settings = useSettings();
			const t = useT();
			const behaviorOptions = BEHAVIORS.map((value) => ({
				value,
				label: t("settings." + value)
			}));
			return settingsRow(
				t("settings.title"),
				t("settings.description"),
				h(MenuSelect, {
					value: settings.behavior,
					options: behaviorOptions,
					ariaLabel: t("settings.ariaLabel"),
					onChange: (value) => setBehavior(value)
				})
			);
		}

		function PasteThresholdRow() {
			const settings = useSettings();
			const t = useT();
			const thresholdOptions = CHAR_THRESHOLDS.map((value) => ({
				value: String(value),
				label: t("settings.threshold.option", { n: value })
			}));
			return settingsRow(
				t("settings.threshold.title"),
				t("settings.threshold.description"),
				h(MenuSelect, {
					value: String(settings.charThreshold),
					options: thresholdOptions,
					ariaLabel: t("settings.threshold.aria"),
					onChange: (value) => setCharThreshold(value)
				})
			);
		}

		// ---------------------------------------------------------------------------
		// Keep-unsent-attachments row with the cost disclosure
		// ---------------------------------------------------------------------------
		// Matches the shipped Information button (dsh-client-ui-action-cards'
		// SettingsRow and dsh-client-ui-sidebar-files' SearchNotes): a ghost 20px
		// button with the 11px info glyph, wrapped in a portalled Tooltip bubble
		// that opens after a 300ms hover, on keyboard focus, and pins by click.
		// The host primitives cannot be imported from a standalone bundle, so the
		// same markup, tokens, placement, and dismissal rules are copied here.
		const INFO_HOVER_DELAY_MS = 300;
		const INFO_GAP = 8;
		const INFO_MAX_WIDTH = 300;
		let infoPointerModality = false;
		if (typeof window !== "undefined") {
			window.addEventListener("pointerdown", () => { infoPointerModality = true; }, true);
			window.addEventListener("keydown", (event) => {
				if (!event.isComposing) infoPointerModality = false;
			}, true);
		}

		/** Copy of the host placeTooltip(): requested side, opposite, then perpendicular sides. */
		function placeInfoTooltip(input) {
			const { anchor, viewportWidth, viewportHeight, side, align, gap } = input;
			let { width, height } = input;
			const margin = 12;
			const maxWidth = Math.max(0, viewportWidth - margin * 2);
			const maxHeight = Math.max(0, viewportHeight - margin * 2);
			width = Math.min(width, maxWidth);
			height = Math.min(height, maxHeight);
			const clampX = (x) => Math.max(margin, Math.min(x, viewportWidth - margin - width));
			const clampY = (y) => Math.max(margin, Math.min(y, viewportHeight - margin - height));
			const horizontal = side === "right" || side === "left";
			const opposite = { right: "left", left: "right", top: "bottom", bottom: "top" }[side];
			const candidates = [side, opposite, ...(horizontal ? ["bottom", "top"] : ["right", "left"])];
			const positions = {
				right: { left: anchor.right + 10, top: clampY((anchor.top + anchor.bottom - height) / 2) },
				left: { left: anchor.left - 10 - width, top: clampY((anchor.top + anchor.bottom - height) / 2) },
				bottom: { left: clampX(align === "end" ? anchor.right - width : (anchor.left + anchor.right - width) / 2), top: anchor.bottom + gap },
				top: { left: clampX(align === "end" ? anchor.right - width : (anchor.left + anchor.right - width) / 2), top: anchor.top - gap - height }
			};
			for (const candidate of candidates) {
				const position = positions[candidate];
				if (position.left >= margin && position.top >= margin
					&& position.left + width <= viewportWidth - margin && position.top + height <= viewportHeight - margin) {
					return { ...position, side: candidate, width, height };
				}
			}
			const position = positions[side];
			return { left: clampX(position.left), top: clampY(position.top), side, width, height };
		}

		/** The host's regular-weight info glyph (info-outline artwork, 1px stroke). */
		function InfoGlyph() {
			return h(
				"svg",
				{
					width: 11,
					height: 11,
					viewBox: "0 0 16 16",
					fill: "none",
					strokeWidth: 1,
					"data-icon": "dsw-icon-info-outline-regular",
					"aria-hidden": "true"
				},
				h("circle", { cx: 8, cy: 8, r: 6.5, stroke: "currentColor", vectorEffect: "non-scaling-stroke" }),
				h("path", { d: "M8 7V11M8 4.5V5.5", stroke: "currentColor", vectorEffect: "non-scaling-stroke" })
			);
		}

		/**
		 * Information button with the host Tooltip behavior: 300ms hover delay,
		 * immediate keyboard focus, click/tap pins and unpins, Escape, Tab, and
		 * outside pointer presses dismiss. The bubble is fixed-positioned and
		 * portalled to <body> so the settings scrollport cannot clip it.
		 */
		function InfoTip({ paragraphs }) {
			const t = useT();
			const text = paragraphs.join("\n\n");
			const reactId = React.useId();
			const tipId = "dsh-large-text-paste-info-" + String(reactId).replace(/[^\w-]/g, "");
			const [pinned, setPinned] = React.useState(false);
			const [anchorRect, setAnchorRect] = React.useState(null);
			const buttonRef = React.useRef(null);
			const bubbleRef = React.useRef(null);
			const showTimer = React.useRef(null);
			const triggers = React.useRef({ hover: false, focus: false });

			const cancelShow = React.useCallback(() => {
				if (showTimer.current !== null) {
					clearTimeout(showTimer.current);
					showTimer.current = null;
				}
			}, []);
			const withdraw = React.useCallback(() => {
				setPinned(false);
				setAnchorRect(null);
			}, []);
			const dismiss = React.useCallback(() => {
				cancelShow();
				triggers.current = { hover: false, focus: false };
				withdraw();
			}, [cancelShow, withdraw]);
			const show = () => {
				const button = buttonRef.current;
				if (button === null) return;
				setAnchorRect(button.getBoundingClientRect());
			};
			const showAfterDelay = (delay) => {
				cancelShow();
				if (delay <= 0) {
					show();
					return;
				}
				showTimer.current = setTimeout(() => {
					showTimer.current = null;
					show();
				}, delay);
			};
			const hide = () => {
				cancelShow();
				if (!triggers.current.hover && !triggers.current.focus && !pinned) withdraw();
			};
			const visible = anchorRect !== null;

			// Fit the bubble from its measured border box after it mounts.
			React.useEffect(() => {
				if (anchorRect === null) return undefined;
				const bubble = bubbleRef.current;
				if (bubble === null) return undefined;
				let size = null;
				let anchor = anchorRect;
				const fit = () => {
					if (size === null) return;
					const placement = placeInfoTooltip({
						anchor,
						width: size.inlineSize,
						height: size.blockSize,
						viewportWidth: window.innerWidth,
						viewportHeight: window.innerHeight,
						side: "bottom",
						align: "center",
						gap: INFO_GAP
					});
					const horizontal = placement.side === "right" || placement.side === "left";
					const offsetX = horizontal ? 0 : placement.width / 2;
					const offsetY = horizontal ? placement.height / 2 : placement.side === "top" ? placement.height : 0;
					bubble.style.left = (placement.left + offsetX) + "px";
					bubble.style.top = (placement.top + offsetY) + "px";
					bubble.dataset.side = placement.side;
					bubble.style.visibility = "visible";
				};
				const onResize = () => {
					if (buttonRef.current !== null) anchor = buttonRef.current.getBoundingClientRect();
					fit();
				};
				let observer = null;
				if (typeof ResizeObserver === "function") {
					observer = new ResizeObserver((entries) => {
						const entry = entries[0];
						const box = entry && (Array.isArray(entry.borderBoxSize) ? entry.borderBoxSize[0] : entry.borderBoxSize);
						size = box ? { inlineSize: box.inlineSize, blockSize: box.blockSize } : null;
						fit();
					});
					observer.observe(bubble, { box: "border-box" });
				} else {
					const box = bubble.getBoundingClientRect();
					size = { inlineSize: box.width, blockSize: box.height };
					fit();
				}
				window.addEventListener("resize", onResize);
				return () => {
					if (observer !== null) observer.disconnect();
					window.removeEventListener("resize", onResize);
				};
			}, [anchorRect]);

			React.useEffect(() => {
				if (!visible) return undefined;
				const onKeyDown = (event) => {
					if (event.key !== "Escape" && event.key !== "Tab") return;
					if (event.key === "Escape") {
						event.preventDefault();
						event.stopPropagation();
					}
					dismiss();
				};
				const onPointerDown = (event) => {
					if (!(event.target instanceof Node)) return;
					if (buttonRef.current !== null && buttonRef.current.contains(event.target)) return;
					if (bubbleRef.current !== null && bubbleRef.current.contains(event.target)) return;
					dismiss();
				};
				document.addEventListener("keydown", onKeyDown, true);
				document.addEventListener("pointerdown", onPointerDown);
				return () => {
					document.removeEventListener("keydown", onKeyDown, true);
					document.removeEventListener("pointerdown", onPointerDown);
				};
			}, [visible, dismiss]);

			React.useEffect(() => () => {
				cancelShow();
			}, [cancelShow]);

			const bubble = visible ? h(
				"span",
				{
					ref: bubbleRef,
					id: tipId,
					role: "tooltip",
					className: `${STYLE_SCOPE}-infoTip`,
					"data-side": "bottom",
					"data-portal": "",
					"data-pinned": pinned ? "true" : undefined,
					"data-large-text-paste-tip": "",
					style: {
						left: anchorRect.left + "px",
						top: anchorRect.top + "px",
						visibility: "hidden",
						maxWidth: `min(${INFO_MAX_WIDTH}px, calc(100vw - 24px))`
					}
				},
				h("span", { className: `${STYLE_SCOPE}-infoTipLabel` }, text)
			) : null;

			return h(
				React.Fragment,
				null,
				h(
					"button",
					{
						ref: buttonRef,
						type: "button",
						className: `${STYLE_SCOPE}-info`,
						"aria-label": t("settings.keep.infoAria"),
						"aria-describedby": visible ? tipId : undefined,
						"data-large-text-paste-info": "",
						onPointerEnter: (event) => {
							if (event.pointerType === "touch") return;
							if (event.pointerType === "mouse" && typeof window.matchMedia === "function"
								&& !window.matchMedia("(any-hover: hover)").matches) return;
							triggers.current.hover = true;
							showAfterDelay(INFO_HOVER_DELAY_MS);
						},
						onPointerLeave: () => {
							triggers.current.hover = false;
							cancelShow();
							if (!pinned) withdraw();
						},
						onPointerDown: (event) => {
							if (event.pointerType === "touch" && !pinned) dismiss();
						},
						onFocus: () => {
							if (infoPointerModality) return;
							triggers.current.focus = true;
							showAfterDelay(0);
						},
						onBlur: () => {
							triggers.current.focus = false;
							hide();
						},
						onClick: () => {
							triggers.current.focus = false;
							cancelShow();
							if (!pinned) {
								setPinned(true);
								show();
							} else {
								withdraw();
							}
						}
					},
					h(InfoGlyph)
				),
				bubble !== null && createPortal !== null && typeof document !== "undefined" && document.body
					? createPortal(bubble, document.body)
					: bubble
			);
		}

		function KeepAttachmentsRow() {
			const settings = useSettings();
			const t = useT();
			const keepAttachments = settings.keepDraftAttachments;
			const paragraphs = [
				t("settings.keep.info.p1"),
				t("settings.keep.info.p2"),
				t("settings.keep.info.p3"),
				t("settings.keep.info.p4"),
			];
			return settingsRow(
				t("settings.keep.title"),
				t("settings.keep.description"),
				h(
					"div",
					{ className: `${STYLE_SCOPE}-rowControls` },
					h(
						"button",
						{
							type: "button",
							role: "switch",
							"aria-checked": keepAttachments ? "true" : "false",
							"aria-label": t("settings.keep.aria"),
							className: `${STYLE_SCOPE}-switch`,
							onClick: () => {
								setKeepDraftAttachments(!keepAttachments);
							}
						},
						h("span", { className: `${STYLE_SCOPE}-switchKnob` })
					),
					h(InfoTip, { paragraphs })
				)
			);
		}

		// ---------------------------------------------------------------------------
		// Module wiring
		// ---------------------------------------------------------------------------
		return {
			// `conversation` and `fileUpload` keep the package-internal draft-attachment
			// path (createDrafts -> ctx.fileUpload) available to this consumer context.
			inject: ["slots", "locale", "sessions", "conversation", "fileUpload"],
			apply(ctx) {
				services.ctx = ctx;
				services.locale = ctx.locale ?? null;
				// Own the dictionary registration with ctx.effect: the locale service
				// rejects a second registration for the same namespace+locale, so an
				// HMR reload that leaves the old dictionary behind would silently keep
				// stale copy. The effect disposes the old registration before the new
				// activation registers the current strings.
				ctx.effect(() => {
					try {
						const dispose = ctx.locale.register(NS, DICTS);
						return typeof dispose === "function" ? dispose : () => {};
					} catch {
						// dictionary registration must never block activation
						return () => {};
					}
				});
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

				// One style tag for the whole bundle, installed once instead of once per
				// mounted component. The id keeps reloads idempotent; cleanup removes
				// only the node this activation installed.
				ctx.effect(() => {
					if (typeof document === "undefined" || typeof document.createElement !== "function") return () => {};
					const styleId = "dsh-large-text-paste-styles";
					let style = typeof document.getElementById === "function" ? document.getElementById(styleId) : null;
					if (style === null) {
						style = document.createElement("style");
						style.id = styleId;
						style.textContent = STYLES;
						const parent = document.head ?? document.documentElement;
						if (parent === null || parent === undefined) return () => {};
						parent.appendChild(style);
					}
					return () => {
						if (style.parentNode !== null && style.parentNode !== undefined && style.textContent === STYLES) {
							style.parentNode.removeChild(style);
						}
					};
				});

				// Another window's preference change reaches this page through storage.
				ctx.effect(() => {
					if (typeof window === "undefined" || typeof window.addEventListener !== "function") {
						return () => {};
					}
					const onStorage = (event) => {
						if (event.key !== null && event.key !== STORAGE_KEY) return;
						syncSettingsFromStorage();
					};
					window.addEventListener("storage", onStorage);
					return () => {
						window.removeEventListener("storage", onStorage);
					};
				});

				// A disabled or removed bundle must not keep Sessions warm.
				ctx.effect(() => () => {
					releaseAllDraftKeepAlive();
				});

				ctx.slots.inject("conversation.input.overlay", () => ctx.slots.register({
					name: "conversation.input.overlay",
					id: "large-text-paste",
					order: 130,
				}, LargeTextPasteOverlay));

				// Frame-wide preview dialog; it renders nothing while no preview is open.
				ctx.slots.inject("shell.overlay", () => ctx.slots.register({
					name: "shell.overlay",
					id: "large-text-paste-preview",
					order: 160,
				}, PastedTextPreview));

				ctx.slots.inject("settings.general.group.interaction.item", () => ctx.slots.register({
					name: "settings.general.group.interaction.item",
					id: "large-text-paste",
					order: 30,
				}, PasteBehaviorRow));

				// Character threshold stays right under the behavior row.
				ctx.slots.inject("settings.general.group.interaction.item", () => ctx.slots.register({
					name: "settings.general.group.interaction.item",
					id: "large-text-paste-threshold",
					order: 31,
				}, PasteThresholdRow));

				// Session retention lives with the chat preferences, not paste handling.
				ctx.slots.inject("settings.general.group.display.item", () => ctx.slots.register({
					name: "settings.general.group.display.item",
					id: "large-text-paste-keep",
					order: 31,
				}, KeepAttachmentsRow));
			}
		};
	}
});
