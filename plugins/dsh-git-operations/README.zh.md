# Git 操作

[![DSH compatible | 0.4.x (>=0.4.0-rc.1)](https://img.shields.io/badge/DSH_compatible-0.4.x_%28%3E%3D0.4.0--rc.1%29-4D6BFE?style=flat-square&logo=deepseek&logoColor=white)](https://github.com/deepseek-ai/deepseek-harness)

[English](README.md) | 中文

![概览：在 workspace-write 会话里使用 Git，无需反复提权](docs/overview.zh.png)

**安装这个插件后：**

- **在当前工作区权限内使用 Git。** 智能体在 `workspace-write` 会话里就能执行 clone / fetch / pull / push 和本地 Git，不必把会话切到完全权限——不会再为了用 Git 反复弹提权提示。
- **部分 Git 工作更省时间与 Token。** 当 Host 暴露可选的沙箱/subprocess 服务时，Windows 上的批量只读检查（`queries`）和 `chain` 本地段会逐条直接运行各自白名单命令（否则共用一次 shell）；`chain` 仍失败即停，末尾可接一条单独执行的 `push`。`status` / `log` / `diff` / `show` 输出默认压缩，完整原文写入 spill 文件，减少上下文 Token 消耗。Windows 上的单条命令在条件具备时也走直接 argv 快速路径。
- **Windows 工作区写入权限问题也一并处理。** 在 Windows `workspace-write` 下，`workspaceProvisioning: "auto"`（默认）会在 Git 运行前准备好 Windows 沙箱授权：确保当前用户能够安装工作区授权（`WRITE_DAC` 与 `WRITE_OWNER`），并把工作区能力授权扩展到位于工作区根目录之外的 linked worktree Git 目录。如果 Git 替换已有工作区文件时仍报 `Permission denied` 或 `unable to unlink old ...: Invalid argument`，插件会识别并解释原因，并随包提供 `windows-workspace-write-repair` 技能；开启 `workspaceLabelRepair: "auto"` 后，还会在会改动工作区的 Git 命令前修复缺失标签。

Git 仍然运行在**同一个工作区沙箱**内，本地写操作绝不会挪到 Host 进程里。Host 只通过下文说明的预配置/修复路径调整沙箱授权本身所需的权限（设置 `workspaceProvisioning: "off"` 可关闭自动部分）。

当前版本：**2.11.0**（见 [CHANGELOG.md](CHANGELOG.md)）。
本包会安装三个插件行：`git` 工具本身、随包附带的 **`git-usage-report` 技能**，以及随包附带的 **`windows-workspace-write-repair` 技能**（见下文随包技能各节）。三者可以分别禁用。

## 目录

- [环境要求与兼容性](#环境要求与兼容性)
- [安装](#安装)
- [使用](#使用)
- [设置](#设置)
- [限制与数据安全](#限制与数据安全)
- [工作原理](#工作原理)
- [随包提供的技能：`git-usage-report`](#随包提供的技能git-usage-report)
- [随包提供的技能：`windows-workspace-write-repair`](#随包提供的技能windows-workspace-write-repair)
- [卸载](#卸载)
- [许可证](#许可证)

## 环境要求与兼容性

- DSH `^0.4.0-rc.1`（0.4.x 系列），通过顶层 `engines.dsh` 声明；DSH 0.4.0-rc.1 在安装或激活插件时会校验该字段。
- Windows 会话需要 `workspace-write` 权限，才能启用 Windows 沙箱访问预配置、工作区写入标签修复、`queries`、`chain` 和直接 argv 快速路径；非 Windows 会话使用 `args`。
- 直接 argv 快速路径需要 Host 提供可选的 `sandbox` 和 `subprocess` 服务；缺少时工具回退到 `ctx.shell` 及其 marker 协议。
- Windows 沙箱用由工作区根目录派生的能力 SID 约束子进程，并降到低完整性级别；它使用 OpenSSL TLS 后端，无法运行本地路径或 `file://` 远端（Git for Windows 通过 `sh.exe` 调用这类传输）；请使用 HTTPS 远端。
- HTTPS 凭据必须已存在于 Git 凭据管理器中；可在完全权限下保存或刷新，或在沙箱外通过 GCM 登录。

## 安装

```sh
dsh plugin --profile <profile> add dsh-git-operations@2.11.0
```

通过 **插件** 页面安装，或用 `plugin_manager install_bundle` 指向本目录或其 tarball。它通过顶层 `engines.dsh` 声明 DSH `^0.4.0-rc.1`（0.4.x 系列）作为兼容基线（DSH 0.4.0-rc.1 会在安装或激活插件时校验该字段）。该 bundle 插入三行（`git-tool`、`git-usage-report`、`windows-workspace-write-repair`），每行都可单独禁用。

## 使用

### 快速开始

让智能体使用 Git 即可；参数就是 `git` 后面的全部内容：

```json
{ "args": ["clone", "--depth", "1", "https://example.com/repo.git", "repo"] }
```

| 字段 | 含义 |
|---|---|
| `args` | 一条 Git 命令，字符串数组，例如 `["status", "--short"]`；默认模式。Windows 上条件具备时走直接 argv 快速路径。 |
| `queries` | 最多 `batchMax`（默认 8，可配置 1–8）条互相独立的只读命令，放在**同一个** shell 进程里。Windows 会话、任意权限模式可用；与 `args` / `chain` 互斥；不接受 stdin。 |
| `chain` | 最多 `chainMax`（默认 8，可配置 1–8）条有依赖关系的本地写命令，**第一条失败即停**；末尾可选一条单独的 `push`，仅当所有本地命令成功后才运行。Windows 会话、任意权限模式可用；与 `args` / `queries` 互斥；不接受 stdin。 |
| `pushProxy` | 仅用于末条为 `push` 的 `chain` 调用的可选字符串：代理 URL（例如 `"http://127.0.0.1:7890"`），以 `-c http.proxy=…` 形式只作用于该次链尾 push。要求 chain 以尾随 `push` 结尾；绝不写入 Git 配置。链的分段标签始终显示调用方传入的 push 参数，而不是代理 URL。 |
| `cwd` | 工作目录，默认会话工作区；沙箱受限时必须位于工作区内。 |
| `timeoutMs` | 命令超时；shell executor 会套用默认值和上限。 |
| `stdin` | 写入 Git 标准输入后关闭；不能与 `queries` 同用。 |
| `compact` | `args` / `queries` 的可选布尔参数：`true` 压缩 `status` / `log` / `diff` / `show`（完整原文写入 spill 文件），`false` 返回原始输出；省略时使用插件配置 `compactOutput`（默认 `true`）。`chain` 忽略该参数。 |
| `sandbox_permissions` | 可选的一次性提权目标（`"workspace-write"` 或 `"danger-full-access"`），用于重试被沙箱拒绝的 Git 操作；必须配合 `justification`，并以更宽模式运行前向用户请求批准。请求当前模式或更窄模式不产生任何操作。 |
| `justification` | 与 `sandbox_permissions` 搭配时必填：给用户的一句话，说明这次具体的 Git 操作为何需要更宽的访问权限。 |

`args` 用于单条命令，`queries` 用于多条互相独立的只读检查，`chain` 用于有依赖的本地写操作。Host 暴露可选的沙箱/subprocess 服务时，`queries` 与 `chain` 的本地段会逐条直接运行各自的白名单命令，否则共用一次 shell；`chain` 末尾的 `push` 作为一次独立的沙箱调用执行，凭据只作用于这次调用。结果按命令分段并标出退出码；未执行或超时的命令会明确标记；marker 解析失败时只返回原始输出和一个 desync 标记，不会捏造退出码。非 Windows 会话使用 `args`。`sandbox_permissions` + `justification` 会在策略解析之前先经 Host 审批服务处理；只有 `allowed-once` 会放宽这一调用，被拒绝、取消、不可用或未成对出现的请求不会运行任何命令（没有审批服务时提权重试按失败关闭处理）。

Windows 上，`args` 调用、`queries`、`chain` 本地命令以及 `chain` 末尾的 `push` 在 Host 提供沙箱和 subprocess 服务时走直接 argv 快速路径：直接在相同的沙箱策略、超时、输出上限和拒绝分类下启动 `git`，不必每次调用都新开一个 PowerShell；`queries` 与 `chain` 本地段按序直接运行各自的白名单命令（chain 仍失败即停）。否则回退到挂载的 shell executor 及其 marker 协议。在开发用 Windows 主机上单独做的子进程实测：直接执行 `git --version` 中位数约 83 ms，而通过新起的 `pwsh -NoLogo -NoProfile -NonInteractive -Command` 约 599 ms；端到端耗时仍取决于宿主启动和已加载扩展。

### 它解决什么问题

在 `workspace-write` 下，智能体本来就能改文件、运行本地 Git，但网络 Git 实际上必须把会话切到 `danger-full-access`。Windows 沙箱会把子进程降到低完整性级别，由此带来三个问题：

1. **HTTPS 认证失败**：在该完整性级别下 Schannel 取不到凭据（`SEC_E_NO_CREDENTIALS`）。
2. **凭据 helper 起不来**：Git for Windows 通过 `sh.exe` 调用它，而沙箱里创建不了 signal pipe；Git 随后报出误导性的 `could not read Username`。
3. **失败原因容易误读**：工作区内的文件可能报 `Permission denied`；`403 denied to <user>` 看着像登录问题；push 在本地跟踪引用没更新时也可能以 0 退出；网络不稳时会静默失败或突然中断。

本插件保留**同一个工作区沙箱**。HTTPS 方面使用 OpenSSL TLS 后端，以及 Host 为这一次调用提供的凭据；同时分类失败原因、标注部分成功的 push，并在瞬时网络失败后重试网络命令：`ls-remote` / `fetch` 总是重试一次，push（独立调用或 `chain` 尾随 push）在存在可用代理时也会重试一次——破坏性 push（强制、删除、镜像、剪除，或带强制/删除 refspec）绝不重试。Windows 写入标签问题默认只做识别，或按下文的可选修复方式处理。

### 凭据与网络

- Host（中完整性）在任意仓库之外，使用全局 Git 配置的**临时副本**对目标 HTTPS 主机执行 `git credential fill`，这样凭据管理器工具就不会把提供方设置写进真实的 `~/.gitconfig`。
- 凭据会成为这次 Git 调用的 host 限定 `http.<proto>//<host>/.extraHeader`，通过 `GIT_CONFIG_VALUE_n` 环境变量传递——绝不出现在 argv 或日志中。同时清空 `credential.helper`，防止 Git 回落到沙箱里起不来的 helper。
- 凭据必须已存在于 Git 凭据管理器中；若没有，先在完全权限下保存一次，或在沙箱外通过 GCM 登录；凭据被拒会如实报「被拒」，而不是说成「未登录」。
- 对 `push`，Host 解析的是 **push** URL；定位命令时会跳过前置全局选项（`-c`、`-C`、`--no-pager`、`--git-dir=…`），因此 `-c http.proxy=… push …` 仍能被识别。
- 这次调用中，沙箱 Git 进程及其子进程可以看到凭据；请只在信任的工作区使用。插件不保留凭据缓存。SSH 远端不走这条路径；额外的凭据来源（`GIT_ASKPASS`、环境变量 token）特意未实现。
- 解析出的远端 URL 按仓库/远端/方向在内存中缓存 60 秒，会去掉其中的 userinfo 并限制条目数；缓存的是 URL，不是凭据。对 `fetch` / `push` / `pull` / `ls-remote`，读取第一个位置参数作为远端（跳过 `--depth 1` 这类选项值）；`push` 还识别 `--repo <value>` / `--repo=<value>`；`ls-remote --get-url` 绝不触发凭据查找；`HEAD:main` 这样的 refspec 不会被当成远端名去探测。为分支解析出的上游远端名同样缓存 60 秒。
- 可选代理发现：`fallbackProxy`（插件配置）、`DSH_GIT_FALLBACK_PROXY`、常见的 `HTTPS_PROXY`/`HTTP_PROXY`/`ALL_PROXY` 变量，以及 Windows 上已启用的当前用户 WinINet 代理，只会在网络失败时按需解析；不会写入 Git 配置。配置值优先于系统探测；把插件配置 `systemProxy` 设为 `false` 可跳过环境变量/WinINet 探测。探测成功的系统代理会缓存，返回空的探测结果不缓存，以便后续重试仍能发现后来变得可用的代理。超时的网络命令也计为网络失败（仅限 `NETWORK_COMMANDS` 和非本地目标），本地命令超时则绝不会给出网络提示。遇瞬时失败时，`ls-remote` 和 `fetch` 在任意权限模式下都会自动重试一次，找到代理且 `args` 里尚未带代理时前置 `-c http.proxy=<value>`；它们输出的 `[note: … retried once …]` 按最终结果写明 `still failing` 或 `succeeded`。独立的 `push` 和 `chain` 末尾的 `push` 也会重试一次，但只在非破坏性且有可用代理时进行：`args` 里已有的显式代理（`chain` 则是 `pushProxy`）会复用在这一次重试上；否则前置配置/系统探测到的代理。没有可用代理时原样返回第一次失败，提示中说明 push 未重试；`clone` 绝不自动重试。重试过的 push 会输出稳定的 `[push-retry: …]` 行，注明代理来源（`the configured fallback proxy`、`the detected proxy` 或 `the explicitly supplied proxy`）以及重试结果是 `succeeded` 还是 `still failing`。重试输出按尝试顺序排列：`[push-attempt 1] <first error>`（URL userinfo 已脱敏）、`[push-attempt 2: retried via …]`，然后是重试结果和 `[push-retry: …]` 结论行；若重试无法启动，第一次尝试的输出仍归在 `[push-attempt 1]` 下。破坏性 push（`--force`/`-f`、`--force-with-lease`、`--force-if-includes`、任意 `--force-*`、`--delete`/`-d`、`--mirror`、`--prune`、`+` 强制 refspec、`:` 删除 refspec，含短选项簇与 `--` 之后的位置参数）绝不自动重试，也不探测代理；瞬时网络失败会追加 `[push-retry-skipped: destructive push (…); not retried automatically. Check the remote refs read-only before retrying.]`。`-o`/`--push-option`、`--repo`、`--receive-pack`、`--exec` 的取值会被跳过；dry-run push（`--dry-run`/`-n`，即使带 force）不会更新远端，仍按常规重试。未知的 force 类长选项按破坏性保守处理。无需手工加 `-c http.proxy=...` 前缀；网络提示在探测到代理时会给出代理 URL（凭据已隐藏），不要求手工加前缀。若 push 已到达远端却没能更新 `refs/remotes/*`，Git 退出码仍为 0，但工具会把 `[partial success: …]` 放在最后一行。

### 输出压缩

对 `args` 和 `queries` 里的 `status` / `log` / `diff` / `show`，压缩默认开启；未压缩的 stdout/stderr 写入临时 spill 文件，URL 中的 userinfo 已脱敏：

- `status`：最多 20 行；省略行附计数摘要（`staged` / `unstaged` / `untracked` / `unmerged`）。
- `log`：每条提交一行（`<short-hash> <subject>`），最多 10 条；本来就一行一条的输出最多 10 行。带 stat、patch 或 name-only 段（`--stat`、`--numstat`、`--name-only`、`-p` 等）的输出最多保留 60 行、超出后截断，不会折叠成标题摘要。
- `diff` / `show`：超过 60 行时替换为逐文件摘要（`path | +A -D`）加原文前 15 行预览；`show` 在 diff 之前最多保留 20 行头部。
- 结果末尾附 `[output compacted: stdout (full output: <path>)]`，压缩文本中用 `[... N lines omitted]` 标记。压缩绝不作用于 stderr，也不作用于该只读集合之外的命令。若写入 spill 文件失败，则返回原始输出。

可用插件配置 `compactOutput: false` 全局关闭压缩，或对单次 `args` / `queries` 调用传 `compact: false` / `compact: true`。`chain` 忽略 `compact`。

spill 文件默认保留 **8 天（192 小时）**，覆盖 `git-usage-report` 默认的 168 小时统计窗口并留 24 小时余量；可用 `compactSpillRetentionHours`（1–720）调整。清理采用惰性方式：过期文件在 spill 写入前每小时至多删一次；总量上限（`compactSpillTotalBytes`，默认 64 MiB）则在每次 spill 写入时都执行——若新写入会超出上限，就按最旧优先驱逐。待压缩的原文若大于单文件上限（`compactSpillMaxBytes`，默认且最大 4 MiB，即分析器可读 spill 的上限），就直接以原始形式返回而不写入 spill，确保全文不会丢失。

### Windows 工作区写入标签修复

在 Windows `workspace-write` 下，已有工作区文件可能早于沙箱的低强制完整性标签，导致报 `unable to unlink old ...: Invalid argument` 或写入 `Permission denied`。插件配置 `workspaceLabelRepair` 决定工具的应对方式：

- `"detect"`（默认）：输出 `[hint: ...]`，指向随包的 `windows-workspace-write-repair` 技能和该配置项；绝不修改权限。
- `"auto"`：在执行会改动工作区的 Git 命令（`switch`、`merge`、`checkout`、`restore`、`rebase`、`pull` 等）或任何 `chain` 之前，按工作区/仓库检查一次已跟踪文件和未被忽略的未跟踪文件，用共享引擎修复缺失的 Low 标签；随后继续执行命令，并追加一条 `[note: ...]` 说明修复数量。成功结果在插件实例内缓存；修复失败每分钟最多重试一次。
- `"off"`：同时关闭提示与自动修复。

共享引擎 `assets/repair-workspace-labels.mjs` 也可被随包技能直接调用。它只在 Windows 生效，只处理给定工作区根目录内的路径，跳过符号链接，不删除文件、不修改内容或所有者，并校验它设置的每一个标签。它还会检查每个目录的有效 `WRITE_DAC`/`WRITE_OWNER`（dry-run 输出 `Directory access`；apply 时若 `WRITE_DAC` 可用，先通过共享 helper 给当前用户补齐该目录的 FullControl）。

### Windows 沙箱访问预配置

在 Windows `workspace-write` 下，DSH 用由工作区根目录派生的能力 SID 约束子进程，并把它们降到低完整性级别。沙箱侧有两个缺口会在实际使用中卡住 Git；`workspaceProvisioning`（默认 `"auto"`，`"off"` 关闭）在插件里同时处理这两点，不替换沙箱：

1. **工作区根目录的授权前提。** 沙箱的 `SetNamedSecurityInfoW` 授权会把低完整性标签写进 SACL，这要求当前用户对工作区根目录同时拥有有效的 `WRITE_DAC` **和** `WRITE_OWNER`。仅拥有文件所有权只带来 `WRITE_DAC`。在任意受限 Git 命令（`args`、`queries` 或 `chain`）之前，插件用 `icacls` 检查根目录；若当前用户缺少 FullControl 但具备 `WRITE_DAC`，就只在该目录上为当前用户添加一条 FullControl allow ACE，然后复查有效访问权限。这样可避免第一次 Git 调用就以 `sandbox-local: windows-acl workspace grant failed: ... SetNamedSecurityInfoW failed (Win32 5)` 失败。即使连 `WRITE_DAC` 也缺失，命令仍会执行，并追加一条说明阻塞原因的 note。
2. **工作区根目录之外的 linked-worktree Git 目录。** linked worktree 的 index、refs、logs 和对象库位于主仓库的 `.git/worktrees/<name>` 和 `.git` 下，在会话工作区根目录之外，工作区能力 ACE 覆盖不到它们，`git add` / `commit` 就会卡在 `index.lock`。对可能写入 Git 目录的命令（未识别为只读的 `args`，以及 `chain`），插件会先按 `.git` 指针文件校验 linked-worktree 布局（`commondir` / `gitdir` 往返一致，且有 `HEAD` / `objects` / `refs`），然后对外部 Git 目录：
   - 给所有已有目录和非对象文件加上 DSH 沙箱使用的同一条可继承工作区能力 ACE（`S-1-4-<x>-<y>`，掩码 `0x110156`）、针对 `Everyone` 的仅容器继承环境删除拒绝项，以及低强制完整性标签；
   - 修改标签前，确保每个被处理项上的当前用户都拥有 FullControl；
   - 跳过 `objects/` 下的松散对象文件（不可变；新对象会从所在对象目录继承）与重解析点；
   - 用 `icacls` 校验根目录和一个子目录，在系统临时目录下写入标记，并在插件进程的生命周期内缓存结果。后续进程只有在复查根目录 ACL 后才信任该标记。

helper（`assets/windows-sandbox-access.ps1`，Windows PowerShell/.NET，无外部模块）通过 `SetNamedSecurityInfoW` 应用 ACL，同时保留所有者和既有 DACL 条目，并与下文修复引擎共用。这些授权是在你自己仓库元数据上的持久 ACL 改动；若想自行管理或通过技能管理，请设置 `workspaceProvisioning: "off"`。

### 可能看到的失败提示

工具在任意权限模式下都会追加网络、权限和部分成功说明；沙箱专属说明（沙箱路径拒绝、凭据 helper 失败、本地传输限制）只出现在受限 Windows 会话：

| 现象 | 含义 | 追加说明 |
|---|---|---|
| `<path>: Permission denied` 或沙箱拒绝 | 目标目录可能缺少低完整性标签或写入授权；若没有 `workspaceProvisioning` / `workspaceLabelRepair`，或 Windows 没有把标签/ACE 传播到已有子项（DSH #9559 / #9903 / #11154 / #8421 / #8383 / #10463），已有文件或 linked worktree 的外部 Git 目录对受限子进程仍是只读 | `the sandbox cannot write this path`；默认的 `workspaceProvisioning: "auto"` 准备工作区根目录和 linked-worktree Git 目录，`workspaceLabelRepair: "auto"` 修复工作区文件缺失标签，其余情况由随包修复技能在批准后处理 |
| `403 ... denied to <user>` | 凭据已被接受，但账号没有权限 | 申请仓库访问权或换账号；这不是登录失败 |
| `could not read Username`、`sh.exe: couldn't create signal pipe`、`401`、`Authentication failed` | 沙箱内 helper 跑不起来，或 token 被拒 | 在完全权限会话中保存/刷新凭据，并使用 HTTPS 远端 |
| `Could not connect to server`、`RPC failed; curl 28/35/56`、`Connection was reset`、`Failed to connect ... port 443`、`TLS connect error`、`unexpected eof while reading`，或网络命令超时 | 瞬时网络失败 | 探测到代理时给出带代理地址的提示（凭据已隐藏），不要求手工加前缀；`ls-remote` / `fetch` 自动重试一次；独立 push 或 `chain` 末尾 push 在有可用代理时重试一次并报告 `[push-retry: …]`，无可用代理则原样返回首次失败并提示未重试，破坏性 push 则跳过重试并输出 `[push-retry-skipped: …]`；证书校验错误（`SSL certificate problem`、`unable to get local issuer certificate`、`self-signed certificate`、`certificate verify failed`）不属于此类 |
| 非 HTTPS 远端 | Host 无法注入凭据 | 给出可直接执行的 `git remote set-url --push origin https://…` |

## 设置

插件配置（写在 bundle 的 `cordis.patch.yml` 或部署覆盖里）控制批处理、压缩、Windows 修复和代理发现：

- `compactOutput`（默认 `true`）：全局开关，决定是否压缩 `args` / `queries` 中的 `status` / `log` / `diff` / `show`；单次调用可用 `compact: true` / `compact: false` 覆盖。
- `compactSpillRetentionHours`（默认 192，可配置 1–720）：压缩 spill 文件在被清理删除前保留的小时数。
- `compactSpillMaxBytes`（默认 4 MiB，可配置 64 KiB–4 MiB）：允许压缩并写入 spill 的原始输出大小上限；更大的原始输出直接返回。
- `compactSpillTotalBytes`（默认 64 MiB，可配置 1 MiB–1 GiB，且不低于单文件上限）：spill 文件总量预算；若新写入会超出上限，清理时按最旧优先驱逐。
- `batchMax`（默认 8，可配置 1–8）与 `chainMax`（默认 8，可配置 1–8）：`queries` 与 `chain` 的命令数量上限；无效值回退到各自默认值。
- `workspaceProvisioning`（默认 `"auto"`，或 `"off"`）：为工作区根目录和 linked-worktree Git 目录做 Windows 沙箱访问预配置。
- `workspaceLabelRepair`（默认 `"detect"`，或 `"auto"`、`"off"`）：Windows 工作区 Low 标签提示、在会改动工作区的命令前自动修复，或两者都关闭。
- `fallbackProxy`（插件配置）、`DSH_GIT_FALLBACK_PROXY`、`HTTPS_PROXY` / `HTTP_PROXY` / `ALL_PROXY`、Windows 上已启用的当前用户 WinINet 代理，以及 `systemProxy`（设为 `false` 可跳过环境变量/WinINet 探测）：仅在网络失败时按需发现代理；不写入 Git 配置。
- `pushProxy`（单次 `chain` 调用）：只作用于链尾 `push` 的代理 URL，绝不写入 Git 配置。

## 限制与数据安全

- 在 `workspace-write` 或 `read-only` 下，仓库与 clone 目标必须位于会话工作区内；其他路径会在 Git 运行前被拒绝或被沙箱拦截。写操作需要 `workspace-write`；`read-only` 只允许只读命令。`git config --global` / `--system` 写操作在沙箱外，会失败；单次配置请用 `-c`。
- `workspaceProvisioning: "auto"` 只管理 Windows 沙箱授权所需的 ACL：工作区根目录的当前用户 FullControl 前提（仅在有效 `WRITE_DAC`/`WRITE_OWNER` 缺失时），以及工作区根目录之外的 linked-worktree Git 目录。它绝不改所有者、文件内容或该目录树之外的工作区文件；工作区根目录检查在每次受限 Git 命令前运行，linked-worktree Git 目录授权对 `queries` 和只读 `args` 跳过，`workspaceProvisioning: "off"` 可全部关闭。工作区范围的 Low 标签修复另由 `workspaceLabelRepair`（默认 `"detect"`）控制。首次对较大的 Git 目录做预配置时，由于 Windows 不会把 `SetNamedSecurityInfoW` 的改动传播到已有后代，会逐个处理所有已有目录和非对象文件一次，因此可能比后续命中缓存的调用更慢；`objects/` 下的松散对象文件因不可变而跳过，所以会重写已有对象文件的操作（例如 `git gc`）仍可能需要完全权限。
- 单次调用上的 `sandbox_permissions` + `justification` 会在策略解析前经 Host 审批服务（`ctx.approval.request`）处理；只有 `allowed-once` 会放宽这一次调用，被拒绝、取消、不可用或未成对的请求不会运行任何命令（没有审批服务时提权重试按失败关闭处理）。请求当前模式或更窄模式不产生任何操作。
- Windows 上始终使用 OpenSSL 后端；需要针对 Schannel 做 TLS 检查的环境可在完全权限下使用 shell Git。Windows 沙箱里不能用本地路径或 `file://` 远端，因为 Git for Windows 通过 `sh.exe` 运行这些传输；请使用 HTTPS 远端。
- 不带显式远端的 `push` / `pull` 使用当前分支的上游远端名，由 Host 先解析。
- `queries` 只接受 `status`、`log`、`diff`、`show`、`branch`、`remote`、`tag`、`stash`、`rev-list`、`rev-parse`、`worktree`、`config`、`ls-files`、`check-ignore`、`merge-base`、`for-each-ref`、`ls-tree`、`show-ref`、`describe`、`shortlog`、`name-rev`、`blame`、`symbolic-ref`、`reflog`、`cat-file` 的只读形态。写/编辑/网络模式、stdin 以及会读取仓库外文件的选项会被拒绝；`tag` / `stash` / `worktree` / `branch` 仅允许读取/列表形式（`branch` 的列表过滤参数 `--merged`、`--no-merged`、`--contains`、`--points-at` 可带提交/对象值，写成 `--flag=<value>` 或紧跟其后的参数均可），`config` 必须带显式读标志。
- `chain` 只接受本地写命令——`add`、`commit`、`switch`、`checkout`、`merge`、`mv`、`rm`、`apply`、`restore`、`tag`（仅创建）、`stash push`/`pop`/`apply` 和 `branch -d`/`--delete`——外加至多一条末尾 `push`（计入 `chainMax`）。标签签名/删除、`branch -D`/`--force`、交互式编辑器、`commit --no-verify`、全局选项、其他网络命令以及工作区外路径都会被拒绝。末尾 `push` 接受单次调用的 `pushProxy` 字段（绝不写入 Git 配置），并和独立 `push` 一样，在瞬时网络失败且有可用代理时自动重试一次，破坏性 push 除外；一次重试最多让本次调用多花一次尝试的时间，跳过破坏性重试则不增加时间。**Git 没有事务**：本地步骤失败后，此前成功的步骤不会回滚，请自行检查暂存区和工作区。末尾 `push` 仍失败或超时同样计为失败，但本地步骤已经生效、远端状态未确认，重试前应先只读检查远端引用（例如 `["ls-remote","origin"]`）；若 push 根本没有启动，远端不会改变。
- `queries` 与 `chain` 可用于任意 Windows 会话，不接受 stdin；其他平台用 `args`。`queries` 与 `chain` 上限均默认 8，可通过 `batchMax` / `chainMax` 设为 1–8，无效值回退到各自默认值。完全权限下，`chain` 的路径按 cwd 所属仓库校验，而不是按会话工作区。
- Windows 上，当可选的 `sandbox` 与 `subprocess` 服务可用时，直接 argv 快速路径适用于 `args`、`queries`、`chain` 本地命令以及 `chain` 末尾 `push`；否则使用 `ctx.shell` 和 marker 协议。`queries` 与 `chain` 本地段按序直接运行每条命令，不携带凭据环境。大型 clone 需要显式传入 `timeoutMs`；工具不会把 Git 放到后台运行。
- 网络、403、认证失败和部分成功提示在任意权限模式都会出现；沙箱专属提示仍只对受限 Windows 会话开放。失败提示只由失败的命令结果生成，因此成功输出里长得像报错的文本（例如 `git diff` / `log` / `show` 的内容）绝不会触发提示；但重试成功和部分成功说明仍会出现。`ls-remote` / `fetch` 的网络重试在任意权限模式生效，其说明按最终结果状态生成；独立 `push` 或 `chain` 末尾 `push` 在瞬时网络失败且有可用代理时重试一次（复用显式 `-c http.proxy=...` / `pushProxy` 一次，否则前置配置或探测到的代理），破坏性 push 除外——它不重试、输出 `[push-retry-skipped: …]` 且不探测代理；`clone` 绝不自动重试，超时的网络命令会得到代理提示。`queries` / `chain` 批处理在任意 Windows 会话可用。

## 工作原理

Host（中完整性）在任意仓库之外使用全局 Git 配置的临时副本对目标 HTTPS 主机执行 `git credential fill`，把该次调用的 host 限定 `http.<proto>//<host>/.extraHeader` 通过 `GIT_CONFIG_VALUE_n` 环境变量传给 Git，同时清空 `credential.helper`。沙箱内的 Git 进程继续使用 OpenSSL TLS 后端，留在同一个工作区沙箱里。可选 `sandbox` 与 `subprocess` 服务可用时，批处理和链会按序直接运行每条白名单命令，否则走 `ctx.shell` 和 marker 协议；Windows ACL 预配置通过 `assets/windows-sandbox-access.ps1` 调用 `SetNamedSecurityInfoW`，保留所有者和既有 DACL 条目。

### 源码布局

`index.js` 是很薄的 Host 入口：插件元数据、`apply` 和公共导出面。实现按职责拆在 `lib/` 下的模块中：

| 模块 | 职责 |
| --- | --- |
| `lib/tool.js` | 工具注册、提示词与执行流程 |
| `lib/validate.js`、`lib/config.js` | 参数校验、上限与模式判断 |
| `lib/args.js`、`lib/batch.js`、`lib/chain.js` | 选项语法、只读批处理与失败即停链策略 |
| `lib/push-policy.js` | 破坏性 push 判定（重试策略） |
| `lib/shell.js` | 路径检查、引号转义、shell 命令构造与 Git 环境 |
| `lib/urls.js`、`lib/credentials.js` | URL 辅助、Host 凭据查找与单次鉴权配置 |
| `lib/hints.js`、`lib/proxy.js` | 失败说明与尽力而为的代理探测 |
| `lib/labels.js` | Windows 工作区写入标签检测与修复 |
| `lib/windows-access.js` | Windows 沙箱访问预配置（工作区根目录权限、linked-worktree Git 目录授权） |
| `lib/direct.js` | Windows 直接 argv 快速路径 |
| `lib/compaction.js`、`lib/render.js`、`lib/batch-output.js` | 输出压缩、渲染/脱敏与标记输出 |
| `lib/errors.js` | 中止与包装后的失败错误 |

各模块只导入 Node 内置模块、同级模块，以及 `assets/` 中随包的修复引擎与 PowerShell helper；没有一个模块导入插件入口或外部 `@deepseek-ai/*` 包。

## 随包提供的技能：`git-usage-report`

安装本包还会增加第二个插件行，提供 `git-usage-report`，从本地 DSH 会话档案回答「`git` 工具实际是怎么被用的？」：

```pwsh
node "<base directory>/analyze-git-usage.mjs" --hours 24
```

报告涵盖调用量、`args` / `queries` / `chain` 分布、命令组合、按真实错误文本聚合的失败、往返延迟、批处理采用情况（包括以 `push` 结尾的链）以及输出压缩。报告头部显示当前生效的 spill 保留期和容量上限；压缩一节开头给出当前生效的 `compactOutput` 值、其来源（显式 `--compact-output`、所选 profile 的 `cordis.patch.yml` 中 `git-tool` 行，或插件默认值）以及该值的作用，随后是可压缩调用计数（仅统计成功、且至少包含一条 `status` / `log` / `diff` / `show` 命令的 `args` / `queries` 调用）、实际观测到的压缩标记，以及基于可读 spill 原文估算的 token 节省（ASCII 约 4 字符/token、非 ASCII 约 1 字符/token，只是粗略估算）。缺失、过期或因总量上限被驱逐、超大、无效或不在临时目录内的 spill 会被跳过并如实报告，不会猜成 0。若 profile 或某个值无法自动确定，可传 `--profile <name>`、`--compact-output true|false` 或 `--spill-retention-hours <n>`。

| 项 | 位置 |
|---|---|
| 技能正文 | `assets/git-usage-report.md` |
| 分析脚本 | `assets/analyze-git-usage.mjs`（无依赖；zstd 需 Node 22.15+） |
| 提供方 | `git-usage-report-skill.js` — 通过 `ctx.skills.registerProvider()` 注册 |

- **压缩设置解析。** 报告按 `--compact-output` > 所选 profile 的 `cordis.patch.yml` 中 `git-tool` / `include: git-tool` 行 > 插件默认 `true` 解析当前生效的 `compactOutput`；按 `--spill-retention-hours` > 同一行 > 插件默认（保留 192h、单文件 4 MiB、总量 64 MiB）解析 spill 保留期与上限；profile 选择顺序为 `--profile` > `$DSH_PROFILE` > 唯一的 profile 目录。无法确定时（多个 profile、`--patch` 叠加、bundle 层覆盖，或带锚点/标签/流式 YAML），会明确写「未确认」；此时可传 `--compact-output true|false` 或 `--spill-retention-hours <n>` 提供观测到的有效值。脚本不读取 bundle 层或调用发生时的配置，因此省略 `compact` 的调用按当前设置标注，而实际观测到的压缩计数来自结果标记本身。
- **只读。** 脚本只打开 `~/.dsh/sessions`，不写入也不删除。报告会打印工作区路径，对外分享前请先删减。
- **独立插件行。** 禁用 `git-usage-report` 不影响 `git` 工具；没有 skills 服务的 profile 仍能使用工具。
- **格式依赖。** 解析依赖当前的 `session.v4.jsonl.zstd` 布局；DSH 若改动它，脚本会报 0 次调用而不是猜测。

## 随包提供的技能：`windows-workspace-write-repair`

本包还附带一个与 `git` 工具无关的通用 Windows 修复技能。只要 Windows `workspace-write` 会话中的任何命令——git、shell、构建工具、包管理器、编辑器——在写入或替换已有工作区文件时报 `Access is denied`、`Permission denied` 或 `unable to unlink old ...: Invalid argument`，或首个受限命令安装工作区授权失败（`SetNamedSecurityInfoW failed (Win32 5)`），它就适用。

它先用 `assets/repair-workspace-labels.mjs` 的只读 dry-run 诊断缺失的 Low 强制完整性标签以及缺少有效 `WRITE_DAC`/`WRITE_OWNER` 的目录，然后仅在用户明确批准一次完全权限后才执行修复：只在需要的地方补上当前用户的完全控制条目（先通过共享 PowerShell helper 补目录权限），并对缺失的目录设置 `(OI)(CI)L`、对缺失的文件设置 `L`，逐项校验。它的描述覆盖非 Git 症状，因此即使没在用 `git` 工具也能被发现。

| 项 | 位置 |
|---|---|
| 技能正文 | `assets/windows-workspace-write-repair.md` |
| 修复脚本 | `assets/repair-workspace-labels.mjs`（无依赖；仅 Windows） |
| 访问 helper | `assets/windows-sandbox-access.ps1`（与沙箱预配置共用；Windows PowerShell/.NET） |
| 提供方 | `workspace-repair-skill.js` — 通过 `ctx.skills.registerProvider()` 注册 |

## 卸载

移除本包不会改动 profile 和你的全局 Git 配置。修改本插件文件后，请重载插件（在 **插件** 页面禁用 → 启用，或用 Plugin Manager 做一次 `set_plugin` 循环；若改的是 patch 本身，则用 `set_bundle` 循环），运行中的 Host 才会载入新代码。

## 许可证

MIT — 见仓库 [LICENSE](../../LICENSE)。
