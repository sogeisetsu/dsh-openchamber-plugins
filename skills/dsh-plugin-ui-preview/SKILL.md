---
name: dsh-plugin-ui-preview
description: "开发或修改 DSH 插件的界面时用它做视觉验证：隔离的 DSH_HOME 里 link 插件进 web profile，dsh web 起宿主，bsk 截图，读图按验收清单判断，改完再截；不适用于纯 Host 逻辑改动，也不替代真实环境终验。 | Visual verification for DSH plugin UI work — link the plugin into the web profile under an isolated DSH_HOME, boot dsh web, capture with bsk, judge against a checklist, re-capture after each change. Not for host-only changes; does not replace the real-environment final check."
whenToUse: 用户说"看看这个插件长什么样""UI 效果对不对""截图确认一下""是不是渲染错了"，或你自己刚改完 client.js / CSS / 组件结构 / 插槽 / 图标 / i18n 需要验证时。
---

# DSH 插件 UI 预览闭环

> **状态：暂停（`blocked`），且未安装到本机 `~/.dsh/skills/`。** 两个阻塞项：① 隔离与收尾删除的安全性**没有在真实插件、真实流程上验证过**，只有静态推演和零散实测；② 它依赖 `bsk`，而 `bsk` 需要**完整权限**（workspace-write 下会被反复提权打断）——为了用得顺就得放宽权限，反过来放大风险面。仓库里的副本保留作参考，但**未经复核不要照它操作**。原因、复推条件与实际进度见 [`todo/dsh-plugin-ui-preview-skill.md`](../../todo/dsh-plugin-ui-preview-skill.md)。

目标：改完插件，**自己拿到一张渲染图并按清单判断**，而不是写完代码就交。

范围：本 skill 只解决"视觉验证"这一件事，与具体插件无关。判断对象是**最终呈现的视觉效果**——结构、布局、文字、颜色、状态、交互反馈。

> ⚠️ **`DSH_HOME` 在每个新 shell 里都已被 DSH 预置成真实 home。** 实测：User / Machine 作用域为空，但每个 shell 进程里它都是 `<用户目录>\.dsh`；而 shell 每次工具调用都是新进程，上一轮设的临时值不会保留。
>
> 所以「忘了写前缀」**不是**回落到默认值，而是**每一条裸 `dsh` 命令一开始就指着真实 home**。本 skill 的每条 `dsh` 命令都必须和下面这段 guard 写在**同一次**工具调用里，紧贴在命令前面：
>
> ```powershell
> $H = [IO.Path]::GetFullPath((Join-Path $env:TEMP 'dsh-ui-preview')); if ($H -notlike "$([IO.Path]::GetFullPath($env:TEMP).TrimEnd('\'))\*") { throw "guard: $H 不在 TEMP 下，拒绝继续" }; $env:DSH_HOME = $H
> ```
>
> 这一行就是全篇复用的 guard（下文各条命令都直接用它，逐字一致）：`GetFullPath` 把路径钉成绝对路径并解析 `..`，`-like TEMP\*` 断言它确实落在临时目录下——真实 home 不在 TEMP 下，所以这一步同时也排除了"指回 `~/.dsh`"。`$env:TEMP` 为空时 `Join-Path` 会直接抛错，不会静默产出相对路径。
>
> 用法：`<把上面整行粘进来>; dsh web --no-open --port 0`。**没有这行 guard 的 `dsh` 命令一律算写错**，不要执行、也不要"先跑起来再补"。

## Step 0 · 适用性与前置条件

| 改动性质 | 走本 skill |
|---|---|
| 组件结构、间距、字号、颜色、图标、动画、i18n | ✅ |
| 依赖主题 token、与官方 UI 插槽配合 | ✅ |
| 与其它第三方插件共存、互相覆盖样式 | ❌ 直接请用户在真实环境看 |
| 纯 Host 侧逻辑、工具定义、无 UI | ❌ 用测试，不需要浏览器 |

前置条件（缺一项就先补，不要硬试）：

- Windows + PowerShell（其它平台的等价写法未验证）
- DSH Desktop 已至少启动过一次（`dsh` 命令在 PATH 上）
- `bsk` 已安装，且已连上一个浏览器（`bsk status` 能看到实例）；具体是哪个浏览器、哪个版本与本 skill 无关

## Step 0.5 · 管道自检（首次使用或怀疑环境时）

先别拿真实插件试。用本 skill 自带的探针确认整条管道：源码在 `templates/ui-probe/`（4 个文件，自包含）。

```powershell
$H = [IO.Path]::GetFullPath((Join-Path $env:TEMP 'dsh-ui-preview')); if ($H -notlike "$([IO.Path]::GetFullPath($env:TEMP).TrimEnd('\'))\*") { throw "guard: $H 不在 TEMP 下" }; $env:DSH_HOME = $H
New-Item -ItemType Directory -Path $H -Force | Out-Null
Copy-Item "<本 skill 目录>\templates\ui-probe" -Destination "$H\probe-plugin" -Recurse
dsh plugin --profile web add "link:$H\probe-plugin"
if (-not (Test-Path -LiteralPath "$H\profiles\web\package.json")) { throw 'add 没落到临时 home：立刻停手' }
```

（这几条要在**同一次** shell 调用里执行——临时值不跨调用。最后那条断言是"隔离真的生效了"的硬证据：这个文件必须出现在临时 home 下。）

起宿主（见 Step 2）后探针同时验两条独立路径：

- 右下角红色角标 `PROBE-V1` → 客户端 bundle 加载并执行了（不依赖任何插槽）
- 侧栏 rail 出现红底 `P` 入口 → 点开出现 `PROBE-PANEL PROBE-V1` → 插槽链路正常

再把 `MARKER` 改成 `PROBE-V2`，**不重启宿主**再看：

- 角标与面板都变 V2 → client 资源改完即时生效
- 只有角标变、面板没变 → 面板被热替换卸载了，重新点开入口即可（不是没更新）

跑完按「收尾」删掉临时目录。

## Step 1 · 建隔离环境并 link 插件

**红线：不要用用户的真实 `DSH_HOME`。** 第二个宿主如果共用 home，会与 Desktop 共用会话库、凭据和日程任务（`<DSH_HOME>/storages/schedule.json`）——两个调度器盯同一个任务库，可能重复投递用户的定时任务。

```powershell
$H = [IO.Path]::GetFullPath((Join-Path $env:TEMP 'dsh-ui-preview')); if ($H -notlike "$([IO.Path]::GetFullPath($env:TEMP).TrimEnd('\'))\*") { throw "guard: $H 不在 TEMP 下" }; $env:DSH_HOME = $H
dsh plugin --profile web add "link:<插件目录的绝对路径>"
if (-not (Test-Path -LiteralPath "$H\profiles\web\package.json")) { throw 'add 没落到临时 home：立刻停手' }
```

- `dsh plugin` 会在临时 home 里**按模板自动初始化** `web` profile（base + web-app）。
- link 用绝对路径，与当前工作目录无关；`cd` 只影响会话分组。
- 只做一次；之后改源码不用重装。
- **如果漏了 guard**：link 会被永久写进用户真实的 `web` profile。补救（这条**故意不带** guard，因为它要打的正是真实 home；且必须在删插件目录**之前**跑）：`dsh plugin --profile web remove "<包名>"`。

**插件契约**（不满足则不渲染，先改 `package.json`）：

| 必须有 | 为什么 |
|---|---|
| `dsh.bundle.patch` 指向一个 patch 文件 | 否则只会当普通依赖装进来，不参与启动 |
| `exports["./client"]` 指向客户端入口文件 | 浏览器半边靠它定位模块 |
| `dsh.client.platform === "web"` | 否则客户端不加载 |

```powershell
Get-Content "<插件目录>\package.json" -Raw | Select-String "dsh|exports"
```

## Step 2 · 起开发宿主并取到 token URL

```powershell
$H = [IO.Path]::GetFullPath((Join-Path $env:TEMP 'dsh-ui-preview')); if ($H -notlike "$([IO.Path]::GetFullPath($env:TEMP).TrimEnd('\'))\*") { throw "guard: $H 不在 TEMP 下" }; $env:DSH_HOME = $H
dsh web --no-open --port 0
```

- **必须带 guard**（临时值不跨调用，每次都重新解析；落点必须是 `%TEMP%\dsh-ui-preview`）。
- `--no-open` 不抢用户的默认浏览器；`--port 0` 让系统挑空闲端口。
- 宿主会打印**一行**：`dsh web: http://127.0.0.1:<port>/?token=<token>`。
- 让它在后台任务里跑，从该任务的输出里读这行 URL；不要让用户手动复制。
- 若没有打印 URL：多半是配置被 patch 改坏了导致启动审计未通过，去看后台任务输出里的错误。
- 其它 flag 见 `dsh web --help`；`--patch` 是 launcher 的根级 flag（`dsh --patch <file> web` 形式同样可用，**同样要带 guard**）。

## Step 3 · bsk 打开并记下 session

DSH 自己的 shell 在 Job Object 里，bsk **无法自动拉起独立 daemon**（`os error 5`／breakaway denied）。先手动起：

```powershell
# 后台任务，保持存活
$env:BSK_AUTO_START=0; bsk daemon start --foreground
```

之后所有 bsk 命令都带 `$env:BSK_AUTO_START=0`。用普通窗口打开，并记下返回的 `session_id`（后面所有截图命令都要它）：

```powershell
$env:BSK_AUTO_START=0
bsk open "http://127.0.0.1:<port>/?token=<token>" --json
```

- token 会被换成 HttpOnly cookie，地址栏随即变回不带 token 的 URL。
- **记下 `session_id`**：`bsk open --json` 的顶层字段，形如 `session=xxxx`。
- **不要加 `--incognito`**：实测无痕窗口下 token 会丢，页面直接 401（见故障排查第 14 条）。
- token 只在该宿主进程内有效，**不要写进回答或报告**。

## Step 4 · 改-看-判 循环

截图前必须先 sync，并显式带上**顶层** `observation_id`：

```powershell
$env:BSK_AUTO_START=0; bsk sync --json              # 取 observation_id，同时刷新 @eN 引用
$env:BSK_AUTO_START=0; bsk screenshot --session <sid> --observation <observation_id> --out shot-1.png --json
```

然后 `read_image shot-1.png` 自己看图，按 Step 5 判断 → 改源码 → 重新加载页面 → 重截。

**重新加载页面**用：

```powershell
$env:BSK_AUTO_START=0; bsk reload --session <sid>
```

**改完是否需要重启宿主**：

| 改的是什么 | 需要重启宿主吗 |
|---|---|
| `client.js` / CSS / 静态资源 / 组件结构 | ❌ 不需要（`bsk reload` 即可；HMR 通常直接替换） |
| `index.js`（Host 半边）、`package.json`、`cordis.patch.yml` | ✅ 需要重启 |

- 全页 `--full-page`；单看某元素 `--ref "@e3"`（不能与 `--full-page` 同用）。
- **`@eN` 从哪来**：`bsk sync --json` 返回的 VOM 里带引用；要完整快照用 `bsk snapshot`。
- PowerShell 里**必须给 `@eN` 加引号**：`bsk click "@e3"`，否则 `@` 会被当成 splatting 吃掉。
- 想量化"有没有变好"：存 baseline 图，改完再截一张比像素差。装 `dsh-vision-toolkit` 的 `vision_pixel_diff` 也可，但**它只能装进真实 profile**（会出现在你自己的 Desktop / Web 里），装之前先过 `install-review`——不要为了预览随手往真实环境装插件。

## Step 5 · 看什么（验收清单）

截图只拿到图，判断要有依据。逐项过，每项写清"改了哪里、期望什么、实际看到什么"。

### 1 结构
该出现的元素是否出现、在不在正确的插槽/区域、有没有被挤掉或重复渲染。

### 2 布局
对齐、间距、栅格列数、溢出与截断。把窗口调窄再截一张，看是否塌陷：

```powershell
$env:BSK_AUTO_START=0; bsk window resize --session <sid> --width 800 --height 600
```

（`bsk open --width/--height` 只对**新建**窗口生效，已开的窗口用 `window resize`。）

### 3 文字
文案完整、没有被裁剪、字号行高与层级合理。

### 4 颜色与 token
两层验证，缺一不可：

```powershell
# 源码层：颜色是主题变量还是硬编码
Select-String -Path "<插件目录>\client.js" -Pattern "var\(--|#[0-9a-fA-F]{3,6}\b"
```

运行层：切到另一套主题再截一张对比。两种做法：

1. 界面里切：设置 → 外观/主题 → 深色/浅色，再 `bsk sync` + 截图；
2. 用 overlay 强制：写一个 `theme-dark.yml` 覆盖 `ui-theme` 的 `preference: dark` 起第二次：

```powershell
$H = [IO.Path]::GetFullPath((Join-Path $env:TEMP 'dsh-ui-preview')); if ($H -notlike "$([IO.Path]::GetFullPath($env:TEMP).TrimEnd('\'))\*") { throw "guard: $H 不在 TEMP 下" }; $env:DSH_HOME = $H
dsh --patch "$env:TEMP\theme-dark.yml" web --no-open --port 0
```

（`theme-dark.yml` 写到 `%TEMP%` 下、用绝对路径引用，**不要**创建在仓库或插件目录里，否则会变成未跟踪文件被误提交。）

判据：明暗两套下都不该出现"某块底色还是白的/黑的"；源码里若是硬编码色值，基本一定在某一套主题下翻车。

### 5 状态
不要等真实数据，**主动造**。每种状态截一张，做完还原。造状态改的是**真实插件源码**，所以开工先记基线（`git -C <插件目录> status --short`），收尾用 `git diff` 逐条核对、再 `git grep -n "PROBE\|probe\|throw new Error"` 扫一遍；没还原就明说，不要默认自己还原了。

| 状态 | 怎么造 |
|---|---|
| 空 | 数据源临时返回 `[]` |
| 加载中 | 数据源临时 `await new Promise(r => setTimeout(r, 10000))` |
| 禁用 | 临时把启用条件写死为 false，或给控件加 `disabled` |
| 错误 | 临时 `throw new Error('probe')` |
| 超长 | 数据源塞入一段 500 字以上字符串 |

判据：五种状态各自有合理呈现（空态有说明、加载态有指示、错误态可读、超长不撑破布局）。

### 6 交互
不是看静态图，是制造交互态再截：

```powershell
$env:BSK_AUTO_START=0
bsk hover "@eN";  bsk sync --json; bsk screenshot --session <sid> --observation <obs> --out hover.png
bsk focus "@eN";  bsk sync --json; bsk screenshot --session <sid> --observation <obs> --out focus.png
bsk click "@eN";  bsk sync --json; bsk screenshot --session <sid> --observation <obs> --out after-click.png
```

判据：有悬停描边/高亮、有聚焦环、点击后状态真的变了（前后两张能看出差别）。

**不合格的典型**：只说"看起来没问题"。能不能指出第 2 项的具体像素关系、第 4 项的具体色值来源，是这次验收是否成立的分界线。

## Step 6 · 终验（真实环境）

干净环境通过后，请用户在**真实的 Desktop 环境**里确认。这一步不可省，也不要用脚本代替：临时宿主只有 base + web-app，界面上下文与用户环境不同；而自动截 Desktop 窗口拿到的往往是黑图（见故障排查第 13 条）。

终验只回答一个问题：**干净环境里得到的结论，在有其它插件共存时是否成立。** 用户确认或贴图后写明结论（可信 / 不可信 / 哪些结论不适用）。

## Rules

- **每条 `dsh` 命令都必须带 guard 单行**（见开头警告框）。guard 抛错就停，不要"先把宿主跑起来再说"。必须用隔离的临时 home，绝不拿用户真实 home 起第二个宿主。
- **不要试图用浏览器打开 Desktop 的实例**：`dsh --profile desktop` 被拒绝，Desktop 的端口返回 401 且 token 不落盘。走 `dsh web`。
- **区分"布局结论"和"状态结论"**：布局类结论在干净环境可信；"当前选中哪一项/哪套配置"这类状态结论不可信，必须看真实环境。
- **不要把环境差异当成 bug**：插件自己的配置/存储在 profile 之间可能不同，看到的外观未必等于真实环境的外观。
- **临时改动必须还原**：为造状态而改的数据源、样式、条件，验证完一律改回，并在结论里注明"临时改动已还原"。
- **token 不外泄**：只在命令里用，不写进回答或报告；**不要把 `dsh web` 的整行 stdout 或 `bsk open --json` 全文贴进对话**，只取 `<port>`、`<token>`、`session_id` 三个值；报告里一律写 `?token=<redacted>`；收尾必须关闭 bsk 打开的窗口。
- 若为了让用户接着用而保留 daemon 或宿主，必须在回答末尾明确说明一句。
- **不要修改第三方 skill 目录**（如 `~/.dsh/skills/browser-skill`）来实现上述偏好。
- **真实 `DSH_HOME`（默认 `~/.dsh`）永不删除、永不覆盖**：那里面有会话、凭据、技能目录和日程库。本 skill 的删除动作只允许作用于 `%TEMP%\dsh-ui-preview`，而且**只允许由 `%TEMP%` 派生**。永远不要写成 `Remove-Item $env:DSH_HOME ...`——那个变量在每个新 shell 里都指着真实 home，这样写会静默删掉整个 `~/.dsh`（`Remove-Item $null` 的抛错保险对它不生效，因为它永远不为空）。隔离没生效时的修法是 `dsh plugin --profile web remove "<包名>"` + 停宿主，**不是删任何目录**。
- 截图里一旦出现凭据、密钥、token，立即停止，不要读进上下文。

## 收尾

按顺序，一步不能省：

```powershell
# 0) 开工时就记下这两件事，收尾要用
#    $DaemonWasRunning = $true   # 开工前 bsk status 显示已经有 daemon（用户在用自己的）
#    $DaemonWasRunning = $false  # 开工前没有，本轮由你起
#    $Baseline = git -C <插件目录> status --short

# 1) 关 bsk 会话（只用本轮 bsk open --json 返回的 sid）
$env:BSK_AUTO_START=0
bsk close --session <sid>

# 2) daemon 归属：只在"明确记下是本轮起的"才停；没记录/记不清就不停（宁可留下，也不误停用户的）
if ($DaemonWasRunning -eq $false) { $env:BSK_AUTO_START=0; bsk daemon stop } else { Write-Host 'daemon 视为用户原有的，保持运行' }

# 3) 停掉 dsh web 后台任务（job 工具 / job_kill），确认端口已释放

# 4) 用带 guard 的 dsh 摘掉 link: 依赖（让 DSH 自己回收 profile）
$H = [IO.Path]::GetFullPath((Join-Path $env:TEMP 'dsh-ui-preview')); if ($H -notlike "$([IO.Path]::GetFullPath($env:TEMP).TrimEnd('\'))\*") { throw "guard: $H 不在 TEMP 下" }; $env:DSH_HOME = $H
dsh plugin --profile web remove '<包名>'

# 5) 删临时目录：路径只由 TEMP 派生，逐字校验，先打印再删
$Target = [IO.Path]::GetFullPath((Join-Path $env:TEMP 'dsh-ui-preview')).TrimEnd('\')
if ((Split-Path -Leaf $Target) -ne 'dsh-ui-preview') { throw "拒绝删除：末级目录不符 → $Target" }
if ($Target -eq [IO.Path]::GetFullPath((Join-Path $env:USERPROFILE '.dsh')).TrimEnd('\')) { throw '拒绝删除：这是真实 DSH home' }
Write-Host "About to delete: $Target"
Remove-Item -LiteralPath $Target -Recurse -Force
```

- **daemon 的归属**：本轮 `bsk daemon start --foreground` 才归你停。若开始时 `bsk status` 已有 daemon（用户自己在用），收尾**不要** `daemon stop`，否则会掐掉用户的其它会话；在回答里说明"daemon 保持运行"。
- **删除为什么按上面那样写**：实测 `Remove-Item -Recurse -Force` **不会**穿过 junction（PowerShell 5.1 与 7.6.10 都验过：删掉临时 home 后，`link:` 指向的真实插件源码完好），所以风险不在"删会顺藤摸瓜"，而在于把删除路径换成 `$env:DSH_HOME`。第 5 步的三条断言就是拦住这种"顺手统一"。
- 两者都是后台任务，用 `job_list` 兜底核对，别只杀当前这个。

自查：`Get-Process bsk` 与预期一致 → 没有遗留的 bsk 浏览器窗口（有残留按句柄 `WM_CLOSE`，做法见故障排查第 11 条；**不要按进程杀**）→ 宿主端口已释放 → 临时 DSH_HOME 已删除 → `git -C <插件目录> diff` 与开工基线一致（造状态时的临时改动已还原）。

## 故障排查

见 [references/failure-modes.md](./references/failure-modes.md)。
