# dsh-selection-tools

[![DSH compatible | 0.4.x (>=0.4.0-rc.1)](https://img.shields.io/badge/DSH_compatible-0.4.x_%28%3E%3D0.4.0--rc.1%29-4D6BFE?style=flat-square&logo=deepseek&logoColor=white)](https://github.com/deepseek-ai/deepseek-harness)

DSH 划词工具：在对话消息或 Markdown 文件预览中选中文字，浮条默认提供「评论」和
「翻译」。评论先暂存在输入框上方，发送时与引用一起写入消息；翻译提供离线单词卡、
分段句子翻译和可选的 AI 翻译。

中文详解见 [docs/DETAIL.zh.md](docs/DETAIL.zh.md)，English reference 见
[docs/DETAIL.md](docs/DETAIL.md)。

## 功能

- **评论**：选中文字 →「评论」→ 写评论，引用和评论一起暂存在输入框上方，发送时
  展开为 Markdown 引用块。每条评论在消息里独立成行；输入框里的记录可随草稿保存、
  在刷新后恢复。
- **翻译**：单个英文单词打开单词卡（英美音标、按词性分组的中文释义、发音、不规则
  形式反查）；句子或段落打开翻译卡（目标语言、复制、重译、长文本分段进度）。
- **AI 翻译**：打开开关后，单词卡和翻译卡底部出现「AI 翻译」按钮，按需把选中文字
  交给模型重翻；默认跟随当前对话模型，也可在设置里固定另一个模型。
- **Markdown 文件预览**：在右侧 Markdown 文件预览中选中文字，也会出现同一组
  「评论」「翻译」；文件预览评论会记录文件路径。
- **队列整队插话**：会话运行中、输入框为空且存在排队消息时，按 Enter 把整个队列
  插入当前回合（等价于 DSH 的 Ctrl/Cmd+Enter）。

## 使用

### 评论

选中文字后点击「评论」，在编辑器里写评论（Enter 添加、Shift+Enter 换行、Esc 取消；
输入法选字时按 Enter 不会误提交）。确认后，评论出现在输入框上方的评论列表里，
按草稿顺序排列，可点 ✎ 编辑或 × 删除。发送时引用与评论一起写入消息；如果发送失败
或被拒绝，草稿和评论都会保留。

在输入框里用 Backspace 删掉隐藏的评论记录时，评论行会变灰并标注「已从输入框
移除」，可以点 ↺ 恢复。草稿里存在引用样式文字时，评论行的编辑和删除会暂停并给出
提示，以免改错位置。

### 翻译

选中文字后点击「翻译」。单个英文单词打开单词卡；句子或段落打开翻译卡。超过单次
请求上限的文本会自动分段并显示进度，失败时已完成部分保持可见，重试从失败段继续。
翻译默认先试无需密钥的 MyMemory（国内可直连），再依次回落 DSH 自带的翻译服务
（必应、谷歌）和匿名端点；卡片会标明实际路线。MyMemory 单次最多 500 字符，超长
文本会自动分段。

### Markdown 文件预览

在右侧 Markdown 文件预览里选中文字，选区上方浮出「评论」「翻译」（关闭翻译开关
后只显示「评论」）。评论沿用上方编辑器与暂存流程，并记录预览文件的绝对路径；翻译
沿用相同的单词卡/翻译卡与语境。其他类型的文件预览不显示浮条。

### AI 翻译

在设置中打开「AI 翻译」后，卡片上才会出现「AI 翻译」按钮；只有点击按钮才会调用
模型，不会自动请求。选中的是单个单词时，会把所在段落（最多 2000 字符）作为上下文
一并发送。结果卡片显示 Provider 和模型的显示名，悬停可看完整的 `provider/model` ID。

更详细的行为、设置说明和限制见 [docs/DETAIL.zh.md](docs/DETAIL.zh.md)。

## 设置

打开 **设置 → 划词工具**。设置保存在浏览器 `localStorage`
（`dsh.selection-tools.settings.v1`）中，重启后仍在；选中的原文、译文不会写入磁盘。

| 设置项 | 选项 | 默认值 |
| --- | --- | --- |
| 引用方式 | 评论式（暂存到输入框上方）/ 原生引用（插入输入框） | 评论式 |
| 翻译 | 开 / 关 | 开 |
| 默认口音 | 美音 / 英音 | 美音 |
| 引擎 | 自动（MyMemory → 必应 → 谷歌）/ MyMemory / 必应 / 谷歌 | 自动 |
| 目标语言 | 中文、English、日本語、한국어、Français、Deutsch、Español | 中文 |
| 离线词典 | 开 / 关 | 开 |
| AI 翻译 | 开 / 关 | 关 |
| AI 模型 | 跟随当前对话的模型 / 固定某个模型 | 跟随当前对话的模型 |

「翻译」关闭时翻译按钮会隐藏，相关设置保留并变灰；「AI 翻译」关闭时「AI 模型」
选择器不可用。「AI 模型」选择器按 Provider 分组，滚动时组名吸顶；选中后按钮显示
Provider 和模型名。

## 安装

开发期可直接链接插件目录：

```sh
dsh plugin --profile desktop add link:"<插件目录的绝对路径>"
```

正式交付使用 `pnpm pack` 生成 tarball，再通过插件管理器安装该 tarball。Client 改动
重新加载页面后生效；新增或修改 Host 路由需要重启 DSH。

## 模块结构

| 文件 | 职责 |
| --- | --- |
| `index.js`（Host） | 五个同源路由：翻译、限额、模型列表、AI 翻译与 AI 流式翻译 |
| `client.net.js` | 同源 HTTP 请求、文本分段与语音播放 |
| `client.dictionary.js` | 构建生成的离线词典数据（词条、音标、变形） |
| `client.js` | 组合入口：样式、i18n、设置、词典查询、卡片状态、slot 注册 |
| `client.ui.js` | 选区浮条、共享选区语境与设置页 |
| `client.card.js` | 单词卡与翻译卡浮层：定位、关闭与内容渲染 |
| `client.ai.js` | AI 翻译：请求状态、进度条带、模型结果与 token 用量 |
| `client.comments.js` | 评论草稿记录、发送展开、评论列表/编辑器、队列整队插话 |

## 词典数据

`client.dictionary.js` 是构建生成并随包发布的离线词典 chunk，约 5.1 MB（40,000 词
中文释义、36,181 词英美音标、680 条不规则变形反查）。`data/*.json` 是构建中间产物，
已列入 `.gitignore`，不随仓库或发布包分发；它们的内容已经嵌入 `client.dictionary.js`。

重新生成（需要原始语料）：

```sh
node plugins/dsh-selection-tools/scripts/build-dict.mjs
node plugins/dsh-selection-tools/scripts/build-chunk.mjs
```

## 与 DSH 的耦合

- **对话选区浮条**：占用 `conversation.chat.text-interaction` 的 `quote`（`priority: -10`，
  覆盖内置 `messageQuotes` 的 0）与 `translate` 两个 key；宿主只渲染第一个打开交互的
  keyed occupant，所以插件在 `quote` 上渲染「评论/引用文本 + 翻译」。卸载插件时 slot
  effect 自动恢复内置按钮；同一 key 使用相同 priority 会触发 Loader 报错。
- **评论草稿记录**：通过 `sessions.scope(id).get('conversation').input.for(scope)` 的
  `insertReference` 写入草稿，并注册同名 source 在发送时展开。DSH 若改动这层 wiring
  接口，插入会失败并退化为「输入框当前不可用」提示；翻译不受影响。记录展开失败会
  阻止发送并保留草稿。
- **文件预览入口**：注册在 `sidebar.right.tab.document.actions`，仅识别
  `[data-document-markdown]` 区域；Markdown 预览 DOM 结构变化可能影响选区定位。
- **Host 路由**：`GET selection-tools/limits`、`POST selection-tools/translate`、
  `GET selection-tools/models`、`POST selection-tools/ai-translate`、
  `POST selection-tools/ai-translate/stream`。路径在 Host 与 `client.js` 的 `ROUTES`
  各写一次，改名需同步。新增或修改路由后必须重启 DSH；旧 Host 缺少 AI 路由时客户端
  自动回落普通请求，或提示 `ROUTE_UNAVAILABLE`。
- **设置迁移**：旧版设置键 `dsh.selection-reader.settings.v1` 首次加载时自动迁移一
  次到当前键。

## 已知限制

- 离线词典只覆盖构建脚本选入的常用词；未收录的词走翻译服务。
- 有道语音与匿名翻译端点都不是稳定公开 API，可能受网络环境限制；回落路线同样不
  保证可用。
- AI 翻译消耗所选模型的 token，并受模型上下文与速率限制；长段落整段发送，不像
  机器翻译那样分段，超长文本可能被拒绝或截断。
- 单词卡上下文取自选区所在 DOM 块（`p`、`li`、`blockquote` 等）；取不到时就不发
  上下文。
- 其他类型的文件预览暂不支持评论和翻译。

## 许可与数据来源

除随包的 [client.dictionary.js](client.dictionary.js) 词典数据文件外，插件自身源码采用
MIT 许可，见仓库 [LICENSE](../../LICENSE)；`client.dictionary.js` 之外的插件源码仍按
MIT 分发。

`client.dictionary.js` 包含由 ECDICT（MIT）、ipa-dict（MIT）生成的词典数据，其中英音
IPA 源自 GPL-3.0-only 的 ipacards，因此 `client.dictionary.js` 整体按
**GPL-3.0-only** 分发，完整许可证文本见
[LICENSE-GPL-3.0.txt](LICENSE-GPL-3.0.txt)。包元数据
`MIT AND GPL-3.0-only` 反映这一按文件的混合许可；上游来源与声明见
[THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md)。
