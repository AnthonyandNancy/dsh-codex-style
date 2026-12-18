// 使用本机 DSH 的真实 ChatFlow 与插件源码做隔离交互回归。
// 设置 DSH_ASAR 指向桌面应用 app.asar；FOLD_BUNDLE=1 检查已构建 bundle。
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { createDsh03Host } from './fixtures/dsh03-host.mjs';

const require = createRequire(import.meta.url);
const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const runtimePlaywright = path.join(os.homedir(), '.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
let chromium;
for (const name of [process.env.CODEX_PLAYWRIGHT_MODULE, process.env.PLAYWRIGHT_MODULE, 'playwright', runtimePlaywright].filter(Boolean)) {
  try { ({ chromium } = require(name)); break; } catch { /* 尝试下一个已安装路径 */ }
}
const archive = process.env.DSH_ASAR || '';
const browserPath = chromium && [
  process.env.DSH_BROWSER_EXECUTABLE,
  chromium.executablePath(),
  process.platform === 'win32' && path.join(process.env['ProgramFiles(x86)'] || 'C:/Program Files (x86)', 'Microsoft/Edge/Application/msedge.exe'),
  process.platform === 'win32' && path.join(process.env.ProgramFiles || 'C:/Program Files', 'Google/Chrome/Application/chrome.exe')
].filter(Boolean).find(candidate => fs.existsSync(candidate));
const skip = !archive || !fs.existsSync(archive)
  ? 'set DSH_ASAR to an installed DSH app.asar'
  : !chromium ? 'Playwright unavailable; set CODEX_PLAYWRIGHT_MODULE'
    : !browserPath ? 'Chromium unavailable; set DSH_BROWSER_EXECUTABLE' : false;
async function workStepsFixture(t) {
const fixtureHost = createDsh03Host(archive, {
  packages: ['@deepseek-ai/dsh-client-ui-chat', '@deepseek-ai/dsh-client-ui-tool', '@deepseek-ai/dsh-client-ui-user-questions', '@deepseek-ai/dsh-client-ui-workflow-run'],
  expose: {
    '@deepseek-ai/dsh-client-ui-chat': 'ChatFlow,ChatGroupSeat,ReasoningRow,AssistantNodeView,ContextMessageNodeView,RunningStatus,TurnProcessNodeView,useDisclosure,useFlowHidden,useMotionHidden,createFlowMotion,TurnGroups,TurnTriggerNodeView,messageDefinition,zh,en,SystemPromptNodeView,CommandNodeView,RetryNodeView,CompactionNodeView,TurnErrorNodeView,TurnMaxTokensNodeView,ManualCompactionNodeView,PartialArguments',
    '@deepseek-ai/dsh-client-ui-tool': 'ToolRow,BashRow,ToolCallTree',
    '@deepseek-ai/dsh-client-ui-user-questions': 'QuestionReplyView',
    '@deepseek-ai/dsh-client-ui-workflow-run': 'WorkflowRunPanel',
  },
});
t.after(() => fixtureHost.close());
function expose(src, names) {
  src = src.toString('utf8');
  const end = src.includes('return module.exports}});') ? 'return module.exports}});' : 'return module.exports;';
  assert.ok(src.includes(end), 'missing plugin module ending');
  return src.replace(end, `module.exports.fixture={${names}};${end}`);
}
const bodySource=fs.readFileSync(path.join(root,'src/body.js'),'utf8'),bodyCss=fs.readFileSync(path.join(root,'src/body.css'),'utf8');
const bundlePath=process.env.DSH_BODY_BUNDLE || path.join(root,'lib/client.js');
const plugin=process.env.FOLD_BUNDLE ? expose(fs.readFileSync(bundlePath),'CodexTurnProcess,mountCodexBody,CSS_TEXT,bodyDuration') : `window.__ModuleLoader__.load({id:'@anthony/dsh-codex-style',factory:require=>{const React=require('react'),h=React.createElement,{useState,useEffect,useLayoutEffect,useRef,useMemo,useCallback}=React;const BODY_CSS_TEXT=${JSON.stringify(bodyCss)},CSS_TEXT='';${bodySource};return {fixture:{CodexTurnProcess,mountCodexBody,CSS_TEXT,bodyDuration}};}});`;
const routes=Object.fromEntries(fixtureHost.routes);
routes['/plugin.js']=['text/javascript',plugin];
const hostVersion=fixtureHost.hostVersion;
const html=`<!doctype html><html lang="zh-CN" data-ds-dark-theme><head><meta charset="utf-8"><title>正文效果隔离检查</title><link rel="icon" href="data:,"><link rel="stylesheet" href="/host.css"></head><body data-dsh-codex-style="fixture" style="margin:0;background:#181818;color:#eee;font:14px/24px 'Segoe UI',sans-serif"><main id="fixture" style="width:740px;margin:48px auto"></main><script type="module">
import '/host.js';window.loaded=window.fixtureModules;
await import('/plugin.js');
const React=fixtureModules.react,h=React.createElement,C=loaded['@deepseek-ai/dsh-client-ui-chat'].fixture,T=loaded['@deepseek-ai/dsh-client-ui-tool'].fixture,P=loaded['@anthony/dsh-codex-style'].fixture;
window.nativeGroupingClass=C.TurnGroups;const style=document.createElement('style');style.textContent=P.CSS_TEXT;document.head.appendChild(style);
const {Context}=fixtureModules['@deepseek-ai/cordis'];const ctx=new Context();window.ctx=ctx;
ctx.reflect.provide('modules',window.__dsh03System);
await ctx.plugin({name:'@deepseek-ai/dsh-client-ui-renderer',apply:loaded['@deepseek-ai/dsh-client-ui-renderer'].apply,inject:['modules']}).await();
ctx.slots.register({name:'root',children:{'conversation.chat.node':{kind:'keyed',scope:'root'}}},()=>null);
ctx.slots.register({name:'conversation.chat.node',key:'turn-process'},C.TurnProcessNodeView);
ctx.slots.register({name:'conversation.chat.node',key:'turn-trigger'},C.TurnTriggerNodeView);
ctx.slots.register({name:'conversation.chat.node',key:'assistant-step',children:{'conversation.chat.reasoning.body':{kind:'single',scope:'root'}}},C.AssistantNodeView);
const adjacentViews={
 'system-prompt':C.SystemPromptNodeView, command:C.CommandNodeView, 'model-retry':C.RetryNodeView,
 compaction:C.CompactionNodeView, 'manual-compaction':C.ManualCompactionNodeView,
 'turn-error':C.TurnErrorNodeView, 'turn-max-tokens':C.TurnMaxTokensNodeView,
 'question-reply':loaded['@deepseek-ai/dsh-client-ui-user-questions'].fixture.QuestionReplyView,
 'workflow-run':loaded['@deepseek-ai/dsh-client-ui-workflow-run'].fixture.WorkflowRunPanel
};
const originalSpec=ctx.slots.spec('conversation.chat.reasoning.body');
const events=new Map();window.inventory={enabled:false,phase:null};window.requests=0;window.pending=[];window.hold=false;
ctx.provide('remote',{pluginInventory:{list:()=>{requests++;return hold?new Promise(resolve=>pending.push(resolve)):Promise.resolve({ok:true,value:{entries:[{moduleName:'@anthony/dsh-codex-style/body',enabled:inventory.enabled,fiberPhase:inventory.phase}]}});}},$on:(name,fn)=>{events.set(name,fn);return()=>events.delete(name);}});
window.changeComponent=async(enabled,phase=enabled?'active':null)=>{inventory={enabled,phase};await events.get('plugin-manager/changed')?.();};
const bodyFeature=ctx.plugin({name:'fixture-body',apply:P.mountCodexBody,inject:['slots']});window.stopWatch=()=>bodyFeature.dispose();
const source=value=>{const listeners=new Set();return{getSnapshot:()=>value,subscribe:fn=>{listeners.add(fn);return()=>listeners.delete(fn);},set:next=>{value=next;listeners.forEach(fn=>fn());}};};
const useSource=(s,select=x=>x)=>select(React.useSyncExternalStore(s.subscribe,s.getSnapshot));
const clockStart=Date.now()-201000;
const policy=source({foldedReplies:'all',foldCompletedTurns:true,stepGrouping:'collapsed',liveProcessDetail:true,settledReasoningPreview:true,collapseTiming:'completion'});
const turnState=source({status:'open',reason:null}),view=source({turnProcesses:[]}),model=source({});window.model=model;
const chat=source({nodes:new Map(),navigation:{items:()=>[{anchorKey:'a1'}]}}),groups=source(new Map()),session=source({running:true});window.setSessionRunning=running=>session.set({running});
const turnData=new Map();turnData.source=()=>({getSnapshot:()=>null,subscribe:()=>()=>{}});
window.calls=[];window.compactionCalls=[];window.compactionPending=[];
const make=()=>{const state=turnState.getSnapshot(),closed=state.status==='closed';const turn={turn:1,status:state.status,start:{time:clockStart},...(closed?{end:{time:clockStart+218000,data:{reason:{kind:state.reason||'completed'}}}}:{}),data:turnData};
 const spec={turn:1,processStartSeq:1,answerAnchorSeq:closed&&!window.noAnswer?50:null,answerStep:window.noAnswer?null:2,inlineReasoning:true};
 const loc={kind:'step',turn};const nodes=new Map([
 ['head',{key:'head',kind:'turn-process',anchorSeq:0,location:{kind:'turn',turn},data:{turn:1,messageCount:2,toolCallCount:3,subagentCount:0}}],
 ['a1',{key:'a1',kind:'assistant-step',anchorSeq:2,location:loc,data:{step:1,status:closed?'ok':'running',blocks:[{kind:'reasoning',text:'这是一段演示思考。'},{kind:'text',text:'我会先核对桌面端的运行配置。'}]}}],
 ['t1',{key:'t1',kind:'context',anchorSeq:1,location:loc,data:{content:[],source:null,producer:{role:'inject',label:'stop-that-shit'},form:null}}],
 ['t2',{key:'t2',kind:'tool-call',anchorSeq:4,location:loc,data:{variant:'edit',toolName:'edit',state:closed?'ok':'running',title:closed?'已编辑':'正在编辑',summary:'src/body.css',bodyRaw:'--- body.css\\n+++ body.css\\n+ color: #969696;',filePath:'src/body.css'}}],
 ['t3',{key:'t3',kind:'tool-call',anchorSeq:5,location:loc,data:{variant:'bash',toolName:'bash',state:'ok'}}],
 ['a2',{key:'a2',kind:'assistant-step',anchorSeq:50,location:loc,data:{step:2,status:closed?'ok':'running',blocks:[{kind:'text',text:closed?'正文效果已完成，工具结果可以继续展开查看。':'正文会继续流式追加，只有当前操作保留流动高光。'}]}}]
 ]);model.set({turn,spec,closed,process:{turn:1,turnStarted:true,turnClosed:closed,hasExternalProcess:true,hasNonReplyProcess:true,hasInterleavedInput:window.interleaved===true,spec}});
 chat.set({nodes,navigation:{items:()=>[{anchorKey:'a2'}]}});groups.set(new Map([['g',{key:'g',data:{turn:1,closed,summary:{running:closed?undefined:'edit',runningDetail:'src/body.css',counts:[{kind:'thinking',count:1}]}},members:[{kind:'node',key:'t1'},{kind:'node',key:'a1',groupPart:'reasoning'}]}],['g2',{key:'g2',data:{turn:1,closed,summary:{counts:[{kind:'commands',count:2}]}},members:[{kind:'node',key:'t2'},{kind:'node',key:'t3'}]}]]));session.set({running:!closed});};
window.finish=reason=>{turnState.set({status:'closed',reason});make();};window.restart=()=>{turnState.set({status:'open',reason:null});make();};make();
const dict={'message.contextInjection':'上下文注入','tool.title.bash':'运行命令','message.think':'思考过程','message.stepProcess.done.thinking':'已完成分析','chat.deepDiving':'深度求索中','chat.deepDivingFor':'深度求索中 {duration}','message.turnProcess.took':'已处理 ','message.turnProcess.worked':'已处理','message.stopped':'已停止','message.turnProcess.failed':'出错','message.stepProcess.edit':'正在编辑','message.stepProcess.done.edit':'编辑了文件','message.stepProcess.done.commands':'运行了命令','message.stepProcess.sharedPrefix':'','message.stepProcess.joinTwo':'{first}{second}','row.running':'运行中','message.turnProcess.separator':' · ','row.input':'输入','row.output':'输出','runDuration.minute':'{count}分钟','runDuration.second':'{count}秒'};
const t=(key,args={})=>Object.entries(args).reduce((s,[k,v])=>s.replaceAll('{'+k+'}',v),dict[key]||key);
let noticeLanguage='zh', nextNotice=0;
const fixtureEntries=source([{kind:'node',key:'head'},{kind:'group',key:'g'},{kind:'node',key:'a1',groupPart:'response'},{kind:'group',key:'g2'},{kind:'node',key:'a2',groupPart:'response'}]);
window.showNotice=({source,content,time,waking,theme='dark',language='zh'})=>{
 noticeLanguage=language;
 document.documentElement.toggleAttribute('data-ds-dark-theme',theme==='dark');
 document.body.dataset.dscColorScheme=theme;
 const id='input-'+ ++nextNotice, location={kind:'turn',turn:model.getSnapshot().turn};
 const event={type:'user/message',surfaceOp:'append',seq:1,time,data:{id,source,content}};
 const definition=C.messageDefinition, matched=definition.match(event);
 if(matched?.id!==id||matched.role!=='start')throw Error('Notice was not matched by the native definition');
 const start={...matched,event,location}, context={id,key:id,start,matches:[start]};
 const reader={previous:key=>key==='inbox-next-turn'
   ? {state:{claimSeq:0,currentClaimed:new Set(waking?[id]:[])}}
   : undefined};
 const node=definition.buildViewNode({...context,state:definition.start(context,start,reader)});
 chat.set({nodes:new Map([[id,node]]),navigation:{items:()=>[]}});
 fixtureEntries.set([{kind:'node',key:id}]);
 return node.kind;
};
const inspectorNode=source(null);
window.addAdjacentCards=items=>{
 const before=[...chat.getSnapshot().nodes.values()];
 const location={kind:'turn',turn:model.getSnapshot().turn};
 const seal=block=>({...block,args:C.PartialArguments.fromText(block.call.argsRaw),subCalls:block.subCalls.map(seal)});
 const nodes=items.map(({key,kind,data},i)=>({
  key,kind,data:kind==='tool-call'?{root:seal(data.root)}:data,location,anchorSeq:i+2
 }));
 const originalTool=nodes.find(node=>node.key==='fixture-diff');
 inspectorNode.set({...originalTool,data:{root:{...originalTool.data.root,callId:'inspector-diff',subCalls:[]}}});
 chat.set({nodes:new Map([...before,...nodes].map(node=>[node.key,node])),navigation:{items:()=>[]}});
 fixtureEntries.set([...fixtureEntries.getSnapshot(),...nodes.map(({key})=>({kind:'node',key}))]);
};
window.removeAdjacentCards=keys=>{
 const remove=new Set(keys),nodes=new Map([...chat.getSnapshot().nodes].filter(([key])=>!remove.has(key)));
 chat.set({nodes,navigation:{items:()=>[]}});
 fixtureEntries.set(fixtureEntries.getSnapshot().filter(entry=>entry.kind!=='node'||!remove.has(entry.key)));
};
const translateNotice=(key,args={})=>Object.entries(args).reduce((s,[k,v])=>s.replaceAll('{'+k+'}',v),C[noticeLanguage][key]||key);
const usePresentation=selector=>useSource(policy,selector),useStore=selector=>useSource(view,selector),useChat=selector=>useSource(chat,selector),useSession=selector=>useSource(session,selector);
const useChatNode=(key,selector=x=>x)=>useSource(chat,s=>selector(s.nodes.get(key)));
const useChatNodeBottom=()=>false,useChatNodeProcess=()=>useSource(model,m=>m.process),useChatGroup=(key,selector=x=>x)=>useSource(groups,s=>selector(s.get(key)));
const motion=C.createFlowMotion(()=>null,()=>{}),useGroupAction=(hidden,reveal)=>C.useFlowHidden(hidden,reveal,motion);
function useGroupHeaderAction(ref,hidden){C.useMotionHidden(ref,hidden,motion);}
const actions={setTurnProcessOpen:(turn,answerStep,open)=>{calls.push({type:'turn',open});view.set({turnProcesses:[{turn,answerStep,collapsed:!open}]});}};
const renderSlot=(name,owner,opts)=>{
 const outlet=child=>h('div',{'data-slot':name,style:{display:'contents'}},child);
 if(name==='conversation.chat.commandview'||name==='tool.call.toolview')return outlet(opts.fallback);
 if(name==='conversation.chat.node'){
  if(opts.entryKey==='turn-process'){const e=ctx.slots.entriesOfSlot(name).find(e=>e.options.key==='turn-process');return h(e.component,{...owner,t,useSession,usePresentation});}
  if(opts.entryKey==='turn-trigger'){const e=ctx.slots.entriesOfSlot(name).find(e=>e.options.key==='turn-trigger');return h(e.component,{...owner,t:translateNotice});}
  if(Object.hasOwn(adjacentViews,opts.entryKey))return outlet(h(adjacentViews[opts.entryKey],{
   ...owner,t:translateNotice,renderSlot,sessionId:'fixture',useSessions:select=>select({byId:{}}),
   useSessionStatus:select=>select(new Map()),openSession:()=>{},usePresentation,
   useCompactionPreview:selector=>selector(true),openCompaction:(summarySeq,signal)=>{const call={summarySeq,signal};window.compactionCalls.push(call);return new Promise(resolve=>window.compactionPending.push({summarySeq,signal,resolve}));},
   renderSlot:(slot,props,options)=>renderSlot(slot,{...props,usePresentation},options)
  }));
  if(opts.entryKey==='tool-call'&&owner.node.data.root)return h(FixtureToolTree,{node:owner.node});
  if(opts.entryKey==='context')return h(C.ContextMessageNodeView,{...owner,t,usePresentation});
  if(opts.entryKey==='assistant-step')return h(C.AssistantNodeView,{...owner,useContextMenu:()=>({getTriggerProps:()=>({})}),resolveFilePath:x=>x,useTurnData:()=>null,useDisclosure:C.useDisclosure,useGroupAction,usePresentation,renderSlot,t});
  if(opts.entryKey==='tool-call' && owner.node.key==='t3')return h(T.BashRow,{toolName:'bash',block:{kind:'result',callId:'fixture-shell',call:{name:'bash',argsRaw:JSON.stringify({command:'node scripts/build.mjs'})},args:{text:()=>undefined},content:[{type:'text',text:'Built successfully\\nExit code: 0'}],isError:false},sessionId:'fixture',useSessions:selector=>selector({byId:{fixture:{cwd:'D:/fixture'}}}),useDisclosure:C.useDisclosure,t,inspect:()=>calls.push({type:'inspect'})});
  if(opts.entryKey==='tool-call')return h(T.ToolRow,{...owner.node.data,useDisclosure:C.useDisclosure,t,icon:h('svg',{width:14,height:14},h('circle',{cx:7,cy:7,r:5,fill:'none',stroke:'currentColor'})),inspect:()=>calls.push({type:'inspect'}),onOpenFile:path=>calls.push({type:'file',path})});
 }
 if(name==='conversation.chat.reasoning.body')return h('div',null,owner.text);
 return null;
};
function FixtureToolTree({node}){return h(T.ToolCallTree,{
 node,t,renderSlot,useDisclosure:C.useDisclosure,usePresentation,useHostInfo:select=>select({}),sessionId:'fixture',
 useContextMenu:()=>({getTriggerProps:()=>({})}),resolveFilePath:path=>path,cwd:'D:/fixture',
 openFile:path=>calls.push({type:'file',path}),inspectCall:callId=>calls.push({type:'inspect',callId})
});}
function FixtureInspector(){
 const node=useSource(inspectorNode);
 return node===null?null:h('aside',{id:'fixture-inspector'},h(FixtureToolTree,{node}));
}
function Root(){React.useSyncExternalStore(fn=>ctx.slots.subscribe('conversation.chat.node',fn),()=>ctx.slots.getVersion('conversation.chat.node'));return h(React.Fragment,null,h('div',{style:{background:'#222',padding:'14px 18px',borderRadius:20,margin:'0 0 32px 150px'}},'为正文添加可独立开关的 Codex 效果。'),h('div',{'data-chat-flow':'','data-chat-motion':''},h('div',{'data-slot':'conversation.chat.flow',style:{display:'contents'}},h(C.ChatFlow,{entries:useSource(fixtureEntries),pendingInputs:[],lastInputTurn:1,deferCollapse:false,useConnectionState:()=> 'connected',useSession,useChat,useChatNode,useChatNodeBottom,useChatNodeProcess,useChatGroup,usePresentation,useStore,actions,renderSlot,renderFactorySlot:()=>null,t,useGroupAction,useGroupHeaderAction,cwd:'D:/fixture',openFile:path=>calls.push({type:'file',path}),loadImage:()=>{},fileMentions:()=>null}))));}
window.root=fixtureModules['react-dom/client'].createRoot(document.getElementById('fixture'));root.render(h(React.Fragment,null,h(Root),h(FixtureInspector)));
window.inspectState=()=>({attrs:document.body.hasAttribute('data-dsc-codex-body'),styles:document.querySelectorAll('style[data-dsc-codex-body]').length,childOwnerPreserved:ctx.slots.spec('conversation.chat.reasoning.body')===originalSpec,entries:ctx.slots.entries('conversation.chat.node').map(e=>({key:e.options.key,priority:e.options.priority,keys:Object.keys(e)})),listeners:events.size});
window.mode=mode=>policy.set({...policy.getSnapshot(),stepGrouping:mode});window.replies=value=>policy.set({...policy.getSnapshot(),foldedReplies:value});window.setNoAnswer=value=>{window.noAnswer=value;make();};window.setInterleaved=value=>{window.interleaved=value;make();};window.ready=true;
</script></body></html>`;


const browser=await chromium.launch({executablePath:browserPath,headless:true,args:['--no-proxy-server']});
t.after(() => browser.close());
const page=await browser.newPage({viewport:{width:1050,height:950},deviceScaleFactor:1.5,timezoneId:'Asia/Singapore'}),errors=[];
page.setDefaultTimeout(4000);
page.on('pageerror',error=>errors.push(error.message));
page.on('console',message=>{if(message.type()==='error')errors.push(message.text());});
routes['/']=['text/html',html];
await page.route('**/*',route=>{const found=routes[new URL(route.request().url()).pathname];return found?route.fulfill({contentType:found[0],body:found[1]}):route.fulfill({status:404,body:''});});
await page.goto('http://turn-fold.fixture/');
try { await page.waitForFunction(()=>window.ready); }
catch (error) { throw new Error('Body fixture did not load: '+errors.join(' | '),{cause:error}); }
assert.deepEqual(errors,[]);
return {page,errors,hostVersion};
}

test('work steps distinguish whole-turn and local group folding', { skip }, async t => {
const {page,errors,hostVersion}=await workStepsFixture(t);
const checks=[];
const screenshot=async name=>{if(process.env.DSH_BODY_SCREENSHOT_DIR){fs.mkdirSync(process.env.DSH_BODY_SCREENSHOT_DIR,{recursive:true});await page.locator('#fixture').screenshot({path:path.join(process.env.DSH_BODY_SCREENSHOT_DIR,name)});}};
const expansionId = 'dsc-body-expand';
// Expansion is scheduled on requestAnimationFrame, not inside the click handler.
async function verifyExpansion(target, label) {
  const frames = await target.evaluate(async (el, id) => {
    const current = () => el.getAnimations().find(animation => animation.id === id);
    if (!current()) await new Promise(resolve => requestAnimationFrame(resolve));
    const animation = current();
    if (!animation) return null;
    const duration = animation.effect.getComputedTiming().activeDuration;
    const at = fraction => {
      animation.currentTime = duration * fraction;
      return { height: el.getBoundingClientRect().height, opacity: Number(getComputedStyle(el).opacity) };
    };
    return { duration, start: at(0), middle: at(.45) };
  }, expansionId);
  assert.ok(frames, `${label} has a height/opacity animation when opened`);
  const { start, middle, duration } = frames;
  assert.ok(duration >= 140 && duration <= 260, `${label} takes ${duration}ms to open`);
  assert.ok(middle.height > start.height, `${label} grows between its first and middle frames`);
  assert.ok(middle.opacity > start.opacity, `${label} fades in while growing`);
  return middle.height;
}
async function verifySettled(target, middleHeight, label) {
  const element = await target.elementHandle();
  await page.waitForFunction(({el,id}) => !el.getAnimations().some(animation => animation.id === id), {el:element,id:expansionId});
  await element.dispose();
  const final = await target.evaluate(el => ({ height: el.getBoundingClientRect().height, opacity: Number(getComputedStyle(el).opacity) }));
  assert.ok(final.height > middleHeight, `${label} reaches its natural height after cleanup`);
  assert.equal(final.opacity, 1, `${label} is fully visible after cleanup`);
}
const hasExpansion = target => target.evaluate((el,id) => el.getAnimations().some(animation => animation.id === id), expansionId);
  await page.waitForTimeout(200);
  if(errors.length) throw Error(errors.join(' | '));
  const grouping=await page.evaluate(()=>{
    const order=['head','context','a1','t2','a2'],turn={turn:1,status:'closed'},location={kind:'step',turn};
    const nodes=new Map([
      ['head',{key:'head',kind:'turn-process',groupTree:'turn',location}],
      ['context',{key:'context',kind:'context',location,data:{}}],
      ['a1',{key:'a1',kind:'assistant-step',location,data:{blocks:[{kind:'reasoning',text:'思考过程'},{kind:'text',text:'第一段工作自述'}]}}],
      ['t2',{key:'t2',kind:'tool-call',location,data:{root:{kind:'result',callId:'t2',call:{name:'bash'},subCalls:[]}}}],
      ['a2',{key:'a2',kind:'assistant-step',location,data:{blocks:[{kind:'text',text:'最终答复'}]}}]
    ]);
    const input={readTurn:()=>order,readNode:key=>nodes.get(key),readPosition:key=>{const i=order.indexOf(key);return {previous:order[i-1],next:order[i+1]}},timeline:{turns:new Map([[1,turn]])}};
    const g=new window.nativeGroupingClass(1);g.rebuild(input,new Set(order));return {roots:order.flatMap(key=>g.references(key)),groups:g.snapshots().map(x=>({key:x.key,members:x.members}))};
  });
  assert.deepEqual(grouping.roots.map(x=>x.kind),['node','group','node','group','node']);
  assert.deepEqual(grouping.groups[0].members.map(x=>[x.key,x.groupPart??'']),[['context',''],['a1','reasoning']]);
  checks.push('host groups context and reasoning before the separate narration');
  await page.evaluate(()=>finish('completed'));await page.waitForTimeout(200);
  const header=page.locator('.dsc-body-turn__label');
  assert.equal(await header.count(),1,'one whole-turn work-steps entry');
  assert.match(await header.textContent(),/^已处理 /,'whole-turn entry preserves its original wording');
  assert.equal(await header.getAttribute('title'),null,'no added tooltip');
  assert.equal(await header.isEnabled(),true);
  await page.mouse.move(0,0);await page.waitForTimeout(200);
  assert.equal(await header.locator('svg').evaluate(el=>getComputedStyle(el).opacity),'0','whole-turn arrow preserves its original idle appearance');
  await header.hover();await page.waitForTimeout(200);
  assert.equal(await header.locator('svg').evaluate(el=>getComputedStyle(el).opacity),'1','whole-turn arrow appears on hover');
  await page.mouse.move(0,0);await page.waitForTimeout(200);
  if(await header.getAttribute('aria-expanded')!=='true') await header.click();await page.waitForTimeout(200);
  const group=page.locator('[data-chat-group-key="g"] [data-process-activity]');
  const groupBody=page.locator('[data-chat-group-key="g"] [data-step-process-body]');
  const narration=page.locator('[data-chat-node-key="a1"][data-chat-group-part="response"]');
  const answer=page.locator('[data-chat-node-key="a2"][data-chat-group-part="response"]');
  const later=page.locator('[data-chat-group-key="g2"]');
  assert.equal(await group.evaluate(el=>getComputedStyle(el,'::before').content),'none','no added group prefix');
  assert.equal(await page.getByRole('button',{name:'已完成分析',exact:true}).count(),1,'local group preserves its original accessible name');
  if(await group.getAttribute('aria-expanded')==='true') { await group.click(); await groupBody.waitFor({ state:'hidden' }); }
  await group.click();
  await verifySettled(groupBody, await verifyExpansion(groupBody, 'local group'), 'local group');
  assert.equal(await groupBody.isVisible(),true);
  assert.equal(await page.locator('[data-chat-node-key="t1"]').isVisible(),true,'injected context belongs to first group');
  assert.equal(await page.locator('[data-chat-node-key="a1"][data-chat-group-part="reasoning"]').isVisible(),true,'first reasoning belongs to first group');
  assert.equal(await narration.isVisible(),true);assert.equal(await later.isVisible(),true);assert.equal(await answer.isVisible(),true);
  await screenshot('work-steps-expanded.png');
  await group.click();await page.waitForTimeout(200);
  assert.equal(await group.getAttribute('aria-expanded'),'false');assert.equal(await groupBody.isVisible(),false);
  assert.equal(await header.getAttribute('aria-expanded'),'true');assert.equal(await narration.isVisible(),true);assert.equal(await later.isVisible(),true);
  checks.push('local group only affects its own context and reasoning');
  await header.click();await page.waitForTimeout(250);
  assert.equal(await header.getAttribute('aria-expanded'),'false');
  assert.equal(await page.locator('[data-chat-group-key="g"]').isVisible(),false);assert.equal(await narration.isVisible(),false);assert.equal(await later.isVisible(),false);
  assert.equal(await answer.isVisible(),true,'whole-turn fold preserves final answer');
  await screenshot('work-steps-collapsed.png');
  checks.push('whole-turn fold hides all process groups and narration while keeping the final answer');
  await header.click();
  const [narrationMiddle,groupMiddle]=await Promise.all([verifyExpansion(narration,'process narration'),verifyExpansion(later,'whole-turn process group')]);
  assert.equal(await hasExpansion(answer),false,'final answer stays outside the process animation');
  await Promise.all([verifySettled(narration,narrationMiddle,'process narration'),verifySettled(later,groupMiddle,'whole-turn process group')]);
  assert.equal(await narration.isVisible(),true);assert.equal(await later.isVisible(),true);assert.equal(await answer.isVisible(),true);
  checks.push('whole-turn reopening animates process groups and narration while keeping the final answer out of the animation');

  const commandGroup=later.locator('[data-process-activity]');
  const commandBody=later.locator('[data-step-process-body]');
  await commandGroup.click();
  await verifySettled(commandBody, await verifyExpansion(commandBody, 'command group'), 'command group');
  const edit=commandBody.locator('[data-tool="edit"] [data-disclosure-row][data-expandable]');
  const editBody=commandBody.locator('[data-tool="edit"] [data-disclosure-header] + *');
  await edit.click();
  await verifySettled(editBody, await verifyExpansion(editBody, 'generic tool detail'), 'generic tool detail');
  assert.equal(await edit.getAttribute('aria-expanded'),'true');
  await edit.click();
  await editBody.waitFor({state:'hidden'});
  const bash=commandBody.locator('[data-sample="bash"] [data-disclosure-row][data-expandable]');
  const bashBody=commandBody.locator('[data-sample="bash"] [data-disclosure-header] + *');
  await bash.press('Enter');
  await verifySettled(bashBody, await verifyExpansion(bashBody,'shell detail'), 'shell detail');
  assert.equal(await bash.getAttribute('aria-expanded'),'true');
  await bash.press('Enter');
  await bashBody.waitFor({state:'hidden'});
  checks.push('opening real DSH tool details grows and fades the content through mouse or keyboard');

  await commandGroup.click();
  await commandBody.waitFor({state:'hidden'});
  await commandGroup.click();
  // mountBodyExpansion starts the animation on the next frame, not in the click handler.
  assert.equal(await commandBody.evaluate(async (el,id)=>{
    await new Promise(resolve=>requestAnimationFrame(resolve));
    return el.getAnimations().some(animation=>animation.id===id);
  },expansionId),true,'rapid toggle starts during expansion');
  await commandGroup.click();
  await commandGroup.click();
  // Cross the reopen frame before testing for animation absence.
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => resolve())));
  await verifySettled(commandBody, 0, 'rapid reopen');
  assert.equal(await commandGroup.getAttribute('aria-expanded'),'true');
  await commandGroup.click();
  await commandBody.waitFor({state:'hidden'});
  assert.equal(await commandGroup.getAttribute('aria-expanded'),'false');
  checks.push('rapid open-close-open restores natural height and keeps the native disclosure state');

  await page.emulateMedia({reducedMotion:'reduce'});
  await commandGroup.click();
  assert.equal(await commandGroup.getAttribute('aria-expanded'),'true');
  assert.equal(await hasExpansion(commandBody),false,'reduced motion skips height animation');
  assert.ok(await commandBody.evaluate(el=>el.getBoundingClientRect().height)>0,'reduced motion still reveals content');
  await commandGroup.click();
  await commandBody.waitFor({state:'hidden'});
  await page.emulateMedia({reducedMotion:'no-preference'});
  checks.push('reduced motion keeps the native toggle without animating');

  await page.evaluate(()=>setNoAnswer(true));await page.waitForTimeout(200);
  if(await header.getAttribute('aria-expanded')!=='false') await header.click();await page.waitForTimeout(200);
  assert.equal(await narration.isVisible(),false);assert.equal(await answer.isVisible(),false);
  checks.push('a completed turn without a final answer folds its process replies');
  await page.evaluate(()=>setNoAnswer(false));
  for(const reason of ['aborted','interrupted','error']){
    await page.evaluate(reason=>finish(reason),reason);await page.waitForTimeout(180);
    assert.equal(await header.isDisabled(),true,reason+' remains uncollapsible');assert.equal(await narration.isVisible(),true,reason+' process remains visible');
  }
  await page.evaluate(()=>restart());await page.waitForTimeout(180);
  assert.match(await header.textContent(),/^已处理 /,'running turn preserves its original wording');
  assert.equal(await header.isDisabled(),true,'running turn remains uncollapsible');assert.equal(await narration.isVisible(),true);
  checks.push('running, stopped, and failed turns retain existing open semantics');
  assert.deepEqual(errors,[]);
  t.diagnostic(JSON.stringify({hostVersion,source:process.env.FOLD_BUNDLE?'bundle':'source',checks}));
});

test('native conversation cards: turn triggers preserve notice attribution and disclosure', { skip }, async t => {
  const {page,errors}=await workStepsFixture(t);
  const main=page.locator('#fixture');
  const card=page.locator('[data-chat-flow-kind="turn-trigger"] [data-turn-trigger]');
  const header=card.locator(':scope > button[aria-expanded]');
  const body=card.locator(':scope > div[id]');
  const time=Date.now()-60000;
  const content=[{type:'text',text:'原生通知的第一段。\n\n'+('正文不会被替换。\n').repeat(30)+'原生通知的最后一段。'}];
  const show=(source,waking=true,options={})=>page.evaluate(
    args=>window.showNotice(args), {source,waking,content,time,...options});
  const heading=header.locator(':scope > span:not([aria-hidden])');
  const metrics=()=>header.evaluate(el=>{
    const {minHeight,columnGap}=getComputedStyle(el);
    const [,title,time,chevron]=el.children;
    return {minHeight,columnGap,titleThenChevronThenTime:
      title.getBoundingClientRect().right<=chevron.getBoundingClientRect().left &&
      chevron.getBoundingClientRect().right<=time.getBoundingClientRect().left};
  });

  const job={kind:'tool-jobs',form:'notice',summary:'Task settled'};
  const goal={kind:'goal',goalId:'fixture-goal',revision:1,round:2};
  for(const [source,name,theme,language] of [
    [job,'后台任务状态更新','dark','zh'],[goal,'继续执行目标','light','zh'],
    [job,'Background task updated','light','en'],[goal,'Continuing goal','dark','en']
  ]){
    assert.equal(await show(source,true,{theme,language}),'turn-trigger');
    await header.waitFor();
    assert.equal(await header.count(),1);
    assert.equal(await heading.textContent(),name);
    assert.equal(await header.locator('time').getAttribute('datetime'),new Date(time).toISOString());
    assert.equal(await header.getAttribute('aria-expanded'),'false');
    const id=await header.getAttribute('aria-controls');
    await header.focus();
    await header.press('Enter');
    assert.equal(await header.getAttribute('aria-expanded'),'true');
    assert.equal(await body.getAttribute('id'),id);
    assert.equal(await body.locator('[data-context-text]').textContent(),content[0].text);
    assert.deepEqual(await body.locator('[data-context-text]').evaluate(el=>{
      const scroll=el.parentElement;
      return [getComputedStyle(scroll).maxHeight, scroll.scrollHeight>scroll.clientHeight];
    }),['240px',true]);
    await header.press('Space');
    await body.waitFor({state:'detached'});
    assert.equal(await header.getAttribute('aria-expanded'),'false');
    assert.equal(await header.evaluate(el=>el===document.activeElement),true);
    await header.click();
    assert.equal(await header.getAttribute('aria-expanded'),'true');
    assert.deepEqual(await metrics(),{minHeight:'36px',columnGap:'6px',titleThenChevronThenTime:true});
    await page.mouse.move(0,0);
    await page.waitForFunction(()=>getComputedStyle(document.querySelector('[data-turn-trigger]')).backgroundColor==='rgba(0, 0, 0, 0)');
  }

  for(const [source,name] of [
    [{kind:'schedule'},'自动化任务'],[{kind:'webhook',provider:'github'},'收到 GitHub 事件'],
    [{kind:'webhook',provider:'generic'},'收到外部事件'],[{kind:'unknown-fixture'},'收到执行请求']
  ]){
    assert.equal(await show(source),'turn-trigger');
    assert.equal(await heading.textContent(),name);
  }

  await page.setViewportSize({width:304,height:620});
  await main.evaluate(el=>{
    el.style.width='100%';
    el.style.setProperty('--dsh-content-font-size','21px');
    el.style.setProperty('--dsh-content-font-delta','7px');
  });
  assert.equal(await show(job,true,{language:'en'}),'turn-trigger');
  assert.equal((await metrics()).minHeight,'43px');
  assert.ok(await main.evaluate(el=>el.scrollWidth<=el.clientWidth));
  await header.focus();
  await header.press('Enter');
  assert.ok(await main.evaluate(el=>el.scrollWidth<=el.clientWidth),'open body does not overflow narrow chat');
  await page.evaluate(()=>window.stopWatch());
  await page.waitForFunction(()=>!document.body.hasAttribute('data-dsc-codex-body'));
  assert.equal((await metrics()).columnGap,'10px','native styling returns when the feature is unloaded');
  assert.equal(await header.getAttribute('aria-expanded'),'true','unloading preserves native disclosure');
  await header.press('Space');
  await body.waitFor({state:'detached'});

  for(const source of [job,goal]){
    assert.equal(await show(source,false),'context');
    await page.locator('[data-chat-flow-kind="context"] [data-disclosure-row]').waitFor();
    assert.equal(await card.count(),0);
  }
  assert.equal(await show({kind:'retry'},false,{content:[]}),'turn-trigger');
  const compact=page.locator('[data-chat-flow-kind="turn-trigger"] [data-generation-continuation]');
  assert.equal(await compact.textContent(),'已请求继续生成');
  assert.equal(await card.count(),0);
  assert.deepEqual(errors,[]);
});

test('native conversation cards: adjacent disclosures and typed tool output stay scoped', { skip }, async t => {
  const {page,errors}=await workStepsFixture(t);
  const tokens=fs.readFileSync(path.join(root,'assets/tokens.css'),'utf8').replace(':root','body[data-dsh-codex-style]');
  await page.addStyleTag({content:tokens});
  // Distinct host colors make inheritance and semantic status colors observable.
  await page.addStyleTag({content:`#fixture {
    --dsw-alias-label-secondary: #627182;
    --dsw-alias-label-tertiary: #617263;
    --dsw-alias-state-error-primary: #cb263c;
    --dsw-alias-state-warn-primary: #916300;
  }`});
  const time=Date.now()-60000;
  const promptText=('System fixture instructions and their original line breaks.\n').repeat(26).trimEnd();
  const contextText='An injected completion is not a turn trigger.\nKeep this original text.';
  const kind=await page.evaluate(({time,text})=>window.showNotice({
    source:{kind:'tool-jobs',form:'notice',summary:'A job settled'},
    content:[{type:'text',text}],time,waking:false,language:'en'
  }),{time,text:contextText});
  assert.equal(kind,'context');
  const file='D:/fixture/test.txt';
  const bashOutput=('fixture terminal output '+ 'long command output '.repeat(18)+'\n').repeat(12);
  const result=(callId,name,args,text,meta={},extra={})=>({
    kind:'result',callId,call:{name,argsRaw:JSON.stringify(args)},
    content:[{type:'text',text}],meta,isError:false,subCalls:[],...extra
  });
  const bash=result('fixture-shell-child','bash',{command:'echo fixture',description:'Print fixture output'},bashOutput,{},{
    parentCallId:'fixture-diff'
  });
  const diff=result('fixture-diff','edit',{file_path:file,old_string:'Before',new_string:'After'},'Edited',
    {path:file,diffs:[{path:file,oldText:'Before',newText:'After'}]},{subCalls:[bash]});
  const read=result('fixture-read','read',{file_path:file},'<path>'+file+'</path>\n<type>file</type>\n<content>\nRead result\n</content>',
    {path:file,offset:1,totalLines:1,lines:[{number:1,text:'Read result'}]});
  const search=result('fixture-search','grep',{pattern:'result'},'Search result',
    {shape:'matches',files:[{path:file,matches:[{lineNumber:1,line:'Read result'}]}],total:1,truncated:false});
  const web=result('fixture-web','web_search',{queries:['fixture']},'Web result',
    {answer:'Web result',sources:[],truncated:false});
  const compaction={seq:105,time,summaryEventSeq:106,summary:'Compacted fixture summary',shadowedItemCount:3,shadowedTokenCount:120};
  const command={name:'/fixture',outcome:{kind:'done',text:'Command first line\nCommand second line'}};
  await page.evaluate(items=>window.addAdjacentCards(items),[
    {key:'system',kind:'system-prompt',data:{text:promptText}},
    ...[diff,read,search,web].map(root=>({key:root.callId,kind:'tool-call',data:{root}})),
    {key:'command',kind:'command',data:command},
    {key:'automatic',kind:'compaction',data:compaction},
    {key:'manual',kind:'manual-compaction',data:{command:{...command,name:'/compact'},compaction}},
    {key:'manual-fallback',kind:'manual-compaction',data:{command:{...command,name:'/compact'},compaction:null}},
    {key:'retry',kind:'model-retry',data:{current:{time,retry:1,maxRetries:3,mode:'normal',
      retryState:'cancelled',delayMs:1000,failure:{message:'Fixture retry reason'}}}},
    {key:'error',kind:'turn-error',data:{message:'Fixture turn failure',code:'FIXTURE_FAILURE'}},
    {key:'max-tokens',kind:'turn-max-tokens',data:{}},
    {key:'reply',kind:'question-reply',data:{time,callId:'question',outcome:'answered',questions:[],answers:[],text:'Fixture reply'}},
    {key:'workflow',kind:'workflow-run',data:{name:'Fixture workflow',status:'running',phases:[]}}
  ]);
  const context=page.locator('[data-chat-flow-kind="context"]');
  try { await context.locator('[data-disclosure-row]').waitFor(); }
  catch(error) { throw new Error('Adjacent cards did not render: '+errors.join(' | '),{cause:error}); }
  await context.locator('[data-disclosure-row]').press('Enter');
  assert.equal(await context.locator('[data-context-text]').textContent(),contextText);
  const system=page.locator('[data-chat-flow-kind="system-prompt"]');
  await system.locator('[data-disclosure-row]').click();
  const prompt=system.locator('[data-system-prompt-body]');
  assert.equal(await prompt.count(),1);
  assert.equal(await prompt.locator('[data-context-text]').textContent(),promptText);
  assert.ok(await prompt.evaluate(el=>el.scrollHeight>el.clientHeight),'long system prompt keeps its scrollport');

  const call=id=>page.locator('[data-chat-flow-kind="tool-call"] [data-chat-call-id="'+id+'"]');
  const cards=[];
  for(const [id,name,marker] of [
    ['fixture-diff','edit','diff'],['fixture-shell-child','bash','terminal'],
    ['fixture-read','read','read'],['fixture-search','grep','search'],['fixture-web','web_search','web']
  ]){
    const row=call(id).locator('[data-tool="'+name+'"]');
    await row.locator('[data-disclosure-row]').click();
    const output=row.locator('[data-'+marker+']');
    await output.waitFor();
    assert.equal(await output.count(),1,marker+' is a real typed output');
    cards.push(output);
  }
  assert.ok(await page.locator('[data-chat-call-id="fixture-diff"] [data-subcalls] [data-chat-call-id="fixture-shell-child"]').count());
  const inspector=page.locator('#fixture-inspector');
  await inspector.locator('[data-disclosure-row]').click();
  const outside=inspector.locator('[data-diff]');
  await outside.waitFor();
  const style=target=>target.evaluate(el=>{
    const {borderRadius,backgroundColor}=getComputedStyle(el);
    return {borderRadius,backgroundColor};
  });
  const inspectorStyle=await style(outside);
  const getScroll=target=>target.evaluate(el=>[el,...el.querySelectorAll('*')].flatMap(node=>{
    const {overflowX,overflowY,maxHeight,whiteSpace}=getComputedStyle(node);
    return [overflowX,overflowY].some(v=>v==='auto'||v==='scroll')?[[overflowX,overflowY,maxHeight,whiteSpace]]:[];
  }));
  const scrollBefore=await Promise.all(cards.map(getScroll));
  assert.ok(scrollBefore[1].length&&scrollBefore[2].length,'terminal and read widgets own scrolling');
  const diffCall=call('fixture-diff').locator('[data-tool="edit"]');
  await diffCall.hover();
  await diffCall.getByRole('button',{name:'row.inspect',exact:true}).click();
  assert.deepEqual(await page.evaluate(()=>calls.at(-1)),{type:'inspect',callId:'fixture-diff'});

  assert.deepEqual(await prompt.evaluate(el=>{
    const {maxHeight,borderRadius}=getComputedStyle(el);
    return {maxHeight,borderRadius};
  }),{maxHeight:'141px',borderRadius:'12px'});
  for(const output of cards) assert.equal((await style(output)).borderRadius,'12px');
  const commandCard=page.locator('[data-chat-flow-kind="command"] [data-slot="conversation.chat.commandview"] [data-variant="others"][data-state]');
  assert.equal(await commandCard.count(),1);
  await commandCard.locator('[data-disclosure-row]').press('Enter');
  assert.match(await commandCard.locator('pre').textContent(),/Command second line/);
  const locallyColored=target=>target.evaluate(el=>{
    const ref=document.createElement('span');
    ref.style.color='var(--cx-text-2)';
    el.append(ref);
    try { return getComputedStyle(el).color===getComputedStyle(ref).color; }
    finally { ref.remove(); }
  });
  for(const selector of [
    '[data-workflow-run][data-run-status="running"]','[data-question-reply][data-reply-outcome="answered"]'
  ]){
    const card=page.locator(selector);
    assert.equal(await card.count(),1,selector);
    assert.equal(await locallyColored(card),true,selector+' applies the local text token');
  }
  const errorStatus=page.locator('[data-chat-flow-kind="turn-error"]').getByRole('status');
  const limitStatus=page.locator('[data-chat-flow-kind="turn-max-tokens"]').getByRole('status');
  const errorCopy=errorStatus.getByText('Fixture turn failure',{exact:true});
  const limitCopy=limitStatus.getByText(/^The reply was cut off;/);
  const color=target=>target.evaluate(el=>getComputedStyle(el).color);
  for(const copy of [errorCopy,limitCopy]){
    assert.equal(await copy.isVisible(),true);
    assert.equal(await locallyColored(copy),true,'the visible status explanation uses the Codex secondary color');
  }
  const semanticColors=async()=>await Promise.all([
    color(errorStatus.getByText('This turn failed',{exact:true})),
    color(limitStatus.getByText('Output token limit reached',{exact:true})),
    color(errorStatus.getByText('FIXTURE_FAILURE',{exact:true}))
  ]);
  assert.deepEqual(await semanticColors(),['rgb(203, 38, 60)','rgb(145, 99, 0)','rgb(97, 114, 99)']);
  await page.evaluate(()=>document.body.removeAttribute('data-dsh-codex-style'));
  for(const copy of [errorCopy,limitCopy]) assert.equal(await color(copy),'rgb(98, 113, 130)','body-only mode keeps the host color');
  assert.deepEqual(await semanticColors(),['rgb(203, 38, 60)','rgb(145, 99, 0)','rgb(97, 114, 99)']);
  await page.evaluate(()=>document.body.setAttribute('data-dsh-codex-style','fixture'));
  const minHeight=target=>target.evaluate(el=>getComputedStyle(el).minHeight);
  assert.equal(await minHeight(system.locator('[data-disclosure-row]')),'36px');
  assert.equal(await minHeight(context.locator('[data-disclosure-row]')),'36px');
  const retry=page.locator('[data-chat-flow-kind="model-retry"] [data-disclosure-row]');
  assert.equal(await minHeight(retry),'36px');
  await retry.press('Enter');
  const retryDetails=retry.locator('../..').locator('[data-disclosure-header] + *');
  assert.match(await retryDetails.textContent(),/Fixture retry reason/,'retry details stay native and expandable');
  const typedToolDisclosure=call('fixture-read').locator('[data-tool="read"] [data-disclosure-row]');
  assert.notEqual(await minHeight(typedToolDisclosure),'36px','typed tool disclosure stays outside retry geometry');
  assert.notEqual(await minHeight(inspector.locator('[data-disclosure-row]')),'36px','right inspector disclosure stays outside retry geometry');
  const compact=page.locator('[data-chat-flow-kind="compaction"], [data-chat-flow-kind="manual-compaction"]').locator('button:has([data-compaction-icon="context"])');
  assert.equal(await compact.count(),2,'unstructured /compact keeps the command fallback');
  const automatic=compact.nth(0),manual=compact.nth(1);
  for(const marker of [automatic,manual]) assert.equal(await minHeight(marker),'36px');
  assert.equal(await automatic.getAttribute('data-compaction-seq'),'105');
  assert.equal(await manual.getAttribute('data-compaction-seq'),'105');
  await automatic.click();
  await page.waitForFunction(()=>window.compactionCalls.length===1);
  assert.deepEqual(await page.evaluate(()=>({summarySeq:window.compactionCalls[0].summarySeq,signal:window.compactionCalls[0].signal instanceof AbortSignal,aborted:window.compactionCalls[0].signal.aborted})),{summarySeq:106,signal:true,aborted:false});
  await page.waitForFunction(()=>document.querySelector('[data-chat-flow-kind="compaction"] button')?.getAttribute('aria-busy')==='true');
  assert.equal(await automatic.isDisabled(),true,'checkpoint button disables while the summary request is pending');
  await page.evaluate(()=>window.compactionPending.shift().resolve(null));
  await page.waitForFunction(()=>document.querySelector('[data-chat-flow-kind="compaction"] button')?.getAttribute('aria-busy')==='false');
  assert.equal(await automatic.isDisabled(),false,'successful checkpoint open restores the button');
  assert.equal(await page.locator('[data-chat-flow-kind="compaction"] [role="alert"]').count(),0,'successful checkpoint open has no failure text');
  await manual.click();
  await page.waitForFunction(()=>window.compactionCalls.length===2);
  assert.deepEqual(await page.evaluate(()=>({summarySeq:window.compactionCalls[1].summarySeq,signal:window.compactionCalls[1].signal instanceof AbortSignal,aborted:window.compactionCalls[1].signal.aborted})),{summarySeq:106,signal:true,aborted:false});
  assert.equal(await manual.isDisabled(),true,'manual checkpoint button disables while the summary request is pending');
  await page.evaluate(()=>window.compactionPending.shift().resolve('Fixture summary could not be opened'));
  await page.waitForFunction(()=>document.querySelector('[data-chat-flow-kind="manual-compaction"] [role="alert"]')?.textContent==='Fixture summary could not be opened');
  assert.equal(await manual.locator('..').getByRole('alert').textContent(),'Fixture summary could not be opened');
  assert.equal(await manual.isDisabled(),false,'failed checkpoint open restores the button');
  await automatic.click();
  await page.waitForFunction(()=>window.compactionCalls.length===3);
  assert.equal(await automatic.isDisabled(),true,'a second checkpoint request is pending before unmount');
  await page.evaluate(()=>window.removeAdjacentCards(['automatic']));
  await page.waitForFunction(()=>window.compactionCalls[2].signal.aborted===true);
  assert.equal(await page.evaluate(()=>window.compactionCalls[2].signal.aborted),true,'unmount aborts the pending checkpoint request');
  const fallback=page.locator('[data-chat-node-key="manual-fallback"] [data-disclosure-row]');
  await fallback.press('Enter');
  assert.match(await fallback.locator('../..').textContent(),/Command second line/);

  await page.evaluate(()=>window.stopWatch());
  await page.waitForFunction(()=>!document.body.hasAttribute('data-dsc-codex-body'));
  if(await retry.count()) {
    assert.notEqual(await minHeight(retry),'36px','unmount releases retry geometry override');
    assert.equal(await retry.getAttribute('aria-expanded'),'true','unmount retains native retry disclosure state');
  }
  assert.deepEqual(await style(outside),inspectorStyle,'right-hand diff does not consume the conversation styling');
  assert.deepEqual(await Promise.all(cards.map(getScroll)),scrollBefore,'typed outputs retain native overflow and wrap');
  assert.equal(await prompt.locator('[data-context-text]').textContent(),promptText,'unmount retains native content and state');
  assert.deepEqual(errors,[]);
});

test('external content-visibility optimization cannot defeat whole-turn fold', { skip }, async t => {
  const { page, errors } = await workStepsFixture(t);
  await page.evaluate(() => { finish('completed'); });
  await page.waitForFunction(() => document.querySelector('.dsc-body-turn__label')?.getAttribute('aria-expanded') === 'false');
  const header = page.locator('.dsc-body-turn__label');
  assert.equal(await header.getAttribute('aria-expanded'), 'false');

  // 模拟 dsh-perf-boost 的长列表内容可见性优化：直接子项 auto/固定占位，
  // 末尾 4 项 visible；两者都是作者规则，会覆盖 UA hidden="until-found" 的隐藏。
  await page.evaluate(() => {
    const style = document.createElement('style');
    style.id = 'fixture-external-content-visibility';
    style.textContent = [
      '[data-slot="conversation.chat.flow"] > * { content-visibility: auto; contain-intrinsic-size: auto 40px; }',
      '[data-slot="conversation.chat.flow"] > :nth-last-child(-n+4) { content-visibility: visible; }'
    ].join('\n');
    document.head.appendChild(style);
  });
  await page.waitForTimeout(100);

  const readGroups = async () => page.evaluate(() =>
    ['g', 'g2'].map(key => {
      const group = document.querySelector(`[data-chat-group-key="${key}"]`);
      const style = getComputedStyle(group);
      return {
        key,
        hidden: group.getAttribute('hidden'),
        visibility: style.contentVisibility,
        height: group.getBoundingClientRect().height
      };
    })
  );

  for (const group of await readGroups()) {
    assert.equal(group.hidden, 'until-found', `${group.key} keeps searchable hidden state`);
    assert.equal(group.visibility, 'hidden', `${group.key} ignores external content-visibility while folded`);
    assert.equal(group.height, 0, `${group.key} occupies no folded height`);
  }

  const finalAnswer = page.locator('[data-chat-node-key="a2"][data-chat-group-part="response"]');
  assert.equal(await finalAnswer.isVisible(), true, 'external optimization cannot hide the final answer');

  await header.click();
  await page.waitForFunction(() => document.querySelector('.dsc-body-turn__label')?.getAttribute('aria-expanded') === 'true');
  await page.waitForTimeout(300);
  assert.equal(await page.locator('[data-chat-group-key="g"]').isVisible(), true, 'whole-turn expansion restores process group g');
  assert.equal(await page.locator('[data-chat-group-key="g2"]').isVisible(), true, 'whole-turn expansion restores process group g2');

  await header.click();
  await page.waitForFunction(() => document.querySelector('[data-chat-group-key="g"]')?.getAttribute('hidden') === 'until-found');
  await page.waitForTimeout(50);
  for (const group of await readGroups()) {
    assert.equal(group.hidden, 'until-found', `${group.key} returns to searchable hidden state`);
    assert.equal(group.visibility, 'hidden', `${group.key} remains hidden under external optimization after refold`);
    assert.equal(group.height, 0, `${group.key} occupies no height after refold`);
  }
  assert.equal(await finalAnswer.isVisible(), true, 'final answer remains visible after refold');
  assert.deepEqual(errors, []);
});
