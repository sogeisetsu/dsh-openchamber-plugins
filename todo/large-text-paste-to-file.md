---
title: 粘贴大段文字自动转成文件附件
status: done
created: 2026-11-15
last_reviewed: 2026-11-21
owner: 我
related:
  - plugins/dsh-large-text-paste/
---

# 粘贴大段文字自动转成文件附件

## 想法

复刻 OpenChamber 的「大段文字粘贴」处理：粘贴的纯文本超过阈值（约 2000
字符或 25 行）时，不把整段文字塞进输入框，而是按设置处理：

- **每次询问**（默认）：输入框上方浮出一个小选择条，让你选「附加为文件」或
  「直接粘贴」；
- **附加为文件**：直接生成 `pasted-context-N.txt`（text/plain），作为附件挂到
  草稿上，输入框里只留一个引用 chip；
- **直接粘贴**：行为和现在一样；
- **直接粘贴，粘贴两次以附加文件**：先正常内联，1 秒内再按一次 Ctrl/Cmd+V
  粘贴同一段文字，就把第一次插入的那段转成文件 + 引用。

这样输入框保持整洁，也不会出现一条占满屏幕的用户长消息。

## 为什么重要

- 大段粘贴（日志、报错、整篇文档）会让输入框变成一大坨，发送后又变成巨大的
  用户气泡；折叠长消息只能治「展示」，这里治的是「入口」。
- 作为文件附件后，agent 可以按需读取，比把几千字直接顶在 prompt 里更可控。
- 阈值、行为都可配置，短文本、图片、URL 换行不受影响。

## 参考实现（OpenChamber，只读参考）

- 检测与手势：`openchamber/packages/ui/src/components/chat/composer/largeTextPaste.ts`
  —— `LARGE_TEXT_PASTE_CHAR_THRESHOLD = 2000`、
  `LARGE_TEXT_PASTE_LINE_THRESHOLD = 25`（OR 关系，空白文本永不算大）、
  `DOUBLE_PASTE_WINDOW_MS = 1000`，以及 `LargeTextPasteGesture`（双击粘贴手势
  状态机）。
- 选择浮层：`.../composer/largeTextPasteOffer.ts` + `.../ui/LargeTextPasteChoice.tsx`
  —— 浮在输入框起始边上、样式像划词菜单；桌面端取得焦点且默认选中「附加为
  文件」，Enter 选当前项、方向键/Tab 切换、Esc 直接内联、打字会直接内联并
  继续输入；每个回答都把焦点还给编辑器。
- 接线：`ChatInput.tsx` 的 paste 处理（`largeTextPasteBehavior` 分支、构造
  `pasted-context-N.txt`、走正常附件管线和引用 chip）。
- 实现说明：`.../composer/DOCUMENTATION.md`（大段文字粘贴一节）。
- 设置：`largeTextPasteBehavior`，枚举
  `ask | attach | inline | inline-double-paste`，默认 `ask`；文案在
  `zh-CN.settings.ts` / `en.settings.ts`
  （`settings.openchamber.visual.field.largeTextPaste*`、
  `chat.chatInput.largeTextPaste.*`）。
- 细节：
  - 「附加为文件」生成的是内存里的 `File`（text/plain），插入一个 `[name]`
    引用，再走和手动选择 `.txt` 相同的附件管线。
  - 双击转文件只替换第一次插入的区间；候选 1000ms 过期；按键重复、非修饰键、
    编辑、选区移动、失焦、草稿/模式/设置/运行时变化、卸载都会让手势失效；
    菜单粘贴和触摸粘贴不参与。
  - 转换在附件成功前保留内联文本，替换前会复查实时草稿、选区和草稿作用域；
    附件失败就保留文本。
  - 如果转换正在进行时用户又编辑了，已接收的文件会留在草稿里，但新的文本不会
    被替换。

## DSH 侧落地决策

实现为独立 bundle [`plugins/dsh-large-text-paste/`](../plugins/dsh-large-text-paste/)，
Client-only（Host 半边为空 `apply()`）。探索安装版 DSH `0.2.2-rc.3` 后定下的做法：

- **拦截点**：注册 `conversation.input.overlay` 槽位，在 composer card
  （`[data-composer-card]`）上以 capture 阶段监听 `paste`；大段文本
  `preventDefault()` + `stopPropagation()`，Lexical 的 `PASTE_COMMAND` 收不到
  事件，正文不会被改动。只处理落在本卡 `[data-composer-input]` 内、无文件项、
  非空白、且输入机处于 `plain` 的纯文本粘贴。
- **阈值**：固定 `> 2000` 字符或 `> 25` 行（OR），与 OpenChamber 一致；不做阈值
  设置项。
- **写回草稿**：用公开的 `inputActions.captureInsertion()` / `insertText()`；
  「直接粘贴」优先按粘贴时的 span 插入，草稿变了就按新光标重试，仍失败则通过
  composer notice 提示。
- **附件**：浏览器内构造 `File`（`text/plain`、`pasted-context-N.txt`），走
  `ctx.conversation.createDrafts(...)` + `inputActions.addAttachments(...)`，
  之后交给 DSH 原有的后台上传与附件栏；上传失败复用附件栏自己的失败卡片。
  `createDrafts` 不在公开 `IConversation` 面上，因此做了特性检测：缺失时退化为
  内联粘贴并打一条 console 警告（README 已标注版本耦合）。
- **引用 chip**：DSH 的附件栏 FileCard 就是引用 chip，不再往草稿里插名字文本，
  避免模型文本重复（与 OpenChamber 的 `[name]` 内联引用不同，已在插件 README
  说明）。
- **设置**：注册 `settings.general.item` 一行（「大段粘贴」，order 30），
  浏览器 `localStorage["dsh.large-text-paste.settings.v1"]` 存
  `{"behavior":"ask"|"attach"|"inline"}`；默认 `ask`，改完下一次粘贴即生效，
  刷新保留，另一窗口通过 `storage` 事件同步。client-only 偏好不写 profile。
- **发送后预览**：用户消息里的 `pasted-context-N.txt` 卡片本身在 DSH 里是纯
  `<span>`，没有点击行为。插件在 chat 行上按 `data-chat-node-key` 解析实时 Chat
  投影里的 `FileAttachmentRef`，点击时向 Host 半边注册的
  `/dsh-large-text-paste/attachment` 路由取回已落盘字节，在 `shell.overlay`
  里显示只读预览。路由是内容寻址能力（sha256 id + 字节数，存储侧复核），只服务
  `pasted-context-N.txt`、8 MiB 以内，并要求同源请求头；不是通用附件浏览器。
- **未发送附件的保留**：DSH 的草稿附件 id 存在每会话的输入 shell 里，切走时
  mainView 释放会话引用 → 会话 scope 销毁 → shell dispose 并释放全部附件；文字
  因为持久化草稿还在，附件是 runtime-only 所以回不来（图片同理）。插件在
  `InputState.attachmentIds` 非空期间用公开的 `ctx.sessions.retain(sessionId,
  { source: 'largeTextPasteDraft' })` 多持有一个会话引用，使 shell 与附件跨导航
  存活；附件清空（发送/手动移除）、会话被删、插件卸载时释放，模块级 watcher 保证
  切走后发送完成也能释放。整个过程不碰 Host。
- **通用设置开关与 Info**：新增「保留未发送的附件」一行（order 31，默认开），
  关闭后不再持有、当前会话立即释放；已保留的后台会话在下次打开时释放，避免拨开关
  就静默丢草稿。Info 按钮悬停/聚焦/点击弹出 `position: fixed` 气泡，说明内存
  代价、关闭行为与「刷新/重启仍会丢」；Esc/点外部/滚动关闭。

## 未交付：inline-double-paste

按原计划作为第二阶段，本次未做。原因：DSH 没有公开的「删除草稿中某段范围」
动作（只有整段 `setDraft`），无法把已经内联的文本干净地替换成附件而不重写草稿、
丢失引用 chip 与引用/引用块；需要 DSH 先提供范围级编辑动作，或在上游 composer
里实现。若后续要做，沿用 OpenChamber 的 1000ms 双击窗口与失效条件即可。

## 实现记录

- 2026-11-15 —— 创建。
- 2026-11-16 —— 复核：本条已覆盖「大段文本粘贴处理」需求（阈值、四种行为、
  文件协议、OpenChamber 参考都在这），无需再建重复条目；按新加的查重规则
  只更新 `last_reviewed`。
- 2026-11-17 —— 实现并交付 `plugins/dsh-large-text-paste/`（版本 `0.1.0`）：
  `ask / attach / inline` 三种行为、General 设置行、附件管线、失败降级都已落地；
  已在 DSH `0.2.2-rc.3` 的隔离 web profile 里用真实 GUI 验证（询问条、附加为
  文件后 Host 落盘 `pasted-context-1.txt`、直接粘贴、小段文本不受影响、设置
  刷新后保留），并按仓库安装模型改用 `pnpm pack` 产物安装（desktop profile 为
  `file:` tarball + 真实目录）。`inline-double-paste` 未做，原因见上。
- 2026-11-17 —— 补充「发送后点击附件预览」：`0.2.0` 增加 Host 预览路由与
  `shell.overlay` 只读预览对话框；点击用户消息里的 `pasted-context-N.txt`
  卡片即可看到已落盘的原始文本。Host 半边发生变化，升级后需重启 DSH。
- 2026-11-21 —— `0.3.0` 修复「切换对话后未发送的粘贴附件（及图片）丢失」：
  根因是草稿附件 id 由每会话 input shell 持有，导航释放 last reference 后 shell
  dispose，附件被 release；文字走持久化草稿所以还在。做法是在附件非空期间
  `ctx.sessions.retain` 持有会话，附件清空/会话删除/插件卸载时释放；新增
  General「保留未发送的附件」开关（默认开）与 Info 气泡说明内存代价、关闭语义和
  「刷新/重启仍会丢」。已在隔离 web profile 实测：文本附件与图片都能跨对话往返
  保留、关闭开关后按 DSH 默认丢失、移除后不复活、开关与文案持久化、Info 悬停/
  点击/Esc/移出行为正常；整页刷新仍会丢，属已知限制。Client-only 变更，升级后
  重载页面/重启 DSH 生效。
