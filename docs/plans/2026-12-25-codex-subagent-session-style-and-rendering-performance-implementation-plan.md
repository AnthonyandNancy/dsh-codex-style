# 子智能体主会话样式覆盖与渲染性能验证 Implementation Plan

**主题：** 子智能体主会话样式覆盖与渲染性能验证

**日期：** 2026-12-25（Asia/Singapore）

**状态：** In progress — 用户已批准 Coding Execution；2026-12-25 批准从当前分支新建并切换实施分支，以及带已知基线失败继续。当前在 `codex/subagent-style-rendering-performance` 补齐 Step 1，Step 2 仅有局部验证，不提前记为完成。

**基线：** `@anthony/dsh-codex-style` 0.8.0，`main`，`11b1ca8ebb649c9385a3ce707e86dce4af7b7fc2`。路径与命令均相对包含 `package.json` 的插件仓库 `dsh-codex-style/`，不是其上级目录。

> **For agentic workers:** 获得用户明确确认后使用 `superpowers:executing-plans`，按 Step 1–8 顺序执行，逐项勾选并维护本文。实现时先写失败测试，再做最小改动。审阅通过之前不得改源码、测试或构建产物，不运行实施阶段命令。

**Goal:** 使点击进入的子智能体主会话继承插件现有会话外观，并在动画、首帧与交互等价的前提下，只保留有实测收益的渲染优化。

**Architecture:** DSH 持有会话、导航、输入权限和消息节点。插件从已有快照派生页面身份，沿用可释放标记与局部 CSS；性能处理只在现有消息折叠、标题测量及纯高亮函数内部进行。功能修复和性能实验分别验收。

**Tech Stack:** Node.js ≥20、JavaScript、React、DSH 公开状态和 Slot、CSS、`node:test`、已有 Playwright/Chromium、CDP、`scripts/build.mjs`。

## Global Constraints

- Phase 1–2 只允许新增、审阅和修订本文，交给用户审阅后暂停。用户要求自检和修订计划不等于批准实施。明确批准后才开始 Phase 3；Phase 4 与每一步同步，Phase 5 在执行结束后单独报告。
- 不扩展需求、不重构架构、不提前抽象、不改变代码风格。不新增依赖、设置、宿主服务、RPC、持久化、全局观察器或调度框架。未经授权不提交、不推送、不发布、不安装、不重启或修改日常 DSH。
- 不新增 `:has()`，不扩大 body 级高频失效域，不复制第三方 Sodium/样式改写器；历史方案中本轮未选用的架构建议不构成授权。
- 每修改一个文件，同步更新第 4 节的实际记录；每个 Step 完成后更新勾选与 Execution Log。步骤涉及的文件是上限，不是要求全部改动。条件优化允许以 HOLD 结案，必须说明原因，不能记成已优化。
- 发现范围扩大、原计划不准确或需要修改额外文件，立即停止，**只更新 Plan Adjustment，等待重新确认**。不通过修改无关测试、扩大选择器、绕过宿主版本检查或取消动画来消除失败。

## 1. Goal

### 修改目标

1. 通过原生 Session Panel 或面包屑进入子智能体主会话时，即使子会话只有 `byId` 记录，也能被正确识别。检查整个页面，不以单个标记或输入提示代替整页验收。
2. 区分主会话、右侧嵌入会话与其他业务接管的输入区。修复只读提示漏样式，同时保持标题、目录、正文、可续接输入卡和原生操作的既有设计。
3. 区分宿主挂载与插件增量开销，依次验证长消息折叠、侧栏标题和流式高亮。不改变现有动画持续时间、曲线、相位、首显时点、刷新节奏或减少动效行为。

### 不包含

- 不为 `embedded` 创建第二套会话皮肤；不把子会话加入最近、搜索、项目或通知，不开放模型选择器，不改变只读、排队、续接、停止或审批能力。
- 不修改宿主 `app.asar`、历史分页、React 节点归属、消息虚拟化或预加载；不做 Canvas/GPU 改造、统一动画框架、Tooltip 集中化、滑条改造或无关观察器治理。
- 不改构建脚本、宿主签名、包版本、依赖、发行归档、README 或 CHANGELOG。除本文外不新增项目文档或基准脚本。实施获批后，可在系统临时目录保存真实构建快照、当前步骤的精确补丁、原始采样和 trace；记录绝对路径，不覆盖已有研究结果，不作为发行内容。

### 成功标准

- 身份与样式分别有可重复的失败用例，修复后从点击/状态变化到计算样式的链路通过；主会话与嵌入会话同屏互不串色。普通会话、深浅主题、面板返回、键盘、滚动、功能开关和清理无新增回归。
- 与同一宿主、浏览器和输入下的基线相比，非预期样式、动画、首帧折叠结果、用户选择和滚动锚点无差异。目标瓶颈改善须超过重复测量噪声；非目标场景不能稳定变慢。量化门槛见 Step 4。
- 性能结论区分已验证、无收益、证据不足和环境阻塞。即使所有性能候选均 HOLD，也独立交付已验证的样式修复及调查结论，不以历史数据代替实测，不承诺所有会话固定达到 60 FPS。

### 需求与方案对应关系

本轮对话确认的范围优先于历史文档中的扩展建议；下表仅继承与本轮一致的约束，不将历史原型收益当作承诺。

| 需求/方案依据 | 对应步骤 | 必须提交的验收证据 |
| --- | --- | --- |
| 子智能体主页面继承现有主题；[既有子智能体方案](2026-12-23-sidebar-recents-brand-typography-and-subagent-styling-implementation-plan.md)的状态所有权、portal、只读与 embedded 边界 | Step 1–3 | `byId` 独有快照红绿灯、真实派生标记、逐区域样式及原生入口验证；不重复实施品牌/最近列表需求 |
| [第一性原理方案](../performance-solution-2026-12-17-first-principles.md)与[CSS 失效补充方案](../performance-addendum-2026-12-17-css-invalidation-and-sodium.md)的先归因、缩小失效域、保留宿主所有权 | Step 2–7 | 不增加 `:has()`、body 高频写入或新调度框架；每项变更有独立对照和回退依据 |
| [根因验证设计](../superpowers/specs/2026-12-17-codex-local-rendering-root-cause-solution-design.md) §4 的动作级实验、随机顺序、A/A、主指标与归因分离 | Step 4、8 | 当前环境原始样本、实际构建标识、动作边界、噪声和区间；不靠单一最好指标或累计计数判定 |
| [渲染研究](../performance-research-2026-12-18-session-fps-and-switch-loading.md)的折叠/标题候选与[样式等价方案](2026-12-18-codex-session-switch-style-equivalence-implementation-plan.md)的视觉、时序和清理约束 | Step 5–8 | 逐行几何负例、标题绘制前时序、目标及非目标场景对照；统一调度、虚拟化等历史建议不在本轮范围 |
| 高亮只在真实热点命中后处理；保持全部动画、首帧与交互 | Step 4、7、8 | 可定位函数栈、线性语义对照、流式帧指标与动画等价；无热点或无收益则 HOLD |

## 2. Current Understanding

### 数据来源、触发与消费者

```text
Session Panel/目录/面包屑 → uiWorkspace.openSession(address)
  → WorkspaceNavigation.replaceMain → sessions.retain(..., source: 'mainView')
  → sessions.list（ids + byId[id].retainedBy）→ main.conversation
  → ConversationContent(variant: 'main') → ChatView + conversation.composer

sessions.list → currentMainSessionId → isSubagentMainSession + subagentAddress(id)
  → useDerivedSource(..., Object.is) → ShellChrome.useLayoutEffect
  → frame[data-dsc-subagent-page] → src/style.css 的只读提示规则

右侧打开 → sidebarRight.openResource → SidebarChatTab → SessionProvider
  → ConversationContent(variant: 'embedded')，不是主列身份来源
```

- 本机 DSH `0.3.0-rc.3` 的 `dsh-api-session-controller/src/client/sessions/service.ts:61–70,655–728`：`ids` 是 Host 列表顺序，`byId` 还含目录投影和 retained 子会话。`manager.ts:160–180` 的 `subagentAddress()` 从保留地址、目录或有效摘要识别地址，不能用标题、URL、`origin` 或 CSS 哈希替代。切换时先 retain 后 release，可能暂时没有唯一主会话。
- `src/chrome.js:1164–1168` 仅过滤 `ids`，因此 `ids:['parent']`、`byId.child.retainedBy.mainView:1` 时返回 `null`。在当前源码和 `lib/client.js` 均已隔离复现。`isSubagentMainSession()` 因此返回 false。共享消费者还包括 `pickSessionWorkspace()` 以及 `makeCollapsedNewChat()` 的提示重置；`heroWorkspaceMainSession()` 有从 `byId` 解析的先例，但本次不重构它们。
- `src/chrome.js:823–843` 管理布尔投影与可清理标记。`src/style.css:1822–1835` 的只读提示及 `strong` 直接消费该标记。`src/header.css:117–129` 的标题、`src/style.css:1805–1821` 的目录 portal 和 `src/body.css:320–375` 的主会话正文分别走其他规则。**已证实的漏判只直接解释只读提示等标记消费者，不能推出全部失样根因。**
- `mountCodexPresentation()` 分别装载 header 与 body；正文由 `body[data-dsc-codex-body]` 和实际注入的正文 CSS 控制，不由子智能体标记开启。必须分别检查全局插件标记、chrome 标记、正文标记、样式表是否存在以及目标规则是否命中，不能只补标记来掩盖挂载或独立覆盖错误。
- 宿主 `ConversationMainPanel.tsx:41`、`ConversationContent.tsx:200–236` 提供 `data-conversation-variant="main|embedded"`、`data-conversation-scroll` 和 composer seat。`dsh-client-ui-renderer/src/client/scoped-slots.tsx:1440–1443,1502–1532,1626–1646` 将获选 chain 的模块写入 `[data-slot][data-plugin]`；`[data-chain-overlay-fallback]` 与获选内容同级。`dsh-client-ui-subagent/src/client/index.ts:46–53` 只有 `one-shot`、`unknown` 接管只读提示。验证必须覆盖实际输出，不能仅凭手写 HTML 判定 owner。
- `scripts/test-client.mjs:14272–14366` 现有投影测试把 child 放进 `ids`，视觉测试预置页面标记，两者缺少端到端衔接。`scripts/test-theme.mjs:239` 还锁定了旧的宽泛选择器。

### 性能证据及边界

| 路径 | 当前实际工作 | 本计划的判断 |
| --- | --- | --- |
| `src/body.js:2647–2915` `mountBodyMessageFold` | `scanAll/settleRow`、`touched` 逐条 `decide → apply`，读样式/高度后改标记与按钮，尺寸通知再次失效 | 首选验证。已有首行影响后行的反例，不能无条件先读完再写 |
| `src/client.js:1162–1253` 标题 | 一个 RO，但登记、恢复和通知仍逐项读宽再写 3 项，未保护同值 | 隔离计数 100 项 200 次读和 300 次写，不等于 99 次实际布局；单独测后决定 |
| `src/body.js:583–640,2110–2136` 高亮 | 有序 `snapshot.entries` 已存在，两个函数对每个 run 分别从头扫描 | 仅当长输出 trace 归因明确才优化，不能把操作计数当 FPS |
| 宿主 `ChatFlow.tsx` 与插件现有治理 | 宿主映射已加载 entries；插件已有 MutationBus、共享帧调度、离屏跳过、行高缓存、双揭示引擎 | 分离宿主成本；保留现有治理，不引入另一套页面或调度系统 |

参考：[子智能体控件旧计划](2026-12-23-sidebar-recents-brand-typography-and-subagent-styling-implementation-plan.md)、[样式等价执行记录](2026-12-18-codex-session-switch-style-equivalence-implementation-plan.md)、[会话性能研究](../performance-research-2026-12-18-session-fps-and-switch-loading.md)。历史 120 轮热切换 P95 中位数为原版 76ms、仅标题 82ms、仅折叠 25ms、组合 24ms；160 轮冷切换首帧 P50 为 620→484ms。均为旧隔离原型，**不是本次预期值或验收结果**。

### 文件边界

- 功能修复：`scripts/test-client.mjs`、`scripts/test-theme.mjs`、`src/chrome.js`、`src/style.css`。
- 条件性能项：`src/body.js`、`scripts/test-body-message-fold.mjs`、`src/client.js`、`scripts/test-client.mjs`、`scripts/test-body-smoothing.mjs`。仅动已列函数与相关测试；不把其他观察器热点顺手纳入。
- 构建：`lib/client.js` 只由 `npm run build` 生成。`scripts/build.mjs` 还会重写其他 `lib` 输出，预计内容不变；若出现额外内容差异，先停下记录，不自行覆盖或清理。
- 只检查：`src/header.js`、`src/header.css`、`src/body.css`、`src/composer-context.js`、`src/queue.js`、`src/navigation.js`、`src/skills.js`、`src/notifications.js`、`src/image-annotations-integration.js`、`scripts/fixtures/local-rendering.mjs`、`scripts/bench-session-switch.mjs` 及既有研究夹具。若实际需改这些位置，先走 Plan Adjustment。

## 3. Implementation Steps

以下均为**获批后**操作。命令使用仓库根目录的 Bash；`node --test` 的 `--test-name-pattern` 位于文件参数前。每次构建后先核对 `git status --short` 和 `git diff --stat`。除明确标注为预期失败的测试外，本次目标用例须运行且通过；环境跳过不算通过。

### Step 1 — 固化真实主会话快照与页面级失败用例

#### Target

`scripts/test-client.mjs`：`loadClientExports()`、现有 subagent projection 与浏览器用例；复用 `createDsh03Host()`、`nativeCardsBrowser()`、`bootNativeComposer()` 中实际适用的加载、注册、状态更新机制。`scripts/test-theme.mjs`：`subagent-only switcher, catalog, and read-only composer`。

#### Current Behavior

状态测试缺少 `byId` 独有子会话；CSS 用例没有真实主列、嵌入变体和 chain owner，且在 frame 上预写标记。`loadClientExports()` 读取 `lib/client.js` 而非独立源文件。

#### Change

- [ ] **在本 Step 任何测试或源码修改之前**核对工作树、HEAD、Node 与现有依赖，并运行一次同环境 `npm test`。把失败名称、跳过、版本、命令输出路径和工作树状态保存为 `step1-baseline`；若基线已变，先核对相关差异，影响计划则暂停。保留原提交作为基准，不覆盖本地改动。
- [ ] 基线记录完成后，保留原有 listed child 正例并新增下面的最小失败断言；再覆盖零主会话、双主会话、两个不同 child、唯一普通主会话、无地址、目录快照到达后重算、未知键与取消订阅。只运行新增定向用例确认红灯，不能把基线失败当作新增失败；实现后再按 Step 2/3 的命令记录绿灯。

```js
test('subagent main view resolves byId-only children without guessing during handoff', async () => {
  const { currentMainSessionId, isSubagentMainSession } = await loadClientExports(
    'currentMainSessionId, isSubagentMainSession');
  const state = { ids: ['parent'], byId: {
    parent: { id: 'parent', retainedBy: {} },
    child: { id: 'child', origin: 'subagent', retainedBy: { mainView: 1 } }
  } };
  const service = { subagentAddress: id => id === 'child' ? { childSessionId: id } : undefined };
  assert.equal(currentMainSessionId(state), 'child');
  assert.equal(isSubagentMainSession(state, service), true);
  const both = { ...state, byId: { ...state.byId,
    parent: { id: 'parent', retainedBy: { mainView: 1 } } } };
  assert.equal(currentMainSessionId(both), null);
  assert.equal(isSubagentMainSession(both, service), false);
});
```

- [ ] 在 `scripts/test-client.mjs` 内扩展已有浏览器用例，复用 `nativeCardsBrowser()` 的真实宿主加载与 `bootNativeComposer()` 的 `ConversationContent`、状态发布和卸载方式；这些是可复用部件，并非已经具备子智能体集成的即用夹具。通过插件实际注册路径挂载 `makeShellChrome()` 返回的 `ShellChrome`、真实 CSS 和 Slot 层级；初始无标记。还须加载实际 subagent 模块，记录渲染后的 variant、最近 content、直接 seat/outlet 关系、`data-plugin` owner 和至少一个排除样本，不手写 owner 来替代真实 chain。若必须改独立夹具文件或宿主才能完成，暂停走 Plan Adjustment。
- [ ] 点击子项或经夹具发布与点击相同的 `sessions.list` 快照，验证 `普通 → byId-only 子会话 → 另一子会话 → 普通 → 卸载`。夹具驱动快照与真正点击分别记录，不将替身称为实机验证；真实点击仅在获准的隔离测试环境执行，否则将对应项保留为未验证，不修改日常安装。
- [ ] 同屏包含 `main`、同级及嵌套 `embedded`、非子智能体 owner 的直接 `role=status`、隐藏 fallback；记录明暗两色的 `getComputedStyle()`。旧的预置标记用例只保留作 CSS 单测，补足新 DOM；新增集成用例不得手写该标记。静态测试锁定主列边界及 owner，不放宽标题和 portal 断言。CSS 单测、插件集成、真实宿主点击三层分别记账，任何一层不能冒充另一层。
- [ ] 若真实 DOM 与状态链路在任一主题或任一主列入口仍有区域缺失、误命中、首帧闪变或原生操作回归，Step 3 判为未通过并停在功能验收；不得以“性能候选均 HOLD”或静态 CSS 断言代替整页功能通过，也不得进入 Step 5–7 的产品优化。只有功能验收通过后才可将 B 作为性能实验基线。
- [ ] 按下表逐区域记录宿主节点、实际命中规则及期望值。普通页/子页只比较共同的正文设计；子智能体专用控件按既有主题令牌验收，不能要求两页所有 DOM 和颜色完全相同。修复前先确认一项真实失样，不把本来通过的区域写成红灯。若出现独立的正文/页头失样，记录最小 DOM、缺失规则及影响文件，执行调整流程，不把已知漏判当成唯一原因。

| 区域 | 预期与采样内容 |
| --- | --- |
| 页面身份与清理 | `data-dsh-codex-style`、`data-dsh-codex-chrome`、`data-dsc-codex-body`、对应样式表及派生 frame 标记；导航/关闭功能/卸载后按各自所有者释放 |
| 子智能体标题与目录 portal | `src/header.css` 与 `src/style.css` 既有专用规则；颜色、字重、表面、边框、圆角，目录须在真实 body portal 中检查 |
| 正文、用户气泡、代码、思考、工具行 | `src/body.css` 对合法 main 结构的既有规则；字体、颜色、背景、宽度、圆角、折叠和隐藏语义，分别保留宿主设计差异 |
| 只读提示 | frame 身份 + main 归属 + 获选 owner 三者同时成立；令牌、字重、阴影与 Step 3 相符 |
| 可续接输入与操作 | 不强套只读卡片；维持原有输入、发送、停止、排队和权限能力，模型选择器不因本次修复重新开放 |

#### Reason

分别证明“状态没有产生标记”和“标记存在但误命中其他实例”两类缺陷，阻止预置 DOM 掩盖真实故障。

#### Risk

假宿主随意设置 `data-plugin` 或跳过组件挂载会造成假阳性。区分宿主未加载、插件未启用、选择器不匹配三类问题；宿主不可用时标明阻塞。

#### Verification

先在本 Step 首次修改之前运行并保存基线：

```bash
git status --short --branch
git rev-parse HEAD
node -v
npm test  # 必须在本 Step 首次修改前运行，并保存为 step1-baseline
```

新增本 Step 测试后、尚未修产品时，再运行红灯验证；不要将两段连跑而省略中间的测试编写：

```bash
node --test --test-name-pattern='subagent|conversation surfaces' scripts/test-client.mjs scripts/test-theme.mjs
```

预期：未修产品时新身份用例显示 `null` 与 `child` 不符；主列隔离用例能检出旧样式误命中，原 listed child 仍通过。仅浏览器缺失、语法错误或测试跳过不能算红灯。

### Step 2 — 修复唯一主会话的解析

#### Target

`src/chrome.js`：`currentMainSessionId()`；复核 `isSubagentMainSession()`、`makeShellChrome()`、`pickSessionWorkspace()`、`makeCollapsedNewChat()`。测试在 `scripts/test-client.mjs`。

#### Current Behavior

`ids.filter()` 既会遗漏目录子会话，也可能在双持有过渡期把父会话当作唯一主会话。

#### Change

- [x] 使用同一快照 `byId` 的自有键，一次遍历，第二个符合条件的键立即返回 `null`。只替换该函数，不变更上游数据和下游函数签名。

```js
function currentMainSessionId(sessions) {
  const byId = sessions?.byId;
  if (!byId) return null;
  let active = null;
  for (const id in byId) {
    if (!Object.hasOwn(byId, id) || !((byId[id]?.retainedBy?.mainView ?? 0) > 0)) continue;
    if (active !== null) return null;
    active = id;
  }
  return active;
}
```

- [x] 继续用 `subagentAddress(id) !== undefined` 确认身份。保留 `useDerivedSource(..., Object.is)`、原 effect 与 cleanup。不得从 `origin` 单独猜测，不再订阅其他服务，不引入第二套选中状态。
- [x] 复核工作区唯一成员、唯一 cwd 匹配、归属不明时隐藏及提示重置；不自动回溯父会话。验证重复的时间/标题更新不会令布尔投影额外通知，子→子持续为 true 也不重复写标记。

#### Reason

主视图归属由持有计数决定，不由列表展示资格决定。复用已有投影能修复数据源错误而不接管宿主导航。

#### Risk

`byId` 可能比 `ids` 大；每次快照仍需 O(n) 判断，不能宣称恒定时间。共享消费者可能首次解析出子会话 cwd，必须验证不误选工作区。双持有时返回 `null` 是身份规则，不是视觉等价的证明；另采样交接的首个可见帧，若出现可见闪色，停止并记录调整，不能缓存旧身份来掩盖歧义。

#### Verification

```bash
node --check src/chrome.js
npm run build
node --test --test-name-pattern='subagent main view|subagent page projection|workspace.*header|collapsed.*workspace' scripts/test-client.mjs
```

预期：Step 1 身份测试转绿；无额外订阅、卸载后订阅为零。未修复的样式隔离断言归 Step 3，不混记为已通过。

### Step 3 — 限定只读输入区并验收完整主页面

#### Target

`src/style.css:1822–1835` 中只读提示及 `> strong` 两条规则；`scripts/test-theme.mjs`、`scripts/test-client.mjs` 中 Step 1 的测试。

#### Current Behavior

`[data-dsc-frame][data-dsc-subagent-page]` 的后代范围覆盖整个 frame，可能命中右侧会话或无关业务提示。标题和目录并不依赖它，不能一起收紧到 frame 内。

#### Change

- [ ] 先从真实 rc.3 渲染输出核对 `data-conversation-variant`、滚动层、直接 seat 与获选 outlet 的 `data-plugin`。以下是依据宿主源码提出、尚待运行时验证的候选选择路径，两条规则共用该边界，后一条再接 `> strong`。若实际 owner/层级不同或会丢失已支持的合法主列，停止并记录调整，不猜测替代标识；rc.3 通过不自动代表其他受支持宿主版本通过。

```css
body[data-dsh-codex-style][data-dsh-codex-chrome] [data-dsc-frame][data-dsc-subagent-page]
  [data-conversation-content][data-conversation-variant="main"]
  [data-conversation-scroll]:not([data-conversation-content] [data-conversation-content] *)
  > [data-composer-seat][data-conversation-region="composer"]
  > [data-slot="conversation.composer"][data-plugin="@deepseek-ai/dsh-client-ui-subagent"]
  > [role="status"]
```

- [x] 仅替换匹配范围，原有 `--cx-dock-surface`、`--cx-text-2`、`--cx-border-l1`、`--cx-radius-2xl`、`--cx-text`、字重、阴影保持不变。禁止全局 `role=status`、文案匹配、哈希类、宽域 `:has()` 或 `!important` 兜底。
- [ ] 正常 `one-shot/unknown` 的原生提示命中；普通/可续接、非该 owner、隐藏 fallback、同级和嵌套 embedded 不命中。测试以 `scroll.closest('[data-conversation-content]') === mainContent` 为最近归属判据，覆盖带 hero wrapper 的 main，验证复杂 `:not()` 的实际匹配结果而非只锁定字符串。目录仍由 body portal 规则处理；标题、页头测量、正文、操作、宿主 `aria`、键盘和滚动不改。
- [x] 页面级对比若证明还有未覆盖区域，禁止先改 `src/body.css`、`src/header.css` 等关联检查文件，按 Plan Adjustment 提交真实证据及最小新增范围。

#### Reason

页面标记回答“当前主会话是谁”，局部结构与获选 owner 回答“这一处提示属于谁”。两者缺一都会产生误命中。

#### Risk

仅用 `main` 作祖先仍会命中深层嵌套会话；直接限定整个 `ConversationContent` 的子节点又会漏掉原生 hero HOC 包装。保留包装容忍，只在宿主实际直接关系处用 `>`。

#### Verification

```bash
npm run build
node --test --test-name-pattern='subagent|conversation surfaces|native Session Panel' scripts/test-client.mjs scripts/test-theme.mjs
node --test scripts/test-header-tabs.mjs scripts/test-css-invalidation.mjs
```

预期：Step 1 功能回归全部转绿；主会话指示正确、真实 owner 与两级排除条件已验证，两种主题均能从子页回到普通页且样式还原。记录任何未实测的宿主入口。

### Step 4 — 建立同版本对照与性能准入门槛

#### Target

使用 `scripts/bench-session-switch.mjs`、`scripts/fixtures/local-rendering.mjs`、`scripts/test-session-switch-style.mjs` 和已有 `.investigation/research-2026-12-18/` 诊断夹具。此步不改产品或仓库基准脚本；临时采样驱动只调用已核准的 `lab()` 接口，不做 bundle 文本替换。结论写入本文，原始样本放系统临时目录。

#### Current Behavior

正式夹具虽读取 `DSC_HOST_VERSION`，但 `assertRenderingHostVersion()` 明确只接受 `0.3.0-rc.2`；安装版是 `0.3.0-rc.3`，不能只设环境变量就运行正式门禁。现有诊断副本接受显式 rc.2/rc.3，另支持 `heavy` 和 `withPlugin`。二者不能互换。正式 `bench-session-switch.mjs` 固定 baseline→candidate、先往返预热、在 trace 开启时计时，并以 rAF 中发现目标 DOM 作为“firstVisibleFrame”；因此它是热切换诊断冒烟，不直接满足随机计时、冷切换或真实已呈现帧的验收。未传 `--out` 时只输出报告，不写结果文件。历史 `bench-variants.mjs` 的源码替换只能作归因参考，不能生成待保留候选。

#### Change

- [ ] 将 `DSC_BASE` 固定为本计划基线提交，保存该提交的 `lib/client.js` 为 **A（提交产物基线）**；Step 3 完成后的真实 `npm run build` 产物为 **B（修复后工作树构建）**。A 必须来自 `git show "$DSC_BASE:lib/client.js"`，B 必须来自同一工作树的构建输出；分别记录原始字节与实际传入 `open()` 文本的 SHA-256、字节数、绝对路径及来源，沿用夹具的 CRLF→LF 规则并明确归一化前后摘要。A 记录提取时间，未知原始构建时间写 `null`；B/候选另存构建时间、命令输出及源码差异摘要。哈希只能证明文件身份，不能单独证明提交产物与源码一致；若确认提交 `lib` 陈旧，记录 stale-产物，仍保留 A 作历史提交对照，不能拿 B 替代 A 消除差异。若必须重建提交源码才能解释 A↔B，先走 Plan Adjustment，在获准的隔离目录使用相同构建流程，不 checkout 或覆盖当前工作树。A、B、候选及精确差异均保存在系统临时目录，不仅依赖长驻进程内存；无授权不提交、不覆盖用户改动。
- [ ] 候选必须来自 `npm run build`，禁止将函数片段拼入 B 充当产品性能证据。Step 5 保存 B+折叠；Step 6 为取得独立 B+标题，仅反向应用本轮自己保存的折叠差异并重建，测完后重放已接受折叠差异再构建组合版，每次都检查 diff 与定向测试；补丁冲突则暂停，不 `reset/restore` 整个文件。折叠 HOLD 时直接从 B 评估标题。Step 7 以当时已接受的真实构建为基线，只比较相同高亮引擎下的旧定位/候选定位；关闭高亮仅作归因，不作算法收益对照。
- [ ] 对照依次为原生（只作宿主归因）、A↔B（功能修复不退化）、B↔B+折叠、B↔B+标题、B↔已接受组合；高亮另行比较。样式等价测试若比较候选与修复后 B，必须把 `DSC_STYLE_BASELINE_BUNDLE` 指向保存的 B，而不是默认把候选与旧提交 A 混比；A↔B 仅用于证明功能修复没有非预期样式/动画退化。任何组合未接受的单项不得混入。先记录版本、数据、动作和原始样本输出路径，再开始正式采样；现有基准的 8 次往返只作冒烟，不能冒充 20 对独立实验。
- [ ] 40/120/160 轮、每轮两个工具、长短用户消息混合；冷切换新页面首次访问，热切换已访问会话往返。普通↔子会话、侧栏展开/拖宽、长标题、持续流式与滚动另按真实页面交互验证。没有子会话数据的基准不得当作子页面验证。
- [ ] 物理环境、浏览器、视口、缩放、刷新率、主题及减弱动效固定。每个需要保留结论的候选/版本/动作/负载/冷热同质层，均以相同数据、动作和独立 page/context 执行两臂，按预先保存的种子取得至少 20 对完整有效 AB/BA；不能合并 40/120/160 轮或冷/热层凑数。另做 `max(5, ceil(AB对数 / 3))` 对 A/A，使 A/A 占总配对数至少 25%（20 对 A/B 至少配 7 对 A/A）；增样时同比增加，A/A 覆盖不同臂位置，另保留固定顺序诊断以估计位置效应。热组固定预热后计时；冷会话不预访目标。`lab()` 启动一个 browser，`open()` 创建独立 page/context，但返回前已启动页面、seed 并等待稳定；因此它可测新上下文的目标首切，不提供应用冷启动起点。新进程首切需每臂单独 `lab()/close()`，仍不能改称应用冷启动延迟；真正冷启动计时需额外接口时先走 Plan Adjustment。单页连续切换不是独立样本。
- [ ] 正式计时使用未插桩 bundle、`count:false`、不开 CDP tracing；另起相同实验采集 trace/计数。临时驱动的轻量事件/rAF 采集在 A/B/A/A 中完全相同，记录其开销，不把它当产品插桩收益。`page.clock.setFixedTime()` 只固定日历；动作时钟统一为预存的 `lrTiming.now()` 与 `lrTiming.stamp(event)`。真实鼠标/键盘事件保存原生时间戳及监听器进入时间；`lr.switchSession()` 在调用点记录 `action.kind: "synthetic"`，事件字段为 `null` 并写原因，不能伪造 click。所有 mark 记录时间来源与当前 page 的 `timeOrigin`，跨时钟无法映射时标无效，禁止 `Date.now()` 或负延迟截成零。`MutationObserver` 发现目标只算 DOM 观察，不算 React commit；拿不到 state update/commit 就写 `null` 与原因。rAF 必须保存帧索引，但只证明该回调中目标 DOM 可见；实际呈现另需可核验帧证据。`settled` 按相关布局/折叠状态连续两帧稳定判定，不用固定等待，不要求无限标题动画停止。浏览器支持时另记 LoAF `blockingDuration`、`forcedStyleAndLayoutDuration`，以及布局/样式计数、耗时、重复写入和资源趋势。
- [ ] 每项预先登记一个用户相关主指标及方向：折叠为热切换动作起点→目标内容首显延迟；只有 DOM/rAF 代理时主指标名称明确降级。标题和高亮为固定观察窗内 >50ms 帧的超额时长总和，完整帧贡献为 `max(0, frameDuration - 50ms)`，不再混入固定 16.67ms 预算。观察窗为 `[start, start + windowMs]`；采样前逐场景保存具体正数 `windowMs`、固定动作序列和回放时长，两臂不得各取自己的 settled 作为终点。标题窗覆盖完整恢复/拖宽序列及绘制尾段，不把 250ms 动画延迟当总窗；高亮窗覆盖固定长输出回放及最后一次更新后的 240ms 淡出，不只测 240ms。先启动帧采集取得起点前样本，结束后取得闭合样本；跨窗帧按 `max(0, duration - 50ms) × overlapMs / duration` 计入，内部帧按全量计入。真实长帧保留为长间隔，不误判为缺帧；隐藏/后台、时序缺失、超时未闭合记录 invalid/删失原因，不记零。rAF 间隔仅是帧节奏代理，真实呈现证据缺失时限定结论；刷新率不改变 50ms 阈值。
- [ ] 保留原始 trial/arm/action/frame 数据。每层预先固定每臂动作数；多动作先取该 pair/arm 的中位数作为一个主指标值，配对差值统一为 `baseline - candidate`（正数为改善）。bootstrap 只重采样完整独立 pair，以差值中位数、MAD、bootstrap 95% 区间与同口径 A/A、臂位置效应判断，不事后挑最优指标。一臂无效则整对不入有效区间，保存两臂原因、无效/删失比例与全部 raw；若无效集中于候选、影响解释或有效对不足，增样/排障或 HOLD，不能删掉慢样本包装成功。非目标 P95/P99 在每个 arm 的 pair 汇总值分布上计算，报告 `nPairs/nActions` 和固定分位算法；跨帧尾部分位数可作诊断但另报 `nFrames`，帧不能当独立 trial。低样本尾部只作参考，不确定则增样或 HOLD。

#### Reason

减少操作次数不必然加快呈现。先区分宿主成本与插件增量，再分离各候选收益，避免把一个候选的改善归因给另一个。

#### Risk

冷/热样本、不同版本、前后台节流和插桩开销混用会掩盖回归。没有可比基线则该候选 HOLD，不放宽宿主版本断言，不将历史原型或脚本自测包装成当前性能结果。

#### Verification

```bash
export DSC_BASE=11b1ca8ebb649c9385a3ce707e86dce4af7b7fc2
git cat-file -e "$DSC_BASE:lib/client.js"
node -e "for(const k of ['DSH_ASAR','DSC_PLAYWRIGHT_PATH','DSH_BROWSER_EXECUTABLE']) console.log(k,Boolean(process.env[k]))"
# 正式门禁只用于 rc.2；继承环境里的 rc.3 会令版本断言失败。
# 本块仅在 DSH_ASAR 确认指向 rc.2、其余路径可用时执行：
export DSC_HOST_VERSION=0.3.0-rc.2
node --test scripts/test-session-switch-style.mjs
# 下两条是带 trace、固定顺序的热切换诊断冒烟，不是保留门禁：
node scripts/bench-session-switch.mjs --switches 8 --long
node scripts/bench-session-switch.mjs --switches 8 --short
```

rc.3 使用独立命令环境，只在已有诊断夹具可用时运行以下接口预检；这不是性能验收，也不会自动证明真实子会话或流式场景已覆盖：

```bash
DSC_HOST_VERSION=0.3.0-rc.3 node --input-type=module <<'NODE'
import assert from 'node:assert/strict';
import { lab } from './.investigation/research-2026-12-18/scripts/fixtures/local-rendering.mjs';
const l = await lab();
try {
  assert.equal(l.hostVersion, '0.3.0-rc.3');
  const p = await l.open(l.candidate, {
    long: true, sessionSwitch: true, count: false, withPlugin: true,
    heavy: { aTurns: 120, bTurns: 120, toolsPerTurn: 2, responseRepeat: 8 }
  });
  try {
    const result = await p.page.evaluate(async () => {
      lr.switchSession('session-1');
      await lr.frames(4);
      return document.querySelector('[data-conversation-session]')?.getAttribute('data-conversation-session');
    });
    assert.equal(result, 'session-1');
    console.log({ host: l.hostVersion, browser: l.version, target: result });
  } finally { await p.close(); }
} finally { await l.close(); }
NODE
```

正式随机采样的临时驱动沿用版本匹配的 `lab/open/close`，从绝对路径读入完整 bundle；按已保存种子逐对随机决定打开顺序，将两处 turns 同时设为 40/120/160 中当前层的值。驱动为每个 action 输出一条 JSON 记录，实施前校验以下字段合同；这不是带省略号的伪 JSON schema：

| 字段 | 类型与必填内容 |
| --- | --- |
| `schema`、`runId`、`trialId` | `schema` 固定为整数 1；其余为驱动分配的唯一字符串 |
| `git`、`bundle`、`fixture` | 对象：`git.base/head/sourceDiffSha256`；`bundle.label/path/sha256/executedSha256/bytes/executedBytes/buildTime`；`fixture.path/sha256/kind`。路径为绝对路径，摘要为 SHA-256；`buildTime` 未知时为 `null` 并说明来源，fixture 区分正式/诊断 |
| `hostVersion`、`browser` | 宿主实际版本字符串；`browser.name/version/executable` 为实际启动信息，不只记环境变量期望值 |
| `environment` | 对象：`processMode/browserId/contextId/pageId/timeOrigin/viewport/deviceScaleFactor/refreshHz/theme/reducedMotion`；ID 由驱动按实际对象分配，`processMode` 区分共享进程独立上下文/独立进程/同页诊断，未知刷新率为 `null` 而非猜 60Hz |
| `seed`、`scenario`、`turns`、`warmup` | 整数随机种子、动作场景字符串、当前负载整数；`warmup.count/completed` 为预热动作数与布尔完成标记 |
| `pair`、`arm`、`instrumented` | `pair.id/order/armPosition` 标识配对及 AB/BA/A/A 位置；`arm` 标识本臂；`instrumented` 为布尔产品插桩标记，正式为 false，trace/count 诊断单列 |
| `action` | 对象：`name/kind/target/replayId/index`，kind 为 pointer/keyboard/synthetic；target 为真实会话或节点，replayId 对应预存动作序列 |
| `timing` | `start/dispatch/stateUpdate/commit/domVisible/domRaf/presentedFrame/settled` 各为 `{ms,source,frameIndex,missingReason}`；毫秒值相对本 page 的 `timeOrigin`。不可观测值写 `null` 并给原因，synthetic 无 click 不补造，DOM 观察不冒充 commit/呈现 |
| `frameWindow` | 对象：`start/end/windowMs/source/frames/missing/background/over50/over100/excessOver50Ms`；frames 为有序 `{index,start,end,durationMs,overlapMs,excessOver50Ms}` 数组。source 区分 rAF 代理/真实帧；missing/background 保留原因，三个聚合值按上述固定窗公式计算 |
| `metrics` | 对象：`primaryName/primaryValue/unit/valid/invalidReason/attribution`；primaryValue 不可计算为 `null`，valid 为布尔。attribution 保存可用的 taskMs/scriptMs/styleMs/layoutMs/styleCount/layoutCount/LoAF 与资源计数，缺失能力写 `null` 和原因，不补零 |
| `state`、`artifacts` | `state.coldHot/expectedSession/actualSession/streaming/visible` 记录层级及真实页面状态；`artifacts.bundle/raw/trace/buildLog` 为绝对路径，未采集 trace 或未知构建日志为 `null` 并说明原因 |

每次 `finally` 关闭页面和 lab。目标切换使用 `lr.switchSession()` 时写 synthetic，真实点击另存输入事件 mark，二者不合并成同一主指标层。原生归因用 `withPlugin:false`，仅诊断副本支持；正式 rc.2 接口不得接收诊断专属选项。`bench-variants.mjs` 的 `measureArm()` 未导出，不当 CLI 调用、不复制其源码替换。夹具/依赖缺失、版本断言或接口预检失败、场景无法重放时记录环境阻塞/HOLD；不改夹具绕过版本，不把正式 rc.2 测试导入诊断副本冒充正式通过。

**保留标准：** 已登记的主指标配对差值改善可重复、95% 区间支持改善且与 A/A 及臂位置噪声分离，至少一个对应归因阶段同向。主指标全零、不可计算或关键证据缺失为无证据/HOLD，不能以读写计数减少替代用户收益。非目标流程按同层 pair 汇总值的 P95 与 A/A 比较：任何与噪声分离的稳定劣化均不接受，5% 不是小回归豁免；即使方向不稳，仍无法排除 >5% 尾部退化时也须增样/HOLD，基线为零时报告绝对差而不作除零百分比。与 B 相比不得引入首帧错位、动画延迟/重启、滚动跳动、稳定新增长任务或资源泄漏。行为/视觉/动画/焦点/lifecycle 差异判 REJECT，立即撤回候选；无收益、统计不确定或环境问题判 HOLD。撤回仅限本步自己的差异，并重建复核上一通过状态。无真实呈现证据时限定结论，不宣称首个实际可见帧或真实 FPS 已改善。

### Step 5 — 在保持逐行语义的前提下优化消息折叠

#### Target

`src/body.js`：`mountBodyMessageFold()` 内的 `decide`、`apply`、`settleRow`、`scanAll`、`run`、RO 与 `offBus`。`scripts/test-body-message-fold.mjs`：`firstSweep()`、`experimentalSweep()`、滚动条消失及替换用例。

#### Current Behavior

全扫和局部触碰都会交错读写。第一行折叠可能改变滚动条和下一行宽度，现有反例必须先看到第一行已写入，第二行才从 361px 变为 359px。初次 `scanAll()` 同步执行，不能延到下一帧修正。

#### Change

- [ ] 先新增读写顺序与等价断言。保留原 `firstSweep` 依赖反例、真实滚动条正反两组及故意错误的 `experimentalSweep()` 负对照。它当前依赖 `for (const row of liveRows) settleRow(row);` 文本；若调整测试插入点，必须仍能独立证明错误算法会产生第二个按钮，不能删掉负对照。

```js
// 使用现有 fixture(t) 返回的 page，首轮即检查，不等第二次 RO 校正。
assert.deepEqual(await firstSweep(page, true), {
  seen: [true], first: 'collapsed', last: null, buttons: 1
});
```

- [ ] 复用 `rowWidths`、`rowBubbles`、`watchedBubbles`、`choices`、`decided`、`touched`。对非用户行的属性变化仅在能排除原登记行、原气泡失去属性以及结构替换时跳过全扫；新增、移除、改类、恢复可见与失去归属均保持清理。不要扩大总线订阅。
- [ ] 默认保留逐行 `settleRow`。合批前先给出宿主现有 DOM/CSS 不变量及可在代码中检查的准入条件：同一 main、同一滚动层、无嵌套会话、宽度不受兄弟高度或滚动条变化影响，并用真实滚动条出现/消失的浏览器用例证实。固定占位本身不是充分条件，瞬时等宽、`overflow:auto` 或事后 RO 也不是。不得为合批修改宿主/CSS、新增持久安全缓存或几何探测写入。无法给出充分且低成本的运行时门槛时，不实现合批，只独立评估局部去重；未知、耦合、节点替换一律沿用原顺序。
- [ ] 对安全批次先按原顺序收集仍连接的行与气泡，读 `scrollHeight` 和真实 cap/fade，保存 `[row,bubble,tall]`；再复核 `!disposed`、`isConnected`、`rowBubbles.get(row) === bubble`、`bubble.closest(DSC_BODY_MESSAGE_ROW) === row` 才 `apply`。不能确认共享 CSS 值就逐气泡读取，不将局部变量统一成 body 常量。点击展开/收起保持同步，`scrollHeight >= cap + fade`、默认 320+40、文案和用户选择均不变。
- [ ] 只消除已证实的同值写和自激通知，不因写过 `max-height` 就忽略下一次真实尺寸变化。若没有可验证的安全批次，只评估局部去重，不能强行合批；收益不足按 Step 4 HOLD。

#### Reason

减少大段历史同时挂载时由测量强迫浏览器兑现的重复布局，同时不破坏后续行依赖前一行的真实几何关系。

#### Risk

先读后写可能错误折叠临界内容、改变滚动位置、漏掉图片延迟加载。按容器隔离，不跨页面合批；不通过延时或放宽测试隐藏错误。

#### Verification

```bash
node --test scripts/test-body-message-fold.mjs
node --check src/body.js
npm run build
node --test scripts/test-body-work-steps.mjs scripts/test-css-invalidation.mjs
```

先在旧实现确认新增优化断言能检出问题，改后全部绿。比较 359/360/361px、局部 cap/fade、滚动条出现/消失、缩放、图片迟到、展开后替换、卸载、`hidden="until-found"`、首帧及终态。执行 Step 4 的 B 与 B+折叠对照，记录接受或 HOLD。

### Step 6 — 标题测量分阶段并阻止同值写

#### Target

`src/client.js:1162–1253`：`createTitleMeasurementBus()`、`ThreadTitle()`。`scripts/test-client.mjs:8348–8412,8565–8605`：标题总线、替换清理及隐藏态生命周期。

#### Current Behavior

`add()`、`setActive(true)` 和 RO 逐项执行 `measure()`；即使尺寸不变仍写 `dataset.overflow`、`--dsc-title-shift`、`--dsc-title-duration`。旧总线单测依赖 `add()` 同步回调，必须明确验证新的绘制前时序。

#### Change

- [ ] 分成两个可独立撤回的候选，不把时序变化捆绑进必要去重。6A 保留 `add()` 的同步初测，将 RO 与恢复侧栏的同批标题改为先读后写并加同值保护；6B 才试验把初次登记合并到微任务。先用 FakeResizeObserver 验证 6A 的 RO/恢复序列为 `read:a,read:b,write:a,write:b`、初测仍同步；试验 6B 时另验证初次同任务登记的该序列。两种候选都必须验证 viewport/text 通知去重、重复同值不写、注销/替换/隐藏后无迟到写入。
- [ ] 仅在原总线内部把登记改为 `add({read, write}, viewport, text)`，同步更新唯一产品调用者和测试。每次登记捕获自己的 `view/label` 节点，`read()` 无写入，保留 `const overflow = Math.max(0, label.scrollWidth - view.clientWidth);` 后返回数值；`write(overflow)` 按下列值比较后才写入，不能重新从可能已替换的 ref 取节点。保留 `byTarget`、`entries`、RO；`titleRead` 的完整文本锚点必须仍恰好出现一次，只能位于实际读取路径，不允许空锚点伪造计数。

```js
const flag = String(overflow > 1);
const shift = -overflow + 'px';
const duration = overflow / 30 + 's';
if (view.dataset.overflow !== flag) view.dataset.overflow = flag;
if (view.style.getPropertyValue('--dsc-title-shift') !== shift) {
  view.style.setProperty('--dsc-title-shift', shift);
}
if (view.style.getPropertyValue('--dsc-title-duration') !== duration) {
  view.style.setProperty('--dsc-title-duration', duration);
}
```

- [ ] 6A 中 RO 只同步处理变化目标的去重集合；恢复侧栏才同步处理全部在册标题，每批先读完后写。6B 中初始挂载只合并本次登记项到一次 `queueMicrotask`；已同步处理的项不再被待执行微任务重复处理。隐藏、替换、清空总线时取消待处理资格，读写前都验证 `active && entries.get(entry.viewport) === entry`。不新增 rAF 或全表初始 flush。
- [ ] 6B 必须在真实 React 提交下证明微任务在首个相关绘制前完成；另覆盖原生或第三方 `useLayoutEffect` 同步读取标题样式的情形，明确检查旧值是否被暴露。覆盖首次已 hover/焦点、字体加载后、重命名及 Strict Mode 挂卸。不能用“微任务通常在 paint 前”或首个 rAF 的最终值代替这些证明。若无法证明、改变首帧/观察语义或无独立收益，撤回 6B，保留同步初测再单独裁决 6A。
- [ ] 不改 `src/style.css` 中标题滚动 `linear 250ms infinite alternate`、约 30px/s、溢出阈值和键盘焦点规则。检查重复同值写入消失后动画未重启、相位和首次触发时点仍相同；6A 本身无实测收益也 HOLD，不把折叠或组合收益归给标题。

#### Reason

共享 RO 只减少观察器实例，不能自动避免 `read → write → read`。将同一提交的标题集中测量，减少样式重复失效。

#### Risk

重命名、隐藏恢复、Strict Mode 清理或快速替换可能使旧写入覆盖新标题；全表 flush 也可能放大单行更新。隐藏态必须零测量，任何活动帧不得出现错误遮罩或动画重启。

#### Verification

```bash
node --check src/client.js
npm run build
node --test --test-name-pattern='title measurement|title.*overflow|hidden initial sidebar|unmounting an active tree|session title|subagent' scripts/test-client.mjs
node --test scripts/test-sidebar-recents.mjs scripts/test-sidebar-pins.mjs
```

验证初始、缩窄、拖宽、重命名、快速挂卸、焦点和 hover；逐项比对 overflow、shift、duration、首帧和稳定帧。分离 B+标题与 B+折叠+标题，并分别记录 6A、6B 的实际选择，检查侧栏场景与会话切换均无退化。

### Step 7 — 仅在实测命中时优化纯高亮范围定位

#### Target

`src/body.js`：`dscBodyHighlightState()` 产出的 `snapshot.entries`、`dscBodySnapshotRange()`、`dscBodyRangeElements()`、`mountBodyHighlightReveal()` 的绘制循环。`scripts/test-body-smoothing.mjs`：纯高亮与切换回归。

#### Current Behavior

每个活跃 run 先从头扫描构造 `StaticRange`，再从头扫描收集父元素。每个 entry 有有序 `start`，但文本节点的实时数据可能在快照生成后改变。

#### Change

- [ ] 先采集长回答末段的脚本耗时、慢帧及实际函数栈。若没有可重复的定位热点，记录 HOLD，此步不改产品或测试。命中时先在 `scripts/test-body-smoothing.mjs` 浏览器上下文中冻结旧实现为线性 oracle；逐区间比较 `StaticRange` 的节点身份/偏移、返回 `null` 与父元素集合，不能只比较最终文本。覆盖 10/100/1000 节点末尾 12 个区间、跨节点、空快照、精确节点边界、中文及 emoji、零长区间、节点缩短/增长/替换和 Markdown 重写。oracle 不调用候选函数，核心保留如下：

```js
function linearRangeReference(snapshot, start, end) {
  let first = null, last = null;
  const elements = new Set();
  for (const entry of snapshot.entries) {
    const entryStart = entry.start;
    const entryEnd = entryStart + entry.node.data.length;
    if (entryEnd <= start) continue;
    if (entryStart >= end) break;
    if (!first) first = { node: entry.node, offset: Math.max(0, start - entryStart) };
    last = { node: entry.node, offset: Math.min(entry.node.data.length, end - entryStart) };
    if (entry.node.parentElement) elements.add(entry.node.parentElement);
  }
  let range = null;
  if (first && last) {
    try {
      range = new StaticRange({
        startContainer: first.node, startOffset: first.offset,
        endContainer: last.node, endOffset: last.offset
      });
    } catch {}
  }
  return { range, elements };
}
```

- [ ] 先核对 `scanText()`、MutationBus 与绘制之间的快照更新顺序。`start` 有序不代表实时 `entry.node.data.length` 仍与快照一致；较早节点增长后可能跨过后续 entry，不能据此二分跳过旧循环会访问的节点。仅在现有同步生命周期可证明偏移一致时尝试二分，不为此增加观察器、持久安全缓存或每个 run 的全量一致性扫描。无法证明时可独立评估合并两次线性扫描，否则 HOLD。
- [ ] 在原范围函数内接收 `colorElements`；稳定快照才用偏移二分定位首个可能相交项，从该位置扫描到 `entry.start >= end`。以下仅为通过上述不变量门槛后的候选核心，不是可直接无条件替换的实现，不增加持久索引：

```js
let lo = 0, hi = entries.length;
while (lo < hi) {
  const mid = (lo + hi) >>> 1;
  if (entries[mid].start <= start) lo = mid + 1;
  else hi = mid;
}
const firstIndex = Math.max(0, lo - 1);
```

- [ ] 同一相交循环完成首尾节点、UTF-16 偏移和父元素去重，仍使用实时 `entry.node.data.length` 的原有过滤条件，不擅自改为保存的 `data.length`。父元素必须在尝试构造范围前收集；即使 `StaticRange` 构造失败而返回 `null`，原先第二次扫描仍会产生的颜色集合也要保留，不用 `if (range)` 包住收集。调用点只执行一次 `dscBodySnapshotRange(state.snapshot, run.start, end, colorElements)`，确认无其他消费者后才去掉第二次扫描。任何边界或失效快照与线性 oracle 不同就撤回该候选，不借机修复旧语义。
- [ ] 不改公共前缀、240ms/8 阶段、块淡入、慢帧退让、历史基线、引擎互斥和外部 Highlight 的所有权。不修改原裁剪引擎或调度器。

#### Reason

对稳定快照将每个范围的查找从全前缀扫描收敛到 `O(log N + K)`（K 为相交项数），不把快照重建等其他成本误计为改进。

#### Risk

边界偏差可能导致文字闪烁、整段重播、颜色残留或节点替换时抛错。若省下索引访问却无实际帧收益，不保留额外逻辑。

#### Verification

```bash
node --test --test-name-pattern='highlight|reveal mode|shared frame scheduler' scripts/test-body-smoothing.mjs
node --test scripts/test-body-smoothing.mjs scripts/test-body-markdown.mjs scripts/test-body-reasoning.mjs
node --check src/body.js
npm run build
```

逐区间比对节点、偏移、颜色元素集合与阶段；用同一输入回放纯高亮、原裁剪、减弱动效、隐藏恢复与切换。按 Step 4 独立比较长流式，记录是否保留。

### Step 8 — 构建、综合回归及最终审阅

#### Target

`lib/client.js`（由 `scripts/build.mjs` 生成），第 4 节实际变更文件及第 5 节检查项。只运行既有构建、测试与只读核对，不修改构建逻辑。

#### Current Behavior

`scripts/test-client.mjs` 通过 VM 加载 `lib/client.js`，正文测试直接读取 `src/body.js`。只跑一类可能遗漏构建差异；`npm test` 不自动重建客户端。

#### Change

- [ ] 仅保留 Step 2–3 的必要修复和 Step 5–7 通过门槛的候选。按实际变更运行语法检查、构建、定向及完整回归；对比 Step 1 的同环境基线和 Step 4 的性能对照。
- [ ] 检查 diff 与文件跟踪一致，核对宿主版本、浏览器与每项跳过/失败原因。没有可用的真实窗口时将对应项目列为未验证，不能用静态测试代替。
- [ ] 更新本文所有已完成步骤、HOLD 与未覆盖项。最终答复使用 `# Implementation Result`，下设 `Changed Files`（File/Change 表）、`Completed Steps`、`Verification Result`、`Remaining Risks`、`Final Summary`，明确与原 Mini Plan 的差异及审批记录。

#### Reason

确保用户实际加载的构建产物与验证过的源码一致，并区分功能结果、性能结果和环境限制。

#### Risk

已有宿主版本、窗口签名和浏览器通道差异可能影响全量结果。不得把历史失败数当成本轮基线；若新增失败源于计划外代码，先走调整流程。

#### Verification

```bash
node --check src/chrome.js
node --check src/client.js
node --check src/body.js
npm run build
node --check lib/client.js
node --test scripts/test-client.mjs scripts/test-theme.mjs scripts/test-header-tabs.mjs scripts/test-css-invalidation.mjs
node --test scripts/test-body-message-fold.mjs scripts/test-body-smoothing.mjs scripts/test-body-work-steps.mjs scripts/test-body-reasoning.mjs scripts/test-body-markdown.mjs
node --test scripts/test-navigation.mjs scripts/test-sidebar-recents.mjs scripts/test-sidebar-pins.mjs
npm test
git diff --check
git diff --stat
git status --short
```

预期：语法和构建成功，无范围外变更或新增失败；目标用例不跳过。按 Step 4 复跑可用的版本匹配基准及界面验证，按第 5 节逐项记录真实结果。

## 4. Changed Files Tracking

这里仅登记**实际已改变的文件**，不是预测清单。Action 仅使用 `Add`、`Modify`、`Delete`。每次文件变化立即新增或更新对应行的步骤和原因；同一文件只列一行。若某候选撤回且最终无差异，从本表移除并在日志保留试验与撤回原因。未授权任何删除操作。

| File | Action | Reason |
| ---- | ------ | ------ |
| `docs/plans/2026-12-25-codex-subagent-session-style-and-rendering-performance-implementation-plan.md` | Add | Phase 1–2：记录方案并完成需求/可执行性自检修订；补齐区域验收、真实构建对照及条件优化退出门槛；等待审阅 |
| `scripts/test-client.mjs` | Modify | Step 1–3：新增真实 native subagent 页面矩阵、byId-only/歧义 consumer 测试，并同步精确 main/plugin smoke fixture 与断言 |
| `scripts/test-theme.mjs` | Modify | Step 3：将静态 CSS 断言同步到已验证的 main content、最外层 scroll 与真实 subagent owner 边界 |
| `src/chrome.js` | Modify | Step 2：只替换 currentMainSessionId 为 byId 自有键解析 |
| `src/style.css` | Modify | Step 3：仅收紧只读 status 与 strong 两条规则到 main/plugin 精确边界，保留样式值 |
| `lib/client.js` | Modify | Step 3/8：由 npm run build 生成与源码一致的构建产物 |

## 5. Verification Checklist

下列项目均为获批后执行；未勾选不表示失败。每项记录环境和结果，不能执行时写明限制。

### 主流程

- [ ] 从 Session Panel 点击子智能体、从面包屑打开多层子会话并返回；listed 与 `byId` 独有两种状态均覆盖。
- [ ] 明暗主题及跟随系统下，主页面标题、目录、正文、气泡、代码块、工具调用、思考和输入区分别有计算样式及可见结果；不是仅检查 frame 标记。
- [ ] `one-shot`、`unknown` 保留原生只读；`continuable` 的输入、发送、排队、停止按原权限工作，未恢复插件模型选择器。

### 关联流程

- [ ] 右侧 `embedded` 单独与主列同屏、嵌套、其他 owner 的状态提示、隐藏 fallback 均未误命中。原生 Session Panel、目录、焦点、键盘、视图、返回与全局面板切换正常。
- [ ] 工作区唯一匹配及歧义隐藏、侧栏最近/搜索/项目、通知、审批、Todo、图片与上下文统计无新增行为差异。
- [ ] 关闭再启用、卸载、文档隐藏恢复及重复切换后标记、监听、RO、定时任务、Highlight 与 DOM 数量不持续增长。

### 边界与动画

- [ ] 空快照、地址迟到、无/双 `mainView`、快速父子切换、子→子、运行中/完成/停止/出错均验证。重复流式更新不会反复重写标记。
- [ ] 首帧及稳定帧的 359/360/361px、依赖行反例、滚动条、局部变量、拖宽、迟到图片、展开选择、替换、整轮隐藏和滚动锚点一致。
- [ ] 明暗主题 × 正常/减少动效，核对首帧、25%、50%、75%、终态；持续时间、曲线、相位、首显和交互不退化。标题 hover/焦点、工具入场、思考流光、运行环、视图滑块及输入等待不新增跳帧。
- [ ] 高亮开/关、中文/英文/emoji、复杂 Markdown、长回答末段、切换时不重播、后台恢复、外部 Highlight 不受影响。按可用设备记录 60/120/144Hz，缺少设备的档位不能宣称通过。

### Test / Build / Lint / Typecheck

- [ ] Node ≥20；记录 `DSH_ASAR` 对应实际版本、`DSC_BASE`、`DSC_PLAYWRIGHT_PATH`、`DSH_BROWSER_EXECUTABLE` 和可用浏览器版本。`test-body-smoothing.mjs` 另读 `DSC_BROWSER_CHANNEL`，默认 `msedge`；缺少对应通道时标注阻塞，不将可执行路径误当成通道。
- [ ] Test：已记录红灯、绿灯、定向测试、`npm test` 的通过/失败/跳过数及与基线逐项差异。真实 DSH 点击验证仅在获准的隔离测试环境或由用户验收，不修改日常安装。
- [ ] Build：`npm run build`、`node --check lib/client.js` 成功，生成内容与源码一致，无非预期产物变动。
- [ ] Lint：`package.json` 无 lint 脚本；记录 N/A，运行 `git diff --check` 和变更 JS 的 `node --check`，不假称已运行 lint。
- [ ] Typecheck：仓库无独立 typecheck 脚本，记录 N/A，不新增 TypeScript 工具链。语法检查不等于类型检查。
- [ ] Performance：按 Step 4 分开记录 rc.2 与 rc.3、原生与插件、冷与热、单项与组合；报告目标和非目标场景实测、噪声、结论及 HOLD 原因。
- [ ] `git status --short`、`git diff --stat`、新文件与 Changed Files Tracking 一致；无额外改动、提交、安装或发布。

## Plan Adjustment

实施阶段发现以下执行偏差与待确认事项；审批状态逐条记录，不将待确认事项视为已批准，也不将未完成的步骤标为 Completed。

1. **原计划**：原 Step、目标、允许文件与验收条件。
2. **新发现**：可复现状态、DOM、调用链、失败测试或性能证据。
3. **为什么需要调整**：原范围为什么无法安全解决、继续原方案的影响。
4. **新增修改范围**：最小文件/函数清单、风险及补充验证；获批后记录确认和恢复步骤。

### 2026-12-25 — Step 1–2 执行顺序与工作区隔离纠偏（Approved）

1. **原计划**：按 Step 1–8 顺序执行；先完成 Step 1 的身份及页面级失败用例，再实施 Step 2。工作区检查已发现普通 checkout、分支 `main`，应先征求隔离工作区或原地实施的明确同意。
2. **新发现**：实施时未取得上述分支选择确认，且在 Step 1 页面级用例、目录快照重算与子→子投影覆盖尚未完成前，已修改 Step 2 的 `currentMainSessionId()` 并构建。当前实际差异为 `scripts/test-client.mjs`（新增身份边界用例）、`src/chrome.js`（byId 自有键解析）、`lib/client.js`（真实构建输出），以及原有未跟踪计划文件；无其他文件差异。修改前基线日志 `/tmp/dsc-step1-baseline.Xm6w4u/npm-test.log` 记录 Node v24.19.0、npm 11.17.0，749 tests / 486 pass / 1 fail / 262 skipped；既有失败为 `composer width axis and active row styles ship in the generated bundle`。身份红灯日志 `/tmp/dsc-step1-red-expanded.BoWMID/red.log` 为 `null !== 'child'`；`/tmp/dsc-step2-verify.3WFa8c/step2.log` 记录语法检查、构建和两个身份/投影用例通过。所选 workspace pattern 未运行额外用例，不能据此宣称共享消费者或完整 Step 2 已验收。
3. **为什么需要调整**：此前“Step 2 已完成”的表述过早，现更正为“最小身份修复已有定向证据，Step 1 与 Step 2 均未完整验收”。继续原地编码会延续未确认的 `main` 修改与步骤跳跃；基线的既有失败也需要用户确认是否允许带已知失败继续。当前不撤销、不提交、不转移或清理任何差异，不进入 Step 3–8。
4. **新增修改范围**：不申请扩大产品文件范围。建议获准后保留现有差异，在隔离 worktree 中承接，先补齐 Step 1 页面级红灯和缺失边界（使用保存的未修复产物核对红灯），再完整复核 Step 2，随后恢复原顺序；若用户明确选择原地实施，则记录其对 `main` 的授权。基线失败仅记录和对照，不顺手修复；需要额外文件或方案变化时仍另行暂停申请。待确认：工作区选择，以及是否接受带已知基线失败继续。获准后同步 Changed Files Tracking 和 Execution Log 的真实状态，不补写不存在的验收结果。

**上述历史待确认项的审批结果**：用户已批准创建并切换 `codex/subagent-style-rendering-performance` 分支、原地保留差异，并允许带已知基线失败继续；已执行情况见 Execution Log。原条目中的“待确认”保留为当时记录，不表示当前仍缺少上述授权。

### 2026-12-25 — Step 1 页面集成装配边界（Approved）

1. **原计划**：仅在 `scripts/test-client.mjs` 扩展已有浏览器用例，通过产品实际注册路径挂载 `makeShellChrome()`、真实 CSS、Conversation 与 Slot 层级，加载实际 subagent 模块；不预写页面标记或 owner。需要修改独立夹具或宿主文件时才另行申请范围。
2. **新发现与证据边界**：只读检查确认 `sharedStatusSourceBundle()` 抽取产品共享注册边界，`bootSharedStatusNativeHost()` 使用实际服务；已有测试挂载后检查 frame、sidebar 及注册释放，但没有覆盖本次完整的主会话内容链。`nativeCardsBrowser()` / `bootNativeComposer()` 提供实际 Conversation 组件及状态发布机制，但其现有会话夹具的 `subagentAddress()` 固定返回 `undefined`。实际 subagent 模块的只读 selector 还需要 owner 的 `session.subagent` 与对应 mode。现有两条测试链尚未被本次新增用例串接；尚无符合 Step 1 合同的整页红灯，也没有实际 owner、variant 与同屏排除样本的完整渲染记录。此前“继续拼接就会改变宿主装配模型”的表述过强：这些事实不能证明只改测试文件不可行，更不能证明必须修改独立夹具或宿主源码。
3. **审批结果**：用户已明确批准进入 Coding Execution，并确认按原 Implementation Plan 顺序执行。此前疑问限定为测试文件内新增装配函数是否属于原计划允许的复用范围，现按最小范围恢复；不以宿主未装配、语法错误或跳过充当 RED，不提前修 CSS。Step 1 仍未完成，Step 2 仍仅局部验证，Step 3–8 未开始。
4. **批准的最小范围与恢复条件**：仅在 `scripts/test-client.mjs` 新增测试内装配函数，组合现有真实共享插件注册链与 Conversation 渲染链，加载实际 subagent 模块，使用真实 Slot 生成 owner；会话状态可按原计划通过明确标注的 fixture 发布驱动，不冒充真实用户点击。先验证无预写标记的普通→byId-only child→另一 child→普通→卸载，再采样明暗主题、main/embedded、非目标 owner 与隐藏 fallback，并用未修复产物确认真正的页面级失样。此批准不新增依赖、宿主服务、RPC 或产品文件，不修改 `scripts/fixtures/dsh03-host.mjs`、`scripts/fixtures/local-rendering.mjs` 或日常安装；若后续证据明确需要额外文件，再以 **Additional Change Required** 列出精确文件、原因和验证。本次仅更新本 Plan Adjustment，随后开始 Step 1 页面集成测试。

### 2026-12-25 — Step 1 矩阵夹具重复失败，暂停修补（Pending review）

1. **原计划与已批范围**：沿用上一条批准，仅在 `scripts/test-client.mjs` 组合真实 shared registration、native Session/Slot、`ConversationContent` 与 subagent 模块。普通→两个 byId-only child→普通→卸载、双主题及排除矩阵均须无装配错误，才能计为有效样式 RED；未通过前不改 CSS、不进入性能实验。
2. **本轮实际进展**：测试内加入真实 native retain、main/同级与嵌套 embedded、真实 hero HOC、独立普通会话对照、foreign composer chain 和隐藏 fallback 采样；未手写 subagent 页面标记或 owner。曾采到两种主题下 main/embedded 均有 `16px` 圆角，foreign 也被旧规则命中；但扩展矩阵同时产生释放后的 SessionReference 错误及 session-maybe adapter 警告，因此不能把该次运行登记为完整有效 RED。foreign 样本 owner 为原生输出的空字符串，只证明不是 subagent owner，尚未证明预期 foreign plugin 名称传播正确。
3. **当前可复查证据与限制**：`D:/code/ai/dsh-codex-style/dsh-codex-style/.investigation/local-rendering/step1-subagent-page-red-matrix.log` 的最新运行（`node --test --test-name-pattern='subagent real page' scripts/test-client.mjs`）为 1 test / 0 pass / 1 fail，失败是 `ReferenceError: unmount is not defined`，不是产品 RED。随后将 renderer mount 返回句柄定位到目标 fixture，但未重跑；不能宣称已解决生命周期错误。误命中队列 fixture 的无关 `const unmount` 声明已撤销。此前较小页面用例的样式 RED 日志 `step1-subagent-page-red.log` 仅保留为局部证据，不替代扩展矩阵或整页门禁。
4. **为什么暂停**：此前几次修改未完整理解原生 SessionProvider/adapter 与卸载的所有权契约，连续试改导致新的夹具错误；不能再把猜测当根因。当前显式安装的 session-maybe adapter 仍是待核对的测试装配，不能宣称是经过验证的原生等价实现。应先审阅 fixture 方案、读取 native 安装与销毁的完整调用链，并在启动、每次切换、卸载前后分别记录 errors 与 retain 状态，再决定最小修改；不得用过滤错误、伪造 owner、稳定 binding 替身或放松断言取得绿灯。
5. **待确认的恢复方式**：先在现有获批测试文件范围内做上述只读契约核对与分阶段诊断，证据明确后才做单一修正并验证。当前没有证据证明必须新增或修改独立 fixture/host 文件，故不申请未确定的额外文件；若核对后确需范围扩大，另以 `Additional Change Required` 给出精确文件及原因，批准前不改。`src/chrome.js` 与 `lib/client.js` 仅保留此前最小身份修复；`src/style.css`、`scripts/test-theme.mjs`、性能代码均未修改。Step 1 未完成，Step 2 共享 consumer 验证未完成，Step 3–8 不记完成；Step 4–7 未执行，功能门禁仍阻塞。真实 header/body portal、正文各类行、continuable 操作及原生点击仍未覆盖，不宣称整页通过。

## Execution Log

当前 Step 1 进行中，Step 2 已有最小改动及局部验证，均尚未完整验收。用户已批准恢复 Coding Execution；每完成一步追加 `### Step N Completed`，并记录以下四项；未完成或受阻不得提前标为 Completed。

### 2026-12-25 — 纠偏审批及恢复执行（非 Completed Step）

- **Modified:** 用户授权执行 `git switch -c codex/subagent-style-rendering-performance`，从当前 main 创建并切换新分支，保留全部现有差异；未创建 worktree、提交或清理改动。同步第 4 节真实改动记录。
- **Changes:** 用户明确选择“依赖本分支新建分支，切换到新分支在新分支改”，并批准“允许带已知基线失败继续”。不要求 worktree，按用户选择在新分支原地实施。先补齐 Step 1，再完整复核 Step 2。
- **Reason:** 纠正前述分支授权和执行顺序偏差，基线无关失败仅记录，不纳入修复范围。
- **Verification:** `git status --short --branch` 显示新分支及原有三个修改文件、一个未跟踪计划文件；无额外差异。基线与身份红绿灯证据见 Plan Adjustment；全量与页面级验收仍待执行。

- **Modified:** 实际文件路径，与第 4 节同步；仅验证时写“无产品文件变更”。
- **Changes:** 实际修改、测试增量或候选 HOLD/撤回决定。
- **Reason:** 对应问题、依据及是否触发已批准的调整。
- **Verification:** 执行命令、版本、通过/失败/跳过、性能样本和差值、未覆盖项及后续处理。

### 2026-12-25 — 审批前计划自检修订（非 Coding Step）

- **Modified:** 仅本文，源文件、测试、夹具及构建产物未修改。
- **Changes:** 增加需求/方案对应关系与逐区域验收；明确选择器为待真实 DOM 验证的候选；区分正式 rc.2 与诊断 rc.3 夹具、接口预检与正式采样、产品真实构建与归因消融；将标题同步改动和微任务试验分开，补齐折叠准入、高亮线性 oracle 与退出条件；补充 A/B 源产物一致性 preflight、修复后 B 的样式基线覆盖、真实 `performance.now` 时钟、固定观察窗的帧超额公式、pair-level bootstrap 和稳定临时 JSON 输出契约。
- **Reason:** 防止单个页面标记代替整页修复、诊断冒烟代替性能收益、旧提交 A 与修复后候选混比，以及冻结日历/多次动作伪独立样本/零值掩盖不可计算结果；同时确保功能未通过时不会进入产品优化。
- **Verification:** 本次只做源码/方案/脚本的只读交叉核对及本文结构、链接、格式和 Git 范围检查；未运行 `npm test`、`npm run build`、浏览器实施测试或基准采样。实施结论仍待获批后逐项验证；环境不匹配或无法建立对照时按计划阻塞/HOLD，不能声称产品修复或性能提升已完成。

### 2026-12-25 — 审批前第二轮计划自检修订（非 Coding Step）

- **Modified:** 仅本文，源文件、测试、夹具及构建产物未修改。
- **Changes:** 依据 `scripts/fixtures/local-rendering.mjs`、`scripts/test-session-switch-style.mjs`、`scripts/build.mjs` 与历史 bench 驱动的只读核对，补充 B 的真实构建与 SHA/字节摘要前置、`DSC_STYLE_BASELINE_BUNDLE` 指向 B 的要求、`lrTiming.now` 真实时钟、固定帧观察窗/缺帧/零值口径、以独立 pair 为 bootstrap 单位及临时驱动 JSON schema；新增“整页功能不通过即停在 Step 3”的门禁。
- **Reason:** 原计划已覆盖大部分实验设计，但仍可能把旧 A 当候选样式基线、把冻结日历当计时源、把同页动作当独立样本，或把不可计算帧指标记成零；这些都会让修复或性能结论不可执行或产生误判。
- **Verification:** 本轮只做源码/方案/脚本只读交叉核对与文档静态检查；未运行 `npm test`、`npm run build`、浏览器实施测试或基准采样。实施结论仍待获批后逐项验证；环境不匹配或无法建立对照时按计划阻塞/HOLD，不能声称产品修复或性能提升已完成。

### 2026-12-25 — 审批前第三轮计划自检修订（非 Coding Step）

- **Modified:** 仅本文，源文件、测试、夹具及构建产物未修改。
- **Changes:** 明确 Step 1 修改前基线与新增测试红灯的先后；区分提交产物 A、修复构建 B、原始/执行文本摘要及未知构建时间；统一 >50ms 超额公式，补齐固定观察窗边界、长帧/无效/删失和 pair 统计；以字段合同替代省略号输出，区分真实事件、合成动作、DOM/commit/呈现与冷目标首切/应用冷启动；收紧非目标回归门及 REJECT/HOLD 区分。复核后保留诊断副本支持 rc.2/rc.3 的真实说明，不改版本断言。
- **Reason:** 原定义混用了 50ms 阈值与 16.67ms 帧预算，产物摘要不能证明源码等价，缺失 mark 和同页动作也不能伪造为独立有效样本；只有将这些口径落到可观测字段与预注册规则，才能避免错误的功能或性能结论。
- **Verification:** 本轮仅做相关方案、源码和脚本的只读交叉核对，以及修订文档的结构、链接、路径、空白与 Git 范围静态检查；未运行 `npm test`、`npm run build`、浏览器实施测试或基准采样。所有 Coding Step 仍未开始，本文保持 Waiting for approval。

### 2026-12-25 — Step 1 Completed：真实页面 RED → GREEN

- **Modified:** `scripts/test-client.mjs`、`src/chrome.js`、`lib/client.js`。
- **Changes:** 用真实 shared registration、native Session/Workspace/Conversation/Slot、`ConversationContent` 与实际 subagent 模块建立页面矩阵；覆盖普通→byId-only child A/B→普通→卸载、dark/light、main/同级和嵌套 embedded、foreign status、隐藏 fallback、draft 保留与卸载清理。`currentMainSessionId()` 改为遍历 `byId` 自有键并在第二个 mainView retain 时返回 `null`。
- **Verification:** 修复前有效 RED 日志为 `.investigation/local-rendering/step1-subagent-page-red-matrix.log`：`errors=[]`，真实 main 与 embedded/foreign 均误命中旧只读 skin，非装配/超时失败；修复后页面矩阵通过，输出 `errors=[]`，dark/light 各两次 child 切换，main `matches=true`，embedded `matches=false`，foreign/fallback 不命中。

### 2026-12-25 — Step 2 Completed：byId-only shared consumers

- **Modified:** `src/chrome.js`、`scripts/test-client.mjs`、`lib/client.js`。
- **Changes:** 保持下游投影和订阅契约不变；补充 `pickSessionWorkspace()` 的 byId-only、parent+child 及 childA+childB 歧义测试。
- **Verification:** `subagent main view resolves byId-only children without guessing during handoff`、`subagent page projection notifies only when the unique main session changes identity`、`subagent workspace consumers resolve byId-only sessions and hide ambiguity` 三项均通过；无额外订阅/cleanup 失败。

### 2026-12-25 — Step 3 Completed：最小 CSS 边界修复

- **Modified:** `src/style.css`、`scripts/test-client.mjs`、`scripts/test-theme.mjs`、`lib/client.js`。
- **Changes:** 只将两条既有规则收紧为 `data-conversation-variant="main"`、最外层 `data-conversation-scroll`、直接 composer seat 与 `data-plugin="@deepseek-ai/dsh-client-ui-subagent"`；未新增 `:has()`、global status/text/hash selector 或 `!important`，未改令牌值。
- **Verification:** `npm run build` 成功；Step 3 env 定向集合 `subagent|conversation surfaces|native Session Panel` 为 11/11 pass；相邻 `test-header-tabs.mjs` 与 `test-css-invalidation.mjs` 为 10/10 pass；browser 页面矩阵、静态 bundle 断言和 smoke 均通过。页面身份、样式表清理、native header/Conversation surface、Session Panel、model picker、queue 既有测试中可用项均记录；queue 的已知几何失败未修复。

### 2026-12-25 — Step 4 功能门禁阻塞；Step 5–7 HOLD

- **Gate result:** 当前夹具与既有用例未覆盖整页要求中的全部真实正文行（user bubble/code/thinking/tool/folding/hidden semantics）、continuable 输入/发送/停止/排队/permission 操作及真实宿主点击链路；因此不能宣称整页功能门禁通过。已有 Conversation surface、native composer、Session Panel、model picker、queue、header/body CSS 相关可用门禁已运行，但局部通过不能替代缺失覆盖。
- **Performance decision:** 按计划，Step 4 未通过即不得执行产品性能优化；Step 5–7（折叠、标题、highlight）均保持 `HOLD`，没有性能样本、候选 bundle 或收益结论。

### 2026-12-25 — Step 8 Completed：构建与综合回归

- **Verification:** `npm run build`、`node --check src/chrome.js`、`src/client.js`、`src/body.js`、`lib/client.js` 成功；Step 3 指定 browser 集合在隔离本地环境为 11 tests / 11 pass / 0 fail；相邻 header/CSS regression 为 10/10 pass；在显式清除 `DSH_ASAR`、`DSH_BROWSER_EXECUTABLE`、`DSC_BASE`、`DSC_REPORTS`、`DSC_PLAYWRIGHT_PATH`、`DSC_HOST_VERSION` 后，干净 `npm test` 为 752 total / 488 pass / 1 fail / 263 skipped。唯一失败仍是基线允许的 `composer width axis and active row styles ship in the generated bundle`，未由本次改动修复；没有新增失败。一次误把 rc.3 隔离环境变量继承给 `npm test` 的复跑产生了 host-window/session-switch 大量环境失败，已用干净环境重跑并排除，不计入产品回归。未执行性能基准，因为 Step 4 门禁阻塞。未提交、推送、发布、安装依赖或修改日常 DSH。
- **Scope:** `git diff --stat` 为 5 个已修改文件，另有本计划文件；与 Changed Files Tracking 一致。剩余风险为真实 rc.2 窗口点击和完整正文/continuable 交互尚未验证，不能把当前结果视为整页验收或性能通过。
