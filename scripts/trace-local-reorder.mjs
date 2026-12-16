import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { createHash } from 'node:crypto';
import { lab } from './fixtures/local-rendering.mjs';

const names=['same','move','limit','group'];
// Attach ownership in the diagnostic copy only. React populates sibling refs
// during commit, so resolve the buttons later, once the tree is stable.
export function withOwners(code) {
  const anchor="{ ref, className: 'dsc-ui dsc-row-tooltip'";
  assert.equal(code.split(anchor).length,2);
  return code.replace(anchor,`{ ref: node => {
    ref.current = node;
    if (node) (window.lr.tipAnchors ??= new WeakMap()).set(node, anchor);
  }, className: 'dsc-ui dsc-row-tooltip'`);
}

export function expected(name,changed) {
  assert.ok(names.includes(name));
  const recent=Array.from({length:20},(_,i)=>i);
  if(changed && name==='move') recent.splice(0,2,1,0);
  if(changed && name==='limit'){recent.pop();recent.unshift(179);}
  const moved=changed && name==='group';
  return {recent,w0:moved?[0,24,36,48,60]:[0,12,24,36,48],
    w1:moved?[1,12,13,25,37]:[1,13,25,37,49]};
}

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
      const order={},nodes={},owners={};
      for(const [list,root] of [['recent',document.querySelector('.dsc-recent-list')],
        ['w0',lr.section(0)],['w1',lr.section(1)]]) {
        order[list]=[...root.querySelectorAll('.dsc-thread')].map(row=>{
          const title=row.querySelector('.dsc-thread-title').textContent;
          const match=/^本地合成会话 (\d+) /.exec(title);
          if(!match)throw Error('unknown row '+title);
          const id=Number(match[1]);nodes[list+':'+id]=identity(row);
          owners[identity(row)]={list,session:lr.ids[id]};
          return id;
        });
      }
      for(const tip of document.querySelectorAll('.dsc-row-tooltip')) {
        const button=lr.tipAnchors.get(tip)?.current;
        const row=button?.closest('.dsc-thread');
        const owner=row && owners[identity(row)];
        const action=button?.getAttribute('aria-label');
        if(!owner || !action || action!==tip.textContent) throw Error('unattributed tooltip: '+tip.textContent);
        owners[identity(tip)]={...owner,action};
      }
      return {order,identity:nodes,owners,title:document.querySelectorAll('.dsc-recent-list .dsc-thread-title')[1].textContent};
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
  for(const [i,state] of result.states.entries()) {
    assert.deepEqual(state.order,expected(name,i===1));
    assert.equal(Object.keys(state.owners).length,Object.keys(state.identity).length*3);
    if(i===0) continue;
    const previous=result.states[i-1];
    for(const [key,id] of Object.entries(previous.identity)) {
      if(Object.hasOwn(state.identity,key)) assert.equal(state.identity[key],id,key);
    }
  }
  for(const event of result.mutations) {
    const i=event.step==='change'?0:1;
    const before=result.states[i].owners[event.id], after=result.states[i+1].owners[event.id];
    if(before && after) assert.deepEqual(before,after,'reused node changed owners');
    event.owner=event.kind==='removedNodes'?before??after:after??before;
    assert.ok(event.owner,'unattributed '+JSON.stringify(event));
    assert.equal(!!event.owner.action,event.tooltip);
  }
  return {...result,trace};
}

export function describe(events,mutations) {
  function byKind(tooltip) {
    const pending=new Map(), totals={moved:0,removed:0,added:0};
    for (const m of mutations) {
      if (m.tooltip!==tooltip) continue;
      const key=m.step+':'+m.id;
      const count=pending.get(key)??0;
      if(m.kind==='removedNodes') {
        pending.set(key,count+1); totals.removed++;
      } else if(count>0) {
        pending.set(key,count-1); totals.removed--; totals.moved++;
      } else totals.added++;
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

export async function begin(cdp,{invalidations=true}={}) {
  const events=[];
  const collect=({value})=>{
    for(const event of value) if(event.name==='UpdateLayoutTree' ||
      event.name==='Layout' || event.name.endsWith('InvalidationTracking')) events.push(event);
  };
  cdp.on('Tracing.dataCollected',collect);
  try {
    await cdp.send('Tracing.start',{transferMode:'ReportEvents',categories:[
      'devtools.timeline','disabled-by-default-devtools.timeline',
      ...(invalidations?['disabled-by-default-devtools.timeline.invalidationTracking']:[]),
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
      const p=await l.open(withOwners(code));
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
