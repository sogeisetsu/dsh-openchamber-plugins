
		// ---------------------------------------------------------------------------
		// Message feedback visibility preference (like / dislike buttons)
		// ---------------------------------------------------------------------------
		const HIDE_FEEDBACK_STORAGE_KEY = "dsh.markdown-table-to-clipboard.hide-feedback.v1";
		const hideFeedbackListeners = new Set();

		function readHideFeedbackPreference() {
			try {
				if (typeof window === "undefined" || !window.localStorage) return false;
				return window.localStorage.getItem(HIDE_FEEDBACK_STORAGE_KEY) === "true";
			} catch {
				return false;
			}
		}

		let hideFeedbackEnabled = readHideFeedbackPreference();

		function applyHideFeedbackAttribute() {
			if (typeof document === "undefined") return;
			const root = document.documentElement;
			if (!root) return;
			if (hideFeedbackEnabled) root.setAttribute("data-dsh-mtc-hide-feedback", "");
			else root.removeAttribute("data-dsh-mtc-hide-feedback");
		}

		function notifyHideFeedback() {
			for (const listener of [...hideFeedbackListeners]) {
				try {
					listener();
				} catch {
					// one broken listener must not block the preference update
				}
			}
		}

		function setHideFeedbackPreference(value) {
			const next = value === true;
			if (next === hideFeedbackEnabled) {
				applyHideFeedbackAttribute();
				return;
			}
			hideFeedbackEnabled = next;
			try {
				if (typeof window !== "undefined" && window.localStorage) {
					window.localStorage.setItem(HIDE_FEEDBACK_STORAGE_KEY, next ? "true" : "false");
				}
			} catch {
				// storage may be unavailable; the in-memory preference still works
			}
			applyHideFeedbackAttribute();
			notifyHideFeedback();
		}

		function subscribeHideFeedback(listener) {
			hideFeedbackListeners.add(listener);
			return () => {
				hideFeedbackListeners.delete(listener);
			};
		}

		function syncHideFeedbackFromStorage() {
			const next = readHideFeedbackPreference();
			if (next === hideFeedbackEnabled) return;
			hideFeedbackEnabled = next;
			applyHideFeedbackAttribute();
			notifyHideFeedback();
		}

