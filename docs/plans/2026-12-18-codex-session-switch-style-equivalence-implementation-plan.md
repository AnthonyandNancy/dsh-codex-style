# Implementation Plan

**Feature:** Codex Style 会话切换性能治理（样式等价方案，适配 HEAD `3a1c89c`）
**日期：** 2026-12-18（Asia/Singapore）
**状态：** Draft — Waiting for approval（自检修正版；尚未获得 Coding 授权）
**代码基线：** 自检时 HEAD `3a1c89c`；Coding 执行开始时并行改动已提交，实际基线为 `codex-local-rendering` HEAD `f923d59`（清理工作树后重新捕获基线 bundle）。
**工作区状态：** Coding 执行时工作树干净；本轮交付改动已登记在 `## 4. Changed Files Tracking`（执行期间部分改动由并行提交流程固化为 commit `8ac4cfc`）。
**宿主环境：** 本机安装 DSH Desktop `0.3.0-rc.3`；仓库正式门禁与旧夹具目标为 `0.3.0-rc.2`。两者结果必须分开记录。
**需求与方案依据：**
- 用户已确认需求：定位并解决“原版 DSH 会话切换不卡、本插件会话切换严重卡顿”，且只要求**样式等价**。
- 主分支 `main`（`70213ad`）中的已确认方案文档：
  - `docs/performance-addendum-2026-12-17-css-invalidation-and-sodium.md`（P0/P1/P3/P4）；
  - `docs/performance-solution-2026-12-17-first-principles.md`（工作集治理与第一性原理）。
- 当前分支 `3a1c89c` 实际代码（独立导航轨与自有会话摘要已退役，新增原生会话面板入口与侧栏收起规则）。

> **For agentic workers:** REQUIRED SUB-SKILL: Use `superpowers:executing-plans` after this plan is approved. Steps use checkbox (`- [ ]`) syntax for tracking. Do not modify product code before approval. Update `## 4. Changed Files Tracking` for every file actually changed, and append an `## Execution Log` entry after each Step.

## Global Constraints

- 本计划目标是**样式等价**前提下的会话切换性能治理。样式等价指：同一 DOM/状态输入下，受影响元素的计算样式、可见布局几何、滚动几何、动画/过渡结果一致，且不出现可见闪变或首帧错位。
- 允许改变内部实现路径：`data-dsc-*` 标记、CSSOM/样式表组织、观察器数量、布局读取时序。不要求 DOM/CSSOM 结构、选择器文本或特异性数值字面一致。
- 不修改宿主 DSH、React、Cordis、slots、session controller、宿主 CSS 或安装包；不读取/写入用户真实会话。
- 不新增功能、设置项、依赖或构建工具；不改变动画、过渡、视觉尺寸、颜色、主题 token、焦点顺序、滚动锚定和 ARIA。
- 不恢复、不修改已退役的自有会话摘要面板：`src/session-summary.mjs` 兼容 Host 入口、`lib/session-summary.js` 构建输出、locale 与 `scripts/test-retirement.mjs` 退役契约保持原样。
- 不删除 `content-visibility` / `mountChatRowSkip` 机制，不卸载宿主 React 聊天行，不做虚拟化。
- 不增加全局 React/rAF/MutationObserver monkey patch，不新增宿主 CSS Sodium 改写层。
- `lib/client.js` 等构建产物只允许由 `npm run build` 生成，禁止手改。
- 不修改 `HOST_WINDOWS_RELEASE` 的 rc.2 版本门；rc.3 上不启用 rc.2 窗口样式。
- 只修改本计划列出的文件。若执行中发现需要额外文件、接口变化或原计划与真实宿主不符，暂停并追加 `## Plan Adjustment`，等待确认后再继续。
- 不处理当前工作区中与本计划无关的并行未提交改动（以 `git status` 为准）；开始 Coding 前先确认其稳定状态并重新捕获基线。若并行改动仍存在于同一文件，先暂停确认基线，不在混合状态下编码。

---

## 1. Goal

### 1.1 本次修改目标

1. 消除会话切换热路径上的插件 CSS `:has()` 整树/大子树失效（以当前源码为准）：
   - `src/style.css` 当前 51 行含 `:has(`，其中 **5 条**以 `body` 为主语（深/浅色 tooltip、归档提示、侧栏收起隐藏 launcher、桌面更新入口下侧栏滚动留白），以及 composer/hero/dock、滚动回底、侧栏/通知/菜单、frame/center、hero brand、原生会话面板行 focus；
   - `src/body.css` 当前 18 行含 `:has(`（thinking、shimmer/运行态、running turn、compaction、代码块、disclosure focus）；
   - `src/header.css` 当前 3 条（header leading、conversation content chat flow）。
2. 用现有 owner 状态和共享 `MutationBus` 维护窄标记，替代会话切换热路径关系选择器；复用现有 `composer-context`、header presenter、shell/hero 逻辑与 JSX owner，不新增按规则拆分的观察器。
3. 移除 `CodexTurnProcess` 每回合注入的带 `:has()` 的 `<style>`，改为静态规则 + 同回合回复标记投影，消除 O(turns) 动态样式装卸。
4. 把 `src/host-windows.css`（当前 34 行含 `:has(`）从主 `CSS_TEXT` 拆出，只在宿主版本标记匹配时挂载；rc.2 保持原行为和顺序，rc.3 不注入死规则。
5. 减少会话切换关键帧中的强制布局读取：
   - `mountBodySmoothing.syncStates()` 与 `mountBodyHighlightReveal.syncRoots()` 在没有流式根时不再于 MutationBus 微任务里遍历全部 `[data-conversation-session]` 调用 `getClientRects()`；
   - 对消息折叠、composer-context、header presenter 先做切换 trace 归因；仅在证明进入关键帧且能保持样式等价时做安全的读写收敛，禁止破坏现有测量顺序/首帧结果。
6. 建立并执行：
   - 样式等价 oracle（旧/新实现同状态计算样式、几何、动画差分）；
   - 真实 `retainedBy` 会话切换夹具和性能 trace；
   - CSS `:has()` 静态防线与 allowlist；
   - 会话切换性能指标（插件导致的 `BODY` 子树失效、强制布局、点击到首帧、帧间隔）。

### 1.2 不包含的内容

- 不改变任何可见样式、动画、布局、颜色、主题或组件行为。
- 不修改宿主 CSS 中的 `:has()`；不实现宿主 Sodium 桥接（方案文档 P5 条件项）。
- 不恢复自有会话摘要面板，不修改 `src/session-summary.mjs`、locale、package export 或退休兼容测试。
- 不做 tooltip portal 稳定层（方案文档 P2，主要影响会话换序，不是本次会话绑定切换的根因）。
- 不新增聊天行虚拟化、不卸载宿主 React 节点、不删除 `content-visibility`。
- 不做消息折叠/标题测量的全量重写；消息折叠只在 Step 4.3 的 trace 门禁通过后做安全批次，标题测量在普通会话切换中不触发（标题未变），本轮不改。
- 不做摘要能力扫描缓存、排序时间戳、图片 recall 索引、完成跟踪器、共享时钟（方案文档 P4 中已被退役或不属于会话切换关键路径的项）。
- 不修改 `package.json` 版本号、`engines.dsh`、安装器、`cordis.patch.yml`、`skin.json`、profile 或宿主 ASAR。
- 不提交、合并、推送、发布或安装。

### 1.3 成功标准

1. **样式等价：**
   - 会话切换、运行/流式、thinking、工具、代码块、折叠/展开回合、composer/hero/dock、侧栏/通知/菜单 hover/focus/disabled、tooltip、归档提示/失败 Toast、桌面更新入口及侧栏滚动留白、原生会话面板行 focus、明暗主题、减少动效、窄窗口等状态矩阵下，旧实现与新实现的受影响元素计算样式、几何和 `getAnimations()` 差异为 0。
   - 不出现可见闪变、错色、错位或最后一帧状态不同。
2. **样式失效：**
   - 真实会话绑定切换的单次动作 trace 中，由插件选择器产生的 `Invalidation set invalidates subtree BODY` 为 0；`UpdateLayoutTree` 元素数/耗时接近仅宿主 CSS 基线。
   - 正常无 tooltip 的流式/切换期间主样式表中不含活跃的 `body:has()` 规则；`host-windows.css` 在 rc.3 不进入样式系统。
3. **布局读取：**
   - 会话切换提交/MutationObserver 微任务中，不再由 `mountBodySmoothing.syncStates()` 或 `mountBodyHighlightReveal.syncRoots()` 的非流式视图遍历触发全页强制布局。
   - Message fold / composer-context / header presenter 只在 trace 证明是关键帧成本时做风格等价的安全收敛，否则保留原实现并记录 HOLD。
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
3. 宿主 `ConversationMainPanel` / `ConversationContent` 保留外框，卸载旧 `conversation.session` 并挂载新会话内容；侧栏选中行变化；header 内 `data-dsc-session-panel-trigger`（`src/header.js` 的原生会话面板入口）随当前会话更新。
4. 自有会话摘要面板与服务已由 `3a1c89c` 退役，`src/session-summary.js`、`src/session-summary.css` 已删除，`cordis.patch.yml` 不再注册；不再存在“摘要默认打开、切换时重挂并读 `getClientRects()`”的路径。
5. 会话数据权威在宿主；插件通过公开 slot 与 `data-*` 锚点装饰 DOM，自身状态主要是 DOM 标记、观察器、`content-visibility` 行跳过缓存、图片租约缓存等。

### 2.2 已确认的根因与证据

#### 根因一：插件 `:has()` 把局部会话替换放大为整树样式重算

- 早前隔离夹具（安装版 DSH `0.3.0-rc.3` + Chrome 158，180 会话、40 轮；以 `selectPanel` 作为子树替换代理）中：
  - 原实现 4 次切换 `RecalcStyleDuration` 中位数约 460–650 ms；仅宿主/无插件 CSS 时约 90 ms；移除插件全部 CSS `:has()` 后约 115–185 ms。
  - Trace 的 `StyleInvalidatorInvalidationTracking` 直接捕获到当前仍存在的 `src/body.css:103`：
    `body[data-dsc-codex-body] [data-process-activity="thinking"]:has(> [data-shimmer]) > [data-shimmer] > :first-child`
    在单次切换对中产生 9 次 `Invalidation set invalidates subtree BODY`，并出现多次约 1,900–2,135 元素的 `UpdateLayoutTree`。
  - 仅改写 `body.css:103` 后，同一 8 次切换夹具的样式时间约从 1,049 ms 降到 556 ms；仍需清理其余热路径规则。
- 当前源码（HEAD `3a1c89c`）中 `:has(` 出现情况：
  - `src/style.css`：51 行；`src/body.css`：18 行；`src/header.css`：3 行；`src/host-windows.css`：34 行（同一规则可跨多行，行数不等于规则数）。
  - 当前 **5 条 `body:has()`**：
    1. `style.css:352`（深色 tooltip 配色）；
    2. `style.css:568–569`（归档提示 + 失败 Toast 定位，同时含 `[role="alert"]:has(...)`）；
    3. `style.css:713–714`（侧栏收起时隐藏 `.dsc-gear-launcher` / `.dsc-desktop-update-launcher`，`3a1c89c` 新增）；
    4. `style.css:716`（桌面更新入口存在时 `.dsc-sidebar .dsc-tree-scroll` 增加 88px 底部留白）；
    5. `style.css:1846`（浅色 tooltip 配色）。
  - 其余活跃热路径：
    - `src/body.css`：`76`、`98`、`102–114`、`130`、`144–149`、`188–189`、`306`、`354–371`；
    - `src/style.css`：composer/hero/dock `246–474` 等 21 行；侧栏/通知/菜单 focus 与结构 `831–847`、`1009–1017`、`1088`；frame/center `1746–1784`；回到底部 `1848–1849`；hero brand `772`；**原生会话面板行 focus `1947`（`3a1c89c` 新增）**；
    - `src/header.css`：`120`、`125`、`139`；
    - `src/host-windows.css`：34 行全部带 `data-dsc-host-windows="0.3.0-rc.2"` 门控。
  - 冷门 allowlist 候选：`style.css:72`（changes hover preview）、`118`（goal bar textarea）、`241`（approval/question/plan review 浮层）、`440`/`458`（hero more panel 内部 label/branch 包装）。
- 宿主 `ChatView.module.css`、`MarkdownText.module.css` 本身有大量 `:has()`；插件一旦把 BODY 标脏，浏览器会在整棵会话树上重新匹配宿主规则，形成二阶放大。
- 原版 DSH 不卡的关键原因：只替换当前会话子树，没有插件级 `body:has()`；宿主 `ConversationSession.tsx` 还明确避免在 session switch 提交期同步读取布局。

#### 根因二：插件在提交/微任务阶段强制兑现样式与布局

- `src/body.js:1411` `mountBodySmoothing.syncStates()` 与 `src/body.js:1876` `mountBodyHighlightReveal.syncRoots()` 在 MutationBus 回调中遍历 `[data-conversation-session]` 并调用 `getClientRects()`；即使没有流式根也执行。
- `src/chrome.js:894` `createConversationHeaderPresenter()`，其 `sync()`（`:1003`）在当前实现中按“读取初始 header → 写结构标记 → 读取 actions/panelEntry → 写行宽变量 → 读取 tabs → 写滑块变量”顺序交错读写；必须保持计算顺序才能保持样式结果。
- `src/composer-context.js:229` `useComposerContextTakeover()` 通过 `queueMicrotask(sync)` 读取 `composerContextLayout`/`composerContextRingFits` 并写回接管标记。
- `src/body.js:2459` `mountBodyMessageFold()` 在结构变化 rAF 中逐行 `getComputedStyle`/`scrollHeight` 与写按钮/属性交错；`src/body.js:700` `mountChatRowSkip()` 对新挂载行执行批量测量与 `contain-intrinsic-size`/`content-visibility` 写入。
- 自有会话摘要及其 `summaryEditableComposer()` 已在 `3a1c89c` 退役，不再属于本问题路径。

#### 结构性放大点

- `src/body.js:5–10` 的 `bodyCollapsedReplyCss()` 让 `CodexTurnProcess` 在 `:52` 为每个折叠回合渲染一个包含 `:has()` 的 `<style>`；长会话切换时 O(turns) 样式表和规则整体装卸。
- `src/host-windows.css` 的窗口专用规则一直随主 CSS 加载，但 rc.3 上 `data-dsc-host-windows` 不存在，规则全不匹配。
- 当前 HEAD `67d5304` 引入的 `mountChatRowSkip` + `content-visibility` 不是本次严重卡顿根因；消融显示删掉 `content-visibility` 反而使样式重算变差。它保留，但需要验证跨会话高度缓存 key 与切换时的 O(rows) 成本。

### 2.3 涉及模块与复用能力

| 模块/文件 | 当前职责 | 可复用的能力 |
| --- | --- | --- |
| `src/body.js` | 正文样式/效果、共享 `MutationBus`、`createBodyFrameScheduler()`、流式揭示、行跳过、折叠、正文投影 | `createMutationBus`、`createBodyFrameScheduler`、`mountBodyThinkingHeader`、`dscBodyTurnRows`、`mountBodySmoothing`、`mountBodyHighlightReveal`、`mountChatRowSkip`、`mountBodyMessageFold` |
| `src/body.css` | 正文规则与 thinking/工具/代码块外观 | 已存在的稳定 `data-*` 锚点 |
| `src/style.css` / `src/header.css` | 主样式、composer/hero、侧栏、通知、frame、header、原生会话面板行 focus | 位置固定，只改选择器状态来源，声明不变 |
| `src/client.js` | 主插件注入、风格/主题、SidebarChrome、菜单/侧栏、归档提示、Popover、composer 宽度 | `ArchiveNotice`（`:232`）、`ArchiveConfirmation`（`:504`）、`Option`（`:542`）、`Popover`（`:604`）、`apply`（`:2992`） |
| `src/notifications.js` | 通知列表/条目的 DOM | JSX 静态属性与现有按钮结构 |
| `src/update.js` | 桌面更新入口（`DesktopUpdateRailButton`） | 源码状态 `view` 可推导 body 标记 |
| `src/chrome.js` | shell 标记、hero 绑定、header presenter、视图行宽度/滑块 | `ShellChrome`（`:816`）、`createConversationHeaderPresenter`（`:894`）、`sync`（`:1003`）、`useConversationHeaderChrome`（`:1116`）、`makeCollapsedNewChat`（`:1159`）、`setHeroAttribute`（`:1587`）、`makeHeroWorkspace`（`:1866`） |
| `src/header.js` | 原生会话面板入口（`data-dsc-session-panel-trigger`） | 当前 `makeNativeSessionPanelEntry`，与自有摘要无关 |
| `src/composer-context.js` | composer 布局检测与圆环接管 | `composerContextLayout`（`:156`）、`composerContextTargets`（`:190`）、`useComposerContextTakeover`（`:229`）、`mountComposerContext`（`:554`） |
| `scripts/build.mjs` | 构建 bundle 与 CSS 常量（当前 `CSS_TEXT` 拼接含 `hostWindowsCss`） | 现有 `CSS_TEXT`/`BODY_CSS_TEXT` 输出流程；`summaryHost` 兼容输出必须保留 |

### 2.4 需求方案文档对齐与裁切

| 方案文档项 | 本计划处理 | 说明 |
| --- | --- | --- |
| P0：`body:has()` 消除 | **完整覆盖，并扩展到当前 5 条** | 方案文档统计 4 条；`3a1c89c` 新增侧栏收起隐藏 launcher 的 `body:has()`，并改了桌面更新规则目标。本计划按当前 5 条处理，tooltip 采用方案 A（按需原规则），其余用 owner 标记。 |
| P1：`body.css`/`style.css`/`header.css` 热 `:has()` 清零 + CSS 守卫 + `host-windows` 条件加载 | **完整覆盖** | 采用代数化简、共享 MutationBus 投影、JSX 静态属性、focus 委托、构建拆分；冷门规则显式 allowlist。新增原生会话面板行 focus `:has()` 一并处理。 |
| P2：tooltip portal 稳定层 | **不纳入本次** | 主要收益在会话换序/重挂，不是 `retainedBy` 会话切换根因；用户本次只要求会话切换样式等价。 |
| P3：消息折叠/标题测量读写批处理 | **部分、按 trace 门禁** | `mountBodyMessageFold` 在会话切换结构变化时会运行，列入 Step 4.3 门禁；标题测量仅在标题挂载/改名/侧栏恢复触发，普通会话切换不改变标题，本轮不改。禁止在未证明收益/样式等价时引入复杂批次。 |
| P4：每轮 `<style>` 改静态规则；`host-windows` 条件加载；摘要扫描缓存等 | **采用前两项；摘要项已退役** | 每轮 `<style>` 与 `host-windows` 直接进入 Step 2/3；`src/session-summary.js` 已删除、`cordis.patch.yml` 已退役摘要，不恢复、不修改 `session-summary.mjs` 兼容输出。排序/图片/跟踪器/共享时钟不属于会话切换关键路径，本轮不做。 |
| P5：Host Sodium | **不做** | 先完成插件自身失效图治理；只有最终真实 trace 证明宿主 CSS 仍占主导且收益大于维护成本时，另立方案。 |

### 2.5 样式等价判定口径

同一状态矩阵下，旧/新实现必须满足：

1. 受影响元素的计算样式一致（颜色、背景、边框、圆角、字体、间距、透明、`display`/`visibility`、伪元素、CSS 变量结果等）。
2. 可见布局几何一致（`getBoundingClientRect()`、宽高、滚动尺寸、换行、折叠高度）。
3. 状态相关视觉一致（hover、`:focus-visible`、disabled、inert、hidden、selected、running、hero/active、light/dark、减少动效、窄窗口）。
4. `getAnimations()` 的名称、时长、延迟、缓动及阶段一致。
5. 不出现会改变用户可见状态的过渡帧/闪烁。

### 2.6 环境、版本与工作区注意事项

- 当前 HEAD 为 `3a1c89c`，自有会话摘要与独立导航轨已退役；原生会话面板入口位于 `src/header.js`，`chrome.js` 的 header presenter 使用 `data-dsc-session-panel-trigger`（`panelEntry`）而不是 summary。
- 当前工作区存在并行未提交修改（以 `git status` 为准）；它们不属于本计划。开始 Coding 前需确认这些改动稳定/提交，并在干净基线重新捕获样式/性能基线；不得回退或把它们登记为本计划改动。
- 本机安装 ASAR 为 DSH `0.3.0-rc.3`；`scripts/fixtures/local-rendering.mjs` 的 `assertRenderingHostVersion` 与正式验证目标为 `0.3.0-rc.2`。正式 rc.2 结果与 rc.3 诊断结果必须分别记录；不修改夹具版本门。
- 仓库另一份性能文档对宿主聊天行 `content-visibility` 的结论与当前 HEAD 已实现该机制存在不一致；本计划以当前代码、样式等价门禁和实际 trace 为准，保留该机制并验证其副作用。
- 方案补充文档基于较早基线（0.6.0 / `67d5304`），其中 4 条 `body:has()`、`.dsc-independent-rail`、摘要条目已与 `3a1c89c` 不一致；本计划采用其原则与门禁，但以当前代码选择器为准。

---

## 3. Implementation Steps

### Step 1

#### Target

建立真实会话切换夹具、样式等价 oracle 与性能 trace 工具：

- 修改：`scripts/fixtures/local-rendering.mjs`
- 新增：`scripts/test-session-switch-style.mjs`
- 新增：`scripts/bench-session-switch.mjs`
- 修改：`package.json`（仅 `scripts.test` 加入新的样式测试；不改变依赖或版本）

#### Current Behavior

- `local-rendering.mjs` 的 `lab.open(code, { long, count, video, lifetime })` 通过 `seed()` 挂载静态 `Chat` 组件；`panel` 场景切换 `ctx.layout.selectPanel('other')`，只是主面板装卸代理，不是真实的 `retainedBy` 会话绑定切换。
- fixture 的 `pluginInventory/list` 仅启用 `navigation`、`image-annotations`（会话摘要已退役）；没有会话切换模式，也没有比较旧/新实现计算样式、几何、动画的自动 oracle。
- 没有针对真实会话绑定切换的 CDP 失效/布局指标脚本。
- 当前工作区存在并行未提交改动；基线必须在确认这些改动稳定后捕获。

#### Change

- [ ] **Step 1.1：在 fixture 中增加真实会话切换模式。**
  - 给 `local-rendering.mjs` 的 `lab.open` 增加可选 `sessionSwitch` 参数（默认 `false`，不改变现有基准与测试行为）。
  - 在 `seed({ id, long, sessionSwitch })` 中保留现有 180 个会话、12 个项目与静态 `Chat` 结构；`sessionSwitch` 开启时：
    - 准备两个可切换会话（如 `session-0`、`session-1`），两者有不同内容与不同高度，初始 `retainedBy.mainView` 仅由 `session-0` 持有；
    - 暴露 `lr.switchSession(id)`：更新 `ctx.sessions.list` 快照中两个会话的 `retainedBy.mainView`，并通知 fixture 内部 active-session store；
    - 让 `Chat` 订阅 active-session store，以当前会话 id 为 key 重挂转录子树；外层保留 `conversation.content` / `conversation.scroll` / composer bar 结构，使 DOM 替换量与真实切换一致；
    - 暴露只读 `lr.activeSessionId`，不在产品代码中增加测试后门。
  - 保留现有 `Chat` 的用户气泡、40 轮历史、composer bar、`#typing` 输入框和侧栏，确保原有测试的 DOM 断言不变化。
- [ ] **Step 1.2：新增 `scripts/test-session-switch-style.mjs`。**
  - 使用现有 `lab()`/host fixture 入口，复用 `test-client.mjs` 中 Playwright 路径解析、ASAR 缺失跳过逻辑和浏览器启动方式。
  - 实现样式快照函数，对状态矩阵中的目标元素记录：
    - 选定/扩展后的 `getComputedStyle()`（覆盖插件 CSS 声明涉及的长属性：颜色、背景、边框、圆角、字体、间距、display/visibility/opacity、transform、content、CSS 变量等）；
    - `getBoundingClientRect()` 与 `scrollWidth/scrollHeight/clientWidth/clientHeight`；
    - `getAnimations()` 的 `animationName`、时长、延迟、缓动与当前阶段。
  - 状态矩阵必须覆盖本计划更改的规则族：
    1. 会话切换 A→B→A；空白/hero 会话；运行/流式会话切换；thinking（有/无 detail）；工具 running/ok/error；代码块（有/无 banner、line numbers、wrap）；折叠/展开 turn-process（有/无 answer、异常/停止）；长消息折叠。
    2. composer：hero/active、输入可编辑/禁用/工作区菜单、context ring 接管、dock 为空/被其他插件项占用、host stats 存在、模型单一/双控件；窗口窄宽。
    3. 侧栏项目/会话行 hover、`:focus-visible`、active、archive、pin；通知条目有/无操作、单操作/双操作、focus/hover；命令菜单 option trailing；**原生会话面板行 `[data-session-panel] [data-session-panel-row] > button[data-row-part="body"]:focus-visible`**。
    4. header leading 存在/不存在、conversation content 有/无 chat flow（含嵌套 conversation content）、panel 切换导致 frame/center 活跃状态变化；**侧栏收起时 `.dsc-gear-launcher`/`.dsc-desktop-update-launcher` 隐藏**；**桌面更新入口出现时 `.dsc-sidebar .dsc-tree-scroll` 底部留白**。
    5. tooltip 展示/关闭/hover/focus-visible/disabled；归档提示与失败 Toast；桌面更新入口出现/消失。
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
    - 强制布局调用栈采样（记录发生强制布局的插件函数）。
  - 脚本仅用于诊断/对照，不把易波动的耗时阈值写成 CI 硬断言。
- [ ] **Step 1.4：在改动任何产品源码前捕获基线与基线 bundle。**
  - 先确认并处理当前工作区并行未提交改动（以 `git status` 为准）：若仍存在，先暂停请求确认，不在混合状态编码；确认稳定后，以当时构建产物 `lib/client.js` 作为基线。
  - 运行 `node scripts/bench-session-switch.mjs --candidate lib/client.js`，保存基线结果供后续对照。
  - 记录基线中 `body.css:103` 的 `BODY` 子树失效次数、`style.css:352/1846` tooltip 条件规则、`style.css:713/716` 新规则和 `1947` 原生会话面板行 focus 的当前状态。
- [ ] **Step 1.5：登记新测试。**
  - 在 `package.json` 的 `scripts.test` 末尾加入 `scripts/test-session-switch-style.mjs`（不改变其他脚本、版本或依赖）。

#### Reason

- 用户已明确只要求样式等价；必须先有可复核的旧/新样式差分 oracle，才能安全地把 `:has()` 替换为标记。
- 原 benchmark 的 `panel` 场景不是真实会话绑定切换；必须新增对照，避免用错误场景证明修复。
- 基线必须在稳定工作树上采集，否则并行未提交改动会污染结果。

#### Risk

- 夹具不是完整 Electron 桌面环境；若缺少某个宿主 DOM 状态，样式等价测试会出现盲区。
- 绝对像素几何可能受字体/浏览器版本影响；测试应优先记录受影响元素的计算样式和相对几何，并对必要绝对几何固定浏览器/字体环境。
- `test-session-switch-style.mjs` 使用 Playwright，在缺少 `DSH_ASAR`/浏览器时按规则跳过，最终报告单列 skip。

#### Verification

- `node --test scripts/test-session-switch-style.mjs`（带宿主/Playwright 环境）：基线自检 0 样式差异；不修改产品文件。
- `DSC_STYLE_BASELINE_BUNDLE=<基线bundle> node --test scripts/test-session-switch-style.mjs`：对未修改候选 0 差异。
- `node scripts/bench-session-switch.mjs --baseline <基线bundle> --candidate <基线bundle> --switches 8`：记录 A/A 噪声与基线失效事件。
- `git diff --check`：PASS。

---

### Step 2

#### Target

消除正文失效图、每回合动态样式和正文/侧栏焦点标记：

- 修改：`src/body.css`
- 修改：`src/body.js`
- 修改/扩展测试：`scripts/test-body-reasoning.mjs`、`scripts/test-body-work-steps.mjs`、`scripts/test-body-smoothing.mjs`、`scripts/test-body-message-fold.mjs`、`scripts/test-session-switch-style.mjs`

#### Current Behavior

- `src/body.css` 当前有 18 行含 `:has(`：
  - `102,103,104,114,306`：thinking 规则以 `[data-process-activity="thinking"]:has(> [data-shimmer])` 开头；其中 `103` 已被 trace 证实触发 `Invalidation set invalidates subtree BODY`；
  - `130`：依赖 `:has(> [data-shimmer] > :first-child > :first-child[data-dsc-body-thinking-detail])` 隐藏宿主重复 shimmer；
  - `144,146,148,149`：用 `:has([data-shimmer])` 决定运行态颜色；
  - `98`：用 flow `:has(.dsc-body-turn[data-dsc-body-running])` 隐藏重复 running 提示；
  - `76`：`button:has([data-compaction-icon="context"])`；
  - `188–189`：disclosure 行 `:has(:focus-visible)`；
  - `354,360,365,371`：`.md-code-block:has(> [data-code-block-content]):has(> * > [data-code-block-banner])`。
- `src/body.js:5–10` `bodyCollapsedReplyCss()` 为每个折叠回合生成带 `:has()` 的规则，`CodexTurnProcess`（`:18–52`）在 JSX 中渲染 `<style>`。
- `src/body.js` 当前 `BODY_MUTATION_ATTRIBUTES`（`:930`）不包含 `aria-haspopup`、`contenteditable`、`aria-disabled`、`inert`、`aria-hidden`、`disabled`、`data-sidebar-collapsed`、`data-global-panel`、`data-phase`、`data-chat-turn` 等后续投影所需属性。
- `src/style.css:831–847`、`1015–1017` 以及 **`1947`** 使用 `:has(:focus-visible)` / `:has(> button[data-row-part="body"]:focus-visible)`；当前没有统一的键盘焦点标记。

#### Change

- [ ] **Step 2.1：重写 thinking 规则的冗余 `:has()`。**
  - 将以下选择器中的 `[data-process-activity="thinking"]:has(> [data-shimmer])`：
    - `src/body.css:102`
    - `src/body.css:103`
    - `src/body.css:104`
    - `src/body.css:114`
    - `src/body.css:306`（`@media (prefers-reduced-motion: reduce)` 内）
    替换为 `[data-process-activity="thinking"][data-process-activity]`。
  - 原因：后续的 `> [data-shimmer]` 已经保证直接子元素存在，匹配集合不变；重复属性精确补回 `:has(> [data-shimmer])` 的 `(0,1,0)` 特异性。
  - 不改声明、顺序、`@media` 包裹与动画。
- [ ] **Step 2.2：为 thinking header 添加 owner 标记，去掉 `body.css:130` 的 `:has()`。**
  - 在 `src/body.js` 增加常量 `const DSC_BODY_THINKING_DECORATED = 'data-dsc-body-thinking-decorated';`。
  - 在 `mountBodyThinkingHeader().decorate(header)` 中，当找到 `DSC_BODY_THINKING_TEXT` 并写入 `DSC_BODY_THINKING_DETAIL` 时，同步 `header.setAttribute(DSC_BODY_THINKING_DECORATED, '')`；在 `forget(header)` 中移除该属性。
  - 将 `src/body.css:130` 改为基于 `[data-dsc-body-thinking-decorated]` 的属性选择器，并补齐与原先 `:has(...)` 相同的特异性；保留 `> [data-shimmer] > [aria-hidden="true"]` 结构和 `display: none`。
- [ ] **Step 2.3：添加正文标记投影器并接入共享 `MutationBus`。**
  - 在 `src/body.js` 新增 `function mountBodyDomProjection(bus)`，返回清理函数；在 `mountCodexBody(ctx)`（当前 `:2729`）中通过 `ctx.effect(() => mountBodyDomProjection(bus), 'codex-style: body DOM state projection')` 注册。
  - 只使用现有 `createMutationBus(document.body)`，不新建全局观察器；为 projector 扩展 `BODY_MUTATION_ATTRIBUTES` 所需状态属性（至少按后续步骤需要加入 `aria-haspopup`、`contenteditable`、`aria-disabled`、`inert`、`aria-hidden`、`disabled`、`data-sidebar-collapsed`、`data-global-panel`、`data-phase`、`data-chat-turn`；现有 subscriber 各自按自身 `attributes` 过滤，不改变它们的接收集合）。
  - 投影器负责以下窄标记（每个标记都必须等价于原 `:has()` 条件）：

    | 目标元素 | 标记 | 等价条件 / 更新方式 |
    | --- | --- | --- |
    | `[data-process-activity]` / `[data-variant]` / `[data-tool]` | `data-dsc-shimmer-present` | 元素存在 `[data-shimmer]` 后代；在 `[data-shimmer]` 节点或相关祖先增删/属性变化时更新 |
    | `.md-code-block` | `data-dsc-code-block-content` | `:scope > [data-code-block-content]` 存在 |
    | `.md-code-block` | `data-dsc-code-block-banner` | `:scope > * > [data-code-block-banner]` 存在 |
    | compaction flow 内 `button` | `data-dsc-compaction-context` | `button.querySelector('[data-compaction-icon="context"]')` 存在 |
    | flow 元素 | `data-dsc-body-flow-running` | flow 内存在 `.dsc-body-turn[data-dsc-body-running]`；由 `CodexTurnProcess` 的 layout effect 维护引用计数，并在 projector 中重算兜底 |

  - 在 `onRecords` 中只处理与目标节点相关的 added/removed/target：
    - 新增/替换子树时，对 `[data-shimmer]`、`[data-process-activity]`、`[data-variant]`、`[data-tool]`、`.md-code-block`、`[data-compaction-icon="context"]`、`.dsc-body-turn` 做限定查询，不全树扫描；
    - 移除节点时更新仍连接的最近 owner；对已脱离节点不保留强引用；
    - `onResume` 时重算已记录/已标记节点，清理断开节点的标记。
  - 更新 `src/body.css` 的对应选择器为标记选择器：
    - `body.css:98`：`:is([data-chat-flow], [data-slot="conversation.chat.flow"])[data-dsc-body-flow-running] > [data-chat-running]`；
    - `body.css:144,146`：使用 `[data-dsc-shimmer-present]`；
    - `body.css:148,149`：`:not([data-state="running"]):not([data-dsc-shimmer-present])`；
    - `body.css:76`：`button[data-dsc-compaction-context]`；
    - `body.css:354,360,365,371`：`.md-code-block[data-dsc-code-block-content][data-dsc-code-block-banner]`。
  - 每条改写都保持原声明、顺序、媒体条件，并补足因去掉 `:has()` 损失的特异性；具体由样式等价测试验证。
- [ ] **Step 2.4：添加键盘焦点委托标记，替换 disclosure/sidebar/notification/原生会话面板 focus 的 `:has()`。**
  - 在 `src/body.js` 新增 `function mountKeyboardFocusMarker()`（或在 `mountCodexBody` 中内联安装）：
    - owner 集合：
      - `[data-disclosure-row][data-expandable]`（`body.css:188–189`）；
      - `.dsc-thread` / `.dsc-project`（`style.css:831–847`）；
      - `.dsc-notification-entry`（`style.css:1015–1017`）；
      - `[data-session-panel-row]`（`style.css:1947`）：仅在直接子元素 `button[data-row-part="body"]` 是当前 `:focus-visible` 目标时标记（不是任意后代）。
    - 监听 `document` 捕获阶段的 `focusin`、`focusout`、`pointerdown`、`keydown`；在 `focusout`/`pointerdown`/`keydown` 后用微任务同步 `document.activeElement`。
    - 给满足条件的最近 owner 设置 `data-dsc-keyboard-focus`，清除此前其他 owner 的标记；清理时移除事件监听和所有已标记属性。
  - 在 `src/style.css` 与 `src/body.css` 中将对应 `:has(:focus-visible)` 替换为 `[data-dsc-keyboard-focus]`：
    - `style.css:831,832,833,836,847` 的 `.dsc-thread` / `.dsc-project`；
    - `style.css:1015–1017` 的 `.dsc-notification-entry`；
    - `style.css:1947` 的 `[data-session-panel-row][data-dsc-keyboard-focus]`（保留第二个选择器 `[data-activity-row]:focus-visible`，补齐特异性）；
    - `body.css:188–189` 的 `[data-disclosure-row][data-expandable]`。
  - 保留规则中已有的 `:hover`、`:focus-visible` 分支；不把 `:has(:focus-visible)` 简单替换成 `:focus-within`，以保持鼠标聚焦与键盘 `:focus-visible` 的视觉差异。
- [ ] **Step 2.5：移除 per-turn `<style>`，改用静态回复隐藏规则与投影。**
  - 删除 `src/body.js:5–10` 的 `bodyCollapsedReplyCss()` 和 `CodexTurnProcess` 中的 `<style>` 子节点（当前 `:52`）。
  - 在 `src/body.js` 保留/扩展 `dscBodyTurnRows(header)`（`:62`），新增 `function dscBodySyncTurnReplies(turnProcessRow)`：
    - 从 turn-process 行读取 `data-chat-turn` 和 `.dsc-body-turn__label[aria-expanded]`；
    - 收集同 `data-chat-turn` 的后续兄弟行中匹配 `[data-chat-flow-kind="assistant-step"]:not([data-chat-group-part="reasoning"])` 的行；
    - 若 `aria-expanded === 'false'`：
      - `hasAnswer`（由 `CodexTurnProcess` 写入插件属性 `data-dsc-turn-has-answer`）：给除最后一条外的所有匹配回复设置 `data-dsc-turn-reply-hidden` 与 `data-dsc-turn-reply-earlier`；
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

#### Reason

- 直接移除已由 trace 证实的 `BODY` 子树失效源，并清理正文热路径的关系选择器。
- `bodyCollapsedReplyCss` 使长会话在每次切换时装卸 O(turns) 样式表；静态规则 + 投影器将这部分成本从浏览器样式引擎移到一次轻量 DOM 标记更新。
- 焦点标记统一维护可覆盖 `3a1c89c` 新增的原生会话面板行 focus 规则，避免后续遗漏。

#### Risk

- thinking/shimmer/turn 标记若在宿主节点复用或宿主属性异步变化时未更新，会导致颜色或 `display` 与旧实现不同。
- 焦点委托若只监听 `focusin` 不处理 `focusout`/指针模态切换，可能在鼠标点击后残留 `data-dsc-keyboard-focus`；原生会话面板行要求仅直接子 body 按钮 focus-visible，不能用普通 closest 放宽。
- per-turn 回复投影必须覆盖：`hasAnswer=true` 保留最后一条；`hasAnswer=false` 隐藏全部；展开、折叠、异常/中断回合不折叠；host 替换同回合回复节点、切会话重挂；reasoning 行、工具行、末轮回答不被误标。
- 规则特异性若未补齐，可能被宿主或插件的更高权重规则覆盖，造成样式差异。

#### Verification

- `node --test scripts/test-body-reasoning.mjs scripts/test-body-work-steps.mjs scripts/test-body-smoothing.mjs scripts/test-body-message-fold.mjs`（按环境要求设置 `DSH_ASAR`、`DSC_PLAYWRIGHT_PATH`、`DSH_BROWSER_EXECUTABLE`）。
- 新测试断言：
  - `src/body.css` 不再含 thinking 规则中的 `:has(> [data-shimmer])` 与 `bodyCollapsedReplyCss` 动态规则；
  - 运行/完成 thinking 与 tool 的颜色、compaction、代码块、disclosure focus、原生会话面板行 focus 的样式与旧实现一致；
  - 折叠回合隐藏目标回复、保留最终回答、展开恢复、切会话/节点替换后状态正确；
  - `CodexTurnProcess` 输出中不存在 `<style>`；
  - `DSC_STYLE_BASELINE_BUNDLE` 差分中 thinking/tool/disclosure/code-block/turn 状态样式差异为 0。
- 运行 `scripts/bench-session-switch.mjs` 对比改动前后，确认 `body.css:103` 不再产生插件 `BODY` 子树失效。

---

### Step 3

#### Target

替换其余会话切换热路径 `:has()`（含 `3a1c89c` 新增规则），并条件注入 `host-windows.css`：

- 修改：`src/style.css`
- 修改：`src/header.css`
- 修改：`src/client.js`
- 修改：`src/notifications.js`
- 修改：`src/update.js`
- 修改：`src/chrome.js`
- 修改：`src/composer-context.js`
- 修改：`src/body.js`（投影器扩展）
- 修改：`scripts/build.mjs`
- 新增：`src/tooltip-tint.css`（仅当采用 P0 方案 A 时；见 Step 3.1）
- 修改/扩展测试：`scripts/test-client.mjs`、`scripts/test-theme.mjs`、`scripts/test-host-signatures.mjs`、`scripts/test-session-switch-style.mjs`

#### Current Behavior

- `src/style.css` 当前 5 条 `body:has()`：
  - `352`、`1846`：composer model listbox 按钮 hover/focus-visible 时给 `[role="tooltip"]` 上深/浅色；
  - `568–569`：归档提示存在且失败 `[role="alert"]` 含 `[data-dsc-archive-confirm-failure]` 时定位到底部；
  - `713–714`：侧栏收起（`[data-dsc-frame][data-sidebar-collapsed]`）时隐藏 `.dsc-gear-launcher` / `.dsc-desktop-update-launcher`；
  - `716`：`.dsc-desktop-update` 存在时给 `.dsc-sidebar .dsc-tree-scroll` 增加 `padding-bottom: 88px`。
- `src/style.css` 其余热路径：
  - composer/hero/dock：`246,257,260,264,268,279,289,296,301,310,313,322,325,381,391,399,408,410,427,473,474`；
  - 侧栏/通知/菜单：焦点 `831–847`、`1015–1017` 已在 Step 2.4 处理；结构 `1009–1010`（通知操作）和 `1088`（菜单 option trailing）待处理；
  - 回到底部：`1848–1849`；
  - hero brand：`772`；
  - frame/center：`1746,1769,1774,1784`；
  - 原生会话面板行 focus `1947` 已在 Step 2.4 处理；
  - 冷门 allowlist：`72,118,241,440,458`。
- `src/header.css:120,125,139` 用 `:has()` 判断 header leading 与 content 内 chat flow。
- `scripts/build.mjs` 当前第 32 行把 `hostWindowsCss` 拼入主 `CSS_TEXT`；`summaryHost` 与 `lib/session-summary.js` 兼容输出需保留。
- `src/host-windows.css` 当前 34 行含 `:has(`，全部带 `data-dsc-host-windows="0.3.0-rc.2"` 门控；rc.3 上永不匹配。
- `scripts/test-host-signatures.mjs:89–97` 断言主 `CSS_TEXT` 末尾包含完整 `host-windows.css`；`scripts/test-client.mjs:10014` 附近 hostShellFixture 也依赖主 `CSS_TEXT` 中拼接 `host-windows.css`。
- `src/chrome.js` 当前 header presenter 变量为 `panelEntry`（`:1045`），不再有 summary；`src/header.js` 使用 `data-dsc-session-panel-trigger` 原生会话面板入口。
- `src/client.js` 当前 `ArchiveNotice`（`:232`）、`ArchiveConfirmation`（`:504`）、`Option`（`:542`）、`apply` 样式 effect（`:3045–3053`）；`src/update.js` `DesktopUpdateRailButton`；`src/notifications.js` 通知条目 `:659` 起。

#### Change

- [ ] **Step 3.1：处理 5 条 `body:has()`（优先采用方案文档 P0 的首选思路）。**
  - **Tooltip 配色（`style.css:352/1846`）——优先方案 A：按需挂载原规则**
    - 将两条规则**原文不动**地移到新文件 `src/tooltip-tint.css`（选择器、声明、特异性均不变；从 `style.css` 删除对应规则）。
    - `scripts/build.mjs` 读取 `src/tooltip-tint.css`，在 bundle 中输出独立常量 `TOOLTIP_TINT_CSS_TEXT`，不把它并入主 `CSS_TEXT`。
    - `src/client.js` 样式 effect 启动时插入 `<style data-dsc-tooltip-tint>`（初始 `sheet.disabled = true`），不要每次 tooltip 开合都增删 `<head>` DOM（避免触发宿主 `ThemePresenter` 的 head 样式观察器）。
    - 在 `mountBodyDomProjection(bus)`（Step 2.3 的共享 bus）中增加一个轻量 childList 订阅：跟踪页面中是否存在 `[role="tooltip"]:not(:where(.dsc-composer-context-preview))`（含 inline 与 body portal；只检查 added/removed/target 节点，不做全树扫描），以此为唯一条件切换 `style.sheet.disabled`；初始挂载时扫描一次。
    - 规则文本与级联：必须验证独立样式表放在主样式之后时，tooltip 的背景/文字/边框计算样式与旧 `style.css` 中段完全一致。若存在同特异性顺序冲突，使用构建期 CSS 分段保持原相对位置，或回退方案 B（见下），但不得带着未验证的级联差异上线。
    - 方案 B 回退（仅当 A 无法保持级联/时序等价时）：在 composer 投影器中通过边界事件（pointerover/out、focusin/out、pointerdown、keydown/keyup、按钮挂载/disabled/aria-haspopup 变化）维护 body `data-dsc-composer-listbox-tint`，在原位置改写规则并补齐原 `:has()` 特异性；必须通过 hover/focus-visible/disabled/窗口失焦状态矩阵。
  - **归档提示与失败 Toast（`style.css:568–569`）**
    - `ArchiveNotice` 在 `useLayoutEffect` 中根据当前 `notice.current` 设置/清理 `document.body` 的 `data-dsc-archive-notice`。
    - `ArchiveConfirmation` 在失败 `error` 存在时，于布局阶段查找 `[data-dsc-archive-confirm-failure]` 最近的 `[role="alert"]`，设置 `data-dsc-archive-failure-alert`；清理或 Toast 卸载时移除。
    - 将规则改为 `body[data-dsh-codex-style][data-dsc-archive-notice] [role="alert"][data-dsc-archive-failure-alert] { top: auto; bottom: 24px; }`，补齐特异性。
  - **侧栏收起隐藏 launcher（`style.css:713–714`，`3a1c89c` 新增）**
    - 在 `mountBodyDomProjection` 中监听 `[data-dsc-frame]` 的 `data-sidebar-collapsed` 属性（加入 `BODY_MUTATION_ATTRIBUTES`）与 frame 节点增删；据此维护 `document.body` 的 `data-dsc-sidebar-collapsed`。
    - 将规则改写为 `body[data-dsh-codex-chrome][data-dsc-sidebar-collapsed] :is(.dsc-gear-launcher, .dsc-desktop-update-launcher) { display: none; }`，补齐原 `:has([data-dsc-frame][data-sidebar-collapsed])` 的特异性；清理/onResume 时重算。
  - **桌面更新侧栏留白（`style.css:716`）**
    - `DesktopUpdateRailButton`（`src/update.js`）在 `useLayoutEffect` 中根据 `view` 是否存在设置/清理 `document.body` 的 `data-dsc-desktop-update`（hook 必须在提前 `return null` 前无条件调用）。
    - 将规则改写为 `body[data-dsh-codex-chrome][data-dsc-desktop-update] .dsc-sidebar .dsc-tree-scroll { padding-bottom: 88px; }`，补齐特异性。
- [ ] **Step 3.2：实现 composer/hero DOM 状态投影器。**
  - 在 `src/composer-context.js` 新增 `function mountComposerDomProjection(bus)`（不依赖 `configForms`，可在 composer-context 功能未启用时独立工作），在 `mountCodexBody(ctx)` 中无条件以共享 `bus` 注册。
  - Projector 只在相关变化时更新：mutation target/added/removed 位于 `[data-slot="conversation.composer.bar"]`、`[data-composer-card]`、`[data-composer-dock]`、`[data-conversation-region="composer"]`、`[data-dsc-hero-workspace-row]`、`[data-conversation-content][data-content-phase="hero"]` 内，或相关属性（`hidden`、`inert`、`aria-hidden`、`aria-disabled`、`aria-haspopup`、`contenteditable`、`disabled`、`data-dsc-context-empty`、`data-dsc-context-retired`、`data-content-phase`）变化；不能对每次 token 变更全页扫描。
  - 按原规则条件计算并在目标元素上设置/清理以下标记（实现时在 JS 中对局部候选元素做与原选择器等价的结构判断；如使用 `.matches(':has(...)')` 仅针对局部候选，不写入 CSS）：

    | 原规则（`src/style.css` 当前行） | 目标元素 | 新标记 |
    | --- | --- | --- |
    | `246` | `conversation.composer.bar` 直接子包装器 | `data-dsc-composer-slot` |
    | `257` | `[data-composer-card]` | `data-dsc-composer-menu-input` |
    | `260` | `[data-composer-card]` | `data-dsc-composer-editable` |
    | `264`/`268` | `[data-composer-dock]` | `data-dsc-dock-empty` |
    | `279`/`289` | composer bar 直接子包装器 | `data-dsc-composer-tuck` |
    | `296`/`301` | composer bar 直接子包装器 | `data-dsc-composer-host-stats` |
    | `310`/`313`/`322`/`325` | 命中的 `[data-composer-card]` 后代控件行 | `data-dsc-composer-compact` |
    | `381` | `[data-slot="conversation.composer.bar"]` 的直接父容器 | `data-dsc-composer-bar-parent` |
    | `391`/`399`/`408`/`410` | `[data-dsc-hero-workspace-row]` | `data-dsc-hero-has-context` |
    | `427` | `[data-dsc-hero-workspace-row]` 的直接子包装器 | `data-dsc-hero-options-only` |
    | `473`/`474` | `[data-composer-card]` | `data-dsc-composer-placeholder-free` |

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
  - **回到底部（`style.css:1848–1849`）**
    - 在 `mountBodyDomProjection(bus)` 中，当带 `aria-label="回到底部"` 或 `"Back to bottom"` 的按钮增删/属性变化时，给其 `parentElement` 设置/清理 `data-dsc-back-to-bottom-slot`（必须位于 `[data-conversation-scroll]` 内）。
    - 改写两条规则为 `[data-conversation-scroll] [data-dsc-back-to-bottom-slot]` 及 `... > button`，补齐原 `:has(> button:is(...))` 的特异性。
  - **通知条目结构（`style.css:1009–1010`）**
    - 在 `src/notifications.js` 的通知条目 JSX 计算 `actionCount = Number(canPin) + Number(canArchive)`：
      - 给 `.dsc-notification-entry` 加 `data-dsc-notification-actions`（`actionCount > 0`）和 `data-dsc-notification-single-action`（`actionCount === 1`）；
      - 将两条 padding-inline-end 规则改为属性选择器并补齐特异性。
    - 通知 focus 规则（`1015–1017`）已由 Step 2.4 的 `data-dsc-keyboard-focus` 覆盖。
  - **命令菜单 option（`style.css:1088`）**
    - 在 `src/client.js` 的 `Option` 组件中，当 `menuKey` 存在时设置 `data-dsc-option-trailing`；在 copy-trigger 按钮（渲染 `.dsc-sidebar-copy-chevron` 时）同样设置 `data-dsc-option-trailing`；将 `:has(> :is(.dsc-menu-key, .dsc-sidebar-copy-chevron))` 改为 `.dsc-option[data-dsc-option-trailing]`。
  - **Hero brand（`style.css:772`）**
    - 在 composer/hero projector 或 `src/chrome.js` 现有 hero 绑定中，当 `span` 存在直接子 `[data-slot="conversation.hero.brand.mark"]` 时，给其后一个兄弟 `span` 设置 `data-dsc-hero-brand-dup`，条件变化时清理。
    - 将规则改写为 `... span[data-dsc-hero-brand-dup] { display: none; }`（保留前置 `hero` 与 `.dsc-hero` 条件），补齐特异性。
  - **原生会话面板行 focus（`style.css:1947`）** 已在 Step 2.4 覆盖，不在本步重复改写。
- [ ] **Step 3.4：替换 frame/center 与 header 的 `:has()`。**
  - **Frame/center（`style.css:1746,1769,1774,1784`）**
    - 在 `mountBodyDomProjection(bus)` 中，当 `[data-slot="main.conversation"]`、`[data-phase]`、`[data-global-panel]`、`[data-dsc-frame]`、`[data-dsc-center-column]` 发生结构/属性变化时，基于原条件分别计算并设置/清理：
      - `frame[data-dsc-conversation-active]`（等价原 `frame:has(> center > :not([data-global-panel]) [data-slot="main.conversation"] > [data-phase])`）；
      - `center[data-dsc-conversation-active]`（等价原 `center:has(> :not([data-global-panel]) [data-slot="main.conversation"] > [data-phase])`）。
    - 将四条规则中的 `:has(...)` 替换为 `[data-dsc-conversation-active]`；使用 JS 条件求值确保与原条件一致，并补齐特异性。
  - **Header（`header.css:120,125,139`）**
    - `header.css:120`：`createConversationHeaderPresenter.sync()`（当前 `src/chrome.js:1003`）在结构阶段检测 `header` 是否直接拥有 `[data-conversation-header-leading]`，设置/清理 `data-dsc-header-has-leading`；规则改为 `header[data-window-drag][data-dsc-header-has-leading]`。
    - `header.css:125,139`：在 `mountBodyDomProjection(bus)` 中，当 `[data-chat-flow]`/`[data-slot="conversation.session"]`/`[data-slot="conversation.view"]`/`[data-conversation-content]` 结构或 `data-content-phase` 变化时，对受影响的 `[data-conversation-content]` 计算与原选择器等价的条件（注意排除嵌套 `[data-conversation-content] [data-conversation-content] *`），设置/清理 `data-dsc-content-has-flow`；两条规则改为 `[data-conversation-content][data-content-phase="active"][data-dsc-content-has-flow]::before`，保留原路径并补齐特异性。
    - `src/chrome.js` 当前 header presenter 使用 `panelEntry`（`:1045`，选择 `[data-dsc-session-panel-trigger]`），不得引入已退役的 summary 变量或引用。
- [ ] **Step 3.5：冷门规则显式 allowlist，不强行改写。**
  - 以下当前规则不进入本步改写，列入 Step 5 静态 allowlist，并要求在真实会话切换 trace 中确认未触发插件 `BODY` 子树失效：
    - `src/style.css:72`（changes hover preview）；
    - `src/style.css:118`（goal bar textarea）；
    - `src/style.css:241`（approval/question/plan review 浮层）；
    - `src/style.css:440,458`（hero more panel 内部 label/branch 包装）。
  - 若 Step 5 的 trace 发现其中任何一条在会话切换中产生插件失效，再按相同 owner/标记模式处理，不提前扩大范围。
- [ ] **Step 3.6：将 `host-windows.css` 拆出主 CSS 并按宿主标记注入。**
  - `scripts/build.mjs`：
    - 当前：`const css = tokens.replace(':root', 'body[data-dsh-codex-style]') + '\n' + chromeCss + '\n' + ownCss + '\n' + hostWindowsCss;`
    - 改为：`const css = tokens.replace(':root', 'body[data-dsh-codex-style]') + '\n' + chromeCss + '\n' + ownCss;`
    - 模板输出增加 `const HOST_WINDOWS_CSS_TEXT = ${JSON.stringify(hostWindowsCss)};`；
    - 若 Step 3.1 采用方案 A，同时输出 `TOOLTIP_TINT_CSS_TEXT`；
    - **保留** `summaryHost` 读取与 `writeFile(lib/session-summary.js, summaryHost)`，不要因会话摘要 UI 退役而删除该兼容 Host 输出。
  - `src/client.js` `apply(ctx)` 样式 effect（当前 `:3045–3053`）：
    - 保留主 `<style data-dsh-codex-style>` 文本为 `CSS_TEXT`；
    - 当 `ctx.get('modules')?.manifest?.release?.version === HOST_WINDOWS_RELEASE` 时，创建 `<style data-dsc-host-windows>` 并设置 `textContent = HOST_WINDOWS_CSS_TEXT`，在主样式之后、skills 样式之前插入；
    - 清理时移除该 style 节点；不支持的宿主不创建该节点；
    - 不修改 `mountCodexTheme` 的版本门和属性恢复语义。
  - 更新受影响的测试装配（仅测试装配变化，不改变断言意图）：
    - `scripts/test-host-signatures.mjs` 中“generated CSS includes the complete scoped override”测试改为断言 `HOST_WINDOWS_CSS_TEXT` 常量包含完整 `src/host-windows.css`，且主 `CSS_TEXT` 不再拼接它；
    - `scripts/test-client.mjs` 的 hostShellFixture（当前 `host-windows.css` 注入处理位于约 `:10014` 起）改为使用独立 `HOST_WINDOWS_CSS_TEXT`/独立 `<style>` 注入，不假定主 `CSS_TEXT` 内含 host-windows 规则；
    - `scripts/test-theme.mjs` 中只检查 `CSS_TEXT` 的静态断言按需要补查 `TOOLTIP_TINT_CSS_TEXT`；不删除原 tooltip 视觉断言。

#### Reason

- 移除当前全部 5 条 `body:has()` 及会话切换热路径关系选择器，避免局部 DOM 更新让浏览器全树试探。
- 把 tooltip、归档提示、桌面更新、侧栏收起、composer、侧栏/通知、header/frame 等状态继续由原有 owner 计算，只把结果以窄属性或按需原规则交给 CSS，保持样式等价。
- 按需加载 `host-windows.css` 消除 rc.3 上全部不匹配的窗口规则；rc.2 下顺序与样式保持一致。
- 原生会话面板行 focus 规则已在 Step 2.4 覆盖，避免 `3a1c89c` 新规则遗漏。

#### Risk

- Tooltip 方案 A 或 B 的错误选择会影响 hover/focus-visible/disabled/级联顺序；方案 A 必须验证独立样式表位置不改变计算样式，方案 B 必须验证状态转移无残留。
- `body:has()` → body 标记改变了样式的失效路径，但标记更新必须与对应状态同步；侧栏收起/桌面更新等标记若在卸载后残留会造成错误显隐/留白。
- composer/hero 规则嵌套深且存在重复选择器（直接 content 与 slot-factory 路径）；改写必须逐条对照原条件，不能只改其中一条。
- 新增标记属性可能被宿主或其他插件的无过滤观察器看到；统一使用 `data-dsc-*` 命名，并在卸载/切会话时清理。
- `host-windows.css` 拆分后若样式插入位置不在主样式之后、skills 之前，rc.2 的层叠结果可能变化。
- 当前并行未提交改动可能在执行时仍在变化；涉及共享文件（如 `src/chrome.js`）的修改必须基于已确认的稳定版本。

#### Verification

- `DSC_STYLE_BASELINE_BUNDLE=<基线bundle> node --test scripts/test-session-switch-style.mjs`：所有 Step 3 对应状态样式/几何/动画差异为 0。
- 对 composer/hero、tooltip（A/B 方案对应状态）、归档提示/失败 Toast、桌面更新与侧栏留白、侧栏收起 launcher、回到底部、侧栏/通知/菜单焦点、原生会话面板行焦点、frame/center、header 做交互状态测试；断言标记在有/无状态间正确切换与清理。
- `node --test scripts/test-theme.mjs scripts/test-host-signatures.mjs`：宿主版本标记、窗口样式、tooltip 静态规则和主题契约测试通过；rc.3 不创建窗口样式，rc.2 保持原行为。
- `npm run build`：成功，`lib/client.js` 包含 `HOST_WINDOWS_CSS_TEXT`，主 `CSS_TEXT` 不再包含 host-windows 规则（以及方案 A 下的 `TOOLTIP_TINT_CSS_TEXT`）。
- `scripts/bench-session-switch.mjs`：插件导致的 `BODY` 子树失效为 0 或仅剩 allowlist 之外未发现的异常（若出现则 STOP 并走 Plan Adjustment）。

---

### Step 4

#### Target

减少会话切换关键帧的强制布局读取，并对方案文档 P3 的残余路径做 trace 门禁：

- 修改：`src/body.js`
- 条件修改（仅 trace 证明时）：`src/chrome.js`、`src/composer-context.js`
- 修改/扩展测试：`scripts/test-body-smoothing.mjs`、`scripts/test-client.mjs`、`scripts/test-session-switch-style.mjs`

#### Current Behavior

- `src/body.js:1411` `mountBodySmoothing.syncStates()` 在 MutationBus 回调中遍历全部 `[data-conversation-session]` 并对每个 view 调用 `getClientRects()`；即使 `states.size === 0` 且没有 `[data-streaming]` 也执行。
- `src/body.js:1876` `mountBodyHighlightReveal.syncRoots()` 的最终循环也在没有流式根时对所有 conversation view 调用 `getClientRects()`。
- `src/body.js:700` `mountChatRowSkip()` 使用 `dscChatRowKey(row)`（`data-chat-node-key|kind|group-part`）作为高度缓存 key，不含会话维度；每次新会话挂载会对所有新行排队测量并写入 `contain-intrinsic-size` / `content-visibility`。
- `src/body.js:2459` `mountBodyMessageFold()` 在结构变化 rAF 中逐行 `getComputedStyle` + `scrollHeight` 与写操作交错。
- `src/composer-context.js:229–335` 的 `useComposerContextTakeover` 通过 `queueMicrotask(sync)` 触发布局读取与属性写入。
- `src/chrome.js:894/1003` header presenter 的读写顺序为“先读初始 header → 写标记 → 读 actions/panelEntry → 写行宽 → 读 tabs → 写滑块”；该顺序决定最终几何，不能直接重排为“先全写后全读”。
- 会话摘要已退役，不存在 `summaryEditableComposer()` 路径。

#### Change

- [ ] **Step 4.1：移除无流式内容时对 conversation view 的同步 `getClientRects()`。**
  - 在 `mountBodySmoothing.syncStates()` 与 `mountBodyHighlightReveal.syncRoots()` 中：
    - 当 `states.size === 0`（平滑）或 `roots.size === 0`（高亮）且当前没有 `[data-streaming]` 根时，不在 MutationBus 回调/微任务中遍历所有 `[data-conversation-session]` 调用 `getClientRects()`。
    - 将“建立空会话基线/更新 `seenViews`”迁移到现有 `scheduler.request({ read, write })` 的 rAF 读阶段；在 `read` 中读取视图可见性，在 `write` 中更新 `seenViews` / `watchedViews`，不产生可见样式写入。
    - `watchView(view)` 增加延迟可见性选项：在非流式结构变化路径不立即 `getClientRects()`，由 rAF 读阶段和既有 `ResizeObserver` 更新；活跃 `[data-streaming]` 根的首帧遮蔽路径保持原有同步测量，确保不改变流式揭示视觉时序。
    - 若同一批 MutationObserver records 中已经出现 `[data-streaming]` 根，仍走原同步路径，避免切回运行中会话时首块被误判。
- [ ] **Step 4.2：验证并必要时修复 `mountChatRowSkip` 跨会话高度缓存。**
  - 在 `test-session-switch-style.mjs` 或 `test-body-smoothing.mjs` 中构造两个会话使用相同 `data-chat-node-key` 但不同高度的行，切换后检查 `contain-intrinsic-size` 与滚动几何是否等于目标会话真实布局。
  - 若确认 key 碰撞导致可观察样式/几何差异：修改 `dscChatRowKey(row)`，将最近 `[data-conversation-session]` 的会话标记（或会话切换代次）纳入 key，并在会话切换/宽度变化时按原规则清空对应缓存；更新相关测试。
  - 若宿主保证 node key 全局唯一且测试无碰撞：不改该函数，仅记录验证结果；保留 `content-visibility` 机制。
- [ ] **Step 4.3：对方案文档 P3 做真实切换 trace 门禁，按证据决定是否收敛。**
  - 先运行 Step 1 的 session-switch trace，记录 `mountBodyMessageFold`、`composer-context` 的 `sync()`、header presenter 的 `sync()` 是否出现在 `click → firstVisibleFrame` 关键帧、是否产生多次强制布局或显著长任务。
  - **消息折叠（若 trace 证明是切换关键帧成本）：**
    - 按方案文档 P3 实现安全批次：先完成 ownership/清理写出，再只读缓存 `getComputedStyle` 折叠常量与所有有效 bubble 的 `scrollHeight`，最后按原行顺序执行 `apply()` 写出；
    - 若折叠状态变化可能改变滚动条宽度/后续行宽（滚动条临界/overflow 变化），整批回退原逐行路径，不得让最终折叠判定偏离原语义；
    - 对比 `data-dsc-body-message-fold`、按钮数量/位置/文案、scroller `scrollTop/scrollHeight/clientWidth`、计算高度与逐行路径完全一致。
    - 若没有稳定收益、样式差异无法消除或 trace 未显示收益：记录 HOLD，不改该函数。
  - **Composer-context / Header presenter（若 trace 证明进入关键帧且存在重复强制布局）：**
    - 只做不改变测量顺序、不改变最终数值、不延迟首帧的组合优化：缓存重复 `getStyle`/`querySelector` 结果、相同值写保护、把同一微任务内的多次读取/写入收敛为“每次依赖关系允许的最小读写段”；
    - 不把必须影响首帧的测量推迟到下一帧；不把 header presenter 改写成会改变测量基准顺序的“批量先读后写”；
    - 若无法同时满足样式等价与首帧时序，保留原实现并记录 HOLD。
  - **标题测量：** 普通会话切换不改变标题内容，`ThreadTitle` 的 `useLayoutEffect`/ResizeObserver 不因 active 变化重测；本计划不改 `sidebarTitleMeasurementBus`，除非 Step 1 真实 trace 证明其进入切换关键帧（出现则走 `Plan Adjustment`）。
- [ ] **Step 4.4：审阅 `mountChatRowSkip` 的切换关键帧成本。**
  - 记录其在真实 session-switch trace 中的测量次数、写入次数与耗时；只有在其导致可复现长任务且能保持样式等价时，才做视口限定/延迟测量等调整，否则保持现实现并记录。

#### Reason

- 去掉无流式内容时的全视图 `getClientRects()`，避免浏览器在会话切换微任务中被迫计算新会话整页布局。
- 高度缓存跨会话碰撞会产生可观察的 `contain-intrinsic-size`/滚动差异；必须先验证再决定是否改 key。
- 消息折叠、composer-context、header presenter 的读写顺序与最终样式/首帧高度耦合；只有真实 trace 证明它们确实是切换关键帧瓶颈时才值得承担改动风险；这与方案文档 P3 的“风险批次回退”一致。

#### Risk

- 延迟视图可见性检查若时序处理不当，可能让切回运行中会话的首块流式内容重放或漏掉揭示。
- 高度缓存 key 若改成会话维度，会减少跨会话缓存命中，但不改变样式正确性；需确认长会话滚动无退化。
- 消息折叠批处理可能因滚动条出现/消失导致后续行宽/换行变化；必须有严格回退条件与差分测试。
- header presenter / composer-context 的重排极易改变最终几何或首帧显示；没有 trace 证据或无法通过样式等价时不得修改。

#### Verification

- `node --test scripts/test-body-smoothing.mjs scripts/test-client.mjs` 中相关流式/摘要相关测试（按环境设置宿主依赖；项目已无自有摘要 UI 测试）。
- `scripts/test-session-switch-style.mjs`：
  - 非流式切换下 `getClientRects` 计数 spy 在 `syncStates`/`syncRoots` 的视图循环中为 0；
  - 切回运行中会话的流式揭示行为与基线一致；
  - 若修改高度缓存 key，跨会话同 key 不同高度测试通过；否则记录未碰撞证据。
- 若执行 4.3 优化，必须同时通过：
  - 头部/消息折叠/composer 的首帧样式差分（`DSC_STYLE_BASELINE_BUNDLE`）；
  - 真实 session-switch trace 中强制布局次数或耗时可见下降，且无 p95/长任务退化。
- `scripts/bench-session-switch.mjs`：切换提交/MutationObserver 微任务中不再出现 `syncStates`/`syncRoots` 对 conversation view 的非流式强制布局；记录其他模块是否进入关键帧。

---

### Step 5

#### Target

固化 CSS 防线、完成全量回归与最终验证：

- 新增：`scripts/test-css-invalidation.mjs`
- 修改：`package.json`（把新静态测试加入 `scripts.test`）
- 修改/扩展：`scripts/test-theme.mjs`、`scripts/test-client.mjs`、`scripts/test-host-signatures.mjs`、`scripts/test-session-switch-style.mjs` 及必要测试夹具
- 追加记录：本计划文档的 `## 4. Changed Files Tracking`、`## Execution Log`

#### Current Behavior

- 没有静态测试阻止后续在 `body`/`html` 主语上新增 `:has()`，也没有 allowlist 检查。
- `host-windows.css` 与主 CSS 的拆分、tooltip 条件样式常量没有构建级防回归断言。
- `scripts/test-host-signatures.mjs` 当前断言主 `CSS_TEXT` 末尾包含 `host-windows.css`（拆分后需更新）。
- 当前已有 `scripts/test-theme.mjs` 等静态规则断言，但未覆盖本轮新增的 `data-dsc-*` 标记、原生会话面板行 focus 规则与禁用的 `:has()` 模式。
- 仓库无统一 `lint` / `typecheck` 脚本；`package.json` 只有 `build` 与 `test`。

#### Change

- [ ] **Step 5.1：新增 `scripts/test-css-invalidation.mjs`（纯 Node，不依赖浏览器）。**
  - 读取 `src/style.css`、`src/body.css`、`src/header.css`、`src/host-windows.css`、`src/tooltip-tint.css`（若采用方案 A）和构建产物 `lib/client.js`。
  - 断言：
    1. `src/style.css`、`src/body.css`、`src/header.css` 中不存在以 `html`/`body` 为主语并包含 `:has(` 的选择器。
    2. 上述文件中剩余 `:has(` 规则必须精确匹配 allowlist：`src/body.css` 与 `src/header.css` 为 0；`src/style.css` 仅当前 `72,118,241,440,458` 五处冷门规则（若执行中已改写则 allowlist 同步收缩，不允许新增未说明规则）。
    3. 若采用方案 A：`src/tooltip-tint.css` 包含原两条 body:has tooltip 规则，且构建产物中它们只出现在 `TOOLTIP_TINT_CSS_TEXT`，不出现在 `CSS_TEXT`。
    4. `src/host-windows.css` 的独有规则标记不出现在主 `CSS_TEXT` 中；`lib/client.js` 中存在独立 `HOST_WINDOWS_CSS_TEXT` 常量。
    5. `src/body.js` 中不存在 `bodyCollapsedReplyCss`、`<style>` 动态拼接以及 `DSC_BODY_THINKING_HEADER` 参与产品 CSS 生成；`body.css` 含新静态 turn-reply 隐藏规则。
    6. 本轮新增的标记常量/规则在源码中成对存在：`data-dsc-shimmer-present`、`data-dsc-body-flow-running`、`data-dsc-code-block-content`、`data-dsc-code-block-banner`、`data-dsc-turn-reply-hidden`、`data-dsc-turn-reply-earlier`、`data-dsc-keyboard-focus`、`data-dsc-composer-*`、`data-dsc-hero-*`、`data-dsc-back-to-bottom-slot`、`data-dsc-content-has-flow`、`data-dsc-conversation-active`、`data-dsc-sidebar-collapsed`、`data-dsc-desktop-update`、`data-dsc-archive-notice`、`data-dsc-archive-failure-alert`。
    7. `src/session-summary.mjs` 兼容 Host 输出仍由 `scripts/build.mjs` 生成（不被误删），且 `scripts/test-retirement.mjs` 所需包契约不被破坏。
  - 在 `package.json` 的 `scripts.test` 中加入 `scripts/test-css-invalidation.mjs`（保持原有测试列表顺序，不改变依赖或版本）。
- [ ] **Step 5.2：完善 `scripts/test-theme.mjs` / `scripts/test-client.mjs` / `scripts/test-host-signatures.mjs` 的静态与浏览器断言。**
  - `scripts/test-theme.mjs`：
    - `CSS_TEXT` 中不含 `host-windows.css` 规则；
    - 原 tooltip 视觉规则（含 `TOOLTIP_TINT_CSS_TEXT` 若采用方案 A）与声明值保持一致；
    - 关键标记选择器存在且声明与原规则一致；
    - 原有主题/动画/视觉契约测试继续通过。
  - `scripts/test-client.mjs`：
    - hostShellFixture 使用独立 `HOST_WINDOWS_CSS_TEXT` 注入；
    - 归档提示/失败 Toast、桌面更新与侧栏留白、通知条目操作、命令菜单 trailing、工具提示状态、原生会话面板行 focus 标记的状态断言；
    - 不改变原有行为断言和跳过条件。
  - `scripts/test-host-signatures.mjs`：
    - 更新“generated CSS includes complete scoped override”为检查 `HOST_WINDOWS_CSS_TEXT`（`src/host-windows.css` 完整内容），并断言主 `CSS_TEXT` 不包含窗口规则。
- [ ] **Step 5.3：在真实会话切换夹具上执行最终 trace。**
  - 使用 `scripts/bench-session-switch.mjs --baseline <基线bundle> --candidate lib/client.js --switches 8`：
    - 记录基线/候选的插件 `BODY` 子树失效事件、`UpdateLayoutTree` 元素数与耗时、Task/Style/Layout 时间；
    - 记录 `click → firstVisibleFrame`、帧 P95/P99、>25ms/>50ms 帧数；
    - 检查 Step 3.5 allowlist 规则没有在切换 trace 中产生插件子树失效；
    - 检查无 tooltip 的流式/会话切换中 `TOOLTIP_TINT_CSS_TEXT` 未启用，主样式无 `body:has()` 活跃规则。
  - 若仍有插件 `BODY` 子树失效或明确长任务，暂停并追加 `Plan Adjustment`，不擅自扩大范围或隐藏结果。
- [ ] **Step 5.4：运行完整回归并记录。**
  - 运行 `npm run build`，确认只生成预期构建产物；不手改 `lib/client.js`。
  - 对所有修改过的 `.js`/`.mjs` 文件运行 `node --check`。
  - 运行 `git diff --check`。
  - 运行 `npm test`（带仓库所需环境变量；如缺依赖，记录 skip/失败并区分既有环境问题）；确保 `scripts/test-retirement.mjs` 通过。
  - 运行新增静态测试与样式等价测试，记录通过/跳过/失败数。
- [ ] **Step 5.5：更新本计划文档。**
  - 将每个实际修改/新增/删除文件登记到 `## 4. Changed Files Tracking`。
  - 在每个 Step 完成后追加 `## Execution Log`：Modified、Changes、Reason、Verification。
  - 若执行中发生范围/接口调整，在 `## Plan Adjustment` 记录原计划、新发现、调整理由、新增范围和等待确认状态；不得在未记录的情况下继续修改。

#### Reason

- 本轮修复的核心是取消关系选择器造成的全局失效边；若没有静态防线，后续样式迭代很容易重新引入 `body:has()` 或每回合动态 `<style>`，使性能问题复现。
- 会话摘要退役与 `host-windows` 拆分改变了构建/测试装配；必须同步更新耦合断言并保护已有 retirement 契约。
- 样式等价和性能收益必须在同一最终构建上重新验证，不能沿用中间步骤数据。
- 目前仓库无 lint/typecheck 脚本，必须如实使用可执行的语法检查、构建和测试，而不是宣称已运行不存在的脚本。

#### Risk

- 静态 allowlist 可能因后续重构失效；测试必须把 allowlist 显式写出并提示“新增规则必须证明性能/样式等价”。
- `npm test` 在 rc.3 环境可能包含既有 rc.2 宿主契约失败；需与本次新增失败严格区分，不能把环境失败当作通过。
- 最终报告必须注明是否有测试因缺少 `DSH_ASAR`/Playwright/浏览器而跳过。
- 并行未提交改动可能被构建覆盖或在 diff 中混入；最终 Changed Files Tracking 只记录本计划自己的改动，基线说明中保留并行状态说明。

#### Verification

- `node --test scripts/test-css-invalidation.mjs`：PASS。
- `node --test scripts/test-theme.mjs scripts/test-host-signatures.mjs scripts/test-session-switch-style.mjs` 及目标行为测试：PASS/明确 skip。
- `node --test scripts/test-retirement.mjs`：PASS（证明会话摘要退役契约未被破坏）。
- `npm run build`：成功，构建产物与源码一致。
- `git diff --check`、修改文件 `node --check`：PASS。
- `npm test`：记录完整 pass/fail/skip，并列出与本次无关的既有环境失败（若有）。
- `scripts/bench-session-switch.mjs` 候选结果接近仅宿主基线，且无新增强制布局/插件 BODY 子树失效。

---

## 4. Changed Files Tracking

> 下表按实际代码修改结果登记（不含仓库中其他任务的无关变更）。`lib/client.js` 仅由 `npm run build` 生成。

| File | Action | Reason |
| ---- | ------ | ------ |
| `package.json` | Modify | 在 `test` 脚本注册会话切换样式等价测试与 CSS 失效静态守卫 |
| `scripts/build.mjs` | Modify | 拆出 `HOST_WINDOWS_CSS_TEXT` 与 `TOOLTIP_TINT_CSS_TEXT`，主 `CSS_TEXT` 不再包含 host-windows/tooltip 条件规则；保留 session-summary 兼容 Host 输出 |
| `scripts/fixtures/local-rendering.mjs` | Modify | 增加可选 `sessionSwitch` 模式与 `lr.switchSession(id)`，真实更新 `retainedBy` 并重挂 keyed 转录 |
| `scripts/test-session-switch-style.mjs` | Add | 旧/新 bundle 样式/几何/动画差分 oracle（含 RC 会话切换状态矩阵）与投影器行为回归 |
| `scripts/bench-session-switch.mjs` | Add | 真实会话切换的 CDP 失效、样式/布局、帧间隔与首可见延迟基准 |
| `scripts/test-css-invalidation.mjs` | Add | 纯 Node 静态守卫：热路径 `:has()` allowlist、tooltip/host-windows 条件样式、标记成对与每轮 `<style>` 移除 |
| `scripts/test-body-smoothing.mjs` | Modify | 增加跨会话相同 node key 的 `mountChatRowSkip` 高度缓存隔离回归 |
| `scripts/test-client.mjs` | Modify | 更新 host-windows 样式注入；为隔离夹具接入真实 composer/body/focus 投影器；稳定 native primitives 等待；更新 CSS 耦合断言 |
| `scripts/test-theme.mjs` | Modify | 更新已改为标记选择器的 composer/hero/回到底部样式断言 |
| `scripts/test-host-signatures.mjs` | Modify | 校验独立 `HOST_WINDOWS_CSS_TEXT` 且主 `CSS_TEXT` 不含 host-windows；行尾规范化兼容 |
| `src/body.css` | Modify | thinking/shimmer/running/compaction/code-block/disclosure 规则迁移到 owner/投影标记；添加静态 turn 回复隐藏规则 |
| `src/body.js` | Modify | 新增正文/键盘焦点/tooltip/会话画布/回到底部投影器；移除每回合 `<style>`；thinking 装饰标记；非流式视图基线延迟到帧读阶段；行高缓存加入会话 key |
| `src/style.css` | Modify | 替换 5 条 `body:has()` 及 composer/hero/dock、通知、菜单、frame/center、回到底部、hero brand、原生面板焦点等热路径 `:has()`；保留 5 条冷门 allowlist |
| `src/tooltip-tint.css` | Add | 仅含原两条 tooltip `body:has()` 规则原文，由运行时按交互状态启用 |
| `src/header.css` | Modify | header leading 与 conversation content flow 改为投影标记选择器 |
| `src/client.js` | Modify | 注入按需 tooltip/host-windows 样式；归档提示/失败 Toast 标记；Option/copy-trigger trailing 标记 |
| `src/notifications.js` | Modify | 通知条目动作数量静态属性（单/双操作）替代 `:has()` |
| `src/update.js` | Modify | 桌面更新入口挂载时维护 body `data-dsc-desktop-update` |
| `src/chrome.js` | Modify | header presenter 同步维护 `data-dsc-header-has-leading` |
| `src/composer-context.js` | Modify | 新增 composer/hero DOM 状态投影器、作用域/结构变化过滤，并在测量态切换时同步刷新标记 |
| `lib/client.js` | Modify | `npm run build` 生成产物 |
| `docs/plans/2026-12-18-codex-session-switch-style-equivalence-implementation-plan.md` | Modify | 自检修正及 Coding 完成后登记实际改动、调整项与执行日志 |

## 5. Verification Checklist

- [ ] **主流程：** 在真实 `retainedBy` 会话切换模式下，A→B→A 切换后标题、侧栏选中态、原生会话面板入口/行 focus、历史消息、滚动位置、composer、回合折叠状态与旧实现样式等价，且冻结/长任务显著下降。
- [ ] **关联流程：**
  - [ ] panel 切换 / 侧栏收起展开（含 launcher 显隐）/ 拖宽；
  - [ ] 搜索跳转会话、前进后退；
  - [ ] 通知面板开合、条目 hover/focus/操作按钮显隐；
  - [ ] composer 模型菜单 hover/focus-visible、context ring、空 dock、外部 dock 项、host stats；
  - [ ] tooltip 展示/关闭/hover/focus-visible/disabled（方案 A 或 B 的实际实现）；
  - [ ] 归档提示与失败 Toast、桌面更新入口与侧栏滚动底部留白；
  - [ ] header leading/content flow、frame/center 会话画布、hero workspace/brand；
  - [ ] 原生会话面板行 focus（`style.css:1947`）；
  - [ ] light/dark、`prefers-reduced-motion`、窄窗口。
- [ ] **边界情况：**
  - [ ] 空白/hero 会话、运行中/流式会话切换、thinking 有/无 detail、工具 running/ok/error、代码块有/无 banner、折叠回合有/无 answer、异常/中断回合；
  - [ ] 切回运行中会话不重放历史、不丢首块流式揭示；
  - [ ] 连续 20+ 次会话切换与插件卸载/重载后，无残留标记、监听器、观察器或 detached 节点；
  - [ ] 相同 `data-chat-node-key` 的跨会话高度缓存不产生错误布局；
  - [ ] 侧栏收起/桌面更新/工具提示/归档提示/原生会话面板在不同状态下标记均正确清理；
  - [ ] rc.2 正式夹具 + rc.3 诊断分别记录；rc.3 不注入 host-windows 样式。
- [ ] **Test：**
  - [ ] `node --test scripts/test-css-invalidation.mjs`
  - [ ] `node --test scripts/test-session-switch-style.mjs`
  - [ ] `node --test scripts/test-body-smoothing.mjs scripts/test-body-reasoning.mjs scripts/test-body-work-steps.mjs scripts/test-body-message-fold.mjs`
  - [ ] `node --test scripts/test-theme.mjs scripts/test-host-signatures.mjs scripts/test-client.mjs scripts/test-header-tabs.mjs scripts/test-retirement.mjs`
  - [ ] `npm test`（记录 pass/fail/skip 与既有环境问题）
- [ ] **Build：**
  - [ ] `npm run build` 成功，且 `lib/client.js` 仅由构建更新；`lib/session-summary.js` 兼容输出保持生成。
- [ ] **Lint：**
  - [ ] 仓库 `package.json` 无 `lint` 脚本；检查了该事实，不虚报 lint。
- [ ] **Typecheck：**
  - [ ] 仓库 `package.json` 无 `typecheck` 脚本；对修改文件执行 `node --check`，检查了该事实，不虚报 typecheck。
- [ ] **性能/失效门禁：**
  - [ ] 会话切换 trace 中插件选择器导致 `Invalidation set invalidates subtree BODY` 为 0；
  - [ ] `UpdateLayoutTree` 元素数与耗时接近仅宿主基线；
  - [ ] 切换提交/MutationObserver 微任务无新增同步强制布局；
  - [ ] `click → firstVisibleFrame`、p95/p99 帧间隔相对基线改善超过 A/A 噪声；负对照无稳定退化；
  - [ ] 无 tooltip 的流式/会话切换期间无活跃的主样式 `body:has()` 规则。

## Plan Adjustment

### 基线推进（执行前）

- 原计划：基于 HEAD `3a1c89c`，工作区有并行未提交改动，需先确认稳定后重新捕获基线。
- 新发现：Coding 开始前并行改动已提交为 `f923d59`，工作树干净；`lib/client.js` 可由当前源码复现。
- 处理：以 `f923d59` 为实际基线重新捕获 bundle（临时路径 `/tmp/dsc-session-switch/baseline-client.js`），确认当前 `:has()` 清单、函数位置和规则条件仍与计划一致；未扩大修改范围。

### Tooltip 按需样式启用条件（Step 3.1）

- 原计划：存在 `[role="tooltip"]:not(.dsc-composer-context-preview)` 时启用原规则。
- 新发现：宿主/夹具存在常驻但隐藏的 `[role="tooltip"]` 节点（例如 `.dsc-row-tooltip`）；按“存在 tooltip”启用会使两条 `body:has()` 规则在会话切换期间持续活跃，rc.3 trace 中仍出现约 2,880 次 `matched attribute` 失效。
- 调整：两条原规则仍原文保留在 `src/tooltip-tint.css`，但改为仅当 `button[aria-haspopup="listbox"]:is(:hover, :focus-visible):not(:disabled)` 处于交互态时启用该条件样式表，无交互时保持 `sheet.disabled = true`；其余时间不安装 `body:has()` 关系。调整后样式等价测试通过，trace 中 BODY 子树失效为 0。

### Composer 投影作用域与测量同步（Step 3.2）

- 宿主/夹具可能存在没有 `[data-conversation-region="composer"]` 包裹的结构。投影器改为评估最大祖先作用域，属性变化时向上查找最近 bar/card/dock；避免嵌套 scope 清掉刚写入的标记。
- 过滤非结构性的纯文本/子节点变化，避免 contenteditable 打字触发无意义 composer 重算。
- `composerContextRingFits()` 在切换 `data-dsc-context-measuring` 前后同步刷新 composer 投影，保持测量态最终布局与原 CSS `:has()` 一致。

### `mountChatRowSkip` 缓存键（Step 4.2）

- 按计划验证条件发现：两个会话使用相同 `data-chat-node-key`、不同行高时，后一个会话会直接复用前一个会话的 `contain-intrinsic-size` 并跳过测量。
- 处理：`dscChatRowKey()` 纳入最近 `[data-conversation-session]` 的会话值，并在 `scripts/test-body-smoothing.mjs` 增加跨会话同 key 回归；行高测量批次机制与 `content-visibility` 保留。

### P3 读写批次残余项 HOLD（Step 4.3 / 4.4）

- rc.3 实机调用栈审计显示：2 次切换中 `mountBodyMessageFold` 调用 `getComputedStyle` 116 次、`mountChatRowSkip` 已按批读取 58 次 `getBoundingClientRect`，但均位于切换后的 rAF 且未证明主导长任务或 `click → firstVisibleFrame`。
- 既有折叠测试明确捕获“无条件批处理会因滚动条/换行改变而偏离语义”；header presenter/composer-context 的测量顺序也与首帧几何强耦合。
- 按计划门禁记录 **HOLD**：不重写消息折叠/标题测量/header presenter 读写顺序，不引入高风险批次；保留本次已完成的同步投影刷新与视图基线延迟。若后续 rc.2 正式 trace 证明其为关键帧主因，再按 `Plan Adjustment` 单独实施。

### 验证环境与边界

- 本机只有 DSH `0.3.0-rc.3` ASAR；`DSH_ASAR` 的 rc.2 目标、`DSC_PLAYWRIGHT_PATH`、`DSH_BROWSER_EXECUTABLE` 未配置为官方门禁环境，`npm test` 中依赖 rc.2 ASAR/Playwright 的 261 个用例按规则 skip。
- 实机浏览器验证仅在系统临时目录使用诊断夹具副本（`DSC_ALLOW_DIAGNOSTIC_HOST=1`，仓库 `assertRenderingHostVersion`/`HOST_WINDOWS_RELEASE` 未改动）针对已安装 rc.3 + Chrome 158 执行；正式 rc.2 门禁仍需在 rc.2 环境复跑。
- 实施后 `src/style.css` 冷门 allowlist 按规则内容仍为 5 条（当前行号约 `72/118/241/392/410`）；静态守卫按选择器内容校验，不依赖行号。

## Execution Log

### Step 1 Completed

Modified:
- `scripts/fixtures/local-rendering.mjs`
- `scripts/test-session-switch-style.mjs`
- `scripts/bench-session-switch.mjs`
- `package.json`

Changes:
- fixture 新增可选 `sessionSwitch` 模式、`lr.activeSessionId` 与 `lr.switchSession(id)`，更新两个会话的 `retainedBy.mainView` 并重挂 keyed 转录；默认模式 DOM 不变。
- 新增旧/新 bundle 样式差分（计算样式、伪元素、几何/滚动、动画元数据）与真实切换 trace 基准；注册测试。

Reason:
- 建立可复核的样式等价门禁与真实 `retainedBy` 切换场景。

Verification:
- `node --check` 4 个文件通过；`npm run build` 后 `lib/client.js` 与基线 HEAD 一致。
- 当前环境无 rc.2 ASAR，官方 `lab()` 基线命令无法在 rc.2 执行；以 `f923d59` 基线 bundle 保存并于 rc.3 诊断夹具完成对照。

### Step 2 Completed

Modified:
- `src/body.css`
- `src/body.js`
- `src/style.css`（焦点标记选择器）

Changes:
- thinking 冗余 `:has(> [data-shimmer])` 代数消去；thinking header 写 `data-dsc-body-thinking-decorated`。
- 共享 `MutationBus` 上新增正文投影器：shimmer、flow running、compaction、code block content/banner、turn 回复隐藏。
- 新增键盘焦点委托标记覆盖 disclosure、侧栏行、通知条目与原生会话面板行；移除 `bodyCollapsedReplyCss` 和每回合 `<style>`，改静态规则+投影。

Reason:
- 消除 `body.css:103` 等已证实触发 BODY 子树失效的热路径 `:has()`，消除 O(turns) 动态样式装卸与焦点关系选择器。

Verification:
- `node --check src/body.js` 通过。
- rc.3 实机 body 浏览器回归（reasoning/work-steps/smoothing/message-fold）最终 40/40 通过（见 Step 5 总回归）。
- 静态守卫确认 `body.css` 无 `:has()`、无 `bodyCollapsedReplyCss`、无 `DSC_BODY_THINKING_HEADER`。

### Step 3 Completed

Modified:
- `src/style.css`、`src/header.css`、`src/tooltip-tint.css`（Add）
- `src/client.js`、`src/notifications.js`、`src/update.js`、`src/chrome.js`、`src/composer-context.js`、`src/body.js`
- `scripts/build.mjs`
- `scripts/test-client.mjs`、`scripts/test-theme.mjs`、`scripts/test-host-signatures.mjs`

Changes:
- 5 条 `body:has()` 处理：tooltip 原规则进入按需样式表（交互态启用）；归档提示/失败 Toast 与桌面更新入口改 owner 标记；侧栏收起 launcher 规则改 body 标记。
- composer/hero/dock 21 条关系规则改为投影标记；侧栏/通知/菜单、frame/center、回到底部、hero brand、header leading/content flow 全部迁移；仅保留 5 条冷门 allowlist。
- `host-windows.css` 从主 `CSS_TEXT` 拆为 `HOST_WINDOWS_CSS_TEXT`，运行时按原 rc.2 门控注入；`test-client`/`test-theme`/`test-host-signatures` 夹具与断言同步更新。

Reason:
- 消除插件 `:has()` 引起的整树/大子树样式失效、修复按需 tooltip 门控与投影作用域，并避免 rc.3 注入 dead window CSS。

Verification:
- rc.3 诊断夹具样式/几何/动画差分 3/3 测试通过（旧/新 bundle 0 差异）。
- rc.3 抽查的既有浏览器回归最终 24/24 通过（composer context、composer input card、conversation surfaces、native Session panel、archive retry、sidebar notifications/command/copy/thread focus、native composer cards）。
- `scripts/test-css-invalidation.mjs` 3/3 通过。

### Step 4 Completed

Modified:
- `src/body.js`
- `scripts/test-body-smoothing.mjs`

Changes:
- `mountBodySmoothing.syncStates()` / `mountBodyHighlightReveal.syncRoots()` 在无活跃 `[data-streaming]` 根时将全视图 `getClientRects()` 基线迁移到既有帧调度器 rAF 读阶段；新增 `knownViews` 会话映射，保持首帧流式揭示与进入会话基线语义。
- `mountChatRowSkip` 高度缓存键加入会话维度，并新增跨会话同 node key 回归测试。
- 按 trace 门禁对 message fold/composer-context/header presenter 的进一步读写批次优化记录为 HOLD（见 Plan Adjustment）。

Reason:
- 避免会话切换微任务中同步兑现全视图布局；修复跨会话高度缓存串用。

Verification:
- rc.3 实机 `test-body-smoothing.mjs` 全部通过（含新增跨会话缓存用例、流式视角、高亮揭示）。
- `test-body-reasoning`/`test-body-work-steps`/`test-body-message-fold` 同步通过，合计 40/40。
- 调用栈审计确认非流式视图读取已移出微任务（每切换最多 1 次 rAF 读阶段），剩余 message fold/row-skip 读取保持 rAF 且已批处理。

### Step 5 Completed

Modified:
- `scripts/test-css-invalidation.mjs`（Add）
- `package.json`
- `scripts/test-client.mjs`、`scripts/test-theme.mjs`、`scripts/test-host-signatures.mjs`、`scripts/test-body-smoothing.mjs`
- `lib/client.js`（`npm run build` 生成）
- 本计划文档

Changes:
- 新增 CSS 静态守卫并注册进 `npm test`；完成宿主/构建/断言夹具更新与最终回归；登记实际改动与执行记录。

Reason:
- 固化失效图防线、确认最终构建的样式等价与性能改善，并记录验证边界。

Verification:
- `npm run build`：PASS。
- `node --test scripts/test-css-invalidation.mjs`：3/3 PASS。
- `npm test`（默认环境，无 rc.2 ASAR/Playwright）：737 tests，476 pass / 0 fail / 261 skipped（skip 原因均为缺少 rc.2 ASAR 或 Playwright/浏览器配置）。
- `node --check` 所有修改 JS/MJS：PASS；`git diff --check`：PASS；仓库无 lint/typecheck 脚本。
- rc.3 诊断（临时夹具副本，Chrome 158）：
  - 样式/投影测试 3/3 PASS（计算样式/几何/动画对基线 0 差异）。
  - body 浏览器回归 40/40 PASS。
  - 抽查既有 client 浏览器回归 24/24 PASS；hero workspace 用例 55/57 通过，剩余 2 个为 rc.2 宿主 marker 专有断言在 rc.3 宿主上的既有环境差异。
- 最终 8 次真实 `retainedBy` 切换 trace（baseline=`f923d59` bundle，candidate=当前构建）：
  - BODY `Invalidation set invalidates subtree`：56 → **0**。
  - `RecalcStyleDuration`：1618.2 → 115.8 ms；`UpdateLayoutTree` 总时长 1619.8 → 116.7 ms，最大元素数 1982 → 446，p95 时长 38.2 → 5.5 ms。
  - TaskDuration：2936.2 → 969.6 ms；切换首可见帧 p50 171 → 84.2 ms；帧间隔 p50 163 → 33 ms，p95 235 → 107 ms，>50ms 帧 15 → 7。
  - 无 tooltip 交互时 `style[data-dsc-composer-tooltip-tint].sheet.disabled === true`；hover 模型 listbox 按钮时启用、移出后恢复 disabled。

### Remaining HOLD / Risk

- 正式 DSH `0.3.0-rc.2` ASAR 门禁与 rc.2 下的 `host-windows` 条件注入/完整浏览器套件尚未在本机执行；需在 rc.2 环境复跑 `npm test` 与 `bench-session-switch.mjs`。
- 消息折叠/标题测量/header presenter 的进一步读写批处理未实施（HOLD），待 rc.2 真实 trace 证明必要时按 Plan Adjustment 处理。
- Composer/hero 部分超大选择器使用少量重复属性补特异性，但未逐条保持原始 17–24 级特异性；现有样式等价与交互回归通过，如 rc.2 实测发现级联差异需按 Plan Adjustment 补齐。
