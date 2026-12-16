import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';

// 独立浏览器回归：只加载插件正文源码，不读取 profile、不请求模型、不启动 DSH。
const require = createRequire(import.meta.url);
const playwrightPaths = [
  process.env.DSC_PLAYWRIGHT_PATH,
  process.env.CODEX_PLAYWRIGHT_MODULE,
  'playwright',
  path.join(os.homedir(), '.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright')
].filter(Boolean);
let chromium;
for (const candidate of playwrightPaths) {
  try { ({ chromium } = require(candidate)); break; } catch { /* 尝试下一个已安装路径 */ }
}
const browserPath = chromium && [
  process.env.DSH_BROWSER_EXECUTABLE,
  chromium.executablePath(),
  process.platform === 'win32' && path.join(process.env['ProgramFiles(x86)'] || 'C:/Program Files (x86)', 'Microsoft/Edge/Application/msedge.exe'),
  process.platform === 'win32' && path.join(process.env.ProgramFiles || 'C:/Program Files', 'Google/Chrome/Application/chrome.exe')
].filter(Boolean).find(candidate => fs.existsSync(candidate));
const skip = !chromium ? 'Playwright unavailable; set DSC_PLAYWRIGHT_PATH'
  : !browserPath ? 'Chromium unavailable; set DSH_BROWSER_EXECUTABLE' : false;

const js = await readFile(new URL('../src/body.js', import.meta.url), 'utf8');
const css = await readFile(new URL('../src/body.css', import.meta.url), 'utf8');
const fixtureCss = `
  html, body { margin: 0; min-height: 100%; background: #181818; color: #eee; font: 14px/20px 'Segoe UI', sans-serif; }
  #scroll { height: 680px; overflow: auto; }
  #flow { box-sizing: border-box; width: 680px; padding: 16px; }
  #messages { display: flex; flex-direction: column; gap: 12px; width: 100%; }
  [data-chat-flow-kind="user"], [data-submission-echo] { display: flex; flex-direction: column; align-items: flex-end; width: 100%; }
  [data-message-bubble] { box-sizing: border-box; width: 100%; padding: 12px; border-radius: 12px; background: #262626; color: #eee; overflow-wrap: anywhere; }
`;
const fixtureHtml = `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><link rel="icon" href="data:,"></head>
<body data-dsc-codex-body data-dsh-codex-style>
  <div data-conversation-session="message-fold-fixture">
    <div id="scroll" data-conversation-scroll>
      <div id="flow" data-chat-flow>
        <div id="messages"></div>
      </div>
    </div>
  </div>
</body></html>`;

async function fixture(t, source = js, showScrollbars = false) {
  const browser = await chromium.launch({ executablePath: browserPath, headless: true, args: ['--no-proxy-server'],
    ...(showScrollbars ? { ignoreDefaultArgs: ['--hide-scrollbars'] } : {}) });
  t.after(() => browser.close());
  const page = await browser.newPage({ viewport: { width: 1000, height: 760 } });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.setContent(fixtureHtml);
  await page.addStyleTag({ content: css + '\n' + fixtureCss });
  await page.addScriptTag({ content: source });
  await page.evaluate(() => {
    window.__messageFoldFixtures = new Map();
    window.__stopMessageFold = mountBodyMessageFold();
    window.__addMessage = ({ id, kind = 'user', height = 80, text = '' }) => {
      const row = document.createElement('div');
      row.setAttribute('data-fixture', id);
      if (kind === 'echo') row.setAttribute('data-submission-echo', '');
      else row.setAttribute('data-chat-flow-kind', kind);

      const bubble = document.createElement('div');
      bubble.setAttribute('data-message-bubble', '');
      const content = document.createElement('div');
      content.className = 'fixture-content';
      if (height !== null) content.style.height = height + 'px';
      content.textContent = text || id;
      bubble.append(content);
      row.append(bubble);

      const fixture = { row, bubble, content };
      window.__messageFoldFixtures.set(id, fixture);
      document.getElementById('messages').append(row);
      return id;
    };
    window.__setHeight = (id, height) => {
      const fixture = window.__messageFoldFixtures.get(id);
      fixture.content.style.height = height + 'px';
    };
    window.__replaceBubble = id => {
      const fixture = window.__messageFoldFixtures.get(id);
      const replacement = fixture.bubble.cloneNode(true);
      replacement.removeAttribute('data-dsc-body-message-fold');
      fixture.bubble.replaceWith(replacement);
      fixture.bubble = replacement;
    };
    window.__removeRow = id => window.__messageFoldFixtures.get(id).row.remove();
    window.__reattachRow = id => document.getElementById('messages').append(window.__messageFoldFixtures.get(id).row);
    window.__setFlowWidth = width => { document.getElementById('flow').style.width = width + 'px'; };
    window.__read = id => {
      const fixture = window.__messageFoldFixtures.get(id);
      const toggle = fixture.row.querySelector('.dsc-body-message-fold-toggle');
      const style = getComputedStyle(fixture.bubble);
      return {
        folded: fixture.bubble.getAttribute('data-dsc-body-message-fold'),
        toggleCount: fixture.row.querySelectorAll('.dsc-body-message-fold-toggle').length,
        toggleText: toggle?.textContent || null,
        height: fixture.bubble.clientHeight,
        full: fixture.bubble.scrollHeight,
        cap: Number.parseFloat(style.getPropertyValue('--dsc-body-message-fold-cap')) || 0,
        mask: style.maskImage,
        shortFolded: window.__messageFoldFixtures.get('short')?.bubble.hasAttribute('data-dsc-body-message-fold') ?? false
      };
    };
    window.__stop = () => window.__stopMessageFold();
  });
  return { page, errors };
}

async function settle(page, delay = 80) {
  await page.waitForTimeout(delay);
}

test('long user messages fold, expand and collapse without touching short messages', { skip }, async t => {
  const { page, errors } = await fixture(t);
  await page.evaluate(() => {
    window.__addMessage({ id: 'short', height: 80, text: '短消息' });
    window.__addMessage({ id: 'long', height: 900, text: '长消息' });
  });
  await page.waitForFunction(() => window.__read('long').folded === 'collapsed');
  await settle(page);

  const folded = await page.evaluate(() => window.__read('long'));
  assert.equal(folded.toggleCount, 1, 'long message carries exactly one control');
  assert.equal(folded.toggleText, '展开全文');
  assert.equal(folded.cap, 320);
  assert.ok(Math.abs(folded.height - folded.cap) <= 1, `capped height ${folded.height} should be ${folded.cap}`);
  assert.ok(folded.full >= folded.cap + 40, `full height ${folded.full} should exceed the threshold`);
  assert.match(folded.mask, /linear-gradient/);
  assert.equal(folded.shortFolded, false, 'short message stays unmarked');
  assert.equal(await page.evaluate(() => window.__messageFoldFixtures.get('short').row.querySelectorAll('.dsc-body-message-fold-toggle').length), 0);

  await page.evaluate(() => {
    window.__rowClicks = 0;
    window.__messageFoldFixtures.get('long').row.addEventListener('click', () => { window.__rowClicks += 1; });
  });
  await page.getByRole('button', { name: '展开全文' }).click();
  await page.waitForFunction(() => window.__read('long').folded === null);
  await settle(page);
  const expanded = await page.evaluate(() => window.__read('long'));
  assert.equal(expanded.toggleCount, 1);
  assert.equal(expanded.toggleText, '收起');
  assert.equal(expanded.height, expanded.full);
  assert.doesNotMatch(expanded.mask, /linear-gradient/);
  assert.equal(await page.evaluate(() => window.__rowClicks), 0, 'toggle press must not reach the host row');

  await page.getByRole('button', { name: '收起' }).click();
  await page.waitForFunction(() => window.__read('long').folded === 'collapsed');
  await settle(page);
  const collapsedAgain = await page.evaluate(() => window.__read('long'));
  assert.equal(collapsedAgain.toggleText, '展开全文');
  assert.ok(Math.abs(collapsedAgain.height - collapsedAgain.cap) <= 1);
  assert.deepEqual(errors, []);
});

test('late content, echo, replacement and reattachment keep one current control', { skip }, async t => {
  const { page, errors } = await fixture(t);
  await page.evaluate(() => window.__addMessage({ id: 'echo', kind: 'echo', height: 20, text: '发送回显' }));
  await settle(page);
  assert.equal(await page.evaluate(() => window.__read('echo').toggleCount), 0, 'short echo has no control');

  await page.evaluate(() => window.__setHeight('echo', 900));
  await page.waitForFunction(() => window.__read('echo').folded === 'collapsed');
  await settle(page);
  let state = await page.evaluate(() => window.__read('echo'));
  assert.equal(state.toggleCount, 1);
  assert.equal(state.toggleText, '展开全文');

  await page.evaluate(() => window.__replaceBubble('echo'));
  await page.waitForFunction(() => window.__read('echo').folded === 'collapsed');
  await settle(page);
  state = await page.evaluate(() => window.__read('echo'));
  assert.equal(state.toggleCount, 1, 'bubble replacement must not duplicate the control');

  await page.evaluate(() => window.__removeRow('echo'));
  await settle(page);
  assert.equal(await page.evaluate(() => document.querySelectorAll('.dsc-body-message-fold-toggle').length), 0);
  await page.evaluate(() => window.__reattachRow('echo'));
  await page.waitForFunction(() => window.__read('echo').folded === 'collapsed');
  await settle(page);
  state = await page.evaluate(() => window.__read('echo'));
  assert.equal(state.toggleCount, 1);
  assert.equal(state.toggleText, '展开全文');

  await page.evaluate(() => {
    const answer = document.createElement('div');
    answer.setAttribute('data-chat-flow-kind', 'assistant-step');
    answer.setAttribute('id', 'answer');
    answer.textContent = '回答';
    document.getElementById('flow').append(answer);
  });
  for (let index = 0; index < 3; index += 1) {
    await page.evaluate(index => {
      document.getElementById('answer').textContent += ` 流式 ${index}`;
    }, index);
    await settle(page, 30);
  }
  state = await page.evaluate(() => window.__read('echo'));
  assert.equal(state.toggleCount, 1, 'assistant growth must leave the user control alone');
  assert.equal(state.folded, 'collapsed');
  assert.deepEqual(errors, []);
});

test('container width changes re-measure a user message', { skip }, async t => {
  const { page, errors } = await fixture(t);
  await page.evaluate(() => {
    window.__setFlowWidth(640);
    window.__addMessage({
      id: 'width',
      height: null,
      text: '宽度变化会重新测量这条用户消息，'.repeat(24)
    });
  });
  await settle(page);
  let state = await page.evaluate(() => window.__read('width'));
  assert.equal(state.folded, null, 'wide layout starts below the threshold');
  assert.equal(state.toggleCount, 0);

  await page.evaluate(() => window.__setFlowWidth(220));
  await page.waitForFunction(() => window.__read('width').folded === 'collapsed');
  await settle(page);
  state = await page.evaluate(() => window.__read('width'));
  assert.ok(state.full >= state.cap + 40);
  assert.equal(state.toggleCount, 1);

  await page.evaluate(() => window.__setFlowWidth(640));
  await page.waitForFunction(() => window.__read('width').folded === null);
  await settle(page);
  state = await page.evaluate(() => window.__read('width'));
  assert.equal(state.toggleCount, 0, 'wide layout removes the obsolete control');
  assert.deepEqual(errors, []);
});

test('teardown removes marks and controls and future messages stay untouched', { skip }, async t => {
  const { page, errors } = await fixture(t);
  await page.evaluate(() => window.__addMessage({ id: 'before', height: 900, text: '销毁前' }));
  await page.waitForFunction(() => window.__read('before').folded === 'collapsed');
  await page.evaluate(() => window.__stop());
  await settle(page);
  let state = await page.evaluate(() => window.__read('before'));
  assert.equal(state.folded, null);
  assert.equal(state.toggleCount, 0);
  assert.equal(await page.evaluate(() => document.querySelectorAll('.dsc-body-message-fold-toggle').length), 0);

  await page.evaluate(() => window.__addMessage({ id: 'after', height: 900, text: '销毁后' }));
  await settle(page);
  state = await page.evaluate(() => window.__read('after'));
  assert.equal(state.folded, null);
  assert.equal(state.toggleCount, 0);
  assert.deepEqual(errors, []);
});

async function firstSweep(page, coupled) {
  return page.evaluate(coupled=>{
    __stop();
    document.getElementById('messages').replaceChildren();
    __messageFoldFixtures.clear();
    __addMessage({id:'first',height:900});
    __addMessage({id:'last',height:80});
    const a=__messageFoldFixtures.get('first').bubble;
    const b=__messageFoldFixtures.get('last').bubble;
    const seen=[];
    Object.defineProperty(b,'scrollHeight',{configurable:true,get(){
      const written=a.hasAttribute('data-dsc-body-message-fold');
      seen.push(written);
      return coupled && !written ? 361 : 359;
    }});
    try {
      window.__stopMessageFold=mountBodyMessageFold();
      return {seen,first:a.getAttribute('data-dsc-body-message-fold'),
        last:b.getAttribute('data-dsc-body-message-fold'),
        buttons:document.querySelectorAll('.dsc-body-message-fold-toggle').length};
    } finally { delete b.scrollHeight; }
  },coupled);
}

test('local fold preserves dependent rows on the first sweep',{skip},async t=>{
  const {page,errors}=await fixture(t);
  const result=await firstSweep(page,true);
  assert.deepEqual(result,{seen:[true],first:'collapsed',last:null,buttons:1});
  assert.deepEqual(errors,[]);
});

function experimentalSweep() {
  const anchor='for (const row of liveRows) settleRow(row);';
  assert.equal(js.split(anchor).length,2);
  return js.replace(anchor,()=>`const plan = [];
    for (const row of liveRows) {
      if (!row.isConnected) continue;
      const bubble = bubbleOf(row);
      if (!bubble) continue;
      watchRow(row);
      plan.push({row,bubble,tall:decide(bubble)});
    }
    for (const {row,bubble,tall} of plan) {
      if (disposed || !row.isConnected || !bubble.isConnected ||
          rowBubbles.get(row) !== bubble || bubble.closest(DSC_BODY_MESSAGE_ROW) !== row) continue;
      apply(bubble,tall);
    }`);
}

test('local fold captures why unconditional batching is unsafe',{skip},async t=>{
  const a=await fixture(t), b=await fixture(t,experimentalSweep());
  const plain=await firstSweep(a.page,false), fast=await firstSweep(b.page,false);
  assert.deepEqual(plain.seen,[true]); assert.deepEqual(fast.seen,[false]);
  const visible=({first,last,buttons})=>({first,last,buttons});
  assert.deepEqual(visible(fast),visible(plain));
  const expected=await firstSweep(a.page,true), actual=await firstSweep(b.page,true);
  if (process.env.DSC_CHECK==='D1-negative') assert.deepEqual(visible(actual),visible(expected));
  assert.equal(expected.last,null); assert.equal(actual.last,'collapsed');
  assert.equal(expected.buttons,1); assert.equal(actual.buttons,2);
  assert.deepEqual([...a.errors,...b.errors],[]);
});

test('local fold keeps threshold, ownership and scroll through replacement',{skip},async t=>{
  const {page,errors}=await fixture(t);
  await page.evaluate(()=>{
    for(const h of [335,336,337]) __addMessage({id:String(h),height:h});
    __addMessage({id:'wrap',height:null,text:'折叠临界行宽。'.repeat(100)});
  });
  await page.waitForFunction(()=>__read('336').toggleCount===1);
  await settle(page);
  const initial=await page.evaluate(()=>['335','336','337'].map(id=>{
    const r=__read(id);return [r.full,r.toggleCount];
  }));
  assert.deepEqual(initial,[[359,0],[360,1],[361,1]]);
  const stable=await page.evaluate(()=>{
    const scroll=document.querySelector('#scroll');scroll.scrollTop=60;
    const top=scroll.scrollTop;
    __replaceBubble('337');__removeRow('336');__reattachRow('336');
    return top;
  });
  await settle(page);
  assert.equal(await page.locator('#scroll').evaluate(e=>e.scrollTop),stable);
  for(const width of [420,680]) {
    await page.evaluate(w=>__setFlowWidth(w),width);await settle(page);
    const facts=await page.evaluate(()=>['335','336','337','wrap'].map(id=>{
      const r=__read(id);return [r.full>=r.cap+40,r.toggleCount];
    }));
    for(const [tall,n] of facts) assert.equal(n,Number(tall));
  }
  await page.evaluate(()=>__stop());await settle(page);
  assert.equal(await page.locator('.dsc-body-message-fold-toggle').count(),0);
  assert.deepEqual(errors,[]);
});

test('local fold tracks first and settled decisions when the scrollbar disappears',{skip},async t=>{
  for(const show of [false,true]) {
    const {page,errors}=await fixture(t,js,show);
    const record=await page.evaluate(async()=>{
      __stop();
      const view=document.querySelector('#scroll');
      view.style.width='480px';view.style.height='780px';
      document.querySelector('#flow').style.width='100%';
      __addMessage({id:'long',height:900});
      __addMessage({id:'last',height:null});
      const {content,bubble,row}=__messageFoldFixtures.get('last');
      // Find the first wrapping line above the real cap, with a scrollbar.
      let lo=1,hi=1500;
      while(lo<hi) {
        const mid=Math.floor((lo+hi)/2);
        content.textContent='测'.repeat(mid);
        if(bubble.scrollHeight>=360)hi=mid;else lo=mid+1;
      }
      content.textContent='测'.repeat(lo);
      const read=()=>({width:view.clientWidth,top:view.scrollTop,lines:content.offsetHeight/20,
        full:bubble.scrollHeight,buttons:row.querySelectorAll('button').length,
        y:row.querySelector('button')?.getBoundingClientRect().top??null});
      const before=read();
      window.__stopMessageFold=mountBodyMessageFold();
      const first=read();
      const settle=async()=>{for(let i=0;i<5;i++)await new Promise(requestAnimationFrame);};
      await settle();const stable=read();
      document.querySelector('.dsc-body-message-fold-toggle').click();
      view.style.width='435px';await settle();const resized=read();
      const expanded=__read('long').toggleText;
      __stop();window.__stopMessageFold=mountBodyMessageFold();await settle();
      return {before,first,stable,resized,expanded,remounted:__read('long').toggleText};
    });
    t.diagnostic(JSON.stringify({show,...record}));
    assert.ok(record.before.full>=360);
    assert.deepEqual(record.first,record.stable);
    for(const r of [record.stable,record.resized])assert.equal(r.buttons,Number(r.full>=360));
    assert.equal(record.expanded,'收起');assert.equal(record.remounted,'展开全文');
    assert.deepEqual(errors,[]);
  }
});
