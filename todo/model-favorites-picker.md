---
title: OpenChamber 风格模型选择器（dsh-model-favorites）
status: done
created: 2026-11-29
last_reviewed: 2026-12-15
owner: 我
related:
  - plugins/dsh-model-favorites/
---

# OpenChamber 风格模型选择器（dsh-model-favorites）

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
- 2026-12-05 —— 2.2.0 完成整体 UI/交互与文档重做：贴合 DSH 的菜单材质与字阶、
  粘性分组条带、收藏保留在 provider 分组、模型能力悬停卡（Host 只读路由）、
  行高亮即时跟随、思源黑体默认并跟随 DSH/美化字体。Plugin Manager 中文名定为
  「OpenChamber 风格模型选择器」，简介、详情页与 README 中英双语。2.2.0 已用
  tarball 打包安装（profile 依赖为 `file:` tarball，`node_modules` 为真实目录）。
- 2026-12-05 —— 2.2.1：README 加入模型选择器截图（`docs/assets/model-picker.png`），
  详情页标题「可以期待」改为「功能与行为」，并重新打包安装（`file:` tarball）。
- 2026-12-05 —— 2.2.2：同一张截图也放进 Plugin Manager 详情页（`assets/model-picker.png`
  相对 `docs/DETAIL*.md`），并重绘图标为「模型行 + 收藏星标」的简洁版本；重新打包安装。
- 2026-12-05 —— 2.2.3：悬停卡片的 `contextWindow` / `inputSupport` 改用插件自己的
  locale 绑定（不再用只包含席位声明标签的 slot `t`），标签与输入类型名称跟随界面语言；
  重新打包安装并打 bundle tag。
- 2026-12-05 —— 2.2.4：席位 locale 快照缺少新 key 时，`services.translate` 仍会回落
  英文；卡片改为先从 `favorites` 推断界面语言（zh/en），再直接读插件 `DICTS`，
  中文界面显示「上下文 / 输入」。重新打包安装，tag `dsh-model-favorites-v2.2.4`。
- 2026-12-05 —— 2.2.5：按 OpenChamber 的 `chat.modelControls.*` 术语统一中英文：
  思考 / Thinking、默认 / Default、上下文 / Context、输入 / Input、文本 / Text、
  图像 / Image、收藏 / 取消收藏、搜索模型、未找到模型、最近 / Recent；中文文档中的
  provider 改为「提供商」。重新打包安装，tag `dsh-model-favorites-v2.2.5`。
- 2026-12-05 —— 2.2.6：菜单/底部/星标/搜索也改用插件字典（此前只有卡片用，
  座位 `t` 的旧快照会让底部继续显示「推理等级」）；删除未实现的 `recent` /
  「最近」键；把「减少动态效果」说明改为浏览器/OS 的 `prefers-reduced-motion`，
  明确 DSH 没有这个开关。重新打包安装，tag `dsh-model-favorites-v2.2.6`。
- 2026-12-05 —— 2.2.7：README 与详情页截图换成最终英文界面截图（收藏区、
  provider 分组、Context / Input 悬停卡、Thinking / Default 底栏）；
  重新打包安装，tag `dsh-model-favorites-v2.2.7`。
- 2026-12-05 —— 2.3.0：实现最近使用（8 条、收藏不重复）、收藏与提供商拖拽排序、
  分词/模糊搜索、行内上下文、详情卡提供商/能力/上下文/输入、键盘/触屏详情卡、
  触屏星标、思考档位行内 chip；不包含 provider logo，工具调用因 DSH 不披露而
  不显示。重新打包安装，tag `dsh-model-favorites-v2.3.0`。
- 2026-12-11 —— 2.3.1：按验收反馈增加按 provider/model 的思考档位记忆（收藏/最近再次
  选中时恢复，选「默认」清除）；分组之间去掉 2px 空隙，组名条带加一层主题 token
  的轻微底色。重新打包安装，tag `dsh-model-favorites-v2.3.1`。
- 2026-12-11 —— 2.3.2：`Alt+↑/↓` 改为全局作用于高亮模型/分组（搜索框也可用），
  修复从分组标题按方向键导致焦点绕回顶部；通用设置新增「记住思考档位」开关；
  分组间分隔线加粗、最后分组与底部分隔线贴合；docs/版本同步。重新打包安装，
  tag `dsh-model-favorites-v2.3.2`。
- 2026-12-11 —— 2.3.3：菜单改为无水平内边距、分组条带整宽贴边（两侧 4px 间隙
  消失），行/搜索/底部内容以 4px 外边距 + 12px 内边距保持对齐；滚动条 thumb
  默认透明，指针进入列表后才显现。重新打包安装，tag `dsh-model-favorites-v2.3.3`。
- 2026-12-11 —— 2.3.4：原生滚动条导致出现/消失时右侧仍留 gutter，改为隐藏原生 scrollbar
  + 自定义 overlay thumb；收藏行的拖拽把手与其它行共用 18px leading 槽位，模型名左对齐。
  重新打包安装，tag `dsh-model-favorites-v2.3.4`。
- 2026-12-11 —— 2.3.5：收藏拖拽增加与分组一致的发光插入线（按指针在行的
  上半/下半决定 before/after），源行变暗，原生整行 ghost 换成小型模型名 chip；
  修复拖到自身/重复行时指示线出现在 provider 副本上的问题。重新打包安装，
  tag `dsh-model-favorites-v2.3.5`。
- 2026-12-11 —— 2.3.6：采纳 UI 审计中影响最大的四项——菜单最小宽度 352，
  思考 chip 不再被压缩成 `M…`；分组标题/行统一 18px leading（provider 标题
  悬停显示拖拽点），左侧对齐；键盘高亮改为内描边、与指针 hover 区分，打开时
  首行不再像选中。重新打包安装，tag `dsh-model-favorites-v2.3.6`。
- 2026-12-11 —— 2.3.7：修复指针离开行/移到详情卡时把 highlight 重置为 -1，导致
  键盘在末行再按 ↓ 回到顶部；hover 底色改为 55% 主题 hover token，避免看起来像
  选中；键盘 ring 保留。重新打包安装，tag `dsh-model-favorites-v2.3.7`。
- 2026-12-11 —— 2.3.8：键盘行滚动改为按 body 可视区 + 粘性分组条带高度计算，
  不再用忽略 overlay 的 scrollIntoView；末行继续按 ↓ 时活动行保持可见且不钻到
  条带后面；粘性条带加不透明底层，滚动行不会透出。重新打包安装，tag
  `dsh-model-favorites-v2.3.8`。
- 2026-12-11 —— 2.3.9：分组标题的上下 padding 从 9/3 改为对称的 6/6，
  让组名在横条内垂直居中。重新打包安装，tag `dsh-model-favorites-v2.3.9`。
- 2026-12-11 —— 2.3.10：提供商标题不再是整条可拖拽，只有左侧拖拽点可抓取；
  标题其余部分恢复普通 pointer，点击仍然折叠/展开。重新打包安装，tag
  `dsh-model-favorites-v2.3.10`。
- 2026-12-12 —— 2.3.11：修复键盘滚动时鼠标停在列表内、列表在指针下滚动触发
  mouseover，把 highlight/mode 改成 pointer 导致选中框消失；指针 hover 只写
  pointerIndexRef + CSS 底色，不再写键盘 highlight；Enter/Alt 在 pointer 模式
  下用 hover 行，键盘模式只认 highlight。重新打包安装，tag
  `dsh-model-favorites-v2.3.11`。
- 2026-12-12 —— 2.3.12：区分空目录（当前没有可用模型）和搜索无结果（显示查询词
  + 清除搜索按钮）；错误态增加原因提示，保留重试；加载/空/错误/不可用状态改成
  居中最小高度面板。重新打包安装，tag `dsh-model-favorites-v2.3.12`。
- 2026-12-12 —— 2.3.13：空态/加载/错误/不可用状态包进 `.mfp-body`，修复
  `.mfp-scroll-wrap` 在无 body 时把状态内容压到 footer 上；状态面板最小高度
  调整为 96px。重新打包安装，tag `dsh-model-favorites-v2.3.13`。
- 2026-12-13 —— 2.4.0：适配 DSH 0.3.0-rc.1 的模型菜单细节面板。根因是遮蔽
  `conversation.input.model` 席位时只声明了 `label` / `options` 两个子席位，
  而 0.3.0 的官方选择器还声明了 keyed 的 `pane`；于是「智能体协作」（Agent
  Teams）那一行拿到的是未定义的 `openPane`，点了没有反应。现在补上 `pane`
  子席位、在 options 里传入 `openPane`，并在选择器内渲染钻取面板（带返回按钮，
  Esc / Shift+Tab 退回模型行，Tab 离开菜单，退回后焦点回到该行）。第二个问题：
  面板内容其实一直渲染，只是菜单高度被算成标题那一条——`fitMenu` 在固定高度下
  量 flex 子项，量到的是被压缩后的高度，形成越量越小的死循环；改成测量时临时把
  内联高度设为 `auto`，并让面板子项不参与收缩。2.4.2 最终改成结构化方案：面板不再
  参与列表的固定高度模型——`fitMenu` 遇到面板直接返回“自适应”，滚动容器改为
  `flex:0 0 auto`，面板 body 自带 `max-height` 并内部滚动。这样菜单按内容撑开，
  长面板在自己的滚动区里滚，不再依赖任何测量时序。打包安装到 desktop profile，
  运行态槽位检查确认 `pane` 子节点与 `agent-team` 面板占用者都在。tag
  `dsh-model-favorites-v2.4.2`。
- 2026-12-14 —— 2.4.4：修复思考档位 chip 只在首行出现的问题。记忆本身按
  provider/model 存取、没有位置分支，但 chip 的渲染条件绑在键盘高亮下标
  `index === highlight` 上：`highlight` 每次打开都为 0，而指针悬停不再写
  `highlight`，于是只有首行（以及当前选中行）显示思考档位，其它行既看不到
  记住的档位，鼠标用户也无法直接点开它们的档位菜单。改为始终渲染 chip，
  由 CSS 按 `:hover`、`[data-hl="1"]`、`[aria-selected="true"]` 显示；
  任意行悬停即可看到并修改该模型记住的档位，选中模型时按原逻辑恢复记忆。
- 2026-12-15 —— 2.4.5：三方只读审计（代码质量、功能行为、DSH 集成）后按讨论
  方案修复。键盘/焦点：小目录（≤8 模型）聚焦菜单容器、输入法组合输入忽略菜单
  按键、搜索框保留 Home/End、首次 ↓ 不再跳过第一行、折叠分组后重置/重定位
  高亮、指针索引重置、思考面板获得初始焦点并支持方向键/Home/End/Esc 返回、
  控件卸载后焦点回落。思考记忆：只在 `directory.select` 成功后写入/清除，
  默认项可清除已记住的档位，DeepSeek 账号/official 的 `off` 按官方规则隐藏且
  不会从旧记忆恢复。交互：思考面板隐藏搜索框、触屏行显示 chip、搜索期间点击
  分组标题不写折叠状态、选择错误改为紧凑 `role=alert`、部分提供商失败显示
  警告与重试、搜索变化滚动回顶。集成：`engines.dsh` 移到 manifest 顶层、
  席位注册等待 `modelDirectories` 且冲突时不再注册残缺影子、`directory.load()`
  捕获 rejection、`locale.register` 进 `ctx.effect`、外部 pending/selecting
  计入 busy、Host 能力路由超时/按实例清缓存/错误脱敏。完整 ARIA listbox、
  焦点陷阱、跨标签页写合并、收藏上限提示、`useDocumentPortal` 迁移、徽标渲染
  与有界并发列为后续工作。
- 2026-12-15 —— 2.4.5 修改后复核：补上小目录菜单挂载后聚焦（依赖 `anchor`）、
  非交互区域点击保持焦点、无搜索时按钮失焦回退菜单、`highlightMode` 触发详情卡/
  滚动 effect、错误来源区分（目录 Retry 不再误用于选择失败）、部分提供商全失败
  时仍显示警告、effort 面板焦点只在进入时调度一次、Back 按钮纳入方向键导航、
  关闭记忆开关时不读取旧记忆、收藏副本按所在分组决定 Alt+↑/↓ 重排目标，并补齐
  reduced-motion 对开关/拖拽点/箭头 SVG 的覆盖。文档同步说明插件面板与思考面板
  的焦点返回差异。
- 2026-12-15 —— 2.4.6/2.4.7：修复滚轮进入新分组时吸顶组名盖住第一个模型。
  2.4.6 在滚动动画途中立即吸附一次，浏览器的滚轮/触摸惯性会在吸附后继续把
  第一行推到组名下面；2.4.7 改为监听滚轮/触摸手势，等滚动停稳 150ms 后，
  若刚进入的分组顶部越界不超过 160px 就拉回到分组顶部，同一次进入只吸附一次，
  之后继续滚动保持原生。纯程序滚动（键盘/搜索重置）不触发吸附。
- 2026-12-15 —— 2.4.8：用户反馈 2.4.7 停稳后回跳像自动跳一下、滚动不顺畅。
  改为接管模型列表的滚轮：自行用 rAF 指数缓动滚轮步进，不再按整格跳；
  向下滚轮的目标将要越过下一个分组顶部时，目标直接钳在分组顶部（不越界再回跳），
  并留下 120px 停顿量：下一格滚轮停在原地，再下一格才滚入分组；停顿量在
  160ms 无滚轮后清除。触摸、键盘、搜索重置等程序滚动保持原生，外部滚动被
  rAF 检测后接管新位置；`prefers-reduced-motion` 下跳过缓动直接到位。
  测试页验证了分组顶部钳位、一格停顿与再下一格滚入的目标序列。
- 2026-12-15 —— 2.4.9：用户截图指出停顿时组名上方还有一道细缝（1px 分组
  分隔线）：`boundariesOf` 原来对准 `.mfp-group` 边框盒顶部，而吸顶条带在
  `border-top` 之后，需再多滚 1px 才真正贴顶。改为加上 `borderTopWidth` 对准
  条带文档流顶部，停顿时组名立即完全吸顶。
- 2026-12-15 —— 2.4.10：对照 OpenChamber 源码讨论滚轮差异（其列表为虚拟列表 +
  原生滚动 + 列表外单层吸顶 overlay，无滚轮接管/停顿，行高约 31px）。按用户
  选择「一格约 1.5 个模型」把滚轮增量乘以 0.5（标准 100px 一格约 50px ≈
  1.47 个 34px 行），分组顶部停顿量从 120px 调到 60px，仍保留约一格滚轮的
  停顿，避免首行被组名轻易盖住。
