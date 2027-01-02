# 变更日志

本文件是仓库级的版本历史：**每个整仓版本发布了哪些 bundle 和用户级技能。**它是索引，不是发布说明。

中文 | [English](../CHANGELOG.md)

- 某次发布的正式说明——中英双语、英文在前——放在该 tag 的 GitHub Release 正文里，不在这里复制。
- 单个 bundle 的细节放在它自己的 `CHANGELOG.md`（目前只有
  [`plugins/dsh-git-operations/CHANGELOG.md`](../plugins/dsh-git-operations/CHANGELOG.md)）。
- 有两种 tag：`v<major>.<minor>.<patch>` 是整个仓库的快照，`dsh-<bundle>-v<version>`
  是某个 bundle 自己的版本。
- 日期取 tag 日期。版本号从 tag 里读（`git show v0.7.1:plugins/<bundle>/package.json`），绝不凭记忆手打。
- **变更**列把每个 bundle 与上一个 `v*` 发布里的版本比较。**未发布**部分的基线是最新的 `v*` tag：该发布里没有这个 bundle 时写 `**新增**`，版本没变时写 `—`。
  bundle 自己的 tag 不会重置基线。
- **总体更新内容**列汇总该 bundle 在这次发布里改了什么；未发布行用编号分条列出，编号条目之间用单个 `<br>` 分隔使每条另起一行，未变化的行写“无变化。”。
- 从 `v0.8.1` 起，每个发布条目包含**技能**小节，列出 `skills/` 下每个有变化的用户级技能（无变化时写“技能无变化。”）。技能没有单独的版本号或 Tag，因此该小节就是它们的版本历史；更早条目可以省略。
- 切发布时在同一个改动里补上条目，并把已经进了 `main` 的改动从**未发布**里挪出去。

## 未发布

尚未进入任何 `v*` tag。

| Bundle | 版本 | 变更 | 总体更新内容 |
| --- | --- | --- | --- |
| `dsh-ai-rename` | 0.2.17 | 0.2.16 → **0.2.17** | 1、重新翻译并精修中文 README 与 Detail 文档，使其与当前英文源一致；无运行时变化。 |
| `dsh-collapse-long-user-messages` | 0.1.23 | 0.1.22 → **0.1.23** | 1、重新翻译并精修中文 README 与 Detail 文档，使其与当前英文源一致；无运行时变化。 |
| `dsh-composer-draft-refine` | 0.5.7 | 0.5.6 → **0.5.7** | 1、重新翻译并精修中文 README 与 Detail 文档，使其与当前英文源一致；无运行时变化。 |
| `dsh-files-show-hidden` | 0.2.4 | 0.2.3 → **0.2.4** | 1、重新翻译并精修中文 README 与 Detail 文档，使其与当前英文源一致；无运行时变化。 |
| `dsh-git-operations` | 2.11.1 | 2.10.2 → **2.11.1** | 1、把压缩 spill 保留期改为可配置（默认 192 小时 / 8 天，覆盖用量报告默认的 168 小时窗口并留出 24 小时余量），并增加单文件（4 MiB）与总量（64 MiB）上限；超过单文件上限的原始输出直接返回，过期文件的删除仍为惰性（每小时至多一次），总量上限在每次 spill 写入时执行。<br>2、`git-usage-report` 分析器现在解析并显示生效的 spill 保留期与容量上限，支持 `--spill-retention-hours`，并列出不可读 spill 的可能原因（缺失、过期或因容量被驱逐、超大、非法或不在临时目录内），不做猜测。<br>3、把 `batchMax` 默认值从 4 提升到 8，并为超限的 `queries` / `chain` 拒绝附加可执行的拆分指引。<br>4、重新翻译并精修中文 README 与 Detail 文档，使其与当前英文源一致；无运行时变化。 |
| `dsh-large-text-paste` | 0.4.19 | 0.4.16 → **0.4.19** | 1、重新翻译并精修中文 README 与 Detail 文档，使其与当前英文源一致；无运行时变化。<br>2、把中英文「保留未发送的附件」的说明与信息提示重写为三段简短聚焦的文字，分别说明开关行为、不受影响的内容与刷新限制；中文文案改用「txt 文件」替代单独的「.txt」。 |
| `dsh-markdown-table-to-clipboard` | 0.6.4 | 0.6.3 → **0.6.4** | 1、重新翻译并精修中文 README 与 Detail 文档，使其与当前英文源一致；无运行时变化。 |
| `@sogeisetsu/dsh-mermaid` | 1.1.8 | 1.1.5 → **1.1.8** | 1、把输入框草稿图片附件接入可复用放大预览，粘贴的图片支持滚轮缩放、拖动平移与右键复制/保存，上传失败或被拒的缩略图仍保留原重试/提示行为。<br>2、Mermaid 图表在渲染中或渲染失败时禁用工具栏的「放大查看」按钮，并把该按钮的文字颜色调整为比「查看源码」更浅一档。<br>3、重新翻译并精修中文 README 与 Detail 文档，使其与当前英文源一致。 |
| `dsh-model-favorites` | 2.4.23 | 2.4.22 → **2.4.23** | 1、重新翻译并精修中文 README 与 Detail 文档，使其与当前英文源一致；无运行时变化。 |
| `dsh-selection-tools` | 0.5.65 | 0.5.58 → **0.5.65** | 1、通过 `UserTextRule` 与插槽节点，在已发送气泡的引用块之间以及最后一块与正文之间加入纯展示的细分割线；分割线不进入发给模型的文本，只在 `dsh-collapse-long-user-messages` 确实发生裁切（存在未展开的折叠按钮）时隐藏。<br>2、修复精确模型 id 含斜杠的固定 AI 模型（如 `nvidia/minimaxai/minimax-m3.1-flash`）：设置归一化与宿主请求解析现均接受结构化多段 id，设置更新也复用同一归一化规则，使选择器、持久化值与请求一致。<br>3、为固定 AI 模型增加 15 秒首包连接超时：超时即中止原请求并用当前对话的模型重试一次（发出 `fallback` 事件，最终 `done` 回显实际使用的模型），鉴权等其他 API 错误照常上报不回退；整体 120 秒流式超时不变。<br>4、当已下发 `off` 思考档但模型仍返回推理分片时，卡片改为合并显示一句「已请求 off，但模型仍返回了推理内容」（有推理 token 数时一并附上），不再分两行呈现看似矛盾的信息。<br>5、在已输入正文之后暂存评论时先补上所需的换行边界，使序列化出的 `> 引用` 块独立成行，发送后的气泡在正文与评论块之间显示分割线（紧跟在上一条评论 chip 之后时也不额外产生空行）。<br>6、重新翻译并精修中文 README 与 Detail 文档，使其与当前英文源一致。 |
| `dsh-style-switcher` | 1.20.0 | 1.19.9 → **1.20.0** | 1、为 ZCode 代码块在浅色（`#eaeaea`）与深色（`#242424`）下设置明显区别于页面画布的填充色，并为块级代码框加上细边框，行内代码仍保留自己的底色与描边。<br>2、在 ZCode 浅色下把模式选择器的简介文字提升为次级标签色，使其在菜单底色上清晰可读。<br>3、ZCode 下让输入框里的命令 chip、引用 chip 与可编辑的纯文本 `/skill` 引用都使用与已发送气泡中可点击 skill 标签相同的 `--dsw-alias-link` 强调色，使 `/skill` 在发送前后颜色一致；失效的小标签仍保留错误色。<br>4、重新翻译并精修中文 README 与 Detail 文档，使其与当前英文源一致。<br>5、通过宿主的 `conversation.hero.headline` HOC 槽为空白的独立新会话标题加入随外观切换的 slogan：十五套外观渲染本地化 slogan，极简、蓝与护眼保留 DSH 官方标题；GitHub、VS Code、Claude、IBM 与 ZCode 保留各自官方原文（ZCode 同时有官方中文），其余语种均为文学化非官方译写，OpenCode 与九套世界型外观的文案为原创。<br>6、加入 slogan 标题结尾不收标点（问号与感叹号除外）的规则，扩展 `check-copy` 加以校验，并为 1.20.0 刷新 README、Detail、元数据和变更日志。 |
| `dsh-summary-command` | 2.1.12 | 2.1.11 → **2.1.12** | 1、重新翻译并精修中文 README 与 Detail 文档，使其与当前英文源一致；无运行时变化。 |

### 技能

- `write-plugin-docs` —— 新增面向 DSH 的插件文档技能，覆盖双语简介、Detail（Overview）页、README、16:9 Overview 图与包元数据，并附带零依赖校验脚本。
- `translate-zh-en` —— 新增简洁的中英双向翻译技能：译意不译句、目标语要地道、保留语气与代码术语，并附简短对照示例。

## v0.8.2 — 2026-12-31

本次发布为全部十二个 bundle 补齐中英双语三层文档：本地化的插件简介、带 16:9
Banner 图的 Detail 页 Overview、中英文 README，并刷新安装命令版本号与各 npm
包的 homepage。`dsh-selection-tools` 同时修复了单词卡与翻译卡的目标语言选择问题，为单词卡增加目标语言选择，明确机器翻译与 AI 翻译的分区，调整「重译」按钮位置，并刷新中英文 Overview 图片。`verification-planning` 技能精简了描述以符合技能目录长度上限。

| Bundle | 版本 | 变更 | 总体更新内容 |
| --- | --- | --- | --- |
| `dsh-ai-rename` | 0.2.16 | 0.2.15 → **0.2.16** | 1、补齐中英双语三层文档（插件简介、Detail 详情页、README），并刷新安装命令版本号；无运行时变化。 |
| `dsh-collapse-long-user-messages` | 0.1.22 | 0.1.21 → **0.1.22** | 1、补齐中英双语三层文档（插件简介、Detail 详情页、README），并刷新安装命令版本号；无运行时变化。 |
| `dsh-composer-draft-refine` | 0.5.6 | 0.5.5 → **0.5.6** | 1、补齐中英双语三层文档（插件简介、Detail 详情页、README），并刷新安装命令版本号；无运行时变化。 |
| `dsh-files-show-hidden` | 0.2.3 | 0.2.2 → **0.2.3** | 1、补齐中英双语三层文档（插件简介、Detail 详情页、README），并刷新安装命令版本号；无运行时变化。 |
| `dsh-git-operations` | 2.10.2 | 2.10.1 → **2.10.2** | 1、新增 `docs/DETAIL.md` 与 `docs/DETAIL.zh.md`，并把 `meta.detail` 指向它们；补齐中英双语三层文档并刷新安装命令版本号；无运行时变化。 |
| `dsh-large-text-paste` | 0.4.16 | 0.4.15 → **0.4.16** | 1、补齐中英双语三层文档（插件简介、Detail 详情页、README），并刷新安装命令版本号；无运行时变化。 |
| `dsh-markdown-table-to-clipboard` | 0.6.3 | 0.6.2 → **0.6.3** | 1、补齐中英双语三层文档（插件简介、Detail 详情页、README），并刷新安装命令版本号；无运行时变化。 |
| `@sogeisetsu/dsh-mermaid` | 1.1.5 | 1.1.4 → **1.1.5** | 1、补齐中英双语三层文档（插件简介、Detail 详情页、README），并刷新安装命令版本号；无运行时变化。 |
| `dsh-model-favorites` | 2.4.22 | 2.4.21 → **2.4.22** | 1、补齐中英双语三层文档（插件简介、Detail 详情页、README），并刷新安装命令版本号；无运行时变化。 |
| `dsh-selection-tools` | 0.5.58 | 0.5.52 → **0.5.58** | 1、补齐中英双语三层文档（插件简介、Detail 详情页、README），并刷新安装命令版本号。2、修复在翻译卡片中从挂载到 body 的菜单选择目标语言时卡片立即关闭的问题。3、单词卡增加目标语言选择，非中文目标走机器翻译，AI 翻译跟随所选语言。4、明确单词卡机器翻译与 AI 翻译的界面分区：目标语言选择移入「机器翻译」区块，AI 翻译单独一行。5、将句子卡的「重译」按钮移入「机器翻译」标题行，与目标语言、复制并列，并移除 AI 结果后残留的空操作行。6、用新版单词卡翻译界面刷新中英文 Overview 图片。 |
| `dsh-style-switcher` | 1.19.9 | 1.19.8 → **1.19.9** | 1、补齐中英双语三层文档（插件简介、Detail 详情页、README），并刷新安装命令版本号；无运行时变化。 |
| `dsh-summary-command` | 2.1.11 | 2.1.10 → **2.1.11** | 1、补齐中英双语三层文档（插件简介、Detail 详情页、README），并刷新安装命令版本号；无运行时变化。 |

### 技能

`dsh-skills-0.8.2.tar.gz` 中的变更：

- `verification-planning` —— 精简技能目录描述以符合长度上限，保留证据路径指引与触发词。

## v0.8.1 — 2026-12-29

本次补丁发布收尾 DSH 0.4.0-rc.2 兼容审计：把所有 bundle 的 DSH 要求收紧为
`^0.4.0-rc.1`（0.4.x 系列），README 徽章同步为 `0.4.x (>=0.4.0-rc.1)`，并修复四个用户级技能（见下文）。插件运行时代码未变。

| Bundle | 版本 | 变更 | 总体更新内容 |
| --- | --- | --- | --- |
| `dsh-ai-rename` | 0.2.15 | 0.2.14 → **0.2.15** | 1、把 `engines.dsh` 收紧为 `^0.4.0-rc.1`，并同步 README 兼容徽章与要求；无运行时变化。 |
| `dsh-collapse-long-user-messages` | 0.1.21 | 0.1.20 → **0.1.21** | 1、把 `engines.dsh` 收紧为 `^0.4.0-rc.1`，并同步 README 兼容徽章与要求；无运行时变化。 |
| `dsh-composer-draft-refine` | 0.5.5 | 0.5.4 → **0.5.5** | 1、把 `engines.dsh` 收紧为 `^0.4.0-rc.1`，并同步 README 兼容徽章与要求；无运行时变化。 |
| `dsh-files-show-hidden` | 0.2.2 | 0.2.1 → **0.2.2** | 1、把 `engines.dsh` 收紧为 `^0.4.0-rc.1`，并同步 README 兼容徽章与要求；无运行时变化。 |
| `dsh-git-operations` | 2.10.1 | 2.10.0 → **2.10.1** | 1、把 `engines.dsh` 收紧为 `^0.4.0-rc.1`，并同步 README 兼容徽章与要求；无运行时变化。 |
| `dsh-large-text-paste` | 0.4.15 | 0.4.14 → **0.4.15** | 1、把 `engines.dsh` 收紧为 `^0.4.0-rc.1`，并同步 README 兼容徽章与要求；无运行时变化。 |
| `dsh-markdown-table-to-clipboard` | 0.6.2 | 0.6.1 → **0.6.2** | 1、把 `engines.dsh` 收紧为 `^0.4.0-rc.1`，并同步 README 兼容徽章与要求；无运行时变化。 |
| `@sogeisetsu/dsh-mermaid` | 1.1.4 | 1.1.3 → **1.1.4** | 1、把 `engines.dsh` 收紧为 `^0.4.0-rc.1`，并同步 README 兼容徽章与要求；无运行时变化。 |
| `dsh-model-favorites` | 2.4.21 | 2.4.20 → **2.4.21** | 1、把 `engines.dsh` 收紧为 `^0.4.0-rc.1`，并同步 README 兼容徽章与要求；无运行时变化。 |
| `dsh-selection-tools` | 0.5.52 | 0.5.51 → **0.5.52** | 1、把 `engines.dsh` 收紧为 `^0.4.0-rc.1`，并同步 README 兼容徽章与要求；无运行时变化。 |
| `dsh-style-switcher` | 1.19.8 | 1.19.7 → **1.19.8** | 1、把 `engines.dsh` 收紧为 `^0.4.0-rc.1`，并同步 README 兼容徽章与要求；无运行时变化。 |
| `dsh-summary-command` | 2.1.10 | 2.1.9 → **2.1.10** | 1、把 `engines.dsh` 收紧为 `^0.4.0-rc.1`，并同步 README 兼容徽章与要求；无运行时变化。 |

### 技能

`dsh-skills-0.8.1.tar.gz` 中的变化：

- `handoff-review` —— 移除已删除的 `subagent` `cwd` 参数。
- `deepwork` —— 移除已删除的 Workflow 能力，并把 `create_worktree` 改为 `enter_worktree`。
- `verification-planning` —— 把 `create_worktree` 改为 `enter_worktree`。
- `install-review` —— 解析当前 DSH 的 Node 可执行文件，不再硬编码安装路径。

## v0.8.0 — 2026-12-28

十二个 bundle 现已全部通过 GitHub OIDC 可信发布到 npm，并全部适配
DSH 0.4.0，汇总了 `v0.7.2` 以来的修复与功能：`dsh-git-operations` 新增
Windows 沙箱访问供给，各设置页改用宿主原生控件，
`dsh-markdown-table-to-clipboard` 增加精确轮次用时与整段回答图片复制，
`@sogeisetsu/dsh-mermaid` 提供可复用的图片/图表预览。共十三个资产：每个
bundle 一个 tarball，外加 `dsh-skills-0.8.0.tar.gz`。

| Bundle | 版本 | 变更 | 总体更新内容 |
| --- | --- | --- | --- |
| `dsh-ai-rename` | 0.2.14 | 0.2.8 → **0.2.14** | 1、AI 重命名现在可在回复仍在进行时使用刚发送的用户消息：末尾轮次只要已有用户或助手文本，不再需要 `turn/end`，状态探测与提示也同步接受该轮次；<br>2、修复 fenced 代码块标题误把开头代码围栏行当成标题；<br>3、locale 注册移入 `ctx.effect` 托管清理；<br>4、合并去重结果通知与槽位注册辅助函数，修正重试次数统计并清理死代码；<br>5、通用维护：npm 发布 manifest 准备、DSH 0.4.0 兼容元数据、图标统一、MIT 页脚、审计清理。 |
| `dsh-collapse-long-user-messages` | 0.1.20 | 0.1.12 → **0.1.20** | 1、新增 `/goal` 命令气泡折叠（普通对话与 goal 续跑轮次均生效）；<br>2、修复省略号被重复测量导致每次重同步右移；<br>3、去重翻译器查找与 DOM 扫描记录；<br>4、ⓘ 按钮改用宿主自带的 Information 按钮：ghost 20px 按钮配 11px 宿主题 info 图标与 portal 到 body 的 tooltip 气泡（悬停 300ms 打开、点击钉住、Escape/Tab/点击外部关闭）；<br>5、把「长用户消息折叠」行移到「会话偏好」（`settings.general.group.display.item`，order 14），并把折叠行数原生下拉换成宿主偏好行菜单式下拉（带选中勾和键盘导航）；<br>6、通用维护：npm 发布 manifest 准备、DSH 0.4.0 兼容元数据、图标统一并重绘折叠图标、MIT 页脚、审计清理。 |
| `dsh-composer-draft-refine` | 0.5.4 | 0.1.1 → **0.5.4** | 1、新增改写风格设置（保守润色默认/扩展需求），按钮提示显示当前风格；<br>2、支持读取图片（当前草稿优先、最近人类消息随行，最多 2 张且不占文本预算）；<br>3、工具上下文按草稿匹配最近 8 轮，并附脱敏 `command:`/`path:` 调用信息；<br>4、提示约束禁止“最佳实践”式扩写，完善会话折叠、6000 字符预算、模型路由与最低 reasoning effort 选择；<br>5、上报上下文用量/截断/错误及可重试 `context-error`；<br>6、状态提示改为锚定按钮上方的半透明浮层，撤销/描述文案更新；<br>7、把「草稿优化风格」移到「交互与快捷键」（`settings.general.group.interaction.item`，order 32），声明 settings-general 客户端依赖，并把原生下拉换成宿主偏好行菜单式下拉（带选中勾和键盘导航）；<br>8、通用维护：npm 发布 manifest 准备、DSH 0.4.0 兼容元数据、图标统一、MIT 页脚、审计清理。 |
| `dsh-files-show-hidden` | 0.2.1 | 0.1.5 → **0.2.1** | 1、新增“折叠全部文件夹”按钮（文件页头部与文件预览旁文件树搜索栏，位于隐藏文件眼睛按钮后），倒序折叠全部展开目录，无展开项时不动作且不提供展开全部；<br>2、修复 StrictMode 重放 effect 时 `aliveRef` 未重置；<br>3、共用两个眼睛图标的轮廓路径；<br>4、通用维护：npm 发布 manifest 准备、DSH 0.4.0 兼容元数据、图标统一、MIT 页脚、审计清理。 |
| `dsh-git-operations` | 2.10.0 | 1.4.3 → **2.10.0** | 1、新增 Windows 沙箱访问供给（`workspaceProvisioning` 默认 `auto`）与 linked worktree 外部 Git 目录 ACL/Low 标签修复，修复引擎补查目录写权限；<br>2、新增 `windows-workspace-write-repair` 技能与 `workspaceLabelRepair`（`detect`/`auto`/`off`）配置，支持一次性 `sandbox_permissions`/`justification` 提权；<br>3、网络/代理：懒解析代理、移除硬编码默认代理、`fetch`/`ls-remote` 临时失败可重试、独立或 chain 尾部 `push` 非破坏性重试一次、破坏性 `push` 不重试也不探测代理；<br>4、chain 尾部 `push` 以独立凭据调用，输出压缩 2.0.0 改为默认开启并新增 per-call `compact`（breaking）；<br>5、`chainMax` 默认 4→8、batch/chain 可配 1–8，Windows `args` 直接 argv 快路径，chain 允许安全 `branch -d`；<br>6、只读 `queries` 扩展更多命令与 `branch`/`tag` 过滤（含紧凑 `git tag -n`、`--contains=` 等），拒绝 `cat-file --batch*`、`blame --contents`、`ls-files -X/--exclude*` 等越权读取；<br>7、失败提示/标记改为英文且仅在失败时输出，路由提示精简；`git-usage-report` 增加压缩、push 代理重试与链尾 push 统计并支持当前 `compactOutput`/spill 估算；<br>8、修复一侧 refspec 本地路径误判、远程 URL 解析/60 秒缓存、代理探测失败不再缓存、chain 尾 push 超时/启动失败状态、扩展 `log` 压缩误压与 diff hunk 边界等问题；<br>9、拆分为 17 个 `lib/` 模块，补充组件本地化元数据与命名，提示词成本约 1993→1398 token；<br>10、通用维护：npm 发布 manifest 准备、DSH 0.4.0 兼容元数据、图标统一并补 `icon` 字段、MIT 页脚、审计清理；<br>11、缓存命中时跳过标签修复与 linked-worktree 预配置的额外 Host 子进程；支持命名远端 `ls-remote` 与 `push --repo` 的凭据解析、上游远端名缓存、链尾 push 重试凭据复用；`queries` 与 `chain` 本地段支持直接 argv 执行，并加入输出脱敏快路径。 |
| `dsh-large-text-paste` | 0.4.14 | 0.4.8 → **0.4.14** | 1、无独立功能变化，简化预览与选项按钮等冗余条件/渲染辅助函数；<br>2、补充安装说明、修正“保留对话”的附件范围说明，并将 `engines.dsh` 下限对齐到 `>=0.3.0-rc.1`；<br>3、ⓘ 按钮改用宿主自带的 Information 按钮：ghost 20px 按钮配 11px 宿主题 info 图标与 portal 到 body 的 tooltip 气泡（悬停 300ms 打开、点击钉住、Escape/Tab/点击外部关闭）；<br>4、把「大段粘贴」「大段文字阈值」移到「交互与快捷键」（`settings.general.group.interaction.item`，order 30–31），把「保留未发送的附件」移到「会话偏好」（`settings.general.group.display.item`，order 31）；两处粘贴原生下拉均换成宿主偏好行菜单式下拉（带选中勾和键盘导航）；<br>5、通用维护：npm 发布 manifest 准备、DSH 0.4.0 兼容元数据、图标统一、MIT 页脚、审计清理。 |
| `dsh-markdown-table-to-clipboard` | 0.6.1 | 0.1.1 → **0.6.1** | 1、表格新增 PNG 图片复制按钮，并将 Markdown/PNG 复制按钮扩展到右侧 Markdown 预览；<br>2、新增回答底部操作：显示与 Chat 头一致的轮次用时（点击分解模型/首 token/生成/工具/其他时间），整段最终回答复制为 PNG；<br>3、新增 `hide-message-feedback` 组件与「会话偏好」设置开关（默认关闭、`localStorage` 保存）；<br>4、新增 `markdown-table-linebreaks` 组件：把助手回复和右侧 Markdown 预览表格单元格中的字面 `<br>`/`<br/>`/`<br />` 渲染为换行，跳过行内代码/预格式化文本/按钮/工具条，卸载时精确恢复，并在复制 Markdown、表格 PNG、回答 PNG 中保留换行；<br>5、拆分为四个组件（`markdown-table-to-clipboard`、`answer-footer`、`hide-message-feedback`、`markdown-table-linebreaks`），并将 `client.js` 拆为 10 个有序 `src/` 分片；<br>6、修复回答 PNG 因 blob URL 污染 canvas 失败（改用 base64 data URL），以及用时分解舍入与未记录行显示；<br>7、复制按钮显示 spinner、增加输出速度行、图片内联代码/文件链接自适应，并给用时加上时钟图标与“用时/Duration”标签；<br>8、回答用时改为从持久 `assistant/attempt`、`assistant/message` 事件流重建首 token/生成时间（DSH 0.4 兼容）；<br>9、把「回答的点赞与点踩」移到「会话偏好」（`settings.general.group.display.item`，order 16）；<br>10、通用维护：npm 发布 manifest 准备、DSH 0.4.0 兼容元数据、图标统一（含 `hide-feedback` 重绘）、MIT 页脚、审计清理。 |
| `@sogeisetsu/dsh-mermaid` | 1.1.3 | 1.0.1 → **1.1.3** | 1、包名改为 `@sogeisetsu/dsh-mermaid`（无 scope 名被占用），bundle 目录与行 id 保持 `dsh-mermaid`；<br>2、修复预览更新/清理（旧图移除、过期异步渲染不覆盖、分离预览释放 observer/timer、PNG 导出撤销 blob URL）；<br>3、抽出可复用预览面与图表/图片 viewer（滚轮缩放、拖拽平移、Esc/遮罩/关闭按钮退出）；<br>4、打开后的预览支持右键复制/导出，关闭状态右键可复制、缩放、保存 SVG/PNG；<br>5、普通图片可在同一预览面打开（右侧 Markdown 预览、聊天 Markdown、附件缩略图），支持复制/缩放/保存 PNG，失败显示 toast，链接内图片与拖拽手势交给宿主；<br>6、`client-body.js` 拆为 12 个有序分片，`build.mjs` 支持 `--check` 并拒绝未注册源文件，适配 DSH 0.4 内容字体变量改名，补预览测试与 README 打包/安装/详情说明；<br>7、通用维护：npm 发布 manifest 准备、DSH 0.4.0 兼容元数据、图标统一并补 `icon` 字段、MIT 页脚、审计清理。 |
| `dsh-model-favorites` | 2.4.20 | 2.4.2 → **2.4.20** | 1、恢复 provider 模型 badge（`label` 槽位无贡献时回退渲染 `model.badge`，菜单行保留、触发按钮不显示）；<br>2、thinking chip 在所有悬停行与触摸行显示，thinking 记忆仅在成功选择后写入、Default 清除且不恢复隐藏 `off` 级别；<br>3、审计修复：键盘/IME/焦点、部分 provider 失败提示、seat 冲突降级、`modelDirectories` 服务门控、Host 路由 8 秒超时与缓存；<br>4、滚轮滚动改为缓动半速并在组顶 detent 停留，sticky 标签与首个模型对齐，分组标签改 600 字重；<br>5、修复后台 catalog 刷新的加载面板闪烁（仅冷启动无分组时显示加载器），搜索要求普通词连续匹配、仅辅音缩写可跨词匹配；<br>6、声明并渲染 DSH 0.4 的 `conversation.input.model.teamIcon` 子槽位（Agent Teams 指示器，依据 `agentTeam` projection）；<br>7、`client.js` 拆为 21 个有序分片，抽取共享存储列表解析器并去重存储/监听器/面板键处理；<br>8、把「记住思考档位」移到「会话偏好」（`settings.general.group.display.item`，order 32），并声明 settings-general 客户端依赖；<br>9、通用维护：npm 发布 manifest 准备、DSH 0.4.0 兼容元数据、图标统一、MIT 页脚、审计清理。 |
| `dsh-selection-tools` | 0.5.51 | 0.5.25 → **0.5.51** | 1、翻译寻路：新增 MyMemory 为首个自动 provider（无需密钥、500 字符分段、失败/配额耗尽回退 Bing/Google），整次超时 32 秒、单 provider 尝试 10 秒，并可跳过卡住的 provider 回退 Google；<br>2、翻译运行中可切换目标语言（重启机器翻译），AI 翻译头/设置模型按钮显示 provider + 模型显示名，带翻译 spinner、MyMemory 来源标签，手选 MyMemory 引擎重载后保持；<br>3、交互修复：ghost comment 行点击 × 立即重渲染、移除失败不误屏蔽 id，评论块末尾改为三个换行避免合并，支持文件链接文本/混合选区/右侧 Markdown 预览翻译并在宿主选择栏激活时让出；<br>4、清理：去重请求解析/超时包装/AI 结果映射/UI 辅助函数，移除过期路由鉴权与 `connection` inject 依赖及旧 `viaBing`/`viaGoogle` 文案，模型选择器滚动时固定 provider 分组标题；<br>5、文档与插件描述重构，补充文件预览翻译、链接选区、验证状态、模块布局等说明；<br>6、GPL-3.0 字典许可合规：附带完整 GPL-3.0 文本、包许可改为 `MIT AND GPL-3.0-only`、更新 `THIRD-PARTY-NOTICES.md`，仅 `client.dictionary.js` 为 GPL-3.0-only；<br>7、设置页里的 ⓘ 按钮改用宿主自带的 Information 按钮：ghost 20px 按钮配 11px 宿主题 info 图标与 portal 到 body 的 tooltip 气泡（悬停 300ms 打开、点击钉住、Escape/Tab/点击外部关闭）；<br>8、设置页的下拉（引用模式、口音、引擎、目标语言）与结果卡片的目标语言下拉均改用宿主偏好行菜单式下拉（带选中勾和键盘导航）；<br>9、通用维护：npm 发布 manifest 准备、DSH 0.4.0 兼容元数据、图标统一、MIT 页脚、审计清理。 |
| `dsh-style-switcher` | 1.19.7 | 1.9.7 → **1.19.7** | 1、以 IBM look 替换 Terminal look（Carbon 调色板、IBM Plex 字体、Fluent 风格设置面板、文本安全状态色），旧 `terminal` 选择回退默认；<br>2、Neon look 光晕漂移与路径随机化、浅色配色与内联代码 chip 修正，修复发送闪烁及 thinking 标题黑条/玻璃条/重叠；<br>3、字体选择 UI：每槽位一个选择器、连字支持实测、系统字体路由与子路径挂载修复、字体链展示、终端预览使用终端字体；<br>4、自定义字体与 DSH 字体设置解耦（接口/正文/标题/代码槽位 CSS-only，终端仍由 Settings 控制），自定义字体改为前置叠加而非替换；<br>5、标题字体拆分为正文标题与会话标题，增加会话标题字重控制和实时预览，迁移旧 v5 heading picks；<br>6、各 look 改用 per-slot 字体栈并在 CDN 加载未打包字体（中文等宽 Sarasa Mono SC、Noto Serif/Source Serif 500/600 等），替换/移除 TeX Gyre Heros、Nimbus Sans L、DM Sans 等，字体与美术资源整理到 `fonts/`、`artwork/`；<br>7、样式卡预览与拆分选择器圆点改由有效 token 表派生，修正 Claude/ZCode 暗色表面与引用色（Claude 右侧预览栏仅打开时 `#1c1c1b`、ZCode 对话 `#1b1b1b`），并刷新 DSH 0.4 host token 快照；<br>8、IBM look 补真实 IBM Plex Sans 700（Markdown h1–h3）、柔化浅色调色板/细线，并保留 Noto Sans SC 作为中文回退；<br>9、设置里的 ⓘ 按钮改用宿主自带的 Information 按钮：ghost 20px 按钮配 11px 宿主题 info 图标与 portal 到 body 的 tooltip 气泡（悬停 300ms 打开、点击钉住、Escape/Tab/点击外部关闭）；<br>10、字重下拉改用宿主偏好行菜单式下拉（带选中勾和键盘导航）；<br>11、通用维护：npm 发布 manifest 准备、DSH 0.4.0 兼容元数据、图标统一、MIT 页脚、审计清理。 |
| `dsh-summary-command` | 2.1.9 | 2.1.4 → **2.1.9** | 1、合并 `/summary` token 匹配器并预先编译命令正则；<br>2、移除冗余 `services.locale` 缓存字段并合并不可用/错误返回路径；<br>3、将 `/summary` 菜单图标改为本地内联 `SummaryGlyph` SVG，去掉对官方 primitives 包的运行时导入；<br>4、补充 token 匹配与安装/卸载/详情文档，并将 `engines.dsh` 下限对齐到 `>=0.3.0-rc.1`；<br>5、通用维护：npm 发布 manifest 准备、DSH 0.4.0 兼容元数据、图标统一、MIT 页脚、审计清理。 |

- 四个带设置帮助标记的插件（`dsh-large-text-paste` 0.4.14、
  `dsh-collapse-long-user-messages` 0.1.20、`dsh-selection-tools` 0.5.51、
  `dsh-style-switcher` 1.19.7）改用宿主自带的 Information 按钮：20px ghost
  按钮配 11px 宿主 info 图标，外包一个 portal 到 body 的 tooltip（悬停 300ms
  或键盘聚焦打开、点击钉住、Escape/Tab/点击外部关闭）。
- 通用设置里的插件项按功能归栏：`dsh-large-text-paste` 0.4.14 把「大段粘贴」与「大段文字阈值」放进「交互与快捷键」，把「保留未发送的附件」放进「会话偏好」；`dsh-collapse-long-user-messages` 0.1.20、`dsh-model-favorites`
  2.4.20 与 `dsh-markdown-table-to-clipboard` 0.6.1 的行放进「会话偏好」；
  `dsh-composer-draft-refine` 0.5.4 把「草稿优化风格」放进「交互与快捷键」。
- `dsh-large-text-paste` 0.4.14、`dsh-collapse-long-user-messages` 0.1.20、
  `dsh-composer-draft-refine` 0.5.4、`dsh-selection-tools` 0.5.51（设置页与结果卡片）以及 `dsh-style-switcher` 1.19.7（字重）里的原生 `<select>`
  全部换成宿主偏好行菜单式下拉（选择器胶囊 + portal 菜单，选中行带勾并可键盘导航）。
- `dsh-ai-rename` 0.2.14 在回复结束前就能用刚发送的用户消息生成标题：末尾轮次只要有用户或助手文本，就不必等 `turn/end`，因此模型仍在流式输出时菜单动作不会再被禁用。
- `dsh-style-switcher` 1.19.5 为 IBM 外观补上真正的 IBM Plex Sans 700（用于
  Markdown h1–h3）并柔化浅色配色：对话画布改为紧贴白色侧栏的 `#fafafa`，第 2/3 层降到 `#f4f4f4`/`#ebebeb`，浅色模式的细线与选中外观描边也更柔和。
- `dsh-markdown-table-to-clipboard` 0.6.0 新增 `markdown-table-linebreaks`
  组件，把助手回复和侧边栏 Markdown 预览里表格单元格中的字面 `<br>`、`<br/>`
  与 `<br />` 标记渲染为换行。它会跳过行内代码、预格式化文本、按钮和插件自己的工具条；清理时精确恢复被改写的文本；把单元格复制为 Markdown 时写回 `<br>`；并在表格
  PNG 与复制出的回答图片里按换行拆行。插件包现在声明四个组件行。
- 全部 12 个 bundle 为 DSH 0.4.0 兼容元数据更新做 patch 版本号提升：
  `engines.dsh` 迁到每个 manifest 的顶层（原先嵌套在 DSH 不读的 `dsh.engines`
  下），声明 `>=0.4.0-rc.1`，DSH 0.4.0-rc.1 会在安装或激活插件时校验它。运行时代码未变；各插件 README 新增 `DSH compatible | 0.4.0-rc.1` 徽章，并改为声明需要 DSH `>=0.4.0-rc.1`。
- `dsh-git-operations` 2.9.6 在只读 `queries` 白名单中接受紧凑写法
  `git tag -n<数字> <模式>`，以及内联的 `--contains=`、`--no-contains=`、
  `--merged=`、`--no-merged=` 过滤参数；格式错误的 `-n...` 与改动/删除/签名
  tag 的参数仍会被拒绝。
- `dsh-git-operations` 2.9.5 不再把 `push`、`fetch`、`pull`、`ls-remote`
  仓库参数之后的单边 refspec 当成后台本地路径。带 `refs/tags/...` 或
  `refs/heads/...` 的非破坏性 push 遇瞬时网络失败时，会重新通过可用代理自动重试一次，并输出正常的重试标记与检测到代理的提示；本地路径仓库仍保持本地传输分类。
- `dsh-model-favorites` 2.4.17 把模型目录徽章移出输入框触发按钮：按钮只显示提供商、模型名与思考档位，菜单行继续在模型名后显示 OpenCode Go 的额度倍率、
  `Free` 等提供商徽章。
- `dsh-model-favorites` 2.4.16 恢复选择器里的提供商模型徽章：
  `conversation.input.model.label` 没有贡献时，回退会在模型名旁渲染模型目录的
  `model.badge`（按当前语言解析并沿用官方 Tag 色调）——触发按钮里徽章在模型名前，菜单行里在模型名后。OpenCode Go 0.7 起通过 `model.badge` 发布额度倍率与
  `Free`，所以这些标记重新可见，选择器内无需计算额度。
- `dsh-markdown-table-to-clipboard` 0.5.7 在复制按钮工作时显示旋转图标，在用时明细中加入输出速度行（如 `45 tok/s`；每个模型步骤都上报输出 token
  时显示），并让复制出的回答图片里行内代码胶囊和文件链接按钮按内容自适应宽高，长文件名和链接不再被挤到框外换行。
- `dsh-composer-draft-refine` 0.5.2 将插件页简介缩短为一句话，并把说法改为
  “只改写输入框里的文字，不会替你发送消息”；README 与 DETAIL 里的详细说明保持不变。
- `dsh-composer-draft-refine` 0.5.0 让工具上下文指向正确的操作：工具/命令摘要会从最近 8 轮中按草稿里的路径、标识符、数字与短语挑选最相关的带工具输出轮次（打平或无匹配时取最新一轮），每个工具组增加一行来自调用参数的脱敏 `command:`/`path:` 说明；1,200 字符摘要上限与 6,000 字符文本预算保持不变。
- `dsh-composer-draft-refine` 0.4.0 在优化时读取图片：当前草稿里的图片附件通过会话服务读取，最近人类消息里的图片也会参考，每次最多附带 2 张图片
  （草稿图片优先），它们作为独立内容块发送，不占 6,000 字符文本预算。只有解析出的模型路由声明 `image` 输入模态时才附带图片。删除“裁剪上下文”
  提示，并重写状态文案，明确草稿是否改动以及下一步怎么做。
- `dsh-composer-draft-refine` 0.3.0 新增「设置 → 通用 → 草稿优化风格」，提供两种改写风格：**保守润色**（默认，沿用原有行为）与**扩写需求**
  （补全与任务相关的范围、执行要求与期望产出，但不擅自引入技术栈）。风格随每次请求发送，缺失或未知值回退到保守润色；输入框不新增控件，按钮悬停提示显示当前风格。
- `dsh-composer-draft-refine` 0.2.4 将短暂的状态与错误提示从输入框工具栏移到星星/撤销按钮正上方的独立固定气泡（挂到页面 body），反馈出现在用户刚点击的位置附近，同时避免挤占输入区宽度；上下文裁剪提示也改用同一气泡。气泡沿用
  Host 菜单的磨砂色相，但把不透明度降到约 37%（深色）/ 41%（浅色）并改用更轻的
  14px 背景模糊与半透明描边，让下方草稿透出来；3 秒后自动消失。
- `dsh-composer-draft-refine` 0.2.0 让改写严格锚定草稿与近期对话：中英文系统提示词禁止按「最佳实践」扩展范围（不新增技术栈、框架、非功能需求、测试类型或覆盖面），并附正反例。模型路由只取自 `assistant/message` 与
  `request/header`，仅当该模型公布推理档位时显式传入最低一档，否则省略该字段以沿用适配器默认值。会话折叠保留正在进行的一轮与已完成轮（只有
  `turn/end` 的 `reason.kind === 'completed'` 才归档），只读取最终助手消息里的文本块并跳过影子替换事件，按新到旧分配 6,000 字符预算并做确定性的线索保留摘录，另加独立上限的脱敏工具/命令输出摘要。成功响应返回 `contextUsed`、
  `contextTruncated` 与 `contextError`；非 `NOT_FOUND` 的读取失败返回可重试的
  `context-error` 与对应中英文状态提示，上下文被裁剪时显示短暂状态提示。
- `dsh-files-show-hidden` 0.2.0 新增「折叠所有文件夹」按钮，对齐 OpenChamber
  文件树唯一的折叠全部动作（没有展开全部）：文件页里位于头部眼睛开关之后，文件预览旁则通过 portal 注入文件树搜索栏。按钮先按文档顺序折叠最后一个展开行（它不可能是其他展开行的祖先），这样重新打开上层目录时不会恢复子目录的展开状态。
- `dsh-git-operations` 2.6.0 新增 Windows 沙箱访问预配置（`workspaceProvisioning`，默认 `"auto"`）：受限 Git 命令执行前检查工作区根目录上的有效
  `WRITE_DAC`/`WRITE_OWNER`，仅当缺少这些有效权限会阻断 DSH 工作区授权时，为当前用户在该目录补 FullControl；对 linked worktree，把工作区能力 ACE、环境删除拒绝项与 Low 标签扩展到工作区外的 Git 目录及其已有非对象子项
  （DSH #9559）。随包修复引擎与技能通过共享 PowerShell helper 一并检查目录写入权限，沙箱路径提示也会指出 linked-worktree Git 目录与有效权限前提；工具 schema 也支持经 Host 审批的一次性 `sandbox_permissions` +
  `justification` 提权重试。
- `dsh-git-operations` 2.7.0 修复网络超时与 chain 末尾 push 失败提示：超时的网络命令（仅限非本地 `NETWORK_COMMANDS`）即使没有重试也会显示带代理来源的代理提示，本地命令超时则不会；`ls-remote` / `fetch` 的重试说明按最终结果状态而非输出文本生成；`TLS connect error`、`unexpected eof while reading`
  与 `curl 35` / `curl 56` 归入瞬时网络失败，证书校验错误被排除且不会重试；
  chain 末尾 `push` 失败或超时会计入失败，并说明本地步骤已生效、远端状态未确认，重试前应先只读检查远端引用；若 push 根本没有启动，远端未改变。
- `dsh-git-operations` 2.8.0 让独立 push 和 chain 末尾 push 在瞬时网络失败后、存在可用代理时自动重试一次：复用 `args` 中已有的显式代理（或新增的链级单次 `pushProxy`）一次，否则使用 `fallbackProxy` /
  `DSH_GIT_FALLBACK_PROXY` 或系统代理（环境变量、Windows WinINet）；
  `systemProxy: false` 可跳过系统探测，失败的探测不再缓存。没有可用代理时保留第一次错误并在提示中说明未重试；本地步骤不会重跑，凭据仍只作用于
  push。重试后的 push 输出稳定的 `[push-retry: …]` 行，注明代理来源与结果
  （重试仍失败时用 `[first-push-attempt: …]` 保留第一次错误），网络提示不再要求手工添加 `-c http.proxy=...` 前缀；随包使用报告新增独立 push 代理前缀占比、链尾 push 次数，以及自动重试次数与成功率。
- `dsh-git-operations` 2.9.0 不再自动重试破坏性 push：独立 `push` 或
  `chain` 末尾 `push` 带 `--force`/`-f`、任意 `--force-*`、`--delete`/`-d`、
  `--mirror`、`--prune`，或 `+`/`:` refspec 时永不重试，也不探测代理，改为输出 `[push-retry-skipped: …]`；`-o`、`--push-option`、`--repo`、
  `--receive-pack`、`--exec` 的取值会被跳过，`--dry-run`/`-n` 仍保留正常重试。重试输出按尝试顺序展示（`[push-attempt 1]`、
  `[push-attempt 2: retried via …]`）；随包使用报告的压缩章节开头写明当前生效的 `compactOutput` 值、来源与效果（新增 `--profile` 与
  `--compact-output`），把可压缩调用口径修正为包含
  `status`/`log`/`diff`/`show` 的成功 `args`/`queries` 调用，并报告带
  spill 覆盖情况的 token 节省估算。
- `dsh-git-operations` 2.9.1 仅修正随包技能说明：
  `windows-workspace-write-repair` 在 `node` 不在 `PATH` 时改用
  `load_workspace_dependencies` 提供的 Node.js 路径，写明一次性 `pwsh`
  `sandbox_permissions` 审批参数，并准确说明失败记录与退出码行为；
  `git-usage-report` 说明 Node 退出码 4 的触发条件，以及重试计数只依赖
  `[push-retry:` 标记、与 attempt 行格式无关。工具运行行为未变。README
  当前版本行同步为 2.9.1。
- `dsh-git-operations` 2.9.2 把使用报告中的 `Output compaction` 小节移回
  `Push proxy retries` 之后，并要求模型先讲调用量、主要模式和最大错误类，不再让压缩总结打头；同时修复 DSH 会话临时目录下 spill 节省估算：分析器现在接受用户真实系统临时目录（以及 shell 会话临时目录）内的常规
  `dsh-git-compact-*.txt` 文件，并用 realpath containment 校验。README
  当前版本行同步为 2.9.2。
- `dsh-git-operations` 2.9.3 精简面模型提示，不改变运行时行为：独立的
  `tool:git` 系统提示段改为工具自己的 `guidance`（仅当工具可用时渲染），工具描述、参数描述与提示段去掉重复规则，两个随包技能描述压到 DSH 的
  500 字符技能目录上限以内。按 DSH 的估算口径，Windows 上固定提示开销从约 1,993 token 降到约 1,398 token。README 当前版本行同步为 2.9.3。
- `dsh-git-operations` 2.9.4 不再用成功命令的输出判定失败提示：基于文本的诊断（工作区标签 hint、沙箱/403/认证/非 HTTPS 提示、凭据提示与网络失败文本）现在要求结果确实失败，因此 `git diff` / `log` / `show` / `blame`
  输出里看起来像报错的文本不会再追加 `[hint: ...]`。重试成功、push 重试与部分成功说明仍保留在成功结果上；真实失败仍得到原有提示。README 当前版本行同步为 2.9.4。
- `dsh-markdown-table-to-clipboard` 0.5.6 修复回答用时面板永远不显示首 token
  等待与生成用时：Chat 快照在步骤落定后会丢掉实时首 token 时间戳，页脚改为从会话事件窗口折叠持久的 `assistant/attempt` / `assistant/message` 紧凑流
  （与官方统计页同一来源），不可用时回退到快照计时。模型用时下两个缩进子项在该轮每个模型步骤都有流计时时显示。
- `dsh-selection-tools` 0.5.31 修复暂存的引用评论在已发送消息里挤成一段的问题：每条评论序列化后的文本末尾改为三个换行（原先两个）。DSH 的消息引用规则会把引用旁的两个换行显示为行内空格、把更多换行显示为换行，因此下一条评论会另起一行。
- `dsh-selection-tools` 0.5.32 让助手消息里本地文件链接中的选中文字也能显示
  「评论」「翻译」按钮。DSH 把这类链接渲染成 `<button>`，其文本选区投影会跳过父元素不是 CODE 的 BUTTON，所以宿主不会打开划词交互；插件现在自行识别当前会话对话正文中这类链接按钮里的选区，通过 body portal 复用同一组操作按钮，普通链接仍交给宿主处理。
- `dsh-selection-tools` 0.5.33 在右侧 Markdown 文件预览的划词浮条里，为「评论」增加「翻译」按钮：点击打开共享的单词卡或句子翻译卡，位置取自选区矩形，遵守翻译开关设置，并沿用原有预览浮条的关闭规则。
- `dsh-selection-tools` 0.5.34 刷新用户文档与元数据：README 与中英文详情文档补充了文件预览翻译、链接文字选区、当前验证状态与模块职责，包简介与本地化简介同步润色；运行行为不变。
- `dsh-selection-tools` 0.5.35 将 README 与中英文详情文档重构为标准指南：选区浮条、划词评论、Markdown 文件预览、查词与翻译、AI 翻译、队列整队插话、设置与限制各自成节；运行行为不变。
- `dsh-selection-tools` 0.5.36 补齐随包词典的第三方许可合规：附带完整 GPL-3.0
  许可证文本 `LICENSE-GPL-3.0.txt`，包许可标记为 `MIT AND GPL-3.0-only`，重写
  `THIRD-PARTY-NOTICES.md` 以明确指向实际分发的 `client.dictionary.js`
  （`data/*.json` 中间产物已被 Git 忽略且不随包分发），并补齐上游 MIT 声明与许可证文本；运行行为不变。
- `dsh-selection-tools` 0.5.37 收紧 README、中英文详情文档与
  `THIRD-PARTY-NOTICES.md` 的许可措辞，明确这是按文件的混合许可：仅生成的词典文件 `client.dictionary.js` 按 GPL-3.0-only 分发，插件其余部分仍为 MIT 许可；运行行为不变。
- `dsh-selection-tools` 0.5.38 修复助手消息里选区同时跨越链接文字与周围正文时评论/翻译操作浮条不出现或文本缺失的问题：插件现在能识别触及宿主跳过链接按钮的混合选区，评论与翻译使用完整的浏览器选区文本，并在宿主浮条已打开时让位。
- `dsh-selection-tools` 0.5.40 将 README 与中英文详情文档的许可证章节拆成两段
  （MIT 代码 / GPL-3.0-only 词典文件），并把“该文件”改为明确的
  `client.dictionary.js`，便于阅读；运行行为不变。
- `dsh-selection-tools` 0.5.41 在 AI 翻译结果卡片上显示模型显示名，不再直接显示原始
  `provider/model` ID；原始 ID 保留在悬停提示里。提供方可能只改模型显示名而保留
  ID（例如 `dsh-opencode-go/hy4-flash` 现在名为“Hy4.1 flash”），导致卡片上的模型名在设置选择器里找不到；查询不到显示名时仍回退为原始 ID。
- `dsh-selection-tools` 0.5.42 修复机器翻译卡片一直停在“正在翻译 1/1”的问题：每个请求现在有 18 秒硬超时，内置翻译服务单次尝试最多 10 秒，超时后回落到匿名端点，因此服务或端点卡住时会显示明确的错误。AI 翻译标题和设置里的模型按钮重新显示 Provider 与模型显示名，模型选择列表滚动时 Provider 组名吸顶。
- `dsh-selection-tools` 0.5.43 让自动机器翻译在必应卡住时仍能尝试谷歌：每个
  Provider 的单次尝试（内置服务或直连端点）最多 5 秒，整个请求最多 20 秒；内置服务超时或传输失败时会跳过同一 Provider 的直连端点，直接切换下一个 Provider。直连端点实际超时时，最终错误不再误报为“服务未挂载”。
- `dsh-selection-tools` 0.5.44 将单次尝试上限放宽到 10 秒、整个请求上限放宽到
  22 秒，让慢速代理或节点下必应和谷歌各自都有完整的尝试时间，而不是 5 秒就被切断。
- `dsh-selection-tools` 0.5.45 让翻译卡的目标语言选择器在普通翻译进行中仍可操作；切换语言会重启普通翻译，AI 翻译也可以直接使用新选中的目标语言，不必等待卡住的端点超时。
- `dsh-selection-tools` 0.5.46 新增 MyMemory 作为自动机器翻译的首选 Provider：无需密钥，测试中可从中国大陆直连；单次请求超过 500 字符会自动拆分，`responseStatus`
  非 200 或额度用尽都按失败处理，随后回落必应和谷歌。设置中的引擎选项新增
  MyMemory，整个请求上限提高到 32 秒，让三个 Provider 都有尝试机会。
- `dsh-selection-tools` 0.5.47 把 MyMemory 的翻译结果来源写成完整句子
  （“译文来自 MyMemory（免费公开翻译接口）”），不再只显示裸服务名；机器翻译进行时在
  “正在翻译 i/n 段”旁显示旋转图标；显式选择 MyMemory 后重新加载设置仍会保留该选项，不再退回自动。
- `dsh-collapse-long-user-messages` 0.1.17 折叠 Chat 里的 `/goal` 指令气泡，普通会话和已设定目标、正在续跑的模式都适用。新增 DOM 路径处理 Goal 自己的
  `command-input` 视图（它既没有用户消息插槽座位，也没有 `data-message-bubble`），并夹取共享的 `conversation.user.text` 文本 span。
- 十二个插件统一图标视觉语言，对齐 DSH 插件图标风格：插件徽标使用
  36×36 viewBox、透明背景、单一线性渐变 `#67C7FE → #4A65E8` 与 2.5px
  线宽；组件内联字形使用 16×16 viewBox、`currentColor` 与 1.5px 线宽。
  `dsh-git-operations` 与 `@sogeisetsu/dsh-mermaid` 的 `package.json`
  补齐 `icon` 字段；`dsh-collapse-long-user-messages` 与 `hide-feedback`
  为语义更清晰而重绘。运行行为不变。
- 十二个插件统一升一个 patch 版本，用于发布 README 末尾新增的 MIT 许可链接
  （指向仓库 `LICENSE`）；无运行行为变化。
- `dsh-style-switcher` 1.15.0 把标题字体拆成「正文标题」和「会话标题」两个独立设置，并为会话标题增加粗细选项：改动会实时反映在预览里，并覆盖宿主当前面包屑默认的 500 字重。旧的 v5 标题字体选择会迁移到新的会话标题槽位，保存过的外观保持不变。
- `dsh-style-switcher` 1.18.2 为每个外观配置按槽位独立的字体链和通用兜底
  （GitHub、Claude、ZCode 的会话标题各有自己的衬线字体链），把所有中文等宽槽位统一为 Sarasa Mono SC，未随包的开源字体以及 Noto Sans SC、Noto Serif SC
  缺失的 600 字重改为从公共 CDN 加载，在自定义字体候选列表中列出这些远程字体并标注连字支持（Sarasa Mono SC 支持，PlemoCJK Term SC 不支持），Claude 的代码字体链加入 PlemoCJK Term SC，ZCode 会话标题的中文字体使用 Noto Serif SC。
- `dsh-style-switcher` 1.18.3 把插件内所有 TeX Gyre Heros 引用替换为
  Nimbus Sans L，包括 GitHub、VS Code、ZCode 的字体链、远程字体声明和自定义字体候选条目。
- `dsh-style-switcher` 1.18.4 彻底移除 Nimbus Sans L：GitHub、VS Code、ZCode
  的文本字体链改为以 Noto Sans SC 开头，并删除远程字体声明、自定义字体候选条目和相关文档引用。
- `dsh-style-switcher` 1.18.5 修复自定义字体把整个字体链替换成内置兜底链的问题：自定义字体现在排在当前外观或宿主的字体链最前面，原风格字体保留在后面继续作为回退。
- `dsh-style-switcher` 1.19.0 为 Noto Serif SC 和 Source Serif 4 补齐缺失的
  500 字重，把 Claude 的 DM Sans 换成 Inter，并移除没有任何外观使用、也已无用途的字体：随包的 Lexend、Atkinson Hyperlegible、Source Code Pro，以及从
  CDN 加载的 DM Sans、文泉驿微米黑。
- `dsh-style-switcher` 1.19.2 让风格卡片预览与分割选择器色点直接读取实际生效的 token，不再另存一套预览色，因此设置页预览与套用后的外观一致。
  Claude 深色只在右侧预览栏打开时把它绑定到对话区的 `#1c1c1b`，不给收起状态的面板着色，也不提亮左栏与外围界面；
  ZCode 深色只把对话区提亮为 `#1b1b1c`，引用摘要则使用 `#075985` / `#80beff`，在浅色与深色下都能和正文区分。
- `dsh-style-switcher` 1.14.3 把随包字体整理到 `fonts/`（`.woff2`）、插画整理到 `artwork/`（`.svg`），与原有的 `licenses/` 并列，并同步更新
  Host 资源路由、样式表 URL 与文档；资源文件内容不变。
- `dsh-markdown-table-to-clipboard` 0.2.0 也给侧边栏文件预览里的 Markdown
  表格加上同一组两个按钮：在两处都可以把表格复制为 Markdown 文本或 PNG
  图片，使用预览自身的渲染布局与有效背景。助手回复里的表格行为不变。
- `dsh-markdown-table-to-clipboard` 0.3.0 通过 Chat 的
  `conversation.chat.assistant-actions` 插槽增加回答页脚组件：每条完成的回答显示 OpenChamber 格式的用时，并多一个把整条最终回答复制为 PNG
  图片的按钮（包含计算样式、内嵌字体/图片、表格、代码与公式；不含
  reasoning、工具调用和插件工具条）。
- `dsh-markdown-table-to-clipboard` 0.4.0 新增 `hide-message-feedback`
 组件与「设置 → 通用」里隐藏回答点赞/点踩按钮的开关（默认关闭，保存在
  `localStorage`）。同时修复「复制回答为图片」按钮一点就失败的问题：原先
  SVG 栅格通过 blob URL 加载，在桌面端自定义协议来源下会污染导出 Canvas，现在改为 base64 data URL。
- `dsh-markdown-table-to-clipboard` 0.5.0 把插件拆成三个有各自标题、简介和图标的组件（`markdown-table-to-clipboard`、`answer-footer`、
  `hide-message-feedback`）。回答用时改为与官方 Chat 轮次头部逐秒一致
  （向下取整秒数、语言单位、最小 1 秒、停止/失败轮次隐藏），并可点击查看模型、首 token、生成、工具和其他时间的明细。
- `dsh-markdown-table-to-clipboard` 0.1.3 在工具条上增加第二个按钮，把表格复制为 PNG 图片。图片在 2 倍 Canvas 上按渲染后的单元格绘制，使用当前主题的有效背景、字体、颜色、边框与列宽，保留行内代码背景胶囊、链接样式和文本换行；剪贴板写入在点击时通过带 Promise 值的 `ClipboardItem` 同步发起。
  Markdown 复制按钮保持不变。
- `dsh-composer-draft-refine` 0.1.3 用直白措辞说明撤销规则。
- `dsh-collapse-long-user-messages` 0.1.14 不再把自己定位的省略号当成正文文本测量（此前每次重算都会把省略号继续向右推），并合并了翻译查找与 DOM
  扫描记账的重复代码。
- `dsh-ai-rename` 0.2.10 修复被围栏代码块包裹的标题：开头围栏行会被跳过，而不是当成标题剥掉。语言字典注册移入 `ctx.effect`，禁用或升级时会清理；结果、标记与菜单辅助函数已去重。
- `dsh-files-show-hidden` 0.1.7 在 React 重放 effect（StrictMode）时重新激活存活标记，并让两个眼睛图标共用轮廓路径。
- `dsh-git-operations` 2.5.1 为随包的 `git-usage-report-skill` 与
  `workspace-repair-skill` 组件导出本地化展示元数据（`locale/*.json`）并打包嵌套 locale 文件，Plugin Manager 中每个组件都会显示标题与简介。
- `dsh-git-operations` 2.5.0 把默认 `chainMax` 从 4 提高到 8，一条 `chain`
  默认最多包含 8 条有依赖的本地写步骤（末尾 `push` 仍占用该名额）；`batchMax`
  保持 4，两者仍可在 1–8 之间配置。
- `dsh-git-operations` 2.4.0 把模型可见的失败提示、沙箱/批量/压缩标记与工作区标签说明统一为英文，并把提示精简为「诊断 + 行动」；路由提示加入一条链完成发布（切换 main、合并、打 tag、末尾 push）的示例。
- `dsh-git-operations` 2.3.1 把 2,715 行的 `index.js` 拆成薄入口和 `lib/`
  下 17 个按职责划分的模块，工具行为不变；随包用量分析脚本改为从对应模块导入压缩标记；Windows 代理探测中 `reg` 无法启动时按「无系统代理」处理，不再导致
  Git 调用失败。
- `dsh-model-favorites` 2.4.14 把 3,275 行手写的 `client.js` 拆成 `src/`
  下 21 个有序片段，由 `scripts/build-client.mjs` 生成单个运行时 bundle
  （带 PARTS 校验与 `--check`），行为不变。
- `dsh-markdown-table-to-clipboard` 0.5.1 把 2,137 行的 `client.js` 拆成
  `src/` 下 10 个有序片段，由带 `--check` 的 `scripts/build-client.mjs`
  生成；纯序列化标记保留在 `src/serializer.js`。
- `dsh-markdown-table-to-clipboard` 0.5.2 修复回答用时明细：未记录或不完整的计时行改为直接隐藏，不再显示「未记录」；整数秒按小数余数从大到小从总用时的取整秒中分配，使顶层各行相加等于总用时，首 token 等待 + 生成用时等于模型用时。
- `dsh-markdown-table-to-clipboard` 0.5.3 让回答用时胶囊像「用量」一样显示时钟图标与「用时」/「Duration」标签，再接时长数值；明细弹窗标题也使用同一时钟图标。窄页脚只隐藏标签、保留时长数值；悬停提示与可访问名称也使用与胶囊相同的标签。
- `@sogeisetsu/dsh-mermaid` 1.0.6 把 1,387 行的 `src/client-body.js` 拆成
  `src/` 下 12 个有序片段；`build.mjs` 改为按 `PARTS` 拼接、拒绝未登记的源码文件并支持 `--check`；随包的 Mermaid 发行版与运行时主体不变。
- `dsh-git-operations` 2.3.0 不再只在受限 Windows 会话追加网络/权限/部分成功提示；按需从配置、环境变量或 Windows 系统代理解析代理地址，用于准确可复制的网络提示和任意权限模式下的 `ls-remote`/`fetch` 重试；找不到代理时把占位地址明确标为示例。
- `dsh-git-operations` 2.2.4 重组并精简 README：效果前置，去掉重复的调用方式/用法/限制章节，压缩白名单说明，并修正“从不改权限”的过时表述。
- `dsh-git-operations` 2.2.3 把 README 开头改成安装后效果：工作区权限下用
  Git、省时间/省 Token、以及 Windows 写入标签修复。
- `dsh-git-operations` 2.2.2 去掉网络提示和 README 示例里写死的默认代理，改用通用占位地址。
- `dsh-git-operations` 2.2.1 把 `git-usage-report` 的组件名从
  `dsh-git-operations/skill` 改为 `dsh-git-operations/git-usage-report-skill`
  （保留 `./skill` 兼容导出），并精简插件详情简介、结尾指向 README。
- `dsh-git-operations` 2.2.0 新增随包技能 `windows-workspace-write-repair`
  （独立插件行，宽泛元数据覆盖任何 Windows `workspace-write` 写入被拒场景）以及插件配置 `workspaceLabelRepair`（默认 `detect`、可选 `auto` 预检修复、
  `off`），两者共用 `assets/repair-workspace-labels.mjs`。
- `dsh-git-operations` 2.1.2 落地独立评审修复：宿主已截断 stdout 时跳过压缩；
  diff hunk 内的 `---`/`+++` 行按内容正确计数；对 `chain` 末尾 `push` 的目标路径与危险选项做围栏；push 启动失败时保留本地链输出；spill 改为随机名、
  0600 权限的临时文件并清理 24 小时前的文件；被校验拒绝的调用不再计入
  usage-report 应采用量，并补了分析脚本 fixture 测试。
- `dsh-git-operations` 2.1.1 修复压缩把扩展的 `git log` 输出（`--stat`、
  `--numstat`、`--name-only`、`-p` 等）折叠成一行一条 commit 标题的问题：扩展输出现在 60 行以内保持原样，超过才按行截断；普通 medium `log` 仍压缩为每提交一行。
- `dsh-git-operations` 2.1.0 为新工具行为刷新随包 `git-usage-report` 技能与分析脚本：在说明与报告中覆盖可选的 `chain` 末尾 `push`、单次 `compact`
  使用情况与默认开启的输出压缩，并新增「末尾带 push 的链」采用行和
  「输出压缩」统计小节。
- `dsh-git-operations` 2.0.0 为 git 工具新增单次调用 `compact` 布尔参数
  （按 schema 冻结策略属于破坏性变更），并把输出压缩改为默认开启：省略
  `compact` 时使用插件配置 `compactOutput`（默认 `true`），`compact: false`
  返回原始输出，`compact: true` 对 `args` / `queries` 强制压缩；`chain`
  忽略该参数。
- `dsh-git-operations` 1.6.0 为 `status` / `log` / `diff` / `show` 增加可选的输出压缩（`compactOutput: true`，默认关闭），未压缩的 stdout/stderr 写入临时 spill 文件；并允许失败即停的 `chain` 末尾带一条 `push`，只有本地步骤全部成功后 `push` 才作为独立的带凭据调用执行，同时占用 `chainMax` 名额。
- `dsh-git-operations` 1.5.1 修复批量模式的安全逃逸：`cat-file --batch*`
  （含 `--batch=<format>` 与 `--batch-command=<format>`）、`blame --contents`
  以及 `ls-files -X` / `--exclude-from` / `--exclude-per-directory` 一律拒绝，避免批量查询读取对象库或工作区之外的文件。外部取消即使在启动子进程前到达也会统一报告 `tool call aborted`；同时合并了 PowerShell 命令构造、请求组装与结果渲染的重复逻辑。
- `dsh-git-operations` 1.5.0 为单条 `args` 调用增加 Windows 直接 argv 快速路径（跳过 PowerShell 包装，同时保留沙箱、超时、输出上限与单次调用凭据环境），收窄远端解析并把非敏感远端 URL 缓存 60 秒，新增可选的
  `fallbackProxy` / `DSH_GIT_FALLBACK_PROXY` 供 `fetch` / `ls-remote` 瞬时失败重试，扩展只读 `queries`，允许 `chain` 安全执行 `branch -d`，并让
  `batchMax` / `chainMax` 可配置（默认 4，范围 1–8）。凭据仍逐次查询且不缓存；`push` 与 `clone` 仍不自动重试。
- `dsh-style-switcher` 1.14.0 将自定义字体与 DSH 自己的字体设置解耦：界面、对话正文、标题与代码四个槽位改为纯 CSS 应用，终端交回设置页；字体链始终显示；Claude 深色对话画布提亮到 `#1c1c1b`，侧边栏保持 `#111111`。内置
  Inter 补齐 500/600 字重，Claude 回退不再依赖合成粗体。
- `dsh-model-favorites` 2.4.5 修复审计发现：任何悬停行（以及触屏行）都显示思考档位 chip；小目录菜单和思考面板也能获得键盘焦点；输入法组合输入与搜索框的 Home/End 不再被劫持；折叠分组不再让高亮落到别的模型；思考记忆只有在选择成功后才写入（默认项会清除记忆，被隐藏的 `off` 档位不会恢复）；部分提供商加载失败会显示警告；`engines.dsh` 移到 manifest 顶层；席位注册等待
  `modelDirectories` 服务，冲突时安全降级而不是注册残缺影子；Host 能力路由增加超时与按插件实例清理的缓存。2.4.4 是同一问题的单行修复。
- `dsh-model-favorites` 2.4.6 让滚轮滚动进入新分组时自动吸附到分组顶部一次，使吸顶组名与组内第一个模型同时可见，不再在组名刚吸顶时盖住第一个模型。
- `dsh-model-favorites` 2.4.7 改为等滚轮或触摸手势停稳后再吸附到刚进入的分组顶部，浏览器的滚轮动画与触摸惯性不会再把第一个模型带回吸顶组名下面；继续向分组内刻意滚动仍保持原生手感。
- `dsh-model-favorites` 2.4.8 把滚动后回跳改为缓动的滚轮滚动，并在每个分组顶部设置一次停顿：将要越过下一个分组顶部的向下滚轮会正好停在那里，吸顶组名与第一个模型同时出现，不再向后跳；停住后的下一格滚轮仍停在原地，再下一格才滚入分组。触摸、键盘与程序滚动保持原生。
- `dsh-model-favorites` 2.4.9 把滚轮停顿的对齐目标从分组边框盒顶部改为吸顶条带自身的文档流顶部，因此分组顶部 1px 分隔线不再在停顿位置留出一道细缝：滚轮一停，组名就已经完全吸顶。
- `dsh-model-favorites` 2.4.10 把滚轮滚动距离减半，使标准 100px 一格滚轮约移动 1.5 个 34px 模型行，而不是接近三行；分组顶部的停顿仍保留约一格滚轮的量，第一个模型不会被吸顶组名轻易盖住。
- `dsh-model-favorites` 2.4.11 把组名字重从 500 提到 600：没有 Medium 字面的字体原先会落回 400 常规字重，导致不同视觉风格下组名有的偏粗、有的不加粗。改成 600 后，有粗体面时用真实粗体，没有时由浏览器合成粗体。
- `dsh-model-favorites` 2.4.12 修复后台刷新模型目录时的闲置闪动。DSH 共享目录报告 `loading` 时仍保留上一份可用的提供商分组，但选择器把列表换成阻塞式加载面板并缩小菜单，约 111ms 后才恢复。现在只有分组数为零的冷加载才显示加载面板，热刷新期间已有模型行与触发按钮箭头保持原样。搜索也改为要求普通单词做连续子串匹配，`Fast` 不再靠散落字母找到 `Flash Lite`；
  `dpsk` 这类纯辅音缩写仍能找到 `DeepSeek`。菜单材质与动效保持不变。
- `@sogeisetsu/dsh-mermaid` 1.0.4 修复预览更新与清理：代码块不再属于 Mermaid
  时会移除旧图表；过期的异步渲染不会覆盖更新的图表或错误提示；脱离文档的
  Markdown 预览会释放观察器与定时器；PNG 导出的临时 blob URL 会在回退图片加载成功或失败后释放。共享的 SVG 尺寸计算已合并。
- `@sogeisetsu/dsh-mermaid` 1.0.3 改了包名：无作用域的 `dsh-mermaid` 已有他人在
  npm 上发布，本仓无法用这个名字发布。现有打包安装不受影响；全新安装改用作用域名称。
- `dsh-selection-tools` 0.5.28 修复幽灵评论的关闭与删除失败回滚：点击幽灵行的 × 立即重新渲染；删除失败时不再错误地保留已被抑制的 id。并合并了请求解析、超时包装、AI 结果映射与界面辅助函数的重复逻辑。
- `dsh-selection-tools` 0.5.27 重写插件简介与用户文档，让引用评论与查词、翻译获得同等篇幅，并用直白说法说明评论暂存与恢复、文件预览评论、队列整队插话、
  AI 思考档位与翻译回落行为。
- `dsh-style-switcher` 1.10.2 把「终端」外观换成「IBM」——IBM 的 Carbon
  设计系统配色（十级灰阶上的 `#0f62fe` 交互蓝、直角），字体用本 bundle 已自带的
  IBM Plex，并补上真正的 500 / 600 字重，标题不再是合成假粗体。存量选择
  `terminal` 的用户会回落到默认外观。设置面板按 Fluent 语汇重做（悬停层次、亚克力菜单材质、统一 150ms 动效并尊重 `prefers-reduced-motion`），圆角仍全部取自当前外观自己的尺度。字体分区不再宣称每槽还有一个「中文补充」选择器
  （该控件 1.4 就已移除）：提示语、选择器标签与「清除自定义字体」的说明都改成现在的五个槽位说法，旧控件对应的三个已无用文案键也从八个语言里删掉。该外观浅色态的状态色改用 Carbon 里做前景的两档（警告 `#8e6a00`、成功 `#198038`），而不是那些作为深色文字背景设计的浅色色阶——后者当页面前景时对比度只有 1.7:1 与 3.4:1。霓虹外观的光晕现在会漂移：两层 170% 尺寸的光晕从上方两角出发、向中线稍上的区域聚拢后停驻，屏幕下半部完全不动（光心最低只到面板高度的 50%）。一个 36 秒的循环里：前 12.6 秒以约 33px/s 从角落走向中部，35%–60% 是仍以约 4px/s 微动的停驻段——是「停顿」而不是「冻死」，因为完全冻住的渐变更像动画卡住了，而且每个
  48rem 的椭圆在运动停止的位置以下仍在持续淡出，那正是余韵；最后一段更慢地退回。路径由 `src/neon-path.js` 每次页面加载时重新随机生成（带种子的随机数 + 平滑
  Hermite 采样，途经随机控制点且全部限制在中线以上）；样式表里的固定关键帧作为兜底。所有位置都落在不会露出接缝的区间内。前几版都被反馈并修掉：第一版每秒
  0.3px（等同静止）且包在 `prefers-reduced-motion` 门控里，而系统关掉「动画效果」的机器会报 `reduce`；第二版确实在动，但只沿上方两条边活动，因为
  `background-position` 的百分比只会把超尺寸图层往外推，锚在角落的光晕永远到不了中间。霓虹的浅色态不再用青色（`#22e0ff` 在它自己的浅色画布上只有 1.44:1），改为紫色 `#6c2bff` 与品红 `#a21caf`；深色态的青色/品红透明度保持原样。霓虹下的内联代码改为带强调色边框的着色胶囊（浅色 `#cfbcff`、深色 `#1f4a61`）。修掉两处宿主中性色泄漏：装饰规则此前只排除 `[data-phase="plain"]`，但 DSH 的输入框也带 `data-phase`，且发送期间会离开 `plain`，于是点击发送那一下整条装饰水洗会被画到输入框上——现在所有装饰规则都同时排除 `[contenteditable]`（自定义字体作用域也一并排除）。思考标题行后面那条黑带来自宿主的 sticky
  `[data-disclosure-header]`，它用不透明的 `var(--dsw-alias-bg-base)` 盖在提亮过的画布上；只设透明会让滚动的思考文字透出来——现在改为玻璃条：58% 的 bg-base 底色加 14px 背景模糊，保持吸顶，光晕透出、背后的文字被模糊掉。
- 每个 bundle 都带上 2026-12-14 审计的修复：与实际行为对不上的文档全部纠正
  （重试条件、子席位数、路由与设置清单、验证记录），缺失的安装章节补齐，有测试或守卫兜底的死代码与重复小幅清理，其余 `engines.dsh` 下限统一到 `>=0.3.0-rc.1`。

## v0.7.2 — 2026-12-14

新增两个 bundle——Markdown 表格复制按钮与输入框草稿优化按钮。折叠插件新增
「问题回答」回显气泡折叠并修复 steering 行控件位置；`dsh-git-operations` 与
`dsh-mermaid` 只是清单上的引擎声明。共 13 个附件：每个 bundle 一个 tarball，外加 `dsh-skills-0.7.2.tar.gz`。

| Bundle | 版本 | 变更 | 总体更新内容 |
| --- | --- | --- | --- |
| `dsh-ai-rename` | 0.2.8 | — | 无变化。 |
| `dsh-collapse-long-user-messages` | 0.1.12 | 0.1.10 → **0.1.12** | 折叠 Question 回答气泡，并把 steering 控件放回气泡下方、时钟/复制行上方。 |
| `dsh-composer-draft-refine` | 0.1.1 | **新增** | 新增输入框旁的星星改写按钮，支持一键撤销、草稿变化时丢弃结果，并仅处理纯文本草稿。 |
| `dsh-files-show-hidden` | 0.1.5 | — | 无变化。 |
| `dsh-git-operations` | 1.4.3 | 1.4.1 → **1.4.3** | 只读查询接受 `check-ignore` 和 `branch --all/--remotes`；在 manifest 中声明 `engines.dsh >=0.3.0-rc.1`。 |
| `dsh-large-text-paste` | 0.4.8 | — | 无变化。 |
| `dsh-markdown-table-to-clipboard` | 0.1.1 | **新增** | 新增助手回复表格复制按钮，只复制该表格的 Markdown 文本。 |
| `dsh-mermaid` | 1.0.1 | 1.0.0 → **1.0.1** | 在 manifest 中声明 `dsh.engines.dsh >=0.3.0-rc.1`；无运行时变化。 |
| `dsh-model-favorites` | 2.4.2 | — | 无变化。 |
| `dsh-selection-tools` | 0.5.25 | — | 无变化。 |
| `dsh-style-switcher` | 1.9.7 | — | 无变化。 |
| `dsh-summary-command` | 2.1.4 | — | 无变化。 |

- `dsh-collapse-long-user-messages` 0.1.11 折叠「问题回答」的回显气泡。那个视图没有
  `data-message-bubble`，正文是逐个「问题 + 回答」的 `<dl>`，所以原有两条路径都够不到它。现在按正文的文本节点行盒测量，切在第一个被隐藏行的顶端，并由插件自己画 `…`——因为在实际卡片上，引擎的行截断把正文留在了原始高度。0.1.12 把 steering 行的控件改挂到气泡正下方，使其重新位于时间/复制行之上。
- `dsh-git-operations` 1.4.3 与 `dsh-mermaid` 1.0.1 只是清单改动：现在声明了
  `dsh.engines.dsh`，低于 `0.3.0-rc.1` 的 Host 会在清单里被点名。DSH 0.3.0-rc.1
  在安装时不校验这个下限；详见对应 bundle 的变更日志。
- `dsh-markdown-table-to-clipboard` 0.1.1 是新插件：给助手回复里的 Markdown
  表格加复制按钮，只把这张表格复制为 Markdown（保留链接，渲染器标记对齐时保留对齐）。官方 Chat 契约没有表格级 slot，所以它用 DOM 观察器给渲染后的表格挂按钮；reasoning 和工具结果里的表格不加按钮。
- `dsh-composer-draft-refine` 0.1.1 是新插件：输入框旁的小星星按钮让当前会话模型把草稿改写成更清晰的同一条请求，当场替换并可一键撤销；调用期间草稿被改过就丢弃结果。只处理纯文本草稿——含引用 chip 的草稿会被拒绝，附件从不触碰。提取自 `dsh-agent-enhancer` 的提示词优化功能；同类已存在的 bundle 见其 README 里的 2026-12-14 命名审计。

## v0.7.1 — 2026-12-13

DSH 0.3.0 兼容性修复。两处「静默失效」被修好：模型选择器的 Agent Teams 面板
（遮蔽席位现在声明它遮蔽的全部子席位），以及长用户消息折叠
（clamp 现在能压过槽位锚点的内联 `display:contents`）。共 11 个附件：每个 bundle 一个
tarball，外加 `dsh-skills-0.7.1.tar.gz`。

| Bundle | 版本 | 变更 | 总体更新内容 |
| --- | --- | --- | --- |
| `dsh-ai-rename` | 0.2.8 | — | 无变化。 |
| `dsh-collapse-long-user-messages` | 0.1.10 | 0.1.9 → **0.1.10** | DSH 0.3.0 兼容：让折叠 clamp 胜过 slot anchor 的内联 `display: contents`。 |
| `dsh-files-show-hidden` | 0.1.5 | — | 无变化。 |
| `dsh-git-operations` | 1.4.1 | — | 无变化。 |
| `dsh-large-text-paste` | 0.4.8 | — | 无变化。 |
| `dsh-mermaid` | 1.0.0 | — | 无变化。 |
| `dsh-model-favorites` | 2.4.2 | 2.3.18 → **2.4.2** | DSH 0.3.0 兼容：恢复 Agent Teams 面板，并声明它遮蔽的所有子槽位。 |
| `dsh-selection-tools` | 0.5.25 | — | 无变化。 |
| `dsh-style-switcher` | 1.9.7 | — | 无变化。 |
| `dsh-summary-command` | 2.1.4 | — | 无变化。 |

## v0.7.0 — 2026-12-13

git 插件从 `dsh-git-tool` 改名为 `dsh-git-operations`，同时有三个 bundle 加入：
`dsh-git-operations`、`dsh-mermaid`、`dsh-selection-tools`。另有五个既有 bundle 前进。

| Bundle | 版本 | 变更 | 总体更新内容 |
| --- | --- | --- | --- |
| `dsh-ai-rename` | 0.2.8 | 0.2.7 → **0.2.8** | 新增中文 DETAIL 文档并打包中英文详情文档；无运行时变化。 |
| `dsh-collapse-long-user-messages` | 0.1.9 | 0.1.8 → **0.1.9** | 补充并打包中英文 DETAIL 文档；无运行时变化。 |
| `dsh-files-show-hidden` | 0.1.5 | 0.1.4 → **0.1.5** | 补充并打包中英文 DETAIL 文档；无运行时变化。 |
| `dsh-git-operations` | 1.4.1 | **新增** | 新增更名后的 `dsh-git-operations` bundle，包含工作区写权限 Git 工具、查询批处理、失败即停链和 usage-report 技能。 |
| `dsh-large-text-paste` | 0.4.8 | 0.4.7 → **0.4.8** | 补充并打包中英文 DETAIL 文档；无运行时变化。 |
| `dsh-mermaid` | 1.0.0 | **新增** | 新增 Mermaid 围栏渲染器，支持对话和侧栏预览、缩放浮层、源码切换以及 SVG/PNG 导出。 |
| `dsh-model-favorites` | 2.3.18 | — | 无变化。 |
| `dsh-selection-tools` | 0.5.25 | **新增** | 新增更名后的 selection-tools bundle，包含离线单词卡/IPA、分段与 AI 翻译、引用评论、文件预览评论和队列 steering。 |
| `dsh-style-switcher` | 1.9.7 | — | 无变化。 |
| `dsh-summary-command` | 2.1.4 | 2.1.3 → **2.1.4** | 补充并打包中英文 DETAIL 文档；无运行时变化。 |

## v0.6.3 — 2026-12-13

加入 `dsh-style-switcher`，并回溯性地给每个 bundle 版本打 tag，让每个 bundle 自己的历史可定位。

| Bundle | 版本 | 变更 | 总体更新内容 |
| --- | --- | --- | --- |
| `dsh-ai-rename` | 0.2.7 | — | 无变化。 |
| `dsh-collapse-long-user-messages` | 0.1.8 | — | 无变化。 |
| `dsh-files-show-hidden` | 0.1.4 | — | 无变化。 |
| `dsh-large-text-paste` | 0.4.7 | — | 无变化。 |
| `dsh-model-favorites` | 2.3.18 | — | 无变化。 |
| `dsh-style-switcher` | 1.9.7 | **新增** | 新增视觉样式面板，包含精选外观、按角色字体控制、连字处理、预览和内置字体。 |
| `dsh-summary-command` | 2.1.3 | — | 无变化。 |

## v0.6.2 — 2026-12-13

共享的 `ⓘ` 信息控件、选择器强调色、`/summary` 引用守卫，以及两个通过审查的 bundle。除 `dsh-collapse-long-user-messages` 外还有四个 bundle 前进。

| Bundle | 版本 | 变更 | 总体更新内容 |
| --- | --- | --- | --- |
| `dsh-ai-rename` | 0.2.7 | — | 无变化。 |
| `dsh-collapse-long-user-messages` | 0.1.8 | 0.1.4 → **0.1.8** | 把折叠提示改为共享的宿主风格 ⓘ 信息气泡和规范信息控件；折叠行为不变。 |
| `dsh-files-show-hidden` | 0.1.4 | 0.1.2 → **0.1.4** | 通过 `ctx.effect` 管理 locale 清理，收紧翻译回退，并记录 rc.5 验证限制；无功能变化。 |
| `dsh-large-text-paste` | 0.4.7 | 0.4.3 → **0.4.7** | 用宿主规范的 ⓘ 信息控件替换自定义帮助标记。 |
| `dsh-model-favorites` | 2.3.18 | 2.3.13 → **2.3.18** | 用主题链接强调色给提供商分组标题着色，移除硬编码蓝色和自定义 CSS 变量。 |
| `dsh-summary-command` | 2.1.3 | 2.0.0 → **2.1.3** | 扩展 `/summary` 引用与附件守卫以拒绝粘贴文件、内联文件和目录引用，并修复 claim 路径附件处理。 |

## v0.6.1 — 2026-12-12

加入 `dsh-collapse-long-user-messages`；其他没有变动。

| Bundle | 版本 | 变更 | 总体更新内容 |
| --- | --- | --- | --- |
| `dsh-ai-rename` | 0.2.7 | — | 无变化。 |
| `dsh-collapse-long-user-messages` | 0.1.4 | **新增** | 新增长用户消息折叠，支持可配置行数、Show more/Show less、`/plan` steering 折叠和常规设置。 |
| `dsh-files-show-hidden` | 0.1.2 | — | 无变化。 |
| `dsh-large-text-paste` | 0.4.3 | — | 无变化。 |
| `dsh-model-favorites` | 2.3.13 | — | 无变化。 |
| `dsh-summary-command` | 2.0.0 | — | 无变化。 |

## v0.6.0 — 2026-12-12

这一版由侧边栏 AI 重命名和模型选择器带动；另外三个 bundle 未变。

| Bundle | 版本 | 变更 | 总体更新内容 |
| --- | --- | --- | --- |
| `dsh-ai-rename` | 0.2.7 | 0.2.2 → **0.2.7** | 改进重命名进度反馈：起始横幅绑定到本次运行、进度标记与行状态点区分，并加强尾部标记。 |
| `dsh-files-show-hidden` | 0.1.2 | — | 无变化。 |
| `dsh-large-text-paste` | 0.4.3 | — | 无变化。 |
| `dsh-model-favorites` | 2.3.13 | 2.1.2 → **2.3.13** | 扩展模型选择器：Recent、行内上下文、模糊搜索、按模型记忆思考档位、键盘/拖拽排序、空/错误状态和卡片本地化。 |
| `dsh-summary-command` | 2.0.0 | — | 无变化。 |

## v0.5.0 — 2026-12-01

第一个整仓快照：五个 bundle，此前没有仓库级发布。

| Bundle | 版本 | 变更 | 总体更新内容 |
| --- | --- | --- | --- |
| `dsh-ai-rename` | 0.2.2 | **新增** | 侧栏会话菜单的初始 AI 重命名；标题由最近轮次生成。 |
| `dsh-files-show-hidden` | 0.1.2 | **新增** | 右侧文件页头部初始隐藏文件眼睛开关。 |
| `dsh-large-text-paste` | 0.4.3 | **新增** | 初始大段粘贴转文件，支持 ask/attach/inline 偏好、附件预览和未发送附件保留。 |
| `dsh-model-favorites` | 2.1.2 | **新增** | 初始 OpenChamber 风格模型选择器：每行星标、收藏、可折叠提供商分组，并保留 label/options 座位。 |
| `dsh-summary-command` | 2.0.0 | **新增** | 初始 `/summary` 斜杠菜单行，生成非破坏性、可交接的会话摘要。 |
