# Templates

These are the skill's default shapes. If a repository uses other Detail paths,
languages, or section names, keep its paths and adapt the same content rules.

## Short description

Pattern: benefit + exact entry point + essential limit/data fact. Plain text, two or three sentences.

Good example (English):

> Folds long user messages in chat to a configurable number of lines and puts a Show more control underneath. Set the line count under Settings → Session preferences → Long user messages; the choice stays in this browser.

Chinese counterpart:

> 把超长用户消息折叠为可配置的行数，并在下方显示「展开」控件。在「设置 → 会话偏好 → 长用户消息」里设置行数；该选择只保存在当前浏览器中。

Check: no Markdown, no links, no version numbers, no install command, exact UI labels, real gravity ("stays in this browser", not "synced").

## Detail — English

```markdown
# <title>

One paragraph: what it changes, where it appears, and the main benefit.

![Overview: <short description of what the image shows>](overview.png)

## Features

- ...

## Usage

- <exact entry point and labels>

## Limits and notes

- <prerequisites, data/network facts, failure behavior, off/uninstall effect>

## License

MIT
```

## Detail — Chinese

```markdown
# <中文标题>

一段话：改变了什么、出现在哪里、主要收益。

![概览：<图片内容简述>](overview.zh.png)

## 功能

- ...

## 用法

- <精确入口与界面标签>

## 限制与说明

- <前置条件、数据/网络事实、失败行为、关闭/卸载后的影响>

## 许可证

MIT
```

House-required headings: Features and License in English; 功能 and 许可证 in Chinese. Usage and Limits are optional. Keep one or two screens. No install commands, version ranges, relative links, raw HTML, or developer material.

## README skeleton

English headings (in order):

1. Title, optional badge, language switch, Overview image, summary
2. `## Requirements and compatibility`
3. `## Install`
4. `## Usage`
5. `## Settings` (optional)
6. `## Limits and data safety`
7. `## How it works`
8. `## Development checks` (optional)
9. `## Uninstall` (optional)
10. `## License`

Chinese headings (same order):

1. 标题、可选徽章、语言切换、Overview 图、摘要
2. `## 环境要求与兼容性`
3. `## 安装`
4. `## 使用`
5. `## 设置`（可选）
6. `## 限制与数据安全`
7. `## 工作原理`
8. `## 开发检查`（可选）
9. `## 卸载`（可选）
10. `## 许可证`

Language switch lines:

```markdown
English | [中文](README.zh.md)
[English](README.md) | 中文
```

Install command block in both READMEs:

```sh
dsh plugin --profile <profile> add <package>@<version>
```

## Overview image reference lines

```markdown
![Overview: <alt text>](overview.png)
![概览：<alt text>](overview.zh.png)
```

If the repository uses other document locations, declare those paths in `meta.detail` and keep the same content and structure.
