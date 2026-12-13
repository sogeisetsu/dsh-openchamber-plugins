# dsh-openchamber-plugins

[English](../README.md) | 中文

🚧 **开发进行中。** 本仓库把 [OpenChamber](https://github.com/openchamber/openchamber)
（面向 OpenCode 的桌面 / 网页工作区）里的实用功能，以及其他 agent 生态里精选的
技能，移植到 [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness)，
让 DSH 用户获得 DSH 本身没有提供的便利。

这里的一切都还不稳定：API、布局和插件名都可能变化。

中文文档：就是本文件。英文 `AGENTS.md` 的中文翻译 `ZH/AGENTS-zh.md` 只在本地维护，
不提交到仓库。

版本历史——每个整仓版本发布了哪些插件：
[`CHANGELOG.md`](../CHANGELOG.md)，中文版：[`CHANGELOG-zh.md`](CHANGELOG-zh.md)。
它只是索引，完整的双语说明在各次 GitHub Release 正文里。

## 插件

| 插件 | 功能 | 状态 |
| --- | --- | --- |
| [`dsh-collapse-long-user-messages`](../plugins/dsh-collapse-long-user-messages) | 把超长的用户消息气泡折叠为可配置的行数（默认两行），下方提供小号 Show more / Show less 控件；也覆盖 `/plan` 这类 steering 提示。可在「设置 → 通用」中启用并选择 2–10 行。 | 已交付 —— 打包安装 |
| [`dsh-files-show-hidden`](../plugins/dsh-files-show-hidden) | 在右侧栏文件页的头部加一个眼睛开关；通过驱动文件浏览器自己的隐藏项设置来显示或隐藏以点开头的文件和文件夹，偏好仍由文件浏览器自己保存。 | 已交付 —— 打包安装 |
| [`dsh-git-operations`](../plugins/dsh-git-operations) | 新增 Git 操作工具：只有工作区写权限也能完成 clone、fetch、pull、push 和本地 Git，不必反复提权——支持单条命令、单进程批量只读、失败即停的写命令链；凭据只用于单次调用，输出自动打码，工作区外路径仍拒绝。随包附带 `git-usage-report` 技能（读取会话归档统计该工具的实际使用情况）。 | 已交付 —— 打包安装 |
| [`dsh-large-text-paste`](../plugins/dsh-large-text-paste) | 粘贴大段纯文本时转成 `pasted-context-N.txt` 附件，而不是塞满输入框；「通用」设置里可选每次询问 / 总是附加为文件 / 总是直接粘贴，发送后点击附件即可预览文本；还有一个开关让未发送的粘贴文件和图片在切换对话后保留。 | 已交付 —— 打包安装 |
| [`@sogeisetsu/dsh-mermaid`](../plugins/dsh-mermaid) | 把对话和右侧栏 Markdown 预览里的 Mermaid 代码块渲染成图表：配色实时取自 DSH 主题变量，支持查看源码、点击放大浮层、导出 SVG / PNG，内置离线的 Mermaid 11。客户端包由 `build.mjs` 从 `src/client-body.js` 与内置发行版构建。 | 已交付 —— 打包安装 |
| [`dsh-summary-command`](../plugins/dsh-summary-command) | 在输入框的斜杠菜单里加一行本地化的 `/summary [topic]`（图标、`总结` / `Summary`、说明文字），让当前会话产出一份非破坏性、可直接交接的摘要，且不动用户正在写的草稿；提示词移植自 OpenChamber 的 `/summary` magic prompt。 | 已交付 —— 打包安装 |
| [`dsh-ai-rename`](../plugins/dsh-ai-rename) | 在侧栏会话菜单（右键与 `⋯`）加入「AI 重命名」：用最近三个已完成轮次加随机抽取的两条更早轮次生成标题；实测的 token 阶梯保证思考型模型也能产出正文；输出语言跟随会话。侧栏标题旁用品牌色脉冲星标汇报进度（结束变绿勾 / 红叉），与行自身的转圈运行圆点明显区分；模型输出期间改走尾随位与悬停卡，状态不会被盖住。 | 已交付 —— 打包安装 |
| [`dsh-model-favorites`](../plugins/dsh-model-favorites) | OpenChamber 风格模型选择器：替换输入框官方模型选择器的插件，每个模型行都有星标；收藏的模型在顶部获得快捷区，同时保留在所属提供商分组中，之后是最近使用；内置搜索、模糊匹配、分组折叠、思考、行内上下文、提供商/能力详情、拖拽排序，以及贴合 DSH 的菜单材质与字体。官方 label 席位（OpenCode Go 额度倍率）与 options 席位（智能体团队）继续工作。 | 已交付 —— 打包安装 |
| [`dsh-selection-tools`](../plugins/dsh-selection-tools) | 翻译在对话里选中的文字。单个单词弹出卡片，给出美/英音标、按词性分组的中文释义与发音；句子分段翻译并显示进度、支持重试与切换目标语言，离线词典（ECDICT / ipa-dict）让单词卡断网也能用。可选的 AI 翻译把选中文字（单词还带上所在句子作为语境）发给设置里选定的模型——可跟随当前对话，也可固定一个；按该路由的最低思考档发起，并分别显示输入、输出与「其中推理」token。同一气泡还支持划词评论：选中文字加一句评论暂存为草稿芯片，列在输入框上方，可就地编辑与删除，发送时序列化成引用块加评论。评论也支持 Markdown 文件预览（自带文件路径出处）；会话运行时输入框留空按 Enter 可整队插话。 | 已交付 —— 打包安装 |
| [`dsh-style-switcher`](../plugins/dsh-style-switcher) | 在左侧栏提供「视觉风格」面板：18 套精调外观、浅色与深色可分别选择、内置 12 个 SIL OFL 1.1 字体文件，并把字体拆成界面骨架、对话正文、标题、代码与终端五个槽位，每槽可选一个主字体加可选的中文补充字体，且与宿主「设置 → 通用」的字体设置双向一致。标题槽位同时作用于会话头标题，代码支持连字与字重，关掉自定义字体时仍保留已选配置。 | 已交付 —— 打包安装 |
| [`dsh-markdown-table-to-clipboard`](../plugins/dsh-markdown-table-to-clipboard) | 给助手回复里的 Markdown 表格加复制按钮：点一下只复制这张表格为 Markdown（保留链接，渲染器标记对齐时保留对齐），成功后短暂闪对勾。reasoning、工具结果和产品界面里的表格不加按钮。 | 已交付 —— 打包安装 |
| [`dsh-composer-draft-refine`](../plugins/dsh-composer-draft-refine) | 在输入框旁加一个小星星按钮：点一下，当前会话模型把草稿改写成更清晰、更具体的同一条请求（不翻译、不虚构），当场替换并可一键撤销；期间草稿被改过就丢弃结果。草稿不会被发送；含引用 chip 的草稿本版本拒绝处理。 | 已交付 —— 打包安装 |

## 暂停的工作

[`dsh-sidebar-search`](../archive/dsh-sidebar-search) 已于 2026 年 11 月暂停，不再
安装。它的源码保留在 [`archive/`](../archive/) 下，同目录还有一份
[复盘报告](../archive/dsh-sidebar-search/POSTMORTEM.md)，记录导致暂停的宿主服务
故障以及安全重启的规则。想法记录见
[`todo/sidebar-search.md`](../todo/sidebar-search.md)。

[`dsh-plugin-ui-preview`](../archive/dsh-plugin-ui-preview) 也于 2026 年 11 月暂停，
并且是**刻意不安装**的：它的隔离与收尾路径没有在真实插件上端到端验证过，而且它依赖
`bsk`——而 `bsk` 需要完整权限而不是工作区权限，用得越顺就意味着把沙箱开得越大。源码
已移入 [`archive/`](../archive/)，因此不再是发布的技能集合的一部分；想法记录见
[`todo/dsh-plugin-ui-preview-skill.md`](../todo/dsh-plugin-ui-preview-skill.md)。

## 技能

用户级技能放在 [`skills/`](../skills/)：每个技能一个目录，目录里是 `SKILL.md`
（需要时带零依赖的脚本、参考文档或模板）。把目录复制到 `<dshHome>/skills/` 即可安装；
DSH 会自动发现变化，无需重启。

项目级技能放在 [`.dsh/skills/`](../.dsh/skills/)：随仓库一起提交，在 rank 100
被发现，因此不需要安装步骤。[`zh-doc-sync`](../.dsh/skills/zh-doc-sync) 负责让
`ZH/` 里的中文文档与英文源保持一致；
[`plugin-name-audit`](../.dsh/skills/plugin-name-audit) 把 `plugins/` 下的 bundle
名称对照社区里流行的插件核对一遍，避免新插件用上社区已经占用的名字。

| 技能 | 功能 | 来源 |
| --- | --- | --- |
| [`reflect`](../skills/reflect) | 复盘最近的工作，找出重复摩擦，提出最小可复用资产 —— 一条 `AGENTS.md` 规则、一个技能、一个插件设置、一个定时任务，或者什么都不做。 | OMO Slim 的 `reflect`，已做 DSH 适配 |
| [`grilling`](../skills/grilling) | 用设计树式追问压力测试一个计划或决定：frontier 轮次、`❓ / ➡️` 格式，事实由子代理去查。 | Matt Pocock 的 `grilling`，近乎逐字移植 |
| [`install-review`](../skills/install-review) | 安装前只读审查技能、DSH 插件、npm 包、tarball 或 GitHub 仓库，最终给出 `PASS` / `WARN` / `BLOCK`。 | `skill-vetter`（A 轨）与自建插件审查（B 轨）合并 |
| [`init`](../skills/init) | 扫描仓库，用已核实的命令、架构与约定创建或改进项目根目录的 `AGENTS.md`；不碰全局指令文件。 | OpenCode `/init` 行为，DSH 原生实现 |
| [`catch-up`](../skills/catch-up) | 离开一段时间后帮你重新定位项目：git 状态、最近工作、可选的会话历史，最后给出一屏结论和一个实质性的下一步。只读。 | OpenChamber 的 `/catch-up`，已做 DSH 适配 |
| [`verification-planning`](../skills/verification-planning) | 在非平凡改动前设计项目专属的证据路径，并在实现后报告证据是成立、受限还是被推翻。 | OMO Slim 的 `verification-planning`，已做 DSH 适配 |
| [`simplify`](../skills/simplify) | 行为等价地简化代码：五条原则、一次改一处、跟随项目约定、用可复现证据验证。 | OMO Slim 的 `simplify`，已做 DSH 适配 |
| [`deepwork`](../skills/deepwork) | 把大型高风险工作拆成多个 pass，用 lane、独立评审 gate 和 step-back 推进，并映射到 DSH 的 Goal / Plan / Todo / Subagent。 | OMO Slim 的 `deepwork` 原则，已做 DSH 适配 |
| [`dsh-surface-check`](../skills/dsh-surface-check) | 在给用户任何界面操作建议前，判定当前会话是 Desktop、浏览器 Web 还是 CLI/headless，避免让桌面端用户按 F5。 | 自写，DSH 原生 |
| [`external-submission`](../skills/external-submission) | 对外提 issue / PR / 安全报告前的清单：读目标仓库政策、选私密渠道、搜重复、脱敏、如实说明 AI 参与，并在发布前取得用户同意。 | 自写，DSH 原生（最初在使用 OpenCode 时起草） |
| [`ai-estimates`](../skills/ai-estimates) | 按「人 + AI 协作」估算工期：AI 生成按 AI 速度，决策与审批按人的速度，给区间并指出主导项。 | OMO Slim 的 `ai-estimates`，已做 DSH 适配 |
| [`deanchor`](../skills/deanchor) | 把示例/模板当作意图证据而不是抄写对象：提炼共有意图，产出同层级但原创的结果。 | OMO Slim 的 `deanchor`，已做 DSH 适配 |
| [`handoff-review`](../skills/handoff-review) | 主智能体在会话里写交接，只读评审子智能体分多轮辩驳，主智能体再做最小修复；改编自 OpenChamber 的 `/handoff-review` 提示词。 | OpenChamber `session.review*` magic prompts，DSH 子智能体驱动 |

## 参考笔记

[`docs/`](../docs/README.md) 存放做插件时了解到的 DSH 内部行为——公开文档没写清楚的
那些，每条笔记都写明它是对着哪个已安装版本核实的：

- [`docs/dsh-slash-menu-rows.md`](../docs/dsh-slash-menu-rows.md)——第三方命令怎么
  在输入框的 `/` 菜单里拿到一行「看起来像官方」的呈现：为什么 Host 的
  `CommandDefinition` 带不了 label 和图标、`commandUi` 贡献行与自建
  `inputTriggers` 源的区别、分组顺序和无标题分组的手法，以及两种路线各自的代价。
- [`docs/dsh-selection-text-interactions.md`](../docs/dsh-selection-text-interactions.md)
  ——为什么划词浮条里的第二颗按钮永远不显示、怎样用更低的插槽优先级遮蔽内置的
  `quote` occupant，以及结果卡为什么必须放进 `shell.overlay` 而不是选区表面里。
- [`docs/dsh-calling-a-model-from-a-plugin.md`](../docs/dsh-calling-a-model-from-a-plugin.md)
  ——怎样通过 `ctx.llm` 用当前对话自己的模型做一次不经 Agent 轮次的调用、怎样读到
  当前选择，以及为什么 profile 里的插件无法直接 import Harness 包。

## 安装

需要 DSH `>= 0.2.2-rc.1`。

每个插件都是独立的 DSH bundle。通过插件管理器（或 `plugin_manager` 的
`install_bundle`）从打包产物安装：在插件目录里执行 `pnpm pack`，然后安装生成的
tarball。

> **开发期间**，插件通过把工作目录 link 进 DSH profile 来安装（`link:` 依赖加
> 目录 junction），改动会立即生效。这只是开发期的便利方式。完成的功能必须作为
> 真正的包安装 —— 见 [AGENTS.md](../AGENTS.md)（*安装模型*）。

两个需要注意的行为：

- `client.js` 的改动在页面/窗口重载后生效；在 Desktop 上，新安装的 Client 半区
  有时禁用 → 启用还不够，若新槽位或注入的 UI 没出现，需要完全退出并重启 DSH。
  Host 改动（`index.js`）或 `cordis.patch.yml` 改动也需要重启，因为 bundle patch
  在启动时组装。
- bundle patch 会在每次安装、移除、启用、停用时重新组装。不要把「覆盖别的
  bundle 的行」这种部署级配置写进插件补丁 —— 写进 profile 自己的 patch 层。
  已归档的 [`dsh-sidebar-search`](../archive/dsh-sidebar-search) 展示了这种耦合
  能破坏什么。

## 目录结构

```
.dsh/skills/
  zh-doc-sync/          # keep ZH/ translations in sync with English docs
  plugin-name-audit/    # flag plugin names that collide with popular community plugins
todo/                   # idea backlog; see todo/README.md
docs/                   # durable knowledge notes on DSH internals; see docs/README.md
plugins/
  dsh-collapse-long-user-messages/ # chat long user message collapsing (client half, host stub)
  dsh-files-show-hidden/ # files-page hidden-entry toggle (client half, host stub)
  dsh-git-operations/ # workspace-write git operations tool (clone/fetch/pull/push/local) + git-usage-report skill
  dsh-large-text-paste/ # large paste → .txt attachment; keeps unsent drafts across switches (client half + preview route)
  dsh-mermaid/ # mermaid fence renderer for chat and markdown preview (vendored mermaid, built client)
  dsh-summary-command/  # /summary slash-menu row (client half, host stub)
  dsh-ai-rename/        # session menu AI rename (host routes + client action)
  dsh-model-favorites/  # model picker: row stars, favorites shortcut + provider groups, capability hover card (client + host route)
  dsh-selection-tools/ # selection tools: word card with IPA/meanings, chunked sentences, optional AI
  dsh-style-switcher/   # visual styles & custom fonts panel (client + host asset/font routes)
  dsh-markdown-table-to-clipboard/ # assistant-reply Markdown table copy button (client half, host stub)
  dsh-composer-draft-refine/ # composer sparkle button refining the draft via the session model (client + host route)
archive/
  dsh-sidebar-search/   # paused sidebar search; source + postmortem
  dsh-plugin-ui-preview/ # paused plugin-UI visual verification skill
skills/
  reflect/              # review repeated work → smallest reusable asset
  grilling/             # design-tree interview for plans and decisions
  install-review/       # pre-install review of skills, plugins, npm packages
  init/                 # initialize project AGENTS.md (/init)
  catch-up/             # post-absence project orientation (read-only)
  verification-planning/ # design the evidence path before a non-trivial change
  simplify/             # behavior-preserving code cleanup
  deepwork/             # multi-pass workflow for large, high-risk work
  dsh-surface-check/    # Desktop / Web / CLI surface check before UI advice
  external-submission/  # external issue / PR / security submission rules
  ai-estimates/         # human + AI collaboration estimates
  deanchor/             # examples as intent evidence, not copy targets
  handoff-review/       # subagent-driven handoff review with rebuttal rounds
ZH/                     # Chinese docs; README-zh.md is committed, AGENTS-zh.md is local-only
```

`openchamber/` 是移植时使用的只读参考 checkout，已被 git 忽略，不属于本仓库。

## 致谢

- `/summary` 的提示词来自 OpenChamber 的 `packages/ui/src/lib/magicPrompts.ts`
  （`session.summary.*`），MIT 许可。
- `handoff-review` 技能与 `dsh-ai-rename` 的标题提示词改编自 OpenChamber 的
  `session.review*` 和 `sessionTitle` 提示词，MIT 许可。
- `dsh-model-favorites` 的设计灵感来自 OpenChamber 的模型选择器，MIT 许可；没有复制
  OpenChamber 的代码。
- `grilling` 改编自 [Matt Pocock 的 skills](https://github.com/mattpocock/skills)，MIT 许可。
- `reflect` 改编自 [OMO Slim](https://github.com/alvinunreal/oh-my-opencode-slim)，MIT 许可。
- `catch-up` 改编自 OpenChamber 的 `/catch-up` magic prompt（`session.catchup.instructions`），MIT 许可。
- `simplify`、`verification-planning`、`deepwork` 改编自 [OMO Slim](https://github.com/alvinunreal/oh-my-opencode-slim)，MIT 许可。
- `dsh-surface-check` 与 `dsh-plugin-ui-preview` 是自写的 DSH 原生技能。
- `external-submission` 是本仓库作者的原创：最初在使用 OpenCode 时起草，之后在本仓库
  重写为 DSH 技能，没有复制任何上游文本。
- `ai-estimates`、`deanchor` 改编自 [OMO Slim](https://github.com/alvinunreal/oh-my-opencode-slim)，MIT 许可。
- `install-review` 改编自
  [UseAI-pro/openclaw-skills-security](https://github.com/UseAI-pro/openclaw-skills-security)
  的 `skill-vetter`（`Copyright (c) 2026 UseAI.pro`，MIT），并与自建的插件审查流程
  合并。
- 每个改编技能的第三方版权行与 MIT 许可文本见
  [`skills/THIRD-PARTY.md`](../skills/THIRD-PARTY.md)。
- `init` 移植了 OpenCode `/init` 命令的行为（[Rules → Initialize](https://opencode.ai/docs/rules#initialize)），MIT 许可；未复制上游提示词文本。
- 已归档的侧栏搜索，其行为与命令面板形态参考了 dsh-claude-style 的侧栏搜索和
  OpenChamber 的搜索界面。
- 长用户消息折叠参考了 OpenChamber 的 `UserTextPart.tsx`（两行 clamp 与溢出检测）
  和 `MessageBody.tsx`（共享的 Show more / Show less 控件），MIT 许可。
- `dsh-selection-tools` 的划词评论流程（评论暂存在输入框上方、发送时拼进消息）
  参考 OpenChamber 的行内评论（`InlineCommentDraft` 与 composer chips），MIT 许可。

## 许可

MIT —— 见 [LICENSE](../LICENSE)。

[![](https://img.shields.io/badge/powered_by-dsh-4D6BFE?style=flat-square&logo=deepseek&logoColor=white)](https://github.com/deepseek-ai/deepseek-harness)
