/**
 * dsh-markdown-table-to-clipboard — copy one rendered Markdown table.
 *
 * A MutationObserver watches the conversation DOM and the right-sidebar
 * Markdown file preview. Every table that the shipped Markdown renderer
 * produced inside an assistant reply or inside that preview gets a small
 * toolbar in its `<caption>`: one copy button that serializes the rendered
 * rows back to Markdown text and writes it to the clipboard, and a second one
 * that paints the rendered table onto a canvas and copies it as a PNG image.
 *
 * Why a `<caption>` and not a wrapper element: the table tree belongs to the
 * shipped renderer, and a wrapper inserted around or before the table is torn
 * out by the next streaming re-render. A caption is the table's own child, so
 * it travels with the table; when the renderer rebuilds the table element the
 * observer simply decorates the new node on its next scan. The caption is
 * sticky-pinned to the right edge so the button stays reachable while a wide
 * table scrolls horizontally.
 *
 * The copy toolbar is additive and fails soft: it never moves or rewrites
 * shipped nodes beyond inserting its own caption, and a DSH upgrade that
 * renames the row seams below just leaves tables undecorated. The separate
 * line-break pass rewrites only literal `<br>` text in scoped table cells and
 * restores it on cleanup.
 *
 * Serializer rules (aligned with OpenChamber's table copy): links survive as
 * `[label](url)`, inline code keeps its backticks, bold/italic markers are
 * dropped (cells copy as plain text), column alignment is carried over when
 * the renderer marks it, and `colspan`/`rowspan` are flattened: spans render
 * as ordinary cells.
 *
 * The second toolbar button paints the same rendered table onto a 2x canvas
 * (effective background, computed column widths/fonts/colours/borders, wrapped
 * inline runs) and writes the PNG blob to the clipboard as `image/png`.
 *
 * The same plugin also occupies the Chat footer's `conversation.chat.assistant-actions`
 * slot with a small React component: it shows the completed turn's duration
 * (formatted like OpenChamber's footer) and a button that copies the closing
 * assistant answer as a PNG image. The answer capture clones the rendered
 * answer DOM, inlines its computed styles, embeds the used fonts and images,
 * and rasterizes the clone through an SVG `foreignObject` onto a canvas before
 * writing the PNG to the clipboard.
 */

window.__ModuleLoader__.load({
	id: "dsh-markdown-table-to-clipboard",
	factory(require) {
		const React = require("react");
		const h = React.createElement;
		let createPortal = null;
		try {
			const reactDom = require("react-dom");
			if (reactDom && typeof reactDom.createPortal === "function") createPortal = reactDom.createPortal;
		} catch {
			// a composition without react-dom keeps the panel inline
		}
		const NS = "markdownTableToClipboard";
		const PLUGIN = "dsh-markdown-table-to-clipboard";
		const BTN_CLASS = "dsh-mtc-btn";
		const STYLE_ATTR = "data-dsh-mtc-style";
		/**
		 * Assistant reply rows carry `data-chat-flow-kind="assistant-step"`.
		 * Reasoning content inside the same step is marked with
		 * `data-chat-group-part="reasoning"` (grouped seats) or renders through
		 * the compact Markdown variant (ungrouped seats); both are excluded.
		 * User messages never render `<table>` (plain-text factory) and tool
		 * results live under their own `tool-call` node kind, so this scope
		 * reaches assistant reply tables only.
		 */
		const ASSISTANT_STEP_SELECTOR =
			'[data-chat-flow-kind="assistant-step"]:not([data-chat-group-part="reasoning"])';
		/** Wrapper the right-sidebar document preview puts around its Markdown body. */
		const PREVIEW_SELECTOR = "[data-document-markdown]";
		const FLASH_MS = 2000;

		const DICTS = {
			en: {
				copyTable: "Click to copy this table",
				copyImage: "Copy table as image",
				copyAnswerImage: "Copy answer as image",
				copying: "Copying…",
				"duration.label": "Duration",
				copied: "Copied",
				copyFailed: "Copy failed",
				toolbar: "Table actions",
				"settings.hideFeedbackTitle": "Message feedback buttons",
				"settings.hideFeedbackDesc": "Hide the like and dislike buttons under assistant answers. Turn this off to show them again.",
				"settings.hideFeedbackLabel": "Hide like and dislike buttons",
				"settings.hideFeedbackAria": "Hide like and dislike buttons",
				"duration.hourUnit": "h ",
				"duration.minuteUnit": "m ",
				"duration.secondUnit": "s",
				"durationPanel.title": "Time for this turn",
				"durationPanel.model": "Model time",
				"durationPanel.ttft": "First token wait",
				"durationPanel.decode": "Generation time",
				"durationPanel.speed": "Tokens per second (TPS)",
				"durationPanel.tools": "Tool time",
				"durationPanel.other": "Other"
			},
			zh: {
				copyTable: "点击复制这张表格",
				copyImage: "复制为图片",
				copyAnswerImage: "复制回答为图片",
				copying: "正在复制…",
				"duration.label": "用时",
				copied: "已复制",
				copyFailed: "复制失败",
				toolbar: "表格操作",
				"settings.hideFeedbackTitle": "回答的点赞与点踩",
				"settings.hideFeedbackDesc": "隐藏助手回答下方的点赞和点踩按钮；关闭此项后恢复显示。",
				"settings.hideFeedbackLabel": "隐藏点赞和点踩按钮",
				"settings.hideFeedbackAria": "隐藏点赞和点踩按钮",
				"duration.hourUnit": "小时",
				"duration.minuteUnit": "分",
				"duration.secondUnit": "秒",
				"durationPanel.title": "本轮用时",
				"durationPanel.model": "模型用时",
				"durationPanel.ttft": "首 token 等待",
				"durationPanel.decode": "生成用时",
				"durationPanel.speed": "输出速度（TPS）",
				"durationPanel.tools": "工具用时",
				"durationPanel.other": "其他"
			}
		};

		/** Bundled fallback dictionary; the bound locale service wins when available. */
		const fallbackTranslate = (key) => DICTS.en[key] ?? key;

		/** Locale face captured in `apply`; DOM controls are created outside React. */
		const services = {
			ctx: null,
			locale: null,
			translate: fallbackTranslate
		};
