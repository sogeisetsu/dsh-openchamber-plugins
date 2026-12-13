---
title: 划词引用评论（并入划词工具插件）
status: done
created: 2026-12-13
last_reviewed: 2026-12-13
owner: 我
related:
  - feature/selection-tools
  - ../plugins/dsh-selection-tools/
---

# 划词引用评论（并入划词工具插件）

## 想法

在划词气泡里加「引用并评论」：选中消息文字 → 写评论 → 评论与引用以行显示在
输入框上方（不进入输入框），可点击重编辑、可逐条删除，按时间顺序排列，发送时
每条拼成 `> 引用行 + 空行 + 评论` 的原生引用块，排在用户主输入之后。

形态参照 OpenChamber 的 InlineCommentDraft + composer chip 行。

## 为什么重要

目前 DSH 原生引用是单行、不换行、插进输入框光标处，且没有先写评论的机会。
评论作为发给模型的上下文段，是「针对历史消息追问」的主要入口。

## 草稿 / 待解决问题

- 不再作为独立 bundle：并入现有划词插件（随本分支重命名为
  `dsh-selection-tools`），气泡本就由它占用，无插件间耦合。
- 发送机制优先走原生「引用 chip + codec」路线
  （`ctx.inputTriggers.registerSource`，社区插件 dsh-selection-actions 已示范）；
  若源码考据发现 chip 无法承载「引用+评论」二元内容，回落为
  发送手势时经 `inputActions.insertText` 把拼好的块插到草稿开头。
- 已发送消息的渲染：确认内置 quote 规则对拼装文本是否够用，不够再注册
  自定义 userText 规则。

## 实现记录

- 2026-12-13 —— 创建。用户拍板：放弃独立插件（原 A/B/C/D 中的 D 共享气泡协议），
  改为并入划词插件并重命名；开始于分支 `feature/selection-tools`。
- 2026-12-13 —— 机制定型：chip 经 `sessions.scope → conversation.input.for(scope).insertReference`
  插入草稿（DSH 无公开发送钩子，chip + codec 是评论进消息的唯一载体）；
  源码考据沉淀在 `docs/dsh-reference-chips-from-plugins.md`。已随 0.5.2 交付
  气泡评论 + dock 评论行 + 编辑器；0.5.2 起支持 Markdown 文件预览的划词评论
  （工具条按钮 + 插件自管选区捕获，宿主不为预览提供手势管线）。0.5.3 起草稿内
  chip 收为零宽隐藏（OpenChamber 形态，输入框里不可见）。
- 2026-12-13 —— 交付完成（0.5.24）：发送时序列化、文件评论出处
  （`[评论位置: <路径>]`）、队列整队插话（空输入 Enter → 逐条
  session-scope `updateQueue(id, {kind:'steer'})`）、设置项（引用方式/翻译开关）、
  详情页双语，全部经用户在真实界面验证。踩坑记录：原生 KeyboardEvent 没有
  `nativeEvent`（0.5.5–0.5.22 的拦截死于此）；根 ctx 的 `conversation.updateQueue`
  必抛（scope 寻址服务，只能走 session scope）。
