# Implementation Plan

**Feature:** Codex Style 会话切换性能治理（样式等价方案）  
**日期：** 2026-12-18（Asia/Singapore）  
**状态：** Draft — Waiting for approval（尚未获得 Coding 授权）  
**基线：** `codex-local-rendering`，HEAD `67d5304`；当前 `lib/client.js` 与仓库构建一致。  
**宿主环境：** 本机安装 DSH Desktop `0.3.0-rc.3`；仓库正式门禁与旧夹具目标为 `0.3.0-rc.2`。两者结果必须分开记录。

> **For agentic workers:** REQUIRED SUB-SKILL: Use `superpowers:executing-plans` after this plan is approved. Steps use checkbox (`- [ ]`) syntax for tracking. Do not modify product code before approval. Update `## 4. Changed Files Tracking` for every file actually changed, and append an `## Execution Log` entry after each Step.

## Global Constraints

- 本计划唯一目标是**样式等价**前提下的会话切换性能治理。样式等价指：同一 DOM/状态输入下，受影响元素的计算样式、可见布局几何、滚动几何、动画/过渡结果一致，且不出现可见闪变或首帧错位。
- 允许改变内部实现路径：`data-dsc-*` 标记、CSSOM/样式表组织、观察器数量、布局读取时序。不要求 DOM/CSSOM 结构、选择器文本或特异性数值字面一致。
- 不修改宿主 DSH、React、Cordis、slots、session controller、宿主 CSS 或安装包；不读取/写入用户真实会话。
- 不新增功能、设置项、依赖或构建工具；不改变动画、过渡、视觉尺寸、颜色、主题 token、焦点顺序、滚动锚定和 ARIA。
- 不删除 `content-visibility` / `mountChatRowSkip` 机制，不卸载宿主 React 聊天行，不做虚拟化。
- 不增加全局 React/rAF/MutationObserver monkey patch，不新增宿主 CSS Sodium 改写层。
- `lib/client.js` 等构建产物只允许由 `npm run build` 生成，禁止手改。
- 不修改 `HOST_WINDOWS_RELEASE` 的 rc.2 版本门；rc.3 上不启用 rc.2 窗口样式。
- 只修改本计划列出的文件。若执行中发现需要额外文件、接口变化或原计划与真实宿主不符，暂停并追加 `## Plan Adjustment`，等待确认后再继续。
- 不处理仓库中已有的无关未跟踪文件 `docs/plans/2026-12-18-codex-native-session-panel-and-sidebar-more-menu-implementation-plan.md`。

---

## 1. Goal

### 1.1 本次修改目标

1. 消除会话切换时由插件 CSS `:has()` 造成的整树/大子树样式失效：
   - `src/body.css` thinking/shimmer/running 等规则；
   - `src/style.css` 4 条 `body:has()` 与 composer/hero/dock、滚动、侧栏、通知、frame/center、header 等热路径规则；
   - `src/header.css` 3 条 relation selector。
2. 用现有 owner 状态和共享 `MutationBus` 维护窄标记，替代会话切换热路径上的关系选择器；复用现有 `composer-context`、header presenter、shell/hero 逻辑与 JSX owner，不新增按规则拆分的观察器。
3. 移除 `CodexTurnProcess` 每回合注入的带 `:has()` 的 `<style>`，改为静态规则 + 同回合回复标记投影，消除 O(turns) 动态样式装卸。
4. 把 `host-windows.css` 从主 `CSS_TEXT` 拆出，只在宿主版本标记匹配时挂载；rc.2 保持原行为和顺序，rc.3 不注入死规则。
5. 减少会话切换关键帧中的强制布局读取：
   - 摘要 `summaryEditableComposer()` 不再在提交期调用 `input.getClientRects()`；
   - 流式平滑/高亮控制器在无流式根时不在 MutationBus 微任务里遍历全部 `[data-conversation-session]` 读取 `getClientRects()`；
   - composer-context 与 header presenter 减少无谓的读写往返，并保持首帧可见状态不变。
6. 建立并执行：
   - 样式等价 oracle（旧/新实现同状态计算样式、几何、动画差分）；
   - 真实 `retainedBy` 会话切换夹具和性能 trace；
   - CSS `:has()` 静态防线与 allowlist；
   - 会话切换性能指标（插件导致的 `BODY` 子树失效、强制布局、点击到首帧、帧间隔）。

### 1.2 不包含的内容

- 不改变任何可见样式、动画、布局、颜色、主题或组件行为。
- 不修改宿主 CSS 中的 `:has()`；不实现宿主 Sodium 桥接。
- 不新增聊天行虚拟化、不卸载宿主 React 节点、不删除 `content-visibility`。
- 不处理会话换序的 tooltip portal 集中化、消息折叠算法重写、标题测量重构、图片批注/摘要 projection 逻辑、通知业务逻辑和导航历史模型。
- 不修改摘要 `refreshProjections` TTL/单飞语义、不新增摘要缓存。
- 不修改 `package.json` 版本号、`engines.dsh`、安装器、`cordis.patch.yml`、`skin.json`、profile 或宿主 ASAR。
- 不提交、合并、推送、发布或安装。

### 1.3 成功标准

1. **样式等价：**
   - 会话切换、运行/流式、thinking、工具、代码块、折叠/展开回合、composer/hero/dock、摘要打开/关闭、侧栏/通知/菜单 hover/focus/disabled、tooltip、归档提示/失败 Toast、桌面更新入口、明暗主题、减少动效、窄窗口等状态矩阵下，旧实现与新实现的受影响元素计算样式、几何和 `getAnimations()` 差异为 0。
   - 不出现可见闪变、错色、错位或最后一帧状态不同。
2. **样式失效：**
   - 真实会话绑定切换的单次动作 trace 中，由插件选择器产生的 `Invalidation set invalidates subtree BODY` 为 0；`UpdateLayoutTree` 元素数/耗时接近仅宿主 CSS 基线。
3. **布局读取：**
   - 会话切换提交/MutationObserver 微任务中，不再由 `summaryEditableComposer`、`syncStates`/`syncRoots` 非流式路径、composer-context 或 header presenter 触发整页强制布局。
4. **用户感知性能：**
   - 会话切换 `click → firstVisibleFrame`、帧间隔 P95/P99、长任务数相对基线显著改善，改善超过 A/A 噪声；负对照（空闲、输入、滚动、搜索、通知）无稳定退化。
5. **回归与构建：**
   - 新增样式等价/失效测试通过；现有相关测试通过。
   - `npm run build` 成功，构建产物与源码一致；所有修改文件通过语法检查。
   - rc.2 正式门禁与 rc.3 实机诊断分别记录，不混用结论。

---

## 2. Current Understanding

### 2.1 当前会话切换调用链

1. 用户在侧栏点击会话（`src/client.js:2207` 调用 `ctx.uiWorkspace.openSession(sessionId)`），或通过搜索/前进后退进入会话。
2. 宿主更新 `sessions.list` 中的 `retainedBy.mainView` 与 `uiSession` 当前绑定。
3. 宿主 `ConversationMainPanel` / `ConversationContent` 保留外框，卸载旧 `conversation.session` 并挂载新会话内容；侧栏选中行变化；默认展开的 `SessionSummarySeat` 以 `sessionId` 为 key 重挂。
4. 会话数据权威在宿主；插件通过公开 slot 与 `data-*` 锚点装饰 DOM，自身状态主要是 DOM 标记、观察器、`content-visibility` 行跳过缓存、摘要 projection TTL、图片租约缓存等。

### 2.2 已确认的根因与证据

#### 根因一：插件 `:has()` 把局部会话替换放大为整树样式重算

- 隔离 DSH `0.3.0-rc.3` + Chrome 158 夹具（180 会话、40 轮）中以面板切换代理会话子树替换：
  - 原实现 4 次切换 `RecalcStyleDuration` 中位数约 460–650 ms；仅宿主/无插件 CSS 时约 90 ms；移除插件全部 CSS `:has()` 后约 115–185 ms。
  - Trace 的 `StyleInvalidatorInvalidationTracking` 直接捕获到 `src/body.css:103`：
    `body[data-dsc-codex-body] [data-process-activity="thinking"]:has(> [data-shimmer]) > [data-shimmer] > :first-child`
    在单次切换对中产生 9 次 `Invalidation set invalidates subtree BODY`，并出现多次约 1,900–2,135 元素的 `UpdateLayoutTree`。
  - 仅改写 `body.css:103` 后，同一 8 次切换夹具的样式时间约从 1,049 ms 降到 556 ms，但尚未到原版水平，说明仍有其他热路径 `:has()` 与同步布局成本。
- 当前插件仍有大量活跃 `:has()`：
  - `src/body.css`：thinking/shimmer/running、flow running turn、disclosure focus、compaction、代码块；
  - `src/style.css`：4 条 `body:has()`、composer/hero/dock 嵌套选择器、回到底部、侧栏/通知/菜单焦点、frame/center、hero brand；
  - `src/header.css`：leading 与 content 的深链 `:has()`；
  - `src/host-windows.css`：32 条 rc.2 专用 `:has()` 规则被始终拼入主 CSS，但 rc.3 中永不匹配。
- 宿主的 `ChatView.module.css`、`MarkdownText.module.css` 本身有大量 `:has()`。插件一旦把 BODY 标脏，浏览器会在整棵会话树上重新匹配宿主规则，形成二阶放大。
- 原版 DSH 不卡的关键原因：只替换当前会话子树，没有 `body:has()`；宿主 `ConversationSession.tsx` 还明确避免在 session switch 提交期同步读取布局。

#### 根因二：插件在提交/微任务阶段强制兑现样式与布局

- `src/body.js:1411` `mountBodySmoothing.syncStates()` 和 `src/body.js:1876` `mountBodyHighlightReveal.syncRoots()` 在 MutationBus 回调中遍历 `[data-conversation-session]` 并调用 `getClientRects()`；即使没有流式根也执行。
- `src/session-summary.js:1769–1785`：摘要默认打开，切换时重挂，`useSummaryComposer` 的 `useLayoutEffect` 调用 `input.getClientRects()`。
- `src/chrome.js:1223–1332`：header presenter 在 `sync()` 中交错执行标记写入、`getBoundingClientRect`、`getComputedStyle` 与 CSS 变量写入。
- `src/composer-context.js:276`：`queueMicrotask(sync)` 中读取 `getClientRects` / `getBoundingClientRect` / `checkVisibility`。
- `src/body.js:2459` 消息折叠与 `src/body.js:700` 聊天行跳过会对新挂载内容执行批量扫描/测量。

#### 结构性放大点

- `src/body.js:5–10` 的 `bodyCollapsedReplyCss()` 让 `CodexTurnProcess` 为每个折叠回合渲染一个包含 `:has()` 的 `<style>`；长会话切换时 O(turns) 样式表和规则整体装卸。
- `src/host-windows.css` 的 32 条 `:has()` 规则一直随主 CSS 加载，但 rc.3 上 `data-dsc-host-windows` 不存在，规则全不匹配。
- 当前 HEAD `67d5304` 的 `mountChatRowSkip` + `content-visibility` 不是本次严重卡顿根因；消融显示删掉 `content-visibility` 反而使样式重算变差。它保留，但需要验证跨会话高度缓存 key 与切换时的 O(rows) 成本。

### 2.3 涉及模块与复用能力

| 模块/文件 | 当前职责 | 可复用的能力 |
| --- | --- | --- |
| `src/body.js` | 正文样式/效果、共享 `MutationBus`、`createBodyFrameScheduler()`、流式揭示、行跳过、折叠 | `createMutationBus`、`createBodyFrameScheduler`、`mountBodyThinkingHeader`、`mountBodyToolEntrance`、`CodexTurnProcess`、`dscBodyTurnRows` |
| `src/body.css` | 正文规则与 thinking/工具/代码块外观 | 已存在的稳定 `data-*` 锚点 |
| `src/style.css` / `src/header.css` | 主样式、composer/hero、侧栏、通知、frame、header | 位置固定，只改选择器状态来源，声明不变 |
| `src/client.js` | 主插件注入、菜单/侧栏、归档提示、Popover、composer 宽度 | `ArchiveNotice`、`ArchiveConfirmation`、`Option`、`WorkspaceTree`、`Popover` |
| `src/notifications.js` | 通知列表/条目的 DOM | JSX 静态属性与现有按钮结构 |
| `src/update.js` | 桌面更新入口 | 源码状态 `view` 可推导 body 标记 |
| `src/chrome.js` | shell 标记、hero 绑定、header presenter | `setHeroAttribute`、`createConversationHeaderPresenter`、已有 MutationObserver/ResizeObserver |
| `src/composer-context.js` | composer 布局检测与圆环接管 | `composerContextLayout`、`composerContextTargets`、现有 composer observer |
| `src/session-summary.js` | 摘要入口/内容/编辑态检测 | `summaryComposerSeat`、现有 MutationObserver |
| `scripts/build.mjs` | 构建 bundle 与 CSS 常量 | 现有 `CSS_TEXT`/`BODY_CSS_TEXT` 输出流程 |

### 2.4 已确认影响范围与不变量

- **样式等价范围：** 所有被改写的规则必须在原位置保持相同声明、规则顺序、`@media`/`@supports` 条件和最终计算样式；特异性只作为实现手段，最终由样式等价测试判定。
- **DOM 行为不变量：** 不改变宿主 React 所有权、事件处理器、焦点顺序、滚动锚点、菜单/拖拽/点击命中、ARIA 和可见 DOM 顺序。
- **动效不变量：** 不改变动画关键帧、持续时间、缓动、延迟、减少动效分支和过渡触发条件。
- **生命周期不变量：** 所有标记、观察器、事件监听器、样式节点在卸载、会话切换、节点替换、页面隐藏/恢复时正确清理或重建。
- **版本不变量：** `HOST_WINDOWS_RELEASE` 仍为 `0.3.0-rc.2`；不支持版本不应用窗口样式。

### 2.5 样式等价判定口径

同一状态矩阵下，旧/新实现必须满足：

1. 受影响元素的计算样式一致（颜色、背景、边框、圆角、字体、间距、透明、`display`/`visibility`、伪元素、CSS 变量结果等）。
2. 可见布局几何一致（`getBoundingClientRect()`、宽高、滚动尺寸、换行、折叠高度）。
3. 状态相关视觉一致（hover、`:focus-visible`、disabled、inert、hidden、selected、running、hero/active、light/dark、减少动效、窄窗口）。
4. `getAnimations()` 的名称、时长、延迟、缓动及阶段一致。
5. 不出现会改变用户可见状态的过渡帧/闪烁。

### 2.6 环境与仓库不一致（执行时不得自行改变）

- 当前工作区为 `codex-local-rendering`，HEAD `67d5304`；另有未跟踪的 `docs/plans/2026-12-18-codex-native-session-panel-and-sidebar-more-menu-implementation-plan.md`，与本任务无关，不修改。
- 本机安装 ASAR 为 DSH `0.3.0-rc.3`；`scripts/fixtures/local-rendering.mjs` 的 `assertRenderingHostVersion` 与正式验证目标为 `0.3.0-rc.2`。因此：
  - 正式 rc.2 结果与 rc.3 诊断结果必须分别记录；
  - 不修改夹具版本门以“消除”差异。
- 仓库另一份性能文档对宿主聊天行 `content-visibility` 的结论与当前 HEAD 已实现该机制存在不一致；本计划以当前代码、样式等价门禁和实际 trace 为准，保留该机制并验证其副作用。

---

## 3. Implementation Steps

### Step 1

#### Target

修改/新增测试与夹具基础：

- 修改：`scripts/fixtures/local-rendering.mjs`
- 新增：`scripts/test-session-switch-style.mjs`
- 新增：`scripts/bench-session-switch.mjs`
- 修改：`package.json`（仅 `scripts.test` 加入新的样式测试；不改变依赖或版本）

#### Current Behavior

- `local-rendering.mjs` 的 `lab.open()` 通过 `seed()` 挂载一个静态 `Chat` 组件；`panel` 场景切换 `ctx.layout.selectPanel('other')`，只是主面板装卸代理，不是真实的 `retainedBy` 会话绑定切换。
- 没有自动比较旧/新实现计算样式、几何、动画的样式等价 oracle。
- 没有针对真实会话绑定切换的 CDP 失效/布局指标脚本。

#### Change

- [ ] **Step 1.1：在 fixture 中增加真实会话切换模式。**
  - 给 `local-rendering.mjs` 的 `lab.open(code, { long, lifetime, sessionSwitch })` 增加可选 `sessionSwitch` 参数，默认关闭以保持现有测试/基准行为不变。
  - 在 `seed()` 中保留现有 180 个会话和 12 个项目数据；当 `sessionSwitch` 开启时：
    - 准备两个可切换会话（如 `session-0`、`session-1`），两者有不同内容与不同高度，初始 `retainedBy.mainView` 仅由 `session-0` 持有；
    - 暴露 `lr.switchSession(id)`：更新 `ctx.sessions.list` 快照中两个会话的 `retainedBy.mainView`，并通知 fixture 内部 active-session store；
    - 让 `Chat` 订阅 active-session store，以当前会话 id 为 key 重挂转录子树，外层保留 conversation/content/scroll/composer 结构，确保 DOM 体量与真实切换一致；
    - 暴露只读 `lr.activeSessionId` 与 `lr.switchSession`，不在产品代码中增加任何测试后门。
  - 保留现有 `Chat` 结构中的用户气泡、40 轮历史、composer bar、`#typing` 输入框和侧栏，确保原有测试的 DOM 断言不变化。
- [ ] **Step 1.2：新增 `scripts/test-session-switch-style.mjs`。**
  - 使用现有 `lab()`/host fixture 入口，复用 `test-client.mjs` 中 Playwright 路径解析、ASAR 缺失跳过逻辑和浏览器启动方式。
  - 实现样式快照函数，对状态矩阵中的目标元素记录：
    - 选定/扩展后的 `getComputedStyle()` 属性（覆盖插件所有声明涉及的长属性；至少包括颜色、背景、边框、圆角、字体、间距、display/visibility/opacity、transform、content、CSS 变量）；
    - `getBoundingClientRect()` 与 `scrollWidth/scrollHeight/clientWidth/clientHeight`；
    - `getAnimations()` 的 `animationName`、时长、延迟、缓动与当前阶段。
  - 状态矩阵必须覆盖本计划更改的规则族：
    1. 会话切换 A→B→A；空白/hero 会话；运行/流式会话切换；thinking（有/无 detail）；工具 running/ok/error；代码块（有/无 banner、line numbers、wrap）；折叠/展开 turn-process（有/无 answer、异常/停止）；长消息折叠。
    2. composer：hero/active、输入可编辑/禁用/工作区菜单、context ring 接管、dock 为空/被其他插件项占用、host stats 存在、模型单一/双控件；窗口窄宽。
    3. 侧栏项目/会话行 hover、`:focus-visible`、active、archive、pin；通知条目有/无操作、单操作/双操作、focus/hover。
    4. header leading 存在/不存在、conversation content 有/无 chat flow（含嵌套 conversation content）、panel 切换导致 frame/center 活跃状态变化。
    5. tooltip 展示/关闭、归档提示与失败 Toast、桌面更新入口出现/消失。
    6. light/dark、`prefers-reduced-motion: reduce`、Windows titlebar 标记与 `data-dsc-host-windows="0.3.0-rc.2"` / 缺失版本标记两种状态。
  - 支持可选环境变量 `DSC_STYLE_BASELINE_BUNDLE`：设置时在第二个页面加载基线 bundle，对同一状态矩阵执行完整旧/新差分；未设置时执行固定样式/标记断言，保证 `npm test` 可独立运行。
  - 文件不存在/未安装宿主依赖时按仓库现有方式明确 skip，不伪装通过。
- [ ] **Step 1.3：新增 `scripts/bench-session-switch.mjs`。**
  - 复用 `lab()` 的浏览器启动、CDP `Tracing` 和 `Performance.getMetrics` 逻辑；接受 `--baseline <bundle.js>`、`--candidate <bundle.js>`、`--switches 8`、`--long`。
  - 在真实会话切换模式下执行 A→B→A 切换；输出每个候选的：
    - `StyleInvalidatorInvalidationTracking` 中含 `allDescendantsMightBeInvalid`/`BODY` 的事件与具体插件选择器；
    - `UpdateLayoutTree` 的 `elementCount` 与耗时；
    - `RecalcStyleDuration`、`LayoutDuration`、`TaskDuration`、`ScriptDuration`；
    - `click → firstVisibleFrame`、rAF 帧间隔 P95/P99、>25 ms/>50 ms 帧数；
    - 强制布局调用栈采样（在 console/trace 侧记录发生强制布局的插件函数）。
  - 脚本仅用于诊断/对照，不把易波动的耗时阈值写成 CI 硬断言。
- [ ] **Step 1.4：在改动任何产品源码前捕获 rc.3 基线与基线 bundle。**
  - 记录当前 `lib/client.js` 为基线产物（临时路径，不提交用户会话数据）。
  - 运行 `node scripts/bench-session-switch.mjs --candidate lib/client.js`，保存基线结果供后续对照。
  - 记录基线 `body.css:103` 的 `BODY` 子树失效次数和 `UpdateLayoutTree` 规模。
- [ ] **Step 1.5：登记新测试。**
  - 在 `package.json` 的 `scripts.test` 末尾加入 `scripts/test-session-switch-style.mjs`（不改变其他脚本、版本或依赖）。

#### Reason

- 用户已明确只要求样式等价；必须先有可复核的旧/新样式差分 oracle，才能安全地把 `:has()` 替换为标记。
- 原 benchmark 的 `panel` 场景不是真实会话绑定切换；必须新增对照，避免用错误场景证明修复。
- 基线必须在改 CSS 前采集，否则无法区分“等价改写”和“无意样式变化”。

#### Risk

- 夹具不是完整 Electron 桌面环境；若夹具中缺少某个宿主 DOM 状态，样式等价测试会产生盲区。
- 绝对像素几何可能受字体/浏览器版本影响；测试应优先记录受影响元素的计算样式和相对几何，并对必要绝对几何固定浏览器/字体环境。
- `test-session-switch-style.mjs` 使用 Playwright，在缺少 `DSH_ASAR`/浏览器时按仓库规则跳过，必须在最终报告中单列 skip。

#### Verification

- `node --test scripts/test-session-switch-style.mjs`（带宿主/Playwright 环境）：基线对基线自检应 0 样式差异；测试不修改产品文件。
- `DSC_STYLE_BASELINE_BUNDLE=<基线bundle> node --test scripts/test-session-switch-style.mjs`：对未修改候选应 0 差异。
- `node scripts/bench-session-switch.mjs --baseline <基线bundle> --candidate <基线bundle> --switches 8`：记录 A/A 噪声与基线失效事件。
- `git diff --check`：PASS。

---

### Step 2

#### Target

修改正文失效图、每回合动态样式和正文布局读取：

- 修改：`src/body.css`
- 修改：`src/body.js`
- 修改/扩展测试：`scripts/test-body-reasoning.mjs`、`scripts/test-body-work-steps.mjs`、`scripts/test-body-smoothing.mjs`、`scripts/test-session-switch-style.mjs`

#### Current Behavior

- `src/body.css:102,103,104,114,306` 的 thinking 规则以 `[data-process-activity="thinking"]:has(> [data-shimmer])` 开头；其中 `103` 已被 trace 证实触发 `Invalidation set invalidates subtree BODY`。
- `src/body.css:130` 用 `:has(> [data-shimmer] > :first-child > :first-child[data-dsc-body-thinking-detail])` 隐藏宿主重复 shimmer。
- `src/body.css:144,146,148,149` 用 `:has([data-shimmer])` 决定运行态颜色；`src/body.css:98` 用 flow `:has(.dsc-body-turn[data-dsc-body-running])` 隐藏重复 running 提示。
- `src/body.css:76` 用 `button:has([data-compaction-icon="context"])`；`src/body.css:354–371` 用 `.md-code-block:has(> [data-code-block-content]):has(> * > [data-code-block-banner])`；`src/body.css:188–189` 用 `:has(:focus-visible)`。
- `src/body.js:5–10` `bodyCollapsedReplyCss()` 为每个折叠回合生成一条带 `:has()` 的规则，`CodexTurnProcess` 在 JSX 中渲染 `<style>`。
- `src/body.js:1411` `mountBodySmoothing.syncStates()` 与 `src/body.js:1876` `mountBodyHighlightReveal.syncRoots()` 在结构变化时对 `[data-conversation-session]` 同步调用 `getClientRects()`。
- `mountBodyThinkingHeader()` 只设置 `[data-dsc-body-thinking-detail]`，没有 header 级标记；`CodexTurnProcess` 没有 flow-running 或 reply-hidden 标记。

#### Change

- [ ] **Step 2.1：重写 thinking 规则的冗余 `:has()`。**
  - 将以下选择器中的 `[data-process-activity="thinking"]:has(> [data-shimmer])`：
    - `src/body.css:102`
    - `src/body.css:103`
    - `src/body.css:104`
    - `src/body.css:114`
    - `src/body.css:306`（`@media (prefers-reduced-motion: reduce)` 内）
    替换为 `[data-process-activity="thinking"][data-process-activity]`。
  - 说明：后续的 `> [data-shimmer]` 已经保证直接子元素存在，匹配集合完全不变；重复属性精确补回 `:has(> [data-shimmer])` 的 `(0,1,0)` 特异性。
  - 不改声明、顺序、`@media` 包裹与动画。
- [ ] **Step 2.2：为 thinking header 添加 owner 标记，去掉 `body.css:130` 的 `:has()`。**
  - 在 `src/body.js` 增加常量 `const DSC_BODY_THINKING_DECORATED = 'data-dsc-body-thinking-decorated';`。
  - 在 `mountBodyThinkingHeader().decorate(header)` 中，当找到 `DSC_BODY_THINKING_TEXT` 并写入 `DSC_BODY_THINKING_DETAIL` 时，同步 `header.setAttribute(DSC_BODY_THINKING_DECORATED, '')`；在 `forget(header)` 中移除该属性。
  - 将 `src/body.css:130` 改为基于 `[data-dsc-body-thinking-decorated]` 的属性选择器，并补齐与原先 `:has(...)` 相同的特异性；保留 `> [data-shimmer] > [aria-hidden="true"]` 结构和 `display: none`。
- [ ] **Step 2.3：添加正文标记投影器并接入共享 `MutationBus`。**
  - 在 `src/body.js` 新增 `function mountBodyDomProjection(bus)`，返回清理函数；在 `mountCodexBody(ctx)` 中通过 `ctx.effect(() => mountBodyDomProjection(bus), 'codex-style: body DOM state projection')` 注册。
  - 只使用现有 `createMutationBus(document.body)`，不新建全局观察器；为 projector 增加所需 attributes 订阅（不改变其他 subscriber 的过滤结果）。
  - 投影器负责以下窄标记（每个标记都必须等价于原 `:has()` 条件）：

    | 目标元素 | 标记 | 等价条件 / 更新方式 |
    | --- | --- | --- |
    | `[data-process-activity]` / `[data-variant]` / `[data-tool]` | `data-dsc-shimmer-present` | 元素存在 `[data-shimmer]` 后代；在 `[data-shimmer]` 节点或相关祖先增删/属性变化时更新 |
    | `.md-code-block` | `data-dsc-code-block-content` | `:scope > [data-code-block-content]` 存在 |
    | `.md-code-block` | `data-dsc-code-block-banner` | `:scope > * > [data-code-block-banner]` 存在 |
    | compaction flow 内 `button` | `data-dsc-compaction-context` | `button.querySelector('[data-compaction-icon="context"]')` 存在 |
    | flow 元素 | `data-dsc-body-flow-running` | flow 内存在 `.dsc-body-turn[data-dsc-body-running]`；由 `CodexTurnProcess` 的 layout effect 维护引用计数，并在 projector 中重算兜底 |

  - 在 `onRecords` 中只处理与目标节点相关的 added/removed/target：
    - 新增/替换子树时，对 `[data-shimmer]`、`[data-process-activity]`、`[data-variant]`、`[data-tool]`、`.md-code-block`、`[data-compaction-icon="context"]`、`.dsc-body-turn` 做限定查询，不全树扫描。
    - 移除节点时更新仍连接的最近 owner；对已脱离节点不保留强引用。
    - `onResume` 时重算已记录/已标记节点，清理断开节点的标记。
  - 更新 `src/body.css` 的对应选择器为标记选择器：
    - `body.css:98`：`:is([data-chat-flow], [data-slot="conversation.chat.flow"])[data-dsc-body-flow-running] > [data-chat-running]`；
    - `body.css:144,146`：使用 `[data-dsc-shimmer-present]`；
    - `body.css:148,149`：`:not([data-state="running"]):not([data-dsc-shimmer-present])`；
    - `body.css:76`：`button[data-dsc-compaction-context]`；
    - `body.css:354–371`：`.md-code-block[data-dsc-code-block-content][data-dsc-code-block-banner]`。
  - 每条改写都保持原声明、顺序、媒体条件，并补足因去掉 `:has()` 损失的特异性；具体由样式等价测试验证。
- [ ] **Step 2.4：添加键盘焦点委托标记，替换 disclosure/sidebar/notification 的 `:has(:focus-visible)`。**
  - 在 `src/body.js` 新增 `function mountKeyboardFocusMarker()`（或在 `mountCodexBody` 中内联安装）：
    - 目标 owner 集合：`[data-disclosure-row][data-expandable]`、`.dsc-thread`、`.dsc-project`、`.dsc-notification-entry`。
    - 监听 `document` 捕获阶段的 `focusin`、`focusout`、`pointerdown`、`keydown`；在 `focusout`/`pointerdown`/`keydown` 后用微任务同步 `document.activeElement`。
    - 仅当当前活跃元素 `matches(':focus-visible')` 时，给其最近的 owner 设置 `data-dsc-keyboard-focus`，并清除此前其他 owner 的标记。
    - 清理时移除事件监听和所有已标记属性。
  - 在 `src/style.css` 与 `src/body.css` 中将对应 `:has(:focus-visible)` 替换为 `[data-dsc-keyboard-focus]`：
    - `style.css:861–877` 的 `.dsc-thread` / `.dsc-project`；
    - `style.css:1045–1047` 的 `.dsc-notification-entry`；
    - `body.css:188–189` 的 `[data-disclosure-row][data-expandable]`。
  - 保留规则中已有的 `:hover`、`:focus-visible` 分支；不把 `:has(:focus-visible)` 简单替换成 `:focus-within`，以保持鼠标聚焦与键盘 `:focus-visible` 的视觉差异。
- [ ] **Step 2.5：移除 per-turn `<style>`，改用静态回复隐藏规则与投影。**
  - 删除 `src/body.js:5–10` 的 `bodyCollapsedReplyCss()` 和 `CodexTurnProcess` 中的 `<style>` 子节点。
  - 在 `src/body.js` 保留/扩展 `dscBodyTurnRows(header)`，新增 `function dscBodySyncTurnReplies(turnProcessRow)`：
    - 从 turn-process 行读取 `data-chat-turn` 和 `.dsc-body-turn__label[aria-expanded]`；
    - 收集同 `data-chat-turn` 的后续兄弟行中匹配 `[data-chat-flow-kind="assistant-step"]:not([data-chat-group-part="reasoning"])` 的行；
    - 若 `aria-expanded === 'false'`：
      - `hasAnswer`（由 `CodexTurnProcess` 在 label/root 上写入插件属性 `data-dsc-turn-has-answer`）：给除最后一条外的所有匹配回复设置 `data-dsc-turn-reply-hidden` 与 `data-dsc-turn-reply-earlier`；
      - 无 answer：给所有匹配回复设置 `data-dsc-turn-reply-hidden`；
    - 否则清除这些回复上的两个标记。
  - 在 `CodexTurnProcess` 中：
    - 添加 `data-dsc-turn-has-answer`（由 `turnProcess?.spec?.answerStep != null` 推导）到 `.dsc-body-turn` 或 label；
    - 增加无条件调用的 `useLayoutEffect`，依赖 `running`、`canCollapse`、`open`、turn id、`hasAnswer`，在提交后立即调用 `dscBodySyncTurnReplies`；组件卸载时清理其标记。
  - 在 `mountBodyDomProjection` 中监听 `aria-expanded` 与 turn-process/同回合兄弟节点增删，调用 `dscBodySyncTurnReplies`，覆盖宿主替换节点和投影器恢复场景。
  - 在 `src/body.css` 添加两条静态规则（放在与原动态规则等效的层叠位置/用明确特异性补齐）：
    - `body[data-dsc-codex-body] [data-dsc-turn-reply-hidden] { display: none; }`（对应无 answer / 普通优先级）；
    - `body[data-dsc-codex-body] [data-dsc-turn-reply-hidden][data-dsc-turn-reply-earlier] { display: none; }`（对应 `hasAnswer` 原始 `:has(~ reply)` 更高特异性）。
  - 保留 reasoning 排除条件，避免隐藏思考行、工具行和最终回答。
- [ ] **Step 2.6：移除无流式内容时对 conversation view 的同步 `getClientRects()`。**
  - 在 `mountBodySmoothing.syncStates()` 与 `mountBodyHighlightReveal.syncRoots()` 中：
    - 当 `states.size === 0`（平滑）或 `roots.size === 0`（高亮）且当前没有 `[data-streaming]` 根时，不在 MutationBus 回调/微任务中遍历所有 `[data-conversation-session]` 调用 `getClientRects()`。
    - 将“建立空会话基线/更新 `seenViews`”迁移到现有 `scheduler.request({ read, write })` 的 rAF 读阶段；在 `read` 中读取视图可见性，在 `write` 中更新 `seenViews` / `watchedViews`，不产生可见样式写入。
    - `watchView(view)` 增加延迟可见性选项：在非流式结构变化路径不立即 `getClientRects()`，由 rAF 读阶段和既有 `ResizeObserver` 更新；活跃 `[data-streaming]` 根的首帧遮蔽路径保持原有同步测量，确保不改变流式揭示视觉时序。
    - 若同一批 MutationObserver records 中已经出现 `[data-streaming]` 根，仍走原同步路径，避免切回运行中会话时首块被误判。
  - 新增/扩展测试：
    - 在 session switch 场景注入 `getClientRects` 计数 spy（仅测试夹具局部包装，不写入产品）；无流式内容的切换中该路径调用次数为 0。
    - 切换回已有流式输出的会话时，裁剪/高亮行为与旧实现一致（不重放、不丢首块）。

#### Reason

- 直接移除已由 trace 证实的 `BODY` 子树失效源，并清理正文热路径的关系选择器。
- `bodyCollapsedReplyCss` 使长会话在每次切换时装卸 O(turns) 样式表；静态规则 + 投影器将这部分成本从浏览器样式引擎移到一次轻量 DOM 标记更新。
- 去掉无流式内容时的同步 `getClientRects()`，避免浏览器在会话切换微任务中被迫计算新会话整页布局。

#### Risk

- thinking/shimmer/turn 标记若在宿主节点复用或宿主属性异步变化时未更新，会导致颜色或 `display` 与旧实现不同。
- 焦点委托若只监听 `focusin` 不处理 `focusout`/指针模态切换，可能在鼠标点击后残留 `data-dsc-keyboard-focus`。
- per-turn 回复投影必须覆盖：
  - `hasAnswer=true` 时最后一条回复保持可见；
  - `hasAnswer=false` 时全部匹配回复隐藏；
  - 展开、折叠、异常/中断回合不折叠；
  - host 替换同回合回复节点、切会话重挂；
  - reasoning 行、工具行、末轮回答不被误标。
- 规则特异性若未补齐，可能被宿主或插件的更高权重规则覆盖，造成样式差异。
- 延迟视图可见性检查若时序处理不当，可能让切回运行中会话的首块流式内容重放或漏掉揭示。

#### Verification

- `node --test scripts/test-body-reasoning.mjs scripts/test-body-work-steps.mjs scripts/test-body-smoothing.mjs scripts/test-body-message-fold.mjs`（按环境要求设置 `DSH_ASAR`、`DSC_PLAYWRIGHT_PATH`、`DSH_BROWSER_EXECUTABLE`）。
- 新测试断言：
  - `src/body.css` 不再含 thinking 规则中的 `:has(> [data-shimmer])` 与 `bodyCollapsedReplyCss` 动态规则；
  - 运行/完成 thinking 与 tool 的颜色与旧实现一致；
  - 折叠回合隐藏目标回复、保留最终回答、展开恢复、切会话/节点替换后状态正确；
  - `CodexTurnProcess` 输出中不存在 `<style>`；
  - 非流式会话切换的 `getClientRects` 调用次数为 0，流式揭示测试与高亮测试无回归；
  - `DSC_STYLE_BASELINE_BUNDLE` 差分中 thinking/tool/disclosure/code-block/turn 状态样式差异为 0。
- 运行 `scripts/bench-session-switch.mjs` 对比 `body.css` 改动前后的插件 `BODY` 子树失效次数，确认 `body.css:103` 不再出现且整体失效显著下降。

---

### Step 3

#### Target

替换 `body:has()`、composer/hero/dock、scroll、侧栏/通知/菜单、frame/center、header 等热路径关系选择器，并条件注入 `host-windows.css`：

- 修改：`src/style.css`
- 修改：`src/header.css`
- 修改：`src/client.js`
- 修改：`src/notifications.js`
- 修改：`src/update.js`
- 修改：`src/chrome.js`
- 修改：`src/composer-context.js`
- 修改：`src/body.js`
- 修改：`scripts/build.mjs`
- 修改/扩展测试：`scripts/test-client.mjs`、`scripts/test-theme.mjs`、`scripts/test-host-signatures.mjs`、`scripts/test-session-switch-style.mjs`

#### Current Behavior

- `src/style.css` 中 4 条 `body:has()`：
  - `355`、`1878`：composer model listbox 按钮 hover/focus-visible 时给 `[role="tooltip"]` 上色；
  - `571–572`：归档提示存在且 `[role="alert"]` 内含失败图标时调整 Toast 位置；
  - `738`：桌面更新入口存在时给 `.dsc-independent-rail` 增加底部留白。
- `src/style.css` 其余热路径规则：
  - `249`、`260`、`263`、`267`、`271`、`282`、`292`、`299`、`304`、`313`、`316`、`325`、`328`、`384`、`394`、`402`、`411`、`413`、`430`、`476`、`477`：composer/hero/dock 的嵌套 `:has()`；
  - `1880–1881`：回到底部按钮的父容器 `:has()`；
  - `861–877`、`1039–1047`、`1118`：侧栏/通知/命令菜单的 focus 与结构 `:has()`；
  - `1776`、`1799`、`1804`、`1814`：frame/center 列的会话页 `:has()`；
  - `802`：hero brand mark 隐藏相邻 span 的 `:has()`。
- `src/header.css:84,89,103` 用 `:has()` 判断 header leading 与 content 内 chat flow。
- `scripts/build.mjs` 把 `host-windows.css` 拼入主 `CSS_TEXT`；rc.3 上 32 条 `:has()` 规则永不匹配却持续加载。
- 冷门但非会话切换主路径的规则：`style.css:75`、`121`、`244`、`443`、`461`。
- `scripts/test-client.mjs:10302` 的 host-shell fixture 通过 `CSS_TEXT` 内拼接 `host-windows.css` 工作；拆分后需调整测试装配。

#### Change

- [ ] **Step 3.1：处理 4 条 `body:has()`。**
  - **Tooltip 配色（`style.css:355/1878`）**
    - 在 `mountComposerDomProjection` 或独立 `mountComposerListboxTintMarker()` 中维护 body 属性 `data-dsc-composer-listbox-tint`：
      - 判定条件等价于原规则：存在 `[data-slot="conversation.composer.bar"] [data-composer-card] button[aria-haspopup="listbox"]` 且该按钮 `matches(':hover, :focus-visible')` 且 `:not(:disabled)`；
      - 通过 `document.querySelector(...)` 在边界事件后检查（仅 `pointerover/pointerout`、`focusin/focusout`、`pointerdown`、`keydown/keyup`、窗口焦点变化，以及按钮增删/`disabled`/`aria-haspopup` 变化时执行）；
      - 条件为真时 `document.body.setAttribute('data-dsc-composer-listbox-tint', '')`，否则移除；清理时移除监听与属性。
    - 将两条规则改写为：
      - `body[data-dsh-codex-style][data-dsc-composer-listbox-tint] [role="tooltip"]:not(:where(.dsc-composer-context-preview))`（深色规则）；
      - 浅色规则保留 `body[data-dsh-codex-style][data-dsc-color-scheme="light"][data-dsc-composer-listbox-tint] ...`；
      - 补足原 `:has(...)` 特异性，保持规则原位和声明不变。
  - **归档提示与失败 Toast（`style.css:571–572`）**
    - `ArchiveNotice` 在 `useLayoutEffect` 中根据当前 `notice.current` 设置/清理 `document.body` 的 `data-dsc-archive-notice`。
    - `ArchiveConfirmation` 在失败 `error` 存在时，于布局阶段查找 `[data-dsc-archive-confirm-failure]` 最近的 `[role="alert"]`，设置 `data-dsc-archive-failure-alert`；清理或 Toast 卸载时移除。
    - 将规则改为 `body[data-dsh-codex-style][data-dsc-archive-notice] [role="alert"][data-dsc-archive-failure-alert] { top: auto; bottom: 24px; }`，补齐特异性。
  - **桌面更新入口（`style.css:738`）**
    - `DesktopUpdateRailButton` 在 `useLayoutEffect` 中根据 `view` 是否存在设置/清理 `document.body` 的 `data-dsc-desktop-update`（hook 必须在提前 `return null` 前无条件调用）。
    - 将规则改为 `body[data-dsh-codex-chrome][data-dsc-desktop-update] .dsc-independent-rail { padding-bottom: 96px; }`（保留 `data-dsh-codex-style` 前缀如原规则需要），补齐特异性。
- [ ] **Step 3.2：实现 composer/hero DOM 状态投影器。**
  - 在 `src/composer-context.js` 新增 `function mountComposerDomProjection(bus)`（不依赖 `configForms`，可在 composer-context 功能未启用时独立工作），在 `mountCodexBody(ctx)` 中无条件以共享 `bus` 注册。
  - Projector 只在相关变化时更新：mutation target/added/removed 位于 `[data-slot="conversation.composer.bar"]`、`[data-composer-card]`、`[data-composer-dock]`、`[data-conversation-region="composer"]`、`[data-dsc-hero-workspace-row]`、`[data-conversation-content][data-content-phase="hero"]` 内，或相关属性（`hidden`、`inert`、`aria-hidden`、`aria-disabled`、`aria-haspopup`、`contenteditable`、`disabled`、`data-dsc-context-empty`、`data-dsc-context-retired`、`data-content-phase`）变化；不能对每次 token 变更全页扫描。
  - 按原规则条件计算并在目标元素上设置/清理以下标记（实现时直接在 JS 中使用与原选择器等价的结构判断；如使用 `.matches(':has(...)')` 只发生在局部候选元素上，不写入 CSS）：

    | 原规则（`src/style.css`） | 目标元素 | 新标记 |
    | --- | --- | --- |
    | `249` | `conversation.composer.bar` 直接子包装器 | `data-dsc-composer-slot` |
    | `260` | `[data-composer-card]` | `data-dsc-composer-menu-input` |
    | `263` | `[data-composer-card]` | `data-dsc-composer-editable` |
    | `267`/`271` | `[data-composer-dock]` | `data-dsc-dock-empty` |
    | `282`/`292` | composer bar 直接子包装器 | `data-dsc-composer-tuck` |
    | `299`/`304` | composer bar 直接子包装器 | `data-dsc-composer-host-stats` |
    | `313`/`316`/`325`/`328` | 命中的 `[data-composer-card]` 后代控件行 | `data-dsc-composer-compact` |
    | `384` | `[data-slot="conversation.composer.bar"]` 的直接父容器 | `data-dsc-composer-bar-parent` |
    | `394`/`402`/`411`/`413` | `[data-dsc-hero-workspace-row]` | `data-dsc-hero-has-context` |
    | `430` | `[data-dsc-hero-workspace-row]` 的直接子包装器 | `data-dsc-hero-options-only` |
    | `476`/`477` | `[data-composer-card]` | `data-dsc-composer-placeholder-free` |

  - `data-dsc-context-empty` / `data-dsc-context-retired` 由现有 `composer-context` 代码维护；projector 需在它们的属性变化时重新评估 `data-dsc-dock-empty`/`data-dsc-composer-tuck`。
  - 将 `src/style.css` 中对应规则中的 `:has(...)` 部分替换为标记选择器，保留原结构路径、声明、规则顺序与媒体条件，并补齐特异性。例如：
    - `[data-slot="conversation.composer.bar"] > [data-dsc-composer-slot]`
    - `[data-composer-card][data-dsc-composer-menu-input]::after`
    - `[data-composer-card][data-dsc-composer-editable] [data-composer-placeholder]`
    - `[data-composer-dock][data-dsc-context-empty][data-dsc-dock-empty]`
    - `[data-slot="conversation.composer.bar"] > [data-dsc-composer-tuck]`
    - `[data-slot="conversation.composer.bar"] > [data-dsc-composer-host-stats] > [data-composer-card] [data-dsc-composer-context-trigger]:not([data-dsc-context-measuring])`
    - `[data-composer-card] [data-dsc-composer-compact]`
    - `[data-conversation-region="composer"] > [data-dsc-composer-bar-parent]`
    - `[data-dsc-hero-workspace-row][data-dsc-hero-has-context] ...`
    - `[data-dsc-hero-workspace-row] > [data-dsc-hero-options-only]`
    - `[data-composer-card][data-dsc-composer-placeholder-free] [data-composer-placeholder]`
  - `mountComposerDomProjection` 的 `onResume` 重新计算已跟踪/已标记节点；清理时移除所有由它设置的标记、事件监听和内部 Map/Set。
- [ ] **Step 3.3：替换滚动、侧栏/通知/菜单和 hero brand 关系选择器。**
  - **回到底部（`style.css:1880–1881`）**
    - 在 `mountBodyDomProjection(bus)` 中，当带 `aria-label="回到底部"` 或 `"Back to bottom"` 的按钮增删/属性变化时，给其 `parentElement` 设置/清理 `data-dsc-back-to-bottom-slot`（必须位于 `[data-conversation-scroll]` 内）。
    - 改写两条规则为 `[data-conversation-scroll] [data-dsc-back-to-bottom-slot]` 及 `... > button`，补齐原 `:has(> button:is(...))` 的特异性。
  - **侧栏/通知/菜单（`style.css:861–877,1039–1047,1118`）**
    - 焦点相关规则使用 Step 2 的统一 `data-dsc-keyboard-focus` 标记：
      - `.dsc-thread[data-dsc-keyboard-focus]`、`.dsc-project[data-dsc-keyboard-focus]`、`.dsc-notification-entry[data-dsc-keyboard-focus]`；
      - 保留 `:hover` 与行自身 `:focus-visible` 分支。
    - 通知条目结构：在 `src/notifications.js` 计算 `actionCount = Number(canPin) + Number(canArchive)`：
      - 给 `.dsc-notification-entry` 加 `data-dsc-notification-actions`（`actionCount > 0`）和 `data-dsc-notification-single-action`（`actionCount === 1`）；
      - 将两条 padding-inline-end 规则改为属性选择器并补齐特异性。
    - 命令菜单 option：在 `src/client.js` 的 `Option` 组件中，当 `menuKey` 存在时设置 `data-dsc-option-trailing`；在 copy-trigger 按钮（渲染 `.dsc-sidebar-copy-chevron` 时）同样设置 `data-dsc-option-trailing`；将 `:has(> :is(.dsc-menu-key, .dsc-sidebar-copy-chevron))` 改为 `.dsc-option[data-dsc-option-trailing]`。
  - **Hero brand（`style.css:802`）**
    - 在 composer/hero projector 或 `src/chrome.js` 现有 hero 绑定中，当 `span` 存在直接子 `[data-slot="conversation.hero.brand.mark"]` 时，给其后一个兄弟 `span` 设置 `data-dsc-hero-brand-dup`，条件变化时清理。
    - 将规则改写为 `... span[data-dsc-hero-brand-dup] { display: none; }`（保留前置 `hero` 与 `.dsc-hero` 条件），补齐特异性。
- [ ] **Step 3.4：替换 frame/center 与 header 的 `:has()`。**
  - **Frame/center（`style.css:1776,1799,1804,1814`）**
    - 在 `mountBodyDomProjection(bus)` 中，当 `[data-slot="main.conversation"]`、`[data-phase]`、`[data-global-panel]`、`[data-dsc-frame]`、`[data-dsc-center-column]` 发生结构/属性变化时，基于原条件分别计算并设置/清理：
      - `frame[data-dsc-conversation-active]`（等价原 `frame:has(> center > :not([data-global-panel]) [data-slot="main.conversation"] > [data-phase])`）；
      - `center[data-dsc-conversation-active]`（等价原 `center:has(> :not([data-global-panel]) [data-slot="main.conversation"] > [data-phase])`）。
    - 将四条规则中的 `:has(...)` 替换为 `[data-dsc-conversation-active]`；使用 JS 条件求值确保与原条件一致，并补齐特异性。
  - **Header（`header.css:84,89,103`）**
    - `header.css:84`：`createConversationHeaderPresenter.sync()` 在结构阶段检测 `header` 是否直接拥有 `[data-conversation-header-leading]`，设置/清理 `data-dsc-header-has-leading`；规则改为 `header[data-window-drag][data-dsc-header-has-leading]`。
    - `header.css:89/103`：在 `mountBodyDomProjection(bus)` 中，当 `[data-chat-flow]`/`[data-slot="conversation.session"]`/`[data-slot="conversation.view"]`/`[data-conversation-content]` 结构或 `data-content-phase` 变化时，对受影响的 `[data-conversation-content]` 计算与原选择器等价的条件（注意排除嵌套 `[data-conversation-content] [data-conversation-content] *`），设置/清理 `data-dsc-content-has-flow`；两条规则改为 `[data-conversation-content][data-content-phase="active"][data-dsc-content-has-flow]::before`，保留原路径并补齐特异性。
    - 在 `header.css` 和对应 JS 中只保留 `data-*` 标记判断；header leading/content 样式结果不变。
- [ ] **Step 3.5：冷门规则显式 allowlist，不强行改写。**
  - 以下规则不进入本步改写，列入 Step 5 静态 allowlist，并要求在真实会话切换 trace 中确认未触发插件 `BODY` 子树失效：
    - `src/style.css:75`（changes hover preview）；
    - `src/style.css:121`（goal bar textarea）；
    - `src/style.css:244`（approval/question/plan review 浮层）；
    - `src/style.css:443,461`（hero more panel 内部 label/branch 包装）。
  - 若 Step 5 的 trace 发现其中任何一条在会话切换中产生插件失效，再按相同 owner/标记模式处理，不提前扩大范围。
- [ ] **Step 3.6：将 `host-windows.css` 拆出主 CSS 并按宿主标记注入。**
  - `scripts/build.mjs`：
    - 当前 `const css = tokens... + ownCss + '\n' + hostWindowsCss;` 改为 `const css = tokens... + ownCss;`；
    - 模板输出增加 `const HOST_WINDOWS_CSS_TEXT = ${JSON.stringify(hostWindowsCss)};`；
    - 其余 CSS 常量（`SKILLS_CSS_TEXT`、`BODY_CSS_TEXT`、`HEADER_CSS_TEXT` 等）不变。
  - `src/client.js` 的 `apply(ctx)` 样式 effect：
    - 保留主 `<style data-dsh-codex-style>` 文本为 `CSS_TEXT`；
    - 当 `ctx.get('modules')?.manifest?.release?.version === HOST_WINDOWS_RELEASE` 时，创建 `<style data-dsc-host-windows>` 并设置 `textContent = HOST_WINDOWS_CSS_TEXT`，在主样式之后、skills 样式之前插入；
    - 清理时移除该 style 节点；不支持的宿主不创建该节点；
    - 不修改 `mountCodexTheme` 的版本门和属性恢复语义。
  - 更新受影响的测试装配：
    - `scripts/test-client.mjs` 的 host window shell fixture（约 `10302` 行）不再假定 `host-windows.css` 在主 `CSS_TEXT` 内；改为将 `HOST_WINDOWS_CSS_TEXT` 注入独立 style 或使用对应源码文本，仅测试装配变化，不改变断言意图；
    - `scripts/test-theme.mjs` 若从 bundle 读取 `CSS_TEXT` 验证 host-windows 规则，改为同时检查 `HOST_WINDOWS_CSS_TEXT`；
    - `scripts/test-host-signatures.mjs` 中读取 `src/host-windows.css` 的独立测试保持原样。

#### Reason

- 移除所有会话切换热路径上以 `body`/祖先为主语的关系选择器，避免局部 DOM 更新让浏览器全树试探。
- 把工具提示、归档提示、桌面更新、composer、侧栏/通知、header/frame 等状态继续由原有 owner 计算，只把结果以窄属性交给 CSS，保持样式等价。
- 按需加载 `host-windows.css` 消除 rc.3 上 32 条永不匹配的 `:has()` 规则；rc.2 下顺序与样式保持一致。
- 避免为了追求“全 CSS 零 `:has()`”而改写无证据的冷门浮层规则，控制维护成本。

#### Risk

- `body:has()` → body 标记改变了样式的失效路径，但标记更新必须与按钮 hover/focus-visible/disabled 状态同步；事件边界处理错误会造成 tooltip 配色不切换或残留。
- composer/hero 规则嵌套深且存在重复选择器（直接 content 与 slot-factory 路径）；改写必须逐条对照原条件，不能只改其中一条。
- 新增标记属性可能被宿主或其他插件的无过滤观察器看到；统一使用 `data-dsc-*` 命名，并在卸载/切会话时清理。
- `host-windows.css` 拆分后若样式插入位置不在主样式之后、skills 之前，rc.2 的层叠结果可能变化。
- header presenter、main panel 或 hero 节点在宿主不同版本（rc.2/rc.3）结构不同；必须用已安装宿主与夹具分别验证。

#### Verification

- `DSC_STYLE_BASELINE_BUNDLE=<基线bundle> node --test scripts/test-session-switch-style.mjs`：所有 Step 3 对应状态样式/几何/动画差异为 0。
- 对 composer/hero、tooltip、归档提示/失败 Toast、桌面更新、回到底部、侧栏/通知/菜单焦点、frame/center、header 做交互状态测试；断言标记在有/无状态间正确切换与清理。
- `node --test scripts/test-theme.mjs scripts/test-host-signatures.mjs`：宿主版本标记、窗口样式和主题契约测试通过；rc.3 不创建窗口样式，rc.2 保持原行为。
- `node --test scripts/test-session-switch-style.mjs`：light/dark、hero/active、窄宽、reduced-motion 状态全部通过。
- `npm run build`：成功，`lib/client.js` 包含 `HOST_WINDOWS_CSS_TEXT` 且主 `CSS_TEXT` 不再包含 `data-dsc-host-windows` 规则。
- `scripts/bench-session-switch.mjs`：插件导致的 `BODY` 子树失效为 0 或仅剩显式 allowlist 之外未发现的异常（若出现则 STOP 并走 Plan Adjustment）。

---

### Step 4

#### Target

移除会话切换关键路径中的同步布局读取与读写交错，并核对最新性能改动的跨会话影响：

- 修改：`src/session-summary.js`
- 修改：`src/chrome.js`
- 修改：`src/composer-context.js`
- 检查/必要时修改：`src/body.js`（`mountChatRowSkip` 高度缓存 key）
- 修改/扩展测试：`scripts/test-client.mjs`、`scripts/test-session-switch-style.mjs`、`scripts/test-body-smoothing.mjs`

#### Current Behavior

- `src/session-summary.js:1769–1775`：
  ```js
  function summaryEditableComposer(marker, sessionId, seat = summaryComposerSeat(marker, sessionId)) {
    const input = seat?.querySelector('[data-composer-input][contenteditable="true"]');
    return input?.getClientRects().length && !input.closest('[inert], [hidden], [aria-disabled="true"]') ? input : null;
  }
  ```
  `useSummaryComposer` 在 `useLayoutEffect` 中同步调用它；摘要默认打开，会话切换时以 `sessionId` 为 key 重挂，因此每次都强制读取新会话布局。
- `src/chrome.js:1223–1332` 的 header presenter `sync()` 在 `mark()` 写属性与 `getBoundingClientRect`/`getStyle`/`applyProperty` 之间多次交错；`sync()` 还在构造时同步执行一次。
- `src/composer-context.js:229–332` 的 `useComposerContextTakeover` 通过 `queueMicrotask(sync)` 调用布局读取，随后写 `hidden`/标记/属性。
- `src/body.js:700` `mountChatRowSkip` 使用 `dscChatRowKey(row)`（`data-chat-node-key|kind|group-part`）作为高度缓存 key，不含会话维度；每次新会话挂载会对所有新行排队测量并写入 `contain-intrinsic-size` / `content-visibility`。
- `mountBodyMessageFold` 在 rAF 中逐行 `getComputedStyle` + `scrollHeight` 与写操作交错；本步先验证其是否进入切换关键帧，不直接重写滚动条耦合逻辑。

#### Change

- [ ] **Step 4.1：摘要可编辑状态去掉提交期 `getClientRects()`。**
  - 将 `summaryEditableComposer()` 改为属性/连接状态判定：
    ```js
    function summaryEditableComposer(marker, sessionId, seat = summaryComposerSeat(marker, sessionId)) {
      const input = seat?.querySelector('[data-composer-input][contenteditable="true"]');
      if (!input?.isConnected || !seat.isConnected) return null;
      if (input.closest('[inert], [hidden], [aria-disabled="true"]')) return null;
      return input;
    }
    ```
  - `useSummaryComposer` 的 `useLayoutEffect` 仍同步执行（无布局读取），保持摘要按钮/操作在首帧前更新；MutationObserver 的 attributeFilter 和 children 监测保持原样。
  - 扩展测试覆盖 hero、active、blocked、disabled、workspace-picker、global panel、摘要打开/关闭、会话切换、窄窗口；若存在仅靠 `display:none` 隐藏且无 `hidden/inert/aria-disabled` 的宿主状态，记录并改用不破坏首帧的非阻塞观察器，或保留原逻辑（以样式等价优先）。
- [ ] **Step 4.2：header presenter 减少读写交错，保留必要首帧测量。**
  - 重构 `createConversationHeaderPresenter.sync()`：
    1. 先查询并缓存所需节点引用（`corner`、`row`、`navigation`、`actions`、`tabs`、`buttons`、`summary`、`tabsRow` 等），避免重复查询与重复 `getStyle`。
    2. 先完成结构标记写入（保持现有 `mark(...)` 结果与顺序中会影响最终布局的部分），随后集中读取一次所需几何/样式；将不依赖行宽变量的 `--dsc-view-count`、`--dsc-view-index`、`--dsc-view-active` 与相关 `unmark`/`mark` 写入集中到同阶段。
    3. 写入 `--dsc-view-row-width` / `--dsc-view-max-width` 后，只保留滑块位置所必需的一次 `tabs`/活跃 tab 读取，并立即写入 `--dsc-view-left` / `--dsc-view-width`；不再在最终写入后进行其他读取。
    4. 保持现有同值写保护；`sync()` 初次调用和 `schedule()` 的帧时点不变，不把首帧必需测量推迟到下一帧。
  - 若拆分后最终样式或首帧行为与基线有差异（由 `test-session-switch-style.mjs` 与既有 header 测试捕获），回退到原 `sync()` 顺序，只保留静态结构标记与缓存优化；不得以性能为由牺牲样式等价。
- [ ] **Step 4.3：composer-context 收敛读写阶段。**
  - 审阅 `useComposerContextTakeover` 的 `sync()`：
    - 先完成 `composerContextLayout(trigger)` 与所有必要 DOM 查询，再一次性读取 `getClientRects` / `getBoundingClientRect` / `getComputedStyle`，最后统一写 `trigger.hidden`、`COMPOSER_CONTEXT_RETIRED`、`COMPOSER_CONTEXT_EMPTY`、`data-dsc-context-measuring` 等属性。
    - 将 `schedule()` 从 `queueMicrotask` 改为在 DOM 变化时用 `view.requestAnimationFrame` 合并到同一帧读→写阶段；若首帧可见性测试出现一帧延迟，保留 microtask 触发但确保先读后写。
    - 当 root/card/controls/dock/trigger 身份和所需输入未变化时跳过重复完整同步；只更新变化部分。
  - 该投影器仍只服务 composer 区域，不监听聊天文本变化；与 Step 3 的 `mountComposerDomProjection` 共享已有观察器/读取结果（避免重复扫描），但不改变 composer-context 现有接管/释放语义。
- [ ] **Step 4.4：验证 `mountChatRowSkip` 高度缓存跨会话安全。**
  - 在 `test-session-switch-style.mjs` 或 `test-body-smoothing.mjs` 中构造两个会话使用相同 `data-chat-node-key` 但不同高度的行，切换后检查 `contain-intrinsic-size` 与滚动几何是否等于目标会话真实布局。
  - 若确认 key 碰撞导致可观察样式/几何差异：修改 `dscChatRowKey(row)`，将最近 `[data-conversation-session]` 的会话标记（或会话切换代次）纳入 key，并在会话切换/宽度变化时按原规则清空对应缓存；更新相关测试。
  - 若宿主保证 node key 全局唯一且测试无碰撞：不改该函数，仅记录验证结果。
- [ ] **Step 4.5：审阅 `mountBodyMessageFold` 与 `mountChatRowSkip` 的切换关键帧成本。**
  - 运行 Step 1 的 session-switch trace；记录这两个模块的回调/测量是否出现在 `click → firstVisibleFrame` 关键帧中。
  - 只有 trace 证明其造成可复现长任务且能在保持滚动条/折叠样式等价的前提下修复时，才进一步做安全批次读写或视口限定；否则本轮不改，记录在验证报告中。

#### Reason

- 摘要默认打开且切换必重挂，`getClientRects()` 在提交期直接触发新会话整页布局；该读取不是摘要按钮可见性所必需的唯一方式。
- header presenter 的读写交错可能在一次同步中触发多次强制布局；在不改变首帧和最终 CSS 变量的前提下减少往返。
- composer-context 的微任务同步若与切换同帧执行，会把局部 composer 状态推导升级为强制整页布局。
- `mountChatRowSkip` 是新近性能改动，需验证其跨会话缓存键不会引入布局/滚动样式差异；不在没有证据时删除该机制。

#### Risk

- 属性推导 `summaryEditableComposer` 对 `display:none` 等纯 CSS 隐藏状态可能误判；必须覆盖所有宿主状态，发现差异立即采用等价 fallback。
- header presenter 的滑块位置依赖行宽写入后的布局，不能无风险地把该测量移到下一帧；本步只合并可合并的读写，任何时序变化必须经首帧差分验证。
- composer-context 改为 rAF 可能在极端情况下延后一帧显示/隐藏 context 控件；如测试捕获到则保留触发时点，仅收敛读写顺序。
- 高度缓存 key 若改成会话维度，会减少跨会话缓存命中，但不改变样式正确性；需同时检查长会话滚动性能不退化。

#### Verification

- `node --test scripts/test-client.mjs` 中相关摘要/header/composer 用例通过（按环境设置宿主依赖）。
- `scripts/test-session-switch-style.mjs`：
  - 摘要打开/关闭、hero/active、blocked/disabled、global panel 状态下按钮/面板可见样式一致；
  - header 标题、视图滑块位置与动画在切换后与基线一致；
  - composer context 接管/释放、隐藏/显示首帧与基线一致。
- Trace 断言：切换提交/MutationObserver 微任务栈中不再出现上述函数触发的同步 `getClientRects` / `getComputedStyle` 强制布局（或仅保留不可消除的绘制前一次布局，不产生多次往返）。
- 若修改 `dscChatRowKey`，新增跨会话同 key 不同高度的浏览器回归测试。

---

### Step 5

#### Target

固化 CSS 防线、完成全量回归与最终验证：

- 新增：`scripts/test-css-invalidation.mjs`
- 修改：`package.json`（把新静态测试加入 `scripts.test`）
- 修改/扩展：`scripts/test-theme.mjs`、`scripts/test-client.mjs`、`scripts/test-session-switch-style.mjs` 及必要测试夹具
- 追加记录：本计划文档的 `## 4. Changed Files Tracking`、`## Execution Log`

#### Current Behavior

- 没有静态测试阻止后续在 `body`/`html` 主语上新增 `:has()`，也没有 allowlist 检查。
- `host-windows.css` 与主 CSS 的拆分没有构建级防回归断言。
- 当前已有 `scripts/test-theme.mjs` 等静态规则断言，但未覆盖本轮新增的 `data-dsc-*` 标记与禁用的 `:has()` 模式。
- 仓库无统一 `lint` / `typecheck` 脚本；`package.json` 只有 `build` 与 `test`。

#### Change

- [ ] **Step 5.1：新增 `scripts/test-css-invalidation.mjs`（纯 Node，不依赖浏览器）。**
  - 读取 `src/style.css`、`src/body.css`、`src/header.css`、`src/host-windows.css` 和构建产物 `lib/client.js`（或构建前对源 CSS 的检查）。
  - 断言：
    1. `src/style.css`、`src/body.css`、`src/header.css` 中不存在以 `html`/`body` 为主语并包含 `:has(` 的选择器。
    2. 上述文件中剩余 `:has(` 规则必须精确匹配 allowlist（Step 3.5 的冷门规则；若后续代码已删除/替换则 allowlist 同步收缩，不允许悄悄新增）。
    3. `src/host-windows.css` 的独有规则标记（如 `[data-dsc-host-windows="0.3.0-rc.2"]`）不出现在主 `CSS_TEXT` 对应构建常量中；`lib/client.js` 中存在独立 `HOST_WINDOWS_CSS_TEXT` 常量。
    4. `src/body.js` 中不存在 `bodyCollapsedReplyCss`、`<style>` 动态拼接以及 `DSC_BODY_THINKING_HEADER` 参与产品 CSS 生成；`body.css` 含新静态 turn-reply 隐藏规则。
    5. 本轮新增的标记常量/规则在源码中成对存在：`data-dsc-shimmer-present`、`data-dsc-body-flow-running`、`data-dsc-code-block-content`、`data-dsc-code-block-banner`、`data-dsc-composer-*`、`data-dsc-keyboard-focus`、`data-dsc-back-to-bottom-slot`、`data-dsc-content-has-flow`、`data-dsc-conversation-active`、`data-dsc-host-windows` 条件注入等。
  - 用源码字符串/规则解析做断言，不新增第三方依赖。
  - 在 `package.json` 的 `scripts.test` 中加入 `scripts/test-css-invalidation.mjs`（保持原有测试列表顺序，不改变依赖或版本）。
- [ ] **Step 5.2：完善 `scripts/test-theme.mjs` / `scripts/test-client.mjs` 的静态与浏览器断言。**
  - 对 `scripts/test-theme.mjs` 增补：
    - `CSS_TEXT` 中不含 `host-windows.css` 规则；
    - 关键标记选择器存在且声明与原规则一致；
    - 原来的样式契约测试继续通过。
  - 对 `scripts/test-client.mjs` 增补/调整：
    - host window shell fixture 使用独立 `HOST_WINDOWS_CSS_TEXT` 注入；
    - 摘要编辑态、归档提示/失败 Toast、桌面更新标记、侧栏/通知 focus 标记的状态断言；
    - 不改变原有行为断言和跳过条件。
- [ ] **Step 5.3：在真实会话切换夹具上执行最终 trace。**
  - 使用 `scripts/bench-session-switch.mjs --baseline <基线bundle> --candidate lib/client.js --switches 8`：
    - 记录基线/候选的插件 `BODY` 子树失效事件、`UpdateLayoutTree` 元素数与耗时、Task/Style/Layout 时间；
    - 记录 `click → firstVisibleFrame`、帧 P95/P99、>25ms/>50ms 帧数；
    - 检查 Step 3.5 allowlist 规则没有在切换 trace 中产生插件子树失效。
  - 若仍有插件 `BODY` 子树失效或明确长任务，暂停并追加 `Plan Adjustment`，不擅自扩大范围或隐藏结果。
- [ ] **Step 5.4：运行完整回归并记录。**
  - 运行 `npm run build`，确认只生成预期构建产物；不手改 `lib/client.js`。
  - 对所有修改过的 `.js`/`.mjs` 文件运行 `node --check`。
  - 运行 `git diff --check`。
  - 运行 `npm test`（带仓库所需环境变量；如缺依赖，记录 skip/失败并区分既有环境问题）。
  - 运行新增静态测试与样式等价测试，记录通过/跳过/失败数。
- [ ] **Step 5.5：更新本计划文档。**
  - 将每个实际修改/新增/删除文件登记到 `## 4. Changed Files Tracking`。
  - 在每个 Step 完成后追加 `## Execution Log`：Modified、Changes、Reason、Verification。
  - 若执行中发生范围/接口调整，在 `## Plan Adjustment` 记录原计划、新发现、调整理由、新增范围和等待确认状态；不得在未记录的情况下继续修改。

#### Reason

- 本轮修复的核心是取消关系选择器造成的全局失效边；若没有静态防线，后续样式迭代很容易重新引入 `body:has()` 或每回合动态 `<style>`，使性能问题复现。
- 样式等价和性能收益必须在同一最终构建上重新验证，不能沿用中间步骤数据。
- 目前仓库无 lint/typecheck 脚本，必须如实使用可执行的语法检查、构建和测试，而不是宣称已运行不存在的脚本。

#### Risk

- 静态 allowlist 可能因后续重构失效；测试必须把 allowlist 显式写出并提示“新增规则必须证明性能/样式等价”。
- `npm test` 在 rc.3 环境可能包含既有 rc.2 宿主契约失败；需与本次新增失败严格区分，不能把环境失败当作通过。
- 最终报告必须注明是否有测试因缺少 `DSH_ASAR`/Playwright/浏览器而跳过。

#### Verification

- `node --test scripts/test-css-invalidation.mjs`：PASS。
- `node --test scripts/test-theme.mjs`、`node --test scripts/test-session-switch-style.mjs` 及目标行为测试：PASS/明确 skip。
- `npm run build`：成功，构建产物与源码一致。
- `git diff --check`、修改文件 `node --check`：PASS。
- `npm test`：记录完整 pass/fail/skip，并列出与本次无关的既有环境失败（若有）。
- `scripts/bench-session-switch.mjs` 候选结果接近仅宿主基线，且无新增强制布局/插件 BODY 子树失效。

---

## 4. Changed Files Tracking

> 执行前仅创建本计划文档；以下产品/测试文件在实际修改后才登记。每个 Step 完成后同步更新本表。

| File | Action | Reason |
| ---- | ------ | ------ |
| `docs/plans/2026-12-18-codex-session-switch-style-equivalence-implementation-plan.md` | Add | 创建本执行计划文档（尚未修改任何产品源码） |

## 5. Verification Checklist

- [ ] **主流程：** 在真实 `retainedBy` 会话切换模式下，A→B→A 切换后标题、侧栏选中态、历史消息、滚动位置、composer、摘要、回合折叠状态与旧实现样式等价，且冻结/长任务显著下降。
- [ ] **关联流程：**
  - [ ] panel 切换 / 侧栏收起展开 / 拖宽；
  - [ ] 搜索跳转会话、前进后退；
  - [ ] 通知面板开合、条目 hover/focus/操作按钮显隐；
  - [ ] composer 模型菜单 hover/focus-visible、context ring、空 dock、外部 dock 项、host stats；
  - [ ] tooltip 配色、归档提示与失败 Toast、桌面更新入口；
  - [ ] header leading/content flow、frame/center 会话画布、hero workspace/brand；
  - [ ] light/dark、`prefers-reduced-motion`、窄窗口。
- [ ] **边界情况：**
  - [ ] 空白/hero 会话、运行中/流式会话切换、thinking 有/无 detail、工具 running/ok/error、代码块有/无 banner、折叠回合有/无 answer、异常/中断回合；
  - [ ] 切回运行中会话不重放历史、不丢首块流式揭示；
  - [ ] 连续 20+ 次会话切换与插件卸载/重载后，无残留标记、监听器、观察器或 detached 节点；
  - [ ] 相同 `data-chat-node-key` 的跨会话高度缓存不产生错误布局；
  - [ ] rc.2 正式夹具 + rc.3 诊断分别记录。
- [ ] **Test：**
  - [ ] `node --test scripts/test-css-invalidation.mjs`
  - [ ] `node --test scripts/test-session-switch-style.mjs`
  - [ ] `node --test scripts/test-body-smoothing.mjs scripts/test-body-reasoning.mjs scripts/test-body-work-steps.mjs scripts/test-body-message-fold.mjs`
  - [ ] `node --test scripts/test-theme.mjs scripts/test-host-signatures.mjs scripts/test-client.mjs`
  - [ ] `npm test`（记录 pass/fail/skip 与既有环境问题）
- [ ] **Build：**
  - [ ] `npm run build` 成功，且 `lib/client.js` 仅由构建更新。
- [ ] **Lint：**
  - [ ] 仓库 `package.json` 无 `lint` 脚本；检查了该事实，不虚报 lint。
- [ ] **Typecheck：**
  - [ ] 仓库 `package.json` 无 `typecheck` 脚本；对修改文件执行 `node --check`，检查了该事实，不虚报 typecheck。
- [ ] **性能/失效门禁：**
  - [ ] 会话切换 trace 中插件选择器导致 `Invalidation set invalidates subtree BODY` 为 0；
  - [ ] `UpdateLayoutTree` 元素数与耗时接近仅宿主基线；
  - [ ] 切换提交/MutationObserver 微任务无新增同步强制布局；
  - [ ] `click → firstVisibleFrame`、p95/p99 帧间隔相对基线改善超过 A/A 噪声；负对照无稳定退化。

## Plan Adjustment

> 执行中若发现范围扩大、原计划不准确或需修改额外文件，先在此记录并暂停等待确认，不在未记录情况下继续。

## Execution Log

> 审批后开始执行。每完成一个 Step 追加：
>
> ### Step N Completed
>
> Modified:
> - `path/to/file`
>
> Changes:
> - 修改内容
>
> Reason:
> - 修改原因
>
> Verification:
> - 执行的命令和结果
