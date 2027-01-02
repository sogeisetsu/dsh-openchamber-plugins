/**
 * Client half of dsh-selection-tools.
 *
 * Contributes a floating selection action, a result card and a Settings page.
 * The dictionary is a package-local chunk loaded on demand, so a normal page
 * load stays small, and its failure degrades the word card only — translation
 * keeps working. Preferences are the only persisted state (this browser
 * profile's localStorage); no selected or translated text is ever stored.
 */
window.__ModuleLoader__.load({
	id: 'dsh-selection-tools',
	factory(require) {
		const React = require('react');
		const NS = 'selectionTools';
		const STORAGE_KEY = 'dsh.selection-tools.settings.v1';
		/** Settings saved before the rename from dsh-selection-reader; migrated once, then the old key is dropped. */
		const LEGACY_STORAGE_KEY = 'dsh.selection-reader.settings.v1';
		/** Provider/model id; exact model ids may themselves contain provider-owned slashes. */
		const AI_MODEL_ID = /^(?!.*(?:^|\/)\.\.?(?:\/|$))[A-Za-z0-9._:-]{1,40}\/(?=.{1,120}$)[A-Za-z0-9._:-]+(?:\/[A-Za-z0-9._:-]+)*$/;
		/** Same-origin Host routes; the Host half owns their paths. */
		const ROUTES = {
			limits: 'selection-tools/limits',
			translate: 'selection-tools/translate',
			aiTranslate: 'selection-tools/ai-translate',
			aiTranslateStream: 'selection-tools/ai-translate/stream',
			models: 'selection-tools/models',
		};
		const DEFAULTS = { accent: 'us', engine: 'auto', targetLanguage: 'zh', offlineDict: true, aiTranslate: false, aiModel: '', quoteMode: 'comment', translate: true };

		const DICTS = {
			en: {
				'translate.add': 'Translate',
				'word.us': 'US', 'word.uk': 'UK', 'word.play': 'Pronounce', 'word.lemma': 'base form',
				'card.title': 'Selection tools',
				'card.close': 'Close',
				'card.translation': 'Machine translation',
				'card.machineZhNote': 'The offline dictionary already provides Chinese meanings; pick another language to see a machine translation.',
				'card.copy': 'Copy', 'card.copied': 'Copied', 'card.retry': 'Retry', 'card.retranslate': 'Retranslate',
				'card.target': 'Target language', 'card.progress': 'Translating {i}/{n}',
				'card.translating': 'Translating…',
				'card.engineService': 'Translation by the built-in service',
				'card.engineMyMemory': 'Translation by MyMemory (free public translation API)',
				'card.engineBing': 'Bing', 'card.engineGoogle': 'Google',
				'card.engineFromFallback': 'Translation by {engine} (fallback)',
				'card.engineServiceVendor': 'Translation by the built-in service ({engine})',
				'card.sourceDict': 'Meanings from the offline dictionary',
				'card.sameAsSource': 'Translation is identical to the source text.',
				'card.error': 'Translation failed', 'card.playing': 'Playing…',
				'card.voiceSystem': 'System voice', 'card.voiceYoudao': 'Youdao voice', 'card.voiceNone': 'No voice available',
				'card.ai': 'AI translation',
				'card.aiConnecting': 'Connecting…', 'card.aiThinking': 'Thinking…', 'card.aiOutputting': 'Writing…',
				'card.aiFailed': 'AI translation failed', 'card.aiRetry': 'Retry AI',
				'card.aiModel': 'Model',
				'card.aiUsage': '{total} tokens · in {input} · out {output}',
				'card.aiUsageNoTotal': 'in {input} · out {output} tokens',
				'card.aiCached': '{count} cached',
				'card.aiReasoning': '{count} reasoning',
				'card.aiReasoningUnreported': 'thinking included',
				'card.aiOffButReasoning': 'requested thinking level off, but the model still returned reasoning content',
				'card.aiOffButReasoningDetail': 'requested thinking level off, but the model still returned reasoning content ({detail})',
				'card.aiEffortMin': 'thinking level sent: {effort}',
				'card.aiEffortNone': 'this route exposes no thinking level, so none was sent',
				'card.aiEffortNoService': 'the llm service is not mounted, so no level could be queried',
				'card.aiEffortFailed': 'thinking-level lookup failed',
				'card.aiUsageTitle': 'Tokens billed for this AI translation; output includes reasoning tokens, cached input is counted separately',
				'settings.title': 'Selection tools', 'settings.accent': 'Default accent',
				'settings.groupTranslate': 'Translation',
				'settings.accentUs': 'American', 'settings.accentUk': 'British', 'settings.engine': 'Engine',
				'settings.engineAuto': 'Auto (MyMemory → Bing → Google)',
				'settings.engineMyMemory': 'MyMemory', 'settings.engineBing': 'Bing', 'settings.engineGoogle': 'Google',
				'settings.target': 'Target language', 'settings.dict': 'Offline dictionary',
				'settings.ai': 'AI translation',
				'settings.aiModel': 'AI model', 'settings.aiModelFollow': 'Follow the conversation model',
				'settings.aiModelSearch': 'Search models', 'settings.aiModelEmpty': 'No models were discovered for this profile',
				'settings.aiModelNote': 'Which model translates the selection. Follow the conversation keeps the current behaviour; a pinned model is used for translation only, so pick one whose lowest thinking level is off when you want to avoid paying for reasoning.',
				'settings.aiNote': 'Sends the selection to a model for translation; a selected word also carries its enclosing paragraph as context. Pick the model in the row below — follow the conversation, or pin one there.',
				'comment.add': 'Comment',
				'quote.native': 'Quote text',
				'settings.quoteMode': 'Quote action',
				'settings.quoteModeComment': 'Comment (staged above the input)',
				'settings.quoteModeNative': 'Native quote (into the input)',
				'settings.quoteModeNote': 'Choose what the selection quote button does. "Comment" stages the quote with your comment above the input and folds it into the message on send. "Native quote" inserts the quote block into the input directly, matching DSH\'s own quote.',
				'settings.translateEnabled': 'Translation',
				'settings.translateNote': 'Turn off to remove the Translate button from the selection bar. The translation options below stay visible but dimmed.',
				'comment.title': 'Quote & comment',
				'comment.placeholder': 'Write a comment about the quoted text…',
				'comment.submit': 'Add', 'comment.cancel': 'Cancel',
				'comment.hint': 'Enter to add · Shift+Enter for a new line · Esc to cancel',
				'comment.dockTitle': 'Comments',
				'comment.edit': 'Edit', 'comment.remove': 'Remove',
				'comment.errorPhase': 'The composer is busy — try again when it is idle.',
				'comment.errorPolluted': 'The draft contains quote-shaped text, so editing is disabled to protect it.',
				'comment.errorUnavailable': 'The composer is not available right now.',
				'comment.broken': 'Unreadable comment',
				'comment.ghost': 'Removed from the input', 'comment.restore': 'Restore',
				'comment.steerFailed': 'Steering the queue failed — use a queue row\'s send button instead',
				'comment.fileAction': 'Comment',
			},
			zh: {
				'translate.add': '翻译',
				'word.us': '美', 'word.uk': '英', 'word.play': '朗读', 'word.lemma': '原形',
				'card.title': '划词工具',
				'card.close': '关闭',
				'card.translation': '机器翻译',
				'card.machineZhNote': '离线词典已提供中文释义；选择其他语言可查看机器翻译。',
				'card.copy': '复制', 'card.copied': '已复制', 'card.retry': '重试', 'card.retranslate': '重译',
				'card.target': '目标语言', 'card.progress': '正在翻译 {i}/{n} 段',
				'card.translating': '正在翻译…',
				'card.engineService': '译文来自内置翻译服务',
				'card.engineMyMemory': '译文来自 MyMemory（免费公开翻译接口）',
				'card.engineBing': '必应翻译', 'card.engineGoogle': '谷歌翻译',
				'card.engineFromFallback': '译文来自{engine}（回落）',
				'card.engineServiceVendor': '译文来自内置翻译服务（{engine}）',
				'card.sourceDict': '释义来自离线词典',
				'card.sameAsSource': '译文与原文相同（这段文字可能不需要翻译）。',
				'card.error': '翻译失败', 'card.playing': '播放中…',
				'card.voiceSystem': '系统语音', 'card.voiceYoudao': '有道语音', 'card.voiceNone': '没有可用语音',
				'card.ai': 'AI 翻译',
				'card.aiConnecting': '正在连接…', 'card.aiThinking': '正在思考…', 'card.aiOutputting': '正在输出…',
				'card.aiFailed': 'AI 翻译失败', 'card.aiRetry': '重试 AI',
				'card.aiModel': '模型',
				'card.aiUsage': '共 {total} tokens · 输入 {input} · 输出 {output}',
				'card.aiUsageNoTotal': '输入 {input} · 输出 {output} tokens',
				'card.aiCached': '缓存 {count}',
				'card.aiReasoning': '其中推理 {count}',
				'card.aiReasoningUnreported': '含思考',
				'card.aiOffButReasoning': '已请求 off，但模型仍返回了推理内容',
				'card.aiOffButReasoningDetail': '已请求 off，但模型仍返回了推理内容（{detail}）',
				'card.aiEffortMin': '已下发思考档：{effort}',
				'card.aiEffortNone': '该模型路由未提供可调思考档，未下发档位',
				'card.aiEffortNoService': 'llm 服务未挂载，无法查询思考档',
				'card.aiEffortFailed': '思考档查询失败',
				'card.aiUsageTitle': '本次 AI 翻译计费的 token；输出含其中推理，缓存命中的输入单独统计',
				'settings.title': '划词工具', 'settings.accent': '默认口音',
				'settings.groupTranslate': '翻译',
				'settings.accentUs': '美音', 'settings.accentUk': '英音', 'settings.engine': '引擎',
				'settings.engineAuto': '自动（MyMemory → 必应 → 谷歌）',
				'settings.engineMyMemory': 'MyMemory', 'settings.engineBing': '必应', 'settings.engineGoogle': '谷歌',
				'settings.target': '目标语言', 'settings.dict': '离线词典',
				'settings.ai': 'AI 翻译',
				'settings.aiModel': 'AI 模型', 'settings.aiModelFollow': '跟随当前对话的模型',
				'settings.aiModelSearch': '搜索模型', 'settings.aiModelEmpty': '当前 profile 未发现可用模型',
				'settings.aiModelNote': '翻译时使用哪个模型。选「跟随当前对话」保持现有行为；固定模型只影响翻译，不影响对话。想省推理费用就选最低思考档为 off 的模型。',
				'settings.aiNote': '把选中文字发给模型翻译；选中单词时还会附带它所在的段落作为语境。用哪个模型在下方选择：跟随当前对话，或固定一个。',
				'comment.add': '评论',
				'quote.native': '引用文本',
				'settings.quoteMode': '引用方式',
				'settings.quoteModeComment': '评论式（暂存到输入框上方）',
				'settings.quoteModeNative': '原生引用（插入输入框）',
				'settings.quoteModeNote': '选择划词后引用按钮的行为。「评论式」把引用和你的评论一起暂存到输入框上方，发送时拼进消息；「原生引用」把引用块直接插入输入框，行为与 DSH 自带引用一致。',
				'settings.translateEnabled': '翻译',
				'settings.translateNote': '关闭后划词浮条不再出现「翻译」按钮，下方翻译相关设置保留但变灰。',
				'comment.title': '引用并评论',
				'comment.placeholder': '写一句关于这段引用的评论…',
				'comment.submit': '添加', 'comment.cancel': '取消',
				'comment.hint': 'Enter 添加 · Shift+Enter 换行 · Esc 取消',
				'comment.dockTitle': '评论',
				'comment.edit': '编辑', 'comment.remove': '删除',
				'comment.errorPhase': '输入框正忙，稍后再试。',
				'comment.errorPolluted': '草稿里有引用样式的文字，为保护内容已停用编辑。',
				'comment.errorUnavailable': '输入框当前不可用。',
				'comment.broken': '无法读取的评论',
				'comment.ghost': '已从输入框移除', 'comment.restore': '恢复',
				'comment.steerFailed': '整队插话失败，可改用队列行右侧的发送按钮',
				'comment.fileAction': '评论',
			},
		};

		/** Interactive states inline style cannot express: hover, focus ring, scrollbar. */
		const CSS = `
.sr-btn{box-sizing:border-box;height:28px;padding:0 10px;border:0;border-radius:6px;
  background:transparent;color:var(--dsw-alias-label-primary);font:inherit;font-size:13px;
  line-height:1;cursor:pointer;transition:background 90ms ease}
.sr-btn:hover:not(:disabled){background:var(--dsw-alias-bg-layer-2)}
.sr-btn:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:1px}
.sr-btn:disabled{opacity:.5;cursor:default}
.sr-btn-primary{background:var(--dsw-alias-bg-layer-2)}
.sr-text-btn{color:var(--dsw-alias-label-secondary)}
.sr-text-btn:hover:not(:disabled){color:var(--dsw-alias-label-primary)}
.sr-icon-btn{width:28px;padding:0;color:var(--dsw-alias-label-secondary);font-size:15px}
.sr-floating{background:var(--dsw-alias-button-floating-fill);border-radius:999px;
  box-shadow:var(--dsw-elevation-panel);font:var(--dsw-font-xs-13);padding:5px 10px;height:auto}
.sr-floating:hover:not(:disabled){background:var(--dsw-alias-button-floating-hover)}
.sr-chip{display:inline-flex;align-items:center;height:26px;padding:0 8px;
  border:1px solid transparent;color:var(--dsw-alias-label-secondary)}
.sr-chip-on{border-color:var(--dsw-alias-border-l1);color:var(--dsw-alias-label-primary)}
.sr-select{display:inline-flex;align-items:center;gap:12px;flex:none;height:36px;padding:0 14px;
  border:none;border-radius:var(--dsw-radius-md);background:var(--dsw-alias-bg-module-platform);
  font:inherit;font-size:14px;line-height:22px;color:var(--dsw-alias-label-primary);cursor:pointer}
@media (hover:hover){.sr-select:hover:not(:disabled){background:var(--dsw-alias-interactive-bg-hover)}}
.sr-select:disabled{opacity:.55;cursor:not-allowed}
.sr-select-chevron{flex:none;display:block}
.sr-select-menu{position:fixed;z-index:1100;box-sizing:border-box;display:flex;flex-direction:column;gap:0;
  width:max-content;min-width:min(144px,calc(100vw - 24px));max-width:min(360px,calc(100vw - 24px));
  max-height:calc(100vh - 24px);overflow-y:auto;padding:4px;border:0;border-radius:var(--dsw-radius-lg);
  background:var(--dsw-menu-surface-fill);-webkit-backdrop-filter:var(--dsw-menu-backdrop-filter);
  backdrop-filter:var(--dsw-menu-backdrop-filter);box-shadow:var(--dsw-elevation-prominent);
  --dsw-elevation-stroke-color:var(--dsw-alias-border-l1);font-size:13px;line-height:20px;
  animation:sr-select-in 40ms ease-out}
.sr-select-item{display:flex;align-items:center;gap:6px;width:100%;min-height:34px;padding:6px 8px;
  border:none;border-radius:var(--dsw-radius-md);background:transparent;cursor:pointer;
  font:inherit;font-size:13px;line-height:20px;color:var(--dsw-alias-label-primary);text-align:left}
@media (hover:hover){.sr-select-item:hover:not(:disabled){background:var(--dsw-alias-interactive-bg-hover)}}
.sr-select-item:focus-visible{background:var(--dsw-alias-interactive-bg-hover);outline:none}
.sr-select-item:disabled{opacity:.4;cursor:not-allowed}
.sr-select-item-label{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.sr-select-item-check{flex:none;width:14px;height:14px;color:var(--dsw-alias-label-primary)}
@keyframes sr-select-in{from{opacity:0}}
@media (prefers-reduced-motion: reduce){.sr-select-menu{animation:none}}
.sr-card{position:relative}
.sr-close{position:absolute;right:6px;top:6px;z-index:1}
.sr-card::-webkit-scrollbar{width:10px}
.sr-card::-webkit-scrollbar-thumb{background:var(--dsw-alias-border-l2);border-radius:5px;
  border:2px solid transparent;background-clip:content-box}
.sr-spin{display:inline-block;width:12px;height:12px;border-radius:50%;
  border:2px solid var(--dsw-alias-border-l2);vertical-align:-2px;margin-right:6px;
  animation:sr-spin 0.9s linear infinite}
.sr-spin-connecting{border-top-color:var(--dsw-alias-state-warn-primary)}
.sr-spin-thinking{border-top-color:var(--dsw-alias-state-business-primary)}
.sr-spin-outputting{border-top-color:var(--dsw-alias-state-success-primary)}
.sr-spin-translating{border-top-color:var(--dsw-alias-brand-primary)}
@keyframes sr-spin{to{transform:rotate(360deg)}}
@media (prefers-reduced-motion: reduce){.sr-spin{animation:none}}
.sr-info{display:inline-flex;align-items:center;justify-content:center;gap:4px;
  box-sizing:border-box;flex:none;width:20px;height:20px;padding:0;border:none;
  border-radius:var(--dsw-radius-sm);background:transparent;
  color:var(--dsw-alias-label-caption);font-size:12px;line-height:18px;cursor:pointer}
@media (hover:hover){.sr-info:hover:not(:disabled){background:var(--dsw-alias-interactive-bg-hover)}}
.sr-info:active:not(:disabled){background:var(--dsw-alias-interactive-bg-active)}
.sr-info:disabled{cursor:not-allowed;opacity:.4}
.sr-tip{display:inline-flex;align-items:safe center;gap:8px;position:fixed;z-index:1100;
  width:max-content;box-sizing:border-box;max-width:min(50vw,calc(100vw - 24px));
  max-height:calc(100vh - 24px);overflow:auto;padding:3px 7px;
  border-radius:var(--dsw-radius-sm);background:var(--dsw-alias-tooltip-bg);
  color:var(--dsw-alias-tooltip-label);font-size:13px;line-height:20px;
  white-space:pre-line;overflow-wrap:break-word;pointer-events:none;
  animation:sr-tooltip-in 150ms var(--ds-ease-in-out)}
.sr-tip[data-pinned]{pointer-events:auto}
.sr-tipLabel{min-width:0}
.sr-tip[data-side='right'],.sr-tip[data-side='left']{transform:translateY(-50%)}
.sr-tip[data-side='bottom']{transform:translateX(-50%)}
.sr-tip[data-side='top']{transform:translate(-50%,-100%)}
@keyframes sr-tooltip-in{from{opacity:0}}
@media (prefers-reduced-motion: reduce){.sr-tip{animation:none}}
.sr-picker{position:relative;display:inline-flex}
.sr-picker-button{display:flex;align-items:center;justify-content:space-between;gap:8px;width:100%;
  text-align:left;cursor:pointer}
.sr-picker-caption{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.sr-picker-caret{flex:0 0 auto;color:var(--dsw-alias-label-secondary)}
.sr-picker-panel{position:fixed;z-index:200;display:flex;flex-direction:column;gap:8px;
  max-height:min(340px,60vh);padding:10px;
  background:var(--dsw-alias-bg-layer-1);border:1px solid var(--dsw-alias-border-l1);border-radius:10px;
  box-shadow:var(--dsw-elevation-panel)}
.sr-search{box-sizing:border-box;flex:0 0 auto;height:34px;padding:0 10px;border-radius:8px;
  border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-1);
  color:var(--dsw-alias-label-primary);font-size:13px;line-height:34px}
.sr-search:focus{outline:none;border-color:var(--dsw-alias-brand-primary)}
.sr-picker-list{min-height:0;overflow-y:auto;padding-right:2px}
.sr-picker-group{position:sticky;top:0;z-index:1;padding:10px 10px 4px;
  background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-secondary);font-size:12px;font-weight:600}
.sr-picker-item{display:block;width:100%;padding:10px;border:0;border-radius:8px;background:transparent;
  color:var(--dsw-alias-label-primary);font-size:13px;line-height:20px;text-align:left;cursor:pointer;
  overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.sr-picker-item + .sr-picker-item{margin-top:2px}
.sr-picker-item:hover{background:var(--dsw-alias-bg-layer-2)}
.sr-picker-item.is-active{background:var(--dsw-alias-bg-layer-2);font-weight:600}
.sr-picker-empty{padding:8px;color:var(--dsw-alias-label-secondary);font-size:12px}
.sr-dock{box-sizing:border-box;display:flex;flex-direction:column;
  width:calc(100% - var(--dsh-composer-side-clearance) * 2 - var(--dsh-composer-dock-inset) * 4);
  max-width:calc(var(--dsh-composer-card-max-width) - var(--dsh-composer-dock-inset) * 4);
  margin:0 auto;padding:6px var(--dsh-composer-dock-inset);
  border:1px solid var(--dsw-alias-border-l1);border-radius:var(--dsw-radius-lg);
  background:var(--dsw-specific-menu);box-shadow:var(--dsw-elevation-panel)}
.sr-dock-head{display:flex;align-items:center;gap:8px;padding:0 2px 4px}
.sr-dock-title{color:var(--dsw-alias-label-secondary);font-size:11px;font-weight:600}
.sr-dock-hint{color:var(--dsw-alias-state-warn-primary);font-size:12px;line-height:18px}
.sr-dock-rows{display:flex;flex-direction:column;max-height:96px;overflow-y:auto;
  scrollbar-gutter:stable;scrollbar-width:thin}
.sr-comment-row{display:flex;align-items:center;gap:6px;flex:none;height:24px;
  min-width:0;overflow:hidden}
.sr-comment-row + .sr-comment-row{border-top:1px solid var(--dsw-alias-border-l1)}
.sr-comment-quote{flex:0 1 auto;max-width:38%;overflow:hidden;text-overflow:ellipsis;
  white-space:nowrap;color:var(--dsw-alias-label-secondary);font-size:12px;line-height:24px}
.sr-comment-sep{flex:none;color:var(--dsw-alias-label-tertiary);font-size:12px}
.sr-comment-text{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;
  white-space:nowrap;color:var(--dsw-alias-label-primary);font-size:12px;line-height:24px}
.sr-comment-ghost{opacity:.55}
.sr-comment-input{box-sizing:border-box;width:100%;margin-top:8px;padding:8px 10px;
  border:1px solid var(--dsw-alias-border-l1);border-radius:8px;resize:vertical;
  background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary);
  font:inherit;font-size:13px;line-height:20px}
.sr-comment-input:focus{outline:none;border-color:var(--dsw-alias-brand-primary)}
.sr-comment-input::placeholder{color:var(--dsw-alias-label-tertiary)}
/* OpenChamber 形态：评论 chip 留在草稿里作为发送载体，但在输入框里彻底不占布局。
   宿主 portal 渲染进 span，因此隐藏 span 本身；失效后果只是 chip 重新可见，
   功能不受影响。 */
[data-composer-chip='selection-tools-comment']{display:none !important}
/* 已发送引用块之间的视觉分割线：纯展示，不进入发给模型的文本。
   只在消息确实被折叠插件裁切（出现未展开的「展开全文」按钮）时隐藏，
   避免块级子元素干扰 -webkit-line-clamp 与溢出判断；折叠容器对每条
   用户消息都存在，不能只按 data-expanded 判断，否则短消息也会被藏线。 */
[data-quote-divider]{display:block;height:0;margin:7px 0;
  border-top:1px solid var(--dsw-alias-border-l3);pointer-events:none}
:has(> [data-slot="conversation.chat.user.before"] > [data-dsh-user-fold]:not([data-expanded="true"]):has(> button[aria-expanded="false"]))
  [data-message-bubble] [data-quote-divider]{display:none}
[data-slot-factory="conversation.user.text"][class*="ellipsis"] [data-quote-divider]{display:none}
`;

		/** One-time move of pre-rename settings to the current storage key. */
		function migrateSettings() {
			try {
				if (localStorage.getItem(STORAGE_KEY) !== null) {
					localStorage.removeItem(LEGACY_STORAGE_KEY);
					return;
				}
				const legacy = localStorage.getItem(LEGACY_STORAGE_KEY);
				if (legacy === null) return;
				localStorage.setItem(STORAGE_KEY, legacy);
				localStorage.removeItem(LEGACY_STORAGE_KEY);
			} catch { /* private mode: keep defaults */ }
		}

		/** Normalize preferences from disk or a settings update with one rule. */
		function normalizeSettings(raw) {
			if (raw === null || typeof raw !== 'object' || Array.isArray(raw)) return { ...DEFAULTS };
			return {
				accent: raw.accent === 'uk' ? 'uk' : 'us',
				engine: ['auto', 'mymemory', 'bing', 'google'].includes(raw.engine) ? raw.engine : 'auto',
				targetLanguage: typeof raw.targetLanguage === 'string' && /^[A-Za-z-]{2,20}$/.test(raw.targetLanguage)
					? raw.targetLanguage : 'zh',
				offlineDict: raw.offlineDict !== false,
				aiTranslate: raw.aiTranslate === true,
				aiModel: typeof raw.aiModel === 'string' && AI_MODEL_ID.test(raw.aiModel.trim()) ? raw.aiModel.trim() : '',
				quoteMode: raw.quoteMode === 'native' ? 'native' : 'comment',
				translate: raw.translate !== false,
			};
		}

		function readSettings() {
			try {
				const raw = localStorage.getItem(STORAGE_KEY);
				if (raw === null) return { ...DEFAULTS };
				return normalizeSettings(JSON.parse(raw));
			} catch {
				return { ...DEFAULTS };
			}
		}

		/** The package stylesheet, owned by the plugin's effect. */
		function installStyles(ctx) {
			try {
				ctx.effect(() => {
					const tag = document.createElement('style');
					tag.dataset.selectionTools = '';
					tag.textContent = CSS;
					document.head.append(tag);
					return () => { tag.remove() };
				}, 'selection-tools: styles');
			} catch {
				// A blocked stylesheet leaves plain but usable controls.
			}
		}

		/**
		 * Translation plus a live-language subscription.
		 *
		 * The local dictionary is authoritative: a stale namespace registration
		 * left by an earlier mount must never degrade a label to its raw key.
		 */
		function createI18n(ctx) {
			try {
				ctx.effect(() => ctx.locale.register(NS, DICTS), 'selection-tools: dictionaries');
			} catch {
				// An already-owned namespace keeps the previous dictionaries usable.
			}
			const activeLocale = () => {
				try {
					const active = ctx.locale.getSnapshot()?.active;
					return typeof active === 'string' ? active : 'en';
				} catch {
					return 'en';
				}
			};
			const t = (key) => {
				const active = activeLocale();
				const dict = DICTS[active] ?? DICTS[active.split('-')[0]] ?? DICTS.en;
				return dict[key] ?? DICTS.en[key] ?? key;
			};
			const onLocaleChange = (listener) => {
				try {
					return ctx.on('locale/change', listener);
				} catch {
					return () => {};
				}
			};
			return { t, onLocaleChange };
		}

		/** Stored preferences plus their subscribers. */
		function createSettingsStore() {
			migrateSettings();
			const current = readSettings();
			const listeners = new Set();
			return {
				get: () => ({ ...current }),
				subscribe(listener) {
					listeners.add(listener);
					return () => listeners.delete(listener);
				},
				update(patch) {
					Object.assign(current, normalizeSettings({ ...current, ...patch }));
					try { localStorage.setItem(STORAGE_KEY, JSON.stringify(current)); } catch { /* private mode */ }
					for (const listener of listeners) listener();
				},
			};
		}

		/** One English word or inflected form, resolved through the generated data. */
		function createLookup(dictionary) {
			return (word) => {
				if (dictionary === null) return null;
				const value = word.trim();
				if (!/^[A-Za-z]+(?:[-'][A-Za-z]+)*$/.test(value)) return null;
				const lower = value.toLowerCase();
				const lemma = dictionary.entries[lower] !== undefined ? lower : (dictionary.inflections[lower] ?? null);
				if (lemma === null || dictionary.entries[lemma] === undefined) return null;
				return { word: value, lemma, entry: dictionary.entries[lemma], ipa: dictionary.ipa[lemma] ?? {} };
			};
		}

		/** One nullable value plus its subscribers; the bar opens it and the overlay renders it. */
		function createValueStore() {
			let current = null;
			const listeners = new Set();
			const publish = (value) => {
				current = value;
				for (const listener of listeners) listener();
			};
			return {
				get: () => current,
				subscribe(listener) {
					listeners.add(listener);
					return () => listeners.delete(listener);
				},
				open: (value) => publish(value),
				close: () => publish(null),
			};
		}

		/** Load one package-local chunk, or null when it cannot be fetched. */
		async function loadChunk(name) {
			try {
				return await require.async(name);
			} catch {
				return null;
			}
		}

		/** Transport used when the network chunk is unavailable: no request leaves. */
		function unavailableTransport() {
			return {
				getLimits: async () => ({ maxTextChars: 4000, translatorAvailable: false }),
				splitText: (text) => [text],
				translateFragment: async () => { throw new Error('selection-tools: network helper unavailable'); },
				aiTranslate: async () => { throw new Error('selection-tools: network helper unavailable'); },
				aiTranslateStream: async () => { throw new Error('selection-tools: network helper unavailable'); },
				getModels: async () => [],
				speak: async () => 'unavailable',
			};
		}

		return {
			inject: ['slots', 'locale', 'uiConversation', 'sessions', 'inputTriggers'],
			async apply(ctx) {
				installStyles(ctx);
				const i18n = createI18n(ctx);
				const settings = createSettingsStore();

				const net = await loadChunk('./client.net.js');
				const dictionary = await loadChunk('./client.dictionary.js');
				const transport = net === null
					? unavailableTransport()
					: { ...net.createNet(ROUTES), speak: net.speak };

				const cardStore = createValueStore();
				const commentStore = createValueStore();
				const api = {
					t: i18n.t,
					onLocaleChange: i18n.onLocaleChange,
					net: transport,
					settings: settings.get,
					subscribe: settings.subscribe,
					updateSettings: settings.update,
					lookup: createLookup(dictionary),
					openCard: cardStore.open,
					openComment: commentStore.open,
				};

				const ui = await require.async('./client.ui.js');
				const cardModule = await require.async('./client.card.js');
				const aiModule = await require.async('./client.ai.js');
				const commentsModule = await require.async('./client.comments.js');
				const shared = { ...ui.SHARED, TARGETS: ui.TARGETS, selectionContext: ui.selectionContext };
				const { SelectionAction, LinkSelectionBar, SettingsSection } = ui.createUI(api);
				const ai = aiModule.createAi(api, ui.SHARED);
				const { ResultOverlay } = cardModule.createCard(api, cardStore, shared, ai);
				const sessions = ctx.get('sessions');
				const sessionsReady = sessions !== null && typeof sessions === 'object' && typeof sessions.scope === 'function' ? sessions : null;
				const ops = commentsModule.createComments({ sessions: sessionsReady });
				const comments = commentsModule.createCommentsUi({ api, shared, sessions: sessionsReady, ops, commentStore });
				commentsModule.createQuoteDivider(ctx);
				const inputTriggers = ctx.get('inputTriggers');
				if (inputTriggers !== null && typeof inputTriggers === 'object' && typeof inputTriggers.registerSource === 'function') {
					ctx.effect(() => inputTriggers.registerSource(commentsModule.createSource()), 'selection-tools: comment reference source');
				}

				ctx.effect(() => ctx.uiConversation.interactions.register({
					id: 'translate',
					onInteraction(request) {
						if (request.trigger !== 'selection') return;
						const value = request.readText();
						if (typeof value !== 'string' || value.trim() === '') return;
						request.open();
					},
				}), 'selection-tools: selection interaction');

				// The floating bar renders only the keyed occupant of the FIRST
				// interaction that calls open(); the built-in quote plugin registers
				// before us and opens for every selection. So we occupy 'quote' at a
				// lower priority and render both actions there, bound to the built-in
				// messageQuotes namespace so the Quote button keeps host copy and
				// language. 'translate' stays as the fallback for profiles without
				// message-quotes, and slot effects restore the original on unload.
				ctx.slots.inject('conversation.chat.text-interaction', () => ctx.slots.register({
					name: 'conversation.chat.text-interaction', key: 'quote', priority: -10, locale: 'messageQuotes',
				}, SelectionAction));
				ctx.slots.inject('conversation.chat.text-interaction', () => ctx.slots.register({
					name: 'conversation.chat.text-interaction', key: 'translate', locale: NS,
				}, SelectionAction));

				// The card lives in shell.overlay, outside the selection surface:
				// the host dismisses that surface on every selectionchange, which
				// would make card text unselectable and close it on any click.
				ctx.slots.inject('shell.overlay', () => ctx.slots.register({
					name: 'shell.overlay', id: 'selection-tools.card', locale: NS,
				}, ResultOverlay));
				ctx.slots.inject('shell.overlay', () => ctx.slots.register({
					name: 'shell.overlay', id: 'selection-tools.comment-editor', locale: NS,
				}, comments.CommentEditor));
				ctx.slots.inject('conversation.input.dock', () => ctx.slots.register({
					name: 'conversation.input.dock', id: 'selection-comments', order: 65,
					label: () => i18n.t('comment.dockTitle'),
				}, comments.CommentsDock));
				ctx.slots.inject('conversation.input.dock', () => ctx.slots.register({
					name: 'conversation.input.dock', id: 'selection-tools.link-selection', order: 64,
					label: () => i18n.t('card.title'),
				}, LinkSelectionBar));
				ctx.slots.inject('sidebar.right.tab.document.actions', () => ctx.slots.register({
					name: 'sidebar.right.tab.document.actions', id: 'selection-tools.file-comment', order: 50,
					label: () => i18n.t('comment.fileAction'),
				}, comments.FileCommentAction));

				ctx.slots.inject('settings.section', () => ctx.slots.register({
					name: 'settings.section', id: 'selection-tools', order: 100,
					label: () => i18n.t('settings.title'),
				}, SettingsSection));
			},
		};
	},
});
