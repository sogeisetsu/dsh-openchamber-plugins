# dsh-ai-rename

[![DSH compatible | 0.4.x (>=0.4.0-rc.1)](https://img.shields.io/badge/DSH_compatible-0.4.x_%28%3E%3D0.4.0--rc.1%29-4D6BFE?style=flat-square&logo=deepseek&logoColor=white)](https://github.com/deepseek-ai/deepseek-harness)

[English](README.md) | 中文

![概览：侧边栏会话菜单中的 AI 重命名](docs/overview.zh.png)

在侧边栏的会话菜单里增加「AI 重命名」操作，右键点击会话行和点击行上的 ⋯ 按钮都会调出同一个入口。它取最近三轮对话（包括尚未结束、但用户消息已经记录的那一轮），再随机抽两轮更早的对话，据此生成一个简短标题，然后按用户重命名的名义写回。整个过程只改标题，对话内容原样不动；生成失败时，原标题也保持原样。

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

- 需要 DSH `^0.4.0-rc.1`，并带内置的上下文菜单服务（`@deepseek-ai/dsh-client-ui-context-menu`）、Session 标题服务，以及 Host 端的 `sessionQuery`、`llm`、`agentDefaultModel` 服务。
- 仅支持 Web 与桌面端：这个功能需要 Client 端配合，用来渲染侧边栏菜单项和进度标记。
- 会话必须能解析出一条可用的模型路由（见[限制与数据安全](#限制与数据安全)）；如果一条都解析不出来，菜单项会被禁用并给出提示，也不会发起模型调用。
- 运行时 API 已在已安装的 DSH 源码中核对、阅读过，源码清单见[用到的运行时 API](#用到的运行时-api均在已安装的-dsh-中核对阅读)；标题生成、轮次折叠、抽样和状态逻辑由 `tests/rename.test.mjs` 覆盖。尚未直接观察到的实时 UI 路径列在[尚未验证的项目](#尚未验证的项目)下。

## 安装

```sh
dsh plugin --profile <profile> add dsh-ai-rename@0.2.16
```

也可以从 <https://github.com/sogeisetsu/dsh-openchamber-plugins/releases> 下载发布包，把下载好的 `.tgz` 路径传给同一条命令。安装完成后重启一次 DSH。

## 使用

- 右键点击会话行，或点行上的 `⋯` 按钮，选择 **AI 重命名**（英文界面叫 **AI rename**）。
- 菜单打开时，插件会检查当前会话有没有可用的对话轮次（已完成的轮次，或用户消息已经记录、但还没结束的轮次），以及有没有可用的模型路由。重命名进行中时，菜单项显示「正在 AI 重命名…」；不可用时显示本地化提示。
- 确认后，插件会按该会话的主要语言生成一个短标题，并按用户重命名写回；对话本身永远不变。生成失败时原标题保持不动，同时弹出一条本地化 toast 提示。
- 不必等回复生成完：刚发出的用户消息只要已经记录在某一轮里（哪怕该轮的 `turn/end` 还没到），AI 重命名就能把它当作最新一轮来用。
- 同一个会话如果先后发起了多次重命名，以最新的一次为准：较早的请求会被中止，其结果也直接丢弃。
- 重命名进行期间，侧边栏的会话行会显示一个品牌色、带脉动效果的星芒——特意不用该行表示自身运行状态的灰色旋转圆环——结束后换成绿色对勾或红色标记。这个标记的位置取决于行的状态：空闲行放在行首单元格；当行首单元格被行自身的状态点占用时（模型流式输出、等待审批或提问、未读停止），改放到行尾位置；此外还会作为带文字说明的一行出现在行悬停卡片里。行尾那份标记画得略大一号，带一层柔和的品牌色光晕；两种结果都保留各自的本地化 tooltip 和 aria-label，而悬停卡片里的那一行会用文字把状态说清楚。
- 一次运行开始时，shell 浮层里会出现与这次运行绑定的横幅（`正在 AI 重命名…`），用和 DSH toast 相同的 surface token 告知用户已开始。运行一结束、或者满四秒，哪个先到就移除，所以不到一秒就完成的生成不会留下过时的提示。菜单服务的通知（`ctx.contextMenus.notify`）没有关闭接口，所以这里用浮层条目，而不是内置 toast。

## 限制与数据安全

- **模型**：没有找到可验证的独立「小模型」配置。插件依次取最近一条 assistant 消息的 provider/model、会话的 `request/header` 路由，以及 DSH 配置的默认模型（`agentDefaultModel.currentSelection()`）。如果都解析不出来，菜单项会被禁用并给出提示，不会发起模型调用。
- **进行中的轮次**：只要末尾那个未结束的轮次记录下用户消息，可用性探测和标题生成就会用它，不必等 `turn/end`。消息在驱动开始执行该步之前还在排队，此时还不算 `user/message` 事件，等到该步开始后才可用；尚未开始（或者既无用户文本也无助手文本）的轮次仍会返回 `no-turns`。
- **并发**：`index.js`（`generate`）里维护一个单调递增的 `runId` 和每个会话各一个 `AbortController`。新一次运行会中止旧的那次，过期的结果也不会走到 `applyTitle`。Client 端同样会忽略 `runId` 已不是当前值的响应。
- **失败**：只有清洗后得到非空标题时才写回标题。在此之前任何一步失败，原标题都不动，并弹一条本地化 toast。进行中的状态按上文所述投影到会话行和悬停卡片上。失败按原因上报——`no-turns`、`no-model`、`not-found`、`token-limit`、`provider-error`、`empty-output`、`timeout`——各有一条对应的本地化提示，而不是笼统的「暂时不可用」。最近一次失败记录在 `<dshHome>/plugin-data/dsh-ai-rename/last-error.json`，内容含路由、结束原因、chunk 类型和错误信息，不记录任何对话文本。
- **可用性**：状态探测在打开菜单时运行；探测变慢或失败时，操作会保持可点击，而不是直接消失。
- **范围**：仅支持 Web 与桌面端（功能需要 Client 端配合）。只改标题，会话本身、会话内容和分支都不受影响。

### 尚未验证的项目

- 冷会话重命名路径（`ctx.sessionController.rename`）尚未在未打开的会话上实际跑过；打开的会话走 `ctx.sessionTitle.rename`。
- 在桌面端运行时界面中，于回复仍在流式输出的过程中点击 AI 重命名，这一点没有直接观察到；轮次折叠、状态探测和生成路径由 `tests/rename.test.mjs` 覆盖。
- 各提供方的模型行为以会话实际用过的路由为基准测试；如果该路由对应的提供方后来被移除，会以 `provider-error` 暴露出来。

## 工作原理

### 轮次抽样（硬性要求）

`index.js` → `selectTitleTurns(turns, random)`：

1. 保留**最后三轮**（`turns.slice(-3)`）。末尾还没收到 `turn/end` 的轮次，只要已经包含用户 `user/message` 或助手文本，就占其中一个位置；所以刚发出的消息在回复还在流式输出时就已经能用了。
2. 只在**更早**的轮次里（`turns.slice(0, length - 3)`）做 Fisher–Yates 洗牌，取**两轮**；不够就全取。
3. 按轮次编号去重，再按日志顺序排序。

这样设计是刻意的，既不只取「最后三轮」，也不取「整段对话」。`readTitleTurns()` 把日志折叠成两种轮次：由 `turn/end` 关闭的轮次，以及末尾已经带上用户或助手文本的未结束轮次；它会跳过合成的 `user/message` 上下文，并保留每一轮最后的助手文本。这个辅助函数是导出的纯函数，可以用注入的 `random()` 数据源做单元测试。提示词拿到的就是这五轮（或更少）对话，外加当前标题。

### 措辞、预算与清理

系统提示词改编自 OpenChamber 的 `sessionTitle.ts`：要求输出一行纯文本，2–4 个词或不超过 40 个字符；显式写明会话的主要语言（`Output language: …`，依据最近最多三条用户消息判断）；不以动词或 `-ing` 开头；不出现路径、文件名、提交哈希或 issue 编号；结尾要求点明这次工作推进了什么。

**Token 预算（实测，不是猜的）。** 对真实提供方的探测显示，推理模型会把输出预算全部花在思考上，根本不吐出正文：`maxTokens: 64` 时每次都以 `finish: max-tokens` 结束，产出的文本**为零**，这也是之前大多数重命名失败的原因。给到 1024 token 后，同一条路由就能正常结束并返回标题。所以插件采用 `[1024, 2048, 4096]` 的分级阶梯：只有结束原因是 `max-tokens` 时才往上加档（结果是空、但结束原因不是 `max-tokens` 的，直接以 `empty-output` 终止）；一旦产出标题就停下。

流式循环接受 `text-delta`（以及第三方适配器带类型的文本 chunk），丢弃 DSH 重复发送的全文 `block-end`，所有推理 chunk 一律拒绝。`cleanTitle()` 会剥掉 `<think>` 块，取第一行非空内容（遇到只有围栏标记的行就跳过），去掉首尾包裹的标点和 Markdown 围栏，最后截断到 40 个 Unicode 字符。

### 用到的运行时 API（均在已安装的 DSH 中核对/阅读）

| 需求 | API | 依据 |
| --- | --- | --- |
| 右键**和**省略号按钮共用的菜单项 | `ctx.contextMenus.register({ id, target: 'session', order, observe, resolve })` | `dsh-client-ui-context-menu/src/client/types.ts`、`.../registry.ts`、`.../src/client/context-menus.tsx`（属 `dsh-client-ui-workspace`） |
| Toast 提示 | `ctx.contextMenus.notify(text, success?)` | 该包 README / 源码 |
| 仅在打开菜单时做可用性检查 | 异步 `resolve(target, signal)` + `observe` 存储；一个轻量 GET 路由 | 菜单注册表每次打开时调用 `resolve`；本插件也只在那里探测 |
| 会话历史（打开中与未打开） | Host `ctx.sessionQuery.readSession(sessionId)` | Host `Service.listService` 目录、`dsh-session-query` 包 |
| 标题来源的轮次 | `turn/end` 关闭一个已完成的轮次；末尾带用户或助手文本的未结束轮次同样采用；`user/message`、`assistant/message`、`request/header` 携带内容与路由 | `dsh-session/src/known-event-types.ts`、`dsh-session/src/types.ts`、`dsh-session-query/src/index.ts`（优先读实时数据） |
| LLM 调用 | `ctx.llm.prepareCall({ provider, model, maxTokens }, signal)` → `call.stream({ ...config, messages, system, sessionId, purpose, signal })` | `dsh-session-title-llm/src/index.ts`（DSH 自己的标题生成实现） |
| 模型路由 | 最近一次 assistant/request-header 路由，否则取 `ctx.get('agentDefaultModel').currentSelection()` | `dsh-agent-default-model/src/index.ts` |
| 持久化重命名 | 打开中：`ctx.sessionTitle.rename(session, title)`；未打开：`ctx.sessionController.rename({ sessionId, title })`（Remote 重命名会恢复 Agent） | Host `Service.listService` 目录、`dsh-api-session-controller/src/commands.ts` |
| Client → Host | `ctx.connection.fetch.register({ path, methods, requestBody, fetch })` + 同源 `fetch('api/...')` | 内置 `dsh-experimental-inspector` 的 host/client 源码 |
| 会话行的进度标记 | `sidebar.session.row.leading` + `sidebar.session.row.trailing` + `sidebar.session.row.hover` 列表插槽，owner prop `{ sessionId }` | `dsh-client-ui-workspace/src/client/contract/slots.ts`、`.../src/client/rows/Rows.tsx`（行的位置）以及 `dsh-client-ui-schedule/src/client/SessionScheduleMark.tsx` / `SessionScheduleHover.tsx`（占用位置的使用示例） |
| 与运行绑定的开始横幅 | `shell.overlay` 根列表插槽；横幅用 `fixed` 自行定位，沿用 toast 的 token | `dsh-client-ui-layout` 的插槽声明；`dsh-client-ui-context-menu/src/client/index.ts` 把它的 `MenuOverlay` 注册在同一个插槽；`dsh-client-ui-primitives/src/Toast.module.css` 提供 surface token |

#### 为什么不用其他菜单插槽

`contextMenu.content` 是工作区适配器持有的**带 key 的 React 行插槽**，`sidebar.workspaces.session.menu.item` 则是给外部 React 行用的**旧版列表插槽**（在 Archive 之前渲染）。DSH v0.2.1-rc.2 的上下文菜单升级指南要求新操作一律走 `ctx.contextMenus.register`；旧插槽拿不到右键和省略号共用的目标契约。改成数据贡献后，一次注册就能同时服务两种手势。图标方面，这个插件仍然通过注册 `contextMenu.icon` 插槽条目来画自己的原创图形。

### 进度提示（为什么要用三个位置）

DSH 的会话行只有一个 16px 的行首单元格。它用来显示行自身的状态点——模型运行时是一个灰色旋转圆环——一旦这个状态点激活，就会**替换**掉 `sidebar.session.row.leading` 插槽。以前重命名正好在此时进行的话，用户根本看不到：旧标记也旋在行首单元格里，结果要么根本没挂载（行自身在运行），要么挂载了也沿用和运行状态点一样的旋转圆环动画，两种状态看起来完全一样。

所以现在的标记：

1. 改用**带脉动的品牌色星芒**，而不是圆环。DSH 的运行指示是灰色旋转圆环，形状、颜色、动效三个维度全都不同，一眼就能分辨。用户开启 `prefers-reduced-motion` 时，去掉脉动效果，但标记本身保留。
2. 空闲行注册到**行首位置**，状态点占用行首单元格的行（模型流式输出、等待审批或提问、未读停止）注册到**行尾位置**。行尾那份画得大一号，背后加一层柔和的品牌色光晕，因为模型流式输出时露出的正是它。用行的 `data-row-key` 写一条 `:has()` 规则：行首那份挂载时隐藏行尾那份，保证任何时候只看到一个标记。
3. 同样的结果再作为**行悬停卡片里的一行**出现，因为鼠标悬停在行上时行尾位置是隐藏的——而刚点完菜单操作，指针恰好就在行上。悬停卡片正是那个时刻唯一可见的界面。
4. 在 shell 浮层里显示一条**与运行绑定的开始横幅**（`正在 AI 重命名…`），沿用和 DSH toast 相同的 surface token。运行一结束立刻移除，所以不到一秒就完成的生成不会留下过时提示；持续更久的运行也只在同一个四秒窗口后消失。

成功仍是绿色对勾，失败仍是红色标记；两者都保留各自的本地化 tooltip 和 aria-label，悬停卡片那一行则用文字说明状态。

#### 为什么这些位置不能合并

- 只放行首：行自身状态活跃时根本不挂载。
- 只放行尾：悬停、聚焦或菜单打开时会被隐藏，位置又在时间戳之后，恰好在刚点完操作的那一刻消失。
- 只放悬停卡片：卡片打开时才挂载（悬停延迟 800ms）。

### 文件

| 路径 | 用途 |
| --- | --- |
| `index.js` | Host 路由、轮次抽样、标题提示词/调用/清洗、重命名。 |
| `client.js` | 会话菜单操作、图标、状态探测、行内与悬停进度标记、toast。 |
| `cordis.patch.yml` | 单条插入行。 |
| `locale/en.json`、`locale/zh.json` | 插件管理器元数据。用户可见的界面文案在 `client.js` 里，统一走 `ctx.locale`。 |
| `icon.svg` | 原创插件图标。 |
| `README.md`、`README.zh.md` | 中英文对照手册。 |
| `docs/DETAIL.md`、`docs/DETAIL.zh.md` | 中英文详情页文案。 |
| `tests/rename.test.mjs` | 轮次折叠、抽样、状态和生成的回归测试（不随包发布）。 |

## 开发检查

```sh
npm test
```

`npm test` 执行 `node --test tests/rename.test.mjs`，覆盖轮次折叠、抽样、状态和生成。

## 卸载

在**设置 → 插件**里禁用或移除这个包。菜单操作、图标、进度标记、横幅和 Host 路由都会随之消失；已经写入的会话标题不会回滚。上文提到的失败日志文件会留在磁盘上，除非手动删除。

## 许可证

MIT——见仓库的 [LICENSE](../../LICENSE)。
