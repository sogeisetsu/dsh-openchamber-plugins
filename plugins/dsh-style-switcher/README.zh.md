# dsh-style-switcher

[![DSH compatible | 0.4.x (>=0.4.0-rc.1)](https://img.shields.io/badge/DSH_compatible-0.4.x_%28%3E%3D0.4.0--rc.1%29-4D6BFE?style=flat-square&logo=deepseek&logoColor=white)](https://github.com/deepseek-ai/deepseek-harness)

[English](README.md) | 中文

![概览：视觉风格面板](docs/overview.zh.png)

在左侧栏提供 **视觉风格**（`Visual styles`）面板，为整个 DeepSeek Harness 界面带来十八套精调外观，浅色与深色可分别选择，另带随包 OFL 字体与五个槽位的纯 CSS 字体覆盖。DSH 自带的 **设置 → 通用** 字体仍是基线：本插件只读取它们，仅在升级时写一次以撤销旧版本镜像写入的值；侧栏终端也仍由那里管理。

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

- DSH `^0.4.0-rc.1`，需要自带的主题、布局、侧栏与语言视图（`@deepseek-ai/dsh-client-ui-theme`、`@deepseek-ai/dsh-client-ui-layout`、`@deepseek-ai/dsh-client-ui-sidebar`、`@deepseek-ai/dsh-client-locale`）。
- 安装后重启 DSH 一次。Host 把 `client.js` 作为单个脚本提供，因为 Module Loader 无法解析相对导入，所以生成的 bundle 必须保持单文件。
- 选择结果与失效恢复标记保存在 `localStorage`；外观与字体选择不会写入 DSH profile。
- Host 的字体路由没有自己的鉴权门：`webServer.register` 已经拒绝未认证调用（已验证：未认证访问插件资源路由在任何处理器运行前返回 401）。早期版本在这里调用 `connection.authorizeIndex(req, res)`，而 `connection` 服务并不提供该方法，因此每次请求都返回 404，客户端一直无法列出本机字体。

## 安装

```sh
dsh plugin --profile <profile> add dsh-style-switcher@1.19.10
```

也可以从 <https://github.com/sogeisetsu/dsh-openchamber-plugins/releases> 下载发布压缩包，把下载的 `.tgz` 路径传给同一条命令。需要 DSH `^0.4.0-rc.1`；安装后重启 DSH 一次。

## 使用

点击左侧栏的调色板图标打开 **视觉风格**（`Visual styles`）。选中即生效——界面配色、代码高亮、菜单与窗口边框一起跟着变——并保存在本机。浅色与深色可共用一套，或各用各的。

### 外观

| ID | 名称（`en` / `zh`） | 特点 |
| --- | --- | --- |
| `minimal` | Minimal / 极简 | 近乎纯纸白的表面，克制的阴影 |
| `neon` | Neon / 霓虹 | 深空背景，青/洋红辉光从上方两角漂向中部色带并停下，下半屏保持静止；浅色版把同一组色相降低一个八度（紫/品红），因为青色只在深色画布上成立 |
| `pixel-core` | Pixel / 像素 | Fusion Pixel 12px 点阵字体、0px 圆角、硬阴影与主色块；无扫描线或插画 |
| `github` | GitHub | GitHub 浅色与深色配色，配 Fira Code |
| `vscode` | VS Code | 经典 VS Code 深色与浅色界面，配 Cascadia Code |
| `blue` | Blue | 平静的单色蓝配色 |
| `eyecare` | Eye comfort / 护眼 | 低对比豆绿色阅读表面 |
| `mario` | Mushroom Kingdom / 蘑菇王国 | 蓝天 / 夜空、像素金币，深色下还有 8-bit 水管工水印 |
| `gta` | Los Santos / 洛圣都 | 日落橙与夜色紫渐变 |
| `sakura` | Sakura / 樱花 | 暖纸底色与低透明度飘落樱花平铺 |
| `ocean` | Deep sea / 深海 | 深蓝海水与细线波浪、气泡水印 |
| `newsprint` | Newsprint / 报纸 | 米白纸张、Noto Serif SC 与半调网点 |
| `claude` | Claude | Claude Desktop 的真实色阶：`#fcfcfb` 浅色画布 / `#151515` 深色，象牙色 `#f0efec` 文字，陶土色 `#d97757` 填充配更深的 `#c6613f` 品牌色，以及独立的蓝色链接角色（`#184f95` / `#8ab4f8`）；深色下对话区与右侧预览栏共用提亮的 `#1c1c1b` 画布，左侧栏保持 `#111111`、应用外框 `#151515` |
| `opencode` | Open Code | 官方 `oc-2` 桌面配色：深色 `#161616` 画布、`#1c1c1c` 表面、`#ededed`/`#a0a0a0` 文字色阶与蜜桃色 `#fab283`；浅色 `#ffffff` 画布配钴蓝 `#3b5cf6` |
| `jinan` | Jinan / 济南 | 泉城青绿，配趵突泉与观澜亭线稿水印 |
| `paris` | Paris / 巴黎 | 塞纳河暮色，配埃菲尔铁塔与桥梁线稿水印 |
| `ibm` | IBM | Carbon Design System：IBM Plex 字体，十级灰阶上的一个交互蓝 `#0f62fe`，方角，无装饰底色 |
| `zcode` | ZCode | Z.ai 的 ZCode 工作区：中性灰画布（`#f8f8f8` / `#161616`）、黑白单色品牌、克制的天空色点缀、小圆角；深色对话区提亮到 `#1b1b1c` 而应用外框仍为 `#161616`，引用摘要用 `#075985` / `#80beff` 与正文区分 |

### 自定义字体

五个独立槽位——界面骨架、对话正文、正文标题、会话标题、代码与工具。每槽只选**一款**字体并前置到当前外观/宿主的字体链上，因此所选字体覆盖它能画出的所有字形，中文则沿未改动的回退链继续。独立的 CJK 选择器已移除：它原本只是同一条链上的第二项，却容易被当成另一项独立设置，而文本选择器已经列出中文字体。旧版本保存的 `cjk` 值仍然生效，只是没有对应控件。代码槽仍只筛选专为代码设计的字体。

随包提供 8 个家族、共 14 个 SIL OFL 1.1 字体文件（思源黑体、思源宋体、缝合像素、IBM Plex Sans、IBM Plex Mono、JetBrains Mono、Fira Code、Inter），由插件本地提供；未随包的开源风格字体以及本机已安装的字体也可选用。整体样张同时渲染五个槽位，每个槽位展开时也会显示自己的示例。会话标题另有可选字重覆盖并带实时预览，代码可选连字与字重覆盖。

连字开关只在已知支持连字的字体上出现（`src/fonts.js` 的 `LIGATURE_KNOWN`）；已知不支持的字体只给一句说明，未收录的字体两者都不给。不会出现禁用状态的开关，也不写「取决于字体」：给不出承诺的控件不如不给。

### 面板设计（Fluent，完全由宿主 token 驱动）

设置面板呈现为 **Fluent Design** 表面——分层卡片、共享菜单材质、悬停景深——但涂出的每个值仍来自宿主：面板会随当前外观与浅色/深色方案重新着色，与界面其余部分一致。

| Fluent 要素 | 面板如何表达 | 值来自哪里 |
| --- | --- | --- |
| 材质（Acrylic） | 字体选择器自身的弹出层使用宿主半透明菜单表面、`backdrop-filter: blur(18px) saturate(1.25)` 与 1 px 高光上沿 | `--dsw-menu-surface-fill`、`--dsw-shadow-lv2` |
| 景深 | 卡片静止时只有细边、没有阴影；悬停上浮 1 px、提亮边框并赋予**当前外观自己的**阴影高度 | `--dsw-shadow-lv1-blur`、`--dsw-alias-border-l4` |
| 光感 | 悬停、选中与激活态是着色薄层，而不是新颜色 | `--dsw-alias-interactive-bg-hover`、`--dsw-alias-interactive-bg-hover-accent` |
| 动效 | 悬停、边框、阴影与槽位箭头统一 150 ms 缓动，在 `prefers-reduced-motion: reduce` 下整体禁用 | 仅样式表 |
| 尺度 | 统一间距节奏（页面内边距 32 px、组间距 20 px） | 仅样式表 |

**几何形状并不固定。** 面板中所有圆角都是 `var(--dsw-radius-*)` 引用，因此卡片与控件会跟随当前外观的圆角尺度：默认外观下是圆角，`pixel-core`、`ibm` 等方角外观下则是直角。这是刻意的取舍——写死的 Fluent 4/8 px 圆角会把所有外观压成同一种几何形状，违背面板的初衷。因此 Fluent 气质体现在材质、景深、动效与间距上，不与外观冲突。

共享 ⓘ 控件与字重下拉框沿用自带控件：ⓘ 遵循 Information 按钮（20 px 幽灵按钮、11 px 信息字形、300 ms 悬停延迟且可点击固定的传送门提示气泡），选择器匹配偏好行胶囊与传送门 Menu（36 px 胶囊、半透明卡片、34 px 带勾选行）。原生复选框保留宿主样式，并显式给出 `background` 和 `color`，在深色模式下保持可读。

## 设置

选择保存在 `localStorage` 的 `dsh-style-switcher.active`（`{ v: 6, same, light, dark, font }`）。`v2`/`v3` 条目会把每个旧角色读作对应槽位的首选字体；`v4` 条目中的 `ligatures: false` 被读作「跟随字体」，确保升级不会悄悄关闭代码连字；`v5` 条目的标题字体会一次性复制到新的会话标题槽位，让保存的外观在拆分后仍然保留。

- **设置页只管自己的字体。** **设置 → 通用** 是本面板读取的基线，不会被写入；侧栏终端也由那里管理，因为 DSH 的 xterm 在 JavaScript 中读取 `theme.fontFamilies.terminal`，无法通过 CSS 契约改样式。一次性升级迁移会恢复旧版本通过 `ctx.theme.setFontFamily` 写入的界面、代码与终端值，但仅当当前值仍与旧写入完全一致；之后在设置里的手动修改优先。
- **保留与清除自定义配置。** 取消勾选「使用自定义字体」只是停止应用，面板会说明已选配置仍被保留。分区内的 **清除自定义字体** 会清空五个槽位、会话标题字重、连字开关与代码字重，而不改动当前外观（页脚的恢复会把两者一起重置）。由于清除不可逆，它需要点第二次确认——首次点击会武装五秒——旁边的共享 ⓘ 控件说明会清除什么，以及正文与代码会回到当前外观或设置基线。
- **字体可用性。** 每个展开的槽位都会打印它真正解析出的字体链——自定义、外观、设置或内置——让读者看到谁在绘制、中文落在哪一位；即便来源是设置基线，这行也不会消失。本机已安装字体通过 canvas 字宽检查测量可用性（`document.fonts.check()` 对不存在的字体也会返回成功），而本包随带的字体无需探测即视为可用：否则尚未使用过的 Web 字体会被误报缺失。键入但宿主无法枚举的字体会成为一个独立可选项。
- **重新加载本机字体。** 已安装列表十分钟后过期，**重新加载已安装字体** 操作会重新获取，因此界面打开期间新安装的字体现身无需刷新页面。

## 限制与数据安全

- 只带配色的三套（极简、霓虹、蓝）会沿用宿主正文字体；其余外观都按槽位自带字体链，其中 GitHub、Claude、ZCode 的会话标题单独使用衬线字体链。Claude 深色右侧预览栏与 ZCode 深色对话区使用稍浅的阅读底色，但不会一起提亮外围界面；ZCode 引用摘要有独立蓝色，因此在浅色与深色下都能和正文区分。
- **随包字体与远程字体。** 所有随包字体均按 SIL Open Font License 1.1 分发；完整清单见 `assets/README.md`，许可证文本位于 `assets/licenses/`。IBM Plex Sans 提供 400/500/600/700 四个字重，因为 `ibm` 外观需要 700 绘制 Markdown h1–h3，而宿主以 600 绘制标题；其中文仍使用思源黑体，因为 IBM Plex Sans SC Regular 在 UI 字号下笔画过轻。Inter 提供 400/500/600，使 Claude 外观的标题与粗体标签不必用合成加粗。中文字体是 Fontsource 的 `chinese-simplified` 子集（大致覆盖 GB2312），生僻字会沿字体链回退。缝合像素选用 12 px 等宽 zh-Hans 版本，因为它的拉丁区块保留 ASCII 反斜杠，而不是 `MS Gothic` 在 U+005C 替换的日元符号。
- 未随包的开源风格字体（Linux Biolinum、Liberation Serif、Source Serif 4、Sarasa Mono SC，以及 Claude 代码栈用的 PlemoCJK Term SC）通过公共 CDN 声明（`@import` / 远程 `@font-face`），不会下载进包内。随包中文字体也会远程获取缺失字重：思源黑体本地 400/500 + CDN 600，思源宋体本地 400 + CDN 500/600；Source Serif 4 的 400/500/600 全来自 CDN；离线时沿字体链回退。这些远程声明的字体同样列入 `BUILTIN_FONTS`，自定义字体选择器可以列出并搜索它们。Sarasa Mono SC 在 `LIGATURE_KNOWN` 中标记为支持连字（基于 Iosevka），PlemoCJK Term SC 标记为不支持编程连字；每个中文等宽槽位都用 Sarasa Mono SC。Claude 的回退栈用 Inter 替代已移除的 DM Sans。Times New Roman、Anthropic Sans/Serif/Mono、Segoe UI、Cascadia Code 等闭源字体只以纯名称出现在字体栈里。
- **插画**是为本包绘制的原创线条简笔画，位于 `assets/artwork/`，作为对话根节点的 `background-image` 绘在消息背后（不进入侧栏或说明行）。宿主的输入卡片是玻璃材质，因此 `[data-composer-card]` 填入当前外观的抬升表面，既保持输入框干净，也不会在上方截断图案。品牌标记暂不替换：宿主负责两个标记槽位的尺寸，样式表只通过 `--dshss-brand-tint` 给官方标记与文字加色。
- **崩溃隔离**（渲染器绝不能因为一个主题而崩溃）：
  - `theme/change` 通过微任务处理，宿主快照变化不会重入观察它的同步流程。
  - `overrideTokens` 同样发布 `theme/change`，因此 token 层按每次选择签名只注册一次，`theme/change` 反应只刷新与配色方案相关的部分；没有这个拆分，插件会不停重新注册自己的层。
  - 同步风暴会冷却 5 秒，且只有在一分钟内触发三次后才永久停用插件，避免启动突发让面板可见却失效。
  - 每个同步阶段各带 `try/catch`，某一部分失败不会逃逸到宿主，界面其余部分继续工作。
  - `localStorage.setItem('dsh-style-switcher.safe', '1')` 让插件在下一次加载时完全失效，这是坏构建的恢复路径。
- 连字支持只由 `LIGATURE_KNOWN` 回答，其余字体视为「未知」，不影响开关可用性。曾尝试并放弃了另外两种会撒谎的做法：测量渲染宽度会漏掉所有等宽连字（字形正好占据它所替代的字符格，这正是 Cascadia Code 在 visibly ligated 代码上却得到禁用复选框的原因）；读取字体文件的 `calt`/`liga` 特性无法区分 Consolas 或 Courier New——两者都为普通 f‑i 连字声明这些特性——与真正带编程连字的代码字体。判断对象是槽位实际解析出的字体：槽位自身的首选，否则外观代码栈中第一个**已安装的具体**字体（因此以 `ui-monospace` 开头的栈会点名 Consolas，而不是「系统等宽」），否则宿主自己的代码设置——这样没有自带字体的外观（极简、霓虹、蓝）也按真正负责绘制的字体判断。
- 本机字体名通过插件自己的 Host 路由本地读取，选择保存在当前浏览器的 `localStorage` 中。某平台无法给出字体列表（Windows 字体注册表、macOS `system_profiler` 及自带目录扫描回退、Linux `fc-list : family`）不算错误——只有请求失败才报错，并附带 HTTP 状态码与重试操作。

## 工作原理

### Client 部分（`client.js`）

- 注册一个 `sidebar.panellist` 启动项（`id: 'style-switcher'`、`order: 60`）与对应的 `main` 面板（`key: 'style-switcher'`）。
- 每张外观卡片都用与实时覆盖相同的已解析 token 表绘制：左侧色条是外观的侧栏填充色，主区域是生效的对话画布（包括外观显式给出的 `conversationBg`）。预览不维护第二套手工配色。
- 把每套外观的精简角色色板（`bg`、`surface`、`ink`、`accent`、可选的独立 `link`、状态色、圆角尺度、阴影风格、字体栈）展开为完整的 `{ light, dark }` token 表，通过 `ctx.theme.overrideTokens('dsh-style-switcher', tokens)` 应用。该表覆盖宿主的皮肤层：别名、`--dsw-specific-*` 填充、菜单表面、圆角、阴影、阴影高度、焦点与 Shiki 语法变量，使菜单、卡片与代码块一起跟随外观，而不是停留在宿主蓝色。
- 把输入框的 `--dsw-specific-input-major` 固定为按外观明度导出的不透明中性色，让输入框既不被色板染色，也不会透出面板背后的装饰图案。
- 深色模式下抬升 `ink-3` 与 `caption`，直到它们相对表面达到 4.5:1。若干外观曾把浅色的低强调色阶带进深色配色；浅色模式只执行「不低于宿主」的下限，让安静的纸感外观保留气质。
- 让代码块填充色与页面画布保持可见的一档差异：若外观声明的代码填充与背景相同，代码块连同细边框都会消失。这一档在 `modeTokens` 中统一强制，不逐套外观处理。ZCode 另外声明了浅色 `#eaeaea` / 深色 `#242424` 的填充，并给块级 `md-code-block`（含标题条）加上细边框，使其边界在提亮的 `#1b1b1c` 深色对话画布上仍然可辨；行内代码保留自己的底色与描边。
- 在 ZCode 浅色下把预设选择器的简介文字提升为外观的次级标签色，因为 caption 色阶在菜单表面上过淡；该 caption token 在其它位置保持不变。
- 让状态色在小圆点尺寸下依然可读。状态色也用于 4–6px 侧栏圆点与审批面板，因此 `modeTokens` 沿各自色相把 `warn`、`success`、`error` 抬到 3:1 以上（浅色向黑混合、深色向白混合），不让任一色跌破 UI 下限。Open Code 浅色警告与 VS Code 的浅色 `#dcdcaa` 是两套需要修正的配色；后者现使用 VS Code 真实的 `editorWarning` 金色 `#cca700`。
- 每个槽位通过同一条只读阶梯解析：外观的逐槽字体栈、DSH 当前 **设置 → 通用** 列表、DSH 内置栈；自定义选择是前置到该基础栈，而不是替换它，因此外观字体仍作为自定义字体之后的回退。每套外观分别存储 `ui`、`body`、`heading`、`sessionTitle` 与 `code`，以便给会话标题单独指定字体（GitHub、Claude、ZCode 这样做）。某槽位没有字体时（极简、霓虹、蓝未定义任何字体）直接回落到宿主基线，不凭空发明字体；面板打印的字体链与样式表实际应用的一致。
- **从不写入 DSH 的字体设置。** 插件曾通过 `ctx.theme.setFontFamily` 把界面、代码与终端槽位镜像进 `ui-theme`，导致面板的「界面」槽位一并改变对话正文。这种耦合已移除：宿主设置是从主题快照读取的基线，所有插件字体都用限定作用域的 CSS 应用。设置一节描述的一次性升级迁移只恢复仍与旧写入完全一致的那些值。
- Shiki 配色不只是换主题，而是彼此分离：每个 token 与其它核心 token 至少相隔 ΔE 10（关键字 14），让代码块读起来有高亮层次而不是一片同色。GitHub、VS Code、Claude、Open Code 与 IBM 固定各自的真实语法配色；其余由外观派生。
- 为当前方案设置 `html[data-dsh-style="<id>"]`，让对话区装饰性 `background-image` 水印与品牌标记着色（`--dshss-brand-tint`）跟随浅色/深色切换。
- 把 `[data-phase="plain"]`（输入框可编辑表面）排除在装饰背景规则之外，同时把所有装饰规则排除 `[contenteditable]`。输入框的可编辑 div 同样带有 `data-phase`，由 DSH 的提交状态机驱动：输入时为 `plain`，发送期间变为 `claimed` / `submitting` / `sending`。在加入 `contenteditable` 排除之前，点击发送会让整片装饰底色（霓虹辉光、樱花平铺、报纸网点）瞬间匹配并涂满输入框，待阶段回到 `plain` 又消失——这就是发送时看到的闪烁。`src/plugin.js` 对自定义字体作用域施加了同样的排除。
- 思考块的标题行（DSH `VJlF5q` 模块中的 `[data-disclosure-header]`）在展开时是粘性的，并以不透明的 `var(--dsw-alias-bg-base)` 自绘；在霓虹下这条色带从漂移辉光中切出一条黑带。霓虹下改为玻璃条：自身 `bg-base` 的 58% 着色加 `backdrop-filter: blur(14px) saturate(1.2)`，选择器权重 (0,5,1) 盖过宿主的 (0,4,0)。该行仍保持粘性，底色透出辉光，背后滚动的思考文字被模糊而非清晰可见。宿主的 `--dsw-linear-gradient-think` / `--dsw-linear-think-select` token 在当前 DSH 版本中没有消费者，因此保持不动。
- **只有霓虹在漂移，其余外观保持静止。** 霓虹底色是两层尺寸为 170% 的辉光，扫过的坐标始终不离开 0%–100%——这正是移动渐变安全的原因：只有位置越过该边界时图层才会回卷或露出硬边，因此循环中的任何时刻都不会出现接缝。
- 两束辉光从**上方两角**出发，汇聚到面板中部略上方的一条色带并停下；屏幕下半部始终不动：辉光中心最低只到面板高度的 50%。一个 36 秒循环分成 12.6 秒的入场段（在 1200×800 面板上约 33 px/s）、35%–60% 之间仍以约 4 px/s 缓慢漂移的停留段，以及更慢的返回段，让光显得逗留。
- **路径每次加载页面都会重新随机生成。** `src/neon-path.js` 用带种子的 PRNG 生成新的 `@keyframes dshss-neon-drift`，经过 28 个随机路径点采样一条平滑 Hermite 曲线，并注入到样式表之后以赢得同名规则；生成器无法运行时回退到 `src/styles.js` 中的固定关键帧。路径点按面板百分比选取并限制在不低于 50% 的中心带，因此任何随机结果都不会把辉光放到下半屏；输出位置始终在 0–100，图层不会露边。
- 停留是「沉降」，**不是「停止」**。把渐变彻底冻住会像动画卡死；每个椭圆高 48rem 且衰减很长，因此光线在运动结束处下方仍渐渐淡入对话记录——那道柔和的余晖就是尾光，也没有边缘供它撞停。
- 两个中心都落在 `at 50% 50%`，**而非角点锚定**。百分比 `background-position` 会按盒子尺寸的 `(size − 100)%` 向负方向移动超大图层，因此锚在边缘附近的辉光只会继续滑出面板。最初的版本锚在 `at 10% -8%` / `at 90% -2%`，每秒只动 0.3 px，收到的两次反馈是「什么都没动」，然后是「有变化，但只沿上方两条边」。
- 漂移**不受 `prefers-reduced-motion` 限制**。对于界面动效，这道门是正确的默认，但 Windows 动画设置关闭的机器会报告 `reduce`，底色于是看起来与坏构建一模一样。这段运动低透明度、不含文字、不触发重排，因此无条件运行：删掉 `src/styles.js` 中那一条 `animation` 声明即可彻底移除效果。
- 浅色模式刻意使用紫/品红而非青色：`#22e0ff` 在该外观自己的浅色画布上对比度只有 1.44:1，所以青色留给深色方案——在那里它正是亮点。
- **霓虹下的行内代码像独立的小标签。** 其填充使用强调色的淡染而非接近页面的中性色：浅色 `#cfbcff`（与页面 1.55:1，文字对比 10.2:1），深色 `#1f4a61`（1.91:1，文字对比 8.0:1）；宿主 6% 的细边框提升为 55% 的强调色。边框规则同时匹配哈希后的 `_markdown` 模块类名与共享渲染器的普通 `.markdown`。
- 五个字体槽位全部是 `html[data-dsh-fonts]` 下的纯 CSS。界面字体在 `body` 上写 `--dsw-font-family`；对话正文在 `[data-message-bubble]` 以及助手 Markdown 根节点上重新声明字体系列，因为 `.markdown` 使用 `font:` 简写，否则会忽略祖先字体；正文标题与会话标题分别固定，避免正文的字体渗进去。会话标题槽位通过匹配 CSS 模块局部名 `[class*="_titleCluster"]` 为对话头部（`[data-phase]` 之外的外壳）设置样式，其可选字重覆盖宿主的 `_crumbCurrent` 字重（500）——见 [`docs/dsh-conversation-header-dom.md`](../../docs/dsh-conversation-header-dom.md)。代码槽位在 `body` 上写 `--ds-font-family-code`，可作用于 Markdown 代码、行内代码与工具输出，而不改变宿主持久化的代码字体设置。
- 字体选择器是本包自己的组合框（搜索框、可滚动列表、键盘导航），而不是原生 `<datalist>`——后者不能滚动或搜索，箭头也无法定制。面板文案完整提供全部八种语言（`zh`、`en`、`ja`、`es`、`fr`、`de`、`ru`、`pt`）。

### Host 部分（`index.js`）

- 在 `GET /style-switcher/assets/fonts/<file>` 与 `GET /style-switcher/assets/artwork/<file>` 提供 `assets/fonts/` 下的 `.woff2` 字体与 `assets/artwork/` 下的 `.svg` 插画，响应头为 `Cache-Control: public, max-age=31536000, immutable`（资源变化时在 `src/fonts.js` 中提升 `ASSET_VERSION` / `FONT_FACE_VERSION`，然后重建 bundle）。路由只接受 `fonts/`（`.woff2`）或 `artwork/`（`.svg`）下的小写 `[a-z0-9-]` 文件名。
- 在 `GET /style-switcher/system-fonts` 后枚举已安装系统字体系列：Windows 字体注册表、macOS 的 `system_profiler`（以自带目录扫描回退）、Linux 的 `fc-list : family`。
- **鉴权由 Web 服务器负责。** 路由注册时不加自己的门；`webServer.register` 已经拒绝未认证调用。

### 源码结构与生成的 bundle

Host 把 `client.js` 作为单个脚本提供，因此 `client.js` 是从 `src/` **生成**并提交的文件；切勿手工编辑。`scripts/gen-default-tokens.mjs` 写出 `src/host-tokens.js` 后重建 bundle，使快照与产物保持在同一步。

| 路径 | 内容 | 行数 |
| --- | --- | --- |
| `src/00-boot.js` | loader 包装、React 句柄、共享常量 | ~15 |
| `src/palette.js` | 色彩计算：对比度下限、色相步进、ΔE 间距 | ~130 |
| `src/looks-base.js`、`src/looks-added.js` | 十八套外观的角色色板 | ~570 |
| `src/tokens.js` | 角色色板 → `--dsw-*` 别名/圆角/阴影 token | ~260 |
| `src/host-tokens.js` | 宿主自身 token 值的生成快照 | ~230 |
| `src/fonts.js` | 字体模型：槽位、字体栈、解析器、连字支持 | ~450 |
| `src/neon-path.js` | 霓虹辉光每次加载随机生成的漂移路径 | ~160 |
| `src/styles.js` | 面板自身样式表与装饰覆盖层 | ~290 |
| `src/copy-base.js`、`src/copy-v11.js`、`src/copy-v14.js` | 八种语言的文案词典 | ~940 |
| `src/state.js` | 持久化选择、store、应用钩子 | ~260 |
| `src/components.js` | 共享面板组件与字体样张 | ~280 |
| `src/pickers.js` | 组合框字体选择器 | ~880 |
| `src/plugin.js` | `apply()`：token 层、属性、字体 CSS、槽位 | ~470 |
| `src/99-tail.js` | 导出的 `{ inject, apply }` | ~8 |

### 插件页文案

插件管理器的详情页渲染的是**本地化**文档，而不是本 README：`locale/en.json` 声明 `meta.detail: docs/DETAIL.md`，`locale/zh.json` 声明 `docs/DETAIL.zh.md`，两者各带一张 Overview 首图（`docs/overview.png` 与 `docs/overview.zh.png`）。没有该声明时页面回退到本 README，这也是本包同时提供两份的原因；功能变化时须同步更新两份文档，同目录下的 `meta.description` 承载页面显示在图片上方的一段摘要。

## 开发检查

改动 `src/` 下任何文件后都要重建，并检查生成的 bundle、语言文案、连字判定以及预览与主题一致性：

```sh
node scripts/build-client.mjs           # 写出 client.js
node scripts/build-client.mjs --check   # client.js 过期或 src/ 与 PARTS 不一致时返回 1
node scripts/check-copy.mjs             # 缺失、未配对或已使用但未定义的 key 时返回 1
node scripts/check-ligatures.mjs        # 有代码能力的字体缺少判定时返回 1
node scripts/check-preview.mjs          # 预览/主题一致性、特殊画布、引用对比度
```

`node scripts/check-plugin-docs.mjs --only dsh-style-switcher` 检查双语三层文档。`src/host-tokens.js` 保存一份宿主自身 token 值的生成表，当浅色或深色其中一侧设为「默认」时，拆分选择需要它；它由已安装的主题包生成，切勿手工编辑：

```sh
node scripts/gen-default-tokens.mjs --asar "<DSH install>/resources/app.asar"
```

DeepSeek Harness 升级后重新运行并提交结果。生成块位于 `GENERATED:BEGIN/END default-tokens` 标记之间。`--check` 只验证标记存在以及 `client.js` 与 `src/` 一致；它**不**知道快照是否比已安装的宿主更旧。只有带 `--asar` 运行才会重新计算；生成器会打印读取到的宿主版本，但快照本身只存 token 值，因此升级后的重跑应视为刷新时效的流程，而不能依赖某个记录下来的版本。该快照在 1.19.1 中基于 DSH `0.4.0-rc.1` 刷新，加入了该版本新增的三个宿主 token：`--dsw-alias-appearance-selected-border`、`--dsw-alias-appearance-selected-fill` 与 `--dsw-alias-bg-presentation-stage`。

## 卸载

在 **设置 → 插件** 中禁用或移除本包。token 覆盖层、`<style>` 元素与 `data-dsh-style` 属性会立即清理，界面恢复 DSH 默认外观。

## 许可证

MIT — 见仓库 [LICENSE](../../LICENSE)。`assets/fonts/` 下所有随包字体按 SIL Open Font License 1.1 分发，许可证文本位于 `assets/licenses/`，完整清单见 `assets/README.md`。
