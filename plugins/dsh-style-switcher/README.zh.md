# dsh-style-switcher

[![DSH compatible | 0.4.x (>=0.4.0-rc.1)](https://img.shields.io/badge/DSH_compatible-0.4.x_%28%3E%3D0.4.0--rc.1%29-4D6BFE?style=flat-square&logo=deepseek&logoColor=white)](https://github.com/deepseek-ai/deepseek-harness)

[English](README.md) | 中文

![概览：视觉风格面板](docs/overview.zh.png)

在左侧边栏新增 **Visual styles**（`视觉风格`）面板，为整个 DeepSeek Harness 界面带来十八套精调外观，浅色与深色可分别选择，另有随包 OFL 网页字体与五个插槽的纯 CSS 字体覆盖。DSH 自带的 **设置 → 通用** 字体仍是基线：本插件只读取，仅在升级时写入一次，以撤销旧版本镜像写入的值；侧边栏终端仍由那里管理。在独立的空白新会话首页，标题会跟随当前外观与界面语言：十五套外观各有自己的 slogan，极简、蓝与护眼继续使用 DSH 自带标题。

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

- DSH `^0.4.0-rc.1`，并自带主题、布局、侧边栏、对话与语言视图（`@deepseek-ai/dsh-client-ui-theme`、`@deepseek-ai/dsh-client-ui-layout`、`@deepseek-ai/dsh-client-ui-sidebar`、`@deepseek-ai/dsh-client-ui-conversation`、`@deepseek-ai/dsh-client-locale`）。
- 安装后重启 DSH 一次。Host 端以单个脚本提供 `client.js`，因为模块加载器（Module Loader）无法解析相对导入，所以生成的插件包（bundle）也保持单文件。
- 所选外观以及用于恢复的停用标记保存在 `localStorage`；外观与字体选择都不会写入 DSH 配置档案（profile）。
- Host 端的字体路由不另设鉴权门：`webServer.register` 已经拒绝未认证调用（已验证：未认证请求插件资源路由时，在任何处理器运行前就返回 401）。早期版本曾调用 `connection.authorizeIndex(req, res)`，但 `connection` 服务并不提供这个方法，导致每个请求都返回 404，客户端始终列不出本机字体。

## 安装

```sh
dsh plugin --profile <profile> add dsh-style-switcher@1.20.0
```

也可以从 <https://github.com/sogeisetsu/dsh-openchamber-plugins/releases> 下载发布压缩包，把下载的 `.tgz` 路径传给同一条命令。需要 DSH `^0.4.0-rc.1`；安装后重启 DSH 一次。

## 使用

点击左侧边栏的调色板图标打开 **Visual styles**（`视觉风格`）。选中即生效——token、代码高亮、菜单与窗口边框一起跟着变——并保存在本机。浅色与深色可共用一套，也可各用各的。

### 外观

| ID | 名称（`en` / `zh`） | 特点 |
| --- | --- | --- |
| `minimal` | Minimal / 极简 | 近乎素净的纸白表面，阴影克制 |
| `neon` | Neon / 霓虹 | 深空背景，青色与洋红辉光从上方两角漂向中部色带并在那里沉淀，下半屏保持静止；浅色模式把同一组色相降低一个八度（紫/品红），因为青色只在深色画布上才立得住 |
| `pixel-core` | Pixel / 像素 | Fusion Pixel 12px 点阵字体、0px 圆角、硬阴影与主色块；没有扫描线或插画 |
| `github` | GitHub | GitHub 浅色与深色配色，配 Fira Code |
| `vscode` | VS Code | 经典 VS Code 深色与浅色界面，配 Cascadia Code |
| `blue` | Blue | 平静的单色蓝配色 |
| `eyecare` | Eye comfort / 护眼 | 低对比的豆绿色阅读表面 |
| `mario` | Mushroom Kingdom / 蘑菇王国 | 蓝天 / 夜空、像素金币，深色下还有 8-bit 水管工水印 |
| `gta` | Los Santos / 洛圣都 | 日落橙与夜色紫渐变 |
| `sakura` | Sakura / 樱花 | 暖纸底色与低透明度飘落樱花平铺 |
| `ocean` | Deep sea / 深海 | 深蓝海水与细线条波浪、气泡水印 |
| `newsprint` | Newsprint / 报纸 | 米白纸张、Noto Serif SC 与半调网点 |
| `claude` | Claude | Claude Desktop 的真实色阶：`#fcfcfb` 浅色画布 / `#151515` 深色，象牙色 `#f0efec` 文字，陶土色 `#d97757` 填充配更深的品牌色 `#c6613f`，另有独立的蓝色链接色（`#184f95` / `#8ab4f8`）；深色下对话区与右侧预览侧边栏共用提亮的 `#1c1c1b` 画布，左侧边栏保持 `#111111`，应用外框为 `#151515` |
| `opencode` | Open Code | 官方 `oc-2` 桌面配色：深色 `#161616` 画布、`#1c1c1c` 表面、`#ededed`/`#a0a0a0` 文字色阶与蜜桃色 `#fab283`；浅色 `#ffffff` 画布配钴蓝 `#3b5cf6` |
| `jinan` | Jinan / 济南 | 泉城青绿，配趵突泉与观澜亭线稿水印 |
| `paris` | Paris / 巴黎 | 塞纳河暮色，配埃菲尔铁塔与桥梁线稿水印 |
| `ibm` | IBM | Carbon Design System：IBM Plex 字体，十级灰阶上唯一一个交互蓝 `#0f62fe`，方角，无装饰底色 |
| `zcode` | ZCode | Z.ai 的 ZCode 工作区：中性灰画布（`#f8f8f8` / `#161616`）、黑白单色品牌、克制的天空色点缀、小圆角；深色对话区提亮到 `#1b1b1c`，应用外框仍为 `#161616`，引用摘要用 `#075985` / `#80beff` 与正文区分 |

### 新会话标题

独立会话的空白首页上，标题会跟随当前生效的外观和界面语言。十五套外观各有自己的 slogan：GitHub、VS Code、Claude、IBM 与 ZCode 使用各自的官方原文，OpenCode 与九套世界型外观使用原创 slogan。极简、蓝与护眼继续使用 DSH 自带标题。浅色与深色分别选择不同外观时，标题跟随当时生效的那一套。

只有 ZCode 有官方中文 slogan；其余中文及其他非原文语种都是贴合外观气质的文学化非官方译写。官方原文如下：

| 外观 | 官方原文 | 说明 |
| --- | --- | --- |
| GitHub | `Let's build from here` | [About 页](https://github.com/about)；无官方中文 |
| VS Code | `Build what comes next` | [当前官网标题](https://code.visualstudio.com/)；`Code editing. Redefined.` 为历史句；无官方中文 |
| Claude | `Keep thinking.` | [2025 品牌 campaign](https://www.youtube.com/watch?v=FDNkDBNR7AM)；当前官网首页为 `Question what's next`；无官方中文 |
| IBM | `Let's create` | [当前品牌平台](https://newsroom.ibm.com/2022-02-16-With-Lets-create,-IBM-Launches-Brand-Campaign-to-Accelerate-Innovation-with-Clients-and-Partners)；`THINK` 为历史；无官方中文 |
| ZCode | `Simple, Fast, Vibe‑Ready !` / `简单、迅捷、氛围十足！` | [英文](https://zcode.z.ai/en) / [中文](https://zcode.z.ai/cn)；官方中英双语 |

OpenCode 没有官方 slogan，其文案为原创；九套世界型外观的文案也全部为原创及译写。除表中列出的官方原文外，其余所有译文都是非官方译写，不是品牌官方版本；所有文案以 `src/slogans.js` 为唯一来源。标题文案在结尾不收标点，问号与感叹号除外；因此 Claude 官方原文末尾的句号在显示时省略。

### 自定义字体

五个独立插槽——界面外框、对话正文、正文标题、会话标题、代码与工具。每个插槽只取**一个**字体家族，并把它前置到当前外观/宿主的字体链上：所选家族负责绘制它支持的全部字形，中文则继续沿未改动的回退链走。原先独立的 CJK 选择器已移除：它本来只是同一条链上的第二项，却容易被理解成另一项独立设置，而文本选择器里本来就列有中文字体。旧版本存下的 `cjk` 值依然生效，只是不再提供对应控件。代码插槽仍只筛选专为代码设计的字体家族。

随包本地提供 8 个家族、共 14 个 SIL OFL 1.1 字体文件（Noto Sans SC、Noto Serif SC、Fusion Pixel、IBM Plex Sans、IBM Plex Mono、JetBrains Mono、Fira Code、Inter）；未随包的开源风格字体以及本机已安装的字体也可选用。完整样张同时渲染五个插槽，每个插槽展开时还会预览自己的示例。会话标题另有可选的字重覆盖并带实时预览，代码插槽还可选择连字与字重覆盖。

连字开关只出现在已知会绘制连字的字体上（`src/fonts.js` 中的 `LIGATURE_KNOWN`）；已知不支持连字的字体只给一行说明而不给控件，未收录的字体两者都不给。这里既没有禁用态开关，也没有「取决于字体」这种话：兑现不了承诺的控件，不如不给。

### 面板设计（Fluent，完全由宿主 token 驱动）

设置面板呈现为 **Fluent Design** 表面——分层卡片、共用的菜单材质、悬停时的景深——但它涂出的每个值仍来自宿主：面板随当前外观与浅色/深色方案重新着色，与界面其余部分完全一致。

| Fluent 基本要素 | 面板如何体现 | 值来自哪里 |
| --- | --- | --- |
| 材质（Acrylic） | 字体选择器的弹出层使用宿主的半透明菜单表面、`backdrop-filter: blur(18px) saturate(1.25)` 与 1 px 高光上沿 | `--dsw-menu-surface-fill`、`--dsw-shadow-lv2` |
| 景深 | 卡片静止时只有一条细边、不带阴影；悬停时上浮 1 px、提亮边框，并赋予**当前外观自己的**阴影高度 | `--dsw-shadow-lv1-blur`、`--dsw-alias-border-l4` |
| 光感 | 悬停、选中与激活态都是着色薄层，而不是另起一套新颜色 | `--dsw-alias-interactive-bg-hover`、`--dsw-alias-interactive-bg-hover-accent` |
| 动效 | 悬停、边框、阴影与插槽箭头统一使用 150 ms 缓动，在 `prefers-reduced-motion: reduce` 下整体禁用 | 仅样式表 |
| 尺度 | 统一的间距节奏（页面内边距 32 px、组间距 20 px） | 仅样式表 |

**几何形状并不固定。** 面板里每个圆角都是 `var(--dsw-radius-*)` 引用，因此卡片与控件会跟随当前外观自己的圆角尺度：默认外观下呈圆角，`pixel-core`、`ibm` 等方角外观下则是直角。这是特意做出的取舍——写死 Fluent 的 4/8 px 圆角会把所有外观的几何形状压成同一种，背离面板的初衷。所以 Fluent 的气质落在材质、景深、动效与间距上，不与外观打架。

共享的 ⓘ 控件与字重下拉框沿用自带控件：ⓘ 遵循信息按钮（Information）的样式（20 px 幽灵按钮、11 px 信息字形、经传送门（portal）挂载、悬停 300 ms 后出现且点击可固定的提示气泡），选择器则与偏好设置行的胶囊及经传送门挂载的 Menu 菜单一致（36 px 胶囊、半透明卡片、34 px 带勾选标记的行）。原生复选框保留宿主样式，并显式设置 `background` 与 `color`，确保在深色模式下依然可读。

## 设置

选择结果持久化在 `localStorage` 的 `dsh-style-switcher.active` 键下（`{ v: 6, same, light, dark, font }`）。`v2`/`v3` 条目迁移时，把每个旧字体角色读作对应插槽的首选字体；`v4` 条目中的 `ligatures: false` 读作「跟随字体」，避免升级悄悄关掉代码连字；`v5` 条目中的标题字体选择会一次性复制到新的会话标题插槽，让已保存的外观在拆分后得以保留。

- **设置 → 通用仍掌管自己的字体。** 它是本面板从主题快照读取的基线，绝不会被写入；侧边栏终端也由那里管理，因为 DSH 的 xterm 在 JavaScript 里读取 `theme.fontFamilies.terminal`，无法靠 CSS 契约改样式。一次性升级迁移会恢复旧版本经 `ctx.theme.setFontFamily` 写入的界面、代码与终端值，但仅当当前值仍与那次旧写入完全一致时才动手；之后在设置中做的修改优先。
- **保留与清除自定义选择。** 关闭自定义字体只是停止应用，这一区会明确说明已选配置仍被保存。局部的 **清除自定义字体** 操作会清空五个插槽、会话标题字重、连字开关与代码字重，不改动当前外观（页脚的「恢复默认外观」则会把两者一起重置）。由于清除不可逆，它会先请求一次确认——首次点击后进入五秒的待确认状态——旁边的共享 ⓘ 控件会说明会清除哪些内容，以及正文与代码将回退到当前外观或设置基线。
- **字体可用性。** 每个展开的插槽都会打印它实际解析出的字体链——自定义选择、外观自带字体、宿主设置或内置字体栈——让人看清由哪个家族绘制、中文落到哪一级回退；即使来源只是宿主基线，这行也不会消失。对已安装字体，可用性通过 canvas 测量文本推进宽度来判断（`document.fonts.check()` 对并不存在的字体也会返回成功）；而本包随带的字体无需探测即视为可用，否则还没被用过的网页字体就会被误报为缺失。手动输入而 Host 端无法枚举的字体会单独成为一个可选项。
- **重新读取本机字体。** 已安装字体列表十分钟后过期，**重新读取本机字体** 操作会重新获取，因此在界面打开期间新装的字体无需刷新页面就会出现。

## 限制与数据安全

- **新会话标题的范围。** slogan 层只作用于独立空白首页的标题；由所有者提供的 `headline`、嵌入会话以及会话页面都不受影响，Preview 徽标、标题字体与布局仍由宿主提供。宿主没有 `conversation.hero.headline` 这个槽时，标题保持原样。
- 三套外观只提供配色（极简、霓虹、蓝），沿用宿主的正文字体；其余外观都按插槽自带字体家族，其中 GitHub、Claude 与 ZCode 还为会话标题单独配了衬线字体栈。Claude 深色下的右侧预览侧边栏与 ZCode 深色下的对话区使用提亮的阅读表面，却不提亮应用外框；ZCode 的引用摘要使用自己的蓝色，因此在浅色与深色下都能与正文区分。
- **随包字体与远程字体。** 所有随包字体按 SIL Open Font License 1.1 分发；完整清单见 `assets/README.md`，许可证文本位于 `assets/licenses/`。IBM Plex Sans 随包提供 400/500/600/700 四个字重，因为 `ibm` 外观需要 700 来绘制 Markdown h1–h3，而宿主以 600 绘制标题；其中文仍交给 Noto Sans SC，因为 IBM Plex Sans SC Regular 在界面字号下显得过轻。Inter 提供 400/500/600，让 Claude 外观的标题与加粗标签不会出现合成加粗。中文字体采用 Fontsource 的 `chinese-simplified` 子集（大致覆盖 GB2312），生僻字会沿字体链回退到下一个家族。Fusion Pixel 选的是 12 px 等宽 zh-Hans 版本，原因是它的拉丁区块保留 ASCII 反斜杠，而不是 `MS Gothic` 在 U+005C 上替换成的日元符号。
- 未随包的开源字体家族（Linux Biolinum、Liberation Serif、Source Serif 4、Sarasa Mono SC，以及 Claude 代码栈用的 PlemoCJK Term SC）通过公共 CDN 声明（`@import` / 远程 `@font-face`），不会下载进包内。随包的中文字体也会远程补取缺失字重：Noto Sans SC 本地带 400/500，600 取自 CDN；Noto Serif SC 本地带 400，500/600 取自 CDN；Source Serif 4 的 400/500/600 全部来自 CDN。离线时它们沿字体链回退。远程声明的字体同样列入 `BUILTIN_FONTS`，方便自定义字体选择器列出并搜索。Sarasa Mono SC 在 `LIGATURE_KNOWN` 中标记为支持连字（它基于 Iosevka），PlemoCJK Term SC 标记为不支持编程连字；每个中文等宽插槽都用 Sarasa Mono SC。Claude 的回退栈改用 Inter，替代已移除的 DM Sans。Times New Roman、Anthropic Sans/Serif/Mono、Segoe UI、Cascadia Code 等闭源字体家族只以纯名称出现在字体栈里。
- **插画**是为本包绘制的原创矢量线稿，放在 `assets/artwork/`，作为对话根节点的 `background-image` 绘在消息背后（绝不进入侧边栏或说明行）。宿主的输入卡片是玻璃材质，因此 `[data-composer-card]` 填入当前外观的抬升表面，让输入框保持干净，又不会在它上方截断图案。品牌标记不予替换：两个标记插槽的尺寸由宿主决定，样式表只通过 `--dshss-brand-tint` 给官方标记与文字标识加色。
- **崩溃隔离**（渲染器绝不能因为一个主题而挂掉）：
  - `theme/change` 通过微任务处理，宿主快照的变化不会重入正在观察它的同步流程。
  - `overrideTokens` 同样会发布 `theme/change`，因此 token 层按每次选择的签名只注册一次，`theme/change` 的响应只刷新与浅色/深色方案有关的部分。没有这个拆分，插件就会不断重新注册自己的层。
  - 同步风暴触发后冷却 5 秒，只有一分钟内触发三次才永久停用插件，避免启动时的突发让面板看得见却没反应。
  - 每个同步阶段都各自包在 `try/catch` 里，某一部分出错不会逃逸到宿主，界面其余部分照常工作。
  - `localStorage.setItem('dsh-style-switcher.safe', '1')` 会让插件在下一次加载时完全失效，这是坏构建的恢复路径。
- 是否支持连字只由 `LIGATURE_KNOWN` 作答，其余一律算「未知」，开关仍可正常使用。另外两种做法试过又弃用，因为结果会骗人：测量渲染宽度会漏掉所有等宽连字（连字字形恰好只占它替代的那几个字符格；Cascadia Code 就因此明明带着连字，却被加上了禁用复选框）；读取字体文件里的 `calt`/`liga` 特性，也分不清 Consolas、Courier New（两者都为普通 f‑i 连字声明了这些特性）和真正带编程连字的代码字体。判断对象是插槽实际解析到的家族：先看插槽自己的选择，再看外观代码栈里第一个**已安装的具体**家族（因此以 `ui-monospace` 打头的栈会点名 Consolas，而不是「系统等宽字体」），最后才看宿主自己的代码字体设置——这样没有自带字体的外观（极简、霓虹、蓝）也按真正负责绘制的字体来判断。
- 已安装字体名通过插件自己的 Host 端路由在本地读取，选择留在当前浏览器的 `localStorage` 中。某个平台给不出字体列表（Windows 字体注册表、macOS 的 `system_profiler`，并以自带目录扫描作为回退；Linux 的 `fc-list : family`）不算错误——只有请求失败才报错，并附上 HTTP 状态码与重试操作。

## 工作原理

### Client 端（`client.js`）

- 注册一个 `sidebar.panellist` 启动项（`id: 'style-switcher'`、`order: 60`）及对应的 `main` 面板（`key: 'style-switcher'`）。
- 在 `conversation.hero.headline` 上注册一个带 `locale: NS` 的 HOC 标题层。对当前生效的外观，它用 `src/slogans.js` 中对应的键按当前界面语言渲染；外观没有 slogan（默认、极简、蓝、护眼）或当前界面语言不在随包八种语言内时，原样返回宿主传入的 `children`，让 DSH 官方标题保留。宿主没有这个槽时该层不会生效。浅色与深色分别选择不同外观时，这一层跟随当前生效的方案。
- 每张外观卡片都用与实时覆盖相同的已解析 token 表绘制：左侧色条取外观的左侧边栏填充色，主区域取实际生效的对话画布（包括外观显式指定的 `conversationBg`）。预览不另维护第二套手工配色。
- 把每套外观的精简角色色板（`bg`、`surface`、`ink`、`accent`、可选的独立 `link`、状态色、圆角尺度、阴影风格、字体栈）展开成完整的 `{ light, dark }` token 表，并通过 `ctx.theme.overrideTokens('dsh-style-switcher', tokens)` 应用。该表覆盖宿主的皮肤层：别名、`--dsw-specific-*` 填充、菜单表面、圆角、阴影、抬升层级、焦点与 Shiki 语法变量，让菜单、卡片和代码块一起跟随外观，而不是停在宿主的蓝色上。
- 把输入框的 `--dsw-specific-input-major` 固定为按外观明度推导出的不透明中性色，使输入框既不被色板染色，也不会透出内容窗格背后的装饰图案。
- 抬升深色模式下的 `ink-3` 与 `caption`，直到它们相对表面达到 4.5:1。有几套外观曾把浅色模式里的低强调色阶直接带进深色配色；浅色模式只执行「不低于宿主」的下限，让安静的纸感外观保留自己的气质。
- 让代码块的填充与页面画布保持可见的一档差异：若某套外观声明的代码填充与背景同色，代码块连同细边框都会一并消失。这一档在 `modeTokens` 中统一强制，不在每套外观里单独处理。ZCode 自己声明了浅色 `#eaeaea` / 深色 `#242424` 的填充，并给块级 `md-code-block`（含标题条）加上细边框，使其边界在提亮后的 `#1b1b1c` 深色对话画布上依然可辨；行内代码保留自己的小标签底色与细边框。
- ZCode 浅色下，把预设选择器的行描述提升为外观的次级标签色，因为 caption 色阶在菜单表面上过淡；其它位置的 caption token 保持不变。
- ZCode 下让输入框里的命令 chip、引用 chip 与可编辑的纯文本 `/skill` 引用都使用与已发送气泡中可点击 skill 标签相同的 `--dsw-alias-link` 强调色，使 `/skill` 在发送前后颜色一致；失效的小标签仍保留错误色。
- 让状态色在小圆点尺寸下依然可读。状态色还要绘制 4–6px 的侧边栏圆点和审批面板，因此 `modeTokens` 沿各自色相把 `warn`、`success`、`error` 抬到 3:1 以上（浅色向黑色混合、深色向白色混合），不让其中任何一个跌破 UI 下限。需要这样处理的是 Open Code 浅色警告色与 VS Code 偏淡的 `#dcdcaa`；后者现改用 VS Code 真正的 `editorWarning` 金色 `#cca700`。
- 每个插槽都沿同一条只读优先级链解析：外观的逐插槽字体栈、DSH 当前的 **设置 → 通用** 列表，再是 DSH 内置栈；自定义选择是前置到这条基础栈上，而不是替换它，因此外观字体仍留在自定义字体之后作为回退。每套外观分别存放 `ui`、`body`、`heading`、`sessionTitle` 与 `code`，以便给会话标题单独指定字体（GitHub、Claude、ZCode 就是这么做的）。某个插槽没配字体时（极简、霓虹、蓝均未定义字体）直接回落到宿主基线，不凭空造一个字体家族；面板打印的字体链与样式表实际应用的一致。
- **从不写入 DSH 的字体设置。** 插件过去曾通过 `ctx.theme.setFontFamily` 把界面、代码与终端插槽镜像进 `ui-theme`，结果面板的「界面」插槽一改，对话正文也跟着变。这种耦合已经去掉：宿主设置只是从主题快照读取的基线，插件的所有字体都通过限定作用域的 CSS 应用。「设置」一节提到的一次性升级迁移，只恢复仍与旧写入完全一致的值。
- Shiki 配色不只是换主题，而是让颜色彼此分开：每个 token 与其它核心 token 至少拉开 ΔE 10（关键字 14），代码块读起来才有高亮层次，而不是一片同色。GitHub、VS Code、Claude、Open Code 与 IBM 固定使用各自的真实语法配色；其余由外观推导。
- 为当前生效的方案设置 `html[data-dsh-style="<id>"]`，让对话区装饰性的 `background-image` 水印与品牌标记着色（`--dshss-brand-tint`）随浅色/深色切换。
- 把 `[data-phase="plain"]`（输入框的可编辑表面）排除在装饰背景规则之外，并从每一条这类规则里排除 `[contenteditable]`。输入框的可编辑 div 同样带有 `data-phase`，由 DSH 的提交状态机驱动：输入时为 `plain`，发送期间变为 `claimed` / `submitting` / `sending`。在加入 `contenteditable` 排除之前，点一下发送，整片装饰底色——霓虹辉光、樱花平铺、报纸网点——就会在那一刻匹配输入框并涂到它上面，等阶段回到 `plain` 又消失；这就是发送时看到的闪烁。`src/plugin.js` 对自定义字体的作用域也施加了同样的排除。
- 思考块的标题行（DSH `VJlF5q` 模块中的 `[data-disclosure-header]`）展开时吸顶，并以不透明的 `var(--dsw-alias-bg-base)` 自绘；在霓虹下，这条色带从漂移的辉光里切出一道黑带。霓虹下改为玻璃条：自身 `bg-base` 的 58% 着色加 `backdrop-filter: blur(14px) saturate(1.2)`，选择器权重 (0,5,1) 盖过宿主的 (0,4,0)。标题行仍保持吸顶，辉光透过着色层隐约可见，从背后滚过的思考文字则被模糊而非清晰可读。宿主的 `--dsw-linear-gradient-think` / `--dsw-linear-think-select` token 在当前 DSH 版本中没有任何地方使用，因此不动它们。
- **只有霓虹在漂移，其余外观保持静止。** 霓虹底色是两层尺寸为 170% 的辉光，扫过的位置始终不离开 0%–100%——这正是移动渐变安全的原因：只有位置越过这个范围，图层才会回卷或露出硬边，因此整个循环的任何时刻都不会露出拼接痕迹。
- 两束辉光从**上方两角**出发，汇聚到内容窗格中部略上方的一条色带并沉淀下来。屏幕下半部始终不动：辉光中心最低只到内容窗格高度的 50%。一个 36 秒的循环分为 12.6 秒的入场段（在 1200×800 的内容窗格上约 33 px/s）、占循环 35%–60% 且期间仍以约 4 px/s 缓慢漂移的停留段，以及更慢的返回段，让光显得迟迟不愿离去。
- **路径每次加载页面都重新随机生成。** `src/neon-path.js` 用带种子的 PRNG 生成一份新的 `@keyframes dshss-neon-drift`，穿过随机路径点（28 个停靠点）采样出一条平滑的 Hermite 曲线，并注入到样式表之后以赢得同名规则；生成器无法运行时，回退到 `src/styles.js` 中的固定关键帧。路径点按内容窗格的百分比选取，并限制在最低不低于 50% 的中心带，因此任何随机结果都不会把辉光送到下半屏；输出的位置始终落在 0–100，图层也就不会露边。
- 停留是「沉降」，**不是「停住」**。把渐变彻底冻住会像动画卡死；每个椭圆高 48rem、衰减很长，所以在运动止住的位置下方很远，光线仍在对话记录里缓缓衰减——那道柔和的长尾就是余晖，也没有边缘让它撞停。
- 两个中心都落在 `at 50% 50%`，**而非**锚在角上。百分比形式的 `background-position` 会按盒子尺寸的 `(size − 100)%`、且只沿负方向移动超大图层，因此锚在边缘附近的辉光只会继续滑出内容窗格。最初版本把它们锚在 `at 10% -8%` / `at 90% -2%`，每秒只挪 0.3 px，收到过两次反馈：「什么都没动」，然后是「有变化，但只沿着上方两条边」。
- 漂移**不**受 `prefers-reduced-motion` 约束。这道门槛对界面动效而言是正确的默认，但 Windows 动画设置关闭的机器会报告 `reduce`，底色于是看起来和坏构建一模一样。这段运动透明度低、不含文字、也不触发重排，因此无条件运行：删掉 `src/styles.js` 里那一条 `animation` 声明即可彻底移除效果。
- 浅色模式特意用紫/品红而不是青色：`#22e0ff` 在这套外观自己的浅色画布上测得 1.44:1，所以青色留给深色方案——在那里它正是点睛之笔。
- **霓虹下的行内代码像一枚独立的小标签。** 它的填充用强调色的淡染，而不是接近页面的中性色：浅色 `#cfbcff`（与页面对比 1.55:1，文字对比 10.2:1），深色 `#1f4a61`（1.91:1，文字对比 8.0:1）；宿主 6% 的细边框则提升为 55% 的强调色。这条边框规则同时匹配哈希后的 `_markdown` 模块类名和共享渲染器普通的 `.markdown`。
- 五个字体插槽全部是 `html[data-dsh-fonts]` 下的纯 CSS。界面外框字体在 `body` 上写 `--dsw-font-family`；对话正文在 `[data-message-bubble]` 以及助手 Markdown 根节点上重新声明字体系列，因为 `.markdown` 用了 `font:` 简写，否则会忽略祖先传下来的字体。正文标题与会话标题分别单独固定，避免正文的字体渗进去。会话标题插槽通过匹配 CSS 模块的局部名 `[class*="_titleCluster"]` 为对话头部（`[data-phase]` 之外的界面外框）设置样式，其可选字重会覆盖宿主的 `_crumbCurrent` 字重（500）——见 [`docs/dsh-conversation-header-dom.md`](../../docs/dsh-conversation-header-dom.md)。代码插槽在 `body` 上写 `--ds-font-family-code`，可作用于 Markdown 代码块、行内代码与工具输出，而不改动宿主已保存的代码字体设置。
- 字体选择器是本包自己的组合框（搜索框、可滚动列表、键盘导航），而不是原生 `<datalist>`——后者既不能滚动也不能搜索，附带一个无法定制样式的箭头。面板文案完整覆盖全部八种语言（`zh`、`en`、`ja`、`es`、`fr`、`de`、`ru`、`pt`）。

### Host 端（`index.js`）

- 在 `GET /style-switcher/assets/fonts/<file>` 与 `GET /style-switcher/assets/artwork/<file>` 提供 `assets/fonts/` 下的 `.woff2` 字体与 `assets/artwork/` 下的 `.svg` 插画，响应头为 `Cache-Control: public, max-age=31536000, immutable`（资源有变动时在 `src/fonts.js` 中提升 `ASSET_VERSION` / `FONT_FACE_VERSION`，再重建插件包）。路由只接受 `fonts/`（`.woff2`）或 `artwork/`（`.svg`）下小写的 `[a-z0-9-]` 文件名。
- 通过 `GET /style-switcher/system-fonts` 枚举已安装的系统字体系列：Windows 字体注册表、macOS 的 `system_profiler`（以自带目录扫描作为回退）、Linux 的 `fc-list : family`。
- **鉴权由 Web 服务器负责。** 路由注册时不另设自己的鉴权门；`webServer.register` 已经拒绝未认证调用。

### 源码结构与生成的插件包

Host 端把 `client.js` 作为单个脚本提供，因此 `client.js` 是从 `src/` **生成**并提交的文件；切勿手工编辑。`scripts/gen-default-tokens.mjs` 写出 `src/host-tokens.js` 后重建插件包，让快照与产物在同一步完成。

| 路径 | 内容 | 行数 |
| --- | --- | --- |
| `src/00-boot.js` | 加载器包装、React 句柄、共享常量 | ~15 |
| `src/palette.js` | 色彩计算：对比度下限、色相步进、ΔE 间距 | ~130 |
| `src/looks-base.js`, `src/looks-added.js` | 十八套外观的角色色板 | ~570 |
| `src/tokens.js` | 角色色板 → `--dsw-*` 别名/圆角/阴影 token | ~260 |
| `src/host-tokens.js` | 宿主自身 token 值的生成快照 | ~230 |
| `src/fonts.js` | 字体模型：插槽、字体栈、解析器、连字支持 | ~450 |
| `src/neon-path.js` | 霓虹辉光每次加载随机生成的漂移路径 | ~160 |
| `src/styles.js` | 面板自身样式表与装饰覆盖层 | ~290 |
| `src/copy-base.js`, `src/copy-v11.js`, `src/copy-v14.js` | 八种语言的文案词典 | ~940 |
| `src/slogans.js` | 十五套标题 slogan 的八语言词典、外观键映射与来源说明 | ~170 |
| `src/state.js` | 持久化选择、状态存储、应用钩子 | ~280 |
| `src/components.js` | 共享面板部件与字体样张 | ~280 |
| `src/pickers.js` | 组合框字体选择器 | ~880 |
| `src/plugin.js` | `apply()`：token 层、属性、字体 CSS、插槽 | ~480 |
| `src/99-tail.js` | 导出的 `{ inject, apply }` | ~8 |

### 插件页文案

插件管理器的详情页渲染的是**本地化**文档，而不是本 README：`locale/en.json` 声明 `meta.detail: docs/DETAIL.md`，`locale/zh.json` 声明 `docs/DETAIL.zh.md`，两者各配一张概览首图（`docs/overview.png` 与 `docs/overview.zh.png`）。没有该声明时页面会回退到本 README，这也是本包同时提供两份的原因。功能有变化时须同步更新两份文档；同一组语言文件里的 `meta.description` 则是页面显示在图片上方那一段简短摘要。

## 开发检查

改动 `src/` 下任何文件后都要重建，并检查生成的插件包、各语言文案、连字判定以及预览与主题的一致性：

```sh
node scripts/build-client.mjs           # write client.js
node scripts/build-client.mjs --check   # 1 when client.js is stale or src/ and PARTS disagree
node scripts/check-copy.mjs             # 1 on a missing, unpaired or used-but-undefined key
node scripts/check-ligatures.mjs        # 1 when a code-capable family has no verdict
node scripts/check-preview.mjs          # preview/theme parity, special canvases, quote contrast
```

`node scripts/check-plugin-docs.mjs --only dsh-style-switcher` 检查双语三层文档。`src/host-tokens.js` 保存一份宿主自身 token 值的生成表：浅色/深色分开选择时，只要其中一侧设为「默认」，就需要它。该表由已安装的主题包生成，切勿手工编辑：

```sh
node scripts/gen-default-tokens.mjs --asar "<DSH install>/resources/app.asar"
```

DeepSeek Harness 升级后重新运行并提交结果。生成块位于 `GENERATED:BEGIN/END default-tokens` 标记之间。`--check` 只验证标记是否存在，以及 `client.js` 是否与 `src/` 一致；它**不**知道这份快照是否比已安装的 Host 端更旧。只有带 `--asar` 运行才会重新计算；生成器会打印它读到的 Host 端版本，但快照本身只保存 token 值，所以升级后的重跑应视为刷新快照的步骤，而不是依赖某个记录下来的版本号。该快照在 1.19.1 中依据 DSH `0.4.0-rc.1` 刷新，加入了该版本新增的三个宿主 token：`--dsw-alias-appearance-selected-border`、`--dsw-alias-appearance-selected-fill` 与 `--dsw-alias-bg-presentation-stage`。

## 卸载

在 **设置 → 插件** 中禁用或移除本包。token 覆盖层、`<style>` 元素与 `data-dsh-style` 属性会立即清理，界面恢复 DSH 默认外观。

## 许可证

MIT——见仓库的 [LICENSE](../../LICENSE)。`assets/fonts/` 下所有随包字体均按 SIL Open Font License 1.1 分发，许可证文本位于 `assets/licenses/`，完整清单见 `assets/README.md`。
