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

test('local click feedback pairs each real trigger with its browser presentation', async t => {
  const { sample } = await import('./bench-local-rendering.mjs');
  const l = await lab();
  t.after(() => l.close());
  const p = await l.open(l.base);
  try {
    for (const name of ['search', 'inbox']) {
      const { feedback, presented } = await sample(p, name, false);
      assert.equal(feedback.length, 3);
      assert.equal(presented.length, 3);
      assert.ok(presented.every(ms => Number.isFinite(ms) && ms > 0), `${name}: ${JSON.stringify(presented)}`);
    }
  } finally { await p.close(); }
});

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

test('paired gate catches slower presentation even when the first visible DOM sample is unchanged', async () => {
  const { compareFeedback } = await import('./bench-local-rendering.mjs');
  const rows = Array.from({ length: 5 }, (_, trial) => ['base', 'candidate', 'a0', 'a1'].map(arm => ({
    trial, arm, visible: 7, presented: Array(3).fill(arm === 'candidate' ? 96 : 24)
  }))).flat();
  assert.equal(compareFeedback(rows).signal, 'slower');
  rows[0].presented.pop();
  assert.equal(compareFeedback(rows).signal, 'missing');
});

import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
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

// Only the non-timed pages run with recordings or observer diagnostics enabled.
test('local rendering motion preserves geometry, focus, folding and spinner phase', async t => {
  const { recordMotion } = await import('./fixtures/local-rendering.mjs');
  const l = await lab();
  t.after(() => l.close());
  const dir = mkdtempSync(join(process.env.DSC_REPORTS, 'motion-'));
  t.diagnostic(dir);
  for (const mode of ['no-preference', 'reduce']) {
    const results = [];
    for (const [arm, code] of [['base', l.base], ['candidate', l.candidate]]) {
      const p = await l.open(code, { video: join(dir, `${arm}-${mode}`) });
      try {
        const states = await recordMotion(p.page, mode);
        writeFileSync(join(dir, `${arm}-${mode}.json`), JSON.stringify(states), { flag: 'wx' });
        assert.equal(states.length, 7);
        assert.equal(states[0].end.shell.open, 'false');
        assert.equal(states[1].end.shell.open, 'true');
        assert.notEqual(states[2].end.fold.label, states[3].end.fold.label);
        assert.ok(states[4].end.title.animation.includes('dsc-title-scroll') || mode === 'reduce');
        assert.ok(states[5].end.mask && states[5].end.search);
        assert.ok(states[6].end.inbox && !states[6].end.search);
        results.push(states.map(({ name, end, progress }) => {
          // During the infinite marquee compare the fixed viewport and the
          // sampled translations, not an arbitrary frame's wall-clock offset.
          if (name==='hover' && progress.length) {
            assert.equal(progress.length,5);
            end.title.box[0]=end.viewport.box[0];
          }
          return {name,end,progress};
        }));
      } finally { await p.close(); }
    }
    assert.deepEqual(results[1], results[0]);
  }
});

test('local rendering subscriptions and observed titles survive repeated reuse', async t => {
  const { repeatedUse } = await import('./fixtures/local-rendering.mjs');
  const l = await lab();
  t.after(() => l.close());
  const dir = mkdtempSync(join(process.env.DSC_REPORTS, 'lifetime-'));
  t.diagnostic(dir);
  for (const [arm, code] of [['base', l.base], ['candidate', l.candidate]]) {
    const p = await l.open(code, { lifetime: true });
    try {
      const records = await repeatedUse(p);
      writeFileSync(join(dir, arm + '.json'), JSON.stringify(records), { flag: 'wx' });
      t.diagnostic(JSON.stringify({ arm, records }));
      assert.equal(records.length, 4);
      assert.ok(records[0].listeners > 0 && records[0].observed > 0 && records[0].tips > 0);
      for (const key of ['listeners', 'tips', 'observed']) {
        assert.equal(new Set(records.map(r => r[key])).size, 1, key);
      }
      const growing=records.slice(1).every((r,i)=>r.detached>records[i].detached);
      if (arm==='base') t.diagnostic(`original detached growth: ${growing}`);
      else {
        assert.equal(growing,false,'detached nodes keep increasing');
        assert.ok(records.at(-1).detached<=records[0].detached,'retained nodes after warmup');
      }
    } finally { await p.close(); }
  }
});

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
  if (process.env.DSC_CHECK?.split(',').includes('A')) {
    assert.equal(samples[1].names.tree,24);
    assert.ok(samples[1].names.row<samples[0].names.row);
  }
});

test('local orders and status updates keep visible time and both session copies current',async t=>{
  const l=await lab(); t.after(()=>l.close());
  for(const code of [l.base,l.candidate]) {
    const p=await l.open(code,{count:true});
    const {page}=p;
    try {
      const time=Date.UTC(2026,11,15,4);
      await page.evaluate(()=>{
        lr.rowsFor=id=>[...document.querySelectorAll('.dsc-thread')].filter(row=>
          row.querySelector('.dsc-thread-title')?.textContent.startsWith('本地合成会话 '+id+' '));
        lr.age=()=>lr.rowsFor(1)[0].querySelector('.dsc-thread-time').textContent;
      });
      for(const [seconds,before,after] of [[59,'刚刚','1分钟前'],[3599,'59分钟前','1小时前']]) {
        await page.clock.setFixedTime(new Date(time));
        assert.equal(await page.evaluate(async timestamp=>{
          lr.edit(lr.ids[1],{updatedAt:timestamp}); await lr.frames(4);
          lr.edit(lr.ids.at(-1),{title:'改名前 '+timestamp}); await lr.frames(4);
          return lr.age();
        },time-seconds*1000),before);
        await page.clock.setFixedTime(new Date(time+2000));
        assert.equal(await page.evaluate(async s=>{
          lr.edit(lr.ids.at(-1),{title:'改名后 '+s}); await lr.frames(4); return lr.age();
        },seconds),after);
        const row=page.locator('.dsc-recent-list .dsc-thread').filter({hasText:'本地合成会话 1 '}).first();
        await row.locator('.dsc-thread-main').hover();
        await page.locator('.dsc-row-pop__meta').filter({hasText:after}).first().waitFor({timeout:3000});
        await page.mouse.move(950,45);
        await page.locator('.dsc-row-pop--thread').waitFor({state:'detached',timeout:3000});
      }
      await page.clock.setFixedTime(new Date(time));
      assert.equal(await page.evaluate(async timestamp=>{
        lr.edit(lr.ids[1],{updatedAt:timestamp}); await lr.frames(6);
        lr.counts={};return lr.age();
      },time-59000),'刚刚');
      await page.clock.setFixedTime(new Date(time+2000));
      const status=await page.evaluate(async()=>{
        const source=lr.ctx.uiSession.sessionStatus;
        const run=async (i,on)=>{source.observeRunning(lr.ids[i],on);await lr.frames(5);};
        const running=i=>lr.rowsFor(i).map(row=>!!row.querySelector('.dsc-running-spinner'));
        await run(0,true);
        const current={age:lr.age(),tree:lr.counts.tree||0,active:running(0)};
        await run(0,false);await run(12,true);
        const background=running(12);await run(12,false);
        return {...current,background,completed:lr.rowsFor(12).map(row=>
          !!row.querySelector('.dsc-thread-completion[aria-label="对话已完成，未读"]'))};
      });
      assert.deepEqual(status,{age:'1分钟前',tree:0,active:[true,true],background:[true,true],completed:[true,true]});
    } finally {await p.close();}
  }
});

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
      if(arm==='candidate' && process.env.DSC_CHECK?.split(',').includes('B2')) assert.equal(result.same,0);
    } finally { await p.close(); }
  }
});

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
