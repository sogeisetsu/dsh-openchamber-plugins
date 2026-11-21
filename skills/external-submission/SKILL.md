---
name: external-submission
description: Load before submitting an issue, PR, or security report to an external repository. Contains reporting channels, AI-generated content policies, and duplicate search requirements.
---

# external-submission

对外提交（issue/PR/安全报告）规则。

- 先读该仓库 SECURITY.md/CONTRIBUTING.md：报告渠道、是否接受 AI 生成内容、是否要求先开 discussion；安全问题走私密渠道；先 gh search issues 搜重复，优先在既有 issue 补实测。
- 具体仓库政策/反例写进对应项目级 AGENTS.md，不写死在全局。
