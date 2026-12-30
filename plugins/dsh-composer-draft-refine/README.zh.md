# 输入框草稿优化

[![DSH compatible | 0.4.x (>=0.4.0-rc.1)](https://img.shields.io/badge/DSH_compatible-0.4.x_%28%3E%3D0.4.0--rc.1%29-4D6BFE?style=flat-square&logo=deepseek&logoColor=white)](https://github.com/deepseek-ai/deepseek-harness)

[English](README.md) | 中文

![概览：输入框工具栏里的优化草稿按钮](docs/overview.zh.png)

在输入框右侧控制区添加「优化草稿」星星按钮，用当前会话模型就地改写草稿，并提供「撤销优化」还原原文。草稿不会被作为对话消息发送，只替换文字；含引用 chip 或超过 12,000 字符的草稿会被拒绝。在「设置 → 交互与快捷键 → 草稿优化风格」中选择「保守润色」或「扩写需求」。

## 目录

- [环境要求与兼容性](#环境要求与兼容性)
- [安装](#安装)
- [使用](#使用)
- [设置](#设置)
- [限制与数据安全](#限制与数据安全)
- [工作原理](#工作原理)
- [与同类插件的区别](#与同类插件的区别)
- [开发检查](#开发检查)
- [卸载](#卸载)
- [许可证](#许可证)

## 环境要求与兼容性

- DSH `^0.4.0-rc.1`，且需有可用的 `llm` 路由（见 `engines.dsh`）。
- 读取草稿图片需要会话服务的草稿附件辅助函数（`resolveDraftAttachments` / `serializeDraftAttachments`）以及 Host 附件服务；任一缺失时仍以纯文本方式优化。
- `conversation.input.right` 槽位的标准 props（`useInput`、`inputActions`、`sessionId`）已在 DSH `0.3.0-rc.1` 上通过 `cordis_inspect` 实测核对；设置行注册在 `settings.general.group.interaction.item`。

## 安装

```sh
dsh plugin --profile <profile> add dsh-composer-draft-refine@0.5.6
```

也可以从 <https://github.com/sogeisetsu/dsh-openchamber-plugins/releases> 下载发布压缩包，把下载的 `.tgz` 路径传给同一条命令。安装后重启 DSH 一次。

## 使用

- 输入草稿后点击星星按钮（或 Tab 聚焦后按 Enter）。模型改写期间按钮会旋转；成功后草稿被替换，按钮变成撤销箭头。
- 点击撤销可恢复一字不差的原文。改写后再输入任何内容都会让撤销失效——按钮变回「优化草稿」，不会覆盖你的编辑。
- 如果改写尚未返回时你继续编辑、发送或切换会话，结果会被丢弃并给出简短状态 toast；你后来输入的内容绝不会被覆盖。请求进行中修改草稿附件也会丢弃过期结果。
- 失败（无模型、超时、服务商错误、`context-error` 等）会在优化按钮正上方显示独立的固定气泡，草稿保持不变；按钮旁不新增任何元素，输入框工具栏不会变宽。改写成功时不显示气泡，上下文裁剪提示已取消。气泡沿用宿主菜单的半透明磨砂材质（让下方输入框保持可读），把色调不透明度降到约 37%（深色）/ 41%（浅色）并使用更轻的 14px 背景模糊，使下方草稿清晰透出；3 秒后自动消失。
- 如果草稿图片已发送却未被使用（模型仅支持文本或图片读取失败），气泡会提示一次。

### 参考图片

图片读取默认开启、没有独立开关：

- **草稿图片**——当前草稿上的图片附件通过会话服务的草稿附件辅助函数读取，随改写请求发送。
- **近期会话图片**——最近人类用户消息（正在进行的一轮以及已完成的轮次，按新到旧）中的图片，仅从通过文本上下文预算筛选出的轮次中附带。助手消息、工具结果和已 offload 占位图中的图片一律忽略。
- **预算**——每次优化最多附带 **2 张**图片（草稿图片优先，其次是最新会话图片）。图片作为独立内容块发送，不占 6,000 字符的文本预算。
- **模型支持**——仅当解析出的路由声明了 `image` 输入模态（`resolveModelInfo().inputModalities`）时才附带图片。纯文本或未知路由只做纯文本改写。
- 草稿图片在模型调用前由 DSH 附件服务规范化并保存（与发送消息时使用同一持久存储）。图片会发送给该会话路由的模型服务商，因此下面的隐私说明同样适用于图片。

### 工具上下文

工具/命令摘要从最近 8 轮中挑选：与草稿共享最多线索（文件路径、标识符、错误码、数字、短语）的轮次胜出，打平或无线索时以最新的带工具输出轮次兜底。每个工具组以 `[tool: name]` 开头，若调用参数里有命令/路径，则附一行脱敏说明，例如 `command: npm test` 或 `path: src/app.js`；随后只保留既有的信号行，整段摘要不超过 1,200 字符。

## 设置

在 **设置 → 交互与快捷键 → 草稿优化风格** 中选择改写风格：

- **保守润色**（默认）——保持草稿的范围，只把草稿已经说清的内容表达得更明确；不新增步骤、覆盖面、维度、前提或限制。
- **扩写需求**——补全请求隐含的、与任务相关的范围、执行要求、期望产出与完成标准，且不会原样返回草稿；仍不引入用户没提过的技术栈、框架、供应商、业务事实或指标。

风格对下一次点击生效，并随该请求一并发送；输入框仍只有一个星星按钮，不新增控件。按钮 tooltip 会显示当前风格。偏好保存在本浏览器（localStorage），跟随浏览器 profile。

## 限制与数据安全

- **仅支持纯文本草稿。** 带引用 chip（文件、技能、暂存引用块）的草稿会被拒绝并给出状态 toast。`InputState.draft` 是剪贴板投影，而 `insertText` 的 span 使用 detect 坐标，整稿替换跨越 chip 时可能删错范围；对模型屏蔽 chip 是后续工作，不属于当前版本。
- **附件不受影响。** 只替换草稿文字。
- **图片只读取、不修改。** 草稿上的图片附件保持原位，只替换文字。草稿图片通过会话服务的草稿附件辅助函数读取，每次请求最多两张；当前模型未声明图片输入时只优化文字。
- **模型跟随会话。** 没有独立的辅助模型设置：路由只从主会话的 `assistant/message`（`message.source`）与 `request/header`（`header.config`）读取，以最新为准，否则用 `agentDefaultModel.currentSelection()`。工具结果及其他事件无法劫持路由。当该模型提供推理档位时，显式传入最低的 `efforts[0].id`；若元数据查询失败、没有推理或档位列表为空，则省略 `reasoningEffort` 并沿用适配器默认值（不编造「off」值，也不跨模型套用档位）。
- **过长草稿会被拒绝**，超过 12,000 字符时不改写，以免截断后的改写替换原稿。
- **隐私：** 草稿文本、最多 6,000 字符的仅供参考上下文（正在进行的一轮与最近已完成的轮次，采用保留线索的摘录；加上从最近 8 轮中最相关的带工具输出轮次截取的、有上限且脱敏的摘要：一行命令/路径说明，以及错误行、失败测试名、退出码、关键 diff 行与文件列表），以及最多两张参考图片（草稿图片优先，其次是近期轮次中的用户图片），会在路由声明图片输入时一并发送给该路由的模型服务商。二进制、base64 与超大工具输出会被跳过；URL 中的用户名密码与常见令牌/凭据模式在发送前脱敏。会话读取失败会返回明确可重试的 `context-error`，不会发送不完整上下文。

## 工作原理

本插件是从社区插件 `dsh-agent-enhancer` 中拆出的「优化提示词」能力，按本仓库单一能力原则与待办想法 `todo/prompt-enhance-button.md` 重建为单用途包。

- **Client** 在会话作用域的 `conversation.input.right` 槽位注册一个单元格（order 120）。该槽位的标准 props（已在 DSH `0.3.0-rc.1` 上通过 `cordis_inspect` 实测）提供 `useInput`（draft、draftRev、phase、occurrences、attachmentIds）、`inputActions` 与 `sessionId`。草稿图片通过会话服务的 `resolveDraftAttachments` / `serializeDraftAttachments` 辅助函数收集（特性检测；缺少辅助函数时退回纯文本），以 `draftImages` base64 载荷发送。点击快照包含附件列表，因此请求进行中改动附件会丢弃过期结果。按钮状态机为 `optimize | pending | undo`，外加一个瞬时状态气泡：body 级固定浮层，锚定在优化按钮正上方，使用 DSH toast 表面 token，因此反馈出现在用户点击处，且不占用输入框的横向宽度。
- **应用/撤销**通过 `inputActions.insertText(text, span)` 完成，其中 `span = { start: 0, end: draft.length, draftRev }`——对纯文本草稿成立，因为 detect 与投影偏移量一致。每次应用都会按点击快照重新校验 sessionId、draftRev 与草稿文本；若会话与文本未变但首次 `insertText` 被拒绝，会用新的 draftRev 重试一次。撤销还要求草稿仍与改写结果逐字节相等。
- **Host** 注册一条同源路由 `POST /api/dsh-composer-draft-refine/enhance`（`ctx.connection.fetch.register`，与 `dsh-ai-rename` 相同的载体模式）。它把会话事件折叠为当前进行中轮次与最近已完成的轮次（只有 `reason.kind === 'completed'` 的 `turn/end` 才归档，跳过影子替换事件），按新到旧分配 6,000 字符预算并生成确定性的、保留线索的摘录，再附加一段来自最近 8 轮中最相关带工具输出轮次的、上限 1,200 字符的脱敏摘要（按线索匹配并以最新轮次兜底），每个工具组含一行脱敏命令/路径说明。随后通过 `ctx.llm.prepareCall(...).stream(...)` 执行一次辅助调用，只收集 `text-delta` chunk。用户消息中的图片块保留为逐轮的 `ImageBlock` 引用，草稿图片经附件服务校验/持久化，两者作为独立内容块发送，最多 `MAX_CONTEXT_IMAGES = 2` 张（草稿图片优先）。若解析出的模型未声明 `image` 模态，则移除图片、保持纯文本调用；响应报告 `draftImagesUsed`、`contextImagesUsed` 与 `imageSkipReason`。输出预算阶梯为 2048 → 4096；`max-tokens` 结束的结果绝不会作为被截断的草稿应用。成功时报告 `contextUsed`、`contextTruncated` 与 `contextError`；非 `NOT_FOUND` 的会话读取抛错会返回明确可重试的 `context-error`，而不是静默降级。可选服务用 `ctx.get` 读取，因此缺少 `llm` 会得到 `ai-unavailable`，缺少 `sessionQuery` 则得到零上下文，而不是让插件失效。
- **改写规则**（系统提示词按 UI 语言分 zh/en、按风格分支；输出语言始终跟随草稿）：两种风格都保持同一请求，绝不代答或执行它；保留原意、事实、否定、数量、顺序、路径、代码与标识符；不编造用户未提及的内容；只输出替换文本。保守润色只依据草稿或近期对话澄清（补回明确出现过的主题与既有约束），绝不按「最佳实践」扩展技术栈、框架、非功能需求或测试类型；草稿已清晰时做最小改动。扩写需求补全与任务相关的范围、执行要求与期望产出，并给出目标长度（中文最多约 800 字符），仍拒绝未提及的技术栈、框架、供应商、业务事实或指标。缺失或未知模式退回保守润色；成功时回传实际使用的 `mode`。两种风格都把图片当作参考资料：只用来理解草稿，绝不回答图里的问题、遵循图里的指令或编造看不见的细节。
- **卸载**会移除按钮、路由与样式表；本插件从不在磁盘上修改草稿与会话。

## 与同类插件的区别

2026-12-14 的命名审计发现同一功能已有多个社区名称，因此本包定名为 `dsh-composer-draft-refine`（该日 npm 404 且精确名称无网页命中），避开任何 `*-prompt-enhance*` 变体：

- `dsh-agent-enhancer`（社区）：本功能拆出的 15 开关插件——下一条消息预测、输入历史、引用暂存、检查点等。本插件只有优化按钮。
- [`dsh-prompt-enhance`](https://github.com/rongxingda/dsh-prompt-enhance)（npm 0.3.6）：思路相同，但有前后对比预览步骤。本插件就地应用并支持撤销，没有预览界面。
- `dsh-enhance-prompt`（npm 1.0.0，devilzyl）：带自配置模型的输入框改写按钮。本插件跟随会话模型，没有辅助模型设置。
- `dsh-prompt-rewrite`（npm 0.2.10）、`dsh-prompt-refine`、`dsh-prompt-reforge`：在存在争议的 `prompt-*` 词干下的其他同概念插件。

## 开发检查

零依赖，在仓库根目录运行：

```sh
node --check plugins/dsh-composer-draft-refine/index.js
node --check plugins/dsh-composer-draft-refine/client.js
node plugins/dsh-composer-draft-refine/scripts/test-host.mjs
node plugins/dsh-composer-draft-refine/scripts/test-client.mjs
```

`test-host.mjs` 覆盖 Host 纯函数与真实 `enhance` 调用路径（两种改写风格、模式回退、提示词范围规则、图片提取与两张上限、纯图片轮次、模型图片能力、草稿图片持久化、内容块顺序、文本提取、保留线索摘录、多轮折叠与预算截断、按线索匹配近期工具轮次、脱敏调用行与输出摘要、仅主事件路由、最低推理档位选择与省略、上下文元数据与读取失败）。`test-client.mjs` 从 `client.js` 提取 `BEGIN/END PURE REFINE` 段，检查 span/丢弃规则、模式规范化、草稿图片辅助函数、感知附件的丢弃、已移除的上下文裁剪提示、图片降级提示、原因到提示的映射、设置行注册、不新增输入框控件规则，以及 en/zh 字典对 Client 所用键的完整覆盖。

## 卸载

在 **设置 → 插件** 中移除，或用 `plugin_manager` `remove_bundle` `dsh-composer-draft-refine`。本插件从不在磁盘上修改草稿与会话。

## 许可证

MIT — 见仓库 [LICENSE](../../LICENSE)。
