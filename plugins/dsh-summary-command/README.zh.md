# dsh-summary-command

[![DSH compatible | 0.4.x (>=0.4.0-rc.1)](https://img.shields.io/badge/DSH_compatible-0.4.x_%28%3E%3D0.4.0--rc.1%29-4D6BFE?style=flat-square&logo=deepseek&logoColor=white)](https://github.com/deepseek-ai/deepseek-harness)

[English](README.md) | 中文

![概览：斜杠菜单里的 /summary 行](docs/overview.zh.png)

在输入框的 `/` 菜单里加一行 `/summary`。`/summary <topic>` 会提交一条模型可见的用户消息，请当前会话生成一份紧凑、不打断历史的总结，适合把工作交接给新会话（移植自 OpenChamber 的 `session.summary` magic prompt）。

这一行带本地化文案（`总结` / `Summary`）、自己的图标和说明，读起来与第一方斜杠命令一致。用户的草稿不受影响，请求走会话自己的 prompt 通道。附件与行内文件引用会在两条路径上（输入的整行与选中的 claim）被本地化消息拒绝，而不是被静默丢弃或混进主题文本。引用按形状识别：带引号的 `@"…"` token、含点或反斜杠、以 `/` 开头或以 `/` 结尾的 `@` token，以及 `dsh-resource://…` token。目录提及（`@dir/`）与绝对 POSIX 路径因此也会被拒绝。claim API 只交出文本，所以启发式判断保持保守：普通提及（`@types/node`、`@张三`）以及无扩展名的 POSIX 文件（`@LICENSE`、`@src/Makefile`）会作为主题文本通过。这个缺口是刻意保留的——拒绝所有 `@token` 会误伤正常主题。

## 目录

- [环境要求与兼容性](#环境要求与兼容性)
- [安装](#安装)
- [使用](#使用)
- [限制与数据安全](#限制与数据安全)
- [工作原理](#工作原理)
- [卸载](#卸载)
- [许可证](#许可证)

## 环境要求与兼容性

- DSH `^0.4.0-rc.1`，需要能加载 Client 模块的 Web/Desktop 会话。
- 行图标是 `client.js` 里的本地内联 SVG 组件（`list-pen-outline` 产品字形），因此本插件不导入任何 `@deepseek-ai/dsh-*` Client 模块。
- `/summary` 只存在于 Web/Desktop 会话。CLI 等其他非 Web 界面没有 Client 模块，无法运行。

## 安装

```sh
dsh plugin --profile <profile> add dsh-summary-command@2.1.11
```

也可以从 <https://github.com/sogeisetsu/dsh-openchamber-plugins/releases> 下载发布压缩包，把下载的 `.tgz` 路径传给同一条命令。安装后重启 DSH 一次。

## 使用

- 在输入框的 `/` 菜单里输入 `/summary`（后面可选跟主题），选中本地化的 **总结** 行（英文：**Summary**）。这一行有自己的图标和说明（`总结本会话，便于交接` / `Summarize this conversation for hand-off`）以及 `[主题]` / `[topic]` 提示，读起来与第一方斜杠命令一致。
- 该行只在行首匹配（`position === "leading"`）；句子中间的 `/` 视为文件路径而非命令。它可以响应 `summary` 和本地化标签。
- 提交时用户的草稿不受影响，会通过会话自己的 prompt 通道发送一条模型可见的用户消息，把可见请求与隐藏的总结指令配对（OpenChamber 的 `session.summary.instructions` magic prompt，保留 `{{topic_block}}` 占位符）。指令要求输出简洁的 Markdown 总结，涵盖已完成工作、当前进展、修改过的文件、待决问题与下一步、需要延续的用户要求与偏好、以及关键技术决策；不得压缩或改动会话历史，不加开场白，并用用户使用最多的语言作答。
- 附件与行内文件引用会在两条路径上被本地化消息拒绝：输入整行路径（`matchEnter` + `envelope.attachments`）与选中 claim 路径（`claim.submit` + `attachments: true`），而不是被静默丢弃或混进主题文本。
- 在 **设置 → 插件** 中禁用或移除本包，`/summary` 行会随之离开菜单。

## 限制与数据安全

- 请求是一条提交到当前会话的普通模型可见用户消息；不会调用其它端点，也不会修改用户的草稿。
- 引用检测是形状启发式，不是文件解析。带引号的 `@"…"` token、含点或反斜杠、以 `/` 开头或以 `/` 结尾的 `@` token，以及 `dsh-resource://…` token 会被识别为引用；目录提及（`@dir/`）与绝对 POSIX 路径会被拒绝。
- claim API 只交出文本，所以启发式判断保持保守：普通提及（`@types/node`、`@张三`）以及无扩展名的 POSIX 文件（`@LICENSE`、`@src/Makefile`）会作为主题文本通过。拒绝所有 `@token` 会破坏正常主题。
- 本包依赖的一切都是宿主契约，且都会软失败（见[耦合与失败模式](#耦合与失败模式)）。

## 工作原理

### 为什么放在 Client 侧

Host 的 `CommandDefinition` 只携带 `name`、`description` 和 `input`；`/` 菜单仅为六个第一方命令提供本地化标签、本地化说明与图标（按 `definitionId` 索引的硬编码表）。第三方行只有注册为 Client 触发源或 `commandUi` 贡献项，才能拥有这套呈现。`commandUi` 贡献形式只接受无参调用，所以 `/summary <topic>` 需要触发源形式。这两种形式都与同名 Host 命令不兼容，这也是本插件不再注册 Host 命令的原因。

后果：`/summary` 只存在于 Web/Desktop 会话；没有 Client 模块的 CLI 等非 Web 界面无法运行。

触发源（`order: 1`、`showGroupTitle: false`）在内置命令组之后插入一行，让这一行留在菜单的命令区块，而不是技能区块。菜单文案写在 `client.js`（`DICTS`）里，经 Client locale 服务获取，随应用语言即时切换；字典的释放由 `ctx.effect` 托管，禁用本包时会被移除。

### 耦合与失败模式

本包依赖的一切都是宿主契约，且都会软失败。按仓库规则在这里记录耦合。

| 依赖 | 失败模式 | 缓解方式 |
| --- | --- | --- |
| `inputTriggers.registerSource`（Client 服务） | 较旧或非 Web 构建里没有该服务 | `apply` 在注册前返回（`client.js` 的 `typeof ... !== "function"` 守卫）；不出现行，不报错 |
| `sessions.binding(sessionId)` 与 `session.prompt(...)` | 会话已消失、绑定不可用或 prompt 被拒绝 | 返回本地化的 `{ kind: "error", text }` 结果，由输入框显示为提示；草稿保留 |
| Client locale 服务 | 注册或绑定失败 | 退回英文备用的字典；字典释放由 `ctx.effect` 托管，禁用本包时移除 |
| claim 的 `attachments` 标志 | 宿主不再遵守它 | 附件会以 `[]` 传给 `submit`；守卫只是不会触发，该行仍会发送总结 |

成功路径上，`sendSummary` 会先调用 `session.beginSubmission({ mode: "queue", text, attachments: [] })`（若可用），让消息在 Host 往返完成前立即回显，再调用 `session.prompt([{ type: "text", text }], "queue", undefined, echo?.requestId)`。如果 prompt 抛错、返回 `ok !== true` 或被拒绝，则放弃回显并返回本地化的错误结果。

### 文件说明

| 路径 | 用途 |
| --- | --- |
| `client.js` | 全部功能：`/` 触发源、菜单行、claim、提交。 |
| `index.js` | Host 半；故意留空（仅有 `apply()`）。 |
| `cordis.patch.yml` | 仅插入一行，让本包进入 Web 启动图。 |
| `locale/en.json`、`locale/zh.json` | 插件元数据字典（插件列表文案）。 |
| `docs/DETAIL.md`、`docs/DETAIL.zh.md` | 详情页文案（英文 / 中文）。 |
| `icon.svg` | 行图标的包内图稿。 |
| `LICENSE` | MIT 许可证正文。 |

## 卸载

在 **设置 → 插件** 中禁用或移除本包；`/summary` 行会随之离开菜单。

## 许可证

MIT — 见仓库 [LICENSE](../../LICENSE)。
