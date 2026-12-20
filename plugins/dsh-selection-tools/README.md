# dsh-selection-tools

划词工具：在 DSH 对话正文或 Markdown 文件预览里选中文字，浮条默认出现
「评论」「翻译」两颗按钮；在设置里可以把引用按钮改成与 DSH 一致的「引用文本」，
也可以关闭翻译。

中文说明见下；English reference: [`docs/DETAIL.md`](docs/DETAIL.md)，中文详解：
[`docs/DETAIL.zh.md`](docs/DETAIL.zh.md)。

- **评论**：在选区上方打开编辑器，把引用和评论暂存到当前草稿。输入框上方的
  评论列表按草稿顺序显示每条评论，可编辑、删除；在输入框里按 Backspace 删掉
  隐藏的草稿记录时，评论行会变成可恢复的灰色提示。发送时，引用和评论会展开成
  Markdown 引用块并写入消息，详见[划词评论](#划词评论)。
- **翻译**：单词给出英美音标、中文释义和发音；句子/段落给出中文译文、复制、
  重译和切换目标语言。超过单次请求上限的段落会分段翻译并显示进度，失败时保留
  已完成部分。
- **AI 翻译**：在设置里打开后，单词卡和翻译卡底部会出现「AI 翻译」按钮。只有
  再次点击它，才会把选中文字交给模型重翻，用于对比机器翻译的措辞；默认跟随
  当前对话的模型，也可以在设置里固定另一个。选中的是单个单词时，会把所在段落
  （最多 2000 字符）一并作为上下文发给模型，帮助它判断这个词在当前语境中的
  意思。默认关闭，不会自动调用模型。

设置页的 **Selection tools / 划词工具** 一节可以设置引用方式、翻译开关、默认
口音（美/英）、翻译引擎（自动（必应 → 谷歌）/必应/谷歌）、目标语言、离线词典、
AI 翻译开关和 AI 模型（跟随对话或固定某个模型）。设置保存在浏览器的
`localStorage` 中，重启 DSH 后仍在；选中的原文与译文不会写入磁盘。

## 命名与身份

本插件原名 `dsh-selection-reader`，2026-12-13 改为 `dsh-selection-tools`：
功能已超出「划词翻译」，同一颗划词气泡上的「评论」已随 0.5.0 加入，后来又加入
Markdown 预览评论与队列整队插话。它与下列同名概念插件无关，仅是同一问题域里的
不同实现：`dsh-selection-actions`
（npm，ccclosed，划词→引用）、`dsh-selection-kit`（dsh.so 收录）、
`dsh-plugin-quote-comment`（GitHub，hanfang5057-byte）。命名核查于
2026-12-13 完成（npm registry 精确探测 + 公开检索），未发现与本名冲突。

## 安装

```sh
dsh plugin --profile desktop add link:"<插件目录的绝对路径>"
```

在 DSH 里安装完后重启桌面版；Client 改动需要重新加载页面，Host 路由需要重启进程。
开发期用 `link:` 最快；正式交付请按仓库 `AGENTS.md` 的流程改成 `pnpm pack` 后的 tarball 安装。

## 模块划分

八个文件各自只有一个职责，跨文件只靠窄接口通信：

| 文件 | 职责 | 依赖 |
| --- | --- | --- |
| `index.js`（Host） | 五个同源路由；把「翻译协议」「供应商选择」「模型调用」拆成独立函数 | `ctx.webServer`、`ctx.connection`，可选 `ctx.translator` / `ctx.llm` / `ctx.agents` |
| `client.net.js` | 同源 HTTP 与音频播放 | 路由路径由调用方传入，**不写死**任何 URL |
| `client.dictionary.js` | 生成的数据（词条/音标/变形），唯一的知识是数据结构 | 无 |
| `client.js` | 组合：样式、i18n、设置、词典查询、卡片状态、slot 注册 | 上述三者 |
| `client.ui.js` | 选区浮条、链接按钮选区回落、共享选区语境与设置页 | `api`（t / settings / openCard）、可选 `react-dom` portal |
| `client.card.js` | 结果卡：单词卡、翻译卡、overlay 定位与关闭 | `api`、`cardStore`、共享样式、`client.ai.js` 的三个组件 |
| `client.ai.js` | AI 翻译：请求状态、三条带的渲染、token 用量 | `api`、共享样式 |
| `client.comments.js` | 划词评论：草稿记录（chip）编解码、发送时展开、输入框上方评论行、编辑器、Markdown 预览评论/翻译浮条与队列整队插话 | `api`、共享样式与选区语境、`sessions`（每会话输入门面）、`commentStore` |

解耦上的几个具体决定：

- 路由路径只有 `client.js` 一处定义，经 `createNet(routes)` 注入；Host 半仍是路径语义的所有者。
- 翻译结果携带结构化的 `route: { kind, provider }`，UI 直接读字段，不再解析 `'fallback:bing'` 这类字符串前缀。
- 网络辅助与 5 MB 词典分别加载：词典失败只丢单词卡，翻译照常可用；两者互不牵连。
- 浮条与结果卡分属两个 chunk：浮条是宿主频繁 dismiss 的小表面，卡片是 overlay 里的长生命周期对象；
  卡片状态由 `client.js` 的 `cardStore` 持有，两边都只拿到这一个窄令牌。
- Host 半把 `parseRequest` / `providersFor` / `translateWithService` / `translateWithEndpoint` /
  `endpointRequest` / `endpointResult`，以及 AI 侧 `parseAiRequest` / `modelSelectionOf` /
  `aiSystemPrompt` / `runAiTranslation` 拆开，路由处理器只剩「校验 → 调用 → 序列化」。

## 为什么这样写

- **插槽 key**：`conversation.chat.text-interaction` 是 Chat 拥有的 keyed 插槽，
  owner props 是 `trigger / readText / dismiss / clearSelection`。浮条一次只渲染一个
  keyed occupant——第一个调用 `open()` 的 interaction 获胜。内置 `message-quotes`
  先注册且对任何选区都 open，所以单挂 `translate` key 永远不显示。本插件因此同时
  占用 `quote`（`priority: -10`，低于内置的 0 才能 shadow）与 `translate` 两个 key，
  在 `quote` 上渲染「引用文本 + 翻译」两颗按钮。`quote` occupant 绑定内置
  `messageQuotes` 命名空间，引用文案走宿主字典、跟随界面语言；引用动作复刻内置的
  `inputActions.insertQuote`，样式用同一组 `--dsw-alias-button-floating-*` token。
  同 key 必须不同 priority，否则 Loader 报 "already has an entry for key"。
- **结果卡位置**：卡片注册在 `shell.overlay`，不在选区 surface 里。Chat 的选区 surface
  是绝对定位的 `width: max-content`，宿主在每次 `selectionchange` 时 dismiss 它——卡片
  放在里面会导致文字选不中、点非按钮处就消失。overlay 里的卡片自己管定位（按选区矩形、
  视口翻转）与 Esc／点外部关闭，并设 `user-select: text`。卸载时两个槽位 effect 释放，
  内置引用按钮恢复。
- **链接文字选区**：助手消息里的本地文件链接会被 DSH 的 Markdown 渲染成 `<button>`，而
  宿主的划词投影会跳过父元素不是 `CODE` 的按钮，所以选中这类链接文字时宿主不会派发
  交互。插件在 `conversation.input.dock` 中挂一个按会话隔离的监听组件，识别单个链接
  按钮内的选区，并通过 portal 复用 `SelectionAction` 显示「评论」「翻译」；普通 `<a>`
  链接和非链接选区仍由宿主浮条处理。
- **文件预览浮条**：Markdown 文件预览没有宿主的划词管线，`client.comments.js` 自行捕获
  `data-document-markdown` 选区，浮条同时提供评论和翻译；翻译复用与对话划词相同的
  单词卡/翻译卡，评论沿用暂存与文件路径记录。按钮实际渲染后再测量宽度定位，翻译后
  抑制同一选区的浮条在滚动时重新弹出。
- **翻译路线**：静态 Client bundle 不能直接调用 Host service，因此插件 Host 半注册同源路由
  `POST selection-tools/translate` 与 `GET selection-tools/limits`，模型列表与 AI 翻译另走
  `GET selection-tools/models`、`POST selection-tools/ai-translate` 与流式版
  `POST selection-tools/ai-translate/stream`。Handler 调用
  `ctx.translator.resolve/translate`，**不传 sessionId**，因此不会向 Session 日志写原文或译文。
  `translator` 用 `ctx.get()` 取，缺位或报错时回落到 Bing 端点，再回落到 Google 端点；
  付费路线从不启用。响应带 `route` 字段，卡片在回落时明确标注「回落路线」，不静默冒充宿主服务。
- **发音**：有道音频端点 4 秒内没开始播放就回落 `speechSynthesis`；音标和释义不依赖网络。
- **AI 翻译**：开关打开后，卡片底部出现「AI 翻译」，点它才发出请求。Host 半先用
  `ctx.llm.resolveModelInfo(provider, model)` 查该模型的推理档位，有可调档位时取最低档（`efforts[0]`，按文档从低到高排列）
  随调用下发，把预算留给可见译文；无推理元数据、档位为空或查询失败时按原样调用（这类模型的思考过程无法降低），
  该过程永不抛错。成功响应额外携带 `hadReasoning`（是否见过推理分片）与 `effort`（实际下发的最低档，无则为 `undefined`）。
  传输默认走 `POST selection-tools/ai-translate/stream`（SSE：`connected` → 首个推理分片时 `reasoning` →
  首个文本分片时 `text` → 终态 `done { text, model, usage, hadReasoning, effort }` / `error`），请求关闭即中止模型流；
  旧 Host 尚无该路由（空 body，即 `ROUTE_UNAVAILABLE`）或浏览器不支持流时自动回落到 `POST selection-tools/ai-translate`。
  按钮运行期显示转圈 + 阶段文案：「正在连接…」（建连等待）、「正在思考…」（模型在推理）、「正在输出…」（译文在生成），
  `prefers-reduced-motion` 下不转。Host 半先看设置里是否固定了模型；没有固定时用 `ctx.agents.get(sessionId).model.current()` 读当前对话选中的模型，
  读不到再退回 `ctx.agentDefaultModel.currentSelection()`，然后
  `ctx.llm.stream({ provider, model, system, messages })`，只收 `text-delta`、只认
  `finish.kind === 'stop'`。请求只带一句系统指令和一段用户文字，**不经过 Agent 轮次**，
  因此不会向 Session 日志追加消息；返回的 `model` 字段会显示在卡片上，让你知道是哪条路线翻的。
  `ctx.get('llm')` 取不到服务时返回 `AI_UNAVAILABLE`，没有可用模型时返回 `AI_NO_MODEL`（`ctx.llm` 属性写法要求插件声明 inject，本插件不声明，故统一走 `ctx.get`）。
  单词卡把选中词**所在段落**（`closest('p, li, blockquote, …')` 的 `innerText`，截断 2000 字符）
  作为 `context` 一并发送，提示词里明确要求「用上下文判断意思，但只翻译选中的文字」。
- **用量显示**：Host 半读取流里的 `usage` 分片，只保留数值字段（`inputTokens`、`outputTokens`、
  `totalTokens`、`cacheReadTokens`、`cacheWriteTokens`、`reasoningTokens`），原样返回，
  不做任何估算或换算。AI 区块分三条带：标题行（标题 + 模型徽标 + 复制）、正文、用量行
  （独占一行，始终带 `tokens` 字样，如 `共 306 tokens · 输入 127 · 输出 179`，有缓存时
  追加 `缓存 N`，`reasoningTokens > 0` 时再追加 `其中推理 N`；提供方未细分推理数但确有思考分片时显示 `含思考`，
  不编造数字；悬停用量行可见「输出含其中推理」以及本次实际下发的最低思考档（模型无可调档位时说明原因）。
  复制按钮与用量分行，避免看起来像在复制用量。
- **模型选择**：设置页的「AI 模型」是一个可搜索的紧凑选择器（按钮 + 弹出面板），由 Host 的 `GET selection-tools/models` 从 `ctx.llm.listProviders()` / `listModels()` 实时汇总，因此任何 profile 注册的提供方与模型都会自动出现，无需硬编码；首项「跟随当前对话的模型」保持原行为；「AI 翻译」开关关闭时该行整行禁用并置灰，避免配置一个未启用的功能。选定的路由只影响翻译，不影响对话；若该路由已不可用，设置页仍保留原值作为选项，不会静默改写。
- **语境说明分级**：单词卡的提示词要求模型输出**带标签的两行**——`OUT:` 后跟该语境下的译文，
  `NOTE:` 后跟一句简短说明（标签固定英文，避免受目标语言影响）。卡片先按 `NOTE:` 切分并剥掉标签，
  找不到标签时才退回按行切分，因此模型把两句写在同一行也不会让说明混进译文。
  渲染上，译文用 14px 正文，说明降一级到 12px、`label-secondary` 色、上方一条 `border-l1` 浅色实线
  分隔——用户不必读内容就能看出哪句是译文、哪句是语境说明。句子/段落卡走宽松规则：提示词只在
  「译文含糊、领域术语、代码标识符/缩写的含义不明显」时才追加唯一末行 `NOTE:`（标签固定英文，说明用目标语言写一句），
  卡片仅当**最后一行非空行**以 `NOTE:` 开头且两边都有实质文字时才拆出说明，其余一律视为纯译文，行内的 `NOTE:` 永不拆分。
- **Markdown 清洗**：AI 输出在渲染前统一去掉 `**`/`__`/`*`/反引号、标题与列表前缀。提示词已要求
  纯文本，但模型仍会加粗，卡片是纯文本渲染，不清洗就会把星号显示给用户。
- **路由未生效时的表现**：新增 Host 路由必须重启 DSH 才存在。客户端先按文本读响应体，
  空 body 直接报 `ROUTE_UNAVAILABLE` 并提示「restart DSH」，而不是把
  `Unexpected end of JSON input` 这种解析器消息丢给用户。

## 划词评论

选中文字 →「评论」→ 编辑器（Enter 添加 / Shift+Enter 换行 / Esc 取消 / 使用输入法选字时不误提交）→
评论和引用一起变成草稿里的一条记录（插件内部称为 chip），同时显示在输入框上方的
评论行里（按草稿顺序，每行可就地编辑 ✎、删除 ×）。发送时，每条记录展开为
`> 引用行` + 空行 + `评论`，多条按草稿顺序排列；每条记录末尾带三个换行，让下一条
评论在已发送消息里另起一行，而不是与上一条挤在同一段；你手动输入的文字保持原样。

- **草稿是唯一的数据来源**：评论行直接读取草稿里的记录，每条记录自身保存了引用、
  评论和文件路径，所以不需要插件另存一份数据；重载页面后评论行会随草稿自动恢复。
  chip 在输入框里**彻底隐藏**（`display:none`，OpenChamber 形态：输入框里看不到、
  不占位置）。它必须留在草稿里：发送时逐条展开，删了它这条评论就不会进消息。
- **Backspace 误删可恢复**：在输入框里按 Backspace 删掉一条隐藏记录时，评论行会
  变成灰色的「已从输入框移除」提示行，可以点 ↺ 恢复；点 × 确认丢弃的不会再出现。
  草稿被清空（例如发送成功）后不会留下这类恢复行。
- **发送与清空由 DSH 管理**：发送成功宿主才清空草稿；发送被拒绝、失败或记录展开
  失败时，草稿和评论都会原样保留。
- **已发送的显示**：`>` 块按 DSH 内置引用规则显示为引用卡片，评论按普通文本显示。
- **与 DSH 的耦合**：插件通过 `sessions.scope(id).get('conversation').input.for(scope)`
  向输入框插入草稿记录（DSH 把这一层标为 wiring 层，与已装插件 dsh-large-text-paste
  同路；机制考证见 [`docs/dsh-reference-chips-from-plugins.md`](../../docs/dsh-reference-chips-from-plugins.md)）。
  如果 DSH 升级改掉这个接口，插入会失败；相关调用都有 `typeof` 守卫，并退化为
  「输入框当前不可用」提示，翻译功能不受影响。
- **编辑/删除的保护**：草稿里有引用样式的文本（DSH 自带的引用记录或手打的 `> ` 行）时，
  插件无法可靠地把评论行对应到草稿中的位置，因此会停用编辑和删除并提示，宁可不操作
  也不误删；新增评论不受影响。
- **文件预览（Markdown）**：在预览正文里选中一段文字，选区上方会浮出「评论」「翻译」
  两颗小按钮（与对话浮条相同的选中即操作方式；关闭翻译开关后只显示「评论」）。点
  「评论」打开同一个评论编辑器，评论暂存进当前会话；点「翻译」打开与对话划词相同的
  单词卡或翻译卡，单个单词会把所在段落作为语境说明的上下文。Esc 或点别处取消。
  评论记录中包含预览文件的绝对路径，发送时在评论前增加一行
  `[评论位置: <文件路径>]`，agent 不需要自己搜索出处；目前不提供行号，因为渲染后的
  Markdown 与源文件行号没有可靠映射，引用原文足以定位。
- **队列整队插话**：会话运行中、输入框为空且存在排队消息时，在输入框里按 Enter 会把
  整个队列立刻插进当前回合（与 DSH 自带的 Ctrl/Cmd+Enter 效果相同）。为避免误触发，
  焦点不在输入框、正在编辑队列行、触发菜单打开、输入框有文字或暂存评论、发送正在
  进行，或当前会话不支持插话时，按键会照常交给 DSH 处理。
- **插件被移除后**：草稿里遗留的评论记录会变成无法读取的形式；发送会被阻断并保留
  草稿，在输入框里用 Backspace 删掉这些记录即可恢复发送。

## 体积

运行时只加载一个生成的词典 chunk：`client.dictionary.js` 约 5.1 MB（40,000 词中文释义 +
36,181 词英美音标 + 680 条不规则反查）。`data/*.json` 是构建中间产物，已列入
`.gitignore` 且不进入发布包，避免同一份数据在仓库与安装包里各存一遍。

重新生成：

```sh
node plugins/dsh-selection-tools/scripts/build-dict.mjs    # 写 data/*.json（需原始语料）
node plugins/dsh-selection-tools/scripts/build-chunk.mjs   # 折叠成 client.dictionary.js
```


## 已知限制

- 离线词典只覆盖构建脚本选入的常用词；未收录的词会改走翻译服务。
- 有道音频与匿名翻译端点都不是稳定公开 API，可能受网络环境限制；回落路线同样不保证可用。
- AI 翻译会消耗当前模型的 token，并受该模型的上下文/速率限制；长段落只发一次整段，
  不像机器翻译那样分段，所以超长文本可能被模型拒绝或截断。
- 单词卡的上下文取自选区所在的 DOM 块（`p`/`li`/`blockquote` 等）。宿主若把消息渲染成
  更碎片的结构，上下文可能只是半句；取不到时就不发上下文，AI 只按单词本身翻译。
- **新增或修改 Host 路由后必须重启 DSH**；只重载页面只会加载新的 Client 代码，
  旧 Host 实例仍没有该路由，此时会看到 `ROUTE_UNAVAILABLE`。
- 对话里的划词手势主要由 DSH 的 Chat 提供：普通正文和 HTTP(S) 链接走宿主浮条，本地
  文件链接按钮由插件补充识别；输入框内选字不会出现按钮。Markdown 文件预览由插件自行
  捕获选区（只识别 `data-document-markdown` 区域），不依赖宿主的选区手势；其他文件
  预览类型暂不支持评论和翻译。

## 验证状态

当前已核对：

- 包内全部 Host / Client JS 与构建脚本通过 `node --check`，`package.json` 与 locale JSON
  可解析，仓库 `zh-doc-sync` 校验通过。
- 通过 `pnpm pack` 生成 tarball 并用 `plugin_manager` 安装：`application: applied`，
  profile 依赖为 `file:` tarball，`node_modules` 为实际解包目录而非链接；Client 端注册的
  occupant 经 `cordis_inspect` 确认 active。
- 组件级脚本测试覆盖：评论 chip 编解码与发送展开（多条评论分行）、链接按钮选区识别与
  会话隔离、Markdown 预览浮条的评论/翻译按钮、翻译开关与翻译后不重现。
- 用户在真实界面实测通过：引用评论发送后分行（0.5.31）、选中助手消息本地文件链接文字
  出现评论/翻译浮条（0.5.32）、Markdown 文件预览浮条的评论与翻译（0.5.33）。
- 尚未在本次迭代中做真实界面端到端回归：AI 翻译的完整模型调用链路与发音回落链路
  （依赖外部模型与语音端点）。

## 许可与数据来源

插件代码 MIT，见仓库 [LICENSE](../../LICENSE)。词典数据由构建脚本从 ECDICT（MIT）与
ipa-dict 生成；其中英音 IPA 源自 ipacards、按 GPL-3.0 分发，因此随包的数据文件整体按
GPL-3.0 提供。详见 [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md)。
