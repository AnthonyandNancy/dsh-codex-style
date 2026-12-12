# 思考标题 Detached 生命周期 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 在思考标题祖先子树被整体移除时，及时释放 `decorated` 强引用登记，同时保持全部可见装饰、ARIA 恢复和 token 更新成本不变。

**Architecture:** 只修改 `mountBodyThinkingHeader` 的 MutationBus subscriber：含 Element removal 的批次才遍历登记集合，清除已断开的 header；不在 characterData token 路径扫描。复用当前 `forget()`、共享 bus 与 resume/dispose，不增加 observer、调度或产品 debug 接口。

**Tech Stack:** Node VM / `node:test`、原生 Element/MutationObserver、现有 MutationBus、installed DSH ASAR + Chrome 回归。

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

## 1. 边界、证据与文件

前置：[总索引](2026-12-13-codex-performance-followup-index.md) Task 0，及 [批准设计](../specs/2026-12-13-codex-performance-followup-design.md)。审计基线 `2b64c3c`。

- `src/body.js:1156–1228`：完整 owner；`decorated:1160`、`forget:1180–1186`、`onRecords:1205–1220`、`onResume:1196–1200`。
- `scripts/test-client.mjs:36–51`：现有 `loadClientExports(expose, globals, modules)`，从 `lib/client.js` 加载真实函数，测试可向 VM 注入 Set/Element。
- `scripts/test-body-reasoning.mjs`：真实宿主 reasoning/tool title/browser parity；不把 Mini DOM 当浏览器布局证据。

问题是强集合生命周期遗漏，不是 observer 未 disconnect。原实现只处理 record target 与 addedNodes；祖先移除后 target 在 header 外，导致 `decorated` 滞留。前台持续时不会触发 resume sweep。

用户授权根因自检后，用当前 bundle 的真实 MutationBus + fake observer 确认：bus保留原record与removedNodes，遗漏位于subscriber；只在内存应用本计划回调，Set由1变0并恢复原ARIA/detail。该证据不是原生observer或heap量测。页面隐藏时现有bus会断开observer（`src/body.js:405–416`），隐藏期间移除仍等resume/dispose清理，本计划不改变它。完整路径、命令和边界见 [根因自检报告](2026-12-13-codex-performance-plan-self-check.md)。

## 2. Task A1：增加隔离的生命周期/成本夹具与 before workload

**Files:** Modify `scripts/test-client.mjs`，将以下 helper 放在 `mountCodexBody installs one body mutation observer` 测试之后；不要改变现有 helper。

**Interfaces:**
- Consumes `loadClientExports('mountBodyThinkingHeader', globals)`。
- Produces `thinkingHeaderAuditFixture() -> Promise<{header,text,ancestor,outer,registry,delivery,resume,dispose}>`；`registry.scans` 只统计装饰 Set 的迭代，不统计其他 Set。

- [ ] **Step 1：写完整 test-only helper。**

```js
async function thinkingHeaderAuditFixture() {
  const sets = [];
  class TrackingSet extends Set {
    constructor(iterable) { super(iterable); this.scans = 0; sets.push(this); }
    [Symbol.iterator]() { this.scans++; return super[Symbol.iterator](); }
  }
  class AuditElement {
    constructor(role, parent = null) {
      this.role = role; this.parentElement = parent;
      this.isConnected = true; this.attributes = new Map(); this.active = true;
    }
    getAttribute(name) { return this.attributes.get(name) ?? null; }
    setAttribute(name, value) { this.attributes.set(name, String(value)); }
    removeAttribute(name) { this.attributes.delete(name); }
    matches(selector) {
      return this.role === 'header' && this.active &&
        selector.startsWith('[data-process-activity="thinking"]');
    }
    closest(selector) {
      for (let node = this; node; node = node.parentElement) {
        if (node.matches(selector)) return node;
      }
      return null;
    }
    querySelector(selector) {
      if (this.role !== 'header') return null;
      if (selector.startsWith(':scope > [data-shimmer]')) return this.text;
      if (selector === '[data-dsc-body-thinking-detail]' &&
          this.text.getAttribute('data-dsc-body-thinking-detail') !== null) return this.text;
      return null;
    }
    querySelectorAll(selector) {
      if (this.role === 'ancestor' && selector === '[data-process-activity="thinking"]') {
        return [this.header];
      }
      return [];
    }
  }
  const outer = new AuditElement('outer');
  const ancestor = new AuditElement('ancestor', outer);
  const header = new AuditElement('header', ancestor);
  const text = new AuditElement('text', header);
  text.textContent = 'Thinking · detail'; header.text = text; ancestor.header = header;
  header.setAttribute('aria-label', 'original');
  let subscription;
  const bus = { subscribe(spec) {
    subscription = spec;
    return () => { subscription = undefined; };
  } };
  const { mountBodyThinkingHeader } = await loadClientExports('mountBodyThinkingHeader', {
    Set: TrackingSet, Element: AuditElement, MutationObserver: class {},
    document: { body: outer, querySelectorAll: () => header.isConnected ? [header] : [] }
  });
  const dispose = mountBodyThinkingHeader({ get(name) {
    return name === 'locale' ? { bind: () => key =>
      key === 'message.turnProcess.separator' ? ' · ' : key } : undefined;
  } }, bus);
  const registry = sets.find(set => set.has(header));
  assert.ok(registry, 'fixture must observe the real decorated Set');
  return { header, text, ancestor, outer, registry,
    delivery: records => subscription.onRecords(records),
    resume: () => subscription.onResume(), dispose };
}
```

这是只模拟该函数所需 selector 的 VM 契约测试，不拿它测 CSS、真实 GC 或渲染耗时。`TrackingSet` 只存在该 VM，不 patch Node/浏览器全局。

- [ ] **Step 2：先写能在修复前后运行的工作量记录。**

```js
test('thinking header workload records lifecycle cost', async t => {
  const f = await thinkingHeaderAuditFixture();
  try {
    const beforeScans = f.registry.scans;
    const start = performance.now();
    for (let i = 0; i < 1000; i++) f.delivery([{
      type: 'characterData', target: { parentElement: f.header },
      addedNodes: [], removedNodes: []
    }]);
    const tokenScans = f.registry.scans - beforeScans;
    f.header.isConnected = false;
    f.delivery([{ type: 'childList', target: f.outer,
      addedNodes: [], removedNodes: [f.ancestor] }]);
    t.diagnostic('[dsc-perf] ' + JSON.stringify({ case: 'body',
      elapsedMs: performance.now() - start,
      counts: { tokens: 1000, tokenScans, retainedAfterRemoval: f.registry.size } }));
    assert.equal(tokenScans, 0, 'token text must not scan the decorated registry');
  } finally { f.dispose(); }
});
```

- [ ] **Step 3：build，运行 workload，并保存五次 before。**

```bash
npm run build
node --test --test-name-pattern='^thinking header workload records lifecycle cost$' scripts/test-client.mjs
node scripts/bench-runtime-performance.mjs body .investigation/perf-followup/body-before.json
```

预期 workload 1 pass/0 fail/0 skip；修复前 `retainedAfterRemoval=1`、`tokenScans=0`。计时不代表浏览器 heap 释放时间，不加绝对毫秒上限。runner 来自总索引 Task 1。

- [ ] **Step 4：测试夹具审查后提交（提交需授权）。**

```bash
git add scripts/test-client.mjs
git commit -m "test: characterize thinking header lifecycle workload"
```

## 3. Task A2：祖先移除回归先红，再最小修复

**Files:** Modify `scripts/test-client.mjs`、`src/body.js:1205–1220`；Generate `lib/client.js`。

**Interfaces:** Consumes A1 fixture；Produces 不变的 `mountBodyThinkingHeader(ctx,bus) -> disposer`，不加产品参数/导出。

- [ ] **Step 1：写失败回归。**

```js
test('thinking header releases a detached ancestor in the removal batch', async () => {
  const f = await thinkingHeaderAuditFixture();
  try {
    assert.equal(f.registry.size, 1);
    assert.equal(f.header.getAttribute('aria-label'), '正在思考 detail');
    f.header.isConnected = false;
    f.delivery([{ type: 'childList', target: f.outer,
      addedNodes: [], removedNodes: [f.ancestor] }]);
    assert.equal(f.registry.size, 0, 'detached header must not remain strongly registered');
    assert.equal(f.header.getAttribute('aria-label'), 'original');
    assert.equal(f.text.getAttribute('data-dsc-body-thinking-detail'), null);
    f.delivery([{ type: 'childList', target: f.outer,
      addedNodes: [], removedNodes: [f.ancestor] }]);
    assert.equal(f.registry.size, 0, 'cleanup must be idempotent');
  } finally { f.dispose(); }
});
```

- [ ] **Step 2：旧产品运行看红。**

```bash
npm run build
node --test --test-name-pattern='^thinking header releases a detached ancestor in the removal batch$' scripts/test-client.mjs
```

预期 assertion `detached header must not remain strongly registered`：actual 1、expected 0。若是 fixture/export/语法错误，先修测试，不把错误红算成有效回归。

- [ ] **Step 3：替换 `onRecords` 完整 callback，其余函数不变。**

```js
    onRecords: records => {
      const candidates = new Set();
      let elementRemoved = false;
      for (const record of records) {
        if (record.type === 'childList' && !elementRemoved) {
          for (const node of record.removedNodes ?? []) {
            if (node instanceof Element) { elementRemoved = true; break; }
          }
        }
        const header = hostOf(record.target);
        if (header) candidates.add(header);
        for (const node of record.addedNodes ?? []) {
          if (!(node instanceof Element)) continue;
          const owner = node.closest?.(DSC_BODY_THINKING_HOST);
          if (owner) candidates.add(owner);
          for (const inner of node.querySelectorAll?.(DSC_BODY_THINKING_HOST) ?? []) candidates.add(inner);
        }
      }
      for (const header of candidates) {
        if (header.isConnected && header.matches(DSC_BODY_THINKING_HEADER)) decorate(header);
        else forget(header);
      }
      if (elementRemoved) {
        for (const header of decorated) {
          if (!header.isConnected) forget(header);
        }
      }
    },
```

Set 迭代时删除当前项是合法 JS；不要 `[...decorated]` 再复制，且只检查 disconnected，不在此扩大重扫范围。对同批 remove+insert 后仍 connected 的 header 不 `forget`，保留其原 priorLabel 和装饰。空/text removal 不遍历 registry。

- [ ] **Step 4：绿测 + token/observer 既有回归。**

```bash
npm run build
node --test --test-name-pattern='thinking header|runtime mutation bus|mountCodexBody installs one body mutation observer' scripts/test-client.mjs
```

预期所有选中项通过、0 skip；A1 retainedAfterRemoval 从1变0，tokenScans 仍0，body observer 仍1。

- [ ] **Step 5：完整补充边界测试。**

```js
test('thinking header keeps connected moves and avoids text-removal sweeps', async () => {
  const f = await thinkingHeaderAuditFixture();
  try {
    const scans = f.registry.scans;
    f.delivery([{ type: 'childList', target: f.outer,
      addedNodes: [], removedNodes: [{ nodeType: 3 }] }]);
    assert.equal(f.registry.scans, scans, 'text removals are not Element removals');
    f.delivery([{ type: 'childList', target: f.outer,
      addedNodes: [f.ancestor], removedNodes: [f.ancestor] }]);
    assert.equal(f.registry.size, 1, 'connected reparent keeps decoration');
    assert.equal(f.header.getAttribute('aria-label'), '正在思考 detail');
    f.header.isConnected = false;
    f.resume();
    assert.equal(f.registry.size, 0);
    f.header.isConnected = true;
    f.resume();
    assert.equal(f.registry.size, 1, 'resume redecorates a reconnected header');
  } finally { f.dispose(); }
  assert.equal(f.registry.size, 0);
  assert.equal(f.header.getAttribute('aria-label'), 'original');
});
```

- [ ] **Step 6：重跑 + 保存 after，确认成本只发生在 removal 批次。**

```bash
npm run build
node --test --test-name-pattern='thinking header|runtime mutation bus|mountCodexBody installs one body mutation observer' scripts/test-client.mjs
node scripts/bench-runtime-performance.mjs body .investigation/perf-followup/body-after.json
git diff --check
git diff -- src/body.js scripts/test-client.mjs
```

预期 after retained0、tokenScans0；不要由 Set 释放推导固定 heap bytes/FPS 收益。

- [ ] **Step 7：审查后独立提交。**

```bash
git add src/body.js scripts/test-client.mjs lib/client.js
git commit -m "fix: release detached thinking header registrations"
```

## 4. Task A3：真实宿主源/构建产物回归

**Files:** Test `scripts/test-body-reasoning.mjs`、`scripts/test-body-smoothing.mjs`、`scripts/test-body-work-steps.mjs`、`scripts/test-body-message-fold.mjs`、`scripts/test-body-markdown.mjs`；不改样式。

**Interfaces:** Consumes A2 build 和总索引环境；Produces 源码/产物双入口的真实 Host 行为日志。

- [ ] **Step 1：源码路径运行。**先设总索引全部环境，包含 `CODEX_PLAYWRIGHT_MODULE`。

```bash
node --test scripts/test-body-reasoning.mjs scripts/test-body-smoothing.mjs scripts/test-body-work-steps.mjs scripts/test-body-message-fold.mjs scripts/test-body-markdown.mjs
```

预期0 fail/0 skip。检查 thinking 可展开、摘要实时更新、完成后恢复、tool entrance scoped、reduced motion、fold、滚动等原断言。

- [ ] **Step 2：同一 reasoning 测试走生成 bundle。**

```bash
DSH_BODY_BUNDLE=lib/client.js node --test scripts/test-body-reasoning.mjs
```

预期1 pass/0 fail/0 skip；source 与 bundle entry 行为一致。不得更改原断言或增加可见 debug 属性。

- [ ] **Step 3：记录证据并送 spec/quality review。**在总证据文档记录 A1/A2/A3 的具体命令、counts、红测错误、after输出、真实回归数量以及 task commit。说明 strong Set 不再保留 ≠ 已测整个堆无泄漏；若要量实际 heap，另用 opt-in 前台多次切换会话和 GC 后 detached tree profile，不加入常规 CI 毫秒预算。

## 5. 回退/停止

- 若 characterData token 开始遍历 decorated、observer 增加、connected move 丢装饰、restore ARIA 错误或 browser 测试回归：停止该 task，不扩大到全树扫描解决。
- 用 A2 独立提交回退，不撤销其他模块；回退后重新 build+对应回归。
- 未经用户集成授权，不执行 `git revert`、安装、发布或写 profile。
