# 失败模式速查

按出现顺序排列，先看症状。

## 0. 起宿主前：必须隔离 `DSH_HOME`

**这是安全红线，不是优化项。** 第二个宿主如果与 Desktop 共用 `DSH_HOME`：

- 共用会话库与凭据（可读写真实数据）；
- `web` 组合里挂着 `schedule`（`dsh-web-app/cordis.patch.yml`），任务库在 `<DSH_HOME>/storages/schedule.json`，两个调度器盯同一个库 → **可能重复投递用户的定时任务**。

正确做法：每轮起一个临时 home，用完**只删 `%TEMP%\dsh-ui-preview` 这个目录**。`$env:DSH_HOME` 的默认值 `~/.dsh` 在任何情况下都不删、不改——它不是"临时 home"，它是用户的真实 home。

```powershell
$H = [IO.Path]::GetFullPath((Join-Path $env:TEMP 'dsh-ui-preview')); if ($H -notlike "$([IO.Path]::GetFullPath($env:TEMP).TrimEnd('\'))\*") { throw "guard: $H 不在 TEMP 下" }; $env:DSH_HOME = $H
dsh plugin --profile web add "link:<插件绝对路径>"
```

（`$env:DSH_HOME` 必须和 `dsh` 写在**同一条命令**里——理由见第 15 条。）

副作用（预期，不是 bug）：临时 home 没有凭据，所以涉及真实模型调用的交互不可用；纯视觉验证不受影响。

## 1. `error: profile "desktop" is managed exclusively by the Electron application`

你在启动 desktop profile。它被 Electron 独占，CLI 在解析参数时就拒绝。

**修**：用 `dsh web`（= `--profile web`）。不要试图绕过，也不要打 Desktop 端口的主意。

## 2. `401 Unauthorized` / `dsh web authentication required; reopen the URL printed by dsh web.`

打开了不带 token 的裸 URL。宿主每次启动都会生成新的随机 launch token，只打印一次、不落盘。

**修**：用宿主 stdout 那行带 `?token=` 的完整 URL；换到 cookie 后裸 URL 才可用。token 只在**该进程**生命周期内有效，宿主重启后必须重新取。

## 3. `ensure daemon is running: ... Job Object ... breakaway ... (os error 5)`

DSH 的 shell 跑在不让子进程脱离的 Job Object 里，bsk 无法自动拉起独立 daemon。

**修**：

```powershell
# 后台任务里常驻
$env:BSK_AUTO_START=0; bsk daemon start --foreground
```

之后所有 bsk 命令都前置 `$env:BSK_AUTO_START=0`，避免它再去尝试自动拉起。

## 4. `error: missing target: pass <ref-or-selector>, --ref @eN, or --selector <css>`

`@e1` 被 PowerShell 当成 splatting 吃掉了，bsk 收到的是空参数。

**修**：给所有 `@eN` 加引号 —— `bsk click "@e1"`、`bsk fill "@e1" --value "x"`。

## 5. `permission_denied: This action requires an unused strict observation from cooperate sync`

截图属于视觉操作，必须绑定一次**未被使用过的**同步结果。

**修**：

```powershell
bsk sync --json                                   # 取顶层 observation_id（不是 observation.observation_id）
bsk screenshot --session <sid> --observation <observation_id> --out shot.png
```

每次截图前重新 sync；同一个 observation 只能用一次。

## 6. 插件在界面里根本没出现

按顺序查：

0. **契约满足吗**（最常见）：`package.json` 必须有 `dsh.bundle.patch`（否则只是普通依赖、不参与启动）、`exports["./client"]`（否则浏览器半边找不到入口）、`dsh.client.platform === "web"`（否则客户端不加载）。
1. `$env:DSH_HOME/profiles/web/package.json` 的 `dependencies` 里有这个包吗 → 没有就重新 `dsh plugin --profile web add`。
2. 同一文件的 `dsh.profile.bundles` 里有这个包吗 → 只有 `dependencies` 不会生效，两个都要有。
3. 宿主是**加插件之后**启动的吗 → 客户端 bundle 在宿主启动时装载。

## 7. 改了 `client.js`，界面还是旧的

**已实测：不需要重启宿主。** 宿主的客户端 bundle 修订号按文件 `mtime`、`ctime`、`size` 计算（`dsh-client-modules` 的 `artifactRevision`），每次页面加载都会重算；改了文件后重新加载页面，URL 里的 `?rev=` 就变了（实测 `eb9f18756ffa` → `b54422dbbcc7`），浏览器按新 URL 取新字节。响应虽然是 `immutable` 长缓存，但换了 URL 就不会串味。

**这条只对客户端资源成立**（`client.js`、CSS、静态资源）。改 `index.js`（Host 半边）、`package.json`、`cordis.patch.yml` 都必须重启宿主。

定位顺序：

1. **重新加载页面**（不必重启宿主）。
2. 还是旧的就查代码到底执行了没有：`bsk network` 看 `@local/<包的 scope>/<包名>/client.js` 是否 200；`bsk console` 看有没有报错。
3. 什么都没有 → 大概率是**插槽没挂载**，不是缓存：slot 名写错，或该 slot 在当前视图下根本不渲染。

真实教训（两次）：第一次探针用 `conversation.composer.dock`，`client.js` 确实 200 加载了，但页面上一个像素都没有——官方代码里这个 dock 要求 `variant==='composer' && input!==undefined && sessionId!==undefined`，落地页不满足。第二次改成不依赖插槽、直接往 `body` 插固定角标，立刻就看见了，并且**不重启宿主**改个标记就从 `PROBE-V1` 变成 `PROBE-V2`。

**"加载成功"和"渲染出来"是两件事**：先用 skill 自带的 `templates/ui-probe/` 探针确认管道（角标 = 执行了，侧栏入口 + 面板 = 插槽通了），剩下看不见的一律按插槽问题查。

## 8. 端口被占用 / 不想抢用户浏览器

这一条最容易被单独复制，所以**不要**写成裸的 `dsh web`；只认下面这一种写法：

```powershell
$H = [IO.Path]::GetFullPath((Join-Path $env:TEMP 'dsh-ui-preview')); if ($H -notlike "$([IO.Path]::GetFullPath($env:TEMP).TrimEnd('\'))\*") { throw "guard: $H 不在 TEMP 下" }; $env:DSH_HOME = $H
dsh web --no-open --port 0
```

## 9. 在新宿主里看不到任何历史会话

**这是预期的。** 隔离的临时 `DSH_HOME` 是空的，所以侧栏没有用户的会话——这正是我们要的（不碰真实数据）。纯视觉验证不需要历史会话。

如果反而看到了用户的历史会话，说明 `DSH_HOME` 没生效，回去看第 0 条。

## 10. 外观和 Desktop 不一样（最常见，也最容易误判）

插件确实加载了，但：

- `web` profile 只有 base + web-app，其它第三方插件都不在，界面上下文不同；
- 插件自己的配置/存储是 per-profile 的，所以同一个插件在两个 profile 里可能呈现不同偏好。

**不要**据此判断"插件坏了"。要判断真实观感，回到真实环境让用户看一眼或截图。

**怎么校准**（已用过一次，结论稳定）：挑一个你熟悉的面板，在干净环境与真实环境各截一张，按 Step 5 的六项逐项对比——结构、布局、文字、颜色、状态、交互。

经验结论：

- **布局类结论可信**：结构、顺序、间距、缩略图、文案，两边一致。
- **状态类结论不可信**：当前选中哪一项、哪套配置、哪些条目被固定，都是 per-profile 的，干净环境里必然不同。
- 真实环境里多出来或少掉的条目，先确认是不是视口高度裁剪造成的，不要急着当差异。

## 11. 收尾时还有一扇 bsk 打开的浏览器窗口

先用会话关，关不掉再按句柄关：

1. `bsk close --session <sid>`（实测多数情况会连窗口一起关掉）；
2. 若残留，按窗口句柄 `PostMessage(hwnd, WM_CLOSE, 0, 0)`，**不要按进程杀** —— 用户的浏览器进程里可能还有他自己开的窗口；
3. 找句柄时优先用 `bsk open --json` 时记下的信息定位，不要只靠"尺寸接近 viewport"猜。

## 12. 热更新之后，已打开的面板消失了

`dsh-client-hmr` 就地替换模块时会重新挂载插槽，**已打开的面板会被卸载**（实测：改 `MARKER` 后角标立刻变 V2，但面板不见了）。这不是没更新——重新点一次入口，面板里就是新版内容。

判断"是关闭还是没更新"：看角标（不依赖插槽）有没有变；角标变了、面板没了 → 只是被卸载。

## 13. 别指望自动截 Desktop 窗口

试过 `PrintWindow(PW_RENDERFULLCONTENT)` 和 `CopyFromScreen` 抓 Desktop 主窗口：窗口最小化时拿到 160×28；恢复后抓 1440×753，但非黑像素只有 2%–7%，等于黑图。

原因通常是窗口不在当前虚拟桌面、或系统拒绝前台切换，桌面应用的合成表面也未必能被 `PrintWindow` 取到。**结论：Step 6 的 Desktop 终验保持人工**——让用户看一眼即可，不要在这上面绕。

## 14. `bsk open --incognito` 打开后直接 401

实测：同一个 token URL，普通窗口 `GET /` 返回 200 并完成 token 换 cookie；加 `--incognito` 后首个请求是不带查询串的 `GET /`，返回 401，页面停在 `dsh web authentication required`。

**修**：不要加 `--incognito`。用普通窗口打开，收尾时 `bsk close` 关掉该会话即可。不要把 token 写进回答或报告。

## 15. 隔离"看起来设了"，其实落在真实 home

**这是最容易踩且后果最重的坑。** DSH 的 shell 每次工具调用都是**新进程**，`$env:DSH_HOME` 设过不会保留到下一条命令；更关键的是，新进程里它**不是空值**，而是被预置成真实 home `<用户目录>\.dsh`。所以：

- Step 1 里设了 `DSH_HOME`，Step 2 再敲 `dsh web` 时它已经**变回真实 home** → 第二个宿主落在**用户真实 home**；
- 症状一：新宿主里能看到用户的历史会话（见第 9 条）；
- 症状二：收尾 `Remove-Item` 的临时目录根本不存在（空操作），而真实 home 被写入了 link。

**修**：每一条 `dsh` 命令都自己带前缀。

```powershell
$H = [IO.Path]::GetFullPath((Join-Path $env:TEMP 'dsh-ui-preview')); if ($H -notlike "$([IO.Path]::GetFullPath($env:TEMP).TrimEnd('\'))\*") { throw "guard: $H 不在 TEMP 下" }; $env:DSH_HOME = $H
dsh plugin --profile web add "link:<插件路径>"
if (-not (Test-Path -LiteralPath "$H\profiles\web\package.json")) { throw 'add 没落到临时 home' }
$env:DSH_HOME = $H; dsh web --no-open --port 0
```

**自查**：起宿主后看侧栏——**空的就是对的**；能看到用户的会话，说明隔离没生效。

## 收尾自查清单

- [ ] **临时目录已删除，且删除路径只由 `%TEMP%` 派生**：`%TEMP%\dsh-ui-preview`，删前打印解析结果并断言末级目录名。**永远不要**写成 `Remove-Item $env:DSH_HOME ...`——那个变量在每个新 shell 里都指着真实 home，且永远不为空，所以 `Remove-Item $null` 那层抛错保险对它不生效。隔离没生效时的正确修法是 `dsh plugin --profile web remove "<包名>"` + 停宿主，**不是删任何目录**
- [ ] `bsk close --session <sid>` 已执行（会话来自 `bsk open --json`）
- [ ] 没有残留的 bsk 浏览器窗口（或已按句柄关闭）
- [ ] **daemon 归属正确**：本轮自己起的已 `bsk daemon stop`；用户原本就在用的保持运行（`bsk status` 确认，不要为了"清干净"掐掉别人的会话）
- [ ] `dsh web` 后台任务已停止，端口已释放
- [ ] **用 `job_list` 核对所有后台任务**：跑过几轮就有几个宿主任务，只杀当前这个是最常见的漏项
- [ ] 为造状态做的临时改动（数据源、样式、条件）已还原：`git -C <插件目录> diff` 与开工基线一致

## 16. 收尾删除的安全边界（实测，别推翻）

上面第 15 条讲的是"隔离没生效"，这一条讲"隔离生效了、删除时该怕什么、不该怕什么"。以下都在这台机器上实测过：

| 事实 | 实测结论 | 意义 |
|---|---|---|
| `DSH_HOME` 的默认来源 | User / Machine 作用域为空，但**每个 shell 进程里都被 DSH 注入成 `<用户目录>\.dsh`** | "漏前缀"是默认行为，不是偶发；也意味着 `Remove-Item $env:DSH_HOME` 会直接命中真实 home |
| `Remove-Item -LiteralPath <树> -Recurse -Force` 里含 junction（指向树外） | **不穿透**：junction 与树一起消失，**目标目录与文件完好**（PowerShell 7.6.10 与 5.1 均已验证） | 删临时 home **不会**删掉 `link:` 指向的真实插件源码；不需要"先断 junction"这类额外仪式 |
| `cmd /c rmdir <junction>` | 只断链，目标完好 | 仅在需要手工清理残留链接时用 |
| `Remove-Item $null` / `Join-Path $null ...` | 抛参数绑定错误 | 这是**唯一**在变量为空时才存在的保险；对本节的场景无效 |

因此这条技能的风险排序是：**污染（漏 guard，会碰真实 home）> 误删（把删除路径换成 `$env:DSH_HOME`，会删掉整个 `~/.dsh`）> 删到插件源码（已排除）**。前两条都靠 guard 和"删除路径只由 TEMP 派生"这两道纪律拦住，别再往"断 junction"上花功夫。
