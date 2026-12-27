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
