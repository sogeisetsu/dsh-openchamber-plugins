# Git 操作

**安装这个插件后：**

- **在当前工作区权限下直接使用 Git。** 智能体在 `workspace-write` 会话里就能执行 clone / fetch / pull / push 和本地 Git，不必因为 Git 操作把整个会话切到完全权限，也不会再频繁弹出相关提权提示。
- **部分 Git 操作更省时间、也省 Token。** 批量只读检查（`queries`）共用一次 shell 进程；有依赖的本地写命令可以放进一个失败即停的 `chain`（末尾可接一条 `push`）；`status` / `log` / `diff` / `show` 输出默认压缩，完整原文写入 spill 文件，减少上下文占用。Windows 上的单条命令在可用时直接走 argv 快速路径。
- **Windows 工作区写入标记问题也一并处理。** Git 替换已有工作区文件时报 `Permission denied` 或 `unable to unlink old ...: Invalid argument`，通常是缺少 Windows 沙箱需要的完整性标签或写入权限。插件会识别并说明原因，并附带 `windows-workspace-write-repair` 技能；显式开启 `workspaceLabelRepair: "auto"` 后，会在会修改工作区的 Git 命令前自动修复缺失标签。

它仍然在**同一个工作区沙箱**内运行 Git，不把本地写操作搬到 Host 进程；也不会擅自修改权限——只有显式开启的标签修复，或按随包技能走完审批后才会修复。

当前版本：**2.2.3**（见 [CHANGELOG.md](CHANGELOG.md)）。

本包含三个插件行：`git` 工具本身、随包提供的 **`git-usage-report` 技能**，以及随包提供的 **`windows-workspace-write-repair` 技能**（见文末各节）。三者可单独开关。

## 三种调用方式

| 方式 | 跑什么 | 什么时候用 |
|---|---|---|
| `args` | 一条 Git 命令；Windows 上可用时直接通过沙箱 subprocess 服务执行 `git` | 默认方式：clone、fetch、pull、push、add、commit、log 等 |
| `queries` | 最多 `batchMax`（默认 4，可配置 1–8）条互相独立的只读命令，放在**同一次** shell 进程里 | 一次问好几个"现在是什么状态"。Windows 会话（任意权限模式） |
| `chain` | 最多 `chainMax`（默认 4，可配置 1–8）条有依赖的本地写命令，**第一条失败就停**；末尾可选一条 `push`，仅当本地步骤全部成功后才执行 | `add` → `commit`、`switch` → `merge`，或末尾接一条 `push`。Windows 会话（任意权限模式） |

`queries` 在本机同仓库实测：4 条命令一次跑完 1746 ms，分成 4 次调用 3418 ms（约 1.96×）；`chain` 省掉的是同样的多次 shell 启动。除 `chain` 末尾的一条 `push` 外，两种批量模式都不接受网络命令；该 `push` 单独运行，凭据只作用于这一次调用，不会跨命令共享，也不会传给本地链的 shell。

Windows 上，当宿主提供 `sandbox` 与 `subprocess` 服务时，`args` 会走直接 argv 快速路径：解析 `git` 路径后，在同一个文件策略沙箱、超时、输出上限和拒绝分类下直接启动，不再为每条命令新起 PowerShell 进程。可选服务缺失或非 Windows 平台会原样回退到挂载的 shell executor。`queries` 与 `chain` 的本地段保留单 shell 进程的标记协议；`chain` 末尾的 `push` 单独运行，可以走直接路径。

## 它解决什么问题

**它解决的问题就是：只有当前工作区权限时，Git 网络操作反复要求提权。** 每次 clone、fetch、pull、push 都得把整个会话切到 `danger-full-access`。有了这个工具，这些操作在 `workspace-write` 下完成，不必再反复提权。

在 `workspace-write` 会话里，智能体本来就能改工作区文件，也能通过 shell 做 `git add`、`git commit` 这类本地操作；出问题的是网络侧。Windows 沙箱把子进程降到低完整性级别，于是：

1. **HTTPS 认证失败。** Schannel 在该级别下取不到用户凭据：
   ```
   schannel: AcquireCredentialsHandle failed: SEC_E_NO_CREDENTIALS (0x8009030e)
   ```
2. **凭据 helper 根本跑不起来。** Git for Windows 通过 MSYS2 `sh.exe` 调用 helper，沙箱拒绝给这个进程创建 signal pipe（`couldn't create signal pipe`）。Git 随后报 `could not read Username`，看起来像“没登录”，其实不是。
3. **失败原因容易误判。** 路径明明在工作区内却报 `Permission denied`；`403 denied to <user>` 像登录失败；push 在更新本地跟踪引用失败时仍返回 0；网络抖动只会直接失败。

所以安装前，clone / fetch / pull / push 实际上都需要完全权限。本插件保留**同一个文件沙箱**，用 OpenSSL 后端和 Host 为这一次调用提供的凭据解决问题 1 和 2；通过分类失败原因、标注部分成功、只对安全的只读命令重试，解决问题 3。默认情况它不修改文件权限，也不把本地写操作搬到 Host 进程；显式开启 `workspaceLabelRepair: "auto"`（或经批准的随包修复技能）是修复 Windows 工作区写入标签缺失的有限例外。

## 安装前 / 安装后

| 场景 | 安装前 | 安装后 |
|---|---|---|
| 本地 Git 操作 | 智能体已能通过 shell 做 `git add`、`git commit` 等 | 通过专用 `git` 工具做同样的本地操作 |
| clone / fetch / pull / push | 必须把会话切到 `danger-full-access`，而且要反复切 | 在 `workspace-write` 下完成，Git 网络操作不再提权 |
| Windows 沙箱下的 HTTPS | Schannel 取不到凭据，HTTPS 操作失败 | 该次调用改用 OpenSSL，HTTPS 零提权可用 |
| 凭据 | helper 经 `sh.exe` 启动不了，报误导性的 `could not read Username` | Host 查询已保存的凭据，只给这一次调用注入 host 限定的 `Authorization` 头 |
| 网络可靠性 | 网络抖动只会直接失败 | `ls-remote` / `fetch` 遇瞬时失败自动重试一次；`push` 不重试，但会注明可重试 |
| push 已更新远端、却锁不上 `refs/remotes/*` | Git 退出 0，失败不可见 | 末尾写明 `[partial success: 远端已更新，本地跟踪引用未更新]` |
| `<路径>: Permission denied` | `Git must write inside the session workspace`，与事实矛盾 | `目标路径对沙箱不可写`，并给出两种处置：切完全权限，或由 DSH 核心修复完整性与 DACL |
| `403 ... denied to <user>` | 看起来像没登录 | 明确为“认证成功但无权限”，不提示重新登录 |
| 非 HTTPS 远端 | 没有可执行的下一步 | 给出可直接运行的 `git remote set-url --push origin https://…` |
| 写操作在哪里发生 | 往往要把整个会话切到完全权限 | 仍在沙箱内；插件既不改权限，也不绕过沙箱 |
| 非 Windows / 完全权限会话 | 行为不变 | 行为不变——新提示和重试只在受限 Windows 会话生效 |

## 用法

让智能体使用 Git 即可。参数是 `git` 之后的内容：

```json
{ "args": ["clone", "--depth", "1", "https://example.com/repo.git", "repo"] }
```

| 字段 | 含义 |
|---|---|
| `args` | 一条 Git 命令，字符串数组，原样传给 Git，例如 `["status", "--short"]`；Windows 上可用时走直接 argv |
| `queries` | 最多 `batchMax`（默认 4）条互相独立的只读命令，每条是字符串数组；与 `args`、`chain` 互斥，Windows 任意权限模式可用 |
| `chain` | 最多 `chainMax`（默认 4）条**有依赖的本地写命令**，末尾可选至多一条 `push`，按顺序执行、**第一条失败即停止**；与 `args`、`queries` 互斥，Windows 任意权限模式可用 |
| `cwd` | 工作目录，默认会话工作区；沙箱受限时必须位于工作区内 |
| `timeoutMs` | 命令超时；shell executor 会应用默认值和上限 |
| `stdin` | 写入 Git 标准输入后关闭；不能与 `queries` 同用 |
| `compact` | `args` / `queries` 的可选布尔参数：`true` 压缩 `status`/`log`/`diff`/`show` 输出（完整原文写入 spill 文件），`false` 返回原始输出，省略时使用插件配置 `compactOutput`（默认 `true`）；`chain` 忽略该参数 |

每条命令仍受当前文件策略约束：`args` 要么直接经过沙箱 subprocess 服务，要么经过 shell executor；`queries` 与 `chain` 的本地段经过 shell executor，`chain` 末尾的 `push` 与 `args` 走同一套单命令路径。`pwsh` 或终端里的 Git 不受影响；那里可以用 `git -c http.sslBackend=openssl …`，或一次性设置全局 `http.sslBackend=openssl`。

### 直接 argv 执行（Windows）

单条 `args` 调用不需要 shell 解释器。插件能看到宿主的 `sandbox` 与 `subprocess` 服务时，会解析 `git` 并在同一个文件策略沙箱内直接运行 `[git, ...args]`：

- 沙箱包装来自 `ctx.sandbox.confine(argv, policy)`，由 `ctx.subprocess.spawn` 启动子进程，超时与输出预算取自 shell 解析结果。
- 输出保持相同的有界截断标记与 spill 路径，stdin 以数据形式传入，取消会杀掉受管进程，超时返回同样的 `[timed out after ...]` 结果。
- 沙箱 runner 失败与文件访问拒绝使用包装返回的 confinement 事实分类，与 shell 路径一致。
- 每次调用的环境（包括 Host 注入的 `GIT_CONFIG_*` 凭据头）保持不变。可选服务不可用或非 Windows 宿主时，工具回退到 `ctx.shell`，行为不变。

`queries` 与 `chain` 的本地段仍共享一个 shell 进程，不走直接路径；`chain` 末尾的 `push` 单独执行，可以走直接路径。

### 批量只读查询（Windows）

多条互相独立的只读检查可以在**一次 shell 调用**里跑完，省掉重复的 shell 启动开销：

```json
{
  "queries": [
    ["status", "--short", "--branch"],
    ["log", "--oneline", "-3"],
    ["diff", "--stat", "origin/main..HEAD"]
  ]
}
```

返回按命令分段并标出各自的退出码：

```text
[1/3] git status --short --branch (exit 0)
## main...origin/main
[2/3] git log --oneline -3 (exit 0)
abc123 docs: ...
[3/3] git diff --stat origin/main..HEAD (exit 0)
 README.md | 2 +-
[batch: 3 commands, 0 failed]
```

- **只允许** `status` / `log` / `diff` / `show` / `branch` / `remote` / `tag` / `stash` / `rev-list` / `rev-parse` / `worktree` / `config` / `ls-files` / `check-ignore` / `merge-base` 的只读形态，以及扩展只读集合 `for-each-ref` / `ls-tree` / `show-ref` / `describe` / `shortlog` / `name-rev` / `blame`：`tag` 仅允许列表形式（`--list`、`--points-at` 等，禁止 `-d`/`-a`/`-f`）、`stash` 仅允许 `list`/`ls`（裸 `git stash` 是写操作）、`worktree` 仅允许 `list`（`add`/`remove`/`move`/`prune`/`repair`/`lock`/`unlock` 全部拒绝）、`config` 必须带显式读标志（`--get`/`--get-all`/`--get-regexp`/`--list`），写/编辑标志与 `--file`/`--blob` 一律拒绝、`branch` 允许 `-vv`/`-avv`/`--all`/`--remotes`/`--list <模式>`，但禁止裸分支名与 `-D/-d/-m/-c/-C`；`check-ignore` 报告给定路径命中哪条 `.gitignore` 规则（不打开文件内容），至少需要一个路径参数，并拒绝 `--stdin`（批量模式不提供 stdin）。`symbolic-ref` 只接受恰好一个 ref，拒绝 `-d`/`--delete`；`reflog` 只允许展示形式（`show`/`list`/`exists` 或默认），拒绝 `expire`/`delete`/`drop` 与写专用选项；`cat-file` 只允许显式对象读取，拒绝 `--batch*`（含 `--batch=<format>` 与 `--batch-command=<format>`）、`--stdin` 与 `--filters`；`shortlog` 拒绝 `--stdin`。禁止前置全局选项（`-c`、`-C`、`--git-dir`、`--exec-path` 等，含 `--opt=value` 内联形式）、`--no-index`、`--output`、`--textconv`（会执行仓库配置里的转换程序）、`--contents` / `--exclude-from` / `--exclude-per-directory` / `-X`（会读取对象库或工作区之外的文件）、`remote set-url/prune/update`，`remote` 仅允许 `-v` 和 `get-url`。所有模式的输出都会在返回前统一打码 URL 中的用户名/密码（含密码里出现 `@` 的情况）。
- 有依赖关系、需要网络或写操作的命令仍用 `args` 分次调用；优先用 Git 自带组合参数（`status -sb`、`log --stat -n 5`、`diff --stat`）直接省掉一次调用。
- 标记解析失败时只返回原始输出加 `[batch: parse desync]`，不会伪造退出码；整批超时/取消时未执行的段标 `[not run: …]`。
- 批量在 Windows 任意会话生效（受限或完全权限均可）；非 Windows 用 `args`。实测同机同仓 4 条只读命令：4 次独立 shell 中位 3418ms，单 shell 批量 1746ms（约 1.96×）。

### 失败即停的命令链（Windows）

有依赖的本地写操作可以在**一次 shell 调用**里顺序执行，任一条失败就停止，后一条绝不执行。末尾可以追加一条 `push`：本地命令仍在一个 shell 里先跑完，只有每条本地命令退出码都是 0 时，才用一个单独的沙箱 Git 进程执行 `push`，该进程才携带 Host 注入的凭据。

```json
{
  "chain": [
    ["add", "README.md"],
    ["commit", "-m", "update"],
    ["push", "origin", "main"]
  ]
}
```

返回同样逐段标号，未执行的段会明确标出：

```text
[1/3] git add README.md (exit 0)
[2/3] git commit -m update (exit 1)
[3/3] git push origin main
[not run: 前一条命令失败，fail-fast 已停止，本条未执行]
[chain: 3 commands, 1 failed, 1 not run]
[chain: 失败点之前的命令已生效；Git 不提供事务回滚。暂存区/工作区状态需自行检查。]
```

- **只允许**本地写命令：`add` / `commit` / `switch` / `checkout` / `merge` / `mv` / `rm` / `apply` / `restore`，以及 `tag`（仅创建，拒 `-d`/`-s`）、`stash push`/`pop`/`apply`（裸 `stash` 等同 push，拒 `clear`/`drop`/`--patch`）和 `branch -d`/`--delete`（仅安全本地删除，拒绝 `-D`/`--force`、重命名和复制形态，并且必须给出分支名）。文件选项的值（`-F`/`--file`/`-t`/`--template`，内联或分离形态）一律按工作区内的路径校验。`switch -c <分支名>` / `switch -C <分支名>` 是新建分支，已放行；但 `-c`/`-C` 作为全局配置选项仍被禁止。
- 允许**末尾唯一一条 `push`**：它单独校验，单独在沙箱进程里执行并走正常的 HTTPS/凭据处理，结果标为 `[N/N] git push …`；前面的任一条本地命令失败时，`push` 标为 `not run` 且绝不执行。凭据不会传给本地链所在的 shell。链不能只有一条 `push`。该 `push` 链接还会拒绝 `--receive-pack`/`--exec`/`--repo`、`file://` 远端，以及位于工作区（完全权限下为当前仓库目录）之外的本地路径目标。其他网络命令（`fetch`/`pull`/`clone` 等）仍禁止进入链；那些继续用 `args` 一次一条。
- 禁止前置全局选项（`-c`/`-C`/`--git-dir`/`--work-tree` 等）、交互式编辑器（`commit -e`）、`commit --no-verify`、`apply --index`/`--3way`，以及会解析到工作区外的路径参数。
- **Git 没有事务**：链中已成功的步骤不会回滚。失败时要自行检查暂存区和工作区状态。
- 标记解析失败时只返回原始输出加 `[chain: parse desync]`，不伪造退出码；未执行的段不会被补上 exit code。

### 可选的输出压缩

压缩默认开启。它会压缩 `args` 与 `queries` 中 `status` / `log` / `diff` / `show` 面向模型的输出，并把未压缩的 stdout/stderr 写入临时 spill 文件：

- 单次控制：给某次 `args` 或 `queries` 调用传 `compact: false` 可返回原始输出；profile 配置关闭时传 `compact: true` 可强制压缩；省略时使用插件配置 `compactOutput`（默认 `true`；在 profile 里设 `compactOutput: false` 可恢复默认原始输出）。`chain` 忽略 `compact`。

- `status`：最多 20 行；超长时截断，并在省略行附计数摘要（`staged`/`unstaged`/`untracked`/`unmerged`）。
- `log`：默认/medium 格式变为每提交一行（`<短哈希> <主题>`），最多 10 个提交；已是一行一条的输出最多保留 10 行。带 stat、patch 或 name-only 段的输出（`--stat`、`--numstat`、`--name-only`、`-p` 等）不会被压成纯标题：60 行以内保持原样，超过 60 行才按行截断。
- `diff` / `show`：超过 60 行的输出会替换为按文件摘要（`path | +A -D`）加原文前 15 行预览；`show` 的 diff 之前最多保留 20 行头部。
- 未压缩的 stdout/stderr（URL userinfo 已打码）会写入临时 spill 文件，结果末尾附 `[output compacted: stdout (full output: <path>)]`；压缩后的文本也带 `[... 省略 N 行]` 标记。
- stderr 和上述只读集合之外的命令不会压缩；错误、网络命令和写命令保持原样。spill 写入失败时回退到原始输出。

### 网络远端解析、URL 缓存与代理回退

- `fetch` / `push` / `pull` 现在只把第一个位置参数当作远端名（会跳过 `--depth 1`、`-o ci.skip` 这类选项值）。`HEAD:main` 这样的 refspec 不会再被当作远端探测；没有显式远端时仍按当前分支上游解析。
- 解析出的远端 URL 按插件实例在内存中缓存 60 秒（按仓库/远端/方向建键，并限制条目数）。URL 进缓存前会去掉其中包含的 userinfo；命中缓存可省掉一次 Host `git remote get-url` 进程。
- 不缓存凭据：每条网络命令仍按下面描述逐次执行 Host `git credential fill`；URL 缓存不保存凭据头。
- 可选代理回退：在插件配置里设置 `fallbackProxy`，或设置环境变量 `DSH_GIT_FALLBACK_PROXY`。`fetch` / `ls-remote` 瞬时失败后的一次自动重试会在参数前加 `-c http.proxy=<值>`；`args` 里已经显式给的代理不会被覆盖。`push` 与 `clone` 仍不自动重试。

### Windows 工作区写入标签修复

在 Windows 的 `workspace-write` 模式下，工作区已有文件可能缺少沙箱需要的低完整性标签，导致替换失败并报 `unable to unlink old ...: Invalid argument` 或写入 `Permission denied`。插件配置 `workspaceLabelRepair` 控制 `git` 工具的应对方式：

- `"detect"`（默认）：输出 `[hint: ...]`，提示使用随包的 `windows-workspace-write-repair` 技能或修改此配置；不会修改权限。
- `"auto"`：在执行会修改工作区的 Git 命令（`switch`、`merge`、`checkout`、`restore`、`rebase`、`pull` 等）或任意 `chain` 之前，按工作区/仓库首次检查仓库的已跟踪文件及未忽略的未跟踪文件，用同一修复引擎补上缺失的 Low 标签；随后继续执行 Git 命令并追加 `[note: ...]` 说明修复数量。
- `"off"`：同时关闭提示和自动修复。

共享的 `assets/repair-workspace-labels.mjs` 引擎也可由随包技能直接使用。它仅在 Windows 生效，只处理给定工作区根目录内的路径，跳过符号链接，不删除文件、不改文件内容，并对每个设置的标签做校验。

## 认证机制

- Host（中完整性）在仓库外对目标 HTTPS 主机执行 `git credential fill`，并使用全局 Git 配置的**临时副本**，这样 GCM 不会把 provider 设置写进真实的 `~/.gitconfig`。
- 结果变成该次调用专用的 host 限定 `http.<proto>//<host>/.extraHeader`，通过 `GIT_CONFIG_VALUE_n` 环境变量传递——不进 argv、不进日志。同时清空 `credential.helper`，避免 Git 回落到这里跑不起来的 helper。
- 凭据必须已存在于 Git 凭据管理器中。若没有，先在完全权限下执行一次认证，或在沙箱外通过 GCM 登录。凭据被拒时会说明“被拒”，而不是暗示你没登录。
- `push` 时 Host 解析的是 **push** URL；定位子命令时会跳过前置全局选项（`-c <k=v>`、`-C <dir>`、`--no-pager`、`--git-dir=…`），因此 `-c http.proxy=… push …` 仍能被识别。
- 凭据对该次调用中的沙箱 Git 进程及其子进程可见；请只在可信工作区使用。SSH 远端不走这条路径。额外的凭据来源（`GIT_ASKPASS`、环境变量 token）有意未实现，也没有配置开关。
- 远端 URL 解析按上文缓存，但凭据查询本身仍然是每条 HTTPS 网络命令各做一次；插件不保留凭据缓存。

## 可能看到的失败提示

只有在受限 Windows 会话下，工具才会追加说明：

| 现象 | 含义 | 追加内容 |
|---|---|---|
| `<路径>: Permission denied` 或沙箱拦截 | 路径可能就在工作区内；低完整性子进程无法写入带较高完整性标签的目标（DSH 缺陷 #9559 / #9903 / #11154 / #8421 / #8383 / #10463） | `目标路径对沙箱不可写` 与上述两种处置；默认只检测并说明，`workspaceLabelRepair: "auto"` 或经批准的随包修复技能可补缺失标签 |
| `403 ... denied to <user>` | 凭据已被接受，账号没有权限 | 申请仓库权限或换账号；这不是登录失效 |
| `could not read Username`、`sh.exe: couldn't create signal pipe`、`401`、`Authentication failed` | 沙箱内 helper 跑不起来，或 token 被拒 | 在完全权限会话里保存/刷新凭据，并使用 HTTPS 远端 |
| `Could not connect to server`、`RPC failed; curl 28`、`Connection was reset`、`Failed to connect ... port 443` | 瞬时网络失败 | 填入你自己的代理后可复制，如 `["-c", "http.proxy=http://proxy.example:8080", "fetch", "origin"]`，或设置 `HTTPS_PROXY` |
| 非 HTTPS 远端 | Host 无法注入凭据 | 给出可直接运行的 `git remote set-url --push origin https://…` |

`ls-remote` 和 `fetch` 遇瞬时网络失败自动重试一次，重试成功会显示 `[note: …自动重试一次并成功]`；设置了 `fallbackProxy` / `DSH_GIT_FALLBACK_PROXY` 时，这次重试会使用配置的代理，并在提示里说明。`push` 不自动重试，但会注明可重试。push 已更新远端却没能更新 `refs/remotes/*` 时，Git 自身的退出码仍是 0，工具会把 `[partial success: …]` 放在最后一行，不让 0 掩盖错误。

## 限制

- 在 `workspace-write` 或 `read-only` 下，仓库与 clone 目标必须位于会话工作区内；其它路径会在 Git 运行前被拒绝，或被沙箱拦截。
- 写操作需要 `workspace-write`；`read-only` 只允许不写入的命令。
- `git config --global` / `--system` 的写操作在沙箱外，会失败；请用 `-c` 传单次配置。
- Windows 上始终使用 OpenSSL 后端。需要 Schannel 特定 TLS 检查的环境可在完全权限下使用 shell Git。
- Windows 沙箱下不能用本地路径或 `file://` 远端：Git for Windows 的这类传输依赖 `sh.exe`，沙箱里起不来。请改用 HTTPS 远端；工具现在会明确说明，而不是把它归咎于凭据。
- 不带显式远端的 `push` / `pull` 依赖当前分支的上游远端名；Host 会先解析该名字。
- `queries` 与 `chain` 默认最多 4 条命令，可通过插件配置 `batchMax` / `chainMax` 设为 1–8；无效值回退到 4。它们在 Windows 任意会话可用，且不接受 stdin；非 Windows 请用 `args`。完全权限下 chain 的路径按当前仓库目录校验，而不是按会话工作区。
- `chain` 只含本地写命令（包括安全的 `branch -d`/`--delete`），外加至多一条末尾 `push`；`push` 也占用 `chainMax` 名额。其他网络命令、全局选项、交互式编辑器和越界路径会被拒绝。链中已成功的步骤不回滚。
- 压缩默认开启（`compactOutput` 默认 `true`）；可用插件配置 `compactOutput: false` 全局关闭，或对单次 `args`/`queries` 调用传 `compact: false`。它只影响上面四条只读命令，不替代宿主已有的截断 spill 机制。
- `workspaceLabelRepair` 默认 `"detect"`；设为 `"auto"` 才启用自动权限标签修复，`"off"` 关闭提示和修复。
- 直接 argv 快速路径适用于 Windows 上存在可选 `sandbox` 与 `subprocess` 服务的 `args` 以及 `chain` 末尾的 `push`；否则使用 `ctx.shell`。`queries` 与 `chain` 的本地段始终走 shell executor。
- 大仓库 clone 需要显式传入 `timeoutMs`；工具不会把 Git 放到后台运行。

## 随包提供的技能：`git-usage-report`

安装本包还会注册第二个插件行，提供一个技能 `git-usage-report`，用本地 DSH 会话档案回答"Git 工具实际是怎么被用的"：

```pwsh
node "<基础目录>/analyze-git-usage.mjs" --hours 24
```

报告包含：调用总量、`args` / `queries` / `chain` 占比、命令分布、按真实错误文本聚合的失败、往返耗时、批量采用情况（`add → commit` 走一次 `chain` 还是两次独立调用，以及末尾带 `push` 的链），以及输出压缩情况（显式 `compact: true` / `compact: false` / 省略的计数，以及带 `[output compacted` spill 标记的结果数量）。

| 项 | 位置 |
|---|---|
| 技能正文 | `assets/git-usage-report.md` |
| 分析脚本 | `assets/analyze-git-usage.mjs`（无第三方依赖，zstd 需要 Node 22.15+） |
| 提供者 | `git-usage-report-skill.js` — 通过 `ctx.skills.registerProvider()` 注册 |

- **只读**：脚本只打开 `~/.dsh/sessions`，不写入、不删除。报告会包含工作区路径，对外分享前请先删减。
- **独立插件行**：关掉 `git-usage-report` 不影响 `git` 工具；没有 skills 服务的 profile 仍能使用工具。
- **依赖档案格式**：解析基于当前的 `session.v4.jsonl.zstd` 结构。DSH 若改格式，脚本会报 0 次调用而不是猜测。

## 随包提供的技能：`windows-workspace-write-repair`

本包还附带一个通用的 Windows 修复技能，独立于 `git` 工具。它适用于 Windows `workspace-write` 会话中的任何命令——git、shell、构建工具、包管理器、编辑器——在写入或替换已有工作区文件时报告 `Access is denied`、`Permission denied` 或 `unable to unlink old ...: Invalid argument` 的场景。

它先用 `assets/repair-workspace-labels.mjs` 的只读 dry-run 诊断缺失的 Low 完整性标签，然后仅在用户明确批准一次完全权限后执行修复：只对需要的项补当前用户的完全控制权限，并对缺失的目录设置 `(OI)(CI)L`、对文件设置 `L`，逐项校验。该技能是独立的插件行（`windows-workspace-write-repair`），描述覆盖非 Git 场景的症状，因此即使没有使用 `git` 工具也容易被发现。

| 项 | 位置 |
|---|---|
| 技能正文 | `assets/windows-workspace-write-repair.md` |
| 修复脚本 | `assets/repair-workspace-labels.mjs`（无第三方依赖，仅 Windows） |
| 提供者 | `workspace-repair-skill.js` — 通过 `ctx.skills.registerProvider()` 注册 |

## 安装 / 卸载

通过 **插件** 页面安装，或用 `plugin_manager install_bundle` 指向本目录。bundle 会插入三行（`git-tool`、`git-usage-report` 与 `windows-workspace-write-repair`），可分别开关。卸载不会改动 profile 和全局 Git 配置。修改本插件文件后，请重载插件（在 **插件** 页禁用 → 启用，或用 Plugin Manager 执行一次 `set_plugin` 关闭再开启；若改的是 `cordis.patch.yml`，用 `set_bundle` 关闭再开启），运行中的 Host 才会载入新代码。
