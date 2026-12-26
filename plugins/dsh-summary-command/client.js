/**
 * dsh-summary-command — the OpenChamber `/summary` magic prompt as one row of
 * the composer's `/` menu.
 *
 * The command is a Client-side trigger source rather than a Host command
 * definition: only the Client owns a menu row's presentation (localized label,
 * localized description, icon), and a Host `CommandDefinition` carries none of
 * those. Registering `/` here also keeps the optional topic argument, which the
 * `commandUi.register` contribution form cannot accept (it only takes bare
 * invocations).
 *
 * `/summary` (optionally `/summary <topic>`) submits one model-visible user
 * message into the current session through the session's own prompt path, so
 * the user's draft and attachments stay untouched. The message pairs
 * OpenChamber's visible request with its hidden summary instructions, so the
 * agent answers with a compact, non-destructive summary suitable for handing
 * the work off to a new session.
 */

window.__ModuleLoader__.load({
	id: "dsh-summary-command",
	factory(require) {
		const React = require("react");
		const NS = "summaryCommand";

		// ---------------------------------------------------------------------------
		// Locale
		// ---------------------------------------------------------------------------
		const DICTS = {
			en: {
				label: "Summary",
				description: "Summarize this conversation for hand-off",
				hint: "[topic]",
				attachments: "/summary does not accept attachments or file references; remove them first",
				unavailable: "This session cannot accept a summary request.",
				failed: "Summary could not be submitted."
			},
			zh: {
				label: "总结",
				description: "总结本会话，便于交接",
				hint: "[主题]",
				attachments: "/summary 不接受附件或文件引用，请先移除",
				unavailable: "当前会话无法接收总结请求。",
				failed: "总结请求提交失败。"
			}
		};

		const fallbackTranslate = (key) => DICTS.en[key] ?? key;

		/**
		 * Inline file references are not attachment ids: an @-reference serialises as
		 * `@path` / `@"quoted path"` in the draft text, and older shapes use a
		 * dsh-resource URL. File-shaped ones must be refused or they ride into the
		 * topic as text; a bare `@name` is indistinguishable from a mention, so the
		 * heuristic stays conservative and lets those through.
		 */
		const REFERENCE_RE = /(?:^|\s)@(?:"[^"]*"|[^\s@]*[.\\][^\s@]*|\/[^\s@]*|[^\s@]*\/)(?=\s|$)|dsh-resource:\/\//u;

		/** Services captured at apply() time; the claim callbacks close over this record. */
		const services = { translate: fallbackTranslate };

		/** Module-scope handles the trigger callbacks use; filled by apply(). */
		const runtime = {
			ctx: null
		};

		// ---------------------------------------------------------------------------
		// Menu row glyph
		// ---------------------------------------------------------------------------
		/**
		 * Row glyph: a local inline copy of the `list-pen-outline` product glyph
		 * (16px viewBox, Regular stroke 1). Keeping it here avoids importing an
		 * official client package; the input-trigger menu calls `<icon size={14}/>`.
		 */
		function SummaryGlyph({ size = 16, className }) {
			const stroked = { vectorEffect: "non-scaling-stroke", stroke: "currentColor" };
			return React.createElement(
				"svg",
				{
					width: size,
					height: size,
					viewBox: "0.5 0 16 16",
					fill: "none",
					strokeWidth: 1,
					className,
					"data-icon": "dsw-icon-list-pen-outline-regular",
					"aria-hidden": "true"
				},
				React.createElement("path", { ...stroked, d: "M4.9375 5.90295H11.0625" }),
				React.createElement("path", { ...stroked, d: "M4.9375 9.02991H8.27841" }),
				React.createElement("path", {
					fill: "currentColor",
					d: "M12.5 1.32617C13.3039 1.32617 14 1.95171 14 2.77637V7.61328L13 8.68164V2.77637C13 2.55186 12.8007 2.32617 12.5 2.32617H3.5C3.1993 2.32617 3 2.55186 3 2.77637V13.2246C3.00044 13.4489 3.19963 13.6738 3.5 13.6738H8.32812L7.39258 14.6738H3.5C2.69637 14.6738 2.00042 14.0489 2 13.2246V2.77637C2 1.95171 2.69613 1.32617 3.5 1.32617H12.5Z"
				}),
				React.createElement("path", {
					fill: "currentColor",
					d: "M8.97212 14.3693C9.17511 14.5723 9.37811 14.7753 9.5811 14.9783C9.67012 14.8953 9.75914 14.8123 9.84815 14.7293C11.4505 13.2352 13.0528 11.7411 14.6551 10.247C14.7441 10.164 14.8331 10.081 14.9221 9.99803C14.5989 9.6748 14.2756 9.35157 13.9524 9.02834C13.8694 9.11736 13.7864 9.20637 13.7034 9.29539C12.2093 10.8977 10.7152 12.5 9.22113 14.1023C9.13813 14.1913 9.05513 14.2803 8.97212 14.3693Z"
				}),
				React.createElement("path", {
					fill: "currentColor",
					d: "M11.6323 13.7841C11.6323 14.0395 11.6323 14.295 11.6323 14.5504C11.6812 14.5523 11.7301 14.5543 11.779 14.5562C12.659 14.5913 13.539 14.6263 14.419 14.6614C14.4679 14.6633 14.5168 14.6653 14.5657 14.6672C14.5657 14.3339 14.5657 14.0006 14.5657 13.6672C14.5168 13.6692 14.4679 13.6711 14.419 13.6731C13.539 13.7081 12.659 13.7432 11.779 13.7783C11.7301 13.7802 11.6812 13.7821 11.6323 13.7841Z"
				})
			);
		}

		// ---------------------------------------------------------------------------
		// Prompt
		// ---------------------------------------------------------------------------
		/**
		 * OpenChamber's `session.summary.instructions` magic prompt
		 * (packages/ui/src/lib/magicPrompts.ts), ported with its
		 * `{{topic_block}}` placeholder intact.
		 */
		const SUMMARY_INSTRUCTIONS = `Produce a non-destructive summary of this conversation. Do NOT compact or mutate session history — your output is an additional assistant message the user will read and may use to hand off to a new session.

Cover the information useful for continuing this work:
- What was done (completed work, in order)
- What is currently in progress
- Files modified — brief what and why per file
- Open questions and next steps
- User requests, constraints, or preferences to carry forward
- Important technical decisions and why they were made

{{topic_block}}

Formatting:
- Concise markdown with short sections and bullet lists
- No preamble like "Here is a summary" — jump straight to content
- Do not answer questions found in the conversation — only summarize
- Keep length proportional to session length; do not pad

Respond in the same language the user used most in the conversation.`;

		/** Render the visible request line and the topic focus paragraph. */
		function buildPrompt(topic) {
			const visibleLine = topic.length > 0 ? `Summarize this session, focused on: ${topic}.` : "Summarize this session.";
			const topicBlock = topic.length > 0 ? `The user asked you to focus this summary on: ${topic}. Prioritize that topic; mention unrelated threads only in passing.` : "";
			const instructions = SUMMARY_INSTRUCTIONS.replace("{{topic_block}}", topicBlock);
			return `${visibleLine}\n\n${instructions}`;
		}

		// ---------------------------------------------------------------------------
		// Delivery
		// ---------------------------------------------------------------------------
		/**
		 * Submit one summary request through the session's prompt path.
		 * @param sessionId - session the composer belongs to.
		 * @param topic - optional focus text.
		 * @returns the claim settlement.
		 */
		function sendSummary(sessionId, topic) {
			const failed = (text) => ({ kind: "error", text });
			const unavailable = () => Promise.resolve(failed(services.translate("unavailable")));
			const ctx = runtime.ctx;
			if (ctx === null) return unavailable();
			const sessions = ctx.get("sessions");
			if (sessions === undefined) return unavailable();
			const binding = sessions.binding(sessionId);
			const session = binding?.session;
			if (session === undefined || typeof session.prompt !== "function") return unavailable();
			const text = buildPrompt(topic);
			// The echo makes the message appear immediately, before the Host
			// round-trip lands; without it the row still submits, just later.
			let echo;
			try {
				if (typeof session.beginSubmission === "function") {
					echo = session.beginSubmission({ mode: "queue", text, attachments: [] });
				}
			} catch {
				echo = undefined;
			}
			let submitted;
			try {
				submitted = session.prompt([{ type: "text", text }], "queue", undefined, echo?.requestId);
			} catch (error) {
				echo?.abandon?.();
				return Promise.resolve(failed(String(error?.message ?? services.translate("failed"))));
			}
			return Promise.resolve(submitted).then(
				(result) => {
					if (result?.ok === true) return { kind: "success" };
					echo?.abandon?.();
					return failed(result?.error?.message ?? services.translate("failed"));
				},
				(error) => {
					echo?.abandon?.();
					return failed(String(error?.message ?? services.translate("failed")));
				}
			);
		}

		/**
		 * Build the claim the composer keeps between picking `/summary` and
		 * submitting the line.
		 * @param sessionId - session the composer belongs to.
		 * @returns one command claim.
		 */
		function claimFor(sessionId) {
			return {
				name: "summary",
				token: "/summary ",
				hint: services.translate("hint"),
				// Accept attachments into the claim so the submit path can refuse
				// them visibly. Without this flag the composer drops them silently
				// and sends the summary anyway, which is a different behaviour from
				// the typed path's refusal.
				attachments: true,
				submit: (args, _actx, attachments) => {
					const topic = String(args ?? "").trim();
					if ((Array.isArray(attachments) && attachments.length > 0) || REFERENCE_RE.test(topic)) {
						return Promise.resolve({
							kind: "error",
							text: services.translate("attachments")
						});
					}
					return sendSummary(sessionId, topic);
				}
			};
		}

		// ---------------------------------------------------------------------------
		// `/` menu row
		// ---------------------------------------------------------------------------
		/** Query letters the row answers to, besides the localized label. */
		const NAME = "summary";

		/** Whether a typed query should keep the row visible. */
		function matches(query) {
			if (query === "") return true;
			const lower = query.toLowerCase();
			if (NAME.startsWith(lower)) return true;
			return services.translate("label").toLowerCase().includes(lower);
		}

		/** The menu row for the current query, or nothing. */
		function candidates(_session, request) {
			// `/summary` is a whole-line command: a `/` in the middle of a
			// sentence is a file path, not a command.
			if (request?.position !== undefined && request.position !== "leading") return Promise.resolve([]);
			const query = String(request?.query ?? "");
			if (!matches(query)) return Promise.resolve([]);
			const row = {
				name: NAME,
				label: services.translate("label"),
				description: services.translate("description"),
				hint: services.translate("hint"),
				value: NAME,
				icon: SummaryGlyph
			};
			return Promise.resolve([row]);
		}

		/** Typed-line command shape, compiled once. */
		const SUMMARY_LINE_RE = new RegExp(`^/${NAME}(?:\\s|$)`, "u");

		/** Shared synchronous core of the space/claim token matchers. */
		const matchToken = (session, token) =>
			String(token).trim().toLowerCase() === `/${NAME}` ? { claim: claimFor(session.sessionId) } : undefined;

		const source = {
			trigger: "/",
			name: NS,
			// Right after the built-in command group (order 0), which keeps the
			// row inside the menu's command block instead of the skills block.
			order: 1,
			// This source contributes one row, not a titled section.
			showGroupTitle: false,
			candidates,
			onPick: (pick) => ({ claim: claimFor(pick.session.sessionId) }),
			matchSpace: matchToken,
			matchEnter: async (session, line, _signal, envelope) => {
				const trimmed = String(line).trim();
				if (!SUMMARY_LINE_RE.test(trimmed)) return undefined;
				if ((envelope?.attachments ?? 0) > 0 || REFERENCE_RE.test(trimmed)) {
					throw new Error(services.translate("attachments"));
				}
				return { claim: claimFor(session.sessionId) };
			},
			matchClaim: async (session, token) => matchToken(session, token)
		};

		// ---------------------------------------------------------------------------
		// Module wiring
		// ---------------------------------------------------------------------------
		return {
			inject: ["inputTriggers", "locale"],
			apply(ctx) {
				runtime.ctx = ctx;
				try {
					// ctx.effect owns the disposer, so disabling the bundle removes
					// the dictionary instead of leaving it for the rest of the page.
					ctx.effect(() => ctx.locale.register(NS, DICTS), 'summary: dictionaries');
				} catch {
					// Dictionary registration must never block activation.
				}
				try {
					const bound = ctx.locale.bind(NS);
					services.translate = (key) => {
						try {
							const text = bound(key);
							return typeof text === "string" && text.length > 0 && text !== key
								? text
								: fallbackTranslate(key);
						} catch {
							return fallbackTranslate(key);
						}
					};
				} catch {
					services.translate = fallbackTranslate;
				}
				const inputTriggers = ctx.get("inputTriggers");
				if (inputTriggers === undefined || typeof inputTriggers.registerSource !== "function") return;
				ctx.effect(
					() => inputTriggers.registerSource(source),
					"summary: slash source"
				);
			}
		};
	}
});
