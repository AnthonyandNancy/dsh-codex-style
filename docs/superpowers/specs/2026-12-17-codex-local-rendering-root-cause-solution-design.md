# DSH rc.2 短消息 `panel` / `inbox` 性能负对照解决方案设计

> **For agentic workers:** 该文档只定义解决方案和后续实施门禁。获批后，按本文“执行任务”逐项处理；在因果门禁通过前不得修改产品行为。步骤使用 checkbox (`- [ ]`) 记录未来执行进度。

**日期：** 2026-12-17（Asia/Singapore）  
**状态：** 诊断完成，解决方案待执行；正式组合性能结论保持 **HOLD**。  
**验证目标：** DSH `0.3.0-rc.2`。  
**适用分支：** 当前工作区的性能跟进分支；本文不改变分支、不提交、不推送。

**Goal：** 将 rc.2 短消息 `panel` / `inbox` 的负对照从“累计页面成本”改造成可归因的动作级证据，并在确认真实产品回归后，用最小边界隔离浮层、订单快照和宿主节点恢复的工作。

**Architecture：** 先建立独立浏览器状态、随机化 2×2 factorial 和 per-action trace；只有当输入到首个可见反馈存在可重复回归时，才调整产品边界。首选保持同一 React root，把通知浮层状态和大型 `WorkspaceTree` 的更新边界拆成兄弟组件并稳定必要输入；只有 trace 证明同一 root 仍无法隔离时，才另开独立 root 设计。`activeOrders` 使用版本或结构共享减少同步全量比较，导航恢复使用 dirty/disconnected 集合保持所有权和幂等性。

**Tech Stack：** JavaScript、DSH/Cordis 客户端、React、Chromium CDP Performance/Tracing、Playwright、`node:test`、现有本地渲染 fixture；不新增运行时依赖。

## Global Constraints

- 当前工作只形成诊断和解决方案文档；不修改产品源码、`lib/client.js`、CSS、测试门禁或 DSH profile。
- 不把 DSH `0.3.0-rc.1` 的结果当作 rc.2 证据。rc.2 ASAR SHA-256 为 `538cc0e286ab6b41e3e7f0c9e24452a536f066e81d82a06ba5378800060ce32c`。
- 不在因果调查完成前删除 `reuseActiveOrders`、`restore(true)` 或改变通知、搜索、侧栏导航的行为。
- 保留现有 DOM 顺序、ARIA、焦点、Escape 关闭、动画、定位、隐藏恢复、排序、归档、置顶和宿主动作调用语义。
- `lib/client.js` 只能由 `npm run build` 生成；禁止手工编辑构建产物。
- 所有性能报告必须同时保存原始样本、环境、arm 顺序、浏览器状态层级和主要指标定义。
- 不以累计 `TaskDuration` 直接代表点击到可见反馈；主要门槛必须使用 per-action 时间点。
- 冷启动、热状态、共享浏览器资源和独立浏览器进程必须分层报告，不能混成一个中位数。
- 不增加全局 React/timer/rAF/observer patch，不向线上写诊断日志，不上传用户会话内容。
- 不提交、合并、推送、安装或发布；这些动作需要另行授权。
- 不修改 `docs/plans/2026-12-17-codex-session-summary-official-data-implementation-plan.md`。

---

## 1. 决策摘要

### 1.1 当前最可信的根因

当前“短 `panel` 4/5 变慢”和“短 `inbox` 首次可见慢约 19 ms”的首要原因是测量系统，而不是已经确认的产品回归：

1. `TaskDuration`、`ScriptDuration` 和 `RecalcStyleDuration` 是整个场景累计值，无法归因到单次打开或关闭。
2. 6～8 次动作在同一 Chromium 实例中连续执行，arm 共用进程级缓存、JIT、GC、调度和资源回收状态。
3. arm 顺序虽然交替，但不是随机；`base` 和 `candidate` 仍处于相邻的不同位置，A/A 样本也不能消除位置效应。
4. `inbox` 的可见反馈由 RAF 轮询和 `checkVisibility()` 定义，结果天然按 16 ms 帧量化；错过一帧即可表现为约 16 ms 的“回归”。
5. 当前插桩没有观察到 `reuseActiveOrders` 在 `panel` / `inbox` 动作中执行，也没有观察到 cleanup 导航同步或 `restore(true)` 由这两个动作触发。

因此，当前不应直接修复产品代码。正确的解决方案是先把测量改成动作级、随机化、可分层的实验；只有复现稳定的输入到可见延迟后，才进入产品架构拆分。

### 1.2 目标架构

```mermaid
flowchart LR
  C[用户 click] --> E[事件分发]
  E --> S[局部状态更新]
  S --> R[React render/commit]
  R --> L[layout effect]
  L --> V[首个可见帧]
  V --> A[动画 settled]

  B[后台 order snapshot] -.低优先级.-> T[WorkspaceTree]
  N[宿主导航 restore] -.dirty/disconnected.-> H[Native navigation]
  T -.不阻塞首帧.-> R
  H -.不由 panel/inbox 触发.-> R
```

关键边界是：通知浮层的首帧路径只依赖锚点、可见状态和面板内容；大型会话树、订单维护和导航恢复不应在没有依赖关系时加入同一个关键提交。

### 1.3 暂不采用的方案

- 不因为原始 5 轮结果直接撤销 A 或 cleanup。
- 不用额外 RAF、延迟首帧或固定等待掩盖可见反馈。
- 不引入新的虚拟 DOM、虚拟列表、全局调度器或独立缓存系统。
- 不把 `reuseActiveOrders` 的 O(N) 比较替换成未经证明的 ID 首尾比较。
- 不把 detached 节点恢复改成“卸载后不恢复”；恢复语义必须保留。

---

## 2. 证据、环境与结论等级

### 2.1 可复核环境

| 项目 | 值 |
|---|---|
| DSH ASAR | `0.3.0-rc.2` |
| ASAR SHA-256 | `538cc0e286ab6b41e3e7f0c9e24452a536f066e81d82a06ba5378800060ce32c` |
| Node | `v24.19.0` |
| Chrome | `158.0.8127.109` |
| 规范化 candidate bundle SHA-256 | `fa490d03c4c3d4b902f2ff27e813a7df83485e79bdf485cef35b3a345b67841a` |
| candidate bundle 大小 | `1,031,226 bytes` |
| fixture 数据 | 12 个项目、180 个 session、长消息和短消息两层数据 |

主要证据文件：

- `.investigation/local-rendering/rc2-isolated-review2.json`
- `.investigation/local-rendering/rc2-nav-review2.json`
- `.investigation/local-rendering/rc2-root-cause-resample.jsonl`
- `scripts/bench-local-rendering.mjs`
- `scripts/review-local-rendering.mjs`
- `scripts/fixtures/local-rendering.mjs`

### 2.2 已有 rc.2 结果

- 诊断合同：25/25。
- 视觉、动画、生命周期、换序：20/20。
- 额外宿主套件：108/108。
- 完整 `node --run test`：782 tests，502 pass，0 fail，280 skipped。
- 生命周期：base detached 节点 `36 → 176 → 316 → 456`；candidate 始终为 `1`；listeners、observed、tips 稳定。
- 配对报告：360 条 timing rows、48 条 work-count rows。

这些结果证明 lifecycle cleanup 的行为改善和既有回归通过，但不证明短消息的动作级性能回归。

### 2.3 负对照数据的正确解释

| 观察 | 原始结果 | 结论等级 |
|---|---:|---|
| 短 `panel` candidate - base task | `-175.482, -429.063, +260.013, -27.282, -54.350 ms` | 高：存在强时间序列漂移，不能判定稳定退化 |
| 短 `panel` A-only task | `-0.182 ms`，unclear | 高：A 单独没有稳定信号 |
| 短 `panel` cleanup-only task | `-23.414 ms`，unclear | 高：cleanup 单独没有稳定信号 |
| 短 `inbox` candidate - base task | `-63.087, -16.085, -139.565, +87.293, +94.454 ms` | 高：总 task 没有稳定方向 |
| 短 `inbox` candidate visible | `-19.100 ms`，4/5 更慢 | 中：采样路径有负向，但被帧量化和顺序效应污染 |
| `reuseActiveOrders` 调用 | panel/inbox 受控动作中为 0 | 高：A 不能直接解释这两个动作 |
| `restore(true)` | 只在 sidebar 导航 trace 中出现 | 高：cleanup 不能直接解释这两个动作 |
| 随机顺序 8 轮 panel | candidate task 中位数比 base 低约 `3.4 ms` | 高：原始 panel 负向未重现 |
| 随机顺序 8 轮 inbox | visible 差值中位数约 `0.1 ms`，4/4 | 高：原始 inbox visible 负向未重现 |

### 2.4 证据等级定义

| 等级 | 含义 |
|---|---|
| S | 源码、runner 或公开版本合同直接确认的机制 |
| V | 在隔离 fixture 中重复得到的确定性调用、DOM 或生命周期结果 |
| C | 在特定顺序或有限样本下观察到的相关性，不能单独推出因果 |
| H | 设计假设或尚缺动作级证据，只能进入后续门禁 |

当前结论：测量协议导致的混杂为 **S/V**；共享 `SidebarChrome` 父级是 **H/C** 的架构风险；A 和 cleanup 是这两个短消息动作根因的否定证据为 **V**；产品修复方向保持 **HOLD**。

---

## 3. 第一性原理问题模型

### 3.1 用户真正关心的时间

通知打开的主要用户指标应是：

```text
notification-click
→ notification-state-update
→ notification-panel-commit
→ notification-first-visible
→ notification-animation-settled
```

当前 runner 主要测量的是：

```text
场景开始
→ 6 次打开/关闭
→ 每次等待 220 ms
→ 观察器、RAF、React、样式、布局和后台任务的累计成本
→ 场景结束
```

前者是输入延迟，后者是页面总工作量。两者不能互相替代。

### 3.2 可能的产品因果链

只有下列链条在动作级 trace 中稳定出现，才允许进入产品修复：

```text
click
→ SidebarChrome 更新
→ WorkspaceTree 被重新计算或提交
→ notification panel commit 被推迟
→ 首个可见帧错过 frame budget
```

目前已确认的链条只有：

```text
共享 Chromium 状态 + 累计 CDP 指标 + RAF 可见性采样
→ 结果按 arm 位置和帧相位漂移
→ 原始报告产生短消息负向信号
```

第二条是当前最可信的解释。

### 3.3 不同工作如何归属

| 工作 | 当前所有者 | 应否阻塞通知首帧 |
|---|---|---|
| `notificationOpen` 状态与面板挂载 | `SidebarChrome` / `NotificationPanelSeat` | 是 |
| `WorkspaceTree` 派生与行呈现 | `WorkspaceTree` | 只有存在实际依赖时 |
| `activeOrders` 快照比较 | `receiveActiveOrders` / `reuseActiveOrders` | 当前 panel/inbox 证据为否 |
| 宿主导航 attribute/property 恢复 | `useNativeExtensionNavigation` | 当前 panel/inbox 证据为否 |
| notification history | `notifications.startHistory` | 只有数据变更影响面板时 |
| visible feedback 轮询 | benchmark fixture | 不属于产品逻辑，不应成为产品门槛 |

---

## 4. 解决方案分层

## 4.1 Phase 0：保留当前产品，锁定可复现基线

目的：防止把测量问题转化成产品改动。

执行内容：

- 固定 DSH rc.2 ASAR、Node、Chrome、viewport、locale、字体和时钟。
- 将 base、A-only、cleanup-only、A+cleanup 明确构造成四个 arm。
- 保存每个 arm 的规范化 SHA-256、来源 commit、ASAR SHA-256 和 fixture 数据规模。
- 将冷启动与热状态分成两个报告，不在同一统计行内相加。
- 将当前 `rc2-isolated-review2.json` 和 `rc2-nav-review2.json` 作为历史诊断证据，不覆盖、不删除。

退出条件：四个 arm 的构建边界、版本边界和 fixture 注入边界均可由报告复核；否则保持 HOLD，不进入产品方案。

## 4.2 Phase 1：动作级测量合同

### 主要指标

每次动作必须产生独立记录：

```js
{
  scene: 'inbox',
  arm: 'candidate',
  trial: 7,
  action: 2,
  state: 'warm',
  marks: {
    click: 101.42,
    stateUpdate: 101.77,
    panelCommit: 103.11,
    firstDomVisible: 104.02,
    firstVisibleFrame: 116.70,
    animationSettled: 182.33
  },
  frame: {
    firstVisibleIndex: 1,
    presented: true
  }
}
```

必须分别报告：

- click → state update；
- state update → React commit；
- React commit → first visible frame；
- first visible frame → animation settled；
- action total；
- 累计 `TaskDuration`、`ScriptDuration`、`RecalcStyleDuration`、`LayoutDuration` 作为次要指标。

### 事件时间点

- `click`：实际触发按钮事件的 `Event.timeStamp` 与 `performance.now()` 双记录。
- `stateUpdate`：fixture 状态 action wrapper 记录的调用点；不替换 React scheduler。
- `panelCommit`：在诊断 bundle 中只为 `NotificationPanelSeat` 增加局部 commit marker；不向产品暴露 debug getter。
- `firstDomVisible`：面板节点首次插入且满足尺寸/visibility 条件的时点。
- `firstVisibleFrame`：在下一次 RAF 中读取可见性；同时保存 frame index，不能只保存毫秒值。
- `animationSettled`：沿用现有动画状态合同或连续两帧几何稳定；不得用固定等待代替。

### 统计规则

- 每个场景至少 20 个配对样本；5 个样本只能用于 smoke check，不能作为最终门槛。
- arm 顺序使用可记录的随机种子随机化；另设固定顺序对照以估计位置效应。
- A/A 至少占总样本的 25%，并覆盖不同 arm 位置。
- 冷启动：每个 arm 在独立 browser process 中首次打开；热状态：同一 process 但独立 context/page，先完成固定预热。
- 主要指标使用中位数、MAD 或 bootstrap 95% 区间；不使用单一 4/5 sign rule 作为唯一判定。
- 主要指标只有一个：`click → firstVisibleFrame`。其他指标用于归因，不得从 76 个组合指标中挑选最负的一项。
- candidate 只有在主要指标的置信区间稳定为正，且至少一个归因阶段出现相同方向、与 A/A 噪声分离，才算回归。

## 4.3 Phase 2：诊断插桩

诊断插桩只存在于 fixture 注入的内存 bundle，不修改 `src` 或 `lib`。

### 必须记录的计数

| 类别 | 记录项 |
|---|---|
| React | `SidebarChrome` render/commit、`WorkspaceTree` render/commit、`NotificationPanelSeat` render/commit |
| 状态 | `receiveActiveOrders` 调用次数、`reuseActiveOrders` 调用次数、比较 key 数量、array item 数量、比较耗时 |
| 导航 | `sync` 次数、`restore(true)` 次数、扫描 attributes/properties 数量、实际写入数量、disconnected 数量 |
| 浏览器调度 | MutationObserver delivery、ResizeObserver delivery、RAF callback、长任务 |
| 通知 | source snapshot 更新、portal mount/unmount、面板首个 DOM 插入、visible、settled |
| DOM | 面板相关插入、移除、属性写入；`WorkspaceTree` 相关节点提交数量 |

每条记录必须带 `trial`、`arm`、`action`、`state` 和 `performance.now()`；禁止把全场景累计值写成单次动作值。

### 插桩接口

后续脚本使用如下稳定接口；接口只属于诊断 runner：

```js
export async function sampleAction(page, scene, action, options = {}) {
  // returns ActionTrace; does not mutate product source
}

export async function runFactorial({
  scenes,
  repetitions,
  orderSeed,
  stateMode,
  armFactory
}) {
  // returns { metadata, rows, summaries, rejectedGates }
}
```

`ActionTrace` 至少包含：

```js
{
  scene, arm, trial, action, stateMode,
  marks, frame, cdp, counts, errors
}
```

## 4.4 Phase 3：因果决策门

| 结果 | 决策 |
|---|---|
| 随机化、独立状态下无主要指标回归 | 关闭当前负对照；不改产品；将原始结果标为测量协议伪影 |
| candidate 回归，A-only 和 cleanup-only 不回归 | 优先调查 A+cleanup 的组合交互；暂不撤销任一单项 |
| A-only 回归且 `reuseActiveOrders` 在同一动作被调用 | 进入订单快照方案；比较版本号/结构共享与全量比较 |
| cleanup-only 回归且 restore 在同一动作发生 | 进入 dirty/disconnected 恢复方案；保留所有权和幂等恢复 |
| 只有 firstVisibleFrame 回归，累计 task 不回归 | 优先查 React commit、portal mount、layout effect 和 RAF 相位；不直接优化累计 task |
| 只有累计 task 回归，主要可见指标不回归 | 归为后台成本；除非在实际长会话造成长任务，否则不阻塞用户感知门槛 |
| 行为、焦点、动画或生命周期出现差异 | 立即拒绝该候选，恢复原路径 |

正式 GO 必须同时满足：

1. 主要指标在独立样本中达到预先声明的方向和区间门槛；
2. 诊断计数能指出具体工作阶段；
3. A/A 噪声和 arm 位置效应不再覆盖信号；
4. 目标场景和负对照均无稳定退化；
5. 现有行为、视觉、动画、焦点和 lifecycle 全部通过。

---

## 5. 条件产品方案

本节不是当前实施授权。只有 Phase 3 的对应门通过，才允许创建相应产品变更。

### 5.1 通知浮层与大型侧栏树隔离

**触发条件：**动作 trace 证明 `notificationOpen` 更新让 `WorkspaceTree` 发生无依赖的 render/commit，并且该提交推迟 `firstVisibleFrame`。

**首选方案：同一 React root 内建立兄弟边界。**

- 将通知状态和 `NotificationPanelSeat` 保持在局部 overlay owner 中。
- 将 `WorkspaceTree` 包在稳定组件边界内；只有 workspace/session/view/archivedFilter/必要回调变化时才重新计算。
- 用 `useCallback` 稳定 `onNavigate`、`onSessionOrder`、菜单状态和关闭回调；任何闭包依赖必须完整列出。
- `anchorRevision` 仍由 geometry 更新驱动，不能用 `memo` 阻止面板重新定位。
- 不增加包装 DOM、不更换 portal 容器、不改变 Escape/focus 恢复。

**不直接采用独立 React root。** 独立 root 会增加 context、错误边界、卸载、宿主 theme、焦点和 portal 所有权；只有同一 root 的兄弟边界经 trace 证明无法隔离时，才另开设计并单独验收。

### 5.2 `activeOrders` 的长期方案

**触发条件：**trace 证明 `reuseActiveOrders` 在用户关键动作中执行，并且比较耗时可与可见延迟或长任务关联。

优先级：

1. 在 order producer 维护结构共享：项目序列未变时复用数组；项目集合未变时复用 snapshot。
2. 在 snapshot 上附带单调 `revision`；消费者优先比较 revision 和引用。
3. 只有 producer 无法提供稳定 revision 时，才保留完整序列比较；将比较成本列入预算。

不得用首尾 ID、可见行、项目数量或当前展开状态代替完整序列。手动排序、归档、置顶、搜索过滤和跨组移动必须分别验证。

### 5.3 导航 restore 的长期方案

**触发条件：**trace 证明 cleanup restore 在目标动作中触发，并且扫描或写入进入主要可见路径。

保留 `restore(disconnectedOnly)` 的所有权和幂等语义，改为维护局部 dirty/disconnected 集合：

- MutationObserver 记录节点断开、attribute 删除和 property 变更；
- `restore(true)` 只处理已经标脏或已断开的节点；
- reparent 后仍连接的节点保留原值；
- unmount 的 `restore(false)` 仍扫描全部登记项，确保完整清理；
- 每次写入记录节点连接状态，避免向已卸载节点写回。

不得将 panel/inbox 操作强行接入 navigation sync，也不得为了减少扫描而跳过未知 mutation、位置变化或宿主 replacement。

---

## 6. 文件边界与未来交付物

### 6.1 Phase 0～3：只改诊断基础设施

| 文件 | 操作 | 责任 |
|---|---|---|
| `scripts/bench-local-rendering.mjs` | 修改 | 保留现有累计指标，抽出 action marks 和 frame index；不改变产品 fixture 行为 |
| `scripts/review-local-rendering.mjs` | 修改 | 加入随机化 2×2 factorial、冷/热状态和 arm metadata |
| `scripts/fixtures/local-rendering.mjs` | 修改 | 只提供诊断 callback/marker 注入边界；不把 marker 写入产品 bundle |
| `scripts/bench-local-rendering-action.mjs` | 新建 | 实现 `sampleAction()`、`runFactorial()` 和 JSONL 原始输出 |
| `scripts/test-review-local-rendering.mjs` | 修改 | 验证 arm 完整性、随机种子复现、per-action mark 完整性、A/A 统计和版本门控 |
| `.investigation/local-rendering/*.json` | 生成 | 保存原始数据和摘要；不作为产品发布文件 |

### 6.2 条件产品文件

只有对应因果门通过后才允许修改：

| 条件 | 文件边界 | 方案 |
|---|---|---|
| overlay 共享父级回归 | `src/chrome.js` | sibling owner、稳定回调、有限 memo 边界 |
| order 比较在关键路径 | `src/client.js`、必要时 `src/chrome.js` | producer revision/结构共享 |
| restore 在关键路径 | `src/chrome.js` | dirty/disconnected restore |
| 需要构建 | `lib/client.js` | 只由 `npm run build` 生成 |

不得把三个条件方案合并成一个大 patch；每项必须有独立基线、行为回归、性能报告和回退点。

### 6.3 不变文件

本方案当前不修改：

- `src/host-windows.css`、其他 CSS、locale、manifest、安装器和 package metadata；
- `docs/plans/2026-12-17-codex-session-summary-official-data-implementation-plan.md`；
- DSH ASAR、用户 profile、浏览器配置和发布产物。

---

## 7. 执行任务

### Task 1：建立动作级 mark 合同

**Files:**

- Modify: `scripts/bench-local-rendering.mjs`
- Modify: `scripts/fixtures/local-rendering.mjs`
- Create: `scripts/bench-local-rendering-action.mjs`

**Interfaces:**

- Produces: `sampleAction(page, scene, action, options) -> Promise<ActionTrace>`。
- Produces: `ActionTrace.marks.click/stateUpdate/panelCommit/firstDomVisible/firstVisibleFrame/animationSettled`。
- Preserves: 现有 `sample()` 返回的累计 CDP 字段，确保历史报告仍可读取。

- [ ] **Step 1：定义动作状态机。**

```js
const actionStates = [
  'click', 'stateUpdate', 'panelCommit',
  'firstDomVisible', 'firstVisibleFrame', 'animationSettled'
];
```

- [ ] **Step 2：为 panel 和 inbox 分别记录真实触发动作。** panel 使用 `ctx.layout.selectPanel()` 作为 fixture state update，并增加等价真实按钮路径；inbox 使用 `.dsc-notification-trigger` click，不再把 6 次循环的累计反馈作为主要指标。
- [ ] **Step 3：保存 frame index 和原始时间戳。** 每次 action 的记录必须包含 `trial`、`arm`、`action`、`stateMode`、`marks`、`frame`、`errors`。
- [ ] **Step 4：为缺失 mark 设置明确状态。** 例如面板未挂载、动画被取消或 visibility 超时，记录 `status: 'missing'` 和原因；不得将缺失值转换成 0。
- [ ] **Step 5：检查静态结构。** 使用 `node --check scripts/bench-local-rendering-action.mjs` 和 `node --check scripts/bench-local-rendering.mjs`；此步骤只检查语法，不宣称性能通过。

### Task 2：实现随机化 2×2 factorial runner

**Files:**

- Modify: `scripts/review-local-rendering.mjs`
- Modify: `scripts/test-review-local-rendering.mjs`
- Create: `.investigation/local-rendering/rc2-factorial-*.jsonl`

**Interfaces:**

- Consumes: `sampleAction()`。
- Produces: `{metadata, rows, summaries, rejectedGates}`。
- Arms: `base`, `A`, `cleanup`, `candidate`；其中 candidate 为 A+cleanup。

- [ ] **Step 1：固定 arm 构造边界。** 复用现有 `isolateRenderingArms()`，保留 rc.2 host token 校验；候选 bundle 在 A 和 cleanup 区间外发生变化时立即拒绝。
- [ ] **Step 2：实现可复现随机顺序。** CLI 接受 `--seed`，报告保存 seed、每轮顺序和每个 arm 的 browser/context/page 标识。
- [ ] **Step 3：实现冷/热两组。** 冷组每个 arm 在独立 browser process 中首次运行；热组在固定预热后创建独立 context/page；两组分开写入 JSONL。
- [ ] **Step 4：实现 A/A 位置覆盖。** 至少四分之一样本使用同一兼容 base 的两个独立 arm，且位置随机化；A/A 不与 base/candidate 的差值混作同一噪声估计。
- [ ] **Step 5：为统计结果保留原始数据。** 报告同时保存中位数、MAD、bootstrap 区间、arm position、每个 action 的 marks 和缺失原因。

### Task 3：加入局部诊断计数

**Files:**

- Modify: `scripts/fixtures/local-rendering.mjs`
- Modify: `scripts/review-local-rendering.mjs`
- Modify: `scripts/test-review-local-rendering.mjs`

**Interfaces:**

- Produces: `counts.react`, `counts.orders`, `counts.navigation`, `counts.observers`, `counts.notifications`, `counts.dom`。
- Constraint: 插桩只在传给 `page.route()` 的诊断 bundle 中存在，不修改 `src` 或提交到 `lib`。

- [ ] **Step 1：记录 React 组件边界。** 记录 render/commit，不修改 scheduler，不保留 DOM 节点引用。
- [ ] **Step 2：记录 order 比较。** 记录 `receiveActiveOrders`、`reuseActiveOrders`、key 数量、array item 数量和比较耗时；先验证 panel/inbox 为 0 的结果仍可复现。
- [ ] **Step 3：记录 navigation restore。** 记录 `sync`、`restore(true)`、属性/属性表大小、disconnected 节点和实际写入；保留 `restore(false)` 卸载检查。
- [ ] **Step 4：记录通知 portal 和 source。** 记录 source snapshot 更新、mount/unmount、首个 DOM 节点和首个可见帧。
- [ ] **Step 5：测试插桩不改调度。** 检查 requestAnimationFrame、MutationObserver、ResizeObserver 和 cancelAnimationFrame 的调用数量与未插桩 bundle 一致。

### Task 4：执行因果门并生成决策报告

**Files:**

- Create: `docs/superpowers/specs/2026-12-17-codex-local-rendering-causal-decision-record.md`
- Generate: `.investigation/local-rendering/rc2-factorial-summary.json`

**Interfaces:**

- Consumes: Task 1～3 的原始 JSONL、现有 rc.2 reports。
- Produces: 每个候选的 `GO`、`HOLD` 或 `REJECT`，并列出支持该结论的 action marks 和计数。

- [ ] **Step 1：先检查主要指标。** 只用 `click → firstVisibleFrame` 作为主门；累计 task 只做归因。
- [ ] **Step 2：检查 A/A 和 arm position。** 如果 A/A 区间覆盖 candidate-base 差值，结论保持 HOLD。
- [ ] **Step 3：检查因果计数。** 没有对应的 commit、restore、order compare 或 portal 事件时，不得进入对应产品修复。
- [ ] **Step 4：检查行为和 lifecycle。** 任一 DOM、焦点、Escape、动画、导航恢复或 detached 节点差异都直接 REJECT。
- [ ] **Step 5：只在门通过后开启条件产品任务。** 无稳定产品信号时，记录“测量协议伪影”，不修改产品。

### Task 5：条件产品任务——隔离通知浮层

**Files:**

- Modify only after GO: `src/chrome.js`
- Generate only after build authorization: `lib/client.js`
- Test: `scripts/test-client.mjs` and rc.2 local-rendering runner

**Interfaces:**

- Consumes: Task 4 证明的 `SidebarChrome` → `WorkspaceTree` → `NotificationPanelSeat` 因果链。
- Produces: 同一 React root 内的 sibling owner 和稳定 props 边界。

- [ ] **Step 1：先写回归测试。** 覆盖通知打开、关闭、Escape、焦点恢复、anchor geometry、侧栏隐藏/恢复和 WorkspaceTree 最新操作对象。
- [ ] **Step 2：稳定明确依赖的回调。** 对 `onNavigate`、`onSessionOrder`、关闭函数列出完整依赖；禁止只按 ID 跳过闭包更新。
- [ ] **Step 3：建立有限 memo 边界。** 只隔离经 trace 证明不依赖通知状态的 WorkspaceTree；geometry/anchorRevision 仍能触发面板重定位。
- [ ] **Step 4：运行行为和动作级性能门。** 只有主要指标改善且负对照不退化才保留。
- [ ] **Step 5：失败时恢复原边界。** 不以额外 RAF、延迟或固定等待补偿。

### Task 6：条件产品任务——order snapshot 和导航 restore

**Files:**

- Modify only after matching GO: `src/client.js` and/or `src/chrome.js`
- Generate only after build authorization: `lib/client.js`
- Test: `scripts/test-sidebar-recents.mjs`, `scripts/test-sidebar-pins.mjs`, `scripts/test-navigation.mjs`, rc.2 runner

**Interfaces:**

- Order path produces a stable sequence snapshot plus revision; navigation path preserves `restore(disconnectedOnly)` and full unmount restore.

- [ ] **Step 1：只在对应计数进入关键动作后设计 patch。** 如果 panel/inbox 中调用为 0，保持当前代码，不创建产品变更。
- [ ] **Step 2：order 使用结构共享或 revision。** 保留空项目、归档、置顶、手动排序、跨组移动和完整序列语义。
- [ ] **Step 3：navigation 使用 dirty/disconnected 集合。** 保留 reparent connected 节点、未知 mutation、位置变化和 unmount 全量恢复。
- [ ] **Step 4：逐项运行行为回归和生命周期检查。** 任何恢复遗漏、排序滞后或 detached 节点累积都 REJECT。
- [ ] **Step 5：单独比较每项和组合。** 不把 order 和 cleanup 的计数下降相加为组合收益。

---

## 8. 验收门槛

### 8.1 测量门槛

- 报告包含 DSH ASAR SHA、bundle SHA、Node、Chrome、viewport、locale、seed、arm 顺序和状态模式。
- 每个 action 都有 click、state update、commit、first visible、settled 或明确 missing 原因。
- 冷启动和热状态分开；随机化顺序与固定顺序分开；A/A 覆盖多个位置。
- 主要指标不是累计 CDP 指标，不使用固定 5 轮 4/5 rule 单独裁决。

### 8.2 产品行为门槛

- 通知、搜索、panel、sidebar 的 DOM 结构、焦点、Escape、动画、定位和键盘行为保持一致。
- `activeOrders` 完整序列、手动排序、拖放、归档、置顶和跨项目移动保持一致。
- navigation attribute/property 恢复、reparent、unmount 和 disconnected cleanup 保持一致。
- detached 节点、listeners、observed 和 tips 不累积。
- 所有现有 rc.2 诊断合同和宿主套件继续通过。

### 8.3 性能门槛

- 主要指标在至少 20 个配对样本中方向稳定，且置信区间与 A/A 噪声分离。
- 归因指标至少有一个与主要指标同方向，并能由诊断计数解释。
- 目标场景改善时，panel/inbox 负对照、长消息、sidebar、reorder、typing 等负对照不能出现稳定退化。
- 只减少调用计数而没有可见或脚本收益时，不增加产品复杂度。
- 无稳定因果信号时，结论为 HOLD/关闭实验，不做产品修复。

---

## 9. 二阶影响、维护成本与回退

| 方案 | 二阶影响 | 长期成本 | 回退 |
|---|---|---|---|
| 动作级测量 | runner 更复杂，报告体积增加 | 需要维护事件标记和版本适配 | 保留旧累计指标，删除 action runner，不触碰产品 |
| sibling overlay owner | 减少通知与会话树互相影响 | 依赖列表、geometry 和 memo 边界需要长期维护 | 恢复原 `SidebarChrome` 组件树 |
| order revision | 减少同步深比较 | producer/consumer 必须共同维护 revision 合同 | 恢复完整序列比较；保留行为测试 |
| dirty restore | 减少无关扫描 | MutationRecord 分类和 dirty 集合需要维护 | 恢复原 Map 全扫描；保留 detached cleanup |
| 独立 React root | 更强隔离 | context、theme、error boundary、portal、焦点和卸载所有权显著增加 | 不作为 sibling 方案的一部分，另开设计和回退点 |

长期原则：不要为一个未能稳定复现的 16 ms 帧相位差引入跨组件所有权、全局缓存或新的调度系统。只有当关键路径和具体工作均被 trace 证明，才承受相应维护成本。

---

## 10. 推荐执行顺序

1. 完成 Task 1，先让单次 click 到 visible/settled 可复核。
2. 完成 Task 2，建立随机化四 arm、冷/热分层和 A/A 位置覆盖。
3. 完成 Task 3，确认 A 和 cleanup 是否真的出现在 panel/inbox 关键路径。
4. 完成 Task 4；如果主要指标不回归，关闭当前负对照调查，保持产品不变。
5. 只有 Task 4 指向共享父级时执行 Task 5；只有指向 order 或 restore 时执行 Task 6。
6. 每个条件产品任务独立 build、独立行为回归、独立动作级性能报告，再测组合。
7. 组合只有在所有主指标、负对照、生命周期和行为门通过后才解除 HOLD。

### 当前建议

当前立即执行范围只包括 Task 1～4 的诊断基础设施和决策记录；不执行 Task 5～6。原始 rc.2 组合性能继续保持 **HOLD**，但不再把原始短 `panel`/`inbox` 负向信号表述为已确认的产品回归。

---

## 11. 参考文件

- [DSH Codex Style 非流式性能设计](2026-12-15-codex-local-rendering-design.md)
- [rc.2 独立配对报告](../../../.investigation/local-rendering/rc2-isolated-review2.json)
- [rc.2 导航 trace 报告](../../../.investigation/local-rendering/rc2-nav-review2.json)
- [动作级随机复测原始数据](../../../.investigation/local-rendering/rc2-root-cause-resample.jsonl)
- [累计 benchmark](../../../scripts/bench-local-rendering.mjs)
- [arm 隔离与 trace runner](../../../scripts/review-local-rendering.mjs)
- [本地渲染 fixture](../../../scripts/fixtures/local-rendering.mjs)
- [通知与 WorkspaceTree 宿主边界](../../../src/chrome.js)
- [订单派生与 `reuseActiveOrders`](../../../src/client.js)
