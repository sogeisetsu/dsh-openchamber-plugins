# OpenChamber 风格模型选择器

> `dsh-model-favorites` — 替换 DSH 输入框官方模型选择器的插件。

[English](README.md) | 简体中文

OpenChamber 风格模型选择器是 DSH 输入框官方模型选择器的替代品。每个模型行右侧都有星标；收藏的模型会在顶部获得一个 **收藏** 快捷区，同时仍保留在所属 provider 分组中。选择器内置搜索、分组折叠、当前模型勾选、推理等级、上下文与输入类型的悬停卡片，以及贴合 DSH 的菜单材质与字体。

![模型选择器：收藏快捷区与悬停详情卡](docs/assets/model-picker.png)

*模型选择器：顶部收藏快捷区，以及显示上下文与输入类型的悬停卡片。*

需要 DSH `0.2.2-rc.5` 或更新版本（composer 宽度契约、菜单材质 token 与 Host 模型能力路由均在该版本核实）。

## 为什么由这个插件接管模型席位

DSH 输入框的模型选择器是 `conversation.input.model` 席位，而且是一个**单席位**：动态注册会以更低优先级覆盖官方 `ModelSelect`（渲染器会让动态条目的优先级更低，因此动态条目获胜）。这是接管模型行的受支持方式，也是在每一行放一个独立、可点击星标的唯一方式——官方列表没有行级扩展点。

本组件和官方选择器一样渲染两个子席位，因此已有的贡献可以继续工作：

| 席位 | 渲染位置 | 还有谁在用 |
| --- | --- | --- |
| `conversation.input.model.label`（内联） | 模型按钮与每个模型行 | `dsh-opencode-go` 的额度倍率（`8.40×`、`Free`） |
| `conversation.input.model.options`（列表） | 选择器底部 | 智能体团队开关 |

label 席位用平台的 `fallback` 选项渲染；没有其他插件贡献时，行内仍然显示模型名。

浏览器侧的模型目录只带 `id`、`name`、`description`、`reasoning` 和 `badge`；模型的上下文容量与输入类型在 Host 已解析的 LLM 信息里。因此插件的 Host 半边注册了一个只读同源路由（`/api/dsh-model-favorites/model-info`），Client 在打开选择器时读取。它返回 provider/model、可选的 `contextWindow` 和可选的 `inputModalities`，不接触 Session、权限或凭据。

## 行为

- **模型按钮** — 显示当前模型名（通过 label 席位）、所属 provider、推理等级和箭头；选择提交中或加载中时用圆点代替箭头。按钮遵守 DSH 的 360px 席位上限，并根据 composer 行宽分三级收缩：先隐藏 provider（行宽 ≤ 640px），再隐藏推理等级（≤ 560px），最后隐藏模型名（≤ 520px），只剩模型图标按钮。它刻意**不**消费 DSH 基于“是否放得下”的 `data-model-compact` 变量：这个判定会在尾部控件组换行后撤销，导致窗口更窄时文字反而回来；插件改成按行宽单调推进。按钮的 `title` 和无障碍名称始终包含完整选择，所以只剩图标时悬停或打开菜单都能确认当前模型。长名称在 360px 上限内按同样顺序降级。
- **菜单** — 使用 DSH 的菜单材质：`--dsw-specific-menu`、40px 背景模糊、突出的 elevation、4px 内边距与 16px 外圆角；34px 行高、12px hover 圆角、`13/20` 模型文字。组名是 `14/20` 中等字重的主文本，保留 provider 原本的大小写——比 `13/20` 的模型行和底部控件大一步，但只稍微加粗。真正的分隔来自结构：每个组名都是 `--dsw-alias-menu-group-header-fill` 绘制的**粘性条带**（DSH 官方 MenuGroup 固定标题用的同一个 token），模型行从它下方滚过。组与组之间用 `--dsw-alias-border-l2` 的浅线，组名与模型行之间用更浅的 `l1` 分隔。模型超过八个时出现搜索；`★ 收藏` 在最前（最新收藏优先），然后是各 provider 分组——收藏的模型会在**两处**都出现。
- **收藏** — 悬停/聚焦未收藏行时显示空心星标；已收藏行保持实心星标。点星标不会选择模型（`preventDefault` + `stopPropagation`），点行本身才会。收藏只是快捷方式，不是移动：模型仍留在它所属的 provider 分组里（两处都可以取消收藏）；收藏区的行只是额外的顶部捷径。
- **字体** — 字号、行高和字重按上面的设计固定；只有 DSH 正文没有自定义字体时，字体才默认使用思源黑体（以及常见的 `Noto Sans CJK SC` / `思源黑体` 回退）。插件会读取 `--dsh-font-family-text` 和最终生效的 body 字体并跟随，所以在 DSH 设置里选的字体，或美化插件设置的字体，会覆盖默认值。系统没有安装思源黑体时走标准回退栈。
- **悬停详情** — 在一个模型行上停留 450ms，会打开一张 DSH 材质的小卡片，显示模型的最大上下文与支持的输入类型图标：文字、图片、音频、视频、PDF。鼠标移到卡片上时卡片保持打开（透明的“桥”覆盖了行与卡片之间的间隙，并留了短暂的离开宽限）；停在输入图标上还会出现它自己的小标签提示。卡片的标签与输入类型名称跟随界面语言。鼠标离开行和卡片、滚动、缩放窗口或关闭菜单时关闭。数据由插件的 Host 半边读取 DSH 已解析的模型信息并通过只读同源路由提供；provider 没有披露上下文或输入类型时不显示卡片，不会编造数值。
- **分组折叠** — 每个分组标题（包括收藏）都是折叠开关：点击折叠或展开。折叠箭头在静止时透明度较低，悬停/聚焦时变亮，折叠后保持可见。折叠状态保存在浏览器配置中；搜索时会自动展开所有分组，避免匹配项藏在折叠组里。
- **选择模型** — 点击行（或按 Enter）调用与 `/model` 弹窗相同的 per-session `ctx.modelDirectories` 控制器，三个入口保持同步。选择失败时在菜单里显示 `code: message`，当前模型保持不变。
- **推理等级** — 底部行打开当前模型的推理等级列表；默认项跟随 provider 默认。收藏不携带等级，因此切到收藏模型时使用该模型自己的默认等级。
- **键盘** — ↑/↓ 移动，Home/End 跳到首尾，Enter 选择，Esc 关闭并焦点回到模型按钮。焦点在分组标题（或底部控件）上时，Enter 和方向键只作用于该控件；折叠分组里的行会被导航跳过。收藏模型会出现两次（收藏区与原分组），方向键会经过两次，两处选中的是同一个模型。
- **动效** — 菜单与悬停卡片以约 120ms 淡入/缩放进入，悬停卡片的 elevation 比菜单更轻。模型行的高亮刻意**即时**（没有背景过渡），跟随指针而不是在指针后面淡入；星标和箭头的过渡保持很短。系统开启“减少动态效果”时全部关闭。
- **层级** — 菜单 portal 到 `document.body`，位于 DSH 的浮层菜单层（`z-index: 1100`），在 tooltip 层之下，所以底部行（智能体团队信息卡）的悬停卡在菜单打开时仍然可读。
- **持久化** — 收藏只以 `{ provider, model }` 对保存在浏览器配置的 `localStorage` 中，键为 `dsh.model-favorites.v1`；折叠状态存在 `dsh.model-favorites.collapsed-sections.v1`。跨标签页通过 `storage` 事件同步。不保存 key、URL 或凭据。

## 限制

1. **启用插件期间会替换官方选择器。** 停用后恢复官方选择器。如果插件渲染失败（它从不抛错，数据不可用时会退化为只读标签），composer 仍会保留一个可读的模型标签，而不是菜单。
2. `localStorage` 与 Web GUI 的 origin 绑定：换 GUI 端口或浏览器配置后从空开始。
3. 收藏的模型如果从 provider 目录中移除，会保留在存储里但不显示；模型回来后会重新出现。
4. 目录与 directory API 是 DSH 内部契约；DSH 升级后需要回归。
5. 模型按钮的响应式分级依赖 DSH 的 composer 契约——控制行是 inline-size 查询容器，席位上限 360px。DSH 的 `data-model-compact` / `--dsh-composer-model-*` 显示变量被刻意不使用，因为它们基于“是否放得下”，尾部控件组换行后会撤销，导致窗口更窄时文字反而回来；DSH 升级如果改变行容器或 360px 测量方式，需要回归。离开 composer 时按钮保留完整文字。
6. 如果另一个插件也注册 `conversation.input.model`，只会有一个占用者——目前没有已安装插件这样做。
7. 悬停卡片依赖 provider adapter 通过 Host LLM 注册表披露 `context` 和/或 `inputModalities`。两者都不披露（或 Host 半边在升级后未重新加载）时不显示卡片，而不是猜测数值。路由在 Host 缓存 60 秒，在 Client 缓存 5 分钟。

## 安装

```sh
pnpm pack          # 在本目录执行
# 然后通过 Plugin Manager / plugin_manager install_bundle 安装生成的 tarball
```

开发期会把工作目录 link 到 profile 中；发布安装必须使用打包后的 tarball。

## 文件

| 路径 | 用途 |
| --- | --- |
| `client.js` | 选择器组件、收藏存储、悬停卡片、样式注入、席位注册。 |
| `index.js` | Host 半边：悬停卡片背后的只读模型能力路由。 |
| `cordis.patch.yml` | 只插入自身行的 bundle patch。 |
| `locale/en.json`、`locale/zh.json` | 本地化的 Plugin Manager 标题、简介与详情页路径。 |
| `docs/DETAIL.md`、`docs/DETAIL.zh.md` | 英文与中文详情页文案。 |
| `docs/assets/model-picker.png` | 两个 README 共用的模型选择器截图。 |
| `README.md`、`README.zh.md` | 英文与中文项目文档。 |
| `icon.svg` | 原始图标。 |

## 验证状态

已在开发期 link 安装中真实验证：收藏置顶且不离开 provider 分组、指针高亮即时跟随、组名条带与浅色分隔线、搜索框下方的粘性分组、带上下文和输入类型图标的悬停卡片、模型按钮的宽度分级，以及本机字体回退（Noto Sans SC，与思源黑体同源）。静态检查：`node --check`、JSON 解析、CSS 括号平衡和 `git diff --check`。发布 tarball 由本工作树打包；DSH 升级后需要复验。

## 来源

交互设计参考 OpenChamber 的模型选择器（MIT）；没有复制其代码。
