# A、B · 侧栏排序与 React 局部更新 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 消除相同排序结果引起的第二轮更新，验证是否还能跳过无关会话状态通知和相同标题的重复计算。

**Architecture:** 排序只在父组件接收处比较。状态源和父树更新是两条独立路径，前者只投影该消费者使用的字段，后者只复用纯标题组件。事件处理、菜单、选中、拖放与相对时间仍由原行负责。

**Tech Stack:** Node.js ≥20、React、Cordis、`node:test`、ASAR 与 Playwright。

## Global Constraints

- 主方案不修改 CSS 文件、CSS 文本、CSSOM 规则、选择器、动画、过渡、时长、缓动和减少动态效果设置。已有动态尺寸与动画变量的最终值、更新时点和计算公式不变。
- 不改变节点顺序、层级、类名、文案、ARIA、键盘行为、焦点、鼠标命中、滚动锚点、菜单位置和拖放目标。不增加包装节点，不更换 Portal 容器。
- 不改变排序逻辑、项目归属、归档、置顶、完成、未读、通知、权限、错误与恢复语义。宿主动作的次数、顺序及参数不变，不改宿主共享快照。
- 不节流、不防抖、不降帧、不延迟首帧、不新增定时器和跨帧任务。不关闭功能，不改变现有订阅启停、观察器释放及隐藏后恢复的时机。
- 不增加第二个渲染器、第三方运行时依赖、全局缓存、全局观察器、全局补丁或用户开关。不改 DSH、profile、安装包或版本元数据。未来如需构建，`lib/client.js` 只能由项目构建生成。
- 凡是依赖关系不完整、行为无法证明一致或收益无法复现的优化，保留原路径并记录原因。不用比较耗时、内存占用或维护成本更高的新系统替换局部重复计算。

---

按[总索引](2026-12-15-codex-local-rendering-index.md)及[P](2026-12-15-codex-local-rendering-evidence.md)执行。限定单会话；每个任务用独立的 0.6.0 加 P 起点，先行为、再计数、再耗时。以下提交点仅在另获提交授权且该项已通过时使用。向 `scripts/test-client.mjs` 追加的测试使用文件内既有 `test`、`assert`、`loadClientExports` 和 `clientComponentFixture`。

### Task 1: A · 排序接收端复用相等值

**Files:** Modify `src/chrome.js:696,747,860`；Test `scripts/test-client.mjs`、`scripts/test-local-rendering.mjs`、`scripts/test-sidebar-recents.mjs:755–895`、`scripts/test-sidebar-pins.mjs`。只读 `src/client.js:1921–1949,2079–2095`，构建产物 `lib/client.js`。

**Interfaces:** Consumes: `onActiveOrders(orders)` 的 `Record<string,string[]>`；首次由插件自己的 `Object.fromEntries` 生成，每次新建数组。Produces: `reuseActiveOrders(previous,next)` 返回旧对象或完整新对象。不可过滤回传、切片、重排键或把顺序比较用于整个目录。

- [ ] **Step 1: 在 `scripts/test-client.mjs` 追加等值与反例测试。**

```js
test('local orders preserve every workspace and member', async () => {
  const api = await loadClientExports(
    'pick: typeof reuseActiveOrders === "function" ? reuseActiveOrders : undefined');
  assert.equal(typeof api.pick,'function');
  const ids=Object.freeze(['pin','normal','offscreen','archived']);
  const prev=Object.freeze({w:ids,empty:Object.freeze([])});
  const same={w:[...ids],empty:[]};
  assert.equal(api.pick(prev,same),prev);
  for (const next of [
    {w:ids}, {w:ids,empty:[],extra:[]}, {empty:[],w:ids},
    {w:['pin','normal','archived','offscreen'],empty:[]},
    {w:['pin','renamed-id','offscreen','archived'],empty:[]},
    {w:['pin','normal','offscreen'],empty:[]}, {w:[],empty:ids}
  ]) assert.equal(api.pick(prev,next),next);
  const special=Object.fromEntries([['__proto__',['u']],['constructor',[]]]);
  assert.equal(api.pick(special,structuredClone(special)),special);
  assert.equal(api.pick(null,same),same);
});
```

- [ ] **Step 2: 在 `scripts/test-local-rendering.mjs` 增加真实父树反例。** 独立候选执行时检查单项计数，基线或其他候选只做行为对照。时间边界不靠新增产品定时器修复。

```js
test('local orders remove only the second tree pass', async t => {
  const l=await lab(); t.after(()=>l.close());
  const samples=[];
  for (const code of [l.base,l.candidate]) {
    const p=await l.open(code,{count:true});
    try {
      const record=await p.page.evaluate(async()=>{
        const titles=()=>Array.from(document.querySelectorAll('.dsc-thread-title'),n=>n.textContent);
        const before=titles();
        lr.counts={}; lr.orderLog=[]; let updates=0;
        const off=lr.ctx.sessions.list.subscribe(()=>updates++);
        for(let i=0;i<24;i++){lr.edit(lr.ids.at(-1),{title:'离屏 '+i}); await lr.frames(3);}
        off();
        const names={...lr.counts}, after=titles(), unchanged=lr.orderLog;
        lr.counts={}; lr.orderLog=[];
        const sequences=[];
        for(let i=0;i<24;i++) {
          lr.edit(lr.ids.at(-1),{updatedAt:i%2?lr.stamp-180*90000:lr.stamp+90000});
          await lr.frames(3); sequences.push(titles());
        }
        return {before,after,updates,names,sequences,actual:lr.counts.order,unchanged,changed:lr.orderLog};
      });
      assert.deepEqual(record.after,record.before);
      assert.equal(record.updates,24); assert.equal(record.names.order,24);
      assert.equal(record.actual,24);
      const original=Array.from({length:12},(_,i)=>['w'+i,
        Array.from({length:15},(_,j)=>'session-'+(i+j*12))]);
      const promoted=structuredClone(original);
      const members=promoted[11][1];
      members.unshift(members.pop());
      assert.equal(record.unchanged.length,24); assert.equal(record.changed.length,24);
      for (let i=0;i<24;i++) {
        assert.deepEqual(record.unchanged[i],original);
        assert.deepEqual(record.changed[i],i%2?original:promoted);
      }
      for (let i=1;i<24;i++) assert.notDeepEqual(record.sequences[i],record.sequences[i-1]);
      samples.push(record);
    } finally { await p.close(); }
  }
  assert.deepEqual(samples[0].sequences,samples[1].sequences);
  if (process.env.DSC_CHECK==='A') {
    assert.equal(samples[1].names.tree,24);
    assert.ok(samples[1].names.row<samples[0].names.row);
  }
});
```

- [ ] **Step 3: 红灯。** 先 `npm run build`，执行下列测试。预期首项缺少 `pick`，第二项当前树调用超过 24。若离屏改名本就改变了可见行，先核验分组与选中项；不要改断言去迁就不同场景。另在 `archiveSettingsBrowser` 的测试服务记录 `setOrderBy(mode, initialOrders)` 的参数快照，发布含空项目、隐藏归档、超五行成员的目录，经历等序改名、真实换序和再次等序改名后点击「视图选项 → 聊天排序方式 → 手动排序」。必须恰好调用一次，按项目键及完整 ID 序列逐项核对。执行 `node --test --test-name-pattern='local orders' scripts/test-client.mjs`，不能用生产端回传替代菜单断言。

```bash
node --test --test-name-pattern='local orders preserve' scripts/test-client.mjs
DSC_CHECK=A node --test --test-name-pattern='local orders remove' scripts/test-local-rendering.mjs
```

- [ ] **Step 4: 在 `makeSidebarChrome` 前增加接收函数。** 保留全量逐项比较，失败即使用新值。初始空映射与首次真实空结果要分开：不改变菜单的初始 `{}`，给初始对象一个独立身份，全程不改宿主数据。

```js
function reuseActiveOrders(previous, next) {
  if (previous == null) return next;
  const ids = Object.keys(next), before = Object.keys(previous);
  if (ids.length !== before.length) return next;
  for (let i = 0; i < ids.length; i++) {
    const key = ids[i];
    if (key !== before[i]) return next;
    const a = previous[key], b = next[key];
    if (a.length !== b.length) return next;
    for (let j = 0; j < a.length; j++) if (a[j] !== b[j]) return next;
  }
  return previous;
}
```

仅替换 `activeOrders` 初值声明和 `receiveActiveOrders` 声明两处，保留中间所有代码：

```js
const initialActiveOrders = useRef({}).current;
const [activeOrders, setActiveOrders] = useState(initialActiveOrders);
```

```js
const receiveActiveOrders = useCallback(orders => {
  setActiveOrders(previous => previous === initialActiveOrders ? orders : reuseActiveOrders(previous, orders));
}, [initialActiveOrders]);
```

- [ ] **Step 5: 绿灯。** `npm run build` 后重跑 Step 3，再跑以下命令。预期完整项目顺序、归档中的隐藏成员、跨页拖放和错误路径全部一致。用浏览器时钟在 `刚刚 → 1 分钟前`、`59 分钟 → 1 小时` 前后分别触发离屏改名，比较可见时间与悬浮文案；若少一次重绘导致落后，退回原接收方式。确认两个先后挂载的侧栏各自接收第一次空映射，不共享初始状态。

```bash
node --test scripts/test-sidebar-recents.mjs scripts/test-sidebar-pins.mjs
DSC_CHECK=A node --test scripts/test-local-rendering.mjs
node scripts/bench-local-rendering.mjs A
```

- [ ] **Step 6: 判定和提交点。** 看 `catalog` 的 `tree` 与 `row`、`js` 配对差，以及 `retention` 和 `reorder` 负面影响；不要求目录排序计算次数下降。回退限初值、比较器和接收回调。仅获授权后：

```bash
git add src/chrome.js scripts/test-client.mjs scripts/test-local-rendering.mjs lib/client.js
git commit -m "perf: retain equal complete sidebar orders at the receiving boundary"
```

### Task 2: B1 · 验证状态对象是否值得投影

**Files:** Test `scripts/test-local-rendering.mjs`、`scripts/test-client.mjs:10643`；仅在通过取证条件后修改 `src/client.js:1635`，生成 `lib/client.js`。`createDerivedSource`、`useActiveDerivedSource`、完成记录和宿主服务都不改。

**Interfaces:** Consumes: `ctx.uiSession.sessionStatus.getSnapshot().get(sessionId)`、`observeRunning(sessionId,boolean)`。Produces: 本地 `select` 的原始值及传给当前 `render` 的展示字段。现有 `SessionRowStatus({source,sessionId,active,render})` 和 `key` 不变。此处只允许针对 `renderRow`，不是通用状态缓存。

- [ ] **Step 1: 追加真实宿主取证测试到 `scripts/test-local-rendering.mjs`。** 先让 A 有实际状态，再切换 B。不要把连续两次 `undefined` 认作身份稳定的证据。

```js
test('local status checks real unchanged identities', async t => {
  const l=await lab(); t.after(()=>l.close());
  const p=await l.open(l.base,{count:true});
  try {
    const evidence=await p.page.evaluate(async()=>{
      const source=lr.ctx.uiSession.sessionStatus;
      const [a,b]=lr.ids;
      source.observeRunning(a,true); await lr.frames(3);
      let previous=source.getSnapshot().get(a), clones=0, changes=0, notifications=0;
      if (!previous?.running) throw Error('no control session');
      const off=source.subscribe(()=>{
        const next=source.getSnapshot().get(a); notifications++;
        if (!next || !!next.running!==!!previous.running ||
            !!next.pendingInteraction!==!!previous.pendingInteraction) changes++;
        else if (next!==previous) clones++;
        previous=next;
      });
      try {
        for(let i=0;i<24;i++){source.observeRunning(b,i%2===0);await lr.frames(2);}
        return {clones,changes,notifications};
      } finally { off(); source.observeRunning(a,false); }
    });
    assert.ok(evidence.notifications>0); assert.equal(evidence.changes,0);
    t.diagnostic(JSON.stringify(evidence));
  } finally { await p.close(); }
});
```

- [ ] **Step 2: 执行 `node --test --test-name-pattern='local status' scripts/test-local-rendering.mjs`。** 先在两版将 ID 1 时间设为 59 秒前，固定时钟前进 2 秒，使用当前 ID 0 触发运行。断言两个 ID 0 实例同步运行、父树不更新，ID 1 的显示位未变但文字由「刚刚」变为「1分钟前」。另用 ID 12 验证两处后台完成。若 `clones=0`、不能复现浪费或刷新承担时间职责，B1 标记 HOLD，只保留取证和语义回归。当前版本已复现时间依赖，禁止实施下述 Steps 3–6 的整行投影；只允许按 B2 验证不依赖时间的标题叶子。等值克隆、删除与重新接入仍须验证可见状态，不断言必须跳过时间更新。

- [ ] **Step 3: 仅在证据成立时，在 `scripts/test-client.mjs` 追加整表重建的浏览器反例。**

```js
test('local status skips equal clones but updates both copies of the changed session',
  {skip:modelPickerBrowserSkip}, async t=>{
    const {page,errors,consoleErrors,failedRequests}=await clientComponentFixture(t,'SessionRowStatus',`
      let value=new Map([['a',{running:false}],['b',{running:false}]]);
      const subs=new Set(); window.n={a:0,b:0,c:0};
      const source={getSnapshot:()=>value,subscribe:f=>{subs.add(f);return ()=>subs.delete(f);}};
      window.publish=v=>{
        value=new Map([['a',{running:false}]]);
        if(v!==null)value.set('b',v);
        for(const f of [...subs])f();
      };
      const children=['a','b','c'].map(key=>h(P.SessionRowStatus,{
        key,source,active:true,sessionId:key==='a'?'a':'b',render:s=>{
          n[key]++;
          return h('span',{'data-probe':key},!s?'missing':s.pendingInteraction?'pending':s.running?'run':'idle');
        }
      }));
      fixtureModules['react-dom/client'].createRoot(document.getElementById('fixture')).render(h('div',null,children));
      window.ready=true;
    `);
    await page.waitForSelector('[data-probe="c"]');
    const original=await page.evaluate(()=>({...n}));
    for(const [next,text] of [[{running:true},'run'],[{running:true,pendingInteraction:{}},'pending'],
      [null,'missing'],[{running:false},'idle']]) {
      await page.evaluate(v=>publish(v),next);
      await page.waitForFunction(s=>['b','c'].every(k=>
        document.querySelector('[data-probe='+k+']').textContent===s),text);
    }
    const before=await page.evaluate(()=>({...n}));
    await page.evaluate(async()=>{publish({running:false});await new Promise(requestAnimationFrame);});
    assert.equal(before.a,original.a);
    assert.deepEqual(await page.evaluate(()=>({...n})),before);
    assert.deepEqual([...errors,...consoleErrors,...failedRequests],[]);
  });
```

- [ ] **Step 4: 红灯。** `node --test --test-name-pattern='local status skips' scripts/test-client.mjs` 预期 `before.a` 大于 `original.a`。测试若已绿，不改产品。
- [ ] **Step 5: 只替换 `SessionRowStatus` 函数体。** 选择器返回 0 表示不存在，1 表示有记录，2 和 4 分别保留运行和等待位；完整状态仍在原服务内。只为展示还原布尔值。若旧数据允许 `pendingInteraction` 为非布尔且需要其实际内容，不采用此实现。

```js
function SessionRowStatus({ source, sessionId, active, render }) {
  const select = useCallback(snapshot => {
    const value = snapshot?.get?.(sessionId);
    if (value == null) return 0;
    return 1 | (value.running ? 2 : 0) | (value.pendingInteraction ? 4 : 0);
  }, [sessionId]);
  const flags = useActiveDerivedSource(source, select, active);
  return render(flags ? { running: !!(flags & 2), pendingInteraction: !!(flags & 4) } : undefined);
}
```

- [ ] **Step 6: 绿灯、取舍和回退。** 观察 `status` 的 `row`、`js` 与两处 B 实例；项目和最近列表中的等待、完成未读、悬浮状态与运行图标必须一致。用固定时钟跨分钟发布等值克隆，如果此前会因通知刷新时间、现在落后，撤回此任务。现有回归不允许改为只验证自制状态源。

```bash
npm run build
node --test --test-name-pattern='local status skips|sidebar row status renders independently|hidden initial sidebar' scripts/test-client.mjs
node --test scripts/test-local-rendering.mjs scripts/test-sidebar-recents.mjs
node scripts/bench-local-rendering.mjs B1
```

预期：实测计数下降且脚本时间过共同阈值。回退只恢复原 `SessionRowStatus`；HOLD 时不留要求特定优化存在的失败测试。仅获授权后单独提交 GO：

```bash
git add src/client.js lib/client.js scripts/test-client.mjs scripts/test-local-rendering.mjs
git commit -m "perf: project visible session status only at the row consumer"
```

### Task 3: B2 · 父树更新时复用相同标题

**Files:** Modify `src/client.js:1641,2111` 和 `scripts/test-sidebar-recents.mjs:19` 的 React 替身；Test `scripts/test-local-rendering.mjs`、`scripts/test-client.mjs:11028–11182`。生成 `lib/client.js`。

**Interfaces:** Consumes: `ThreadTitle({title:string})`、既有 `key: s.sessionId`、P 的 `counts.title`。Produces: 在 `makeWorkspaceTree` 工厂作用域内一次创建的 `MemoThreadTitle`；每次 `WorkspaceTree` 执行时类型稳定，不缓存 `renderRow` 或回调。

- [ ] **Step 1: `scripts/test-local-rendering.mjs` 追加父树重算、真实改名及节点身份测试。**

```js
test('local title keeps the node through catalog changes',async t=>{
  const l=await lab(); t.after(()=>l.close());
  for(const [arm,code] of [['base',l.base],['candidate',l.candidate]]) {
    const p=await l.open(code,{count:true});
    try {
      const result=await p.page.evaluate(async()=>{
        const get=()=>document.querySelectorAll('.dsc-recent-list .dsc-thread-title')[1];
        const title=get();
        if(!title?.textContent.startsWith('本地合成会话 1 ')) throw Error('wrong session');
        lr.counts={}; lr.edit(lr.ids.at(-1),{title:'离屏变化'}); await lr.frames(4);
        const parent=lr.counts.tree, same=lr.counts.title||0;
        lr.counts={}; lr.edit(lr.ids[1],{title:'新的长标题'.repeat(30)}); await lr.frames(4);
        return {parent,same,real:lr.counts.title,identity:get()===title,
          text:get().textContent,overflow:get().dataset.overflow};
      });
      assert.ok(result.parent>0); assert.ok(result.real>0);
      assert.ok(result.identity); assert.equal(result.text,'新的长标题'.repeat(30));
      assert.equal(result.overflow,'true');
      if(arm==='base') assert.ok(result.same>0);
      if(arm==='candidate' && process.env.DSC_CHECK==='B2') assert.equal(result.same,0);
    } finally { await p.close(); }
  }
});
```

- [ ] **Step 2: 红灯。** `DSC_CHECK=B2 node --test --test-name-pattern='local title keeps' scripts/test-local-rendering.mjs` 应在 `result.same` 非零处失败。先验证标题节点、初始排序及改名本身正确。
- [ ] **Step 3: 在 `makeWorkspaceTree` 内、返回 `WorkspaceTree` 函数之前加入一行。** 不在组件每次渲染期间创建新类型，也不在 bundle 顶层要求所有非 UI 测试替身提供 `memo`。

```js
const MemoThreadTitle = React.memo(ThreadTitle);
```

将 `renderRow` 内原 `h(ThreadTitle, ...)` 这一项替换为：

```js
h(MemoThreadTitle, { title: s.title || '未命名对话' }),
```

`scripts/test-sidebar-recents.mjs` 的 `const React = {` 内增加下列属性，VM 仍只检查树结构；是否真的少算必须由上面的浏览器测试证明。

```js
memo: component => component,
```

- [ ] **Step 4: 绿灯和行为核验。**

```bash
npm run build
DSC_CHECK=B2 node --test scripts/test-local-rendering.mjs
node --test --test-name-pattern='sidebar titles share|hidden initial sidebar|unmounting an active tree|sidebar row status' scripts/test-client.mjs
node --test scripts/test-sidebar-recents.mjs scripts/test-sidebar-pins.mjs
node scripts/bench-local-rendering.mjs B2
```

要求 `catalog` 和 `rename` 的 `title` 计数下降，至少主要场景的 `js` 有可辨收益，`retention` 和真实换序无稳定退化。改名后立刻用 Shift+F10 打开菜单，再检查置顶、归档、拖放的是最新 ID；悬浮与键盘焦点均能滚动长标题。保留 `ThreadTitle` 原有布局 effect 及 `ResizeObserver`。

- [ ] **Step 5: 独立保留或撤回。** 若比较成本抵消收益，撤回工厂内 `memo`、调用点及仅为它添加的替身，不将比较范围扩大到整行。只在获授权时提交：

```bash
git add src/client.js lib/client.js scripts/test-sidebar-recents.mjs scripts/test-local-rendering.mjs
git commit -m "perf: reuse stable title leaves without caching interactive session rows"
```
