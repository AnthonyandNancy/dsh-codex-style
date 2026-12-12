# 摘要能力扫描计数与兼容门禁 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 将摘要每次同结构根发布的 O(N+T) 能力扫描变成可重复测量和明确的兼容性合同，为安全 O(1) 根更新建立门禁；门禁未满足时不修改产品路径、不虚报优化完成。

**Architecture:** 复用 `loadClientExports` 和现有 `collectSummaryChatFacts` oracle，增加 live keyed source workload、Node/Turn 同引用降级、结构与资源生命周期的确定性断言。保留现有 projector；公开 target provenance/capability 缺失，生产 fast path 标记 HOLD，后续以新设计解除。

**Tech Stack:** Node `node:test`/VM、现有 bundle factory、keyed observable source、安装版 DSH ASAR contract 只读核验。

## Global Constraints

- 不修改任何 CSS 文件、CSS 文本、动画 keyframes、transition、时长、缓动或 `prefers-reduced-motion` 行为。
- 不修改可见 DOM 顺序、class、文案、ARIA、焦点顺序、滚动位置或快捷键。
- 不新增 loading、骨架屏、错误提示或任何用户可见状态。
- 不改变宿主动作调用次数、参数、顺序或错误路径。
- 不新增运行时依赖，不修改 DSH、profile、安装包、`engines.dsh` 或 `cordis.patch.yml`。
- 不修改 `useSummaryChanges` 的 Forge live follow、localDiff fallback、关闭/重连/stale-diff 清理语义。
- 保留未知/旧 target 的同引用能力降级检测，不删除、不弱化现有 fallback 回归。
- 保留手绘每次真实 down/move 的点序列、事件显示提交节奏、pointerup 不补采样、pointercancel 丢弃、不增加持久化写入。
- 不实现代码分块、压缩、虚拟化、`content-visibility`、CSSOM 重写或全局 React/timer/rAF/observer patch。
- `lib/client.js` 只能由 `npm run build` 重新生成，禁止手改。
- 浏览器用例必须在安装版 DSH ASAR 环境运行，不得把缺依赖造成的 skip 当作通过。
- 本轮仅生成文档；执行、提交、合并、推送、安装或发布须依据后续用户授权，不能从计划里的命令推定授权。

---

## 1. 本计划的 PASS 与 HOLD 含义

前置：[总索引](2026-12-13-codex-performance-followup-index.md) 与 [规格修正 3.1](../specs/2026-12-13-codex-performance-followup-design.md)。

**当前可以完成：**特征测试、兼容回归、5k/300 workload、五次计时、公开合同证据和门禁决策。它们本来就应在当前 HEAD 通过，不虚构“旧版红、新版绿”。

**当前不能批准执行：**把 `if (keyedMode && sameOrder...) return` 前移到 `nodeSourceMissing/turnSourceMissing` 之前；永久相信一次 duck typing；只根据 Host rc.5 release 或主题 DOM marker 永久跳过能力检查。它们会使 `same-reference capability downgrade` 旧测试失败。

此计划不生成仅测试能启用的产品 option。产品函数仍 `createSummaryFactsProjector(chatSource)`，`useSummaryFacts(source)` 调用不变。不能用测到的计数去弱化兼容要求。

### 1.1 触发条件与真实宿主发布节奏（根因自检补充）

本计划量化的是 **projector 有订阅时，每次同结构 root publication 的能力核验**，不是每个 token、每个 node publication 或全会话后台的持续扫描。`SessionSummarySeat` 仅对当前 mounted session 渲染；`src/session-summary.js:1465–1484,1528` 的 `wantsOpen && display` 才挂载 Content/facts，最后 listener 退出会清 root/keyed subscriptions（`618–645`）。初始 open store 的 false 会被设置值覆盖，不能据此推定用户实际开关状态。

新鲜安装包 `0.2.2-rc.5` 的 `dsh-client-ui-chat/src/client/conversation-nodes/assistant.ts:332–336` 将部分事件标为 `none`、其他 live chunk 标为 `animation-frame`；`dsh-client-ui-conversation/src/client/conversation/assembly.ts:141–157` 对该类更新跨三次 rAF 合批，`183–185` 仅 changed 时发布 bound snapshot。target source 订阅这个 snapshot（`83–88`）。因此“每 token 必定 root publish”不是事实，本轮也没有采集真实 live cadence。宿主已激活 target 的 session-lifetime projection 与摘要自身 listener 生命周期是不同层次。

[根因自检报告](2026-12-13-codex-performance-plan-self-check.md) 保存安装包身份、完整源码链和可复跑证据。B1 同时加入 node-only 配对，防止把已经实现的按 key 优化再报为新问题。

## 2. 精确范围

- **Read：**`src/session-summary.js:343–652`；能力扫描 `537–566`，`update:575–613`，懒订阅/最后 listener 释放 `616–652`。
- **Modify：**`scripts/test-client.mjs` 的 summary projector 测试附近（原 `15165–15726`）。
- **Read/保持：**旧规格 `docs/superpowers/specs/2026-12-11-codex-runtime-performance-governance-design.md:267` 及旧 same-reference downgrade 回归（原 `15312–15318`）。
- **Create：**执行时的 `docs/superpowers/specs/2026-12-13-codex-summary-contract-decision.md`。
- **不改：**`src/session-summary.js`、Forge follow、宿主、manifest、slot Definition、release 标记。

`order/turnOrder` 引用变化时现有 reconcile 仍会构造 Set、索引、全遍历；`build()` 会排序贡献。后续即便解锁同引用 token O(1)，也不能称所有摘要更新 O(delta)。

## 3. Task B1：可重复的线性扫描 workload

**Files:** Modify `scripts/test-client.mjs`；Read `lib/client.js`；Generate 仅按现有 build。

**Interfaces:**
- Consumes `loadClientExports('collectSummaryChatFacts, createSummaryFactsProjector')`。
- Produces `summaryProjectorAuditFixture(nodeCount=6,turnCount=2)`；`publish()` 保留结构/reader 引用，`resetCalls()` 排除初始化，计数不包含构造/首订阅；workload 唯一诊断 `{case:'summary',elapsedMs,counts}`；另一个配对测试不发 diagnostic，比较实际 assistant node 更新有/无 root 与相关 node-only。

- [ ] **Step 1：增加以下完整 fixture 和 workload。**

```js
const summaryAuditPlain = value => JSON.parse(JSON.stringify(value));

function summaryProjectorAuditFixture(nodeCount = 6, turnCount = 2) {
  const observable = initial => {
    let value = initial;
    const listeners = new Set();
    return {
      getSnapshot: () => value,
      subscribe(listener) { listeners.add(listener); return () => listeners.delete(listener); },
      set(next) { value = next; for (const listener of [...listeners]) listener(); },
      count: () => listeners.size
    };
  };
  const calls = { nodeGet: 0, nodeSource: 0, nodeValues: 0,
    turnGet: 0, turnValues: 0, turnSource: 0 };
  const nodeRows = new Map(), nodeSources = new Map(), nodeOverrides = new Map();
  const turnRows = new Map(), turnSources = new Map();
  const addNode = node => {
    nodeRows.set(node.key, node);
    const source = observable(node);
    nodeSources.set(node.key, source);
    return source;
  };
  const addTurn = (turn, value) => {
    const source = observable(value);
    turnSources.set(turn, source);
    turnRows.set(turn, { data: {
      get: key => key === 'deliverables' ? source.getSnapshot() : undefined,
      source: key => { calls.turnSource++; return key === 'deliverables' ? source : undefined; }
    } });
    return source;
  };
  for (let i = 0; i < nodeCount; i++) addNode(i % 3 === 0 ? {
    key: 'n' + i, kind: 'assistant-step', anchorSeq: i, data: { blocks: [] }
  } : {
    key: 'n' + i, kind: 'user', anchorSeq: i, data: { content: [{
      type: 'file', attachment: { attachmentId: 'n' + i, name: 'n' + i + '.txt' }
    }] }
  });
  for (let turn = 1; turn <= turnCount; turn++) addTurn(turn, {
    presented: [{ path: 'out/' + turn + '.md', seq: turn, index: 0 }],
    changes: { seq: turn }
  });
  const nodes = {
    get(key) { calls.nodeGet++; return nodeRows.get(key); },
    source(key) { calls.nodeSource++; return nodeOverrides.has(key) ? nodeOverrides.get(key) : nodeSources.get(key); },
    values() { calls.nodeValues++; return [...nodeRows.values()]; }
  };
  const turns = {
    get(turn) { calls.turnGet++; return turnRows.get(turn); },
    values() { calls.turnValues++; return [...turnRows.values()]; }
  };
  const root = observable({ order: [...nodeRows.keys()], nodes,
    timeline: { turnOrder: [...turnRows.keys()], turns } });
  return { root, nodes, turns, nodeRows, nodeSources, nodeOverrides, turnRows,
    turnSources, calls, addNode, addTurn,
    publish(patch = {}) { root.set({ ...root.getSnapshot(), ...patch }); },
    resetCalls() { for (const key of Object.keys(calls)) calls[key] = 0; } };
}

test('summary capability workload records root scan cost', async t => {
  const { createSummaryFactsProjector } = await loadClientExports('createSummaryFactsProjector');
  const f = summaryProjectorAuditFixture(5000, 300);
  const projector = createSummaryFactsProjector(f.root);
  let notifications = 0;
  const off = projector.subscribe(() => notifications++);
  try {
    const before = projector.getSnapshot();
    f.resetCalls();
    const start = performance.now();
    for (let i = 0; i < 200; i++) f.publish();
    const elapsedMs = performance.now() - start;
    assert.deepEqual(f.calls, { nodeGet: 1000000, nodeSource: 666600, nodeValues: 0,
      turnGet: 0, turnValues: 200, turnSource: 60000 });
    assert.equal(projector.getSnapshot(), before);
    assert.equal(notifications, 0);
    t.diagnostic('[dsc-perf] ' + JSON.stringify({ case: 'summary', elapsedMs,
      counts: { nodes: 5000, turns: 300, publications: 200, notifications, ...f.calls } }));
  } finally { off(); projector.dispose(); }
  assert.equal(f.root.count(), 0);
});

test('summary capability separates root from node-only updates', async () => {
  const { createSummaryFactsProjector } = await loadClientExports('createSummaryFactsProjector');
  for (const mode of ['assistant-node-only', 'assistant-with-root', 'relevant-node-only']) {
    const f = summaryProjectorAuditFixture(5000, 300);
    const projector = createSummaryFactsProjector(f.root);
    let notifications = 0;
    const off = projector.subscribe(() => notifications++);
    try {
      const before = projector.getSnapshot();
      f.resetCalls();
      for (let i = 0; i < 200; i++) {
        const key = mode === 'relevant-node-only' ? 'n1' : 'n0';
        const value = f.nodeRows.get(key);
        const next = key === 'n0'
          ? { ...value, data: { blocks: [{ kind: 'text', text: 'token ' + i }] } }
          : { ...value, token: i };
        f.nodeRows.set(key, next);
        f.nodeSources.get(key).set(next);
        if (mode === 'assistant-with-root') f.publish();
      }
      const expected = mode === 'assistant-with-root'
        ? { nodeGet: 1000000, nodeSource: 666600, nodeValues: 0,
            turnGet: 0, turnValues: 200, turnSource: 60000 }
        : { nodeGet: mode === 'relevant-node-only' ? 200 : 0,
            nodeSource: 0, nodeValues: 0, turnGet: 0, turnValues: 0, turnSource: 0 };
      assert.deepEqual(f.calls, expected, mode);
      assert.equal(projector.getSnapshot(), before, mode);
      assert.equal(notifications, 0, mode);
    } finally { off(); projector.dispose(); }
    assert.equal(f.root.count(), 0, mode);
    for (const source of [...f.nodeSources.values(), ...f.turnSources.values()]) {
      assert.equal(source.count(), 0, mode + ': release keyed listeners');
    }
  }
});
```

这项是当前算法的 characterization，不是将线性扫描固化为理想设计。未来可信门禁解除，另一个新设计必须显式把该断言改为新性能合同，不能静默换掉本次证据。

- [ ] **Step 2：build、当前工作量断言绿。**

```bash
npm run build
node --test --test-name-pattern='^summary capability (workload records root scan cost|separates root from node-only updates)$' scripts/test-client.mjs
node scripts/bench-runtime-performance.mjs summary .investigation/perf-followup/summary-before.json
```

预期2 pass/0 fail/0 skip、counts如代码；runner仍只选择唯一 workload，配对测试不改变其证据格式。assistant-node-only 的能力读取为0；relevant-node-only 只读200次单节点，证明根因在 root 路径，不是所有 token/node 更新。elapsed 不要求等于审计43.07 ms。fixture本次使用2/3 user node，与原审计 user/tool混合的总相关数相同，但不能声称字节级相同 workload 或把两者毫秒直接比较；只在本次保存的同一 fixture before/after 间比较。

- [ ] **Step 3：审查后独立提交。**

```bash
git add scripts/test-client.mjs
git commit -m "test: characterize summary root capability scan cost"
```

## 4. Task B2：同引用降级、结构与资源合同

**Files:** Modify `scripts/test-client.mjs`；产品零改动。

**Interfaces:** Consumes B1 fixture 和 full oracle；Produces 三项兼容回归（Node downgrade、Turn downgrade、结构/lifecycle）。原四类 summary facts projector、malformed/fallback/lifecycle 测试必须继续运行。

- [ ] **Step 1：加入三个完整测试。**

```js
test('summary projector audit detects same-reference node source downgrade', async () => {
  const { collectSummaryChatFacts, createSummaryFactsProjector } =
    await loadClientExports('collectSummaryChatFacts, createSummaryFactsProjector');
  const f = summaryProjectorAuditFixture();
  const projector = createSummaryFactsProjector(f.root);
  const off = projector.subscribe(() => {});
  try {
    const before = f.root.getSnapshot();
    f.nodeRows.set('n1', { ...f.nodeRows.get('n1'), data: { content: [] } });
    f.nodeOverrides.set('n1', { getSnapshot: () => f.nodeRows.get('n1') });
    f.publish();
    assert.equal(f.root.getSnapshot().order, before.order);
    assert.equal(f.root.getSnapshot().timeline.turnOrder, before.timeline.turnOrder);
    assert.deepEqual(summaryAuditPlain(projector.getSnapshot()),
      summaryAuditPlain(collectSummaryChatFacts(f.root.getSnapshot())));
    for (const s of [...f.nodeSources.values(), ...f.turnSources.values()]) assert.equal(s.count(), 0);
  } finally { off(); projector.dispose(); }
  assert.equal(f.root.count(), 0);
});

test('summary projector audit detects same-reference turn source downgrade', async () => {
  const { collectSummaryChatFacts, createSummaryFactsProjector } =
    await loadClientExports('collectSummaryChatFacts, createSummaryFactsProjector');
  const f = summaryProjectorAuditFixture();
  const projector = createSummaryFactsProjector(f.root);
  const off = projector.subscribe(() => {});
  try {
    const before = f.root.getSnapshot();
    const replacement = { presented: [{ path: 'fallback/new.md', seq: 99, index: 0 }], changes: { seq: 100 } };
    f.turnRows.set(1, { data: { get: key => key === 'deliverables' ? replacement : undefined } });
    f.publish();
    assert.equal(f.root.getSnapshot().order, before.order);
    assert.equal(f.root.getSnapshot().timeline.turnOrder, before.timeline.turnOrder);
    assert.deepEqual(summaryAuditPlain(projector.getSnapshot()),
      summaryAuditPlain(collectSummaryChatFacts(f.root.getSnapshot())));
    for (const s of [...f.nodeSources.values(), ...f.turnSources.values()]) assert.equal(s.count(), 0);
  } finally { off(); projector.dispose(); }
  assert.equal(f.root.count(), 0);
});

test('summary projector audit preserves structural facts and subscription lifecycle', async () => {
  const { collectSummaryChatFacts, createSummaryFactsProjector } =
    await loadClientExports('collectSummaryChatFacts, createSummaryFactsProjector');
  const f = summaryProjectorAuditFixture();
  const projector = createSummaryFactsProjector(f.root);
  assert.equal(f.root.count(), 0);
  const initial = projector.getSnapshot();
  const off = projector.subscribe(() => {});
  try {
    assert.equal(projector.getSnapshot(), initial);
    const addedNode = f.addNode({ key: 'added', kind: 'steering', anchorSeq: 99,
      data: { content: [{ type: 'image', attachment: { attachmentId: 'added-image', name: 'image.png' } }] } });
    const addedTurn = f.addTurn(3, { presented: [{ path: 'out/added.md', seq: 9, index: 0 }], changes: { seq: 12 } });
    f.publish({ order: [...f.nodeRows.keys()], timeline: { turnOrder: [...f.turnRows.keys()], turns: f.turns } });
    assert.deepEqual(summaryAuditPlain(projector.getSnapshot()),
      summaryAuditPlain(collectSummaryChatFacts(f.root.getSnapshot())));
    assert.equal(addedNode.count(), 1);
    assert.equal(addedTurn.count(), 1);
    assert.equal(f.nodeSources.get('n0').count(), 0);
    f.nodeRows.delete('added'); f.turnRows.delete(3);
    f.publish({ order: [...f.nodeRows.keys()], timeline: { turnOrder: [...f.turnRows.keys()], turns: f.turns } });
    assert.equal(addedNode.count(), 0); assert.equal(addedTurn.count(), 0);
    assert.deepEqual(summaryAuditPlain(projector.getSnapshot()),
      summaryAuditPlain(collectSummaryChatFacts(f.root.getSnapshot())));
  } finally { off(); }
  assert.equal(f.root.count(), 0);
  const offAgain = projector.subscribe(() => {});
  f.root.set(undefined);
  for (const s of [...f.nodeSources.values(), ...f.turnSources.values()]) assert.equal(s.count(), 0);
  assert.deepEqual(summaryAuditPlain(projector.getSnapshot()), summaryAuditPlain(collectSummaryChatFacts(undefined)));
  offAgain(); projector.dispose();
  assert.equal(f.root.count(), 0);
});
```

- [ ] **Step 2：当前产品绿，不能删旧降级测试。**

```bash
npm run build
node --test --test-name-pattern='^summary (projector audit|capability workload)' scripts/test-client.mjs
node --test --test-name-pattern='summary (facts projector|source fallback|projector tolerates|lifecycle|projector audit|capability workload)' scripts/test-client.mjs
```

第一命令选中新增4项，预期4 pass/0 fail/0 skip；第二覆盖现有7项+新4项，若代码无其他新增相关用例则11项，执行时记录实际计数。它们是特征/合同测试，不强造 RED 步骤。禁止将同引用早退前移来证明“性能达标”；这种改法将使新旧 Node/Turn downgrade 回归失败，正是门禁所阻止的回归。

- [ ] **Step 3：审查后提交合同测试。**

```bash
git add scripts/test-client.mjs
git commit -m "test: lock summary downgrade and source lifecycle contracts"
```

## 5. Task B3：公开合同/target 来源门禁决策

**Files:** Read installed ASAR members；Create `docs/superpowers/specs/2026-12-13-codex-summary-contract-decision.md`；Read `src/client.js:2825`、`SessionSummaryContent:1158–1167`；不改源。

**Interfaces:** Consumes 官方合同、现有 regression 和用户兼容要求；Produces `HOLD` 决策或必须重新发起设计的证据。

- [ ] **Step 1：核验以下公开路径与含义，记录安装包 version/hash，不提交官方源码副本。**ASAR可用现有 `openModelPickerAsar()`（`test-client.mjs:2367`）或 `openInstalledHost()`（`test-host-signatures.mjs`）只读解析，禁止误用缓存 `.investigation/host-chat-src` 代替安装版权威。

| ASAR 内 member（前缀 `dsh/node_modules/@deepseek-ai/`） | 已核验证据 |
|---|---|
| `dsh-client-ui-chat/src/client/contract/snapshot.ts:32–37,110–118` | immutable order + stable live keyed readers；source identity stable |
| `dsh-client-ui-conversation/src/client/contract/conversation.ts:37–52,104–112,282–285` | Turn data keyed source 稳定；timeline结构引用 |
| `dsh-client-modules/README.md:49–51` | release由version与commit共同标识 |
| `dsh-client-modules/src/client/manifest.ts:85–99,135–145,433–439` | `ctx.modules.manifest.release` 真实公开；只有Host release，不证明Definition owner |
| `dsh-client-ui-conversation/src/client/contract/conversation.ts:316–333` | Definition只有target/toolCallFocus/create/isActive，无owner/capability |
| `dsh-client-ui-conversation/src/client/conversation/definition-registry.ts:17–23` | entries返回Definition，没有附加来源 |
| `dsh-client-ui-chat/src/client/conversation-nodes/chat-snapshot-builder.ts:1231–1244` | 内部chatViewDefinition；`client/index.ts:1–69` 不公开导出它 |

- [ ] **Step 2：以以下正文写 decision record。**允许补充真实安装包哈希/定位结果，但不把未取得的证据写成存在。

```markdown
# 摘要 keyed source 信任门禁决策

日期：2026-12-13。状态：HOLD，生产 projector 不变。

官方 Chat/Turn contract 约定 identity-stable source，但公开 ConversationViewDefinition 没有 provider provenance/capability。Host release、module graph 中含官方 Chat 包、registry 中有 chat target、一次 source duck typing 成功，均不足以证明当前 binding 持续由官方 builder 提供。

旧规格要求未知/旧 target 同结构引用下能力降级仍需检测；本次保留原测试，并增加 Node/Turn 降级和结构资源回归。计数工作负载确认 O(N+T) root 检查且 facts 无通知；该成本尚未修复。

禁止：只搬早退、增加测试专用永久trust开关、读取私有builder实现、以DOM主题marker识别source来源、删除同引用降级断言。

解除HOLD只有两种方式：取得公开、可廉价验证且可撤销的target provider能力/身份合同；或用户明确批准改变旧/第三方target兼容要求并另行评审新设计。两者都需要新的规格确认，不是当前计划隐含授权。

本次独立交付为测量、兼容合同和门禁记录，不宣称生产token路径O(1)。结构变化时reconcile/build仍可能全扫描/排序，不宣称全摘要O(delta)。
```

- [ ] **Step 3：保存 after/回归记录。**

```bash
node scripts/bench-runtime-performance.mjs summary .investigation/perf-followup/summary-after.json
git diff --check
git diff -- src/session-summary.js
```

预期产品diff空，before/after工作量相同；耗时自然波动不是优化收益。在总证据填「B诊断/合同PASS；产品优化HOLD」。

- [ ] **Step 4：审查后提交记录。**

```bash
git add docs/superpowers/specs/2026-12-13-codex-summary-contract-decision.md
git commit -m "docs: record summary fast-path provenance gate"
```

## 6. 未来解锁时的审查清单（非当前执行任务）

公开 gate 必须绑定实际 target Definition/binding，可在替换、卸载、capability撤销时同步失效；仅有release不够。获批新设计还必须覆盖 reader family/get/source/values 身份替换、结构引用变更、首次绑定/empty/reset、完整单次fallback发布、resource disposal与事实顺序；只有新合同内可信路径可要求same-ref 0次Node/Turn能力读取。找不到公开依据就继续HOLD，不在本次提交留下半成品policy API。
