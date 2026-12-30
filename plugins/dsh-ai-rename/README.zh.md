# dsh-ai-rename

[![DSH compatible | 0.4.x (>=0.4.0-rc.1)](https://img.shields.io/badge/DSH_compatible-0.4.x_%28%3E%3D0.4.0--rc.1%29-4D6BFE?style=flat-square&logo=deepseek&logoColor=white)](https://github.com/deepseek-ai/deepseek-harness)

[English](README.md) | 中文

![概览：侧边栏会话菜单里的 AI 重命名](docs/overview.zh.png)

在侧栏会话菜单加入「AI 重命名」，行右键与行的 ⋯ 按钮共用同一入口。它取最近三个轮次（包含已记录用户消息的进行中轮次），再从更早历史随机抽取两条生成简短标题，并以用户重命名的形式写回。只会修改标题，会话内容不变；生成失败时保留原标题。

## 目录

- [环境要求与兼容性](#环境要求与兼容性)
- [安装](#安装)
- [使用](#使用)
- [限制与数据安全](#限制与数据安全)
- [工作原理](#工作原理)
- [开发检查](#开发检查)
- [卸载](#卸载)
- [许可证](#许可证)

## 环境要求与兼容性

- DSH `^0.4.0-rc.1`，需要自带的右键菜单服务（`@deepseek-ai/dsh-client-ui-context-menu`）、会话标题服务，以及 Host 的 `sessionQuery`、`llm` 和 `agentDefaultModel` 服务。
- 仅支持 Web/Desktop：侧栏菜单行和进度标记需要 Client 半边。
- 会话必须有可用的模型路由（见[限制与数据安全](#限制与数据安全)）；若无法解析，菜单项会带提示禁用，不会发起模型调用。
- 运行时 API 均对照下文[使用的运行时 API](#使用的运行时-api均取自已安装的-dsh)中列出的已安装 DSH 源码核对；轮次折叠、抽样、状态与生成由 `tests/rename.test.mjs` 覆盖。尚未在真实界面直接观察的路径列在[未验证项](#未验证项)中。

## 安装

```sh
dsh plugin --profile <profile> add dsh-ai-rename@0.2.16
```

也可以从 <https://github.com/sogeisetsu/dsh-openchamber-plugins/releases> 下载发布压缩包，把下载的 `.tgz` 路径传给同一条命令。安装后重启 DSH 一次。

## 使用

- 右键点击会话行或按行的 `⋯` 按钮，选择 **AI 重命名**。
- 打开菜单时，插件会检查会话是否有可用于命名的轮次（已完成轮次，或已经记录了用户消息的进行中轮次），以及是否有可用的模型路由。重命名进行中时菜单行显示「正在 AI 重命名…」，不可用时显示本地化原因提示。
- 确认后生成符合会话主要语言的简短标题，并以「用户重命名」写回；会话内容本身不会被修改。生成失败时保留原标题不变，并显示本地化 toast。
- 不需要等回复结束：只要刚发送的用户消息已经记录在一个尚未收到 `turn/end` 的轮次里，AI 重命名就能把它当作最新的轮次使用。
- 同一会话同时发起多次重命名时，以最新一次为准：较早的请求会被中止，其结果丢弃。
- 重命名进行中时，侧栏行显示一枚呼吸的品牌色星光——刻意区别于行自身运行状态所用的灰色旋转环——随后是绿色对勾或红色叉。标记出现的位置：安静行显示在行首单元格；行自身状态点占用该位置时（模型流式输出、等待批准/提问、未读停止）显示在行尾座位；行悬停卡里则以一行带文字的说明呈现。行尾的绘制比行首大一圈并带柔和的品牌光晕，成功与失败都保留本地化的 tooltip/aria-label，悬停卡里则用文字写明状态。
- 顶部横幅（`正在 AI 重命名…`）在 shell overlay 中确认启动，使用与 DSH toast 相同的表面 token。生成落定（或满四秒，以先到者为准）后立即移除，因此一秒内结束的生成不会留下过期提示。菜单服务的通知（`ctx.contextMenus.notify`）没有关闭 API，所以这里用 overlay 条目而非内置 toast。

## 限制与数据安全

- **模型**：没有可验证的独立「小模型」配置。插件跟随最近一条助手消息的服务商/模型，其次是会话的 `request/header` 路由，最后是 DSH 配置的默认模型（`agentDefaultModel.currentSelection()`）。若全部无法解析，菜单项会带提示禁用，不会发起模型调用。
- **进行中的轮次**：可用性探测与标题生成在尾部的开放轮次一记录用户消息就开始，不等待 `turn/end`。消息若在驱动开始其步骤前仍处于排队状态，就还不是 `user/message` 事件，会在该步骤开始时变为可用；尚未开始（或没有用户/助手文本）的轮次仍报告 `no-turns`。
- **并发**：`index.js`（`generate`）中维护单调递增的 `runId` 和按会话隔离的 `AbortController`。新一次运行会中止旧运行，过期结果不会到达 `applyTitle`；Client 也会忽略 `runId` 已不匹配的响应。
- **失败**：只有在产生非空、清洗后的标题后才会应用标题。更早的失败都保留原标题并显示本地化 toast，等待状态如上投影到行与悬停卡。失败按原因分别报告——`no-turns`、`no-model`、`not-found`、`token-limit`、`provider-error`、`empty-output`、`timeout`——各有本地化消息，而不是笼统的「暂时不可用」。最近一次失败记录在 `<dshHome>/plugin-data/dsh-ai-rename/last-error.json`（路由、结束原因、chunk 类型、错误消息；绝不含会话文本）。
- **可用性**：状态探测只在菜单打开时运行；若探测缓慢或失败，动作仍保持可用，不会消失。
- **范围**：仅 Web/Desktop（需要 Client 半边）。只改标题；会话、内容与分叉都不受影响。

### 未验证项

- 冷会话的重命名路径（`ctx.sessionController.rename`）尚未在未打开的会话上实测；在线会话使用 `ctx.sessionTitle.rename`。
- 在正在运行的 Desktop 界面里、回复仍在流式输出时点击「AI 重命名」尚未直接观察；折叠、状态探测与生成路径由 `tests/rename.test.mjs` 覆盖。
- 跨服务商的模型行为只按会话实际使用的路由测试；若路由对应的服务商后来被移除，会表现为 `provider-error`。

## 工作原理

### 轮次抽样（硬性要求）

`index.js` → `selectTitleTurns(turns, random)`：

1. 保留**最近三个**轮次（`turns.slice(-3)`）。尚未收到 `turn/end` 的尾部轮次，只要已包含人类 `user/message` 或助手文本，就会占其中一个位置，因此刚发送的消息在回复仍在流式输出时即可使用。
2. 只从**更早**的轮次（`turns.slice(0, length - 3)`）中做 Fisher–Yates 洗牌，取**两条**——不足则少取。
3. 按轮次编号去重，并按日志顺序排序。

这既不是「只取最后三条」，也不是「整段会话」。`readTitleTurns()` 把日志折叠为由 `turn/end` 结束的轮次，加上已含用户或助手文本的尾部开放轮次；它跳过合成的 `user/message` 上下文，并保留每轮最终的助手文本。该辅助函数是导出的纯函数，便于用注入的 `random()` 源对抽样做单元测试。提示词收到的正是这五条（或更少）轮次以及当前标题。

### 措辞、预算与清洗

系统提示词改编自 OpenChamber `sessionTitle.ts`：一行纯文本，2–4 个词 / ≤40 字符，明确写出会话的主要语言（根据最多最近三条人类消息的 `Output language: …`），不以动词或 `-ing` 开头，不含路径、文件名、提交哈希或 issue 编号，并以一句点明所推进工作的话收尾。

**Token 预算（实测，非猜测）。** 对真实服务商的探测显示，推理模型会在输出任何文本之前把整个输出预算花在思考上：`maxTokens: 64` 时每次都以 `finish: max-tokens` 结束，完全**没有**文本输出，这就是大多数重命名失败的原因。同一路由在 1024 tokens 下可以结束并返回标题。因此插件采用 `[1024, 2048, 4096]` 阶梯：仅在结束原因为 `max-tokens` 时向上爬梯（空结果且为其他结束原因时以 `empty-output` 停止），一旦产出标题即停止。

流式循环接受 `text-delta`（以及第三方适配器的带类型文本 chunk），丢弃 DSH 重复的全文 `block-end`，并拒绝所有推理 chunk。`cleanTitle()` 剥离 `<think>` 块，取第一个非空行（跳过只有代码围栏的开头行），去掉包裹标点和 Markdown 围栏，并截断到 40 个 Unicode 字符。

### 使用的运行时 API（均取自已安装的 DSH）

| 需求 | API | 依据 |
| --- | --- | --- |
| 右键**与**省略号共用的菜单行 | `ctx.contextMenus.register({ id, target: 'session', order, observe, resolve })` | `dsh-client-ui-context-menu/src/client/types.ts`、`.../registry.ts`、`dsh-client-ui-workspace` 的 `.../src/client/context-menus.tsx` |
| Toast | `ctx.contextMenus.notify(text, success?)` | 同包 README / 源码 |
| 仅在打开菜单时做可用性检查 | 异步 `resolve(target, signal)` + `observe` 存储；一条轻量 GET 路由 | 菜单注册表每次打开都会调用 `resolve`；插件只在此处探测 |
| 会话历史（在线与冷会话） | Host `ctx.sessionQuery.readSession(sessionId)` | Host `Service.listService` 目录、`dsh-session-query` 包 |
| 标题来源轮次 | `turn/end` 结束一个完整轮次；带用户或助手文本的尾部开放轮次也使用；`user/message`、`assistant/message`、`request/header` 承载内容与路由 | `dsh-session/src/known-event-types.ts`、`dsh-session/src/types.ts`、`dsh-session-query/src/index.ts`（优先在线读取） |
| LLM 调用 | `ctx.llm.prepareCall({ provider, model, maxTokens }, signal)` → `call.stream({ ...config, messages, system, sessionId, purpose, signal })` | `dsh-session-title-llm/src/index.ts`（DSH 自带的标题提供方） |
| 模型路由 | 最近的助手/request-header 路由，其次 `ctx.get('agentDefaultModel').currentSelection()` | `dsh-agent-default-model/src/index.ts` |
| 持久重命名 | 在线：`ctx.sessionTitle.rename(session, title)`；冷会话：`ctx.sessionController.rename({ sessionId, title })`（Remote rename 会恢复 Agent） | Host `Service.listService` 目录、`dsh-api-session-controller/src/commands.ts` |
| Client → Host | `ctx.connection.fetch.register({ path, methods, requestBody, fetch })` + 同源 `fetch('api/...')` | 内置 `dsh-experimental-inspector` 的 Host/Client 源码 |
| 行进度标记 | `sidebar.session.row.leading` + `sidebar.session.row.trailing` + `sidebar.session.row.hover` 列表槽位，owner prop `{ sessionId }` | `dsh-client-ui-workspace/src/client/contract/slots.ts`、`.../src/client/rows/Rows.tsx`（行座位）以及 `dsh-client-ui-schedule/src/client/SessionScheduleMark.tsx` / `SessionScheduleHover.tsx`（占用范例） |
| 与运行绑定的启动横幅 | `shell.overlay` 根列表槽位；横幅以 `fixed` 定位并使用 toast token | `dsh-client-ui-layout` 槽位声明；`dsh-client-ui-context-menu/src/client/index.ts` 在同一槽位注册 `MenuOverlay`；`dsh-client-ui-primitives/src/Toast.module.css` 提供表面 token |

#### 为什么不用其他菜单槽位

`contextMenu.content` 是工作区适配器拥有的**带键 React 行槽位**，`sidebar.workspaces.session.menu.item` 是供外部 React 行使用的**旧列表槽位**（渲染在 Archive 之前）。DSH 的 v0.2.1-rc.2 右键菜单升级指南要求新动作用 `ctx.contextMenus.register`；旧槽位拿不到共享的右键/省略号目标契约。使用数据贡献才能让一次注册同时服务两种手势。本插件仍然通过注册 `contextMenu.icon` 槽位条目来绘制自己的原创图标。

### 进度标记（为什么用三个座位）

DSH 的会话行只有一个 16px 的行首单元格。该单元格显示行自身的状态点——模型运行时是灰色旋转环——并且只要状态点激活，就会**替换** `sidebar.session.row.leading` 槽位。恰在此时进行中的重命名以前是不可见的：旧标记在行首单元格里转圈，因此要么根本没挂载（行正在运行），要么挂载后与运行点使用同样的旋转环动作，两种状态看上去变成了一回事。

因此这个标记：

1. 使用**呼吸的品牌色星光**，而不是环。DSH 的运行指示是灰色旋转环；形状、颜色与动作三个维度都不同，一眼就能区分。`prefers-reduced-motion` 只去掉呼吸动效，不去掉标记。
2. 安静行注册在**行首座位**；当行自身状态点占用行首单元格时（模型流式输出、等待批准/提问、未读停止）注册在**行尾座位**。行尾副本画得大一圈并带柔和的品牌光晕，因为它是模型流式输出时展示的那一份。行上 `data-row-key` 的 `:has()` 规则会在行首副本挂载时隐藏行尾副本，所以同一时刻只可见一个标记。
3. 同时在**行悬停卡里加一行结果说明**，因为行悬停时行尾座位会被隐藏——而选完菜单动作后指针恰好停在那里。悬停卡正是那一刻唯一可见的表面。
4. 在 shell overlay 中显示**与运行绑定的启动横幅**（`正在 AI 重命名…`），使用与 DSH toast 相同的表面 token。生成落定时立即移除，因此不到一秒结束的生成不会留下过期提示；运行较久则在同样的四秒窗口后移除。

成功保持绿色对勾，失败保持红色叉；两者都保留本地化 tooltip/aria-label，悬停卡里用文字写明状态。

#### 为什么这些座位不能合并

- 只用行首：行自身状态激活时不会挂载。
- 只用行尾：悬停/聚焦/菜单打开时隐藏，且位于时间戳之后，恰好在刚选完动作时消失。
- 只用悬停卡：只在卡片打开时挂载（悬停延迟 800ms）。

### 文件

| 路径 | 用途 |
| --- | --- |
| `index.js` | Host 路由、轮次抽样、标题提示词/调用/清洗、重命名。 |
| `client.js` | 会话菜单动作、图标、状态探测、行/悬停卡进度标记、toast。 |
| `cordis.patch.yml` | 单条插入行。 |
| `locale/en.json`、`locale/zh.json` | 插件管理器元数据。可见 UI 文案在 `client.js` 中，经 `ctx.locale` 获取。 |
| `icon.svg` | 本包原创图标。 |
| `README.md`、`README.zh.md` | 双语完整手册。 |
| `docs/DETAIL.md`、`docs/DETAIL.zh.md` | 双语详情页文案。 |
| `tests/rename.test.mjs` | 轮次折叠、抽样、状态与生成的回归测试（不打包）。 |

## 开发检查

```sh
npm test
```

`npm test` 运行 `node --test tests/rename.test.mjs`，覆盖轮次折叠、抽样、状态与生成。

## 卸载

在 **设置 → 插件** 中禁用或移除本包。菜单动作、图标、进度标记、横幅与 Host 路由都会消失；已写入的会话标题不会回滚。上文提到的失败日志文件会留在磁盘上，除非手动删除。

## 许可证

MIT — 见仓库 [LICENSE](../../LICENSE)。
