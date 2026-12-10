# Implementation Plan

- **主题：** Codex 桌面项目悬浮卡、侧栏排版与全量 SVG 图标对齐
- **状态：** 已完成本地集成；原版实机像素与缺少同态参照的图形不计通过。
- **基线：** 内层仓库 `D:/code/ai/dsh-codex-style/dsh-codex-style`，调查时 `main` 为 `291885de4a6fb625c377ae207768cc70da3c0a94`。旧工作树 `codex/codex-icon-size-and-alignment` 的 `aa5452b` 已是该基线祖先，不从旧分支重做。下文路径均相对内层仓库根目录。
- **执行方式：** 使用 Superpowers `writing-plans` 修订，沿用 `executing-plans` 和 `test-driven-development`。在隔离工作树按顺序执行；每步验证后汇报并记录，Coding 完成后一次性按实际差异更新 §4。本地验证通过后按授权提交并合并回 `main`，保留主工作树既有差异；不推送或发布。计划冲突或需修改额外文件仍须暂停。
- **架构与技术栈：** 保留 DSH/Cordis 宿主 slot、React `createElement` / portal、现有快照和 CSS 注入方式。复用 `Icon` / `PrototypeIcon` 的现有能力、项目/会话树和视觉 token；Node.js ≥20、`node:test`、Playwright/Chromium 与真实 DSH ASAR 夹具用于验证。

## 1. Goal

按原版 Codex 桌面端的**同入口、同状态**对齐项目悬浮卡标题和左侧图标、项目行的展开／收起文件夹图标，以及「置顶、项目、最近」标题的字号和字重。**全量扫描插件自有 SVG 图标及各渲染状态**，逐项比较轮廓、尺寸、描边和填充。确认不像原版且有合法可分发素材的必须更换；同轮廓仅尺寸或线粗不同时做局部校正。字体层级继续逐模块核对。

| 对象 | 成功标准 |
| --- | --- |
| 项目悬浮卡 | 卡头使用与已核实的原版同角色素材一致的图形，标题和左图标视觉居中，右图钉位置与语义不变。用短中文、带下伸字母的英文、长标题对照；布局盒中线误差不超过 1 CSS px，实际墨迹相对中线的位置与同条件参照一致，长标题省略且不推挤图钉。 |
| 项目行 | 原版展开、收起状态各自使用已确认的图形与尺寸；初始选中的项目、点击切换及再展开时，图形、`aria-expanded`、子列表三者同步。对应原版状态有横杠时，替换图形必须保留该横杠及其位置；图标盒与点击热区分别验证。 |
| 分组标题 | 「置顶、项目、最近」按同角色桌面证据使用正确字号、行高、字重；保留折叠键、箭头和工具按钮，以及搜索／平铺态的既有样式。站点原样式 `Projects` 的 13px / 18.57px / 430 是已知参照，不把它写成 Windows 三组的实测结论。 |
| 全量 SVG | §3 Step 4 逐一列出 SVG 素材、入口和状态，覆盖图标库、内联 SVG、CSS 遮罩及其他来源。确认且具备合法替换条件的轮廓差异全部替换并复测；缺少同态证据、许可未明或宿主/第三方所有的图形单独登记，不计为已对齐。 |
| 回归 | 项目与会话悬浮卡、侧栏两种呈现及关联回归通过，浅/深色与窄窗可用；构建和全量测试有实际结果，必跑浏览器用例不能跳过。 |

**不包含：** 改变数据、展开持久化、置顶能力、拖拽排序、卡片定位/延时、菜单与焦点机制、路径/编辑/移除等回调；不重做标题栏品牌、窗口、通知、正文、宿主原生组件或第三方图标的产品设计。其他模块仅核对和修复同角色证实的视觉差异，不改公共字体重置、公共图标默认值或全局 token，不引入字体、UI/图标库、网络素材加载、依赖或额外抽象。若审批后发现范围扩大、方案与实际不符或需改新增文件，先更新 `Plan Adjustment` 并停在新审批点。

## 2. Current Understanding

- **分支变化：** 本次修订时，本地 `main` 已前移到 `29216f0`（窗口表面合并），隔离工作树仍在 `291885d`。新提交扩展了真实宿主夹具并调整了项目卡编辑回焦参数。进入 Coding 前重新核对本地 `main`，在隔离工作树同步无冲突的更新并复跑基线；保留新的编辑回焦和夹具行为。若目标实现或验证条件实质改变，按 Plan Conflict 暂停。旧基线的 5 项通过不代表最新主分支。

- **工作树：** `CHANGELOG.md`、`README.md`、`package.json`、`package-lock.json`、`lib/client.js` 已有用户改动；`lib/client.js` 已带 `PLUGIN_VERSION = "0.5.7"`，当前提交是 0.5.6。`docs/plans/` 下另有窗口、Todo 滚动条和选中项目/会话标题的未跟踪计划。它们不是本次改动，也不是本次实现的依赖；不得覆盖或混入本次差异。
- **所有权和状态：** `src/client.js:2596` 注册 `sidebar.workspaces`，`src/chrome.js` 的 `makeSidebarChrome` 在常驻和临时浮动侧栏中复用 `makeWorkspaceTree`。树读取 `ctx.workspaces.list`、`ctx.sessions.list`、会话状态/完成状态及布局快照；按项目归属、置顶/归档、过滤和排序派生列表。`projectRow` 以 `expanded[w.workspaceId] ?? w.sessionIds.includes(currentId)` 得到 `open`；首次遇到当前会话所属项目时固化展开，用户显式收起仍优先。一个 `open` 同时决定 `aria-expanded`、图标选择和 `ProjectFold`。
- **悬浮卡流程：** `projectRow` 把 `workspaceId/title/path/pinned` 及过滤后的 `children.length` 送入 `enterHover`。首次满足条件时 300ms 打开，已打开时跨行可立即切换；离开 140ms 关闭，移入卡内取消关闭。菜单或编辑等状态会拦截/清理悬停。`HoverCard` 负责共享 Portal、避让/限宽、关闭及监听清理，分别消费 `ProjectHoverCard` 与 `ThreadHoverCard` 内容。项目卡路径交给 `revealWorkspace` 调宿主，编辑交给已有 `EditWorkspaceDialog`；`PinMark` 仅显示状态。
- **可见偏差：** `ProjectHoverCard` 的 `.dsc-row-pop--project .dsc-row-pop__head` 与 `.dsc-row-pop__name` 已经 Flex 居中；后者现为 14px/500，行高继承 22px。`Icon('folder')` 的 16×16 网格中线是 y=8，实际路径包围盒（不含描边）中线约 y=9.35。`projectRow` 使用同一旧 `folder` 以及 `folderOpen`。旧 `folder` 还有路径行、会话卡和编辑窗消费者；`siteFolder` 在标题栏、菜单、输入区等共享，不能全局换路径。`PrototypeIcon` 外层是 `<span>`，现有卡头和项目行的 `> span` 截断规则会误命中图标包装层。
- **分组样式：** `src/client.js:1808–1814,1989–2008` 中，「置顶」「最近」使用 `.dsc-section-title`（12px/500），「项目」使用 `.dsc-tree-tools-label`（12px/400），行高继承 `.dsc-ui` 的 22px。`projectHeading` 也在搜索/平铺路径复用；`.dsc-section-title` 同样用于「搜索结果」「全部对话」。只在三种 `data-dsc-sidebar-section` 的实际标题节点收口。
- **参照覆盖：** 已读 [design.md](https://codex-design.beacon.host/design.md)、[展示 CSS](https://codex-design.beacon.host/codex-design.css)、[tokens](https://codex-design.beacon.host/tokens.json)、[组件](https://codex-design.beacon.host/components/)、[原样式](https://codex-design.beacon.host/real/)、[审计图](https://codex-design.beacon.host/audit/)、[恢复标记](https://codex-design.beacon.host/app-markup.json)与[恢复报告](https://codex-design.beacon.host/app-markup-report.md)。画廊文字有 12px 标签口径，实际画廊 `Projects/Recents` 是 13px / 19.5px / 430；原样式 `Projects` 是 13px / 18.57px / 430，14px / 500 的日期分组不是三个目标标题。站点以 macOS 26.901 为来源，已识别本机 Windows Codex 为 26.1120.6357.0；图一/图二是项目卡外观证据，不提供 DOM/CSS 单位或图标 ID。[SVG 索引](https://codex-design.beacon.host/icons-real.json)的居中 `folder` 与 [Lottie](https://codex-design.beacon.host/lottie-icons.json)的 Projects 导航图形均不能证明是目标卡头/两态文件夹。尚无同版本运行态三种目标图标和三个标签的完整规格。
- **构建和测试：** `scripts/build.mjs` 把 `assets/tokens.css`、`assets/chrome.css`、`src/style.css` 和图标库与 React 源文件一起编入 `lib/client.js`；`workspaceOverlayFixture` 使用真实 DSH React/CSS 和生成的 bundle。现有用例覆盖两卡内容、长路径、菜单互斥、卸载和窄至 329px 的可用右侧空间。`test-icon-assets.mjs` 有清单键数、`viewBox`、填充/描边、静态安全及调用者检查。浏览器用例缺宿主/依赖会 skip；不能用纯源码断言代替浏览器结果。

## 3. Implementation Steps

### Step 1 — 固定基线和同状态参照

#### Target

只读核对 `package.json`、`scripts/build.mjs`、`scripts/test-client.mjs` 的 `workspaceOverlayFixture` / `modelPickerBrowserSkip`、`assets/icons.json`、两张附件、安装的 Windows Codex 及 DSH；把证据写入本文执行日志。

#### Current Behavior

当前只确认插件代码、站点资料和旧路径的偏心；桌面原版同状态素材与字体尚未全部锁定。主工作树有版本/产物等未提交内容；构建会重新写 `lib/` 下的生成文件。

#### Change

- [ ] 记录执行根目录、HEAD、状态、当前版本和既有差异。隔离时以包含获批计划的当前有效基线为准，先验证原始产物一致性；若隔离基线是 0.5.6，不用其 bundle 覆盖仍为 0.5.7 的用户工作区。记录改前可复现的 fixture 结果和测试跳过原因。
- [ ] 用相同 Windows DPI、应用缩放、系统字体设置、主题、语言及可比窗口宽度检查原版和插件。按「卡头左图」「折叠项目」「展开项目」「置顶」「项目」「最近」各记录入口、状态、版本、文字 `fontFamily/fontSize/lineHeight/fontWeight`，以及适用的 SVG `viewBox`、渲染宽高、路径/填充规则、有效描边、相对中线偏移。分开记 DOM 盒子和可见墨迹；用相同裁切锚点比图，不把截图物理像素直接换成 CSS px。
- [ ] 先比对原版实际入口、原样式/提取索引和本地已有图标；不足时只读查同版本安装资源。只有图形证据不足且网页端有同角色入口时，才按已有许可用 Firefox 的 ChatGPT 网页端补查；记录版本/入口，网页相似图不能替代缺失的桌面证据。新素材必须确认分发许可并归一化为本地静态 SVG，不保留脚本、事件、外链、嵌图。
- [ ] 对三种图标分别登记最终选用的 manifest key、SVG 指纹、填充/描边模式、渲染尺寸，以及可见横杠的有无、数量和相对位置（含负空间形成的横杠）。卡头、展开、收起分别取证，不假定三处同图；对文字登记确证的样式与可接受的测量误差。缺少任何直接项的证据、许可不明或需要改变原方案时，写明缺口和替代选项，按 `Plan Adjustment` 暂停，不填猜测值、不改产品代码。

#### Reason

正确图形、正常的 Flex 布局和光学校正是三个问题。固定原版素材、平台和测量方法，才能用实际证据决定是否需要微调，也能保护用户的生成产物。

#### Risk

macOS 与 Windows 的字体栅格、旧版本的图形、14px 导航或日期标签都不能代替当前目标入口。只看 `getBoundingClientRect()` 会漏掉路径偏下；只看截图会混淆缩放误差和 CSS 尺寸。

#### Verification

执行 §5 的环境检查及改前定向基线；记录实际 pass/fail/skip。确认六个参照项都能追溯到具体入口和来源，并将已验证的值作为 Step 2/3 的固定期望。无同态证据不得进入对应实现。

### Step 2 — 对齐项目卡头与展开／收起图标

#### Target

`src/client.js:ProjectHoverCard` / `makeWorkspaceTree` 内的 `projectRow`，`src/style.css` 的 `.dsc-row-pop__name` 和 `.dsc-project-main` 规则，`assets/icons.json`（仅缺素材时），`scripts/test-client.mjs` / `scripts/test-icon-assets.mjs`。

#### Current Behavior

卡头用偏心的 `Icon('folder')`，项目行用自绘 `folder`/`folderOpen`。当前图标和标题容器已居中，但旧图形不能靠改父容器对齐。直接换到带包装层的 `PrototypeIcon` 会撞上两个 `> span` 的标题截断规则。

#### Change

- [ ] 在 `scripts/test-client.mjs` 增加 `project visual parity: hover heading and folder states`，复用 `workspaceOverlayFixture`。在 `.dsc-row-pop__name svg` 与 `.dsc-project-main svg` 读取 `viewBox`、图元与路径/变换/填充规则，与 Step 1 记录的独立指纹比较，不能把正在渲染的 manifest 本身当期望库。检查计算后的 SVG 盒尺寸及 fill/stroke。用 `project('项目 A').hover()` 和 `getByRole('dialog', { name: '项目详情' })` 进入卡片；固定 `14px/500` 仅在该值与参照一致时，行高同理。对 `project('项目 B').locator('.dsc-project-main')` 从首帧展开到点击收起再展开复核 `aria-expanded` 和图形；确认 `.dsc-project-children` 随之切换。扩展既有长标题断言，用 `.dsc-row-pop__name > span:not([aria-hidden])` 区分文字与图标包装。只在真实项目/会话 hover fixture 中断言，不复制组件。
- [ ] 对卡头 `svg`、标题跨度、26px 卡头的矩形分别取 `top + height / 2`，按 Step 1 对齐目标断言几何；数值示例为卡头同中线时 `assert.ok(Math.abs(iconCenterY - titleCenterY) <= 1)`。另用 `svg.getBBox()` 的中心通过 `svg.getScreenCTM()` 转到屏幕 CSS 坐标，对照已记录的不含描边的路径偏移。含笔画可见边界、中文/英文光学位置在同条件对拍验收，不能仅靠 BBox 代替。先执行定向红测，确认失败在图形/几何而非挂载环境。
- [ ] 复用完全一致的既有素材；只对缺失且可分发的图形加专用键 `siteProjectHover`、`siteProjectClosed` 或 `siteProjectOpen`。同图形跨角色用同一个键，不复制路径。原资产原样保留；新增时同步 `test-icon-assets.mjs` 的实际键数、排序键名单、该图形 `viewBox` 和填充/描边断言，沿用全清单的静态安全检查。
- [ ] 在 `ProjectHoverCard` 卡头和 `projectRow` 按钮内部换图，仍用现有 `open` 三处同步。下例是三种素材均需新增且为填充图形时的子节点写法；若 Step 1 已核实可复用的键，直接使用该键；描边素材不套 `.dsc-site-icon` 的 `stroke:none`。保留 `PinMark`、标题回退、原按钮、全部 props/回调和所有非目标图标。

```js
// ProjectHoverCard: replace only the two children of .dsc-row-pop__name.
h(PrototypeIcon, { name: 'siteProjectHover', className: 'dsc-site-icon dsc-row-pop__name-icon' }),
h('span', { className: 'dsc-row-pop__name-text' }, data.title)

// projectRow: replace only the two children of .dsc-project-main.
h(PrototypeIcon, { name: open ? 'siteProjectOpen' : 'siteProjectClosed', className: 'dsc-site-icon dsc-project-main__icon' }),
h('span', { className: 'dsc-project-main__title' }, w.title || '未命名项目')
```

- [ ] 以 `.dsc-row-pop__name > .dsc-row-pop__name-text`、`.dsc-project-main > .dsc-project-main__title` 替换原宽泛 `> span` 选择器；保留原有省略规则及 `.dsc-thread-title` 的声明，给卡头文字明确 `min-width: 0`。图标包装沿用 `.dsc-proto-icon` 的居中、不收缩，大小只限以下 SVG 槽；示例是两处都实测 16px 时的写法。若量到不同尺寸或描边，仅在对应槽设置证据值，不改 `.dsc-proto-icon svg` 或 `Icon` 默认值。替换轮廓后仍有可复现的光学偏差，才在该 SVG 槽加实测 `translateY`，不移动文本/整行；调过的量必须同时验证长短中英文和针位。

```css
.dsc-row-pop--project .dsc-row-pop__name > .dsc-row-pop__name-text {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.dsc-row-pop--project .dsc-row-pop__name-icon svg,
.dsc-project-main > .dsc-project-main__icon svg {
  display: block;
  width: var(--cx-icon-sm, 16px);
  height: var(--cx-icon-sm, 16px);
}
```

#### Reason

只替换两个渲染点和确有问题的素材，能修正可见路径偏心，又不会把标题栏、路径行和菜单一起改掉；显式文字槽避免省略号样式影响图标。

#### Risk

SVG 原网格不等于 CSS 渲染宽高，描边也会随比例改变。带包装层会改变 CSS 命中顺序；卡片名字变宽会挤图钉，错误的展开状态选择会与可访问状态冲突。在极窄视口，不能以加宽面板补救。

#### Verification

红灯后只改目标源文件，并运行 §5 的 `npm run build` 与定向用例取得绿灯。断言原版指纹/盒尺寸、两态子列表、长标题省略、图钉、路径打开及编辑入口；直接复核三处同态图形的轮廓和原版对应横杠，不以盒尺寸代替；复跑项目/会话卡、329px 右侧可用宽度、菜单互斥和标题栏既有文件夹对齐测试。主题对照时验证项目卡默认 338px、会话卡 470px 的现有基准不被这一步改变。

### Step 3 — 统一三个分组标题，不改其他标题

#### Target

`src/style.css` 的 `.dsc-section-title` 和 `.dsc-tree-tools-label` 消费处；`src/client.js:makeWorkspaceTree` 的 `projectHeading` 和三个 `data-dsc-sidebar-section` 为只读挂点；`scripts/test-client.mjs` 增加计算样式验证。

#### Current Behavior

项目标题和置顶/最近标题分两条 CSS 规则，字号一样但字重不同；改基础类会透传到搜索结果、全部对话和视图工具。

#### Change

- [ ] 增加 `project visual parity: grouped sidebar label typography`。在 `workspaceOverlayFixture` 中用 `page.evaluate(() => overlayFixture.ctx.uiWorkspace.pinSession('s2'))` 触发真实快照链，等待置顶组出现。读取下列三个选择器的 computed style，最近另读取 `.dsc-recent-toggle` 验证按钮 `font: inherit` 生效；逐一比较 Step 1 确认的字号/字重/行高，行高允许 CSS 序列化精度误差。先运行并确认原 12px 或字重错误导致红灯。
- [ ] 在 `.dsc-section-title` 基础规则后添加限定在独立分组的样式。下例仅在三个目标实测与 `Projects` 参照一致时使用；有证据表明个别状态值不同，就只对相应组使用实测值，不提升到共享字体。保留 `padding`、颜色、箭头、布局尺寸与既有按钮交互；不动搜索和平铺渲染。

```css
.dsc-tree-scroll > [data-dsc-sidebar-section="pinned"] > .dsc-section-title,
.dsc-tree-scroll > [data-dsc-sidebar-section="projects"] .dsc-projects-toggle > .dsc-tree-tools-label,
.dsc-tree-scroll > [data-dsc-sidebar-section="recent"] > .dsc-section-title {
  font-size: 13px;
  line-height: 1.42857143;
  font-weight: 430;
}
```

- [ ] 以项目组与最近组折叠/展开检查标题常驻和箭头状态；取消置顶会话后置顶段按原逻辑消失。对照无分组的搜索/平铺路径，确认相同基础类没有命中新规则，不改活动标题和时间戳层级。

#### Reason

利用已存在的语义分组就能限缩级联，避开更粗的 `.dsc-ui`、公共按钮字体和既有 token 变更。

#### Risk

最近标题是按钮文字，必须核对按钮继承后的最终样式；光栅字体可能把 430 映射为最接近字重，仍需同机比较，不能以 CSS 数字断言肉眼完全一致。

#### Verification

重建后运行 `project visual parity: grouped sidebar label typography` 和 `scripts/test-sidebar-recents.mjs` / `scripts/test-sidebar-pins.mjs`。常驻与浮动、浅色与深色均核对三个标题及工具按钮可点击，记录搜索/平铺未受影响。

### Step 4 — 全量扫描 SVG，替换与原版不一致的图形

#### Target

以 `git ls-files -- src assets`、`scripts/build.mjs` 的打包输入和插件实际渲染入口为边界，覆盖所有插件自有 SVG 来源与状态。下表是走查分组，不是扫描上限。第 4 节已列文件可局部修正确认的差异；未列文件先只读，发现具体改动需求时按 `Additional Change Required` 暂停。宿主安装包、宿主原生组件及第三方资产只读。

| 范围 | 查阅位置 | 核对项 |
| --- | --- | --- |
| 左轨、侧栏、菜单 | `src/chrome.js`、`assets/chrome.css`、`src/style.css` | 主导航/空心实心态、三组标题、项目/会话行、时间/徽记、悬停和菜单动作。比如「新聊天」现有 13px/500 与原样式示例 14px/430 不同，必须先对同入口实测，不擦掉当前会话的专用状态。 |
| 标题栏、空态/标题 | `src/header.js`、`src/header.css`、`src/chrome.js`、`src/style.css` | 标题与元信息、会话/工作区图形与导航动作；已有标题栏文件夹 16px、0.5px 局部校正，作为隔离回归。 |
| Composer 与扩展控件 | `src/client.js`、`src/composer-context.js`、`src/queue.js`、`src/todo.js`、`src/style.css` | 模型/推理/权限、上下文、队列、待办、附件、发送；区分主动作图标、入口图标、chevron 和可点击盒。 |
| 会话正文和摘要 | `src/body.css`、`src/session-summary.css`、`src/style.css` | 正文/Markdown、代码、卡片、工作步骤、推理标记、内容与 UI 字体的继承边界；保留宿主的字体可调节能力。 |
| 其他插件与宿主面 | `src/navigation.css`、`src/skills.css`、`src/image-annotations.css`、`src/image-annotations-integration.css`、`src/notifications.js`、`src/style.css` 的设置/窗口/宿主 slot 规则 | 输出与导航、技能、批注、通知、设置、表单、弹窗、第三方图标。只比较可比部分；不抢其他计划的整窗、内容或布局范围。 |

#### Current Behavior

字体和图形分别来自插件 token、组件局部 CSS、`Icon`/`PrototypeIcon`、宿主 slot 和第三方资产，多个尺寸、网格、字重共存。仅凭通用 16/20/12 图标规范或基础字重，无法判定某个入口需要修改。

#### Change

- [ ] **建立全量清单。** 逐键查图标库及调用方；查看动态选键、React/DOM 内联 SVG、独立 SVG、sprite/use、CSS 遮罩/背景和伪元素中的 data URI（原文、百分号编码、base64）。以以下命令做初筛，再沿构建输入、组件、slot 和渲染状态补齐未命中的来源，不能把检索命中数当覆盖率。现有素材没有调用也要登记为未引用。插件选用的宿主/第三方图标登记所有权，不修改外部资产。生成包只检查打包结果，不重复计为素材来源。

```bash
git ls-files -- src assets
node -e "for (const key of Object.keys(require('./assets/icons.json'))) console.log(key)"
rg -il --hidden -g '*.{js,mjs,ts,tsx,jsx,css,json,svg,html,ps1}' 'PrototypeIcon|\bIcon\b|Icon[A-Z][a-z]|<svg|%3csvg|data:image/svg|PHN2Z|createElementNS|viewBox|<use\b|mask(-image)?\s*:' src assets
```

- [ ] **逐素材、逐入口/状态对照。** 在本 Step 日志登记 `模块 | 素材键/文件位置与所有权 | 组件/选择器、入口和状态 | Codex 版本、同角色入口和证据 | 两侧轮廓特征、viewBox、渲染尺寸、描边和填充 | 结论/替换映射 | 验证`。同一个 SVG 可共用几何证据，但必须列出全部消费者，分别判定正常/选中、展开/收起及实际存在的悬停/禁用等不同图形。优先采用目标桌面入口运行态或与该入口绑定的原版资源；只看画廊通用图形、path 字符串不等或抗锯齿不同，都不能判定轮廓不一致。继续记录各模块文字的字号、行高、字重和字体来源。
- [ ] **验证后替换。** 轮廓确有差异且替代素材可合法分发时，先在现有运行夹具写针对真实入口的形状/状态红测（使用独立参考指纹或可识别特征），再用匹配的本地素材或专用 SVG 局部替换。轮廓相同仅大小或笔画不同时只校正该属性。只有全部消费者均验证应采用相同图形才可原位替换共享资产；否则只切换已确认的调用点，保持其他消费者原样。不要复制许可不明的原版路径，不引入新依赖、渲染器或运行时远程素材。
- [ ] **关闭清单。** 每项记录「一致」「已替换/校正并验证」「缺同态证据」「许可待确认」「宿主/第三方所有」或「未引用」；已证实且可替换的差异不能只登记不改。若确需计划外文件，列出具体路径、目标入口和消费者影响，按 `Additional Change Required` 停下；待处理项不得伪装成通过。汇总素材数、入口/状态数、各结论数及未解决项。

#### Reason

逐角色比较可以定位是真差异还是平台/状态不同。局部改动避免一个字体重置影响 Portal、自适应宽度、菜单与宿主输入焦点。

#### Risk

图标视觉轮廓相近不代表网格、颜色语义和点击区域等同；切换字体可能挤掉行尾按钮或改变浮层避让。若测量环境不同，需区分抗锯齿/回退字体与真实规格差异。

#### Verification

对照素材全集、调用点与动态状态，核实无漏项、无未标明结论的状态；逐项重测所有替换的轮廓（含横杠等细节）、渲染盒、描边、填充及交互状态，检查共享图标的非目标消费者未变。保留标题栏、Composer、正文和菜单的既有定向回归。截图以同缩放、同主题、同入口和同状态为准。缺证据或许可的不得计为已对齐，尚可合法替换但未处理的差异不得通过。

### Step 5 — 验证发布产物与范围，整理执行结果

#### Target

`lib/client.js` 由 `npm run build` 生成；运行现有 `package.json` 的 `build`/`test`，读取并验证本文件 §4/§5 和执行日志。不手工编辑生成包或构建脚本。

#### Current Behavior

测试会使用生成的 bundle，旧产物会使回归误报。构建同时重写多个 `lib/` 输出，但本次视觉差异应只进入 `lib/client.js`；无 lint/typecheck 脚本。

#### Change

- [ ] 用已确认的源码/版本重新构建，逐项对比 §4 的文件差异与 Step 1 的脏基线。只接受当前用户基线上的应有客户端产物变化；任何无关输出内容变化或额外编辑都先暂停，不顺手修。
- [ ] 顺序执行 §5 的定向与全量验证和人工对照，逐项记录命令、退出码、通过/失败/跳过及未覆盖场景。若基线已失败，记录同环境的前后结果和原因，不能把失败算作绿灯或扩展范围“顺手修”。
- [ ] 复看用户确认的 Mini Plan，按 `Implementation Result`、`Changed Files`、`Completed Steps`、`Verification Result`、`Remaining Risks`、`Final Summary` 报告实际改动和未改动内容；本步骤或其它步骤未通过就如实说明，不能宣称一比一已验收。

#### Reason

只有源码、生成包、真实运行和记录同时对应，报告才能反映用户将看到的版本，而非未经构建的代码或历史结果。

#### Risk

错误的隔离基线会把版本回退混进视觉修改；环境跳过或仅运行静态测试，会漏掉 `PrototypeIcon` 样式、Portal 与宿主级联问题。

#### Verification

确认 §5 的运行结果与 `git status --short`、`git diff --check`、实际差异/哈希一致；核对已完成步骤均有文件、原因和结果。通过前不标记成功或合并；验证通过后本地合并，复验合并结果，不推送或发布。

## 4. Changed Files Tracking

**实际记录：** Coding 完成后根据实际差异一次更新此表，列入测试和生成包；不预填未修改文件，不混入用户既有差异。`Action` 只使用 `Add`、`Modify`、`Delete`。

| File | Action | Change |
| --- | --- | --- |
| `assets/icons.json` | Modify | 新增独立绘制的收起/展开 16 网格 SVG，不替换共享素材。 |
| `src/client.js` | Modify | 卡头、项目行及路径动作采用确证图形，保留交互逻辑。 |
| `src/chrome.js` | Modify | 仅更换已批准的项目选择菜单列表项图标。 |
| `src/style.css` | Modify | 定向卡头行高、标题省略、图标笔画和三组标题排版。 |
| `scripts/test-client.mjs` | Modify | 断言横杠、网格、中线、项目状态、两主题字体及项目选择入口隔离。 |
| `scripts/test-icon-assets.mjs` | Modify | 新素材的两态、网格和安全检查。 |
| `lib/client.js` | Modify | 用项目构建脚本生成。 |
| `docs/plans/2026-12-10-codex-project-hover-sidebar-visual-parity-implementation-plan.md` | Add | 记录获批计划、变更和验证。 |

**审批后的文件上限**（下列并非已修改记录）：

| File | Action | Reason |
| ---- | ------ | ------ |
| `src/client.js` | Modify | 项目卡、项目行及本文件所管的已证实不一致 SVG 或调用点；保留数据与触发逻辑。 |
| `src/chrome.js` | Modify | 仅修改输入区「选择项目」菜单的本地项目行图标。 |
| `src/style.css` | Modify | 项目卡/行局部槽、三组标签及本文件中已证实的局部 SVG 遮罩、尺寸和笔画差异。 |
| `assets/icons.json` | Modify | 优先复用；新增或替换来源、分发许可和同角色已确认的 SVG，核对所有消费者。 |
| `scripts/test-client.mjs` | Modify | 既有真实宿主夹具中的图形、几何、状态、三组字体及 Step 4 替换项的红绿验证。 |
| `scripts/test-icon-assets.mjs` | Modify | 仅素材变更时同步清单与原网格/图形模式检查。 |
| `lib/client.js` | Modify | 仅由构建生成，保护用户已有版本差异。 |

## 5. Verification Checklist

以下只在获批后运行。所有命令均从执行工作树的仓库根目录运行；不修改宿主安装或永久环境变量。

```bash
# Git Bash：验证已发现的本机路径，环境不符时记录实际路径后再跑。
export DSH_ASAR='D:/Program Files/DeepSeekHarness/resources/app.asar'
export DSC_PLAYWRIGHT_PATH="$(node -p "require('node:path').join(require('node:os').homedir(), '.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright')")"
export DSH_BROWSER_EXECUTABLE='C:/Program Files/Google/Chrome/Application/chrome.exe'
test -f "$DSH_ASAR" && test -f "$DSH_BROWSER_EXECUTABLE" &&
  node -e "if (!require(process.env.DSC_PLAYWRIGHT_PATH).chromium) process.exit(1)"
git --no-optional-locks status --short --branch

# Step 1 改前基线：对现有 bundle 定向复测（先确认与基线源码/版本一致）。
node --test --test-name-pattern='project and thread hover cards|pending hover is canceled|project hover cards keep the next|conversation header aligns folder ink|floating sidebar command menu' scripts/test-client.mjs

# Step 2/3 红绿循环：在纠正本步源样式前，新增断言应因预期差异失败；
# 修改源码以后，先 build 再运行，浏览器 fixture 才能看到新 bundle。
node --test --test-name-pattern='project visual parity:' scripts/test-client.mjs
npm run build
node --test --test-name-pattern='project visual parity:|project and thread hover cards|pending hover is canceled|project hover cards keep the next|conversation header aligns folder ink|floating sidebar command menu' scripts/test-client.mjs
node --test scripts/test-icon-assets.mjs scripts/test-theme.mjs scripts/test-sidebar-recents.mjs scripts/test-sidebar-pins.mjs
npm test
git diff --check
git --no-optional-locks status --short
```

- [ ] **主流程：** 使用同缩放/主题/语言对照桌面原版：卡头图形和标题视觉中线、图钉相对位置，项目两态、三组标题。记录 computed style、CSS px 的图标盒、网格和可见笔画；分别用中文、含下伸字母的英文、长标题。
- [ ] **全量 SVG：** 对照 Step 4 清单确认图标库、内联 SVG、CSS 遮罩/背景、sprite 与动态状态均已覆盖。验收原版对应的横杠、轮廓、尺寸、描边及填充。逐项复测所有已确认可分发的差异，共享图标非目标入口不得变动；缺少原版证据或许可的单列，不计通过。
- [ ] **关联流程：** 验证常驻/浮动侧栏、项目折叠/排序/拖拽、置顶/最近、搜索/平铺，路径动作与编辑、项目/会话卡和菜单互斥。回归标题栏图标光学对齐、输入区、导航/正文等实际受影响模块。
- [ ] **边界情况：** 深浅色、窄短窗、高 DPI、宽度仅够原卡时相邻项目仍可达；空项目、无路径/长路径、长项目名、快速跨行及鼠标进入卡片。验证滚动/Escape/卸载关闭、图钉及行尾动作不被挤掉或遮挡；图标统一不能缩小热区。
- [x] **Test：** 定向新断言确认红→绿；既有小范围回归和 `npm test` 均记录退出码、实际通过/失败/跳过数。必要浏览器测试的环境 skip 不计通过；按 `--test-name-pattern` 排除的无关用例不算已执行。
- [x] **Build：** `npm run build` 退出 0 并检查产物与准入范围，版本差异不得回退。`git diff --check` 不得出现本次新增的格式错误。
- [x] **Lint：** 当前 `package.json` 无独立 lint 脚本，记录为“不适用”；`git diff --check` 是差异检查，不冒称已经运行 lint。
- [x] **Typecheck：** 当前为 JS/CSS 插件且无独立 typecheck 脚本，记录为“不适用”；构建的 JS 语法检查、测试均不冒称 typecheck。

## Plan Adjustment

### 2026-12-10 — 补齐原需求的全量 SVG 要求

- **原计划：** Step 2 明确替换项目卡/项目行的 SVG，Step 4 只要求模块级视觉核对与有限局部修正。
- **新发现：** 用户指出原版文件夹有横杠、现版插件没有，并确认原始需求是全量检查。图标来源还包括组件内联图形和 CSS 遮罩，不只资产清单。
- **调整原因：** 按素材和实际入口/状态逐项比较，避免漏换真正不一致的图形，或因使用共享键误改未确认的入口。
- **新增修改范围：** Step 4 增加全量清单、可核实差异的替换和逐项验收。在第 4 节已列文件中允许修正其管理的同角色 SVG；本次不提前授权额外代码文件。需要新文件或修改计划外文件时，先报告 `Additional Change Required`（File / Reason / Why Plan missed / Impact）并暂停，获批后才增加范围。计划不可执行、目标源码或关键证据不符时，按 `Plan Conflict`（Issue / Impact / Suggested Adjustment）暂停。
- **验证影响：** 增加 SVG 清单完整性、横杠等具体特征、替换项与共享图标消费者的回归。Step 1 的同态证据与许可门槛不变。

### 2026-12-10 — 已批准独立绘制 SVG

- **原计划：** 使用有明确分发许可且与 Windows 原版同角色相符的素材。
- **新发现：** 已安装原版可追溯到收起/展开的不同文件夹素材，但未核实其路径可随插件分发。
- **调整原因：** 用户确认可用独立绘制的静态 SVG，以原版同入口、同状态的可见横杠、轮廓、尺寸和线粗验收；不复制官方路径，不称为官方素材。三组标题仍依据 Windows 同入口证据核验。
- **新增修改范围：** 不增加文件上限；沿用已有图标清单、局部渲染和回归入口。实际有计划外文件需求仍按原规则先报告。

### 2026-12-10 — 已批准修正项目选择菜单的列表图标

- **原计划：** `src/chrome.js` 只读审计，替换限于已列文件。
- **新发现：** Windows 原版 `281320.6c58fd029c.js` 的普通本地项目项走 `uTrt.O` → `folder-light-16`；插件 `makeHeroWorkspace` 的同角色菜单项使用无横杠旧图。
- **调整原因：** 局部复用已验证的闭合图形，避免全局改动 `siteFolder` 影响标题栏、工具栏和视图菜单。
- **新增修改范围：** 用户批准 `src/chrome.js` 中 `makeHeroWorkspace` 的「选择项目」菜单项。保留触发器、项目回调、菜单结构及其他入口；复用已批准的 CSS/测试文件验证。

## Execution Log

### Step 1 Completed

- **Changed:** 仅文档。由 `291885d` 创建隔离工作树并快进到 `29216f0`。
- **Summary:** Windows 26.1120.6357.0 的 `D8ee → b5fQ.RQ → rKTC.v` 整体供应三组标签；卡头走 `text-base leading-6 font-medium`。卡头默认/收起用 `folder-light-16`，展开用 `folder-open-light-16`；采用获批的独立绘制。
- **Verification:** 基线 5/0/0；用原版组件实际类与 `4ff0598cbb79.css` 在本机 Chromium 实算分组 14px/21px/500、卡头 14px/24px/500、图标盒 16px。闭合原图光学中心 y≈8、展开 y≈7.8。安装包样式复现不等于实机窗口截图。

### Step 2 Completed

- **Changed:** `assets/icons.json`、`src/client.js`、`src/style.css`、`scripts/test-client.mjs`、`scripts/test-icon-assets.mjs`、生成包。
- **Summary:** 自绘两态，闭合保留横杠、展开保留前缘，标题和图标分槽。
- **Verification:** 缺横杠红测；6 个定向和 14 个素材用例绿测，无失败或跳过。

### Step 3 Completed

- **Changed:** `src/style.css`、`scripts/test-client.mjs`、生成包。
- **Summary:** 三组标题 14px/21px/500；搜索和平铺保持原范围。
- **Verification:** 旧规则 12px/22px 红测；定向 3 项、主题/置顶/最近 90 项通过，无失败或跳过。覆盖深浅色、组开闭、浮动侧栏关联用例。

### Step 4 Completed

- **Changed:** `src/client.js`、`src/chrome.js`、`src/style.css`、`scripts/test-client.mjs`、生成包。
- **Summary:** 原版路径动作和项目选择菜单默认本地项目也复用闭合轮廓，两处局部替换；不改选择器触发器、标题栏与其他共享图形。
- **Verification:** 两处因缺横杠先红后绿；最新浏览器定向 6 项、素材 14 项通过，无失败和跳过。扫描 38 个代码/样式输入、31 个图标库条目、24 个通用 path key，区分独立内联、4 个 SVG data-URI 遮罩、非 SVG mask 和宿主 sprite。对照设计站与 Windows 安装包解析到的 461 个命名资产。路径字符串不等于视觉不符，通用图不等于同态证据。

#### SVG 盘点与结论

同一资产可共用尺寸记录，但不把一个入口的对齐结论套到其他入口。下表的保留项不计同版同态通过。

| 素材/来源 | 入口和状态 | 规格及处理 |
| --- | --- | --- |
| `projectFolderClosed` / `projectFolderOpen` | 卡头、项目展开/收起、路径动作、项目选择菜单普通本地项目 | 16 网格、1px 轮廓；对照 Windows `folder-light-16` / `folder-open-light-16`。已替换并验证横杠及前缘。 |
| `siteFolder` | 会话标题栏、选择项目触发器、视图分组、路径菜单 | 20 网格填充已有横杠；标题栏保留 16px/0.5px 校正与既有测试。未证实其他消费者应采用专用图形，保留。 |
| `siteHome`、`siteHomeFill`、`siteTasks`、`siteTasksFill`、`sitePlugins`、`siteMore`、`plugins` | 左轨默认/选中、更多页、输入区更多 | 20 网格；缺这些路由及选中状态的同态 Windows 证据。 |
| `siteSidebar`、`siteSort`、`siteChevronRight`、`siteNewChat` | 视图/排序/子菜单、侧栏新建对话与收起侧栏的入口 | 20/16/12/16 网格。`siteSidebar` 的图元与设计站 `sidebar` 一致；其余未锁定同态图形。 |
| `sitePin`、`sitePinFill`、`siteArchive`、`siteArchiveDialogClose`、`notificationBell` | 图钉、归档、确认关闭和通知入口 | 16/16/16/21/20 网格；通用图标不证明 DSH 通知/窗口的同态。 |
| `settings`、`queueLead`、`queueSteer`、`siteSessionSummary`、`todoPending`、`todoInProgress`、`todoCompleted` | 设置、队列策略、摘要、Todo 三态 | 20/20/20/12/16/16/16 网格；队列笔画 1.4px、Todo 1.05px；缺同入口证据。 |
| `home`、`tasks`、`newChat`、`more`、`siteDesktop` | 旧素材/分类名 | 未发现图标引用；分类名不计渲染调用。 |
| `src/client.js` 通用 `Icon` 及内联 | 文件夹、聊天、编辑、搜索、滑杆、加号、更多、披露、方向、勾选、分叉、复制、文件、链接、盾牌、图钉、归档、显示、外部、关闭、设置、技能；会话活动、权限、推理 | 通用 16 网格/1.4px，局部 12/15/24px；仅更换有确证的项目调用点，其余不改默认值。 |
| `src/body.js`、`src/body.css`、`src/header.css` | 正文折叠、图片/编辑/命令遮罩与标题栏菜单遮罩 | 16 网格，以 12/14/16px 渲染；4 个 SVG data URI，近似图不能证明实际调用点。 |
| `src/chrome.js`、`src/navigation.js`、`src/composer-context.js`、`src/todo.js`、`src/update.js` | 侧栏、菜单装饰、导航控制、12px 上下文/Todo 环、16px 更新 | 区分宿主 sprite 和插件内联；非 SVG 蒙版不计，插件独有控件不更换。 |
| `src/session-summary.js`、`src/skills.js`、`src/image-annotations.js`、`src/image-annotations-integration.js`、`src/queue.js` | 摘要子代理、40px 技能标记/更多点、批注工具/动态视框、队列动作 | 区分插件语义与宿主图形；无同态或属 DSH/第三方者保留，不改批注坐标。 |


### Step 5 候选验证

- **Changed:** 仅在隔离工作树集成 `main@77e7d6d`；CSS/测试自动合并，唯一冲突 `lib/client.js` 由现有构建重生成。相对该主线仍只有第 4 节的八个文件。
- **Verification:** `npm run build`、四份 Node 语法检查、`git diff --check` 均通过。定向浏览器 9 项、关联用例 104 项通过。首次全量有 19 项因默认 Edge 未安装而无法启动；用测试已支持的 `DSC_BROWSER_CHANNEL=chrome` 后，正文平滑 19/19，全量 `npm test` 556 通过、0 失败、0 跳过。无独立 lint/typecheck 脚本，记为不适用。
- **验收限制:** 交互和几何由真实 DSH ASAR + Windows Chromium 验证，含长标题/路径和窄窗用例；未做原版桌面同 DPI 的实时截图逐像素验收。没有可信同态参照的资产不计入复刻通过。


### Step 5 Completed

- **Changed:** 本地 `main` 从 `77e7d6d` 快进至验收候选 `094da2c`。在原有 0.5.7 清单下重建。没有移动、重置或暂存其他用户文件。
- **Summary:** 主工作树的 `CHANGELOG.md`、`README.md`、`package-lock.json`、`package.json` 与备份逐字节相同；生成客户端相对提交版仍只有原有 0.5.6 → 0.5.7 版本常量差异。未推送、未发布。
- **Verification:** 候选全量 556/0/0；实际 `main` 构建成功，浏览器定向 9/0/0，素材、主题、置顶和最近 104/0/0，`git diff --check` 通过。并列保留未完成的 Windows 原版实时对拍及缺证据资产。
