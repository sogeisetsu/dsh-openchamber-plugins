# dsh-collapse-long-user-messages

[![DSH compatible | 0.4.x (>=0.4.0-rc.1)](https://img.shields.io/badge/DSH_compatible-0.4.x_%28%3E%3D0.4.0--rc.1%29-4D6BFE?style=flat-square&logo=deepseek&logoColor=white)](https://github.com/deepseek-ai/deepseek-harness)

[English](README.md) | 中文

![概览：长用户消息的折叠与展开](docs/overview.zh.png)

把 Chat 里**超长的用户消息气泡**折叠为可配置的行数（默认**两行**），并在下方放一个小号 **展开 / 收起** 控件。短消息保持原高、不出现控件。steering 消息（包括通过 `/plan <message>` 发出的提示）同样折叠；你回答 Question 工具时回显的气泡（`data-question-reply`）也一样。`/goal` 指令气泡也会折叠，无论普通会话，还是已设定目标、正在续跑的模式。

这是把 OpenChamber 可折叠用户消息的阅读体验移植到 DeepSeek Harness。

## 目录

- [环境要求与兼容性](#环境要求与兼容性)
- [安装](#安装)
- [使用](#使用)
- [设置](#设置)
- [限制与数据安全](#限制与数据安全)
- [工作原理](#工作原理)
- [开发检查](#开发检查)
- [卸载](#卸载)
- [许可证](#许可证)

## 环境要求与兼容性

- DSH `^0.4.0-rc.1`，需要自带的 Chat 视图（`@deepseek-ai/dsh-client-ui-chat`）与通用设置（`@deepseek-ai/dsh-client-ui-settings-general`）。
- 浏览器引擎需支持 CSS `:has()`（当前 Chromium、WebKit 与 Firefox 均支持）。不支持时样式表不会命中，不出现控件，消息保持正常高度。
- `localStorage` 是可选的。不可用时（例如隐私模式），设置在本次页面内仍然生效，但刷新后会重置。
- 在 DSH `0.2.2-rc.3` 上验证；`0.2.2-rc.5` 复验（2026-12-12）：已落定的用户消息行与 steering 行（`/plan` 提示）都按配置的行数折叠，展开 / 收起控件正常渲染与切换。更早的构建还在该版本上实测了共享 ⓘ 标记与键盘焦点环。
- `0.1.10` 适配 DSH `0.3.0-rc.1`：该版本通过 `conversation.user.text` factory 渲染用户文本，其槽位锚点是气泡的直接 `span`，但带有**内联** `style="display:contents"`，内联声明优先于样式表，折叠因此悄悄失效。现在裁切（以及展开时的复位）用 `!important` 声明 `display`；文本查找也会回退到锚点的 `data-slot-factory="conversation.user.text"` 属性。

## 安装

```sh
dsh plugin --profile <profile> add dsh-collapse-long-user-messages@0.1.22
```

也可以从 <https://github.com/sogeisetsu/dsh-openchamber-plugins/releases> 下载发布压缩包，把下载的 `.tgz` 路径传给同一条命令。安装后重启 DSH 一次。

## 使用

- 溢出的持久用户消息会折叠显示，带 `Show more`（英文）或 `展开`（中文）。
- 溢出的 steering 消息同样折叠。其中包括 `/plan` 之后发送的文本——命令处理器通过 `agent.steer` 发送它，而不是走普通的用户提交。
- `/goal` 指令气泡也同样折叠。无论当前会话是否设定了目标，其文本都会被裁切；打开目标、编辑目标或让续跑轮次运行都不会关闭折叠。
- 回显你给 Question（`ask_user_question`）的答案的气泡也会折叠。它用 `<dl>` 列出每个问题与答案，因此折叠直接作用在该正文上：引擎自带的按行裁切会把这个正文留在自然高度，插件改为按实测行高截断，并自己画出 `…`。
- 点控件显示完整文本，标签变为 `Show less` / `收起`；再点一次折叠。
- 关闭功能会立即移除裁切和所有控件，所有消息恢复完整高度。
- 复制仍然复制完整文本：裁切只影响视觉，自带的复制操作拿到的仍是原始消息文本。
- 设置立即生效，所有已打开的消息行无需刷新就会更新。

## 设置

打开 **设置 → 会话偏好**，找到 **长用户消息** 行。

- 用 **启用** 打开或关闭这一行。
- 在 **行数** 里选择 2 到 10。同一个数字既是触发阈值，也是折叠后的高度：超过 `N` 行的消息只显示 `N` 行。默认 `2`，保持原始行为。
- 选择器旁的小 **ⓘ** 按钮就地解释这条规则：悬停 300ms 或用键盘聚焦会显示宿主样式的提示，单击固定，再次单击、按 Escape、Tab 或点击外部关闭。
- 偏好保存在浏览器的 `localStorage` 里，键为 `dsh.collapse-long-user-messages.settings.v1`（`{ enabled, maxLines }`）。它按浏览器 profile 隔离，不会跨设备同步。

## 限制与数据安全

插件只改变消息的渲染高度；发送给模型的内容以及 Session 中存储的内容都不变。

- **覆盖范围。** 已落定的用户消息行走链式槽位。steering 行（包括 `/plan <message>` 提示）走下面描述的 DOM 标记，待处理的 steering 行一出现就会处理。Question 回答与 `/goal` 指令气泡使用同一套标记，其中 Goal 气泡由自己的 CSS 规则裁切。本地提交回显会被持久消息行替换，不需要单独折叠。
- **自带的实现细节。** 样式表依赖 `[data-slot="conversation.chat.user.before"]`、`[data-message-bubble]`、承载自带用户文本的直接 `span`；steering 行依赖 `[data-chat-flow-kind="steering"]` / `[data-pending-steering]`；回答依赖带 `dl`/`p` 正文的 `[data-question-reply]`；Goal 气泡依赖 `[data-chat-flow-kind="command-input"]`、`[data-command-input]` 与 `[data-slot-factory="conversation.user.text"]` 锚点。它们在已验证版本中是稳定的渲染器/自带 UI 接缝，但不是公开的插件 API。如果后续 DSH 改名，插件会软失败：不裁切、不出控件，仅在气泡元素本身缺失时输出一条控制台警告，消息本身不受影响。steering 或回答标记改名只会丢失对应行的折叠，普通用户消息仍然有效；Goal 接缝改名只会丢失 `/goal` 气泡的折叠。
- **浏览器本地设置。** 偏好不写入 DSH profile，也不会在浏览器或机器之间同步。清除站点数据会重置为启用 / 两行。
- **行数语义。** 选中的数字既是触发阈值也是折叠后的高度；没有实现“只在消息很长时才折叠，但固定折成两行”这样的独立阈值。
- **气泡本身不能点击展开。** 点击文本仍留给选区与复制；请使用旁边的小控件。
- **展开状态随挂载。** 展开是组件本地状态，重新挂载（例如滚动导致该行卸载）后会回到折叠状态；展开状态不会被持久化。
- **被裁切的内容仍在 DOM 中。** 复制、选区和辅助技术仍然能看到完整消息。浏览器页内查找可能定位到视觉上被裁切的文字，却不会把它展开。
- 文本旁额外的结构化块（在用户消息里很少见）在裁切范围之外，保持可见；它们不会获得自己的控件。

## 工作原理

插件是叠加式的，不替换任何自带组件。

1. 在链式槽位 `conversation.chat.user.before` 注册一个条目。该席位由自带的用户消息行渲染；条目渲染一个带 `data-dsh-user-fold` 的可定位标记，以及需要时的小文本按钮。
2. 插件自己的样式表使用渲染器稳定的 `[data-slot]` 锚点找到标记所属的消息行，然后把该行 `[data-message-bubble]` 内的自带用户文本 span 用 `display: -webkit-box` / `-webkit-line-clamp: N` 裁切到配置的行数。裁切文本 span 而不是带内边距的气泡，可以裁掉整行，又不会在气泡底部内边距里留下下一行的一小截。
3. 偏好变化时会重建样式表：关闭功能移除裁切规则，修改 `N` 则更新裁切值。
4. 标记展开时带 `data-expanded="true"`；第二条规则移除裁切。
5. 组件先找到行内的气泡，再找到承载用户文本的直接 `span`，测量它的 `scrollHeight > clientHeight`，只有文本确实被隐藏时才渲染控件。`ResizeObserver`、`MutationObserver` 与窗口尺寸变化监听让这个判断保持最新。组件不向自带气泡的 DOM 写入内容，只读取其尺寸。
6. 会话偏好行注册在 `settings.general.group.display.item`。它读写同一个小的存储并订阅语言变化。同窗口的修改直接通知每个已挂载的消息行；其它窗口的修改通过浏览器的 `storage` 事件到达。
7. 控件出现时，一条限定范围的规则用 `order` 把自带的时钟/复制行（`[data-clock]`）移到它后面，让控件位于气泡正下方；没有控件时该规则不起作用。
8. steering 行不暴露 `conversation.chat.user.before` 席位：自带渲染器只给 `user` 行声明它，steering 行渲染同一个气泡但没有这个席位。一个小型 DOM 控制器监听 `[data-chat-flow-kind="steering"]` 与 `[data-pending-steering]` 行，在自带气泡后直接插入标记，并复用同一套裁切、测量、观察器与控件逻辑。它只标注这些行，不替换自带渲染器。
9. Question 回答是该控制器覆盖的第二处接缝。它的视图渲染 `[data-question-reply]` → 宽度包装层 → `UserMessageBubble`，其中既没有 `data-message-bubble`，也没有 `conversation.user.text` factory，所以上面所有基于席位和属性的路径都找不到它。它的正文是问题/答案块组成的 `<dl>`（自由文本回答则是 `<p>`），折叠采用测量而不是裁切：控制器收集正文**文本节点**的矩形（对整段正文取 range 还会返回块盒，而折成两行的 `dt` 会变成一个高盒子），用实测行高的一半把它们聚成视觉行，然后把正文截断在第一条隐藏行的顶部。这样永远不会切到字形，控制器还会在最后一条可见行末尾放置自己的 `…`。这里刻意没有使用引擎的 `-webkit-line-clamp`：在自带卡片上观察到它会保持正文自然高度，依赖它要么折错行数，要么完全不折。
10. `/goal` 回显是第三处接缝。DSH 把每次 `/goal` 运行投影成 `command-input` Chat 节点，由 `GoalCommandInputView` 渲染为 `[data-chat-flow-kind="command-input"]` → `[data-command-input]` → 与普通用户行相同的 `conversation.user.text` Factory span。它既没有 `data-message-bubble`，也没有用户链式席位，因此只有 DOM 控制器能触达。控制器把标记挂到 `[data-command-input]` 视图里气泡堆栈之后，再用一条专用样式规则通过 `:has(> [data-dsh-user-fold="goal"])` 裁切那个 Factory span。由于 DOM 观察器持续监视聊天流，普通会话和目标模式（已设定目标且有续跑轮次）下都会折叠。

插件只使用 `--dsw-alias-*` 主题 token 和宿主已有的 `--dsh-content-font-*` 变量。可见文本通过 Client locale 服务本地化（`zh`、`en`）。

## 开发检查

`node scripts/check-calls.mjs` 检查 `client.js` 中每个按本包“动词-名词”命名约定（`findText`、`createBodyCap`、`scheduleMeasure` 等）命名的辅助函数调用，都能在同一文件里找到声明。`node --check` 看不出改名改了一半，而这里的失败是静默的：扫描过程会抛错，折叠直接停止且不提示。改动 `client.js` 后运行这项检查。

## 卸载

在 **设置 → 插件** 中禁用或移除本包。样式元素、会话偏好行与槽位条目都会消失，消息恢复原始高度。`localStorage` 中的偏好键会保留但不再起作用；如果也想删掉它，清除站点数据即可。

## 许可证

MIT — 见仓库 [LICENSE](../../LICENSE)。
