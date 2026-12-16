# P · 非流式对照与验收 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 让任一干净检出都能用指定 Git 基线和本地候选做同环境对照，不靠开发机私有诊断文件。

**Architecture:** 从已有 ASAR 夹具启动真实宿主组件，数据、传输及历史对话使用合成输入。基线与候选分页面交替跑，正式计时与插桩、截图、追踪分开。复用仓库的 `summarize` 计算中位数。

**Tech Stack:** Node.js ≥20、`node:test`、Playwright、`scripts/fixtures/dsh03-host.mjs`、Chromium CDP。

## Global Constraints

- 主方案不修改 CSS 文件、CSS 文本、CSSOM 规则、选择器、动画、过渡、时长、缓动和减少动态效果设置。已有动态尺寸与动画变量的最终值、更新时点和计算公式不变。
- 不改变节点顺序、层级、类名、文案、ARIA、键盘行为、焦点、鼠标命中、滚动锚点、菜单位置和拖放目标。不增加包装节点，不更换 Portal 容器。
- 不改变排序逻辑、项目归属、归档、置顶、完成、未读、通知、权限、错误与恢复语义。宿主动作的次数、顺序及参数不变，不改宿主共享快照。
- 不节流、不防抖、不降帧、不延迟首帧、不新增定时器和跨帧任务。不关闭功能，不改变现有订阅启停、观察器释放及隐藏后恢复的时机。
- 不增加第二个渲染器、第三方运行时依赖、全局缓存、全局观察器、全局补丁或用户开关。不改 DSH、profile、安装包或版本元数据。未来如需构建，`lib/client.js` 只能由项目构建生成。
- 凡是依赖关系不完整、行为无法证明一致或收益无法复现的优化，保留原路径并记录原因。不用比较耗时、内存占用或维护成本更高的新系统替换局部重复计算。

---

先读[总索引](2026-12-15-codex-local-rendering-index.md) Task 1。单会话执行，未授权提交。以下代码只属于开发期脚本，不能装入插件，也不从用户配置目录加载候选。各文件内代码块按出现顺序拼接，标注为测试或命令的块除外。

## 文件分工

| 文件 | 责任 |
| --- | --- |
| `scripts/fixtures/local-rendering.mjs` | 校验版本，提供 `lab()`，每次 `open` 创建独立宿主页，显式释放 |
| `scripts/test-local-rendering.mjs` | 夹具冒烟、拒绝缺失样本、正反方向和噪声判定、原版行为对照 |
| `scripts/bench-local-rendering.mjs` | 只读原版与候选、交替顺序、时间与计数分开、只写新报告 |
| `scripts/test-client.mjs:17154`、`scripts/bench-runtime-performance.mjs:7` | 复用 `bootSharedStatusNativeHost` 与 `summarize`，不改旧测试和原有工作负载 |

### Task 1: 真实宿主与合成目录

**Files:** Create `scripts/fixtures/local-rendering.mjs`, `scripts/test-local-rendering.mjs`。

**Interfaces:** Consumes: 索引中的五个环境变量。Produces: `await lab()` 返回 `{base,candidate,version,hostVersion,open,close}`，其中 `base/candidate` 是未插桩的 UTF-8 bundle 字符串。`await open(code,{long=true,count=false}={})` 返回 `{page,cdp,close}`。`window.lr` 是本夹具私有对象，包含 `ctx,host,ids,projects,stamp,edit,frames,counts`；仅使用合成数据。

- [ ] **Step 1: 在 `scripts/test-local-rendering.mjs` 新建冒烟用例。**

```js
import test from 'node:test';
import assert from 'node:assert/strict';
import { lab } from './fixtures/local-rendering.mjs';

test('local rendering mounts a nonstreaming host', async t => {
  const l = await lab();
  t.after(() => l.close());
  for (const long of [false, true]) {
    const p = await l.open(l.base, { long, count: true });
    try {
      const result = await p.page.evaluate(() => [
        lr.ctx.sessions.list.getSnapshot().ids.length,
        lr.ctx.workspaces.list.getSnapshot().items.length,
        document.querySelectorAll('[data-chat-flow-kind="user"]').length,
        document.querySelectorAll('.dsc-body-message-fold-toggle').length,
        document.querySelectorAll('[data-streaming]').length,
        lr.counts.tree > 0, lr.counts.row > 0
      ]);
      assert.deepEqual(result, [180, 12, 40, long ? 4 : 0, 0, true, true]);
    } finally { await p.close(); }
  }
});
```

- [ ] **Step 2: 验证红灯。** `node --test scripts/test-local-rendering.mjs` 应报告 `ERR_MODULE_NOT_FOUND` 且指向新夹具；若缺少 Playwright、Cordis 或 ASAR，先修复执行环境。

- [ ] **Step 3: 在 `scripts/fixtures/local-rendering.mjs` 建立输入与唯一锚点校验。** 不导入会注册整个测试集的 `test-client.mjs`。只抽取已存在的启动函数，对每个替换要求恰好命中一次，版本不符立即停。

```js
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { Script } from 'node:vm';
import { createDsh03Host } from './dsh03-host.mjs';

const id = '@anthony/dsh-codex-style';
const env = process.env;
function once(text, from, to) {
  assert.equal(text.split(from).length, 2, from);
  return text.replace(from, () => to);
}
function startup() {
  const text = readFileSync(new URL('../test-client.mjs', import.meta.url), 'utf8');
  const first = 'async function bootSharedStatusNativeHost()';
  const end = 'async function sharedStatusNativeBrowser(';
  assert.equal(text.split(first).length, 2);
  assert.equal(text.split(end).length, 2);
  assert.ok(text.indexOf(end) > text.indexOf(first));
  const fn = once(text.slice(text.indexOf(first), text.indexOf(end)).trim(),
    'items: [], archivedSessionIds: [], pinnedSessionIds: []',
    'items: window.lr.projects, archivedSessionIds: [], pinnedSessionIds: []');
  const anchor = "else throw new Error('Unexpected shared-status transport call: '";
  return once(fn, anchor, `else if (request.method === 'permissionPresets/catalog')
    result = {ok:true,value:{presets:[]}};
    else if (request.method === 'pluginInventory/list') result = {ok:true,value:{
      entries:['navigation','image-annotations','session-summary'].map(name => ({
        moduleName:'@anthony/dsh-codex-style/'+name,enabled:true,fiberPhase:'active'
      }))}};
    ${anchor}`);
}
function counted(source) {
  const start=source.indexOf('function SessionRowStatus(');
  const end=source.indexOf('function makeWorkspaceTree(',start);
  assert.ok(start>=0 && end>start);
  const lookup='snapshot?.get?.(sessionId)';
  const status=once(source.slice(start,end),lookup,
    '(window.lr.counts.select=(window.lr.counts.select||0)+1, '+lookup+')');
  source=source.slice(0,start)+status+source.slice(end);
  for (const [name, anchor] of Object.entries({
    tree: 'const catalog = useActiveSource(ctx.sessions.list, active);',
    row: 'function SessionRowStatus({ source, sessionId, active, render }) {',
    title: 'function ThreadTitle({ title }) {',
    titleRead: 'const overflow = Math.max(0, label.scrollWidth - view.clientWidth);',
    order: 'onActiveOrders(Object.fromEntries(',
    geometry: 'setGeometry({ left: box.left, top: box.top, height: box.height, width: lastWidth.current });',
    scan: 'const liveRows = new Set(document.querySelectorAll(DSC_BODY_MESSAGE_ROW));'
  })) {
    const tick = `window.lr.counts.${name}=(window.lr.counts.${name}||0)+1;`;
    source = once(source, anchor, anchor.endsWith('{') ? anchor + tick : tick + anchor);
  }
  const publish='onActiveOrders(Object.fromEntries(';
  source=once(source,publish,`(orders => {
    if (window.lr.orderLog) window.lr.orderLog.push(Object.entries(orders).map(([k,v])=>[k,[...v]]));
    onActiveOrders(orders);
  })(Object.fromEntries(`);
  new Script(source);
  return source;
}
```

- [ ] **Step 4: 在同一夹具追加浏览器端数据与面板。** 两版都使用相同的目录、时间间距、长消息位置及真实 Markdown；不是运行完整 Electron。时间戳只在夹具内生成，绝不读用户会话。

```js
async function seed({ id, long }) {
  document.documentElement.setAttribute('data-windows-titlebar', '');
  const root = document.getElementById('fixture');
  root.style.height = '100vh';
  const ids = Array.from({length: 180}, (_, i) => 'session-' + i);
  const stamp = Date.now() - 3623000, iso = new Date(stamp).toISOString();
  const projects = Array.from({length: 12}, (_, i) => ({
    title: 'Project ' + i, path: 'D:/sample/project-' + i, workspaceId: 'w' + i,
    sessionIds: ids.filter((_, j) => j % 12 === i), createdAt: iso, updatedAt: iso
  }));
  window.lr = { ids, projects, stamp, counts: {}, async frames(n) {
    for (let j = 0; j < n; ++j) await new Promise(requestAnimationFrame);
  }};
  const host = lr.host = await window.bootSharedStatusNativeHost();
  await host.native('dsh-client-ui-session-status');
  const ctx = lr.ctx = host.ctx;
  ctx.uiWorkspace.restoreSelection = async () => {};
  const list = ctx.sessions.list, byId = {};
  for (const [i, key] of ids.entries()) {
    const title = `本地合成会话 ${i} ${i % 3 ? '界面状态' : '分析多个项目下的历史记录与输入区域布局变化'}`;
    byId[key] = { id:key, title, displayTitle:title, updatedAt:stamp-i*90000,
      cwd:projects[i%12].path, retainedBy:i===0?{mainView:1}:{}, running:false, blank:false };
  }
  list.set({phase:'ready',ids,byId,projectionsBySession:{}});
  lr.edit = (key, patch) => {
    const s = list.getSnapshot();
    list.set({...s, byId:{...s.byId, [key]:{...s.byId[key], ...patch}}});
  };
  const R = fixtureModules.react, h = R.createElement;
  const c = fixtureModules['@deepseek-ai/dsh-client-ui-chat'].fixture;
  const motion = c.createFlowMotion(() => null, () => {});
  const useGroupAction = (hidden,reveal) => c.useFlowHidden(hidden,reveal,motion);
  const usePresentation = pick => pick({settledReasoningPreview:true});
  const reply = i => h('div', {'data-chat-flow-kind':'assistant-step',
    'data-chat-group-part':'response',style:{padding:'10px 12px'}}, h(c.AssistantMarkdown, {
      blocks:[{kind:'text',text:`历史回答 ${i}。测试 **已完成** 的文本和行内 \`code\`。\n\n` +
        '检查文件处理流程以及长期维护的影响。'.repeat(4)}],
      streaming:false, groupPart:'response', useDisclosure:c.useDisclosure,
      useGroupAction, usePresentation, renderSlot:()=>null, t:key=>key, loadImage:()=>{}
    }));
  function Chat() {
    const messages = Array.from({length:40}, (_,i) => h(R.Fragment, {key:i},
      h('div', {'data-chat-flow-kind':'user'}, h('div', {'data-message-bubble':'',
        style:{maxWidth:'640px',padding:'8px',whiteSpace:'pre-wrap'}},
        '请检查当前流程和界面。'.repeat(long && i%10===0 ? 180 : 2))), reply(i)));
    const composer = h('div', {'data-conversation-region':'composer'},
      h('div', {'data-slot':'conversation.composer.bar'},h('div',null,
        h('div',{'data-composer-card':'',style:{minHeight:'80px',padding:'14px'}},
          h('div',{id:'typing','data-composer-input':'',role:'textbox',contentEditable:true,
            style:{minHeight:'32px'}})))));
    return h('div', {'data-conversation-session':'fixture','data-conversation-content':'',
      style:{height:'840px',display:'flex',flexDirection:'column',minHeight:0}},
      h('div',{id:'history','data-conversation-scroll':'',style:{flex:'1 1 auto',minHeight:0,
        overflow:'auto'}},h('div',{'data-chat-flow':''},messages)),composer);
  }
  await ctx.plugin({name:'local-rendering-panels',inject:['slots'],apply(scope) {
    const add = (opt,component) => scope.slots.inject(opt.name,()=>scope.slots.register(opt,component));
    add({name:'main',key:'conversation'},Chat);
    for (const key of ['plugins','schedules','other']) {
      if (!scope.slots.entriesOfSlot('main').some(x=>x.options.key===key))
        add({name:'main',key},()=>h('div',{id:'other'},'Panel '+key));
      if (!scope.slots.entriesOfSlot('sidebar.panellist').some(x=>x.options.id===key))
        add({name:'sidebar.panellist',id:key,label:key},()=>h('span',null,'*'));
    }
    add({name:'sidebar.panellist.actions',id:'entry-customization'},()=>null);
  }}).await();
  await import('/plugin.js');
  lr.plugin = await window.__dsh03Apply(ctx,id);
  ctx.uiRenderer.mount(root);
  await lr.frames(6);
}
```

- [ ] **Step 5: 追加 `lab()`。** 沿用 `sharedStatusNativeBrowser` 对 `client.browser.js` 的特例。连接模块不是普通的 `client.js`，不能省略该处理。所有路由只在隔离页面内解析。

```js
export async function lab() {
  assert.match(env.DSC_BASE || '', /^[a-f0-9]{40}$/);
  const base = execFileSync('git',['show',env.DSC_BASE+':lib/client.js'],
    {encoding:'utf8',maxBuffer:32*1024*1024}).replaceAll('\r\n','\n');
  const candidate = readFileSync('lib/client.js','utf8').replaceAll('\r\n','\n');
  const { chromium } = createRequire(import.meta.url)(env.DSC_PLAYWRIGHT_PATH);
  const packages = ['dsh-client-ui-session','dsh-client-ui-session-status','dsh-api-session-controller',
    'dsh-api-workspace-controller','dsh-client-ui-workspace','dsh-client-ui-layout','dsh-client-ui-sidebar',
    'dsh-client-shortcuts','dsh-client-locale','dsh-client-ui-theme','dsh-api-gateway','dsh-api-remotes',
    'dsh-api-remote-access','dsh-client-connection','dsh-typert-registry','dsh-client-ui-settings',
    'dsh-client-ui-context-menu','dsh-client-ui-plugin-manager','dsh-client-ui-chat',
    'dsh-client-ui-primitives'].map(x=>'@deepseek-ai/'+x);
  const host = createDsh03Host(env.DSH_ASAR,{packages,expose:{
    '@deepseek-ai/dsh-api-session-controller':'ClientSessions',
    '@deepseek-ai/dsh-client-ui-chat':'AssistantMarkdown,ChatView_module_css_default,useDisclosure,useFlowHidden,createFlowMotion'
  }});
  let browser;
  try {
    assert.equal(host.hostVersion,'0.3.0-rc.1');
    const routes = new Map(host.routes), boot = startup();
    const key = [...routes.keys()].find(k=>decodeURIComponent(k).endsWith('/dsh-client-connection/client.browser.js'));
    assert.ok(key);
    const source = routes.get(key)[1], definitions = [];
    new Script(source).runInNewContext({window:{__ModuleLoader__:{load:x=>definitions.push(x)}}});
    const factory = definitions[0].factory.toString(), at = factory.lastIndexOf('return module.exports');
    assert.ok(at >= 0);
    routes.set(key,['text/javascript',once(source,factory,factory.slice(0,at)+
      'module.exports.fixture={createVolatile};'+factory.slice(at))]);
    const row = {id,url:'/plugin.js',rev:'probe',inject:[],external:[],immediately:false};
    const header = '"rev":"dsh03-fixture","entries":[';
    const original = routes.get('/host.js')[1];
    const pos = original.indexOf('"entries":[');
    assert.ok(pos >= 0 && pos < original.indexOf(header));
    const withRow = original.replace('"entries":[',()=> '"entries":['+JSON.stringify(row)+',');
    routes.set('/host.js',['text/javascript',once(withRow,header,header+JSON.stringify(id)+',')]);
    browser = await chromium.launch({executablePath:env.DSH_BROWSER_EXECUTABLE,headless:true,
      args:['--no-proxy-server'],ignoreDefaultArgs:['--hide-scrollbars']});
    async function open(code,{long=true,count=false}={}) {
      const page = await browser.newPage({viewport:{width:1440,height:900},locale:'zh-CN'});
      const errors = [], bundle = count ? counted(code) : code;
      page.on('pageerror',e=>errors.push(e.message));
      page.on('console',m=>{
        if (['warning','error'].includes(m.type()) && !m.text().includes('[codex-style] apply 开始'))
          errors.push(m.text());
      });
      try {
        await page.route('**/*',route=>{
          const url = new URL(route.request().url());
          const item = url.origin === 'http://local-render.fixture' &&
            (url.pathname==='/plugin.js' ? ['text/javascript',bundle] : routes.get(url.pathname));
          if (!item) { errors.push('unexpected route '+url.pathname); return route.abort(); }
          return route.fulfill({contentType:item[0],body:item[1]});
        });
        await page.clock.setFixedTime(new Date(Date.UTC(2026,11,15,4,0,0)));
        await page.goto('http://local-render.fixture/');
        await page.waitForFunction(()=>window.__dsh03Ready===true,null,{timeout:12000});
        await page.addScriptTag({content:boot});
        const cdp = await page.context().newCDPSession(page);
        await cdp.send('Performance.enable');
        await page.evaluate(seed,{id,long});
        await page.waitForSelector('.dsc-thread');
        await page.waitForTimeout(450);
        assert.deepEqual(await page.evaluate(()=>[lr.plugin.fiber.state,
          !!document.querySelector('#history'),!!document.querySelector('[data-streaming]')]),[2,true,false]);
        assert.deepEqual(errors,[]);
        return {page,cdp,async close(){
          try {
            assert.equal(await page.locator('[data-streaming]').count(),0);
            assert.deepEqual(errors,[]);
            await page.evaluate(()=>lr.host.dispose());
          } finally { await page.close(); }
        }};
      } catch (err) { await page.close(); throw new Error(errors.join(' | ') || err.message,{cause:err}); }
    }
    return {base,candidate,open,version:browser.version(),hostVersion:host.hostVersion,
      async close(){try { await browser.close(); } finally { host.close(); }}};
  } catch (err) { try { await browser?.close(); } finally { host.close(); } throw err; }
}
```

- [ ] **Step 6: 绿灯与提交点。** `node --test --test-reporter=tap scripts/test-local-rendering.mjs` 预期 1 通过、0 跳过。失败时先核对 ASAR 名称、资源请求、真实节点数量和启动锚点；不能用手写状态服务代替。确认仅两份开发文件改变。仅获提交授权时执行：

```bash
git add scripts/fixtures/local-rendering.mjs scripts/test-local-rendering.mjs
git commit -m "test: mount the nonstreaming rendering fixture from the pinned host"
```

### Task 2: 配对、负对照和真实点击

**Files:** Create `scripts/bench-local-rendering.mjs`；追加 `scripts/test-local-rendering.mjs`。复用 `scripts/bench-runtime-performance.mjs` 的 `summarize(values)`。

**Interfaces:** Consumes: `lab()`、索引的环境变量。Produces: `compare(aa,ab)` 接受两个各含五对 `[before,after]` 数值的数组，返回 `{noise,delta,wins,losses,signal}`，正 `delta` 表示改善；CLI 输出 `<DSC_REPORTS>/<标签>.json`。每项数据有 `long`、`trial`、`arm`、`name`，仅同组配对。

- [ ] **Step 1: 追加判定器的反例。**

```js
test('paired gate rejects noise and incomplete trials', async () => {
  const { compare } = await import('./bench-local-rendering.mjs');
  const aa = Array.from({length:5},()=>[10,11]);
  assert.equal(compare(aa,aa).signal,'unclear');
  assert.equal(compare(aa,[[10,7],[10,7],[10,7],[10,7],[9,10]]).signal,'faster');
  assert.equal(compare(aa,aa.map(()=>[10,13])).signal,'slower');
  assert.equal(compare(aa,[[10,7],[10,7],[10,7],[8,10],[8,10]]).signal,'unclear');
  assert.throws(()=>compare(aa,aa.slice(1)));
  assert.throws(()=>compare(aa,aa.map(()=>[10,NaN])));
});
```

- [ ] **Step 2: 运行 `node --test --test-name-pattern='paired gate' scripts/test-local-rendering.mjs`。** 预期缺 `bench-local-rendering.mjs`，不得由环境缺失代替。

- [ ] **Step 3: 建立 `scripts/bench-local-rendering.mjs` 与判定逻辑。** 每一对先做差，再取中位数，不能拿两列独立中位数之差作判据。

```js
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { summarize } from './bench-runtime-performance.mjs';
import { lab } from './fixtures/local-rendering.mjs';

export function compare(aa,ab) {
  for (const rows of [aa,ab]) {
    assert.equal(rows.length,5);
    assert.ok(rows.every(p=>Array.isArray(p) && p.length===2 && p.every(Number.isFinite)));
  }
  const noise = summarize(aa.map(([a,b])=>Math.abs(a-b))).median;
  const d = ab.map(([a,b])=>a-b), delta = summarize(d).median;
  const wins = d.filter(x=>x>0).length, losses = d.filter(x=>x<0).length;
  const signal = wins>=4 && delta>noise ? 'faster' : losses>=4 && -delta>noise ? 'slower' : 'unclear';
  return {noise,delta,wins,losses,signal};
}
const metrics = async cdp => Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics
  .map(x=>[x.name,x.value]));
const counts = {catalog:24,status:24,completion:24,retention:24,rename:24,panel:8,sidebar:4,
  geometry:24,width:8,reorder:24,menu:24,idle:1,typing:40,scroll:36,search:6,inbox:6};
```

- [ ] **Step 4: 在该脚本追加交互驱动。** 各组以相同顺序操作，搜索与通知用 Playwright 真点击。`geometry` 在尺寸不变时触发定位链，`width` 在窄视口和原宽度间切换，分开判读。只固定日历时间，保留真实 rAF 和 `performance.now()`。首次可见时间用点击事件到目标第一次可见的 rAF 采样估计；另记浏览器 Event Timing 的呈现延迟。前者不是实际屏幕呈现时间，后者小于阈值可能没有条目，不得填零冒充实测值。

```js
async function drive(page,name,n) {
  if (name==='idle') return page.waitForTimeout(1500);
  if (name==='width') {
    const initial=page.viewportSize();
    for(let i=0;i<n;i++) {
      await page.setViewportSize(i%2?initial:{...initial,width:280});
      await page.evaluate(()=>lr.frames(4));
    }
    return;
  }
  if (name==='typing') {
    await page.locator('#typing').focus();
    await page.keyboard.type('abcdefghij'.repeat(n/10),{delay:14});
    return;
  }
  if (name==='search' || name==='inbox') {
    const search = name==='search';
    const button = page.locator(search?'.dsc-search-trigger':'.dsc-notification-trigger');
    const selector = search?'.dsc-search-dialog':'.dsc-notification-panel';
    for (let i=0;i<n;i++) {
      if (i%2===0) {
        await button.evaluate((el,sel)=>el.addEventListener('click',e=>{
          const t = e.timeStamp;
          const read = () => {
            const node = document.querySelector(sel);
            if (node?.checkVisibility({opacityProperty:true,visibilityProperty:true}) &&
                node.getBoundingClientRect().height>0) lr.feedback.push(performance.now()-t);
            else if (performance.now()-t<2500) requestAnimationFrame(read);
          };
          requestAnimationFrame(read);
        },{once:true,capture:true}),selector);
        await button.click({timeout:2500});
        await page.locator(selector).waitFor({state:'visible',timeout:2500});
        await page.waitForFunction(k=>lr.feedback.length===k,i/2+1,{timeout:3000});
        if (search) assert.ok(await page.locator('[data-dsc-search-input]').evaluate(e=>e===document.activeElement));
      } else {
        await page.keyboard.press('Escape');
        await page.locator(selector).waitFor({state:'detached',timeout:2500});
      }
      await page.waitForTimeout(220);
    }
    return;
  }
  await page.evaluate(async ({name,n})=>{
    const {ctx,ids,stamp,edit,frames} = lr;
    for (let i=0;i<n;i++) {
      await frames(1);
      switch (name) {
        case 'catalog': edit(ids.at(-1),{title:'离屏标题 '+i}); break;
        case 'rename': edit(ids[1],{title:'本地合成会话 1 改名 '+i}); break;
        case 'reorder': edit(ids.at(-1),{updatedAt:i%2?stamp-90000*ids.length:stamp+90000}); break;
        case 'status': ctx.uiSession.sessionStatus.observeRunning(ids[0],i%2===0); break;
        case 'completion': ctx.uiSession.sessionStatus.observeRunning(ids[12],i%2===0); break;
        case 'retention': {
          const list=ctx.sessions.list, s=list.getSnapshot(), a=ids[i%2], b=ids[1-i%2];
          list.set({...s,byId:{...s.byId,[a]:{...s.byId[a],retainedBy:{}},
            [b]:{...s.byId[b],retainedBy:{mainView:1}}}}); break;
        }
        case 'panel': ctx.layout.selectPanel(i%2?null:'other'); await frames(4); break;
        case 'sidebar': ctx.layout.toggleSidebar(); await new Promise(r=>setTimeout(r,350)); break;
        case 'geometry': window.dispatchEvent(new Event('resize')); await frames(2); break;
        case 'scroll': document.querySelector('#history').scrollTop=50*i; break;
        case 'menu': {
          if (i%2) document.querySelector('#lr-menu').remove();
          else {
            const el=document.createElement('div'); el.id='lr-menu'; el.role='menu';
            const b=document.createElement('button'); b.role='menuitem'; b.textContent='Menu';
            el.append(b); document.body.append(el);
          }
          break;
        }
        default: throw new Error(name);
      }
    }
  },{name,n});
}
```

- [ ] **Step 5: 追加单组采样。** `count=true` 时只取计数，不能将其时间混入基准。帧间隔允许浏览器正常调度，测试中的等待不是产品延迟。

```js
async function sample(p,name,count) {
  const {page,cdp}=p;
  await page.evaluate(async count=>{
    await lr.frames(4);
    lr.counts={}; lr.feedback=[]; lr.presented=[]; lr.dt=[]; lr.inputs=0;
    let detach, mutations;
    if (count) {
      lr.counts.statusNotifications=0; lr.counts.rowMutations=0;
      detach=lr.ctx.uiSession.sessionStatus.subscribe(()=>lr.counts.statusNotifications++);
      mutations=new MutationObserver(records=>{
        for (const r of records) {
          const target=r.target.nodeType===1?r.target:r.target.parentElement;
          if(target?.closest('.dsc-thread') || [...r.addedNodes,...r.removedNodes].some(
            el=>el.nodeType===1 && (el.matches('.dsc-thread') || el.querySelector('.dsc-thread'))))
            lr.counts.rowMutations++;
        }
      });
      mutations.observe(document.body,{subtree:true,childList:true,attributes:true,characterData:true});
    }
    const input=()=>lr.inputs++;
    document.addEventListener('input',input);
    const observer=new PerformanceObserver(list=>{
      for (const e of list.getEntries()) if(e.name==='click') lr.presented.push(e.duration);
    });
    observer.observe({type:'event',durationThreshold:16});
    let prev, frame;
    const tick=t=>{if(prev!==undefined) lr.dt.push(t-prev); prev=t; frame=requestAnimationFrame(tick);};
    if (!count) frame=requestAnimationFrame(tick);
    lr.stop=()=>{detach?.();mutations?.disconnect();observer.disconnect();cancelAnimationFrame(frame);document.removeEventListener('input',input);};
    await lr.frames(2);
  },count);
  const before = count?null:await metrics(cdp);
  await drive(page,name,counts[name]);
  await page.evaluate(()=>lr.frames(4));
  const after = count?null:await metrics(cdp);
  const state = await page.evaluate(()=>{
    lr.stop();
    return {counts:lr.counts,dt:lr.dt,feedback:lr.feedback,presented:lr.presented,
      inputs:lr.inputs,top:document.querySelector('#history')?.scrollTop};
  });
  if (name==='typing') assert.equal(state.inputs,40);
  if (name==='scroll') assert.ok(state.top>0);
  const interactive=name==='search'||name==='inbox';
  if (interactive) assert.equal(state.feedback.length,3);
  if (count) return {name,counts:state.counts};
  const ms=k=>(after[k]-before[k])*1000;
  return {name,task:ms('TaskDuration'),js:ms('ScriptDuration'),styles:ms('RecalcStyleDuration'),
    layout:ms('LayoutDuration'),restyles:after.RecalcStyleCount-before.RecalcStyleCount,
    layouts:after.LayoutCount-before.LayoutCount,p95:summarize(state.dt).p95,
    over25:state.dt.filter(t=>t>25).length,dt:state.dt,feedback:state.feedback,
    presented:state.presented,...(interactive?{visible:summarize(state.feedback).median,
      presentation:state.presented.length===3?summarize(state.presented).median:null}:{})};
}
```

- [ ] **Step 6: 追加 CLI，校准和候选用不同臂，原始数据不能覆盖。** 每个臂新页面、相同任务顺序，每轮交替先后。不同任务间状态会延续，所以所有版本使用相同顺序；有争议的结果用独立新页面单项复核。

```js
async function main(label) {
  assert.match(label || '',/^[a-zA-Z0-9_-]+$/);
  const dir=process.env.DSC_REPORTS;
  assert.ok(dir);
  mkdirSync(dir,{recursive:true});
  const l=await lab();
  try {
    const hash=s=>createHash('sha256').update(s).digest('hex');
    const a=l.base, b=label==='baseline'?a:l.candidate;
    if (label==='baseline') assert.equal(hash(a),hash(l.candidate),'baseline differs after LF normalization');
    else assert.notEqual(hash(a),hash(b),'candidate was not rebuilt');
    const rows=[], work=[], report=[];
    for (const long of [true,false]) {
      for (let trial=0;trial<5;trial++) {
        const arms=['a0','a1','base','candidate'];
        for (const arm of trial%2?arms.reverse():arms) {
          const p=await l.open(arm==='candidate'?b:a,{long});
          try {
            for (const name of Object.keys(counts)) rows.push({long,trial,arm,...await sample(p,name,false)});
          } finally { await p.close(); }
        }
      }
      for (const arm of ['base','candidate']) {
        const p=await l.open(arm==='base'?a:b,{long,count:true});
        try {
          for (const name of Object.keys(counts)) work.push({long,arm,...await sample(p,name,true)});
        } finally { await p.close(); }
      }
      for (const name of Object.keys(counts)) {
        const fields=['task','js','styles','layout','p95','over25'];
        if (['inbox','search'].includes(name)) fields.push('visible','presentation');
        for (const key of fields) {
          const pairs=(x,y)=>Array.from({length:5},(_,trial)=>[x,y].map(arm=>{
            const hits=rows.filter(r=>r.long===long&&r.trial===trial&&r.arm===arm&&r.name===name);
            assert.equal(hits.length,1); return hits[0][key];
          }));
          const aa=pairs('a0','a1'),ab=pairs('base','candidate');
          const missing=[...aa,...ab].flat().some(x=>!Number.isFinite(x));
          report.push({long,name,key,...(missing?{signal:'missing'}:compare(aa,ab))});
        }
      }
    }
    const file=join(dir,label+'.json');
    writeFileSync(file,JSON.stringify({label,revision:process.env.DSC_BASE,host:l.hostVersion,
      browser:l.version,node:process.version,sha256:[hash(a),hash(b)],rows,work,report},null,2),{flag:'wx'});
    console.log(file,rows.length,work.length,report.filter(x=>x.signal==='slower'));
  } finally { await l.close(); }
}
if (process.argv[1] && import.meta.url===pathToFileURL(resolve(process.argv[1])).href)
  await main(process.argv[2]);
```

- [ ] **Step 7: 复验及校准。**

```bash
node --test --test-reporter=tap scripts/test-local-rendering.mjs
node scripts/bench-local-rendering.mjs baseline
```

预期无失败、无跳过；`baseline.json` 两个 LF 归一化哈希相等。16 个场景 × 2 种消息长度 × 5 轮 × 4 臂得到 `rows` 640 条，插桩的 `work` 64 条。`status` 指当前会话，检查双实例和零父树更新；`completion` 指后台双实例，允许完成标记改变父树。分别统计源通知、选择器、行、标题与 DOM 变更，`titleRead` 不是强制刷新。基线先用 `git diff --exit-code -- lib`，候选检查 `git diff --stat -- src lib`，只有目标差异才计时。合成例强制 `visible` 相同、`presented` 由 24 增到 96 ms，应单独报告 `presentation: slower`。少于三次呈现或任何关键字段缺失报告 `missing`，没有等价的独立录制补证就 HOLD。A/A 出现退化信号时保留记录，独立复核受影响场景，不能挑轮次。只在获提交授权时：

```bash
git add scripts/test-local-rendering.mjs scripts/bench-local-rendering.mjs
git commit -m "test: measure paired rendering trials and same-version noise"
```

### Task 3: 交互、动效与释放证据

**Files:** 追加 `scripts/test-local-rendering.mjs`，复用 `scripts/test-client.mjs` 中的真实菜单、焦点和弹层测试。

**Interfaces:** Consumes: `lab()`。Produces: 测试目录 `DSC_REPORTS` 下独立运行目录与状态截图。人工检查不能被快照相等替代。

- [ ] **Step 1: 追加两版同状态对照。** 先对原版两次运行验证确定性。将脚本中候选的只读快照复制到测试内存并反转一次 `expanded` 字段，确认比较器能拒绝差异；不编辑样式或产品。

```js
import { mkdirSync, mkdtempSync } from 'node:fs';
import { join } from 'node:path';

test('local rendering verifies focus and visible state', async t => {
  const l=await lab(); t.after(()=>l.close());
  const dir=process.env.DSC_REPORTS;
  mkdirSync(dir,{recursive:true});
  const out=mkdtempSync(join(dir,'visual-'));
  t.diagnostic(out);
  for (const colorScheme of ['light','dark']) for (const reducedMotion of ['no-preference','reduce']) {
    const results=[];
    for (const [arm,code] of [['base',l.base],['candidate',l.candidate]]) {
      const p=await l.open(code), snapshots=[];
      try {
        const page=p.page;
        await page.emulateMedia({colorScheme,reducedMotion});
        await page.evaluate(async theme=>{
          await lr.ctx.theme.setTheme(theme);await lr.frames(5);
          if (lr.ctx.theme.getTheme().active.colorScheme!==theme || document.body.dataset.dscColorScheme!==theme)
            throw Error('fixture theme did not switch: '+theme);
        },colorScheme);
        const capture=async name=>{
          await page.waitForTimeout(350);
          snapshots.push(await page.evaluate(()=>{
            const read=e=>{
              const r=e.getBoundingClientRect(),s=getComputedStyle(e);
              return [e.className,e.getAttribute('aria-label'),e.getAttribute('aria-expanded'),
                e.getAttribute('data-overflow'),r.x,r.y,r.width,r.height,s.color,s.opacity,
                s.animationName,s.animationDuration,s.animationTimingFunction,s.transitionDuration];
            };
            return {focus:document.activeElement.className,top:document.querySelector('#history').scrollTop,
              nodes:[...document.querySelectorAll('.dsc-sidebar-shell,.dsc-thread-title,.dsc-search-dialog,.dsc-notification-panel,.dsc-body-message-fold-toggle')].map(read),
              expanded:document.querySelector('.dsc-notification-trigger').getAttribute('aria-expanded')};
          }));
          await page.screenshot({path:join(out,[arm,colorScheme,reducedMotion,name].join('-')+'.png')});
        };
        await capture('initial');
        for (const [button,panel] of [['.dsc-search-trigger','.dsc-search-dialog'],['.dsc-notification-trigger','.dsc-notification-panel']]) {
          await page.locator(button).click();
          await page.locator(panel).waitFor({state:'visible'});
          await capture(panel.slice(1));
          await page.keyboard.press('Escape');
          await page.locator(panel).waitFor({state:'detached'});
          await capture(button.slice(1));
        }
        results.push(snapshots);
      } finally { await p.close(); }
    }
    const bad=structuredClone(results[0]);
    bad[0].expanded=bad[0].expanded==='true'?'false':'true';
    assert.throws(()=>assert.deepEqual(bad,results[0]));
    assert.deepEqual(results[1],results[0]);
  }
});
```

- [ ] **Step 2: 运行 `node --test --test-reporter=tap scripts/test-local-rendering.mjs`。** 预期 3 通过，0 跳过，40 张截图。检查首张图的实际明暗主题、同一进度下的文本和菜单位置，不以请求媒体模式代替实际主题。若主题未生效、状态波动或有警告，先停止判定。
- [ ] **Step 3: 另录动态证据。** 在独立、非计时的两版页面分别录制侧栏开合、折叠、标题悬浮、通知与搜索。沿用 `open` 的窗口与字体，逐个核对首个可见帧、动画进度约 25%/50%/75%、动画结束后的外壳与按钮矩形、遮罩、滚动位置、焦点、动画名称/时长/缓动及运行图标相位。正常模式核对全过程，减少动态效果模式核对原有行为。比较器自测不等同于录屏证据。
- [ ] **Step 4: 验证重复使用成本。** 同一页预热 5 次，再做 3 组各 20 次面板切出切回、侧栏收起展开和弹层开闭。在每组结束的同一稳定状态检查 `lr.ctx.uiSession.sessionStatus.statusListeners.size`、`.dsc-row-tooltip` 数量、观察目标与堆快照中的 detached 节点；关闭弹层后再收起侧栏。按 `p.close()`、`l.close()` 顺序释放。连续增长、释放后回调或新错误一律 HOLD。必要时改用同内核桌面隔离环境补证，不操纵用户实例。
- [ ] **Step 5: 记录截图路径、手工观察与剩余不确定性。** 仅有提交授权时执行 `git add scripts/test-local-rendering.mjs`，核对暂存区后执行 `git commit -m "test: compare local rendering focus and presentation states"`。撤回 P 只移除本次新增的开发期文件，不能删用户数据或已有测试。
