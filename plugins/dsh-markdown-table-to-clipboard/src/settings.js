		/** General-settings row controlling the like/dislike button visibility. */
		function FeedbackSettingsRow() {
			const [hidden, setHidden] = React.useState(readHideFeedbackPreference);
			const [, forceLocaleRender] = React.useReducer((value) => value + 1, 0);
			React.useEffect(() => subscribeHideFeedback(() => {
				setHidden(readHideFeedbackPreference());
			}), []);
			React.useEffect(() => {
				const locale = services.locale;
				if (!locale || typeof locale.subscribe !== "function") return undefined;
				return locale.subscribe(forceLocaleRender);
			}, []);
			const translate = services.translate;
			return h(
				"div",
				{ className: "dsh-mtc-settings-row" },
				h(
					"div",
					{ className: "dsh-mtc-settings-text" },
					h("div", { className: "dsh-mtc-settings-title" }, translate("settings.hideFeedbackTitle")),
					h("div", { className: "dsh-mtc-settings-desc" }, translate("settings.hideFeedbackDesc"))
				),
				h(
					"div",
					{ className: "dsh-mtc-settings-controls" },
					h(
						"label",
						{ className: "dsh-mtc-settings-check" },
						h("input", {
							type: "checkbox",
							checked: hidden,
							"aria-label": translate("settings.hideFeedbackAria"),
							onChange: (event) => setHideFeedbackPreference(event.target.checked)
						}),
						h("span", null, translate("settings.hideFeedbackLabel"))
					)
				)
			);
		}

