---
name: dsh-surface-check
description: Determine which surface this DSH session runs on — Desktop app, browser Web GUI, or a CLI/headless profile — before advising any UI action. Load this before telling the user to reload, refresh, restart, re-enable a plugin, apply a setting, clear cache, or update DSH. DSH Desktop embeds the same Web GUI, so DSH_WEB_URL does not prove browser Web; F5/Ctrl+R advice is wrong on Desktop. 触发词：重载、刷新、重启、清缓存、插件没生效、设置怎么生效、按 F5、桌面还是网页。
whenToUse: 当用户要重载/刷新/重启/清缓存/开关插件/更新，问「改了没生效」「怎么让插件生效」「我现在是桌面还是网页」，或你要给出任何需要用户操作界面的步骤时。
---

# DSH 当前端判定：Desktop / 浏览器 Web / 无 GUI

给用户任何「你去操作界面」的建议之前，先判定本会话跑在哪个端。判错的典型代价：让 Desktop 用户按 F5，或让浏览器用户去桌面应用的插件页「禁用再启用」。

核对：2026-11-16。依据：本机 Desktop 实测（环境变量）＋打包产物源码（`dsh-desktop-host`、`dsh-shell-env`、`dsh-web-app`）。DSH 为 nightly，信号名可能漂移；信号缺失时按「未知」处理。

## 什么时候必须先判

- 你即将让用户做界面动作：重载 / 刷新 / 重启 / 重进 / 开关插件 / 清缓存 / 更新 / 让设置生效 / 看前端报错。
- 用户问：「我现在是桌面还是网页」「为什么改了没生效」「怎么重载」。
- 只是改代码、跑命令、写文件，不涉及用户界面操作的，不必判。

## 判定（每会话一次，结果在本会话复用）

在 shell 里读一次；`DSH_*` 由宿主按当前会话注入，不是进程启动快照：

```powershell
"profile=$env:DSH_PROFILE dir=$env:DSH_PROFILE_DIR electron=$env:ELECTRON_RUN_AS_NODE url=$env:DSH_WEB_URL"
```

非 Windows 用 `echo "$DSH_PROFILE|$DSH_PROFILE_DIR|$ELECTRON_RUN_AS_NODE"`。

按顺序读：

| 看到什么 | 结论 |
|---|---|
| `DSH_PROFILE=desktop` | Desktop 应用（Electron 壳里内嵌 Web GUI） |
| `DSH_PROFILE=web` | 浏览器 Web（`dsh --profile web` 起的服务） |
| `DSH_PROFILE=headless` | 无 GUI 的 CLI 表面（不是桌面应用，也不是浏览器） |
| `DSH_PROFILE=sdk` / `acp` | 通常是无 GUI 的 SDK / CLI 宿主，但不要只凭名字断言「没有界面」，按「未知」处理更稳 |
| 其它自定义 profile 名 | **未知**：profile 名可以是任意值，也可能是用 `--from-default-profile web` 建的自定义 profile。按「无法确定」处理（见下），不要判成 CLI |
| profile 为空 | 看下一条 |

- `ELECTRON_RUN_AS_NODE=1` 且 profile 缺失 → 可能是 Desktop 宿主拉起的进程（Electron 主进程以 Node 模式拉起宿主，工具 shell 继承该变量；本机 Desktop 实测为 `1`）。这是实现细节，只当旁证，不能单独定论。
- implementation checkout 只能说明**分布**（安装版还是源码版），不能说明「端」：同一套安装里以 web profile 起的会话，checkout 同样落在 `app.asar`。profile 缺失时不要用它反推桌面，直接按下面的「未知」处理。
- 不要为了判定去跑 `Get-CimInstance Win32_Process` 或申请提权：workspace-write 下 CIM 会被拒（本机实测「拒绝访问」），而且不需要它。进程祖先链只在不受限环境里当补充，别靠进程名（macOS/Linux 主进程名不同）。
- profile 在会话内固定：用户切换权限模式（workspace-write ↔ 完全访问）不改变判定。
- 仍判不出来 → 明说「无法确定当前是桌面还是网页」，按两端各给一套步骤，或直接问用户；不要拿 `DSH_WEB_URL` 顶替判定。

## 建议怎么说

只把下面已核实的差异当事实：

| 目标 | Desktop | 浏览器 Web |
|---|---|---|
| 让客户端插件 / 主题改动生效 | 插件页禁用 → 启用；或重启应用 | 先刷新页面；改的是服务端插件时刷新不够，重启启动它的 `dsh` 进程 |
| 让页面 / 界面「重载」 | 不要提 F5 / Ctrl+R / 刷新浏览器；发行版没有 Reload Page 菜单（只有开发模式才有），按「退出应用后重开」说 | F5 / Ctrl+R 可以 |

- 无论哪端：改动是否自动热更新，还取决于有没有前端构建在跑（如 `dev:web`）；「判定为 Desktop」不等于「必须重启」。
- headless / 无 GUI：不要提刷新页面或重开应用，按「重跑 CLI 进程」说。
- 没核实过的平台差异不要编（DevTools 入口、升级方式等）；用两端都成立的中立说法，或直接说「不确定，需要我查一下」。

## 常见误判 → 事实

- 有 `DSH_WEB_URL` 就以为是 Web → 不是。Desktop 也内嵌 Web GUI，两端都有这个变量。
- 浏览器能打开 `127.0.0.1` 就以为是 Web → 不是。那可能是 Desktop 的 GUI，也可能是用户拿外部浏览器打开了同一地址。
- `DSH_SHELL=1` 用来判端 → 无关，它只表示 shell 由 DSH 托管。
- 改了没生效 → 不一定是端判错；先看前端构建 / HMR / 插件是否进程内。
- 外部浏览器打开 Desktop 的 GUI → 会话仍是 Desktop，按 Desktop 给建议。

## 输出纪律

- 判定结果不用每轮播报；只在建议本身涉及端差异时体现。
- 用户问「我现在是桌面还是网页」：一句结论 ＋ 一条依据（profile 值或 checkout 路径）。
- 依据不足：「无法确定」＋ 两端各自的步骤，别猜一个当事实。

## 边界

- 从 Desktop 的 shell 里再启 `dsh --profile web`，`ELECTRON_RUN_AS_NODE` 也会在，但 profile 优先，按 `web` 判。
- 其他部署形态（容器、远程托管、未来新增 profile）未核对；profile 不是 `desktop` / `web` / `headless` 时按「未知」处理，不要硬套任何一端的话术。
- 信号可能随 DSH nightly 漂移；变量缺失时按未知处理，不脑补。
