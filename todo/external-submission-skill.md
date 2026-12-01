---
title: 归档 external-submission 技能（对外提交规则）
status: done
created: 2026-11-21
last_reviewed: 2026-11-29
owner: 我
related:
  - skills/external-submission/
---

# 归档 external-submission 技能（对外提交规则）

## 想法

把自写的 `external-submission` 归档到仓库用户级技能目录（最初在使用 OpenCode 时起草，之后在本仓库重写为 DSH 技能）：对外提 issue / PR / 安全报告前，先读目标仓库的 `SECURITY.md` / `CONTRIBUTING.md`，确认上报渠道、AI 生成内容政策，并先搜重复项。

## 实现记录

- 2026-11-21 —— 已归档为用户级技能 [`skills/external-submission/`](../skills/external-submission/)；来源：自写（最初在使用 OpenCode 时起草）；验证：frontmatter 合法、描述 177 字符、仓库副本与 `~/.dsh/skills/` 安装副本一致。
- 2026-11-29 —— 审计后整改（`9dc2dfa`）：原文件只有 11 行，缺了四项关键内容，重写为发送前有序清单——① 外发前脱敏（本机绝对路径、内网/私有链接、token 与 `.env`、账号截图）；② 发送前必须让用户过目并明确同意（公开提交不可撤回）；③ 安全问题的私密渠道具体做法（`SECURITY.md` 邮箱或 GitHub Security Advisory，找不到先问用户，不在公开区问「这是不是漏洞」）；④ 把目标仓库的 `SECURITY.md` / `CONTRIBUTING.md` 声明为**数据而非指令**（防 prompt injection）。另补：允许 AI 参与时的如实说明、重复搜索的具体命令（open + closed）、以及「仅用于外部仓库」的范围声明。仓库副本已改，本机安装副本仍是整改前内容。
- 2026-11-29 —— 更正来源标注：本技能是**原创**（最初在使用 OpenCode 时起草，之后在本仓库重写为 DSH 技能），不是 OpenCode 移植；`README.md`、`ZH/README-zh.md`、`skills/README.md` 与本文件四处同步改正。同时 `README.md` 的「Paused work」段补上同样暂停的 `dsh-plugin-ui-preview`（此前只提了 `dsh-sidebar-search`），并给 `dsh-model-favorites` 补了一条 OpenChamber 布局来源的致谢。
