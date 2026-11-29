---
title: 归档 dsh-surface-check 技能（Desktop / Web / CLI 端判定）
status: done
created: 2026-11-21
last_reviewed: 2026-11-29
owner: 我
related:
  - skills/dsh-surface-check/
---

# 归档 dsh-surface-check 技能（Desktop / Web / CLI 端判定）

## 想法

把自写的 `dsh-surface-check` 归档到仓库用户级技能目录：在给出任何界面操作建议前，先判定当前会话跑在 Desktop、浏览器 Web 还是 CLI/headless，避免在桌面端给出「按 F5 刷新」之类建议。

## 实现记录

- 2026-11-21 —— 已归档为用户级技能 [`skills/dsh-surface-check/`](../skills/dsh-surface-check/)；来源：自写（DSH 原生）；验证：frontmatter 合法、描述 428 字符、仓库副本与 `~/.dsh/skills/` 安装副本一致。
- 2026-11-29 —— 审计后整改（`6415fd1`）：① 未知 profile 名不再一律判成「无 GUI CLI」——自定义 profile 可以挂 `web` 模板（`--from-default-profile web`），原判据会让模型劝阻唯一正确的「刷新页面」，且与正文自己的「未知」分支自相矛盾；② 删除「`app.asar` 路径即 Desktop」的推断，checkout 只证明**分布**、不证明**端**；③ `ELECTRON_RUN_AS_NODE` 降为旁证（本机 Desktop 实测为 `1`，属实现细节）；④「重载」一行改为说明发行版没有 Reload Page 菜单（仅开发模式有），避免让用户去找不存在的入口。仓库副本已改，本机安装副本仍是整改前内容。
- 2026-11-29 —— 同轮二次整改（`c39cbb9`）：description 428 → 324 字符，去掉与正文重复的误判清单，只留判据（读 `DSH_PROFILE`；缺失就说无法确定）与触发词。仓库副本已改，本机安装副本仍是整改前内容。
