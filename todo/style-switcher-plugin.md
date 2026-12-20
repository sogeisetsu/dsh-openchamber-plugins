---
title: 视觉风格切换面板（dsh-style-switcher）
status: done
created: 2026-11-21
last_reviewed: 2026-12-13
owner: 我
related:
  - plugins/dsh-style-switcher/
---

# 视觉风格切换面板（dsh-style-switcher）

## 想法

在左侧栏提供「视觉风格」全局面板，允许用户为整个 DSH 界面挑选一套精调外观：
- 内置 **18 套视觉风格**（极简、霓虹、像素、GitHub、VS Code、Blue、护眼、蘑菇王国、洛圣都、樱花、深海、报纸、Claude、Open Code、济南、巴黎、终端、ZCode），每套都含浅色与深色两套调色板；
- 支持「浅色和深色使用同一种风格」或**浅色/深色分别挑选风格**（含一侧保持宿主默认、另一侧套用风格）；
- 自带 **12 个 SIL OFL 1.1 字体文件**（11 个字体族，含思源黑体/宋体、缝合像素 12px、Inter、IBM Plex Sans/Mono、Lexend、Atkinson 易读体、JetBrains Mono、Fira Code、Source Code Pro），并可通过 Host 路由枚举**本机已安装字体**，分别覆盖「界面与对话」「代码」「终端」三个字体角色；
- 部分风格在对话区带有低透明度**白线稿/简笔画水印**（济南趵突泉与超然楼/观澜亭、巴黎铁塔与塞纳河桥、深海水波与气泡、像素金币与水管工）或实心低透樱花花瓣平铺，侧栏、标题栏与输入框保持干净。

## 为什么重要

- DSH 原生只提供浅色 / 深色 / 跟随系统三档基础外观，缺少像 OpenChamber 那样丰富的多主题与配色个性化能力；
- 长时间阅读与编码对对比度、色温、圆角、阴影以及中英文/代码等宽字体有强烈个人偏好（例如豆沙绿护眼、Claude 暖白纸面、OpenCode 工具灰、CRT 磷光终端）；
- 把配色 token 派生、WebFont 托管、本机字体枚举和对话区轻量线稿水印整合在一个独立 bundle 中，即开即用且停用后零残留。

## 当前进度与关键技术决策（1.2.1 → 1.2.17）

- **已迁入本仓库**：源码位于 `plugins/dsh-style-switcher/`（包名 `dsh-style-switcher`，当前版本 `1.6.3`）；2026-12 收尾时已用 `pnpm pack` 产物替换开发期 `link:` 安装，desktop profile 现在记录的是 `file:` tarball，`node_modules/dsh-style-switcher` 是真实目录。
- **插画与水印**：
  - 统一采用**白线稿 / 简笔画**语言（樱花为实心低透花瓣），大幅下调不透明度，确保不影响正文阅读；
  - 装饰画挂在对话根 `[data-phase]:not([data-phase="plain"])` 的 `background-image`，位于正文之下，不污染侧栏、顶栏；
  - 排除了宿主输入区自带的 `[data-phase="plain"]`，并为 `[data-composer-card]` 填充不透明中性底色（浅色 `#ffffff`、深色 `#2c2c2e`），彻底解决输入框被插画渲染或透底的问题；
  - 废弃了早期会让平铺图案“只剩上半截”的 `--dshss-veil` 底部遮罩。
- **Claude / Open Code 配色**：
  - `claude` 对齐 Desktop 应用配色（深色 `#151515` 对话 / `#111111` 侧栏 / `#f0efec` 正文 / `#d97757` 强调；浅色暖白纸面 `#faf9f5` / `#c96442`），字体栈改无衬线（Anthropic Sans → Inter → Noto Sans SC）；
  - `opencode` 对齐官方 `oc-2.json`（`desktop-theme.json`）token（深色 `#1c1c1c` / `#232323` / `#ededed` / `#fab283`）。
- **品牌标记**：
  - 回退了会导致尺寸失控的 CSS `::after` + mask 替换方案，改为仅通过 `--dshss-brand-tint` 给官方鲸鱼与字标染色，几何尺寸保持宿主原生；
  - `assets/artwork/whale-line.svg` 与 `assets/artwork/whale-pixel.svg` 已备好，待后续通过注册 `sidebar.brand.mark` / `conversation.hero.brand.mark` 插槽组件并消费宿主 `size` prop 的正规方式接线。
- **排版与字号边界**：
  - 插件不触碰任何 `font-size`、`size-adjust` 或行高指标，只管颜色、圆角、阴影、字体族与装饰层；
  - 之前本机代码/终端字号偏大已查明是 `~/.dsh/profiles/desktop/cordis.patch.yml` 中写死了 `codeFontSize: 14` 与 `terminalFontSize: 18`，已从 profile 补丁清理。

## 2026-12 重启：宿主已到 `0.2.2-rc.5`

暂停期间宿主前进了 4 个 RC，插件当时只对齐到 `rc.1`，且本机安装已被移除。本轮按下面的顺序推进（每步一个提交，分支 `dsh-cbce0330-8c09`，不合 main）：

1. **P0 环境复位**：把 `main` 合入分支、重新以目录方式 link 安装、修正本文与索引里"link 安装中"的失真描述。
2. **P1 与 `rc.5` 对齐**：`DEFAULT_ALIAS_ROWS` 改为由脚本从宿主 `design-platform.css` 生成；补齐 `--dsw-specific-input-major` / `--dsw-specific-selector` / `--dsw-specific-menu` / `--dsw-menu-surface-fill` / `--dsw-alias-card-fill` / `--dsw-alias-label-on-color` / `--dsw-alias-border-selected`；composer 去掉写死字面色与 `!important`；9 个 `--shiki-token-*` 跟随风格；字体读取加状态机与 macOS/Linux 兜底；新增 `link` 角色并修正 `claude` / `opencode` 配色（依据 `oc-2.json` 与 Claude Desktop 生产 token）。
3. **P2 字体重构**：字体拆成界面骨架 / 对话正文 / 标题 / 代码 / 终端 5 个槽位，每槽支持西文 + 中文双字体与代码连字；`ui` / `code` / `terminal` 三个角色改走 `ctx.theme.setFontFamily()`，让「设置 → 通用」显示同一套字体；其余两个槽位由插件 CSS 承担并标注。
4. **P3 面板改版**：参照 GitHub Appearance 的两张预览卡 + 色卡行 + 分类筛选，卡片预览改用该风格真实 token 渲染。
5. **P4 收尾**：品牌标记按 `sidebar.brand.mark` / `conversation.hero.brand.mark` 插槽化、`plumber.svg` 原创化、包名去掉 `@local/`、`pnpm pack` 后按 tarball 真实安装。

关键技术事实（已核实，宿主 `0.2.2-rc.5`）：`ctx.theme` 提供 `setFontSize(role, px)` 与 `setFontFamily(role, value)`，字体设置落在 profile 的 `cordis.patch.yml` 的 `ui-theme` 行；`overrideTokens` 不校验 token 名；`--shiki-token-*` 是普通 CSS 变量，声明在 `:root` 与 `body[data-ds-dark-theme]`；终端画布读取 `getTheme().fontFamilies.terminal`，写 CSS 变量对它无效。

## 待解决问题与后续演进方向

1. **宿主 `DEFAULT_ALIAS_ROWS` 漂移与新增 token 覆盖**：
   - `client.js` 中快照注明针对 `0.2.2-rc.1`，而当前宿主 `0.2.2-rc.3` 的 `design-platform.css` 新增了 `--dsw-specific-input-major`、`--dsw-specific-selector`、`--dsw-specific-menu`、`--dsw-alias-card-fill`、`--dsw-alias-label-on-color` 等 token，且 `shiki.css` 提供了 `--shiki-token-*` 代码高亮变量；
   - 补齐这些 token 后，既能消灭 `[data-composer-card]` 上的 `!important` 硬编码，又能让代码块语法高亮随风格联动。
2. **自定义字体与宿主原生设置联动 / 跨端兼容**：
   - DSH `0.2.2-rc.3` 的 `ctx.theme` 已原生支持 `setFontFamily(role, value)` 与持久化设置；目前插件用 `localStorage` + `overrideTokens` 独立维护；
   - Host 侧 `index.js` 目前仅在 `win32` 下通过 `reg query` 读取本机字体，macOS / Linux 返回空数组（且前端将空数组误判为“读取本机字体失败”）。
3. **面板易用性与视觉体验增强（参考 OpenChamber 主题系统）**：
   - 20 张卡片平铺较长，可增加分类筛选（极简/编辑器/护眼阅读/复古像素/城市与自然）或搜索；
   - 分开选择浅色/深色时，当前 `StyleCard` 的 `active` 高亮只看 `selection.light`，深色模式下不够直观；
   - 可选支持导入 OpenChamber / VS Code 主题 JSON 或自定义微调强调色。
4. **品牌标记插槽化与版权细节**：
   - 按 `sidebar.brand.mark` 插槽契约（接收 `{ size }`）接入像素鲸鱼/线稿鲸鱼；
   - 将 `plumber.svg` 进一步做原创像素变体，最后改名为无 `@local/` 前缀的正式包名并完成 `pnpm pack` 真正安装。

## 实现记录

- 2026-11-21 —— 从默认工作区迁入本仓库 `plugins/dsh-style-switcher/`（版本 `1.2.17`），把本机 desktop profile 的开发期 `link:` 指向切至本仓库目录，并完成全面评测与优先级路线图。
- 2026-12-02 —— 重启开发（P0）：把 `main` 合入分支、重新以目录方式 link 安装（`application: applied`，资产路由 `HTTP 200` 证明 Host 半已在线上）、按 `rc.5` 重排路线；后续 P1–P4 见上一节。
- 2026-12-02 —— P1（`v1.3.0`）：`DEFAULT_ALIAS_ROWS` 改由 `scripts/gen-default-tokens.mjs` 从宿主 `0.2.2-rc.5` 生成（178 行，补齐 8 个缺失 token）；新增 `link` 角色；composer 去掉写死字面色与 `!important`；9 个 `--shiki-token-*` 与代码块底色跟随风格；字体读取改状态机并补 macOS/Linux 枚举；`claude` / `opencode` 按权威源重标，修掉 `terminal` / `vscode` 的语义塌缩与三处近色，暗色 `ink-3` / `caption` 加对比度下限。
- 2026-12-02 —— P2（`v1.4.0`）：字体拆成界面骨架 / 对话正文 / 标题 / 代码 / 终端五个槽位，每槽西文 + 中文双字体；原生三角色改走 `ctx.theme.setFontFamily()` 并与「设置 → 通用」双向一致（记住原值、重置/卸载还原、用户手改后让位）；代码支持连字与字重；新增五区整体样张与逐槽样张；字体选择器改为自建 combobox（可搜、可滚、箭头居中），替换掉不可滚动、不可搜索的原生 datalist。顺手修掉 `opencode` 暗色「代码块与画布同色导致边框消失」：代码块底色与画布之间现在强制保留可见台阶。
- 2026-12-12 —— `v1.4.1`：修状态色可读性。VS Code 深色把语法字符串色 `#dcdcaa`（彩度只有 26）当成了 `warn`，4px 状态点看起来像灰泥；改用 VS Code 真正的 `editorWarning` 金 `#cca700`。同时在 `modeTokens` 里给 `warn` / `success` / `error` 加 3:1 下限（沿自身色相压暗或提亮，不掺灰），Open Code 浅色的警告与成功、Neon 浅色的成功、VS Code 浅色的警告都被这条兜住。
- 2026-12-12 —— `v1.4.2`：稳定性与可见性收尾。① 修掉三次渲染进程崩溃的根因：`setFontFamily` 同步发 `theme/change` 导致 `syncNativeFonts` 自我重入成死循环；改为微任务调度 + 写前打 pending + 重入锁，并加熔断、分阶段 try/catch、`localStorage['dsh-style-switcher.safe']='1'` 紧急停用开关。② 字体 token 移出覆盖层：不再写 `--dsw-font-family` / `--ds-font-family-code`，改由 `setFontFamily` 走宿主自己的重绑，界面骨架字体才真正生效。③ 修 `buildLayerTokens` 在"一侧保持默认"时读 `undefined.light` 的必崩隐患。④ Shiki 9 个 token 强制两两 ΔE 分离（核心 token ≥10），并给 github / vscode / claude / opencode / terminal 写入真实语法色。⑤ 折叠行摘要改为「西文 X · 中文 Y」，选择器「跟随当前风格」后标注实际字体；代码字体不支持连字时禁用勾选。
- 2026-12-12 —— `v1.4.3`：修"插件自我熔断"——`ctx.theme.overrideTokens()` 同样会同步发 `theme/change`，而 `theme/change` 处理器跑了含重注册的完整 sync，形成自我循环并触发熔断，表现为面板还在但切风格/字体全都不生效。现在覆盖层按选择签名去重、`theme/change` 只跑属性与字体、熔断改为"5 秒冷却 + 一分钟内三次才永久停用"。同时把 `cascadia-code` 的连字能力标为未知（它是系统字体，装没装我们判断不了），连字 CSS 追加 `font-feature-settings` 以兼容更多字体，中文选择器文案改为「不指定（中文用系统回退字体）」。
- 2026-12-13 —— `v1.4.4`：字体区文案与判定收尾。「不单独指定（中文用系统回退字体）」改为「不单独设置」并补一行中文字形回退说明；"跟随"项直接显示解析到的真实字体（解析不到显示「系统默认」）；连字能力三态化（支持 / 不支持 / 未知），Cascadia Code 这类系统字体不再被当成"不支持"而禁用勾选；每个槽位补一行"同时写入 设置 → 通用 的哪一项"提示。
- 2026-12-13 —— `v1.5.0` 尝试：面板改成 GitHub Appearance 式（模式分段开关 + 每侧一张外观卡 + 26px 色板行 + 折叠说明清单）。实机评估后**整体回退**：用户明确更喜欢原来的"大卡片（带名称与描述）/ 分别设置时两组 chip"。结论留存：这个面板是主列宽面板，选择入口需要"看得见名字和特点"，纯色块行信息量不够；回退用 `git revert` 单独提交，版本回到 `1.4.4`。
- 2026-12-13 —— `v1.4.5`：修「跟随当前风格」解析到插件自己的写入。`github` 这类风格只定义代码字体、不定义正文字体，界面骨架一旦选过 `IBM Plex Sans`（该槽位会写进 设置 → 通用 的「正文字体」），"跟随"回退时读到的是插件自己刚写进去的值，形成自指循环，标签也一直显示 IBM。现在新增 `nativeBaseline`：记录插件动手前宿主的值（用户手改则以手改值为准），"跟随"只对基线解析；风格没给该槽位字体时释放该原生角色、还给宿主。回归测试 `.tmp/font-follow-test.mjs`。
- 2026-12-13 —— `v1.4.6`：修"代码连字取消勾选无效"。原实现只在勾选连字或设置字重时才输出规则，取消勾选等于什么都不写；而 Fira Code / JetBrains Mono 这类字体**自带连字默认开启**，所以代码块一直是连字，只有面板里用内联样式画的样张会跟着变。现在 `font.on` 时恒定输出 `font-variant-ligatures` + `font-feature-settings`，关掉就真的关掉。实机同时确认：标题槽位、侧栏终端槽位均生效；西文选择器按设计不含 CJK 字体（思源宋体只在中文列表里）。
- 2026-12-13 —— `v1.4.7`：连字改三态（`null` = 跟随字体 / `true` / `false`）。默认 `null` 表示不输出任何连字规则，让每个字体保持自身默认——"没开自定义字体时是什么样，开了还是什么样"（VS Code + Cascadia Code 依旧连字）；复选框在 `null` 时显示为勾选（意思是"没有在干预"），用户取消才写入显式 `false`。存储 v4 → v5，v4 里的 `ligatures: false` 按"未设置"迁移，避免升级后把连字静默关掉。
- 2026-12-13 —— `v1.5.1`：字体选择器从"按脚本分家"改成"按角色分工"（方案 A）。原来的西文/中文两个列表靠**字体名关键词表**过滤：`华文姚体` 不含关键词就进了西文列表，`思源宋体` 命中"宋/思源"只能进中文列表——同一张词表给出的结果自相矛盾。现在两个选择器列出同一批字体（只保留"代码/终端只列该槽位适用家族"的类型过滤），仅排序不同（主字体列表把 CJK 排后、中文补充列表把 CJK 排前）；标签改为「主字体」「中文补充」，折叠行摘要沿用同样的词，中文补充为空的提示同步改写。注：V14 字体面板文案本来就只有中英双语、其余语言继承英文，这批新词条也按此办理。
- 2026-12-13 —— `v1.5.2`：`newsprint` 点阵调淡（浅色 alpha `.09 → .04`、深色 `.06 → .03`），与页面底色的对比从 1.19 / 1.15 降到 1.084 / 1.067，让纸纹存在但不抢正文。
- 2026-12-13 —— `v1.5.3`：标题槽位并入会话头标题（用户选的方案 B）。会话头的"这个对话的标题"是壳层 chrome，位于 `[data-phase]` 之外，由 `dsh-client-ui-conversation` 渲染为 `.titleRow > .titleCluster > .crumbs`；类名是 CSS Modules 生成、带每构建变化的哈希前缀，所以规则用 `[class*="_titleCluster"]` 按局部名匹配（DSH 升级后需回归一次）。宿主这些类自身不设 `font-family`，只设颜色/字号/字重，所以在 `_titleCluster` 上设字体即可由继承覆盖整条标题。新增笔记 `docs/dsh-conversation-header-dom.md`。
- 2026-12-13 —— `v1.6.0`：发布形态收口。包名去掉本地 scope（`@local/dsh-style-switcher` → `dsh-style-switcher`，同步 `cordis.patch.yml`、client 模块 id、`SOURCE`、README/资产说明/待办）；先跑 `plugin-name-audit`：npm registry 上 `dsh-style-switcher` 未注册、grep.app 无同名代码命中，生态里只有"主题/外观"类插件属概念重叠，按技能规则保留名字；最后 `pnpm pack` 并在 profile 里用 tarball 真实安装（依赖为 `file:…dsh-style-switcher-1.6.0.tgz`、`node_modules/dsh-style-switcher` 为真实目录、Client/Host 注册在线）。
- 2026-12-13 —— `v1.6.1`：修"切风格时字体不跟着变"。`applyNativeFonts` 用"最近 2.5 秒内写过就跳过同步"来避免把自己的写入误判成用户手改设置，但这条窗口把**用户紧接着的下一次选择**也一起跳过了：切换后目标字体没写进去，界面停在上一套字体，来回切一次（超过窗口）才生效。现在改为按"目标值是否等于上次写入"判断——只要用户改了选择就立即写入、覆盖在途写入；窗口只用于抑制误判。
- 2026-12-13 —— `v1.6.2`：修"可能卡在某套字体上下不来"。插件要记住"用户原来的字体"才能在切到不带字体的风格（`minimal` / `neon` / `forest` / `dusk` / `blue`）时还回去；若页面在某套风格字体生效期间重载，可能把插件自己写进去的字体栈记成"原值"，之后每次"还回去"都只是重写同一个值。现在启动时用 `looksOwnedStack()` 检查基线是否等于 20 套风格中任意一套的字体栈，命中即判定污染、回退宿主默认并接管该角色。
- 2026-12-13 —— `v1.6.3`：把"切风格"路径改成通用实现，不针对个别风格。① 选风格时清掉 `overridden` / `pending` 两个锁存：用户点风格就是明确指令，不该被旧的"疑似手改"标记拦住；② 外部手改检测加入 `lastLive` 比较——只有 live 值**相对上一次观测真的变了**才算外部修改，避免"写入还没落地"被误判成手改而永久冻结该角色；③ 目标值比对保留，任一次选择都立即生效。适用于全部 20 套风格与三个原生角色。
- 2026-12-13 —— `v1.6.4`：按发布评审意见收口。① 打包产物改放到主检出目录 `<repo>/.tmp/packs/`，profile 的 `file:` 依赖不再依赖工作树是否存在（与仓库里其它插件一致）；② 明暗分离选择时，系统深浅色切换会解析出另一套风格——这同样算"切风格"，现在也会清掉手改锁存，避免把上一套风格的字体留在刚生效的那一侧；③ 未被插件管理的原生角色，其宿主值一旦变化就采纳为新基线（之后释放回的是读者自己的值，而不是加载时的旧值）。文档同步：`todo` 状态改 `done`、插件 README 补版本标注并修掉"手改后让位"与"切风格立即生效"之间的措辞冲突。
- 2026-12-13 —— `v1.7.0`：评审遗留的两个边界修正。① `looksOwnedStack` 改为**按角色**比对（text 只对 `fontFamily`、code 只对 `codeFontFamily`、terminal 不参与），避免某套风格的代码字体栈被误判成正文字体基线；② 卸载清理只在"宿主当前值仍等于插件写入的值"时才还原，读者后来在设置里手改过的角色保持他们的选择。
- 2026-12-13 —— `v1.7.1`：字体面板补齐 6 种语言（`ja` / `es` / `fr` / `de` / `ru` / `pt`），并把中文/英文的 `fontsHint` 更新为"主字体 + 可选中文补充"的新模型。新增 `.tmp/locale-coverage-test.mjs`：断言 8 种语言的键集合完全一致（当前 96 个键、其中字体面板 43 个），且不存在空值或裸键名；插件 README 同步说明。
- 2026-12-13 —— `v1.7.2`：解耦（E 轮）。客户端产物按 DSH 的加载模型必须单文件（`__ModuleLoader__.load` 不支持相对导入、安装期不打包），因此采用"源码分层 + 生成单文件"：`src/` 拆成 16 个有序片段（boot / palette / looks-base / looks-added / tokens / host-tokens / fonts / styles / copy-base / copy-v11 / copy-v14 / state / components / pickers / plugin / tail），`scripts/build-client.mjs` 按固定顺序拼回 `client.js` 并支持 `--check`；`gen-default-tokens.mjs` 改为写 `src/host-tokens.js`、写完自动重建产物。拆分**逐字节无损**（重建仅多一行 banner），所有既有测试通过；最大文件从 4255 行降到 613 行。
- 2026-12-13 —— `v1.7.3`：`claude` 两处修正。① 中文字体链改为 Claude 自己的真实顺序（`PingFang SC → Microsoft YaHei → Noto Sans CJK SC`，依据 [claude-font-fix](https://github.com/Azzoril/claude-font-fix) 对 `--font-anthropic-serif` 的实测）：Claude 自己不带中文字体，Windows 上就是雅黑；此前我们插了内置 `Noto Sans SC`，中文并不像 Claude。② 去掉对话背景那层 clay 色 8% 径向渐变（观感"发脏"）。
- 2026-12-13 —— `v1.7.4`：修"整体预览永远没有连字"。`FontSpecimen` 没有做"跟随风格"回退解析，槽位为跟随时拿到的是 `undefined`，于是预览回退到界面字体（无代码连字），勾不勾都看不出来；现在与槽位样张一致地用 `fontStack(...) || lookStack(slot, look)`。
- 2026-12-13 —— `v1.8.0`：新增第 21 套外观 `zcode`（Z.ai 的 agentic IDE）。配色直接取自上游开源仓库 `zai-org/ZCode` 的 `.theme-zai-light` / `.theme-zai-dark` token：浅色画布 `#f8f8f8`、卡片 `#ffffff`、侧栏 `#f0f0f0`、纯黑品牌色 `#000000`、强调蓝 `#4099ff`；深色画布 `#161616`、面板 `#202020`、卡片 `#2b2b2b`、纯白品牌色 `#ffffff`、强调蓝 `#80beff`；圆角按 Tailwind 小半径（4/6/8/12/16/16）；系统 sans / mono 字体栈。语法色取该项目的轨迹与终端色系。8 种语言的名称与描述同步补齐。
- 2026-12-13 —— `v1.8.1` / `v1.8.2`：连字判定改为**实测**。系统字体栈（如 ZCode 的 `ui-monospace…Consolas`）以前只知道"未知"，复选框可勾但预览毫无变化；现在用两个隐藏 span 渲染 `=> !== -> …`、一个强制开一个强制关，比较宽度差判断字体是否真的会连字（结果按栈缓存，webfont 加载完成后重测一次）。通用字体关键字也不再当字体名展示：`ui-sans-serif` → 「系统界面字体」、`ui-monospace` → 「系统等宽字体」（8 语言）。
- 2026-12-13 —— `v1.9.0`：按用户取舍整理外观集合。删除 `pixel`（像素风）、`forest`（森系）、`dusk`（暮霞）三套及其插画/文案；`pixel-core` 改名为「像素 / Pixel」并更新简介（id 保持不变，避免已选用户被重置）。**预览改为跟随当前配色**：风格卡片的缩略图按当前浅/深色渲染（原来每张卡片用自己的代表色，导致深色浅色混排）；分别设置时，浅色那一组按浅色渲染、深色那一组按深色渲染；面板通过只读的 `theme/change` 订阅跟随宿主切换。另修复整体预览不解析"跟随风格"字体回退的问题。
- 2026-12-13 —— `v1.9.1`：修零圆角外观在窗口里仍然圆角。桌面壳层用自己局部的 `--dsh-windows-content-radius: 16px`（定义在 `[data-windows-titlebar] .frame` 上、由 `.centerCol` 取用）画对话栏左上角，这个变量不属于 `--dsw-radius-*` 家族，之前的覆盖层碰不到它。现在每套外观额外发布 `--dshss-content-radius`（取 `radiusScale.lg`），并用更高优先级的规则 `html[data-dsh-style] [data-windows-titlebar] [class*="_frame"]` 把它接到壳层变量上；只在选中非默认外观时生效。
- 2026-12-13 —— `v1.9.2` / `v1.9.3`：圆角修正的两次返工。① 第一版选择器写成后代（`html[data-dsh-style] [data-windows-titlebar] …`），而宿主把 `data-windows-titlebar` 挂在 `<html>` 上（与 `data-dsh-style` 同一元素），规则根本没命中；改为两种层级都覆盖。② 更稳的做法是直接在**消费变量的元素**（`[class*="_centerCol"]`）上设值——元素自身属性优先于从 `.frame` 继承的值，不必与宿主规则拼优先级；取值改用已确认生效的 `--dsw-radius-lg`，不再依赖新增变量。实测：像素/蘑菇王国/终端 变为直角，报纸 4px，Claude 20px。
- 2026-12-13 —— `v1.9.4`：两处可读性调整。① `claude` 的主按钮原来白字压在 `#d97757` clay 上只有 3.0–3.1:1（Claude 原设计就是这种大字号用法），压深一档到 `#b85635` 后浅色 4.75:1、深色 4.59:1。② `ocean` / `terminal` 深色下侧栏与画布几乎同色（1.001 / 1.006），把侧栏各压深一档：ocean `#061620 → #020f17`（1.05）、terminal `#060a06 → #020402`（1.04），保持同色系但能看出分界。
- 2026-12-13 —— `v1.9.5`：插件详情页简介改为**跟随界面语言**。DSH 的详情页只有在 locale 里声明了 `meta.detail` 时才显示该文档，否则回退到包内 `README.md`（英文）。现在 `locale/en.json` → `docs/DETAIL.md`、`locale/zh.json` → `docs/DETAIL.zh.md`，各带一张共用插图 `docs/preview.svg`（无文字、明暗都可读）；`package.json` 的 `files` 增加 `docs`。功能说明仍以 `meta.description` 为准，README 保留给开发者。
- 2026-12-13 —— `v1.9.6`：handoff review 第 1 轮后的修复。① 补回上一轮被 `git checkout` 冲掉的 `panel.fontGenericSans` / `panel.fontGenericMono`（8 语言），并**落库** `scripts/check-copy.mjs`：语言间键集合对等、无空值/裸键、被客户端使用的键必须存在（这次漏检的正是"8 种语言都缺同一个键"，只做语言间对等看不出来）。② 详情页文档的字体数量与"不带字体"名单按实际数据改正（12 个文件 / 11 个家族；3 套只有配色、GitHub 只有代码字体）。③ 文档不再让人手改生成产物（`ASSET_VERSION`/`FONT_FACE_VERSION` 指向 `src/fonts.js`，删掉已不存在的 `FONT_CATALOG`）。④ 删除死规则 `[class*="_frame"]`（只留消费变量的 `_centerCol`）、死字段 `nativeFont.available` 与 `nativeFamilies`；`package.json` 描述改 Eighteen；README 结构表按实际行数重算。⑤ `build-client.mjs` 增加 `src/` 与 `PARTS` 集合断言，漏登记新文件会直接报错。
- 2026-12-13 —— `v1.9.7`：handoff review 第 2 轮后的修复（都是第 1 轮新增守卫自身的问题）。① `check-copy.mjs` 的"动态键族"覆盖有洞：`panel.fontSlot*` 来自 `FONT_SLOT_LABEL` 字面量对象、`panel.fontSyncLocal` 在 `t()` 的三元分支里，原来的 `t('…')` 扫描都看不到。改为扫描 `src/` 里**所有完整**的 `'panel.*' / 'style.*'` 字面量（排除后面紧跟 `+` 的前缀），覆盖从 81 键升到 94 键——现在词典里每个键都被使用侧引用。实测删掉 `panel.fontSlotUi` 会让脚本报 `used but not defined`。② README 里 `check-copy` 的失败条件措辞把方向说反了（不是"unused"），已改为 used-but-undefined。
