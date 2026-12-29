---
title: 下次发布 dsh-git-operations 时压缩内置 Skill 描述
status: backlog
created: 2026-12-30
last_reviewed: 2026-12-30
owner: 我
related:
  - plugins/dsh-git-operations/workspace-repair-skill.js
---

# 下次发布 dsh-git-operations 时压缩内置 Skill 描述

## 想法

`dsh-git-operations` 通过 `ctx.skills.registerProvider` 注册的
`windows-workspace-write-repair` Skill，其描述当前为 466 字符；DSH 的
`dsh-tool-skill` 默认在 500 字符处截断会话目录中的描述，只剩 34 字符余量。
下次发布 `dsh-git-operations` 时，顺手把这段描述压缩到约 400 字符以内（保留
Windows workspace-write 写入失败、`Access is denied` / `Permission denied` /
`unable to unlink old ...`、Low integrity label、`WRITE_DAC`/`WRITE_OWNER`、
sandbox grant、先只读诊断且完整权限批准后才修复等触发与边界），并随该次发布
提升插件补丁版本、更新 README 与 CHANGELOG。

## 为什么重要

当前不会截断，但只剩 34 字符；未来任何文案增补都可能越过 500 字符上限，导致
模型看到的目录描述被截断。该描述位于插件运行时代码
（`workspace-repair-skill.js`）中，单独为它发版不划算，所以与下一次
`dsh-git-operations` 发布合并处理。

## 草稿 / 待解决问题

- 压缩时不要丢掉上述错误文本触发词；长度目标不超过 400 字符（余量至少 100）。
- 检查 `tests/skill.test.mjs` 等是否有对描述内容的精确断言，如有则同步更新。
- 同一插件的 `git-usage-report` 描述当前 351 字符（余 149），无需处理。
- 改动属于插件用户可见内容：在下一次插件发布中随版本号、README、CHANGELOG
  与 Tag 一并交付。

## 实现记录

- 2026-12-30 —— 创建。来源：精简 `skills/verification-planning/SKILL.md` 描述时的
  全仓库 Skill 描述扫描；`verification-planning` 已另行压缩，本项记录尚未开始的
  插件侧后续。
