---
title: 模型选择器收藏（dsh-model-favorites）
status: done
created: 2026-11-29
last_reviewed: 2026-11-29
owner: 我
related:
  - plugins/dsh-model-favorites/
---

# 模型选择器收藏（dsh-model-favorites）

## 想法

把输入框的模型选择器换成 OpenChamber 风格：每个模型行右侧一个星标，点星收藏、
收藏分组置顶；再带上搜索、当前项打勾、分组折叠和推理等级。OpenCode Go 的额度
倍率与智能体团队开关必须继续工作。

## 为什么重要

- 模型列表长（多个 provider、几十个模型），常用的翻找费劲；收藏置顶一步切换。
- 官方选择器的列表没有行级扩展点，星标做不进去，只能接管席位。

## 方案要点

- 接管 `conversation.input.model` 单席位（`priority: -1` 压过官方 ModelSelect），
  并**重新声明、重新渲染**两个子席位（`label`、`options`），让 OpenCode Go 的
  倍率与团队开关原样工作。
- 收藏存 localStorage 的 `{ provider, model }` 对；折叠分组单独一个 key。
- 层级与几何踩过的坑（都以实测定案）：
  - 菜单 `z-index` 不能拉满，DSH 真实层级是菜单 70 / hovercard 100 / 模态
    1000 / toast 1100（从 asar 里的 CSS 实查）；照菜单层取 70，ⓘ 卡片浮在上面。
  - DSH 没有 `*{box-sizing:border-box}` 全局重置，`width:100%` 加内边距的行会
    溢出菜单、行尾星标被 `overflow:hidden` 裁半颗；组件显式声明 border-box。
  - Windows 悬浮滚动条会压在行尾上，列表改用样式化的经典滚动条占位。
- 键盘导航只覆盖可见行（收起分组的行不参与），聚焦在分组头/底部按钮时方向键
  与 Enter 归该控件。

## 实现记录

- 2026-11-29 —— 交付 `plugins/dsh-model-favorites/` 2.1.2（desktop profile，
  tarball 打包真安装；profile 依赖为 `file:` tarball，`node_modules` 为真实目录）。
  当天走完三轮验收：接管重写（`priority: -1` + 子席位重声明）→ 用户验收提出
  星标被裁、ⓘ 气泡被盖、分组不可折叠、触发按钮缺分组名四个问题 → 按 asar 实查
  的层级表与 box-sizing 根因修复 → 用户验收通过。图标按 DSH 规范重画
  （36 viewBox、无底板、扁平三色系）。
