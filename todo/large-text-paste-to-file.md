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
- 2026-11-29 —— 0.3.1 修复两处丢字路径（subagent 评测 P0）：
  - 选择条开着切走会话时，原生 paste 已被吞、cleanup 却只移除监听，文字静默丢
    失。现在卸载时把 pending 交给模块级缓冲（按 sessionId、上限 8 条、10 分钟
    过期），同一会话的下一个 composer 挂载时重新弹出选择条并标注「已恢复」。
  - `insertText` 两次失败或输入机变 busy 时，原来只发 notice、文本既不插入也
    不退回原生路径。现在失败后武装一次性 bypass，下一次同会话粘贴直接走到
    editor；提示语改为「请再按一次 Ctrl/Cmd+V」。剪贴板里的原文始终未被改动。
  - 验证：headless mock（`.tmp/p0-mock.mjs`，git-ignored）实跑 9 项断言——拦
    截、选择条、跨会话恢复、恢复提示、不串会话、失败提示、重试放行、bypass 只
    生效一次——全部 PASS；`node --check` 与三份 JSON 通过。真机 GUI 未验证。
- 2026-11-29 —— 0.3.2 按 subagent 评测修 P1/P2 中静态可证的部分：
  - `cordis.patch.yml` 注释改为如实描述 Host 预览路由（原写「Client-only、
    Host no-op」）。
  - Host 预览路由收紧入参：`bytes` 必须存在且为十进制；上限同时按声明值和
    实际 stream 字节数检查；非预期错误打 `console.error` 而不是静默吞掉。
  - P1-5（`inject` 把 `sessions` 列为硬依赖）静态确认后判定非问题：
    `dsh.client.inject` 只是加载/预取元数据，`_checkImpl` 缺失时只移除 store
    项、不阻止 apply；代码的 `sessionsService()` 已是惰性获取 + try/catch。
    不改代码。
  - 4 个组件的 locale effect 收敛成 `useT()`；4 份 `<style>` 收敛成 apply 里
    一次性注入（带 id、幂等、卸载清理）；README 监听数措辞对齐。
  - 验证：新增 `.tmp/p1-route-mock.mjs`（git-ignored）实跑 6 项断言——缺 bytes、
    非十进制、声明超限、实际流超限、错误仍 404、错误有日志——全部 PASS；
    P0 mock 回归 10 项仍全 PASS；`node --check` 与 JSON 通过。真机 GUI 未验证。
- 2026-11-30 —— 0.3.3 修复 P2-2 引入的真机 crash（用户实测发现）：
  - 症状：Desktop 插件页显示 `dsh-large-text-paste: TypeError: STYLES.join is not
    a function`，client 模块激活失败 → 设置行、选择条、预览全不出现。
  - 根因：`STYLES` 定义本身以 `].join("")` 结尾，是字符串；P2-2 集中注入样式时
    又写了 `STYLES.join("")`，对字符串调 join 抛错。
  - 为什么 mock 漏了：p0-mock 的假 document 没有 `createElement`，style effect
    第一行就 return，从没走到 join。给 mock 补上 createElement/getElementById/
    appendChild/id 映射，新增 2 项断言确认样式节点真的注入，避免同类回归。
  - 修法：`const css = STYLES;`（去掉多余的 join）。`node --check`、12 项 mock
    （含新增样式注入路径）全 PASS；打包校验下发文件无 `STYLES.join`；0.3.3
    以 `file:` tarball 重装、LinkType 空、bundle active。真机确认：设置行、大
    文本选择条、附件预览（Host 路由）、跨会话保留附件全部通过。
- 2026-11-30 —— 0.3.4 让鼠标切会话也走「选择条恢复」：
  - 真机发现：粘贴大段文字不选、用鼠标点侧栏会话切走再回来，文字直接进了输入
    框，而不是恢复选择条。根因：`onPointerDown` 把点侧栏当成「点别处」，提前
    `settleInline`；stash/rescue 只在无 pointerdown 的切换才走到。
  - 修法：新增 `NAV_SELECTOR`（安装版确认的稳定锚点：`data-sidebar-scrollport`
    / `data-row-key` / `data-sidebar-list-area` / `data-sidebar-toggle` /
    `data-sidebar-opener` / `data-sidebar-drawer` / `data-sidebar-mask` /
    `data-sidebar-right-*` 等），`onPointerDown` 命中导航区就不结算，让 composer
    正常卸载 → cleanup stash → 回来时恢复选择条 + 「已恢复」提示。经 composedPath
    匹配，portalled 菜单/嵌套行也能解析到锚点。
  - 验证：mock 补 5 项断言（导航点击不结算、stash 跨卸载恢复、普通点击仍结
    算等），连同原有共 17 项全 PASS；打包校验含 NAV_SELECTOR 且无 STYLES.join；
    0.3.4 以 `file:` tarball 重装、LinkType 空、bundle active。真机确认：鼠标点
    侧栏会话切走再回来，选择条恢复（带「已恢复」提示）通过。
- 2026-11-30 —— 0.3.5：点空白处改为「取消」而不是「直接内联」（用户真机反馈）：
  - 症状：粘贴大段文字弹出选择条后，点对话区空白处就把文本塞满输入框；用户期望
    点空白处一切如常、像没粘贴一样。
  - 根因：`onPointerDown` 命中非导航区就 `settleInline`（OpenChamber「点别处先
    内联以免丢字」的设计）。但剪贴板原文仍在，点空白处取消不会真丢字。
  - 修法：非导航区的点击改成 `hidePending(entry)`（只关选择条、不碰草稿）；
    打字/移动光标仍走 keydown 的 settleInline（保住编辑中的输入）；导航区点击
    仍 stash 恢复。README 表格与说明同步区分三种手势。
  - 验证：mock 的 PLAIN 项改为断言「关条且 insertText 调用数为 0」，连同共 18
    项全 PASS；打包校验含取消注释、无 STYLES.join；0.3.5 以 `file:` tarball
    重装、LinkType 空、bundle active。真机确认通过。
- 2026-12-01 —— 0.4.0 三项（用户真机反馈）：
  - **修语音输入冲突**：豆包输入法按住 Alt 语音输入会触发 `settleInline`，把待
    处理的大段文本塞进输入框、弹窗消失。根因是 keydown 里 `altKey` 分支和
    「可打印字符即内联」两条规则。修法：keydown 只保留 Enter/Escape/Tab/箭头
    这些显式手势；打字、输入法组合（`isComposing` / `keyCode 229` /
    `Process` 键）、Alt 手势一律不干预，弹窗保持、字符交给编辑器。`altKey`
    判断已完全移除。
  - **新增「大段文字阈值」设置行**（order 31，插在行为行与保留行之间）：可选
    500 / 1000 / 2000 / 5000 字符，默认 2000；存入同一 localStorage 记录的
    `charThreshold` 字段，OCR 换行阈值固定 25 行不变。
  - **优化「保留未发送的附件」文案**：原文案把「文件与图片」笼统说成会消失，但
    通过文件选择/拖拽添加的原生附件由 DSH 持久化、不受影响。中文/英文都改为
    「只影响粘贴产生的临时附件（粘贴的图片、粘贴文本转成的 .txt）」，
    info 段落同步点明文件选择/拖拽附件不受影响。
  - 顺带修 mock 两处仿真缺陷：`useState(getSettings)` 的惰性初始化没被调用、阈值
    测试忘了 flush。
  - 验证：mock 扩到 34 项全 PASS（打字不内联、Alt/组合键不内联、Enter 仍有效、
    阈值行注册/默认值/写盘/600 字在 500 档触发）；`node --check` 通过；打包
    校验含 CHAR_THRESHOLDS、阈值行、IME 守卫且 `altKey` 出现 0 次；0.4.0 以
    `file:` tarball 重装、LinkType 空。真机复测待用户。
- 2026-12-01 —— 0.4.1 / 0.4.2 文案与设置项重写 + 修 HMR 文案不更新：
  - 0.4.1 重写「保留未发送的附件」的 info 文案：去掉「两种模式」这类内部指代，
    改成「开关开着还是关着，离开再回来都还在」，并点明「用 + 选择或拖进来的
    文件由 DSH 保存，不受影响」；description 同步简化。
  - 0.4.2 修真机 bug（用户发现：阈值行出现、info 文案却是旧的）：根因是
    `ctx.locale.register(NS, DICTS)` 没交给 `ctx.effect` 管理。该 API 对同一
    namespace+locale 重复注册会抛错（`dsh-client-locale/src/client/index.ts:420-422`），
    HMR 换 fiber 时旧字典没人清理，新 apply 注册撞名被 catch 吞掉 → 新组件加载
    但翻译仍取旧字典。修法：把 register 放进 `ctx.effect` 并返回 disposer，
    HMR teardown 先清旧字典、新激活再注册当前文案。
  - 验证：mock 增加 locale 生命周期 5 项（首次注册、当前文案、teardown 清字典、
    重载不抛错、重载后重新注册），共 39 项全 PASS；0.4.2 以 `file:` tarball
    重装、LinkType 空。**注意：当前进程里旧字典由旧代码注册、无 disposer，
    必须重启一次应用才能清掉**；之后 HMR 更新文案即可正常生效。
- 2026-12-01 —— 0.4.3 按独立 subagent 审计做全面简化 + 健壮性修复（行为不变）：
  - 简化：`updateSettings`/`sameSettings` 合并三个 setter 与两处比较；三个设置行
    抽 `settingsRow` 渲染辅助；`notifyAll` 合并两处订阅广播；`inputFacade` 合并
    两处「sessionId→scope→conversation→input」解析；`useForceRenderOn` 合并
    useT 与预览组件的订阅重渲染；`latest` 只存监听器用到的字段并吸收 chatRef；
    NAV 判定合成一个 `clickedNav`；`hasFile` 循环换 `some`；去掉 STYLES 别名；
    `INFO_CLOSE_DELAY_MS` 命名 160ms；`warnDraftPathUnavailable`/
    `infoAriaLabel`/`keepAttachments` 改名；删死字典键 `notice.unsupported`
    与 index.js 的 `bytes < 0` 死判断。
  - 健壮性修复（审计 D 类）：① `addAttachments([])` 在 DSH 里返回 true，空/
    非法 ids 曾会被当成「附加成功」而静默丢文本 —— 现在要求 ids 非空且全为
    字符串，否则走失败路径内联；② `reference.ready` 的 rejection 会误释放
    「同一会话的新 hold」—— 释放前比较 entry 身份；③ overlay 的 keydown 开头
    加 `event.defaultPrevented` 守卫，避免同一 Esc 被 preview/InfoTip 与自己
    双重处理；④ Host `new URL(request.url)` 包 try/catch 回 404。
  - 明确不改（审计 B/C 类）：style 标签复用分支、paste/click 共用一个 mount
    effect、三处服务解析差异、rescue 最旧项选择、双写 state/ref、`=== true`
    布尔契约、NAV 多锚点、rescue TTL/上限、nameCounters。
  - 验证：mock 扩到 50 项（新增空 ids 回退、正常 id 不内联等）全 PASS；
    `node --check` 通过；0.4.3 以 `file:` tarball 重装、LinkType 空。真机暂未
    复测（本轮为等价重构，建议下次使用时顺手确认无回归）。
