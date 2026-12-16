# E · 会话换序归因与行为验证 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 分辨同序改名、同列表移动、跨显示上限和跨项目移动的必要 DOM 工作与额外样式重算。

**Architecture:** 在 P 的隔离页中使用真实会话目录和工作区数据流，分别追踪列表身份、行节点、提示层、样式失效及强制刷新堆栈。先验证顺序，再解释耗时。E 只输出测试及归因证据，不包含生产修改。

**Tech Stack:** Node.js ≥20、Playwright、Chromium CDP、DSH ASAR `0.3.0-rc.1`、`node:test`。

## Global Constraints

- 主方案不修改 CSS 文件、CSS 文本、CSSOM 规则、选择器、动画、过渡、时长、缓动和减少动态效果设置。已有动态尺寸与动画变量的最终值、更新时点和计算公式不变。
- 不改变节点顺序、层级、类名、文案、ARIA、键盘行为、焦点、鼠标命中、滚动锚点、菜单位置和拖放目标。不增加包装节点，不更换 Portal 容器。
- 不改变排序逻辑、项目归属、归档、置顶、完成、未读、通知、权限、错误与恢复语义。宿主动作的次数、顺序及参数不变，不改宿主共享快照。
- 不节流、不防抖、不降帧、不延迟首帧、不新增定时器和跨帧任务。不关闭功能，不改变现有订阅启停、观察器释放及隐藏后恢复的时机。
- 不增加第二个渲染器、第三方运行时依赖、全局缓存、全局观察器、全局补丁或用户开关。不改 DSH、profile、安装包或版本元数据。未来如需构建，`lib/client.js` 只能由项目构建生成。
- 凡是依赖关系不完整、行为无法证明一致或收益无法复现的优化，保留原路径并记录原因。不用比较耗时、内存占用或维护成本更高的新系统替换局部重复计算。

---

按[总索引](2026-12-15-codex-local-rendering-index.md)和[P](2026-12-15-codex-local-rendering-evidence.md)准备执行环境，仅允许单会话。下文的观察器和追踪只存在于隔离测试页面，不进入正式计时。基线 `src/client.js:1217,1246,2121,2246,2379` 分别是标题读取、行提示、会话 key、项目和最近列表。不要用数组索引作 key，不改 Portal 或标题首帧测量。

**归属修订（覆盖下文原始采样片段）：** 仅在 E 的内存副本将 `RowTooltip` 的 `ref` 改为同时登记 `tooltip → anchor` 的回调，保存到页面私有 WeakMap，不写 DOM 属性。每次稳定快照把按钮所在行的列表、会话 ID、动作和提示层节点 ID 建立对应，增删使用前后快照的并集。`same`、`move`、`limit`、`group` 都必须验证每个变更节点可归属；任何未映射事件都不得用于归因。独立追踪与计时分开，报告哈希仍指向未插桩构建。

### Task 1: 先检查测试是否确实改变了顺序

**Files:** Create `scripts/test-local-reorder.mjs`、`scripts/trace-local-reorder.mjs`；复用 `scripts/fixtures/local-rendering.mjs`。只读宿主的 `workspace/follow` 流，不用不存在的 `ctx.workspaces.list.set`。

**Interfaces:** Consumes: P 的 `lab()`、`lr.edit(id,patch)` 和 `lr.host.emit(endpoint,frame)`。Produces: `expected(name,changed)` 返回 `{recent:number[],w0:number[],w1:number[]}`；`capture(p,name)` 返回一组切换前、变化后和复原后的 `states` 以及局部 `mutations`。数字是合成会话 `session-N` 的 N，标题修改保留前缀；同一会话在两个列表的实例分开记账。

| 场景 | 唯一输入变化 | 必须验证的结果 |
| --- | --- | --- |
| `same` | 改 ID 1 的标题，时间不变 | 标题真的变了，三个列表顺序和节点身份不变 |
| `move` | 将 ID 1 的时间调到 ID 0 之前 | 最近列表前两行交换，成员不变，原节点应能复用 |
| `limit` | 将 ID 179 从第 180 位提到首位 | 最近列表仍有 20 行，ID 19 离开，179 进入；反向切换后复原 |
| `group` | ID 12 从 w0 移到已展开的 w1 | 最近列表不动；w0 补入 60，w1 挤出 49，跨父节点不要求同一 DOM 实例 |

- [ ] **Step 1: 新建 `scripts/test-local-reorder.mjs`。** 先验证预期序列，不允许通过只比较行数判定成功。

```js
import test from 'node:test';
import assert from 'node:assert/strict';
import { lab } from './fixtures/local-rendering.mjs';
import { expected, capture } from './trace-local-reorder.mjs';

test('reorder oracle separates membership from order',()=>{
  const before=expected('same',false);
  assert.deepEqual(expected('same',true),before);
  assert.deepEqual(expected('move',true).recent.slice(0,3),[1,0,2]);
  const limit=expected('limit',true).recent;
  assert.equal(limit.length,20);assert.equal(limit[0],179);assert.ok(!limit.includes(19));
  const group=expected('group',true);
  assert.deepEqual(group.recent,before.recent);
  assert.deepEqual(group.w0,[0,24,36,48,60]);
  assert.deepEqual(group.w1,[1,12,13,25,37]);
  assert.throws(()=>expected('other',true));
});

test('reorder actually exercises the four rendered sequences',async t=>{
  const l=await lab();t.after(()=>l.close());
  for(const name of ['same','move','limit','group']) {
    const snapshots=[];
    for(const code of [l.base,l.candidate]) {
      const p=await l.open(code);
      try {
        const result=await capture(p,name);
        const views=result.states.map(s=>s.order);
        assert.deepEqual(views,[expected(name,false),expected(name,true),expected(name,false)]);
        const [first,next,last]=result.states;
        if(name==='same') {
          assert.notEqual(first.title,next.title);assert.equal(first.title,last.title);
          assert.deepEqual(first.identity,next.identity);
        }
        for(const [k,node] of Object.entries(first.identity)) {
          if(Object.hasOwn(next.identity,k)) assert.equal(next.identity[k],node,k);
        }
        snapshots.push(views);
      } finally { await p.close(); }
    }
    assert.deepEqual(snapshots[1],snapshots[0]);
  }
});
```

- [ ] **Step 2: 红灯。** `node --test scripts/test-local-reorder.mjs` 应因缺少 `trace-local-reorder.mjs` 失败。先确保 P 的冒烟测试是绿灯。
- [ ] **Step 3: 新建 `scripts/trace-local-reorder.mjs`，建立不依赖 DOM 的序列判据。**

```js
import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { createHash } from 'node:crypto';
import { lab } from './fixtures/local-rendering.mjs';

const names=['same','move','limit','group'];
export function expected(name,changed) {
  assert.ok(names.includes(name));
  const recent=Array.from({length:20},(_,i)=>i);
  if(changed && name==='move') recent.splice(0,2,1,0);
  if(changed && name==='limit'){recent.pop();recent.unshift(179);}
  const moved=changed && name==='group';
  return {recent,w0:moved?[0,24,36,48,60]:[0,12,24,36,48],
    w1:moved?[1,12,13,25,37]:[1,13,25,37,49]};
}
```

- [ ] **Step 4: 追加 `capture`。** 展开项目和等待动画在追踪之前。测试期 `WeakMap` 给真实节点分配标识；逐批保存增删，不能把同一节点移动的两条记录算成两次挂载。

```js
export async function capture(p,name,begin=async()=>async()=>null) {
  const {page,cdp}=p;
  await page.evaluate(async()=>{
    const project=i=>Array.from(document.querySelectorAll('.dsc-project-main')).find(
      el=>el.querySelector('.dsc-project-main__title')?.textContent==='Project '+i);
    for (const i of [0,1]) {
      const button=project(i);
      if(!button) throw Error('missing project '+i);
      if(button.getAttribute('aria-expanded')!=='true') button.click();
      await lr.frames(4);
    }
    lr.section=i=>project(i).closest('section');
  });
  await page.waitForTimeout(400);
  await page.evaluate(()=>{
    const keys=new WeakMap();let serial=0;
    const identity=el=>{if(!keys.has(el))keys.set(el,++serial);return keys.get(el);};
    lr.state=()=>{
      const order={},nodes={};
      for(const [list,root] of [['recent',document.querySelector('.dsc-recent-list')],
        ['w0',lr.section(0)],['w1',lr.section(1)]]) {
        order[list]=[...root.querySelectorAll('.dsc-thread')].map(row=>{
          const title=row.querySelector('.dsc-thread-title').textContent;
          const match=/^本地合成会话 (\d+) /.exec(title);
          if(!match)throw Error('unknown row '+title);
          const id=Number(match[1]);nodes[list+':'+id]=identity(row);return id;
        });
      }
      return {order,identity:nodes,title:document.querySelectorAll('.dsc-recent-list .dsc-thread-title')[1].textContent};
    };
    lr.events=[];
    const selector='.dsc-thread,.dsc-row-tooltip';
    lr.observer=new MutationObserver(records=>{
      for(const r of records)for(const kind of ['removedNodes','addedNodes'])for(const node of r[kind]) {
        if(node.nodeType!==1)continue;
        const items=[...node.querySelectorAll(selector)];
        if(node.matches(selector))items.unshift(node);
        for(const item of items)lr.events.push({step:lr.phase,kind,id:identity(item),
          body:r.target===document.body,tooltip:item.matches('.dsc-row-tooltip')});
      }
    });
    lr.observer.observe(document.body,{subtree:true,childList:true});
  });
  const finish=await begin(cdp);
  let result, trace;
  try {
    result=await page.evaluate(async name=>{
      const {ids,stamp,projects,host,ctx}=lr;
      const states=[lr.state()];
      const title=ctx.sessions.list.getSnapshot().byId[ids[1]].title;
      for(const changed of [true,false]) {
        lr.phase=changed?'change':'restore';
        if(name==='same')lr.edit(ids[1],{title:changed?title+' 改名':title});
        if(name==='move')lr.edit(ids[1],{updatedAt:changed?stamp+90000:stamp-90000});
        if(name==='limit')lr.edit(ids[179],{updatedAt:changed?stamp+90000:stamp-179*90000});
        if(name==='group') {
          const items=projects.map((w,i)=>{
            if(!changed || i>1)return {...w,sessionIds:[...w.sessionIds]};
            return {...w,sessionIds:i===0?w.sessionIds.filter(x=>x!==ids[12]):[...w.sessionIds,ids[12]]};
          });
          host.emit('workspace/follow',{type:'replace',value:{items,archivedSessionIds:[],pinnedSessionIds:[]}});
          for(let i=0;i<60;i++) {
            const w=ctx.workspaces.list.getSnapshot().items.find(w=>w.workspaceId==='w1');
            if(w.sessionIds.includes(ids[12])===changed)break;
            await lr.frames(1);
          }
        }
        await lr.frames(6);states.push(lr.state());
      }
      return {states,mutations:lr.events};
    },name);
  } finally {
    try { trace=await finish(); } finally { await page.evaluate(()=>lr.observer.disconnect()); }
  }
  for(const [i,state] of result.states.entries())assert.deepEqual(state.order,expected(name,i===1));
  return {...result,trace};
}
```

- [ ] **Step 5: 绿灯。** `node --test --test-reporter=tap scripts/test-local-reorder.mjs` 预期两个测试通过、0 跳过。如果原版确有同列表实例重挂载，保留失败记录并定位，不把重挂载写成“预期提速”。工作区模式、初始展开项、合成时间或显示上限不匹配时先处理夹具。仅授权后提交本项测试：

```bash
git add scripts/test-local-reorder.mjs scripts/trace-local-reorder.mjs
git commit -m "test: distinguish row movement from replacement in four sidebar scenarios"
```

### Task 2: 分开记录节点移动、失效标记和实际刷新

**Files:** 追加 `scripts/test-local-reorder.mjs`、`scripts/trace-local-reorder.mjs`。报告只写到 `DSC_REPORTS`，不改变 `src/`、`lib/` 或测试宿主。

**Interfaces:** Consumes: Task 1 的 `capture(p,name,begin)`，其中 `await begin(cdp)` 返回异步结束函数。Produces: `describe(events,mutations)`、`<标签>-reorder.json`；每一臂、每个场景保留两次变化的原始状态、节点记录、筛选后的追踪事件与汇总。`step + id` 只在同一页面内有效，不跨页面比较数字标识。

- [ ] **Step 1: 在 `scripts/test-local-reorder.mjs` 追加计数反例。** 同一节点被移除又插入应算移动；不同节点替换保留一次删除和一次新增；提示层与会话行分开。两条失效标记不等于两次刷新。

```js
test('reorder counts node moves separately from invalidations',async()=>{
  const {describe}=await import('./trace-local-reorder.mjs');
  const mark={name:'StyleInvalidatorInvalidationTracking',args:{data:{
    nodeName:'BODY',reason:'Invalidation set invalidates subtree'}}};
  const update={name:'UpdateLayoutTree',ph:'X',dur:2800,args:{elementCount:2135,
    beginData:{stackTrace:[{functionName:'measure'},{functionName:'add'}]}}};
  const mutation=(id,kind,tooltip=false)=>({step:'change',id,kind,tooltip});
  const result=describe([mark,mark,update],[mutation(1,'removedNodes'),
    mutation(1,'addedNodes'),mutation(2,'removedNodes'),mutation(3,'addedNodes'),
    mutation(4,'removedNodes',true),mutation(4,'addedNodes',true)]);
  assert.deepEqual(result.rows,{moved:1,removed:1,added:1});
  assert.deepEqual(result.tips,{moved:1,removed:0,added:0});
  assert.equal(result.bodyMarks,2);
  assert.equal(result.updates.length,1);
  assert.deepEqual(result.updates[0],{nodes:2135,ms:2.8,stack:['measure','add']});
});
```

- [ ] **Step 2: 验证红灯。** `node --test --test-name-pattern='reorder counts' scripts/test-local-reorder.mjs` 应报告 `describe is not a function`。如果模块加载本身失败，先完成 Task 1。

- [ ] **Step 3: 在 `scripts/trace-local-reorder.mjs` 追加纯统计函数。** 只按同一操作内相同节点身份配平，不能跨恢复步骤抵销真正的卸载。这里的“移动”表示同一 DOM 节点被重新插入，既不等于 React 函数调用，也不能由记录数直接推断组件生命周期。

```js
export function describe(events,mutations) {
  function byKind(tooltip) {
    const buckets=new Map();
    for (const m of mutations) {
      if (m.tooltip!==tooltip) continue;
      const key=m.step+':'+m.id;
      const bucket=buckets.get(key) ?? {removedNodes:0,addedNodes:0};
      bucket[m.kind]++; buckets.set(key,bucket);
    }
    const totals={moved:0,removed:0,added:0};
    for(const {removedNodes:a,addedNodes:b} of buckets.values()) {
      const moved=Math.min(a,b);
      totals.moved+=moved; totals.removed+=a-moved; totals.added+=b-moved;
    }
    return totals;
  }
  const bodyMarks=events.filter(e=>e.name==='StyleInvalidatorInvalidationTracking' &&
    e.args?.data?.nodeName==='BODY' && e.args.data.reason==='Invalidation set invalidates subtree').length;
  const updates=events.filter(e=>e.name==='UpdateLayoutTree' && e.ph==='X').map(e=>({
    nodes:e.args?.elementCount ?? null, ms:e.dur/1000,
    stack:(e.args?.beginData?.stackTrace ?? []).map(f=>f.functionName)
  }));
  return {rows:byKind(false),tips:byKind(true),bodyMarks,updates};
}
```

- [ ] **Step 4: 追加 CDP 录制与 CLI。** 先订阅再启动，结束后等 `tracingComplete`。同一浏览器串行追踪，限制事件名和单次时长，异常时关闭页面和宿主。正式时间从 P 获取，不从带观察器的追踪汇总中得出性能提升比例。

```js
async function begin(cdp) {
  const events=[];
  const collect=({value})=>{
    for(const event of value) if(event.name==='UpdateLayoutTree' ||
      event.name==='Layout' || event.name.endsWith('InvalidationTracking')) events.push(event);
  };
  cdp.on('Tracing.dataCollected',collect);
  try {
    await cdp.send('Tracing.start',{transferMode:'ReportEvents',categories:[
      'devtools.timeline','disabled-by-default-devtools.timeline',
      'disabled-by-default-devtools.timeline.invalidationTracking',
      'disabled-by-default-devtools.timeline.stack'].join(',')});
  } catch(error) { cdp.off('Tracing.dataCollected',collect);throw error; }
  return async()=>{
    let timer,done;
    const complete=new Promise((res,rej)=>{
      done=res; cdp.once('Tracing.tracingComplete',done);
      timer=setTimeout(()=>rej(Error('tracingComplete timeout')),15000);
    });
    try {
      const [,info]=await Promise.all([cdp.send('Tracing.end'),complete]);
      assert.ok(!info.dataLossOccurred,'CDP lost events');
      return events;
    } finally {
      clearTimeout(timer); cdp.off('Tracing.tracingComplete',done);
      cdp.off('Tracing.dataCollected',collect);
    }
  };
}

async function main(label) {
  assert.match(label||'',/^[a-zA-Z0-9_-]+$/);
  const dir=process.env.DSC_REPORTS; assert.ok(dir);
  mkdirSync(dir,{recursive:true});
  const l=await lab(), cases=[];
  try {
    const arms=label==='baseline'?[['base',l.base]]:[['base',l.base],['candidate',l.candidate]];
    for(const name of names) for(const [arm,code] of arms) {
      const p=await l.open(code);
      try {
        const data=await capture(p,name,begin);
        const analysis=describe(data.trace,data.mutations);
        cases.push({name,arm,sha256:createHash('sha256').update(code).digest('hex'),
          ...data,analysis});
        console.log(name,arm,analysis.rows,analysis.tips,'marks',analysis.bodyMarks,
          'updates',analysis.updates.length,'large',analysis.updates.filter(r=>r.nodes>=1500).length);
      } finally {await p.close();}
    }
    const file=join(dir,label+'-reorder.json');
    writeFileSync(file,JSON.stringify({host:l.hostVersion,browser:l.version,cases}),{flag:'wx'});
    console.log(file);
  } finally {await l.close();}
}
if(process.argv[1] && import.meta.url===pathToFileURL(resolve(process.argv[1])).href)
  await main(process.argv[2]);
```

- [ ] **Step 5: 运行测试及基线。**

```bash
node --test --test-reporter=tap scripts/test-local-reorder.mjs
node scripts/trace-local-reorder.mjs baseline
```

预期：3 个用例实际通过、0 跳过，`baseline-reorder.json` 有 4 个场景，每个 3 份状态。组合复验用 `node scripts/trace-local-reorder.mjs combined`，预期 8 个条目。先确认每种场景实际发生，检查 trace 事件是否有 `elementCount`、`dur`、堆栈和失效详情；无跟踪能力时标注“无法归因”，不得把空堆栈写成无同步刷新，也不能用 1500 节点作为所有目录的固定阈值。

- [ ] **Step 6: 分类并报告。** 每个场景记录行及提示层移动/新增/删除、`BODY` 标记、全部 `UpdateLayoutTree` 的节点数与堆栈，检查 `measure → add` 是否只在新挂载时强制读取。同序改名若出现节点替换，先检查 key 和父级；同父移动若只有提示层增删，继续查 Portal 提交；跨显示上限和换组允许必要增删。只把同一时间附近的记录列为线索。要声称某个因素造成开销，仍需单变量对照及 P 的未插桩复测。

- [ ] **Step 7: 停止条件与提交点。** 原生列表顺序与插件不一致时不作横向收益比较。证据不足保留现状，证据充分只提出新的独立设计，不在 E 移动提示层、删除组件或重写 CSS。报告保留在忽略目录，撤回只涉及这两份开发工具。另获提交授权后：

```bash
git add scripts/trace-local-reorder.mjs scripts/test-local-reorder.mjs
git commit -m "test: distinguish sidebar invalidation markers from layout work"
```
