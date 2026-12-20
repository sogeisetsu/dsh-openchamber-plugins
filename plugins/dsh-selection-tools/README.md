# dsh-selection-tools

划词工具：在 DSH 对话正文或 Markdown 文件预览里选中文字，浮条默认出现
「评论」「翻译」两颗按钮；在设置里可以把引用按钮改成与 DSH 一致的「引用文本」，
也可以关闭翻译。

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
| `client.ui.js` | 选区浮条与设置页 | `api`（t / settings / openCard） |
| `client.card.js` | 结果卡：单词卡、翻译卡、overlay 定位与关闭 | `api`、`cardStore`、共享样式、`client.ai.js` 的三个组件 |
| `client.ai.js` | AI 翻译：请求状态、三条带的渲染、token 用量 | `api`、共享样式 |
| `client.comments.js` | 划词评论：草稿记录（chip）编解码、发送时展开、输入框上方评论行、编辑器、Markdown 预览评论/翻译入口与队列整队插话 | `api`、共享样式、`sessions`（每会话输入门面）、`commentStore` |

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

选中文字 →「评论」→ 编辑器（Enter 添加 / Shift+Enter 换行 / Esc 取消 / 使用输入法选字时不误提交）→
评论和引用一起变成草稿里的一条记录（插件内部称为 chip），同时显示在输入框上方的
评论行里（按草稿顺序，每行可就地编辑 ✎、删除 ×）。发送时，每条记录展开为
`> 引用行` + 空行 + `评论`，多条按草稿顺序排列；每条记录末尾带三个换行，让下一条
评论在已发送消息里另起一行，而不是与上一条挤在同一段；你手动输入的文字保持原样。

在助手消息里选中本地文件链接的文字时，DSH 会把这类链接渲染成 `<button>`，内置划词交互
会跳过按钮，因此插件会自行识别这个选区并在选区旁显示同一组「评论」「翻译」按钮；
普通 HTTP(S) 链接仍由 DSH 内置浮条处理。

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
- 对话里的划词手势由 DSH 的 Chat 提供，当前只对 DSH 标记为可划词的消息正文和推理内容生效，
  输入框内选字不会出现按钮。Markdown 文件预览由插件自行捕获选区（只识别
  `data-document-markdown` 区域），不依赖宿主的选区手势；其他文件预览类型暂不支持评论。
- 草稿里出现引用样式的文本（内置引用 chip 或手打的 `> ` 行）时，评论行的就地编辑/删除
  会停用并提示，以免改错内容，见[划词评论](#划词评论)。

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

## 许可证

MIT — 见仓库 [LICENSE](../../LICENSE)。
