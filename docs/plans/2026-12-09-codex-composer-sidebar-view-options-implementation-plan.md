# Implementation Plan

**Feature:** Codex 新建聊天灰条与更多设置、会话侧栏、视图选项菜单

**Status:** 已在隔离工作树完成实施和目标回归；扩展回归中的基线问题与真机覆盖限度见 Step 6。

**Baseline:** `codex/codex-design-five-fixes` @ `2893f1d`，插件 `0.5.4`，DSH Desktop `0.2.2-rc.5`。所有路径相对于内层 Git 仓库。

> **For agentic workers:** 获批后使用 Superpowers 的 `executing-plans`，产品改动遵循 `test-driven-development`；逐步执行、验证并记录。

**Architecture:** 插件维护菜单的开合与界面呈现；宿主仍拥有 workspace/draft、AgentPreset、Forge、布局及视图偏好。新聊天优先在已存在的会话树中呈现同一个 Forge 控件；无法验证时停在接入门槛。侧栏通过宿主布局动作设置默认宽度，视图菜单继续使用宿主偏好 store。

**Tech Stack:** JavaScript / React `h()` / Cordis slots、CSS、SVG manifest、Node.js ≥20 / `node --test`，生成物 `lib/client.js`。

## 1. Goal

| 目标 | 成功标准 |
| --- | --- |
| 图 1、2、5：还原新建聊天输入卡上方灰条并拆分两个入口 | 同尺度下灰面可见高度约 40px、相对卡片左右各内缩约 12px，亮色贴图 1、接缝连续。项目、预设在前，「更多」在灰条可见控件及 Tab 顺序的末尾。项目入口和禁用输入区都能唤起项目选择；「更多」只打开图 5 的设置面板。可用 Git 项目中的工作树与分支来自当前会话的真实 Forge 控件。 |
| 图 3、4：加宽常驻会话侧栏，统一三个外壳表面 | 在与截图相同的窗口、缩放和显示比例下，正文左边缘从约 x=340 调至约 x=404。52px 独立 rail 不变，会话列以 352px 为校准起点。常驻侧栏、rail、窗口顶部导航/标题栏的基底同色，亮色匹配淡灰紫；浮卡和正文保持独立表面。 |
| 图 6–8：还原视图选项与两个子菜单 | 入口图标、主/子菜单内外间距、行高、悬停、展开态、勾选及左右字形与图 7–8 对齐；文字不折行。主菜单在触发器下方，子菜单沿对应母项侧边展开；窄窗不出屏，浮卡中也可操作。分组、排序、拖动和偏好重启恢复不变。 |

**不包含：** 修改宿主、`app.asar` 或 Forge 服务；新增 Git RPC、依赖、存储键、第二套工作树/项目选中/布局状态；实现 rc.5 尚未提供的关态切分支动作；重写编辑器、附件、模型、权限、提交、Todo/Goal/Queue、导航/固定、右栏、项目树算法或公共控件。既有草稿不覆盖。本次不提交、不发布、不改日常 profile。

**审批边界：** 依次执行；某步需要新增文件、扩大职责或改变已批准方法时，先暂停并请用户确认，确认后记入 **Plan Adjustment**。不得把功能降级为只改外观后算通过。执行结束后按实际差异填写 **Changed Files Tracking**，每步完成后填 **Execution Log**。

## 2. Current Understanding

- **视觉依据：** 图 1–8 用于验收；[组件索引](https://codex-design.beacon.host/?utm_source=chatgpt.com#cards)、[设计规范](https://codex-design.beacon.host/design.md)、[参考 CSS](https://codex-design.beacon.host/codex-design.css)、[原生示例](https://codex-design.beacon.host/real/)、[审计截图](https://codex-design.beacon.host/audit/)用于确定 40px 项目条、28px 控件、96px 静止输入卡及菜单密度。图库的 275px 是通用侧栏，不是图 4 对这个已有 rail 的实现所要求的列宽；不能把裁图外框当作菜单盒尺寸。图 1 与图 2 的灰面实际露出约 38px 与 32px，当前声明已经是 40px，应量叠合后的外观而非简单加高。
- **新聊天：** 宿主 `ConversationContent` 在 hero 行按 DOM 顺序渲染 `WorkspaceChip → conversation.hero.workspace → conversation.hero.agentPreset → conversation.hero.options`（有 `sessionId` 才有后者）。`src/client.js:1518–1521` 注册 `makeHeroWorkspace`；`src/chrome.js:1226–1304` 的 `composerContextEntries` 读取 `ctx.workspaces.list` 与宿主 `selectedId`，派生「此计算机」及当前非根项目。当前 `menuOpen` 同时跟随宿主 `open` 和 `…`；More 只在本地小组最后，打开 280px 项目列表。禁用输入区 `onRequestWorkspace → pickerOpen`；项目选择 `onPick → pendingWorkspaceId → selectWorkspace → workspaceNavigation.openWorkspace`，失败回退与符合条件的草稿文本、附件迁移由宿主处理。灰条和卡片是同一 `composerStack` 下的兄弟；`src/style.css:91–128` 的宽度公式、垂直 gap/负 margin 与共享 dock 灰面决定接缝和可见高度。
- **Forge：** rc.5 从 `dsh-experimental-client-ui-forge/lib/client.js` 注册 `forge-panel.worktree` 到严格 session-scoped 的 `conversation.hero.options`；根级按名字查到 slot 并不意味着可从根重渲染。原 `WorktreeToggle` 从 `usePanel` 读真实 checkout，编辑期 Git 就绪才存在；通过现有 `request/cancel` 管理工作树，`BaseMenu` 通过 `branches()/request(id)` 管理基准分支。关态当前分支只开 tooltip；开启且可用时才有原生分支菜单。detached、held、pending、blocker、首轮开始或无 session 时遵循宿主状态，不硬编码 `main`。已查证 `[data-forge-worktree]` 和当前分支锚点；不能假定 `[data-forge-base-branch]` 覆盖所有带下拉的状态，也不能用较新 alpha 版本证明 rc.5 支持分支操作。
- **侧栏：** `src/chrome.js:3–37,375–395,525–555` 从宿主 `root` 注册取得同一布局 store。当前只将初始 280px 和桌面重开 0→280px 替换成 288px；运行时手拖由宿主夹在 264–420px。桌面收起后宿主重开本来就回 280px，窄窗则走抽屉，不新增记忆宽度。插件 portal 消费原生列位置和 Windows `--dsh-windows-sidebar-width`。`--cx-sidebar-w` 无消费者。亮色 rail 与标题栏分别由 `--cx-window`、`--dsw-specific-sidebar-fill` 得到 `#f3f3f3`，docked sidebar 由 `--cx-sidebar` 得到 `#fbfbfb`。`assets/chrome.css` 提供基础样式，`src/client.js:1405–1420,1440–1474` 注入宿主主题变量，`src/style.css:185–205,715` 区分常驻/浮卡。正文、设置页面和右栏是否共用宿主色值要实测，不把它们加进需求。
- **视图菜单：** `WorkspaceTree.projectHeading`（`src/client.js:930–936`）在添加工作区按钮旁提供入口，`makeSidebarChrome`（`src/chrome.js:331–374,401–416,425–485,490–521`）持有 `root/organize/order` 局部状态。菜单 action → 宿主 `sidebar.workspaces` store → 订阅快照 → `WorkspaceTree` 按 `groupBy/orderBy` 渲染；宿主 `dsh.workspace.view.v5` 持久化，`activeOrders` 用于进入手动排序，拖动仍执行 `insertSessionBefore` 与 `setSessionOrder`。根/子现在 240/260px，`Popover` 放在 `body`；`.dsc-view-option > span` 同时选中文字和两端的图标包装，子项借用默认 32px+ 的 `Option`。浮卡外部点击和离开定时器需认识这两个 portal。
- **文件边界：** Step 1 无产品文件写入；Step 2–3 限定 `src/chrome.js`、`src/client.js`、`src/style.css`、`scripts/test-client.mjs`、`scripts/test-theme.mjs`；Step 4 继续用这些文件；Step 5 可另改 `assets/icons.json`、`scripts/test-icon-assets.mjs`、`scripts/test-sidebar-recents.mjs`。每步需要运行 bundle 测试时可通过 `scripts/build.mjs` 重建 `lib/client.js`，不手改生成物。不改 `scripts/build.mjs` 本身、`package.json`、共享 tokens/base CSS、`src/header.*`、`src/navigation.*`、`src/sidebar-pins.js`，只做关联检查。保持现有换行、命名和 CSS/React 风格。

## 3. Implementation Steps

### Step 1 — 验证 rc.5 中同一份 Forge 控件的呈现路径

#### Target

只读 `src/client.js` 的 hero 注册与 `Popover`、`src/chrome.js` 的 `makeHeroWorkspace`、已安装 ASAR 中的 `ConversationContent`、`StrictSessionEntry`、`WorktreeToggle/BaseMenu`。仅在经过授权的测试 Desktop 窗口做临时 DevTools 测量/样式验证，不更改仓库产品文件、生产 profile 或 ASAR。

#### Current Behavior

工作树控件是与项目组件同一行的 session slot 内容。其原生 tooltip/分支菜单另行 portal；已确认有原生控件，但尚未验证能把它在原位呈现为图 5 面板且不抢走内层点击与 Escape。宿主 hero 的滚动容器可能裁掉普通 absolute 浮层。

#### Change

- [ ] 记录输入区在无 session、新建非 Git、可编辑 Git、打开/关闭工作树、已发送首轮时的 DOM 和 bounding rect。用下列诊断核对同一个 hero 行的父子关系；切到另一个临时 Git 项目重复，不采集本机目录名或真实分支名到日志。

```js
const row = document.querySelector(
  '[data-content-phase="hero"] [data-dsc-hero-workspace-row]'
);
const outlet = row?.querySelector('[data-slot="conversation.hero.options"]');
const forge = outlet?.querySelector('[data-forge-worktree]');
({
  presetCount: row?.querySelectorAll('[data-slot="conversation.hero.agentPreset"]').length,
  forgeCount: outlet?.querySelectorAll('[data-forge-worktree]').length,
  extraOptionCount: Array.from(outlet?.children ?? [])
    .filter(node => !node.matches('[data-forge-worktree]') &&
      !node.querySelector('[data-forge-worktree]')).length,
  checkoutControl: Boolean(forge?.querySelector('[data-forge-current-branch]')),
  baseMenuTrigger: Boolean(forge?.querySelector('button[aria-haspopup="menu"]')),
  rowVisible: Boolean(row?.getClientRects().length)
})
```

- [ ] 验证原位方案：仅将匹配到的 Forge 根或其独占座位作为呈现对象（混有其他控制项时不能把整个 outlet 当作 Forge）。用临时 scoped `position: fixed` 和锚点 rect 将原节点显示在灰条下方，关态不占灰条且不可聚焦；标题/触发器只可挂载插件自己的节点。测同一会话中开关面板前后 `forgeBefore === outlet.querySelector('[data-forge-worktree]')`；验证插件拥有的 More 能在现有灰条 DOM 中落到预设/其余行内控件之后，不能仅凭 flex `order` 判通过。定位以现有受支持 slot/可确认的 DOM 边界为准，不把 `createPortal` 用于宿主组件或移动宿主节点。
- [ ] 查验现有 Forge 的分支菜单和 tooltip 实际如何定位、关联 trigger、接收 `pointerdown` 和 `Escape`。分支菜单开着时，点击原生项只调用原生动作，第一次 Escape 先由内层处理，外层不先销毁它。记录可以唯一识别的原生 portal 与所属锚点（例如仅在实测为真时用已核实的 `aria-controls`）；禁止按全局 `[role=menu]` 猜关联。
- [ ] 在 **Execution Log** 记录通过的具体锚点、事件优先级、滚动/层级及卸载行为，再进入 Step 2。若不能在原范围内保持实例、控件顺序和原生交互，或拿不到可验证的测试环境，写 **Plan Adjustment** 并等待确认。关态分支切换若需要宿主新能力，明确列为宿主能力差异，不用箭头或测试 mock 伪装为已支持。

#### Reason

先验证唯一未确定的集成路径，避免写完项目条后才发现真实状态不能安全呈现在 More 中。

#### Risk

窄窗或嵌入窗口的祖先 containing block、原生 portal 层级、Forge 尚未就绪、第三方选项、重新绑定的 session；任何一项都不能用复制 Forge 或访问私有服务兜底。

#### Verification

真机用可丢弃的测试 Git 项目验证：仅一份 Forge、展开/收起不重挂载、开关和可用分支菜单有真实回馈、无 Git 与首轮后不留下旧控件。记录宿主版本、主题、窗口条件与通过/阻塞结果。此步只有测量与验证；失败不进入编码。

### Step 2 — 分离项目选择与「更多设置」

#### Target

`src/chrome.js:1226–1304`：`makeHeroWorkspace`、`composerContextEntries` 的消费端；`src/client.js:149–276,1518–1521`：复用 `Option/Popover` 和既有注册，不添加 root 级 Forge outlet；`scripts/test-client.mjs`：hero 行接线回归。

#### Current Behavior

宿主 `open` 和 More 都驱动同一个项目列表。当前项目按钮点击选已显示项而不能唤起完整列表；只有无 entries 时才有单独 fallback。More 排在 `dsc-composer-context` 末尾，不一定是宿主整行末尾。

#### Change

- [ ] 先补回归：抽取 bundle 中的 `makeHeroWorkspace`，验证独立锚点与入口标签；保留现有 `composerContextEntries` 数据用例。

```js
test('hero workspace separates project picker and more settings', async () => {
  const bundle = await readFile(new URL('../lib/client.js', import.meta.url), 'utf8');
  const hero = bundle.match(/function makeHeroWorkspace\(ctx\) \{[\s\S]*?\n\}/)?.[0];
  assert.ok(hero, 'hero workspace factory is shipped');
  assert.match(hero, /anchor:\s*projectAnchor,\s*label:\s*'选择项目'/);
  assert.match(hero, /ref:\s*moreAnchor[\s\S]*?'aria-label':\s*'更多设置'/);
  assert.doesNotMatch(hero, /'aria-label':\s*'更多项目'/);
});
```

- [ ] 在 Desktop 验证项目 chip、无当前项目时的「选择项目」和宿主 `open` 只打开项目选择；选择只触发一次 `onPick(workspaceId)`、取消走 `onClose`，More 不触发选项目。真实 Tab 顺序、Portal 和宿主动作不能用上面的 bundle 断言证明。
- [ ] `makeHeroWorkspace` 中仅保留当前项目 chip，渲染 `title || path || '未命名项目'`，没有当前项目时用同一可聚焦 picker 锚点渲染「选择项目」。项目列表继续用 `280px`、`top-start`、现有 `Option` 与宿主 callbacks。以一个局部 pane 表示互斥关系；以下片段用于替换 `menuOpen` 的接线，不改变选中数据来源：

```js
const projectAnchor = useRef(null);
const moreAnchor = useRef(null);
const [pane, setPane] = useState(() => open ? 'project' : null);

useEffect(() => {
  setPane(current => open ? 'project' : current === 'project' ? null : current);
}, [open]);

const closeProject = () => {
  setPane(current => current === 'project' ? null : current);
  onClose?.();
};
const choose = workspaceId => {
  setPane(null);
  onPick?.(workspaceId);
};
const toggleMore = () => {
  if (open) onClose?.();
  setPane(current => current === 'more' ? null : 'more');
};
```

- [ ] More 保留 `siteMore`，`aria-label="更多设置"`、`aria-haspopup="dialog"`，`aria-expanded` 只由 `pane === 'more'` 控制；设置面板语义用非模态 `dialog`（标题即名称），交互仍是真实 checkbox 与按钮，不自制 `menuitemradio` 代替。按 Step 1 记录的接入方式把插件自己的 More 按钮做成终端控件，不能让 visually last 与 Tab last 不一致；只在灰条存在且锚点有效时打开。设置不可用时用同一标题及「当前会话暂无可用的工作树设置」，不猜测原因，不渲染替身控件。切项目、离开 hero、卸载时关闭自己的面板并撤销自己的标记/监听；关闭后返回实际触发器，焦点不得进入隐藏 Forge。
- [ ] 用 Step 1 已证实的原生 portal 关联做点内判定。复用 `isInsideMenuTarget` 与 `Popover` 已有机制，必要时只给这个调用显式配置；点击分支项或操作开关不按点外关闭，原生子层先处理键盘。若当前共享接口不足且需要改变其他调用方或生产文件，暂停修改计划。

#### Reason

将域动作与布局展示分开，项目入口保留可达，More 不再劫持宿主项目选择；当前会话是真实设置的唯一状态来源。

#### Risk

原生 chip 被隐藏使禁用输入区没有可定位锚点、宿主 `open` 变化覆盖 More、项目快速切换留下旧面板、宿主已处理 Escape 却被外层抢焦点。尤其不能因为一条字符串测试通过就认定工作树可用。

#### Verification

先用 `node --test --test-name-pattern='composer context|hero workspace|more settings' scripts/test-client.mjs` 确认新增用例能区分旧实现；测试读生成物，修改后先 `npm run build` 再重跑。Desktop 分别用项目 chip、禁用输入区和 `…` 进入，验证打开对象、互斥、回焦、点击一次选中及失败回退；在相同会话记录 More 打开/关闭前后 Forge 实例与选中无额外变化。

### Step 3 — 校准灰条与图 5 面板样式

#### Target

`src/style.css:91–128` 的 hero 专用规则及紧邻的 More 样式；`src/chrome.js` 的 More 呈现定位（仅 Step 1 已认可的路径）；`scripts/test-theme.mjs:193–215` 的 hero bundle 样式断言。

#### Current Behavior

已有 40px 盒高，灰条与白卡宽度各用不同百分比公式，并使用共享的浅色 dock `#fafafa`；按钮排布的旧 `margin-left:auto` 依赖整个 hero options wrapper。图 5 目前没有呈现。

#### Change

- [ ] 先把测试从旧版宽度、底色断言换成 hero 专用规则，保留 96px 卡、28px 控件、隐藏旧 chip 和 AgentPreset 可见等原有断言。灰条和卡共用 `--dsh-composer-card-max-width` 与同一父宽度；第一轮样式从下列值起测。只替换 hero 声明，避免修改全局 dock token 或 active composer。

```css
/* 写入已有 hero 行选择器；亮色变量的声明仅作用于该 hero 行。 */
width: max(0px, calc(min(calc(100% - 32px), var(--dsh-composer-card-max-width)) - 24px));
height: 40px;
min-height: 40px;
margin: 0 auto -8px;
padding: 0 12px;
border-radius: 12px 12px 0 0;
background: var(--dsc-hero-strip-fill, var(--cx-dock-surface));
/* data-dsc-color-scheme="light" 的同一行：--dsc-hero-strip-fill: #f3f3f3; */
```

- [ ] 所有控件前置顺序以 Step 2 的 DOM 为准；移除把目标面板控件推到灰条尾端的规则，不隐藏其余宿主可用选项。窄窗只截断长的项目/预设名称，More 固定 28px，不折叠其命中范围。白卡基线 `min-height:96px`、22px 圆角和现有阴影不扩大改动。
- [ ] 参照图 5：面板贴灰条下沿、右边对齐 More，约 260px 宽起调，主题面板、轻边框/阴影，清晰标题，工作树和分支两行。保持 12px 视口避让；必要时向上放置或限制高度，不能把它交给 scroll ancestor 裁掉。原位映射只在本 hero 标记内，工作树展示开关样式但输入仍是 Forge checkbox；分支值来自 native，关态 tooltip 保持真实语义；只为已存在的基准分支下拉表现下拉标识。不要用 CSS 伪元素虚构状态或显示不可点击项为可操作。
- [ ] 对拍取灰条中部与边缘的像素，必要时在同一个 hero 选择器内调整叠合和局部边距，记录最终测量值而不是改 editor 的宽度。如果需要改 shared docking 轴才可达到，对照后停止并写 Plan Adjustment。

#### Reason

匹配可见几何和设置面板，而不是重复设置 40px 或牵连其它 composer dock。

#### Risk

宿主 `gap:8px`、卡片阴影及滚动裁切影响肉眼尺寸；复用相同 CSS token 名却覆错作用域会改既有会话、Todo 或 Queue。

#### Verification

`npm run build` 后执行 `node --test --test-name-pattern='hero composer|composer width axis' scripts/test-theme.mjs`。真机同缩放对照图 1、2、5：测卡/条左、右、可见顶/底边、亮色灰面与 28px 命中区；浅/深、长项目名、窄窗、菜单跨滚动时逐项记录。检查普通会话输入区和已有附件/模型/权限未改变。

### Step 4 — 改侧栏真实列宽并统一外壳底色

#### Target

`src/chrome.js:3–37,375–395,525–555` 的 `DEFAULT_SIDEBAR_WIDTH` 和初始化/消费链；`src/client.js:1449,1466` 的宿主皮肤值；`src/style.css:185–205` 的 rail/docked 作用域；`scripts/test-client.mjs`、`scripts/test-theme.mjs`。关联检查 `assets/chrome.css`、`assets/tokens.css`、`src/header.*`、`src/navigation.*` 和宿主右栏，均不直接改。

#### Current Behavior

宽度由宿主网格控制，默认 288px 是插件对 280px 的替换；rail 另占 52px。三个位置读取不同变量，亮色 docked sidebar 不同于 rail/标题栏。暗色浮卡已有独立表面。

#### Change

- [ ] 先在 `test-client.mjs` 用真实 bundle 的 `loadClientExports('initializeSidebarWidth')` 证明旧 288px 不符合目标。加同步 store fixture，验证原生 280px 初启、0→280px 重开、用户手拖以及卸载：

```js
test('sidebar width seeds the native default without overwriting a drag', async () => {
  const { initializeSidebarWidth } = await loadClientExports('initializeSidebarWidth');
  const listeners = new Set();
  const writes = [];
  let sidebar = 280;
  const publish = value => {
    sidebar = value;
    for (const listener of listeners) listener();
  };
  const store = {
    getSnapshot: () => ({ layoutInfo: { sidebar } }),
    subscribe: listener => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    actions: { setSidebar: value => { writes.push(value); publish(value); } }
  };
  const ctx = { slots: { entriesOfSlot: () => [{ store: { create: () => store } }] } };
  const dispose = initializeSidebarWidth(ctx);
  assert.deepEqual(writes, [352]);
  publish(310);
  assert.equal(sidebar, 310);
  publish(0);
  publish(280);
  assert.deepEqual(writes, [352, 352]);
  dispose();
  assert.equal(sidebar, 280, '卸载只回退仍归插件所有的默认宽度');
  const disposeAfterDrag = initializeSidebarWidth(ctx);
  publish(330);
  disposeAfterDrag();
  assert.equal(sidebar, 330, '卸载不能覆盖用户的新宽度');
  assert.equal(listeners.size, 0);
});
```

- [ ] 把 `DEFAULT_SIDEBAR_WIDTH` 改为 352，更新邻近注释；保持 `previous/owned`、布局 action、Windows 几何、原生拖动热区及窄窗语义，不改 52px rail 或未使用的 `--cx-sidebar-w`。以真机 CSS px 和截图成像比例复测，记录调整原因（仅同一默认宽度范围内）。
- [ ] 在主题 light 的 `--dsw-specific-sidebar-fill` 用 `#f9f8fb` 起测，dark 现有 `#0f0f0f` 作为共同基线；docked sidebar 与 rail 使用该宿主色变量（保留它们各自原 fallback）；不覆盖浮卡：

```css
body[data-dsh-codex-chrome] .dsc-independent-rail {
  background: var(--dsw-specific-sidebar-fill, var(--cx-window));
}
body[data-dsh-codex-chrome] .dsc-sidebar-shell[data-mode=docked] > .dsc-sidebar {
  background: var(--dsw-specific-sidebar-fill, var(--cx-sidebar));
}
```

- [ ] 检查 Win 顶部实际使用 host token，而不是把 header tab 胶囊改成这个颜色。检查右栏全屏、设置页等共同变量的现有消费者；若全局替换造成非目标界面可见变化，先验证能否在现有 files 中仅限 shell 应用。若不能安全隔离，记录超出边界并暂停。

#### Reason

把新增宽度交给真实布局，确保内容、拖动和浮卡位置同步；用同一色源消除拼接色差，不让所有中间层都改色。

#### Risk

原生桌面折叠与抽屉切换不同；titlebar 可能读 native probe 而不是侧栏元素继承值；其他 host token 消费者变化要排查。

#### Verification

`npm run build` 后执行 `node --test --test-name-pattern='sidebar width' scripts/test-client.mjs` 以及 `node --test scripts/test-theme.mjs scripts/test-navigation.mjs scripts/test-header-tabs.mjs scripts/test-sidebar-pins.mjs`。真机检查图 3/4 对应位置三处颜色、正文边界；测试 264/420 边界、拖动后、折叠/重开、浮卡、窄窗抽屉、右栏全屏、主题切换及卸载。图 4 的 404 是同尺度视觉目标而非写入 CSS 的固定坐标。

### Step 5 — 收紧视图选项主面板与子菜单

#### Target

`src/client.js:149–276,930–936` 的 `Option`、`Popover` 与 `projectHeading`；`src/chrome.js:401–416,425–485,490–521` 的 `makeSidebarChrome`；`src/style.css:465–478,727–728` 的目标菜单选择器；`assets/icons.json` 及 `scripts/test-sidebar-recents.mjs`、`scripts/test-theme.mjs`、`scripts/test-icon-assets.mjs`。

#### Current Behavior

根菜单/子菜单宽 240/260px，`bottom-start` 与 `right-start` 已有。根行所有 span 都伸缩，图标压缩文字；子项套用通用密度。点击层级靠 `extraRoots`，但 SideBar 浮卡的 outside/leave 判断并不天然属于这两个 portal。

#### Change

- [ ] 更新 `view menu opens below-start and uses source row icons`，验证独立 label、两种 placement、替换后的分栏图标和排序箭头。`test-theme.mjs:173–174` 的旧 `min-width:160px` 与单独子面板 padding 断言应同步替换为新盒模型断言，而不是删除测试；在现有树 fixture 验证真实入口回调：

```js
test('view options trigger invokes the menu toggle once', async () => {
  const f = await fixture();
  let toggles = 0;
  for (const mode of ['workspace', 'flat']) {
    f.view.groupBy = mode;
    const tree = f.render({
      tools: false, view: f.view, onToggleViewMenu: () => { toggles += 1; }
    });
    const [trigger] = all(tree, n => n.props['data-dsc-sidebar-view-options'] === '');
    assert.ok(trigger, `view options trigger exists in ${mode}`);
    assert.equal(trigger.props['aria-haspopup'], 'menu');
    trigger.props.onClick();
  }
  assert.equal(toggles, 2);
});
```

  该用例保护入口回调；旧的 store 动作、分组/平铺/搜索和项目内拖动用例保留。几何断言应先在旧 bundle 上失败；真实两级菜单写入仍在 Desktop 验证。
- [ ] 入口用现有 `Icon sliders`（先与图 7–8 核对）；根项「整理侧边栏」用已核对的参考分栏 glyph（`icons-real.json` 的 `sidebar` 可作候选，20×20），排序与箭头沿用 `siteSort`、`siteChevronRight`。子组优先复用 `siteFolder`、已核对的列表 glyph，排序子项按截图校对；若缺，按仓库 → 参考站 SVG/app markup → 可用时的原站 sprite 顺序找。新增才写 `assets/icons.json`，保留源 `viewBox`、路径和填充规则，只移除抓取用 metadata 并补仓库的装饰性属性；同步校验唯一键、精确数量和字形网格。未核对的图标不绘制冒充。若需要给子项传已验证 icon，`Option` 仅加可选 `leading` React node，其它调用默认为现有 `icon`：

```js
function Option({ title, detail, icon, leading, selected, onClick, disabled, warning }) {
  return h('button', { type: 'button', className: 'dsc-option', role: 'menuitemradio', 'aria-checked': !!selected, 'aria-disabled': disabled ? 'true' : undefined, 'data-warning': !!warning, onClick: e => { if (disabled) return; onClick?.(e); } },
    leading ?? (icon && h(Icon, { name: icon })),
    h('span', { className: 'dsc-option-copy' }, h('span', null, title), detail && h('small', null, detail)),
    selected && h(Icon, { name: 'check' }));
}
```

- [ ] 主/子面板以 182px border-box 为首轮测量值，4–6px 面板 inset，28–30px 行，16/12px 左右字形区，字与箭头不折行。给主项加 `role="menuitem"`、`.dsc-view-option-label`；替换过宽的 span 规则，根/子行保留选中勾和焦点：

```css
.dsc-menu.dsc-view-menu { box-sizing: border-box; min-width: 0; border-radius: 16px; padding: 4px 6px; }
.dsc-view-menu .dsc-view-option,
.dsc-view-menu .dsc-option {
  box-sizing: border-box; display: grid; width: 100%; align-items: center;
  grid-template-columns: 16px minmax(0, 1fr) 16px; gap: 8px;
  min-height: 28px; padding: 0 8px; border-radius: 8px;
  text-align: left; font-size: 13px; line-height: 20px;
}
.dsc-view-menu :is(.dsc-view-option-label, .dsc-option-copy) {
  grid-column: 2; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
}
.dsc-view-menu .dsc-option-copy { display: block; }
.dsc-view-menu .dsc-option-copy > span { display: block; overflow: hidden; text-overflow: ellipsis; }
.dsc-ui.dsc-view-menu button:is(:hover, :focus-visible, [aria-expanded="true"]) { background: var(--cx-hover); }
.dsc-ui.dsc-view-menu button:focus-visible { outline-offset: -2px; }
```

- [ ] 保留 `bottom-start/right-start` 与视口约束；以触发器下方约 6px、主面板右边约 4px 为起点校对图 7–8，子面板顶部跟母项。若需不同间距，在 `Popover` 只加可选 `gap`；旧调用继续用原 9/6px。视图子菜单可显式传 `sideAlignRef: viewRootPanel`，以主面板外缘计算横坐标，以母项计算纵坐标；未传 ref 时继续以同一个 anchor 算横纵。右侧不足再翻左，两侧都不足时按视口夹取，保持子面板可点；本菜单浮层与锚点都应在屏内。
- [ ] 让现有浮卡判断识别根、子和有效的视图锚点：点外处理先用 `isInsideMenuTarget(e.target, viewRootPanel, [viewChildPanel, viewAnchor])`（仅菜单开放时）；开放期间 `sidebar.hold()` 取消待关闭定时器，从壳或面板间移动不重排定时器，退出或真正点外恢复原规则。`!shown || category !== 'home'` 时清除 `viewMenu`。保留单一菜单状态和 escape 回锚点；键盘若出现双处理，只限定该主/子菜单处理范围，不改变其他 `Popover` 的默认事件。不能用全局 `stopPropagation` 屏蔽原生菜单。
- [ ] 保留完全相同的 `setGroupBy('workspace'|'flat')`、`setOrderBy('updated', {})` / `setOrderBy('manual', activeOrders)` 以及树端拖动调用；不改持久化。亮色 shadow 如被 `.dsc-menu` 通用选择器覆盖，仅在 `.dsc-view-menu` 下提高必要优先级。

#### Reason

菜单要还原尺寸与可操作性，不能通过删选项或改排序逻辑消除当前的拥挤和误关闭。

#### Risk

Portal 点外逻辑和浮卡 hover 竞态、共享 `Option`/Popover 默认值、主题选择器覆盖会引入其它菜单回归；图标语义与来源要单独核对。

#### Verification

`npm run build` 后运行 `node --test scripts/test-sidebar-recents.mjs scripts/test-theme.mjs scripts/test-icon-assets.mjs`。真机拍根及两个子面板，比较盒宽、行高、 insets、主/子偏移、字形，验证浮卡鼠标跨 portal、点外、Escape/回焦、键盘操作一次只提交一次。分项目/合并与最近更新/手动的四种组合都要验证，含重启后保存和会话拖动。

### Step 6 — 重建交付物并完成回归

#### Target

`scripts/build.mjs`（现有命令，不改脚本）、生成物 `lib/client.js`、本计划的跟踪表和执行日志。

#### Current Behavior

包测试读取 `lib/client.js`。源码改了但未重建会导致测试仍跑旧版本；部分 `test-client` 的现有浏览器用例在 ASAR/Playwright/Chromium 缺失时会跳过，不等价于真实窗口已验收。

#### Change

- [x] 按第 5 节运行 build/test/差异检查，记录具体输出、测试数量、失败/跳过和 Desktop 的图 1–8 对照；不直接改 bundle。
- [x] 对照增量修改表核对 `git status --short --untracked-files=all` 与 `git diff --stat`，发现未经批准的文件改动先停下，不自动重置用户文件；确认上一份 12-09 草稿没有被改写。
- [x] 逐项补齐日志并按用户要求准备 `Implementation Result`（Changed Files、Completed Steps、Verification Result、Remaining Risks、Final Summary）。未通过的集成或视觉验证明确标为未覆盖/阻塞，不用单元测试替代。

#### Reason

保证可复现的产物、独立复核的范围与真实的验收结果一致。

#### Risk

使用错误的 Git 根、测试读到旧 bundle、持久化在 mock 正常而真实宿主不正常、测试等待条件跳过而被误算通过。

#### Verification

所有可执行命令退出码为 0，实际 Desktop 验证结果逐条记录，只有批准范围内文件出现在差异中；无 lint/typecheck 则标记“不适用”，不能写“已通过”。

## 4. Changed Files Tracking

这里记录**实际写入**，不提前登记计划修改为已发生。Action 只用 `Add`、`Modify`、`Delete`。以执行结束时的工作树差异为准，不重复计算文件。现有未跟踪草稿不属于本次修改。

| File | Action | Change |
| ---- | ------ | ------ |
| `assets/icons.json` | Modify | 新增经参考 SVG 核对的 `siteSidebar` 分栏图标。 |
| `docs/plans/2026-12-09-codex-composer-sidebar-view-options-implementation-plan.md` | Add | 记录批准方案、项目入口调整、执行证据和实际差异。 |
| `lib/client.js` | Modify | 用现有构建命令重新生成客户端 bundle。 |
| `scripts/test-client.mjs` | Modify | 覆盖项目/More 分离、Forge portal 归属、侧栏宽度和菜单键盘边界。 |
| `scripts/test-icon-assets.mjs` | Modify | 校验新增图标的唯一键、网格和填充。 |
| `scripts/test-sidebar-recents.mjs` | Modify | 覆盖视图入口、两级菜单结构和原宿主动作。 |
| `scripts/test-theme.mjs` | Modify | 验证灰条尺寸、局部壳体底色和菜单密度。 |
| `src/chrome.js` | Modify | 实现项目与 More 分离、原位 Forge、352px 默认侧栏和两级视图菜单。 |
| `src/client.js` | Modify | 为菜单增加可选字形、定位和按键范围，保留其他调用的默认行为。 |
| `src/style.css` | Modify | 校准灰条/More、统一局部壳体底色，收紧视图菜单。 |

## 5. Verification Checklist

**主流程 — DSH Desktop 0.2.2-rc.5，截图对照**

- [ ] 同窗口、DPI、缩放、主题下比较图 1/2：灰条可见高度、与输入卡内缩/接缝、底色、控件排列，鼠标和 Tab 均让 More 居末。
- [ ] 图 5：各入口打开正确面板；真 Git 项目试工作树开/关、可用基准分支选择与原生子菜单；确认会话切换不复用旧分支，不误触项目选择。记录关态现有 tooltip 与截图箭头的能力差异。
- [ ] 图 3/4：复测 52px rail、会话列、正文边界、三处同色；检查原生窗口拖拽、顶栏按钮、缩放及分隔条抓取。
- [ ] 图 6–8：根/两个子菜单无折行，对拍 inset、行高、间距、图标和勾选；窄窗自动避让，浮卡内可用，按键/点击不重复执行。

**关联流程**

- [ ] 项目列表取消、确认与失败回退；草稿文本和附件迁移；agent preset、添加附件、模型/权限、发送/停止仍走原有动作。
- [ ] 常驻、浮动、抽屉、手动 resize、主题切换、卸载及右栏全屏；导航、固定按钮、标题胶囊、正文和已有 dock/设置页未改变行为或被意外重染。
- [ ] 工作区增删、搜索、会话重新分组和手动拖动后重启，验证 `dsh.workspace.view.v5` 保留原行为，无新存储键。

**边界**

- [ ] 无项目、有项目但未选项目、长项目名称、没有可编辑会话、非 Git、Forge 未启用/checkout 未就绪、detached、blocked/pending/held、首轮后，均只显示宿主允许的设置。
- [ ] 窄/矮窗口、不同 DPI、浅/深主题、菜单贴视口边或随容器滚动，键盘关闭恢复到对应锚点。无视图 store 的旧宿主不冒出死入口。
- [x] 既有测试跳过原因与人工验收注明，不能记录未运行的测试为通过。

**Test / Build / Lint / Typecheck**

- [x] **Build:** 在仓库内层执行 `npm run build`，退出 0；检查只生成计划中的 bundle。
- [x] **Test:** 执行 `npm test`，退出 0，记录 pass/fail/skip。若可用，再执行 `DSH_ASAR='D:/Program Files/DeepSeekHarness/resources/app.asar' node --test scripts/test-client.mjs`（Git Bash）；沿用仓库现有 `DSC_PLAYWRIGHT_PATH`、`DSH_BROWSER_EXECUTABLE` 机制，不新增依赖。这里的既有 ASAR 浏览器用例不是图 5 的真机验收。
- [x] **Diff / syntax:** 执行 `git diff --check`、`node --check src/chrome.js`、`node --check src/client.js`、`node --check lib/client.js`。以 `git status --short --untracked-files=all` 核对跟踪表；不把这些检查当成 lint 或 typecheck。
- [x] **Lint:** 当前 `package.json` 无独立 lint 命令，记录不适用；不要新增脚本。
- [x] **Typecheck:** 当前仓库无独立 typecheck 命令，记录不适用；`node --check` 只证语法有效。

## Plan Adjustment

- **原计划：** 在没有选择项目时显示「此计算机」，并在灰条前段将目录归属与当前项目并列呈现。
- **新发现与证据：** DSH Desktop `0.2.2-rc.5` 隔离真机没有向公开 `ctx.workspaces.list` 提供默认工作区标识；默认记录 ID 为动态 UUID，而不是计划原假设的 `default-workspace`。无 session 时的 WorkspaceChip 由宿主自己负责项目选择并把该 picker 提交到 hero slot `open`；该可复用原生项目 picker 已在真实 Desktop 中通过隔离 Git 项目选择验证。不可从标题或排序猜默认工作区，也不需要额外的目录归属标签。
- **调整理由：** 用户确认「不需要做成‘此计算机’，应该因地制宜的，保留‘项目、预设、更多 icon’即可」。因此灰条应只呈现当前项目入口（无适用项目时按现有宿主空态），随后 host AgentPreset，末端插件 More 图标；切换项目继续使用真实项目 picker，不新增虚构的根目录 chip。
- **新增修改范围与验收：** 不增加文件、API 或状态。Step 2 项目入口仅显示当前项目或用于打开选择器的「选择项目」；独立 More 图标排在宿主预设及存在的会话控件之后，并继续只打开更多设置。回归覆盖宿主 `open` 的选择器接线、空态、项目切换与 Tab 顺序。

## Execution Log

### Step 1 Completed

- **Modified:** 无产品文件；执行前临时验证仅位于 `%TEMP%\codex-dsh-rc5-qa.08leeEei` 的隔离 DSH userData / Harness home；将本计划更新为本项已验证的接入约束（2026-12-09）。
- **Changes:** 在隔离 DSH Desktop `0.2.2-rc.5` 观察 hero 未选项目、非 Git 目录、两个独立 disposable Git 项目、已选 Git 工作树、原生分支选择、切换项目以及首轮后卸载。真实 Worktree 节点只出现一次且一直归属于 session scoped `conversation.hero.options`；临时显示 More 面板时保持 `forgeBefore === outlet.querySelector('[data-forge-worktree]')`，关态不占灰条且子控件不可聚焦，开态复用真实 checkbox/branch menu。核实 BaseMenu 的触发器祖先原生 `style.anchorName=--dsh-menu-trigger-rNN` 与其 body 根 `[data-menu-material]` `style.positionAnchor` 一致；仅同 token 的 `[data-menu-backing]` 为伴生层。真实子菜单选择目标分支后外层保持打开，内层正常关闭，第一次 Escape 关闭子菜单，第二次 Escape 关闭父面板且回焦。禁用输入卡选择第二个项目后 Tab 实测到 AgentPreset、More。
- **Reason:** 原位复用路径、安全边界、原生事件优先级和用户批准的交互顺序已在准确验收版本中确认，允许按顺序开始 Step 2。
- **Verification:** 临时状态仅操作无凭据的 disposable Git fixtures 和合成本地模型（仅监听 127.0.0.1；stub 每次返回 `Local QA OK.`，未使用外部/API 请求）；已发送首轮后 `data-content-phase` 为 active、旧 Forge DOM 已卸载且实例数为 0。窄窗 760×600 面板仍在屏内。关态 tooltip 显示 `pointer-events:none`。诊断样式与临时 More 均已撤销，Forge 节点恢复原位。未记录 fixture 真实路径或分支名。完成后已终止该隔离 Desktop，未改日常 profile、宿主 ASAR 或仓库产品文件。真机信息不替代后续完整样式和状态验收。

### Step 2 Completed

- **Changed:** `src/chrome.js`、`src/style.css`、`scripts/test-client.mjs`；由 build 更新 `lib/client.js`。
- **Summary:** 项目按钮（含「选择项目」空态）与末位 More 各自打开自己的浮层；More 原位显示该会话的 Forge 或不可用说明，不触发工作区菜单。原生分支异步打开期间保留所属面板，避免悬空子菜单。
- **Verification:** bundle 用例先红（3 失败）后绿（4 通过）。隔离 rc.5 实测 Tab 顺序、同一 Forge 节点、真实开关/分支、两层 Escape、点外、互斥、非 Git 与回焦，以及经项目选择器切换时宿主草稿文本和文件引用一同迁移。未人为注入宿主的项目切换失败；其回退仍经原宿主 callback。

### Step 3 Completed

- **Changed:** `src/style.css`、`src/chrome.js`、`scripts/test-theme.mjs`；重建 `lib/client.js`。
- **Summary:** 灰条和输入卡共用宽度轴，浅色灰条独立取 `#f3f3f3`，不改其他 dock。More 面板原位呈现原生工作树开关及分支，未开启工作树时只保留原生分支提示。
- **Verification:** 主题用例先红（1 失败）后绿（2 通过）。隔离 rc.5 在 1280×820 浅色、760×600 深色实测同为 38px 可见高度、左右各内收 12px、接缝叠合 2px；More 28×28px，面板 260×94px，贴右对齐并在灰条下 4px。实测分支选择及 Escape、分离 HEAD、宿主主题切换，合成本地模型首轮显示回复，旧 Forge 实例及面板标记卸载。真实 held / blocked 权限过渡尚未完整覆盖，不记为通过。

### Step 4 Completed

- **Changed:** `src/chrome.js`、`src/style.css`、`scripts/test-client.mjs`、`scripts/test-theme.mjs`；重建 `lib/client.js`。
- **Summary:** 常驻列的原生默认宽度改为 352px，不接管拖拽。常驻侧栏、独立导航和 Windows 顶栏用同一局部底色。浅色覆盖限定在壳体及 rc.5 原生 caption 的取色探针；保留全局宿主 token，避免右栏轨迹、任务提示被重染。
- **Verification:** 2 项定向测试先红后绿，主题/导航/标题/固定 38 项通过。隔离 Windows rc.5 在 1×、1280×820 下实测 52px rail + 352px 列、正文边界 x=404；拖拽夹取 264–420px，手拖 328px 后浮卡等宽且保持白底，折叠重开恢复 352px。浅色 `#f9f8fb`、深色 `#0f0f0f` 均在 rail、常驻侧栏、顶栏与取色探针一致；右栏实际全屏及退出保留列宽和原 token。760×600 实测 Windows 折叠/重开；rc.5 源码只在非 Windows 标题栏模式启用抽屉，该平台未验。卸载只复原自有默认值由真实 bundle 的 store 测试覆盖，未声称实机动态卸载或系统拖窗已验。

### Step 5 Completed

- **Changed:** `src/client.js`、`src/chrome.js`、`src/style.css`、`assets/icons.json`、`scripts/test-sidebar-recents.mjs`、`scripts/test-theme.mjs`、`scripts/test-icon-assets.mjs`；重建 `lib/client.js`。
- **Summary:** 视图入口沿用 sliders；主菜单和两个子菜单用已核对的图标及紧凑行。子菜单以父面板外缘定位；浮卡将两个 portal 视为同一菜单会话。保留宿主分组、排序、拖动与存储；分组重挂入口时在布局提交后回焦。
- **Verification:** 定向测试先红（5 项失败）后绿（50 项通过）。隔离 rc.5 对照图 6–8：三个面板均宽 182px，行高 28px，内边距 4px 6px，主/子偏移 6/4px；文字不折行，图标和勾选可见。560×600 窄窗子菜单向左翻转，调到 620×600 后重新定位。浮卡鼠标跨两个 portal 不误关闭，点外正常关闭；两次 Escape 逐级回焦，键盘选择只触发一次，分组重挂入口的回焦实测先失败后通过。四种分组/排序组合均通过。实际鼠标拖动交换一个项目内的两个会话，缩放不开新存储、不改手动顺序；旧进程退出后以新 Electron 进程复测，原有 `dsh.workspace.view.v5` 恢复「合并显示 / 手动排序」勾选和拖动后的顺序。

### Step 6 Completed

- **Changed:** 在已批准的 `src/chrome.js`、`src/client.js`、`scripts/test-client.mjs` 内处理审阅发现；重建 `lib/client.js`，按实际 diff 更新本计划。无未批准文件。
- **Summary:** More 反向 Tab 离开 Forge 时先收起并回焦；原生分支按钮在异步期间被宿主移除时释放关闭保护；Escape 从视图入口也能关闭对应菜单，方向键仍由当前菜单处理。三个浏览器回归均先失败后通过。
- **Verification:** `npm run build` 退出 0，再构建后 bundle 哈希不变（698668 bytes，仅预期 bundle 有差异）。`npm test`：292 通过 / 0 失败 / 32 跳过（默认未配置 ASAR 或 Playwright 的可选用例）。rc.5 ASAR + 浏览器的 `scripts/test-client.mjs`：35 通过 / 0 失败 / 0 跳过。最终 bundle 真机复测了单实例 Forge、原生开关及分支选择、非 Git 空态、点外、两级 Escape、More 反向 Tab、视图入口 Escape 与恢复已有手动顺序，未见页面错误。
- **Extended regression:** 启用宿主及浏览器的扩展全量回归在默认并发、串行和 2 并发各为 323 通过 / 1 失败 / 0 跳过。默认并发首次失败是既有正文流式长队列进度断言（1222/4104px）；定向重跑和降低并发后通过。串行和 2 并发的失败是既有工作步骤展开动画断言；同一 rc.5 下用基线 `2893f1d` 的原始正文源码和测试定向重现。默认正文夹具不加载本次的菜单或布局代码；未改正文实现或测试，扩展全量不记作通过。
- **Scope and checks:** `git diff --check`、`node --check` 源码、生成物及新增测试均通过，计划中 6 个 JavaScript 示例语法有效。无独立 lint/typecheck。隔离 Desktop 已退出；用户原分支、旧草稿、日常 profile、依赖和宿主 ASAR 未变，无提交、推送或发布。
- **Desktop 未完整覆盖:** 真实 Forge 的 blocked/pending/held 状态矩阵、项目切换失败注入与二进制附件迁移、非 Windows 抽屉、运行中卸载、系统拖窗、不同 DPI、长标签和滚动的全组合，以及原生模型/权限/停止和项目增删、搜索的完整真机联测。文本及文件引用迁移已测；分支按钮替换由浏览器夹具覆盖，卸载恢复由 bundle/store 夹具覆盖，不替代实机结果。
