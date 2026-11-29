---
title: 归档 ai-estimates 技能（人 + AI 协作估算）
status: done
created: 2026-11-21
last_reviewed: 2026-11-21
owner: 我
related:
  - skills/ai-estimates/
---

# 归档 ai-estimates 技能（人 + AI 协作估算）

## 想法

把 OMO Slim 的 `ai-estimates` 归档到仓库用户级技能目录：估算时按「人 + AI 协作」拆分，AI 能直接产出的部分按 AI 速度算，决策、品味、审批、现实测试按人的速度算，最后给区间并指出主导项。

## 实现记录

- 2026-11-21 —— 已归档为用户级技能 [`skills/ai-estimates/`](../skills/ai-estimates/)；来源：OMO Slim（原文照搬，补中文触发描述）；验证：frontmatter 合法、描述 123 字符、仓库副本与 `~/.dsh/skills/` 安装副本一致。
- 2026-11-29 —— 审计后二次整改（`9a66fa7`）：原文只纠正「按纯人工估太高」，没有防反向失败——审阅、返工、集成、审批往往才是瓶颈，照原文容易给出过短的工期承诺。补：反向护栏（把审阅单独列出来，不要藏进缓冲里）、固定输出形状（拆分表 + 带单位的区间 + 主导项 + 最影响结论的假设 + 未验证项）、一个例子；description 改为英文描述 + 中文触发（原为全中文，英文会话「how long will this take」命中不了）。仓库副本已改，本机安装副本仍是整改前内容。
