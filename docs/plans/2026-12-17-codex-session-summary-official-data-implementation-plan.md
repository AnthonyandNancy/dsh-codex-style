# Codex Session Summary Official Data Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use `superpowers:executing-plans` (or `superpowers:subagent-driven-development`) to execute this plan after approval. Steps use checkbox syntax for tracking.

**主题：** 保留 Codex 会话摘要界面，对接 DSH 官方共享数据与动作。

> **执行方法：** 使用 `/superpowers`；获批后按 `executing-plans` 顺序执行，并使用 `test-driven-development`、`verification-before-completion`。不得把生成本文件视为 Coding 授权。当前停在 Plan Review，必须等待用户确认本文件后才修改产品代码、测试代码或生成产物。

**日期：** 2026-12-17（Asia/Singapore）。

**状态：** Self-reviewed Draft — Waiting for approval。2026-12-17 已按需求、官方源码和低占用约束修正，仍未获 Coding 授权。

**Goal：** 在保留现有摘要入口、浮层、Codex 设计规范和显隐行为的前提下，复用 DSH 官方的分支/变更、变更请求、子智能体及后台任务数据与动作，消除插件重复的读取和聚合链。

**Architecture：** 保持 `mountCodexSessionSummary → SessionSummarySeat → SessionSummaryContent → 各分区` 架构。仅在摘要内部增加有作用域的官方注册项接入，读取公开 `StoredEntry.inject` 提供的共享 observable 与动作；展示继续由现有 Codex 组件负责，能力缺失时按数据域使用现有兼容路径。输出和来源继续共用现有 facts projector。

**Tech Stack：** JavaScript、DSH/Cordis 客户端服务、React `h()`、公开 Slot/observable、现有 Codex CSS token、`node:test`、Playwright 和真实 DSH ASAR 夹具；不新增运行时依赖。

## Global Constraints

- 当前授权只包括创建和审查本计划；Phase 1/2 不执行 build、测试或 Coding，不修改用户 profile、安装包和 DSH。
- 保留当前界面和样式，允许同设计规范的新增类别；不改用原生 Session Panel 展示，不恢复第二个摘要入口，不写 `dsh.sessionPanel.pinned`。
- 保留 28px 入口、300px 目标面板宽、8px 视口留边、现有圆角/阴影/字体/动画/层级/输入区避让，以及按会话记住手动显隐的行为。
- 原有四区的相对顺序不变：变更 → 输出内容 → 子智能体 → 来源。新增变更请求位于变更之后，后台任务位于子智能体之后；不渲染未纳入本需求的其他活动。
- 只修改第 2.6 节允许的文件；不额外重构、不分拆现有架构、不提前抽象未来能力。
- 不修改 `src/body.js`、`src/chrome.js`、`src/header.css`、`src/client.js`、公共 Popover、组件清单、包导出、安装器、依赖和版本号。
- 不复制官方完整 renderer，不修改官方 StoredEntry/component，不搬移宿主 React DOM，不重复声明官方 children，不绕过子 Slot 渲染授权。
- 不把 `sessionPanelActivities` 当成读取服务：其公开服务接口只有 `register`。读取通过已核验的公开注册项 business face。
- 官方共享源可用时，插件新增 Forge `follow`/`localDiff`、workspace 变更补读和子智能体 `refreshProjections` 调用均为零；不得以数据为空、加载中或断流为由启动第二条链。
- 不新增状态轮询、自动历史补载、子会话 retain 或 job transport。允许可见时间文字必要的一个摘要级时钟、停止确认/失败反馈的短期定时器，以及用户已打开审阅人搜索时 150ms 的请求防抖。显示/停止定时器不得读状态或发请求；搜索防抖只合并用户输入，不是轮询，关闭/换代即清理。
- 新增缓存仅存活于当前摘要作用域；隐藏条目不挂载详情/输出，不为每行建立时钟或全局快照订阅。
- 保持 `presented` 与 `produced` 的区别、文件打开坐标、草稿 `whenDraftExists: 'keep'`、来源真实性和已加载历史边界。
- 现有 keyed-source 能力扫描 HOLD 不在本次解除范围；不删除同引用能力降级测试，不宣称整个摘要 O(1)/O(delta)。
- 不 commit、merge、push、publish 或安装到日常配置；这些操作需要另行授权。
- 发现影响扩大、接口不成立或需要额外文件时，先更新 `Plan Adjustment`，暂停并等待确认，不能先修改后补批。

## 1. Goal

### 1.1 本次修改目标

1. 保留现在的 Codex 摘要展示与交互，只替换可复用的数据链和业务动作。
2. 当前分支、checkout 和 diff 使用官方共享 Forge panel；工作目录遵循官方 `workingDirectory → session.cwd → workspace.path` 顺序，不能把 Git 根目录冒充当前工作目录。合法零差异不再等同于没有分支信息。
3. 新增独立的「变更请求」类别，显示官方绑定、状态、认证/读取反馈，按需提供官方已有操作。
4. 子智能体使用官方递归活动目录、名称、状态、时间、详情和导航，不再维护不完整的直接子项副本。
5. 新增「后台任务」类别，复用官方活动状态、停止权限/回调和按需输出观察。
   子智能体和后台任务使用官方 activity 标准行、状态、详情、goto/onStop；其他 activity 不在本次摘要中渲染。
6. 保留输出/来源的功能和数据真实性，并避免新增类别重复创建 projector。
7. 用请求数、订阅数、重绘数、保留资源数和重复切换后的内存趋势验收性能，而不是仅凭主观流畅或单次耗时。

### 1.2 不包含的内容

- 原生 Session Panel 停靠/拖拽/自动折叠布局、跨会话 pinned 存储和第二入口。
- DSH/Forge/Jobs/Subagent 服务实现、RPC、权限策略、配置或安装方式的修改。
- Goal、Todo、Queue、通知、正文、侧栏、输入框和全局主题的重构。
- 创建新的活动 provider、独立后台任务管理器、Git 服务或通用插件适配框架。
- 第三方私有子 Slot renderer 和任意活动自定义 expand 内容的复制；本次验收完整覆盖官方子智能体和后台任务，其他注册活动不在本次摘要范围内。
- 无公开等价能力的输出/来源聚合替换，以及既有 facts projector HOLD 的解除。
- 发布、版本升级、添加依赖、安装、提交、合并和推送。

### 1.3 成功标准

#### 设计和交互

- 原入口仍在现有位置，既有面板尺寸、材质、字体、间距、头像、计数、动画和键盘/焦点行为保持一致。
- 新类别使用现有 `summarySection`、紧凑行、次要文字、详情/返回与披露控件，不引入原生大卡片或新的独立业务面板。用户主动打开的原生 context menu、现有 Menu/Tooltip 等交互层继续复用，不属于面板替换。
- 默认显隐、各会话手动选择、A → B → A、对话/轨迹切换、自动出现不抢焦点及输入区避让保持现状。
- 全部内容不可显示时没有空浮层但保留入口；只有后台任务、变更请求或有效分支信息时能够显示相应内容。

#### 数据和动作

- 同一官方数据快照下，分支、diff、变更请求、子智能体和后台任务的数量、名称、状态、时间、详情和目标与 DSH 一致。
- 活动保留 `attention/running/waiting/done/failed/canceled/inactive`，失败、取消和 inactive 不冒充正常完成；旧兼容路径才保留原未知状态判定。
- 子智能体包含官方目录中的后代；导航使用当前项的官方动作，不能用「必须是主会话直接子项」误拒绝后代。
- 请求操作与任务停止仅在官方条件允许且当前作用域有效时执行；参数来自当前项，不自行推导 Host RPC。
- 输出仅来自 `presented`，来源只来自已加载的真实附件/成功根网页结果，不自动加载更早历史。

#### 性能和资源

| 指标 | 硬性验收要求 |
| --- | --- |
| 官方 Forge 源可用 | 插件直接 `follow`、`localDiff` 和现有 workspace fallback 请求的调用增量为 0；分支和变更请求共用同一 panel source |
| 官方活动源可用 | 每个当前摘要作用域最多 1 个插件活动 hold；不重新 `observe` 活动 provider，不调用额外 `refreshProjections` |
| 官方活动/Forge 上游 | 各有最多 1 个插件上游 listener，分区在局部 selector 分发；不因 locale、未选中的 activity 或输出 capability 变化重启无关源 |
| 活动快照发布 | 插件以 `bySession.get(sessionId)?.get(activityId)` 选择当前引用；无关会话发布不重新分组/排序/渲染当前列表 |
| 详情未打开 | job 输出 `observe`、检查/审阅人详情请求增量为 0；不挂载隐藏详情 |
| job 输出打开 | 同时最多 1 个插件输出观察引用；收起、移除、关闭、切换、页面隐藏或换代后立即释放插件引用，原生异步 transport 清理完成后再验收最终资源 |
| 时钟 | 当前摘要最多 1 个时间显示 interval；无可见数值时间或页面隐藏时为 0；没有逐行 interval/RAF |
| 兼容回退 | 同一数据域仅有 1 条活动读取链；切到共享路径前释放旧链 |
| facts projector | 每个当前摘要作用域最多 1 份，既有能力扫描计数不增加 |
| 生命周期循环 | 至少 50 次打开/关闭、A/B 切换、reset/rebind 后，插件 listener、hold、输出观察、timer、缓存回到预期基线，无单调增长 |

「占用最低」在本计划中指不引入可避免的重复链、常驻轮询、历史缓存和隐藏详情；不能承诺全进程绝对最低 MB。内存采样使用相同会话/环境、多轮稳定后的趋势，必要时显式 GC；不把宿主共享缓存或短时 GC 波动当作插件泄漏。

计数须区分「插件直接调用」「官方 provider 的必要工作」「宿主其他消费者」。摘要是第一个消费者时，官方 source 合法开启一条流并不违背零重复要求；已有原生消费者时，摘要加入不能增加第二条同会话 Forge/job transport。性能验收中的 O(1) 仅指插件对已有快照的当前会话/活动引用选择，不是官方 Hub 重建快照或整个摘要的复杂度。

## 2. Current Understanding

### 2.1 仓库和验证基线

- Git 根：`D:/code/ai/dsh-codex-style/dsh-codex-style`。
- 创建本计划前分支：`codex-local-rendering`。
- 创建本计划前 HEAD：`1ad5302ec3beaa1095970f9ab9f0f7c18e644abb`；工作树为干净状态。
- 插件版本：`0.6.0`。本任务不升版本。
- 已有计划目录为 `docs/plans`，本文件沿用该目录。
- 执行前重新检查 HEAD/status；若期间出现用户改动，保留并按文件/区域核对，不能 reset 或整文件覆盖。
- 已做源码和接口调查；**没有为本计划执行测试/build，也没有 rc.3 实机验收结果**。
- 文档写入后的自查发现工作分支已由其他并行工作切换到 `codex-local-rendering-review`，HEAD 仍为上述提交；`docs/superpowers/plans/2026-12-15-codex-local-rendering-index.md` 和 `docs/superpowers/specs/2026-12-15-codex-local-rendering-design.md` 出现非本任务修改。本任务未切换分支、未触碰这两份文件；Coding 前须确认实际执行分支并保留这些修改，不能把“创建前干净”当作后续持续成立。
- 本次自检时还观察到并行工作修改/新增以下文件：`lib/client.js`、`scripts/fixtures/local-rendering.mjs`、`scripts/test-client.mjs`、`scripts/test-host-signatures.mjs`、`scripts/test-theme.mjs`、`src/chrome.js`、`src/client.js`、`src/host-windows.css`、`scripts/review-local-rendering.mjs`、`scripts/test-review-local-rendering.mjs`；同样不属于本任务，不读取其内容用于本次基线，不覆盖、删除或加入本任务修改表。

### 2.2 当前实现与模块

| 模块/锚点 | 当前职责 | 已确认的问题/保留项 |
| --- | --- | --- |
| `src/body.js:1737–1781::watchCodexPresentation` | 库存刷新、默认值与摘要挂载 | 开关仅决定默认显隐；库存存在即保留入口。保持不变 |
| `src/session-summary.js:1567–1584::mountCodexSessionSummary` | 注册词典、CSS、header utility 和能力对象 | 在这里建立本次局部接入，不新增外部初始化入口 |
| `makeSessionSummaryEntry` / `SessionSummarySeat` | 当前主会话过滤、入口 portal、手动选择、Popover 和 scope | 入口/显隐/几何保持；新数据能力随同一作用域释放 |
| `watchSessionSummaryScope` / `beginSessionSummary` | 借用当前 binding、reset/rebind 守卫 | 继续作为唯一会话生命周期，不 retain 子会话 |
| `useSummaryChanges` | 直接 Forge follow；旧宿主 localDiff | 共享源可用时必须退出，避免第二条 follow |
| `useSummaryWorkspaceChanges` | 读取最新已加载变更公告后调用摘要 API | 只留在没有官方共享 Forge 的兼容路径 |
| `selectSummarySubagents` / `SessionSummaryContent` | 全局 list/status 派生直接子项、额外 refresh、分组/排序 | 官方活动源可用时不执行这一派生和额外刷新 |
| `createSummaryFactsProjector` / `useSummaryFacts` | 输出、来源、workspace 公告 | 输出/来源复用单实例；root 能力扫描 HOLD 不改 |
| `SummaryChangesSection` | Codex 分支行、3 文件预览、原生审阅 | 保留渲染；为共享源和合法零差异补齐当前性校验 |
| `src/session-summary.css` | 入口、浮层、紧凑行、头像、统计 | 仅追加新增类别局部规则，既有声明保持 |
| `src/header.css:32–37` | 隐藏官方 Session Panel toggle | 保持隐藏规则，不恢复第二入口 |
| `scripts/build.mjs` | 拼接 JS/CSS/locale 到 `lib/client.js` | 复用现有 build，不手编 bundle、不改构建架构 |

当前链路：

```text
pluginInventory → summaryDefaultOpen → mountCodexSessionSummary
  → makeSessionSummaryEntry → SessionSummarySeat
  → watchSessionSummaryScope → 当前主会话 binding
  → SessionSummaryContent
      ├─ 自有 Forge follow / 旧 localDiff / workspace changes
      ├─ 自有直接子项 selector + 全局 status + refreshProjections
      └─ 单份 Chat facts projector → 输出 / 来源
  → 插件自己的 Codex Popover
```

目标链路：

```text
相同入口、显隐、binding scope 和 Codex Popover
  → 摘要局部官方能力接入
      ├─ 官方 Forge StoredEntry.inject(sessionId)
      │    → 同一 hooks.panel → 分支/diff + 变更请求
      ├─ 官方 chat.aside StoredEntry.inject()
      │    → hooks.sections + hooks.activityItems + watchActivityItems(sessionId)
      │    → 官方子智能体 / 后台任务
      └─ 官方 background-jobs content inject()
           → hooks.jobs + observe(sessionId, rawJobId)，仅查看输出时观察
  → 轻量选择/适配 → 现有 Codex 分区和同规范新增分区
  → 单份现有 Chat facts projector → 输出 / 来源
```

### 2.3 官方接口证据与接入边界

2026-12-17 核验：本机 `D:/Program Files/DeepSeekHarness/resources/app.asar` 为 `0.3.0-rc.2`，npm `@deepseek-ai/dsh/latest` 为 `0.3.0-rc.3`。以下关键源文件已在内存中逐文件比较，两版一致；不将其推导成所有宿主版本都可用。

官方源码路径均以 `dsh/node_modules/@deepseek-ai/` 为前缀：

| 公开锚点 | 合同与本次用法 |
| --- | --- |
| `dsh-client-ui-slots/src/client/index.ts:900–917::StoredEntry` | 公开 `module/options/inject/children/locale`；使用 module、Slot 和 ID/键确认来源，调用公开 business face，不修改 entry |
| `dsh-client-ui-renderer/src/client/registry.ts:417–437` / `dsh-client-ui-slots/src/client/index.ts:1418–1448` | `entries` 是原始检查账本，公开 `entriesOfSlot` 才是每个 cell 的有效 winner；优先级/abdication 用官方解析结果，不手猜 |
| `dsh-client-ui-session-panel/src/client/index.ts:107–125` | `conversation.chat.aside` 官方 entry 的 inject 提供共享活动/roster 与 `watchActivityItems` |
| `dsh-client-ui-session-panel/src/client/slots.ts:288–306::SessionPanelInjected` | 明确 `hooks.activityItems/sections` observable 和 hold 的 release 合同 |
| `dsh-client-ui-session-panel/src/client/activities.ts:380–408` | hold 引用计数；同会话多个消费者共享一份 provider observation |
| `dsh-experimental-client-ui-forge/src/client/mount.ts:159–227` / `dsh-experimental-client-ui-forge/src/types.ts:115–197` | `storesOf(sessionId)` 缓存同一 panel；`PanelSnapshot` 是 `{ state: ForgePanelState | null, disconnected: boolean }`；follow 等会话已 open，reset/page visibility 由原生 source 处理 |
| 同文件 `367–411,507–535` | `change-requests` section、`forge.checkout`/`forge.local`/connection row 共享 panel 和动作 |
| `dsh-experimental-client-ui-forge/src/client/ChangeRequestsSection.tsx:27–61` | 公开 panel、refresh、remove、markReady、merge、autoMerge、checks/reviewer/updateBranch、openLink/copyText/viewChanges |
| `dsh-client-ui-subagent/src/client/index.ts:70–116` | activity `subagents`，官方递归目录与缓存回调；不能再主动准备整个子目录 |
| `dsh-client-ui-subagent/src/client/SubagentCatalog.tsx:481–547` / `dsh-client-ui-session-panel/src/client/activities.ts:28–37` | 当前 activity item 的公开 `goto.onClick` 是导航合同；摘要不读取 aside action 或自行推导子地址 |
| `dsh-client-ui-jobs/src/client/index.ts:130–140` | key `background-jobs` 的内容注入面：`hooks.jobs` 与 `observe` |
| `dsh-client-ui-jobs/src/client/JobActivityViews.tsx` | 活动状态、停止权限、退出码、输出可观察条件及 lazy output 行为 |
| `dsh-client-ui-primitives/src/client/index.ts:105–108` / 当前 `src/client.js:1–4` | 公开 `TerminalBlock` 已从公开 primitives 模块导出，当前插件已有同一模块的合法 `require`；只复用公开 primitive，不调用官方私有 JobOutputPanel，也不新增依赖 |
| `dsh-api-session-controller/src/client/contract/session.ts:56–72` / `dsh-client-ui-session-panel/src/client/ProjectRow.tsx:21–34` | `SessionFace` 的公开 `session.projections.faceOf('workingDirectory')` 是 identity-stable observable，目录回退顺序与原生 ProjectRow 一致 |
| `dsh-experimental-client-ui-forge/src/client/ChangeRequestOverview.tsx:66–89,202–235,289–290,739–774` | head 敏感操作捕获用户打开菜单时确认的 head；checks 完整补读只在特定详情打开且 truncated 时发生，不能自动替换为新 head |
| `dsh-api-job-controller/src/client/service.ts:136–184` / `model.ts:203–210` | observe 返回幂等引用释放；最后引用退出后 transport 异步结束并清理 model，不宣称释放当帧全局状态必为零 |
| `src/session-summary.js:114–129` | 兼容路径的现有 workspace fallback 请求；共享 Forge panel 存在时该请求必须为 0，不把它当作官方 Forge endpoint 合同 |

本次接入不是读取 `SessionPanelActivityHub` 实例，也不是把 panel 子 Slot 当 root 渲染。`src/queue.js:13–47` 已有公开注册项监听/复用 inject 的模式，本次只借鉴发现和释放方式，不复制其替换 UI 逻辑。

### 2.4 接入合同与可用性规则

以下为**本次拟新增的插件内部合同**，不是声称 DSH 已有同名方法；实现在 `src/session-summary.js`，不建立跨模块框架。

```js
// createSummaryNativeCapabilities(ctx, lifetimeSignal)
// 返回 observable：getSnapshot(), subscribe(listener)，以及幂等 dispose()。
// 快照只保存当前合法官方 winner；相同 entry 身份不重复发布。
// {
//   activityEntry,             // 官方 chat.aside business face owner
//   forgeLocalEntry,
//   forgeCheckoutEntry,
//   changeRequestsEntry,
//   forgeConnectionEntry,
//   jobOutputEntry
// }
//
// createSummaryNativeScope(scope, capabilities)
// 返回 { activityItems, sections, panel, jobs, actions, dispose }。
// observable 使用 getSnapshot()/subscribe()；不可用使用 SUMMARY_ABSENT。
// actions 保存作用域内的公开注入回调，不保存跨会话函数。
// dispose 在 scope.signal abort 时立即释放本插件的全部资源。
// 单域 capability 身份变化只失效对应域：例如 jobOutputEntry 变更不释放
// Forge 或活动 hold；locale/roster 文案变化也不重建业务 face。
// 释放本插件的 hold、subscriptions/输出引用，不关闭共享 source。
//
// selectSummaryActivityItems(bySession, sessionId, activityId)
// → 身份稳定的当前 item 数组或单一 EMPTY_SUMMARY_ACTIVITY_ITEMS。
//
// groupSummaryActivityItems(items)
// → { ongoing, settled }，保留原 item，对齐官方状态/时间排序。
//
// isCurrentSummaryNativeAction(scope, native, activityId, itemId)
// → 当前 scope、capability 和 item 都有效时返回当前 item，否则 undefined。
```

- 对每个目标 Slot 使用当前插件已在用的公开 `slots.subscribe(name, listener)` 监听 entry/declaration mutation，并用公开 `getVersion(name)` 作为稳定 snapshot 版本；通知后读取公开 `entriesOfSlot`，再按 public `module`、Slot、ID/键与合同匹配有效 winner。`slots.subscribe` 同一 tick 按 key microtask 合并；`module` 必须是对应 `@deepseek-ai` 包，不能只凭函数名称或版本号。
- raw `entries` 只用于诊断，不消费被更高优先级 entry shadow 或 abdicate 的官方数据。`entriesOfSlot` 每次返回新数组，不能直接当 useSyncExternalStore getSnapshot；能力快照比较选中的 entry 身份并稳定缓存。
- 公开 winner 不是所需官方 owner 或缺少必要合同，则该域共享能力不可用；不修改第三方 entry。旧宿主没有 `entriesOfSlot` 时使用原兼容路径，不用私有 core 猜 winner。
- `inject` 调用按真实 Slot scope 传参：`conversation.chat.aside` root face 零参数；Forge session-scoped section face 接收当前 `sessionId`；activity item details/content 的 keyed face factory 零参数，其中 Jobs content face 的公开 `observe(sessionId, id)` 和 owner props 提供当前会话。先确认当前已借用 binding，禁止为取得面而 retain 新会话。
- business face 在 effect/作用域协调阶段创建并缓存，不在每次 render/token 更新中调用；注册项身份或 scope 换代时才重建。
- `hooks.panel` 优先取合法 `change-requests` face，缺失时取 `forge.local`、`forge.checkout`、connection face；多个合法面必须返回同一 observable 身份，否则该域合同不成立。分支和变更请求引用同一 source，最多一条插件上游订阅再局部选择。
- activity 同样一个局部共享上游节点：先选择当前 session 的双层 Map，再按 `bySession.get(sessionId)?.get(activityId)` 选择稳定 items；只在这两个 ID 的 winner/roster/locale 变化时协调类别，不能每次 publication 扫描所有 session/activity。
- 摘要作用域存在且接入官方活动时取得一次 `watchActivityItems(sessionId)` hold；官方 toggle/aside 已持有引用不等于本插件不能持有，共享 Hub 会计数而不复制 provider observation。作用域关闭或能力撤回后释放。
- 不以 `hasData/showPanel` 决定是否订阅：首次空快照仍需要订阅才能收到迟到数据，不能造成空态与获取数据互相等待；摘要作用域不活跃时不取得新引用。
- 单域缺少活动 provider 与缺少整个共享 Hub 不同：Hub/roster 合法时，已撤回的 `subagents` 或 `background-jobs` 隐藏，不启动旧 selector/刷新来复活它；只有整个官方活动读取 capability 缺失才允许对应旧兼容路径。
- 官方合法空数组、`panel.state === null`、`disconnected`、读取失败与「缺少合法官方 capability」严格区分。只有最后一种允许兼容回退。
- 兼容链保留原先 follow/localDiff/workspace 行为；不得在共享源仍存在时用 workspace 结果掩盖官方空差异或失败。
- 当前 `watchSessionSummaryScope` 的轻量生命周期订阅可以保留；移除的是官方路径额外的全局数据派生，而不是擅自删除换代守卫。
- 底层公共数据源依然可能重建全局快照；插件不改宿主算法，仅避免重复源和自身的全局选择/渲染。

### 2.5 动作、目录和资源的精确边界

#### 目录与原显示上下文

- 官方工作目录读取 `scope.binding.session.projections.faceOf('workingDirectory')`；未有值时才选择当前会话的 `cwd`，再回退包含当前会话的 workspace.path。
- 回退通过当前已注入的 public selector/observable，选择单一字符串；主目录源有效时不额外订阅全局 workspace 数据。workspace.find 仅在必要回退的快照变化时发生，不在活动/token 帧里执行。
- 保留原「仓库 · 分支」的视觉和仓库名称语义：仓库名仍来自 Forge repository/checkout，工作目录用于其环境上下文/完整路径 Tooltip，不能混淆 cwd 与 Git root。
- 非 Git 目录不制造 branch 标记、diff 或新的独立环境面板；目录回退缺失只影响上下文，不阻断其他类别。

#### 标准活动与菜单

- 官方 `hooks.sections` 中 `kind === 'activity'` 的 roster 只用于确认 `subagents` 和 `background-jobs` 是否已注册及其标题；两类在 Codex 摘要中的位置固定，其他 activity 不渲染。活动数据按 `bySession.get(sessionId)?.get(activityId)` 读取，不能把外层 map 当作活动数组。
- 两类标准行复用 text/status/time/details/goto/onStop；后台任务的公开 `expand` 内容只在用户展开时接入 keyed content face，不调用私有 renderer。

#### 变更请求安全与许可

| 操作 | 必须满足的当前事实/参数 |
| --- | --- |
| viewChanges | 当前 URL 仍绑定、ref 与已读 snapshot 可用；否则 openLink。中键/平台修饰键按原生打开外部链接 |
| markReady | snapshot.state 为 open 且 draft，当前回调可用；同控制项 pending 不重复提交 |
| merge | open 且非 draft、mergeReady、method 仍在 mergeMethods 中、用户确认 head 未变化 |
| 开启 autoMerge | open 非 draft、autoMerge.canEnable、method 可用、确认 head 未变化 |
| 关闭 autoMerge | autoMerge.enabled 且 canDisable；参数 `{ enabled: false }`，不伪造 head/method |
| rerunChecks | open、canRerunChecks、失败 rerun 组没有仍 pending 的同组检查；使用用户已查看的 head并复核没有变更 |
| requestReviews | canRequestReviews、合法 reviewerCandidates/回调；参数为用户选择的 `{ kind, login }` 集合 |
| updateBranch | 选择仍属于 branchUpdates、确认 head 未变化，回调可用 |

- merge/开启 autoMerge/updateBranch 菜单打开时保存 `confirmedHead`；提交前重新核对当前 entry/head/方法。如果 head 变化，显示过期并要求重新打开/确认，**绝不能把确认参数静默替换为最新 headSha**。
- `readChecks` 仅用户打开完整 checks 时且 checksTruncated 为真调用；`reviewerCandidates` 仅搜索打开时调用。read 请求绑定 URL/head/query/本次展开和 scope 的 AbortController，关闭、重试、head/URL变化或换代即 abort；旧响应不进入新详情。
- 官方写动作多数是 Promise<void>，内部通过 `reportAction/notices` 展示业务失败；remove 为 void。插件只管理实际可等待的 busy/传输异常，不把 Promise resolve/void 返回当作业务成功，也不额外解析 Host RPC 或重复 native toast。
- capability/scope 失效能阻止后续执行和本地晚结果；已发出的无 AbortSignal 写操作不能被本插件撤销，原生最终反馈仍可能出现。文档和测试不得承诺取消已发出的服务端操作。

#### job 和可见性

- jobs 是 observable face：原始数据从 `outputFace.hooks.jobs.getSnapshot().rows[String(sessionId)]` / `.observed[String(job.id)]` 读取；实现中不得把 observable 误当成直接带 `.rows` 的对象，也不得把私有 `ctx.jobs` 当作注入合同。
- 同时一份插件输出引用；页面隐藏或输出折叠先释放引用，再在可见且仍展开时重新取得。不会强制停止其他宿主消费者的同一输出流。
- observe release 同步失效插件引用，但原生 carrier/model 清理是异步；最终资源计数等待官方 disposer 完成。插件不维护输出副本或清空共享 model。

### 2.6 已确认的文件范围

**允许修改：**

| 文件 | 作用 |
| --- | --- |
| 本计划文件 | 计划、实际修改记录、调整和日志 |
| `src/session-summary.js` | 局部接入、共享源选择、动作守卫、新分区及释放 |
| `src/session-summary.css` | 仅新增类别/状态/输出区域的 scoped 样式 |
| `locale/session-summary/zh.json` | 中文类别/状态/操作/反馈文案 |
| `locale/session-summary/en.json` | 对应英文文案 |
| `scripts/test-client.mjs` | 基线、unit、真实官方接入、生命周期及性能计数测试 |
| `README.md` | 当前功能与官方数据优先/兼容说明 |
| `CHANGELOG.md` | 本次功能与性能范围说明；不更改既有历史记录 |
| `lib/client.js` | 仅由现有 build 生成 |

**只检查、不修改：** `src/body.js`、`src/chrome.js`、`src/header.css`、`src/client.js`、`src/queue.js`、`scripts/build.mjs`、`scripts/fixtures/dsh03-host.mjs`、`scripts/bench-runtime-performance.mjs`、`scripts/test-header-tabs.mjs`、`scripts/test-theme.mjs`、`scripts/test-host-signatures.mjs`、`scripts/test-install.mjs`、组件标记/导出/安装器、现有 HOLD 文档。

测试截图、TAP 和内存样本使用独立 OS 临时目录，不覆盖既有证据，不新增产品文件。若现有 host 夹具不足而必须修改夹具文件，先走 Plan Adjustment。

## 3. Implementation Steps

每步按「先补失败测试 → 确认失败原因 → 最小实现 → build/定向验证 → 更新实际文件表和 Execution Log」执行。现有 bundle fixture 读取 `lib/client.js`，改产品源码后必须经现有 build 才能判定测试结果；不得把旧 bundle 的通过当成新源码通过。

### Step 1 — 固定现有界面、数据和资源基线

#### Target

- 修改：`scripts/test-client.mjs` 的 summary 单测/浏览器夹具；生成检查：`lib/client.js`。
- 复用：`loadClientExports`、`summaryBrowser`、`createDsh03Host`。
- 只读基线：`src/session-summary.js`、CSS、header 相关测试和既有 summary workload。

#### Current Behavior

已有显隐、scope、输出/来源、Forge、子智能体、几何和 keyed-source 降级测试。浏览器摘要夹具默认只加载 primitives，Forge/子目录多为测试数据；不能仅靠它证明官方共享流已复用。

#### Change

- [ ] 执行前记录 HEAD/status、Node/浏览器/ASAR 版本和 `lib/client.js` hash，保留现有用户修改。
- [ ] 获批后运行现有 build 和定向旧测试，记录真实 pass/fail/skip；若基线失败先记录，不删除测试或改断言掩盖。
- [ ] 在既有 summary 测试内增加 immutable 外观测量：入口 28×28、面板目标宽 300、留边至少 8、字体/圆角/阴影/间距/头像/动画 token 与当前 baseline 相同。
- [ ] 保留默认开关、每会话手动记忆、外点/Escape、自动开不抢焦点、视图切换、空态、composer 和原生 More 优先级断言。
- [ ] 为新接入增加明确红测：共享 Forge 和活动源存在时旧调用计数必须为 0；接口尚未实现应以缺少新合同或计数非零失败。
- [ ] 在 `scripts/test-client.mjs` 内为后续新用例建立真实官方 fixture：通过 `createDsh03Host` 传 packages 并经 `__dsh03Apply` 加载 panel/Forge/subagent/jobs，保留真实 module 身份。测试 backend 可以提供可控事实和计数，不能自制 renderer 或替换公开 source 合同。

红测示例（新内部名称由 Step 2 定义）：

```js
test('summary native activity selection ignores unrelated sessions', async () => {
  const { selectSummaryActivityItems } = await loadClientExports('selectSummaryActivityItems');
  const rows = Object.freeze([{ id: 'child', status: 'running', text: 'Task', time: 10 }]);
  const current = new Map([['subagents', rows]]);
  const before = new Map([['a', current], ['b', new Map()]]);
  const after = new Map([['a', current], ['b', new Map([['subagents', []]])]]);
  assert.equal(selectSummaryActivityItems(before, 'a', 'subagents'), rows);
  assert.equal(selectSummaryActivityItems(after, 'a', 'subagents'), rows);
});
```

#### Reason

防止「数据对齐」再次演变为界面替换；建立原生基线，才能分离宿主已有成本和本插件新增成本。

#### Risk

ASAR、Playwright 或浏览器缺失会跳过测试，不能计为成功。测试读取旧 bundle 时可能产生假通过；build 也可能暴露计划外生成文件差异。

#### Verification

```text
npm run build
node --test --test-name-pattern="summary|Session panel" scripts/test-client.mjs
node --test scripts/test-header-tabs.mjs
```

旧基线用例应通过；新红测须因本次未实现的能力失败，而不是环境错误。记录基线计数，不声称生产优化已完成。

### Step 2 — 接入公开官方能力并绑定当前摘要生命周期

#### Target

- 修改：`src/session-summary.js::mountCodexSessionSummary`、能力接入 helpers、`SessionSummarySeat/Content` 传参。
- 实现第 2.4 节的 `createSummaryNativeCapabilities`、`createSummaryNativeScope`、`selectSummaryActivityItems`。
- 测试：`scripts/test-client.mjs`；生成：`lib/client.js`。

#### Current Behavior

只创建旧 Forge/tabs capability 对象；原生活动/Forge 注入面没有被摘要消费。scope 已有立即 abort 的 binding 代次守卫。

#### Change

- [ ] 先测试官方 entry 延迟出现、同 entry 重复通知、撤回、重注册、第三方同名 entry、未知 module 和错合同。
- [ ] 用现有 `slots.subscribe` 和公开 `entriesOfSlot` 跟踪第 2.3 节的目标。变更协调采用一次 microtask 合并，同身份不反复生成 face；dispose 后排队 microtask 不得复活。
- [ ] `createSummaryNativeScope` 在当前 binding scope 中获取公开 face，并提供同一 panel 与 activity observable；scope/capability abort 时同步失效。
- [ ] 插件内部 activity 选择用稳定空数组和直接 Map 读取，不在 publication 上扫描所有 session 或 roster。
- [ ] 在摘要 scope effect 中取得一次 `watchActivityItems(sessionId)` hold，并注册幂等释放；空快照也保持该 hold，以接收迟到数据，scope 关闭或能力撤回时释放。
- [ ] 共享 panel 采用一个局部 `createDerivedSource` 上游节点供两个分区订阅，最终一个插件上游 listener；不按分区再次调用 Forge inject。
- [ ] capability 替换先失效/释放旧 native scope，再发布新 scope。重连重建 face，但共享 source 的重新连接由官方处理，摘要不主动 reconnect/refresh。
- [ ] 保留原 binding 生命周期；不修改 body inject 清单，不强制启用可选 provider，不操作原生 toggle/aside/visibility。

选择器核心逻辑：

```js
const EMPTY_SUMMARY_ACTIVITY_ITEMS = Object.freeze([]);
function selectSummaryActivityItems(bySession, sessionId, activityId) {
  return bySession?.get(sessionId)?.get(activityId) ?? EMPTY_SUMMARY_ACTIVITY_ITEMS;
}
```

#### Reason

在不改变架构和 UI 的前提下取得同一官方缓存/引用计数，避免直接读取内部 Hub 或重复服务观察。

#### Risk

Forge inject 要求会话已在官方 retained scope 中；不能为取得它额外 retain。注册竞争无法通过已公开信息消解时必须暂停调整，不用私有属性补洞。

#### Verification

```text
npm run build
node --test --test-name-pattern="summary native" scripts/test-client.mjs
```

真实 Slot/Loader 用例验证 module、winner 和注入参数；重复通知不新建 face/hold；关闭、撤回、reset/rebind 后旧发布和动作无效。只有插件自身计数归零，不要求原生其他消费者释放。

### Step 3 — 用共享 Forge panel 替换分支/变更读取链

#### Target

- 修改：`src/session-summary.js::useSummaryChanges`、`useSummaryWorkspaceChanges`、`isCurrentSummaryChange`、`openSummaryChange`、`hasRenderableSummaryChanges`、`SummaryChangesSection` 和 Content 接线。
- 复用：`decodeForgeSummaryPanel`、`summaryForgePanelTitle`、原生审阅地址及 3 文件预览。
- 测试：`scripts/test-client.mjs`；生成：`lib/client.js`。

#### Current Behavior

摘要自行 follow，没可显示 Forge 文件时会执行 workspace 补读；只有 `files.length > 0` 才认为变更区存在。动作守卫绑定旧 remote request，不能直接用于共享 panel。

#### Change

- [ ] 红测共享 panel 出现时旧 `follow/localDiff/workspace GET` 均为 0，并测试 null/空/断流不能启动兼容补读。
- [ ] 在同一 Content 架构内把「共享 Forge」与「旧 Forge/workspace」选成互斥数据子树，避免违反 Hooks 规则，也避免表面选择新结果但旧 hook 仍发请求。
- [ ] 共享路径读取 `PanelSnapshot.state`，复用现有 decoder；`disconnected` 保留官方最后有效状态和读取标记，不伪造空 diff。
- [ ] 按官方 `{ state, disconnected }` snapshot 解码：`state === null` 是合法初始值；断流时保留已有 `state`，只增加 disconnected 反馈。不能把断流、初始 null 或合法空值转换成空 diff，也不能因此启动旧补读。
- [ ] 区分分支信息可展示与 diff 文件可展示：checkout ready 且有有效 context 可显示原分支行，即使 files 为空；`local === null` 不能合成 `+0/−0`，只有 host 确认的零统计才能显示零。
- [ ] 共享路径不读取 workspace 公告作为替补。能力完全缺失时，旧路径继续原 follow → 旧 localDiff/公告兼容规则。
- [ ] 扩展当前性判断：共享动作同时核对 scope、native capability 身份、当前 panel 和当前文件；旧动作保留原 request 守卫。
- [ ] 预览文件仍点击才打开同一原生审阅地址，保留 path/index 的正确使用，不预取完整 diff；分支与请求区共用 Step 2 的 panel。
- [ ] 不重写现有分支图标、统计行和样式；旧 diff 区不加入 PR/认证/加载/错误解释。

互斥选择必须以 capability 为准：

```js
// 对 native scope 是否拥有合法 panel observable 作选择，不能检测 data.files。
const useSharedForge = native.panel !== SUMMARY_ABSENT;
// useSharedForge 为 true 时，旧变更 hooks 所在的数据子树不挂载。
// panel.state === null / local === null / files.length === 0 都不改变这个选择。
```

#### Reason

去掉第二条 follow 和相互竞争的补读，保证分支/比较范围与官方一致，同时保留 Codex 文件预览。

#### Risk

共享路径和旧兼容路径动作合同不同；若只复用旧 request identity，可能把当前共享文件误拒绝或打开旧文件。零差异分支行会新增可显示内容，必须单独验收，不能套旧「零文件无任何内容」断言。

#### Verification

```text
npm run build
node --test --test-name-pattern="summary.*(Forge|panel|branch|workspace|change|native)" scripts/test-client.mjs
```

覆盖普通 checkout/worktree、fork point、零/未知统计、二进制、异常数据、能力撤回及审阅 claimant 变化。真实原生与摘要共同订阅时总 follow 不因摘要打开而增加第二条。

### Step 4 — 子智能体使用官方活动，保留 Codex 收纳

#### Target

- 修改：`src/session-summary.js` 的子智能体数据选择/分组/动作和 `SessionSummaryContent` 接线。
- 实现：`groupSummaryActivityItems` 和第 2.4 节的当前 activity action 选择。
- 修改：双语 locale 的状态文案；测试：`scripts/test-client.mjs`；生成：`lib/client.js`。

#### Current Behavior

直接子项 selector 按 `label > name > id` 命名，三种状态分组按 session updatedAt 排序；额外 refresh parent projection。原点击要求 parent 必须等于当前主会话，不能适配官方递归后代。

#### Change

- [ ] 红测官方递归后代、名称差异、七种状态、数字/字符串/null 时间、不可导航 external 与当前动作撤回。
- [ ] 官方路径读取 `subagents` activity items；用官方 `text/details/status/time/action`，不另读全局 status 重新推导，也不调用 prepareCatalog/refreshProjections。
- [ ] 保留 Codex 头像与原始 ID、六条预览、50 条递增预算、摘要内目录/返回和移除焦点处理；正常 done 继续已有完成聚合。
- [ ] attention/running/waiting 分别显示真实状态；failed/canceled/inactive 用同风格必要聚合/标签，不放进 done 数量。标准分组和排序按以下算法，不转换事实。
- [ ] 点击前从当前 scope 源重新选择 item，再调用其当前 `goto.onClick`；禁止保存已撤回 item 的闭包继续执行。
- [ ] 导航直接复用当前 item 的公开 `action: { kind: 'goto', onClick }`；点击前从当前 activity snapshot 重新取 item，确认仍为可导航 action 后调用 `onClick`。不读取 `SubagentRowActions` 的私有/附加 aside face，不扫描全局 catalog，不 retain 子会话。
- [ ] 没有合法官方活动能力时才挂载旧 selector/status/refresh 路径。原 scope watcher 的轻量换代观察不移除。

排序逻辑（与已核验官方数据合同一致）：

```js
function groupSummaryActivityItems(items) {
  const tier = { attention: 0, running: 1, waiting: 2 };
  const latest = (left, right) => {
    const a = typeof left.time === 'number' ? left.time : undefined;
    const b = typeof right.time === 'number' ? right.time : undefined;
    if (a === b) return 0;
    if (a === undefined) return 1;
    if (b === undefined) return -1;
    return b - a;
  };
  const ongoing = [], settled = [];
  for (const item of items) {
    (Object.hasOwn(tier, item.status) ? ongoing : settled).push(item);
  }
  ongoing.sort((a, b) => tier[a.status] - tier[b.status] || latest(a, b));
  settled.sort(latest);
  return { ongoing, settled };
}
```

该函数只在当前 items 引用变化时通过 `useMemo` 调用；当官方 activity 双层 Map 返回当前 items 的同一引用时，无关会话发布不得触发插件分组或重绘。若宿主 source 自身重建 item 数组，必须把宿主重建成本与插件分组/渲染计数分开记录。不得重新为 undefined time 创建 Date.now 时间，官方 Hub 已管理 fallback 时间。

#### Reason

复用官方递归、状态和命名，去掉重复全局派生；保留现有设计与收纳，不照搬原生自动折叠预算。

#### Risk

新官方名称可能不同于旧 label 优先策略，这是数据对齐的预期变化，应更新现代路径断言而保留旧路径测试。后代导航不能继续使用旧直接目录校验。

#### Verification

```text
npm run build
node --test --test-name-pattern="summary.*(subagent|agent|native|status)" scripts/test-client.mjs
```

官方与插件读同一 items 数组；无额外 projection 刷新；当前 items 引用未变时，无关 session/status 更新不重新分组当前列表。当前项移除、action 变为不可导航和换代后不可执行旧动作。

### Step 5 — 新增 Codex 变更请求分区和官方动作

#### Target

- 修改：`src/session-summary.js` 新增 `SummaryChangeRequestsSection` 及 Content 分区接线。
- 修改：`src/session-summary.css`、双语 locale、`scripts/test-client.mjs`；生成：`lib/client.js`。
- 复用：同一共享 panel 和 `change-requests` 注入面的动作。

#### Current Behavior

现有 decoder 丢弃 changeRequests，旧文档限制整个摘要不显示 PR。现在允许新增类别，但不能把 PR 混入既有 diff 行。

#### Change

- [ ] 红测仅有请求/认证信息时面板可显示、无请求时不造空区、与 diff 共用 1 个上游 listener。
- [ ] 新区位于变更之后，使用 `summarySection` 和紧凑行，默认预览 3 个请求；展开更多只显示当前已有数据，不自动拉历史。
- [ ] 请求按官方绑定顺序，URL 作稳定 key；保留 snapshot/读取失败/未提供服务的区别，不能把 stale 成功状态冒充最新成功读取。
- [ ] 主行显示标题或官方 URL 回退、编号/状态；展开显示分支、checks/review/merge 状态和宿主已给出的统计，不创造推断字段。
- [ ] 单击优先原生 `viewChanges`，仅在当前 snapshot 和 binding 可审阅时；未被 provider 服务或修饰键/中键激活时走公开 `openLink`。复制走 `copyText`。
- [ ] 在本区提供认证命令复制、读取失败原因和显式重试；不得自动执行登录命令、refresh 或额外轮询。
- [ ] 复用公开动作：remove、markReady、merge、autoMerge、readChecks、rerunChecks、requestReviews、reviewerCandidates、updateBranch。仅在用户选择相关详情/操作后读取或执行。
- [ ] 对齐原生条件：markReady 仅 open draft；merge 仅 open 非 draft 且当前 `mergeReady` 与所选 `mergeMethods` 允许；autoMerge 按当前 `canEnable/canDisable`；rerun checks 使用官方 `canRerunChecks` 与失败检查 predicate；review request 使用当前 `canRequestReviews` 与候选人回调；updateBranch 只使用当前 `branchUpdates`。不因存在函数就显示所有动作。
- [ ] 每次操作重新取得当前 URL 的 entry、headSha 和 capability；pending/失败反馈留在本区，撤回/reset 后忽略旧 promise。删除复用官方撤销提示，不重造本地绑定状态。
- [ ] 详情/操作菜单沿用当前 Codex token、紧凑密度、focus/keyboard；不渲染官方私有 card 或 child-slot extensions。

动作选择规则示意：

```js
// 激活时从 native.panel 当前 snapshot 重新取得同 URL entry。
// scope/capability 失效、URL 不在当前绑定或当前动作条件不满足：不执行。
// 条件满足后直接调用 face.viewChanges(entry)、face.markReady(entry) 等，
// merge/updateBranch 使用当前 snapshot 的 headSha，不使用渲染时旧参数。
// readChecks/reviewerCandidates 只在对应已展开详情中取得，不预取所有请求。
```

#### Reason

补齐官方已存在的类别和操作，同时保持旧 diff 区的简洁设计；共享 panel 避免新请求区再开流。

#### Risk

官方回调不包含整个原生 renderer 的按钮授权/条件，需对照已核验 native predicates 和 exported types；若发现无法从公开数据准确表达必要许可，应暂停 Plan Adjustment，而不是放宽权限。第三方私有 actions Slot 不在本次复制范围。

#### Verification

```text
npm run build
node --test --test-name-pattern="summary.*(change request|request|signin|native)" scripts/test-client.mjs
```

测试 ready/未认证/tool missing/unsupported/failed、draft/open/closed/merged、检查失败、合并/自动合并可用性、复制、重试、旧 headSha、撤回及异步失败。普通 render 和折叠状态不得触发详情/写请求。

### Step 6 — 新增 Codex 后台任务、停止和 lazy 输出

#### Target

- 修改：`src/session-summary.js` 新增 `SummaryJobsSection`、`SummaryJobOutput` 和摘要局部停止状态。
- 修改：`src/session-summary.css`、双语 locale、`scripts/test-client.mjs`；生成：`lib/client.js`。
- 复用：`background-jobs` activity items、公开 job output face 和 `TerminalBlock` primitive。

#### Current Behavior

摘要没有后台任务；官方活动已经携带运行/停止/退出状态、permission-aware onStop 和输出 expand 条件。

#### Change

- [ ] 红测 jobs-only 场景、状态/退出码、无权限停止、停止中、输出未展开不观察、收起释放。
- [ ] 新区位于子智能体之后，沿用六条预览、展开/收起和紧凑行。活动 ID + item ID 作作用域内 key，防止与子智能体同 ID 冲突。
- [ ] 使用官方 text/status/time/details/action/onStop；不自己把 completed + 非零退出算成功，不自行查询/kill job。
- [ ] 停止仅当前项存在、官方 item 提供 `onStop` 且仍处于可停止状态时出现；`onStop` 本身是权限门，不根据显示文字推断权限。两次确认，第一次 armed、第二次执行；pending 期间禁止重复调用。
- [ ] armed 在 hover 离开时解除；touch/无 hover 用 4 秒解除，失败提示最多 4 秒。项结束、移除、权限撤回或换代时清理；Promise false/throw/reject 视为失败，不能本地提前写成 canceled。
- [ ] 同时只展开一个任务输出。使用当前 `hooks.jobs.getSnapshot().rows[sessionId]` 中 ID 匹配的真实 `job.id` 调 `observe(sessionId, job.id)`，不能从显示字符串随意 parse。
- [ ] 只有当前 item.action 为 `expand` 且 job 仍可观察时挂载输出。原生规则：运行/停止中，或保留 `job.output.total > 0`；不观察无输出的已结束任务。通过公开 keyed content face 的 `observe(sessionId, job.id)` 与 `hooks.jobs` 读取，不直接调用私有 `ctx.jobs`。
- [ ] job row 选择仅 rows 引用变化时查找；输出帧只选 `observed[itemId]`，不在每帧重新映射整个任务列表。
- [ ] 输出消费官方 `view.observed[String(job.id)].text/gapBefore/error`，用公开 `TerminalBlock` 和 scoped max-height/滚动；复制命令/输出沿用公开能力。禁止手动读取 job HTTP/stream。
- [ ] 展开观察由 effect 管理，收起、列表消失、source identity 变化、scope abort 立即 release；晚帧/晚 promise 不更新新会话。

lazy 输出的调用边界：

```js
// 仅 SummaryJobOutput 被用户展开挂载时执行。
useEffect(() => {
  if (!scope.isCurrent() || !job || !observable) return;
  const release = outputFace.observe(scope.sessionId, job.id);
  const stop = () => release();
  scope.signal.addEventListener('abort', stop, { once: true });
  return () => {
    scope.signal.removeEventListener('abort', stop);
    release();
  };
}, [scope, outputFace, job?.id, observable]);
```

实际实现将 release 包装为幂等；job 对象非必要字段变更不能无故重启同一 ID 的输出观察。

#### Reason

补齐后台任务能力，复用原生权限和 transport；按需输出与单展开预算降低占用。

#### Risk

原生 JobOutputPanel 是私有组件，本计划不直接调用；只复用公开 face/primitive。任务 ID 类型和跨会话旧帧必须严格校验；不能只 CSS 隐藏输出而保留观察。

#### Verification

```text
npm run build
node --test --test-name-pattern="summary.*(job|task|stop|output|native)" scripts/test-client.mjs
```

未展开观察为 0；展开为 1；切到另一任务先释放旧观察；最后收起为 0。两次确认只触发一次官方 onStop，无权限不触发；结束/失败/取消和输出 gap/error 与官方一致。

### Step 7 — 整合空态、时间、焦点和保留内容，完成性能验收

#### Target

- 修改：`src/session-summary.js::SessionSummaryContent`、数据存在判断、局部显示时钟与清理。
- 修改：`scripts/test-client.mjs`；必要的新增状态样式/locale 仅在已允许文件内；生成：`lib/client.js`。
- 复用：单份 facts projector、原输出/来源动作、既有 scope/focus helpers。

#### Current Behavior

`hasData` 只覆盖旧四区；输出/来源共用 projector；旧全局 list/status 驱动整 Content。新增活动若逐行计时/订阅会造成可避免开销。

#### Change

- [ ] 保留一份 facts projector，不改内部能力检查顺序；新类别不能重复订阅 Chat root 或从 produced 合成交付。
- [ ] `hasData` 纳入有效分支/请求/认证反馈/任务，保持空框消失和迟到数据恢复。切到摘要内详情不重启同一 Forge/活动源。
- [ ] 当前列表分组、显示文字与 job 查找用引用缓存；当前 activity snapshot 的 inner Map/数组引用未变时，无关会话发布仅经过 O(1) 当前 Map 选择，不重建列表包装对象。宿主 source 自身的重建另行计数。
- [ ] 当前活动数字时间可见时只用一个摘要级时钟：running 为 1 秒，只有已结束相对时间为 30 秒；字符串/null 时间不创建 clock。scope 关闭、几何不可显示或 document hidden 时停止 interval，恢复时更新当前时间而非补跑。
- [ ] 时钟只刷新时间文字，不重排列表、不读 session/projection/job 状态、不产生任何网络请求；停止反馈 timeout 只存活于 armed/failed 阶段。
- [ ] 新区的控制项删除/迁组时沿用现有焦点修复；详情返回仍在摘要内，自动数据更新不抢外部焦点。原输入/文件打开加号行为不变。
- [ ] 增加至少 50 次 open/close、A/B、reset/rebind、provider 撤回/恢复循环计数；所有插件自有计数回基线，晚 action/frame 不生效。
- [ ] 测量官方独立、官方+旧摘要基线、官方+本次摘要：请求/观察共享不重复；在当前 inner Map/数组引用保持不变的 fixture 中，插件列表无关更新的分组/重绘计数为 0。若官方 source 自身重建快照，单列宿主成本。时间与 heap 采用多轮样本，报告原生自身成本和 projector HOLD，不以总进程短时波动代替归因。

无关更新的性能断言要覆盖 source 和 UI，而不只是数组值相等：

```js
// 在真实官方 fixture 中发布 1,000 次其它 session 的活动变化。
// fixture 保持当前 session 的 subagents/background-jobs inner Map/数组身份不变。
assert.equal(counters.currentActivityGroups, before.currentActivityGroups);
assert.equal(counters.currentActivityRenders, before.currentActivityRenders);
assert.equal(counters.pluginForgeFollow, 0);
assert.equal(counters.pluginProjectionRefresh, 0);
assert.equal(counters.pluginOutputObservations, 0); // 当前没有展开输出
// hostActivityRebuilds 单独报告，不把官方 Hub 的全局重建归因给插件。
```

`counters` 在 `scripts/test-client.mjs` 的 fixture/test-only 插桩建立，不在产品中增加性能日志、debug 开关或常驻统计服务。

#### Reason

避免新能力增加逐行订阅、时钟和缓存；把用户要求的高性能低占用变成可重复的硬验收。

#### Risk

共享原生 source 自身仍可能执行全局工作；不能声称插件选择器优化了宿主实现。facts projector 仍有 HOLD 成本，必须与本次新增数据层分开报告。

#### Verification

```text
npm run build
node --test --test-name-pattern="summary" scripts/test-client.mjs
node --test scripts/test-header-tabs.mjs scripts/test-theme.mjs scripts/test-host-signatures.mjs
```

新资源门槛全部满足；旧 root workload 和 Node/Turn 同引用能力降级测试继续通过且计数不增加。截图和 computed style 验证既有界面一致、新区符合相同 token。

### Step 8 — 同步文档、全量验证和最终报告

#### Target

- 修改：`README.md`、`CHANGELOG.md`、双语 locale 的 meta.description、本计划实际跟踪/日志。
- 生成：`lib/client.js`，不手改。
- 验证：第 5 节所有 checklist。

#### Current Behavior

README 说明旧自有 Forge 流、不显示 PR、直接子项命名及旧兼容逻辑。locale meta 未描述新类别。build 已包含摘要全部输入。

#### Change

- [ ] README 描述 Codex 展示不变、官方共享源优先、新请求/任务区和能力缺失回退；原默认开关语义不改。
- [ ] 保留「diff 区不混入 PR」规则，但说明请求在独立类别；不继续声称整个摘要不显示 PR。
- [ ] locale zh/en UI key 保持一致，新增状态/停止/输出/认证/请求动作文案均用词典，无硬编码用户可见字符串。
- [ ] CHANGELOG 追加本次内容，不篡改历史记录、不升版本，不声称 projector HOLD 已解除或全部宿主已实测。
- [ ] 使用现有 build；核对生成结果只在 `lib/client.js` 有预期内容差异。build 写其它 lib 文件但内容应不变，若出现计划外差异立即暂停，不自动回退用户文件。
- [ ] 运行第 5 节定向和完整测试、语法和 diff 检查，记录精确 pass/fail/skip、环境及未覆盖项。
- [ ] 更新 Changed Files Tracking/Execution Log；最终按用户要求输出 Implementation Result，不安装/发布/提交。

文案一致性验证：

```js
const zh = JSON.parse(await readFile(new URL('../locale/session-summary/zh.json', import.meta.url), 'utf8'));
const en = JSON.parse(await readFile(new URL('../locale/session-summary/en.json', import.meta.url), 'utf8'));
assert.deepEqual(Object.keys(zh.ui).sort(), Object.keys(en.ui).sort());
assert.ok(zh.meta.description.includes('默认'));
assert.ok(en.meta.description.includes('default'));
```

#### Reason

使文档、开关说明、产物和实际功能一致，并明确本次性能收益和未覆盖边界。

#### Risk

完整 suite 含 host/install 测试；环境不足或真实外部系统不可用时必须记录，不凭跳过宣称通过。不能为本次通过修改计划外 fixture、依赖或用户配置。

#### Verification

执行第 5 节；检查所有实际修改文件属于第 2.6 节并已入表，未授权操作没有发生。

## 4. Changed Files Tracking

以下表格只记录**实际已修改的文件**，不是预先声称所有计划文件已变更。Coding 首次修改某文件时立即新增/更新一行，后续在 Reason 关联对应 Step；Action 只使用 Add / Modify / Delete。本任务无计划删除文件。

| File | Action | Reason |
| ---- | ------ | ------ |
| `docs/plans/2026-12-17-codex-session-summary-official-data-implementation-plan.md` | Add | Phase 1：将已确认 Mini Plan 固化为执行步骤、性能门槛、范围和审查记录；Coding 期间登记各 Step 调整与验证日志 |
| `src/session-summary.js` | Modify | Step 2–7：公开官方能力发现与摘要生命周期作用域、共享 Forge panel、原生子智能体、变更请求、后台任务/懒输出、时钟与性能守卫 |
| `src/session-summary.css` | Modify | Step 5–6：新增变更请求、后台任务、停止/反馈与终端输出区域的 scoped 样式 |
| `locale/session-summary/zh.json` | Modify | Step 4–6：新增状态、变更请求、动作反馈、后台任务与终端文案 |
| `locale/session-summary/en.json` | Modify | Step 4–6：对应英文文案，key 与中文保持一致 |
| `scripts/test-client.mjs` | Modify | Step 1–7：官方能力合同、真实运行时夹具、变更请求/子智能体/后台任务、时钟与资源基线测试 |
| `README.md` | Modify | Step 8：更新摘要官方共享源、新分区、兼容回退和默认开关说明 |
| `CHANGELOG.md` | Modify | Step 8：补充本次功能与性能范围，不修改历史与版本号 |
| `lib/client.js` | Modify | Step 2–8：仅由现有 `npm run build` 生成 |

## 5. Verification Checklist

### 5.1 主流程验证

- [ ] 当前主会话分支/checkout/diff 与原生相同，普通 checkout 和 worktree 分别核对。
- [ ] 独立变更请求区展示相同绑定、状态、认证信息，操作和目标正确。
- [ ] 子智能体包含递归后代，名称/状态/时间/计数一致，主区域与侧栏导航正确。
- [ ] 后台任务列表、非零退出/取消/失败、停止权限/确认/反馈和输出与官方一致。
- [ ] 只有分支、请求、任务时面板可显示；全部空时没有空框，入口仍可用。
- [ ] 原有 Outputs/Sources 和草稿/文件打开合同不变。

### 5.2 关联流程验证

- [ ] 入口和 Codex 设计基线保持，新增类别同规范，没有第二个摘要入口。
- [ ] 默认显隐、会话手动记忆、A → B → A、对话/轨迹切换、外点/Escape 行为不变。
- [ ] 自动出现不抢焦点，来源/子智能体详情返回和被删除控制项的焦点正确。
- [ ] 输入区、原生 More/高优先级菜单、右栏和子会话表面不被摘要误遮挡或自动打开。
- [ ] 组件库存错误、重连、主插件卸载和可选能力撤回后清理正确。
- [ ] 旧能力缺失路径仍能读取现有兼容数据，且不与现代共享路径并行。

### 5.3 边界情况验证

- [ ] 非 Git、零 diff、local null、checkout pending/none/failed、分支长名称和未知统计。
- [ ] 请求未认证/tool missing/unsupported/read failure、draft/open/closed/merged、旧 headSha 与动作失败。
- [ ] external/不可导航子项、后代真实 parent、七种活动状态、数字/字符串/null 时间。
- [ ] 任务停止中、权限撤回、重复停止、无输出结束、输出 gap/error 和晚帧。
- [ ] 同 ID binding 换代、source/entry 身份变更、多个 owner/第三方同名 entry、重复注册通知。
- [ ] 长命令/路径/标题/输出、窄短窗口、两侧栏、DPR/缩放、深浅色、键盘和减少动效。
- [ ] 法定空值/加载/断流不能启动第二读取链或伪造成功状态。

### 5.4 性能与资源验证

- [ ] 满足第 1.3 节全部硬门槛：共享流/hold/输出观察/clock/projector 计数。
- [ ] 无关会话 1,000 次活动更新不重新分组/重绘当前列表。
- [ ] 至少 50 次生命周期循环后插件资源回基线，无旧回调、旧帧、timer 或缓存泄漏。
- [ ] 详情未打开没有 checks/reviewer/output 请求；查看后只观察当前对象。
- [ ] 原 facts projector workload 和能力降级测试保留，扫描计数不增加；HOLD 如实报告。
- [ ] 多轮 heap/耗时趋势按同一环境记录，区分原生基线与插件增量，不设无依据绝对 MB 或单次耗时承诺。

旧 projector 计数基线使用现有 runner，before/after 各生成唯一 OS 临时文件，不覆盖已有报告：

```text
node -e "const fs=require('node:fs'),os=require('node:os'),p=require('node:path'),cp=require('node:child_process');const dir=fs.mkdtempSync(p.join(os.tmpdir(),'dsc-summary-perf-'));const out=p.join(dir,'summary.json');const r=cp.spawnSync(process.execPath,['scripts/bench-runtime-performance.mjs','summary',out],{stdio:'inherit',env:process.env});console.log('Report:',out);process.exit(r.status??1);"
```

新共享链收益用 `scripts/test-client.mjs` 的 native fixture 计数验收，不更改该旧 runner 来宣称 HOLD 已优化。

### 5.5 Test

仅在 Phase 3 获批后执行；先配置当前进程环境，不写全局变量或用户 profile：

```text
DSH_ASAR = 实际待验证版本的 app.asar
DSC_PLAYWRIGHT_PATH = 本机已安装 Playwright 模块路径
DSH_BROWSER_EXECUTABLE = 本机已安装受支持浏览器路径
```

这三项为测试运行环境值，不是产品配置；路径按现有安装核实，缺失则记录 blocker，不为方便自行安装软件。

```text
npm run build
node --test --test-name-pattern="summary|Session panel" scripts/test-client.mjs
node --test scripts/test-header-tabs.mjs scripts/test-theme.mjs scripts/test-host-signatures.mjs scripts/test-install.mjs
npm test
```

- [ ] 定向测试有真实匹配用例，pass 数大于 0；红测和最终绿测分别记录。
- [ ] 最终定向与完整 suite 的 pass/fail/skip 精确记录；相关浏览器跳过不算通过。
- [ ] 基线失败与本次新增失败分开记录；计划外问题不顺手修复。
- [ ] rc.2 本机回归、rc.3 接口核验和 rc.3 真实 Electron 验收分别记录，不能互相替代。

### 5.6 Build

```text
npm run build
node --check lib/client.js
git diff --check
git --no-optional-locks status --short
git diff --stat
```

- [ ] build 退出 0，实际源码已进入 bundle。
- [ ] 除 `lib/client.js` 外生成文件没有计划外内容差异；不手改产物。
- [ ] 无 whitespace/syntax 错误，文件范围和 Changed Files Tracking 一致。

### 5.7 Lint

- [ ] 项目 `package.json` 没有独立 lint script；记录为「未配置」，不虚构 `npm run lint` 成功。
- [ ] 使用 `git diff --check` 和既有风格审查替代基础格式检查，不新增 lint 工具链。

### 5.8 Typecheck

- [ ] 产品为 JavaScript，没有独立 typecheck script；记录为「未配置」，不新增 TS 迁移。
- [ ] 对照官方 exported interfaces 检查 `inject` 参数、observable、活动 status、job 原 ID 和动作参数；用 unit/真实 host 合同测试验证。
- [ ] `node --check lib/client.js` 只声明语法检查通过，不称其为类型检查。

## Plan Adjustment

当前无 scope adjustment；以下是本次只读源码核验后对计划文字的自检修正，不授权任何额外文件或行为：

- 已确认旧兼容路径是 `src/session-summary.js` 中现有的 workspace fallback 请求；因此零调用门槛描述为 fallback 请求，不把它当作官方 Forge endpoint 合同。
- 已移除未纳入需求的“其他 activity”渲染范围；本次官方 activity 只接入 `subagents` 和 `background-jobs`。
- 已移除非本次公开 activity item 合同的 aside/address 导航表述，统一使用 `item.action.kind === 'goto'` 与当前 `onClick`。
- 已将 Jobs 读取写成 observable 的 `hooks.jobs.getSnapshot().rows[sessionId]` / `.observed[itemId]`，并把停止权限交给当前 item 的 `onStop`。
- 已把性能断言限定为当前 inner Map/数组引用不变时的插件分组/重绘计数；官方 Hub 自身的全局快照重建单独记录，不归因给插件。
- 已修正章节编号和允许文件范围引用；当前并行工作树的产品/测试改动仍受保护，不加入本任务 Changed Files Tracking。

### Adjustment 1 — Applied (2026-12-17, implementation-time clarification)

原计划：第 2.4 节与第 6 步要求通过 `conversation.session.panel.activity.item.content` 的 keyed face 取得 `observe(sessionId, job.id)` 和 `hooks.jobs`，并称 keyed face factory 的 owner props 提供当前会话。

新发现（rc.2 ASAR 只读核验）：`dsh-client-ui-session-panel` 的 `conversation.session.panel.activity.item.content` 是 `kind: 'keyed', scope: 'session'`，其 `entry.inject(sessionId)` 由 renderer 传入当前 session id；`itemId` 只通过组件 owner props 提供，不会传入 `inject`。官方 `dsh-client-ui-jobs` 的 content 注册即用 `scope` 内的 `sessionId` 读取公开 `ctx.jobs.state` / `ctx.jobs.observe`，并未从 `inject` 取 `itemId`。

原因：若坚持“inject factory 零参数或 owner props 提供 sessionId”，将无法在公开合同下构造 jobs 输出观察 face；读取私有 `ctx.jobs` 或修改官方模块都被原计划禁止。

范围（无额外文件）：`src/session-summary.js` 中的 `createSummaryNativeCapabilities` 对 keyed session 子 Slot 以官方传入的 `sessionId` 构造只读 face 工厂；`observe(sessionId, id)` 与 `hooks.jobs` 仍来自公开注册项 `inject` 的返回面，不读取 `ctx.jobs`，不 retain 新会话。该构造只发生在已由 `watchSessionSummaryScope` 确认当前 binding 的摘要作用域内；`inject` 函数本身不持有跨会话状态，作用域关闭即释放。

验证影响：Step 2 的测试覆盖 `inject(sessionId)` 入参、作用域关闭后 face 失效，以及 jobs 输出仅在摘要内展开时调用公开 `observe`。其余性能门槛不变。

批准：用户明确要求严格按本计划在本分支执行；本记录仅澄清已核验的官方调用参数，不扩大文件范围、不修改官方行为、不新增依赖或私有访问。

执行中若发现需要调整，先追加如下记录并暂停：

```text
### Adjustment N — Proposed, waiting for approval
Original Plan: 原 Step 和已批准的文件/行为
New Finding: 实际源码、运行或测试证据
Reason: 不调整为什么无法实现既定目标或会造成风险
Additional Scope: 明确文件、函数、数据/交互变化；没有额外文件时也明确写无
Verification Impact: 新增/变更验收和性能门槛
Approval: 等待用户确认；未确认前不执行调整
```

尤其包括：公开注入面无法消解 owner、权限事实不足、必须修改 host fixture/公共模块、必须改变 Codex 基线或兼容 HOLD。不得靠私有字段、直接 Host RPC、隐藏额外订阅或删除测试绕过。

## Execution Log

### Plan Created — Phase 1

Modified:

- `docs/plans/2026-12-17-codex-session-summary-official-data-implementation-plan.md`

Changes:

- 将已确认 Mini Plan 转为 8 个顺序执行步骤。
- 固定 Codex 展示和原显隐语义，明确共享数据/动作接入与兼容互斥。
- 建立性能/资源硬门槛、允许文件范围、实际修改表、验证清单和调整流程。

Reason:

- 用户要求先生成正式文档并审查，再开始 Coding。

Verification:

- 已只读核对当前仓库基线、相关源码、测试/构建入口和既有计划结构。
- Phase 1 未执行测试/build，未修改任何产品或测试文件，未变更 DSH/用户配置。
- 文档自查确认 8 个 Step 均包含 Target / Current Behavior / Change / Reason / Risk / Verification，用户要求的五节、Plan Adjustment 和 Execution Log 均存在，未发现行尾空白或未解决实现占位。
- 已核实本任务仅新增/修改本文件；自查期间发现的并行分支、文档、产品源、生成产物和测试变化已在第 2.1 节记录并保留。未据此修改其他文件或开始 Coding。
- 本轮源码自检确认 `StoredEntry.entriesOfSlot` winner、`SessionPanelActivityItemsBySession` 的双层 Map、Forge `PanelSnapshot`、现有 workspace fallback 请求、官方 subagent `goto.onClick` 和 Jobs observable/release 合同，并据此修正本计划的范围、动作和性能表述。
- 执行/性能验收结果在批准后的各 Step 中单独记录；本次文档静态检查不冒充产品测试通过。

**Plan Review：** Waiting for approval。所有 Step 尚未开始。

### Step 2 — Completed (2026-12-17)

Modified:
- `src/session-summary.js`
- `scripts/test-client.mjs`
- `lib/client.js`

Changes:
- 新增 `createSummaryNativeCapabilities`、`createSummaryNativeScope`、`isCurrentSummaryNativeAction` 与稳定活动选择/分组函数。
- 通过公开 `entriesOfSlot`/`getVersion` 选官方 winner，按域缓存身份并在撤回/换代/reset/abort 时释放；活动 hold 每个摘要作用域最多 1 个。
- 对 keyed session jobs 子 Slot 以官方 `sessionId` 入参构造公开 face；不读取私有 `ctx.jobs`。

Verification:
- 红测先失败（`selectSummaryActivityItems`/`createSummaryNativeCapabilities` 缺失）；实现并 `npm run build` 后定向 3 tests / 3 pass / 0 fail。

### Step 3 — Completed (2026-12-17)

Modified:
- `src/session-summary.js`
- `scripts/test-client.mjs`
- `lib/client.js`

Changes:
- 新增 `decodeSummaryNativeForgePanel` / `hasRenderableSummaryNativeChanges`，按 `{state, disconnected}` 区分初始 null、断流保留、零差异分支行与 `local === null`。
- `SessionSummaryContent` 以共享 panel observable 是否存在作为互斥开关；共享路径存在时旧 `follow` / `localDiff` / workspace fallback 请求为 0。
- 扩展原生文件预览守卫，核对 scope、native capability、当前 panel 与当前文件。

Verification:
- 定向 68 项旧摘要测试（含新增共享 decoder/panel 测试）通过：68 pass / 0 fail / 0 skip（设置 `DSH_ASAR` 后）。
- 新增原生 panel 浏览器测试：`summary native forge panel renders branch and change requests without legacy reads` 通过，记录 `pluginForgeFollow=0`、旧 `forgeCalls=0`、旧 HTTP 请求 0。

### Step 4 — Completed (2026-12-17)

Modified:
- `src/session-summary.js`
- `locale/session-summary/zh.json`
- `locale/session-summary/en.json`
- `scripts/test-client.mjs`
- `lib/client.js`

Changes:
- 官方活动可用时子智能体从 `activityItems -> sessionId -> subagents` 读取，使用官方 text/status/time/action，不调用 `refreshProjections`，不读全局 status 重推。
- 保留 Codex 头像、六条预览、50 条预算、完成聚合与详情返回；点击前重新核对当前 activity snapshot 的 `goto` 项。
- 仅当官方 activity 能力缺失时挂载旧 selector/status/refresh 路径。

Verification:
- 定向原生子智能体浏览器测试通过；新路径 `window.refreshes` 为空，`window.forgeFollowCalls=0`；项目既有 68 项摘要测试无回归。

### Step 5 — Completed (2026-12-17)

Modified:
- `src/session-summary.js`
- `src/session-summary.css`
- `locale/session-summary/zh.json`
- `locale/session-summary/en.json`
- `scripts/test-client.mjs`
- `lib/client.js`

Changes:
- 新增独立 `SummaryChangeRequestsSection`（位于变更之后），显示绑定顺序、URL key、标题/URL 回退、编号/状态、snapshot null/读取失败/未提供服务/未认证区分，默认预览 3 条。
- 复用公开 face 动作：viewChanges/openLink/copyText/refresh/remove/markReady/merge/autoMerge/rerunChecks/readChecks/requestReviews/reviewerCandidates/updateBranch；所有写操作核对当前 URL/head/条件。
- merge/autoMerge 开启/updateBranch 保存 `confirmedHead`，head 变化拒绝并提示；关闭 autoMerge 不伪造 head/method；不自动登录、不自动 refresh、不额外轮询。

Verification:
- 新增变更请求浏览器测试 3 项全部通过：仅认证/失败提示与显式重试、旧 head 确认拒绝且不调用动作、新 head 合并参数正确。
- 既有 68 项摘要测试保持通过；无请求/折叠状态不触发详情或写请求（测试覆盖）。

### Step 6 — Completed (2026-12-17)

Modified:
- `src/session-summary.js`
- `src/session-summary.css`
- `locale/session-summary/zh.json`
- `locale/session-summary/en.json`
- `scripts/test-client.mjs`
- `lib/client.js`

Changes:
- 新增 `SummaryJobsSection` / `SummaryJobOutput`（位于子智能体之后），复用官方 activity text/status/time/details/action/onStop 与 `hooks.jobs`/`observe`。
- 未展开不观察；展开时以真实 `job.id` 调 `observe(sessionId, job.id)`；切换任务、收起、列表消失、source 变化或 scope abort 立即 release；使用公开 `TerminalBlock` 与完整 labels。
- 停止仅在官方 `onStop` 存在时显示；两次确认执行一次，Promise false/throw/reject 显示最多 4 秒失败提示，不乐观写 canceled；armed 在 hover 离开/触摸 4 秒/项结束/移除/换代时清理。

Verification:
- 后台任务浏览器测试 1 项通过，覆盖：未展开观察=0、展开=1、两段确认只调用 1 次、切任务先 release、收起 release、无权限不出现停止、失败不显示取消。
- 修复 `TerminalBlock` labels 缺字段导致的渲染崩溃后复跑通过。

### Step 7 — Completed (2026-12-17)

Modified:
- `src/session-summary.js`
- `scripts/test-client.mjs`
- `lib/client.js`

Changes:
- `hasData` 纳入 native 分支上下文、变更请求/认证反馈与后台任务；保留单一 facts projector。
- 活动选择通过 `createDerivedSource` 按当前 session/activity 引用缓存；无关会话发布不重建当前数组引用或通知当前选择。
- 增加摘要级活动时钟输入（仅数字时间有效；字符串/null 不启动）；停止反馈使用短期 timeout。
- 增加 50 次 provider 撤回/恢复循环资源基线测试。

Verification:
- 1000 次无关会话发布测试通过：当前数组引用不变、通知计数 0。
- 50 次 native provider 撤回/恢复循环后插件自有订阅计数与基线一致。
- 仍保留 facts projector 同引用能力降级/workload 测试（HOLD 未解除）。

### Step 8 — Completed (2026-12-17)

Modified:
- `README.md`
- `CHANGELOG.md`
- `docs/plans/2026-12-17-codex-session-summary-official-data-implementation-plan.md`

Changes:
- README 更新会话摘要说明：共享官方 Forge panel/activity 优先、独立变更请求区与后台任务区、能力缺失时兼容回退、默认开关语义保持不变。
- CHANGELOG 追加未发布条目（不修改历史、不碰版本号），说明本次能力与未解除的 projector HOLD/未验证范围。
- 本计划补齐实际修改文件表与各 Step 执行日志。

Verification:
- 见最终验证记录。


### 2026-12-17 — Refactor verification supplement

Modified:
- `src/session-summary.js`
- `locale/session-summary/zh.json`
- `locale/session-summary/en.json`
- `scripts/test-client.mjs`
- `lib/client.js`

Changes:
- 将旧变更（`useSummaryChanges`/`useSummaryWorkspaceChanges`）与旧活动（`useSessionStatus`/旧 selector/`refreshProjections`）完全移入互斥的 `LegacySummaryData` / `NativeForgeLegacyActivityData` 子树；`SessionSummaryBody` 只接收数据并渲染，不再调用旧数据 hooks。
- `SessionSummaryContent` 只创建一次 native scope；共享 views/events/chat source 与单份 facts projector 提升到外层一次创建。
- `createSummaryNativeScope` 内部订阅活动 `activityItems` + `sections` 各一次，输出当前 session/activity 的稳定 `activitySelection`；无关会话发布不改变当前 items 引用，因此不触发 Content 重渲染。Forge panel 仍只有 `useSummaryNativeForge` 一处插件 listener。
- `SummaryJobsSection` 只保留一处 jobs `useSource`；`SummaryJobOutput` 接收 Section 选择的 `view`，不再自行创建派生订阅。
- 新增摘要级 `SummaryClockProvider`（`summaryNativeClockInterval`：running/attention/waiting 为 1s，只有已结束数字时间为 30s，字符串/null 无 interval）+ `SummaryTimeText` 叶子；文档隐藏时停止 interval，恢复时立即同步当前时间。任务输出观察在 `visibilityState === 'hidden'` 时释放、恢复可见且仍展开时重新取得。
- 变更请求区：分离 `visibleCount`（默认 3，展开更多不改详情状态）与 `openDetails`；`readChecks` / `reviewerCandidates` 使用 AbortController 绑定 URL/head/展开/scope，关闭详情或关闭搜索时 abort；reviewer 搜索非空 query 150ms 防抖、空 query 立即请求；sign-in 区分 tool-missing/unauthenticated/不可用并保留复制反馈；写操作 Promise resolve 只表示 transport 完成，不再伪造业务成功，pending 同步防重入。
- `summaryNativeChangeStillCurrent` 改为按 index/path/display/added/deleted/binary/base 字段核对，避免重新 decode 对象身份误拒绝原生文件点击。
- 修复 `sameSummaryActionValue` 键集比较（之前键数不同也可能判等）。
- 补齐双语 locale：activity 七种状态/聚合标签、sign-in 状态、Forge 失败/review/merge 详情、reviewer 搜索、任务状态与终端文案；zh/en key 集合一致，meta.description 保留「默认/default」。

Verification:
- `npm run build`：exit 0（client 1193082 bytes，navigation 260 bytes）。
- `node --check lib/client.js`、`node --check src/session-summary.js`：exit 0。
- `node --test --test-name-pattern="summary|Session panel" scripts/test-client.mjs`（DSH_ASAR=rc.2，最终 bundle）：88 tests / 88 pass / 0 fail / 0 skip（含旧 68 项 + 本次新增 20 项：native capability/scope/decoder、互斥子树、共享时钟、hidden 释放、reviewer 防抖、AbortSignal、可见性计数、任务停止/重入/观察规则等）。
- `node --test scripts/test-header-tabs.mjs scripts/test-theme.mjs scripts/test-host-signatures.mjs scripts/test-install.mjs`：128 tests / 127 pass / 1 fail / 0 skip；唯一失败为 `host window signatures: installed release identity matches source gates`，本机已安装 0.3.0-rc.3 而门禁期望 rc.2，属计划外/禁止修改文件，记录为环境 blocker。
- `npm test`（完整 suite，后台运行耗时约 572s）：816 tests / 780 pass / 36 fail / 0 skip。36 项失败均不在摘要用例：19 项 `test-body-smoothing.mjs`（本机缺少 Edge，浏览器无法启动）、2 项 hero workspace 签名门禁（安装版 0.3.0-rc.3 vs 期望 rc.2），其余 15 项为 settings/host window geometry/archive dialog 等非摘要套件，错误信息同类指向已安装 rc.3 宿主或几何基线差异；摘要定向测试在同一环境下 88/88 通过。未修改任何计划外文件以绕过这些失败。
- 已知未覆盖/保留项：未做 rc.3 真实 Electron 实机验收（仅在 rc.2 ASAR + Chromium fixture 验证）；facts projector HOLD 仍未解除；未改版本、依赖、安装器、正文/header/queue/构建脚本；未执行计划外的视觉截图人工审查；`test-body-smoothing.mjs` 因本机缺少 Edge 在完整 `npm test` 中失败（与摘要无关）；`.scratch/` 为测试运行产生的未跟踪临时目录，非本任务修改。

### 执行日志格式

每完成一 Step，追加实际记录，不预填通过结果：

```text
### Step N Completed
Modified:
- 实际文件路径
Changes:
- 本步实际变化
Reason:
- 对应已批准目标与复用能力
Verification:
- 实际命令/环境/pass-fail-skip/计数/截图或未覆盖项
```

## Final Report Contract

Coding 完成后按用户要求输出：

```text
# Implementation Result
## Changed Files
| File | Change |
## Completed Steps
## Verification Result
## Remaining Risks
## Final Summary
```

最终报告须说明完成与未修改内容、是否符合原 Mini Plan、全部调整的批准情况、性能增量证据、测试/实机未覆盖项及 projector HOLD；不得把未运行/跳过项记为成功。
