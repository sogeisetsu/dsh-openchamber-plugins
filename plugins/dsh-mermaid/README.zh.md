# @sogeisetsu/dsh-mermaid

[![DSH compatible | 0.4.x (>=0.4.0-rc.1)](https://img.shields.io/badge/DSH_compatible-0.4.x_%28%3E%3D0.4.0--rc.1%29-4D6BFE?style=flat-square&logo=deepseek&logoColor=white)](https://github.com/deepseek-ai/deepseek-harness)

[English](README.md) | 中文

![概览：渲染后的 Mermaid 图表及其工具栏](docs/overview.zh.png)

在 DSH 对话和右侧边栏 Markdown 预览里把 Mermaid 围栏代码块渲染成跟随主题的图表，支持源码切换、可复用的点击放大预览（滚轮缩放、拖动平移、右键复制）以及 SVG / PNG 导出。

同一套预览浮层也用于打开右侧边栏 Markdown 预览、对话 Markdown 正文、消息附件缩略图和输入框草稿附件里的普通图片。点图片可滚轮缩放、拖动平移；右键可执行「复制图片 / 放大查看 / 保存图片为 PNG」。图片以不带图表卡片边框的普通样式（plain）直接落在变暗的背景上；复制失败时显示简短状态提示；链接里的图片以及从图片上开始的拖拽手势仍交给宿主处理。

整个功能以**一个包、一个插件条目**（`dsh-mermaid`）交付。可复用的预览浮层（`src/preview-component.js`）及其图表/图片适配器（`src/preview-viewers.js`）只是这一条目内部的切片，不是独立的 Cordis 插件。客户端包由 `build.mjs` 按 `src/` 下的有序切片和随包内置的 Mermaid 11 发行版生成。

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

- DSH `^0.4.0-rc.1`（0.4.x 系列），声明在顶层 `engines.dsh`。DSH 0.4.0-rc.1 在安装或激活插件时会校验这个范围，不在此范围内的 Host 会被拒绝。
- 需要 Web Client 界面，以提供对话围栏插槽、右侧边栏 Markdown 预览和文档级图片接管。
- 图表由浏览器里随包内置的 Mermaid 11.17.2 发行版渲染，离线可用。

## 安装

```sh
dsh plugin --profile <profile> add @sogeisetsu/dsh-mermaid@1.1.8
```

也可用同样方式从 <https://github.com/sogeisetsu/dsh-openchamber-plugins/releases> 安装发布压缩包。需要 DSH `^0.4.0-rc.1`；安装后重启 DSH 一次。简要概览见 [`docs/DETAIL.md`](docs/DETAIL.md)，可直接粘贴试用的示例见 [`examples/demo.md`](examples/demo.md)。

## 使用

在任意对话或 Markdown 文件里写围栏代码块：

````text
```mermaid
flowchart LR
  A[Requirement] --> B{Renders?}
  B -->|yes| C[Diagram]
  B -->|no| D[Source]
```
````

支持哪些图表类型完全由随包内置的 Mermaid 11 决定：流程图、时序图、类图、状态图、ER 图、甘特图、饼图、gitGraph、思维导图、时间线等。

- **对话**：标记 `mermaid`（或 `mmd`）的围栏代码块在消息停止流式输出后渲染为图表；流式期间仍显示原始代码。用户消息与助手消息都适用。语法错误会在对话中显示带解析信息的错误提示，工具栏里的「放大查看」在图表渲染成功前保持不可点击。
- **右侧边栏 Markdown 预览**：预览 `.md` 文件时，每个 Mermaid 代码块下方会渲染出图表，代码块在图表就绪后收起。无法解析的块保持代码原样，不会插入图表。
- **源码切换**：两个界面都提供「查看源码 / 显示图表」；切换是替换而不是叠加，图表状态保留。旁边的「放大查看」使用比「查看源码」更浅一档的标签色。
- **放大查看**：点击图表（或工具栏的「放大查看」按钮）或受支持的图片打开浮层：滚轮以指针位置为中心缩放，拖动可平移，按 Esc / 点击背景 / 点关闭按钮退出。图表保留卡片外观；图片使用不带卡片的普通样式，直接落在变暗的背景上。
- **复制与导出**：未进入放大浮层时，右键图表可「复制图片 / 放大查看 / 保存为 SVG / 保存为 PNG」，右键图片可「复制图片 / 放大查看 / 保存图片为 PNG」。浮层打开后，在放大内容上右键也有对应的复制与保存操作。剪贴板 PNG 和导出的 PNG 都按当前主题的背景色绘制。在已打开的内容上滚动滚轮时，即使右键菜单开着也能继续缩放。
- **预览图片**：右侧边栏 Markdown 预览中的图片、对话 Markdown 正文渲染出的图片、消息附件缩略图，以及输入框里粘贴后的草稿附件缩略图，都进入同一套可复用的放大浮层，打开前后都支持滚轮缩放、拖动平移和右键复制/保存。链接里的图片仍由链接自身处理；从图片开始的拖拽手势仍由宿主处理。
- **主题跟随**：浅色/深色切换会重绘图表。

## 限制与数据安全

- 图表在浏览器本地用随包内置的 Mermaid 11.17.2 渲染，插件离线可用，图表源码绝不会发送到任何地方。
- 渲染使用 `securityLevel: 'strict'` 与 `htmlLabels: false`，图表里的 HTML 不会被执行。
- 复制通过 `navigator.clipboard.write` 与 `ClipboardItem` 把 PNG 写入系统剪贴板，因此需要安全上下文和剪贴板权限；任一条件不满足或写入被拒时，会用状态提示报告失败。会污染画布的跨源图片会改用 CORS fetch 重试；若服务端不允许 CORS，仍会失败。
- 图片的点击与右键在 document 捕获阶段接管，并依据 DSH 结构识别：`[data-document-markdown]` 右侧边栏预览、MarkdownText 根节点（CSS 模块类名以 `_markdown` 结尾）、附件画廊（`*_gallery` 容器里的 `button[data-variant]`），以及输入框草稿缩略图（`_imageItem` 或带 `role="group"` 的 `_rail` 内带 `_thumbnail` 的按钮，排除上传失败与被拒的缩略图）。链接里的图片、已渲染 Mermaid 的宿主元素和插件浮层自身会被跳过；图片拖拽之后产生的点击也会被忽略，以便仍能把图片从对话里拖出去。若 DSH 改动了这些自动生成的类名后缀，需要同步更新接管选择器。
- 客户端模块在页面解析 `<head>` 时激活，此时 `document.body` 尚不存在；涉及 DOM 的工作推迟到 `DOMContentLoaded`。
- PNG 导出通过 data URL 载入 SVG 再画到画布上（blob URL 在部分页面会被当作跨源，导致画布导出被拒）。
- 客户端包把 Mermaid 一并内联（约 3.4 MiB），首次加载时只解析一次；Mermaid 本身要到第一张图表渲染时才编译执行。

## 工作原理

- 放大预览是一套可复用组件（`src/preview-component.js`），配图表和图片两类查看器适配器（`src/preview-viewers.js`）。对话与预览里的图表、以及所有预览图片共用同一套打开、关闭、缩放、平移和右键菜单代码；新的可预览内容只需提供尺寸、呈现方式和操作项即可。图表保留卡片外观，图片则不带卡片外观。整个功能仍然只占 `dsh-mermaid` 一个插件条目：预览组件和查看器都是这一条目内部的切片，不是独立的 Cordis 插件条目，也不是单独的 npm 包。
- 对话侧挂钩 `conversation.chat.markdown.fence` 插槽，按围栏语言分发，因此只渲染标记了 `mermaid` / `mmd` 的代码块。
- 右侧边栏 Markdown 预览没有围栏插槽，代码块也不暴露围栏语言，因此采用就地增补：只有以 Mermaid 图表关键字开头、且通过 `mermaid.parse` 校验的代码块才会被识别；图表插在代码块之后，代码块在图表就绪后由 CSS 收起，卸载插件时全部恢复原样。
- 图表不用 Mermaid 自带的 `default` / `dark` 主题，而是用基于 DSH 实时主题变量（`--dsw-alias-*`）派生的 `base` 主题：
  - 强调色取自 `--dsw-alias-link`（浅色 `rgb(65,118,230)`，深色 `rgb(122,170,255)`）。
  - 节点填充把强调色与 `--dsw-alias-bg-layer-1` 混合（浅色约 13%，深色约 26%），因此两种外观下都是带蓝调的表面色，而不是纯黑。
  - 文字、边框、连线、注释、甘特图、饼图扇区和 gitGraph 元素分别取 `--dsw-alias-label-*`、`--dsw-alias-border-*` 和状态色。
  - 主题变量缺失时回退到一组内置中性配色。

## 开发检查

`client.js` 是生成产物：修改 `src/` 下的有序切片后，在本目录运行 `node build.mjs`，从随包内置的 Mermaid 发行版重新构建。构建器按 `PARTS` 顺序拼接切片，若 `src/` 与 `PARTS` 不一致则拒绝运行；`--check` 在 `client.js` 过期时以 1 退出：

```sh
node build.mjs          # write client.js
node build.mjs --check  # verify committed client.js
node scripts/check-preview.mjs  # exercise the preview surface and viewers
```

`scripts/check-preview.mjs` 零依赖：它在带伪 DOM 的 VM 中加载 `client.js`，覆盖预览浮层、查看器、右键菜单、剪贴板复制和图片接管。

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
| `preview.js` | 就地 Mermaid 渲染以及文档级图片接管（右侧边栏预览、对话 Markdown、附件画廊、输入框草稿缩略图） |
| `styles.js` | 页面级样式，含卡片与普通图片呈现 |
| `plugin.js` | `apply()` 装配 |

## 卸载

在 **设置 → 插件** 中移除，或用 `plugin_manager` `remove_bundle` `@sogeisetsu/dsh-mermaid`。

## 许可证

MIT — 见仓库 [LICENSE](../../LICENSE)。
