# C · 侧栏定位与会话内容隔离 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 保留外壳及通知面板每次定位的机会，仅在行为完全一致时跳过纯位置变化导致的会话树计算。

**Architecture:** 既有 `measure`、`lastWidth`、`setGeometry`、`sidebar.setCollapsed` 和 `anchorRevision` 全部保留。先证实会话树不依赖这次渲染刷新时间或其他状态，再用稳定回调与 `useMemo` 复用原 React 元素。若时间会过期则整树方案停止，标题叶组件单独按 B2 评估。

**Tech Stack:** Node.js ≥20、React、`node:test`、Playwright、真实 DSH ASAR 组件。

## Global Constraints

- 主方案不修改 CSS 文件、CSS 文本、CSSOM 规则、选择器、动画、过渡、时长、缓动和减少动态效果设置。已有动态尺寸与动画变量的最终值、更新时点和计算公式不变。
- 不改变节点顺序、层级、类名、文案、ARIA、键盘行为、焦点、鼠标命中、滚动锚点、菜单位置和拖放目标。不增加包装节点，不更换 Portal 容器。
- 不改变排序逻辑、项目归属、归档、置顶、完成、未读、通知、权限、错误与恢复语义。宿主动作的次数、顺序及参数不变，不改宿主共享快照。
- 不节流、不防抖、不降帧、不延迟首帧、不新增定时器和跨帧任务。不关闭功能，不改变现有订阅启停、观察器释放及隐藏后恢复的时机。
- 不增加第二个渲染器、第三方运行时依赖、全局缓存、全局观察器、全局补丁或用户开关。不改 DSH、profile、安装包或版本元数据。未来如需构建，`lib/client.js` 只能由项目构建生成。
- 凡是依赖关系不完整、行为无法证明一致或收益无法复现的优化，保留原路径并记录原因。不用比较耗时、内存占用或维护成本更高的新系统替换局部重复计算。

---

单会话执行；遵守[总索引](2026-12-15-codex-local-rendering-index.md)和[P 的独立对照](2026-12-15-codex-local-rendering-evidence.md)。**先做 Task 1。自检已复现跨分钟刷新，Task 2 在当前版本为 HOLD。** 早期按 `left/top/height/width` 判等的诊断不是候选代码。

### Task 1: 给几何信号和时间刷新建立行为对照

**Files:** Test `scripts/test-client.mjs:6269,7862` 的 `archiveSettingsBrowser`，追加 `scripts/test-local-rendering.mjs`。只读 `src/chrome.js:748–766,936–940,995`、`src/notifications.js:684`、`src/client.js:676–708,778,1132,2038`。

**Interfaces:** Consumes: `await archiveSettingsBrowser(t,1)` 返回 `page,errors`，`await lab()` 来自 P。Produces: `local geometry` 测试，分别记录通知锚点、视口、跨时间边界与树调用。夹具中只替换单个测试按钮的矩形读数，不改页面原型和生产几何代码。

- [ ] **Step 1: 在 `scripts/test-client.mjs` 追加尺寸相同但锚点位移的回归。** 此处用重复写入相同的折叠属性触发原有 `MutationObserver`，不发窗口 `resize`，排除 `Popover` 自己的窗口监听替代 `anchorRevision`。

```js
test('local geometry reanchors a floating inbox without changing the shell box',
  {skip:modelPickerBrowserSkip},async t=>{
    const {page,errors}=await archiveSettingsBrowser(t,1);
    await page.setViewportSize({width:960,height:800});
    await page.emulateMedia({reducedMotion:'reduce'});
    await page.evaluate(()=>document.querySelector('#archive-frame').setAttribute('data-sidebar-collapsed',''));
    await page.locator('#dsc-sidebar-card[data-open="false"]').waitFor({state:'attached'});
    await page.evaluate(()=>showNotificationPreview());
    const shell=page.locator('#dsc-sidebar-card[data-mode="floating"][data-open="true"]');
    await shell.waitFor();
    const bell=page.locator('.dsc-notification-trigger');
    const panel=page.getByRole('dialog',{name:'通知',exact:true});
    await bell.click(); await panel.waitFor();
    await page.waitForTimeout(220);
    const a=await shell.boundingBox(), top=(await panel.boundingBox()).y;
    await bell.evaluate(el=>{
      const read=el.getBoundingClientRect.bind(el);
      el.getBoundingClientRect=()=>{
        const r=read(); return new DOMRect(r.x,r.y+17,r.width,r.height);
      };
      const frame=document.querySelector('#archive-frame');
      frame.setAttribute('data-sidebar-collapsed',frame.getAttribute('data-sidebar-collapsed'));
    });
    try {
      await page.waitForFunction(y=>Math.abs(document.querySelector('.dsc-notification-panel')
        .getBoundingClientRect().top-y-17)<1,top,{timeout:2500});
      assert.deepEqual(await shell.boundingBox(),a);
    } finally { await bell.evaluate(el=>{delete el.getBoundingClientRect;}); }
    await page.setViewportSize({width:292,height:400});
    await page.waitForFunction(()=>{
      const r=document.querySelector('.dsc-notification-panel').getBoundingClientRect();
      return r.left>=0 && r.right<=innerWidth && r.top>=0 && r.bottom<=innerHeight;
    });
    const box=await shell.boundingBox();
    assert.ok(box.x+box.width<=292);
    await page.keyboard.press('Escape');
    await panel.waitFor({state:'detached'});
    assert.deepEqual(errors,[]);
  });
```

- [ ] **Step 2: 在 `scripts/test-local-rendering.mjs` 追加纯位置与跨分钟探针。** 把夹具时间固定在一条可见会话即将跨分钟的位置。`page.clock.setFixedTime` 只固定该测试页面的日期，动画和 rAF 保持运行。读取真实行的文本而不是直接调用 `relativeTime`。

```js
test('local geometry preserves time text and distinguishes location-only updates',async t=>{
  const l=await lab(); t.after(()=>l.close());
  const data=[];
  for (const code of [l.base,l.candidate]) {
    const p=await l.open(code,{count:true});
    try {
      const {page}=p;
      const time=Date.UTC(2026,11,15,4,0,0);
      await page.clock.setFixedTime(new Date(time));
      await page.evaluate(async now=>{
        lr.edit(lr.ids[0],{updatedAt:now-59000});
        await lr.frames(5);
        lr.readTime=()=>document.querySelector('.dsc-recent-list .dsc-thread-time').textContent;
        lr.counts={};
      },time);
      const first=await page.evaluate(()=>lr.readTime());
      assert.equal(first,'刚刚');
      const before=await page.evaluate(async()=>{
        for(let i=0;i<8;i++) {window.dispatchEvent(new Event('resize'));await lr.frames(3);}
        return {tree:lr.counts.tree||0,geometry:lr.counts.geometry||0};
      });
      assert.ok(before.geometry>=8);
      await page.clock.setFixedTime(new Date(time+2000));
      const next=await page.evaluate(async()=>{
        window.dispatchEvent(new Event('resize'));await lr.frames(4);return lr.readTime();
      });
      const changed=await page.evaluate(async()=>{
        lr.edit(lr.ids[0],{title:'定位后仍收到会话更新'}); await lr.frames(4);
        return document.querySelector('.dsc-recent-list .dsc-thread-title').textContent;
      });
      assert.equal(changed,'定位后仍收到会话更新');
      data.push({first,next,...before});
    } finally { await p.close(); }
  }
  t.diagnostic(JSON.stringify(data));
  assert.equal(data[0].next,data[1].next);
  if (process.env.DSC_CHECK==='C') assert.ok(data[1].tree<data[0].tree);
});
```

- [ ] **Step 3: 在未修改的基线上取证。**

```bash
node --test --test-name-pattern='local geometry|sidebar notifications stays interactive' scripts/test-client.mjs
node --test --test-name-pattern='local geometry' scripts/test-local-rendering.mjs
```

预期：锚点移动 17 CSS px，外壳不动，窄窗口内容仍在屏内；两臂文字相同。若 `first` 为 `刚刚`、`next` 为 `1分钟前`，说明位置刷新也刷新相对时间，**不能无条件缓存整个 Tree，直接 HOLD Task 2**。这正是测量可能否决候选的情况。不使用定时器或时间桶规避。若 `tree=0` 则缺少可消除工作，也停止。若测试环境不能触发锚点移动，保留原定位实现并记录缺证。

- [ ] **Step 4: 记录结论。** 仅获提交授权时单独提交行为测试；只要与原版等价，测试应在不设置 `DSC_CHECK` 的情况下通过。

```bash
git add scripts/test-client.mjs scripts/test-local-rendering.mjs
git commit -m "test: guard sidebar anchor revisions and relative-time refresh"
```

### Task 2: 只在证据允许时复用内容元素

**Files:** Modify `src/chrome.js:833–860,966–971`；Test `scripts/test-client.mjs`、`scripts/test-sidebar-pins.mjs`、`scripts/test-local-rendering.mjs`。不修改 `src/notifications.js`、`src/client.js`、`setGeometry`、定位 effect 或 Portal。仅由构建生成 `lib/client.js`。

**Interfaces:** Consumes: 现有 `Tree` 类型及全部 props；`view.actions.setSessionOrder(workspaceId,order,initialOrders)`。Produces: `homeTree`，React 元素或 `null`，真正的订阅更新、状态变化及上下文更新仍由 React 处理。

- [ ] **Step 1: 红灯。** 只在 Task 1 通过且证明没有计时、副作用和外部可变数据依赖后，执行 `DSC_CHECK=C node --test --test-name-pattern='local geometry' scripts/test-local-rendering.mjs`。当前两臂 `tree` 相同，预期在严格下降断言失败。仅一次未观察到时间变化不构成安全证明；还须核对小时、天边界和运行图标的 ref 同步。
- [ ] **Step 2: 稳定必要函数。** `SidebarChrome` 原位置分别替换 `clearSearch`、`onTreeNavigate`、`toggleView`；三处不可移到条件语句或组件外。

```js
const clearSearch = useCallback(() => setSearchOpen(false), []);
```

```js
const onTreeNavigate = useCallback(() => sidebar.hide(), [sidebar]);
```

```js
const toggleView = useCallback(() => {
  closeNotifications(); clearSearch();
  setViewMenu(current => current === null ? 'root' : null);
}, [closeNotifications, clearSearch]);
```

- [ ] **Step 3: 在 `receiveActiveOrders` 之后、`viewMenuPanel` 之前创建元素。** 把 `view`、动作对象、实际动作引用和快照分别列入依赖；不忽略任何函数，不让方法失去接收对象。`Tree` 是 `makeSidebarChrome` 创建时确定的类型。

```js
const sessionOrderAction = view?.actions?.setSessionOrder;
const homeTree = useMemo(() => category !== 'home' ? null : h(Tree, {
  tools: false, active: shown, onNavigate: onTreeNavigate, renderFactorySlot, useRemoteAccess,
  view: viewState, archivedFilter, viewAnchor, viewMenuOpen,
  onToggleViewMenu: canUseViewMenu ? toggleView : undefined,
  onSessionOrder: typeof sessionOrderAction === 'function'
    ? (workspaceId, order, initialOrders) => view.actions.setSessionOrder(workspaceId, order, initialOrders)
    : undefined,
  onActiveOrders: receiveActiveOrders, onCommandMenuOpenChange
}), [category, shown, onTreeNavigate, renderFactorySlot, useRemoteAccess, viewState, archivedFilter,
  viewAnchor, viewMenuOpen, canUseViewMenu, toggleView, sessionOrderAction, view?.actions, view,
  receiveActiveOrders, onCommandMenuOpenChange]);
```

在 `h(ErrorLine, { text: error })` 后的三目表达式中，只将 `category === 'home' ? h(Tree, {` 至对应的 `})` 整段替换为 `category === 'home' ? homeTree`；保留后续 `: category === 'more' ?` 及所有分支。没有新包装节点。若需要把某项不稳定的宿主函数排除出依赖才能得到收益，停止。

- [ ] **Step 4: 绿灯。**

```bash
npm run build
DSC_CHECK=C node --test scripts/test-local-rendering.mjs
node --test --test-name-pattern='local geometry|sidebar notifications|floating sidebar|search window|native sidebar sort|hidden initial sidebar|unmounting an active tree' scripts/test-client.mjs
node --test scripts/test-sidebar-pins.mjs scripts/test-sidebar-recents.mjs
node scripts/bench-local-rendering.mjs C
```

预期：时间一致，纯位置更新的内容调用减少，不要求定位次数减少。手动核验 4 次开合及连续拖宽时首帧、过渡中、最终态的几何、退场内容宽度、搜索与通知互斥、焦点恢复、权限替换、隐藏期间更新及恢复、菜单打开后的操作和运行图标相位。P 的 `geometry` 场景中 `js` 和 `tree` 下降，定位信号仍逐次到达；`sidebar` 和 `width` 无稳定退化。若动效、时间、定位或服务切换不等价，撤回 3 个回调和 `homeTree`，不改测量频率。

- [ ] **Step 5: 仅在 GO 且获提交授权时提交。**

```bash
git add src/chrome.js lib/client.js
git commit -m "perf: isolate sidebar content from redundant geometry renders"
```
