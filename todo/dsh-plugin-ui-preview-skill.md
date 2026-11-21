---
title: 归档 dsh-plugin-ui-preview 技能（插件 UI 视觉验证闭环）
status: done
created: 2026-11-21
last_reviewed: 2026-11-21
owner: 我
related:
  - skills/dsh-plugin-ui-preview/
---

# 归档 dsh-plugin-ui-preview 技能（插件 UI 视觉验证闭环）

## 想法

把自写的 `dsh-plugin-ui-preview` 归档到仓库用户级技能目录：改 DSH 插件界面时，用隔离的临时 `DSH_HOME` 起 web profile、用 `bsk` 截图、按清单判断，再迭代修改；自带探针模板与失败模式参考。

## 实现记录

- 2026-11-21 —— 已归档为用户级技能 [`skills/dsh-plugin-ui-preview/`](../skills/dsh-plugin-ui-preview/)；来源：自写（DSH 原生）；验证：frontmatter 合法、描述 400 字符、`references/` 与 `templates/ui-probe/` 一并归档、仓库副本与 `~/.dsh/skills/` 安装副本一致。
