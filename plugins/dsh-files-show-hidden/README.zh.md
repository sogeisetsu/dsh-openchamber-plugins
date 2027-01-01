# dsh-files-show-hidden

[![DSH compatible | 0.4.x (>=0.4.0-rc.1)](https://img.shields.io/badge/DSH_compatible-0.4.x_%28%3E%3D0.4.0--rc.1%29-4D6BFE?style=flat-square&logo=deepseek&logoColor=white)](https://github.com/deepseek-ai/deepseek-harness)

[English](README.md) | 中文

![概览：隐藏文件在文件树中的关闭与开启状态](docs/overview.zh.png)

在右侧边栏（right sidebar）文件页头部增加「隐藏文件」眼睛开关，显示或隐藏点文件和点目录；并在文件页头部以及预览旁的文件树中增加「折叠所有文件夹」按钮。两者都直接驱动自带文件浏览器自己的控件，不另存一份偏好；若某个 DSH 构建没有暴露对应的 DOM 钩子（hook），眼睛开关会走不支持分支。

## 目录

- [环境要求与兼容性](#环境要求与兼容性)
- [安装](#安装)
- [使用](#使用)
- [限制与数据安全](#限制与数据安全)
- [工作原理](#工作原理)
- [开发检查](#开发检查)
- [卸载](#卸载)
- [许可证](#许可证)

## 环境要求与兼容性

- DSH `^0.4.0-rc.1`，并启用自带文件浏览器（`@deepseek-ai/dsh-client-ui-sidebar-files`）。
- 已在 DSH `0.2.2-rc.5` 上实测：眼睛开关能显示和隐藏点文件与点目录，搜索栏保持收起。该版本也核对了它驱动的三个 DOM 钩子（`data-files-page`、`data-files-search-toggle`、`data-files-show-hidden`）；眼睛控件用 `aria-pressed` 表示状态，搜索切换按钮用 `aria-expanded`。此后在 `0.3.0-rc.1` 线上经用户实测确认可用（2026-12-14）；若某构建改了这些钩子名称，按钮会走不支持分支，消息不受影响。
- 「折叠所有文件夹」按钮依据 DSH `0.3.0-rc.4` 自带文件浏览器实现，使用 `data-files-navigator`、`data-files-entry`、`data-files-search` 以及目录行按钮的 `aria-expanded` 状态。2026-12-20 在 DSH `0.3.0-rc.4` 上经用户实测确认：按钮出现在文件预览旁的文件树中，可折叠所有文件夹。
- 本插件只有 Client 端；Host 端 `apply()` 为空。它在会话作用域的 `sidebar.right.tab.files.actions` 插槽注册两个条目（眼睛顺序 `-10`，「折叠所有文件夹」顺序 `-5`），并在根 `shell.overlay` 插槽注册一个条目，通过传送门（portal）把「折叠所有文件夹」按钮渲染到预览导航器中。

## 安装

```sh
dsh plugin --profile <profile> add dsh-files-show-hidden@0.2.3
```

也可以从 <https://github.com/sogeisetsu/dsh-openchamber-plugins/releases> 下载发布包，把下载的 `.tgz` 路径传给同一条命令。安装后重启 DSH 一次。

## 使用

1. 打开一个会话，进入你想浏览的工作区。
2. 在右侧边栏打开文件页（`workspace.files`）。
3. 按搜索切换按钮旁边的眼睛按钮。它会替你点击文件浏览器自带的眼睛，并把搜索栏恢复到按下前的状态：原本收起就仍然收起，原本展开就仍然展开。
4. 该选择按工作区根目录保存，重载后依然生效——因为它本来就是文件浏览器保存的偏好。
5. 按「折叠所有文件夹」收起所有已展开的目录。在文件页它位于头部眼睛开关之后；在文件预览旁它位于文件树搜索栏内、隐藏文件眼睛之后。它先点击按文档顺序排在最后的已展开行。没有展开项时不做任何事，与 OpenChamber 一致。

显示隐藏项时，眼睛按钮显示眼睛图标（英文 "Show hidden files" / "Hide hidden files"，中文「显示隐藏文件」/「不再显示隐藏文件」），反映 `aria-pressed` 状态，并跟随用浏览器自带眼睛所做的改动。「折叠所有文件夹」按钮用一对向内的箭头，与眼睛图标及本仓库其他插件组件图标一样，采用 16px、1.5px 描边的 `currentColor` 线性风格。

## 限制与数据安全

插件从不写入隐藏文件偏好；文件浏览器始终是唯一所有者，卸载时也无需清理插件自己的偏好。

- 眼睛开关只扩展文件页头部。文件预览旁的搜索栏始终显示，那里本来就能触达浏览器自带的眼睛。
- 折叠操作会收起所有已展开的文件夹，与 OpenChamber 一致；没有「展开全部」动作。没有展开项时是空操作。
- 当搜索查询显示结果树时，折叠关闭的是该可见结果树里的文件夹；底层文件树的展开状态是独立的，清空查询前不会改变。
- 如果读者手动折叠了某个文件夹，而浏览器保存的状态里仍保留它已展开的后代，那么该文件夹关闭时 DOM 中触不到这些后代；重新打开它会恢复展开，再按一次「折叠所有文件夹」即可清掉。
- 与 `data-files-search-toggle`、`data-files-show-hidden`、`data-files-search`、`data-files-navigator`、`data-files-entry`、`aria-expanded` 以及存储键 `dsh.sidebar-files.workspace-search.v1` 的耦合是特意设计的，但不是公开 API：DSH 升级若重命名它们，眼睛开关会走不支持分支，折叠按钮则失效。
- 预览导航器中的按钮需要 `react-dom` 的 `createPortal`。缺少它时只出现文件页头部按钮，并记录一条警告。
- 如果另一个浏览器窗口修改了同一偏好，按钮的按下状态可能滞后；这与文件浏览器自身的多窗口限制一致。
- 浏览器只在搜索栏打开时挂载眼睛控件。搜索栏起初收起时，按钮会在同一任务内打开它完成点击、再恢复原状，并用 `flushSync` 强制 React 提交，因此不会有任何一帧露出展开的搜索栏。如果某构建没有暴露 `flushSync`，回退路径可能短暂闪一下。

## 工作原理

文件浏览器本来就能显示隐藏项：用头部的放大镜展开搜索栏，点里面的眼睛（"Show hidden entries"）。该选择按工作区根目录保存，同时驱动工作区搜索。文件页启动时搜索栏是收起的，所以这个控件很容易被错过。本插件把开关放到读者会找的页头部，并让文件浏览器继续独占这份偏好：按钮只是替你驱动浏览器自己的放大镜和眼睛，而不是重写文件树或再存一份设置。

OpenChamber 的文件树只有一个文件夹级工具栏动作：`collapse-all`，使用 `collapse-vertical` 图标和 "Collapse all folders" 标签。它会清空根目录的展开路径列表，关闭所有打开的文件夹；没有单独的「展开全部」动作。本插件移植这唯一动作，关闭工作区根目录以下的所有文件夹（DSH 保持根层级展开，且不给根生成行），而不是凭空造出一个展开模式。

- 它先找到拥有该按钮的页面（`[data-files-page]`），这样两个停靠面板不会互相驱动。
- 它只为触达 `[data-files-show-hidden]` 而通过 `[data-files-search-toggle]` 展开搜索栏，点击眼睛；如果搜索栏是自己打开的，再把它收起。
- 按下状态从该控件读取；首次渲染时还从浏览器存储中已记录的偏好（`dsh.sidebar-files.workspace-search.v1`）读取。它**从不写入**这个值；设置及其持久化始终归文件浏览器所有。
- 如果 DSH 构建没有暴露这些控件，按钮显示本地化的「不支持」提示，记录一条警告，页面保持原样。
- 折叠全部作用在按下按钮所属的作用域：文件页（`[data-files-page]`）或预览导航器（`[data-files-navigator]`）。它收集 `[data-files-entry="directory"] > div > button[aria-expanded="true"]`，按文档顺序点击最后一个已展开的行，等 React 提交后再重复，直到没有剩余行。行按先序渲染，因此最后一行不可能是其他已展开行的祖先；先点它能在后续行的祖先行卸载前清掉这些行的已展开记录（否则重新打开祖先时，DSH 会像手动折叠祖先那样把这些后代恢复为展开）。
- 在预览旁，`shell.overlay` 组件监视文档中 `[data-files-page]` 之外的 `[data-files-navigator]`，在该导航器的搜索栏内 `[data-files-show-hidden]` 之后插入一个 flex 宿主元素，再通过传送门把按钮渲染进去。卸载时移除宿主和观察器。文件页在这里被跳过，因为页头部动作已经覆盖它，因此每个树视图只显示一个按钮。

## 开发检查

零依赖，在仓库根目录运行：

```sh
node --check plugins/dsh-files-show-hidden/client.js
node --check plugins/dsh-files-show-hidden/index.js
```

## 卸载

在 **设置 → 插件** 中禁用或移除本包。条目消失，文件页恢复未修改状态；插件不写入任何偏好，无需清理。

## 许可证

MIT — 见仓库 [LICENSE](../../LICENSE)。
