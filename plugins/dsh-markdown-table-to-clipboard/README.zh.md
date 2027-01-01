# Markdown 表格复制按钮

[![DSH compatible | 0.4.x (>=0.4.0-rc.1)](https://img.shields.io/badge/DSH_compatible-0.4.x_%28%3E%3D0.4.0--rc.1%29-4D6BFE?style=flat-square&logo=deepseek&logoColor=white)](https://github.com/deepseek-ai/deepseek-harness)

[English](README.md) | 中文

![概览：表格复制按钮与回答页脚计时](docs/overview.zh.png)

在助手回复和右侧边栏 Markdown 文件预览中的每张 Markdown 表格右上角加一个小巧的双按钮工具条：

- **复制** 只复制 **这张表格** 的 Markdown 文本，粘贴到文档、Issue 或表格软件里时不会带上周围的解释文字。
- **复制为图片** 用页面有效背景以及表格自身的字体、颜色、边框和对齐方式，把渲染后的表格画到画布上生成 2 倍 PNG 图片，再写入剪贴板。

每个按钮工作时显示旋转图标，成功后对勾显示 2 秒，剪贴板写入失败时变成叉号。

插件包包含四个组件，各有自己的展示标题、简介和图标：

- `markdown-table-to-clipboard`（包根组件）负责助手回复与侧边栏 Markdown 预览里的表格复制按钮。
- `answer-footer` 为每条已完成的助手回答加一个回答页脚：轮次用时与用量、时钟信息排在一起，格式与 Chat 头部完全一致（整秒，例如 `2m 5s` / `2分5秒`），点击可打开计时明细；旁边还有一个图片按钮，把最终回答复制为 PNG 图片。
- `hide-message-feedback` 在会话偏好中增加一项设置，用来隐藏助手回答下方的点赞与点踩按钮。
- `markdown-table-linebreaks` 在助手回复和右侧边栏 Markdown 预览里，把 Markdown 表格单元格中的字面 `<br>`、`<br/>` 与 `<br />` 标记渲染为换行。

本插件把待办想法 [`todo/table-copy-button.md`](../../todo/table-copy-button.md) 中的表格工具移植到 DSH；参考行为来自 OpenChamber 的 `MarkdownTable` 控件。

## 目录

- [环境要求与兼容性](#环境要求与兼容性)
- [安装](#安装)
- [使用](#使用)
- [设置](#设置)
- [限制与数据安全](#限制与数据安全)
- [工作原理](#工作原理)
- [开发检查](#开发检查)
- [卸载](#卸载)
- [许可证](#许可证)

## 环境要求与兼容性

- DSH `^0.4.0-rc.1`，需使用自带的 Chat 视图（见 `engines.dsh`）。
- 本插件仅有 Client 端：安装或更新都不需要重启 DSH。没有 Host 路由，也不写文件系统；四个组件的 Host 端都是空壳，只为让这个包进入 Client 启动图。唯一持久化的状态是当前浏览器配置的 `localStorage` 中的隐藏反馈偏好。
- DSH 把 Markdown 中的原始 HTML 当字面文本渲染，所以表格单元格换行是对字面 `<br>` 标记做 DOM 后处理，而不是 Markdown 解析功能。如果未来的 DSH 渲染器提供表格级 Markdown 钩子，这个组件可以迁移过去，或者直接移除。
- 回答页脚订阅会话绑定的 `eventSource`（通过惰性解析的 Client `sessions` 服务），把持久化的 Assistant 事件折叠为模型用时、首 token 等待、生成用时和输出 token 计数；当该服务或事件窗口缺失时，在 DSH <= 0.3.0-rc.1 上回退到 Chat 快照的计时与用量。轮次时长本身取自该轮次的 `turn/start` 与 `turn/end` 时间，缺失时回退到 `snapshot.timeline.turns`（DSH <= 0.3.0-rc.1 上为 `snapshot.legacy.turnTimings`）。
- 页脚操作使用 Chat 的 `conversation.chat.assistant-actions` 插槽；没有该插槽的 DSH 版本仍可使用表格按钮。隐藏反馈组件使用 `settings.general.group.display.item` 插槽；没有它的版本仍保留表格与页脚功能。
- 每个子组件行都导出自己的 `locale/*.json` 展示元数据与图标，因此插件页会为每一行显示标题和简介。

## 安装

```sh
dsh plugin --profile <profile> add dsh-markdown-table-to-clipboard@0.6.3
```

也可以从 <https://github.com/sogeisetsu/dsh-openchamber-plugins/releases> 下载发布压缩包，把下载的 `.tgz` 路径传给同一条命令。需要 DSH `^0.4.0-rc.1`；本插件仅有 Client 端，安装或更新都不需要重启 DSH。

## 使用

- 把鼠标悬停在助手回复或右侧边栏 Markdown 文件预览的表格上（或用键盘聚焦到表格），工具条就出现在表格右上角。悬停按钮会显示提示（Markdown 按钮是「点击复制这张表格」，图片按钮是「复制为图片」）。触摸设备上（`hover: none`）按钮常显。
- 点复制图标把表格复制为 Markdown 文本，点图片图标复制为 PNG 图片。两者都在浏览器里根据渲染后的单元格生成，内容不会离开本机。
- 重新生成或流式输出时也安全：回复仍在流式输出（或预览仍在分页加载）时，按钮复制的是当前已渲染的表格。
- 表格单元格里写了字面 `<br>`（或 `<br/>` / `<br />`）时，各段内容分多行显示。行内代码、预格式化文本、按钮和插件自己的工具条里的 `<br>` 保持字面原样。卸载本包后恢复字面标记。
- 每条已完成的助手回答都会在用量信息旁出现页脚：一个带时钟图标的 **用时** 胶囊（英文标签 "Duration"，中文「用时」），格式与 Chat 轮次头部完全一致；它的提示与无障碍名称使用同一个标签。页脚较窄时只隐藏标签，时间依然可读。点击它会打开计时明细。
- 页脚的图片按钮把最终回答复制为 PNG 图片（标题、段落、列表、代码块、表格、公式、图片与行内 SVG），不包含 reasoning 内容、工具调用或插件自己的工具条。导出使用页面有效背景、当前列宽和 2 倍 PNG 画布（接近 16384 px 上限时缩小）。宽表格和长代码会加宽图片而非被裁掉；取不到的图片回退为 alt 文本。行内代码胶囊与文件链接按钮保持按内容自适应的宽高，而不是写死实时布局中的盒子尺寸，因此文字与图标会保持在一起，不会在 SVG 栅格化后换行或溢出。
- 复制按钮在构建克隆和画布期间显示旋转图标，随后闪烁对勾或失败叉号。渲染会在忙碌状态完成一次绘制后才开始，因此旋转图标可见。页脚图片按钮需要最终回答所在的 Chat 位置已挂载；缺少该位置或 `ClipboardItem` 不可用时显示失败叉号。
- 停止、中断和失败的轮次与自带 Chat 头部一样隐藏用时；只有完成且有可渲染回答的轮次才显示。

设计上不覆盖：CSV/TSV 格式、表格下载、reasoning 内容里的表格、工具结果、电子表格/PDF/Office 预览、产品界面和预览浮窗。

## 设置

打开 **设置 → 会话偏好 → 回答的点赞与点踩**，勾选 **隐藏点赞和点踩按钮**，即可隐藏助手页脚里的点赞与点踩控件；取消勾选恢复显示。

- 该偏好保存在当前浏览器配置的 `localStorage` 中，键为 `dsh.markdown-table-to-clipboard.hide-feedback.v1`，默认关闭，修改后立即作用于已渲染和后续回答，不跨设备同步。
- 四个组件的 Client 端都随包的 `client.js` 发布；它们的 Host 端是空操作行。

## 限制与数据安全

插件在浏览器里读取渲染后的 DOM，把 Markdown 文本或 PNG 图片直接写入剪贴板；不上传任何内容，也不使用 Host 路由或文件系统存储。唯一持久化的值是 `localStorage` 中的隐藏反馈偏好。

### 覆盖范围与 DOM 接缝

DSH Chat 契约没有暴露表格级插槽（唯一的 Markdown 位置 `conversation.chat.markdown.fence` 拦截的是代码块围栏），因此 DOM 接缝针对自带的 `0.4.0-rc.1` 源码做了验证：

- 作用范围：最近的 `[data-chat-flow-kind]` 祖先必须是 `assistant-step`（ChatNodeSeat）。用户消息按纯文本渲染（永远不会产生 `<table>`），工具结果位于 `tool-call` 下，因此两者都不会被装饰。
- 预览范围：`[data-document-markdown]` 内的任何 `<table>`——自带侧边栏文档预览用它包住 Markdown 正文。那里的 Markdown 表格会得到同样的两个按钮；电子表格、PDF、Office 和代码预览不使用该渲染器，因此不会被装饰。
- 排除 reasoning：分组位置带 `data-chat-group-part="reasoning"`；未分组的 reasoning 通过紧凑 Markdown 变体（`data-markdown-variant="compact"`）渲染。两者都会跳过。
- 兼容性：模块类名哈希（例如 `tableScroll`）因构建而异，特意不用作选择器。
- 换行：只转换范围内表格单元格里的字面 `<br>`、`<br/>` 与 `<br />` 标记。单元格会被打上标记并应用 `white-space: pre-line`；复制 Markdown 时为单元格换行输出 `<br>`，表格 PNG 在换行处拆行，复制回答的克隆会把标记单元格展开为真正的 `<br>` 节点。不解析任意 Markdown HTML。由于 DSH 把原始 HTML 和解码后的实体放在同一段字面文本里，`&lt;br&gt;` 也会按 `<br>` 处理；行内代码与预格式化文本是让标记原样显示的支持方式。
- 子组件行在插件页里只是展示元数据。只禁用 `markdown-table-linebreaks` 行会移除该组件条目，但不会卸载共享的浏览器扫描；要恢复字面 `<br>` 文本，请卸载或禁用整个 bundle。同理，只禁用 `hide-message-feedback` 会移除组件条目，但 Client 端仍持有该偏好。

如果 DSH 升级改了这些接缝的名字，会软失败——不出现按钮，消息本身不受影响。卸载插件会移除所有插入的 `<caption>`，并恢复被改写的表格单元格 `<br>` 文本。

### 与相似插件的区别

- `dsh-table-copy`（社区）：在 **所有** Markdown 表格上提供悬停工具条，并支持 PNG 图片导出。本插件只处理助手回复与右侧边栏 Markdown 预览，复制 Markdown 文本（保留链接）或 PNG 图片到剪贴板，不提供文件下载或预览界面。
- `dsh-plugin-table-zoom`（社区）：大表格缩放预览浮窗加复制。本插件不增加预览界面。

## 工作原理

仅 Client 端。`document.body` 上的 `MutationObserver`（按 rAF 节流，监听子节点列表与字符数据变化）扫描 assistant-step 位置与侧边栏 Markdown 预览正文里的 `<table>` 元素，把工具条插入 `<caption>`——表格自己的第一个子元素——因此自带渲染器无需包裹或搬动表格，重建后的表格在下一次扫描中重新装饰即可。`<caption>` 吸附固定在右边缘，宽表格横向滚动时按钮依然可达。一个统一的委托点击监听器在这两个界面上分发两种操作：Markdown 走「渲染后的行 → Markdown 文本 → 剪贴板 API，并以临时 textarea 的 `execCommand` 回退」；图片走「计算布局 → 2 倍画布 → PNG blob → 剪贴板 API 图片写入」。

### 序列化规则

与 OpenChamber 的表格复制保持一致：

- 链接保留为 `[label](url)`；行内代码保留反引号。
- 粗体/斜体标记丢弃——单元格按纯文本复制。
- 渲染器有标记时（通过 `align` 属性或内联 `text-align` 样式）保留列对齐（`:---`、`:---:`、`---:`），否则分隔行用普通 `---`。
- 单元格里的 `|` 与 `\` 会转义；连续空白压缩为单个空格，单元格换行则序列化为 `<br>`；`colspan`/`rowspan` 拍平为普通单元格。
- 长短不一的行用空单元格补齐到最宽的一行。

### 复制为图片

图片复制从 Markdown 序列化器读取的同一份渲染 DOM 绘制：

- 列宽、单元格内边距、边框、文本对齐、字体、颜色与页面有效背景都在点击时通过 `getComputedStyle` 读取，因此图片跟随当前主题与自定义字体。
- 行内格式得以保留：粗体/斜体字形、链接颜色与下划线，以及行内代码背景胶囊。文本在单元格内换行：中日韩文字按字断行，拉丁文字按空格断行，超长单词拆分，显式单元格换行另起一行。输出在表格四周留有内边距，且不会画进工具条。
- 输出为 2 倍 PNG（最长边超过 8192 px 时缩小）。单元格是为画布单独测量与换行的，而不是给实时表格截图。
- 写入图片需要 `navigator.clipboard.write` 与 `ClipboardItem`；任一不可用时按钮显示失败叉号。剪贴板项在点击时同步创建，携带一个值为 Promise 的 blob，从而在画布渲染期间保留浏览器的用户激活状态。按钮等待渲染期间显示旋转图标，结束后闪烁对勾或叉号。

### 回答用时与图片复制

回答页脚组件通过自带的 `conversation.chat.assistant-actions` 列表插槽注册（与消息反馈同一位置）。它拿到持久化的 `messageId` 与会话的 `useChat` 选择器，找到最终助手节点的 DOM 键，从 Chat 快照读取该轮次的开始/结束时间戳。复制回答时会克隆该节点，内联计算样式，把用到的 `@font-face` 字体与图片以 data URL 内嵌，移除插件工具条与 reasoning 行，再通过 SVG `foreignObject` 把克隆栅格化到画布上，最后把 PNG 写入剪贴板。

- **用时**：只在已完成且有可渲染回答的轮次显示，格式与自带 Chat 轮次头部完全一致：整秒向下取整，按语言显示单位（`2m 5s` / `2分5秒`，小时仅在非零时出现），同样最少一秒，并像自带头部一样对停止、中断或失败的轮次隐藏。胶囊显示时钟图标、「用时」（英文 "Duration"）标签与数值；它的提示与无障碍名称使用同一标签。页脚较窄时只隐藏标签，时间依然可读。
- **用时明细**：点击用时打开仿用量面板风格的对话框，显示总用时、模型用时（`step/start` → 助手消息之和）、首 token 等待（`step/start` → 首个 token）、生成用时（首个 token → 助手消息）、工具用时（`tool/call` → `tool/result`），以及在该轮所有计时都有记录时显示剩余的其他时间。未记录计时的行（以及不完整的首 token 数据）直接省略，不显示 "Not recorded" / "未记录"；只有模型用时可用时，其子行也会隐藏。显示的整秒从总用时向下取整后的秒数中分配（按小数余数从大到小），因此顶层各行相加等于显示的总用时，且首 token 等待 + 生成用时等于模型用时。每行使用与头部相同的语言单位与取整方式。首 token 等待与生成用时读取会话事件窗口中持久化的 `step/start`、`assistant/attempt` 与 `assistant/message` 事件，与自带统计视图的来源相同。DSH 0.3.0-rc.2 从 Chat 快照移除了 `finalNode.timing`（见 `v0.3.0-rc.2/chat-session-stats` 升级指南），因此快照上也不再有模型用时，且某个 Step 落定时快照还会丢掉实时的首 token 读数。只要该轮每个模型 Step 都带有流式计时，模型用时就显示下面两个缩进子行（首 token 等待与生成用时）；事件窗口不可用时，保留 DSH <= 0.3.0-rc.1 的 Chat 快照计时作为回退。
- **输出速度**：当每个模型 Step 还上报提供方用量时，对话框会增加一条缩进的 `输出速度（TPS）` / `Tokens per second (TPS)` 行，格式如 `45 tok/s`。它用合计的 `usage.outputTokens` 除以合计的首 token → 助手消息生成用时，按自带统计的取整规则（十位及以上取整数，以下保留一位小数）；任何 Step 缺少 token 计数都会隐藏该行。当前来源是持久化事件窗口；Chat 快照中逐 Step 的 `usage` 仅在 DSH <= 0.3.0-rc.1 且事件窗口不可用时回退使用。
- **复制回答为图片**：页脚的图片按钮把最终回答复制为 PNG 图片（标题、段落、列表、代码块、表格、公式、图片与行内 SVG），不包含 reasoning 内容、工具调用或插件自己的工具条。导出使用页面有效背景、当前列宽和 2 倍 PNG 画布（接近 16384 px 上限时缩小）。宽表格和长代码会加宽图片而非被裁掉；取不到的图片回退为 alt 文本。行内代码胶囊与文件链接按钮保持按内容自适应的宽高，而不是写死实时布局中的盒子尺寸，因此文字与图标会保持在一起，不会在 SVG 栅格化后换行或溢出。
- SVG 栅格以 base64 data URL 加载，而不是 blob URL：在桌面端自定义 scheme 的 origin 下，blob URL 可能污染导出画布，导致每次复制在画布编码 PNG 时都失败。
- 按钮显示与表格按钮相同的忙碌旋转图标以及 2 秒对勾 / 失败叉号。渲染在忙碌状态完成一次绘制后才开始，因此克隆与画布构建期间旋转图标可见。它需要最终回答所在的 Chat 位置已挂载；缺少该位置或 `ClipboardItem` 不可用时显示失败叉号。

### 表格单元格换行

`markdown-table-linebreaks` 组件共享这套表格扫描。对这两个界面里每个 `th`/`td` 单元格，它把文本节点中的字面 `<br>` 标记（跳过 `code`、`pre`、按钮、脚本/样式以及插件自己的工具条）替换为换行符，给单元格打上 `data-dsh-mtc-linebreak` 标记，并对标记单元格应用 `white-space: pre-line`。如果流式重新渲染把字面标记带了回来，`characterData` 观察会重新规范化该单元格。清理时精确恢复被改写的文本值并移除标记。这是插件唯一一处修改渲染后 Markdown 文本的地方，而不是只添加自己的 `<caption>` 或工具条；DSH 把原始 Markdown HTML 当字面文本渲染，因此其他 HTML 标签都不会被解释。

## 开发检查

零依赖，在仓库根目录运行：

```sh
node plugins/dsh-markdown-table-to-clipboard/scripts/build-client.mjs --check
node --check plugins/dsh-markdown-table-to-clipboard/client.js
node --check plugins/dsh-markdown-table-to-clipboard/index.js
node plugins/dsh-markdown-table-to-clipboard/scripts/test-serializer.mjs
node plugins/dsh-markdown-table-to-clipboard/scripts/test-linebreaks.mjs
node plugins/dsh-markdown-table-to-clipboard/scripts/check-calls.mjs
```

`client.js` 由 `scripts/build-client.mjs` 按 `src/` 下的有序片段生成（Host 只提供一个脚本，Module Loader 无法解析相对导入）。当 `src/` 与它的 `PARTS` 列表不一致时，构建器拒绝运行；`client.js` 过期时 `--check` 退出 1。修改 `src/` 后重新构建：

```sh
node plugins/dsh-markdown-table-to-clipboard/scripts/build-client.mjs
```

| 片段 | 职责 |
| --- | --- |
| `00-boot.js` | loader 包装、常量、词典 |
| `serializer.js` | 纯序列化器、换行文本辅助、颜色与换行辅助、用时与导出事实 |
| `hide-feedback.js` | 隐藏反馈偏好存储与属性同步 |
| `linebreaks.js` | 表格单元格字面 `<br>` 转换、清理、导出克隆展开 |
| `table-read.js` | 渲染表格/单元格读取与计算样式辅助 |
| `table-png.js` | 表格布局、画布绘制、PNG 剪贴板复制 |
| `answer-export.js` | 整条回答的 DOM 克隆、样式/字体/图片内联、PNG 渲染 |
| `table-toolbar.js` | 表格按钮、装饰、扫描与点击 |
| `answer-footer.js` | 回答用时明细与操作组件 |
| `settings.js` | 会话偏好里的反馈设置行 |
| `plugin.js` | DOM 观察器与模块注册 |

`test-serializer.mjs` 把生成后的 `client.js` 中的纯逻辑段（位于 `BEGIN/END PURE SERIALIZER` 标记之间）提取出来并在 Node 下测试：Markdown 序列化器、针对伪节点的 DOM 遍历、CSS 颜色解析/合成、带样式的文本换行、表格范围判定，以及回答页脚辅助函数（与头部完全一致的用时格式、导出缩放、快照计时事实、紧凑流首 token 解析、输出 token 速度折叠、行内代码/文件链接盒子解冻判定，以及事件窗口计时折叠）。破坏单元格转义会让 3 个用例变红——请保持这一点。

`test-linebreaks.mjs` 用最小伪 DOM 执行 `linebreaks.js` 片段：各种字面 `<br>` 写法、code/pre/button 排除、幂等性、清理恢复与导出克隆展开。

## 卸载

在 **设置 → 插件** 中移除，或用 `plugin_manager` 的 `remove_bundle` 移除 `dsh-markdown-table-to-clipboard`。所有插入的 `<caption>` 都会被删掉，被改写的表格单元格 `<br>` 文本会恢复；隐藏反馈偏好键仍留在 `localStorage` 中，但不再起作用。

## 许可证

MIT — 见仓库 [LICENSE](../../LICENSE)。
