---
title: 表格上加一个复制按钮，只复制这张表格
status: done
created: 2026-11-15
last_reviewed: 2026-12-19
owner: 我
related:
  - plugins/dsh-markdown-table-to-clipboard/
---

# 表格上加一个复制按钮，只复制这张表格

## 想法

对话里渲染出来的 Markdown 表格，在表格上方/角落加一个复制按钮。点一下只把
**这张表格**复制走（默认 Markdown 文本），不复制整条消息、也不带走表格周围的
解释文字；复制后按钮短暂变成对勾表示成功。这样把表格粘到文档、Issue 或
Excel 里时是干净的表格。

## 为什么重要

- 表格是最常被拿出去复用的内容，但现在要复制只能手工选中整条消息再删掉
  周围文字，或者对着表格重新敲一遍。
- 「只复制表格」能避免把 AI 的解释性段落一起带走。

## 参考实现（OpenChamber，只读参考）

- `openchamber/packages/ui/src/components/chat/markdown/MarkdownTable.tsx`
  —— 表格上方右对齐的工具条 `[data-streamdown="table-controls"]`，包含：
  - 换行开关；
  - **复制下拉**：CSV / TSV / Markdown 三种格式；
  - 下载下拉：CSV / Markdown（本次不要求，可后置）；
  - 复制成功后图标从 `file-copy` 变成 `check`，2 秒后恢复。
- 序列化直接从渲染后的 DOM 读 rows/cells：Markdown 格式转义 `|` 和 `\`，
  链接还原成 `[label](url)`，表头补 `---` 分隔行；CSV/TSV 用 streamdown 的
  `tableDataToCSV` / `tableDataToTSV`。粗体/斜体等行内样式不会被保留（单元格
  按纯文本复制），链接会保留。
- 文案：`markdownRenderer.table.actions.copyTitle` = "Copy table"，成功后用
  代码块的 "Copied"；复制走 `copyTextToClipboard`，失败静默。
- 导出/预览场景（`purpose`）不显示工具条；工具条本身带 `data-export-ignore`，
  导出图片时不会被画进去。

## DSH 侧现状与接入

- DSH 目前表格没有复制按钮；助手消息的 Markdown 由 DSH 客户端渲染（运行时
  模块 `@deepseek-ai/dsh-client-ui-primitives`，插件不能 import），代码块已有
  「复制 → 已复制」按钮（`useClipboardCopy` + `copy`/`copied` 文案 + 图标
  切换），交互可以照它做。
- 关键问题：DSH 有没有公开的 Markdown 组件/表格扩展点？如果没有，插件只能
  做 **DOM 增强**：用 MutationObserver 找到助手消息里的 `table`，包一层工具条
  并注入按钮；复制时从 DOM 序列化 Markdown。好处是只依赖渲染结果、不碰 DSH
  内部；风险是流式渲染、虚拟化重挂载、重复注入和清理。
- 复制实现：`navigator.clipboard.writeText`（DSH 桌面 Electron 与 localhost
  Web 都在安全上下文里），失败时回退到隐藏 textarea + `execCommand`；成功
  切换按钮图标 2 秒，或复用 DSH 现有的 notice/toast 模式。
- 放置：表格右上角浮层（hover 显示或常显）；窄屏/触摸设备要保证可点；不要
  遮挡表头第一行。
- 复制格式：v1 只做 Markdown（「只复制表格」通常就是 Markdown 文本）；v2 再
  加 CSV/TSV（与 OpenChamber 对齐）。
- 范围：先只处理助手回复里的 Markdown 表格；用户消息里的表格、工具结果里
  渲染的表格先不做，避免误注入。
- 流式：表格还在更新时，按钮可用并复制当前渲染内容（OpenChamber 就是直接
  从 DOM 读）；要不要禁用来避免复制到半张表，可以在实现时定。

## 待解决问题

- DSH 是否有官方 Markdown/表格 slot 或组件扩展点（实现前查
  `cordis_inspect_query` 的 Client `Slots` 与 ui-primitives 文档）；没有的话，
  DOM 增强的稳定性和维护成本要接受。
- 表格识别：怎么区分「助手回复的 Markdown 表格」和工具输出/其他界面里的
  表格；用容器属性或插入点判断。
- 序列化保真度：粗体/斜体/行内代码/链接/列对齐在 Markdown 复制时怎么处理
  （OpenChamber 丢弃粗斜体、保留链接、不保留对齐）；是否要保留 `:---:`。
- 去重与生命周期：MutationObserver 对同一表格只注入一次（标记属性/WeakSet），
  卸载/重新渲染时清理，按钮不能被后续复制/导出包含。
- 移动端/触摸设备：hover 显示不适用，需要常显或长按菜单。
- 剪贴板权限与失败提示：桌面与 Web 的差异；失败时给什么反馈。
- 视觉一致性：图标、tooltip、成功态文案复用 DSH 的 i18n 与主题 token。
- 是否顺带做 CSV/TSV 与下载；先把「复制表格（Markdown）」做对。

## 复制为图片（2026-12-16 扩展）

- 同一张表格的工具条加第二个按钮「复制为图片（Copy table as image）」。
  点击后从渲染后的 DOM 读取计算样式，在 2 倍 Canvas 上重绘表格（页面有效
  背景、列宽、字体、颜色、边框、对齐、行内代码背景胶囊、链接颜色/下划线、
  CJK/拉丁文换行），生成 PNG blob 后写入剪贴板。
- 写入走 `navigator.clipboard.write` + `ClipboardItem`；点击时同步创建带
  Promise Blob 的 ClipboardItem，Canvas 异步绘制期间不丢用户激活。
- 不提供图片下载或预览界面；缺少异步剪贴板或 `ClipboardItem` 时按钮显示失败叉号。

## 侧边栏预览支持（2026-12-19 扩展）

- 作用域加上右侧栏 Markdown 文件预览正文 `[data-document-markdown]`：其中渲染出
  的 Markdown 表格同样获得两个按钮，复制 Markdown 文本或 PNG 图片；表格
  （CSV/XLSX）、PDF、Office 与代码预览不加按钮。助手回复作用域与序列化/图片
  绘制逻辑不变。

## 回答用时与整条回答图片（2026-12-19 扩展）

- 通过 Chat 的 `conversation.chat.assistant-actions` 列表插槽注册 React
  组件：读取 `useChat` 快照里的轮次起止时间，按 OpenChamber 的格式（`1.2s` /
  `2m 5s`）在回答页脚显示用时；旁边的图片按钮克隆最终回答的渲染节点、内联
  计算样式、内嵌字体与图片，经 SVG `foreignObject` 栅格化为 PNG 写入剪贴板。
- 不包含 reasoning、工具调用、表格工具条与代码块按钮；宽内容加宽画布，
  取不到的图片回退为 alt 文本。

## 隐藏点赞/点踩按钮（2026-12-19 扩展）

- 新增第二个组件行 `hide-message-feedback`；客户端半在「设置 → 通用」注册
  **回答的点赞与点踩** 一行，勾选「隐藏点赞和点踩按钮」后通过根元素属性与
  CSS 隐藏回答页脚里带 `aria-pressed` 的反馈槽位项，默认不隐藏；偏好存在
  `localStorage` 的 `dsh.markdown-table-to-clipboard.hide-feedback.v1`。

## 组件化与用时明细（2026-12-19 扩展）

- 插件包拆成三个组件行：`markdown-table-to-clipboard`（表格复制）、
  `answer-footer`（用时、明细与回答图片）、`hide-message-feedback`
  （隐藏反馈设置）；每个子路径组件都有自己的 `locale` 标题/简介和图标。
- 回答用时改用官方 Chat 轮次头部的格式与取整规则（向下取整、语言单位、
  最小 1 秒、停止/失败轮次隐藏）；点击用时打开统计对话框，显示总用时、
  模型用时、首 token 等待、生成用时、工具用时与其他时间。

## 实现记录

- 2026-11-15 —— 创建。
- 2026-12-14 —— 已在分支 `feature/markdown-table-to-clipboard` 实现为
  `plugins/dsh-markdown-table-to-clipboard/`（v0.1.0，纯 client）：安装包源码
  证实没有表格级 slot（只有 `markdown.fence` 管代码块），走 DOM 路线。范围键 =
  最近的 `[data-chat-flow-kind]` 祖先为 `assistant-step` 且非 reasoning
  （`data-chat-group-part="reasoning"` / compact 变体排除）；注入用 `<table>`
  内的 `<caption>` 工具条；序列化保留链接与行内代码、粗斜体丢弃、对齐按
  渲染器标记保留。已打包真装（`.tmp/packs` tarball），重启 DSH 后生效；活 DOM
  视觉效果待重启后由用户确认。
- 2026-12-14 —— 0.1.1 补上按钮悬停提示（「点击复制这张表格」）；已合并到
  `main` 并推送，bundle tag `dsh-markdown-table-to-clipboard-v0.1.1`。
- 2026-12-16 —— 0.1.3 增加「复制为图片」按钮：Canvas 2 倍重绘渲染表格并
  以 PNG 写入剪贴板；纯函数区补了颜色解析/合成与样式化换行测试；文案、
  README、DETAIL 中英文与插件元数据同步更新。
- 2026-12-19 —— 0.2.0 支持侧边栏 Markdown 文件预览里的表格（复制 Markdown
  文本或 PNG 图片）；作用域判断抽成纯函数并补了单测；README、DETAIL、语言
  元数据、根 README 与中英文 CHANGELOG 同步。
- 2026-12-19 —— 0.3.0 增加回答页脚组件：OpenChamber 格式的回答用时与
  「复制回答为图片」按钮；补了用时/缩放/快照事实纯函数测试，更新文档与
  中英文 CHANGELOG。
- 2026-12-19 —— 0.4.0 修复回答图片复制失败（SVG 栅格由 blob URL 改为
  base64 data URL，避免污染 Canvas）；新增 `hide-message-feedback` 组件与
  隐藏点赞/点踩按钮的常规设置；文档与中英文 CHANGELOG 同步。
- 2026-12-19 —— 0.5.0 拆分为三个带简介和图标的组件；用时格式与官方头部
  对齐并支持点击查看用时明细；文档与中英文 CHANGELOG 同步。
