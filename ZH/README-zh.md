# dsh-openchamber-plugins

[English](../README.md) | 中文

[![DSH compatible | 0.4.x (>=0.4.0-rc.1)](https://img.shields.io/badge/DSH_compatible-0.4.x_%28%3E%3D0.4.0--rc.1%29-4D6BFE?style=flat-square&logo=deepseek&logoColor=white)](https://github.com/deepseek-ai/deepseek-harness)
[![Latest release](https://img.shields.io/github/v/release/sogeisetsu/dsh-openchamber-plugins?display_name=tag&sort=semver&style=flat-square)](https://github.com/sogeisetsu/dsh-openchamber-plugins/releases)
[![License: MIT + GPL-3.0-only](https://img.shields.io/badge/license-MIT%20%2B%20GPL--3.0--only-green?style=flat-square)](#许可)

为 [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness)（DSH）准备的插件与技能集合：填补 DSH 没有提供的日常便利，素材来自
[OpenChamber](https://github.com/openchamber/openchamber) 与其他 agent 生态的精选功能，包括长消息折叠、带收藏的模型选择器、Mermaid 图表、划词工具、草稿优化等等。需要 DSH `^0.4.0-rc.1`（0.4.x 系列）。

版本历史（每个版本发布了哪些插件）：[`CHANGELOG.md`](../CHANGELOG.md)，中文版：
[`CHANGELOG-zh.md`](CHANGELOG-zh.md)；完整的双语说明在各次
[GitHub Release](https://github.com/sogeisetsu/dsh-openchamber-plugins/releases) 里。

## 快速安装

下面的每个插件都发布在 npm 上。装任意一个只需一条命令（把 `<profile>` 换成你的
DSH profile 名），装完重启一次 DSH：

```sh
dsh plugin --profile <profile> add dsh-ai-rename@0.2.17
dsh plugin --profile <profile> add dsh-collapse-long-user-messages@0.1.23
dsh plugin --profile <profile> add dsh-composer-draft-refine@0.5.7
dsh plugin --profile <profile> add dsh-files-show-hidden@0.2.4
dsh plugin --profile <profile> add dsh-git-operations@2.11.1
dsh plugin --profile <profile> add dsh-large-text-paste@0.4.18
dsh plugin --profile <profile> add dsh-markdown-table-to-clipboard@0.6.4
dsh plugin --profile <profile> add @sogeisetsu/dsh-mermaid@1.1.8
dsh plugin --profile <profile> add dsh-model-favorites@2.4.23
dsh plugin --profile <profile> add dsh-selection-tools@0.5.65
dsh plugin --profile <profile> add dsh-style-switcher@1.20.0
dsh plugin --profile <profile> add dsh-summary-command@2.1.12
```

更喜欢 Release tarball？每次 GitHub Release 都带每个插件一个可直接安装的 tarball，下载 `.tgz` 后把路径传给同一条命令即可。设置与限制见各插件自己的 README。

## 插件

| 插件 | 版本 | 功能 |
| --- | --- | --- |
| [`dsh-ai-rename`](../plugins/dsh-ai-rename) | 0.2.17 | 侧栏会话菜单的 AI 重命名；标题取自最近轮次。 |
| [`dsh-collapse-long-user-messages`](../plugins/dsh-collapse-long-user-messages) | 0.1.23 | 把超长用户消息折叠为可配置的行数，带展开控件。 |
| [`dsh-composer-draft-refine`](../plugins/dsh-composer-draft-refine) | 0.5.7 | 输入框旁的星星按钮：把草稿改写成更清晰的请求，可一键撤销。 |
| [`dsh-files-show-hidden`](../plugins/dsh-files-show-hidden) | 0.2.4 | 文件页头部的眼睛开关，一键显示或隐藏点文件。 |
| [`dsh-git-operations`](../plugins/dsh-git-operations) | 2.11.1 | 只用工作区写权限的 Git 操作（clone/fetch/pull/push/local），带代理感知的网络提示/重试，附带用量报告和 Windows 受限工作区写入修复技能。 |
| [`dsh-large-text-paste`](../plugins/dsh-large-text-paste) | 0.4.18 | 把大段粘贴文本转成文件附件，而不是塞满输入框。 |
| [`dsh-markdown-table-to-clipboard`](../plugins/dsh-markdown-table-to-clipboard) | 0.6.4 | 对话与侧边栏预览里的表格复制按钮；回答页脚显示与官方一致的用时、可点击的模型/工具用时明细和整条回答复制为图片；以及隐藏点赞/点踩按钮的常规设置。 |
| [`@sogeisetsu/dsh-mermaid`](../plugins/dsh-mermaid) | 1.1.8 | 把 Mermaid 代码块渲染成图表，并为普通图片提供可复用的缩放/复制预览，支持右键复制与 SVG / PNG 导出。 |
| [`dsh-model-favorites`](../plugins/dsh-model-favorites) | 2.4.23 | 模型选择器：行内星标、收藏、分组与搜索。 |
| [`dsh-selection-tools`](../plugins/dsh-selection-tools) | 0.5.65 | 对话与 Markdown 预览划词：引用评论、单词卡、分段与 AI 翻译。 |
| [`dsh-style-switcher`](../plugins/dsh-style-switcher) | 1.20.0 | 视觉样式面板：精调外观、五种文本角色的内置字体，以及随外观切换的新会话 slogan。 |
| [`dsh-summary-command`](../plugins/dsh-summary-command) | 2.1.12 | 斜杠菜单里的 `/summary` 行，生成可交接的会话总结。 |

## 技能

日常 agent 工作的可复用技能——复盘、估算、离开后快速定位、代码简化等等。把技能目录复制到 `<dshHome>/skills/` 即可安装，无需重启。

| 技能 | 功能 | 来源 |
| --- | --- | --- |
| [`reflect`](../skills/reflect) | 复盘最近的工作，找出重复摩擦，提出最小可复用资产 —— 一条 `AGENTS.md` 规则、一个技能、一个插件设置、一个定时任务，或者什么都不做。 | OMO Slim 的 `reflect`，已做 DSH 适配 |
| [`grilling`](../skills/grilling) | 用设计树式追问压力测试一个计划或决定：frontier 轮次、`❓ / ➡️` 格式，事实由子代理去查。 | Matt Pocock 的 `grilling`，近乎逐字移植 |
| [`install-review`](../skills/install-review) | 安装前只读审查技能、DSH 插件、npm 包、tarball 或 GitHub 仓库，最终给出 `PASS` / `WARN` / `BLOCK`。 | `skill-vetter`（A 轨）与自建插件审查（B 轨）合并 |
| [`init`](../skills/init) | 扫描仓库，用已核实的命令、架构与约定创建或改进项目根目录的 `AGENTS.md`；不碰全局指令文件。 | OpenCode `/init` 行为，DSH 原生实现 |
| [`catch-up`](../skills/catch-up) | 离开一段时间后帮你重新定位项目：git 状态、最近工作、可选的会话历史，最后给出一屏结论和一个实质性的下一步。只读。 | OpenChamber 的 `/catch-up`，已做 DSH 适配 |
| [`verification-planning`](../skills/verification-planning) | 当现有检查无法判定改动是否正确时，设计项目专属的证据路径，并在实现后报告证据是成立、受限还是被推翻。 | OMO Slim 的 `verification-planning`，已做 DSH 适配 |
| [`simplify`](../skills/simplify) | 行为等价地简化代码：五条原则、一次改一处、跟随项目约定、用可复现证据验证。 | OMO Slim 的 `simplify`，已做 DSH 适配 |
| [`deepwork`](../skills/deepwork) | 把大型高风险工作拆成多个 pass，用 lane、独立评审 gate 和 step-back 推进，并映射到 DSH 的 Goal / Plan / Todo / Subagent。 | OMO Slim 的 `deepwork` 原则，已做 DSH 适配 |
| [`dsh-surface-check`](../skills/dsh-surface-check) | 在给用户任何界面操作建议前，判定当前会话是 Desktop、浏览器 Web 还是 CLI/headless，避免让桌面端用户按 F5。 | 自写，DSH 原生 |
| [`external-submission`](../skills/external-submission) | 对外提 issue / PR / 安全报告前的清单：读目标仓库政策、选私密渠道、搜重复、脱敏、如实说明 AI 参与，并在发布前取得用户同意。 | 自写，DSH 原生（最初在使用 OpenCode 时起草） |
| [`ai-estimates`](../skills/ai-estimates) | 按「人 + AI 协作」估算工期：AI 生成按 AI 速度，决策与审批按人的速度，给区间并指出主导项。 | OMO Slim 的 `ai-estimates`，已做 DSH 适配 |
| [`deanchor`](../skills/deanchor) | 把示例/模板当作意图证据而不是抄写对象：提炼共有意图，产出同层级但原创的结果。 | OMO Slim 的 `deanchor`，已做 DSH 适配 |
| [`handoff-review`](../skills/handoff-review) | 主智能体在会话里写交接，只读评审子智能体分多轮辩驳，主智能体再做最小修复；改编自 OpenChamber 的 `/handoff-review` 提示词。 | OpenChamber `session.review*` magic prompts，DSH 子智能体驱动 |
| [`write-plugin-docs`](../skills/write-plugin-docs) | 编写或审查 DSH 插件文档：双语简介、Detail（Overview）、README、16:9 Overview 图与包元数据，并附带校验脚本。 | 自写，DSH 原生 |
| [`translate-zh-en`](../skills/translate-zh-en) | 中英双向翻译：译意不译句，保留原文语气，代码与术语原样保留，交付地道的目标语文本。 | 自写，DSH 原生 |

## 暂停的工作

两个实验归档在 [`archive/`](../archive/) 下，不随发布分发：
[`dsh-sidebar-search`](../archive/dsh-sidebar-search)（宿主服务故障后暂停，见
[复盘报告](../archive/dsh-sidebar-search/POSTMORTEM.md)）与
[`dsh-plugin-ui-preview`](../archive/dsh-plugin-ui-preview)（隔离路径尚未端到端验证）。

## 贡献者须知

分支/提交流程、提交前检查、安装验证与发版规则见
[`CONTRIBUTING.md`](../CONTRIBUTING.md)；自动化代理以
[`AGENTS.md`](../AGENTS.md) 为准。

## 致谢

- OpenChamber（MIT）：`/summary` 与 `/handoff-review` 提示词、`/catch-up` 行为、模型选择器的灵感，以及 `dsh-collapse-long-user-messages` 与
  `dsh-selection-tools` 借鉴的消息折叠 / 内联评论行为。
- [Matt Pocock 的技能集](https://github.com/mattpocock/skills)（MIT）：`grilling`。
- [OMO Slim](https://github.com/alvinunreal/oh-my-opencode-slim)（MIT）：
  `reflect`、`simplify`、`verification-planning`、`deepwork`、`ai-estimates`、
  `deanchor`。
- [UseAI-pro/openclaw-skills-security](https://github.com/UseAI-pro/openclaw-skills-security)
  （MIT）：`install-review` 中的 `skill-vetter` 一轨。完整的第三方版权声明见
  [`skills/THIRD-PARTY.md`](../skills/THIRD-PARTY.md)。
- `init` 移植了 OpenCode `/init` 的行为（[规则文档](https://opencode.ai/docs/rules#initialize)，
  MIT），不抄上游提示词原文。`dsh-surface-check`、`external-submission` 与 `write-plugin-docs` 为本仓库原创。

## 许可

MIT —— 见 [LICENSE](../LICENSE)。这覆盖仓库自身的源码、文档与技能。

生成的词典数据文件
`plugins/dsh-selection-tools/client.dictionary.js` 内嵌了 GPL-3.0-only 的英音
IPA 数据，按 GPL-3.0-only 分发；详见其
[`THIRD-PARTY-NOTICES.md`](../plugins/dsh-selection-tools/THIRD-PARTY-NOTICES.md)
与 [`LICENSE-GPL-3.0.txt`](../plugins/dsh-selection-tools/LICENSE-GPL-3.0.txt)。
