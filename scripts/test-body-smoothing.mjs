import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';

// Browser checks use an existing Playwright installation; no runtime dependency is added.
// Set DSC_PLAYWRIGHT_PATH when Playwright is supplied outside node_modules.
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require(process.env.DSC_PLAYWRIGHT_PATH || 'playwright')); } catch {}
const skip = chromium ? false : 'Set DSC_PLAYWRIGHT_PATH to an existing Playwright installation';
const js = await readFile(process.env.DSC_BODY_JS_PATH || new URL('../src/body.js', import.meta.url), 'utf8');
const css = await readFile(new URL('../src/body.css', import.meta.url), 'utf8');

async function fixture(t) {
  const browser = await chromium.launch({ channel: process.env.DSC_BROWSER_CHANNEL || 'msedge', headless: true, args: ['--no-proxy-server'] });
  t.after(() => browser.close());
  const page = await browser.newPage({ viewport: { width: 900, height: 650 } });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.setContent('<body data-dsc-codex-body style="margin:0;background:#181818;color:#ddd;font:16px/24px sans-serif"><div data-conversation-session="fixture"><div data-conversation-scroll style="height:550px;overflow:auto;background:#181818"><div id="messages"></div><div data-conversation-region="composer" style="position:sticky;bottom:0;height:40px"></div></div></div></body>');
  await page.addStyleTag({ content: css + '[data-stream-body]{display:flex;flex-direction:column;gap:16px;width:450px}p{margin:0}' });
  await page.addScriptTag({ content: js });
  await page.evaluate(() => {
    const original = window.requestAnimationFrame.bind(window);
    window.frames = 0;
    window.requestAnimationFrame = callback => original(time => { window.frames++; callback(time); });
    window.stop = mountBodySmoothing();
    window.add = html => {
      const root = document.createElement('div'); root.setAttribute('data-streaming', '');
      const body = document.createElement('div'); body.dataset.streamBody = '';
      const wrapper = document.createElement('div'); wrapper.innerHTML = html;
      body.appendChild(wrapper); root.appendChild(body); messages.appendChild(root);
      window.current = { root, body, wrapper };
    };
  });
  return { page, errors };
}

test('sustained reveal measures at up to 144 Hz across display refresh rates', { skip }, async t => {
  const { page, errors } = await fixture(t);
  for (const refreshRate of [60, 144, 240]) {
    const measured = await page.evaluate(async refreshRate => {
      stop();
      messages.replaceChildren();
      const request = window.requestAnimationFrame;
      const cancel = window.cancelAnimationFrame;
      const getRects = Range.prototype.getClientRects;
      const pending = new Map();
      let nextId = 0;
      window.requestAnimationFrame = callback => { pending.set(++nextId, callback); return nextId; };
      window.cancelAnimationFrame = id => pending.delete(id);
      try {
        stop = mountBodySmoothing();
        add('<p>' + '流式正文'.repeat(1500) + '</p>');
        await Promise.resolve();
        let measurements = 0;
        Range.prototype.getClientRects = function () { measurements++; return getRects.call(this); };
        const start = performance.now();
        let measuredFrames = 0;
        for (let i = 0; i < refreshRate; i++) {
          const callbacks = [...pending.values()];
          pending.clear();
          const before = measurements;
          const jitter = i % 2 === 0 ? 0 : -0.2;
          for (const callback of callbacks) callback(start + i * 1000 / refreshRate + jitter);
          if (measurements > before) measuredFrames++;
        }
        return measuredFrames;
      } finally {
        stop();
        Range.prototype.getClientRects = getRects;
        window.requestAnimationFrame = request;
        window.cancelAnimationFrame = cancel;
      }
    }, refreshRate);
    const expected = Math.min(refreshRate, 144);
    assert.ok(Math.abs(measured - expected) <= 1, `${refreshRate} Hz display: measured ${measured} frames, expected about ${expected}`);
  }
  assert.deepEqual(errors, []);
});

test('an idle stream stops requesting frames while it waits for more text', { skip }, async t => {
  const { page, errors } = await fixture(t);
  await page.evaluate(() => add('<p>等</p>'));
  await page.waitForTimeout(900);
  await page.evaluate(() => { window.frames = 0; });
  await page.waitForTimeout(250);
  const frames = await page.evaluate(() => window.frames);
  assert.ok(frames <= 1, `idle stream requested ${frames} frames in 250ms`);
  assert.deepEqual(errors, []);
});

test('new text in a paragraph with inline formatting is revealed gradually', { skip }, async t => {
  const { page, errors } = await fixture(t);
  await page.evaluate(() => add('<p><strong>重点</strong>初始文字</p>'));
  await page.waitForTimeout(800);
  await page.evaluate(() => { current.wrapper.querySelector('p').lastChild.data += '随后突发新增一大段内容看看是否连续地浮现。'.repeat(35); });
  await page.waitForTimeout(35);
  const bounds = await page.evaluate(() => ({ shown: current.body.offsetHeight, full: current.body.scrollHeight }));
  assert.ok(bounds.shown < bounds.full, `rich paragraph jumped directly to ${bounds.shown}/${bounds.full}px`);
  assert.deepEqual(errors, []);
});

test('steady reveal does not rescan the document every animation frame', { skip }, async t => {
  const { page, errors } = await fixture(t);
  await page.evaluate(() => add('<p>' + '持续揭示的文字'.repeat(300) + '</p>'));
  await page.waitForTimeout(60);
  await page.evaluate(() => {
    const original = document.querySelectorAll.bind(document);
    window.scans = 0;
    document.querySelectorAll = (...args) => { window.scans++; return original(...args); };
  });
  await page.waitForTimeout(200);
  const scans = await page.evaluate(() => window.scans);
  assert.ok(scans <= 2, `steady reveal performed ${scans} full-document scans in 200ms`);
  assert.deepEqual(errors, []);
});

test('updates inside an active message do not rescan unrelated conversations', { skip }, async t => {
  const { page, errors } = await fixture(t);
  await page.evaluate(() => add('<p>' + '开始输出'.repeat(150) + '</p>'));
  await page.waitForTimeout(60);
  const scans = await page.evaluate(async () => {
    const original = document.querySelectorAll.bind(document);
    let count = 0;
    document.querySelectorAll = (...args) => { count++; return original(...args); };
    const p = current.wrapper.querySelector('p');
    for (let i = 0; i < 8; i++) {
      p.textContent += '新增文本';
      await new Promise(resolve => setTimeout(resolve, 20));
    }
    document.querySelectorAll = original;
    return count;
  });
  assert.ok(scans <= 2, `message updates caused ${scans} full-document scans`);
  assert.deepEqual(errors, []);
});

test('replacing tail text does not re-examine unchanged earlier Markdown blocks', { skip }, async t => {
  const { page, errors } = await fixture(t);
  await page.evaluate(() => {
    stop();
    add(Array.from({ length: 30 }, (_, i) => `<p class="stable">已显示的第 ${i + 1} 段 <strong>正文</strong></p>`).join('') + '<p>正在输出：<span id="tail">起始内容</span></p>');
    stop = mountBodySmoothing();
  });
  await page.waitForTimeout(80);
  const result = await page.evaluate(async () => {
    const stable = new Set(current.wrapper.querySelectorAll('.stable'));
    const original = Element.prototype.querySelector;
    let stableQueries = 0;
    Element.prototype.querySelector = function (...args) {
      if (stable.has(this)) stableQueries++;
      return original.apply(this, args);
    };
    try {
      const tail = current.wrapper.querySelector('#tail');
      for (let i = 0; i < 6; i++) {
        tail.textContent += '继续流式输出的一段新内容。'.repeat(16);
        await new Promise(resolve => setTimeout(resolve, 20));
      }
      return { stableQueries, shown: current.body.offsetHeight, full: current.body.scrollHeight };
    } finally {
      Element.prototype.querySelector = original;
    }
  });
  assert.ok(result.shown < result.full, `updated text must still be gradually revealed: ${result.shown}/${result.full}px`);
  assert.equal(result.stableQueries, 0, `unchanged earlier blocks were re-examined ${result.stableQueries} times`);
  assert.deepEqual(errors, []);
});

test('the reveal edge covers the full height of boxed inline Markdown', { skip }, async t => {
  const { page, errors } = await fixture(t);
  await page.addStyleTag({ content: `
    h3 { font: bold 24px/40px sans-serif; margin: 0; }
    p { line-height: 30px; }
    a, code { padding: 3px 6px; border: 1px solid #666; border-radius: 5px; background: #333; }
    a svg { vertical-align: -.2em; }
    code { display: inline-flex; font-size: .875em; }
  ` });
  for (const [html, selector] of [
    ['<h3>标题 <a href="#"><svg aria-hidden="true" width="18" height="18"></svg>带框链接</a></h3>', 'a'],
    ['<p>正文 <code>boxed code</code></p>', 'code']
  ]) {
    const bounds = await page.evaluate(async ({ html, selector }) => {
      stop();
      add(html);
      DSC_BODY_SMOOTH.tailKeep = 0;
      DSC_BODY_SMOOTH.holdMs = 30000;
      DSC_BODY_SMOOTH.minCps = 0;
      DSC_BODY_SMOOTH.drainMs = Number.POSITIVE_INFINITY;
      current.root.removeAttribute('data-streaming');
      stop = mountBodySmoothing();
      current.root.setAttribute('data-streaming', 'true');
      await new Promise(requestAnimationFrame);
      const box = current.wrapper.querySelector(selector).getBoundingClientRect();
      const edge = current.body.querySelector('.dsc-body-edge-viewport').getBoundingClientRect();
      return { boxTop: box.top, boxBottom: box.bottom, edgeTop: edge.top, edgeBottom: edge.bottom,
        clipBottom: current.body.getBoundingClientRect().bottom };
    }, { html, selector });
    assert.ok(bounds.edgeTop <= bounds.boxTop, `${selector} top leaks above the edge: ${JSON.stringify(bounds)}`);
    assert.ok(bounds.edgeBottom >= bounds.boxBottom, `${selector} bottom falls outside the edge: ${JSON.stringify(bounds)}`);
    assert.ok(bounds.clipBottom >= bounds.boxBottom, `${selector} is vertically clipped: ${JSON.stringify(bounds)}`);
  }
  assert.deepEqual(errors, []);
});

test('moving the reveal edge does not force layout on every frame', { skip }, async t => {
  const { page, errors } = await fixture(t);
  await page.evaluate(() => add('<p>' + '连续呈现的正文内容'.repeat(60) + '</p>'));
  await page.waitForTimeout(60);
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Performance.enable');
  await page.evaluate(() => { window.frames = 0; });
  const metrics = async () => Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map(row => [row.name, row.value]));
  const before = await metrics();
  await page.waitForTimeout(300);
  const frames = await page.evaluate(() => window.frames);
  const after = await metrics();
  const layouts = after.LayoutCount - before.LayoutCount;
  assert.ok(layouts <= Math.max(10, Math.ceil(frames * 2 / 3)), `${layouts} layouts for ${frames} reveal frames`);
  assert.deepEqual(errors, []);
});

test('the waiting reveal edge follows scrolling and is clipped to the conversation viewport', { skip }, async t => {
  const { page, errors } = await fixture(t);
  await page.evaluate(() => {
    DSC_BODY_SMOOTH.holdMs = 3000;
    const spacer = document.createElement('div'); spacer.style.height = '180px'; messages.appendChild(spacer);
    add('<p>abcdef</p>');
    const below = document.createElement('div'); below.style.height = '800px'; messages.appendChild(below);
  });
  await page.waitForFunction(() => document.querySelector('.dsc-body-edge-viewport'));
  await page.waitForTimeout(250);
  const before = await page.evaluate(() => document.querySelector('.dsc-body-edge-viewport').getBoundingClientRect().top);
  await page.evaluate(() => { document.querySelector('[data-conversation-scroll]').scrollTop = 80; });
  await page.waitForFunction(top => document.querySelector('.dsc-body-edge-viewport')?.getBoundingClientRect().top <= top - 60, before, { timeout: 1500 });
  const after = await page.evaluate(() => document.querySelector('.dsc-body-edge-viewport').getBoundingClientRect().top);
  assert.ok(after <= before - 60, `edge did not follow scroll: ${before} → ${after}`);
  assert.deepEqual(errors, []);
});

test('the waiting reveal edge follows expansion of earlier work in the same session', { skip }, async t => {
  const { page, errors } = await fixture(t);
  await page.evaluate(() => {
    DSC_BODY_SMOOTH.holdMs = 3000;
    const previous = document.createElement('div'); previous.id = 'previous-work';
    previous.hidden = true; previous.style.height = '100px'; messages.appendChild(previous);
    add('<p>abcdef</p>');
  });
  await page.waitForFunction(() => document.querySelector('.dsc-body-edge-viewport'));
  await page.waitForTimeout(250);
  const before = await page.evaluate(() => document.querySelector('.dsc-body-edge-viewport').getBoundingClientRect().top);
  await page.evaluate(() => { document.querySelector('#previous-work').hidden = false; });
  await page.waitForTimeout(120);
  const after = await page.evaluate(() => document.querySelector('.dsc-body-edge-viewport').getBoundingClientRect().top);
  assert.ok(after >= before + 90, `edge did not follow earlier work: ${before} → ${after}`);
  assert.deepEqual(errors, []);
});

test('hiding a session releases a waiting edge and restores its clipping', { skip }, async t => {
  const { page, errors } = await fixture(t);
  await page.evaluate(() => add('<p>abcdef</p>'));
  await page.waitForFunction(() => document.querySelector('.dsc-body-edge-viewport'), null, { timeout: 1500 });
  await page.evaluate(() => { document.querySelector('[data-conversation-session]').style.display = 'none'; });
  await page.waitForFunction(() => !current.body.style.maxHeight && !document.querySelector('.dsc-body-edge-viewport'), null, { timeout: 1500 });
  const state = await page.evaluate(() => ({ clip: current.body.style.maxHeight, edges: document.querySelectorAll('.dsc-body-edge-viewport').length }));
  assert.deepEqual(state, { clip: '', edges: 0 });
  await page.evaluate(() => { document.querySelector('[data-conversation-session]').style.display = ''; });
  // Reappearance of the edge is the observable completion of the restored history baseline.
  await page.waitForFunction(() => document.querySelector('.dsc-body-edge-viewport'), null, { timeout: 1500 });
  await page.evaluate(() => { current.wrapper.querySelector('p').firstChild.data += '重新显示后继续输出新的文字'.repeat(45); });
  await page.waitForFunction(() => current.body.offsetHeight < current.body.scrollHeight, null, { timeout: 1500 });
  const resumed = await page.evaluate(() => ({ shown: current.body.offsetHeight, full: current.body.scrollHeight }));
  assert.ok(resumed.shown < resumed.full, 'new text after returning to a session was not revealed gradually');
  assert.deepEqual(errors, []);
});

test('ending a stream drains queued blocks and removes the temporary clipping', { skip }, async t => {
  const { page, errors } = await fixture(t);
  await page.evaluate(() => add('<p>' + '第一段文字'.repeat(60) + '</p><pre>const x = 1;</pre><p>' + '第二段文字'.repeat(60) + '</p>'));
  await page.waitForTimeout(40);
  const initial = await page.evaluate(() => ({ shown: current.body.offsetHeight, full: current.body.scrollHeight }));
  assert.ok(initial.shown < initial.full, 'queued text must start clipped');
  await page.evaluate(() => current.root.removeAttribute('data-streaming'));
  await page.waitForFunction(() => !current.body.style.maxHeight && !document.querySelector('.dsc-body-edge-viewport'), null, { timeout: 4000 });
  const result = await page.evaluate(() => ({ text: current.wrapper.textContent, fades: current.wrapper.querySelectorAll('.dsc-body-smooth-fade').length }));
  assert.ok(result.text.includes('const x = 1;') && result.text.includes('第二段文字'));
  assert.equal(result.fades, 0);
  assert.deepEqual(errors, []);
});

test('a final block added in the same update as stream completion still drains in order', { skip }, async t => {
  const { page, errors } = await fixture(t);
  await page.evaluate(() => add('<p>' + '初'.repeat(30) + '</p>'));
  await page.waitForTimeout(60);
  await page.evaluate(() => {
    const final = document.createElement('p'); final.textContent = '后'.repeat(800);
    current.wrapper.appendChild(final);
    current.root.removeAttribute('data-streaming');
  });
  await page.waitForTimeout(200);
  const progress = await page.evaluate(() => ({ shown: current.body.offsetHeight, full: current.body.scrollHeight }));
  assert.ok(progress.shown < progress.full, 'the final block became visible before its queued reveal');
  await page.waitForFunction(() => !current.body.style.maxHeight && !document.querySelector('.dsc-body-edge-viewport'), null, { timeout: 4000 });
  assert.deepEqual(errors, []);
});

test('a long final burst keeps revealing in order and finishes promptly', { skip }, async t => {
  const { page, errors } = await fixture(t);
  await page.evaluate(() => add('<p>初始正文</p>'));
  await page.waitForFunction(() => document.querySelector('.dsc-body-edge-viewport'));
  await page.evaluate(() => {
    current.wrapper.insertAdjacentHTML('beforeend', '<p>' + '甲'.repeat(4200) + '</p><pre>检查点</pre><p>' + '乙'.repeat(4200) + '</p>');
    current.root.removeAttribute('data-streaming');
  });
  await page.waitForTimeout(120);
  const early = await page.evaluate(() => ({
    shown: current.body.offsetHeight,
    full: current.body.scrollHeight,
    edge: getComputedStyle(document.querySelector('.dsc-body-edge-viewport')).display,
    codeVisible: current.wrapper.querySelector('pre').classList.contains('dsc-body-smooth-fade')
  }));
  assert.ok(early.shown < early.full, 'the long final burst bypassed its queued reveal');
  assert.equal(early.edge, 'block');
  assert.equal(early.codeVisible, false, 'code faded in before the preceding paragraph was revealed');
  await page.waitForFunction(() => !current.body.style.maxHeight && !document.querySelector('.dsc-body-edge-viewport'), null, { timeout: 2000 });
  assert.deepEqual(errors, []);
});

test('a long queue of live Markdown paragraphs advances toward the incoming text', { skip }, async t => {
  const { page, errors } = await fixture(t);
  await page.evaluate(() => add('<p>初始正文</p>'));
  await page.waitForFunction(() => document.querySelector('.dsc-body-edge-viewport'));
  await page.evaluate(async () => {
    for (let i = 0; i < 20; i++) {
      current.wrapper.insertAdjacentHTML('beforeend', '<p>' + ('继续流式到达的正文' + i).repeat(22) + '</p>');
      await new Promise(resolve => setTimeout(resolve, 20));
    }
  });
  await page.waitForTimeout(500);
  const progress = await page.evaluate(() => ({
    shown: current.body.offsetHeight,
    full: current.body.scrollHeight
  }));
  assert.ok(progress.shown >= progress.full / 3 && progress.shown < progress.full,
    `live paragraphs revealed ${progress.shown}/${progress.full}px after the burst`);
  assert.deepEqual(errors, []);
});

test('bursts of active text replacements share the frame geometry budget', { skip }, async t => {
  const { page, errors } = await fixture(t);
  await page.evaluate(() => add('<p>' + '正在输出的正文'.repeat(150) + '</p>'));
  await page.waitForFunction(() => current.body.style.maxHeight && document.querySelector('.dsc-body-edge-viewport'));
  const duringBurst = await page.evaluate(async () => {
    const original = Range.prototype.getClientRects;
    let measurements = 0;
    Range.prototype.getClientRects = function () {
      measurements++;
      return original.call(this);
    };
    try {
      const p = current.wrapper.querySelector('p');
      for (let i = 0; i < 20; i++) {
        p.textContent += '突发流式正文';
        // Wait for MutationObserver delivery while staying in the same browser task.
        await Promise.resolve();
      }
      return { measurements, clipped: current.body.classList.contains('dsc-body-smooth-clip') };
    } finally {
      Range.prototype.getClientRects = original;
    }
  });
  assert.equal(duringBurst.clipped, true, 'the previous reveal edge stopped clipping during the burst');
  assert.ok(duringBurst.measurements <= 1, `${duringBurst.measurements} synchronous Range measurements in one browser task`);
  assert.deepEqual(errors, []);
});

test('the reveal edge follows the conversation background after a theme change', { skip }, async t => {
  const { page, errors } = await fixture(t);
  await page.evaluate(() => { DSC_BODY_SMOOTH.holdMs = 3000; add('<p>abcdef</p>'); });
  await page.waitForFunction(() => document.querySelector('.dsc-body-edge'));
  await page.evaluate(() => {
    document.querySelector('[data-conversation-scroll]').style.backgroundColor = 'rgb(240, 240, 240)';
    document.body.setAttribute('data-ds-dark-theme', 'changed');
  });
  await page.waitForTimeout(80);
  const colors = await page.evaluate(() => ({ edge: getComputedStyle(document.querySelector('.dsc-body-edge')).backgroundColor, scroll: getComputedStyle(document.querySelector('[data-conversation-scroll]')).backgroundColor }));
  assert.equal(colors.edge, colors.scroll);
  assert.deepEqual(errors, []);
});

test('reduced motion and disposal restore the host container', { skip }, async t => {
  const { page, errors } = await fixture(t);
  await page.evaluate(() => add('<p>' + '需要裁剪'.repeat(150) + '</p>'));
  await page.waitForTimeout(40);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.waitForFunction(() => !current.body.style.maxHeight && !document.querySelector('.dsc-body-edge-viewport'), null, { timeout: 1500 });
  let state = await page.evaluate(() => ({ clip: current.body.style.maxHeight, edges: document.querySelectorAll('.dsc-body-edge-viewport').length }));
  assert.deepEqual(state, { clip: '', edges: 0 });
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.waitForTimeout(40);
  await page.evaluate(() => { stop(); current.body.style.setProperty('max-height', '800px', 'important'); stop = mountBodySmoothing(); stop(); });
  state = await page.evaluate(() => ({ value: current.body.style.getPropertyValue('max-height'), priority: current.body.style.getPropertyPriority('max-height'), edges: document.querySelectorAll('.dsc-body-edge-viewport').length }));
  assert.deepEqual(state, { value: '800px', priority: 'important', edges: 0 });
  assert.deepEqual(errors, []);
});

test('the reveal edge moves with text when host auto-scrolls during ResizeObserver delivery', { skip }, async t => {
  const { page, errors } = await fixture(t);
  await page.evaluate(() => {
    DSC_BODY_SMOOTH.holdMs = 30000;
    DSC_BODY_SMOOTH.tailKeep = 0;
    DSC_BODY_SMOOTH.drainMs = 1200;
    document.querySelector('[data-conversation-scroll]').style.height = '180px';
    add('<p>底部滚动与流式遮罩对齐。</p>');
  });
  await page.waitForTimeout(700);
  await page.evaluate(() => {
    const scroller = document.querySelector('[data-conversation-scroll]');
    window.scrollSamples = [];
    window.hostScrollObserver = new ResizeObserver(entries => {
      if (!entries.some(entry => entry.target === current.body)) return;
      const edge = document.querySelector('.dsc-body-edge-viewport');
      if (!edge) return;
      const beforeBody = current.body.getBoundingClientRect().top;
      const beforeEdge = edge.getBoundingClientRect().top;
      const beforeScroll = scroller.scrollTop;
      scroller.scrollTop = scroller.scrollHeight;
      const bodyShift = current.body.getBoundingClientRect().top - beforeBody;
      const edgeShift = edge.getBoundingClientRect().top - beforeEdge;
      if (scroller.scrollTop !== beforeScroll) window.scrollSamples.push({ bodyShift, edgeShift });
    });
    hostScrollObserver.observe(current.body);
    current.wrapper.querySelector('p').firstChild.data += (' 新增流式正文，用于触发尾部滚动与遮罩同步。'.repeat(40));
  });
  await page.waitForFunction(() => window.scrollSamples.length >= 3, null, { timeout: 4000 });
  const samples = await page.evaluate(() => window.scrollSamples);
  for (const { bodyShift, edgeShift } of samples) {
    assert.ok(Math.abs(bodyShift - edgeShift) < 0.5,
      `auto-scroll displaced text ${bodyShift}px but edge ${edgeShift}px in the same frame`);
  }
  assert.deepEqual(errors, []);
});

test('reveal mode source follows form readiness, value, and disposal', { skip }, async t => {
  const { page, errors } = await fixture(t);
  const result = await page.evaluate(() => {
    let snapshot = { status: 'loading', value: undefined, writable: false };
    const listeners = new Set();
    let formListeners = 0;
    const form = {
      getSnapshot: () => snapshot,
      subscribe(listener) {
        formListeners += 1;
        listeners.add(listener);
        return () => { formListeners -= 1; listeners.delete(listener); };
      }
    };
    let effectCleanup = null;
    let fiberDisposed = false;
    const ctx = {
      inject(names, bind) {
        if (names.length !== 1 || names[0] !== 'configForms') return;
        bind({
          configForms: { get: () => form },
          effect(fn) { effectCleanup = fn(); return effectCleanup; }
        });
        return () => {
          fiberDisposed = true;
          const cleanup = effectCleanup;
          effectCleanup = null;
          if (typeof cleanup === 'function') cleanup();
        };
      }
    };
    const source = createStreamingRevealModeSource(ctx);
    const seen = [source.getSnapshot()];
    const off = source.subscribe(() => seen.push(source.getSnapshot()));
    const set = next => { snapshot = next; for (const listener of [...listeners]) listener(); };
    set({ status: 'ready', value: { streamingHighlightReveal: true }, writable: true });
    set({ status: 'ready', value: { streamingHighlightReveal: false }, writable: true });
    set({ status: 'ready', value: {}, writable: true });
    set({ status: 'unavailable', value: undefined, writable: false });
    set({ status: 'ready', value: { streamingHighlightReveal: true }, writable: true });
    off();
    source.dispose();
    return { seen, formListeners, fiberDisposed };
  });
  assert.deepEqual(result.seen, ['smooth', 'highlight', 'smooth', 'highlight']);
  assert.equal(result.formListeners, 0, 'dispose must remove the configForms subscription');
  assert.equal(result.fiberDisposed, true, 'dispose must release the injected configForms scope');
  assert.deepEqual(errors, []);
});

test('pure highlight reveal keeps text laid out and creates highlight ranges without clipping', { skip }, async t => {
  const { page, errors } = await fixture(t);
  await page.evaluate(() => {
    stop();
    const listeners = new Set();
    let mode = 'highlight';
    window.revealSource = {
      getSnapshot: () => mode,
      subscribe(listener) { listeners.add(listener); return () => listeners.delete(listener); }
    };
    window.setRevealMode = next => { mode = next; for (const listener of [...listeners]) listener(); };
    window.revealController = mountStreamingRevealController(undefined, window.revealSource);
    CSS.highlights.set('foreign-plugin-test', new Highlight());
  });
  await page.evaluate(() => add('<p>流式开始</p>'));
  await page.waitForTimeout(320);
  await page.evaluate(() => {
    window.rangeReads = 0;
    const original = Range.prototype.getClientRects;
    window.restoreRangeReads = () => { Range.prototype.getClientRects = original; };
    Range.prototype.getClientRects = function () { window.rangeReads += 1; return original.call(this); };
    current.wrapper.querySelector('p').firstChild.data += ' 这是新追加的文字';
  });
  await page.waitForFunction(() => [...CSS.highlights.keys()]
    .some(name => name.startsWith('dsc-reveal-step-') && CSS.highlights.get(name)?.size > 0));
  const state = await page.evaluate(() => {
    window.restoreRangeReads();
    return {
      text: current.wrapper.textContent,
      maxHeight: current.body.style.maxHeight,
      clip: current.body.classList.contains('dsc-body-smooth-clip'),
      edges: document.querySelectorAll('.dsc-body-edge-viewport').length,
      rangeReads: window.rangeReads,
      mode: document.body.getAttribute('data-dsc-stream-reveal'),
      highlightStyle: Boolean(document.querySelector('style[data-dsc-reveal-highlight]')),
      runMarked: document.querySelectorAll('[data-dsc-reveal-run]').length,
      foreign: CSS.highlights.has('foreign-plugin-test')
    };
  });
  assert.ok(state.text.includes('这是新追加的文字'));
  assert.equal(state.maxHeight, '');
  assert.equal(state.clip, false);
  assert.equal(state.edges, 0);
  assert.equal(state.rangeReads, 0);
  assert.equal(state.mode, 'highlight');
  assert.equal(state.highlightStyle, true);
  assert.ok(state.runMarked > 0);
  assert.equal(state.foreign, true);
  await page.waitForFunction(() => document.querySelectorAll('[data-dsc-reveal-run]').length === 0);
  assert.deepEqual(errors, []);
});

test('reveal mode switching keeps engines exclusive, restores content, and preserves foreign highlights', { skip }, async t => {
  const { page, errors } = await fixture(t);
  await page.evaluate(() => {
    stop();
    const listeners = new Set();
    let mode = 'highlight';
    window.revealSource = {
      getSnapshot: () => mode,
      subscribe(listener) { listeners.add(listener); return () => listeners.delete(listener); }
    };
    window.setRevealMode = next => { mode = next; for (const listener of [...listeners]) listener(); };
    window.revealController = mountStreamingRevealController(undefined, window.revealSource);
    CSS.highlights.set('foreign-plugin-test', new Highlight());
  });
  await page.evaluate(() => add('<p>已存在内容</p>'));
  await page.waitForTimeout(320);
  await page.evaluate(() => { current.wrapper.querySelector('p').firstChild.data += ' 高亮追加文字'; });
  await page.waitForFunction(() => [...CSS.highlights.keys()]
    .some(name => name.startsWith('dsc-reveal-step-') && CSS.highlights.get(name)?.size > 0));

  await page.evaluate(() => setRevealMode('smooth'));
  await page.waitForFunction(() => document.body.getAttribute('data-dsc-stream-reveal') === 'smooth');
  const smooth = await page.evaluate(() => ({
    ownHighlights: [...CSS.highlights.keys()].filter(name => name.startsWith('dsc-reveal-step-')),
    foreign: CSS.highlights.has('foreign-plugin-test'),
    highlightStyle: Boolean(document.querySelector('style[data-dsc-reveal-highlight]')),
    runs: document.querySelectorAll('[data-dsc-reveal-run]').length,
    text: current.wrapper.textContent
  }));
  assert.deepEqual(smooth.ownHighlights, []);
  assert.equal(smooth.foreign, true);
  assert.equal(smooth.highlightStyle, false);
  assert.equal(smooth.runs, 0);
  assert.ok(smooth.text.includes('高亮追加文字'));
  await page.waitForFunction(() => !current.body.classList.contains('dsc-body-smooth-clip')
    && !current.body.style.maxHeight
    && [...document.querySelectorAll('.dsc-body-edge-viewport')]
      .every(edge => getComputedStyle(edge).display === 'none'));
  const settledSmooth = await page.evaluate(() => ({
    clip: current.body.classList.contains('dsc-body-smooth-clip'),
    maxHeight: current.body.style.maxHeight,
    visibleEdges: [...document.querySelectorAll('.dsc-body-edge-viewport')]
      .filter(edge => getComputedStyle(edge).display !== 'none').length
  }));
  assert.deepEqual(settledSmooth, { clip: false, maxHeight: '', visibleEdges: 0 });

  await page.evaluate(() => { current.wrapper.querySelector('p').firstChild.data += ' 裁剪追加更多文字'; });
  await page.waitForFunction(() => current.body.classList.contains('dsc-body-smooth-clip'));
  assert.deepEqual(
    await page.evaluate(() => [...CSS.highlights.keys()].filter(name => name.startsWith('dsc-reveal-step-'))),
    []
  );

  await page.evaluate(() => setRevealMode('highlight'));
  await page.waitForFunction(() => document.body.getAttribute('data-dsc-stream-reveal') === 'highlight');
  await page.waitForTimeout(120);
  const restoredHighlight = await page.evaluate(() => ({
    clip: current.body.classList.contains('dsc-body-smooth-clip'),
    maxHeight: current.body.style.maxHeight,
    edges: document.querySelectorAll('.dsc-body-edge-viewport').length,
    highlightStyle: Boolean(document.querySelector('style[data-dsc-reveal-highlight]'))
  }));
  assert.deepEqual(restoredHighlight, { clip: false, maxHeight: '', edges: 0, highlightStyle: true });

  await page.evaluate(() => {
    for (let index = 0; index < 20; index += 1) {
      setRevealMode('smooth');
      setRevealMode('highlight');
    }
  });
  await page.waitForTimeout(80);
  await page.evaluate(() => setRevealMode('smooth'));
  await page.waitForFunction(() => document.body.getAttribute('data-dsc-stream-reveal') === 'smooth');
  await page.waitForFunction(() => !current.body.classList.contains('dsc-body-smooth-clip')
    && !current.body.style.maxHeight
    && [...document.querySelectorAll('.dsc-body-edge-viewport')]
      .every(edge => getComputedStyle(edge).display === 'none'));
  const clean = await page.evaluate(() => ({
    ownHighlights: [...CSS.highlights.keys()].filter(name => name.startsWith('dsc-reveal-step-')),
    foreign: CSS.highlights.has('foreign-plugin-test'),
    highlightStyle: Boolean(document.querySelector('style[data-dsc-reveal-highlight]')),
    runs: document.querySelectorAll('[data-dsc-reveal-run]').length,
    clip: current.body.classList.contains('dsc-body-smooth-clip'),
    visibleEdges: [...document.querySelectorAll('.dsc-body-edge-viewport')]
      .filter(edge => getComputedStyle(edge).display !== 'none').length
  }));
  assert.deepEqual(clean, {
    ownHighlights: [], foreign: true, highlightStyle: false, runs: 0, clip: false, visibleEdges: 0
  });

  await page.evaluate(() => window.revealController.dispose());
  const disposed = await page.evaluate(() => ({
    mode: document.body.getAttribute('data-dsc-stream-reveal'),
    foreign: CSS.highlights.has('foreign-plugin-test')
  }));
  assert.deepEqual(disposed, { mode: null, foreign: true });
  assert.deepEqual(errors, []);
});

test('pure highlight reveal stops under reduced motion and resumes with a new baseline', { skip }, async t => {
  const { page, errors } = await fixture(t);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.evaluate(() => {
    stop();
    const listeners = new Set();
    let mode = 'highlight';
    window.revealSource = {
      getSnapshot: () => mode,
      subscribe(listener) { listeners.add(listener); return () => listeners.delete(listener); }
    };
    window.setRevealMode = next => { mode = next; for (const listener of [...listeners]) listener(); };
    window.revealController = mountStreamingRevealController(undefined, window.revealSource);
  });
  await page.evaluate(() => add('<p>减少动效</p>'));
  await page.evaluate(() => { current.wrapper.querySelector('p').firstChild.data += ' 不应淡入'; });
  await page.waitForTimeout(120);
  const reduced = await page.evaluate(() => ({
    ownHighlights: [...CSS.highlights.keys()].filter(name => name.startsWith('dsc-reveal-step-')),
    clip: current.body.classList.contains('dsc-body-smooth-clip'),
    edges: document.querySelectorAll('.dsc-body-edge-viewport').length
  }));
  assert.deepEqual(reduced, { ownHighlights: [], clip: false, edges: 0 });

  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.waitForTimeout(80);
  await page.evaluate(() => { current.wrapper.querySelector('p').firstChild.data += ' 恢复后新字符'; });
  await page.waitForFunction(() => [...CSS.highlights.keys()]
    .some(name => name.startsWith('dsc-reveal-step-') && CSS.highlights.get(name)?.size > 0));
  assert.deepEqual(errors, []);
});

test('pure highlight reveal baselines a newly entered session and releases run colors after fade', { skip }, async t => {
  const { page, errors } = await fixture(t);
  await page.evaluate(() => {
    stop();
    const listeners = new Set();
    let mode = 'highlight';
    window.revealSource = {
      getSnapshot: () => mode,
      subscribe(listener) { listeners.add(listener); return () => listeners.delete(listener); }
    };
    window.setRevealMode = next => { mode = next; for (const listener of [...listeners]) listener(); };
    window.revealController = mountStreamingRevealController(undefined, window.revealSource);
  });
  await page.evaluate(() => add('<p>第一会话</p>'));
  await page.waitForTimeout(320);
  await page.evaluate(() => {
    document.querySelector('[data-conversation-session]').setAttribute('data-conversation-session', 'second-session');
    current.wrapper.querySelector('p').firstChild.data += ' 换会话后的历史文本';
  });
  await page.waitForTimeout(80);
  const switched = await page.evaluate(() => ({
    activeRanges: [...CSS.highlights.entries()]
      .filter(([name, highlight]) => name.startsWith('dsc-reveal-step-') && highlight.size > 0).length,
    runs: document.querySelectorAll('[data-dsc-reveal-run]').length,
    text: current.wrapper.textContent
  }));
  assert.equal(switched.activeRanges, 0, 'entering another session must not replay historical text');
  assert.equal(switched.runs, 0);
  assert.ok(switched.text.includes('换会话后的历史文本'));

  await page.evaluate(() => { current.wrapper.querySelector('p').firstChild.data += ' 新会话追加'; });
  await page.waitForFunction(() => [...CSS.highlights.keys()]
    .some(name => name.startsWith('dsc-reveal-step-') && CSS.highlights.get(name)?.size > 0));
  await page.waitForFunction(() => document.querySelectorAll('[data-dsc-reveal-run]').length === 0);
  assert.deepEqual(errors, []);
});

test('shared frame scheduler runs reads before writes, cancels, and isolates errors', { skip }, async t => {
  const { page, errors } = await fixture(t);
  const order = await page.evaluate(async () => {
    const scheduler = createBodyFrameScheduler();
    const order = [];
    const cancel = scheduler.request({
      read() { order.push('a:read'); },
      write() { order.push('a:write'); }
    });
    scheduler.request({
      read() { order.push('b:read'); throw new Error('fixture read failure'); },
      write() { order.push('b:write'); }
    });
    const nextFrame = () => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    await nextFrame();
    cancel();
    scheduler.request({
      read() { order.push('c:read'); },
      write() { order.push('c:write'); }
    });
    await nextFrame();
    scheduler.dispose();
    return order;
  });
  assert.deepEqual(order, ['a:read', 'b:read', 'a:write', 'b:write', 'c:read', 'c:write']);
  assert.deepEqual(errors, []);
});

test('clip reveal caches the text-node index across frames of one mutation batch', { skip }, async t => {
  const { page, errors } = await fixture(t);
  const result = await page.evaluate(() => {
    let walkers = 0;
    const original = document.createTreeWalker.bind(document);
    document.createTreeWalker = (...args) => { walkers += 1; return original(...args); };
    try {
      const paragraph = document.createElement('p');
      paragraph.textContent = '缓存文本'.repeat(200);
      document.body.appendChild(paragraph);
      const cache = new Map();
      const before = walkers;
      dscBodyCharRect(paragraph, 10, cache);
      dscBodyCharRect(paragraph, 30, cache);
      dscBodyCharRect(paragraph, 50, cache);
      paragraph.remove();
      return walkers - before;
    } finally {
      document.createTreeWalker = original;
    }
  });
  assert.equal(result, 1, 'one mutation should build the text index at most once');
  assert.deepEqual(errors, []);
});

test('chat row skipping caches measured heights, preserves exclusions, and relays after width settle', { skip }, async t => {
  const { page, errors } = await fixture(t);
  await page.evaluate(() => {
    stop();
    window.rowScheduler = createBodyFrameScheduler();
    window.rowStop = mountChatRowSkip(undefined, window.rowScheduler);
    const scroller = document.querySelector('[data-conversation-scroll]');
    const host = document.createElement('div');
    host.id = 'row-host';
    host.style.width = '440px';
    scroller.insertBefore(host, scroller.firstChild);
    const makeRow = (key, kind = 'assistant-step', options = {}) => {
      const row = document.createElement('div');
      row.setAttribute('data-chat-flow-kind', kind);
      row.setAttribute('data-chat-node-key', key);
      row.style.height = (options.height || 40) + 'px';
      if (options.streaming) {
        const stream = document.createElement('div');
        stream.setAttribute('data-streaming', '');
        row.appendChild(stream);
      }
      if (options.hidden) row.setAttribute('hidden', '');
      host.appendChild(row);
      return row;
    };
    window.rowFixtures = {
      answer: makeRow('answer', 'assistant-step', { height: 44 }),
      user: makeRow('user', 'user', { height: 48 }),
      streaming: makeRow('streaming', 'assistant-step', { streaming: true, height: 52 }),
      hidden: makeRow('hidden', 'assistant-step', { hidden: true, height: 56 }),
      outer: makeRow('outer', 'turn-process', { height: 60 })
    };
    const nested = makeRow('nested', 'assistant-step', { height: 40 });
    window.rowFixtures.outer.appendChild(nested);
    window.rowFixtures.nested = nested;
  });
  await page.waitForFunction(() => window.rowFixtures.answer.hasAttribute('data-dsc-chat-laid-out'), null, { timeout: 2000 });
  const initial = await page.evaluate(() => {
    const f = window.rowFixtures;
    return {
      answerMarked: f.answer.hasAttribute('data-dsc-chat-laid-out'),
      answerIntrinsic: f.answer.style.getPropertyValue('contain-intrinsic-size'),
      answerVisibility: getComputedStyle(f.answer).contentVisibility,
      userMarked: f.user.hasAttribute('data-dsc-chat-laid-out'),
      streamingMarked: f.streaming.hasAttribute('data-dsc-chat-laid-out'),
      hiddenMarked: f.hidden.hasAttribute('data-dsc-chat-laid-out'),
      nestedMarked: f.nested.hasAttribute('data-dsc-chat-laid-out')
    };
  });
  assert.equal(initial.answerMarked, true);
  assert.equal(initial.answerIntrinsic, 'auto 44px');
  assert.equal(initial.answerVisibility, 'auto');
  assert.equal(initial.userMarked, false);
  assert.equal(initial.streamingMarked, false);
  assert.equal(initial.hiddenMarked, false);
  assert.equal(initial.nestedMarked, false);

  const hiddenStyles = await page.evaluate(() => {
    const row = window.rowFixtures.answer;
    const visible = getComputedStyle(row).contentVisibility;
    row.setAttribute('data-turn-process-hidden', '');
    const processHidden = getComputedStyle(row).contentVisibility;
    row.removeAttribute('data-turn-process-hidden');
    row.setAttribute('hidden', 'until-found');
    const untilFound = getComputedStyle(row).contentVisibility;
    row.removeAttribute('hidden');
    return { visible, processHidden, untilFound };
  });
  assert.equal(hiddenStyles.visible, 'auto', 'visible laid-out row keeps row-skip optimization');
  assert.notEqual(hiddenStyles.processHidden, 'auto', 'row skip must not apply while whole-turn process hiding is requested');
  assert.equal(hiddenStyles.untilFound, 'hidden', 'row skip must not override searchable hidden rows');
  await page.waitForTimeout(50);
  await page.waitForFunction(() => window.rowFixtures.answer.hasAttribute('data-dsc-chat-laid-out'));

  await page.evaluate(() => {
    const f = window.rowFixtures;
    f.answer.remove();
    const replacement = document.createElement('div');
    replacement.setAttribute('data-chat-flow-kind', 'assistant-step');
    replacement.setAttribute('data-chat-node-key', 'answer');
    replacement.style.height = '44px';
    f.answer = replacement;
    document.getElementById('row-host').prepend(replacement);
  });
  await page.waitForFunction(() => window.rowFixtures.answer.hasAttribute('data-dsc-chat-laid-out'));
  assert.equal(await page.evaluate(() => window.rowFixtures.answer.style.getPropertyValue('contain-intrinsic-size')), 'auto 44px');

  await page.evaluate(() => {
    const f = window.rowFixtures;
    f.answer.style.height = '60px';
    document.querySelector('[data-conversation-scroll]').style.width = '300px';
  });
  await page.waitForFunction(() => window.rowFixtures.answer.getAttribute('data-dsc-chat-row-height') === '60', null, { timeout: 2000 });
  await page.evaluate(() => window.rowStop());
  assert.deepEqual(await page.evaluate(() => ({
    marked: document.querySelectorAll('[data-dsc-chat-laid-out]').length,
    intrinsic: window.rowFixtures.answer.style.getPropertyValue('contain-intrinsic-size')
  })), { marked: 0, intrinsic: '' });
  assert.deepEqual(errors, []);
});

test('chat row heights are cached per conversation session', { skip }, async t => {
  const { page, errors } = await fixture(t);
  await page.evaluate(() => {
    stop();
    const host = document.createElement('div');
    host.id = 'session-row-host';
    document.body.append(host);
    const makeRow = (sessionId, height) => {
      const session = document.createElement('div');
      session.setAttribute('data-conversation-session', sessionId);
      const scroller = document.createElement('div');
      scroller.setAttribute('data-conversation-scroll', '');
      scroller.style.cssText = 'height:240px;overflow:auto;';
      const row = document.createElement('div');
      row.setAttribute('data-chat-flow-kind', 'assistant-step');
      row.setAttribute('data-chat-node-key', 'shared-key');
      row.style.height = height + 'px';
      row.textContent = sessionId;
      scroller.append(row);
      session.append(scroller);
      host.append(session);
      return row;
    };
    window.sessionRows = {
      a: makeRow('session-a', 44),
      b: makeRow('session-b', 80)
    };
    window.sessionRowStop = mountChatRowSkip(undefined);
  });
  await page.waitForFunction(() => window.sessionRows.a.hasAttribute('data-dsc-chat-laid-out') &&
    window.sessionRows.b.hasAttribute('data-dsc-chat-laid-out'), null, { timeout: 3000 });
  const result = await page.evaluate(() => ({
    a: [window.sessionRows.a.style.getPropertyValue('contain-intrinsic-size'), window.sessionRows.a.getAttribute('data-dsc-chat-row-height')],
    b: [window.sessionRows.b.style.getPropertyValue('contain-intrinsic-size'), window.sessionRows.b.getAttribute('data-dsc-chat-row-height')]
  }));
  assert.deepEqual(result, { a: ['auto 44px', '44'], b: ['auto 80px', '80'] });
  await page.evaluate(() => window.sessionRowStop());
  assert.deepEqual(errors, []);
});
