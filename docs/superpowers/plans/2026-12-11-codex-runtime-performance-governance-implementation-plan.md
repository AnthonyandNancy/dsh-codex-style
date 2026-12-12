# Codex 运行时性能治理 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 在完全保留现有动画、交互、样式、界面、焦点、滚动和原生调用的前提下，减少重复 DOM 观察、隐藏表面常驻订阅、无关快照重渲染、摘要全量重算、图片批注全局失效和每行标题测量。

**Architecture:** 先用一个 body MutationBus 合并正文观察者，并用稳定派生源把“上游更新”与“React 是否重渲染”分离；再把侧栏状态、通知未读、摘要 facts 和图片批注 revision 改成按需/按 key 的投影。所有隐藏表面采用“暂停订阅但保留 DOM 与本地状态”，恢复时读取当前快照，不卸载、不重建、不改变视觉。

**Tech Stack:** Node.js ≥20、CommonJS 客户端工厂、React `useSyncExternalStore`、Cordis slots、原生 MutationObserver/ResizeObserver、Node `node:test`、Playwright/Chromium。

## Global Constraints

- 不修改任何 CSS 文件、CSS 文本、动画 keyframes、transition、时长、缓动或 `prefers-reduced-motion` 行为。
- 不修改可见 DOM 顺序、class、文案、ARIA、焦点顺序、滚动位置或快捷键。
- 不新增 loading、骨架屏、错误提示或任何用户可见状态。
- 不卸载侧栏树；隐藏时只暂停外部订阅和测量，保留 DOM、本地展开状态、滚动和焦点容器。
- 不改变宿主动作调用次数、参数、顺序或错误路径。
- 不新增运行时依赖，不修改 DSH、profile、安装包、`engines.dsh` 或 `cordis.patch.yml`。
- 不修改搜索窗口的 `SidebarSearchWindow`、`searchWindowProjection`、键盘/焦点/目录投影行为；只运行现有 10 项回归。
- 不修改 `useSummaryChanges` 的 Forge live follow、localDiff fallback、关闭/重连/stale-diff 清理语义；摘要优化只替换 Chat facts 推导。
- 不实现代码分块、压缩、虚拟化或 `content-visibility`；P3/P4 由规格单独决策。
- 不以测试专用产品分支放行行为差异。
- 每个任务先写失败测试，再实现最小改动，再跑任务测试；最后跑全量 `npm test`。
- 浏览器用例必须在安装版 DSH ASAR 环境运行，不得跳过。
- `lib/client.js` 只能由 `npm run build` 重新生成，禁止手改。
- 执行阶段每个任务提交一次；不合并、不推送、不发布，除非用户另行确认。
- 本计划代码审计基线为 `93c8ac8`，实际执行起点为 `BASE=5848b2f`（该提交只包含本次规格与计划修订）。若执行时分支起点再次前进，先把本计划中的 `BASE=5848b2f` 替换为实际起点并在执行记录中写明。若工作区已有发布/版本变更，先按用户要求提交或隔离，不得把无关改动混入性能提交。

## 审计基线

- 当前代码基线：`main` @ `93c8ac8`，版本 `0.5.16`。
- 执行前必须确认工作区干净，当前代码审计基线为 `93c8ac8`，实施分支起点为 `5848b2f`；若起点再次前进，替换计划中的 `BASE` 后执行。发布版本号以执行时 `package.json` 为准。
- `lib/client.js`：1,033,097 字节，gzip 约 254 KiB。
- 当前桌面 Chromium 合成夹具：解析/注册中位数约 10.5 ms，工厂物化约 2.0 ms。
- 源码 22 个 MutationObserver 创建点、12 个 ResizeObserver 创建点。
- 典型会话仍有 4 个观察 `document.body` 子树的 MutationObserver，另有 1 个观察 body childList。
- 每个 `ThreadTitle` 创建一个 ResizeObserver、观察两个节点。
- 当前正文观察/平滑/折叠/工作步骤回归 27/27 通过，0 跳过；侧栏/搜索/通知回归 34/34、摘要生命周期回归 18/18 通过。
- 会话摘要关闭时已卸载内容并中止作用域；本计划不改变该语义。
- 图片批注任意 store 写入都会触发全局 `bump()`。

## File Structure

| 文件 | 责任 | 本计划中的变化 |
| --- | --- | --- |
| `src/body.js` | 正文观察、平滑、折叠、工具/思考标题 | 新增 MutationBus，四个 body 订阅者改为共享 bus |
| `src/client.js` | 主壳、侧栏树、标题、输入区 | 新增派生/门控源；侧栏行状态选择；隐藏订阅门控；标题共享测量总线 |
| `src/chrome.js` | 侧栏、导航、搜索窗口与通知面板呈现 | 仅通知未读/完整列表拆分；搜索窗口不改，只回归 |
| `src/session-summary.js` | 会话摘要数据与 UI | 新增增量 facts projector（含 workspaceChange），移除 SessionSummaryContent 的 Chat 根快照全量重算；Forge follow 不变 |
| `src/image-annotations.js` | 图片批注 store | 全局变更通知携带 key，保持旧订阅兼容 |
| `src/image-annotations-integration.js` | 图片批注运行时与 UI | 按 key 失效，拆分每图子组件，保留 DOM 结构 |
| `scripts/test-client.mjs` | 主客户端单测/浏览器回归 | 新增 bus、derived source、通知、侧栏标题、摘要、图片 keyed 测试 |
| `scripts/test-body-smoothing.mjs` | 正文平滑回归 | bus 接入后确认该文件 19 项继续通过；四个正文文件合计 27 项 |
| `scripts/test-body-reasoning.mjs` | 思考观察回归 | bus 接入后确认思考更新仍不进正文揭示 |
| `scripts/test-body-message-fold.mjs` | 用户消息折叠回归 | bus 接入后确认折叠行为 |
| `scripts/test-body-work-steps.mjs` | 工具/回合展开回归 | bus 接入后确认展开动画 |
| `scripts/test-image-annotations-integration.mjs` | 图片批注集成回归 | 仅运行现有测试，不修改；keyed revision 单测放在 `test-client.mjs` |
| `scripts/test-client.mjs::SidebarSearchWindow` | 搜索窗口隔离/键盘/焦点/大目录回归 | 不修改搜索窗口，只确保通知/侧栏改动不破坏现有 10 项 |
| `lib/client.js` | 构建产物 | 由 `npm run build` 生成 |

---

### Task 1: 合并正文 MutationObserver

**Files:**
- Modify: `src/body.js`
- Test: `scripts/test-client.mjs`
- Generated: `lib/client.js`

**Interfaces:**
- Produces: `createMutationBus(root, options) -> { subscribe(spec), dispose() } | null`
- `spec`: `{ types: readonly ('childList'|'characterData'|'attributes')[], attributes?: readonly string[], onRecords(records), onSuspend?(), onResume?() }`
- `subscribe(spec)` returns an unsubscribe function.
- `createMutationBus` accepts injected `MutationObserver` and `document` for tests.
- Consumes: no earlier task interfaces.
- Later tasks rely only on the existing body behavior, not on bus internals.

- [ ] **Step 1: Write the failing bus test**

Append to `scripts/test-client.mjs`:

```js
test('runtime mutation bus merges body observers and isolates subscribers', async () => {
  const { createMutationBus } = await loadClientExports(
    'createMutationBus: typeof createMutationBus === "function" ? createMutationBus : undefined'
  );
  assert.equal(typeof createMutationBus, 'function', 'missing createMutationBus');
  const observers = [];
  const visibility = new Set();
  class FakeObserver {
    constructor(callback) { this.callback = callback; this.options = null; this.disconnects = 0; observers.push(this); }
    observe(root, options) { this.root = root; this.options = options; }
    disconnect() { this.disconnects += 1; }
  }
  const doc = {
    visibilityState: 'visible',
    addEventListener(name, listener) { if (name === 'visibilitychange') visibility.add(listener); },
    removeEventListener(name, listener) { if (name === 'visibilitychange') visibility.delete(listener); }
  };
  const root = {};
  const bus = createMutationBus(root, { MutationObserver: FakeObserver, document: doc });
  assert.ok(bus);
  const calls = [];
  const offA = bus.subscribe({
    types: ['childList'],
    onRecords(records) { calls.push(['a', records.length]); },
    onSuspend() { calls.push(['a-suspend']); },
    onResume() { calls.push(['a-resume']); }
  });
  const offB = bus.subscribe({
    types: ['attributes'],
    attributes: ['data-streaming'],
    onRecords(records) { calls.push(['b', records.length]); }
  });
  const offBoom = bus.subscribe({
    types: ['childList'],
    onRecords() { throw new Error('fixture subscriber failed'); }
  });
  assert.equal(observers.length, 1, 'all subscribers must share one observer');
  assert.deepEqual(observers[0].options.attributeFilter.includes('data-streaming'), true);
  assert.deepEqual(observers[0].options.attributeFilter.includes('data-process-activity'), true);
  assert.deepEqual(observers[0].options.attributeFilter.includes('data-chat-flow-kind'), true);
  observers[0].callback([
    { type: 'attributes', attributeName: 'data-streaming' },
    { type: 'childList', attributeName: null },
    { type: 'attributes', attributeName: 'hidden' }
  ]);
  assert.deepEqual(calls, [['a', 1], ['b', 1]],
    'callbacks run in subscriber registration order regardless of record order');
  doc.visibilityState = 'hidden';
  for (const listener of [...visibility]) listener();
  assert.ok(observers[0].disconnects >= 1, 'hidden page must disconnect the shared observer');
  doc.visibilityState = 'visible';
  for (const listener of [...visibility]) listener();
  assert.equal(calls.at(-1)[0], 'a-resume', 'resume fires in subscriber order');
  offA();
  offB();
  offBoom();
  assert.equal(visibility.size, 0, 'last unsubscribe must remove the visibility listener');
  const offC = bus.subscribe({ types: ['childList'], onRecords() {} });
  assert.equal(visibility.size, 1, 'a new subscriber must restore visibility listening');
  offC();
  assert.equal(visibility.size, 0);
  bus.dispose();
});
```

Add the integration-level observer-count test immediately after the bus test:

```js
test('mountCodexBody installs one body mutation observer', async () => {
  const mutationObservers = [];
  class FakeMutationObserver {
    constructor(callback) { this.callback = callback; this.disconnects = 0; mutationObservers.push(this); }
    observe(root, options) { this.root = root; this.options = options; }
    disconnect() { this.disconnects += 1; }
  }
  class FakeResizeObserver {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
  const body = {
    setAttribute() {}, removeAttribute() {},
    addEventListener() {}, removeEventListener() {},
    hasAttribute() { return false; }
  };
  const document = {
    visibilityState: 'visible',
    body,
    head: { appendChild() {} },
    createElement() { return { dataset: {}, textContent: '', remove() {} }; },
    querySelectorAll() { return []; },
    addEventListener() {}, removeEventListener() {}
  };
  const media = { matches: false, addEventListener() {}, removeEventListener() {} };
  const window = { matchMedia: () => media, addEventListener() {}, removeEventListener() {} };
  const disposers = [];
  const slots = {
    inject(name, callback) { callback(); },
    entries() { return [{ options: { key: 'turn-process', priority: 0 } }]; },
    register() { return () => {}; }
  };
  const ctx = {
    slots,
    effect(callback) {
      const disposer = callback();
      if (typeof disposer === 'function') disposers.push(disposer);
    }
  };
  const { mountCodexBody } = await loadClientExports(
    'mountCodexBody: typeof mountCodexBody === "function" ? mountCodexBody : undefined',
    {
      MutationObserver: FakeMutationObserver,
      ResizeObserver: FakeResizeObserver,
      document,
      window,
      performance: { now: () => 0 },
      requestAnimationFrame: () => 1,
      cancelAnimationFrame: () => {}
    }
  );
  assert.equal(typeof mountCodexBody, 'function');
  mountCodexBody(ctx);
  assert.equal(mutationObservers.length, 1, 'one body observer must serve all body effects');
  for (const dispose of disposers.reverse()) dispose();
  assert.ok(mutationObservers[0].disconnects >= 1, 'body observer must disconnect on cleanup');
});
```

- [ ] **Step 2: Run the tests to verify they fail**

```bash
npm run build
node --test --test-name-pattern='runtime mutation bus|mountCodexBody installs one body mutation observer' scripts/test-client.mjs
```

Expected: the bus test FAILS because `createMutationBus` is not a function; the integration test FAILS because the current body mounts create multiple MutationObserver instances.

- [ ] **Step 3: Implement the bus in `src/body.js`**

Add near the top-level body constants, before `mountBodySmoothing`:

```js
const BODY_MUTATION_ATTRIBUTES = Object.freeze([
  'data-streaming',
  'data-conversation-session',
  'data-ds-dark-theme',
  'hidden',
  'data-process-activity',
  'data-shimmer',
  'data-state',
  'aria-expanded',
  'data-chat-flow-kind',
  'data-submission-echo',
  'data-message-bubble'
]);

function createMutationBus(root, options = {}) {
  const Observer = options.MutationObserver || globalThis.MutationObserver;
  const doc = options.document || root?.ownerDocument || globalThis.document;
  if (!root || typeof Observer !== 'function') return null;

  const subscribers = new Set();
  let observer = null;
  let connected = false;
  let listening = false;
  let disposed = false;

  const report = (label, error) => {
    console.error('[codex-style] ' + label + ' failed', error);
  };

  const deliver = records => {
    if (disposed || !records.length) return;
    for (const subscriber of subscribers) {
      const selected = [];
      for (const record of records) {
        if (!subscriber.types.has(record.type)) continue;
        if (record.type === 'attributes' && subscriber.attributes &&
            !subscriber.attributes.has(record.attributeName)) continue;
        selected.push(record);
      }
      if (!selected.length) continue;
      try { subscriber.onRecords(selected); } catch (error) { report('mutation subscriber', error); }
    }
  };

  const connect = () => {
    if (disposed || connected || !subscribers.size || doc?.visibilityState === 'hidden') return;
    observer ??= new Observer(deliver);
    observer.observe(root, {
      childList: true,
      subtree: true,
      characterData: true,
      attributes: true,
      attributeFilter: BODY_MUTATION_ATTRIBUTES
    });
    connected = true;
  };

  const disconnect = () => {
    if (!connected) return;
    observer?.disconnect();
    connected = false;
  };

  const onVisibility = () => {
    if (disposed) return;
    if (doc?.visibilityState === 'hidden') {
      for (const subscriber of subscribers) {
        try { subscriber.onSuspend?.(); } catch (error) { report('mutation suspend', error); }
      }
      disconnect();
      return;
    }
    connect();
    for (const subscriber of subscribers) {
      try { subscriber.onResume?.(); } catch (error) { report('mutation resume', error); }
    }
  };

  const listen = () => {
    if (disposed || listening) return;
    doc?.addEventListener?.('visibilitychange', onVisibility);
    listening = true;
  };
  const unlisten = () => {
    if (!listening) return;
    doc?.removeEventListener?.('visibilitychange', onVisibility);
    listening = false;
  };

  return {
    subscribe(spec) {
      if (disposed) return () => {};
      const subscriber = {
        types: new Set(spec.types || ['childList']),
        attributes: Array.isArray(spec.attributes) ? new Set(spec.attributes) : null,
        onRecords: spec.onRecords,
        onSuspend: spec.onSuspend,
        onResume: spec.onResume
      };
      if (!subscribers.size) listen();
      subscribers.add(subscriber);
      connect();
      return () => {
        subscribers.delete(subscriber);
        if (!subscribers.size) {
          disconnect();
          unlisten();
        }
      };
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      subscribers.clear();
      disconnect();
      observer = null;
      unlisten();
    }
  };
}
```

- [ ] **Step 4: Run the bus test to verify it passes**

```bash
npm run build
node --test --test-name-pattern='runtime mutation bus|mountCodexBody installs one body mutation observer' scripts/test-client.mjs
```

Expected: PASS with 2 tests.

- [ ] **Step 5: Refactor `mountBodySmoothing` to accept an optional bus**

Replace its own observer creation and visibility listener with the bus subscription. The exact changed shape is:

```js
function mountBodySmoothing(bus) {
  if (typeof MutationObserver !== 'function' || typeof requestAnimationFrame !== 'function') return () => {};
  const ownBus = bus ?? createMutationBus(document.body);
  if (!ownBus) return () => {};
  // ...all existing state declarations stay unchanged...

  const suspend = () => {
    releaseAll();
    if (frame) { cancelAnimationFrame(frame); frame = 0; }
    cancelWake();
  };
  const resume = () => {
    syncStates(false, true);
    schedule();
  };

  // Existing observer callback stays byte-for-byte equivalent.
  const onRecords = records => {
    // KEEP: move the current MutationObserver callback body here without edits.
  };

  const offBus = ownBus.subscribe({
    types: ['childList', 'characterData', 'attributes'],
    attributes: ['data-streaming', 'data-conversation-session', 'data-ds-dark-theme', 'hidden'],
    onRecords,
    onSuspend: suspend,
    onResume: resume
  });

  // Keep the initial syncStates/schedule and window resize listener unchanged.
  syncStates(false, true);
  schedule();

  return () => {
    disposed = true;
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
    cancelWake();
    offBus();
    if (!bus) ownBus.dispose();
    if (sizeObserver) sizeObserver.disconnect();
    watchedViews.clear();
    window.removeEventListener('resize', onGeometry);
    releaseAll();
  };
}
```

Delete only the old `const observer = new MutationObserver(...)`, `observer.observe(...)`, `document.addEventListener('visibilitychange', onVisibility)`, and matching cleanup. Keep the old observer callback logic unchanged.

- [ ] **Step 6: Refactor the other three body subscribers**

In `mountBodyThinkingHeader(ctx, bus)`:

```js
  const ownBus = bus ?? createMutationBus(document.body);
  if (!ownBus) return () => {};
  const onResume = () => {
    for (const header of [...decorated]) {
      if (!header.isConnected || !header.matches(DSC_BODY_THINKING_HEADER)) forget(header);
    }
    scan(document);
  };
  const offBus = ownBus.subscribe({
    types: ['childList', 'characterData', 'attributes'],
    attributes: ['data-process-activity', 'data-shimmer'],
    onRecords: records => {
      // KEEP: move the current MutationObserver callback body here without edits.
    },
    onResume
  });
```

In `mountBodyToolEntrance(ctx, bus)`:

```js
  const ownBus = bus ?? createMutationBus(document.body);
  if (!ownBus) return () => {};
  const offBus = ownBus.subscribe({
    types: ['childList', 'attributes'],
    attributes: ['data-process-activity', 'data-shimmer', 'data-state', 'aria-expanded', 'data-conversation-session'],
    onRecords: records => {
      // KEEP: move the current MutationObserver callback body here without edits.
    },
    onSuspend: clearAll,
    onResume: clearAll
  });
```

In `mountBodyMessageFold(bus)`:

```js
  const ownBus = bus ?? createMutationBus(document.body);
  if (!ownBus) return () => {};
  const offBus = ownBus.subscribe({
    types: ['childList', 'attributes'],
    attributes: ['data-chat-flow-kind', 'data-submission-echo', 'data-message-bubble'],
    onRecords: records => {
      // KEEP: move the current MutationObserver callback body here without edits.
    },
    onResume: () => { sweep = true; schedule(); }
  });
```

Each cleanup must call `offBus()` and, only when `bus` was omitted, `ownBus.dispose()`. Remove only the old observer creation/observation and the old visibility listener that is now represented by suspend/resume.

- [ ] **Step 7: Create one bus in `mountCodexBody`**

```js
function mountCodexBody(ctx) {
  const bus = createMutationBus(document.body);
  ctx.effect(() => () => bus?.dispose(), 'codex-style: body mutation bus');
  ctx.effect(() => {
    document.body.setAttribute('data-dsc-codex-body', '');
    const style = document.createElement('style');
    style.dataset.dscCodexBody = '';
    style.textContent = BODY_CSS_TEXT;
    document.head.appendChild(style);
    return () => { style.remove(); document.body.removeAttribute('data-dsc-codex-body'); };
  }, 'codex-style: body stylesheet');
  ctx.effect(() => mountBodySmoothing(bus), 'codex-style: streaming text smoothing');
  ctx.effect(() => mountBodyExpansion(), 'codex-style: process expansion');
  ctx.effect(() => mountBodyThinkingHeader(ctx, bus), 'codex-style: thinking header summary');
  ctx.effect(() => mountBodyToolEntrance(ctx, bus), 'codex-style: tool title entrance');
  ctx.effect(() => mountBodyMessageFold(bus), 'codex-style: user message folding');
  // ...existing slot registration unchanged...
}
```

- [ ] **Step 8: Run the body regression suites**

```bash
npm run build
DSC_PLAYWRIGHT_PATH='D:/Develop/playwright-mcp/node_modules/playwright' \
CODEX_PLAYWRIGHT_MODULE='D:/Develop/playwright-mcp/node_modules/playwright' \
PLAYWRIGHT_MODULE='D:/Develop/playwright-mcp/node_modules/playwright' \
DSC_BROWSER_CHANNEL=chrome \
DSH_ASAR='D:/Program Files/DeepSeekHarness/resources/app.asar' \
node --test scripts/test-body-smoothing.mjs scripts/test-body-reasoning.mjs scripts/test-body-message-fold.mjs scripts/test-body-work-steps.mjs
```

Expected: 27 tests pass, 0 failed, 0 skipped.

- [ ] **Step 9: Commit**

```bash
git add src/body.js scripts/test-client.mjs lib/client.js
git commit -m "perf: merge body mutation observers"
```

---

### Task 2: 稳定派生源、通知未读与通知面板按需订阅

**Files:**
- Modify: `src/client.js`
- Modify: `src/chrome.js`
- Test: `scripts/test-client.mjs`
- Generated: `lib/client.js`

**Interfaces:**
- Produces: `createDerivedSource(source, select, equal = Object.is) -> { getSnapshot, subscribe }`
- Produces: `useDerivedSource(source, select, equal = Object.is) -> selected value`
- Produces: `useActiveSource(source, active) -> source snapshot`
- Produces: `useActiveDerivedSource(source, select, active, equal = Object.is) -> selected value`
- Produces: `NotificationPanelSeat({ source, store, ...panelProps })`, where `source` is the full notifications controller and `store` is its snapshot store.
- Consumes: existing source interface `{ getSnapshot(), subscribe(listener) }`; no Task 1 dependency.

- [ ] **Step 1: Write the failing derived-source test**

Append to `scripts/test-client.mjs`:

```js
test('runtime derived source publishes only selected changes and releases upstream', async () => {
  const { createDerivedSource } = await loadClientExports(
    'createDerivedSource: typeof createDerivedSource === "function" ? createDerivedSource : undefined'
  );
  assert.equal(typeof createDerivedSource, 'function', 'missing createDerivedSource');
  let value = 1;
  const upstream = new Set();
  const source = {
    getSnapshot: () => value,
    subscribe(listener) { upstream.add(listener); return () => upstream.delete(listener); }
  };
  const selected = createDerivedSource(source, snapshot => snapshot % 2);
  let notifications = 0;
  const off = selected.subscribe(() => { notifications += 1; });
  assert.equal(selected.getSnapshot(), 1);
  assert.equal(upstream.size, 1);
  value = 3;
  for (const listener of [...upstream]) listener();
  assert.equal(notifications, 0, 'same selected value must not notify');
  value = 4;
  for (const listener of [...upstream]) listener();
  assert.equal(notifications, 1, 'changed selected value notifies once');
  assert.equal(selected.getSnapshot(), 0);
  assert.equal(upstream.size, 1, 'one upstream subscription serves all listeners');
  const off2 = selected.subscribe(() => {});
  assert.equal(upstream.size, 1);
  off2();
  assert.equal(upstream.size, 1);
  off();
  assert.equal(upstream.size, 0, 'last listener releases upstream');
});
```

- [ ] **Step 2: Run the test to verify it fails**

```bash
npm run build
node --test --test-name-pattern='runtime derived source' scripts/test-client.mjs
```

Expected: FAIL because `createDerivedSource` is undefined.

- [ ] **Step 3: Implement `createDerivedSource` and `useDerivedSource` in `src/client.js`**

Add after `useSource`:

```js
function createDerivedSource(source, select, equal = Object.is) {
  let ready = false;
  let value;
  const listeners = new Set();
  let off;

  const read = () => {
    const next = select(source.getSnapshot());
    if (!ready || !equal(value, next)) {
      ready = true;
      value = next;
    }
    return value;
  };

  const notify = () => {
    for (const listener of [...listeners]) {
      try { listener(); } catch (error) { console.error('codex-style: derived source listener failed', error); }
    }
  };

  return {
    getSnapshot: read,
    subscribe(listener) {
      listeners.add(listener);
      if (listeners.size === 1) {
        off = source.subscribe(() => {
          const before = value;
          const after = read();
          if (after !== before) notify();
        });
      }
      return () => {
        listeners.delete(listener);
        if (listeners.size === 0 && off) {
          off();
          off = undefined;
        }
      };
    }
  };
}

function useDerivedSource(source, select, equal = Object.is) {
  const derived = useMemo(() => createDerivedSource(source, select, equal), [source, select, equal]);
  return useSource(derived);
}

function useActiveSource(source, active) {
  const subscribe = useCallback(
    listener => active ? source.subscribe(listener) : () => {},
    [source, active]
  );
  const snapshot = useCallback(() => source.getSnapshot(), [source]);
  return useSyncExternalStore(subscribe, snapshot, snapshot);
}

function useActiveDerivedSource(source, select, active, equal = Object.is) {
  const derived = useMemo(() => createDerivedSource(source, select, equal), [source, select, equal]);
  const subscribe = useCallback(
    listener => active ? derived.subscribe(listener) : () => {},
    [derived, active]
  );
  const snapshot = useCallback(() => derived.getSnapshot(), [derived]);
  return useSyncExternalStore(subscribe, snapshot, snapshot);
}
```

- [ ] **Step 4: Run the derived-source test to verify it passes**

```bash
npm run build
node --test --test-name-pattern='runtime derived source' scripts/test-client.mjs
```

Expected: PASS with 1 test.

- [ ] **Step 5: Add notification unread selector and panel seat**

In `src/client.js`, add:

```js
const EMPTY_UNREAD_SOURCE = { getSnapshot: () => 0, subscribe: () => () => {} };
const notificationUnreadCount = snapshot =>
  Array.isArray(snapshot?.items) ? snapshot.items.reduce((count, item) => count + (item.read ? 0 : 1), 0) : 0;
```

In `src/chrome.js`, add near `SidebarChrome`:

```js
function NotificationPanelSeat({ source, store, ...props }) {
  const snapshot = useSource(store);
  return h(NotificationPanel, { ...props, source, snapshot });
}
```

In `SidebarChrome`, replace the unconditional `inbox` subscription:

```js
    const unreadCount = useSource(useMemo(
      () => notifications ? createDerivedSource(notifications.store, notificationUnreadCount) : EMPTY_UNREAD_SOURCE,
      [notifications]
    ));
```

Delete:

```js
    const inbox = useSource(notifications?.store ?? EMPTY_WORKSPACE_VIEW_SOURCE);
```

Change the notification panel render from:

```js
      inboxOpen && h(NotificationPanel, {
        ctx, source: notifications, snapshot: inbox, anchor: notificationAnchor, panelRef: notificationPanel,
        id: SIDEBAR_NOTIFICATION_PANEL_ID, onClose: closeNotifications, anchorRevision: geometry,
        canReadHistory: canReadNotificationHistory, archive, onArchiveConfirm: handoffNotificationArchive,
        workspaceRequests: notificationWorkspaceRequests.current
      });
```

to:

```js
      inboxOpen && h(NotificationPanelSeat, {
        ctx, source: notifications, store: notifications.store,
        anchor: notificationAnchor, panelRef: notificationPanel,
        id: SIDEBAR_NOTIFICATION_PANEL_ID, onClose: closeNotifications, anchorRevision: geometry,
        canReadHistory: canReadNotificationHistory, archive, onArchiveConfirm: handoffNotificationArchive,
        workspaceRequests: notificationWorkspaceRequests.current
      });
```

`NotificationPanel` keeps receiving `snapshot` from the seat; do not change its props or DOM.

- [ ] **Step 6: Run notification and sidebar regression tests**

```bash
npm run build
DSC_PLAYWRIGHT_PATH='D:/Develop/playwright-mcp/node_modules/playwright' \
CODEX_PLAYWRIGHT_MODULE='D:/Develop/playwright-mcp/node_modules/playwright' \
PLAYWRIGHT_MODULE='D:/Develop/playwright-mcp/node_modules/playwright' \
DSC_BROWSER_CHANNEL=chrome \
DSH_ASAR='D:/Program Files/DeepSeekHarness/resources/app.asar' \
node --test --test-name-pattern='sidebar notifications|notification|search window' scripts/test-client.mjs
```

Expected: all matching notification tests pass; no browser tests skipped.

- [ ] **Step 7: Commit**

```bash
git add src/client.js src/chrome.js scripts/test-client.mjs lib/client.js
git commit -m "perf: derive notification unread state lazily"
```

---

### Task 3: 侧栏行状态按行选择与标题按需测量

**Files:**
- Modify: `src/client.js`
- Test: `scripts/test-client.mjs`
- Test fixture: `scripts/test-client.mjs::workspaceOverlayFixture`
- Generated: `lib/client.js`

**Interfaces:**
- Produces: top-level `SessionRowStatus({ source, sessionId, active, render })`
- Consumes: Task 2 `useActiveDerivedSource`
- `render(status)` must return the exact existing row element.
- `ThreadTitle` keeps the same public props and rendered DOM.
- Produces: `createTitleMeasurementBus() -> { add(measure, viewport, text) -> unsubscribe, setActive(boolean) }`
- `sidebarTitleMeasurementBus` is the single module-level instance used by all mounted titles.

- [ ] **Step 1: Write the failing title-measurement browser test**

Add a pure bus test before the browser title test:

```js
test('title measurement bus batches targets and pauses while hidden', async () => {
  const observers = [];
  class FakeResizeObserver {
    constructor(callback) { this.callback = callback; this.targets = new Set(); this.disconnected = false; observers.push(this); }
    observe(target) { this.targets.add(target); }
    unobserve(target) { this.targets.delete(target); }
    disconnect() { this.disconnected = true; this.targets.clear(); }
  }
  const { createTitleMeasurementBus } = await loadClientExports(
    'createTitleMeasurementBus: typeof createTitleMeasurementBus === "function" ? createTitleMeasurementBus : undefined',
    { ResizeObserver: FakeResizeObserver }
  );
  assert.equal(typeof createTitleMeasurementBus, 'function');
  const bus = createTitleMeasurementBus();
  const calls = [];
  const v1 = {}, t1 = {}, v2 = {}, t2 = {}, v3 = {}, t3 = {};
  const off1 = bus.add(() => calls.push('a'), v1, t1);
  const off2 = bus.add(() => calls.push('b'), v2, t2);
  assert.equal(observers.length, 1);
  assert.equal(observers[0].targets.size, 4);
  assert.deepEqual(calls, ['a', 'b']);
  observers[0].callback([{ target: v1 }, { target: t1 }, { target: v2 }]);
  assert.deepEqual(calls, ['a', 'b', 'a', 'b'], 'viewport/text entries for one title dedupe');

  bus.setActive(false);
  assert.equal(observers[0].disconnected, true);
  const off3 = bus.add(() => calls.push('c'), v3, t3);
  assert.equal(observers.length, 1, 'hidden adds must not create an observer');
  assert.deepEqual(calls, ['a', 'b', 'a', 'b'], 'hidden adds must not measure');
  bus.setActive(true);
  assert.equal(observers.length, 2);
  assert.equal(observers[1].targets.size, 6);
  assert.deepEqual(calls, ['a', 'b', 'a', 'b', 'a', 'b', 'c']);

  off1();
  off2();
  off3();
  assert.equal(observers[1].disconnected, true);
});
```

First expose a test-only status setter in the `workspaceOverlayFixture` return object, next to `setCwd`:

```js
  setStatus: (sessionId, status) => {
    const current = ctx.uiSession.sessionStatus.getSnapshot();
    ctx.uiSession.sessionStatus.set(new Map(current).set(sessionId, status));
  },
```

This method is test-only and must not be added to product source.

Add to `scripts/test-client.mjs` after the existing sidebar title test:

```js
test('sidebar titles share one observer and keep idle overflow state', { skip: modelPickerBrowserSkip }, async t => {
  const { page } = await workspaceOverlayFixture(t);
  const longTitle = '这是一个用于验证标题按需测量的超长会话标题'.repeat(6);
  await page.evaluate(title => {
    const Native = window.ResizeObserver;
    window.__titleAudit = { observers: 0, targets: 0, disconnects: 0 };
    window.ResizeObserver = class extends Native {
      constructor(callback) {
        super(callback);
        this.titleObserver = false;
      }
      observe(target, options) {
        if (target instanceof Element &&
            (target.matches('.dsc-thread-title') || target.matches('.dsc-thread-title-text'))) {
          if (!this.titleObserver) {
            this.titleObserver = true;
            window.__titleAudit.observers += 1;
          }
          window.__titleAudit.targets += 1;
        }
        return super.observe(target, options);
      }
      disconnect() {
        if (this.titleObserver) window.__titleAudit.disconnects += 1;
        return super.disconnect();
      }
    };
    window.overlayFixture.replaceCatalog({
      phase: 'ready',
      ids: ['s1', 's2'],
      byId: {
        s1: { id: 's1', title, updatedAt: 200, retainedBy: { mainView: 1 } },
        s2: { id: 's2', title: '会话摘要 Beta', cwd: 'C:/test/session-beta', updatedAt: 100 }
      }
    });
    window.overlayFixture.unmountTree();
  }, longTitle);
  await page.evaluate(() => window.overlayFixture.render(true));
  await page.waitForSelector('[data-dsc-sidebar-section="recent"] .dsc-thread');
  await page.waitForTimeout(80);

  const row = page.locator('[data-dsc-sidebar-section="recent"] .dsc-thread')
    .filter({ hasText: longTitle });
  assert.equal(await row.locator('.dsc-thread-title').getAttribute('data-overflow'), 'true',
    'idle long titles must keep the existing static overflow presentation');
  const initialAudit = await page.evaluate(() => window.__titleAudit);
  const titleCount = await page.locator('.dsc-thread-title').count();
  assert.equal(initialAudit.observers, 1, 'all mounted titles share one observer instance');
  assert.equal(initialAudit.targets, titleCount * 2, 'the shared observer watches every mounted title viewport and text');
  const titleStyle = await row.locator('.dsc-thread-title').evaluate(node => ({
    shift: node.style.getPropertyValue('--dsc-title-shift'),
    duration: node.style.getPropertyValue('--dsc-title-duration')
  }));
  assert.match(titleStyle.shift, /^-\d+(?:\.\d+)?px$/);
  assert.match(titleStyle.duration, /^\d+(?:\.\d+)?s$/);

  await row.hover();
  await page.waitForTimeout(80);
  const hoverAudit = await page.evaluate(() => window.__titleAudit);
  assert.equal(hoverAudit.observers, initialAudit.observers, 'hover must not create another observer instance');
  assert.equal(hoverAudit.targets, initialAudit.targets, 'hover must not add observation targets');

  await page.evaluate(() => { document.getElementById('fixture').style.width = '180px'; });
  await page.waitForTimeout(80);
  const narrowStyle = await row.locator('.dsc-thread-title').evaluate(node => node.style.getPropertyValue('--dsc-title-shift'));
  assert.ok(Math.abs(Number.parseFloat(narrowStyle)) >= Math.abs(Number.parseFloat(titleStyle.shift)),
    'container width changes must remeasure the mounted titles');

  await page.evaluate(() => window.overlayFixture.replaceCatalog({
    phase: 'ready',
    ids: ['s1', 's2'],
    byId: {
      s1: { id: 's1', title: '短标题', updatedAt: 200, retainedBy: { mainView: 1 } },
      s2: { id: 's2', title: '会话摘要 Beta', cwd: 'C:/test/session-beta', updatedAt: 100 }
    }
  }));
  const shortRow = page.locator('[data-dsc-sidebar-section="recent"] .dsc-thread')
    .filter({ hasText: '短标题' });
  await shortRow.waitFor();
  assert.equal(await shortRow.locator('.dsc-thread-title').getAttribute('data-overflow'), 'false',
    'title changes must remeasure without another observer');

  await page.evaluate(() => window.overlayFixture.render(false));
  await page.waitForTimeout(80);
  assert.ok(await page.evaluate(() => window.__titleAudit.disconnects) >= 1,
    'hiding the sidebar tree must pause the shared title observer');
});
```

Add a hidden-resync regression to the same test file:

```js
test('sidebar tree resumes with the latest catalog and status snapshots', { skip: modelPickerBrowserSkip }, async t => {
  const { page } = await workspaceOverlayFixture(t);
  const hiddenTitle = '隐藏期间更新的超长会话标题'.repeat(6);
  await page.evaluate(() => window.overlayFixture.render(false));
  await page.evaluate(title => window.overlayFixture.replaceCatalog({
    phase: 'ready',
    ids: ['s1', 's2'],
    byId: {
      s1: { id: 's1', title, updatedAt: 200, retainedBy: { mainView: 1 } },
      s2: { id: 's2', title: '隐藏期间开始运行的会话', updatedAt: 100 }
    }
  }), hiddenTitle);
  await page.evaluate(() => window.overlayFixture.setStatus('s2', { running: true }));
  await page.evaluate(() => window.overlayFixture.render(true));
  const restored = page.locator('[data-dsc-sidebar-section="recent"] .dsc-thread')
    .filter({ hasText: hiddenTitle });
  await restored.waitFor();
  assert.equal(await restored.locator('.dsc-thread-title').getAttribute('data-overflow'), 'true',
    'hidden title changes must be measured before the tree becomes visible');
  const running = page.locator('[data-dsc-sidebar-section="recent"] .dsc-thread')
    .filter({ hasText: '隐藏期间开始运行的会话' });
  await running.locator('.dsc-thread-running').waitFor();
});
```

- [ ] **Step 2: Run the title and resume tests to verify they fail**

```bash
npm run build
DSC_PLAYWRIGHT_PATH='D:/Develop/playwright-mcp/node_modules/playwright' \
CODEX_PLAYWRIGHT_MODULE='D:/Develop/playwright-mcp/node_modules/playwright' \
PLAYWRIGHT_MODULE='D:/Develop/playwright-mcp/node_modules/playwright' \
DSC_BROWSER_CHANNEL=chrome \
DSH_ASAR='D:/Program Files/DeepSeekHarness/resources/app.asar' \
node --test --test-name-pattern='title measurement bus batches targets|sidebar titles share one observer|sidebar tree resumes' scripts/test-client.mjs
```

Expected: the pure bus test FAILS because `createTitleMeasurementBus` is absent; the browser title test FAILS because the current implementation creates per-row title observers instead of one shared observer instance. The resume test may pass before the change because the tree is always subscribed; keep it as a regression guard for the pause path.

- [ ] **Step 3: Implement `SessionRowStatus`**

Add before `makeWorkspaceTree`:

```js
function SessionRowStatus({ source, sessionId, active, render }) {
  const select = useCallback(snapshot => snapshot?.get?.(sessionId), [sessionId]);
  const status = useActiveDerivedSource(source, select, active);
  return render(status);
}
```

In `WorkspaceTree`, remove:

```js
    const status = useSource(ctx.uiSession.sessionStatus);
```

Replace the remaining high-frequency subscriptions with active gating:

```js
    const catalog = useActiveSource(ctx.sessions.list, active);
    const workspaces = useActiveSource(ctx.workspaces.list, active);
    const completions = useActiveSource(completionStore, active);
    const panel = useActiveSource(ctx.layout.panelInfo, active);
    useLayoutEffect(() => {
      sidebarTitleMeasurementBus.setActive(active);
    }, [active]);
```

The previously existing lines with the same variable names are replaced, not duplicated. `active` is the prop already used by the tree for menu/action state. Do not change the `active` prop semantics or the DOM.

Rename the existing row function:

```js
    const renderRow = (s, state, rowActive = active, reorderWorkspaceId = null) => {
      const actionsActive = rowActive && !menu && !projectMenu && !editing && !removing && !renaming;
      const pending = state?.pendingInteraction;
      const running = state?.running && !pending;
      const completed = completions.has(s.sessionId) && !pending && !state?.running;
      // KEEP: all remaining existing row logic unchanged.
    };
```

Add the row seat wrapper:

```js
    const row = (s, rowActive = active, reorderWorkspaceId = null) => h(SessionRowStatus, {
      key: s.sessionId,
      source: ctx.uiSession.sessionStatus,
      sessionId: s.sessionId,
      active,
      render: state => renderRow(s, state, rowActive, reorderWorkspaceId)
    });
```

Do not change the row DOM, `key`, event handlers, or call sites `row(s)`, `row(s, ...)`.

- [ ] **Step 4: Replace per-row title observers with one shared measurement bus**

Add before `ThreadTitle`:

```js
function createTitleMeasurementBus() {
  const entries = new Map();
  const byTarget = new Map();
  let observer = null;
  let active = true;

  const ensure = () => {
    if (observer || typeof ResizeObserver !== 'function') return;
    observer = new ResizeObserver(changes => {
      const measured = new Set();
      for (const change of changes) {
        const entry = byTarget.get(change.target);
        if (!entry || measured.has(entry)) continue;
        measured.add(entry);
        entry.measure();
      }
    });
  };

  return {
    add(measure, viewport, text) {
      const entry = { measure, viewport, text };
      entries.set(viewport, entry);
      byTarget.set(viewport, entry);
      byTarget.set(text, entry);
      if (active) {
        ensure();
        observer?.observe(viewport);
        observer?.observe(text);
        measure();
      }
      return () => {
        entries.delete(viewport);
        byTarget.delete(viewport);
        byTarget.delete(text);
        observer?.unobserve?.(viewport);
        observer?.unobserve?.(text);
        if (entries.size > 0) return;
        observer?.disconnect();
        observer = null;
        byTarget.clear();
      };
    },
    setActive(next) {
      if (active === next) return;
      active = next;
      if (!active) {
        observer?.disconnect();
        observer = null;
        return;
      }
      if (!entries.size) return;
      ensure();
      for (const entry of entries.values()) {
        observer?.observe(entry.viewport);
        observer?.observe(entry.text);
        entry.measure();
      }
    }
  };
}

const sidebarTitleMeasurementBus = createTitleMeasurementBus();
```

Replace the existing component with:

```js
function ThreadTitle({ title }) {
  const viewport = useRef(null);
  const text = useRef(null);
  useLayoutEffect(() => {
    const measure = () => {
      const view = viewport.current;
      const label = text.current;
      if (!view || !label) return;
      const overflow = Math.max(0, label.scrollWidth - view.clientWidth);
      view.dataset.overflow = String(overflow > 1);
      view.style.setProperty('--dsc-title-shift', -overflow + 'px');
      view.style.setProperty('--dsc-title-duration', overflow / 30 + 's');
    };
    const view = viewport.current;
    const label = text.current;
    if (!view || !label) return undefined;
    return sidebarTitleMeasurementBus.add(measure, view, label);
  }, [title]);

  return h('span', { ref: viewport, className: 'dsc-thread-title' },
    h('span', { ref: text, className: 'dsc-thread-title-text' }, title));
}
```

Do not change class names, DOM nesting, CSS variables, or measurement formulas.

- [ ] **Step 5: Run the title test and side bar regressions**

```bash
npm run build
DSC_PLAYWRIGHT_PATH='D:/Develop/playwright-mcp/node_modules/playwright' \
CODEX_PLAYWRIGHT_MODULE='D:/Develop/playwright-mcp/node_modules/playwright' \
PLAYWRIGHT_MODULE='D:/Develop/playwright-mcp/node_modules/playwright' \
DSC_BROWSER_CHANNEL=chrome \
DSH_ASAR='D:/Program Files/DeepSeekHarness/resources/app.asar' \
node --test --test-name-pattern='title measurement bus batches targets|sidebar titles share one observer|sidebar tree resumes|selected project session title|sidebar thread menu|sidebar copy submenu' scripts/test-client.mjs
```

Expected: all matching tests pass; the long-title assertion confirms `data-overflow="true"` and unchanged CSS variables.

- [ ] **Step 6: Run sidebar status regression**

```bash
DSC_PLAYWRIGHT_PATH='D:/Develop/playwright-mcp/node_modules/playwright' \
CODEX_PLAYWRIGHT_MODULE='D:/Develop/playwright-mcp/node_modules/playwright' \
PLAYWRIGHT_MODULE='D:/Develop/playwright-mcp/node_modules/playwright' \
DSC_BROWSER_CHANNEL=chrome \
DSH_ASAR='D:/Program Files/DeepSeekHarness/resources/app.asar' \
node --test --test-name-pattern='workspace|session title|sidebar|search window' scripts/test-client.mjs
```

Expected: all matching tests pass; no row state, menu, pin, archive, rename, or drag behavior changes.

- [ ] **Step 7: Commit**

```bash
git add src/client.js scripts/test-client.mjs lib/client.js
git commit -m "perf: scope sidebar row state and title measurement"
```

---

### Task 4: 会话摘要增量投影

**Files:**
- Modify: `src/session-summary.js`
- Test: `scripts/test-client.mjs`
- Generated: `lib/client.js`

**Interfaces:**
- Consumes: Chat snapshot source with `{ getSnapshot, subscribe }`.
- Produces: `createSummaryFactsProjector(chatSource) -> { getSnapshot, subscribe, dispose }`
- Facts shape:
  ```js
  { outputs, workspaceChange, attachments, webSources, hasWebSearch, webTruncated }
  ```
- Produces: `useSummaryFacts(chatSource)` hook using the projector; `facts.workspaceChange` replaces raw `selectSummaryWorkspaceChange(chat)`.
- Produces: `SUMMARY_EMPTY_FACTS` frozen object.
- Existing `collectSummaryChatFacts(chat)` remains as the full-scan fallback.
- Does not alter `useSummaryChanges`, Forge live follow, localDiff fallback, abort-on-close, or stale-diff clearing; those remain under the existing regression suite.

- [ ] **Step 1: Write the failing projector test**

Append to `scripts/test-client.mjs`:

```js
test('summary facts projector ignores assistant token publications', async () => {
  const { createSummaryFactsProjector } = await loadClientExports(
    'createSummaryFactsProjector: typeof createSummaryFactsProjector === "function" ? createSummaryFactsProjector : undefined'
  );
  assert.equal(typeof createSummaryFactsProjector, 'function', 'missing summary facts projector');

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

  const root = observable(undefined);
  let nodeValues = new Map();
  const nodeSources = new Map();
  const nodeSource = key => {
    let source = nodeSources.get(key);
    if (!source) {
      source = observable(nodeValues.get(key));
      nodeSources.set(key, source);
    }
    return source;
  };
  const turnLocations = new Map();
  const turnSources = new Map();
  const deliverablesSource = turn => {
    let source = turnSources.get(turn);
    if (!source) {
      source = observable(undefined);
      turnSources.set(turn, source);
    }
    return source;
  };
  const chatNodes = {
    get: key => nodeValues.get(key),
    source: key => nodeSource(key),
    values: () => [...nodeValues.values()]
  };
  const emptyTimeline = { turnOrder: [], turns: turnLocations };
  const chat = {
    order: [],
    nodes: chatNodes,
    timeline: emptyTimeline
  };
  const projector = createSummaryFactsProjector(root);
  assert.equal(root.count(), 0, 'projector construction must not subscribe during render');
  const snapshots = [];
  const off = projector.subscribe(() => snapshots.push(projector.getSnapshot()));
  assert.equal(root.count(), 1, 'first listener starts one root subscription');

  const setNode = (key, node) => {
    const value = { ...node, key };
    nodeValues.set(key, value);
    let source = nodeSources.get(key);
    if (!source) {
      source = observable(value);
      nodeSources.set(key, source);
    } else {
      source.set(value);
    }
  };

  setNode('u1', {
    kind: 'user',
    anchorSeq: 1,
    data: { content: [{ type: 'file', attachment: { attachmentId: 'a1', name: 'report.pdf' } }] }
  });
  const orderWithUser = ['u1'];
  root.set({ ...chat, order: orderWithUser });
  assert.deepEqual(projector.getSnapshot().attachments.map(row => row.name), ['report.pdf']);

  setNode('t1', {
    kind: 'tool-call',
    anchorSeq: 2,
    data: {
      root: {
        kind: 'tool-result', isError: false,
        call: { name: 'web_search', argsRaw: '{"queries":["fixture"]}' },
        meta: { truncated: false, sources: [
          { url: 'https://example.com/a#one', title: 'A' },
          { url: 'https://example.com/a#two', title: 'B' },
          { url: 'javascript:alert(1)', title: 'bad' }
        ] }
      }
    }
  });
  const orderWithTool = ['u1', 't1'];
  root.set({ ...chat, order: orderWithTool, timeline: emptyTimeline });
  assert.deepEqual(projector.getSnapshot().webSources, [{ url: 'https://example.com/a#one', title: 'A' }]);

  const t2Node = {
    kind: 'tool-call',
    anchorSeq: 3,
    data: {
      root: {
        kind: 'tool-result', isError: false,
        call: { name: 'web_search', argsRaw: '{"queries":["second"]}' },
        meta: { truncated: false, sources: [{ url: 'https://example.com/b', title: 'B' }] }
      }
    }
  };
  setNode('t2', t2Node);
  const orderWithTwoTools = ['u1', 't1', 't2'];
  root.set({ ...chat, order: orderWithTwoTools, timeline: emptyTimeline });
  assert.deepEqual(projector.getSnapshot().webSources.map(row => row.url),
    ['https://example.com/a#one', 'https://example.com/b']);

  nodeValues = new Map([
    ['u1', nodeValues.get('u1')],
    ['t2', nodeValues.get('t2')],
    ['t1', nodeValues.get('t1')]
  ]);
  const orderReordered = ['u1', 't2', 't1'];
  root.set({ ...chat, order: orderReordered, timeline: emptyTimeline });
  assert.deepEqual(projector.getSnapshot().webSources.map(row => row.url),
    ['https://example.com/b', 'https://example.com/a#one']);
  setNode('t2', t2Node);
  assert.deepEqual(projector.getSnapshot().webSources.map(row => row.url),
    ['https://example.com/b', 'https://example.com/a#one'],
    'a reordered node source update must keep the current index');

  const beforeToken = snapshots.length;
  const orderWithAssistant = ['u1', 't2', 't1', 'a1'];

  setNode('a1', { kind: 'assistant-step', anchorSeq: 2, data: { status: 'running', blocks: [{ kind: 'text', text: 'token' }] } });
  root.set({ ...chat, order: orderWithAssistant, timeline: emptyTimeline });
  assert.equal(nodeSources.get('a1').count(), 0, 'assistant node sources must never be subscribed');
  assert.equal(snapshots.length, beforeToken, 'assistant nodes do not contribute summary facts');
  const factsAfterAssistant = projector.getSnapshot();
  setNode('a1', { kind: 'assistant-step', anchorSeq: 2, data: { status: 'running', blocks: [{ kind: 'text', text: 'token two' }] } });
  assert.equal(snapshots.length, beforeToken, 'assistant token source updates must not publish facts');
  assert.equal(projector.getSnapshot(), factsAfterAssistant, 'assistant token updates must preserve facts identity');
  root.set({ ...chat, order: orderWithAssistant, timeline: emptyTimeline });
  assert.equal(snapshots.length, beforeToken, 'token-only root publications must not publish facts');

  turnLocations.set(1, { data: { get: () => deliverablesSource(1).getSnapshot(), source: () => deliverablesSource(1) } });
  const finalTimeline = { turnOrder: [1], turns: turnLocations };
  root.set({ ...chat, order: orderWithAssistant, timeline: finalTimeline });
  deliverablesSource(1).set({
    presented: [{ path: 'out/result.md', seq: 7, index: 0 }],
    changes: { seq: 11 }
  });
  assert.deepEqual(projector.getSnapshot().outputs, [{ path: 'out/result.md', seq: 7, index: 0 }]);
  assert.deepEqual(projector.getSnapshot().workspaceChange, { turn: 1, seq: 11 });

  turnLocations.set(1, { data: { get: () => deliverablesSource(1).getSnapshot() } });
  root.set({ ...chat, order: orderWithAssistant, timeline: finalTimeline });
  assert.deepEqual(projector.getSnapshot().outputs, [{ path: 'out/result.md', seq: 7, index: 0 }],
    'same-reference capability downgrade must switch to full fallback');
  assert.deepEqual(projector.getSnapshot().workspaceChange, { turn: 1, seq: 11 });
  assert.equal(nodeSources.get('u1').count(), 0, 'fallback must release keyed node subscriptions');
  assert.equal(turnSources.get(1).count(), 0, 'fallback must release keyed turn subscriptions');

  off();
  projector.dispose();
  assert.equal(root.count(), 0, 'root subscription must be released');
  assert.equal(nodeSources.get('u1').count(), 0, 'node subscription must be released');
  assert.equal(nodeSources.get('t1').count(), 0, 'tool node subscription must be released');
  assert.equal(turnSources.get(1).count(), 0, 'turn subscription must be released');
});

test('summary facts projector falls back and releases keyed sources on mixed capability hosts', async () => {
  const { createSummaryFactsProjector } = await loadClientExports(
    'createSummaryFactsProjector: typeof createSummaryFactsProjector === "function" ? createSummaryFactsProjector : undefined'
  );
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
  const emptyNodeSource = observable(undefined);
  const root = observable(undefined);
  const turn = {
    data: {
      get: key => key === 'deliverables'
        ? { presented: [{ path: 'fallback/result.md', seq: 9, index: 0 }], changes: { seq: 12 } }
        : undefined
    }
  };
  const chat = {
    order: [],
    nodes: {
      get: () => undefined,
      source: () => emptyNodeSource,
      values: () => []
    },
    timeline: { turnOrder: [1], turns: new Map([[1, turn]]) }
  };
  const projector = createSummaryFactsProjector(root);
  const seen = [];
  const off = projector.subscribe(() => seen.push(projector.getSnapshot()));
  root.set(chat);
  assert.deepEqual(projector.getSnapshot().outputs,
    [{ path: 'fallback/result.md', seq: 9, index: 0 }]);
  assert.deepEqual(projector.getSnapshot().workspaceChange, { turn: 1, seq: 12 });
  assert.equal(emptyNodeSource.count(), 0,
    'mixed capabilities must release keyed subscriptions and use the full fallback');
  off();
  projector.dispose();
  assert.equal(root.count(), 0);
});
```

- [ ] **Step 2: Run the test to verify it fails**

```bash
npm run build
node --test --test-name-pattern='summary facts projector' scripts/test-client.mjs
```

Expected: FAIL because `createSummaryFactsProjector` is undefined.

- [ ] **Step 3: Add pure contribution helpers**

In `src/session-summary.js`, add near `collectSummaryChatFacts`:

```js
const SUMMARY_EMPTY_FACTS = Object.freeze({
  outputs: Object.freeze([]),
  workspaceChange: null,
  attachments: Object.freeze([]),
  webSources: Object.freeze([]),
  hasWebSearch: false,
  webTruncated: false
});

function summaryNodeAttachments(node) {
  if (!node || (node.kind !== 'user' && node.kind !== 'steering')) return [];
  const attachments = [];
  for (const block of node.data?.content ?? []) {
    const id = block?.attachment?.attachmentId;
    if ((block?.type !== 'file' && block?.type !== 'image') || !summaryText(id)) continue;
    const rawName = block.attachment.name;
    const displayName = summaryText(rawName) && block.type === 'image'
      ? summaryImageAttachmentName(rawName) : rawName;
    attachments.push({
      id,
      type: block.type,
      name: summaryText(displayName) ? displayName : undefined
    });
  }
  return attachments;
}

function summaryNodeWeb(node) {
  if (!node || node.kind !== 'tool-call') return null;
  return summaryWebResult(node.data?.root);
}

function summaryTurnOutputs(turn) {
  const presented = turn?.data?.get?.('deliverables')?.presented;
  if (!Array.isArray(presented)) return [];
  const rows = [];
  for (const row of presented) {
    if (!summaryText(row?.path) || !Number.isSafeInteger(row.seq) || row.seq < 0 ||
        !Number.isSafeInteger(row.index) || row.index < 0) continue;
    rows.push({ path: row.path, seq: row.seq, index: row.index });
  }
  return rows;
}

function summaryTurnContribution(turnNumber, value) {
  const outputs = summaryTurnOutputs(value ? { data: { get: () => value } } : undefined);
  const seq = value?.changes?.seq;
  return {
    outputs,
    workspaceChange: Number.isSafeInteger(seq) && seq >= 0 ? { turn: turnNumber, seq } : null
  };
}

function sameSummaryRows(left, right, keys) {
  return left.length === right.length && left.every((row, index) =>
    keys.every(key => row[key] === right[index][key]));
}

function sameNodeContribution(left, right) {
  if (left === right) return true;
  if (!left || !right) return false;
  return left.index === right.index && left.anchorSeq === right.anchorSeq
    && left.hasWebSearch === right.hasWebSearch && left.webTruncated === right.webTruncated
    && sameSummaryRows(left.attachments, right.attachments, ['id', 'type', 'name'])
    && sameSummaryRows(left.webSources, right.webSources, ['url', 'key', 'title']);
}

function sameTurnContribution(left, right) {
  if (left === right) return true;
  if (!left || !right) return false;
  return sameSummaryRows(left.outputs, right.outputs, ['path', 'seq', 'index'])
    && left.workspaceChange?.turn === right.workspaceChange?.turn
    && left.workspaceChange?.seq === right.workspaceChange?.seq;
}

function sameSummaryFacts(left, right) {
  if (left === right) return true;
  if (left.hasWebSearch !== right.hasWebSearch || left.webTruncated !== right.webTruncated) return false;
  if (left.workspaceChange?.turn !== right.workspaceChange?.turn ||
      left.workspaceChange?.seq !== right.workspaceChange?.seq) return false;
  return sameSummaryRows(left.outputs, right.outputs, ['path', 'seq', 'index'])
    && sameSummaryRows(left.attachments, right.attachments, ['id', 'type', 'name'])
    && sameSummaryRows(left.webSources, right.webSources, ['url', 'title']);
}
```

Then refactor the existing `collectSummaryChatFacts` attachment and web-result loops to call `summaryNodeAttachments(message)` and `summaryNodeWeb(node)` instead of maintaining duplicate parsing. The resulting full-scan facts must remain byte-for-byte equivalent in ordering and deduplication, and must include `workspaceChange: selectSummaryWorkspaceChange(chat)`.

- [ ] **Step 4: Implement the projector**

Add after the helpers:

```js
function createSummaryFactsProjector(chatSource) {
  const listeners = new Set();
  let facts = SUMMARY_EMPTY_FACTS;
  let chat;
  let order;
  let turnOrder;
  let updating = false;
  let disposed = false;
  let keyedMode = false;
  const nodeSubs = new Map();
  const turnSubs = new Map();
  const nodeContribs = new Map();
  const turnContribs = new Map();

  const publish = next => {
    if (sameSummaryFacts(facts, next)) return;
    facts = next;
    for (const listener of [...listeners]) {
      try { listener(); } catch (error) { console.error('codex-style: summary facts listener failed', error); }
    }
  };

  const build = () => {
    const byOrder = [...nodeContribs.values()].sort((a, b) => a.index - b.index);
    const byAnchor = [...nodeContribs.values()].sort((a, b) =>
      a.anchorSeq - b.anchorSeq || a.index - b.index);
    const attachmentById = new Map();
    const webByUrl = new Map();
    let hasWebSearch = false;
    let webTruncated = false;
    for (const contribution of byAnchor) {
      for (const row of contribution.attachments) {
        const previous = attachmentById.get(row.id);
        if (!previous) attachmentById.set(row.id, { ...row });
        else if (!previous.name && row.name) attachmentById.set(row.id, { ...previous, name: row.name });
      }
    }
    for (const contribution of byOrder) {
      for (const row of contribution.webSources) {
        if (!webByUrl.has(row.key)) webByUrl.set(row.key, { url: row.url, title: row.title });
      }
      hasWebSearch ||= contribution.hasWebSearch;
      webTruncated ||= contribution.webTruncated;
    }
    const outputsByPath = new Map();
    let workspaceChange = null;
    for (const turn of turnOrder ?? []) {
      const contribution = turnContribs.get(turn);
      for (const row of contribution?.outputs ?? []) {
        const previous = outputsByPath.get(row.path);
        if (!previous || row.seq > previous.seq || (row.seq === previous.seq && row.index > previous.index)) {
          outputsByPath.set(row.path, row);
        }
      }
      const change = contribution?.workspaceChange;
      if (change && (!workspaceChange || change.turn > workspaceChange.turn)) workspaceChange = change;
    }
    return {
      outputs: [...outputsByPath.values()].sort((a, b) => b.seq - a.seq || b.index - a.index),
      workspaceChange,
      attachments: [...attachmentById.values()],
      webSources: [...webByUrl.values()],
      hasWebSearch,
      webTruncated
    };
  };

  const clearKeyedSubscriptions = () => {
    for (const sub of nodeSubs.values()) sub.off?.();
    for (const sub of turnSubs.values()) sub.off?.();
    nodeSubs.clear();
    turnSubs.clear();
    nodeContribs.clear();
    turnContribs.clear();
    order = undefined;
    turnOrder = undefined;
  };

  const republish = () => {
    if (updating || disposed) return;
    publish(build());
  };

  const syncNode = (key, index) => {
    const node = chat?.nodes?.get?.(key);
    let contribution = null;
    if (node) {
      const attachments = summaryNodeAttachments(node);
      const web = summaryNodeWeb(node);
      const webSources = [];
      for (const entry of web?.sources ?? []) {
        const target = summaryWebUrl(entry.url);
        if (!target) continue;
        const url = target.href;
        target.hash = '';
        webSources.push({ url, key: target.href, title: entry.title });
      }
      if (attachments.length || web !== null) {
        contribution = {
          index,
          anchorSeq: Number.isFinite(node.anchorSeq) ? node.anchorSeq : 0,
          attachments,
          webSources,
          hasWebSearch: web?.search === true,
          webTruncated: web?.truncated === true
        };
      }
    }
    if (sameNodeContribution(nodeContribs.get(key), contribution)) return;
    if (contribution) nodeContribs.set(key, contribution);
    else nodeContribs.delete(key);
    republish();
  };

  const reconcileNodes = next => {
    const nextOrder = next.order ?? [];
    if (nextOrder === order) return;
    order = nextOrder;
    const wanted = new Set(nextOrder);
    for (const [key, sub] of [...nodeSubs]) {
      if (wanted.has(key)) continue;
      sub.off?.();
      nodeSubs.delete(key);
      nodeContribs.delete(key);
    }
    const values = next.nodes?.values?.() ?? nextOrder
      .map(key => next.nodes?.get?.(key))
      .filter(Boolean);
    const valueIndex = new Map(values.map((node, index) => [node.key, index]));
    updating = true;
    nextOrder.forEach(key => {
      const index = valueIndex.has(key) ? valueIndex.get(key) : nextOrder.indexOf(key);
      const existing = nodeSubs.get(key);
      if (existing) {
        existing.index = index;
        syncNode(key, index);
        return;
      }
      const node = next.nodes?.get?.(key);
      if (!node) return;
      const relevant = (node.kind === 'user' || node.kind === 'steering' || node.kind === 'tool-call');
      if (!relevant) return;
      const subscription = { off: null, index };
      nodeSubs.set(key, subscription);
      subscription.off = next.nodes.source(key).subscribe(() =>
        syncNode(key, nodeSubs.get(key)?.index ?? index));
      syncNode(key, index);
    });
    updating = false;
    republish();
  };

  const syncTurn = turn => {
    const value = chat?.timeline?.turns?.get?.(turn)?.data?.source?.('deliverables')?.getSnapshot?.();
    const nextContribution = summaryTurnContribution(turn, value);
    if (sameTurnContribution(turnContribs.get(turn), nextContribution)) return;
    turnContribs.set(turn, nextContribution);
    republish();
  };

  const reconcileTurns = next => {
    const nextOrder = next.timeline?.turnOrder ?? [];
    if (nextOrder === turnOrder) return;
    turnOrder = nextOrder;
    const wanted = new Set(nextOrder);
    for (const [turn, sub] of [...turnSubs]) {
      if (wanted.has(turn)) continue;
      sub.off?.();
      turnSubs.delete(turn);
      turnContribs.delete(turn);
    }
    updating = true;
    for (const turn of nextOrder) {
      if (turnSubs.has(turn)) continue;
      const location = next.timeline?.turns?.get?.(turn);
      const upstream = location?.data?.source?.('deliverables');
      if (!upstream) continue;
      const sub = { off: null };
      turnSubs.set(turn, sub);
      sub.off = upstream.subscribe(() => syncTurn(turn));
      syncTurn(turn);
    }
    updating = false;
    republish();
  };

  const turnSourceMissing = next => {
    const turns = next.timeline?.turns;
    if (!turns || typeof turns.values !== 'function') return true;
    for (const location of turns.values()) {
      if (typeof location?.data?.source !== 'function') return true;
    }
    return false;
  };

  const enterFallback = next => {
    keyedMode = false;
    chat = next;
    clearKeyedSubscriptions();
    publish(collectSummaryChatFacts(next));
  };

  const update = () => {
    if (disposed) return;
    const next = chatSource?.getSnapshot?.();
    if (!next) {
      keyedMode = false;
      chat = undefined;
      clearKeyedSubscriptions();
      publish(SUMMARY_EMPTY_FACTS);
      return;
    }
    const nextTurnOrder = next.timeline?.turnOrder ?? [];
    const supported = typeof next.nodes?.source === 'function'
      && typeof next.nodes?.get === 'function'
      && typeof next.timeline?.turns?.get === 'function'
      && !turnSourceMissing(next);
    if (keyedMode && supported && chat && next.order === order && nextTurnOrder === turnOrder) {
      chat = next;
      return;
    }
    if (!supported) {
      enterFallback(next);
      return;
    }
    keyedMode = true;
    chat = next;
    updating = true;
    reconcileNodes(next);
    reconcileTurns(next);
    updating = false;
    republish();
  };

  let started = false;
  let offRoot;
  const start = () => {
    if (started || disposed) return;
    started = true;
    offRoot = chatSource?.subscribe?.(update) ?? (() => {});
    update();
  };
  const stop = () => {
    if (!started) return;
    started = false;
    offRoot?.();
    offRoot = undefined;
    clearKeyedSubscriptions();
    chat = undefined;
    keyedMode = false;
  };

  const initial = chatSource?.getSnapshot?.();
  if (initial) facts = collectSummaryChatFacts(initial);

  return {
    getSnapshot: () => facts,
    subscribe(listener) {
      listeners.add(listener);
      if (listeners.size === 1) start();
      return () => {
        listeners.delete(listener);
        if (listeners.size === 0) stop();
      };
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      stop();
      listeners.clear();
    }
  };
}
```

The engineer must verify these behavior details while implementing and adjust only if the existing data shapes differ:

- `next.nodes.get(key)` returns a Chat view node with `.kind` and `.data`.
- `next.nodes.source(key)` is an identity-stable observable.
- `location.data.source('deliverables').getSnapshot()` returns `{ presented, changes }` or `undefined`; `changes.seq` drives `workspaceChange`.
- `chat.order` and `timeline.turnOrder` preserve identity when membership does not change.

If any detail differs, preserve the same facts contract and add a compatibility fallback; do not fabricate data.

- [ ] **Step 5: Add the hook and integrate into `SessionSummaryContent`**

Add near `summaryChatSource`:

```js
function useSummaryFacts(source) {
  const projector = useMemo(() => createSummaryFactsProjector(source), [source]);
  useEffect(() => () => projector.dispose(), [projector]);
  return useSource(projector);
}

const SUMMARY_CHAT_PRESENT = snapshot => snapshot !== undefined;
```

In `SessionSummaryContent`, remove both raw-Chat derivations:

```js
  const chat = useSource(source);
  const facts = useMemo(() => collectSummaryChatFacts(chat), [chat]);
```

Add:

```js
  const chatPresent = useDerivedSource(source, SUMMARY_CHAT_PRESENT);
  const facts = useSummaryFacts(source);
```

Replace all uses of `facts` derived from `collectSummaryChatFacts(chat)` with the projector facts. Keep `deliverables` registration detection unchanged. Replace `Boolean(chat)` in coverage with `chatPresent`, and replace `selectSummaryWorkspaceChange(chat)` with `facts.workspaceChange`:

```js
  const announcedWorkspaceChange = facts.workspaceChange;
  const workspaceChanges = useSummaryWorkspaceChanges(scope, changesCapabilities, announcedWorkspaceChange);
```

Keep section rendering and DOM exactly as-is. Do not leave any direct `useSource(source)` or `selectSummaryWorkspaceChange(chat)` in `SessionSummaryContent`; `useSummaryChanges` and its Forge follow lifecycle remain untouched.

- [ ] **Step 6: Run projector and summary regressions**

```bash
npm run build
DSC_PLAYWRIGHT_PATH='D:/Develop/playwright-mcp/node_modules/playwright' \
CODEX_PLAYWRIGHT_MODULE='D:/Develop/playwright-mcp/node_modules/playwright' \
PLAYWRIGHT_MODULE='D:/Develop/playwright-mcp/node_modules/playwright' \
DSC_BROWSER_CHANNEL=chrome \
DSH_ASAR='D:/Program Files/DeepSeekHarness/resources/app.asar' \
node --test --test-name-pattern='summary facts projector|summary Forge|summary panel live|summary accepts|summary takes durable|summary workspace changes|summary outputs|summary detaches|summary renders|summary toggle|summary follows|summary avoids' scripts/test-client.mjs
```

Expected: all matching tests pass, including existing close-abort and stale-scope behavior.

- [ ] **Step 7: Commit**

```bash
git add src/session-summary.js scripts/test-client.mjs lib/client.js
git commit -m "perf: project session summary facts incrementally"
```

---

### Task 5: 图片批注按 key 失效

**Files:**
- Modify: `src/image-annotations.js`
- Modify: `src/image-annotations-integration.js`
- Test: `scripts/test-client.mjs`
- Verify only, no edits: `scripts/test-image-annotations-integration.mjs`
- Generated: `lib/client.js`

**Interfaces:**
- Store global `subscribe(listener)` remains supported and receives the changed key as its first argument.
- Store does not add a second keyed subscription API; runtime owns key routing.
- Runtime produces: `subscribeKey(key, listener) -> unsubscribe` and `bumpKey(key)`.
- Existing `subscribe`, `getRevision`, `bump` remain.
- Consumes: no Task 1-4 interface.

- [ ] **Step 1: Write the failing keyed-runtime test**

Append to `scripts/test-client.mjs`:

```js
test('image annotation runtime notifies only the changed attachment key', async () => {
  const { createImageAnnotationIntegrationRuntime } = await loadClientExports(
    'createImageAnnotationIntegrationRuntime: typeof createImageAnnotationIntegrationRuntime === "function" ? createImageAnnotationIntegrationRuntime : undefined'
  );
  assert.equal(typeof createImageAnnotationIntegrationRuntime, 'function');
  const runtime = createImageAnnotationIntegrationRuntime();
  const seen = [];
  const offA = runtime.subscribeKey('image-a', () => seen.push('a'));
  const offB = runtime.subscribeKey('image-b', () => seen.push('b'));
  runtime.store.set('image-a', {
    comments: [{ text: 'one', x: 0.1, y: 0.2 }],
    marks: [],
    markupUndo: [],
    markupRedo: []
  });
  assert.deepEqual(seen, ['a']);

  runtime.store.set('image-a', {
    comments: [{ text: 'one', x: 0.1, y: 0.2 }],
    marks: [],
    markupUndo: [],
    markupRedo: []
  });
  runtime.bumpKey('image-a');
  assert.deepEqual(seen, ['a'], 'store bridge and explicit target bump coalesce per key');

  runtime.store.clear('image-b');
  assert.deepEqual(seen, ['a']);
  runtime.bumpKey('image-b');
  assert.deepEqual(seen, ['a', 'b']);
  offA();
  offB();
  runtime.dispose();
});

test('image annotation UI has no global revision subscriptions', async () => {
  const source = await readFile(new URL('../src/image-annotations-integration.js', import.meta.url), 'utf8');
  const calls = source.match(/imageAnnotationIntegrationUseRevision\(runtime\)/g) || [];
  assert.equal(calls.length, 0,
    'composer and message wrappers must use keyed revisions only');
});
```

- [ ] **Step 2: Run the test to verify it fails**

```bash
npm run build
node --test --test-name-pattern='image annotation runtime notifies only|image annotation UI has no global' scripts/test-client.mjs
```

Expected: the runtime test FAILS because `subscribeKey`/`bumpKey` do not exist; the static test FAILS because composer/message wrappers still call the global revision hook.

- [ ] **Step 3: Make the image annotation store publish the changed key**

In `src/image-annotations.js`, change `createImageAnnotationStore`:

```js
function createImageAnnotationStore() {
  const entries = new Map();
  const listeners = new Set();
  const notify = key => {
    for (const listener of [...listeners]) {
      try { listener(key); } catch (error) { console.error('[codex-style] 图片批注订阅回调失败', error); }
    }
  };
  return {
    get(key) {
      return entries.get(key) || imageAnnotationFrozenEmptyState;
    },
    set(key, value) {
      entries.set(key, imageAnnotationNormalizeState(value));
      notify(key);
    },
    clear(key) {
      if (entries.delete(key)) notify(key);
    },
    clearComments(key) {
      const current = entries.get(key);
      if (!current || !current.comments.length) return;
      entries.set(key, { ...current, comments: [] });
      notify(key);
    },
    subscribe(listener) {
      if (typeof listener !== 'function') return () => {};
      listeners.add(listener);
      return () => listeners.delete(listener);
    }
  };
}
```

Keep the frozen empty state and normalization semantics unchanged.

- [ ] **Step 4: Add keyed runtime routing and store bridging**

In `createImageAnnotationIntegrationRuntime`:

```js
  const keyListeners = new Map();
  // Existing revision/listeners/store declarations stay.

  const notifyKey = key => {
    if (runtime.disposed) return;
    for (const listener of [...(keyListeners.get(key) || [])]) {
      try { listener(); } catch (error) { console.error('[codex-style] 图片批注 key 订阅回调失败', error); }
    }
  };

  runtime.subscribeKey = (key, listener) => {
    if (typeof listener !== 'function' || typeof key !== 'string' || key === '') return () => {};
    let list = keyListeners.get(key);
    if (!list) keyListeners.set(key, list = new Set());
    list.add(listener);
    return () => {
      list.delete(listener);
      if (!list.size) keyListeners.delete(key);
    };
  };

  const recentlyBumped = new Set();
  let clearQueued = false;
  const markBumped = key => {
    if (typeof key !== 'string' || key === '') return;
    recentlyBumped.add(key);
    if (clearQueued) return;
    clearQueued = true;
    queueMicrotask(() => {
      recentlyBumped.clear();
      clearQueued = false;
    });
  };

  runtime.bumpKey = key => {
    if (runtime.disposed) return;
    if (typeof key === 'string' && key !== '' && recentlyBumped.has(key)) return;
    markBumped(key);
    revision += 1;
    for (const listener of [...revisionListeners]) {
      try { listener(); } catch (error) { console.error('[codex-style] 图片批注订阅回调失败', error); }
    }
    if (typeof key === 'string' && key !== '') notifyKey(key);
  };
```

Place this block immediately after the existing `const runtime = { ... }` object literal and before the existing `const offStore = ...` line. The object's dispose method may close over `keyListeners` and `recentlyBumped` because those bindings are initialized before any disposal can run.

Add this helper near the target helpers:

```js
function imageAnnotationIntegrationBumpTarget(runtime, sessionId, target) {
  if (!runtime || !target) return;
  const keys = new Set([target.key]);
  if (target.token) keys.add(imageAnnotationIntegrationSentKey(sessionId, target.token));
  for (const key of keys) runtime.bumpKey(key);
}
```

Replace the `runtime.bump()` at the end of `imageAnnotationIntegrationSyncTarget` with:

```js
  imageAnnotationIntegrationBumpTarget(runtime, sessionId, target);
```

Replace the final `runtime.bump()` in `imageAnnotationIntegrationClearComments` with:

```js
  imageAnnotationIntegrationBumpTarget(runtime, sessionId, target);
```

Store writes already emit their own keyed notifications; these target bumps cover token/display name changes and related recall state without invalidating unrelated images.

Replace:

```js
  const offStore = runtime.store.subscribe(() => runtime.bump());
```

with:

```js
  const offStore = runtime.store.subscribe(key => runtime.bumpKey(key));
```

Update every recall-state mutation that currently calls `runtime.bump()` to call `runtime.bumpKey(key)` with the same key used for `runtime.recallStates`. Keep `runtime.bump()` for non-keyed compatibility callers. In `runtime.dispose`, call `keyListeners.clear()` and `recentlyBumped.clear()`; the queued microtask only clears an already-empty set.

- [ ] **Step 5: Replace global UI revision subscriptions**

Add:

```js
function imageAnnotationIntegrationUseKeyRevisions(runtime, keys) {
  const [, setRevision] = useState(0);
  const normalized = [...new Set(keys.filter(key => typeof key === 'string' && key !== ''))];
  const signature = JSON.stringify(normalized);
  useLayoutEffect(() => {
    if (!runtime || runtime.disposed || normalized.length === 0) return undefined;
    const offs = normalized.map(key => runtime.subscribeKey(key, () => {
      if (!runtime.disposed) setRevision(value => value + 1);
    }));
    // A keyed bump may have happened after render and before this effect.
    // Subscribe first, then force one read/render so that update cannot be lost.
    setRevision(value => value + 1);
    return () => { for (const off of offs) off(); };
  }, [runtime, signature]);
}
```

Use it in:

- `imageAnnotationIntegrationHistoryCell`: compute `targetInfo` before the hook, then call `imageAnnotationIntegrationUseKeyRevisions(runtime, [targetInfo?.key])`.
- Composer rail: delete the root-level `imageAnnotationIntegrationUseRevision(runtime)` call, then extract the existing per-image `<div>` into a module-level `ImageAnnotationRailItem({ runtime, sessionId, item, attachment, ... })` component (not a component created during each render); the child calls `imageAnnotationIntegrationUseKeyRevisions(runtime, [item.key, item.target.token ? imageAnnotationIntegrationSentKey(sessionId, item.target.token) : null])` and returns the same outer `div` with the same children.
- Message image wrapper: remove the global `imageAnnotationIntegrationUseRevision(runtime)` subscription; each history cell owns its key revision.
- Delete the now-unused `imageAnnotationIntegrationUseRevision(runtime)` hook so the static zero-global-call assertion is meaningful.
- Keep `imageAnnotationIntegrationUseViewer` and viewer behavior unchanged.

Do not add wrapper DOM elements. The composer rail child must return the existing `h('div', { key: attachment.id, className: 'dsc-iai-rail-item' ... })` root.

- [ ] **Step 6: Run keyed test and image annotation suites**

```bash
npm run build
node --test --test-name-pattern='image annotation runtime notifies only|image annotation UI has no global' scripts/test-client.mjs
DSC_PLAYWRIGHT_PATH='D:/Develop/playwright-mcp/node_modules/playwright' \
CODEX_PLAYWRIGHT_MODULE='D:/Develop/playwright-mcp/node_modules/playwright' \
PLAYWRIGHT_MODULE='D:/Develop/playwright-mcp/node_modules/playwright' \
DSC_BROWSER_CHANNEL=chrome \
DSH_ASAR='D:/Program Files/DeepSeekHarness/resources/app.asar' \
node --test scripts/test-image-annotations.mjs scripts/test-image-annotations-integration.mjs
```

Expected: all tests pass, 0 failed, 0 skipped.

- [ ] **Step 7: Run the image-related client browser tests**

```bash
DSC_PLAYWRIGHT_PATH='D:/Develop/playwright-mcp/node_modules/playwright' \
CODEX_PLAYWRIGHT_MODULE='D:/Develop/playwright-mcp/node_modules/playwright' \
PLAYWRIGHT_MODULE='D:/Develop/playwright-mcp/node_modules/playwright' \
DSC_BROWSER_CHANNEL=chrome \
DSH_ASAR='D:/Program Files/DeepSeekHarness/resources/app.asar' \
node --test --test-name-pattern='summary source names hide only recognizable|user message|window media geometry|image annotation' scripts/test-client.mjs
```

Expected: all matching tests pass; no browser tests skipped.

- [ ] **Step 8: Commit**

```bash
git add src/image-annotations.js src/image-annotations-integration.js scripts/test-client.mjs lib/client.js
git commit -m "perf: invalidate image annotations by key"
```

---

### Task 6: 全量验证与性能记录

**Files:**
- Modify: `docs/superpowers/plans/2026-12-11-codex-runtime-performance-governance-implementation-plan.md` (execution log only)
- Generated: `lib/client.js`
- No product source changes unless a test reveals a defect.

**Interfaces:**
- Consumes: Tasks 1-5.
- Produces: verified build, test record, bundle checksum and performance structure evidence.

- [ ] **Step 1: Rebuild from a clean generated state**

```bash
npm run build
node --check lib/client.js
```

Expected: build prints `Built @anthony/dsh-codex-style@<package version>: client <bytes> bytes`; syntax check exits 0.

- [ ] **Step 2: Run targeted structural tests**

```bash
node --test --test-name-pattern='runtime mutation bus|mountCodexBody installs one body mutation observer|runtime derived source|summary facts projector|image annotation runtime notifies only|image annotation UI has no global' scripts/test-client.mjs
```

Expected: 9 tests pass.

- [ ] **Step 3: Run body and image regression suites**

```bash
DSC_PLAYWRIGHT_PATH='D:/Develop/playwright-mcp/node_modules/playwright' \
CODEX_PLAYWRIGHT_MODULE='D:/Develop/playwright-mcp/node_modules/playwright' \
PLAYWRIGHT_MODULE='D:/Develop/playwright-mcp/node_modules/playwright' \
DSC_BROWSER_CHANNEL=chrome \
DSH_ASAR='D:/Program Files/DeepSeekHarness/resources/app.asar' \
node --test scripts/test-body-smoothing.mjs scripts/test-body-reasoning.mjs scripts/test-body-message-fold.mjs scripts/test-body-work-steps.mjs scripts/test-image-annotations.mjs scripts/test-image-annotations-integration.mjs
```

Expected: all pass, 0 failed, 0 skipped.

- [ ] **Step 4: Run the full test suite**

```bash
DSC_PLAYWRIGHT_PATH='D:/Develop/playwright-mcp/node_modules/playwright' \
CODEX_PLAYWRIGHT_MODULE='D:/Develop/playwright-mcp/node_modules/playwright' \
PLAYWRIGHT_MODULE='D:/Develop/playwright-mcp/node_modules/playwright' \
DSC_BROWSER_CHANNEL=chrome \
DSH_ASAR='D:/Program Files/DeepSeekHarness/resources/app.asar' \
npm test
```

Expected: all tests pass, 0 failed, 0 skipped. Record the exact pass/fail/skip count.

- [ ] **Step 5: Verify zero visual/style diff**

```bash
BASE=5848b2f
git diff --name-only "$BASE"..HEAD -- '*.css' 'assets/*.css'
git diff --check
git diff --check "$BASE"..HEAD
git status --short
```

Expected: the CSS path comparison prints nothing; both whitespace checks exit 0; `git status --short` is clean before appending the execution record.

- [ ] **Step 6: Record structure metrics**

Run the tests from Tasks 1-4 and record:

- body MutationObserver instances in `mountCodexBody`: 1.
- title-related ResizeObserver instances while idle and during hover: 1.
- title observation targets: 2 per mounted title, unchanged; hover adds none.
- summary facts publications after a token-only root publication: 0.
- image annotation store write on key A notifications to key B: 0; duplicate notification to key A in the same microtask: 1.
- bundle size before/after and SHA-256.

Record these values in an `Execution Record` section appended to this plan. Do not claim production FPS improvements.

- [ ] **Step 7: Commit final generated bundle and execution record**

```bash
git add lib/client.js docs/superpowers/plans/2026-12-11-codex-runtime-performance-governance-implementation-plan.md
git commit -m "test: verify runtime performance governance"
```

---

## Verification Checklist

- **Body:** one shared MutationObserver; existing smoothing, reasoning, fold, tool entrance and expansion tests pass.
- **Sidebar:** hidden subscriptions pause without unmount; local state, focus and scroll remain; titles use one shared observer instance, no per-row observer instances, and idle long titles keep `data-overflow=true`.
- **Notification:** closed panel does not subscribe to full items; unread count, pending interactions and open panel behavior unchanged.
- **Search window:** existing 10 search-window regressions pass; no changes to filter, keyboard, focus, directory projection or large-catalog behavior.
- **Summary:** token-only updates do not publish facts or re-render content; close stops scope and requests; Forge localDiff fallback and live-follow/stale-diff cleanup preserved.
- **Image annotations:** keyed updates isolate one attachment; viewer, marks, recall, clear, drag/drop and history behavior unchanged.
- **Zero visual diff:** no CSS changes, no DOM/class/ARIA changes, no animation timing changes.
- **Commands:** `npm run build`, `node --check lib/client.js`, targeted suites, full `npm test`, `git diff --check`, `BASE=5848b2f && git diff --check "$BASE"..HEAD`, and the baseline CSS path diff.
- **No skips:** browser tests must run with explicit Playwright path and browser channel.
- **Cleanup:** every observer, source subscription, projector, keyed listener, event listener and visibility hook is disposed on unmount and source replacement.

## Plan Self-Review

- **Spec coverage:**
  - Body MutationBus → Task 1.
  - Active subscription gating → Task 2 and Task 3.
  - Stable derived snapshots → Task 2.
  - Sidebar row state and title measurement → Task 3.
  - Summary incremental projector → Task 4; Forge live follow/localDiff remains untouched and regression-tested.
  - Image keyed invalidation → Task 5.
  - Search window → regression-only in Tasks 2, 3 and 6.
  - Full regression and metrics → Task 6.
- **Placeholder scan:** no TBD/TODO or unspecified file path remains.
- **Type consistency:** `createMutationBus`, `createDerivedSource`, `useDerivedSource`, `useActiveSource`, `useActiveDerivedSource`, `createSummaryFactsProjector`, `useSummaryFacts`, `subscribeKey`, `bumpKey` use consistent names across tasks.
- **Scope check:** all tasks produce independently testable runtime behavior; P3/P4 are explicitly excluded.

---

## Execution Record

- **Execution date:** 2026-12-11（Asia/Singapore）
- **Code audit baseline:** `main` @ `93c8ac8`, package `0.5.16`
- **Implementation branch:** `codex-runtime-performance-governance`
- **Branch start / BASE:** `5848b2f`（规格与计划修订提交）
- **Task 1:** `5ab13f5` `perf: merge body mutation observers`
- **Task 2:** `a996ddb` `perf: derive notification unread state lazily`
- **Task 3:** `4fe41e0` `perf: scope sidebar row state and title measurement`
- **Task 4:** `71a4039` `perf: project session summary facts incrementally`
- **Task 5:** `b92d179` `perf: invalidate image annotations by key`
- **Task 6:** `a8232d1` `test: verify runtime performance governance`
- **Final review fix wave:** `5e48061` `fix: harden runtime performance contracts`（最终代码/证据提交；`e754562` 是同代码的 amend 前 benchmark tree）

### Baseline and task verification

- 初始隔离 `scripts/test-client.mjs`：292/292 通过，0 failed，0 skipped。
- 初始并行 `npm test` 首次运行时，`test-client.mjs` 在 402 秒处出现一次 file-level timeout；同一基线的隔离运行 292/292 通过，复跑后全量通过。该现象记录为测试执行器并发/时长抖动，不是产品断言失败。
- Task 1：focused mutation tests 2/2；正文四套回归 27/27；`test-client.mjs` 294/294；均 0 skipped。
- Task 2：derived-source GREEN；通知/侧栏/搜索窗口回归 35/35；0 skipped。评审发现 equality 语义缺陷，修复后用 `NaN`、signed zero 和 custom equality 覆盖。
- Task 3：direct sidebar 69/69；focused title/browser 13/13；sidebar/workspace/status/search-window 111/111；reviewer-fix 后全量 `npm test` 685/685，0 skipped。
- Task 4：summary projector 4/4；summary/Forge 37/37；0 skipped。评审发现三项兼容性缺陷，修复为 fallback 同序、单次完整发布和 Turn id 校验。
- Task 5：keyed/static 2/2；图片批注两套 64/64；图片相关浏览器回归 4/4；0 skipped。
- Task 6 targeted structural tests：9/9；正文与图片回归：91/91；shared-title metric test：1/1；均 0 skipped。

### Final full-suite verification

```text
tests 698
pass 698
fail 0
cancelled 0
skipped 0
todo 0
duration_ms 391392.0888
```

命令使用显式 Playwright、DSH ASAR、Chrome channel 环境；浏览器用例未跳过。

### Structural performance evidence

- `mountCodexBody` 的 body-level MutationObserver 实例数：**1**；四类正文订阅共享该 bus。
- 侧栏标题相关 ResizeObserver 实例数：idle **1**，hover **1**；hover 不新增实例或目标。
- 每个挂载标题仍观察 viewport/text 两个目标：**2 × 标题数**，外观测量语义不变。
- Assistant token-only 根快照发布导致的 summary facts 新发布次数：**0**。
- 图片批注写 key A 时 key B 的通知次数：**0**；同一 microtask 内 store bridge + 显式 target bump 对 key A 的通知次数：**1**。
- 图片 UI 源中 global `imageAnnotationIntegrationUseRevision(runtime)` 调用数：**0**。

### Bundle record

- Before（BASE `5848b2f`）：**1,033,097 bytes**；gzip **260,291 bytes**；SHA-256 `ab111621bb4f9b557fc878922fe8286389e9a9288933f332c4cd7c5a16c7b019`
- After final fix wave：**1,057,781 bytes**；gzip **265,736 bytes**；SHA-256 `5c119e0a27b5820b4b3d1dd1ddd710ac52d6bdfecb17c8fce51c127264393928`
- Size delta：+24,684 bytes（+2.39%）；gzip delta：+5,445 bytes（+2.09%）。这是本次增量投影、keyed 路由和测试/注册代码的成本；不得据此声明生产 FPS 提升。

### Zero visual/style verification

- `git diff --name-only "$BASE"..HEAD -- '*.css' 'assets/*.css'`：无输出。
- `git diff --check`：通过。
- `git diff --check "$BASE"..HEAD`：通过。
- 产品源码未修改 CSS、可见 DOM 顺序/class/文案/ARIA、动画/transition、焦点/滚动或宿主动作调用；搜索窗口与 Forge live follow 仅做回归。

### Approved deviations

- Task 3 经用户明确批准，新增 `scripts/test-sidebar-recents.mjs` 的 test-only direct-render harness 扩展，用于展开 `SessionRowStatus` 的 `render` prop；产品 DOM 不变。
- Task 3 全量集成时把 chrome 使用的 `EMPTY_UNREAD_SOURCE` 与 `notificationUnreadCount` 归属移入 `src/chrome.js`，修复 standalone chrome/pins fixture，不改变通知行为。
- Task 4 按真实 host 与既有 full-scan 行为，用 `nodes.values()` insertion order 对齐 keyed 与 fallback，未改用 `chat.order`。

### Deferred minor findings

- Task 1：补一个抛错订阅者之后的正常订阅者、活跃订阅时 `dispose()` 清理、固定属性白名单说明。
- Task 3：direct-render harness 以函数名识别 `SessionRowStatus`；hidden-remount 未重复断言 CSS 变量。
- Task 5 的 `subscribeKey` dispose 后注册、重复 unsubscribe 与 stale cleanup 已在 `5e48061` 修复并覆盖；不再遗留。

### Post-review fix wave

- Summary projector 现在在进入 keyed 模式前验证 Node/Turn 声明源的 `subscribe`/`getSnapshot` 能力；任一源不可用时在同一 update 内释放全部 keyed 订阅与贡献，只发布完整 full fallback，并新增 hybrid host 与 malformed Node content 回归。
- 补齐 summary 生命周期回归：Node/Turn removal 释放订阅并移除 facts、多个 projector listeners 独立退订且仅最后一个释放 root/keyed sources、listener 异常隔离。
- 新增通知面板关闭/打开时的 full items store 直接订阅计数测试，以及使用真实 `SessionRowStatus` render prop 的逐行渲染隔离测试。
- `subscribeKey` 增加 disposed 后 no-op、局部幂等 unsubscribe 与 stale map 删除保护；`createTitleMeasurementBus` 增加同类 stale cleanup 保护和 focused regression。
- Task 6 targeted structural test 的预期计数由 7 修正为实际的 9（其中 4 个 summary projector tests）。
- 修复后全量 `npm test`：**698/698 pass，0 failed，0 skipped**（duration 391,392.0888 ms）。一次修复过程中曾出现通知 rail geometry 计时抖动，隔离测试通过且完整复跑全绿，未修改产品行为。

### Same-fixture frame / long-task comparison

- 夹具：既有 `workspaceOverlayFixture`，120 个 catalog 会话，实际挂载 20 个 `.dsc-thread`；初始化后对 20 个可见行执行 120 次状态更新（每 8 ms 一次），加载与测量总计约 6.5 秒。
- 浏览器：同一 headless Chrome，同一 DSH ASAR fixture，`Emulation.setCPUThrottlingRate = 4`，baseline 与 final 各运行 3 次，取中位数。
- Baseline bundle（`5848b2f`）：long tasks 中位数 **2**，总时长 **306 ms**，max **193 ms**；frame intervals 中位数 **16.7 ms**，p95 **16.8 ms**，max **166.7 ms**，>50 ms **1**。
- Final bundle（最终代码/证据提交 `5e48061`；benchmark tree `e754562` 与其 bundle 字节一致）：long tasks 中位数 **2**，总时长 **296 ms**，max **184 ms**；frame intervals 中位数 **16.7 ms**，p95 **16.8 ms**，max **166.7 ms**，>50 ms **1**。
- 结论：在该合成工作负载下，长任务数量、帧间隔中位数/p95 与超 50 ms 帧数均未回归；总长任务耗时与单次最大长任务略低。该结果不构成生产 FPS 或固定毫秒收益承诺。临时 benchmark 测试已在测量后移除，不进入提交。
