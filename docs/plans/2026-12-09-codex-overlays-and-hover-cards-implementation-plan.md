# Implementation Plan

**主题：** Codex 桌面弹层与侧栏悬浮详情卡
**状态：** 待审批。仅创建本计划；Coding、构建及产品验收均未开始。
**基线：** 内层 Git 仓库 `dsh-codex-style/`，`codex/codex-design-five-fixes` @ `2893f1d`，插件 `0.5.4`。下文文件路径相对于该仓库。
**执行方式：** 用户明确批准后，按 Superpowers `executing-plans` 依序执行；行为改动使用 `test-driven-development`。技术栈保持 DSH/Cordis、React `h()`、CSS、Node.js ≥20 和现有 `node:test`。

## 1. Goal

| 交付对象 | 成功标准 |
| --- | --- |
| 项目「更多」菜单 | 以图二为视觉样本：在按钮下方打开，按真实内容定宽，默认态、悬停行、分隔线、文字与图标列、圆角和投影在相同缩放下对齐。保留编辑、排序、移除，接入已有路径显示动作；键盘和鼠标都能完成操作。 |
| 项目与会话详情卡 | 项目卡直接对比图四；会话卡共享外壳材质但保留会话字段。进入、移入卡片、切换行、离开与清理的交互不退化。 |
| 其他插件自有窗口 | 菜单、锚定详情卡、模态框、tooltip、toast 分别采用其对应的桌面表面；不要把搜索、双行说明、推理滑块或批注工具压成单行命令。明暗跟随 DSH，不跟随另一个独立主题开关。 |
| 验收证据 | 同环境的前后截图和计算样式支持视觉判断；行为测试、现有构建和回归测试有可追溯结果。缺真机或缺测试前置条件须标记未验证，不以静态断言代替视觉验收。 |

**不包含：** 新增项目置顶、项目级批量归档、快捷键注册、RPC、持久化状态或新依赖；修改系统目录选择器、其他插件弹窗、侧栏布局、正文、输入卡、批注画布；导入整份远程 CSS、下载官方 SVG 打包、修改宿主或日常用户配置。只还原真实动作的外观，不把截图里缺少宿主支持的动作做成假按钮。保留上移／下移，不用“移到第一位”冒充置顶。

## 2. Current Understanding

- **依据与适用范围。** [设计规范](https://codex-design.beacon.host/design.md)、[CSS](https://codex-design.beacon.host/codex-design.css)、[tokens](https://codex-design.beacon.host/tokens.json)、[组件库](https://codex-design.beacon.host/components/)、[原应用样式渲染](https://codex-design.beacon.host/real/)、[截图审计](https://codex-design.beacon.host/audit/)及[结构恢复报告](https://codex-design.beacon.host/app-markup-report.md)说明了不同弹层的边缘、阴影与密度。站点依据为 macOS ChatGPT.app 26.901；中文 Windows 的摆放与观感用用户截图校准，不能从 macOS 图示推导可用快捷键。
- **截图与代码的差异。** 图一的四个动作与当前项目菜单一致；图二的五个动作并不与之等价。用户描述图三由悬停会话触发，但其卡体宽度与分隔结构更接近当前项目卡；获批后按真实触发节点和弹层的 `aria-label` 分别采集“项目详情”和“对话详情”。不因图片标注更换数据模型。图三、图四底面均有纯白区域；图三边线有连续 `#e0e0e0`，不是仅换背景色能解决的差异。
- **触发 → 状态 → 渲染。** `src/client.js` 的 `makeWorkspaceTree` 订阅 `ctx.workspaces.list`、`ctx.sessions.list`、`ctx.uiSession.sessionStatus` 等快照。项目「更多」写 `projectMenu/projectAnchor`，会话上下文菜单写 `menu/menuAnchor` 及坐标；`Popover` portal 到 `document.body`，负责定位、重测、外部点击与键盘。行悬停写 `hover/hoverAnchor`，共用定时器和 `HoverCard`，由 `ProjectHoverCard` 或 `ThreadHoverCard` 消费。两者已有独立的碰边逻辑，不合并控制器。
- **动作归属。** 项目排序调用 `ctx.workspaces.insertBefore`，编辑／移除调用 `rename/delete`。`revealWorkspace` 使用 `ctx.remote.session.openWorkspacePath({ path, action: 'reveal' })`；该动作是“显示”，不是保证打开某个编辑器。会话置顶、归档和撤销依赖 `sessionId`；项目卡图钉是状态指示，不是可执行的工作区置顶。
- **样式与消费端。** `scripts/build.mjs` 将 `assets/tokens.css` 的根作用域限定为插件 body，拼入 `assets/chrome.css` 和 `src/style.css`，生成已纳入 Git 的 `lib/client.js`。技能、导航、批注另有样式段。`mountCodexTheme` 同步宿主 `data-dsc-color-scheme`。菜单既有通用规则，也有专用选择器和末尾浅色覆盖；不能只改最早出现的规则。
- **执行文件边界。** 预计手改 `assets/tokens.css`、`assets/chrome.css`、`src/style.css`、`src/client.js`、`src/skills.css`、`src/navigation.css`、`src/image-annotations.css`、`scripts/test-client.mjs`、`scripts/test-theme.mjs`；`lib/client.js` 只由构建更新。图标先复用 `Icon`、`PrototypeIcon` 和现有 `assets/icons.json`。本稿不需要改 manifest；若证明确有缺口且必须改资产及 `scripts/test-icon-assets.mjs`，先走 Plan Adjustment。
- **只回归，不改所有者。** `src/chrome.js` 的视图父子菜单与齿轮 footer 通过 `extraRoots` 共享点击／焦点范围；`src/sidebar-pins.js` 管理导航固定；`src/skills.js` 管理技能详情与动作；`src/navigation.js` 读取快捷键目录；`src/update.js`、批注 JS 和 integration 层拥有各自状态。均不转移状态。既有两份 12 月 9 日侧栏计划及 `codex-composer-sidebar-view-options` 工作树不是已合入的实现，不覆盖其工作。

## 3. Implementation Steps

**开工门槛（仅在获批后）：** 复核 `git status --short --branch`、`git rev-parse --short HEAD` 与重叠文件差异；使用可丢弃的测试项目，在 Windows DSH 记录版本、主题、窗口尺寸、系统 DPI、应用缩放，保存项目菜单及两类 hover 的改前裁图。对比证据保存在非发行位置。若基线变化使步骤失准，先暂停调整。测试读取发行包，涉及新源代码的红／绿验证都要先重建。每次首次写某文件立即登记第 4 节，每步结束记录实际证据。

### Step 1 — 建立弹层材质并修正公共菜单的级联

#### Target
`assets/tokens.css` 的明暗令牌；`src/style.css` 的 `.dsc-menu`、`.dsc-view-menu` 及文件末尾浅色覆盖；`scripts/test-theme.mjs` 中读取生成包的断言。

#### Current Behavior
公共菜单为 14px 圆角、1px 边框、`0 12px 36px #0007` 阴影；浅色又以高优先级改成 `0 8px 24px #0000001a`。视图菜单已引用 `--cx-elevation-menu`，但当前没有定义，实际读 fallback。现有测试还要求公共菜单写死 14px。

#### Change
- [ ] 先把旧 14px 断言改成菜单外壳契约：存在作用域内的菜单投影、基础 16px 圆角和明暗轮廓值；两主题最终应用同一配方。保留原测试关于视图子菜单、dock 和操作命中的断言。
- [ ] 沿用 `--cx-popover-fill`（浅 `#fff`、深 `#2d2d2d`）以及现有阴影阶梯。菜单基本配方如下，令牌置于已有主题作用域，不新增全局 `:root`：
  ```css
  --cx-overlay-edge: rgb(255 255 255 / 8%); /* 深色；浅色改为 rgb(0 0 0 / 8%) */
  --cx-elevation-menu: 0 0 0 .5px var(--cx-overlay-edge), var(--cx-shadow-xl);
  ```
  `--cx-shadow-xl` 已为 `0 8px 16px -4px rgb(0 0 0 / 12%)`。用轮廓阴影取代旧实线，不叠画。菜单／详情卡基础圆角分别取现有 16／12px 档；支持 `corner-shape: superellipse(1.5)` 时仅在对应弹层采用参考的 1.25 倍圆角，不改变全局圆角阶梯。
- [ ] 在原规则处移除或对齐相抵触的浅色和专用外壳声明；保留 z-index、滚动、动画退出和 reduced-motion 路径。不把普通菜单投影强制套给所有 dialog 和 toast。

#### Reason
描边、投影和专用覆盖共同决定边缘效果；只改底色或者只改深色规则，在图中的浅色主题不会得到目标结果。

#### Risk
公共规则同时命中双层视图菜单、选择器和设置菜单。主层有正确值不代表最终计算样式正确，尤其要防止边线变双或焦点环被裁掉。

#### Verification
`npm run build && node --test scripts/test-theme.mjs`。先确认新断言因旧外壳失败，再实现并使其通过。用 computed style 对照普通菜单与视图父／子层的 background、border、box-shadow 和 radius；强制 DSH 浅／深色各一次。

### Step 2 — 还原项目菜单的摆放、行结构与真实动作

#### Target
`src/client.js` 的 `Option`、`Popover`、`makeWorkspaceTree` 项目／会话菜单分支；`src/style.css` 的单行命令、分隔及图标样式；`scripts/test-client.mjs`。

#### Current Behavior
项目菜单固定 228px、`placement: 'right'`；编辑、上移、下移、移除都通过 `Option` 渲染成 `menuitemradio`，上下移使用同方向字形。固定宽度在 JS 内参与定位，单改 CSS 宽度会与碰边计算冲突。会话右键使用指针坐标，模型等选择器也使用 `Option`。

#### Change
- [ ] `Popover` 只给项目入口增加内容测宽模式，保留全部现有数字宽度分支。该入口设置 `placement: 'bottom-start'`；隐藏测量时先应用 `width: max-content`、`min-width: min(160px, calc(100vw - 24px))`、`max-width: calc(100vw - 24px)`、`box-sizing: border-box`。以实测外宽定位：首选按钮下方，横向夹在 12px 安全边距内；下方不足且上方可容纳时翻到上方，两侧均不足时限高滚动。内容模式不再写回固定 228px；复用既有 ResizeObserver、scroll、resize 和 Escape 清理。
- [ ] 用是否有布尔选择值区分 `Option` 语义：`typeof selected === 'boolean'` 时输出 `menuitemradio` 及真实 `aria-checked`（包括 false）；没有选择值的命令输出 `menuitem`，不输出 `aria-checked`。单行密度仅应用于项目／会话命令菜单，不因同用 `Option` 就修改模型说明行或账号信息行。
- [ ] 项目菜单按“编辑、在文件资源管理器中显示／排序（上移、下移）／移除项目”分组，复用现有 separator。外侧内缩 6px、基础行高 24px、图标 16px、正文 13px；危险命令与上一组分开。上下移区分方向；边界动作不得调用排序。按按钮或键盘打开时清除待显示的 hover，焦点行为沿用 `Popover`。
- [ ] 有路径才提供路径项，交给 `revealWorkspace(target)`；宿主不支持或请求失败沿用 `ErrorLine`。编辑与排序仍写原工作区。保留会话的重命名、置顶、分叉、归档及指针定位；不硬写图二右侧没有实际绑定的快捷键。删除仍需确认，确认视图在 Step 5 处理。

#### Reason
项目菜单的视觉宽度、锚点与操作分组必须同时调整；保持选择器独立，避免为了缩小命令行而截断模型名称或说明。

#### Risk
首帧未测宽、长标签、边缘翻转和禁用项可能让菜单跳动或抢焦点。父子菜单和 footer 外部节点不能被误判为“外部点击”。

#### Verification
在 `scripts/test-client.mjs` 用实际 bundle 验证：普通“编辑”没有选中语义；选中的与未选中的模型都保留 radio 语义；给项目 B 点击路径只产生一次 B 的 `reveal` 调用；首／末排序越界调用数为 0。运行 `npm run build && node --test scripts/test-client.mjs scripts/test-sidebar-recents.mjs`。实测按钮下方摆放、四边碰撞，鼠标与方向键／Home／End／Escape；会话右键仍从指针位置打开。

### Step 3 — 按项目卡和会话卡分别校准 hover

#### Target
`src/client.js` 的 `HoverCard` 消费端 `ProjectHoverCard`、`ThreadHoverCard`、`PinMark`；`src/style.css` 的 `.dsc-row-pop` 和 project/thread 变体；`scripts/test-client.mjs`。

#### Current Behavior
两者已共享独立 portal、按行寻位和移入保持。项目卡 321px，依次显示名称及图钉、聊天数、可选路径、编辑；会话卡 470px，有摘要、状态及可选归属和路径。公共外壳为 1px 边框加较重的 2XL 投影。

#### Change
- [ ] 只在卡片外壳使用 Step 1 的轻轮廓／投影，取消原实线；对图四测项目卡外宽、内侧图标列、文字起点、两道分隔和底部留白。以当前 321px、28px 项目行及 8px 内缩为校准起点，按**同缩放**叠图修正项目变体，不把 457×204 的裁图外框当 CSS 尺寸。
- [ ] 使用本地图标与 `PinMark` 的 outline/fill；计数继续使用项目行传入的 `children.length`。有路径才显示对应路径行及其前分隔；无路径不产生相邻双分隔。长名称／路径省略，路径显示与编辑仍调用原回调。
- [ ] 会话保留 470px 起始宽度、视口上限、状态、摘要行数和可选字段；不新增聊天数、编辑动作或项目置顶按钮。保留 300ms 首次打开、140ms 离开关闭、菜单互斥及卸载清理。

#### Reason
同材质不等于同内容。按卡片类型验收，才能修正质感而不破坏会话摘要的可读性。

#### Risk
卡片尺寸影响边缘碰撞、跨越触发器间隙和长路径省略；把 readonly 图钉渲染成按钮会误导用户。

#### Verification
用“0 次聊天／无路径”和“多次聊天／长路径”分别断言项目卡字段、分隔与回调；会话卡断言保留状态与摘要且没有“编辑项目”。运行 `npm run build && node --test scripts/test-client.mjs scripts/test-theme.mjs`。真机快速换行、移入卡片、打开菜单、滚动、切换面板，不能残留上一行卡片。

### Step 4 — 同步其他自有弹层，保持不同控件的密度

#### Target
`src/style.css`、`assets/chrome.css`、`src/skills.css`、`src/navigation.css`、`src/image-annotations.css`；构建契约测试放 `scripts/test-theme.mjs`。

#### Current Behavior
部分消费者经 `Popover`，另一些有独立 DOM、独立样式或伪元素：导航固定菜单、齿轮的外部 footer 分组、技能详情、图片工具、导航／轨道提示、更新／归档通知。技能详情仍有渐变和单独的浅色阴影。只改 `.dsc-menu` 会漏掉这些；统一所有行高又会破坏专用控件。

#### Change
- [ ] **共享与独立菜单：** 对齐 `.dsc-pin-context-menu` 和已标记的 `[data-dsc-app-footer-host]` 的外壳；视图父子菜单、新对话项目选择、技能动作沿用公共规则，保留 `extraRoots`。账号信息行与 28px 头像不压扁；保留模型搜索、说明、推理强度控件尺寸及权限确认的专用布局。
- [ ] **模态与锚定面板：** 项目编辑、会话重命名、权限确认、`.dsc-skills-dialog` 使用模态框的 2XL 投影与轮廓；保留宽高、短屏滚动和遮罩。批注 `.dsc-ia-menu`（形状／颜色／缩放）用菜单表面，`.dsc-ia-popup` 和 `.dsc-ia-text-editor` 用编辑浮层表面，保留工具命中、内部 padding、位置坐标与 z-index。
- [ ] **提示与通知：** `.dsc-row-tooltip`、工作区／齿轮／更新提示、`.dsc-nav-tooltip` 和源文件中的 `.rail__item::after` 使用提示专用的小投影；保留真实快捷键及浅色下深底亮字。归档、社区、更新通知使用通知层级而非菜单层级，保留位置、时序、撤销和关闭。独立样式在主令牌缺失时提供本地 fallback。
- [ ] 不增加全局 `[role=dialog]`、`[role=menu]`、`[role=tooltip]` 重绘；只调整插件所有者或已有显式标记。不要把图像画布、全屏预览背景、侧栏抽屉或系统目录选择器装饰成菜单。

#### Reason
这些入口不是同一个 React 组件；复用视觉值即可，不需要抽象出新管理器或迁移宿主节点。

#### Risk
较高优先级浅色规则、独立样式注入顺序、被裁掉的焦点环、批注浮层偏移，以及父子菜单在跨 DOM 根时意外关闭。

#### Verification
`npm run build && node --test scripts/test-theme.mjs scripts/test-navigation.mjs scripts/test-sidebar-pins.mjs scripts/test-skills.mjs scripts/test-image-annotations.mjs scripts/test-image-annotations-integration.mjs`。手动检查设置菜单到 footer、技能详情到动作菜单、模型到推理滑块、权限到确认、批注切形状／色板／缩放及文字编辑。窗口开着切主题，两层都应即时生效，输入值和选中项不丢失。

### Step 5 — 将两个项目移除入口接入同一种插件确认框

#### Target
`src/client.js` 的 `makeWorkspaceTree`、`EditWorkspaceDialog` 及同文件的项目专用确认视图；`src/style.css` 的 `.dsc-modal` 家族；`scripts/test-client.mjs`。

#### Current Behavior
项目菜单和编辑框分别直接调用 `window.confirm`，CSS 无法为系统确认框换肤。编辑框另有捕获 Escape 的监听及本地名称草稿。

#### Change
- [ ] 两个入口共用一个仅针对移除工作区的确认视图，复用 `.dsc-modal__mask`、`.dsc-modal__panel`、取消／危险按钮及 `ErrorLine`。显示目标项目名称，并保留“对话会保留在最近中”的说明；默认焦点给取消。
- [ ] 菜单入口关闭原菜单并保存目标 workspaceId；编辑入口在原编辑组件内切换确认视图，保留未保存的名称。一次只呈现一个活动模态，确认时不能让父编辑框的 Escape 监听先关闭。取消时分别返回“更多”触发按钮或编辑框原操作；焦点目标已卸载时不尝试聚焦它。
- [ ] 取消、Escape、遮罩均不调用删除。确认才调用既有 `ctx.workspaces.delete(target.workspaceId)`／编辑入口的 `onDelete`；参考 `RenameThreadDialog` 的同步 ref 防重入、pending 禁止再次提交、Tab 焦点循环。失败保留确认框和错误，允许重试；成功才关闭并响应宿主列表变化。不另建删除服务、不新增成功提示。

#### Reason
这是仅改 CSS 无法触达的两处插件发起确认；需要改入口，不能全局替换 `window.confirm`。

#### Risk
误删当前选中的另一个项目、双击重复删除、Escape 穿透、取消后草稿丢失。必须用临时项目或测试桩验证，不能用日常数据试删。

#### Verification
两入口分别断言：打开和取消各为 0 次删除；确认连点在 pending 内仅调用一次且 ID 正确；失败可重试，成功不再显示确认层。编辑中改名但不保存，再取消移除，草稿仍在。执行 `npm run build && node --test scripts/test-client.mjs scripts/test-sidebar-recents.mjs`，再以键盘走一遍取消、确认和焦点返回。

### Step 6 — 全量回归、同条件截图与交付记录

#### Target
`scripts/test-client.mjs`、`scripts/test-theme.mjs` 的新增／更新用例；现有 `scripts/build.mjs` 和 `package.json` 脚本仅执行；`lib/client.js` 仅自动生成；本计划第 4、5 节及 Execution Log。

#### Current Behavior
部分测试检查生成包而非 `src/`，旧包可能产生假结果；浏览器集成测试会因缺少宿主 asar、Playwright 或浏览器而跳过。单看测试退出码不能证明像素一致。

#### Change
- [ ] 汇总 Steps 1–5 的红／绿结果；按相同 Windows 条件采集项目菜单默认／hover、项目卡、会话卡及各专用窗口代表。记录卡体外框（不含阴影）、首行基线、图标／文字列、分隔线、触发器间距、明暗色值和阴影边缘。图二比较菜单材质与几何，不把动作数量差异混进截图整图差分；图四比较同类型项目卡。
- [ ] 在内层仓库依序运行：
  ```sh
  npm run build
  npm test
  git diff --check
  git status --short
  ```
  生成包应包含修改，不能手改 `lib/client.js` 或以旧包跑测试。若有非预期文件出现内容差异，不采纳、不覆盖他人改动，暂停检查范围。
- [ ] 如需要运行现有浏览器用例，依其检测逻辑提供 `DSH_ASAR`、本机 Playwright（可设 `DSC_PLAYWRIGHT_PATH`）和有效浏览器（可设 `DSH_BROWSER_EXECUTABLE`）。没有可用环境时记下具体 skip 或阻塞，不称作“真机通过”。

#### Reason
视觉截图、真实交互和发行包测试回答不同问题，三者都要有独立记录。

#### Risk
不同 DPI、窗口大小、宿主版本、字体或裁图边界会造成假差异；依赖缺失也可能让关键浏览器用例未运行。

#### Verification
全量用例无新增失败，跳过项单独列出；逐项填写下方清单。最终按用户指定的 **Implementation Result** 格式交付 Changed Files、Completed Steps、Verification Result、Remaining Risks、Final Summary，明确未修改项和与 Mini Plan 的一致性。

## 4. Changed Files Tracking

以下只记**实际**写入，不把预计文件当成已修改。每修改一个文件立即更新一行；同一文件多步修改，追加步骤和原因。Action 只用 Add / Modify / Delete。构建使 `lib/client.js` 内容变化也必须登记。

| File | Action | Reason |
| ---- | ------ | ------ |
| `docs/plans/2026-12-09-codex-overlays-and-hover-cards-implementation-plan.md` | Add | Phase 1：新增正式计划、执行门槛、验收清单与日志；未修改产品代码。 |

## 5. Verification Checklist

- [ ] **主流程｜项目菜单：** 按钮下方摆放；默认／hover／focus 与图二同尺度对照；编辑、路径显示、排序、移除各作用于正确对象；不存在假置顶、假批量归档或假快捷键。
- [ ] **主流程｜详情卡：** 项目卡与图四叠图；会话仍显示摘要和状态。检查进入、跨间隙、移出、快速换行、菜单互斥及挂载清理。
- [ ] **主流程｜移除：** 两入口各测取消、确认、重复点击、失败重试和焦点恢复；取消编辑入口的移除保留原草稿。
- [ ] **关联流程：** 会话右键／键盘菜单、置顶／归档／撤销、视图父子菜单和外部 footer、项目选择、模型搜索／推理、权限确认、技能详情／动作、导航提示、批注工具及通知；不改宿主动作。
- [ ] **边界：** 深／浅色与打开时切主题；100%、125%、150% 缩放；窗口四边、窄／矮窗、长中文名、长路径、空项目、缺路径／缺 reveal、排序首末项、减少动态效果、侧栏收起或插件停用。用临时数据验证。
- [ ] **Test：** 定向命令及 `npm test`，记录通过／失败／跳过及原因。桌面验收条件不足时单列未覆盖场景。
- [ ] **Build：** `npm run build` 后再测；核对已跟踪生成包的差异，不改打包脚本、不发布。
- [ ] **Lint：** 当前没有独立 lint 脚本，记 N/A；运行 `git diff --check` 检查补丁格式，不将其冒充 lint。
- [ ] **Typecheck：** 当前没有独立 typecheck 脚本，记 N/A；不引入 TypeScript 或新依赖。

## Plan Adjustment

目前无调整。执行中若影响范围扩大、基线使原计划不准确、或需要修改边界以外的文件，**先停工**。在本节按次记录：**原计划**（Step／文件）、**新发现**（源码或复现证据）、**为什么需要调整**、**新增修改范围**（文件、行为、验证）；标注待审批。获得明确确认后再以修订计划继续。

## Execution Log

**当前记录：** Phase 1 仅创建本文件。Steps 1–6 均未开始，未运行 build、test 或视觉验收。**Phase 2：等待用户批准。**

获批后，每完成一步新增 `### Step N Completed`，依次填写 **Modified**（实际路径）、**Changes**（具体改动）、**Reason**（与本步目标的对应）、**Verification**（实际命令、结果、截图条件和未通过／跳过项）；未完成或受阻的步骤不能标为 Completed。
