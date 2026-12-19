		/**
		 * Footer occupant for one finalized assistant message: the answer
		 * duration and a button that copies the closing answer as a PNG image.
		 */
		/** Clickable answer duration with a usage-panel-style timing breakdown. */
		function AnswerDuration({ durationMs, breakdown, translate }) {
			const [open, setOpen] = React.useState(false);
			const rootRef = React.useRef(null);
			const panelRef = React.useRef(null);
			const triggerRef = React.useRef(null);
			const idPart = String(React.useId()).replace(/[^\w-]/g, "");
			const anchorName = `--dsh-mtc-duration-${idPart}`;
			React.useEffect(() => {
				if (!open) return undefined;
				const close = () => setOpen(false);
				const onPointerDown = (event) => {
					const target = event.target;
					if (rootRef.current && target instanceof Node && rootRef.current.contains(target)) return;
					if (panelRef.current && target instanceof Node && panelRef.current.contains(target)) return;
					setOpen(false);
				};
				const onKeyDown = (event) => {
					if (event.key !== "Escape") return;
					setOpen(false);
					const trigger = triggerRef.current;
					if (trigger && typeof trigger.focus === "function") {
						try {
							trigger.focus();
						} catch {
							// focus restoration is best-effort
						}
					}
				};
				const onScroll = (event) => {
					const target = event.target;
					if (panelRef.current && target instanceof Node && panelRef.current.contains(target)) return;
					setOpen(false);
				};
				document.addEventListener("pointerdown", onPointerDown, true);
				document.addEventListener("keydown", onKeyDown, true);
				window.addEventListener("scroll", onScroll, true);
				window.addEventListener("resize", close);
				return () => {
					document.removeEventListener("pointerdown", onPointerDown, true);
					document.removeEventListener("keydown", onKeyDown, true);
					window.removeEventListener("scroll", onScroll, true);
					window.removeEventListener("resize", close);
				};
			}, [open]);

			const totalMs = Math.max(1000, durationMs);
			const units = {
				hourUnit: translate("duration.hourUnit"),
				minuteUnit: translate("duration.minuteUnit"),
				secondUnit: translate("duration.secondUnit")
			};
			const totalText = formatAnswerDuration(totalMs, units);
			const unavailable = translate("durationPanel.unavailable");
			const info = breakdown || {};
			const modelText = info.modelRecorded > 0 ? formatAnswerDuration(info.modelMs, units) : unavailable;
			const ttftText = info.ttftRecorded > 0 ? formatAnswerDuration(info.ttftMs, units) : unavailable;
			const decodeText = info.decodeRecorded > 0 ? formatAnswerDuration(info.decodeMs, units) : unavailable;
			const toolsText = info.toolCalls > 0
				? info.toolRecorded > 0
					? formatAnswerDuration(info.toolMs, units)
					: unavailable
				: formatAnswerDuration(0, units);
			const otherMs = info.complete && typeof info.totalMs === "number"
				? Math.max(0, info.totalMs - (info.modelMs || 0) - (info.toolMs || 0))
				: null;
			const otherText = otherMs === null ? unavailable : formatAnswerDuration(otherMs, units);
			const rows = [
				[translate("durationPanel.model"), modelText, false],
				[translate("durationPanel.ttft"), ttftText, true],
				[translate("durationPanel.decode"), decodeText, true],
				[translate("durationPanel.tools"), toolsText, false],
				[translate("durationPanel.other"), otherText, false]
			];
			const panel = open
				? h(
					"div",
					{
						ref: panelRef,
						className: "dsh-mtc-duration-panel",
						role: "dialog",
						"aria-label": translate("durationPanel.title"),
						"data-dsh-mtc-duration-panel": "",
						style: { positionAnchor: anchorName }
					},
					h(
						"div",
						{ className: "dsh-mtc-duration-title" },
						h("span", null, translate("durationPanel.title")),
						h("span", { className: "dsh-mtc-duration-title-value" }, totalText)
					),
					h("div", { className: "dsh-mtc-duration-rule", "aria-hidden": true }),
					h(
						"dl",
						{ className: "dsh-mtc-duration-details" },
						rows.flatMap(([label, value, sub], index) => [
							h(
								"dt",
								{ key: `dt-${index}`, className: sub ? "dsh-mtc-duration-sub" : undefined },
								label
							),
							h("dd", { key: `dd-${index}` }, value)
						])
					)
				)
				: null;
			return h(
				React.Fragment,
				null,
				h(
					"span",
					{ ref: rootRef, className: "dsh-mtc-duration-anchor", style: { anchorName } },
					h(
						"button",
						{
							ref: triggerRef,
							type: "button",
							className: "dsh-mtc-duration-trigger",
							"aria-haspopup": "dialog",
							"aria-expanded": open,
							"aria-label": `${translate("answerTime")}: ${totalText}`,
							title: translate("answerTime"),
							"data-dsh-mtc-duration": "",
							onClick: () => setOpen((value) => !value)
						},
						totalText
					)
				),
				panel === null ? null : createPortal ? createPortal(panel, document.body) : panel
			);
		}

		function AnswerActions(props) {
			const messageId = props.messageId;
			const useChat = props.useChat;
			const translate = typeof props.t === "function" ? props.t : services.translate;
			const facts = useChat((snapshot) => answerFactsFor(snapshot, messageId));
			const answerKey = facts !== null && typeof facts.answerKey === "string" ? facts.answerKey : null;
			const durationMs = facts !== null && typeof facts.durationMs === "number" ? facts.durationMs : null;
			const breakdown = facts !== null && facts.breakdown ? facts.breakdown : null;
			const [state, setState] = React.useState("idle");
			const timerRef = React.useRef(null);
			const aliveRef = React.useRef(true);
			React.useEffect(() => {
				aliveRef.current = true;
				return () => {
					aliveRef.current = false;
					if (timerRef.current !== null) clearTimeout(timerRef.current);
				};
			}, []);
			const flash = (next) => {
				if (timerRef.current !== null) clearTimeout(timerRef.current);
				setState(next);
				timerRef.current = setTimeout(() => {
					timerRef.current = null;
					if (aliveRef.current) setState("idle");
				}, FLASH_MS);
			};
			const copy = () => {
				if (state === "busy" || !aliveRef.current) return;
				const clipboard = typeof window !== "undefined" ? window.navigator?.clipboard : null;
				if (
					!clipboard ||
					typeof clipboard.write !== "function" ||
					typeof ClipboardItem === "undefined" ||
					answerKey === null
				) {
					flash("err");
					return;
				}
				setState("busy");
				let blobPromise;
				try {
					blobPromise = renderAnswerToPng(answerKey);
				} catch (error) {
					console.error(`[${PLUGIN}] answer image capture failed:`, error);
					flash("err");
					return;
				}
				void blobPromise.catch(() => {});
				let item;
				try {
					item = new ClipboardItem({ "image/png": blobPromise });
				} catch (error) {
					console.error(`[${PLUGIN}] answer image clipboard item failed:`, error);
					flash("err");
					return;
				}
				Promise.resolve(clipboard.write([item])).then(
					() => {
						if (aliveRef.current) flash("ok");
					},
					(error) => {
						console.error(`[${PLUGIN}] answer image copy failed:`, error);
						if (aliveRef.current) flash("err");
					}
				);
			};
			const labelKey = state === "ok" ? "copied" : state === "err" ? "copyFailed" : "copyAnswerImage";
			const label = translate(labelKey);
			const icon = state === "ok" ? ICON_CHECK : state === "err" ? ICON_CROSS : ICON_IMAGE;
			return h(
				React.Fragment,
				null,
				h("button", {
					type: "button",
					className: "dsh-mtc-answer-btn",
					"data-state": state === "idle" ? undefined : state,
					"aria-label": label,
					title: label,
					onClick: copy,
					dangerouslySetInnerHTML: { __html: icon }
				}),
				durationMs === null
					? null
					: h(AnswerDuration, { durationMs, breakdown, translate })
			);
		}

