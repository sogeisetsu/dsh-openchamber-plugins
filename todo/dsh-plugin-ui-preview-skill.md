---
title: 归档 dsh-plugin-ui-preview 技能（插件 UI 视觉验证闭环）
status: blocked
created: 2026-11-21
last_reviewed: 2026-11-29
owner: 我
related:
  - archive/dsh-plugin-ui-preview/
  - archive/dsh-plugin-ui-preview/references/failure-modes.md
---

# 归档 dsh-plugin-ui-preview 技能（插件 UI 视觉验证闭环）

## 想法

把自写的 `dsh-plugin-ui-preview` 归档到仓库用户级技能目录：改 DSH 插件界面时，用隔离的临时 `DSH_HOME` 起 web profile、用 `bsk` 截图、按清单判断，再迭代修改；自带探针模板与失败模式参考。

## 暂停原因（阻塞项）

状态从 `done` 改为 `blocked`：仓库里的副本保留、不删除，但**暂停推进、不进本机 `~/.dsh/skills/`**，直到下面两条解决。

1. **安全性没有经过真实验证。** 它的安全前提是"把 `DSH_HOME` 指到 `%TEMP%\dsh-ui-preview`，再在那里起第二个宿主"，而这条隔离链是否真的生效、收尾删除是否真的只作用于临时目录，目前只有静态推演加零散实测（见 `references/failure-modes.md` 第 16 节），**没有在真实插件、真实工作流上完整跑过**。判断错的代价不是显示错位，而是污染甚至删除用户的真实 home。
2. **依赖 `bsk`，而 `bsk` 需要完整权限，不是工作区权限。** 在 workspace-write 下调用 `bsk` 会被反复的提权申请打断；要"流畅使用"就得把权限放宽到完整权限（danger-full-access）。也就是说，这条技能的**可用性和它的安全边界直接冲突：用得越顺，风险面越大**。这是设计层面的矛盾，改文案解决不了。

重新推进需要满足的条件（未排期）：要么把隔离与收尾改成可机械验证的断言，并在真实插件上完整跑一轮、留下证据；要么换掉需要 `bsk` 的截图路径——不能为了一条视觉验证技能，把整个会话常驻在完整权限下。

## 实现记录

- 2026-11-21 —— 已归档为用户级技能 [`archive/dsh-plugin-ui-preview/`](../archive/dsh-plugin-ui-preview/)（最初位于 `skills/` 下，2026-11-29 移入 `archive/`）；来源：自写（DSH 原生）；验证：frontmatter 合法、描述 400 字符、`references/` 与 `templates/ui-probe/` 一并归档。**本机未安装**（`~/.dsh/skills/` 下没有这个目录）：当时担心它的 `Remove-Item ... -Recurse -Force` 收尾可能误删真实 home，故只归档不进本机技能目录。
- 2026-11-29 —— 安全复核后加固，仍未安装：实测 `$env:DSH_HOME` 在每个新 shell 里已被 DSH 预置为真实 home（User/Machine 为空），因此「漏写前缀」是默认行为而非偶发；同时实测 `Remove-Item -Recurse -Force` **不会**穿过 junction（PS 7.6.10 与 5.1），所以收尾删除**不会**删到 `link:` 指向的插件源码——原来的担心方向需要修正。改动：把「每条命令手写前缀」换成断言式 guard 单行（解析后必须落在 `%TEMP%` 下）、补隔离生效断言、收尾删除改为「只由 `%TEMP%` 派生 + 逐字校验 + 先打印再删」、daemon 归属改成可执行的 `if`、新增「真实 `DSH_HOME` 永不删除/覆盖」红线和 `references/failure-modes.md` 第 16 节（实测结论表）。
- 2026-11-29 —— **状态改为 `blocked`（开发暂停）**：加固只解决了"已知的错法"，没有解决"没验证过"和"必须给完整权限才能用"这两个根本问题，理由见上面的「暂停原因（阻塞项）」。仓库副本保留作参考，本机仍不安装。
- 2026-11-29 —— **源码移入 `archive/`**：按新约定「被暂停或不再继续开发的技能与插件一律放到 `archive/`」，目录从 `skills/dsh-plugin-ui-preview/` 移到 [`archive/dsh-plugin-ui-preview/`](../archive/dsh-plugin-ui-preview/)，`references/` 与 `templates/` 一并保留；`archive/README.md` 补了条目，`README.md` / `skills/README.md` 及其中文版都改为指向新位置，本机仍未安装。
