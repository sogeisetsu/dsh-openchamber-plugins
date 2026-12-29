# todo/

本仓库的想法清单：想做的事、想尝试的东西、想记住的点子。每条想法单独一个
Markdown 文件。本 README 是索引和状态看板——用它看清有哪些文件、每个文件是
做什么的、是否过时，以及对应想法有没有在实现。

本文件夹由 Git 跟踪，且必须保持如此。不要把 `todo/` 加进 `.gitignore`。

## 基本规则

1. **一个文件只记一条想法。** 文件名用英文小写短横线形式
   （`kebab-case-title.md`，例如 `table-copy-button.md`），不要把新想法
   追加到已有文件里。
2. **每条想法文件都从 [`_TEMPLATE.md`](_TEMPLATE.md) 复制。** 保留 front
   matter，下面的表格靠它核对。
3. **新增文件、改变状态、标记过时或关联实现时，必须在同一次改动里更新本
   README。**
4. **想法文件是事实来源，本 README 是看板。** 两者不一致就同时修正。
5. 本文件夹下的 README、模板和想法文件一律用**简体中文**书写；技术名词、
   代码路径和命令可以保留英文。

## 文件状态

front matter 和表格中使用以下状态：

| 状态 | 含义 |
| --- | --- |
| `backlog` | 已记录，未排期、未开始。 |
| `in-progress` | 正在实现；文件必须链接实现位置（插件目录、分支或 PR）。 |
| `blocked` | 被明确的阻塞项卡住，解决前无法推进。 |
| `done` | 已实现并交付/合并；文件保留作历史记录。 |
| `dropped` | 已明确不做；文件保留并写明原因。 |

`_TEMPLATE.md` 不是想法，状态为 `template`。

## 过时判定

满足任一条件，想法文件即视为**过时**：

- `last_reviewed` 比下面记录的上次全面检查日期早 **90 天**以上；
- 状态为 `backlog`，且 **180 天**内没有任何变化。

过时是提醒重新决策，不是删除。检查时要么重申这条想法（更新
`last_reviewed` 和表格），要么设 `status: dropped` 并写明原因。标为
`in-progress` 却没有链接实现，属于登记错误，不算“新鲜”。

## 文件

上次全面检查：**2026-11-21**。

| 文件 | 用途 | 状态 | 是否过时 | 是否在实现 |
| --- | --- | --- | --- | --- |
| [`_TEMPLATE.md`](_TEMPLATE.md) | 新想法文件的复制模板。 | `template` | 不适用 | 不适用 |
| [`behavior-settings-global-agents-md.md`](behavior-settings-global-agents-md.md) | 在 Settings 里加「行为」分区：编辑全局 AGENTS.md（带 Markdown 预览小眼睛）并设置回复风格预设。 | `backlog` | 否 | 否 |
| [`collapse-long-user-messages.md`](collapse-long-user-messages.md) | 折叠超长的用户消息气泡，展开/收起按钮复刻 OpenChamber 的 Show more / Show less；已交付为插件 `plugins/dsh-collapse-long-user-messages/`，支持 General 设置行数和 `/plan` 等 steering 消息。 | `done` | 否 | 已交付（打包安装） |
| [`btw-side-question.md`](btw-side-question.md) | 复刻 OpenChamber 的 `/btw` 侧问：fork 临时会话答题，composer 上方流式面板，可收起/保留/丢弃。 | `backlog` | 否 | 否 |
| [`session-delete-cascade-cleanup.md`](session-delete-cascade-cleanup.md) | 先行为不变地简化 `dsh-session-delete-cascade`，再加「删会话时按引用清理图片」能力。 | `backlog` | 否 | 否 |
| [`prompt-enhance-button.md`](prompt-enhance-button.md) | 从 `dsh-agent-enhancer` 提取提示词优化：输入框小星星按钮，一键增强草稿并可撤销。 | `done` | 否 | 已交付（[`plugins/dsh-composer-draft-refine/`](../plugins/dsh-composer-draft-refine/)，0.1.1 打包安装） |
| [`session-notifications.md`](session-notifications.md) | 类似 OpenChamber 的会话系统通知：完成/出错/提问/待批准时提醒，点击跳转会话，可配模板。 | `backlog` | 否 | 否 |
| [`large-text-paste-to-file.md`](large-text-paste-to-file.md) | 粘贴大段文字时按设置自动/询问转成 `.txt` 文件附件，保持输入框整洁。 | `done` | 否 | 已交付（[`plugins/dsh-large-text-paste/`](../plugins/dsh-large-text-paste/)，打包安装；双击粘贴变体未做） |
| [`simplify-skill.md`](simplify-skill.md) | 移植 OMO Slim 的 simplify 技能：行为等价地简化代码，DSH 用户级 SKILL.md。 | `done` | 否 | 已交付（[`skills/simplify/`](../skills/simplify)） |
| [`catch-up-skill.md`](catch-up-skill.md) | 移植 OpenChamber 的 `/catch-up`：查 git 状态 + 会话历史，快速说清「项目现在到哪了」。 | `done` | 否 | 已交付（[`skills/catch-up/`](../skills/catch-up)） |
| [`in-conversation-find.md`](in-conversation-find.md) | Ctrl+F 搜索当前会话并跳转到命中消息，复刻 OpenChamber 的会话内搜索。 | `backlog` | 否 | 否 |
| [`table-copy-button.md`](table-copy-button.md) | 对话与侧边栏 Markdown 预览表格复制；回答页脚显示与官方一致的用时、可点击明细、整条回答复制为图片，以及隐藏点赞/点踩的设置；拆成三个带简介的组件。 | `done` | 否 | 已交付（[`plugins/dsh-markdown-table-to-clipboard/`](../plugins/dsh-markdown-table-to-clipboard/)，0.5.0 打包安装） |
| [`handoff-review-shuttle.md`](handoff-review-shuttle.md) | 交接评审：已按用户改法交付用户级技能 `skills/handoff-review/`（子智能体多轮辩驳）；原自动往返插件方案保留为历史对照，未实现。 | `done` | 否 | 已交付（技能） |
| [`init-command.md`](init-command.md) | 实现 OpenCode 的 `/init`：扫描仓库并创建/更新项目 AGENTS.md（已交付为用户级技能 `skills/init/`）。 | `done` | 否 | 已交付 |
| [`ai-rename-session.md`](ai-rename-session.md) | 会话侧栏菜单「AI 重命名」：最近 3 轮 + 随机 2 条更早轮次生成标题，已交付 `plugins/dsh-ai-rename/`。 | `done` | 否 | 已交付（打包安装） |
| [`prompt-history.md`](prompt-history.md) | 输入框 ↑↓ 回溯历史 + 可搜索历史面板（参考 OpenChamber / dsh-agent-enhancer）。 | `backlog` | 否 | 否 |
| [`mcp-management-page.md`](mcp-management-page.md) | 设置里的 MCP 服务器管理页：增删/启停/状态，含三条落地路线与安全边界。 | `backlog` | 否 | 否 |
| [`verification-planning-skill.md`](verification-planning-skill.md) | OMO Slim 的 verification-planning 技能移植：先设计证据路径再实现（用户级 SKILL.md）。 | `done` | 否 | 已交付（[`skills/verification-planning/`](../skills/verification-planning)） |
| [`deepwork-workflow.md`](deepwork-workflow.md) | deepwork 原则移植：分 pass 推进，适配 DSH 的 Goal/Plan/Subagent/Team，不搬 OMO 7 agent 文本。 | `done` | 否 | 已交付（[`skills/deepwork/`](../skills/deepwork)） |
| [`reflect-skill.md`](reflect-skill.md) | OMO Slim 的 reflect 技能：复盘→最小可复用改进，DSH 化后归档（含会话 miner 与作用域门槛）。 | `done` | 否 | 已交付 |
| [`grilling-skill.md`](grilling-skill.md) | Matt Pocock 的 grilling 技能：设计树式追问评审，逐字移植归档。 | `done` | 否 | 已交付 |
| [`install-review-skill.md`](install-review-skill.md) | 合并 skill-vetter 与自建插件审查的安装前审查技能（PASS/WARN/BLOCK，含离线扫描脚本）。 | `done` | 否 | 已交付 |
| [`summary-command-plugin.md`](summary-command-plugin.md) | OpenChamber `/summary` 移植为斜杠菜单里的客户端命令行（`dsh-summary-command`，图标 + 中文标签，保留 `<topic>` 参数）。 | `done` | 否 | 已交付（tarball 打包安装） |
| [`style-switcher-plugin.md`](style-switcher-plugin.md) | 左侧栏「视觉风格」面板插件（`dsh-style-switcher`）：20 套精调外观、浅/深色独立选择、12 款内置 OFL 字体，字体拆成 5 个槽位并与宿主原生字体设置双向同步。 | `done` | 否 | 已交付（[`plugins/dsh-style-switcher/`](../plugins/dsh-style-switcher/)，tarball 打包安装） |
| [`dsh-surface-check-skill.md`](dsh-surface-check-skill.md) | 归档自写的 dsh-surface-check：先判定 Desktop / Web / CLI，再给界面操作建议。 | `done` | 否 | 已交付（[`skills/dsh-surface-check/`](../skills/dsh-surface-check)） |
| [`dsh-plugin-ui-preview-skill.md`](dsh-plugin-ui-preview-skill.md) | 归档自写的 dsh-plugin-ui-preview：隔离 DSH_HOME + bsk 截图的插件 UI 视觉验证。**开发暂停**：安全性未真实验证，且依赖需要完整权限的 `bsk`；源码已移入 `archive/dsh-plugin-ui-preview/`。 | `blocked` | 否 | 否 |
| [`external-submission-skill.md`](external-submission-skill.md) | 归档 OpenCode 的 external-submission：对外 issue / PR / 安全报告的提交规则。 | `done` | 否 | 已交付（[`skills/external-submission/`](../skills/external-submission)） |
| [`ai-estimates-skill.md`](ai-estimates-skill.md) | 归档 OMO Slim 的 ai-estimates：按「人 + AI 协作」估算工期。 | `done` | 否 | 已交付（[`skills/ai-estimates/`](../skills/ai-estimates)） |
| [`deanchor-skill.md`](deanchor-skill.md) | 归档 OMO Slim 的 deanchor：把示例当意图证据，产出同层级原创结果。 | `done` | 否 | 已交付（[`skills/deanchor/`](../skills/deanchor)） |
| [`sidebar-search.md`](sidebar-search.md) | 侧栏搜索插件 `dsh-sidebar-search`：按消息内容/标题/项目搜索并提供快捷操作；已暂停，源码归档，待按补丁解耦方案重启。 | `blocked` | 否 | 否 |
| [`model-favorites-picker.md`](model-favorites-picker.md) | OpenChamber 风格模型选择器插件 `dsh-model-favorites`：接管 composer 模型席位，行级星标 + 收藏快捷区（保留原提供商分组）+ 最近使用 + 行内上下文 + 模糊搜索 + 收藏/提供商拖拽排序 + 思考记忆（可开关）+ 能力悬停卡，保留倍率与团队开关。 | `done` | 否 | 已交付（2.4.10 tarball 打包安装） |
| [`selection-quote-comments.md`](selection-quote-comments.md) | 划词引用评论：划词 → 写评论 → 评论+引用以行暂存在输入框上方，发送时拼成原生引用块；并入划词插件（已重命名为 `dsh-selection-tools`，另含 Markdown 预览评论与队列整队插话）。 | `done` | 否 | 已交付（0.5.24 tarball 打包安装，分支 `feature/selection-tools`） |
| [`windows-workspace-write-repair-description.md`](windows-workspace-write-repair-description.md) | 下次发布 `dsh-git-operations` 时把内置 Skill `windows-workspace-write-repair` 的描述从 466 字符压缩到 400 以内（DSH 目录上限 500，当前余 34）。 | `backlog` | 否 | 否 |

新增想法时：

1. **先查重**：搜本目录的文件名、front matter、正文和上表。同一个想法就更新
   原文件，不要新建；相关但不同的想法新建，并在两边的 `related` 里互相链接。
2. 把 `_TEMPLATE.md` 复制为 `<kebab-case-title>.md`。
3. 填写 front matter 和正文。
4. 在上表新增一行。
5. 把新文件和本 README 一起提交。

## Front matter

```yaml
---
title: 侧边栏搜索快捷键
status: backlog
created: 2026-11-15
last_reviewed: 2026-11-15
owner: 我
related:
  - archive/dsh-sidebar-search/
---
```

- `status` —— 上表列出的状态之一。
- `created` / `last_reviewed` —— ISO 日期（`YYYY-MM-DD`）；检查时只要动过
  文件，就更新 `last_reviewed`。
- `related` —— 相关代码、插件、issue 或 PR 的路径或链接；不确定就写 `[]`。
- `owner` —— 可选，负责思考这条想法的人。

正文通常按 `## 想法`、`## 为什么重要`、`## 草稿 / 待解决问题`、
`## 实现记录` 组织。有用的留下，没用的删掉。

## 实现追踪

只有表格里链接了工作发生的位置（例如 `plugins/dsh-summary-command/`、分支
或 PR），才算“正在实现”。`status: in-progress` 却没有链接是登记错误。工作
完成后，把状态设为 `done`，链接 merge/commit，并记录版本或日期。
