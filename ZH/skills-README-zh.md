# skills/

为 DeepSeek Harness 移植或改编的用户级技能，一个技能一个目录。每个目录都是一个
DSH 技能 bundle：一个带 YAML frontmatter 的 `SKILL.md`（`name` 与 `description`
必填），以及该技能需要时的零依赖资源，例如 `scripts/`、`references/` 或 `templates/`。

## 安装

把技能目录复制到 DSH home 的 skills 根目录：

```
copy skills\<name>  <dshHome>\skills\<name>      # Windows
# or: cp -r skills/<name> ~/.dsh/skills/<name>
```

`<dshHome>` 默认是 `~/.dsh`，可用 `$DSH_HOME` 覆盖。DSH 在 rank 400（user-dsh）
扫描 `<dshHome>/skills/<name>/SKILL.md`，新增、改名、修改或删除的技能无需重启即可
被发现。技能默认既可由用户调用（输入框里的 `/<name>`），也可由模型调用，除非它的
frontmatter 关掉了其中之一。

## 技能

| 技能 | 功能 | 上游 / 来源 | 许可 | DSH 适配 |
| --- | --- | --- | --- | --- |
| [`reflect/`](../skills/reflect/) | 复盘最近的工作，找出重复摩擦，提出最小可复用资产（一条 `AGENTS.md` 规则、一个技能、一个插件设置、一个定时任务，或者什么都不做）。 | [OMO Slim](https://github.com/alvinunreal/oh-my-opencode-slim) `reflect` | MIT | 对话式参数解析（DSH 没有斜杠命令参数）、零依赖的会话挖掘脚本（`scripts/mine-sessions.mjs`，多帧 zstd + 缓存），以及硬性作用域门槛（单个工作区的证据不得变成全局规则）。 |
| [`grilling/`](../skills/grilling/) | 用设计树式追问压力测试一个计划或决定：frontier 轮次、`❓ Q` / `➡️ recommendation` 格式、事实由子代理去查，frontier 清空即完成。 | [Matt Pocock's skills](https://github.com/mattpocock/skills) `grilling` | MIT | 近乎逐字移植。 |
| [`install-review/`](../skills/install-review/) | 安装前只读审查技能、DSH 插件、npm 包、tarball 或 GitHub 仓库：查来源、通读全部文件、权限范围、红旗规则，给出 `PASS` / `WARN` / `BLOCK` 分级结论。 | A 轨：[`skill-vetter`](https://github.com/UseAI-pro/openclaw-skills-security/blob/main/skills/skill-vetter/SKILL.md) v1.0.0（UseClawPro / UseAI.pro）；B 轨：自建的插件审查 | MIT (UseAI.pro) | 合并成一个入口，共用红旗清单与结论模板，带零依赖离线扫描脚本，支持 tarball / GitHub 目标。 |
| [`init/`](../skills/init/) | 扫描仓库，用已核实的 build/lint/test 命令、非显而易见的架构与约定创建或改进项目根目录的 `AGENTS.md`；指向已有的规则文件而不是复制它们。以 `/init` 调用。 | OpenCode `/init` 行为（文档），未复制上游提示词文本 | MIT（行为移植） | 契约收窄为一个项目根 `AGENTS.md`；不碰全局指令文件；已有文件就地改进；绝不编造或执行命令。 |
| [`catch-up/`](../skills/catch-up/) | 离开一段时间后帮你重新定位：读 git 状态与最近工作，然后给出一屏的「你在哪 / 下一步做什么」结论。只读。 | OpenChamber `/catch-up` 隐藏指令（`session.catchup.instructions`） | MIT | 去掉可见消息那一半；改为批量 `git` 工具读取、脏工作区覆盖已暂存与未暂存改动、可选的 `session_search` / `gh` 层并带显式降级、非 git 降级路径，以及只读的收尾检查。 |
| [`verification-planning/`](../skills/verification-planning/) | 当现有检查无法判定改动是否正确时，设计项目专属的证据路径，并在实现后以成立 / 受限 / 被推翻的结论收尾。 | [OMO Slim](https://github.com/alvinunreal/oh-my-opencode-slim) `verification-planning` | MIT | `@explorer` 换成 subagent / 文件系统 / 网络研究；引用仓库要求的检查而不复制；固定「主张 → 路径 → 结果」模板；现有检查已能判定时跳过的明确门槛。 |
| [`simplify/`](../skills/simplify/) | 行为等价的简化：五条原则、增量改动、跟随项目约定、check-only 验证。 | [OMO Slim](https://github.com/alvinunreal/oh-my-opencode-slim) `simplify` | MIT | 移除上游的 TypeScript 专项指导；增加护栏（不主动重构、不提交、check-only 验证以免格式化工具改写无关文件、缺测试时显式向用户确认）。 |
| [`deepwork/`](../skills/deepwork/) | 分 pass（sketch → structure → detail）推进大型多阶段工作：lane、独立评审 gate、step-back，并映射到 DSH 的 Goal/Plan/Todo/Subagent。 | [OMO Slim](https://github.com/alvinunreal/oh-my-opencode-slim) `deepwork` 原则 | MIT | 去掉七 agent 名册与 `.slim/deepwork/` 状态文件；映射到 DSH Goal/Plan/Todo/Subagent/Agent Team；不落状态文件；显式的小任务门槛；附带 `templates/` 里的 lane 派发与 gate 提示词骨架。 |
| [`dsh-surface-check/`](../skills/dsh-surface-check/) | 在给出任何界面操作建议（重载 / 刷新 / 重启 / 开关插件）前，判定当前会话是 Desktop、浏览器 Web 还是 CLI/headless，避免让桌面端用户按 F5。 | 自写（DSH 原生） | MIT（本仓库） | 只看 `DSH_PROFILE`；未知的 profile 名按未知处理，`ELECTRON_RUN_AS_NODE` 仅作旁证，不读取任何进程信息。 |
| [`external-submission/`](../skills/external-submission/) | 对外提 issue / PR / 安全报告前的规则：读目标仓库的 `SECURITY.md` / `CONTRIBUTING.md`、确认 AI 生成内容政策、安全问题走私密渠道、先搜重复项。 | 自写（最初在使用 OpenCode 时起草） | MIT（本仓库） | 一份按顺序过一遍的发送前清单：政策当数据读、安全问题走私密渠道、搜重复、脱敏，以及发布前取得用户同意；仓库特定的渠道留在该项目的 `AGENTS.md`。 |
| [`ai-estimates/`](../skills/ai-estimates/) | 按「人 + AI 协作」估算工期：AI 生成按 AI 速度算，决策 / 品味 / 审批 / 现实测试按人的速度算，最后给区间并指出主导项。 | [OMO Slim](https://github.com/alvinunreal/oh-my-opencode-slim) `ai-estimates`（已做 DSH 适配） | MIT | 反向护栏防止过于乐观的日期承诺、固定的输出形状并带一个示例、双语描述用于路由。 |
| [`deanchor/`](../skills/deanchor/) | 把示例 / 模板当作意图证据而不是抄写对象：提炼共有的意图、约束与品味，再产出同一层级但原创的结果。 | [OMO Slim](https://github.com/alvinunreal/oh-my-opencode-slim) `deanchor`（已做 DSH 适配） | MIT | 可判定的三段式自检、覆盖「样例已在会话里」的触发条件、「模板是格式约束」规则，以及双语描述。 |
| [`handoff-review/`](../skills/handoff-review/) | 由当前智能体驱动的交接评审：在会话里写交接，启动只读 reviewer 子智能体，逐条带证据权衡、做最小修复，再把同一个 reviewer 送去下一轮（默认 2 轮，硬上限 3）。 | OpenChamber `/handoff-review` magic prompts（`session.review*`） | MIT（提示词改编） | 用技能路线替代自动双会话插件：`subagent` + `send_message` 取代创建会话、文件协议与自动往返；无命令、无文件、不提交。 |
| [`write-plugin-docs/`](../skills/write-plugin-docs/) | 编写或审查 DSH 插件文档：双语 `meta.description`、Detail（Overview）页、中英文 README、16:9 Overview 图与包元数据。 | 自写（DSH 原生） | MIT（本仓库） | 区分 DSH 0.4.0-rc.2 的实际行为与技能默认写法，按每个 locale 声明的 `meta.detail` 解析实际文档，并附带零依赖校验脚本（`scripts/check-dsh-plugin-docs.mjs`）。 |
| [`translate-zh-en/`](../skills/translate-zh-en/) | 中英双向翻译：译意不译句，目标语要读起来地道，保留原文用途与语气、代码与术语，默认只交付译文。 | 自写（DSH 原生） | MIT（本仓库） | frontmatter 加引号以通过严格 YAML；按方向给出具体要点（中→英用主动与短句，英→中拆长定语）；明确保护代码、占位符与 Markdown；压缩对照示例。 |

## 说明

- 脚本是普通 Node（`.mjs`），不依赖第三方库；`install-review` 的扫描器是只读的，
  只有在你明确要求审查某个 npm / GitHub 目标时才会下载。
- `dsh-plugin-ui-preview` 处于**暂停并已归档**状态，位于
  [`archive/dsh-plugin-ui-preview/`](../archive/dsh-plugin-ui-preview/)，且刻意不安装。
  被暂停或不再继续的技能会移到 `archive/`，而不是留在这里。它的隔离与收尾路径只做过
  推理与零星实测——从未在真实插件上端到端验证过——而且它依赖 `bsk`，后者需要完整权限
  而不是工作区权限。用得越顺就意味着把沙箱开得越大。恢复条件见
  [`todo/dsh-plugin-ui-preview-skill.md`](../todo/dsh-plugin-ui-preview-skill.md)。
- 技能是用户级的：个人规则放项目的 `AGENTS.md` 或技能自身；绝不把本机绝对路径、密钥
  或凭据提交进技能。
- 来源记录在上面的表格里；对应的 `todo/` 条目记录借用了什么、为 DSH 改了什么、以及
  如何验证。每个改编技能的第三方版权行与 MIT 许可文本都收录在
  [`THIRD-PARTY.md`](../skills/THIRD-PARTY.md)。
- 修改任何 `SKILL.md` 之后跑一次 `node scripts/check-skills.mjs`：它能抓到严格 YAML
  的陷阱（未加引号的 `: ` 会让整个技能被丢弃）、未知或拼错的 invocation 键、`name`
  与目录名不符，以及非布尔的 invocation 取值。修改已安装的技能不会刷新当前会话的
  `/` 菜单——DSH 按会话缓存用户可调用的目录——所以要新开会话验证菜单变化。
- Invocation 策略：默认技能既可由模型调用，也可由用户调用。三处例外是刻意的。
  `handoff-review` 设 `disable-model-invocation: true`，因为它会多轮拉起 reviewer
  子智能体：只保留 `/handoff-review`，其描述也不再出现在模型目录里。`ai-estimates`、
  `deanchor` 与 `verification-planning` 设 `user-invocable: false`，因为它们改变的是
  模型的工作方式而不是按需执行任务：它们仍可由模型调用，但从 `/` 菜单里消失。
  `deepwork` 故意保留两个入口。当已归档的 `dsh-plugin-ui-preview` 移回并恢复时，它也应设
  `disable-model-invocation: true`：它会启动宿主且需要完整权限的 `bsk`，绝不能自己启动。
