# Git 操作

[![DSH compatible | 0.4.x (>=0.4.0-rc.1)](https://img.shields.io/badge/DSH_compatible-0.4.x_%28%3E%3D0.4.0--rc.1%29-4D6BFE?style=flat-square&logo=deepseek&logoColor=white)](https://github.com/deepseek-ai/deepseek-harness)

[English](README.md) | 中文

![概览：在 workspace-write 会话里使用 Git，无需反复提权](docs/overview.zh.png)

**安装这个插件后：**

- **在当前工作区权限下直接使用 Git。** 智能体在 `workspace-write` 会话里就能执行 clone / fetch / pull / push 和本地 Git，不必因为 Git 操作把整个会话切到完全权限，也不会再频繁弹出相关提权提示。
- **部分 Git 操作更省时间、也省 Token。** 宿主提供可选的沙箱/subprocess 服务时，批量只读检查（`queries`）与 `chain` 本地段在 Windows 上按序直接运行各自的白名单命令（否则共用一次 shell）；`chain` 仍失败即停，末尾可接一条独立的 `push`。`status` / `log` / `diff` / `show` 输出默认压缩，完整原文写入 spill 文件，减少上下文占用。Windows 上的单条命令在可用时也走直接 argv 快速路径。
- **Windows 工作区写入权限问题也一并处理。** 在 Windows `workspace-write` 下，`workspaceProvisioning: "auto"`（默认）会在 Git 运行前准备 Windows 沙箱授权：确保当前用户能安装工作区授权（`WRITE_DAC` 与 `WRITE_OWNER`），并把工作区能力授权扩展到位于工作区根目录之外的 linked worktree Git 目录。若 Git 替换已有工作区文件仍报 `Permission denied` 或 `unable to unlink old ...: Invalid argument`，插件会识别并说明原因，并附带 `windows-workspace-write-repair` 技能；开启 `workspaceLabelRepair: "auto"` 后，还会在会修改工作区的 Git 命令前修复缺失标签。

它仍然在**同一个工作区沙箱**内运行 Git，不把本地写操作搬到 Host 进程；Host 只通过下文的预配置/修复路径修改沙箱授权本身需要的权限（`workspaceProvisioning: "off"` 可关闭自动部分）。

当前版本：**2.11.0**（见 [CHANGELOG.md](CHANGELOG.md)）。
本包含三个插件行：`git` 工具本身、随包提供的 **`git-usage-report` 技能**，以及随包提供的 **`windows-workspace-write-repair` 技能**（见下文随包技能各节）。三者可单独开关。

## 目录

- [环境要求与兼容性](#环境要求与兼容性)
- [安装](#安装)
- [使用](#使用)
- [设置](#设置)
- [限制与安全边界](#限制与安全边界)
- [工作原理](#工作原理)
- [随包提供的技能：`git-usage-report`](#随包提供的技能git-usage-report)
- [随包提供的技能：`windows-workspace-write-repair`](#随包提供的技能windows-workspace-write-repair)
- [卸载](#卸载)
- [许可证](#许可证)

## 环境要求与兼容性

- DSH `^0.4.0-rc.1`（0.4.x 系列），通过顶层 `engines.dsh` 声明，DSH 0.4.0-rc.1 在安装或激活插件时会校验该字段。
- Windows 下需要 `workspace-write` 权限才能启用 Windows 沙箱访问预配置、工作区写入标签修复、`queries`、`chain` 与直接 argv 快速路径；非 Windows 会话使用 `args`。
- 直接 argv 快速路径需要宿主提供可选的 `sandbox` 与 `subprocess` 服务；否则回退到 `ctx.shell` 与 marker 协议。
- Windows 沙箱用由工作区根目录派生的能力 SID 约束子进程并降到低完整性级别，使用 OpenSSL TLS 后端，且无法在本地路径或 `file://` 远端上运行（Git for Windows 通过 `sh.exe` 调用这类传输）；请改用 HTTPS 远端。
- HTTPS 凭据必须已存在于 Git 凭据管理器中；可在完全权限下保存或刷新，或在沙箱外通过 GCM 登录。

## 安装

```sh
dsh plugin --profile <profile> add dsh-git-operations@2.11.0
```

通过 **插件** 页面安装，或用 `plugin_manager install_bundle` 指向本目录或打包后的 tarball。它通过顶层 `engines.dsh` 声明 `DSH ^0.4.0-rc.1`（0.4.x 系列）为兼容基线（DSH 0.4.0-rc.1 会在安装或激活插件时校验该字段）。bundle 会插入三行（`git-tool`、`git-usage-report` 与 `windows-workspace-write-repair`），可分别开关。

## 使用

### 快速开始

让智能体使用 Git 即可；参数是 `git` 之后的内容：

```json
{ "args": ["clone", "--depth", "1", "https://example.com/repo.git", "repo"] }
```

| 字段 | 含义 |
|---|---|
| `args` | 一条 Git 命令，字符串数组，例如 `["status", "--short"]`；默认方式。Windows 上可用时走直接 argv 快速路径。 |
| `queries` | 最多 `batchMax`（默认 8，可配置 1–8）条互相独立的只读命令，放在**同一次** shell 进程里。Windows 任意权限模式可用；与 `args` / `chain` 互斥；不接受 stdin。 |
| `chain` | 最多 `chainMax`（默认 8，可配置 1–8）条有依赖的本地写命令，**第一条失败就停**；末尾可选一条 `push`，仅当所有本地命令都成功后才执行。Windows 任意权限模式可用；与 `args` / `queries` 互斥；不接受 stdin。 |
| `pushProxy` | `chain` 末条为 `push` 时可选的字符串：只用于该次链尾 push 的代理地址（例如 `"http://127.0.0.1:7890"`），以 `-c http.proxy=…` 形式应用，不写入 Git 配置。仅当 chain 以尾 push 结尾时允许；链的分段标签仍显示调用方传入的 push 参数，不回显代理地址。 |
| `cwd` | 工作目录，默认会话工作区；沙箱受限时必须位于工作区内。 |
| `timeoutMs` | 命令超时；shell executor 会应用默认值和上限。 |
| `stdin` | 写入 Git 标准输入后关闭；不能与 `queries` 同用。 |
| `compact` | `args` / `queries` 的可选布尔参数：`true` 压缩 `status` / `log` / `diff` / `show` 输出（完整原文写入 spill 文件），`false` 返回原始输出，省略时使用插件配置 `compactOutput`（默认 `true`）；`chain` 忽略该参数。 |
| `sandbox_permissions` | 可选的一次性提权目标（`"workspace-write"` 或 `"danger-full-access"`），用于重试被沙箱拒绝的 Git 操作；必须同时提供 `justification`，并在以更宽模式运行前向用户请求批准。请求当前模式或更窄模式不产生任何操作。 |
| `justification` | 与 `sandbox_permissions` 一起必填：给用户的一句话，说明这次 Git 操作为何需要更宽的访问权限。 |

`args` 用于单条命令，`queries` 用于多条互相独立的只读检查，`chain` 用于有依赖的本地写操作。宿主提供可选的沙箱/subprocess 服务时，`queries` 与 `chain` 的本地段会按序直接运行每条白名单命令，否则共用一个 shell；`chain` 末尾的 `push` 作为一次独立的沙箱调用运行，凭据只作用于该次调用。结果按命令分段并标出退出码；未执行或超时的命令会明确标记；标记解析失败时只返回原始输出加 desync 标记，不会伪造退出码。非 Windows 会话使用 `args`。`sandbox_permissions` + `justification` 会在解析策略前经 Host 审批服务处理；只有 `allowed-once` 才会放宽这一次调用，被拒绝、取消、不可用或未成对的请求不会运行任何命令（没有审批服务时提权重试按失败关闭处理）。

Windows 上，`args`、`queries`、`chain` 本地段以及 `chain` 末尾的 `push` 在宿主提供沙箱与 subprocess 服务时走直接 argv 快速路径：在同一个沙箱策略、超时、输出上限和拒绝分类下直接启动 `git`，不必每条命令都新起 PowerShell；`queries` 与 `chain` 本地段按序直接运行各自的白名单命令（链仍失败即停）；否则原样回退到挂载的 shell executor 与 marker 协议。开发机上单独的子进程对比实测：直接执行 `git --version` 中位数约 83 ms，经新的 `pwsh -NoLogo -NoProfile -NonInteractive -Command` 约 599 ms；端到端耗时仍取决于宿主启动与已加载扩展。

### 它解决什么问题

在 `workspace-write` 会话里，智能体本来就能改工作区文件，也能运行本地 Git；真正受限的是网络侧的 Git。Windows 沙箱把子进程降到低完整性级别，于是出现三类问题：

1. **HTTPS 认证失败**：Schannel 在该完整性级别下取不到用户凭据（`SEC_E_NO_CREDENTIALS`）。
2. **凭据 helper 起不来**：Git for Windows 通过 `sh.exe` 调用它，沙箱里创建不了 signal pipe，Git 随后报告误导性的 `could not read Username`。
3. **失败原因容易误读**：工作区内的文件可能报 `Permission denied`；`403 denied to <user>` 看起来像没登录；push 在本地跟踪引用未更新时仍可能退出 0；网络抖动会直接失败。

本插件保留**同一个工作区沙箱**。HTTPS 方面使用 OpenSSL TLS 后端和 Host 为这一次调用提供的凭据；同时分类失败原因、标注部分成功，并在瞬时网络失败后重试网络命令：`ls-remote` / `fetch` 总是自动重试一次，而 push（独立调用或 `chain` 末尾）在存在可用代理时也会自动重试一次——破坏性 push（强制、删除、镜像、剪除，或带强制/删除 refspec）除外。Windows 写入标签问题默认识别并提示，或按下文的显式修复方式处理。

### 凭据与网络

- Host（中完整性）在任意仓库之外对目标 HTTPS 主机执行 `git credential fill`，使用全局 Git 配置的**临时副本**，这样凭据管理器不会把 provider 设置写进真实的 `~/.gitconfig`。
- 凭据会成为该次调用的 host 限定 `http.<proto>//<host>/.extraHeader`，通过 `GIT_CONFIG_VALUE_n` 环境变量传递——不进 argv、不进日志。同时清空 `credential.helper`，避免 Git 回落到沙箱里起不来的 helper。
- 凭据必须已存在于 Git 凭据管理器中。若没有，先在完全权限下保存一次，或在沙箱外通过 GCM 登录；被拒的凭据会明确说“被拒”，而不是暗示“没登录”。
- `push` 时 Host 解析的是 **push** URL；定位命令时会跳过前置全局选项（`-c`、`-C`、`--no-pager`、`--git-dir=…`），因此 `-c http.proxy=… push …` 仍能被识别。
- 该次调用中，沙箱 Git 进程及其子进程能看到凭据；请只在可信工作区使用。插件不缓存凭据。SSH 远端不走这条路径；额外的凭据来源（`GIT_ASKPASS`、环境变量 token）有意未实现。
- 解析出的远端 URL 按插件实例在内存中缓存 60 秒（按仓库/远端/方向建键并限制条目数），缓存前去掉 URL 中的 userinfo；只缓存 URL，不缓存凭据。`fetch` / `push` / `pull` / `ls-remote` 会把第一个位置参数当作远端名（会跳过 `--depth 1` 这类选项值）；`push` 还支持 `--repo <值>` / `--repo=<值>`；`ls-remote --get-url` 不触发凭据查找；`HEAD:main` 这样的 refspec 不会被当成远端名探测。当前分支解析出的上游远端名也会缓存 60 秒。
- 可选代理发现：按 `fallbackProxy`（插件配置）、`DSH_GIT_FALLBACK_PROXY`、常见 `HTTPS_PROXY`/`HTTP_PROXY`/`ALL_PROXY` 环境变量、以及 Windows 上已启用的当前用户 WinINet 代理的顺序，仅在网络失败时按需解析；不写入 Git 配置。配置值优先于系统探测；将插件配置 `systemProxy` 设为 `false` 可跳过环境变量/WinINet 探测。成功探测到的系统代理会缓存，而返回空的探测不缓存，让后续重试仍能发现刚可用的代理。网络命令超时也计为网络失败（仅限 `NETWORK_COMMANDS` 与非本地目标），本地命令超时则不会出现网络提示。`ls-remote` / `fetch` 遇瞬时失败会在任意权限模式下自动重试一次，找到代理且 `args` 里没有指定代理时前置 `-c http.proxy=<值>`；它们的 `[note: … retried once …]` 按最终结果状态写明「仍然失败」或「已成功」。独立 `push` 和 `chain` 末尾 `push` 也会自动重试一次，但只针对非破坏性 push 且有可用代理时进行：`args` 里已有显式代理（chain 则是 `pushProxy`）时，这一次重试复用该代理；否则前置配置或探测到的代理。没有可用代理时原样返回第一次失败，并在提示中说明 push 未自动重试；`clone` 永不自动重试。重试过的 push 会输出稳定的 `[push-retry: …]` 行，注明代理来源（`the configured fallback proxy`、`the detected proxy` 或 `the explicitly supplied proxy`）以及重试是 `succeeded` 还是 `still failing`。重试输出按尝试顺序排列：`[push-attempt 1] <首错>`（URL userinfo 已脱敏）、`[push-attempt 2: retried via …]`，随后是重试结果与 `[push-retry: …]` 结论行；重试无法启动时，实际输出归在 `[push-attempt 1]` 下。破坏性 push（`--force`/`-f`、`--force-with-lease`、`--force-if-includes`、任意 `--force-*`、`--delete`/`-d`、`--mirror`、`--prune`、`+` 强制 refspec、`:` 删除 refspec，包括短选项簇与 `--` 之后的位置参数）永不自动重试，也不探测代理；瞬时网络失败会追加 `[push-retry-skipped: destructive push (…); not retried automatically. Check the remote refs read-only before retrying.]`。`-o`/`--push-option`、`--repo`、`--receive-pack`、`--exec` 的取值会被跳过；`--dry-run`/`-n`（即使同时带强制）不更新远端，仍保留正常重试。未知的 force 类长选项一律按破坏性保守处理。无需手工添加 `-c http.proxy=...` 前缀；网络提示在检测到代理时给出代理地址（隐藏凭据），不再要求手工加前缀。push 已更新远端却没能更新 `refs/remotes/*` 时，Git 退出码仍为 0，工具会把 `[partial success: …]` 放在最后一行。

### 输出压缩

压缩默认开启，作用于 `args` 与 `queries` 里的 `status` / `log` / `diff` / `show`；未压缩的 stdout/stderr 会写入临时 spill 文件（URL userinfo 已打码）：

- `status`：最多 20 行；超长时在省略行附计数摘要（`staged` / `unstaged` / `untracked` / `unmerged`）。
- `log`：每提交一行（`<短哈希> <主题>`），最多 10 个提交；已经是一行一条的输出最多 10 行。带 stat、patch 或 name-only 段（`--stat`、`--numstat`、`--name-only`、`-p` 等）的输出不会被压成纯标题：60 行以内保持原样，超过后按行截断。
- `diff` / `show`：超过 60 行时替换为按文件摘要（`path | +A -D`）加原文前 15 行预览；`show` 在 diff 之前最多保留 20 行头部。
- 结果末尾附 `[output compacted: stdout (full output: <path>)]`，压缩文本用 `[... N lines omitted]` 标记。压缩不影响 stderr，也不作用于该只读集合之外的命令。spill 写入失败时返回原始输出。

可用插件配置 `compactOutput: false` 全局关闭，或对单次 `args` / `queries` 调用传 `compact: false` / `compact: true`。`chain` 忽略 `compact`。

spill 文件默认保留 **8 天（192 小时）**，覆盖 `git-usage-report` 默认的 168 小时统计窗口并留出 24 小时余量；可用 `compactSpillRetentionHours`（1–720）调整。清理是惰性的：已过期文件每小时至多在 spill 写入前删除一次，而总量上限（`compactSpillTotalBytes`，默认 64 MiB）在每次 spill 写入时都会执行——若新写入会超过上限，按最旧优先驱逐。原始输出超过单文件上限（`compactSpillMaxBytes`，默认且最大 4 MiB，即分析器可读 spill 的上限）时不进行压缩，直接返回原始输出，不丢正文。

### Windows 工作区写入标签修复

在 Windows 的 `workspace-write` 模式下，已有工作区文件可能缺少沙箱需要的低完整性标签，导致替换失败并报 `unable to unlink old ...: Invalid argument` 或写入 `Permission denied`。插件配置 `workspaceLabelRepair` 控制 `git` 工具的应对方式：

- `"detect"`（默认）：输出 `[hint: ...]`，提示使用随包的 `windows-workspace-write-repair` 技能或修改此配置；不会修改权限。
- `"auto"`：在执行会修改工作区的 Git 命令（`switch`、`merge`、`checkout`、`restore`、`rebase`、`pull` 等）或任意 `chain` 之前，按工作区/仓库首次检查已跟踪文件及未忽略的未跟踪文件，用共享引擎修复缺失的 Low 标签；随后继续执行并追加 `[note: ...]` 说明修复数量。成功结果在插件实例生命周期内缓存；失败的修复每分钟最多重试一次。
- `"off"`：同时关闭提示和自动修复。

共享的 `assets/repair-workspace-labels.mjs` 引擎也可由随包技能直接使用。它仅在 Windows 生效，只处理给定工作区根目录内的路径，跳过符号链接，不删除文件、不改文件内容或所有者，并对每个设置的标签做校验。它还会检查每个目录的有效 `WRITE_DAC`/`WRITE_OWNER`（dry-run 输出 `Directory access`；apply 时若 `WRITE_DAC` 可用，先通过共享 helper 给该目录上的当前用户补 FullControl）。

### Windows 沙箱访问预配置

在 Windows `workspace-write` 下，DSH 用由工作区根目录派生的能力 SID 约束子进程，并把子进程降到低完整性级别。沙箱侧有两个缺口会实际阻断 Git；`workspaceProvisioning`（默认 `"auto"`，`"off"` 关闭）在插件内同时处理这两点，不替换沙箱：

1. **工作区根目录的授权前提。** 沙箱的 `SetNamedSecurityInfoW` 授权会把低完整性标签写入 SACL，这要求当前用户对工作区根目录同时具有有效的 `WRITE_DAC` **和** `WRITE_OWNER`。仅作为文件所有者只带 `WRITE_DAC`。在任意受限 Git 命令（`args`、`queries` 或 `chain`）之前，插件用 `icacls` 检查根目录；若当前用户缺少 FullControl 但具备 `WRITE_DAC`，就只给该目录补一条当前用户 FullControl allow ACE 并复查有效访问权限。这样可避免第一次 Git 调用就以 `sandbox-local: windows-acl workspace grant failed: ... SetNamedSecurityInfoW failed (Win32 5)` 失败。若连 `WRITE_DAC` 也缺失，命令仍会执行，并追加一条说明阻塞原因的 note。
2. **位于工作区根目录之外的 linked worktree Git 目录。** linked worktree 的 index、refs、logs 与对象库位于主仓库的 `.git/worktrees/<name>` 和 `.git` 中，在会话工作区根目录之外，因此工作区能力 ACE 覆盖不到它们，`git add` / `commit` 会卡在 `index.lock`。对于可能写入 Git 目录的命令（未识别为只读的 `args`，以及 `chain`），插件会先依据 `.git` 指针文件校验 linked-worktree 布局（`commondir` / `gitdir` 往返一致，且有 `HEAD` / `objects` / `refs`），然后对外部 Git 目录：
   - 给每个已有目录和非对象文件加上与 DSH 沙箱相同的可继承工作区能力 ACE（`S-1-4-<x>-<y>`，掩码 `0x110156`）、针对 `Everyone` 的仅容器继承环境删除拒绝项，以及低完整性强制标签；
   - 在修改标签前，确保每个被处理项上的当前用户都有 FullControl；
   - 跳过 `objects/` 下的松散对象文件（不可变；新对象会从所在对象目录继承）与重解析点；
   - 用 `icacls` 校验根目录与一个子目录，在系统临时目录写入标记，并在插件进程生命周期内缓存结果。后续进程只有在复查根目录 ACL 后才信任该标记。

helper（`assets/windows-sandbox-access.ps1`，Windows PowerShell/.NET，无外部模块）通过 `SetNamedSecurityInfoW` 应用 ACL，同时保留所有者与既有 DACL 条目，并与下文的修复引擎共用。这些授权是对你自己仓库元数据的持久 ACL 修改；如需自行管理或用技能处理，请设置 `workspaceProvisioning: "off"`。

### 可能看到的失败提示

网络、权限和部分成功提示在任意权限模式下都会追加；沙箱专属说明（沙箱路径拒绝、凭据 helper 失败和本地传输限制）仍只在受限 Windows 会话出现：

| 现象 | 含义 | 追加内容 |
|---|---|---|
| `<路径>: Permission denied` 或沙箱拦截 | 目标目录可能缺少低完整性标签或写入授权；没有 `workspaceProvisioning` / `workspaceLabelRepair` 时，或 Windows 没有把标签/ACE 传播到已有子项时（DSH #9559 / #9903 / #11154 / #8421 / #8383 / #10463），已有文件或 linked worktree 的外部 Git 目录对受限子进程仍是只读的 | `the sandbox cannot write this path`；默认的 `workspaceProvisioning: "auto"` 准备工作区根目录与 linked-worktree Git 目录，`workspaceLabelRepair: "auto"` 修复工作区文件的缺失标签，其余情况由随包修复技能在批准后处理 |
| `403 ... denied to <user>` | 凭据已被接受，账号没有权限 | 申请仓库权限或换账号；这不是登录失效 |
| `could not read Username`、`sh.exe: couldn't create signal pipe`、`401`、`Authentication failed` | 沙箱内 helper 跑不起来，或 token 被拒 | 在完全权限会话里保存/刷新凭据，并使用 HTTPS 远端 |
| `Could not connect to server`、`RPC failed; curl 28/35/56`、`Connection was reset`、`Failed to connect ... port 443`、`TLS connect error`、`unexpected eof while reading` 或网络命令超时 | 瞬时网络失败 | 检测到代理时给出带代理地址的提示（凭据隐藏），不再要求手工加前缀；`ls-remote` / `fetch` 自动重试一次；独立 push 或 `chain` 末尾 push 在可用代理存在时自动重试一次并输出 `[push-retry: …]`，没有可用代理则保留第一次失败并提示未重试，破坏性 push 则跳过重试并输出 `[push-retry-skipped: …]`；证书校验错误（`SSL certificate problem`、`unable to get local issuer certificate`、`self-signed certificate`、`certificate verify failed`）不属于此类 |
| 非 HTTPS 远端 | Host 无法注入凭据 | 给出可直接运行的 `git remote set-url --push origin https://…` |

## 设置

插件配置（写在 bundle 的 `cordis.patch.yml` 或部署覆盖中）控制批处理、压缩、Windows 修复与代理发现：

- `compactOutput`（默认 `true`）：全局开关，决定是否压缩 `args` / `queries` 里的 `status` / `log` / `diff` / `show`；单次调用可用 `compact: true` / `compact: false` 覆盖。
- `compactSpillRetentionHours`（默认 192，可配置 1–720）：压缩 spill 文件在被清理删除前保留的小时数。
- `compactSpillMaxBytes`（默认 4 MiB，可配置 64 KiB–4 MiB）：允许压缩并写入 spill 的原始输出大小上限；超过上限的原始输出直接返回。
- `compactSpillTotalBytes`（默认 64 MiB，可配置 1 MiB–1 GiB，且不低于单文件上限）：spill 文件的总量预算；清理时若新写入会超过该上限，按最旧优先驱逐。
- `batchMax`（默认 8，可配置 1–8）与 `chainMax`（默认 8，可配置 1–8）：`queries` 与 `chain` 的命令上限；无效值回退到各自默认值。
- `workspaceProvisioning`（默认 `"auto"`，或 `"off"`）：工作区根目录与 linked-worktree Git 目录的 Windows 沙箱访问预配置。
- `workspaceLabelRepair`（默认 `"detect"`，或 `"auto"`、`"off"`）：Windows 工作区 Low 标签提示、在会修改工作区的命令前自动修复，或两者都关闭。
- `fallbackProxy`（插件配置）、`DSH_GIT_FALLBACK_PROXY`、`HTTPS_PROXY` / `HTTP_PROXY` / `ALL_PROXY`、Windows 上已启用的当前用户 WinINet 代理，以及 `systemProxy`（设为 `false` 可跳过环境变量/WinINet 探测）：仅在网络失败时按需发现代理，不写入 Git 配置。
- `pushProxy`（单次 `chain` 调用）：仅应用于链尾 `push` 的代理地址，不写入 Git 配置。

## 限制与安全边界

- 在 `workspace-write` 或 `read-only` 下，仓库与 clone 目标必须位于会话工作区内；其他路径会在 Git 运行前被拒绝，或被沙箱拦截。写操作需要 `workspace-write`；`read-only` 只允许只读命令。`git config --global` / `--system` 写操作在沙箱外，会失败；请用 `-c` 传单次配置。
- `workspaceProvisioning: "auto"` 只管理 Windows 沙箱授权需要的 ACL：工作区根目录的当前用户 FullControl 前提（仅在有效 `WRITE_DAC`/`WRITE_OWNER` 缺失时），以及位于工作区根目录之外的 linked-worktree Git 目录。它不改所有者、文件内容，也不动该目录树之外的工作区文件；工作区根目录检查会在每次受限 Git 命令前运行，linked-worktree Git 目录授权对 `queries` 和只读 `args` 跳过，`workspaceProvisioning: "off"` 可全部关闭。工作区范围的 Low 标签修复仍单独由 `workspaceLabelRepair`（默认 `"detect"`）控制。首次对较大的 Git 目录做预配置时，因为 Windows 不会把 `SetNamedSecurityInfoW` 的改动传播到已有子项，会逐个处理已有目录与非对象文件一次，可能比之后命中缓存的调用慢；`objects/` 下的松散对象文件作为不可变内容会跳过，因此重写已有对象文件的操作（例如 `git gc`）仍可能需要完全权限。
- 单次调用上的 `sandbox_permissions` + `justification` 会在解析策略前经 Host 审批服务（`ctx.approval.request`）处理；只有 `allowed-once` 才会放宽这一次调用，被拒绝、取消、不可用或未成对的请求不会运行任何命令（没有审批服务时提权重试按失败关闭处理）。请求当前模式或更窄模式不产生任何操作。
- Windows 上始终使用 OpenSSL 后端；需要 Schannel 特定 TLS 检查的环境可在完全权限下使用 shell Git。Windows 沙箱里不能用本地路径或 `file://` 远端，因为 Git for Windows 的这类传输依赖 `sh.exe`；请改用 HTTPS 远端。
- 不带显式远端的 `push` / `pull` 使用当前分支的上游远端名，由 Host 先解析。
- `queries` 只接受 `status`、`log`、`diff`、`show`、`branch`、`remote`、`tag`、`stash`、`rev-list`、`rev-parse`、`worktree`、`config`、`ls-files`、`check-ignore`、`merge-base`、`for-each-ref`、`ls-tree`、`show-ref`、`describe`、`shortlog`、`name-rev`、`blame`、`symbolic-ref`、`reflog` 和 `cat-file` 的只读形态。写/编辑/网络模式、stdin 以及会读取仓库外文件的选项会被拒绝；`tag` / `stash` / `worktree` / `branch` 仅允许读取/列表形式（`branch` 的列表过滤参数 `--merged`、`--no-merged`、`--contains`、`--points-at` 可带提交/对象值，写成 `--flag=<value>` 或紧跟在后的参数均可），`config` 必须带显式读标志。
- `chain` 只接受本地写命令——`add`、`commit`、`switch`、`checkout`、`merge`、`mv`、`rm`、`apply`、`restore`、`tag`（仅创建）、`stash push`/`pop`/`apply` 和 `branch -d`/`--delete`——外加至多一条末尾 `push`（占用 `chainMax` 名额）。标签签名/删除、`branch -D`/`--force`、交互式编辑器、`commit --no-verify`、全局选项、其他网络命令以及工作区外路径都会被拒绝。末尾 `push` 支持单次 `pushProxy` 字段（不写入 Git 配置），并且和独立 `push` 一样，在瞬时网络失败且有可用代理时自动重试一次，破坏性 push 除外；重试最多让本次调用多花一次尝试的时间，跳过破坏性重试不增加时间。**Git 没有事务**：本地步骤失败后已成功的步骤不会回滚，请自行检查暂存区和工作区；末尾 `push` 仍失败或超时同样计入失败，但本地步骤已经生效且远端状态未确认，重试前应先只读检查远端引用（例如 `["ls-remote","origin"]`）；若 push 根本没有启动，远端未改变。
- `queries` 与 `chain` 在 Windows 任意会话可用，不接受 stdin；非 Windows 用 `args`。`queries` 与 `chain` 上限均默认 8；两者均可通过 `batchMax` / `chainMax` 设为 1–8，无效值回退到各自默认值。完全权限下 `chain` 的路径按当前仓库目录校验，而不是按会话工作区。
- Windows 上直接 argv 快速路径适用于存在可选 `sandbox` 与 `subprocess` 服务的 `args`、`queries`、`chain` 本地段和 `chain` 末尾 `push`；否则使用 `ctx.shell` 与 marker 协议。`queries` 与 `chain` 本地段按序直接运行每条命令，且不携带凭据环境。大仓库 clone 需要显式传入 `timeoutMs`；工具不会把 Git 放到后台运行。
- 网络、403、认证失败与部分成功提示在任意权限模式追加；沙箱专属提示仍只限受限 Windows 会话。失败提示只根据失败的命令结果生成，成功输出里看起来像报错的文本（例如 `git diff` / `log` / `show` 的内容）不会追加提示；重试成功与部分成功说明除外。`ls-remote` / `fetch` 的网络重试在任意权限模式生效，重试说明按最终结果状态生成；独立 `push` 和 `chain` 末尾 `push` 在瞬时网络失败且有可用代理时自动重试一次（显式 `-c http.proxy=...` / `pushProxy` 复用一次，否则使用配置或探测到的代理），破坏性 push 除外（不重试、输出 `[push-retry-skipped: …]` 且不探测代理），`clone` 永不自动重试，网络命令超时也会给出代理提示。`queries` / `chain` 批处理在任意 Windows 会话可用。

## 工作原理

Host（中完整性）在任意仓库之外对目标 HTTPS 主机执行 `git credential fill`，使用全局 Git 配置的临时副本，并通过 `GIT_CONFIG_VALUE_n` 环境变量把该次调用的 host 限定 `http.<proto>//<host>/.extraHeader` 传给 Git，同时清空 `credential.helper`；沙箱内的 Git 进程继续使用 OpenSSL TLS 后端，并留在同一个工作区沙箱中。当可选的 `sandbox` 与 `subprocess` 服务可用时，批处理与链会按序直接运行每条白名单命令，否则走 `ctx.shell` 与 marker 协议；Windows ACL 预配置通过 `assets/windows-sandbox-access.ps1` 调用 `SetNamedSecurityInfoW`，保留所有者与既有 DACL 条目。

### 源码布局

`index.js` 只是很薄的 Host 入口：插件元数据、`apply` 与公共导出面。实现按职责拆在 `lib/` 下：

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
| `lib/compaction.js`、`lib/render.js`、`lib/batch-output.js` | 输出压缩、渲染/脱敏与标记解析输出 |
| `lib/errors.js` | 中止与包装后的失败错误 |

各模块只导入 Node 内置模块、同级模块以及 `assets/` 里的随包修复引擎与 PowerShell helper；不导入插件入口，也不导入外部 `@deepseek-ai/*` 包。

## 随包提供的技能：`git-usage-report`

安装本包还会注册第二个插件行，提供 `git-usage-report`，用本地 DSH 会话档案回答“Git 工具实际是怎么被用的”：

```pwsh
node "<基础目录>/analyze-git-usage.mjs" --hours 24
```

报告包含：调用总量、`args` / `queries` / `chain` 占比、命令分布、按真实错误文本聚合的失败、往返耗时、批量采用情况（包括末尾带 `push` 的链），以及输出压缩。报告头部写明当前生效的 spill 保留期与容量上限；压缩章节开头写明当前生效的 `compactOutput` 值、来源（显式 `--compact-output`、所选 profile 的 `cordis.patch.yml` `git-tool` 行，或插件默认）以及该值的效果，随后给出可压缩调用计数（只统计成功、且至少包含一条 `status` / `log` / `diff` / `show` 命令的 `args` / `queries` 调用）、实际观测到的压缩标记，以及基于可读 spill 原文估算的 token 节省（ASCII 约 4 字符/token，非 ASCII 约 1 字符/token，只是粗略估算）。缺失、过期或因总量上限被驱逐、超大、非法或不在临时目录内的 spill 会被跳过并如实报告，不会当成 0 补数。无法自动判定 profile 或取值时，可传 `--profile <name>`、`--compact-output true|false` 或 `--spill-retention-hours <n>`。

| 项 | 位置 |
|---|---|
| 技能正文 | `assets/git-usage-report.md` |
| 分析脚本 | `assets/analyze-git-usage.mjs`（无第三方依赖，zstd 需要 Node 22.15+） |
| 提供者 | `git-usage-report-skill.js` — 通过 `ctx.skills.registerProvider()` 注册 |

- **压缩设置解析**：报告按 `--compact-output` > 所选 profile 的 `cordis.patch.yml` 中 `git-tool` / `include: git-tool` 行 > 插件默认 `true` 解析 `compactOutput`，并按 `--spill-retention-hours` > 同一行 > 插件默认（保留 192h、单文件 4 MiB、总量 64 MiB）解析 spill 保留期与容量上限；profile 选择顺序为 `--profile` > `$DSH_PROFILE` > 唯一 profile 目录。无法确定时（多个 profile、`--patch` overlay、bundle 层覆盖，或带锚点/标签/流式 YAML）会明确写“未确认”，此时可传 `--compact-output true|false` 或 `--spill-retention-hours <n>` 提供观测到的有效值。脚本不读取 bundle 层，也不读取调用发生时的历史配置，因此省略 `compact` 的行按当前设置标注，实际压缩次数则从结果标记中读取。
- **只读**：脚本只打开 `~/.dsh/sessions`，不写入、不删除。报告会包含工作区路径，对外分享前请先删减。
- **独立插件行**：关掉 `git-usage-report` 不影响 `git` 工具；没有 skills 服务的 profile 仍能使用工具。
- **依赖档案格式**：解析基于当前的 `session.v4.jsonl.zstd` 结构；DSH 若改格式，脚本会报 0 次调用而不是猜测。

## 随包提供的技能：`windows-workspace-write-repair`

本包还附带一个通用的 Windows 修复技能，独立于 `git` 工具。它适用于 Windows `workspace-write` 会话中的任何命令——git、shell、构建工具、包管理器、编辑器——在写入或替换已有工作区文件时报告 `Access is denied`、`Permission denied` 或 `unable to unlink old ...: Invalid argument`，或第一次受限命令安装工作区授权失败（`SetNamedSecurityInfoW failed (Win32 5)`）的场景。

它先用 `assets/repair-workspace-labels.mjs` 的只读 dry-run 诊断缺失的 Low 完整性标签以及缺少有效 `WRITE_DAC`/`WRITE_OWNER` 的目录，然后仅在用户明确批准一次完全权限后执行修复：只对需要的项补当前用户的完全控制权限（先通过共享 PowerShell helper 处理目录权限），并对缺失的目录设置 `(OI)(CI)L`、对文件设置 `L`，逐项校验。它的描述覆盖非 Git 症状，因此即使没有使用 `git` 工具也容易被发现。

| 项 | 位置 |
|---|---|
| 技能正文 | `assets/windows-workspace-write-repair.md` |
| 修复脚本 | `assets/repair-workspace-labels.mjs`（无第三方依赖，仅 Windows） |
| 访问 helper | `assets/windows-sandbox-access.ps1`（与沙箱预配置共用；Windows PowerShell/.NET） |
| 提供者 | `workspace-repair-skill.js` — 通过 `ctx.skills.registerProvider()` 注册 |

## 卸载

卸载不会改动 profile 和全局 Git 配置。修改本插件文件后，请重载插件（在 **插件** 页禁用 → 启用，或用 Plugin Manager 执行一次 `set_plugin` 关闭再开启；若改的是 `cordis.patch.yml`，用 `set_bundle` 关闭再开启），运行中的 Host 才会载入新代码。

## 许可证

MIT — 见仓库 [LICENSE](../../LICENSE)。
