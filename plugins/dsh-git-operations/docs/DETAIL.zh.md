# Git 操作

为 DeepSeek Harness 添加 `git` 工具，让智能体在 `workspace-write` 会话里就能运行 Git，无需切到完全权限。它还会预配置 Windows 沙箱访问、压缩输出，并附带两个修复与统计技能，而 Git 始终运行在同一个工作区沙箱内。

![概览：在 workspace-write 会话里使用 Git，无需反复提权](overview.zh.png)

## 功能

- 执行 `clone`、`fetch`、`pull`、`push` 和本地 Git，不必为 Git 反复提权。
- 用 `queries` 批量执行互相独立的只读检查，用 `chain` 执行失败即停的本地写命令序列，末尾可选一条 `push`。
- 默认压缩 `status` / `log` / `diff` / `show` 输出，完整原文写入临时落盘文件（spill 文件），保留期默认 8 天（可配置）并带容量上限。
- 瞬时网络失败后自动重试 `ls-remote` / `fetch` 一次，并在有可用代理时自动重试非破坏性 `push` 一次；破坏性 push 绝不自动重试。
- 为 Windows 工作区根目录和链接工作树（linked worktree）的 Git 目录预配置沙箱访问，并检测或修复工作区缺失的 Low 标签。
- 以独立插件条目提供 `git-usage-report` 和 `windows-workspace-write-repair`，可分别禁用。

## 用法

- 在对话中调用 `git` 工具：单条命令用 `args`，只读批量用 `queries`，有依赖的本地写操作用 `chain`，一次性提权请求用 `sandbox_permissions` 配 `justification`。
- Windows 下可在插件配置中调整 `workspaceProvisioning` 和 `workspaceLabelRepair`；所有字段、设置项和失败提示见 README。

## 限制与说明

- 仓库和 clone 目标必须位于会话工作区内；写操作需要 `workspace-write`，`read-only` 只允许只读命令。
- HTTPS 凭据必须已存在于 Git 凭据管理器中，且只在该次调用内对沙箱 Git 进程可见；SSH 远端不走这条路径。
- Windows 沙箱不能使用本地路径或 `file://` 远端，请使用 HTTPS 远端。Git 没有事务，`chain` 失败后已完成的步骤会保留。
- 预配置和修复会修改仓库元数据上的 ACL；设置 `workspaceProvisioning: "off"` 可关闭自动预配置。

## 许可证

MIT
