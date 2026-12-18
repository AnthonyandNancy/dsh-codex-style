import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { Script } from 'node:vm';
import { createDsh03Host } from './dsh03-host.mjs';

const id = '@anthony/dsh-codex-style';
const env = process.env;
// Selecting another host starts a separate validation run; never rewrite its manifest.
export function assertRenderingHostVersion(actual, expected = '0.3.0-rc.2') {
  assert.equal(expected, '0.3.0-rc.2', 'unsupported validation target');
  assert.equal(actual, expected, 'ASAR must match the explicit rendering validation target');
  return actual;
}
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
      entries:['navigation','image-annotations'].map(name => ({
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

async function seed({ id, long, sessionSwitch = false }) {
  document.documentElement.setAttribute('data-windows-titlebar', '');
  const root = document.getElementById('fixture');
  root.style.height = '100vh';
  const ids = Array.from({length: 180}, (_, i) => 'session-' + i);
  const stamp = Date.now() - 3623000, iso = new Date(stamp).toISOString();
  const projects = Array.from({length: 12}, (_, i) => ({
    title: 'Project ' + i, path: 'D:/sample/project-' + i, workspaceId: 'w' + i,
    sessionIds: ids.filter((_, j) => j % 12 === i), createdAt: iso, updatedAt: iso
  }));
  let activeSessionId = 'session-0';
  const sessionListeners = new Set();
  const sessionStore = {
    get: () => activeSessionId,
    subscribe(listener) {
      sessionListeners.add(listener);
      return () => sessionListeners.delete(listener);
    }
  };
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
  if (sessionSwitch) {
    Object.defineProperty(lr, 'activeSessionId', { get: () => activeSessionId, enumerable: true });
    lr.switchSession = key => {
      if (!ids.includes(key)) throw new Error('unknown fixture session ' + key);
      const snapshot = list.getSnapshot(), next = { ...snapshot.byId };
      for (const sessionId of new Set([activeSessionId, key])) {
        if (next[sessionId]) next[sessionId] = { ...next[sessionId], retainedBy: sessionId === key ? { mainView: 1 } : {} };
      }
      list.set({ ...snapshot, byId: next });
      if (activeSessionId !== key) {
        activeSessionId = key;
        for (const listener of [...sessionListeners]) listener();
      }
      return key;
    };
  }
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
  const makeMessages = sessionId => {
    const count = sessionSwitch && sessionId === 'session-1' ? 18 : 40;
    return Array.from({length:count}, (_,i) => {
      const repeated = sessionSwitch && sessionId === 'session-1'
        ? (i % 3 === 0 ? 72 : 8)
        : (long && i%10===0 ? 180 : 2);
      return h(R.Fragment, {key:i},
        h('div', {'data-chat-flow-kind':'user'}, h('div', {'data-message-bubble':'',
          style:{maxWidth:'640px',padding:'8px',whiteSpace:'pre-wrap'}},
          '请检查当前流程和界面。'.repeat(repeated))), reply(i));
    });
  };
  const composer = h('div', {'data-conversation-region':'composer'},
    h('div', {'data-slot':'conversation.composer.bar'},h('div',null,
      h('div',{'data-composer-card':'',style:{minHeight:'80px',padding:'14px'}},
        h('div',{id:'typing','data-composer-input':'',role:'textbox',contentEditable:true,
          style:{minHeight:'32px'}})))));
  function ChatStatic() {
    return h('div', {'data-conversation-session':'fixture','data-conversation-content':'',
      style:{height:'840px',display:'flex',flexDirection:'column',minHeight:0}},
      h('div',{id:'history','data-conversation-scroll':'',style:{flex:'1 1 auto',minHeight:0,
        overflow:'auto'}},h('div',{'data-chat-flow':''},makeMessages('fixture'))),composer);
  }
  function ChatSwitching() {
    const active = R.useSyncExternalStore(sessionStore.subscribe, sessionStore.get);
    return h('div', {'data-conversation-session':active,'data-conversation-content':'',
      style:{height:'840px',display:'flex',flexDirection:'column',minHeight:0}},
      h('div',{id:'history','data-conversation-scroll':'',style:{flex:'1 1 auto',minHeight:0,
        overflow:'auto'}},
        h('div',{'data-chat-flow':'','data-fixture-session':active,key:active},makeMessages(active))),composer);
  }
  function Chat() { return sessionSwitch ? h(ChatSwitching) : h(ChatStatic); }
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
  lr.unmount = ctx.uiRenderer.mount(root);
  await lr.frames(6);
}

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
    assertRenderingHostVersion(host.hostVersion, env.DSC_HOST_VERSION ?? '0.3.0-rc.2');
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
    async function open(code,{long=true,count=false,video,lifetime=false,sessionSwitch=false}={}) {
      const viewport={width:1440,height:900};
      const page = await browser.newPage({viewport,locale:'zh-CN',
        ...(video ? {recordVideo:{dir:video,size:viewport}} : {})});
      const errors = [];
      let bundle = count ? counted(code) : code;
      if (lifetime) {
        const anchor='const byTarget = new Map();';
        const at=bundle.indexOf('function createTitleMeasurementBus()');
        const end=bundle.indexOf('const sidebarTitleMeasurementBus =',at);
        assert.ok(at>=0 && end>at);
        bundle=bundle.slice(0,at)+once(bundle.slice(at,end),anchor,anchor+`
          window.lr.observed = () => active && observer ? byTarget.size : 0;`)+bundle.slice(end);
      }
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
        await page.goto('http://local-render.fixture/');
        await page.waitForFunction(()=>window.__dsh03Ready===true,null,{timeout:12000});
        // Playwright's fixed calendar also wraps Event.timeStamp. Keep browser
        // time for comparisons with PerformanceEventTiming, before installing it.
        await page.evaluate(()=>{
          const stamp=Object.getOwnPropertyDescriptor(Event.prototype,'timeStamp').get;
          window.lrTiming={now:performance.now.bind(performance),stamp:e=>stamp.call(e)};
        });
        await page.clock.setFixedTime(new Date(Date.UTC(2026,11,15,4,0,0)));
        await page.addScriptTag({content:boot});
        const cdp = await page.context().newCDPSession(page);
        await cdp.send('Performance.enable');
        await page.evaluate(seed,{id,long,sessionSwitch});
        await page.waitForSelector('.dsc-thread');
        await page.waitForTimeout(450);
        assert.deepEqual(await page.evaluate(()=>[lr.plugin.fiber.state,
          !!document.querySelector('#history'),!!document.querySelector('[data-streaming]')]),[2,true,false]);
        assert.deepEqual(errors,[]);
        return {page,cdp,async close(){
          try {
            assert.equal(await page.locator('[data-streaming]').count(),0);
            assert.deepEqual(errors,[]);
            await page.evaluate(()=>{lr.unmount();lr.host.dispose();});
            if (lifetime) {
              await page.evaluate(()=>lr.frames(4));
              assert.equal(await page.evaluate(()=>lr.observed()),0);
            }
            assert.deepEqual(errors,[]);
          } finally { await page.close(); }
        }};
      } catch (err) { await page.close(); throw new Error(errors.join(' | ') || err.message,{cause:err}); }
    }
    return {base,candidate,open,version:browser.version(),hostVersion:host.hostVersion,
      async close(){try { await browser.close(); } finally { host.close(); }}};
  } catch (err) { try { await browser?.close(); } finally { host.close(); } throw err; }
}

export async function recordMotion(page, reducedMotion) {
  await page.emulateMedia({reducedMotion});
  await page.evaluate(async()=>{
    lr.ctx.uiSession.sessionStatus.observeRunning(lr.ids[0],true);
    await lr.frames(5);
    lr.readMotion=()=>{
      const read=selector=>{
        const el=document.querySelector(selector);
        if (!el) return null;
        const r=el.getBoundingClientRect(), s=getComputedStyle(el);
        return {box:[r.x,r.y,r.width,r.height],open:el.dataset.open,label:el.getAttribute('aria-label'),
          opacity:s.opacity,mask:s.maskImage,animation:[s.animationName,s.animationDuration,s.animationTimingFunction],
          transition:[s.transitionProperty,s.transitionDuration,s.transitionTimingFunction]};
      };
      return {shell:read('#dsc-sidebar-card'),button:read('.dsc-notification-trigger'),
        search:read('.dsc-search-dialog'),mask:read('.dsc-modal__mask'),inbox:read('.dsc-notification-panel'),
        bubble:read('[data-message-bubble]'),fold:read('.dsc-body-message-fold-toggle'),
        title:read('.dsc-recent-list .dsc-thread-title-text'),viewport:read('.dsc-recent-list .dsc-thread-title'),
        focus:document.activeElement.className,
        top:document.querySelector('#history').scrollTop,
        spins:[...document.querySelectorAll('.dsc-running-spinner')].flatMap(svg=>svg.getAnimations()
          .filter(a=>a.animationName==='dsc-session-spin').map(a=>[a.startTime,a.effect.getTiming().duration]))};
    };
  });
  const result=[];
  async function capture(name,act) {
    await page.evaluate(()=>{
      lr.motion=[];
      const read=()=>{lr.motion.push(lr.readMotion());lr.tick=requestAnimationFrame(read);};
      read();
    });
    await act();
    await page.waitForTimeout(450);
    const {frames,end}=await page.evaluate(()=>{
      cancelAnimationFrame(lr.tick);
      return {frames:lr.motion,end:lr.readMotion()};
    });
    assert.ok(frames.length>1,name);
    assert.ok(end.spins.every(([start])=>start===0),name+' spinner phase');
    if (name==='open' && reducedMotion==='no-preference') assert.equal(end.spins.length,2);
    // Natural frame times differ across recordings. Compare the actual CSS
    // keyframes at equal progress in addition to retaining the raw frames.
    const progress=await page.evaluate(()=>{
      const el=document.querySelector('.dsc-recent-list .dsc-thread-title-text');
      const anim=el?.getAnimations().find(a=>a.animationName==='dsc-title-scroll');
      if (!anim) return [];
      const {delay,duration}=anim.effect.getTiming(), before=anim.currentTime;
      const values=[0,.25,.5,.75,1].map(r=>{
        anim.currentTime=delay+duration*r;
        return getComputedStyle(el).transform;
      });
      anim.currentTime=before;
      return values;
    });
    result.push({name,frames,end,progress});
  }
  const toggle=()=>page.evaluate(()=>lr.ctx.layout.toggleSidebar());
  await capture('close',toggle);
  await capture('open',toggle);
  const fold=page.locator('.dsc-body-message-fold-toggle').first();
  await capture('expand',()=>fold.click());
  await capture('collapse',()=>fold.click());
  await capture('hover',()=>page.locator('.dsc-recent-list .dsc-thread-main').first().hover());
  await page.mouse.move(900,40);
  await page.waitForTimeout(350);
  for (const [name,button,panel] of [['search','.dsc-search-trigger','.dsc-search-dialog'],
      ['inbox','.dsc-notification-trigger','.dsc-notification-panel']]) {
    await capture(name,()=>page.locator(button).click());
    await page.keyboard.press('Escape');
    await page.locator(panel).waitFor({state:'detached'});
    assert.ok(await page.locator(button).evaluate(el=>el===document.activeElement));
  }
  return result;
}

async function detachedCount(cdp) {
  await cdp.send('HeapProfiler.collectGarbage');
  const chunks=[];
  const collect=({chunk})=>chunks.push(chunk);
  cdp.on('HeapProfiler.addHeapSnapshotChunk',collect);
  try { await cdp.send('HeapProfiler.takeHeapSnapshot',{reportProgress:false}); }
  finally { cdp.off('HeapProfiler.addHeapSnapshotChunk',collect); }
  const {nodes,snapshot,strings}=JSON.parse(chunks.join(''));
  const fields=snapshot.meta.node_fields, index=fields.indexOf('detachedness');
  assert.ok(index>=0,'heap snapshot missing node attachment data');
  const names=new Map(), name=fields.indexOf('name');
  let detached=0;
  for (let i=0;i<nodes.length;i+=fields.length) if(nodes[i+index]===2) {
    const key=strings[nodes[i+name]];
    names.set(key,(names.get(key)??0)+1);detached++;
  }
  return {detached,types:Object.fromEntries(names)};
}

export async function repeatedUse({page,cdp}) {
  await page.emulateMedia({reducedMotion:'reduce'});
  const results=[];
  for(const cycles of [5,20,20,20]) {
    await page.evaluate(async n=>{
      const {layout}=lr.ctx;
      for(let i=0;i<n;i++) {
        layout.selectPanel('other');await lr.frames(4);
        layout.selectPanel(null);await lr.frames(4);
        document.querySelector('.dsc-notification-trigger').click();await lr.frames(4);
        if(!document.querySelector('.dsc-notification-panel'))throw Error('inbox never opened');
        document.activeElement.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}));
        await lr.frames(4);
        if(document.querySelector('.dsc-notification-panel'))throw Error('inbox never closed');
        document.querySelector('#typing').focus({preventScroll:true});
        layout.toggleSidebar();await lr.frames(5);
        if(lr.observed()!==0)throw Error('hidden titles still active');
        layout.toggleSidebar();await lr.frames(5);
      }
    },cycles);
    await page.waitForTimeout(500);
    const state=await page.evaluate(()=>({listeners:lr.ctx.uiSession.sessionStatus.statusListeners.size,
      observed:lr.observed(),tips:document.querySelectorAll('.dsc-row-tooltip').length}));
    results.push({...state,...await detachedCount(cdp)});
  }
  return results;
}
