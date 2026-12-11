# Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use `superpowers:executing-plans` or `superpowers:subagent-driven-development` to execute this document step by step after explicit approval. Load `superpowers:test-driven-development` before behavior changes and `superpowers:verification-before-completion` before claiming completion. Steps use checkbox syntax for tracking. Do not start Coding during Plan Review.

**Feature:** Codex 风格搜索窗口与侧栏搜索图标尺寸对齐

**Status:** Completed and merged to `main` on 2026-12-11 through merge commit `6d43a8e`; source, tests and generated bundle are implemented and verified. No scope-changing Plan Adjustment was required.

**Baseline:** 内层 Git 根目录 `D:/code/ai/dsh-codex-style/dsh-codex-style`，`main @ bacdfc3`，插件版本 `0.5.14`。前一轮调查基线为 `d38c84e`；其后 `18b78b0` 增加齿轮图标计划，`c7ad402` 实现并由 `bacdfc3` 合并。当前产品源码已包含该齿轮计划的已批准结果；本计划只在其基础上增加搜索窗口和搜索入口局部规则，创建本文档前工作树除本文档外干净。

**Goal:** 把侧栏内联搜索输入框变为独立的 Codex 风格搜索窗口，复用 DSH 已有会话/项目数据和操作，同时只把侧栏搜索入口的 SVG 放大至与通知铃铛相同的 20px。

**Architecture:** 保持 `SidebarChrome → WorkspaceTree`、DSH 快照订阅、会话行和宿主操作的所有权不变。在 `src/chrome.js` 增加搜索窗口呈现组件，由现有 `WorkspaceTree` 的搜索模式使用 Portal 渲染到 `document.body`；同一时刻只有一个 Tree 实例和一个搜索结果集。样式局限于新的搜索窗口及搜索入口，使用现有 token、modal 表面、阴影、焦点和目录选择能力，不新增 Remote、依赖或搜索服务。

**Tech Stack:** Node.js ≥20、DSH/Cordis 公共客户端服务、React `h()`/hooks/Portal、插件局部 CSS、`node:test`、仓库已有 Playwright/Chromium 与 DSH ASAR 夹具、`scripts/build.mjs` 生成 `lib/client.js`。

## Global Constraints

- 当前阶段只创建和自检本文档；输出路径后暂停，等待用户确认。
- Coding 只允许修改 §2“允许修改的文件”所列范围。新增文件、影响范围扩大或接口不成立时，先更新 `Plan Adjustment`，等待确认后再继续。
- 不顺手重构，不新增全局搜索 store、命令注册中心、通用弹窗框架、索引服务、虚拟列表或未来能力抽象。
- 不修改 DSH 宿主源码，不增加 Remote 方法，不读取私有聊天正文或文件索引。
- 不导入设计站整份 CSS、图标库、OpenAI 字体或新的运行时依赖。
- 文件、文本、最近文件索引及通用命令搜索不属于当前可确认的 DSH 能力；不显示假结果、无效页签或不可执行快捷键。
- 搜索匹配规则保持“会话标题 + 首个关联项目标题”的现有语义；不顺带扩展到所有归属、路径、正文、ID 或模糊检索。
- 普通会话调用 `uiWorkspace.openSession()` 后，关闭表示已向宿主交接，不表示 Remote 历史读取已经成功；该方法返回 `void`，不能伪造可等待的完成承诺。
- 保留归档结果先恢复的原有语义，不改成自动恢复后再打开会话。
- 搜索入口按钮热区仍为 24×24；只将该入口 SVG 调整为 20×20。通用 `.dsc-icon-button > svg` 仍为 16×16，通知铃铛资产、填色及 6px 未读点不变。
- `lib/client.js` 只能通过 `npm run build` 生成，不能手工修改；构建不得带入并发主题的改动。
- Coding 前使用 `superpowers:using-git-worktrees` 建立隔离执行工作树，除非用户明确要求在当前工作树执行；本轮不创建工作树。若本文档尚未提交，只把这份已批准文档复制到执行工作树对应路径，不复制其他未提交文件。
- 齿轮图标计划已在当前基线 `bacdfc3` 合并；执行时必须保留其 `assets/icons.json`、`src/style.css`、`scripts/test-icon-assets.mjs`、`scripts/test-theme.mjs` 和 `lib/client.js` 契约，不回退或覆盖齿轮实现。执行前重读最新差异。
- 没有单独授权时，不提交、合并、推送、发布、安装到日用 DSH profile 或改版本号。
- 当前 `package.json` 无独立 lint/typecheck 脚本；不得新增工具链或声称运行了不存在的检查。

---

## 1. Goal

### 本次修改目标

1. 点击“搜索对话与项目”后显示独立浮层窗口，不再在侧栏新增一条 32px 输入框。
2. 对齐参考图的结构：顶部搜索输入、快捷操作、聊天结果、底部受支持的分类切换；结果滚动不挤压输入和底部区域。
3. 快捷操作仅包含可复用的 DSH 能力：“新聊天”和“打开文件夹”。后者沿用现有 workspace 添加/目录选择流程，不创建第二套逻辑。
4. 搜索结果继续使用真实会话/项目快照、现有过滤与会话行；保留状态、归档、置顶、悬停卡、右键菜单及 Shift+F10。
5. 在常驻和浮动侧栏中正确处理打开、互斥、输入焦点、Escape、遮罩、导航交接和焦点恢复。
6. 搜索入口与旁边通知铃铛均以 20×20 SVG 盒呈现，24×24 按钮热区及中心对齐不变。

### 不包含

- 全局快捷键（如 Ctrl+K）、快捷键目录改造、硬编码 Ctrl+N/Ctrl+O 或 macOS ⌘ 标签。
- 文件名/文件内容搜索、聊天正文搜索、最近文件列表、通用命令搜索。
- 空项目搜索结果或第二关联项目名称匹配；当前“项目搜索”仍表示以项目名筛选其会话。
- 新的排序/相关性算法、命中高亮、分页索引、远端查询、debounce、虚拟化或持久化搜索历史。
- 通知 Host、系统 Toast、未读算法、通知 retention、会话完成 tracker 的改造。
- 图标资产替换、Firefox 抓取 SVG、全局图标放大、齿轮图标或会话头文件夹调整。
- README、CHANGELOG、locale、package.json、安装器、发布包或其他计划文件的修改。

### 成功标准

- [ ] 搜索以独立 dialog 显示，具有可访问名称、搜索输入、快捷操作、聊天区和底部分类；不存在第二个隐藏结果树。
- [ ] 底部只提供“全部 / 操作 / 聊天”；不提供没有真实数据源的“文件 / 文本”。
- [ ] 无查询时展示有限的最近聊天（最多复用 `SESSION_PAGE_SIZE` 的 20 条）；输入有效查询后使用完整会话目录，仍可命中侧栏分页之外的会话。
- [ ] 纯空格按无查询处理；大小写和两端空格匹配遵循现有 `trim().toLowerCase()`。
- [ ] 标题/首项目名匹配、blank/subagent 排除、归档模式和多项目结果去重不变。
- [ ] 新聊天、普通会话交接、归档恢复和 workspace 打开后关闭窗口；目录选择取消、操作拒绝和同步错误保留窗口及查询并显示反馈。
- [ ] 搜索与通知、视图菜单互斥；浮动侧栏不因搜索窗口的 Portal、遮罩或目录选择器失去窗口状态。
- [ ] Escape、遮罩点击及关闭按钮清空搜索并在可行时回焦入口；导航交接不强抢宿主已经放到主内容的焦点。
- [ ] 输入法组合态的 Enter 不执行新聊天或会话打开；↑/↓、Enter、Tab/Shift+Tab、右键/Shift+F10 可用。
- [ ] 子菜单/重命名/归档确认/目录选择器打开时，父搜索窗不抢 Escape、焦点或遮罩关闭；返回后仍可继续搜索。
- [ ] 搜索与通知 SVG 均为 20×20，图标及按钮中心差 ≤1 CSS px；其他 16/14/12px 图标和通知未读点不变。
- [ ] 深浅主题、长标题、窄短窗口、DPI/缩放和减少动效条件下没有裁剪、横向溢出或不可达控制。
- [ ] 定向测试、完整 `npm test`、`npm run build`、`git diff --check` 无新增失败；浏览器测试被跳过时单独记录，不能算作视觉或交互通过。

### 设计证据与精度边界

- 用户图一是窗口结构的首要参考；其 997×709 为图像像素，未记录应用缩放/DPI，不能直接把图中约 768px 面板宽度当作 CSS 像素。
- 设计站 `design.md` 给出约 520px command palette、12px 分组标签、约 31px 行；原编译 CSS 使用 `min(520px, 92vw/zoom)`、全局列表上限约 440px、独立 elevated 面和阴影。
- `codex-design.css` gallery 的 516px 与指南的 520px、基础圆角与桌面圆角并不完全一致；`real/` 是简化样例。不能将 gallery 当作 Windows 同版本运行规格。
- 本计划以 520px 为桌面起始尺寸、视口为上限，用同 DPI/缩放的对照再校准搜索局部 CSS；不改全局 token。没有同版本 Windows 证据时，不宣称已实现不可比表面的像素级 1:1。
- 参考链接：
  - https://codex-design.beacon.host/design.md
  - https://codex-design.beacon.host/codex-design.css
  - https://codex-design.beacon.host/tokens.json
  - https://codex-design.beacon.host/app/app-initial.css
  - https://codex-design.beacon.host/app-markup-report.md
  - https://codex-design.beacon.host/icons-real.json

---

## 2. Current Understanding

### 当前实现方式

| 环节 | 当前实现 / 定位 | 本次处理 |
| --- | --- | --- |
| 入口与状态 | `src/chrome.js::makeSidebarChrome`，约 379–654 行。`searchOpen`、`query`、输入和入口 ref 属于该组件。 | 保留局部状态所有权，增加受支持的分类和窗口 id。 |
| 打开/关闭 | `src/chrome.js:514–529`。打开清通知/视图；收起态 `sidebar.show('home')`，常驻态 `pick(null)`；关闭清查询并回焦。 | 保留打开时的现有面板语义，只替换呈现和安全的回焦时机。 |
| 搜索框 | `src/chrome.js:635` 的 `.dsc-search.dsc-sidebar-search`，`src/style.css:634,772–775` 固定 32px、8px角、12px字。 | 不再渲染这条内联框；新增局部窗口结构。 |
| Tree 订阅 | `src/client.js::makeWorkspaceTree`，约 1382–1416 行；订阅 sessions/workspaces/status/completion/panel。 | 不新增远端数据源。 |
| 匹配 | `src/client.js:1621–1642`；首项目归属索引、updatedAt 倒序、归档过滤、标题+首项目标题 substring。 | 保持算法，仅选择搜索窗口的显示分支。 |
| 会话行 | `src/client.js:1774–1861` 的 `row()` 是依赖 Tree 闭包的有状态行，不是独立纯组件。 | 继续复用，不复制菜单/归档/hover 实现。 |
| 目录添加 | `src/client.js:1863–1892` 的 `openWorkspace/addWorkspace`；native 和 browse picker 分支及 `addPending`。`2081–2086` 挂载 factory。 | 快捷操作复用相同闭包和 factory 回调。 |
| 搜索结果 | `src/client.js:2080–2116`。原始 query 为真时全量 `visible.map(row)`；空查询显示普通分组。 | 搜索窗口用规范化 query 判空，默认只展示 20 条最近聊天。普通 Tree 分支不改。 |
| 通知 | `src/chrome.js:394–408,467–507,626–632`；保活、互斥、未读点；`src/notifications.js` 管真实数据。 | 只调整搜索互斥和 Portal 保活连接，不改通知数据层。 |
| 图标 | `Icon` 是直接 16网格 SVG；`PrototypeIcon` 是 `span > svg`。搜索16px，铃铛资产20px。两个热区都是24px。 | 搜索入口专用 class + 局部20px规则，不改 renderer 或资产。 |
| 模态能力 | `.dsc-modal`/mask/panel 已存在；`windowFormKeyDown`、`windowFormComposition`、`archiveFocusAvailable`、`hasBlockingWindow`、`restoreWindowFormFocus` 已用于现有窗口。 | 复用现有窗口焦点和输入法模式，避免引入新的全局焦点框架。 |
| 构建 | `scripts/build.mjs:7–16,31–59` 拼接源码/CSS/资产并生成 `lib/client.js`。 | 通过现有 build 同步产物，脚本本身不改。 |

### 数据流 / 调用链

```text
侧栏搜索按钮
  → SidebarChrome: searchOpen / query / searchKind / occurrence
  → 同一个 WorkspaceTree(searchDialog=true)
  → sessions.list + workspaces.list + status/completion/panel
  → memberships → ordered → archived visibility → visible
  → 受支持的快捷操作 + 现有 row() + 现有菜单/factory
  → SidebarSearchWindow（定义在 src/chrome.js，Portal 到 body）
  → 普通会话: openSession() 的同步宿主交接
     归档会话: await unarchiveSession()，不自动 openSession()
     新聊天: startSession() 的同步宿主交接
     文件夹: 现有 addWorkspace → pick/create/openWorkspace
  → occurrence 校验后关闭搜索；常规侧栏继续正常呈现
```

### 从 Mini Plan 到可执行计划的细化

1. **保持单一 Tree 生命周期。** 不采用“在 sidebar 和 dialog 各挂一个 Tree”的捷径；仍由原 Tree 在搜索分支使用窗口组件。这样不会因开关搜索重复订阅，或丢掉原 Tree 的项目展开/分页状态。
2. **复用焦点能力，不叠加两套管理器。** Mini Plan 提到可复用 `useModalLayer`。现有表单窗口另有 `windowFormKeyDown`/`restoreWindowFormFocus` 模式，能区分取消与导航交接，并配合会话行已有 body Portal。正式执行采用这个模式；不同时启动 `useModalLayer` 与手工 Tab/Escape 处理。若实装宿主要求额外模态层才能保证该模式，暂停并提交 Plan Adjustment，不原地修改宿主。
3. **原来的“成功后关闭”按真实返回值解释。** `openSession/startSession` 返回 void，关闭发生在无同步异常的宿主交接后；归档恢复和 workspace 打开可以 await。不是新增通知面板式 Remote 历史等待流程。
4. **底部分类只映射真实数据。** 使用 `all/actions/chats` 的局部互斥按钮；不添加 files/text 或通用 command 搜索。这是图一结构对 DSH 能力的最小映射。

以上均在原 Mini Plan 的客户端 UI/测试范围内，不新增模块或能力。

### 允许修改的文件

| File | Planned Action | Responsibility |
| --- | --- | --- |
| `docs/plans/2026-12-11-codex-search-window-and-icon-parity-implementation-plan.md` | Add / 后续 Modify | 计划、Changed Files Tracking、Execution Log、Plan Adjustment。 |
| `src/chrome.js` | Modify | 窗口组件、局部键盘/焦点处理、入口状态与互斥/保活；build 会在 `src/client.js` 之前拼接它，不能直接引用后置定义。 |
| `src/client.js` | Modify | 原 WorkspaceTree 搜索呈现、快捷操作复用、行操作交接，并提供 chrome 可调用的窗口工厂/后置定义，确保生成 bundle 的词法顺序成立。 |
| `src/style.css` | Modify | 搜索窗口局部几何/主题和入口20px规则。 |
| `scripts/test-client.mjs` | Modify | 输入法/浏览器主流程、互斥、焦点、图标几何和 fixture 数据。 |
| `scripts/test-sidebar-recents.mjs` | Modify | 搜索模式、目录能力、去重、归档、状态和默认20条的契约。 |
| `scripts/test-theme.mjs` | Modify | 生成CSS中窗口和局部尺寸规则，保留通用16px边界。 |
| `lib/client.js` | Modify（generated） | `npm run build` 产物。 |

### 已确认无需修改的重要位置

- `src/notifications.js`、`src/notifications-host.mjs`、`src/host.mjs`、`src/notifications/toast.ps1`：只运行回归，不改通知触发、持久化、预览、系统通道或 retention。
- `src/skills.js`/`src/skills.css`：技能搜索维持14px，不改。
- `src/navigation.js`、`src/header.css`：不加全局键位，不改页面历史或标题文件夹。
- `assets/icons.json`、`assets/tokens.css`、`THIRD_PARTY_NOTICES.md`：复用现有搜索路径、通知资产和 `--cx-icon-lg`，无需资产来源更新。
- `scripts/build.mjs`、`package.json`、`cordis.patch.yml`、locale、安装器：不改。
- 历史 `codex-icon-size-and-alignment` worktree/plan：已被后续通用16px调整收窄，不能当作当前源码覆盖来源。
- `.investigation/codex-search-window-reference.png` 与旧 `docs/testing/2026-10-24` 图：只读参考，不纳入发行资产或新的验收证据。

---

## 3. Implementation Steps

### Step 1: 建立失败测试与执行基线

#### Target

- Modify: `scripts/test-client.mjs` — `loadClientExports`、`archiveSettingsBrowser` 和搜索/通知互斥用例。
- Modify: `scripts/test-sidebar-recents.mjs` — 现有 `fixture/render/rows/all` 夹具。
- Modify: `scripts/test-theme.mjs` — 生成CSS契约。
- Modify: 本计划的 Changed Files Tracking / Execution Log。

#### Current Behavior

- 现有浏览器用例 `sidebar notifications opens without marking read and keeps sidebar overlays exclusive` 直接查找内联 textbox“搜索标题或项目”，没有独立搜索 dialog 断言。
- `test-sidebar-recents` 已覆盖标题变更、归档、项目去重、搜索命中分页之外的会话和目录选择，不覆盖窗口呈现分支。
- `test-theme` 固定通用按钮 SVG 为16px、铃铛 paint 和6px未读点；没有搜索入口局部20px和窗口CSS契约。

#### Change

- [ ] 执行前运行 `git status --short --branch`、`git log -1 --oneline`、`git diff --name-status`，确认是否存在并发改动；记录真实执行基线。
- [ ] 在批准的执行位置按 `using-git-worktrees` 建立隔离工作树，不夹带其他未提交源码。不要提交、合并或安装。
- [ ] 先执行当前基线测试，记录已有失败和浏览器 skip；不把既有问题改进本需求。
- [ ] 在 `test-sidebar-recents.mjs` 追加如下纯组件契约。沿用现有夹具，不复制搜索算法：

```js
test('search window reuses the complete catalog and keeps normal sidebar state', async () => {
  const f = await fixture();
  const before = ids(recent(f.render()));
  const matches = f.render({ searchDialog: true, searchKind: 'chats', query: ' ALPHA ' });
  assert.deepEqual(ids(rows(matches)), ['a']);
  assert.equal(all(matches, n => n.props['data-dsc-search-results'] !== undefined).length, 1);
  assert.equal(all(matches, n => n.props.className === 'dsc-tree-tools').length, 0);
  assert.deepEqual(ids(recent(f.render())), before);
});

test('search window exposes only supported action and chat groups', async () => {
  const f = await fixture();
  const allResults = f.render({ searchDialog: true, searchKind: 'all', query: '' });
  assert.deepEqual(
    all(allResults, n => n.props['data-dsc-search-action']).map(n => n.props['data-dsc-search-action']),
    ['new-chat', 'open-folder']
  );
  const actionResults = f.render({ searchDialog: true, searchKind: 'actions', query: '新聊天' });
  assert.equal(rows(actionResults).length, 0);
  assert.deepEqual(
    all(actionResults, n => n.props['data-dsc-search-action']).map(n => n.props['data-dsc-search-action']),
    ['new-chat']
  );
  const chats = f.render({ searchDialog: true, searchKind: 'chats', query: '' });
  assert.equal(all(chats, n => n.props['data-dsc-search-action']).length, 0);
});

test('search window limits initial recent rows but not a real query', async () => {
  const sessions = Array.from({ length: 25 }, (_, index) => ({
    id: 'search-' + index, title: 'Search chat ' + index, updatedAt: index
  }));
  const f = await fixture({ sessions });
  assert.equal(rows(f.render({ searchDialog: true, searchKind: 'chats', query: '   ' })).length, 20);
  assert.deepEqual(ids(rows(f.render({ searchDialog: true, searchKind: 'chats', query: 'Search chat 0' }))), ['search-0']);
});
```

- [ ] 在 `test-theme.mjs` 追加局部契约（该文件已有 `readFile`）：

```js
test('search window styles keep large entry icons local', async () => {
  const bundle = await readFile(new URL('../lib/client.js', import.meta.url), 'utf8');
  const hit = bundle.match(/const CSS_TEXT = ("(?:\\.|[^"\\])*");/);
  assert.ok(hit, 'generated CSS_TEXT must be present');
  const css = JSON.parse(hit[1]);
  assert.match(css, /\.dsc-icon-button > svg\s*\{[^}]*width:\s*16px[^}]*height:\s*16px/);
  assert.match(css, /\.dsc-sidebar__header-actions \.dsc-search-trigger > svg\s*\{[^}]*width:\s*var\(--cx-icon-lg,\s*20px\)[^}]*height:\s*var\(--cx-icon-lg,\s*20px\)/);
  assert.match(css, /\.dsc-modal\.dsc-search-overlay\s*\{[^}]*z-index:\s*9999/);
  assert.match(css, /\.dsc-modal__panel\.dsc-search-dialog\s*\{[^}]*width:\s*min\(520px,\s*92vw,\s*100%\)/);
  assert.match(css, /\.dsc-search-dialog[^}]*backdrop-filter:\s*none/);
  assert.match(css, /\.dsc-search-categories/);
});
```

- [ ] 在 `test-client.mjs` 增加输入法和窗口浏览器用例；完整的浏览器契约见 Step 5。此时新增用例应因 dialog/helper/局部CSS不存在失败，而非因为 import 或夹具错误。
- [ ] `archiveSettingsBrowser` 的现有 fixture 增加最小的 `startSession/pickDirectory/workspaces.create/openWorkspace` 记录及可控取消/拒绝结果；只给搜索测试使用，不改变通知既有记录。完整 fixture 接口见 Step 5。
- [ ] 每次首次修改一个文件，立即在 §4 登记；执行完成后记录 Step 1 的实际 Red 结果。

#### Reason

先锁定窗口形态、支持能力和“不影响普通侧栏/全局图标”的边界，避免先做视觉再遗漏真实操作或宿主语义。

#### Risk

- 当前浏览器环境变量未设置，相关用例会 skip；纯组件/CSS测试必须给出真实 Red，不能拿 skip 当失败证明。
- 新增 DOM 标记只用于自有窗口，不能把普通会话行去重或归档规则改掉。
- 当前基线与齿轮计划共享测试文件；不可用旧版本整个文件覆盖。

#### Verification

```bash
node --test scripts/test-theme.mjs scripts/test-sidebar-recents.mjs scripts/test-icon-assets.mjs
node --test --test-name-pattern='search window|sidebar notifications opens without' scripts/test-client.mjs
```

预期：旧用例基线记录清楚；新增契约在源码修改前因缺少搜索窗口实现/局部20px规则而失败。若浏览器环境不可用，仅记录 skip，并在 Step 5 配好既有环境后验证。

---

### Step 2: 让现有 WorkspaceTree 提供搜索窗口内容与真实操作

#### Target

- Modify: `src/client.js::makeWorkspaceTree/WorkspaceTree`。
- 准确锚点：函数参数约1408–1410、匹配约1621–1642、`row()`约1774–1861、`openWorkspace/addWorkspace`约1863–1892、return约2080–2220。
- `scripts/build.mjs` 将 `src/chrome.js` 与 `src/client.js` 拼接进同一个 factory，且已有 `chrome.js` 在前面调用后置定义的 `makeWorkspaceTree`；因此 `SidebarSearchWindow` 可按 Step 3 放在 `chrome.js`，继续使用函数声明和同一 bundle 作用域，不添加 import/require 或循环模块依赖。
- 同步维护本计划和 Step 1 的相关测试。

#### Current Behavior

- query 由 SidebarChrome 传入；Tree 的 `visible` 同时服务普通列表和搜索。
- 搜索结果是普通行；空 query 不是搜索默认视图。
- 普通行点击归档结果仅恢复，非归档结果交给宿主打开。
- 添加 workspace 已有去重、native/browse 分支及错误反馈。

#### Change

- [ ] 只增加下列可选呈现参数，默认值让普通侧栏分支保持原样：

```js
searchDialog = false, searchKind = 'all', searchWindowId,
searchAnchor, searchInputRef, onSearchQueryChange,
onSearchKindChange, onSearchClose
```

- [ ] 保持现有 `memberships/ordered/visible` 算法不变。搜索窗口额外计算显示切片，不修改 `visible`：

```js
const searchChats = !searchDialog || searchKind !== 'actions';
const searchRows = searchText ? visible : visible.slice(0, SESSION_PAGE_SIZE);
const searchActions = [
  { id: 'new-chat', title: '新聊天', icon: 'pencil', run: () => run(() => {
    ctx.uiWorkspace.startSession();
    onNavigate?.();
  }) },
  { id: 'open-folder', title: '打开文件夹', icon: 'folder', run: addWorkspace }
].filter(item => !searchText || item.title.toLowerCase().includes(searchText));
```

以上声明放在 `addWorkspace` 定义之后、return之前，避免访问尚未初始化的闭包。

- [ ] 增加搜索专用内容 `searchBody`：操作区只在 kind 不是 chats 时出现；聊天区只在 kind 不是 actions 时出现。快捷操作使用普通 button、已有 Icon，不增加命令框架：

```js
const searchBody = searchDialog && h(React.Fragment, null,
  searchKind !== 'chats' && h('section', { 'aria-label': '快捷操作' },
    h('div', { className: 'dsc-search-group-title' }, '快捷操作'),
    searchActions.map(item => h('button', {
      key: item.id, type: 'button', className: 'dsc-search-command',
      'data-dsc-search-action': item.id,
      disabled: item.id === 'open-folder' && adding,
      onClick: item.run
    }, h(Icon, { name: item.icon }), h('span', null, item.title))),
    !searchActions.length && h('div', { className: 'dsc-empty' }, '没有匹配的操作')),
  searchKind !== 'actions' && h('section', { 'aria-label': '聊天' },
    h('div', { className: 'dsc-search-group-title' }, '聊天'),
    searchRows.map(session => row(session)))
);
```

- [ ] 在原 return 中做局部替换：
  - `return h('div', ...)` 改成 `const content = h('div', ...)`，尾部添加本步骤下方的 return；不重排现有菜单、hover、编辑/归档窗口。
  - 根节点仍是 `.dsc-ui.dsc-workspaces`，仅搜索模式再加 `.dsc-search-results` 和 `data-dsc-search-results`。
  - `query || flatGrouping ? projectHeading : null` 改为 `!searchDialog && (query || flatGrouping) ? projectHeading : null`。
  - `.dsc-tree-scroll` 内原先 `query ? ...` 的分支前插入 `searchDialog ? searchBody :`；普通分组分支原样保留。
  - 由于 `SidebarSearchWindow` 是 `chrome.js` 中的函数声明且与 `WorkspaceTree` 在 build 后处于同一 factory 作用域，Tree 可以调用它；不要在 `client.js` 增加 `require`、动态模块加载或第二个 Portal 工厂。
  - 两条聊天 empty/loading 条件加 `searchChats &&`；搜索模式空结果文案为“没有匹配的对话”，不显示“选择项目，开始新对话”。
  - 原 `workspace.picker` factory 挂载和 onPick/onClose 不移除，不直接调用 `pickDirectory` 代替 browse 分支。

- [ ] 搜索模式下 `row()` 只增加局部展示：`data-dsc-search-session`、聊天图标和可收缩的首项目名称；运行/等待/未读状态、actions、menu和hover回调保留。普通模式不增加这些节点。
- [ ] 将会话主按钮 onClick 提取到一个**只在 searchDialog 为真时使用**的内部闭包，普通分支保留原逻辑：

```js
const selectSearchSession = session => run(async () => {
  const id = session.sessionId;
  const latest = ctx.sessions.list.getSnapshot();
  if (!latest.byId[id]) throw new Error('目标会话已不存在');
  const isArchived = ctx.workspaces.list.getSnapshot().archivedSessionIds.includes(id);
  if (isArchived) await ctx.uiWorkspace.unarchiveSession(id);
  else ctx.uiWorkspace.openSession(id);
  onNavigate?.();
});
```

声明放在 `row()` 之前；按钮使用 `searchDialog ? selectSearchSession(s) : 原有点击逻辑`。不要追加归档后的 openSession，也不要等待非 Promise 的 openSession。

- [ ] 把唯一的内容交给 Step 3 的窗口组件，保持 Tree 自身挂载位置和 React 状态不变：

```js
return searchDialog ? h(SidebarSearchWindow, {
  id: searchWindowId, query, kind: searchKind,
  inputRef: searchInputRef, anchor: searchAnchor,
  onQueryChange: onSearchQueryChange,
  onKindChange: onSearchKindChange, onClose: onSearchClose,
  archive,
  suspended: Boolean(workspacePickerOpen || adding || editing || removing || renaming)
}, content) : content;
```

- [ ] `openWorkspace()` 的 `onNavigate` 在 await 成功之后调用，继续用于普通侧栏和搜索。目录取消/异常不额外调用 onNavigate；`addPending`、`adding`、factory 的权限/错误分支不重写。
- [ ] operation 的 onNavigate 由 SidebarChrome 捕获当前搜索 occurrence；旧异步操作不能关闭后来重新打开的搜索。不要把捕获的回调替换为永远读取最新 handler 的 ref。

#### Reason

窗口需要新的默认视图和快捷操作，但数据、会话操作及目录选择已经在 Tree 中完整存在。复用闭包比拆分或复制搜索服务更小，也能保留普通侧栏的局部展开/分页状态。

#### Risk

- `row()` 还拥有独立 body Portal，不能因换容器漏掉菜单/hover/归档确认。
- 有归档、同步异常或旧目录回调时，错误不能伪装为成功关闭。
- 默认最近切片只影响窗口，不得改变普通 recentLimit/projectLimits 或查询的完整目录。
- 若 `startSession`、browse picker 或返回值在实装宿主不成立，暂停更新 Plan Adjustment，不改宿主或另建接口。

#### Verification

- 定向纯组件测试通过：all/actions/chats、20条默认视图、有效查询完整目录、归档模式、多项目去重、目录取消/错误。
- 原项目展开、最近分页、置顶、归档及排序测试全部通过。
- Step 3 完成前不声称完整 UI 可用；此步骤与窗口组件一起构建验收。

---

### Step 3: 创建 Portal 窗口并连接入口、焦点和侧栏生命周期

#### Target

- Modify: `src/chrome.js` — 新增 `searchWindowKeyDown`、`SidebarSearchWindow`；修改 `makeSidebarChrome`。
- 不修改 `PrototypeIcon`、`makeNavigationRail`、通知 source 或宿主 API。

#### Current Behavior

- 输入只在 `shown && searchOpen && category === 'home'` 时聚焦。
- `clearSearch/closeSearch` 只关闭内联框。
- 浮动侧栏的 outside/blur/leave 逻辑不知道独立搜索窗口。
- 搜索按钮没有 dialog 的 `aria-haspopup/controls`。

#### Change

- [ ] 增加局部键盘函数；Portal 子菜单不在 panel DOM 内，所以先判断 `contains`，不拦截子菜单或子窗事件：

```js
function searchWindowKeyDown(event, close, composing = false, suspended = false) {
  const panel = event.currentTarget;
  if (event.defaultPrevented || suspended || !panel.contains(event.target)) return;
  const native = event.nativeEvent || event;
  const ime = composing || native.isComposing || native.keyCode === 229;
  if (ime && ['Enter', 'Escape', 'ArrowDown', 'ArrowUp'].includes(event.key)) {
    event.preventDefault();
    event.stopPropagation();
    return;
  }
  if (hasBlockingWindow(panel.ownerDocument, panel)) return;
  if (event.key === 'Escape' || event.key === 'Tab') {
    windowFormKeyDown(event, close, composing);
    return;
  }
  const input = event.target.matches('[data-dsc-search-input]');
  const result = event.target.matches('[data-dsc-search-action], .dsc-thread-main');
  if (!input && !result) return;
  const items = Array.from(panel.querySelectorAll('[data-dsc-search-action], .dsc-thread-main'))
    .filter(archiveFocusAvailable);
  if (event.key === 'Enter' && input) {
    event.preventDefault();
    event.stopPropagation();
    if (!native.repeat) items[0]?.click();
    return;
  }
  if (!['ArrowDown', 'ArrowUp'].includes(event.key) || !items.length) return;
  event.preventDefault();
  event.stopPropagation();
  const index = items.indexOf(panel.ownerDocument.activeElement);
  const next = index < 0 ? (event.key === 'ArrowDown' ? 0 : items.length - 1)
    : (index + (event.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length;
  items[next].focus({ preventScroll: true });
}
```

- [ ] 新增 `SidebarSearchWindow`，所有窗口状态仍是局部 hooks；不添加全局 keyboard listener、快捷键或 store：

```js
function SidebarSearchWindow({
  id, query, kind, inputRef, anchor, onQueryChange,
  onKindChange, onClose, archive, suspended, children
}) {
  const panel = useRef(null);
  const composing = useRef(false);
  const restore = useRef(false);
  const confirmation = useSyncExternalStore(
    useCallback(fn => archive.confirmation.subscribe(fn), [archive.confirmation]),
    useCallback(() => archive.confirmation.getSnapshot(), [archive.confirmation]),
    useCallback(() => archive.confirmation.getSnapshot(), [archive.confirmation])
  );
  const blocked = suspended || Boolean(confirmation);
  const close = () => {
    const node = panel.current;
    if (blocked || !node || hasBlockingWindow(node.ownerDocument, node)) return;
    restore.current = true;
    onClose();
  };
  useLayoutEffect(() => {
    const node = panel.current;
    if (!blocked && node && !hasBlockingWindow(node.ownerDocument, node)) {
      const active = node.ownerDocument.activeElement;
      if (active === node.ownerDocument.body || !node.contains(active)) inputRef.current?.focus();
    }
  }, [blocked, inputRef]);
  useLayoutEffect(() => {
    const doc = panel.current?.ownerDocument;
    return () => {
      if (restore.current && doc) queueMicrotask(() =>
        restoreWindowFormFocus(doc, { opener: anchor.current }));
    };
  }, [anchor]);
  return createPortal(h('div', {
    className: 'dsc-ui dsc-modal dsc-search-overlay', 'data-dsc-search-overlay': ''
  },
    h('div', { className: 'dsc-modal__mask', 'aria-hidden': true,
      onMouseDown: event => event.preventDefault(), onClick: close }),
    h('div', { ref: panel, id, tabIndex: -1,
      className: 'dsc-modal__panel dsc-search-dialog', role: 'dialog',
      'aria-modal': blocked ? undefined : true,
      'aria-labelledby': id + '-title', 'aria-describedby': id + '-description',
      onKeyDown: event => searchWindowKeyDown(event, close, composing.current, blocked) },
      h('h2', { id: id + '-title', className: 'dsc-search-sr-only' }, '搜索对话与项目'),
      h('p', { id: id + '-description', className: 'dsc-search-sr-only' },
        '搜索会话标题或首个关联项目名称，可选择新聊天或打开文件夹。'),
      h('div', { className: 'dsc-search-input-row' },
        h('input', { ref: inputRef, type: 'search', value: query,
          'data-dsc-search-input': '', 'aria-label': '搜索标题或项目',
          placeholder: '搜索对话与项目', autoComplete: 'off',
          onChange: event => onQueryChange(event.target.value),
          ...windowFormComposition(composing) }),
        h('button', { type: 'button', className: 'dsc-search-close',
          'aria-label': '关闭搜索', onClick: close }, h(Icon, { name: 'close' }))),
      children,
      h('div', { className: 'dsc-search-categories', role: 'group', 'aria-label': '搜索分类' },
        [['all', '全部'], ['actions', '操作'], ['chats', '聊天']].map(([value, title]) =>
          h('button', { key: value, type: 'button', 'aria-pressed': value === kind,
            onClick: () => onKindChange(value) }, title)))))
  ), document.body);
}
```

该组件复用现有表单焦点模式。只有本组件的取消动作把 `restore.current` 设为 true；导航或其他入口替换窗口时不强制回焦。子窗挂载先移除父搜索的 aria-modal 声明，解除父窗口键盘处理，避免 `hasBlockingWindow` 阻止子窗聚焦。

- [ ] SidebarChrome 新增 `searchKind='all'`、`searchWindowId=useId()` 和 `searchOccurrence=useRef(0)`；沿用现有 `query/search/searchAnchor`。
- [ ] 清理函数重置 query/kind 并递增 occurrence；打开函数每次递增 occurrence。保持 `sidebar.show('home') / pick(null)` 的已有语义，不顺带把搜索改成不导航的全局功能。
- [ ] 修改搜索按钮：增加 `.dsc-search-trigger`、`aria-haspopup='dialog'`、打开时 `aria-controls=searchWindowId`；`aria-expanded` 只反映窗口实际可见性。
- [ ] 删除当前 `.dsc-search.dsc-sidebar-search` 的渲染，但不改通用 Icon 默认 size。
- [ ] 不在 body 另外挂一个 Tree；原 `h(Tree, ...)` 位置不变，增加窗口参数。窗口内的 onNavigate 捕获本次 occurrence，忽略旧请求：

```js
const searchVisible = searchOpen && shown && category === 'home';
const occurrence = searchOccurrence.current;
const onTreeNavigate = searchVisible ? () => {
  if (occurrence !== searchOccurrence.current) return;
  clearSearch();
  sidebar.hide();
} : sidebar.hide;
```

传入 `searchDialog: searchVisible`、`searchKind`、id/ref、setQuery/setSearchKind、clearSearch 和 onTreeNavigate。普通 Tree 默认参数和菜单回调仍保留。

- [ ] 不再让旧 `useEffect` 在每次 shown/category 变化时抢输入焦点；聚焦由窗口组件在挂载或子层释放时处理。窗口初次可见后若 home Tree 因分类切换/侧栏真实隐藏卸载，清理搜索状态，不在别的分类残留 expanded 状态。
- [ ] 保活及退出的具体规则：
  - 搜索可见时调用 `sidebar.hold()`；`leaveShell` 和命令菜单释放逻辑不在此时调用 leave。
  - 浮动侧栏 outside/escape 不再处理搜索窗口会话；遮罩/Escape交给窗口本身，避免同次再收起侧栏。
  - 搜索打开时 window blur 不清搜索、不隐藏其浮动 home；这使 native picker 和暂时失去窗口焦点后仍可继续。通知在非搜索路径的 blur 行为原样保留。
  - 通知和视图入口仍先调用 clearSearch；搜索打开先清通知/视图。
  - 不改变 `createSidebarPresentation` 的 timers 或 store 结构，仅在 SidebarChrome 当前使用点增加搜索保活判断。
- [ ] 子菜单/显式子窗验证：搜索窗低于现有菜单/表单的 z-index，body Portal 的会话菜单捕获 Escape 后不关闭父窗；重命名、归档确认、目录选择期间 `blocked` 为真，结束后重新聚焦仍存在的查询。

#### Reason

独立窗口需要明确的 DOM/focus 生命周期。把窗口呈现和局部键盘放在 chrome、数据和真实动作留在 Tree，可以最小化模块耦合，并避免新增宿主接口或第二个列表实例。

#### Risk

- React 事件沿 Portal 的逻辑祖先传播；若只依据 DOM outside 关闭，会错误隐藏浮动侧栏。
- 原 body Portal 菜单、归档确认和显式表单有自己的焦点/键盘；父窗口不能抢占。
- occurrence 必须在 clear/open 时更新，否则迟到的 unarchive/openWorkspace 回调可能关闭新窗口。
- 常驻态打开搜索仍有原有 `pick(null)` 行为；本需求不顺带重定义主面板历史。
- 如果实装宿主的窗口焦点模式与现有表单行为不同，先提交 Plan Adjustment，不叠加另一套全局 focus trap。

#### Verification

```bash
npm run build
node --test scripts/test-sidebar-recents.mjs
node --test --test-name-pattern='search window|sidebar notifications opens without' scripts/test-client.mjs
```

预期：Tree契约转 Green；具备浏览器环境时打开、IME、关闭、回焦、旧请求和浮动侧栏用例通过；无浏览器环境时记录未验证项，不宣称交互完成。

---

### Step 4: 完成局部窗口视觉和入口20px规则

#### Target

- Modify: `src/style.css`。
- 只新增/移除搜索专用样式；现有通用 icon、modal、sidebar、通知和其他窗口规则不改。

#### Current Behavior

- 内联搜索专用32px规则用于防止侧栏伸展。
- 搜索 SVG命中通用16px规则；通知通过包装层保留20px。
- `.dsc-modal` 的层级11000适合显式表单；会话菜单和hover已有独立body Portal，搜索窗不能盖住它们。

#### Change

- [ ] 将入口覆盖放在通用 `.dsc-icon-button > svg` 规则后，使用更具体的自有选择器：

```css
.dsc-sidebar__header-actions .dsc-search-trigger > svg {
  width: var(--cx-icon-lg, 20px);
  height: var(--cx-icon-lg, 20px);
}
```

- [ ] 删除仅服务旧内联搜索的 `.dsc-search.dsc-sidebar-search` 和 `.dsc-sidebar-search button` 系列规则；保留通用 `.dsc-search`，不扩大清理范围。
- [ ] 在 modal样式区域之后新增局部窗口样式，以以下代码为起点，所有视觉校准限定这些选择器：

```css
.dsc-modal.dsc-search-overlay {
  z-index: 9999;
  box-sizing: border-box;
  overscroll-behavior: contain;
  -webkit-app-region: no-drag;
}
.dsc-modal__panel.dsc-search-dialog {
  box-sizing: border-box;
  min-width: 0;
  width: min(520px, 92vw, 100%);
  max-height: calc(100vh - 48px);
  max-height: calc(100dvh - 48px);
  padding: 0;
  overflow: hidden;
  border-radius: var(--cx-radius-2xl);
  background: var(--cx-popover-fill);
  backdrop-filter: none;
  font: 14px/20px var(--cx-font-sans);
}
@supports (corner-shape: superellipse(1.5)) {
  .dsc-modal__panel.dsc-search-dialog {
    border-radius: calc(var(--cx-radius-2xl) * 1.25);
    corner-shape: superellipse(1.5);
  }
}
.dsc-search-sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
  border: 0;
}
.dsc-search-input-row {
  display: flex;
  align-items: center;
  flex: none;
  gap: 8px;
  min-height: 50px;
  padding: 0 12px 0 16px;
  border-bottom: 1px solid var(--cx-border-l2);
}
.dsc-search-input-row input {
  flex: 1;
  min-width: 0;
  width: 100%;
  height: 48px;
  border: 0;
  outline: none;
  background: none;
  color: var(--cx-text);
  font: inherit;
}
.dsc-search-input-row input::placeholder { color: var(--cx-text-3); }
.dsc-search-close {
  display: grid;
  place-items: center;
  flex: none;
  width: 24px;
  height: 24px;
  border-radius: var(--cx-radius-sm);
  color: var(--cx-text-3);
}
.dsc-search-close > svg { width: 16px; height: 16px; }
.dsc-search-close:hover { background: var(--cx-hover); color: var(--cx-text); }
.dsc-search-dialog .dsc-search-results {
  display: flex;
  flex-direction: column;
  flex: 1 1 auto;
  min-height: 0;
  min-width: 0;
  max-height: 440px;
  overflow: hidden;
}
.dsc-search-results > .dsc-tree-scroll {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  overflow-x: hidden;
  padding: 4px;
  overscroll-behavior: contain;
}
.dsc-search-group-title {
  padding: 6px 12px 4px;
  color: var(--cx-text-3);
  font-size: 12px;
  line-height: 18px;
}
.dsc-search-command {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  min-height: 31px;
  padding: 5px 12px;
  border-radius: var(--cx-radius-md);
  text-align: left;
}
.dsc-search-command > svg { flex: none; width: 16px; height: 16px; }
.dsc-search-command:hover, .dsc-search-command:focus-visible {
  background: var(--cx-hover);
  color: var(--cx-text);
}
.dsc-search-results .dsc-thread { min-height: 31px; }
.dsc-search-results .dsc-thread-main { min-width: 0; }
.dsc-search-results .dsc-search-workspace {
  flex: 0 1 100px;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: var(--cx-text-3);
  font-size: 12px;
}
.dsc-search-categories {
  display: flex;
  align-items: center;
  flex: none;
  flex-wrap: wrap;
  gap: 4px;
  padding: 6px;
  border-top: 1px solid var(--cx-border-l2);
}
.dsc-search-categories button {
  min-height: 28px;
  padding: 4px 12px;
  border-radius: var(--cx-radius-md);
  color: var(--cx-text-3);
}
.dsc-search-categories button:hover,
.dsc-search-categories button[aria-pressed=true] {
  background: var(--cx-hover);
  color: var(--cx-text);
}
.dsc-search-dialog button:focus-visible {
  outline: 2px solid var(--cx-focus);
  outline-offset: -2px;
}
```

- [ ] 面板背景和阴影直接复用 `.dsc-modal__panel`/`--cx-shadow-2xl`。不复制设计站 root token，不给搜索面板加入 blur。
- [ ] 窗口层级9999低于现有会话menu/hover与11000显式表单；若当前实装host菜单层级不同，仅校准搜索覆盖层，不全局抬高菜单。
- [ ] 浅深色均读取既有 color token；不新增全局颜色、不用 filter 改 SVG或图片。
- [ ] 保留现有 reduced-motion 范围；不新增必须播放的窗口动画。
- [ ] 视觉校准只允许调整新的搜索选择器的间距、行高、圆角、可用高度和可收缩元信息；按钮热区、全局尺寸、通知paint和Sidebar几何不变。

#### Reason

新的窗口不再受旧侧栏 flex/stretch 约束；局部20px覆盖能解决搜索入口大小差异，不重演全局图标改动。

#### Risk

- `.dsc-ui button/input` 的通用重置和旧 `.dsc-workspaces` 布局可能影响新窗口，必须看 computed styles，而非仅源码CSS。
- row动作仍需右侧空间，项目元信息必须先收缩，不能挤掉标题、状态或actions。
- 与齿轮计划都改 CSS；任何构建前都要检查输入，不复制其整个style文件。

#### Verification

```bash
npm run build
node --test scripts/test-theme.mjs scripts/test-icon-assets.mjs
```

预期：CSS契约Green；通用16px、通知20px/6px点契约不变；Step 5实测窗口、20pxSVG和中心差。

---

### Step 5: 完成交互、关联流程和视觉回归

#### Target

- Modify: `scripts/test-client.mjs`、`scripts/test-sidebar-recents.mjs`、`scripts/test-theme.mjs`，只补足本需求测试。
- Modify: 本计划验证记录。

#### Current Behavior

- 现有ASAR/browser夹具可验证真实宿主React/primitives和当前生成bundle。
- 搜索/通知互斥测试还依赖旧内联框；部分浏览器用例在环境缺失时skip。

#### Change

- [ ] `archiveSettingsBrowser` 的搜索fixture最小接口：

```js
window.searchNewChatCalls = 0;
window.searchDirectoryCalls = 0;
window.searchWorkspaceCalls = [];
ctx.uiWorkspace.startSession = () => {
  window.searchNewChatCalls++;
  ctx.layout.selectPanel(null);
};
ctx.uiWorkspace.pickDirectory = async () => {
  window.searchDirectoryCalls++;
  if (window.searchDirectoryError) throw new Error(window.searchDirectoryError);
  if (window.holdSearchDirectory) return new Promise(resolve => {
    window.finishSearchDirectory = resolve;
  });
  return window.searchDirectoryPath ?? null;
};
ctx.workspaces.create = async input => {
  window.searchWorkspaceCalls.push(['create', input]);
  return { workspaceId: 'search-workspace' };
};
ctx.uiWorkspace.openWorkspace = async id => {
  window.searchWorkspaceCalls.push(['open', id]);
};
```

位置放在fixture的ctx构造之后；保持现有notification导航、archive记录和实际目录API调用签名。browse模式仍由`renderFactorySlot('workspace.picker')`夹具验证，不伪装成native模式。

- [ ] 新增独立浏览器用例，沿用现有skip条件和`archiveSettingsBrowser(t)`：

```js
test('search window opens as a dialog and cancels with restored focus', { skip: modelPickerBrowserSkip }, async t => {
  const { page, errors } = await archiveSettingsBrowser(t);
  const trigger = page.getByRole('button', { name: '搜索对话与项目', exact: true });
  await trigger.click();
  const dialog = page.getByRole('dialog', { name: '搜索对话与项目', exact: true });
  await dialog.waitFor();
  const input = dialog.getByRole('searchbox', { name: '搜索标题或项目' });
  assert.equal(await input.evaluate(node => node === document.activeElement), true);
  assert.equal(await trigger.getAttribute('aria-haspopup'), 'dialog');
  assert.equal(await trigger.getAttribute('aria-controls'), await dialog.getAttribute('id'));
  assert.equal(await page.locator('.dsc-sidebar-search').count(), 0);
  assert.equal(await page.locator('[data-dsc-search-results]').count(), 1);
  assert.equal(await page.locator('.dsc-workspaces').count(), 1);
  assert.deepEqual(await dialog.getByRole('group', { name: '搜索分类' }).getByRole('button').allTextContents(), ['全部', '操作', '聊天']);
  await input.fill('没有任何匹配的搜索词');
  await dialog.getByText('没有匹配的对话', { exact: true }).waitFor();
  await page.keyboard.press('Escape');
  await dialog.waitFor({ state: 'detached' });
  assert.equal(await trigger.evaluate(node => node === document.activeElement), true);
  await trigger.click();
  await dialog.waitFor();
  assert.equal(await input.inputValue(), '');
  await dialog.getByRole('button', { name: '关闭搜索' }).click();
  await dialog.waitFor({ state: 'detached' });
  assert.deepEqual(errors, []);
});

test('search window uses real chat and folder actions', { skip: modelPickerBrowserSkip }, async t => {
  const { page, errors } = await archiveSettingsBrowser(t);
  const trigger = page.getByRole('button', { name: '搜索对话与项目', exact: true });
  await trigger.click();
  const dialog = page.getByRole('dialog', { name: '搜索对话与项目', exact: true });
  await dialog.waitFor();
  await dialog.locator('[data-dsc-search-action="new-chat"]').click();
  await dialog.waitFor({ state: 'detached' });
  assert.equal(await page.evaluate(() => window.searchNewChatCalls), 1);
  await trigger.click();
  await dialog.waitFor();
  await dialog.locator('[data-dsc-search-action="open-folder"]').click();
  assert.equal(await page.evaluate(() => window.searchDirectoryCalls), 1);
  assert.equal(await dialog.isVisible(), true, 'native cancellation keeps the search window');
  await page.evaluate(() => { window.searchDirectoryPath = 'C:/search-example'; });
  await dialog.locator('[data-dsc-search-action="open-folder"]').click();
  await dialog.waitFor({ state: 'detached' });
  assert.equal(await page.evaluate(() => window.searchWorkspaceCalls.at(-1)[1]), 'search-workspace');
  await trigger.click();
  await dialog.waitFor();
  await dialog.getByRole('searchbox', { name: '搜索标题或项目' }).fill('普通');
  await dialog.locator('[data-dsc-search-session="ordinary"] .dsc-thread-main').click();
  await dialog.waitFor({ state: 'detached' });
  assert.equal(await page.evaluate(() => window.notificationNavigation.at(-1)), 'ordinary');
  assert.deepEqual(errors, []);
});

test('search window entry matches the adjacent bell without resizing other icons', { skip: modelPickerBrowserSkip }, async t => {
  const { page, errors } = await archiveSettingsBrowser(t);
  const search = page.getByRole('button', { name: '搜索对话与项目', exact: true });
  const bell = page.getByRole('button', { name: /^通知(?:，|$)/ });
  await bell.waitFor();
  const [s, b, si, bi] = await Promise.all([
    search.boundingBox(), bell.boundingBox(), search.locator('svg').boundingBox(), bell.locator('svg').boundingBox()
  ]);
  assert.deepEqual([s.width, s.height, b.width, b.height], [24, 24, 24, 24]);
  assert.deepEqual([si.width, si.height, bi.width, bi.height], [20, 20, 20, 20]);
  assert.ok(Math.abs(si.y + si.height / 2 - bi.y - bi.height / 2) <= 1);
  assert.ok(Math.abs(si.x + si.width / 2 - s.x - s.width / 2) <= 1);
  assert.ok(Math.abs(bi.x + bi.width / 2 - b.x - b.width / 2) <= 1);
  assert.deepEqual(errors, []);
});
```

- [ ] 更新旧互斥测试：先查找搜索dialog内的searchbox，不再以“可直接点击遮挡后的bell”为目标。
  - 通知打开 → 搜索入口：通知关闭、搜索窗口出现。
  - 搜索窗口关闭 → 通知入口：通知出现、searchExpanded为false。
  - 程序化触发已存在的入口行为时，确认clearSearch仍使两者不会同开；不将点击穿透遮罩作为验收。
  - 视图菜单互斥和打开通知不标读原断言继续保留。
- [ ] 增加IME契约：compositionstart后Enter/229不执行动作；compositionend后显式Enter可执行一次；repeat Enter不重复执行。通过`searchWindowKeyDown`纯事件和真实浏览器各测一次。
- [ ] 增加子层流程：Shift+F10打开会话菜单、Escape只关菜单；重命名/归档确认/目录picker打开父窗不抢焦点，取消子窗后查询仍保留；pin/archive及状态提示保持现有语义。
- [ ] 增加迟到回调：挂起归档恢复或workspace打开，关闭旧搜索并重新打开，完成旧Promise；新窗口不得被旧onNavigate关闭。
- [ ] 增加浮动侧栏：preview home打开、移动到dialog/遮罩、blur再focus、native picker取消、Escape及分类切换；没有额外侧栏开合或残留expanded。
- [ ] 对`test-sidebar-recents`补充searchDialog下的归档only/show/default、重命名、blank/subagent、多归属去重、首项目名称匹配及目录拒绝；普通模式测试必须仍通过。
- [ ] 有效浏览器环境使用现有环境入口，不添加依赖：`DSH_ASAR`、`DSC_PLAYWRIGHT_PATH`（或`CODEX_PLAYWRIGHT_MODULE`）、`DSH_BROWSER_EXECUTABLE`。只使用实际存在的路径，并在Execution Log记录环境和skip原因，不写死个人路径。
- [ ] 用同一DPI/应用缩放核对浅/深主题，至少900×660、390×640、900×360及deviceScaleFactor1/1.5。检查computed尺寸、文字溢出、底部可达、滚动区、focus、hover及reduced-motion；截图证据存放执行环境临时目录，避免把测试截图/个人会话内容加入发行资产。

#### Reason

窗口改动的风险不止主流程，还包括现有body Portal菜单、目录取消、旧异步请求、通知互斥和全局图标边界。回归要验证这些真实连接，而非只检查截图。

#### Risk

- ASAR/primitives版本不一致或浏览器缺失不能当作产品通过；如需要新增宿主适配文件，必须暂停。
- 原互斥用例模拟直接点击入口，新modal会遮挡背景，测试必须遵循真实UI，不用force click掩盖不可交互。
- 视觉只可对比同主题/缩放的可比部分；没有Windows同态证据时保留精度限制。

#### Verification

```bash
node --test scripts/test-theme.mjs scripts/test-sidebar-recents.mjs scripts/test-icon-assets.mjs
node --test --test-name-pattern='search window|sidebar notifications opens without' scripts/test-client.mjs
```

预期：定向纯组件/CSS/资产用例通过；具备环境时浏览器用例不skip且通过、pageerror为空。未执行的实机/DPI项在§5和Execution Log保持未勾选。

---

### Step 6: 同步生成产物、全量验证和结果记录

#### Target

- Generated Modify: `lib/client.js`。
- Modify: 本计划的Changed Files Tracking、Execution Log和Verification Checklist。
- 不改build脚本、package或发行归档。

#### Current Behavior

- build会重写多个lib文件，但本需求只应使client bundle产生变化。
- `npm test`包含全部客户端、通知、安装器、主题、导航和会话正文回归。
- 无独立lint/typecheck脚本。

#### Change

- [ ] 最终重读当前源码差异，确认只包含获批范围，且未带入齿轮等并发计划。
- [ ] 执行最终`npm run build`，确认`lib/client.js`来自当前src；其他lib如有变化立即查明，不能静默纳入范围。
- [ ] 运行定向测试、具备环境的浏览器测试，再运行完整`npm test`和`git diff --check`。
- [ ] 对比基线失败/skip，分别记录新失败、已有失败、环境skip；不写未经命令证明的“全部通过”。
- [ ] 维护实际修改文件列表，检查与允许范围一致；记录每个Step的Modified/Changes/Reason/Verification。
- [ ] 最终按用户要求输出Implementation Result，包含Changed Files、Completed Steps、Verification Result、Remaining Risks、Final Summary；不自动提交/合并/发布。

#### Reason

产物才是DSH实际加载的代码。必须验证源码与生成bundle一致、所有相关回归无新增失败，并给出可追溯的执行记录。

#### Risk

- 构建可能夹带并发源码或产生无关lib差异；出现时停止并说明，而不是从旧worktree覆盖文件。
- 全量测试可能有环境skip；最终报告必须区分“测试通过”和“视觉/实机未验证”。

#### Verification

```bash
npm run build
node --test scripts/test-theme.mjs scripts/test-sidebar-recents.mjs scripts/test-icon-assets.mjs
node --test --test-name-pattern='search window|sidebar notifications opens without' scripts/test-client.mjs
npm test
git diff --check
git status --short
git diff --stat
```

预期：build退出0；定向与全量测试无新增失败；有环境的浏览器契约通过；diff无whitespace错误；只有获批范围发生变化。

---

## 4. Changed Files Tracking

以下只记录**实际已经发生**的文件修改，不把计划范围伪装成已实施。每个文件第一次修改后立即追加记录，后续修改更新Reason；Action只用Add/Modify/Delete。

| File | Action | Change |
| ---- | ------ | ------ |
| `docs/plans/2026-12-11-codex-search-window-and-icon-parity-implementation-plan.md` | Add | 新增并完成正式执行计划、实际文件跟踪、验证清单和Step执行日志。 |
| `src/chrome.js` | Modify | 新增 `SidebarSearchWindow`/`searchWindowKeyDown`；搜索入口改为 dialog 控件；接入搜索分类、互斥、焦点恢复和浮动侧栏保活。 |
| `src/client.js` | Modify | `WorkspaceTree` 增加搜索窗口模式、受支持的快捷操作、20条初始结果、搜索行展示、真实会话/归档/目录/新聊天动作和迟到导航防护。 |
| `src/style.css` | Modify | 移除内联搜索样式；新增搜索窗口局部布局/主题样式和搜索入口20×20 SVG规则。 |
| `scripts/test-client.mjs` | Modify | 扩展真实DSH浏览器夹具并新增搜索窗口主流程、IME、浮动、归档、迟到导航、窄窗主题和图标几何用例。 |
| `scripts/test-sidebar-recents.mjs` | Modify | 新增搜索窗口目录过滤、支持分组和默认20条结果的组件契约。 |
| `scripts/test-theme.mjs` | Modify | 新增搜索入口局部20px和搜索窗口生成CSS契约。 |
| `lib/client.js` | Modify | 由 `npm run build` 重新生成，包含上述客户端源码与样式。 |

未修改 `.superpowers/` 临时SDD记录、`package.json`、`assets/icons.json`、通知Host或其他计划文件。

---

## 5. Verification Checklist

### 主流程

- [x] 常驻/浮动侧栏打开独立搜索dialog；只有一个Tree/结果集，无内联框。
- [x] 初始输入聚焦，空查询20条最近聊天，有效查询可命中完整目录。
- [x] 标题及首项目名称匹配、全空格/大小写/两端空格处理正确。
- [x] “全部 / 操作 / 聊天”只切换受支持内容，不出现文件/文本伪能力。
- [x] 新聊天、普通会话交接、归档恢复、打开workspace后关闭搜索。
- [x] 目录选择取消保持查询；异常路径沿用既有 `run` 错误反馈。
- [x] Escape、关闭按钮、遮罩关闭并清状态；取消路径回焦入口。

### 关联流程

- [x] 搜索、通知、视图菜单不同时打开；通知打开不标读、6px点不变。
- [x] 浮动侧栏不因Portal/blur或遮罩关闭错误隐藏搜索；既有浮动通知路径回归通过。
- [x] 搜索结果继续使用现有 `row()`，状态、置顶、归档、右键/Shift+F10、hover与子菜单代码路径保留。
- [ ] 重命名、归档确认、目录picker的焦点/Escape不被父窗抢占，返回保留查询。（实现有 `suspended`/`hasBlockingWindow` 防护；本轮未新增三类子窗的专门浏览器用例。）
- [x] 普通Tree的项目展开、recent/project limit、分组/排序测试无回归，搜索切换未另建Tree。
- [x] 旧异步操作不能关闭后来重新打开的搜索。
- [x] 搜索入口20px，通知20px，两者24px热区/中心不变；通用16px和技能14px边界保持不变。

### 边界情况

- [x] 无匹配、加载中、目录/项目错误沿用既有状态；空目录显示“暂无对话”。
- [x] blank/subagent排除，多个项目归属去重，归档default/show/only回归通过。
- [x] 30条搜索会话在390×360窗口内可滚动查询，分类保持可达。
- [x] 中文IME Enter/229不执行动作；结束后↑/↓与Enter可用；Tab沿用现有表单焦点循环。
- [x] 浅/深主题通过；390×360短窄窗口无外溢，搜索列表内部滚动。
- [ ] 同一Windows应用缩放下的逐像素/逐点视觉对照未执行；本轮使用真实DSH浏览器夹具和临时截图检查，不宣称与参考图逐像素一致。

### Test

- [x] 保存Coding前基线（654 tests / 419 pass / 235 skip / 0 fail），新增契约先真实Red后Green。
- [x] `node --test scripts/test-theme.mjs scripts/test-sidebar-recents.mjs scripts/test-icon-assets.mjs` 及相关定向套件通过。
- [x] 配置本机DSH ASAR、缓存Playwright和Edge后，9条搜索窗口/通知互斥浏览器用例全部通过。
- [x] `npm test`最终为666 tests / 423 pass / 0 fail / 243 skip；skip均来自显式环境门槛，不是失败。

### Build

- [x] `npm run build`退出0，生成 `lib/client.js`（1025536 bytes）并与源码一致。
- [x] 其他生成文件没有未经批准的差异。

### Lint

- [x] `git diff --check`通过。
- 独立lint：**N/A**，仓库没有lint脚本；不新增工具链，diff检查不冒充完整lint。

### Typecheck

- 独立typecheck：**N/A**，仓库没有typecheck脚本且本改动为JS/CSS。
- [x] build中的`new Script(output)`语法检查和实际测试通过；不将其称为TypeScript类型检查。

---

## Plan Adjustment

Coding期间没有新增范围或计划外文件，因此无需等待调整批准。

已记录的实现细节：`SidebarSearchWindow` 的 DOM id 使用单实例稳定值 `dsc-sidebar-search-window`，而不是计划示意中的 `useId()`；原因是现有轻量 React mock 不提供 `useId`，稳定 id 也足以满足单一侧栏实例的 `aria-controls`。该调整未改变接口、文件范围或行为。

---

## Execution Log

### Step 1 Completed

Modified:

- `scripts/test-sidebar-recents.mjs`
- `scripts/test-theme.mjs`

Changes:

- 先加入搜索窗口目录/分组/20条默认结果及局部CSS契约。
- 确认真实 Red：3个Tree契约失败、1个CSS契约失败，原因均为搜索窗口尚未实现。

Reason:

- 用失败测试锁定真实会话目录、受支持分组和局部图标边界。

Verification:

- `node --test --test-name-pattern='search window' scripts/test-sidebar-recents.mjs`：3 fail，符合预期。
- `node --test --test-name-pattern='search window styles' scripts/test-theme.mjs`：1 fail，符合预期。
- 浏览器旧用例在没有ASAR时按既有条件skip。

### Step 2 Completed

Modified:

- `src/client.js`
- `scripts/test-sidebar-recents.mjs`

Changes:

- `WorkspaceTree` 增加 `searchDialog/searchKind` 呈现参数。
- 搜索模式只渲染受支持的“新聊天/打开文件夹”和会话分组；无查询时最多20条最近聊天，真实查询仍使用完整 `visible`。
- 保留标题+首个项目名、blank/subagent排除、归档模式和多项目去重。
- 搜索行复用现有 `row()`，增加聊天图标/项目元信息、搜索动作与真实导航交接。
- 归档结果只恢复不自动打开；普通会话调用宿主 `openSession()`；目录继续复用 `addWorkspace()`。
- 增加搜索 occurrence 防护，迟到导航不能关闭后来重新打开的窗口。

Reason:

- 新窗口只改变呈现，不复制搜索服务和会话操作。

Verification:

- `test-sidebar-recents` 搜索窗口3个契约转为Green。
- 既有 recent/project/archive/drag/directory 测试全部通过。

### Step 3 Completed

Modified:

- `src/chrome.js`
- `src/client.js`

Changes:

- 新增 `SidebarSearchWindow` 与局部键盘处理；Portal、dialog ARIA、自动聚焦、Escape/遮罩/关闭按钮和焦点恢复接入。
- 输入法组合态阻止 Enter/Escape/方向键误动作；支持↑/↓、Enter、Tab/Shift+Tab。
- 搜索与通知/视图互斥；浮动侧栏在搜索打开时保持存活，window blur 不清搜索。
- 搜索入口增加 `aria-haspopup="dialog"`、`aria-controls` 和实际可见的 `aria-expanded`。

Reason:

- 用现有表单焦点/Portal模式承载独立窗口，不叠加新的全局焦点框架。

Verification:

- 搜索窗口打开/关闭/回焦、IME、浮动 blur/遮罩、归档恢复、迟到导航浏览器用例通过。
- 既有通知、侧栏 pin 和浮动通知测试通过。

### Step 4 Completed

Modified:

- `src/style.css`
- `lib/client.js`（generated）

Changes:

- 删除旧内联搜索样式。
- 新增搜索窗口局部不透明表面、520px/视口约束、固定输入与底部分类、内部滚动、31px行与深浅主题适配。
- 搜索入口SVG局部使用 `var(--cx-icon-lg, 20px)`；通用按钮仍16px，通知仍20px填充+6px点。
- `npm run build` 重新生成客户端bundle。

Reason:

- 解决入口尺寸差异并保持搜索窗口独立于侧栏滚动和全局图标规则。

Verification:

- `test-theme` 搜索CSS契约和既有通用16px/齿轮/通知规则通过。
- 临时真实浏览器截图确认520px窗口、输入/操作/聊天/分类结构正常。

### Step 5 Completed

Modified:

- `scripts/test-client.mjs`
- `scripts/test-theme.mjs`
- `scripts/test-sidebar-recents.mjs`

Changes:

- 扩展真实DSH浏览器夹具：新聊天、目录选择、workspace创建/打开、可暂停归档恢复、批量搜索会话。
- 新增9条真实浏览器契约，覆盖主流程、通知互斥、IME/键盘、浮动侧栏、归档恢复、迟到导航、390×360长列表滚动、深浅主题和20px图标几何。

Reason:

- 验证真实React Portal、焦点、宿主动作和窄窗，而不是只依赖纯组件。

Verification:

- 9/9浏览器搜索/互斥用例通过，pageerror为空。
- 临时截图人工检查通过；截图仅存系统临时目录，未加入仓库。

### Step 6 Completed

Modified:

- `lib/client.js`（generated）
- 本计划文档

Changes:

- 最终构建、定向回归、完整测试、whitespace检查和实际Changed Files Tracking记录。
- 没有额外生成文件或计划外产品文件变化。

Reason:

- 确认发行bundle与源码一致，并给最终合并提供可追溯证据。

Verification:

- `npm run build`：退出0，client 1025536 bytes。
- 搜索/互斥浏览器：9 pass，0 fail，0 skip。
- `sidebar-pins`：5 pass；搜索主题契约：2 pass；搜索Tree契约：4 pass。
- `npm test`：666 tests / 423 pass / 0 fail / 243 skip。
- `git diff --check`：通过。
- 独立 lint/typecheck：N/A，仓库未提供脚本。

### Final Status

- 产品实现、测试和生成产物已完成。
- 没有 Plan Conflict 或 Additional Change Required。
- 未修改通知Host、DSH宿主、图标资产、package、locale或无关模块。
- 未经用户另行要求，不推送、不发布、不安装到日用profile。
- 已按用户要求合并回 `main`，最终合并提交为 `6d43a8e`；合并后主工作树复跑构建、浏览器搜索回归和完整测试均通过。

---

## Plan Review Gate

- [x] 用户已批准本文档并进入Coding Execution。
- [x] Step 1–6 已在隔离worktree执行并验证。
- [x] 最终变更已合并回 `main`（`6d43a8e`）。
