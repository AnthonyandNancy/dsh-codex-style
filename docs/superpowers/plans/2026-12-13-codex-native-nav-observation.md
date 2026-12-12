# 侧栏原生导航观察范围测量 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 测准 sidebar 无关 mutation 触发的导航全量同步成本，保护纯位置变化、动态替换与清理行为；在证明安全过滤类别前保留生产实现。

**Architecture:** 用现有真实React/浏览器夹具挂载 `useNativeExtensionNavigation`，仅测试作用域计数全量查询、anchor测量和四个定位属性写入。先建立布局依赖与cleanup合同及五次workload；position-only shift和扩展样式依赖未证明可排除，因此生产过滤HOLD，不添加新observer或重构sync。

**Tech Stack:** `clientComponentFixture`、Playwright/Chrome、installed DSH ASAR中的React、真实MutationObserver/ResizeObserver/RAF、Node `node:test`。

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

## 1. 安全边界与文件

设计：[后续规格 3.3](../specs/2026-12-13-codex-performance-followup-design.md)，执行环境：[总索引](2026-12-13-codex-performance-followup-index.md)。

- **Read：**`src/chrome.js:111–235`；full sync150–214、RAF216、whole-sidebar MO217–218、target-only RO219–220、cleanup223–233。
- **Modify：**`scripts/test-client.mjs`，复用 `clientComponentFixture(t,expose,bootScript)`（原9632）；不使用 `scripts/test-navigation.mjs`，后者测试后退/前进history而不是此hook。
- **Create（执行时）：**`docs/superpowers/specs/2026-12-13-codex-native-nav-observation-decision.md`。
- **不改：**`src/chrome.js`、导航CSS、slot/Host入口、observer数量/目标。

「nav外」不等于「与geometry无关」。target ResizeObserver只看尺寸，sidebar上方内容增高可让target.top移动但width/height不变；MO当前就是触发位置重测的路径。本项目还存在基于aria-label的样式/attr内容，第三方扩展也可能如此，不能把aria-label统一视为布局无关。所有未知记录保持原schedule是当前安全默认。

本计划deliverable是测量/合同，当前不承诺降低生产sync。未来真实证据证明某个具体scope布局无关后，另行设计最小record过滤，而不是预先合并一个默认生效的predicate。

根因自检已在指定安装ASAR + Chrome隔离夹具运行原文三个新测试：3 pass/0 fail/0 skip。纯位置从top154变334、width64/height180不变时，MO1/RO0而CSS top正确更新；同步1000噪声已有合批成1次sync，跨frame30噪声本机15次sync，不能宣称每mutation必重测或固定15次。待处理RAF取消、相关属性/变量/priority恢复及nav replacement另有局部信号证据。夹具不加载插件CSS，不证明完整生产像素/CPU或outerHTML严格相等；额外outerHTML探针发现现有cleanup可能留下空style属性，此边界不在本计划修改范围。证据与保留的失败探针见 [根因自检报告](2026-12-13-codex-performance-plan-self-check.md)。

## 2. Task D1：浏览器真实observer/workload计数

**Files:** Modify `scripts/test-client.mjs`，在 `clientComponentFixture` 之后新增helper与测试。

**Interfaces:**
- Consumes `clientComponentFixture(t,'useNativeExtensionNavigation',bootScript)`、`modelPickerBrowserSkip`。
- Produces `navMeasureBrowser(t)`；browser `window.navMeasure` 包含 `paint/rect/counts/reset/geometry/nav/before/snapshot/focus/unmount/workload`；diagnostic `{case:'nav',elapsedMs,counts}`，runner匹配唯一workload测试。

- [ ] **Step 1：添加完整隔离夹具。**

```js
async function navMeasureBrowser(t) {
  return clientComponentFixture(t, 'useNativeExtensionNavigation', String.raw`
const stage = document.createElement('section');
stage.style.cssText = 'width:200px;position:relative';
stage.innerHTML = '<div id="nm-host" data-slot="sidebar"><div id="nm-geometry" style="font:14px/20px monospace;overflow-wrap:anywhere">x</div><div id="nm-noise" style="position:fixed;left:-10000px;width:20px;height:20px;overflow:hidden">x</div><nav><div><button aria-label="Extension"><span data-slot="sidebar.panellist"><svg width="20" height="20"></svg></span><span>Extension</span></button><button aria-label="Unpin">Pin</button></div><button aria-haspopup="menu">More</button></nav></div><div id="nm-anchor" style="width:64px;height:180px"></div><input id="nm-focus"><div id="nm-seat"></div>';
document.body.append(stage);
const host = stage.querySelector('#nm-host'), nav = host.querySelector('nav');
const anchor = stage.querySelector('#nm-anchor');
const noise = stage.querySelector('#nm-noise').firstChild;
const geometry = stage.querySelector('#nm-geometry').firstChild;
const raf = window.requestAnimationFrame.bind(window);
const paint = async () => { for (let i = 0; i < 3; i++) await new Promise(r => raf(r)); };
const counts = { syncs: 0, geometryReads: 0, styleWrites: 0 };
const reset = () => { for (const key of Object.keys(counts)) counts[key] = 0; };
const query = host.querySelectorAll.bind(host);
host.querySelectorAll = selector => {
  if (selector === '[data-slot="sidebar.panellist"]') counts.syncs++;
  return query(selector);
};
const read = anchor.getBoundingClientRect.bind(anchor);
anchor.getBoundingClientRect = () => { counts.geometryReads++; return read(); };
const rect = () => { const b = read(); return { left: b.left, top: b.top, width: b.width, height: b.height }; };
const write = nav.style.setProperty.bind(nav.style);
nav.style.setProperty = (...args) => { counts.styleWrites++; return write(...args); };
write('--dsc-extension-left', '11px', 'important');
const attrs = ['data-dsc-extension-nav','data-dsc-extension-entry','data-dsc-extension-hidden','data-dsc-extension-row','data-dsc-extension-pin','data-dsc-extension-glyph','data-dsc-extension-label','title'];
const props = ['--dsc-extension-left','--dsc-extension-top','--dsc-extension-width','--dsc-extension-height'];
const nodes = [nav, ...nav.querySelectorAll('*')];
const snapshot = () => nodes.map(node => ({
  attrs: attrs.map(key => [key, node.getAttribute(key)]),
  props: props.map(key => [key, node.style.getPropertyValue(key), node.style.getPropertyPriority(key)])
}));
const before = snapshot();
const sidebar = { hide() {}, pins: { canPin: () => true }, pinMenu: { open() {} } };
const target = { current: anchor };
const panels = [{ id: 'ext', label: 'Extension', available: true }];
const pins = { available: true, unpinned: [] };
function Seat() { P.useNativeExtensionNavigation(sidebar, target, panels, pins, true, true); return null; }
const root = fixtureModules['react-dom/client'].createRoot(stage.querySelector('#nm-seat'));
root.render(h(Seat));
await paint();
window.navMeasure = {
  paint, rect, counts, reset, geometry, nav, before, snapshot,
  focus: () => stage.querySelector('#nm-focus').focus({ preventScroll: true }),
  unmount: () => root.unmount(),
  async workload(name, n) {
    await paint(); reset(); const start = performance.now();
    if (name === 'outside-burst') {
      for (let i = 0; i < n; i++) noise.data = 'burst ' + i;
    } else if (name === 'outside-per-frame') {
      for (let i = 0; i < n; i++) { noise.data = 'frame ' + i; await new Promise(r => raf(r)); }
    } else { throw Error(name); }
    await paint();
    return { name, updates: n, elapsedMs: performance.now() - start, counts: { ...counts } };
  }
};
window.ready = true;
`);
}
```

只包装具体host/anchor/nav对象，不全局patch prototype。rect oracle调用原始read，不污染geometry计数。夹具不加载本插件CSS，目的是隔离hook合同；不能据此宣布真实样式/像素等价。浏览器里的DOM/样式仅fixture，不是产品改动。

- [ ] **Step 2：加入workload测试。**

```js
test('native nav workload records external mutations', { skip: modelPickerBrowserSkip }, async t => {
  const { page, errors, consoleErrors, failedRequests } = await navMeasureBrowser(t);
  const samples = [];
  for (const [name, n] of [['outside-burst', 1000], ['outside-per-frame', 30]]) {
    const result = await page.evaluate(([name, n]) => navMeasure.workload(name, n), [name, n]);
    samples.push(result);
    assert.ok(result.counts.syncs > 0, 'HOLD baseline still syncs on external mutations');
    assert.equal(result.counts.geometryReads, result.counts.syncs);
    assert.equal(result.counts.styleWrites, result.counts.syncs * 4);
  }
  t.diagnostic('[dsc-perf] ' + JSON.stringify({ case: 'nav',
    elapsedMs: samples.reduce((sum, sample) => sum + sample.elapsedMs, 0), counts: { samples } }));
  assert.deepEqual(errors, []);
  assert.deepEqual(consoleErrors, []);
  assert.deepEqual(failedRequests, []);
});
```

- [ ] **Step 3：完整环境下build并跑workload，保存五次。**

```bash
npm run build
node --test --test-name-pattern='^native nav workload records external mutations$' scripts/test-client.mjs
node scripts/bench-runtime-performance.mjs nav .investigation/perf-followup/nav-before.json
```

预期1pass/0fail/0skip，外部mutation确有sync。一次burst1000可以合帧，不断言1000次sync；per-frame30也不固定精确30，因真实observer/RAF/RO顺序。`styleWrites=4*syncs`只在稳定结构/每sync找到同一nav时成立，此fixture保证这些条件。elapsed包含等待RAF的wall time，不叫script/layout CPU time。

- [ ] **Step 4：审查后独立提交。**

```bash
git add scripts/test-client.mjs
git commit -m "test: characterize native navigation mutation workload"
```

## 3. Task D2：位置变化与待处理RAF清理合同

**Files:** Modify `scripts/test-client.mjs`；`src/chrome.js`不改。

**Interfaces:** Consumes D1 fixture；Produces两个现状必须通过的行为测试。它们是characterization/guardrail，不虚构产品修复RED。

- [ ] **Step 1：写两个完整测试。**

```js
test('native nav keeps position-only shifts with unchanged target size', { skip: modelPickerBrowserSkip }, async t => {
  const { page, errors, consoleErrors, failedRequests } = await navMeasureBrowser(t);
  const result = await page.evaluate(async () => {
    const f = navMeasure;
    await f.paint(); f.focus();
    const before = f.rect(), focus = document.activeElement;
    const scroll = document.scrollingElement.scrollTop;
    f.reset();
    f.geometry.data = 'geometry text '.repeat(15);
    await f.paint();
    return { before, after: f.rect(), top: f.nav.style.getPropertyValue('--dsc-extension-top'),
      counts: { ...f.counts }, focusKept: document.activeElement === focus,
      scrollKept: document.scrollingElement.scrollTop === scroll };
  });
  assert.equal(result.before.width, result.after.width);
  assert.equal(result.before.height, result.after.height);
  assert.notEqual(result.before.top, result.after.top, 'outside text shifts position only');
  assert.ok(Math.abs(parseFloat(result.top) - result.after.top) < 0.01);
  assert.ok(result.counts.syncs > 0);
  assert.ok(result.focusKept); assert.ok(result.scrollKept);
  assert.deepEqual(errors, []); assert.deepEqual(consoleErrors, []); assert.deepEqual(failedRequests, []);
});

test('native nav restores attributes styles and cancels pending RAF on cleanup', { skip: modelPickerBrowserSkip }, async t => {
  const { page, errors, consoleErrors, failedRequests } = await navMeasureBrowser(t);
  const result = await page.evaluate(async () => {
    const f = navMeasure;
    f.geometry.data = 'pending';
    await Promise.resolve();
    f.unmount(); f.reset();
    await f.paint();
    return { expected: f.before, actual: f.snapshot(), counts: { ...f.counts } };
  });
  assert.deepEqual(result.actual, result.expected, 'restore values and CSS priorities');
  assert.deepEqual(result.counts, { syncs: 0, geometryReads: 0, styleWrites: 0 });
  assert.deepEqual(errors, []); assert.deepEqual(consoleErrors, []); assert.deepEqual(failedRequests, []);
});
```

cleanup snapshot覆盖所有原nodes的相关属性/四个CSS变量及优先级；不能把恢复后的`setProperty`次数计进取消后帧断言，因此unmount之后再reset。若fixture自身position不稳定，先排除字体/资源加载，不能加固定等待掩盖。

- [ ] **Step 2：运行三个新测试及现有导航/侧栏回归。**

```bash
npm run build
node --test --test-name-pattern='^native nav ' scripts/test-client.mjs
node --test scripts/test-navigation.mjs scripts/test-sidebar-pins.mjs scripts/test-sidebar-recents.mjs
node --test --test-name-pattern='sidebar row status|sidebar title|native.*(glyph|navigation)|grouped sidebar|project toolbar' scripts/test-client.mjs
```

第一命令3pass/0fail/0skip；其余记录真实选中计数。测试名pattern若执行时改名，先确认匹配到测试，不能0pass当成功。

- [ ] **Step 3：人工核查真实DOM支持面，记录而不自动改产品。**

| 场景 | 必须不变 | 当前证据 |
|---|---|---|
| nav内aria-label重命名 |行匹配/title可更新 | 原sync依赖该属性 |
| panellist增删/nav整体替换 |重新发现与绑定事件 | 原host subtree observer |
| sidebar其他内容文字换行 |target同尺寸但位置改变仍重定位 | D2回归 |
| resize/rail展开收起 |四定位变量正确 |原RO+window.resize |
| 同名panel、pin/unpin |不误配隐藏、不搬React DOM |原row匹配及完整原生组件回归 |
| disabled/unmount/待处理帧 |恢复属性/style priority，无残留帧 |D2回归 |

如果以后要实现filter，上表每项都要可重复自动化；本轮没写完动态替换专项就不能据此宣布filter安全。

- [ ] **Step 4：审查后提交合同回归。**

```bash
git add scripts/test-client.mjs
git commit -m "test: guard native navigation geometry and cleanup"
```

## 4. Task D3：生产过滤门禁与决定

**Files:** Create执行时 `docs/superpowers/specs/2026-12-13-codex-native-nav-observation-decision.md`；Read工作量JSON和实际样式；不改source。

**Interfaces:** Consumes五次counts与位置合同；Produces`HOLD`或后续新设计的证据，不产生默认filter。

- [ ] **Step 1：写以下门禁决策正文并补真实测量链接。**

```markdown
# 原生导航观察器过滤决策

日期：2026-12-13。当前状态：HOLD，src/chrome.js生产实现保持原样。

已量化whole-sidebar mutation可触发nav全量查询/anchor测量/四定位变量写入，burst已有RAF合帧。外部文字变化可能只改变anchor位置而不改尺寸；现target-only ResizeObserver不能作为替代信号。

未知记录、childList、characterData和未知样式对aria-label的依赖均不能一概忽略。没有具体scope的geometry-inert证明前，不启用nav外过滤、不新增observer、不拆sync为第二套真相。

本次交付为测量和位置/cleanup合同，不声称生产sync降低。未来若要解锁，须说明：被过滤的精确record类别及DOM scope、当前Host/插件样式依赖、nav替换与位置变化兜底，以及相同真实长侧栏负载的script/style/layout trace前后证据；另行审核再产生TDD修改计划。
```

- [ ] **Step 2：after与source零差异确认。**

```bash
node scripts/bench-runtime-performance.mjs nav .investigation/perf-followup/nav-after.json
git diff -- src/chrome.js
git diff --check
```

预期source diff空；after与before counts相同或真实RAF调度噪声，不宣传“提速”。在总证据写D合同/诊断PASS、生产优化HOLD。

- [ ] **Step 3：审查后独立提交决策。**

```bash
git add docs/superpowers/specs/2026-12-13-codex-native-nav-observation-decision.md
git commit -m "docs: hold navigation filtering until geometry equivalence"
```

## 5. 风险与回退

计数包装只在fixture局部，不应进入生产。若观察到fonts加载或纯位置变化导致记录不稳定，先定位真实信号，不扩大超时/删断言。fixture计时含三RAF等待，仅说明触发与工作量；实际style/layout长任务需独立trace，不能由wall time外推。

本计划没有产品补丁，回退只涉及新测试/记录；不用创建“性能开关”掩盖未知等价性。未来filter若引入图标偏移、pin/menu/focus回归，先回退该独立提交，不能全局patch ResizeObserver/rAF恢复。
