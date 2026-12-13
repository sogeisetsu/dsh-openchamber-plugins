# dsh-selection-tools

划词工具：在 DSH 对话正文里选中文字，浮条上多出「评论」「翻译」两颗按钮。
点开翻译后，单词给出英美音标、中文释义和发音，句子/段落给出中文译文、复制、重译
与切换目标语言。超过服务单次上限的段落会分段翻译并显示进度，失败保留已完成部分。
「评论」把选中的文字和一句评论一起暂存进输入框上方的评论行（不进入输入框），
发送时序列化成引用块加评论，见[划词评论](#划词评论)。

设置里打开 **AI 翻译** 后，**单词卡和翻译卡**底部都会多一颗「AI 翻译」按钮：只有你**再次点击**它，
才会把选中的文字交给一个模型再翻一遍，用于对比机器翻译的措辞；用哪个模型由设置页决定——默认跟随当前对话正在使用的模型，也可以在那里固定一个。
选中的是单个单词时，会把该词**所在的整段（截断到 2000 字符）一并作为上下文**发给模型，
让它据此判断这个词在当前语境里的准确意思。默认关闭，不会自动产生模型调用。

设置页新增 **Selection tools / 划词工具** 一节：默认口音（美/英）、引擎（自动→必应/必应/谷歌）、
目标语言、引用方式、离线词典开关、AI 翻译开关、AI 模型（跟随对话或固定某个模型）。设置通过 `localStorage` 保存，重启 DSH 后仍在；
原文和译文不会写盘。

## 命名与身份

本插件原名 `dsh-selection-reader`，2026-12-13 改为 `dsh-selection-tools`：
功能已超出「划词翻译」，同一颗划词气泡上的「引用并评论」已随 0.5.0 加入。它与下列
同名概念插件无关，仅是同一问题域里的不同实现：`dsh-selection-actions`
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
| `client.ui.js` | 选区浮条与设置页 | `api`（t / settings / openCard） |
| `client.card.js` | 结果卡：单词卡、翻译卡、overlay 定位与关闭 | `api`、`cardStore`、共享样式、`client.ai.js` 的三个组件 |
| `client.ai.js` | AI 翻译：请求状态、三条带的渲染、token 用量 | `api`、共享样式 |
| `client.comments.js` | 划词评论：chip 编解码、发送序列化（codec）、dock 评论行、编辑器 | `api`、共享样式、`sessions`（每会话输入门面）、`commentStore` |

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

选中文字 →「评论」→ 编辑器（Enter 提交 / Shift+Enter 换行 / Esc 取消 / 输入法组合不误提交）→
评论和引用一起变成草稿里的一个引用 chip，同时显示在输入框上方的评论行里（时间顺序，
每行可就地编辑 ✎、删除 ×）。发送时每条 chip 由本插件的 codec 序列化成
`> 引用行` + 空行 + `评论`，多条按草稿顺序、用户主输入在后。

- **草稿即真相**：评论行的数据来自草稿里的 chip（自包含 payload，重载后草稿仍在）。
  chip 在输入框里**彻底隐藏**（`display:none`，OpenChamber 形态：输入框里看不到、
  不占位）。它必须留在草稿里：发送时的序列化逐 chip 进行，删了它这条评论就不会进
  消息。正因不可见，Backspace 碰到它时评论行会变成灰色的「已从输入框移除」幽灵行，
  一键 ↺ 恢复重新入草稿；点 × 确认丢弃的不会再出现。
- **发送语义由宿主管**：发送成功宿主才清空草稿；拒绝/失败/序列化失败全部原样保留。
- **已发送渲染**：`>` 块走宿主内置引用规则（引用卡片），评论部分按普通文本显示。
- **已登记的耦合**：插 chip 走 `sessions.scope(id).get('conversation').input.for(scope)`
  这个 DSH 标注为 wiring 层的服务面（与已装插件 dsh-large-text-paste 同路，机制考证见
  `docs/dsh-reference-chips-from-plugins.md`）。失败模式：DSH 升级改动该面时插入会失败——
  所有调用都有 `typeof` 守卫并退化为「输入框当前不可用」提示，翻译功能不受影响。
- **行级编辑/删除的保护**：坐标换算只在草稿没有引用样式文本时可靠（内置引用 chip 在
  投影里展开成 `> ` 行且不在 occurrences 里）。预检命中时编辑/删除停用并提示，
  宁可不弹、不可删错；插入永远走 caret span，不受此限。
- **文件预览（Markdown）**：在预览正文里选中一段文字，选区上方会浮出「评论」小按钮
  （与对话浮条同款手势），点它打开同一个评论编辑器，暂存进当前会话；Esc 或点别处取消。
  宿主不为预览提供选区手势管线，这一段由插件自管选区捕获（只认 `data-document-markdown`
  区域）。**文件评论自带出处**：payload 记录预览文件的绝对路径，发送时评论前会带一行
  `[评论位置: <文件路径>]`，agent 不需要自己搜索出处；已知限制：行号暂不提供（渲染后的
  Markdown 与源文件行号没有可靠映射），引用原文足以定位。
- **队列的二次回车**：会话运行中、输入框为空且存在排队消息时，按 Enter 会把整个队列
  立刻插进当前 turn（与宿主自带 Ctrl/Cmd+Enter 手势同效）。三道闸防误伤：焦点不在
  composer、焦点在队列行的内联编辑器、或触发菜单开着时都不拦截；输入框有文字、
  有暂存评论、或发送机忙碌时同样放行给宿主。
- **插件被移除后**：草稿里遗留的评论 chip 会变成 invalid 形态；发送会被序列化失败阻断
  并保留草稿，手动 Backspace 删掉这些 chip 即可恢复发送。

## 体积

运行时只加载一个生成的词典 chunk：`client.dictionary.js` 约 5.1 MB（40,000 词中文释义 +
36,181 词英美音标 + 680 条不规则反查）。`data/*.json` 是构建中间产物，已列入
`.gitignore` 且不进入发布包，避免同一份数据在仓库与安装包里各存一遍。

重新生成：

```sh
node plugins/dsh-selection-tools/scripts/build-dict.mjs    # 写 data/*.json（需原始语料）
node plugins/dsh-selection-tools/scripts/build-chunk.mjs   # 折叠成 client.dictionary.js
```


## 许可与数据来源

插件代码 MIT。词典数据由构建脚本从 ECDICT（MIT）与 ipa-dict 生成；其中英音 IPA
源自 ipacards、按 GPL-3.0 分发，因此随包的数据文件整体按 GPL-3.0 提供。
详见 [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md)。

## 已知限制

- 离线词典只覆盖构建脚本选入的常用词；未收录的词会改走翻译服务。
- 有道音频与匿名翻译端点都不是稳定公开 API，可能受网络环境限制；回落路线同样不保证可用。
- AI 翻译会消耗当前模型的 token，并受该模型的上下文/速率限制；长段落只发一次整段，
  不像机器翻译那样分段，所以超长文本可能被模型拒绝或截断。
- 单词卡的上下文取自选区所在的 DOM 块（`p`/`li`/`blockquote` 等）。宿主若把消息渲染成
  更碎片的结构，上下文可能只是半句；取不到时就不发上下文，AI 只按单词本身翻译。
- **新增或修改 Host 路由后必须重启 DSH**；只重载页面只会加载新的 Client 代码，
  旧 Host 实例仍没有该路由，此时会看到 `ROUTE_UNAVAILABLE`。
- 选区手势由宿主 Chat 提供；当前版本只对标记为 text-interaction source 的消息正文/推理区生效，
  输入框内选字不会出现按钮。独立的文件预览面板是否可用取决于宿主是否把它标记为同一类 source。
- 草稿里出现引用样式的文本（内置引用 chip 或手打的 `> ` 行）时，评论行的就地编辑/删除
  会停用并提示；这是坐标换算的硬边界，见[划词评论](#划词评论)。

## 验证状态

已验证（真实输出）：

- `node --check` 通过：`index.js`、`client.js`、`client.ui.js`、`client.card.js`、
  `client.ai.js`、`client.comments.js`、`client.net.js`、
  `client.dictionary.js`、`scripts/build-dict.mjs`、`scripts/build-chunk.mjs`；全部 JSON 可解析。
- `plugin_manager install_bundle` → `application: applied`，无 warning；插件行
  `include:selection-reader`（改名前的旧名，包现名 `dsh-selection-tools`）处于
  `enabled: true / fiberPhase: active`。
- 词典构建：ECDICT 77 万行中选取 40,000 词（3,081,990 B），IPA 36,181 词
  （1,977,309 B），不规则反查 680 条（13,166 B）；`ran→run`、`mice→mouse`、
  `went→go`、`children→child`、`better→good` 均实际命中。
- 单文件行数（2026-12-14 实测）：`client.comments.js` 818、`index.js` 561、`client.js` 530、
  `client.ui.js` 454、`client.card.js` 324、`client.net.js` 321、`client.ai.js` 285
  （生成文件 `client.dictionary.js` 8 行不计）。
- `client.net.js` 用桩跑过：`splitText` 在段落/句子/码元边界切分结果与重构前一致，
  空 `fetch` 环境下 `getLimits` 回落 4000 而不抛错，`createNet`/`speak` 导出完整。
- `postRoute` 用桩跑过四种响应：空 body 404 → `ROUTE_UNAVAILABLE` 且提示重启；
  JSON 错误体 → 透传 `AI_NO_MODEL`；正常 JSON → 返回 `{ text, model }`；
  非 JSON 200 → `AI_FAILED`。请求体确认携带 `text/targetLanguage/sessionId/context`。
- 中英字典键完全对齐（各 42 项，无缺失、无未使用键）；`fromDict`、`word.noDict`、
  `settings.note`、`locale.bind()` 回退链、字符串前缀解析等死路径已删除。
- 分块与清洗用桩验证过：`OUT:`/`NOTE:` 两行、标签同在一行、全角冒号标签、无标签两行、
  无标签一行、标签叠加 Markdown 六种输入，前五种都归一成「译文 + 语境说明」，最后一种
  （无标签且只有一行）无法区分，属预期的降级；星号与反引号在任何一种下都不再出现。
- 用量透传用桩验证过：`{inputTokens:812, outputTokens:96, cacheReadTokens:700}`
  经 `aiTranslate` 原样返回，渲染为「输入 812 · 输出 96 · 缓存 700」。
- 设置页与卡片文字跟随宿主界面语言。
- `data/*.json` 已从版本控制与发布清单移除，包内只剩 5.1 MB 的生成 chunk（原为 9.7 MB）。
- 界面文字不再依赖 `locale` 命名空间是否注册成功：`api.t()` 先按活动语言查本地字典，
  只有本地缺键时才问 `ctx.locale`，避免陈旧注册把标签退化成原始 key（如 `card.translation`）。
- 发音按钮已从卡片标题栏移到音标行右侧，不再与右上角关闭按钮重叠。

已确认（DSH `0.2.2-rc.5` 界面，用户目测）：信息按钮（ⓘ）的形态、悬停/键盘焦点
表现与可见焦点轮廓正常。

已确认（0.5.x 迭代期间，用户在真实界面实测）：划词浮条出现评论/翻译按钮；评论
编辑器、输入框上方评论行、chip 隐藏（输入框无可占位）与幽灵恢复规则；**发送时
序列化在真实消息里跑通**（引用卡片 + 评论完整呈现）；Markdown 预览划词浮标出现
并可打开编辑器，文件评论发送时携带 `[评论位置: <路径>]`；重载后草稿 chip 恢复；
**队列 Enter 手势**（空输入 + 会话运行 + 存在排队 → 整队 steer）——根因是
`event.nativeEvent` 在原生 KeyboardEvent 上不存在导致过滤器每轮抛错，0.5.23 修复、
用户实测通过（steered 队列消息到达运行中的 turn）。

未验证（不冒充通过）：

- **AI 翻译整条链路（开关 → 按钮 → `/ai-translate` → `ctx.llm.stream` → 卡片展示）**
  **尚未在真实界面跑通过任何一次**。首次实测暴露的是路由问题：Host 半新增
  `/selection-reader/ai-translate`（改名前的旧路由名，现为 `/selection-tools/ai-translate`）
  后未重启，客户端拿到空 404 才报解析错误；此后
  客户端改为先读文本再解析，并把该情形报成 `ROUTE_UNAVAILABLE`。重启后的模型调用
  本身仍未经实测。
- 8 条界面验收仍未在真实界面逐条跑通。已实测：设置页出现且选项正常（截图确认）；浮条按钮
  此前因 keyed slot 只渲染首个获胜 interaction 而不显示，已改为占用 `quote` key 渲染双按钮。
- 发音：上一版在媒体 `canplaythrough` 后立刻 `pause()` 并清空 `src`，等于刚就绪就静音；
  已改为「`play()` 成功即保留播放」。**该修复与整轮 UI 重排都尚未经重启后的界面验证。**
- 同源路由 `selection-tools/limits`（当时的旧名 `selection-reader/limits`）在沙箱外用匿名 HTTP 请求得到 401（需要宿主登录 cookie），
  未做端到端翻译请求验证。
- `cordis_inspect_query` 的带 `input` 调用在本会话统一报 `"input" must be an object`，
  无法按原计划用 `Slots.listSubTree({root})` 单独确认 occupant；完整树中该插槽仍显示只有
  `quote`，与「页面未重载」的判断一致。

要完成剩余验收，需要在重载后的 DSH 页面里手动/通过可用浏览器控制逐条操作。
