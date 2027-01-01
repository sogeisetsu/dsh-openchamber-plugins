# dsh-summary-command

[![DSH compatible | 0.4.x (>=0.4.0-rc.1)](https://img.shields.io/badge/DSH_compatible-0.4.x_%28%3E%3D0.4.0--rc.1%29-4D6BFE?style=flat-square&logo=deepseek&logoColor=white)](https://github.com/deepseek-ai/deepseek-harness)

[English](README.md) | 中文

![概览：斜杠菜单里的 /summary 行](docs/overview.zh.png)

在输入框的 `/` 菜单里加一行 `/summary`。`/summary <topic>` 会提交一条模型可见的用户消息，请当前会话生成一份紧凑、非破坏性的总结，便于把工作交接给新会话；对应 OpenChamber 的 `session.summary` 内置提示词（magic prompt）。

这一行带本地化文案（`总结` / `Summary`）、自己的图标与说明，读起来像第一方斜杠命令，而不是一条光秃秃的插件入口。用户的草稿保持原样，请求通过会话自己的提交通道发送。附件与行内文件引用在输入整行和选中选单项（claim）两条路径上都会被本地化消息拒绝，而不是被静默丢弃或混进主题文本。引用按形状识别：带引号的 `@"…"` token、含点或反斜杠、以 `/` 开头或以 `/` 结尾的 `@` token，以及 `dsh-resource://…` token。目录提及（`@dir/`）与绝对 POSIX 路径因此也会被拒绝。选单项 API 只交出文本，所以启发式判断保持保守：普通提及（`@types/node`、`@张三`）和无扩展名的 POSIX 文件（`@LICENSE`、`@src/Makefile`）会作为主题文本通过。这个缺口是特意保留的——拒绝所有 `@token` 会误伤正常主题。

## 目录

- [环境要求与兼容性](#环境要求与兼容性)
- [安装](#安装)
- [使用](#使用)
- [限制与数据安全](#限制与数据安全)
- [工作原理](#工作原理)
- [卸载](#卸载)
- [许可证](#许可证)

## 环境要求与兼容性

- DSH `^0.4.0-rc.1`，使用能加载 Client 模块的 Web/Desktop 会话。
- 行图标是 `client.js` 里的本地内联 SVG 组件（`list-pen-outline` 产品字形），因此插件不导入任何 `@deepseek-ai/dsh-*` Client 模块。
- `/summary` 只存在于 Web/Desktop 会话。CLI 等其他没有 Client 模块的非 Web 界面无法运行它。

## 安装

```sh
dsh plugin --profile <profile> add dsh-summary-command@2.1.12
```

也可以从 <https://github.com/sogeisetsu/dsh-openchamber-plugins/releases> 下载发布压缩包，把下载的 `.tgz` 路径传给同一条命令。安装后重启 DSH 一次。

## 使用

- 在输入框的 `/` 菜单里输入 `/summary`（后面可选跟主题），选中本地化的 **Summary** 行（中文：**总结**）。这一行有自己的图标与说明（`Summarize this conversation for hand-off` / `总结本会话，便于交接`）以及 `[topic]` / `[主题]` 提示，读起来像第一方斜杠命令。
- 这一行只在行首匹配（`position === "leading"`）；句子中间的 `/` 按文件路径处理，而不是命令。它响应 `summary` 与本地化标签。
- 提交时用户的草稿保持原样，通过会话自己的提交通道发送一条模型可见的用户消息，把可见请求与隐藏的总结指令配在一起（OpenChamber 的 `session.summary.instructions` 内置提示词，带 `{{topic_block}}` 占位符）。指令要求给出简洁的 Markdown 总结，涵盖已完成的工作、当前进展、修改过的文件、待决问题、下一步、需要延续的用户要求与偏好，以及关键决策；不得压缩或改动会话历史，不加开场白，并用用户使用最多的语言作答。
- 附件与行内文件引用在两条路径上都会被本地化消息拒绝：输入整行路径（`matchEnter` + `envelope.attachments`）和选中选单项路径（`claim.submit` + `attachments: true`），而不是被静默丢弃或混进主题文本。
- 在 **设置 → 插件** 中禁用或移除本包，`/summary` 行会随之从菜单中消失。

## 限制与数据安全

- 请求就是提交到当前会话的一条普通模型可见用户消息；不会调用其他端点，也不会修改用户的草稿。
- 引用检测只按形状判断，并不解析实际文件路径。带引号的 `@"…"` token、含点或反斜杠、以 `/` 开头或以 `/` 结尾的 `@` token，以及 `dsh-resource://…` token 会被识别为引用；目录提及（`@dir/`）与绝对 POSIX 路径会被拒绝。
- 选单项 API 只交出文本，所以启发式判断保持保守：普通提及（`@types/node`、`@张三`）和无扩展名的 POSIX 文件（`@LICENSE`、`@src/Makefile`）会作为主题文本通过；拒绝所有 `@token` 会误伤正常主题。
- 本包依赖的一切都是 Host 端契约，且都会软失败（见[耦合与失败模式](#耦合与失败模式)）。

## 工作原理

### 为什么放在 Client 侧

Host 的 `CommandDefinition` 只携带 `name`、`description` 与 `input`；`/` 菜单只给六个第一方命令提供本地化标签、本地化说明和图标（按 `definitionId` 索引的硬编码外观表）。第三方行只有注册为 Client 触发源或 `commandUi` 贡献项，才能拥有这套呈现。`commandUi` 贡献形式只接受无参调用，所以 `/summary <topic>` 必须用触发源形式。这两种形式都与同名 Host 命令不兼容，这也是本插件不再注册 Host 命令的原因。

因此 `/summary` 只存在于 Web/Desktop 会话；没有 Client 模块的 CLI 等非 Web 界面无法运行。

触发源（`order: 1`、`showGroupTitle: false`）在内置命令组紧后面插入一行，让它留在菜单的命令区块，而不是技能区块。菜单文案写在 `client.js`（`DICTS`）里，经 Client locale 服务获取，因此随应用语言即时切换；字典的释放由 `ctx.effect` 托管，禁用本包时会一并移除。

### 耦合与失败模式

本包依赖的一切都是 Host 端契约，且都会软失败。按仓库规则在这里记录这些耦合。

| 依赖 | 失败模式 | 缓解方式 |
| --- | --- | --- |
| `inputTriggers.registerSource`（Client 服务） | 较旧或非 Web 构建里没有该服务 | `apply` 在注册前返回（`client.js` 里的 `typeof ... !== "function"` 守卫）；不出现行，不报错 |
| `sessions.binding(sessionId)` 与 `session.prompt(...)` | 会话已消失、绑定不可用或提交被拒绝 | 返回本地化的 `{ kind: "error", text }` 结果，由输入框显示为提示；草稿保留 |
| Client locale 服务 | 注册或绑定失败 | 回退到英文备用字典；字典释放由 `ctx.effect` 托管，禁用本包时移除 |
| 选单项的 `attachments` 标志 | Host 端不再遵守它 | 附件会以 `[]` 传给 `submit`；守卫只是不会触发，这一行仍会发送总结 |

成功路径上，`sendSummary` 视情况调用 `session.beginSubmission({ mode: "queue", text, attachments: [] })`，让消息在 Host 往返完成前立即回显，再调用 `session.prompt([{ type: "text", text }], "queue", undefined, echo?.requestId)`。如果 `session.prompt` 抛错、返回 `ok !== true` 或被拒绝，就放弃回显，返回本地化的错误结果。

### 文件说明

| 路径 | 用途 |
| --- | --- |
| `client.js` | 全部功能：`/` 触发源、菜单行、选单项、提交。 |
| `index.js` | Host 端；特意留空（只有 `apply()`）。 |
| `cordis.patch.yml` | 仅插入一条插件条目，让本包进入 Web 启动图。 |
| `locale/en.json`、`locale/zh.json` | 插件元数据字典（插件列表文案）。 |
| `docs/DETAIL.md`、`docs/DETAIL.zh.md` | 详情页文案（英文 / 中文）。 |
| `icon.svg` | 行图标的包内图稿。 |
| `LICENSE` | MIT 许可证正文。 |

## 卸载

在 **设置 → 插件** 中禁用或移除本包；`/summary` 行会随之从菜单中消失。

## 许可证

MIT — 见仓库 [LICENSE](../../LICENSE)。
