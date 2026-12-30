# @sogeisetsu/dsh-mermaid

[![DSH compatible | 0.4.x (>=0.4.0-rc.1)](https://img.shields.io/badge/DSH_compatible-0.4.x_%28%3E%3D0.4.0--rc.1%29-4D6BFE?style=flat-square&logo=deepseek&logoColor=white)](https://github.com/deepseek-ai/deepseek-harness)

[English](README.md) | 中文

![概览：渲染后的 Mermaid 图表及其工具栏](docs/overview.zh.png)

在 DSH 对话和右侧栏 Markdown 预览里把 Mermaid 围栏代码块渲染成跟随主题的图表，支持源码切换、可复用的点击放大预览（滚轮缩放、拖动平移、右键复制）以及 SVG / PNG 导出。

同一套预览浮层也会打开右侧栏 Markdown 预览、对话 Markdown 正文和消息附件缩略图里的普通图片。点图片可滚轮缩放与拖动平移，右键可「复制图片 / 放大查看 / 保存图片为 PNG」。图片以不带图表卡片的 plain 呈现直接落在变暗的背景上；复制失败会显示简短状态提示；链接里的图片和从图片开始的拖拽仍交给宿主处理。

整个功能只占**一个包、一个组件行**（`dsh-mermaid`）。可复用的预览浮层（`src/preview-component.js`）及其图表/图片适配器（`src/preview-viewers.js`）都是这一行内部的切片，不是独立的 Cordis 插件。客户端包由 `build.mjs` 按 `src/` 下的有序切片和内置的 Mermaid 11 发行版生成。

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

- DSH `^0.4.0-rc.1`（0.4.x 系列），声明在顶层 `engines.dsh`。DSH 0.4.0-rc.1 会在安装或激活插件时校验这个范围，不在范围内的 Host 会被拒绝。
- 需要 Web Client 界面，以使用对话围栏槽位、右侧栏 Markdown 预览和文档级图片接管。
- 图表使用内置的 Mermaid 11.17.2 发行版在浏览器本地渲染，离线可用。

## 安装

```sh
dsh plugin --profile <profile> add @sogeisetsu/dsh-mermaid@1.1.5
```

也可以按同样方式从 <https://github.com/sogeisetsu/dsh-openchamber-plugins/releases> 安装发布压缩包。需要 DSH `^0.4.0-rc.1`；安装后重启 DSH 一次。简要介绍见 [`docs/DETAIL.md`](docs/DETAIL.md)，可直接粘贴试用的示例见 [`examples/demo.md`](examples/demo.md)。

## 使用

在任意对话或 Markdown 文件里写一个围栏代码块：

````text
```mermaid
flowchart LR
  A[Requirement] --> B{Renders?}
  B -->|yes| C[Diagram]
  B -->|no| D[Source]
```
````

支持的图表类型由内置的 Mermaid 11 决定，包括流程图、时序图、类图、状态图、ER 图、甘特图、饼图、gitGraph、思维导图、时间线等。

- **对话**：带 `mermaid`（或 `mmd`）语言标记的围栏代码块在消息停止流式输出后渲染为图表；流式输出期间仍显示原始代码。用户消息与助手消息都适用。语法错误会在对话中显示带解析信息的错误提示。
- **右侧栏 Markdown 预览**：预览 `.md` 文件时，Mermaid 代码块下方渲染出图表，代码块在图表就绪后收起；无法解析的块保持代码原样，不会插入图表。
- **源码切换**：两个界面都提供「查看源码 / 显示图表」，切换是替换而不是叠加，图表状态保留。
- **放大查看**：点击图表（或工具栏的「放大查看」）或受支持的图片打开浮层，滚轮以鼠标位置为中心缩放，按住拖动平移，按 Esc / 点击背景 / 点关闭按钮退出。图表保留卡片底色；图片使用不带卡片的 plain 呈现，直接显示在变暗的背景上。
- **复制与保存**：未打开的图表上点右键，可「复制图片 / 放大查看 / 保存为 SVG / 保存为 PNG」，未打开的图片上点右键可「复制图片 / 放大查看 / 保存图片为 PNG」；浮层打开后，在放大内容上点右键可执行对应的复制与保存操作。剪贴板 PNG 与导出的 PNG 都按当前主题底色绘制。右键菜单打开时，滚轮移到菜单上仍可继续缩放。
- **图片预览**：右侧栏 Markdown 预览图片、对话 Markdown 正文里的图片以及消息附件缩略图都进入同一套可复用的放大浮层，打开前后都支持滚轮缩放、拖动平移与右键复制/保存。链接里的图片仍交给链接处理；从图片开始的拖拽仍由宿主处理。
- **主题跟随**：浅色/深色切换后图表自动重绘。

## 限制与数据安全

- 图表由内置的 Mermaid 11.17.2 在浏览器本地渲染，插件离线可用，源码不会发送到任何服务。
- 渲染使用 `securityLevel: 'strict'` 与 `htmlLabels: false`，图表里的 HTML 不会被执行。
- 复制通过 `navigator.clipboard.write` 与 `ClipboardItem` 把 PNG 写入系统剪贴板，需要安全上下文与剪贴板权限；不可用或被拒绝时会用状态提示告知失败。会污染画布的跨源图片会改用 CORS fetch 重试，若服务端不允许 CORS 仍会失败。
- 图片的点击与右键在 document 捕获阶段接管，并按 DSH 结构识别：`[data-document-markdown]` 右侧栏预览、MarkdownText 根节点（CSS 模块类名以 `_markdown` 结尾），以及附件画廊（`*_gallery` 容器里带 `data-variant` 的 button）。链接内图片、渲染后的 Mermaid 宿主和插件浮层内的图片会被跳过；图片拖拽后产生的 click 也会被忽略，保证把图片从对话拖出去仍然可用。如果 DSH 以后更改这些生成的类名后缀，需要同步更新接管选择器。
- 客户端模块在页面解析 `<head>` 阶段就会激活，此时 `document.body` 还不存在；插件把需要 DOM 的工作推迟到 `DOMContentLoaded`。
- PNG 导出用 data URL 载入 SVG 再绘制到画布（blob URL 在部分页面会被判为跨源、画布导出被拒）。
- 客户端包把 Mermaid 一并内联（约 3.4 MiB），首次加载只解析一次；Mermaid 本身在第一次渲染图表时才编译执行。

## 工作原理

- 放大浮层是可复用的预览组件（`src/preview-component.js`），图表与图片各自通过 `src/preview-viewers.js` 中的适配器接入；对话图表、预览侧图表和所有预览图片共用同一套打开、关闭、缩放、平移与右键菜单逻辑，新的可预览内容只需提供尺寸、呈现方式与操作项。图表保留卡片底色，图片使用不带卡片的 plain 呈现。整个功能仍然只占 `dsh-mermaid` 一个插件组件行：预览组件与适配器是该组件内部的切片，不是独立的 Cordis 插件行，也不是单独的 npm 包。
- 对话一侧通过 `conversation.chat.markdown.fence` 槽位实现，按围栏语言分发，因此只有标注了 `mermaid` / `mmd` 的代码块会被渲染。
- 右侧栏 Markdown 预览没有围栏槽位，其代码块也不暴露围栏语言，因此采用「就地增补」的方式：以 Mermaid 图表关键字开头、且通过 `mermaid.parse` 校验的代码块才会被识别；图表插在代码块之后，代码块在图表就绪时由 CSS 收起，卸载插件后完全恢复原样。
- 图表不用 Mermaid 自带的 `default` / `dark` 主题，而是用 `base` 主题 + 从页面实时读取的 DSH 主题变量（`--dsw-alias-*`）派生：
  - 强调色取 `--dsw-alias-link`（浅色 `rgb(65,118,230)`、深色 `rgb(122,170,255)`）；
  - 节点填充 = 强调色与 `--dsw-alias-bg-layer-1` 按比例混合（浅色约 13%、深色约 26%），因此两种外观下都是带蓝调的 surface，而不是纯黑；
  - 文字、边框、边线、注释、甘特、饼图与 gitGraph 等元素分别取 `--dsw-alias-label-*`、`--dsw-alias-border-*`、状态色；
  - 主题变量缺失时回退到一组内置的中性配色。

## 开发检查

`client.js` 是生成的包：修改 `src/` 下有序切片后，在本目录运行 `node build.mjs`，从内置的 Mermaid 发行版重新构建。构建器按 `PARTS` 顺序拼接切片，在 `src/` 与 `PARTS` 不一致时拒绝运行，并支持 `--check` 在 `client.js` 过期时以 1 退出：

```sh
node build.mjs          # 写出 client.js
node build.mjs --check  # 校验已提交的 client.js
node scripts/check-preview.mjs  # 运行预览浮层与适配器检查
```

`scripts/check-preview.mjs` 零依赖：它在带伪 DOM 的 VM 里加载 `client.js`，覆盖预览浮层、适配器、右键菜单、剪贴板复制与图片接管。

| 切片 | 职责 |
| --- | --- |
| `00-boot.js` | 常量、字典、哈希/探测/DOM 就绪辅助 |
| `palette.js` | DSH token 配色辅助与 Mermaid 主题变量 |
| `engine.js` | Mermaid API 初始化、外观失效处理、渲染到目标 |
| `export.js` | SVG/PNG 序列化、下载与剪贴板 PNG 辅助 |
| `preview-component.js` | 可复用预览浮层：打开/关闭、滚轮缩放、平移、呈现、右键菜单分发 |
| `preview-viewers.js` | 图表与图片适配器：尺寸、适配/重置、呈现、操作项 |
| `context-menu.js` | 图表与图片共用的右键菜单 |
| `interactions.js` | 共享预览/菜单/提示服务与复制/保存反馈 |
| `fence.js` | 对话围栏 React 组件 |
| `host.js` | 预览图表宿主与围栏/卡片辅助 |
| `preview.js` | 就地 Mermaid 渲染以及文档级图片接管（侧栏预览、对话 Markdown、附件画廊） |
| `styles.js` | 页面级样式，含卡片与 plain 图片呈现 |
| `plugin.js` | `apply()` 装配 |

## 卸载

在 **设置 → 插件** 里移除，或用 `plugin_manager` `remove_bundle` `@sogeisetsu/dsh-mermaid`。

## 许可证

MIT — 见仓库 [LICENSE](../../LICENSE)。
