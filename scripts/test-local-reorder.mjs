import test from 'node:test';
import assert from 'node:assert/strict';
import { lab } from './fixtures/local-rendering.mjs';
import { expected, capture, withOwners } from './trace-local-reorder.mjs';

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
      const p=await l.open(withOwners(code));
      try {
        const result=await capture(p,name);
        const tips=result.mutations.filter(m=>m.tooltip);
        assert.ok(tips.every(m=>m.owner.session && m.owner.list && m.owner.action && m.body));
        if(name==='limit' || name==='group') assert.equal(tips.length,name==='limit'?8:16);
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
  assert.deepEqual(describe([],[mutation(5,'addedNodes'),mutation(5,'removedNodes')]).rows,
    {moved:0,removed:1,added:1});
  assert.equal(result.bodyMarks,2);
  assert.equal(result.updates.length,1);
  assert.deepEqual(result.updates[0],{nodes:2135,ms:2.8,stack:['measure','add']});
});
