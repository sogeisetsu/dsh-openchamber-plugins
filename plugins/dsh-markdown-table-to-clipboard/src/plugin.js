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
