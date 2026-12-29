---
name: handoff-review
description: 交接评审——主智能体先总结本会话改了什么（handoff），再用 subagent 启动独立 reviewer 多轮辩驳，主智能体按反馈做最小修复并逐条回应，最后收尾报告。Use when the user says handoff review / 交接评审 / 交接给独立 reviewer / 让子智能体挑刺 / 多轮评审 / review this handoff / independent review, or asks for an adversarial review of the current worktree changes. Do not use for trivial one-line changes, or when the user has explicitly said no review / just merge it.
disable-model-invocation: true
---

# Handoff Review（DSH 技能版）

把 OpenChamber 的「交接 → 独立评审 → 反馈回流 → 最小修复 → 重审」流程移植到 DSH：用**子智能体**（`subagent` + `send_message`）扮演独立 reviewer，在当前会话里往返。

**这不是插件方案**：不提供 `/handoff-review` 命令，不新建侧栏会话，不靠文件协议自动往返，不自动 commit/push，不发推送通知。往返由当前主智能体显式调用工具驱动（`todo/handoff-review-shuttle.md` 是那个插件方案，本技能不实现它）。

核心立场：reviewer 只找**真实问题**；实现方**逐条权衡**，有证据才反驳，最小改动才动手；**用户永远优先**。

## 什么时候用 / 什么时候不用

| 用 | 不用 |
|---|---|
| 用户明说 "handoff review" / "交接评审" / "让独立 reviewer 挑刺" / "多轮辩驳" / "review this handoff" | 纯一行小改动、改名、错别字 |
| 一次改动涉及多个文件/模块，想要独立的第二意见 | 用户已明确说"不用评审 / 直接提交 / just do it" |
| 改动有回归风险、安全/供应链敏感面，或想看不同判断 | 只想让另一个模型复述你的总结（一次 `subagent` 就够） |

## 工具契约（先记住这几条）

| 工具 | 本技能里的用法 |
|---|---|
| `subagent({ description, prompt, name? })` | 阶段 2 启动 reviewer。**返回的是子智能体名字，不是评审结果**；子智能体默认在调用方工作区启动，当前工具不接受目录参数。评审结论在完成通知里。用 `subagent` 而不是 `subagent_fork`，让 reviewer 不继承本会话上下文，只看交接文本。记下返回的名字，`send_message` 要用。 |
| `send_message({ agent, message })` | 阶段 4 把实现方回应投给**同一个** reviewer 子智能体。对运行中的 agent 在其下一步送达；对已结束（idle）的 agent 会开启新一轮——这就是往返机制。绝不新建第二个 reviewer。 |
| `wait_agent` | 只在确实没有其他事可做、且需要评审结果时调用一次；收到消息/完成通知后立即继续，**不要循环轮询**。通常结束本轮让通知自动到达即可。 |
| `list_agents` | 忘了 reviewer 名字时查一次；不要用它反复刷状态（完成通知会自动来）。 |
| `git` / `read` / `grep` / `glob` | 主智能体核实改动范围、交接里引用文件行号、阶段 5 最终核验用。 |

轮次与停止条件：

| 项 | 值 |
|---|---|
| 1 轮 | reviewer 的一次完整评审输出（首轮评审，或一次重审） |
| 默认上限 | **2 轮**（首轮 + 1 次重审） |
| 硬上限 | **3 轮**；用户要求 >3 时只按 3 执行并说明 |
| 立即 DONE | reviewer 明确说没发现真实问题；或所有 finding 已 fixed / 被接受的 declined，没有 still open |
| 到上限仍有问题 | 停止，报告剩余项，不再开新 reviewer |
| 用户插话/喊停 | 立即停止自动往返，按新指令走；用户优先于 reviewer 和本技能默认流程 |

## 流程

```mermaid
flowchart TD
    A[阶段0 确认范围与约束] --> B[阶段1 产出交接文本·当前会话可见]
    B --> C[阶段2 subagent 启动只读 reviewer·第1轮]
    C --> D{评审结论}
    D -- DONE / 无真实问题 --> F[阶段5 最终核验与汇报]
    D -- CHANGES --> E[阶段3 逐条权衡·最小修复·列出改与拒]
    E --> G[阶段4 send_message 同一 reviewer 重审·下一轮]
    G --> D
    E -- 用户插话 / 喊停 --> F
    C -- reviewer 越权改文件 --> F
    G -- 到达轮次上限 --> F
```

### 阶段 0 — 确认范围

- 用 `git status --short`、`git diff --stat` 看当前工作树。**只把与本次任务相关的改动纳入交接**；工作区里其他未提交/他人改动明确声明"不属于本次工作"，不交给 reviewer。
- 确认用户意图与约束：有没有特定关注点（安全、性能、某文件），是不是只读评审，轮次是否要调整（默认 2、硬上限 3）。
- 向用户说明：可以随时插话或喊停，用户永远优先。
- 若工作树没有可评审的改动 → 告诉用户"没有可评审的改动"，停止，不要空跑流程。

### 阶段 1 — 产出交接文本（当前会话可见）

按下面的模板产出交接，**直接作为当前会话的消息输出**；不写 `handoff.md` 或任何额外文件。语言跟随用户主要使用的语言。

```markdown
## 交接：handoff review

### 意图
<用户原始意图 + 后来改变意图的补充说明>

### 变更范围
<本次覆盖了什么；明确排除：工作区其他未提交改动不属于本次工作>

### 文件清单与用途
- `path/to/file` — <这个文件改了什么、为什么>

### 决定与权衡
<关键设计决定；为什么选这个方案、放弃了什么>

### 验证结果
<跑过的检查/测试 + 真实结果（命令和结论）>

### 未验证项
<没跑的检查、不确定的地方、已知缺口>

### 请 reviewer 重点看
<高风险点、回归敏感面、拿不准的取舍>
```

### 阶段 2 — 启动独立 reviewer（第 1 轮）

把「阶段 1 的交接全文」+「下面的 reviewer 首轮 prompt」+「读取指引与只读约束」拼成一个 `prompt`，调用：

```
subagent({
  name: "reviewer",
  description: "独立评审交接改动",
  prompt: <交接全文 + 首轮规则 + 只读约束>
})
```

reviewer prompt 必须**显式**包含：

- 只读约束原文："这是只读评审。不要修改、创建或删除任何文件，不要运行写操作命令，不要 commit，不要替实现方做决定；只输出评审结果。"
- 读取指引："用 `git diff` / `git status` / 读文件查看交接列出的文件与周边上下文；diff 是事实来源，也要读周边代码。"
- 首轮规则用「五段 Prompt」里的 **#2 reviewer 首轮** + **#3 评审规则**（见下节），结果按 blocker / non-blocker / nit 分组；没有真实问题就直说。
- 建议 reviewer 首行写 `STATUS: DONE` 或 `STATUS: CHANGES`，方便计数（仅用于本技能内计数，不是文件协议）。

调用返回名字后**不要**把名字当结论；等完成通知带来评审文本。期间不要轮询。

### 阶段 3 — 逐条权衡并做最小修复

收到评审后，按「五段 Prompt」的 **#4 反馈权衡规则**处理每一条 finding：

- 本改动导致或放大的问题 → **必改**，再稀有也是回归。
- 改动前就存在、且本改动没声称要修的问题 → nit，**可拒绝**。
- 修复要**最小**：删除或收窄代码，优于新增目标不需要的 guard / helper / option / test。
- 拒绝必须有证据：文件与行号、某个测试、命令输出；nit 和范围外的意见各用一行拒绝。
- **不要为了结束评审而同意**。

只有主智能体能改代码。改完后在当前会话列出"**改了什么** / **拒绝了什么及理由**"，这份文本就是阶段 4 的 `implementation_response`。

### 阶段 4 — 重审（同一 reviewer）

```
send_message({
  agent: "<阶段2 返回并记下的 reviewer 名字>",
  message: <五段 Prompt 的 #5 重审规则 + 阶段3 的 response 全文 + 更新后的 diff 范围>
})
```

- 必须是**同一个**子智能体；`send_message` 会唤醒它开启新一轮，不新建。
- 要求它对每条 earlier finding 标 `fixed` / `declined`（并说明是否接受该理由）/ `still open`；不同意 decline 要解释；**只报最新改动新引入的问题**，不重复已处理的旧问题。
- 轮次 +1。等完成通知，不轮询。

### 阶段 5 — 收尾

- 收到 DONE 或到达轮次上限后，主智能体做**最终核验**：运行项目里真实存在的检查命令（按 `AGENTS.md` / `package.json` 中的命令，例如 test / lint / typecheck / `git diff --check`），不要编造命令；同时用 `git status --short` 确认 reviewer 没有改动工作区。
- 向用户汇报：**轮次数、结论（通过 / 到上限）、改了什么、拒绝了什么、遗留项、验证的真实输出摘要**。
- **不自动 commit/push**。子智能体完成后不再继续等待、不再追加消息；需要新评审就从头重启一轮完整流程。

## 五段 Prompt（改编版）

> 移植改编，非逐字照抄。来源：`openchamber/packages/ui/src/lib/magicPrompts.ts`（`session.reviewHandoff.instructions`、`session.reviewSession.visible`、`session.review.instructions`、`session.reviewFeedbackToImplementer.visible`、`session.implementationResponseToReviewer.visible`）。DSH 化改动：去掉会话路由/链接元数据，改用 `subagent` + `send_message` 称呼对方，加显式只读约束。

### #0 用户触发句（可选，来自 `session.reviewHandoff.visible`）

> Prepare a handoff for another agent to review this work.

中文：为另一个 agent 准备交接，让它评审这些改动。

### #1 交接指令（`session.reviewHandoff.instructions`）

```text
为另一个 agent 准备一份评审交接。你的输出是本会话里的一段消息，交给独立 reviewer，
它据此判断改动是否真的做对了。

必须包含：
- 用户原始意图，以及后来改变意图的补充说明
- 用户在本会话做出的决定、明确排除在范围外的事（这样 reviewer 不会把它们当成缺口）
- 实现了什么、为什么这么做
- 改动在哪里：文件清单 + 每个文件的用途；若已提交则给 commit 范围；
  并声明工作区里其他未提交改动不属于本次工作
- 重要设计决定与取舍
- 验证：跑过的检查/测试及结果，以及没跑的部分
- 已知缺口、不确定处、希望 reviewer 重点看的地方

格式：简洁 Markdown + 清晰小标题；不要 "下面是交接" 这类开场白；
不要提会话 ID、链接、路由或 harness 元数据；用用户主要使用的语言。
```

### #2 reviewer 首轮（`session.reviewSession.visible`）

```text
请评审这份交接描述的改动。

聚焦正确性、回归、实现缺失、测试缺失，以及实现是否满足交接里声明的意图。
给实现方简洁、可执行的反馈。

{{handoff}}
```

### #3 reviewer 评审规则（`session.review.instructions`）

```text
评审这些改动，判断它们是否正确且充分——不只是有没有灾难性 bug。

diff 是事实来源；也要读 diff 周边的代码，理解上下文。

先判断意图与是否达成：
- 从 diff 和周边代码推断这些改动想做什么
- 判断实现是否真的达成意图、是否是最小的正确做法；指出不完整、只解决一半、
  漏掉明显该处理的场景、或做法撑不住的地方

再找具体问题：只报真实失效模式，不无影响地挑刺。

正确性重点：竞态 / 陈旧异步结果 / 事件顺序；数据丢失与写入失败；
生命周期与清理（监听、定时器、订阅、资源）；比较器不可传递或排序不稳；
状态/store 扇出与渲染性能；乐观状态回滚与协调；无障碍语义；本次引入的回归；
diff 明显造成跨模块缺失实现；对高风险改动缺少针对性测试；
适用于改动文件的清晰 AGENTS.md 违规。

安全与供应链（当 diff 涉及时）：依赖、构建/发布/CI 脚本；鉴权 / token / 密钥 / 凭据；
文件系统边界与路径穿越；shell 执行；网络请求 / 遥测 / 数据外泄；
IPC、原生桥、更新器、桌面壳；小 diff 或大重构里的隐藏行为。

不要报：与 diff 无关的既有问题；高级工程师不会提的吹毛求疵或 linter 能抓的问题；
非 AGENTS.md 强制的主观风格；无法对应具体失效的猜测；代码里已明确豁免的规则。

验证：报问题前，用 diff + 你实际读到的上下文复核；AGENTS.md 违规要确认规则
适用于该文件路径并引用原文；对应不上具体影响就删掉。

分级：
- blocker：很可能回归 / 数据丢失 / 安全问题 / 不变量破坏 / 严重正确性，或改动没达成意图
- non-blocker：真实但较小的问题、测试缺口、可维护性顾虑
- nit：仅在有用时提，绝不当阻塞

这是只读评审——不要编辑、修复或提交任何东西，也不要替实现方做决定。

输出：先一两句说明改动做了什么、是否达成意图；再按严重程度分组列 finding，
每条含短标题、为什么是真问题、受影响文件路径、类别
（correctness / security / rule violation / adequacy gap）；
没有真实问题就直说，不要编。简洁实用，用用户的语言。
```

### #4 反馈给实现方（`session.reviewFeedbackToImplementer.visible`）

```text
另一个 agent 评审了你的改动并留下以下意见。

先自己逐条权衡再动手：
- 一个问题如果既不是你的改动引起、也不是它声称要修的（别的路径、罕见情形、
  改动前就存在的小代价），不管标签是什么都是 nit
- 你的改动弄坏的东西永远不是 nit，哪怕再罕见
- 只修本次场景里错的部分，用最小修复：删代码或收窄范围，优于新增目标不需要的
  guard / helper / option / test
- 认为某条 finding 错了，就保持代码不动，并给证据说明原因：
  文件与行号、某个测试、命令输出。nit 和范围外的意见各用一行拒绝
- 不要为了结束评审而同意

然后列出你改了什么、拒绝了哪些 finding、各自理由。

{{review_feedback}}
```

### #5 实现方回应给 reviewer 重审（`session.implementationResponseToReviewer.visible`）

```text
实现方已回应上一轮评审意见。

重新评审当前 diff。每条早先的 finding 都要说明：
已修复（fixed）/ 因你接受的理由被拒绝（declined）/ 仍未解决（still open）；
不同意某个拒绝就解释为什么。只报最新改动新引入的问题，不要重复已经处理过的旧问题。

{{implementation_response}}
```

## 边界与失败处理

| 情况 | 处理 |
|---|---|
| `subagent` 不可用 / 失败 / 未返回名字 | 降级：主智能体自己按 #3 规则对 diff + 周边代码做一次自检，在当前会话输出评审与处理结果，**如实告知"子智能体不可用，未做独立往返"**，不假装完成多轮。 |
| `subagent` 报名字已存在 | 换一个唯一名字（如 `reviewer-2`）重启；不要复用同名旧 agent——它可能带着上一轮评审的上下文。 |
| reviewer 越权改文件 / 提交 | 立即中止：用 `git status --short` / diff 比对确认越权范围，报告用户；恢复改动需用户同意，不要擅自 `reset --hard` / `clean -fd`；不再给它发消息。 |
| reviewer 不守协议（不分组、无 STATUS、只报 nit） | 在 `send_message` 里重申一次规则；第二次仍不符则停止并报告"评审方未按协议输出"。 |
| 用户中途插话 / 喊停 | 立即停止自动往返，先响应用户；用户的新指令覆盖 reviewer 意见与本技能默认流程。需要继续时从头重启，不要接旧轮次。 |
| 敏感内容 | diff 会进入子智能体上下文；含密钥 / token / 凭据时先脱敏，或只给文件清单与行号，不贴明文。 |
| 防止循环烧 token | 轮次上限（默认 2、硬上限 3）是硬约束；每轮结束报告累计轮次；达到上限或 DONE 立即收尾；不要因为 reviewer 又提一条 nit 就无限续轮。 |
| 改动过大 | 先 `git diff --stat`；过大时按文件分批交接，或只给重点文件清单并在交接里注明"已截断"，不要整坨倒给 reviewer。 |

## 硬约束

- reviewer **只读**，约束写进 prompt；阶段 5 核验工作树未被 reviewer 改动。
- 只有主智能体写文件/改代码；交接、评审、回应都走会话消息，**不落盘**成 `handoff.md` / `review-N.md` / `response-N.md`。
- 不自动 commit/push、不新建 DSH 会话、不承诺自动通知或侧栏会话。
- 报告区分"已验证 / 未验证"；未真实跑过多轮就说未验证，不夸大。
- 用户永远优先；与用户当场指令冲突时以用户指令为准。
