# Implementation Plan

- **主题：** Codex 桌面全局窗口级界面视觉对齐
- **状态：** 已批准执行；在基于 main 的独立工作树 `codex/window-surfaces` 中实施。
- **基线：** 内层仓库 `dsh-codex-style/`，调查基线 `bbacd66254faf2aa5b1cc9d98075b192e69e0bbc`，宿主 DSH `0.2.2-rc.5`。下文路径均相对内层仓库根目录。
- **执行方式：** 已使用 Superpowers `writing-plans`。收到本文件的明确批准后，加载 `executing-plans` 和 `test-driven-development`；需要隔离时先遵循 `using-git-worktrees`，保留现有未提交工作。按顺序执行；每批做红绿验证、更新改动记录和执行日志。不因执行技能自动暂存、提交、合并或发布。
- **架构与技术栈：** 保留 DSH/Cordis、React `createElement` / portal、宿主 slot 和快照服务。用窗口显式标记与尾部加载的版本限定样式复用视觉规范，不引入新模态框架或依赖。验证用 Node.js ≥20、`node:test` 和现有 Chromium/真实宿主夹具。

## 1. Goal

把插件和 DSH 内置的窗口级界面按**紧凑表单、确认、长详情、设置壳、目录父子窗、引导/账号区域、全屏媒体**分别对齐。窗口级是交互和布局分类，不是所有 `input` 或 `role="dialog"` 的并集。

| 对象 | 成功标准 |
| --- | --- |
| 聊天重命名 | 图一浅色同态：约 420×184 CSS px、四周 20 px、20 px 普通圆角、“重命名聊天”及“保持简短且易于识别”、380×36 px 白底无铅笔名称框；正常视口下字段顶边距面板顶约 84 px，双按钮约 62×32 px、间距 12 px、白底描边取消和黑底保存。以截图测量的相对几何 ±1 CSS px 为目标；字栅格、采样/缩放、原版未测材质不冒充精确。暗色保存必须有实色及可读对比，不宣称暗色同款 1:1。 |
| 项目编辑 / 移除 | 520 px 宽上限，项目名称采用 36 px 紧凑控件，保留项目图标、48 px 只读来源行和单独移除动作；短窗可纵向到达动作，长路径不撑宽。移除取消保留编辑草稿及页内焦点；失败可重试。没有同态原图，整窗是按类型对齐。 |
| 交互与回流 | 中文 IME 的 Enter 不误提交；一次确认至多发一次合法请求。退出回到有效入口或后备；最上窗处理 Escape，迟到归档不抢原生窗焦点或按键。移除、归档及权限变更保留各自已有的确认、失败处理、撤销和状态更新规则。 |
| 其余插件窗和宿主窗 | 每个已盘点家族都有已登记的对齐项、验证入口或保留理由。长详情、列表、导航、目录与媒体按各自滚动和布局规则处理；窄短窗无不可达的关键动作。已知宿主按结构命中；停用、未知版本、结构不符时无此计划新增的宿主覆盖。 |

**不包含：** 改宿主安装包、替换 DSH Modal/权限/目录/设置/桥接服务、新增更换项目源目录等宿主没有的能力；不改 composer、侧栏搜索、菜单、下拉、悬浮卡、通知内容、程序设置、标注数据与坐标，也不重绘 Win32/macOS 目录选择器、系统标题栏或外部登录页。只验证这些入口与目标窗口的衔接及隔离。无额外重构、依赖变更、版本升级或新建主题。

**证据口径：** 用户附图是聊天重命名浅色同状态的直接证据；[原版标记](https://codex-design.beacon.host/app-markup.json)的 Create project 支撑项目名称控件密度，而非编辑项目整窗；[快捷键](https://codex-design.beacon.host/screens/keyboard-shortcuts.png)与[设置](https://codex-design.beacon.host/screens/settings-general.png)有对应参考，设置原版整页和 DSH 模态只比可比部分。[设计说明](https://codex-design.beacon.host/design.md)、[组件 CSS](https://codex-design.beacon.host/codex-design.css)和 [tokens](https://codex-design.beacon.host/tokens.json)用于互证。[Sites](https://codex-design.beacon.host/screens/sites-dialog.png)、[权限下拉](https://codex-design.beacon.host/screens/permission-popover.png)与原版 Visualization preview 仅是同族/近似参考。未取得编辑/移除项目、归档、权限确认、技能详情、账号引导或带批注媒体的同态图，不设像素级承诺；不从截图反推出模糊配方。目录选择器操作和系统外壳不作视觉比较。

## 2. Current Understanding

- **表单与目录：** `src/client.js` 的 `makeWorkspaceTree` 从 `ctx.sessions.list` 和 `ctx.workspaces.list` 取快照。会话行右键 / Shift+F10 / 菜单键 → `menuAnchor` → 选中动作 → `RenameThreadDialog` → `ctx.sessions.using(sessionId, { source: 'workspaceOperation' }, …)` → `reference.binding.session.rename(title)`。项目菜单与悬浮卡 → `EditWorkspaceDialog` → `ctx.workspaces.rename(workspaceId, title)`。`RemoveWorkspaceDialog` 由项目菜单直开或在编辑中替换视图，两入口共用 `pendingRemovals` / `removalActions`，确认才调用 `ctx.workspaces.delete`。源目录是只读；添加项目走 `sidebar.workspaces.directoryFlow` / `workspace.picker`，原生路径走 `directoryPicker/pick`。成功后由宿主快照驱动项目、最近、置顶、搜索、详情卡和通知目标标题，不写页面副本。
- **样式和重现：** `src/style.css` 中重命名现为 420×192、20 px 超椭圆；共用 `.dsc-modal__field` 只有聊天和项目两个消费者，现为 44 px。暗色聊天保存实测透明；项目编辑 520×290，在 278×135 时起点 y=-77.5。项目 IME 合成 Enter 误提交，聊天/项目菜单键盘取消焦点落到 `BODY`。原因分别在布局上限、项目 Enter 分支和瞬时菜单节点回焦；不是 composer 问题。
- **确认与所有权：** `createArchiveFlow` 先走正常归档，活动拒绝才排队，用户同意后才携带 `{ stopActivity: true }` 重试。 `ArchiveConfirmation` /`restoreArchiveFocus` 目前只探显式 ARIA 模态，`ArchiveConfirmDialog` 借宿主 `useModalLayer`。 `makePermissionPicker` 的 `PermissionRiskDialog` 是原生 `showModal()`，开在浏览器 top layer。已复现：权限原生窗打开时释放迟到的归档拒绝，下面的归档竟收走 Escape。普通 portal、宿主 Modal 栈与原生栈不可用同一个 z-index 解决。
- **技能与媒体：** `src/skills.js` 的 `SkillsDetail` 有加载/失败/空数据、原生 Markdown、“更多”锚定菜单、复制/打开/显示与能力限定的“立即试用”；窗体约 600 px，描述、正文和外壳可能同时争滚动。`src/image-annotations.js` 的 `ImageAnnotationViewer` 是全屏层，批注编辑、缩放菜单和点评论为内部层；它与宿主 `ImageLightbox` 不共用 renderer。涉及的现有测试包含编辑优先 Escape、下载、缩放、历史切图和批注释放。
- **宿主：** 已只读核对安装包 `D:/Program Files/DeepSeekHarness/resources/app.asar`。共享 Modal 的根/遮罩/面板为 `_root_1ytzq_6` / `_mask_1ytzq_18` / `_dialog_1ytzq_33`；标准内容、警告和 headless 是不同结构，常见宽度 380 px，RiskConfirmation 440 px。真实主题夹具下标准 380×207，风险 440×200，目录浏览 680×500，新建子窗 380×212，设置 800×592；标准/目录子窗在 278×135 顶出视口。设置、快捷键有 `data-shortcut-modal`；账号平台、引导、预览是另外的整窗结构。 `chat/stat-dialog.ts` 和 `StatsPills.tsx` 核实为触发器锚定小面板，排除；命令选择器弹卡排除，其独立风险确认纳入。
- **级联与构建：** `scripts/build.mjs` 拼接 `assets/tokens.css`、各 CSS 源到 `lib/client.js`；`src/client.js:mountCodexTheme` 跟随宿主色彩，使用 `body[data-dsh-codex-style][data-dsc-color-scheme]`；宿主主题有另一套 `data-ds-dark-theme`、`--dsw-*` 和通用 `corner-shape: superellipse(1.5)`。同名圆角值不等于轮廓一致。保持原始注入/清理机制。
- **调查基线：** 定向回归既有 22 通过、0 失败、0 跳过；分别另行复现裁切、IME、回焦及 Escape 问题。样本夹具尺寸不是每个宿主消费者的实机验收。既有 `CHANGELOG.md`、`README.md`、`package*.json`、`lib/client.js` 改动和两份相邻新计划保留为本次之外的基线。

## 3. Implementation Steps

所有改动批次按 **先写可复现断言 → 红灯确认（因预期症状而失败）→ 最小改动 → 绿灯及关联系统回归 → 记录文件和验证** 执行。只在本文件批准后实施。保留工作树中的用户改动；若构建产生未列入范围的内容差异，或需更改外部宿主/新增文件，按文末 Plan Adjustment 暂停。

### Step 1 — 固定执行基线与验证环境

#### Target

只读复核 `package.json`、`scripts/build.mjs`、`scripts/test-client.mjs` 的 `workspaceOverlayFixture` / `nativeCardsBrowser` / `openModelPickerAsar`、`scripts/test-host-signatures.mjs`，以及用户图一与本机 DSH ASAR。

#### Current Behavior

宿主夹具缺 ASAR、Playwright 或 Chromium 时会 skip；有宿主 CSS 不等于已加载宿主主题动态样式。构建会重写 bundle，已有 bundle 差异不能算本次修改。

#### Change

- [ ] 记录 HEAD、`git status --short`、已变更文件的当前内容基线与预期生成包变化；分开记录实机和夹具。
- [ ] 在 Git Bash 设置宿主参数，确保真宿主主题样式、色彩属性和标题栏标记均按用例注入，再跑既有定向基线。找不到组件、浏览器或签名时先确认环境，不能把 skip 当通过。若需隔离，用包含获批计划及确认基线的工作区，不移动/重置用户未提交文件。
- [ ] 固定测量口径：常规 900×640、极限 278×135、截图裁切坐标锚到面板；量 `getBoundingClientRect`、滚动尺寸及 computed style，并对轮廓和焦点进行截图抽验。

#### Reason

保证短窗、级联和回归结果可复现，避免把合成主题或旧 bundle 数据误作改动结果。

#### Risk

用错误宿主或手写 DOM 替代宿主会掩盖真正的根因。独立工作区不能丢失基线中用户正进行的版本工作。

#### Verification

运行第 5 节的基线命令，记录宿主版本、通过/失败/跳过；只读复查工作树。执行前基线应可解释；不把旧的 22 通过作为本次结果。

### Step 2 — 光学对齐重命名并修紧凑项目窗布局

#### Target

`src/client.js` 的 `RenameThreadDialog`、`EditWorkspaceDialog`、`RemoveWorkspaceDialog`；`src/style.css` 的 `.dsc-modal*`/浅色窗覆盖；`assets/tokens.css`；`scripts/test-client.mjs` / `scripts/test-theme.mjs`。

#### Current Behavior

项目/聊天同为 44 px 字段；聊天没有副标题且共享重置压掉深色主键填充；项目有只读源目录，但短窗没有高度上限。删除另有短窗规则。

#### Change

- [ ] 改造现有 `thread rename` 几何测试并添加 `window form geometry: project short viewport`。明确断言标题/说明关联、输入框无铅笔、尺寸/焦点/主次色、项目只读行、长路径与 278×135 下可点击动作。先运行确认红灯。
- [ ] 两个表单各发 `data-dsc-window="rename-thread"` / `"edit-workspace"`，移除确认发 `"remove-workspace"`。仅前两者的名称字段加 `data-dsc-window-control="name"`；利用既有 class，不改宿主、下拉或编辑器选择器。样式复用 `--cx-popover-fill`、`--cx-overlay-edge`、`--cx-focus` 和阴影；增加窗口限定的焦点/主次动作颜色变量并仅对窗口控件使用，不改全局语义变量的已有值。
- [ ] 聊天头部复用 `.dsc-modal__head`，用 `useId()` 连 `aria-labelledby` 和 `aria-describedby`，保留有标签的名称输入和既有关闭动作；用图一中文标题/副标题，移除输入框内的铅笔。CSS 在此窗设置 420 px 宽上限、`padding:20px`、`border-radius:20px; corner-shape:round`。正常态 24 px 头部、4 px 到 20 px 行高的副标题、16 px 到字段、36 px 字段、12 px 到动作、32 px 动作构成约 184 px 高；有错误或换行时高度随内容，不写固定 184 px。按钮 62 px 是常规文案下的最小宽，不限长文案。浅色确定 `#fff` 字段、`#007acc` 焦点、`#e6e6e6` 取消边、`#000` 保存填充；暗色用浅填充深字作为可读对照。保留既有遮罩行为、模糊有则用之，无支持则实色，不把材质参数写作像素实测。
- [ ] 项目名称 opt-in 同为 36 px / 8 px，保留图标；520 px 上限和只读来源行不改产品契约。把项目动作样式从中文交互无关的标题 ID 绑定改为该窗口标记，保留既有 32 px / 10 px 圆角动作；长路径仍可通过既有 title 获取全文，确保 `min-inline-size:0` 且不会推出窗体。只限制具有标记的窗：使用边距内宽度、先 `vh` 后 `dvh` 的高度上限、`overflow-y:auto; overscroll-behavior:contain`；页脚 `flex-wrap:wrap` 且保持 DOM/Tab 顺序。移除确认只对齐表面、危险按钮和紧凑边距，保持自己的确认版式。
- [ ] 更新被替代的超椭圆/字段高度断言；运行两主题、窗口和组合视图，检查 `.dsc-ui` 按钮重置以及已有浅色规则的最终 computed style，勿堆 `!important`。

#### Reason

用 opt-in 让两个名称框对齐而不改变整站输入；直接修复项目溢出，不把它伪造为聊天重命名几何。

#### Risk

显式圆角可能被宿主主题晚注入覆盖；长文/大缩放可能改变高度；狭窄布局中移除动作不能因视觉换行改变键盘顺序。

#### Verification

`node --test --test-name-pattern='thread rename|window form geometry|project removal|ordinary and view menus|owned overlays keep' scripts/test-client.mjs scripts/test-theme.mjs`。真实主题浅/深不同态；图一逐项量几何、对照轮廓。测 `panel.scrollWidth <= panel.clientWidth`，过高时能滚到保存和移除；相邻 composer/搜索/悬浮卡无窗口控件标记。

### Step 3 — 修形态无关的 IME、提交门闩和回焦

#### Target

`src/client.js` 的 `makeWorkspaceTree`、`EditWorkspaceDialog`、`RenameThreadDialog`、`RemoveWorkspaceDialog`；`scripts/test-client.mjs` / `scripts/test-sidebar-recents.mjs`。不修改快照服务和通知。

#### Current Behavior

项目现用状态变量判 busy，无同步门闩，输入 Enter 无合成保护；Escape 注册在 document 捕获期。聊天有门闩与部分 IME 防护，但记下的 activeElement 可能是已卸载菜单项；项目菜单/悬浮卡打开时也没有完整持久回焦锚点。移除取消恢复编辑草稿已有实现。

#### Change

- [ ] 写 `window form behavior:` 用例：focused input 发送 `compositionstart`、`KeyboardEvent('keydown', { key:'Enter', isComposing:true, bubbles:true, cancelable:true })`（另测 229 兼容分支）再结束合成；请求未发。延迟 handler，快速 Enter+点击只发一次；错误后草稿不丢、可重试。右键/Shift+F10/菜单键和项目悬浮卡入口退出后，断言 activeElement 是仍可见的行/按钮；移除该行时用可访问后备。
- [ ] 用项目局部 `useRef(false)` 的门闩和 compose ref；聊天复用现有 `submitting`。Enter 先判断 compose ref、`nativeEvent.isComposing`、`nativeEvent.keyCode === 229` 或 `repeat`，合成 Enter 不启动业务提交；合成 Escape 留给输入法。有效项目输入仍按现有逻辑 trim / 空值报错 / 未改不调用 API。先置门闩再等宿主；失败释放门闩、保留错误/文本。项目忙时关闭按钮、遮罩、Escape 和取消走同一个 guard，不允许丢掉尚未返回的请求状态。
- [ ] 项目编辑在面板范围处理 Escape/Tab，复用重命名的可用控制首尾回环，不拦来自别的模态的键。保留 RemoveWorkspaceDialog 自己的确认和取消，子窗显示时禁用父视图监听，取消时依然聚焦原移除按钮而非侧栏。
- [ ] 在关闭菜单/悬浮卡之前随弹窗目标存稳定 opener：聊天取 `menuAnchor.current` 行按钮；项目菜单取 `projectAnchor.current`，悬浮卡取其所属项目行的 `.dsc-project-main`，不用即将卸载的操作项。关闭状态提交后按候选顺序恢复，校验 isConnected、可见、非 disabled、非 inert/aria-hidden；如果焦点已落到另一有效控件，或仍有活动上层窗，跳过外层回焦。入口失效时回到仍可用的项目行主按钮（仅项目入口），再尝试当前侧栏的既有切换按钮 `.dsc-window-sidebar-toggle button`；没有合适候选则不强抢。不要把异步成功回调重新关联到当前鼠标行或同名项目。
- [ ] 在 `restoreArchiveFocus` 附近定义纯查询 `hasBlockingWindow(doc, ownPanel = null)` 供本步回焦使用：先判断 `dialog:modal`（不支持时只回退到本插件已知 `showModal()` 路径的 `.dsc-permission-dialog[open]`），再判断显式 `[role="dialog"][aria-modal="true"]`，用现有 `archiveFocusAvailable` 检查可见性并排除 `ownPanel`。此步不改变归档行为，Step 4 复用同一查询。
- [ ] 使用宿主桩发布新快照核对标题同步，用现有绑定跑最近/归档回归，不另建本地标题缓存。项目保存、菜单移除、编辑移除分别检查确切目标 ID。

#### Reason

不同输入法和连续按键不能改变数据或遮挡上层窗口；键盘用户退出后应能沿原入口继续。

#### Risk

取消时同时执行 React focus cleanup 和手动回焦可能互抢；开始保存后侧栏被宿主卸载是既有可能，不能在失效组件上强焦点。项目移除不增加新的宿主调用。

#### Verification

`node --test --test-name-pattern='window form behavior|thread rename|project removal|recent follows rename|project and thread hover cards' scripts/test-client.mjs scripts/test-sidebar-recents.mjs`，含删除入口消失、Tab/Shift+Tab 回环、重复 Enter、验证失败和重试。实机补微软拼音输入和菜单键；通知仅验证读取新标题，不编辑通知模板。

### Step 4 — 校正确认窗的所有权和独立版式

#### Target

`src/client.js` 的 `ArchiveConfirmation`、`ArchiveConfirmDialog`、`restoreArchiveFocus`、`PermissionRiskDialog`；`src/style.css` 的 `.dsc-archive-confirm*`、`.dsc-permission-dialog*`；`scripts/test-client.mjs`。

#### Current Behavior

归档只在第一次被 ARIA 模态拦住才观察 DOM，且漏 `open` / top layer；权限在原生 dialog 中处理 cancel。普通遮罩不能盖过原生 top layer。归档已有代次、已归档、按住 Enter 与 Undo 保护，两权限分支都有帮助展开和危险动作。

#### Change

- [ ] 增加 `archive dialog: native permission owns Escape`：延迟真实归档拒绝，打开原生权限确认，释放拒绝；断言权限匹配 `dialog:modal`、归档尚不可见、Escape 只关权限、许可未提交，随后有效归档才显示。另一用例先显示归档再开启原生窗，并发取消/已归档/卸载必须不复活。用本地桩，不调用真实风险动作。
- [ ] 将 Step 3 的 `hasBlockingWindow(doc, ownPanel)` 接到 `ArchiveConfirmation`、`ArchiveConfirmDialog` 和 `restoreArchiveFocus`，传入当前归档面板以排除自身。不把普通 `dialog.show()` 或带 `role="dialog"` 的锚定弹层当作阻挡窗口；加对应不阻塞断言。
- [ ] 待确认请求存在期间观察插入/移除及 `open, role, aria-modal, aria-hidden, inert, hidden, class, style`；与现有 workspace 订阅合用，权限关闭/卸载后核对代次、`isPending`、`isArchived`。发现阻挡时仅撤回归档的可见挂载/模态栈注册，不消费请求、不发归档、不执行用户取消后的回焦；自身 DOM 变化应幂等。无待确认或卸载时解除 observer / 订阅。提交和取消路径也检查阻挡，避免开窗和下一次 observer 回调之间误响应。保留 `useModalLayer`、代次、held-Enter、Undo、失败重试；在原生窗中不劫持宿主 cancel，也不额外发模拟 Escape。
- [ ] 保留归档 420 px 紧凑危险确认；权限两分支保留 520 px、原生 `::backdrop`、初焦取消、警示说明、显式确认契约和返回入口。只统一面色、描边、语义按钮及容器短窗规则；为确认动作换行并加 `vh` 回退、保留 `dvh` 上限。退出权限后已有待决归档时，应让即将出现的归档接收焦点；普通退出继续恢复原触发器。

#### Reason

修的是浏览器与宿主对同一个按键的归属，不是把归档抬得更高；两种确认都应在短窗读得到风险、点得到取消。

#### Risk

遮罩、document 键监听、捕获阶段和原生 cancel 处理顺序不同；若宿主已经处理事件且无法用插件挂载时序解决，记录证据并暂停审批，不 patch 宿主监听。错误地重挂归档可能打断正在确认的状态，需以 pending ID 和跨窗时序覆盖。

#### Verification

`node --test --test-name-pattern='archive dialog:|permission trigger|composer context preserves an open native dialog' scripts/test-client.mjs`。确认打开权限两分支/帮助展开；迟到拒绝分别经过原生、项目移除、目录子窗；核对只有确认分支发送 `stopActivity:true`，以及普通归档失败/重试/Undo 保持原样。

### Step 5 — 分别校准技能详情与全屏批注

#### Target

`src/skills.css` 的 `.dsc-skills-overlay`、`.dsc-skills-dialog`、`.dsc-skills-dialog-desc`、`.dsc-skills-preview`；`src/image-annotations.css` 的 `.dsc-ia-root/top/title/actions/toolbar/bottom` 既有规则；`scripts/test-client.mjs` 的浏览器样本。关联只读核对 `src/skills.js:SkillsDetail`、`src/image-annotations.js:ImageAnnotationViewer`、`src/image-annotations-integration.js`。

#### Current Behavior

技能有居中壳和多个高度限制；图片占满视口，Windows 自绘标题栏预留 36 px，已有缩放与编辑子层。长名字和窄短屏需用真实控件确认距离，不能套紧凑窗。

#### Change

- [ ] 添加 `window detail geometry:` 和 `window media geometry:` 浏览器用例，加载各模块实际注入的 CSS。技能用长 Markdown/错误样本并检查正文与页头动作；媒体用长 Unicode 文件名、多图、标题栏标记和预览/评论态，验证开关、缩放入口、完成动作可达。
- [ ] 技能窗保留 600 px 上限，沿用独立遮罩和阴影。常规窗保留正文独立纵向滚动（`min-block-size:0`）；`@media (max-height:360px)` 下取消描述/正文垂直高度上限，改用外壳作为单一纵向滚动区。头部操作组允许换行，正文 min-inline-size 为零；长单词/路径换行，代码块可局部横向滚动，不扩大整窗宽度。不挪长文本、打开/复制/显示和“更多”的 portal，也不改 Markdown 渲染。
- [ ] 媒体保留 `position:fixed; inset:0`、窗口标题栏避让和舞台尺寸。只在外围标题、动作条消费已有主题变量；窄宽优先保留缩放、适应、下载及关闭，文件名可省略，动作区不缩小到不可点；短高仅收紧上下工具条的间距，不改舞台矩形。窄短窗既有拖拽定位如受影响，用工具条现有盒子测量断言，不能动坐标模型来补视觉偏差。未发现行为缺陷前不改此批 JS。
- [ ] 单独验证技能“更多”与详情、媒体编辑/缩放与预览的 Escape 顺序。如果证实需要超出上述 CSS 的代码改动，按 Plan Adjustment 申请改动，不将它并入纯样式提交。

#### Reason

共用颜色与层级语言，不损失长内容、图像阅读和独立交互；批注没有原版同态规格，不能拿紧凑面板当目标。

#### Risk

嵌套滚动会造成 Tab 后控件被截；工具条宽度变化可能触发拖拽 clamp。不能把图像 stage 高度、标注命中、下载和提交路径改作适配手段。

#### Verification

`node --test --test-name-pattern='window detail geometry|window media geometry' scripts/test-client.mjs`，再运行 `node --test scripts/test-skills.mjs scripts/test-image-annotations.mjs scripts/test-image-annotations-integration.mjs`。两主题检查长 Markdown、错误、空、无试用权限，以及缩放/切图/坐标/草稿/关闭的回归；对比有无 Windows 标题栏标记的控制区。

### Step 6 — 适配 DSH 标准、定制与目录父子窗

#### Target

新增 `src/host-windows.css`；`scripts/build.mjs` 追加到现有 CSS_TEXT；`src/client.js:mountCodexTheme` 同寿命设置宿主适配标记。`scripts/test-client.mjs`、`scripts/test-host-signatures.mjs` 测真实 Modal 及消费者。宿主路径为 ASAR 只读参照，绝不加入改动清单。

#### Current Behavior

`dsh-web-frontend` 的共享 Modal 有标准 header/body/footer、可选 warning 与 headless；面板默认隐藏溢出且极短屏居中越界。目录父窗是 headless 双栏/底部动作，子窗是另一个 headless；子窗名称框 44 px，父壳短屏还会导致内容区趋零。 `RiskConfirmation` 有独立风险内容/按钮及 14 px 勾选控件。

#### Change

- [ ] 增加 `host window signatures:` 与 `host window geometry:` 测试：实际共享 Modal / RiskConfirmation / 目录父子窗，验证 278×135 的短窗裁切红灯，另测停用和未知宿主版本。真实夹具复用 ASAR 载入和实际主题样式，不造一个与安装包无关的同名盒子。
- [ ] 将新样式追加在 `ownCss` 后。仅在 `ctx.modules.manifest.release?.version === '0.2.2-rc.5'` 且与真机核对确为宿主版本时设置 `body[data-dsc-host-windows="0.2.2-rc.5"]`，并复用既有主题 effect 到期清理/恢复该属性。每条宿主适配同时要求 `body[data-dsh-codex-style]` 和版本标记；`:has()` 不支持、模块缺失、结构变了就不命中，不扫描或重写宿主 DOM。
- [ ] 公用 Modal 外壳限定 `._root_1ytzq_6:has(> ._mask_1ytzq_18) > ._dialog_1ytzq_33`；标准主体按 `._content_1ytzq_63` / `._body_1ytzq_99` / `._footer_1ytzq_141` 的已核对组合定界。将同类表面、描边、间距和 frame inset 内的可达高度应用在这些已知位置；不强制改每个消费者宽度、mask 层或 z-index。内容长且 viewport 短时，标准壳可纵向滚动、页脚可折行。原生聊天/项目名称仅匹配确认宿主的 `.GAkraW_renameInput[data-modal-autofocus]`、`.wnFoaW_renameInput[data-modal-autofocus]` 且在标准 Modal 内，采用 36 px 名称框；不命中同名行内字段。 `._confirmation_1cz0t_1` 保留 440 px 上限和警告、勾选，修警示长文的滚动。
- [ ] 按下表验证已核实的定制结构。对已知但非通用滚动的 headless，仅覆写其精确壳/滚动区；其他共享 primitive 消费者最多继承公共安全壳，不猜业务内容。标准公共规则不得把列表、向导或已有正确滚动的页面变成双滚动。
- [ ] 目录按 `._3zXc5G_dialog`（父）与 `._3zXc5G_createDialog`（子）分别适配；保留父窗头部/路径、`._3zXc5G_content`、列和 `._3zXc5G_footerBar`。常规双栏不变，低高度允许父壳纵向溢出并给列表最小有效浏览高度，路径/动作可折行；保留宿主列有意的横向切换，不允许根窗出视口。子窗单独限制高度并自滚动，`._3zXc5G_createInput` 是 36 px / 8 px；不用字段重置改路径输入、密码或复选。保持父子栈归属、取消、创建失败重试与成功定位。

| 宿主消费者（前缀为 `@deepseek-ai/dsh-client-ui-`） | 处理与验收入口 |
| --- | --- |
| `workspace` 的 `rows/WorkspaceDialogs`、`session-actions/{RenameSession,ArchiveSession}`、`WorkspacePicker`；`directory-picker-browse/DirectoryBrowser` | 原生/回退名称表单、删除/归档、目录采用失败；浏览 → 新建子窗 → 取消回父或创建后选用。原生 OS 选择器只做调用/取消回焦。 |
| `commands/PopupSelectView` 与 `permission-presets/{PermissionRow,PermissionSelect}` | 仅独立 RiskConfirmation；警示、勾选、确认保持；不动下拉卡。 |
| `plugin-manager/{PluginManagerPage,versions}`、`plugin-market/DiscoverSection` | 安装失败/确认、卸载、版本、市场源/确认走标准壳；安装 headless 向导精确 `.V7pFBG_installDialog:has(.V7pFBG_wizard)`，保留 `.V7pFBG_wizardScroll` 滚动与阶段头尾，极短视口改为向导壳可滚、保住返回/继续。 |
| `agent-preset/{AgentPresetSection,PresetGuideDialog}`、`agent-team/TeamDisableConfirmation`、`schedule/{TaskDetail,TaskManagerPage}` | 预设查看、团队关闭、任务删除/清理走标准或 warning；预设指南以 `.Fi3Lcq_guideDialog:has(.Fi3Lcq_guideLayout)` 收住几何，保留自带阅读布局。 |
| `settings-models/{ModelListEditor,ModelsSection,OnboardingModal}`、`settings-account/{SignInDialog,SignOutDialog,AccountQuotaNotice,OnboardingConfirmation}` | 模型拉取/移除、额度提示走标准；模型引导 `.TLFO4W_dialog:has(.TLFO4W_content)`、登录/退出 `.J8V0KW_dialog:has(.J8V0KW_content)`、引导确认 `.GAdqeW_confirmation` 核对自定义内容边界，滚动落到已知内容壳，不改登录输入、验证或业务动作。全窗引导另见 Step 7。 |
| `settings-general/HostReleasePrompt`、`shortcuts/Reference` 的重置确认、`reference/FileReference`、`chat/ChatView` 文件错误与 `message-feedback/FeedbackDialog` | 标准壳的长信息、动作可达、焦点回原处；反馈输入和内容不紧凑化。快捷键查看壳另见 Step 7。 |

#### Reason

宿主窗口影响不止插件的两个表单；按精确签名与滚动所有者切分，避免插件把第三方、目录列表或高风险提示改坏。

#### Risk

编译类不稳定、标准和 headless 部件名可共存、样式加载顺序可能改变。版本和结构必须双重验证。若当前 runtime 无法可靠提供宿主版本，保持未开启并停下来请求调整，不能取消版本检查。清理不得最终留标记或影响其它插件的主题状态。

#### Verification

`node --test --test-name-pattern='host window signatures|host window geometry|archive dialog:' scripts/test-host-signatures.mjs scripts/test-client.mjs`。检查标准、风险、目录父子和至少一个真实 headless 向导；其余逐行跑真实入口或记录未覆盖。加入可信未知宿主结构/版本和停用样例，断言规则不匹配。目录保留滚动、路径操作，连续两次 Escape 分别关子/父；失败重试使用本地桩。

### Step 7 — 设置、快捷键、账号外壳与宿主媒体

#### Target

`src/host-windows.css`；`scripts/test-client.mjs` 与 `scripts/test-host-signatures.mjs`。真实参照为 ASAR 的 `settings-general/SettingsRoot`、`shortcuts/Reference`、`settings-account/{OnboardingSurface,PlatformOverlay}` 和 web frontend `ImageLightbox`。

#### Current Behavior

设置独立于共享 Modal，一般 800 px，窄浏览器自有铺满布局，桌面模式依 frame inset 保持侧栏；快捷键是 headless 且有专用搜索/录制/列表；账号壳同步原生桥区域；宿主 media 自带 backdrop、stage 和关闭。没有一套几何适合这四者。

#### Change

- [ ] 增加 `host window shell:` 夹具用例，实际挂载目标壳，测宽窄、短窗和宿主 light/dark/标题栏标记。既有 trigger、导航及键盘操作必须保持；未知签名测无覆盖。
- [ ] 设置优先用 `[data-shortcut-modal="settings"].AnXs9G_panel`，限定已核对 overlay/mask 和子区域。只改外壳材质、`.AnXs9G_navCell` 密度、标题与关闭按钮光学定位；保留导航与 options 两个纵向滚动区和当前窄窗切换。Windows/macOS 自有标题栏路径单测 frame inset，保持遮罩、路由和 slot，不改宽屏与窄屏切换所有权。
- [ ] 快捷键用 `[data-shortcut-modal="shortcuts"].St8tea_dialog`，`.St8tea_searchField` 保留 36 px，仅校正外形和焦点；`.St8tea_list` 维持常规滚动。短屏移除竖移偏置并改高度上限，窄短时允许 `.St8tea_contents` 滚动，从而录制/重置与关闭仍能到达；确认嵌套窗走 Step 6，不复制快捷键服务。
- [ ] 引导用 `.kBGKfW_onboardingOverlay:has(.kBGKfW_onboardingStage)`，平台账号用 `.MKE-pW_overlay:has(.MKE-pW_header):has(.MKE-pW_viewport)`，仅对背景和头部控件的视觉处理，保留 `.MKE-pW_viewport` bounds、native drag region、inertness 与焦点生命周期。凡无法确认签名或桥坐标的部分，宁可保持原样并在结果记未覆盖，不能试改 bridge。
- [ ] 宿主媒体用 `._backdrop_19zw2_2:has(._stage_19zw2_9):has(._close_19zw2_37)`，对齐已知遮罩和关闭控件视觉；保持全视口舞台及图片尺寸/导航。缩放或批注等宿主未提供动作不新增，外围不挪到目录或其它 host Modal。

#### Reason

这些窗与聊天重命名同为窗口级，却有不同的滚动、路由、嵌入和操作系统责任；共用颜色，不混用布局或生命周期。

#### Risk

设置内容区域被 clip、快捷键短屏 list 变成零高、账号原生子窗口和 DOM 坐标脱节，均需要真机或最接近实机的证据；合成 DOM 无法证明桥接正常。

#### Verification

`node --test --test-name-pattern='host window shell|host window signatures|settings launcher: keeps compact geometry' scripts/test-client.mjs scripts/test-host-signatures.mjs`。实际入口检查设置导航/关闭/回焦、快捷键搜索/录制/重置、引导与平台退出、历史附件 Lightbox；未能进入的原生场景登记为待实机。

### Step 8 — 生成产物并完成跨窗口验收

#### Target

`scripts/build.mjs`、生成的 `lib/client.js`、上列定向用例与本文档。不手改生成产物。

#### Current Behavior

部分测试读生成包，`npm test` 会先 build；此前检查只跑了既有用例。现有 `package.json` 没有独立 lint/typecheck。

#### Change

- [ ] 凡 test 桩读取 bundle，红绿轮次用 `npm run build` 同步；最终再执行第 5 节命令与桌面矩阵。检查脚本生成其它文件的内容没有变化；只记录本次对 `lib/client.js` 的生成差异，保留其基线版本改动。
- [ ] 同时验证停用/卸载及未知宿主、遮罩无模糊/无 corner-shape 的回退、相邻非目标界面。按文件和步骤记录实测证据、跳过理由及剩余风险。任何签名缺失、覆盖不可验证或新增修改范围均不报 1:1 已完成。

#### Reason

确保发布包而非单份源码生效，并让无实机证据的场景与通过项明确分离。

#### Risk

全量脚本受本机宿主、网络或构建环境影响；不能靠一个 22 项样本把全量/实机标绿。现有脏文件不能误入实现差异。

#### Verification

第 5 节清单全部逐项记录；`git diff --check` 无新增空白错误，工作树相对开工基线无越界内容；最终按用户要求输出 Implementation Result。

## 4. Changed Files Tracking

以下仅记录实际发生的改动；不含其他任务与本地主工作区原有差异。

| File | Action | Change |
| ---- | ------ | ------ |
| `docs/plans/2026-12-10-codex-window-surfaces-implementation-plan.md` | Add | 记录审批、实际范围和已验证结果。 |
| `assets/tokens.css` | Modify | 追加明暗窗口字段、动作、描边令牌。 |
| `src/client.js` | Modify | 加入窗口标记、表单键盘/回焦、归档仲裁、权限回焦与宿主版本门控。 |
| `src/style.css` | Modify | 校对重命名、项目编辑、移除、归档与权限窗口。 |
| `src/skills.css` | Modify | 切分标准与短窗的详情滚动所有者；保留代码块独立横向滚动。 |
| `src/image-annotations.css` | Modify | 用主题令牌校准全屏批注外围，修复窄短窗口工具栏遮挡。 |
| `src/host-windows.css` | Add | 精确版本与结构限定的标准 Modal、目录、设置、快捷键、账号、引导和媒体外壳。 |
| `scripts/build.mjs` | Modify | 将宿主窗口 CSS 追加到 CSS_TEXT。 |
| `scripts/test-client.mjs` | Modify | 新增真实 ASAR/Chrome 窗口布局、选项、交互和生命周期用例。 |
| `scripts/test-theme.mjs` | Modify | 检查色彩、作用域和宿主标记清理/恢复。 |
| `scripts/test-host-signatures.mjs` | Modify | 验证安装包的版本发布链、类名签名与 bundle 内容。 |
| `scripts/test-sidebar-recents.mjs` | Modify | 验证改名快照同步到最近、置顶和搜索。 |
| `lib/client.js` | Modify | 随源文件构建生成，不手改。 |

**批准后允许的文件范围**（这是允许范围，不是已完成记录）：

| File | Action | Reason |
| ---- | ------ | ------ |
| `src/client.js` | Modify | 窗口标记、表单行为、模态仲裁与宿主适配生命周期。 |
| `src/style.css` | Modify | 插件表单与确认窗专用规则。 |
| `assets/tokens.css` | Modify | 增加窗口控件色值，不改既有全局变量。 |
| `src/skills.css` | Modify | 详情窗长短屏滚动。 |
| `src/image-annotations.css` | Modify | 全屏 viewer 外围视觉和工具条可达性。 |
| `src/host-windows.css` | Add | 版本和结构限定的 DSH 窗口样式。 |
| `scripts/build.mjs` | Modify | 将宿主适配 CSS 并入当前注入链。 |
| `scripts/test-client.mjs` | Modify | 新增红绿复现、真实宿主夹具与浏览器验收。 |
| `scripts/test-theme.mjs` | Modify | 主题/级联及相邻隔离断言。 |
| `scripts/test-host-signatures.mjs` | Modify | 验证标准/专用宿主签名和版本回退。 |
| `scripts/test-sidebar-recents.mjs` | Modify | 宿主快照改名/归档回流断言。 |
| `lib/client.js` | Modify | 仅由 build 生成，不覆盖或抹去已有用户版本改动。 |

其余文件只读或运行既有测试。禁止自行增加文件、改安装包或碰其它未提交的计划、版本、说明和 lockfile。

## 5. Verification Checklist

| 项目 | 已取得的证据 | 未验证或限制 |
| --- | --- | --- |
| 主流程 | ASAR/Chromium 覆盖鼠标右键、Shift+F10、ContextMenu，初焦与原名全选；合成 IME 事件与重复 Enter 不提交；忙时重入拦截、错误保留输入、重试、成功后回焦。项目短窗验证只读来源完整提示；移除双入口、失败重试、取消恢复草稿。 | 真微软拼音候选、原生桌面键盘与像素不以夹具代替。 |
| 关联流程 | 会话与项目改名走原有调用，浏览器验证宿主快照回流与回焦；最近、置顶和搜索跟随会话快照。覆盖迟到归档、外部结算、Undo、权限原生 `showModal()` 与 ESC 归属；目录、设置、快捷键、账号、技能和媒体的验证见各 Step。 | 未逐项从真实业务走完详情卡/通知的改名链；既有通知回归不等同于从改名到实际系统通知。RPC 与账号平台桥走桩，不执行真实高风险动作。 |
| 边界与截图 | 900×640 和 278×135 CSS px；浅深主题、中英文、长名/路径/代码/错误，Tab/Shift+Tab、入口失效、长内容滚动。重命名面板裁图两主题均 420×184；computed/布局校验字段 380×36、相对 y=84，按钮 62×32、间距 12。浅色截图实采字段为白、保存为黑，与附图相同；焦点线及玻璃底的合成像素不同。删除可选玻璃规则与 `corner-shape` 声明后，浏览器夹具检查 20 px 普通圆角和不透明底。 | 不把 CSSOM 模拟称为实测旧版引擎。无同态深色原图；不承诺跨引擎、字体及底图逐像素一致。 |
| 作用域隔离 | 宿主未知/缺失版本、结构不符、停用与 marker 恢复有测试；Cordis 作用域不依赖缺失的 `modules` 属性。跨窗口定向和全量覆盖既有 composer、搜索、菜单、下拉、悬浮卡、通知、侧栏、批注子层。 | Windows DPI 100%/125%/150%、应用缩放、桌面 WebView、OS 目录、实际账号进程和 macOS 实机未验；只模拟标题栏属性、核对桥接边界。 |
| Test | 窗口分支 `npm test` 520 通过、0 失败、0 跳过；本节定向命令 25 通过、0 失败、0 跳过。各轮红绿见执行日志。 | 三项补正后窗口分支 525 通过；隔离候选与本地 main 各 551 通过，均无失败或跳过。 |
| Build | `npm run build` 退出 0，CSS_TEXT 完整包含限定样式，确认 bundle 注入与标记；分支仅 `lib/client.js` 有生成变化。 | 候选按已提交清单 0.5.6、主工作区按原有未提交清单 0.5.7 分别重建，未发布。 |
| Lint / Typecheck | 六处 JS/MJS `node --check` 及 `git diff --check` 通过。 | 仓库未配置独立 lint/typecheck；语法与空白检查不等价。 |

**宿主消费者验收边界（Step 6/7）：** 锁定 DSH `0.2.2-rc.5`。浏览器挂载的是安装包真实组件，不是同名手写 DOM；尚未进入的业务入口不能用共享组件通过替代。

| 消费者 | 当前证据与待验证 |
| --- | --- |
| Workspace / 目录 | 实测共享标准窗、宿主名称表单和 DirectoryBrowser 父子层；未在桌面实际创建目录或调用系统目录选择器。 |
| 命令 / 权限预设 | RiskConfirmation 实测几何、勾选与键盘；插件权限 `auto` / `danger-full-access` 用真实模态和桩；宿主各业务入口未分别触发。 |
| 插件管理 / 市场 | 实测安装向导失败、返回/重试与短窗；卸载、版本切换和市场源仅公共壳/签名证据，未在线操作。 |
| 预设 / 团队 / 定时任务 | 预设指南核对专用类名与边界；团队关闭、任务删除和清理仅公共确认窗证据，未接真实服务。 |
| 模型 / 账号 | 模型引导核对签名；登录、登出和跳过引导确认是真组件加桩。模型拉取/移除、账号额度真实触发、原生登陆回调、嵌入支付 WebView 未验。 |
| 版本提示 / 快捷键 / 引用 / 反馈 | 实测快捷键搜索、录制、重置及嵌套 Escape；版本提示、文件引用/错误、消息反馈分别仅共享壳证据，未跑业务提交。 |
| 媒体 / 技能 | 宿主 Lightbox 与插件批注/技能实测不同布局、媒体尺寸与关闭；未从实机历史附件及原生下载入口端到端验收。 |

在仓库根目录执行。审批前不执行构建。若已安装 Playwright 不在自动发现路径，使用既有 `DSC_PLAYWRIGHT_PATH` 或 `CODEX_PLAYWRIGHT_MODULE` 指向可加载模块。

```bash
export DSH_ASAR='D:/Program Files/DeepSeekHarness/resources/app.asar'
export DSH_BROWSER_EXECUTABLE='C:/Program Files/Google/Chrome/Application/chrome.exe'
node --test --test-name-pattern='thread rename|archive dialog:|project removal|project and thread hover cards|permission trigger|settings launcher: keeps compact geometry|owned overlays keep|composer context preserves an open native dialog|detail dialog wraps|顶部缩放|Esc 先退出|recent follows rename' scripts/test-client.mjs scripts/test-theme.mjs scripts/test-sidebar-recents.mjs scripts/test-skills.mjs scripts/test-image-annotations.mjs
```

最终集成门槛（失败即停止记录，不跳过）：

```bash
set -e
for file in src/client.js scripts/build.mjs scripts/test-client.mjs scripts/test-theme.mjs scripts/test-host-signatures.mjs scripts/test-sidebar-recents.mjs; do
  node --check "$file"
done
npm run build
npm test
git diff --check
git status --short
```

## Plan Adjustment

### 主分支集成（已获批）

- **原计划：** 从本地 `main` 建立隔离工作树，完成验证后合回 `main`，保留主工作区原有修改。
- **新发现：** `main` 提交版本为 0.5.6，主工作区 `lib/client.js` 已有未提交的 0.5.7 版本常量。只读 `git read-tree -n -m -u` 预检拒绝更新未清洁的 `lib/client.js`，而 Step 8 必须生成同一文件。
- **调整原因及范围：** 用户已允许合并时仅备份并临时隔离 `lib/client.js` 的本地版本差异；独立工作树按 main 已提交版本构建和提交。集成后按主工作区 0.5.7 清单重新生成包，核验 `lib/client.js` 仍只有原来的未提交版本差异。其他已存在的发行文件、未跟踪计划和工作树不纳入实现提交。待合并的同路径计划文档先校验并安全备份，避免覆盖主工作区原稿。
- **验证责任：** 备份并核对主工作区状态、版本与摘要；合并前验证候选，合并后复核提交和所有原有差异。不得推送或发布。

### 以当前 main 为准重建集成产物（已获批）

- **实测变化：** Step 4 后主分支为 7510308，含通知预览和摘要修正；排除 CRLF 差异后，只读三方合并显示已改源码与测试可合并，生成包 lib/client.js 冲突。
- **用户确认：** “当前分支存在其他任务代码合入，以当前分支为准。确认并继续”。Step 5–8 按原计划执行；集成时以当前本地 main 的提交为准，在隔离候选合并源码并重建 bundle，保留其他任务和未提交的 0.5.7 差异。
- **验证：** 对隔离候选重跑全量回归；集成前再核对 main 提交、工作区差异与同路径计划原稿，不推送、不发布。

### 合并前边界复核（已获批）

- **原计划：** Step 5 以 360px 切换技能正文与整窗滚动；Step 7 保留宿主设置网格与断点，只调整外观、导航密度及标题/关闭按钮；Step 4 以原生 top layer 与可见 ARIA 模态判断归档阻挡面。
- **实测新发现：** DSH 0.2.2-rc.5 组件在 Chromium 夹具复现。① 278×361 的技能长标题、长 Markdown 样本，现预览 `clientHeight=24px` 全为内边距（可读正文 0px）；开工版为 72px（正文 48px）；360px 切换整窗滚动后恢复可读。这是本次回归。② 278×135 带 Windows 标题栏标记的设置，开启和关闭插件时 `.AnXs9G_options` 宽均 48px，左右 padding 各 24px，实际内容宽为 0，`scrollWidth=81px`；选项区高由 24px 变为 33px，但原裁切未消除。原用例在该分支仅检查导航与关闭。③ 真实 `OnboardingSurface` 是 `role="presentation"`，仅将 `#root` 设为 inert。通过本地桩延迟归档拒绝，先让引导按钮获得焦点再释放，现版与开工版的归档实现均将焦点移到 body portal 的「停止并归档」，此时只记录一次普通归档调用，没有 `stopActivity:true`。尚未证明原生桌面实际存在这一并发入口。
- **调整原因与建议范围：** 第 ① 项补回阈值附近的正文可达性；第 ② 项允许已知宿主的极窄**桌面**设置分支调整导航列及选项区的横向空间，保留桌面网格、分区滚动、断点、标题栏避让与路由；第 ③ 项只把已核对且可见的引导外壳纳入插件自己的归档阻挡查询，不改宿主组件、模态栈、桥接、引导流程或 inert 管理。
- **用户确认：** “批准”，执行上述三项最小补正；仍按已批准的本地集成与保留改动流程。
- **允许修改文件：** `src/skills.css`、`src/host-windows.css`、`src/client.js`、`scripts/test-client.mjs`、生成的 `lib/client.js` 和本文，均在已列文件范围内。未修改产品代码，未提交窗口分支，也未更新 `main`。
- **验证责任：** 先写红灯，再复测技能 360/361px 等中间视口、极窄 Windows 设置正文实际可滚及可操作、引导期间归档延后与退出/重置后的正确结算，并保留普通弹层不阻塞、Web 断点/未知版本和原生权限 Escape 回归。重建后重跑定向及全量；通过才在隔离候选重建并合入本地 `main`。把实时原生验证与夹具证据分开记录。

执行中发现原计划不准确、影响扩大或需要额外文件时，**先停止 Coding**，在本节写明原计划、实测新发现、调整原因、新增修改范围及验证责任，等到用户明确批准后再继续；不得先改再补计划。

## Execution Log

### Step 1 Completed

- **Modified / Changes:** 建立 `codex/window-surfaces` 隔离工作树，基于当时本地 `main`（`bbacd66`）。记录已有 0.5.7 清单与生成包差异。
- **Reason:** 保留用户版本改动，区分基线与此次回归。
- **Verification:** `npm ci --no-audit --no-fund` 与可重复构建通过；窗口基线 22 项通过；`npm test` 479 通过、0 失败、19 个平滑动画用例因路径缺失跳过，补设 `DSC_PLAYWRIGHT_PATH` 后这 19 项另行全通过。安装包只读，浏览器不是原生 WebView。

### Step 2 Completed

- **Modified / Changes:** `src/client.js`、`src/style.css`、`assets/tokens.css`、`scripts/test-client.mjs`、`scripts/test-theme.mjs`、`lib/client.js`。对齐重命名 420×184 px、36 px 输入框及次要/主要动作；项目保留 520 px 上限、48 px 只读来源和 32 px 动作，另有移除窗口。
- **Reason:** 按参考校准重命名，但不让项目、确认、编辑器或菜单误用同一布局。
- **Verification:** 真实 ASAR/Chrome 定向 12 项通过，无失败或跳过；测量含焦点、明暗及窄短窗口。原生像素一致性未验证。

### Step 3 Completed

- **Modified / Changes:** `src/client.js`、`scripts/test-client.mjs`、`scripts/test-sidebar-recents.mjs`、`lib/client.js`。局部 IME 和单次提交门闩，失败保留草稿，模态内 Tab，关闭后返回有效入口。沿宿主 API 回写，列表与搜索跟随快照。
- **Reason:** 避免一次输入触发多次写入，关闭时不抢上层模态的焦点。
- **Verification:** `window form behavior|thread rename|project removal|recent follows rename|project and thread hover cards|reopening removal` 15 项通过，无失败或跳过；扩展快照断言另通过。使用合成 IME 事件，不等价于实机微软拼音。

### Step 4 Completed

- **Modified / Changes:** `src/client.js`、`src/style.css`、`scripts/test-client.mjs`、`lib/client.js`。权限保持原生 top layer；归档遇到阻挡窗撤回其 layer，阻挡解除后只恢复同代未结算请求。处理重复 Enter、外部结算、失败/Undo、权限门闩解除后回焦。
- **Reason:** 用真实模态所有权而非 z-index 修复 Esc 和焦点竞争。
- **Verification:** `archive dialog:|permission trigger|composer context preserves an open native dialog|owned overlays keep` 15 项通过，无失败或跳过；无实际高风险执行，RPC 走测试桩。

### Step 5 Completed

- **Modified / Changes:** `src/skills.css`、`src/image-annotations.css`、`scripts/test-client.mjs`、`lib/client.js`。技能常规窗正文滚动，短窗改壳滚动；批注保留全屏舞台和 Windows 36 px 避让，缩放菜单及底部工具条可达。
- **Reason:** 消除短窗的嵌套滚动和按钮遮挡，不改技能或批注逻辑。
- **Verification:** `window detail geometry|window media geometry` 红灯确认双滚动与缩放掩盖，构建后 2/2 通过；技能、图片批注和批注集成既有 74/74 通过。核对纵/横向溢出、缩放平移、连续 Escape、切图、归一化坐标与拖拽边界。

### Step 6 Completed

- **Modified / Changes:** `src/host-windows.css`、`src/client.js`、`scripts/build.mjs`、三组宿主/主题测试、`lib/client.js`。只为安装包可核对的 0.2.2-rc.5 和对应 DOM 启用，限制标准、风险、目录父子与已核对的定制壳；正常宽度及宿主原有堆栈不变。
- **Reason:** 收住安全 frame inset 内尺寸且保留各自滚动所有者，未知版本/结构恢复宿主本色。
- **Verification:** `host window signatures|host window geometry|archive dialog:` 18 项通过，无失败或跳过；`scripts/test-theme.mjs` 的版本标记恢复用例另通过。真实安装包加载共享标准/RiskConfirmation、聊天/项目名称窗、目录父子和安装失败向导，通过 900×640、278×135、创建失败重试/定位、连续 Escape 与延迟归档验证。预设指南/模型引导/登录退出等核对 ASAR 签名；未逐一验证的真实消费者业务入口见验收限制。

### Step 7 Completed

- **Modified / Changes:** `src/host-windows.css`、`scripts/test-client.mjs`、`scripts/test-host-signatures.mjs`、`lib/client.js`。保留设置的独立滚动区和宿主断点；快捷键搜索保持 36 px，短屏由内容区滚动。账号平台、引导及图片预览只覆写外围视觉，不接管宿主桥接、拖动区域、舞台或焦点行为。
- **Reason:** 设置、快捷键与全屏区域各有布局和交互边界，不能复用紧凑确认窗的几何。
- **Verification:** `host window shell|host window signatures|settings launcher: keeps compact geometry` 9 项通过，无失败或跳过。真实组件在 900×640 和 278×135 检查导航、快捷键录制与重置、引导和登录/退出确认、图片预览；平台桥接以桩校验请求矩形、退出和背景 inert，Windows/macOS frame 标记只在 Chromium 模拟。未调用真实外部登录或嵌入 WebView。

### Step 8 Completed

- **Changed:** `src/client.js`、`src/image-annotations.css`、`scripts/test-client.mjs`、`scripts/test-theme.mjs`、`lib/client.js` 和本文。验证用 Cordis 插件作用域取代主题根作用域；缺失可选 modules 服务时用 `ctx.get('modules')` 安全回退。还原批注主按钮原有颜色字面量，未改变其色值。用 CSSOM 模拟去掉可选模糊和轮廓规则。
- **Summary:** 首次全量 519 通过、1 失败，定位为批注既有颜色字面量断言；Cordis 缺服务失败另有红灯用例。两处修复定向通过后，以仓库 LF 规范重新生成，未改动其他产物。
- **Verification:** 六处 `node --check`、`npm run build`（0.5.6）、`git diff --check` 通过；窗口分支 `npm test` 520 通过、0 失败、0 跳过；第 5 节定向回归 25 通过、0 失败、0 跳过。浅深两份 Chromium 裁图均 420×184，几何与实机像素限制分列于第 5 节。原生桌面、DPI/缩放、IME 与各业务入口未验项仍保留。

### 三项补正 Completed

- **Changed:** `src/skills.css`、`src/host-windows.css`、`src/client.js`、`scripts/test-client.mjs`、生成的 `lib/client.js` 与本文；未增加文件。
- **Summary:** 360px 以下由技能详情外壳滚动；常规正文至少两行，长标题挤占时由外壳兜底。极窄桌面设置调整两列分配和详情留白，保留 Web 布局、独立滚动及 frame inset。只在已核对版本和结构上识别宿主引导；不接管其 inert、键盘或桥接。
- **Verification:** 技能用例从 278×361 正文 0px 转绿，360/361/400/480px 和媒体共 3 通过；设置从 278×135 正文 0px 转绿，长文本、完整按钮点击、独立滚动、未知版本及相关门控共 7 通过；引导三个时序均先在归档误挂载处失败，修复后恢复/重置/外部结算和原生权限、目录等共 18 通过。窗口分支重新构建（0.5.6）后全量 525 通过、0 失败、0 跳过，六处语法检查及 `git diff --check` 通过。原生桌面限制不变。

### 隔离集成候选 Completed

- **Changed:** 基于本地 `main@291885d` 合并窗口提交 `acebe95`。处理 `src/client.js` 和 `scripts/test-client.mjs` 的重叠，重新构建 `lib/client.js`（0.5.6），不手改生成包。仍限实际改动表的 13 个文件。
- **Summary:** 保留主分支侧栏菜单、当次触发记录、连接重置、改名 binding 前后的授权检查和项目写入授权；窗口关闭后才按真实触发器、同一行和侧栏开关的次序回焦。不按会话 ID 去另一处找同名行。
- **Verification:** 首轮组合版 550 项通过；补测发现行尾按钮隐藏后，关闭重命名时主分支回同一行，候选错误回到侧栏开关。加用例并修复后定向 8 项通过，候选只读复审无阻断。一次全量有一项既有通知测试的绝对横坐标断言差约 2.97 px；同一夹具基线、候选各复测 4 次通过，两边均观察到侧栏锚点在过渡，标题在面板内相对横坐标保持 14 px。未修改通知实现或放宽断言。原样重跑全量 **551 通过、0 失败、0 跳过**，六处语法与暂存差异空白检查通过。

### 本地集成 Completed

- **Changed:** 本地 `main` 从 `291885d` 快进到已验收的 `29216f0`；用主工作区的 0.5.7 清单重新构建。没有暂存版本文件或其他任务计划。
- **Summary:** 在 `.git/dsc-window-preservation.j9s5b6eh/` 保存已核验的原始同名计划与版本工作区备份。合并前只隔离该同名未跟踪计划与客户端包的版本差异；预检发现的三份无冲突计划记录原摘要并留在原位。
- **Verification:** 实际 `main` 的 0.5.7 工作区全量 551 通过、0 失败、0 跳过。对比备份，`CHANGELOG.md`、`README.md`、`package-lock.json` 和 `package.json` 字节完全一致，快进并重建后首次校验，三份其他未跟踪计划的摘要均未变；最终复核时其中一份项目悬浮卡计划已有后续本地编辑，保留更新后的未跟踪文件。原同名计划 SHA-256 与备份吻合；`lib/client.js` 相对合并提交仅保留原有 0.5.6 → 0.5.7 常量变化。仍只涉及列出的 13 个文件。没有推送或发布；原生桌面验收限制见第 5 节。
