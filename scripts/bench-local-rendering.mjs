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

function compareRows(rows, read) {
  const pairs=(x,y)=>Array.from({length:5},(_,trial)=>[x,y].map(arm=>{
    const hits=rows.filter(r=>r.trial===trial && r.arm===arm);
    assert.equal(hits.length,1);
    return read(hits[0]);
  }));
  const aa=pairs('a0','a1'),ab=pairs('base','candidate');
  if ([...aa,...ab].flat().some(x=>!Number.isFinite(x))) return {signal:'missing'};
  return compare(aa,ab);
}

export function compareFeedback(rows) {
  return compareRows(rows, ({presented}) => presented?.length === 3 &&
    presented.every(d=>Number.isFinite(d) && d>0) ? summarize(presented).median : null);
}

const metrics = async cdp => Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics
  .map(x=>[x.name,x.value]));
const counts = {catalog:24,status:24,completion:24,retention:24,rename:24,panel:8,sidebar:4,
  geometry:24,width:8,reorder:24,menu:24,idle:1,typing:40,scroll:36,search:6,inbox:6};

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
          const t = lrTiming.stamp(e);
          lr.clicks.push({t,target:e.target});
          const read = () => {
            const node = document.querySelector(sel);
            if (node?.checkVisibility({opacityProperty:true,visibilityProperty:true}) &&
                node.getBoundingClientRect().height>0) lr.feedback.push(lrTiming.now()-t);
            else if (lrTiming.now()-t<2500) requestAnimationFrame(read);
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

export async function sample(p,name,count) {
  const {page,cdp}=p;
  await page.evaluate(async count=>{
    await lr.frames(4);
    lr.counts={}; lr.feedback=[]; lr.clicks=[]; lr.dt=[]; lr.inputs=0;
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
    // Match each event to the actual trigger and click, not a previous interaction.
    const collect=entries=>{
      for (const e of entries) if (e.name==='click') {
        const hit=lr.clicks.find(c=>c.duration===undefined && Math.abs(c.t-e.startTime)<1 && c.target===e.target);
        if (hit) hit.duration=e.duration;
      }
    };
    const observer=new PerformanceObserver(list=>collect(list.getEntries()));
    observer.observe({type:'event',durationThreshold:16});
    let prev, frame;
    const tick=t=>{if(prev!==undefined) lr.dt.push(t-prev); prev=t; frame=requestAnimationFrame(tick);};
    if (!count) frame=requestAnimationFrame(tick);
    lr.stop=()=>{detach?.();mutations?.disconnect();collect(observer.takeRecords());observer.disconnect();cancelAnimationFrame(frame);document.removeEventListener('input',input);};
    await lr.frames(2);
  },count);
  const before = count?null:await metrics(cdp);
  await drive(page,name,counts[name]);
  await page.evaluate(()=>lr.frames(4));
  const after = count?null:await metrics(cdp);
  const state = await page.evaluate(()=>{
    lr.stop();
    return {counts:lr.counts,dt:lr.dt,feedback:lr.feedback,presented:lr.clicks.map(c=>c.duration??null),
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
    presented:state.presented,...(interactive?{visible:summarize(state.feedback).median}:{})};
}

export async function benchmark(label, names, select = l => l.candidate) {
  assert.match(label || '',/^[a-zA-Z0-9_-]+$/);
  if (!names.length) names=Object.keys(counts);
  assert.ok(names.every(name=>Object.hasOwn(counts,name)) && new Set(names).size===names.length);
  const dir=process.env.DSC_REPORTS;
  assert.ok(dir);
  mkdirSync(dir,{recursive:true});
  const l=await lab();
  try {
    const hash=s=>createHash('sha256').update(s).digest('hex');
    const a=l.base, b=select(l);
    if (/^baseline(?:-|$)/.test(label)) assert.equal(hash(a),hash(b),'baseline differs after LF normalization');
    else assert.notEqual(hash(a),hash(b),'candidate was not rebuilt');
    const rows=[], work=[], report=[];
    for (const long of [true,false]) {
      for (let trial=0;trial<5;trial++) {
        const arms=['a0','a1','base','candidate'];
        for (const arm of trial%2?arms.reverse():arms) {
          const p=await l.open(arm==='candidate'?b:a,{long});
          try {
            for (const name of names) rows.push({long,trial,arm,...await sample(p,name,false)});
          } finally { await p.close(); }
          console.log(label,{long,trial,arm,rows:rows.length});
        }
      }
      for (const arm of ['base','candidate']) {
        const p=await l.open(arm==='base'?a:b,{long,count:true});
        try {
          for (const name of names) work.push({long,arm,...await sample(p,name,true)});
        } finally { await p.close(); }
      }
      for (const name of names) {
        const group=rows.filter(r=>r.long===long && r.name===name);
        const fields=['task','js','styles','layout','p95','over25'];
        if (['inbox','search'].includes(name)) fields.push('visible','presentation');
        for (const key of fields) {
          const result=key==='presentation'?compareFeedback(group):compareRows(group,r=>r[key]);
          report.push({long,name,key,...result});
        }
      }
    }
    const file=join(dir,label+'.json');
    writeFileSync(file,JSON.stringify({label,revision:process.env.DSC_BASE,host:l.hostVersion,
      browser:l.version,node:process.version,sha256:[hash(a),hash(b)],rows,work,report},null,2),{flag:'wx'});
    console.log(file,rows.length,work.length,report.filter(x=>['slower','missing'].includes(x.signal)));
    return {rows,work,report};
  } finally { await l.close(); }
}
if (process.argv[1] && import.meta.url===pathToFileURL(resolve(process.argv[1])).href)
  await benchmark(process.argv[2],process.argv.slice(3));
