# D · 消息与标题的同帧测量 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 分别检验历史消息全量扫描和标题尺寸通知能否在原执行时点减少读写交错，不牺牲首次显示或后续更新的正确性。

**Architecture:** D1 先用可控反例检验行间依赖，不能证明独立时只交付测试证据。D2 只重排本已同批的读写，不合并独立挂载，不引入新任务。两项独立验收、独立撤回。

**Tech Stack:** Node.js ≥20、`node:test`、Playwright、React `useLayoutEffect`、原有 `ResizeObserver` 和 Chromium 性能面板。

## Global Constraints

- 主方案不修改 CSS 文件、CSS 文本、CSSOM 规则、选择器、动画、过渡、时长、缓动和减少动态效果设置。已有动态尺寸与动画变量的最终值、更新时点和计算公式不变。
- 不改变节点顺序、层级、类名、文案、ARIA、键盘行为、焦点、鼠标命中、滚动锚点、菜单位置和拖放目标。不增加包装节点，不更换 Portal 容器。
- 不改变排序逻辑、项目归属、归档、置顶、完成、未读、通知、权限、错误与恢复语义。宿主动作的次数、顺序及参数不变，不改宿主共享快照。
- 不节流、不防抖、不降帧、不延迟首帧、不新增定时器和跨帧任务。不关闭功能，不改变现有订阅启停、观察器释放及隐藏后恢复的时机。
- 不增加第二个渲染器、第三方运行时依赖、全局缓存、全局观察器、全局补丁或用户开关。不改 DSH、profile、安装包或版本元数据。未来如需构建，`lib/client.js` 只能由项目构建生成。
- 凡是依赖关系不完整、行为无法证明一致或收益无法复现的优化，保留原路径并记录原因。不用比较耗时、内存占用或维护成本更高的新系统替换局部重复计算。

---

按[总索引](2026-12-15-codex-local-rendering-index.md)配置环境，复用[P 的原版与候选对照](2026-12-15-codex-local-rendering-evidence.md)。限单会话执行。先做 D1，D2 在侧栏任务之后独立评估，不要求先合入 D1。

### Task 1: D1 · 区分可批量读取和会相互影响的历史消息

**Files:** Test `scripts/test-body-message-fold.mjs:51–119`；只读 `src/body.js:1439–1707` 的 `mountBodyMessageFold`、`src/body.css:275–300`。当前没有能保证宿主布局独立的公开合同，**本任务默认不改 `src/body.js`**。下列批量读取只存在于测试内存中的对照版本。

**Interfaces:** Consumes: `fixture(t)`、`settle(page)`、`window.__addMessage`、`__read`、`__replaceBubble`、`__stop`；`scanAll()` 在初始化时同步执行，后续由原来的 `run()` 调用。Produces: 原版和受控实验版的首次快照、操作顺序、最终快照及 D1 决策。

- [ ] **Step 1: 在 `scripts/test-body-message-fold.mjs` 追加首次测量测试。** 先使用默认 `fixture(t)`。每组在同一 JS 调用中先卸载初始实例，再放入两个气泡并同步重挂。用节点自己的尺寸读数模拟后一行因前一行收起而重新换行，不替换全局 DOM 原型。原版首次测量必须看到第一行已提交。

```js
async function firstSweep(page, coupled) {
  return page.evaluate(coupled=>{
    __stop();
    document.getElementById('messages').replaceChildren();
    __messageFoldFixtures.clear();
    __addMessage({id:'first',height:900});
    __addMessage({id:'last',height:80});
    const a=__messageFoldFixtures.get('first').bubble;
    const b=__messageFoldFixtures.get('last').bubble;
    const seen=[];
    Object.defineProperty(b,'scrollHeight',{configurable:true,get(){
      const written=a.hasAttribute('data-dsc-body-message-fold');
      seen.push(written);
      return coupled && !written ? 361 : 359;
    }});
    try {
      window.__stopMessageFold=mountBodyMessageFold();
      return {seen,first:a.getAttribute('data-dsc-body-message-fold'),
        last:b.getAttribute('data-dsc-body-message-fold'),
        buttons:document.querySelectorAll('.dsc-body-message-fold-toggle').length};
    } finally { delete b.scrollHeight; }
  },coupled);
}

test('local fold preserves dependent rows on the first sweep',{skip},async t=>{
  const {page,errors}=await fixture(t);
  const result=await firstSweep(page,true);
  assert.deepEqual(result,{seen:[true],first:'collapsed',last:null,buttons:1});
  assert.deepEqual(errors,[]);
});
```

- [ ] **Step 2: 原版先绿。** `node --test --test-name-pattern='local fold preserves' scripts/test-body-message-fold.mjs` 预期 1 通过、0 跳过。若原版首次即不符合，应核对本版本的阈值和同步挂载时机，不得等待下一帧令断言变绿。
- [ ] **Step 3: 建立红灯对照。** 将 `async function fixture(t) {` 改成 `async function fixture(t, source = js) {`，同函数内改为 `await page.addScriptTag({ content: source });`。追加以下只在测试中替换全量循环的函数；`js` 是该文件从 `src/body.js` 读取的原字符串。替换前后保留原清理循环，绝不替换点击或 `touched` 分支。

```js
function experimentalSweep() {
  const anchor='for (const row of liveRows) settleRow(row);';
  assert.equal(js.split(anchor).length,2);
  return js.replace(anchor,()=>`const plan = [];
    for (const row of liveRows) {
      if (!row.isConnected) continue;
      const bubble = bubbleOf(row);
      if (!bubble) continue;
      watchRow(row);
      plan.push({row,bubble,tall:decide(bubble)});
    }
    for (const {row,bubble,tall} of plan) {
      if (disposed || !row.isConnected || !bubble.isConnected ||
          rowBubbles.get(row) !== bubble || bubble.closest(DSC_BODY_MESSAGE_ROW) !== row) continue;
      apply(bubble,tall);
    }`);
}

test('local fold captures why unconditional batching is unsafe',{skip},async t=>{
  const a=await fixture(t), b=await fixture(t,experimentalSweep());
  const plain=await firstSweep(a.page,false), fast=await firstSweep(b.page,false);
  assert.deepEqual(plain.seen,[true]); assert.deepEqual(fast.seen,[false]);
  const visible=({first,last,buttons})=>({first,last,buttons});
  assert.deepEqual(visible(fast),visible(plain));
  const expected=await firstSweep(a.page,true), actual=await firstSweep(b.page,true);
  if (process.env.DSC_CHECK==='D1-negative') assert.deepEqual(visible(actual),visible(expected));
  assert.equal(expected.last,null); assert.equal(actual.last,'collapsed');
  assert.equal(expected.buttons,1); assert.equal(actual.buttons,2);
  assert.deepEqual([...a.errors,...b.errors],[]);
});
```

- [ ] **Step 4: 运行负例。** `DSC_CHECK=D1-negative node --test --test-name-pattern='local fold captures' scripts/test-body-message-fold.mjs` 预期失败，原版一个按钮、无条件批处理两个。去掉 `DSC_CHECK` 后运行同一测试，预期通过。此例证明存在依赖时不能交换读写顺序，不代表用户实际布局已出现这个错误。
- [ ] **Step 5: 补充真实尺寸与滚动锚点回归。** 在 `scripts/test-body-message-fold.mjs` 追加。原夹具内边距上下各 12 px，内容高 335/336/337 对应未折叠总高 359/360/361。先验证量到的数值，再检查阈值。只改变测试容器的大小，不修改产品 CSS。

```js
test('local fold keeps threshold, ownership and scroll through replacement',{skip},async t=>{
  const {page,errors}=await fixture(t);
  await page.evaluate(()=>{
    for(const h of [335,336,337]) __addMessage({id:String(h),height:h});
    __addMessage({id:'wrap',height:null,text:'折叠临界行宽。'.repeat(100)});
  });
  await page.waitForFunction(()=>__read('336').toggleCount===1);
  await settle(page);
  const initial=await page.evaluate(()=>['335','336','337'].map(id=>{
    const r=__read(id);return [r.full,r.toggleCount];
  }));
  assert.deepEqual(initial,[[359,0],[360,1],[361,1]]);
  const stable=await page.evaluate(()=>{
    const scroll=document.querySelector('#scroll');scroll.scrollTop=60;
    const top=scroll.scrollTop;
    __replaceBubble('337');__removeRow('336');__reattachRow('336');
    return top;
  });
  await settle(page);
  assert.equal(await page.locator('#scroll').evaluate(e=>e.scrollTop),stable);
  for(const width of [420,680]) {
    await page.evaluate(w=>__setFlowWidth(w),width);await settle(page);
    const facts=await page.evaluate(()=>['335','336','337','wrap'].map(id=>{
      const r=__read(id);return [r.full>=r.cap+40,r.toggleCount];
    }));
    for(const [tall,n] of facts) assert.equal(n,Number(tall));
  }
  await page.evaluate(()=>__stop());await settle(page);
  assert.equal(await page.locator('.dsc-body-message-fold-toggle').count(),0);
  assert.deepEqual(errors,[]);
});
```

- [ ] **Step 6: 对照真实滚动条。** 分别在有传统滚动条和覆盖式滚动条的测试环境，调节容器高度至仅差一行时会出现/消失滚动条。操作前记录 `clientWidth`、换行数和 `scrollTop`，对照第一帧及稳定帧的按钮位置、最后一行折叠决策、手动展开后缩窗与重挂状态。无法构造临界点记为缺证。分别运行：

```bash
node --test --test-reporter=tap scripts/test-body-message-fold.mjs
node --test --test-reporter=tap scripts/test-local-rendering.mjs
```

- [ ] **Step 7: 判定，不把实验拷入生产。** `bubbleOf` 可能经 `release` 删除折叠标记、控件并解除观察，预收集本身可能产生写入。任何节点失联、换属、清理、容器宽度不稳定、行间关联选择器、未知布局均须在首次副作用前走原有 `settleRow`。无明确、可在不强制逐行布局下识别的安全容器合同，D1 以 HOLD 结束，只保留回归和负例。若后续得到公开合同，另审限制谓词和生产补丁，再用 P 的 `panel`、`styles` 与 `decide` 强制刷新次数决定；没有生产差异时不运行虚假的 D1 候选计时。仅获提交授权时：

```bash
git add scripts/test-body-message-fold.mjs
git commit -m "test: guard first-pass fold decisions against dependent row measurements"
```

撤回仅限此处测试扩展和 `fixture` 可选参数，`src/body.js` 与 `lib/client.js` 应无差异。

### Task 2: D2 · 只分离同一批标题的读取和写入

**Files:** Modify `src/client.js:1139–1227`，Test `scripts/test-client.mjs:10902–11182`，生成 `lib/client.js`。

**Interfaces:** Consumes: 既有 `bus.add(measure,viewport,text)`，返回原清理函数。Produces: `measure()` 可返回本次提交的零参数函数；若返回非函数仍视作原有同步回调。`flush(entries)` 只在当前栈内工作，按原顺序每条读一次写一次。只有一个共享观察器。

- [ ] **Step 1: 在 `scripts/test-client.mjs` 追加读写顺序、重复目标及失效条目测试。**

```js
test('local title batch reads before writes and ignores stale commits',async()=>{
  const observers=[];
  class RO {
    constructor(cb){this.cb=cb;observers.push(this);}
    observe(){} unobserve(){} disconnect(){}
  }
  const {createTitleMeasurementBus}=await loadClientExports('createTitleMeasurementBus',{ResizeObserver:RO});
  const bus=createTitleMeasurementBus(), seq=[];
  const a={}, at={}, b={}, bt={};
  let removeB=false, offB;
  const measure=k=>()=>{
    seq.push('read '+k);
    return ()=>{seq.push('write '+k);if(k==='a' && removeB)offB();};
  };
  const offA=bus.add(measure('a'),a,at);
  assert.deepEqual(seq,['read a','write a']);
  offB=bus.add(measure('b'),b,bt);
  seq.length=0;
  const batch=[{target:a},{target:at},{target:b},{target:bt}];
  observers[0].cb(batch);
  assert.deepEqual(seq,['read a','read b','write a','write b']);
  seq.length=0;bus.setActive(false);bus.setActive(true);
  assert.deepEqual(seq,['read a','read b','write a','write b']);
  seq.length=0;removeB=true;observers.at(-1).cb(batch);
  assert.deepEqual(seq,['read a','read b','write a']);
  offA();offB();
});
```

- [ ] **Step 2: 红灯。** `node --test --test-name-pattern='local title batch' scripts/test-client.mjs`，预期首次只记录 `read a`，原总线没有执行返回的写函数。先在独立性能录制中确认存在一次回调涉及多个标题的强制刷新；若耗时都在 `add` 的单次同步测量，不假定批次能解决，将 D2 停在证据阶段。
- [ ] **Step 3: 在 `createTitleMeasurementBus` 的 `let active = true;` 之后增加局部函数。**

```js
function flush(batch) {
  const writes = [];
  for (const entry of batch) {
    if (!active || entries.get(entry.viewport) !== entry) continue;
    const commit = entry.measure();
    if (typeof commit === 'function') writes.push([entry, commit]);
  }
  for (const [entry, commit] of writes) {
    if (active && entries.get(entry.viewport) === entry &&
        byTarget.get(entry.text) === entry) commit();
  }
}
```

- [ ] **Step 4: 仅在既有三处入口调用。** 用下列代码替换 `ensure()` 内 `observer = new ResizeObserver(...)` 整段；`add` 的同步 `measure();` 替换为 `flush([entry]);`，仍在同一 `useLayoutEffect` 返回之前完成。

```js
observer = new ResizeObserver(changes => {
  if (!active) return;
  const measured = new Set();
  for (const change of changes) {
    const entry = byTarget.get(change.target);
    if (entry) measured.add(entry);
  }
  flush(measured);
});
```

`setActive(true)` 内原 `ensure();` 后的 `for` 循环替换为：

```js
for (const entry of entries.values()) {
  observer?.observe(entry.viewport);
  observer?.observe(entry.text);
}
flush(entries.values());
```

- [ ] **Step 5: 在 `ThreadTitle` 的现有 `useLayoutEffect` 中只替换局部 `measure` 声明。** 保持 `title` 依赖、ref、`add` 调用、CSS 变量和 JSX 等价元素不变。不能在提交阶段重读尺寸。

```js
const measure = () => {
  const view = viewport.current;
  const label = text.current;
  if (!view || !label) return;
  const overflow = Math.max(0, label.scrollWidth - view.clientWidth);
  return () => {
    if (viewport.current !== view || text.current !== label) return;
    view.dataset.overflow = String(overflow > 1);
    view.style.setProperty('--dsc-title-shift', -overflow + 'px');
    view.style.setProperty('--dsc-title-duration', overflow / 30 + 's');
  };
};
```

- [ ] **Step 6: 绿灯、交互和成本验证。**

```bash
npm run build
node --test --test-name-pattern='local title batch|title measurement|sidebar titles share|unmounting an active tree|hidden initial sidebar' scripts/test-client.mjs
node --test scripts/test-local-rendering.mjs
node scripts/bench-local-rendering.mjs D2
```

预期：新测试和原有单观察器、过期清理、隐藏恢复、改名与宽度变化用例全部通过。宽度差 0、1、2 px 时 `overflow` 标记应分别为 `false/false/true`；位移和时长公式保持原值。标题焦点/悬浮时检查实际动画、长短标题互换以及隐藏恢复首帧。另录制同一批 `ResizeObserver` 回调和 `setActive(true)` 引起的 `UpdateLayoutTree`，按堆栈区分 `add`、`flush`、`measure`。以 P 的 `width`、`sidebar` 为主，确认 `titleRead` 非零、批内强制刷新减少且 `styles` 过阈值；用 `rename` 与 `reorder` 检查闭包分配和首次挂载成本。没有多条目收益、出现新的循环通知或变化次序影响布局时，整体撤回总线及标题闭包变化。

- [ ] **Step 7: 提交点。** 只有通过总索引的工作量、行为、时间和负对照要求且另获授权后：

```bash
git add src/client.js scripts/test-client.mjs lib/client.js
git commit -m "perf: separate title reads and writes within existing measurement batches"
```
