import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { Script } from 'node:vm';
import { Context, Service } from '@deepseek-ai/cordis';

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
const asarPath = process.env.DSH_ASAR || '';
const browserPath = chromium && [
  process.env.DSH_BROWSER_EXECUTABLE,
  chromium.executablePath(),
  process.platform === 'win32' && path.join(process.env['ProgramFiles(x86)'] || 'C:/Program Files (x86)', 'Microsoft/Edge/Application/msedge.exe'),
  process.platform === 'win32' && path.join(process.env.ProgramFiles || 'C:/Program Files', 'Google/Chrome/Application/chrome.exe')
].filter(Boolean).find(candidate => fs.existsSync(candidate));
const modelPickerBrowserSkip = !asarPath || !fs.existsSync(asarPath)
  ? 'set DSH_ASAR to an installed DSH app.asar'
  : !chromium ? 'Playwright unavailable; set DSC_PLAYWRIGHT_PATH'
    : !browserPath ? 'Chromium unavailable; set DSH_BROWSER_EXECUTABLE' : false;

// 只向测试暴露指定顶层函数；模块装载仍需完整 bundle，避免复制产品实现。
async function loadClientExports(source, globals = {}) {
  let plugin;
  const store = value => ({ getSnapshot: () => value, set: next => { value = next; } });
  const window = { __ModuleLoader__: { load: definition => {
    plugin = definition.factory(name => {
      if (name === 'react') return { Component: class {} };
      if (name === '@deepseek-ai/dsh-client-store') return { createSnapshotStore: store };
      return {};
    });
  } }, localStorage: { getItem: () => null } };
  const bundle = (await readFile(new URL('../lib/client.js', import.meta.url), 'utf8'))
    .replace('    return module.exports;', `module.exports.fixture = { ${source} }; return module.exports;`);
  new Script(bundle).runInNewContext({ window, URL, URLSearchParams, AbortController, console: { warn() {}, error() {} }, ...globals });
  return plugin.fixture;
}

// 加载实际发行 bundle；DOM 呈现另用原生前端隔离检查，这里只验证服务生命周期。
async function modelRegistration() {
  let plugin;
  const intervals = new Map();
  const store = value => ({ getSnapshot: () => value, set: next => { value = next; } });
  const window = { __ModuleLoader__: { load: definition => {
    plugin = definition.factory(name => {
      if (name === 'react') return { Component: class {} };
      if (name === '@deepseek-ai/dsh-client-store') return { createSnapshotStore: store };
      return {};
    });
  } }, localStorage: { getItem: () => null } };
  new Script(await readFile(new URL('../lib/client.js', import.meta.url), 'utf8')).runInNewContext({
    window, console: { warn() {}, error() {} },
    setInterval: fn => { const id = {}; intervals.set(id, fn); return id; },
    clearInterval: id => intervals.delete(id)
  });
  const injections = [];
  plugin.apply({ inject: (dependencies, callback) => injections.push({ dependencies, callback }), effect() {}, slots: { inject() {} } });
  return { ...injections.find(row => row.dependencies.includes('remote.session')), intervals };
}

async function fixture(t) {
  const registration = await modelRegistration();
  const ctx = new Context();
  t.after(() => ctx.fiber.dispose());
  const entries = new Set();
  class Slots extends Service {
    constructor(scope) { super(scope, 'slots'); }
    entries() { return [{ options: { priority: -7 } }]; }
    inject(name, callback) { return this.ctx.effect(callback); }
    register(options, component) {
      const entry = { options, component }; entries.add(entry);
      return () => entries.delete(entry);
    }
  }
  await ctx.plugin(Slots).await();
  for (const name of ['sessions', 'locale', 'remote', 'remote.session']) ctx.provide(name, {});
  const consumer = ctx.inject(registration.dependencies, registration.callback);
  await new Promise(setImmediate);
  class Directories extends Service {
    constructor(scope, id) { super(scope, 'modelDirectories'); this.id = id; }
    directoryFor(sessionId) { return { service: this.id, sessionId }; }
  }
  const provide = async id => {
    const provider = ctx.plugin(Directories, id); await provider.await(); await consumer.await();
    await new Promise(setImmediate); return provider;
  };
  return { ...registration, entries, provide };
}

test('model picker mounts when its service becomes ready after the old probe deadline', async t => {
  const f = await fixture(t);
  for (let tick = 0; tick < 42; tick++) for (const callback of [...f.intervals.values()]) callback();
  await f.provide('late');
  assert.equal(f.entries.size, 1);
  const entry = [...f.entries][0];
  assert.equal(entry.options.priority, -8);
  assert.equal(entry.options.inject('chat').directory.service, 'late');
});

test('model picker releases a removed service and binds the replacement', async t => {
  const f = await fixture(t);
  const first = await f.provide('first');
  // 旧代码也先完成一次探测，以便独立验证替换时的清理。
  for (const callback of [...f.intervals.values()]) callback();
  assert.equal(f.entries.size, 1);
  await first.dispose(); await new Promise(setImmediate);
  assert.equal(f.entries.size, 0);
  await f.provide('second');
  assert.equal(f.entries.size, 1);
  assert.equal([...f.entries][0].options.inject('chat').directory.service, 'second');
});

// 运行实际 bundle 和 Cordis 生命周期，检查固定效果与可选组件的生命周期。
async function presentationFixture(t) {
  let plugin;
  const attributes = new Map(), styles = new Set(), events = new Map(), entries = new Set(), dictionaries = new Map();
  const document = {
    body: { getAttribute: () => null, setAttribute: (key, value) => attributes.set(key, value), removeAttribute: key => attributes.delete(key) },
    head: { appendChild: style => styles.add(style) },
    createElement: () => { const node = { dataset: {}, remove() { styles.delete(node); } }; return node; },
    documentElement: { hasAttribute: () => false },
    querySelector: () => null,
    querySelectorAll: () => []
  };
  const window = { __ModuleLoader__: { load: definition => {
    plugin = definition.factory(name => {
      if (name === 'react') return { Component: class {} };
      if (name === '@deepseek-ai/dsh-client-store') return { createSnapshotStore: value => ({ getSnapshot: () => value, set: next => { value = next; } }) };
      return {};
    });
  } }, localStorage: { getItem: () => null }, addEventListener() {}, removeEventListener() {} };
  const bundle = (await readFile(new URL('../lib/client.js', import.meta.url), 'utf8')).replace('    return module.exports;', 'module.exports.fixture = { mountCodexPresentation, watchCodexPresentation, headerPresentation }; return module.exports;');
  new Script(bundle).runInNewContext({ window, document, AbortController, console: { warn() {}, error() {} }, queueMicrotask, requestAnimationFrame: () => 1, cancelAnimationFrame() {}, getComputedStyle: () => ({ position: 'static' }) });
  const ctx = new Context();
  class Slots extends Service {
    constructor(scope) { super(scope, 'slots'); }
    entries() { return [{ options: { key: 'turn-process', priority: 0 } }]; }
    inject(name, callback) { return this.ctx.effect(callback); }
    register(options, component) { const entry = { options, component }; entries.add(entry); return () => entries.delete(entry); }
  }
  await ctx.plugin(Slots).await();
  let inventory = [], nextReply;
  const fibers = [];
  ctx.on('internal/plugin', fiber => { fibers.push(fiber); });
  plugin.fixture.mountCodexPresentation(ctx);
  await new Promise(setImmediate);
  for (const fiber of fibers) await fiber.await();
  const beforeInventory = { header: attributes.has('data-dsc-codex-header'), body: attributes.has('data-dsc-codex-body'), styles: styles.size, slots: entries.size };
  ctx.provide('remote', {
    pluginInventory: { list: () => nextReply ? nextReply() : Promise.resolve({ ok: true, value: { entries: inventory } }) },
    $on: (name, callback) => { events.set(name, callback); return () => events.delete(name); }
  });
  const observable = value => ({ getSnapshot: () => value, subscribe: () => () => {} });
  ctx.provide('layout', { panelInfo: observable({ activePanelId: null }), beginNavigation() { return { aborted: false }; }, selectPanel() {} });
  ctx.provide('sessions', { list: observable({ ids: ['a'], byId: { a: { retainedBy: { mainView: 1 } } } }) });
  ctx.provide('uiWorkspace', { openSession() {} });
  ctx.provide('shortcuts', { catalog: observable([]), register: () => () => {} });
  ctx.provide('uiConversation', {});
  ctx.provide('sidebarRight', { mounted: observable('a') });
  ctx.provide('conversation', { input: {} });
  ctx.provide('locale', {
    register(namespace, messages) {
      assert.equal(dictionaries.has(namespace), false, 'locale registration must not duplicate');
      dictionaries.set(namespace, messages);
      return () => dictionaries.delete(namespace);
    }
  });
  ctx.effect(() => plugin.fixture.watchCodexPresentation(ctx));
  t.after(() => ctx.fiber.dispose());
  const flush = () => new Promise(setImmediate);
  const set = async (header, body, navigation, phase = 'active') => {
    inventory = [['header', header], ['body', body], ['navigation', navigation]].map(([name, enabled]) => ({ moduleName: '@xinxing1708/dsh-codex-style/' + name, enabled, fiberPhase: enabled ? phase : null }));
    await events.get('plugin-manager/changed')(); await flush();
    for (const fiber of fibers) await fiber.await();
  };
  const state = () => ({ header: attributes.has('data-dsc-codex-header'), body: attributes.has('data-dsc-codex-body'), navigation: attributes.has('data-dsc-codex-navigation'), headerStore: plugin.fixture.headerPresentation.getSnapshot(), styles: styles.size, slots: entries.size });
  await flush();
  return {
    ctx, set, stop: () => ctx.fiber.dispose(), state, beforeInventory, events, dictionaries,
    summarySlotCount: () => [...entries].filter(({ options }) => options.name === 'conversation.session.header.utilities' && options.id === 'codex-style:session-summary').length,
    summaryStyleCount: () => [...styles].filter(style => Object.hasOwn(style.dataset, 'dscSessionSummary')).length,
    async setSummary({ enabled, fiberPhase }) {
      inventory = inventory.filter(entry => !entry.moduleName.endsWith('/session-summary'));
      inventory.push({ moduleName: '@xinxing1708/dsh-codex-style/session-summary', enabled, fiberPhase });
      await events.get('plugin-manager/changed')(); await flush();
      for (const fiber of fibers) await fiber.await();
    },
    reply: fn => { nextReply = fn; }, flush
  };
}

test('header and body mount before inventory and ignore legacy switches; navigation stays optional', async t => {
  const f = await presentationFixture(t);
  assert.deepEqual(f.beforeInventory, { header: true, body: true, styles: 2, slots: 1 });
  for (const [header, body, navigation] of [[true, true, true], [false, true, true], [true, false, true], [true, true, false], [false, false, false], [true, true, true]]) {
    await f.set(header, body, navigation);
    assert.deepEqual(f.state(), {
      header: true, body: true, navigation, headerStore: true,
      styles: 2 + Number(navigation),
      slots: 1 + Number(navigation)
    }, `header=${header}, body=${body}, navigation=${navigation}`);
  }
  await f.stop(); await f.flush();
  assert.deepEqual(f.state(), { header: false, body: false, navigation: false, headerStore: false, styles: 0, slots: 0 });
  assert.equal(f.events.size, 0);
});

test('inventory errors and stale replies leave core effects mounted and optional effects disabled', async t => {
  const f = await presentationFixture(t);
  await f.set(true, true, true, 'loading');
  assert.equal(f.state().styles, 2);
  await f.set(true, true, true);
  f.reply(() => Promise.resolve({ ok: false, error: { message: 'fixture disconnected' } }));
  await f.events.get('plugin-manager/changed')(); await f.flush();
  assert.equal(f.state().styles, 2);
  const replies = [];
  f.reply(() => new Promise(resolve => replies.push(resolve)));
  const refresh = f.events.get('plugin-manager/changed');
  const old = refresh(), latest = refresh();
  replies[1]({ ok: true, value: { entries: [] } }); await latest;
  replies[0]({ ok: true, value: { entries: ['header', 'body', 'navigation'].map(name => ({ moduleName: '@xinxing1708/dsh-codex-style/' + name, enabled: true, fiberPhase: 'active' })) } }); await old; await f.flush();
  assert.deepEqual(f.state(), { header: true, body: true, navigation: false, headerStore: true, styles: 2, slots: 1 });
});

test('summary inventory owns one utilities seat, stylesheet and dictionary only while active', async t => {
  const f = await presentationFixture(t);
  await f.set(true, true, true);
  const baseline = f.state();
  await f.setSummary({ enabled: true, fiberPhase: 'loading' });
  assert.equal(f.summarySlotCount(), 0);
  await f.setSummary({ enabled: true, fiberPhase: 'active' });
  await f.setSummary({ enabled: true, fiberPhase: 'active' });
  assert.equal(f.summarySlotCount(), 1);
  assert.equal(f.summaryStyleCount(), 1);
  assert.ok(f.dictionaries.get('codexStyleSessionSummary')?.zh?.title);
  assert.ok(f.dictionaries.get('codexStyleSessionSummary')?.en?.title);
  assert.equal(f.state().navigation, true);
  await f.setSummary({ enabled: false, fiberPhase: 'active' });
  assert.equal(f.summarySlotCount(), 0);
  assert.equal(f.summaryStyleCount(), 0);
  assert.equal(f.dictionaries.size, 0);
  assert.deepEqual(f.state(), baseline);

  const replies = [];
  f.reply(() => new Promise(resolve => replies.push(resolve)));
  const refresh = f.events.get('plugin-manager/changed');
  const old = refresh(), latest = refresh();
  replies[1]({ ok: true, value: { entries: [] } }); await latest;
  replies[0]({ ok: true, value: { entries: [
    { moduleName: '@xinxing1708/dsh-codex-style/session-summary', enabled: true, fiberPhase: 'active' }
  ] } }); await old; await f.flush();
  assert.equal(f.summarySlotCount(), 0, 'late enabled reply cannot reattach the seat');
  f.reply(undefined);
  await f.setSummary({ enabled: true, fiberPhase: 'active' });
  assert.equal(f.summarySlotCount(), 1);
  await f.stop(); await f.flush();
  assert.equal(f.summarySlotCount(), 0);
  assert.equal(f.summaryStyleCount(), 0);
  assert.equal(f.dictionaries.size, 0);
  assert.equal(f.events.size, 0);
});

test('summary accepts only presented outputs and deduplicates the exact path by original coordinates', async () => {
  const { collectSummaryChatFacts } = await loadClientExports(
    'collectSummaryChatFacts: typeof collectSummaryChatFacts === "function" ? collectSummaryChatFacts : undefined'
  );
  assert.equal(typeof collectSummaryChatFacts, 'function', 'the shipped client derives summary facts');
  const presented = { path: 'a/report.md', seq: 21, index: 2 };
  const other = { path: 'b/report.md', seq: 20, index: 0 };
  const chat = {
    timeline: { turnOrder: [2, 4, 5], turns: new Map([
      [2, { data: new Map([['deliverables', {
        produced: [{ path: 'scratch.md' }], changes: { seq: 7 },
        presented: [{ ...presented, seq: 8, index: 0 }]
      }]]) }],
      [4, { data: new Map([['deliverables', {
        presented: [other, { ...presented, index: -1 }, presented, { path: '  ', seq: 24, index: 0 }]
      }]]) }]
    ]) },
    nodes: { values: () => [] }
  };
  const facts = collectSummaryChatFacts(chat);
  assert.deepEqual(JSON.parse(JSON.stringify(facts.outputs)), [presented, other]);
  assert.equal(facts.attachments.length, 0);
  assert.equal(facts.webSources.length, 0);
});

test('summary takes durable attachments and settled root web sources, never echoes or arbitrary links', async () => {
  const { collectSummaryChatFacts } = await loadClientExports(
    'collectSummaryChatFacts: typeof collectSummaryChatFacts === "function" ? collectSummaryChatFacts : undefined'
  );
  assert.equal(typeof collectSummaryChatFacts, 'function');
  const file = { type: 'file', attachment: { attachmentId: 'f', name: 'draft.txt' } };
  const image = { type: 'image', attachment: { attachmentId: 'i' } };
  const message = (kind, anchorSeq, content) => ({ kind, anchorSeq, data: { content } });
  const web = (name, args, meta, extra) => ({ kind: 'tool-call', data: { root: {
    kind: 'tool-result', isError: false, call: { name, argsRaw: JSON.stringify(args) }, meta, ...extra
  } } });
  const nodes = [
    message('steering', 9, [file]),
    message('pending-message', 1, [{ type: 'file', attachment: { attachmentId: 'pending' } }]),
    message('user', 4, [image, file, { type: 'text', text: 'https://text.example/' }]),
    message('context', 5, [{ type: 'file', attachment: { attachmentId: 'injected' } }]),
    web('web_search', { queries: ['q'] }, { truncated: true, sources: [
      { url: 'https://Example.org:443/a#top', title: 'A' }, { url: 'javascript:alert(1)' },
      { url: 'https://user@hidden.example/' }
    ] }),
    web('web_fetch', { url: 'https://example.org/a' }, { url: 'https://example.org/a', statusCode: 200, truncated: false }),
    web('web_fetch', { url: 'https://example.org/b' }, { url: 'https://example.org/b', statusCode: 200, truncated: false }),
    web('web_fetch', { url: 'https://failed.example/' }, { url: 'https://failed.example/', statusCode: 403, truncated: false }),
    web('web_search', { queries: ['q'] }, { sources: [{ url: 'https://nested.example/' }], truncated: false }, { parentCallId: 'parent' }),
    web('web_search', { queries: ['q'] }, { sources: [{ url: 'https://error.example/' }], truncated: false }, { isError: true }),
    web('web_search', { queries: ['q'] }, { sources: [{ url: 'https://unpaired.example/' }], truncated: false }, { call: null }),
    web('web_search', { queries: [''] }, { sources: [{ url: 'https://invalid.example/' }], truncated: false })
  ];
  const chat = { nodes: { values: () => nodes } };
  const facts = collectSummaryChatFacts(chat);
  assert.deepEqual(Array.from(facts.attachments, item => item.id), ['i', 'f']);
  assert.deepEqual(Array.from(facts.webSources, item => item.url), ['https://example.org/a#top', 'https://example.org/b']);
  assert.equal(facts.webSources[0].title, 'A');
  assert.equal(facts.hasWebSearch, true);
  assert.equal(facts.webTruncated, true);
  nodes.push(message('user', 12, [{ type: 'file', attachment: { attachmentId: 'later', name: 'later.md' } }]));
  assert.deepEqual(Array.from(collectSummaryChatFacts({ ...chat }).attachments, item => item.id), ['i', 'f', 'later']);
});

test('summary does not substitute empty for missing providers or incomplete history', async () => {
  const { summaryHistoryCoverage, summaryCatalogCoverage, selectSummarySubagents } = await loadClientExports(
    'summaryHistoryCoverage: typeof summaryHistoryCoverage === "function" ? summaryHistoryCoverage : undefined, ' +
    'summaryCatalogCoverage: typeof summaryCatalogCoverage === "function" ? summaryCatalogCoverage : undefined, ' +
    'selectSummarySubagents: typeof selectSummarySubagents === "function" ? selectSummarySubagents : undefined'
  );
  assert.equal(typeof summaryHistoryCoverage, 'function');
  const open = { openState: 'open', hasMore: false, historyWasPartial: true, historyLoadStatus: 'idle' };
  assert.equal(summaryHistoryCoverage(open, false, true), 'unavailable');
  assert.equal(summaryHistoryCoverage(undefined, true, false), 'unavailable');
  assert.equal(summaryHistoryCoverage({ ...open, openState: 'error' }, true, true), 'unavailable');
  assert.equal(summaryHistoryCoverage({ ...open, openState: 'loading' }, true, false), 'loading');
  assert.equal(summaryHistoryCoverage(open, true, false), 'loading');
  assert.equal(summaryHistoryCoverage({ ...open, historyLoadStatus: 'pendingConsumption' }, true, true), 'partial');
  assert.equal(summaryHistoryCoverage({ ...open, hasMore: true }, true, true), 'partial');
  assert.equal(summaryHistoryCoverage(open, true, true), 'ready');

  const entries = [
    { id: 'a', mode: 'continuable', label: 'Label' },
    { id: 'a', mode: 'continuable', label: 'Duplicate' },
    { id: 'b', mode: 'external', name: 'remote' },
    { id: 'c', mode: 'one-shot' },
    { id: 'd', mode: 'unknown' },
    { id: 'e', mode: 'continuable', label: 'Stored' }
  ];
  const parent = { state: 'ready', values: { subagentCatalog: entries } };
  const snapshot = {
    projectionsBySession: { parent, e: { state: 'migration-required', values: {} } },
    byId: { a: { displayTitle: 'Local title', running: false },
      b: { running: true }, c: { running: false, projectionValues: { subagentTiming: { lastTurnCompleted: true } } } }
  };
  assert.deepEqual(Array.from(selectSummarySubagents('parent', snapshot, new Map([['a', { running: true }]])), row =>
    [row.id, row.title, row.status, row.navigable]), [
    ['a', 'Local title', 'running', true], ['b', 'remote', 'unknownStatus', false],
    ['c', 'c', 'completed', true], ['d', 'd', 'unknownStatus', true], ['e', 'Stored', 'unknownStatus', false]
  ]);
  assert.equal(summaryCatalogCoverage({ state: 'ready', values: {} }), 'unavailable');
  assert.equal(summaryCatalogCoverage({ state: 'loading', values: {} }), 'loading');
  assert.equal(summaryCatalogCoverage({ state: 'ready', values: { subagentCatalog: [] } }), 'ready');
  assert.equal(summaryCatalogCoverage({ ...parent, state: 'error' }), 'partial');
});

function summaryActionFixture() {
  function source(value) {
    const listeners = new Set();
    return {
      getSnapshot: () => value,
      set(next) { value = next; for (const notify of [...listeners]) notify(); },
      subscribe(notify) { listeners.add(notify); return () => listeners.delete(notify); },
      count: () => listeners.size
    };
  }
  const event = new Set();
  const row = { path: 'a/b.md', seq: 21, index: 2 };
  const session = source({ openState: 'open' });
  let binding = { sessionId: 'a', session, ctx: {} };
  const mounted = source('a');
  const list = source({ projectionsBySession: { a: { state: 'ready', values: { subagentCatalog: [
    { id: 'ext', mode: 'external' }, { id: 'child', mode: 'continuable' }
  ] } } }, byId: {} });
  const chat = source({ timeline: { turnOrder: [1], turns: new Map([
    [1, { data: new Map([['deliverables', { presented: [row] }]]) }]
  ]) } });
  const registry = key => ({ entries: () => [key], subscribe: () => () => {} });
  const initialized = [], opened = [];
  const ctx = {
    on(name, fn) {
      assert.equal(name, 'connection/reset'); event.add(fn); return () => event.delete(fn);
    },
    sidebarRight: { mounted },
    sessions: { binding: id => id === 'a' ? binding : undefined, list,
      subagentAddress: id => id === 'child' ? { parentSessionId: 'a', childSessionId: id, mode: 'continuable' } : undefined },
    uiConversation: {
      views: registry({ target: 'chat' }), events: registry({ kind: 'deliverables' }),
      binding: active => { assert.equal(active, binding); return { target: key => { assert.equal(key, 'chat'); return chat; } }; }
    },
    uiWorkspace: { openSession: address => opened.push(address) },
    conversation: { input: { requestDraftInitialization(active, options) {
      assert.equal(active, binding);
      initialized.push([options.prompt, options.whenDraftExists]);
      return initialized.length === 1 ? 'applied' : 'preserved';
    } } }
  };
  return { ctx, mounted, list, chat, row, initialized, opened,
    reset: () => { for (const fn of [...event]) fn(); },
    replace: () => { binding = { ...binding }; list.set(list.getSnapshot()); },
    eventCount: () => event.size
  };
}

test('summary actions validate the bound session and keep original file coordinates and existing drafts', async () => {
  const f = summaryActionFixture();
  const requests = [];
  let reply;
  const { beginSessionSummary, openSummaryOutput, openSummarySubagent, prepareSummaryDraft } = await loadClientExports(
    'beginSessionSummary: typeof beginSessionSummary === "function" ? beginSessionSummary : undefined, ' +
    'openSummaryOutput: typeof openSummaryOutput === "function" ? openSummaryOutput : undefined, ' +
    'openSummarySubagent: typeof openSummarySubagent === "function" ? openSummarySubagent : undefined, ' +
    'prepareSummaryDraft: typeof prepareSummaryDraft === "function" ? prepareSummaryDraft : undefined',
    { fetch: (url, options) => { requests.push([url, options]); return new Promise(resolve => { reply = resolve; }); } }
  );
  assert.equal(typeof beginSessionSummary, 'function');
  const lifetime = new AbortController();
  let closed = 0;
  const scope = beginSessionSummary(f.ctx, 'a', lifetime.signal, () => closed++);
  const open = () => openSummaryOutput(f.ctx, scope, f.row);
  assert.equal(await openSummaryOutput(f.ctx, scope, { ...f.row, index: 0 }), undefined);
  assert.equal(requests.length, 0);
  let result = open();
  assert.equal(requests[0][0], 'api/present.open?sessionId=a&seq=21&index=2');
  assert.equal(requests[0][1].method, 'POST');
  assert.equal(requests[0][1].signal, scope.signal);
  reply({ ok: false, status: 502 });
  assert.equal(await result, 'openError');
  result = open();
  reply({ ok: false, status: 422 });
  assert.equal(await result, 'openUnavailable');
  assert.equal(prepareSummaryDraft(f.ctx, scope, 'prepare'), 'applied');
  assert.equal(prepareSummaryDraft(f.ctx, scope, 'again'), 'preserved');
  assert.deepEqual(f.initialized, [['prepare', 'keep'], ['again', 'keep']]);
  assert.equal(openSummarySubagent(f.ctx, scope, 'ext'), false);
  assert.equal(openSummarySubagent(f.ctx, scope, 'child'), true);
  assert.deepEqual(f.opened.map(address => ({ ...address })), [{ parentSessionId: 'a', childSessionId: 'child', mode: 'continuable' }]);

  const late = open();
  f.replace();
  assert.equal(scope.signal.aborted, true);
  assert.equal(closed, 1);
  reply({ ok: false, status: 502 });
  assert.equal(await late, undefined);
  assert.equal(await open(), undefined);
  assert.equal(prepareSummaryDraft(f.ctx, scope, 'stale'), 'blocked');
  assert.equal(openSummarySubagent(f.ctx, scope, 'child'), false);

  for (const invalidate of [() => { f.mounted.set('b'); f.mounted.set('a'); }, f.reset, () => lifetime.abort()]) {
    const subsequent = beginSessionSummary(f.ctx, 'a', lifetime.signal, () => closed++);
    assert.equal(f.list.count(), 1);
    invalidate();
    assert.equal(subsequent.signal.aborted, true);
    assert.equal(f.list.count(), 0);
    assert.equal(f.mounted.count(), 0);
    assert.equal(f.eventCount(), 0);
  }
  assert.equal(closed, 4);
  assert.equal(requests.length, 3);
});

// 「更多」不再由侧栏局部状态旁路；点击必须切换真实 main 面板。
async function moreFixture() {
  let plugin;
  const window = { __ModuleLoader__: { load: definition => {
    plugin = definition.factory(name => {
      if (name === 'react') return { Component: class {} };
      if (name === '@deepseek-ai/dsh-client-store') return { createSnapshotStore: value => ({ getSnapshot: () => value, set: next => { value = next; } }) };
      return {};
    });
  } }, localStorage: { getItem: () => null } };
  const document = {
    body: { getAttribute: () => null, setAttribute() {}, removeAttribute() {} },
    head: { appendChild() {} },
    createElement: () => ({ dataset: {}, remove() {} }),
    documentElement: { hasAttribute: () => false },
    querySelector: () => null,
    querySelectorAll: () => []
  };
  const bundle = (await readFile(new URL('../lib/client.js', import.meta.url), 'utf8')).replace('    return module.exports;', 'module.exports.fixture = { navigationCategoryOf, openMorePanel, registerMorePage, MORE_PANEL_ID, sidebarSectionOf }; return module.exports;');
  new Script(bundle).runInNewContext({ window, document, console: { warn() {}, error() {} }, queueMicrotask, requestAnimationFrame: () => 1, cancelAnimationFrame() {} });
  return plugin.fixture;
}

// 轨道图标只来自插件自有资产；更多入口不再借用通用 Icon 的旧路径。
async function railFixture() {
  let plugin;
  const store = value => ({ getSnapshot: () => value, subscribe: () => () => {}, set() {} });
  const React = {
    Component: class {}, Fragment: 'fragment',
    createElement: (type, props, ...children) => ({ type, props: props || {}, children: children.flat(Infinity) }),
    useState: initial => [typeof initial === 'function' ? initial() : initial, () => {}],
    useMemo: fn => fn(), useCallback: fn => fn,
    useRef: current => ({ current }), useEffect() {}, useLayoutEffect() {},
    useSyncExternalStore: (_, snapshot) => snapshot(), useId: () => 'rail-fixture'
  };
  const window = { __ModuleLoader__: { load: definition => {
    plugin = definition.factory(name => {
      if (name === 'react') return React;
      if (name === 'react-dom') return { createPortal: node => node };
      if (name === '@deepseek-ai/dsh-client-store') return { createSnapshotStore: store };
      return {};
    });
  } }, localStorage: { getItem: () => null }, matchMedia: () => ({ matches: false }) };
  const document = {
    body: {}, documentElement: { hasAttribute: () => false },
    querySelector: () => null, querySelectorAll: () => [],
    addEventListener() {}, removeEventListener() {}
  };
  const bundle = (await readFile(new URL('../lib/client.js', import.meta.url), 'utf8'))
    .replace('    return module.exports;', 'module.exports.fixture = { makeNavigationRail, PrototypeIcon, PROTOTYPE_ICONS }; return module.exports;');
  new Script(bundle).runInNewContext({
    window, document, console: { warn() {}, error() {} }, queueMicrotask,
    requestAnimationFrame: () => 1, cancelAnimationFrame() {},
    getComputedStyle: () => ({ position: 'static' }), Element: class {}, Node: class {}
  });
  return plugin.fixture;
}

test('rail uses the ChatGPT artwork and switches only available source states', async () => {
  const { makeNavigationRail, PrototypeIcon, PROTOTYPE_ICONS } = await railFixture();
  const entries = { siteHome: 'siteHomeFill', siteTasks: 'siteTasksFill', sitePlugins: null, siteMore: null };
  for (const [inactive, active] of Object.entries(entries)) {
    for (const name of [inactive, ...(active ? [active] : [])]) {
      assert.equal(Object.prototype.hasOwnProperty.call(PROTOTYPE_ICONS, name), true, name + ' artwork exists');
      const icon = PrototypeIcon({ name });
      assert.equal(icon.type, 'span');
      assert.equal(icon.props.className, 'dsc-proto-icon ');
      assert.match(icon.props.dangerouslySetInnerHTML.__html, /^<svg /);
      assert.match(icon.props.dangerouslySetInnerHTML.__html, /fill="currentColor"/);
      assert.doesNotMatch(icon.props.dangerouslySetInnerHTML.__html, /dsc-rail__fill-icon/);
    }
  }
  for (const name of ['siteHome', 'siteHomeFill', 'siteTasks', 'siteTasksFill', 'sitePlugins', 'siteMore', 'siteFolder']) {
    assert.match(PROTOTYPE_ICONS[name], /viewBox="0 0 20 20"/, name + ' keeps the source viewBox');
  }
  for (const name of ['sitePin', 'sitePinFill', 'siteArchive', 'siteSort']) {
    assert.match(PROTOTYPE_ICONS[name], /viewBox="0 0 16 16"/, name + ' keeps the source viewBox');
  }
  assert.match(PROTOTYPE_ICONS.siteChevronRight, /viewBox="0 0 12 12"/);
  assert.equal(Object.prototype.hasOwnProperty.call(PROTOTYPE_ICONS, 'sitePluginsFill'), false);
  assert.equal(Object.prototype.hasOwnProperty.call(PROTOTYPE_ICONS, 'siteMoreFill'), false);
  for (const name of ['home', 'tasks', 'plugins', 'more', 'newChat', 'settings']) {
    assert.equal(Object.prototype.hasOwnProperty.call(PROTOTYPE_ICONS, name), true, name + ' legacy artwork remains');
  }
  const store = value => ({ getSnapshot: () => value, subscribe: () => () => {}, set() {} });
  const ctx = {
    layout: { panelInfo: store({ activePanelId: null }), selectPanel() {} },
    locale: store('zh'), effect() {},
    slots: {
      entriesOfSlot: name => name === 'sidebar.panellist.actions' ? [{ options: { id: 'entry-customization' } }] : [],
      getVersion: () => 1, subscribe: () => () => {}
    },
    sessions: { list: store({ phase: 'ready', ids: [], byId: {} }) },
    workspaces: { list: store({ items: [], archivedSessionIds: [], pinnedSessionIds: [] }) },
    uiSession: { sessionStatus: store(new Map()) }
  };
  const sidebar = {
    store: store({ collapsed: false, preview: null }), hide() {}, enter() {}, leave() {}, hold() {},
    pins: { store: store({ available: false, unpinned: [] }), canPin: () => false, setPinned() {} },
    pinMenu: { store: store(null), open() {}, close() {} }
  };
  const rail = makeNavigationRail(ctx, sidebar)();
  const items = rail.children[0].children.filter(node => node?.props?.['aria-label']);
  for (const label of ['首页', '自定义', '更多']) {
    const item = items.find(node => node.props['aria-label'] === label);
    assert.ok(item, label + ' rail item exists');
    assert.equal(item.children[0].props.name, label === '首页' ? 'siteHomeFill' : label === '自定义' ? 'sitePlugins' : 'siteMore');
    assert.equal(item.children[0].props.className, 'dsc-site-icon');
    assert.equal(item.children[0].props.size, undefined, label + ' uses the shared prototype icon path');
    assert.equal(item.props['aria-current'], label === '首页' ? 'page' : undefined);
  }
});

test('home and scheduled rail items switch source glyphs with activePanelId', async () => {
  const { makeNavigationRail } = await railFixture();
  const store = value => ({ getSnapshot: () => value, subscribe: () => () => {}, set() {} });
  const render = activePanelId => {
    const ctx = {
      layout: { panelInfo: store({ activePanelId }), selectPanel() {} },
      locale: store('zh'), effect() {},
      slots: {
        entriesOfSlot: name => {
          if (name === 'main') return [{ options: { key: 'schedules' } }];
          if (name === 'sidebar.panellist') return [{ options: { id: 'schedules', order: 10, label: '定时任务' } }];
          if (name === 'sidebar.panellist.actions') return [{ options: { id: 'entry-customization' } }];
          return [];
        },
        getVersion: () => 1, subscribe: () => () => {}
      },
      sessions: { list: store({ phase: 'ready', ids: [], byId: {} }) },
      workspaces: { list: store({ items: [], archivedSessionIds: [], pinnedSessionIds: [] }) },
      uiSession: { sessionStatus: store(new Map()) }
    };
    const sidebar = {
      store: store({ collapsed: false, preview: null }), hide() {}, enter() {}, leave() {}, hold() {},
      pins: { store: store({ available: false, unpinned: [] }), canPin: () => false, setPinned() {} },
      pinMenu: { store: store(null), open() {}, close() {} }
    };
    const rail = makeNavigationRail(ctx, sidebar)();
    return rail.children[0].children.filter(node => node?.props?.['aria-label']);
  };
  const iconName = (items, label) => items.find(node => node.props['aria-label'] === label)?.children[0].props.name;
  const homePage = render(null);
  assert.equal(iconName(homePage, '首页'), 'siteHomeFill');
  assert.equal(iconName(homePage, '定时任务'), 'siteTasks');
  const tasksPage = render('schedules');
  assert.equal(iconName(tasksPage, '首页'), 'siteHome');
  assert.equal(iconName(tasksPage, '定时任务'), 'siteTasksFill');
  assert.equal(tasksPage.find(node => node.props['aria-label'] === '定时任务').props['aria-current'], 'page');
  assert.equal(homePage.find(node => node.props['aria-label'] === '首页').props['aria-current'], 'page');
});

test('more entry selects the plugin main panel and derives its category from activePanelId', async () => {
  const fixture = await moreFixture();
  assert.equal(fixture.MORE_PANEL_ID, 'codex-style-more');
  // 页面以插件自有 main 面板注册；侧栏入口是否显示仍由原生 entry-customization 决定。
  const registered = [];
  const slots = {
    inject: (name, callback) => { assert.equal(name, 'main'); return callback(); },
    register: (options, component) => { registered.push({ options, component }); return () => {}; }
  };
  fixture.registerMorePage({ slots });
  // vm 内对象与宿主不同 realm，逐字段比较原语。
  assert.equal(registered.length, 1);
  assert.equal(registered[0].options.name, 'main');
  assert.equal(registered[0].options.key, 'codex-style-more');
  assert.equal(typeof registered[0].component, 'function');
  const calls = [];
  const errors = [];
  const rail = { hide: () => calls.push('hide'), store: { getSnapshot: () => ({ collapsed: true, preview: null }) } };
  const layout = { selectPanel: id => calls.push(['selectPanel', id]), toggleSidebar: () => calls.push('toggleSidebar') };
  assert.equal(fixture.openMorePanel({ layout }, rail, text => errors.push(text)), true);
  // 先收起预览、再切换页面、最后在收起态展开侧栏（保持原「点更多会展开」行为）。
  assert.deepEqual(calls, ['hide', ['selectPanel', 'codex-style-more'], 'toggleSidebar']);
  assert.deepEqual(errors, ['']);
  calls.length = 0;
  const expanded = { hide: () => calls.push('hide'), store: { getSnapshot: () => ({ collapsed: false, preview: null }) } };
  fixture.openMorePanel({ layout }, expanded, text => errors.push(text));
  assert.deepEqual(calls, ['hide', ['selectPanel', 'codex-style-more']]);
  // 失败只回显错误，不展开侧栏，也不伪造分类。
  calls.length = 0;
  const failing = { layout: { selectPanel: () => { throw new Error('boom'); }, toggleSidebar: () => calls.push('toggleSidebar') } };
  assert.equal(fixture.openMorePanel(failing, rail, text => errors.push(text)), false);
  assert.deepEqual(calls, ['hide']);
  assert.deepEqual(errors.slice(-1), ['boom']);
  // 分类只由 activePanelId 决定，与侧栏 section 无关。
  assert.equal(fixture.navigationCategoryOf({ activePanelId: 'codex-style-more' }), 'more');
  assert.equal(fixture.navigationCategoryOf({ activePanelId: null }), 'home');
  assert.equal(fixture.navigationCategoryOf({ activePanelId: 'plugins' }), 'plugins');
  assert.equal(fixture.navigationCategoryOf({ activePanelId: 'codex-style-skills' }), 'skills');
  assert.equal(fixture.navigationCategoryOf({ activePanelId: 'schedules' }), 'tasks');
  assert.equal(fixture.navigationCategoryOf({ activePanelId: 'community-third-party' }), 'extension');
  assert.equal(fixture.navigationCategoryOf(null), 'home');
  // 侧栏区域：首页→市场→更多→后退（市场），侧栏回到首页，不残留「更多」菜单。
  const last = { current: 'home' };
  assert.equal(fixture.sidebarSectionOf('home', last, true), 'home');
  assert.equal(fixture.sidebarSectionOf('extension', last, true), 'home');
  assert.equal(fixture.sidebarSectionOf('more', last, true), 'more');
  assert.equal(fixture.sidebarSectionOf('extension', last, true), 'home');
  assert.equal(fixture.sidebarSectionOf('plugins', last, true), 'plugins');
  assert.equal(fixture.sidebarSectionOf('more', last, false), 'plugins');
});

// 社区版提醒：真实发行 bundle + 宿主生命周期桩，验证每次主 apply 至多一次、官方不显示、异步卸载安全。
function createElement(type, props, ...children) {
  const element = { type, props: { ...(props || {}) } };
  if (children.length) element.props.children = children.length === 1 ? children[0] : children;
  return element;
}
// 记录组件挂载时返回的 effect 清理函数，用于模拟 React 在重渲染/卸载时执行清理。
const pendingEffectCleanups = [];
const reactStub = {
  Component: class {},
  Fragment: 'Fragment',
  createElement,
  createPortal: element => element,
  useCallback: fn => fn,
  useEffect: fn => { const cleanup = fn(); if (typeof cleanup === 'function') pendingEffectCleanups.push(cleanup); return cleanup; },
  useLayoutEffect: fn => { const cleanup = fn(); if (typeof cleanup === 'function') pendingEffectCleanups.push(cleanup); return cleanup; },
  useMemo: fn => fn(),
  useRef: value => ({ current: value }),
  useState: value => [value, () => {}],
  useId: () => 'fixture-id',
  useSyncExternalStore: (subscribe, getSnapshot) => getSnapshot()
};
function renderElement(element) {
  let node = element;
  while (node && typeof node === 'object' && typeof node.type === 'function') node = node.type(node.props);
  return node;
}
async function communityFixture() {
  pendingEffectCleanups.length = 0;
  let plugin;
  const timers = new Map();
  const cleared = [];
  const document = { body: {} };
  const window = { __ModuleLoader__: { load: definition => {
    plugin = definition.factory(name => {
      if (name === 'react') return reactStub;
      if (name === 'react-dom') return { createPortal: element => element };
      if (name === '@deepseek-ai/dsh-client-store') return { createSnapshotStore: value => ({ getSnapshot: () => value, set: next => { value = next; } }) };
      return {};
    });
  } }, localStorage: { getItem: () => null }, addEventListener() {}, removeEventListener() {} };
  new Script(await readFile(new URL('../lib/client.js', import.meta.url), 'utf8')).runInNewContext({
    window, document, console: { warn() {}, error() {} },
    setTimeout: (fn, delay) => { const id = {}; timers.set(id, { fn, delay }); return id; },
    clearTimeout: id => { cleared.push(id); timers.delete(id); },
    setInterval: () => ({}), clearInterval() {}
  });
  return { plugin, timers, cleared };
}
async function communityActivation(reply) {
  const fixture = await communityFixture();
  const injections = [], slotInjections = [], entries = [];
  const slots = {
    inject: (name, factory) => slotInjections.push({ name, factory }),
    register: (options, component) => { entries.push({ options, component }); return () => {}; }
  };
  fixture.plugin.apply({ inject: (dependencies, callback) => injections.push({ dependencies, callback }), effect() {}, slots });
  const registration = slotInjections.find(row => row.name === 'shell.overlay');
  assert.ok(registration, 'community notice must register into shell.overlay');
  registration.factory();
  const noticeEntry = entries.find(entry => entry.options.id === 'codex-style:community-notice');
  assert.ok(noticeEntry, 'community notice component must be registered once');
  const scopeEntries = [], disposers = [], statusCalls = [];
  const scope = {
    remote: { codexStyleEnvironment: { status: () => { statusCalls.push(true); return reply; } } },
    slots: { inject: (name, factory) => scopeEntries.push({ name, factory }), register: (options, component) => { scopeEntries.push({ options, component }); return () => {}; } },
    effect: fn => { const dispose = fn(); disposers.push(dispose); return dispose; }
  };
  const injection = injections.find(row => row.dependencies.includes('remote.codexStyleEnvironment'));
  assert.ok(injection, 'community environment namespace must be injected');
  injection.callback(scope);
  const settle = async () => { for (let index = 0; index < 4; index++) await new Promise(setImmediate); };
  return { fixture, injection, scope, statusCalls, disposers, settle, render: () => renderElement(noticeEntry.component()) };
}

test('community activation shows one bottom-right notice and clears its timer', async () => {
  const activation = await communityActivation(Promise.resolve({ community: true }));
  await activation.settle();
  assert.equal(activation.statusCalls.length, 1);
  const notice = activation.render();
  assert.equal(notice.props.className, 'dsc-ui dsc-community-notice');
  assert.equal(notice.props.role, 'status');
  assert.equal(notice.props['aria-live'], 'polite');
  assert.match(notice.props.children.props.children, /社区版 DSH Desktop/);
  assert.equal(activation.fixture.timers.size, 1);
  const [timer] = [...activation.fixture.timers.values()];
  assert.equal(timer.delay, 6000);
  timer.fn();
  assert.equal(activation.render(), null);
  // 组件卸载/重渲染时 React 执行 effect 清理，必须 clearTimeout。
  const cleanup = pendingEffectCleanups.find(fn => typeof fn === 'function');
  assert.ok(cleanup, 'notice effect must expose a cleanup function');
  cleanup();
  assert.ok(activation.fixture.cleared.length >= 1);
});

test('official environment never renders the community notice', async () => {
  const activation = await communityActivation(Promise.resolve({ community: false }));
  await activation.settle();
  assert.equal(activation.statusCalls.length, 1);
  assert.equal(activation.render(), null);
  assert.equal(activation.fixture.timers.size, 0);
});

test('environment read failure stays silent instead of breaking activation', async () => {
  let rejectStatus;
  const reply = new Promise((resolve, reject) => { rejectStatus = reject; });
  const activation = await communityActivation(reply);
  rejectStatus(new Error('environment unavailable'));
  await activation.settle();
  assert.equal(activation.render(), null);
  assert.equal(activation.fixture.timers.size, 0);
});

test('late environment reply after activation disposal cannot show the notice', async () => {
  let resolveStatus;
  const reply = new Promise(resolve => { resolveStatus = resolve; });
  const activation = await communityActivation(reply);
  assert.equal(activation.render(), null);
  activation.disposers[0]();
  resolveStatus({ community: true });
  await activation.settle();
  assert.equal(activation.render(), null);
  assert.equal(activation.fixture.timers.size, 0);
});

test('every main activation shows at most one notice, including a re-run effect', async () => {
  const first = await communityActivation(Promise.resolve({ community: true }));
  await first.settle();
  const second = await communityActivation(Promise.resolve({ community: true }));
  await second.settle();
  assert.equal(first.statusCalls.length, 1);
  assert.equal(second.statusCalls.length, 1);
  const extraScope = { ...second.scope, effect: fn => { const dispose = fn(); second.disposers.push(dispose); return dispose; } };
  second.injection.callback(extraScope);
  await second.settle();
  assert.notEqual(first.render(), null);
  assert.notEqual(second.render(), null);
  assert.equal(second.fixture.timers.size, 1);
});

// DSH 本体更新：只转交 preload 的 status/subscribe/open，状态呈现与原生指示器一致。
async function desktopUpdateFixture() {
  let plugin;
  const window = { __ModuleLoader__: { load: definition => {
    plugin = definition.factory(name => {
      if (name === 'react') return { Component: class {} };
      if (name === '@deepseek-ai/dsh-client-store') return { createSnapshotStore: value => ({ getSnapshot: () => value, set: next => { value = next; } }) };
      return {};
    });
  } }, localStorage: { getItem: () => null } };
  const bundle = (await readFile(new URL('../lib/client.js', import.meta.url), 'utf8')).replace('    return module.exports;', 'module.exports.fixture = { createDesktopUpdateSource, desktopUpdateView }; return module.exports;');
  new Script(bundle).runInNewContext({ window, console: { warn() {}, error() {} } });
  return plugin.fixture;
}
function desktopCarrier(initial) {
  const listeners = new Set();
  const carrier = { protocolVersion: 1, updates: {
    opens: 0,
    status: async () => initial,
    open: async () => { carrier.updates.opens++; },
    subscribe: listener => { listeners.add(listener); return () => listeners.delete(listener); }
  } };
  return { carrier, push: state => listeners.forEach(listener => listener(state)), listeners };
}

test('desktop update source follows preload pushes and releases its subscription', async () => {
  const { createDesktopUpdateSource } = await desktopUpdateFixture();
  const source = createDesktopUpdateSource();
  assert.equal(source.start(undefined), undefined);
  assert.equal(source.start({ protocolVersion: 2, updates: {} }), undefined);
  assert.equal(source.store.getSnapshot().available, false);
  const fake = desktopCarrier({ phase: 'available', version: '0.2.2' });
  const stop = source.start(fake.carrier);
  await new Promise(setImmediate);
  assert.equal(source.store.getSnapshot().presentation.phase, 'available');
  fake.push({ phase: 'downloading', version: '0.2.2', percent: 42 });
  assert.equal(source.store.getSnapshot().presentation.percent, 42);
  stop();
  assert.equal(fake.listeners.size, 0);
  assert.equal(source.store.getSnapshot().available, false);
});

test('desktop update clicks reach the host only outside busy phases', async () => {
  const { createDesktopUpdateSource } = await desktopUpdateFixture();
  const source = createDesktopUpdateSource();
  const fake = desktopCarrier({ phase: 'ready', version: '0.2.2' });
  source.start(fake.carrier);
  await new Promise(setImmediate);
  source.open(); source.open();
  await new Promise(setImmediate);
  assert.equal(fake.carrier.updates.opens, 1);
  for (const phase of ['checking', 'downloading', 'verifying', 'installing']) { fake.push({ phase, percent: 10 }); source.open(); }
  await new Promise(setImmediate);
  assert.equal(fake.carrier.updates.opens, 1);
  fake.push({ phase: 'error', failure: 'download-network' });
  source.open();
  await new Promise(setImmediate);
  assert.equal(fake.carrier.updates.opens, 2);
});

// 自研插件更新退役：真实发行 bundle 不再注册更新 UI、Remote 命名空间或定时网络查询；
// DSH 本体更新入口保留。此断言直接运行构建产物，不依赖源码字符串位置。
test('retired self-update registers no update UI, namespace or network polling', async () => {
  let plugin;
  const network = [];
  const window = { __ModuleLoader__: { load: definition => { plugin = definition.factory(name => {
    if (name === 'react') return { Component: class {} };
    if (name === '@deepseek-ai/dsh-client-store') return { createSnapshotStore: value => ({ getSnapshot: () => value, set: next => { value = next; } }) };
    return {};
  }); } }, localStorage: { getItem: () => null }, addEventListener() {}, removeEventListener() {} };
  const document = {
    body: { getAttribute: () => null, setAttribute() {}, removeAttribute() {} },
    head: { appendChild() {} },
    createElement: () => ({ dataset: {}, remove() {} }),
    documentElement: { hasAttribute: () => false },
    querySelector: () => null, querySelectorAll: () => [],
    addEventListener() {}, removeEventListener() {}, visibilityState: 'visible'
  };
  new Script(await readFile(new URL('../lib/client.js', import.meta.url), 'utf8')).runInNewContext({
    window, document, console: { warn() {}, error() {} },
    fetch: (...args) => { network.push(args); return Promise.reject(new Error('no network expected')); },
    setTimeout: () => ({}), clearTimeout() {}, setInterval: () => ({}), clearInterval() {},
    queueMicrotask, requestAnimationFrame: () => 1, cancelAnimationFrame() {}, getComputedStyle: () => ({ position: 'static' })
  });
  const injections = [], slotNames = [], registered = [];
  const slots = {
    entries: () => [],
    inject: (name, factory) => { slotNames.push(name); try { factory(); } catch { /* 组件渲染由原生前端夹具负责 */ } return () => {}; },
    register: options => { registered.push(options?.id); return () => {}; }
  };
  const ctx = {
    inject: (dependencies, callback) => { injections.push(dependencies); return () => {}; },
    effect: () => () => {}, slots, plugin: () => {}, provide() {}, on: () => () => {}, get: () => undefined
  };
  plugin.apply(ctx);
  await new Promise(setImmediate);
  assert.equal(injections.some(dependencies => dependencies.includes('remote.codexStyleUpdates')), false);
  assert.equal(slotNames.includes('plugins.detail.actions'), false);
  assert.equal(registered.includes('codex-style:check-update'), false);
  assert.equal(registered.includes('codex-style:update-notice'), false);
  assert.equal(registered.includes('codex-style:desktop-update'), true);
  assert.deepEqual(network, []);
});

test('desktop update view maps every phase to the rail glyph and hover copy', async () => {
  const { desktopUpdateView } = await desktopUpdateFixture();
  assert.equal(desktopUpdateView({ presentation: { phase: 'idle' } }), null);
  assert.equal(desktopUpdateView({}), null);
  assert.equal(desktopUpdateView({ presentation: { phase: 'available', version: '0.2.2' } }).kind, 'download');
  const progress = desktopUpdateView({ presentation: { phase: 'downloading', version: '0.2.2', percent: 42.7 } });
  assert.deepEqual([progress.kind, progress.percent, progress.label, progress.detail], ['progress', 42, '正在下载更新 42%', '目标版本 v0.2.2']);
  assert.equal(desktopUpdateView({ presentation: { phase: 'verifying' } }).kind, 'busy');
  assert.equal(desktopUpdateView({ presentation: { phase: 'ready', version: '0.2.2' } }).detail, 'v0.2.2 已下载，点击安装并重启');
  assert.equal(desktopUpdateView({ presentation: { phase: 'error', failure: 'tasks-changed' } }).detail, '有新任务开始运行，请重新确认是否停止任务并更新。');
  assert.equal(desktopUpdateView({ failed: true }).kind, 'error');
  assert.equal(desktopUpdateView({ presentation: { phase: 'available' }, opening: true }).kind, 'busy');
});

// 齿轮菜单的第三方分组：只消费公开 sidebar.footer.action，绝不写死 Remote，也不读取内部 entry.component。
async function footerActionsFixture() {
  let plugin;
  const window = { __ModuleLoader__: { load: definition => { plugin = definition.factory(name => {
    if (name === 'react') return { Component: class {} };
    if (name === 'react-dom') return { createPortal: node => node };
    if (name === '@deepseek-ai/dsh-client-store') return { createSnapshotStore: value => ({ getSnapshot: () => value, set: next => { value = next; } }) };
    if (name === '@deepseek-ai/dsh-client-ui-primitives') return {};
    return {};
  }); } }, localStorage: { getItem: () => null }, addEventListener() {}, removeEventListener() {}, innerHeight: 900 };
  const document = {
    body: { getAttribute: () => null, setAttribute() {}, removeAttribute() {} },
    head: { appendChild() {} },
    createElement: () => ({ dataset: {}, remove() {} }),
    documentElement: { hasAttribute: () => false },
    querySelector: () => null, querySelectorAll: () => [],
    activeElement: null, addEventListener() {}, removeEventListener() {}
  };
  const bundle = (await readFile(new URL('../lib/client.js', import.meta.url), 'utf8')).replace('    return module.exports;', 'module.exports.fixture = { footerActionRoot, footerActionPlan, footerActionHasContent, watchFooterActionSlot, createFooterActionPresenter, isInsideMenuTarget, menuFocusItems }; return module.exports;');
  new Script(bundle).runInNewContext({ window, document, console: { warn() {}, error() {} }, queueMicrotask, requestAnimationFrame: () => 1, cancelAnimationFrame() {}, getComputedStyle: () => ({ position: 'static' }) });
  return plugin.fixture;
}

function fakeNode(tagName, attributes = {}, rect = null) {
  const node = {
    tagName: String(tagName).toUpperCase(),
    attributes: new Map(Object.entries(attributes)),
    children: [], parentElement: null, isConnected: true, tabIndex: 0, rect,
    listeners: new Map(),
    style: {
      values: new Map(), priorities: new Map(),
      setProperty(name, value, priority = '') { this.values.set(name, String(value)); this.priorities.set(name, priority); },
      getPropertyValue(name) { return this.values.has(name) ? this.values.get(name) : ''; },
      getPropertyPriority(name) { return this.priorities.get(name) || ''; },
      removeProperty(name) { this.values.delete(name); this.priorities.delete(name); }
    }
  };
  node.getAttribute = name => (node.attributes.has(name) ? node.attributes.get(name) : null);
  node.setAttribute = (name, value) => { node.attributes.set(name, String(value)); };
  node.removeAttribute = name => { node.attributes.delete(name); };
  node.hasAttribute = name => node.attributes.has(name);
  node.appendChild = child => { child.parentElement = node; child.isConnected = true; node.children.push(child); return child; };
  node.removeChild = child => { const index = node.children.indexOf(child); if (index >= 0) node.children.splice(index, 1); child.parentElement = null; child.isConnected = false; return child; };
  node.contains = target => { let current = target; while (current) { if (current === node) return true; current = current.parentElement; } return false; };
  node.closest = selector => { let current = node; while (current) { if (fakeMatches(current, selector)) return current; current = current.parentElement; } return null; };
  node.matches = selector => fakeMatches(node, selector);
  node.querySelectorAll = selector => {
    const found = [];
    const walk = current => { for (const child of current.children) { if (fakeMatches(child, selector)) found.push(child); walk(child); } };
    walk(node);
    return found;
  };
  node.getBoundingClientRect = () => (node.rect ? { ...node.rect } : { left: 12, top: 400, width: 240, height: 120, right: 252, bottom: 520 });
  node.addEventListener = (type, handler) => { if (!node.listeners.has(type)) node.listeners.set(type, new Set()); node.listeners.get(type).add(handler); };
  node.removeEventListener = (type, handler) => { node.listeners.get(type)?.delete(handler); };
  node.dispatch = type => { for (const handler of [...(node.listeners.get(type) || [])]) handler({ type, target: node }); };
  return node;
}
function fakeMatches(node, selector) {
  return String(selector).split(',').some(part => {
    const rule = part.trim();
    if (!rule) return false;
    if (rule.startsWith('.') && !rule.includes('[')) {
      const classes = String(node.getAttribute('class') || '').split(/\s+/);
      return classes.includes(rule.slice(1));
    }
    if (rule.startsWith('[') && rule.endsWith(']')) {
      const inner = rule.slice(1, -1);
      const equal = inner.indexOf('=');
      if (equal < 0) return node.hasAttribute(inner);
      return node.getAttribute(inner.slice(0, equal)) === inner.slice(equal + 1).replace(/^"|"$/g, '');
    }
    if (rule === '*') return true;
    if (rule === 'button') return node.tagName === 'BUTTON';
    if (rule === 'a[href]') return node.tagName === 'A' && node.hasAttribute('href');
    if (rule === 'input') return node.tagName === 'INPUT';
    if (rule === 'select') return node.tagName === 'SELECT';
    if (rule === 'textarea') return node.tagName === 'TEXTAREA';
    return false;
  });
}

test('gear third-party group uses only the public footer slot and no Remote specifics', async () => {
  const bundle = await readFile(new URL('../lib/client.js', import.meta.url), 'utf8');
  assert.equal(bundle.includes('sidebar.footer.action'), true);
  assert.equal(bundle.includes('data-dsc-app-footer'), true);
  assert.equal(bundle.includes('data-dsc-app-footer-clear'), true);
  assert.equal(bundle.includes('dsc-rail-hitblock'), true);
  assert.equal(bundle.includes('var(--dsc-app-footer-max-height'), true);
  assert.equal(bundle.includes('100vh - var(--dsc-app-footer-bottom) - 8px'), true);
  assert.equal(bundle.includes('calc(var(--dsc-app-footer-bottom) - 16px)'), false);
  for (const marker of ['ds-harness-remote', 'dshRemote', 'entry.component']) assert.equal(bundle.includes(marker), false, marker);
});

test('footer group plan stays out of the way with zero entries or drawer layout', async () => {
  const { footerActionPlan } = await footerActionsFixture();
  assert.equal(footerActionPlan({ entries: 0, menuRect: { left: 12, top: 400, width: 240 }, viewportHeight: 900 }), null);
  assert.equal(footerActionPlan({ entries: 2, drawer: true, menuRect: { left: 12, top: 400, width: 240 }, viewportHeight: 900 }), null);
  assert.equal(footerActionPlan({ entries: 2, menuRect: null, viewportHeight: 900 }), null);
  const plan = footerActionPlan({ entries: 2, menuRect: { left: 12, top: 400, width: 240 }, viewportHeight: 900 });
  // maxHeight 必须按“视口高 - 底边距 - 顶部 8px”计算，不能用底边距本身。
  assert.deepEqual([plan.left, plan.width, plan.bottom, plan.maxHeight], [12, 240, 504, 388]);
  const short = footerActionPlan({ entries: 1, menuRect: { left: 12, top: 200, width: 240 }, viewportHeight: 240 });
  assert.deepEqual([short.bottom, short.maxHeight], [44, 188]);
  assert.equal(footerActionPlan({ entries: 2, menuRect: { left: 4, top: 100, width: 0 }, viewportHeight: 900 }), null);
});

test('footer group presenter marks the native footer, restores it and follows dynamic entries', async () => {
  const { footerActionRoot, createFooterActionPresenter } = await footerActionsFixture();
  const sidebar = fakeNode('div', { 'data-slot': 'sidebar' });
  const base = fakeNode('div', { class: 'footArea' });
  sidebar.appendChild(base);
  const host = fakeNode('div', { 'data-keep': 'host' }, { left: 12, right: 252, top: 500, bottom: 620, width: 240, height: 120 });
  base.appendChild(host);
  const slot = fakeNode('div', { 'data-slot': 'sidebar.footer.action' });
  host.appendChild(slot);
  const first = fakeNode('div', { class: 'first' });
  const firstButton = fakeNode('button');
  first.appendChild(firstButton); slot.appendChild(first);
  const rail = fakeNode('nav', { class: 'dsc-independent-rail' }, { left: 0, right: 52, top: 0, bottom: 900, width: 52, height: 900 });
  const topItem = fakeNode('button', { class: 'dsc-rail__item' }, { left: 0, right: 52, top: 20, bottom: 56, width: 52, height: 36 });
  const bottomItem = fakeNode('button', { class: 'dsc-rail__item' }, { left: 0, right: 52, top: 520, bottom: 556, width: 52, height: 36 });
  rail.appendChild(topItem); rail.appendChild(bottomItem);
  let menuRect = { left: 12, top: 400, width: 240, height: 120 };
  let clicks = 0;
  firstButton.addEventListener('click', () => { clicks += 1; });
  const documentRef = { querySelector: selector => (selector.includes('sidebar.footer.action') ? slot : selector === '.dsc-independent-rail' ? rail : null) };
  const root = footerActionRoot(documentRef);
  assert.equal(root.host, host);
  assert.equal(root.base, base);
  host.style.setProperty('--dsc-app-footer-left', '7px');
  let entries = 1, published = [];
  const presenter = createFooterActionPresenter({
    document: documentRef,
    window: { innerHeight: 900 },
    readEntries: () => entries,
    readPanelRect: () => menuRect,
    onRoot: element => published.push(element)
  });
  presenter.sync();
  assert.equal(host.getAttribute('data-dsc-app-footer-host'), '');
  assert.equal(first.getAttribute('data-dsc-app-footer-entry'), '');
  assert.equal(host.style.getPropertyValue('--dsc-app-footer-left'), '12px');
  assert.equal(host.style.getPropertyValue('--dsc-app-footer-width'), '240px');
  assert.equal(host.style.getPropertyValue('--dsc-app-footer-bottom'), '504px');
  assert.equal(host.style.getPropertyValue('--dsc-app-footer-max-height'), '388px');
  assert.equal(firstButton.tabIndex, -1);
  // 宿主收起态只渲染图标：用按钮的无障碍名称补可见标签；出现原生文字后自动撤掉。
  firstButton.setAttribute('aria-label', '远程连接');
  presenter.sync();
  assert.equal(firstButton.getAttribute('data-dsc-app-footer-label'), '远程连接');
  first.textContent = '远程连接';
  presenter.sync();
  assert.equal(firstButton.hasAttribute('data-dsc-app-footer-label'), false);
  first.textContent = '';
  presenter.sync();
  assert.equal(firstButton.getAttribute('data-dsc-app-footer-label'), '远程连接');
  // 与分组竖向重叠的 rail 区段放行；上方按钮保持原样。
  assert.equal(rail.getAttribute('data-dsc-app-footer-clear'), '');
  assert.equal(rail.style.getPropertyValue('--dsc-app-footer-clear-top'), '500px');
  assert.equal(bottomItem.getAttribute('data-dsc-app-footer-clear-item'), '');
  assert.equal(topItem.hasAttribute('data-dsc-app-footer-clear-item'), false);
  // 原生 click handler 仍由第三方节点自持：呈现器不注册、也不代发 click。
  assert.equal(host.listeners.size, 0);
  firstButton.dispatch('click');
  assert.equal(clicks, 1);
  assert.equal(host.getAttribute('data-dsc-app-footer-host'), '');
  // 面板不再与 rail 横向重叠时，rail 放行标记和变量恢复。
  menuRect = { left: 60, top: 400, width: 240, height: 120 };
  presenter.sync();
  assert.equal(rail.hasAttribute('data-dsc-app-footer-clear'), false);
  assert.equal(rail.style.getPropertyValue('--dsc-app-footer-clear-top'), '');
  assert.equal(bottomItem.hasAttribute('data-dsc-app-footer-clear-item'), false);
  menuRect = { left: 12, top: 400, width: 240, height: 120 };
  presenter.sync();
  // 动态新增入口：下一次 sync 标记新节点，旧节点保持。
  const second = fakeNode('div', { class: 'second' });
  second.appendChild(fakeNode('button')); slot.appendChild(second);
  entries = 2;
  presenter.sync();
  assert.equal(second.getAttribute('data-dsc-app-footer-entry'), '');
  assert.equal(first.getAttribute('data-dsc-app-footer-entry'), '');
  // 0 个入口：全部标记和变量恢复，Tab 序列恢复。
  entries = 0;
  presenter.sync();
  assert.equal(host.hasAttribute('data-dsc-app-footer-host'), false);
  assert.equal(first.hasAttribute('data-dsc-app-footer-entry'), false);
  assert.equal(host.style.getPropertyValue('--dsc-app-footer-left'), '7px');
  assert.equal(host.style.getPropertyValue('--dsc-app-footer-max-height'), '');
  assert.equal(firstButton.tabIndex, 0);
  assert.equal(rail.hasAttribute('data-dsc-app-footer-clear'), false);
  assert.equal(published.at(-1), null);
  assert.equal(host.getAttribute('data-keep'), 'host');
  presenter.dispose();
});

test('footer group stays dormant until a registration renders visible content', async () => {
  const { createFooterActionPresenter } = await footerActionsFixture();
  const sidebar = fakeNode('div', { 'data-slot': 'sidebar' });
  const base = fakeNode('div', { class: 'footArea' });
  sidebar.appendChild(base);
  const host = fakeNode('div', { class: 'footerActions' }, { left: 12, right: 252, top: 500, bottom: 620, width: 240, height: 120 });
  base.appendChild(host);
  const slot = fakeNode('div', { 'data-slot': 'sidebar.footer.action' });
  host.appendChild(slot);
  const rail = fakeNode('nav', { class: 'dsc-independent-rail' }, { left: 0, right: 52, top: 0, bottom: 900, width: 52, height: 900 });
  const zero = { left: 0, top: 0, width: 0, height: 0, right: 0, bottom: 0 };
  const buttonRect = { left: 12, right: 252, top: 500, width: 240, height: 36, bottom: 536 };
  const documentRef = {
    querySelector: selector => (selector.includes('sidebar.footer.action') ? slot : selector === '.dsc-independent-rail' ? rail : null)
  };
  let entries = 2;
  const presenter = createFooterActionPresenter({
    document: documentRef,
    window: { innerHeight: 900 },
    readEntries: () => entries,
    readPanelRect: () => ({ left: 12, top: 400, width: 240, height: 120 }),
    onRoot: () => {}
  });

  // Cordis 在无 inventory 时返回 null：注册数仍是 2，但 DOM 没有入口。
  presenter.sync();
  assert.equal(slot.children.length, 0);
  assert.equal(host.hasAttribute('data-dsc-app-footer-host'), false, '空 slot 不应出现分组');
  assert.equal(base.hasAttribute('data-dsc-app-footer-base'), false, '空 slot 不应改写宿主 foot 布局');
  assert.equal(host.style.getPropertyValue('--dsc-app-footer-left'), '');

  // 空包装：React/宿主只留下一层没有按钮、文字和高度的 div。
  const emptyWrap = fakeNode('div', { class: 'empty' }, zero);
  emptyWrap.appendChild(fakeNode('span', {}, zero));
  slot.appendChild(emptyWrap);
  presenter.sync();
  assert.equal(emptyWrap.hasAttribute('data-dsc-app-footer-entry'), false, '空包装不应被标记为入口');
  assert.equal(host.hasAttribute('data-dsc-app-footer-host'), false);

  // 宿主 slot 错误边界：入口渲染崩溃时留下空的 data-slot-error 占位。
  slot.appendChild(fakeNode('div', { 'data-slot-error': 'sidebar.footer.action' }, zero));
  presenter.sync();
  assert.equal(host.hasAttribute('data-dsc-app-footer-host'), false, '错误占位不应产生空白分组');

  // display:none/hidden 的入口：包装有 36px 高，但按钮自身没有矩形。
  const hiddenWrap = fakeNode('div', { class: 'hidden' }, buttonRect);
  const hiddenButton = fakeNode('button', { 'aria-label': '远程连接', hidden: '' }, zero);
  hiddenWrap.appendChild(hiddenButton);
  slot.appendChild(hiddenWrap);
  presenter.sync();
  assert.equal(hiddenButton.hasAttribute('data-dsc-app-footer-entry'), false, '隐藏按钮不应被标记');
  assert.equal(host.hasAttribute('data-dsc-app-footer-host'), false, '隐藏入口不应保留分组');
  hiddenButton.removeAttribute('hidden');
  hiddenButton.ownerDocument = { defaultView: { getComputedStyle: () => ({ display: 'none' }) } };
  presenter.sync();
  assert.equal(host.hasAttribute('data-dsc-app-footer-host'), false, 'CSS display:none 也不应产生分组');

  // 真实按钮出现：分组生效，标签/Tab/原生尺寸约定不变。
  const realWrap = fakeNode('div', { class: 'real' }, buttonRect);
  const realButton = fakeNode('button', { 'aria-label': '远程连接' }, buttonRect);
  realWrap.appendChild(realButton);
  slot.appendChild(realWrap);
  presenter.sync();
  assert.equal(host.hasAttribute('data-dsc-app-footer-host'), true);
  assert.equal(realWrap.getAttribute('data-dsc-app-footer-entry'), '');
  assert.equal(realButton.getAttribute('data-dsc-app-footer-label'), '远程连接');
  assert.equal(realButton.tabIndex, -1);
  assert.equal(host.style.getPropertyValue('--dsc-app-footer-width'), '240px');

  // 宿主祖先在过渡中本来是 visibility:hidden：不能把所有入口误判为空。
  sidebar.style.setProperty('visibility', 'hidden');
  presenter.sync();
  assert.equal(host.hasAttribute('data-dsc-app-footer-host'), true, '祖先 visibility 不应否定已渲染入口');

  // 动态卸载全部入口：注册数不变，分组必须撤销并恢复旧样式值。
  for (const child of [...slot.children]) slot.removeChild(child);
  presenter.sync();
  assert.equal(host.hasAttribute('data-dsc-app-footer-host'), false, '动态卸载后分组应撤销');
  assert.equal(host.style.getPropertyValue('--dsc-app-footer-left'), '');
  assert.equal(host.style.getPropertyValue('--dsc-app-footer-width'), '');
  assert.equal(host.style.getPropertyValue('--dsc-app-footer-max-height'), '');
  presenter.dispose();
});

test('footer group ignores a hidden or zero-size wrapper but accepts a text-only entry', async () => {
  const { createFooterActionPresenter } = await footerActionsFixture();
  const sidebar = fakeNode('div', { 'data-slot': 'sidebar' });
  const base = fakeNode('div', { class: 'footArea' });
  sidebar.appendChild(base);
  const host = fakeNode('div', { class: 'footerActions' }, { left: 12, right: 252, top: 500, bottom: 620, width: 240, height: 120 });
  base.appendChild(host);
  const slot = fakeNode('div', { 'data-slot': 'sidebar.footer.action' });
  host.appendChild(slot);
  const documentRef = { querySelector: selector => (selector.includes('sidebar.footer.action') ? slot : null) };
  const presenter = createFooterActionPresenter({
    document: documentRef,
    window: { innerHeight: 900 },
    readEntries: () => 1,
    readPanelRect: () => ({ left: 12, top: 400, width: 240, height: 120 }),
    onRoot: () => {}
  });
  // 纯文字入口（没有 button）只要自身有矩形仍算可用内容。
  const textEntry = fakeNode('div', { class: 'text' }, { left: 12, right: 252, top: 500, width: 240, height: 36, bottom: 536 });
  textEntry.textContent = '远程连接';
  slot.appendChild(textEntry);
  presenter.sync();
  assert.equal(host.hasAttribute('data-dsc-app-footer-host'), true, '纯文字入口应生效');
  // 但只有尺寸、没有文字和控件的外壳不算内容。
  textEntry.textContent = '';
  presenter.sync();
  assert.equal(host.hasAttribute('data-dsc-app-footer-host'), false, '只有尺寸的空壳不算内容');
  presenter.dispose();
});

test('footer group watches only the slot subtree and release disconnects it', async () => {
  const { watchFooterActionSlot } = await footerActionsFixture();
  const slot = fakeNode('div', { 'data-slot': 'sidebar.footer.action' });
  let current = slot;
  const documentRef = { querySelector: selector => (selector.includes('sidebar.footer.action') ? current : null) };
  const created = [];
  class FakeObserver {
    constructor(callback) { this.callback = callback; this.disconnected = false; created.push(this); }
    observe(target, options) { this.target = target; this.options = options; }
    disconnect() { this.disconnected = true; }
  }
  let scheduled = 0;
  const release = watchFooterActionSlot(() => { scheduled += 1; }, documentRef, FakeObserver);
  assert.equal(created.length, 1);
  assert.equal(created[0].target, slot);
  // 观察选项来自 bundle 的 vm realm，用 JSON 归一化后比较。
  assert.deepEqual(JSON.parse(JSON.stringify(created[0].options)), {
    childList: true, subtree: true, attributes: true,
    attributeFilter: ['style', 'hidden', 'class', 'aria-hidden']
  });
  // 同一 slot 的变化只调度一次同步。
  created[0].callback();
  assert.equal(scheduled, 1);
  assert.equal(created.length, 1);
  // slot 被替换时重新绑定，旧观察器断开。
  current = fakeNode('div', { 'data-slot': 'sidebar.footer.action' });
  // 替换 slot 的 mutation 发生在它的父节点，旧 slot 观察器不会收到通知；
  // 宿主 sidebar 的调度必须主动重新绑定。
  release.refresh();
  assert.equal(scheduled, 1);
  assert.equal(created.length, 2);
  assert.equal(created[0].disconnected, true);
  assert.equal(created[1].target, current);
  release();
  assert.equal(created[1].disconnected, true);
});

test('footer group presenter skips drawer layout instead of clipping the panel', async () => {
  const { createFooterActionPresenter } = await footerActionsFixture();
  const frame = fakeNode('div', { 'data-sidebar-drawer': '' });
  const sidebar = fakeNode('div', { 'data-slot': 'sidebar' });
  frame.appendChild(sidebar);
  const host = fakeNode('div');
  sidebar.appendChild(host);
  const slot = fakeNode('div', { 'data-slot': 'sidebar.footer.action' });
  host.appendChild(slot);
  const documentRef = { querySelector: selector => (selector.includes('sidebar.footer.action') ? slot : null) };
  const presenter = createFooterActionPresenter({
    document: documentRef,
    window: { innerHeight: 900 },
    readEntries: () => 1,
    readPanelRect: () => ({ left: 12, top: 400, width: 240, height: 120 }),
    onRoot: () => {}
  });
  presenter.sync();
  assert.equal(host.hasAttribute('data-dsc-app-footer-host'), false);
  presenter.dispose();
});

test('menu range helpers treat the hosted group as inside and order it before menu items', async () => {
  const { isInsideMenuTarget, menuFocusItems } = await footerActionsFixture();
  const child = { id: 'third-party' };
  const group = { contains: target => target === child, querySelectorAll: () => [{ id: 'third' }] };
  const menu = { contains: target => target === menuChild, querySelectorAll: () => [{ id: 'menu-a' }, { id: 'menu-b' }] };
  const menuChild = { id: 'menu' };
  assert.equal(isInsideMenuTarget(child, menu, [group]), true);
  assert.equal(isInsideMenuTarget({ id: 'outside' }, menu, [group]), false);
  assert.equal(isInsideMenuTarget(child, menu, []), false);
  assert.deepEqual(Array.from(menuFocusItems(menu, [group]), item => item.id), ['third', 'menu-a', 'menu-b']);
});

// 用宿主真实 React 运行时挂载生成 bundle 里的 ModelPicker；目录和选择提交使用本地夹具。
function openModelPickerAsar(filename) {
  const fd = fs.openSync(filename, 'r');
  const head = Buffer.alloc(8);
  fs.readSync(fd, head, 0, 8, 0);
  const headerSize = head.readUInt32LE(4), headerBytes = Buffer.alloc(headerSize);
  fs.readSync(fd, headerBytes, 0, headerSize, 8);
  const header = JSON.parse(headerBytes.subarray(8, 8 + headerBytes.readUInt32LE(4)).toString('utf8'));
  const files = new Map();
  const walk = (node, prefix = '') => {
    for (const [name, item] of Object.entries(node.files || {})) {
      const key = prefix ? `${prefix}/${name}` : name;
      if (item.files) walk(item, key); else files.set(key, item);
    }
  };
  walk(header);
  return {
    files,
    read(key) {
      const item = files.get(key);
      assert.ok(item, `ASAR member not found: ${key}`);
      const bytes = Buffer.alloc(item.size);
      fs.readSync(fd, bytes, 0, item.size, 8 + headerSize + Number(item.offset));
      return bytes;
    },
    close: () => fs.closeSync(fd)
  };
}

test('model picker keeps original effort popup and widens heading hit area', { skip: modelPickerBrowserSkip }, async t => {
  const asar = openModelPickerAsar(asarPath);
  let host, hostCss, vendorCss, indexCss, vendorJs, vendorName;
  try {
    const prefix = 'dsh/node_modules/@deepseek-ai/dsh-web-frontend/dist/assets/';
    const asset = pattern => [...asar.files.keys()].find(key => key.startsWith(prefix) && pattern.test(path.basename(key)));
    const indexJs = asset(/^index-.*\.js$/), indexStyle = asset(/^index-.*\.css$/), vendorStyle = asset(/^vendor-.*\.css$/), vendorScript = asset(/^vendor-.*\.js$/);
    assert.ok(indexJs && indexStyle && vendorStyle && vendorScript, 'host frontend assets must exist');
    host = asar.read(indexJs).toString('utf8');
    const boot = host.match(/(?:const|let|var)\s+([$\w]+)=globalThis\.dshDesktopBoot/);
    const table = host.match(/function ([$\w]+)\(\)\{return\{react:/);
    assert.ok(boot && table, 'host module table must be discoverable');
    host = host.slice(0, boot.index) + `\nwindow.fixtureModules=${table[1]}();`;
    hostCss = asar.read(indexStyle);
    vendorCss = asar.read(vendorStyle);
    vendorJs = asar.read(vendorScript);
    vendorName = path.basename(vendorScript);
  } finally { asar.close(); }

  const bundle = (await readFile(new URL('../lib/client.js', import.meta.url), 'utf8'))
    .replace('    return module.exports;', 'module.exports.fixture = { makeModelPicker, CSS_TEXT }; return module.exports;');
  const cssStart = bundle.indexOf('    const CSS_TEXT = ');
  assert.ok(cssStart >= 0, 'generated client bundle must expose CSS_TEXT');
  const cssLineEnd = bundle.indexOf(';', cssStart);
  assert.ok(cssLineEnd > cssStart, 'generated CSS_TEXT literal must terminate');
  assert.ok(bundle.slice(cssStart, cssLineEnd).length > 100, 'generated CSS_TEXT must not be empty');
  assert.ok(!bundle.includes('.dsc-model-root'), 'generated CSS must not include a root menu');
  assert.ok(bundle.includes('.dsc-reasoning-heading { display: flex; flex-direction: column; align-items: center; gap: 2px; padding: 0 20px 10px; text-align: center; }'), 'generated CSS must keep the original heading style');
  const html = `<!doctype html><html><head><meta charset="utf-8"><link rel="icon" href="data:,"><link rel="stylesheet" href="/host.css"><link rel="stylesheet" href="/vendor.css"></head><body data-dsh-codex-style="fixture" style="margin:0;background:#181818;color:#eee;font:14px/24px 'Segoe UI',sans-serif"><div id="fixture" style="padding:120px 24px"></div><script type="module">
import '/host.js';
window.loaded={};
window.__ModuleLoader__={load:d=>loaded[d.id]=d.factory(Object.assign(id=>{if(!(id in fixtureModules))throw Error('Missing '+id);return fixtureModules[id];},{asset:x=>'/fixture-asset/'+x}))};
await import('/plugin.js');
const React=fixtureModules.react,h=React.createElement,P=loaded['@xinxing1708/dsh-codex-style'].fixture;
const style=document.createElement('style');style.textContent=P.CSS_TEXT;document.head.append(style);
const snapshot={current:{provider:'p',model:'m',reasoningEffort:'max'},groups:[{id:'p',name:'Provider',models:[{id:'m',name:'Test Model',reasoning:{defaultEffort:'medium',efforts:[{id:'low',name:'Low'},{id:'high',name:'High'},{id:'max',name:'Max'}]}},{id:'other',name:'Other Model',reasoning:{defaultEffort:'medium',efforts:[{id:'low',name:'Low'},{id:'max',name:'Max'}]}}]}],failures:[],status:'ready',pending:false,error:null};
const store={value:snapshot,listeners:new Set(),getSnapshot(){return this.value},subscribe(fn){this.listeners.add(fn);return()=>this.listeners.delete(fn)},set(next){this.value=next;for(const fn of this.listeners)fn()}};
const directory={store,load:async()=>{},select:async selection=>{window.__selectCalls=(window.__selectCalls||[]).concat([selection]);store.set({...store.getSnapshot(),current:selection});return {ok:true,value:undefined}}};
const ctx={sessions:{subagentAddress:()=>undefined}};
const ModelPicker=P.makeModelPicker(ctx);
fixtureModules['react-dom/client'].createRoot(document.getElementById('fixture')).render(h(ModelPicker,{sessionId:'s',locked:false,directory}));
window.__directory=directory;window.__store=store;
window.__setSnapshot=patch=>store.set({...snapshot,...patch});
window.ready=true;
</script></body></html>`;
  const routes = new Map([
    ['/', ['text/html', html]],
    ['/host.js', ['text/javascript', host]],
    ['/plugin.js', ['text/javascript', bundle]],
    ['/host.css', ['text/css', hostCss]],
    ['/vendor.css', ['text/css', vendorCss]],
    ['/' + vendorName, ['text/javascript', vendorJs]]
  ]);
  const browser = await chromium.launch({ executablePath: browserPath, headless: true, args: ['--no-proxy-server'] });
  t.after(() => browser.close());
  const page = await browser.newPage({ viewport: { width: 900, height: 760 } });
  page.setDefaultTimeout(5000);
  const errors = [], consoleErrors = [], failedRequests = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => { if (message.type() === 'error') consoleErrors.push(message.text()); });
  page.on('response', response => { if (response.status() >= 400) failedRequests.push(`${response.status()} ${response.url()}`); });
  page.on('requestfailed', request => failedRequests.push(`failed ${request.url()} ${request.failure()?.errorText || ''}`));
  await page.route('**/*', route => {
    const item = routes.get(new URL(route.request().url()).pathname);
    if (!item) return route.fulfill({ status: 404, body: 'not found' });
    return route.fulfill({ status: 200, contentType: item[0], body: item[1] });
  });
  await page.goto('http://model-picker.fixture/');
  try { await page.waitForFunction(() => window.ready === true); }
  catch (error) {
    throw new Error(`model picker fixture did not boot: ${error.message}; page errors: ${errors.join(' | ') || 'none'}; console errors: ${consoleErrors.join(' | ') || 'none'}; failed requests: ${failedRequests.join(' | ') || 'none'}`);
  }
  const selectorTypography = await page.evaluate(() => {
    const trigger = document.querySelector('.dsc-model-trigger');
    const name = trigger?.querySelector('.dsc-model-name');
    const effort = trigger?.querySelector('.dsc-effort-name');
    return [trigger, name, effort].map(element => {
      if (!element) return null;
      const style = getComputedStyle(element);
      return { fontSize: style.fontSize, lineHeight: style.lineHeight };
    });
  });
  assert.deepEqual(selectorTypography, [
    { fontSize: '14px', lineHeight: '22px' },
    { fontSize: '14px', lineHeight: '22px' },
    { fontSize: '14px', lineHeight: '22px' }
  ], 'model trigger and its text children use the 14px/22px plugin baseline');
  await page.locator('.dsc-model-trigger').click();
  await page.waitForSelector('.dsc-reasoning-heading');
  assert.equal(await page.locator('.dsc-model-root').count(), 0, 'no intermediate root menu');
  assert.equal(await page.locator('.dsc-reasoning-heading').evaluate(node => node.tagName), 'DIV', 'original heading container is preserved');
  assert.match(await page.locator('.dsc-reasoning-heading').textContent(), /Max.*Test Model/s, 'heading contains both effort and model name');
  assert.equal(await page.locator('.dsc-reasoning-reset').count(), 1, 'reset remains independent');
  await page.locator('.dsc-reasoning-heading strong', { hasText: 'Max' }).click();
  await page.waitForSelector('.dsc-model-panel');
  assert.equal(await page.locator('.dsc-model-root').count(), 0, 'model list opens directly');
  assert.equal(await page.evaluate(() => (window.__selectCalls || []).length), 0, 'clicking Max only navigates');
  await page.getByRole('menuitemradio', { name: /Other Model/ }).click();
  await page.waitForFunction(() => window.__selectCalls?.length === 1);
  assert.deepEqual(await page.evaluate(() => window.__selectCalls[0]), { provider: 'p', model: 'other', reasoningEffort: 'medium' });
  await page.waitForSelector('.dsc-reasoning-heading');
  await page.locator('.dsc-reasoning-heading strong').click();
  await page.waitForSelector('.dsc-model-panel');
  await page.getByRole('menuitemradio', { name: /Test Model/ }).click();
  await page.waitForFunction(() => window.__selectCalls?.length === 2);
  assert.deepEqual(await page.evaluate(() => window.__selectCalls[1]), { provider: 'p', model: 'm', reasoningEffort: 'medium' });
  await page.waitForSelector('.dsc-reasoning-heading');
  await page.locator('.dsc-reasoning-model').click();
  await page.waitForSelector('.dsc-model-panel');
  assert.deepEqual(errors, [], 'model picker browser fixture has no page errors');
});

test('model picker keeps original missing-model and pending behavior', { skip: modelPickerBrowserSkip }, async t => {
  const asar = openModelPickerAsar(asarPath);
  let host, hostCss, vendorCss, vendorJs, vendorName;
  try {
    const prefix = 'dsh/node_modules/@deepseek-ai/dsh-web-frontend/dist/assets/';
    const asset = pattern => [...asar.files.keys()].find(key => key.startsWith(prefix) && pattern.test(path.basename(key)));
    const indexJs = asset(/^index-.*\.js$/), indexStyle = asset(/^index-.*\.css$/), vendorStyle = asset(/^vendor-.*\.css$/), vendorScript = asset(/^vendor-.*\.js$/);
    assert.ok(indexJs && indexStyle && vendorStyle && vendorScript, 'host frontend assets must exist');
    host = asar.read(indexJs).toString('utf8');
    const boot = host.match(/(?:const|let|var)\s+([$\w]+)=globalThis\.dshDesktopBoot/);
    const table = host.match(/function ([$\w]+)\(\)\{return\{react:/);
    assert.ok(boot && table, 'host module table must be discoverable');
    host = host.slice(0, boot.index) + `\nwindow.fixtureModules=${table[1]}();`;
    hostCss = asar.read(indexStyle);
    vendorCss = asar.read(vendorStyle);
    vendorJs = asar.read(vendorScript);
    vendorName = path.basename(vendorScript);
  } finally { asar.close(); }

  const bundle = (await readFile(new URL('../lib/client.js', import.meta.url), 'utf8'))
    .replace('    return module.exports;', 'module.exports.fixture = { makeModelPicker, CSS_TEXT }; return module.exports;');
  const cssStart = bundle.indexOf('    const CSS_TEXT = ');
  assert.ok(cssStart >= 0, 'generated client bundle must expose CSS_TEXT');
  const cssLineEnd = bundle.indexOf(';', cssStart);
  assert.ok(cssLineEnd > cssStart, 'generated CSS_TEXT literal must terminate');
  assert.ok(bundle.slice(cssStart, cssLineEnd).length > 100, 'generated CSS_TEXT must not be empty');
  const html = `<!doctype html><html><head><meta charset="utf-8"><link rel="icon" href="data:,"><link rel="stylesheet" href="/host.css"><link rel="stylesheet" href="/vendor.css"></head><body data-dsh-codex-style="fixture" style="margin:0;background:#181818;color:#eee;font:14px/24px 'Segoe UI',sans-serif"><div id="fixture" style="padding:120px 24px"></div><script type="module">
import '/host.js';
window.loaded={};
window.__ModuleLoader__={load:d=>loaded[d.id]=d.factory(Object.assign(id=>{if(!(id in fixtureModules))throw Error('Missing '+id);return fixtureModules[id];},{asset:x=>'/fixture-asset/'+x}))};
await import('/plugin.js');
const React=fixtureModules.react,h=React.createElement,P=loaded['@xinxing1708/dsh-codex-style'].fixture;
const style=document.createElement('style');style.textContent=P.CSS_TEXT;document.head.append(style);
const snapshot={current:{provider:'p',model:'m',reasoningEffort:'max'},groups:[{id:'p',name:'Provider',models:[{id:'m',name:'Test Model',reasoning:{defaultEffort:'medium',efforts:[{id:'low',name:'Low'},{id:'high',name:'High'},{id:'max',name:'Max'}]}},{id:'plain',name:'Plain Model'}]}],failures:[],status:'ready',pending:false,error:null};
const store={value:snapshot,listeners:new Set(),getSnapshot(){return this.value},subscribe(fn){this.listeners.add(fn);return()=>this.listeners.delete(fn)},set(next){this.value=next;for(const fn of this.listeners)fn()}};
const directory={store,load:async()=>{},select:async selection=>{window.__selectCalls=(window.__selectCalls||[]).concat([selection]);store.set({...store.getSnapshot(),current:selection});return {ok:true,value:undefined}}};
const ctx={sessions:{subagentAddress:()=>undefined}};
const ModelPicker=P.makeModelPicker(ctx);
fixtureModules['react-dom/client'].createRoot(document.getElementById('fixture')).render(h(ModelPicker,{sessionId:'s',locked:false,directory}));
window.__setSnapshot=patch=>store.set({...snapshot,...patch});
window.ready=true;
</script></body></html>`;
  const routes = new Map([
    ['/', ['text/html', html]],
    ['/host.js', ['text/javascript', host]],
    ['/plugin.js', ['text/javascript', bundle]],
    ['/host.css', ['text/css', hostCss]],
    ['/vendor.css', ['text/css', vendorCss]],
    ['/' + vendorName, ['text/javascript', vendorJs]]
  ]);
  const browser = await chromium.launch({ executablePath: browserPath, headless: true, args: ['--no-proxy-server'] });
  t.after(() => browser.close());
  const page = await browser.newPage({ viewport: { width: 900, height: 760 } });
  page.setDefaultTimeout(5000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.route('**/*', route => {
    const item = routes.get(new URL(route.request().url()).pathname);
    if (!item) return route.fulfill({ status: 404, body: 'not found' });
    return route.fulfill({ status: 200, contentType: item[0], body: item[1] });
  });
  await page.goto('http://model-picker.fixture/');
  await page.waitForFunction(() => window.ready === true);

  await page.setViewportSize({ width: 420, height: 640 });
  await page.evaluate(() => document.body.setAttribute('data-dsc-color-scheme', 'light'));
  await page.locator('.dsc-model-trigger').click();
  await page.waitForSelector('.dsc-reasoning-heading');
  assert.equal(await page.locator('.dsc-reasoning-heading').evaluate(node => node.getBoundingClientRect().right <= window.innerWidth), true, 'effort popup stays inside a narrow viewport');
  assert.equal(await page.locator('.dsc-reasoning-reset').count(), 1, 'reset stays an independent action');
  await page.mouse.click(10, 10);
  await page.waitForSelector('.dsc-reasoning-heading', { state: 'detached' });

  await page.evaluate(() => window.__setSnapshot({ current: null }));
  await page.locator('.dsc-model-trigger').click();
  await page.waitForSelector('.dsc-model-panel');
  assert.equal(await page.locator('.dsc-reasoning-heading').count(), 0, 'missing current model opens the model list directly');
  await page.keyboard.press('Escape');
  await page.waitForSelector('.dsc-model-panel', { state: 'detached' });

  await page.evaluate(() => window.__setSnapshot({ current: { provider: 'p', model: 'plain', reasoningEffort: undefined } }));
  await page.locator('.dsc-model-trigger').click();
  await page.waitForSelector('.dsc-model-panel');
  assert.equal(await page.locator('.dsc-reasoning-heading').count(), 0, 'models without levels open the model list');
  await page.keyboard.press('Escape');
  await page.waitForSelector('.dsc-model-panel', { state: 'detached' });

  await page.evaluate(() => window.__setSnapshot({ pending: true }));
  await page.locator('.dsc-model-trigger').click();
  await page.waitForSelector('.dsc-reasoning-heading');
  await page.locator('.dsc-reasoning-heading strong').dispatchEvent('click');
  assert.equal(await page.locator('.dsc-model-panel').count(), 0, 'pending heading does not switch panes');
  assert.deepEqual(await page.evaluate(() => window.__selectCalls || []), [], 'pending never submits a selection');
  assert.deepEqual(errors, [], 'model picker boundary fixture has no page errors');
});


async function summaryBrowser(t) {
  const asar = openModelPickerAsar(asarPath);
  const routes = new Map();
  try {
    const prefix = 'dsh/node_modules/@deepseek-ai/dsh-web-frontend/dist/assets/';
    const asset = pattern => [...asar.files.keys()].find(key => key.startsWith(prefix) && pattern.test(path.basename(key)));
    const index = asar.read(asset(/^index-.*\.js$/)).toString('utf8');
    const boot = index.match(/(?:const|let|var)\s+([$\w]+)=globalThis\.dshDesktopBoot/);
    const table = index.match(/function ([$\w]+)\(\)\{return\{react:/);
    assert.ok(boot && table, 'host module table must be discoverable');
    const vendor = asset(/^vendor-.*\.js$/);
    routes.set('/host.js', ['text/javascript', index.slice(0, boot.index) + '\nwindow.fixtureModules=' + table[1] + '();']);
    routes.set('/' + path.basename(vendor), ['text/javascript', asar.read(vendor)]);
    routes.set('/host.css', ['text/css', asar.read(asset(/^index-.*\.css$/))]);
    routes.set('/vendor.css', ['text/css', asar.read(asset(/^vendor-.*\.css$/))]);
  } finally { asar.close(); }
  const bundle = (await readFile(new URL('../lib/client.js', import.meta.url), 'utf8')).replace(
    '    return module.exports;',
    'module.exports.fixture = { makeSessionSummaryEntry, createConversationHeaderPresenter, CSS_TEXT, SESSION_SUMMARY_CSS_TEXT, SESSION_SUMMARY_MESSAGES }; return module.exports;'
  );
  const html = `<!doctype html><html lang="zh"><head><meta charset="utf-8"><link rel="icon" href="data:,"><link rel="stylesheet" href="/host.css"><link rel="stylesheet" href="/vendor.css"></head>
<body data-dsh-codex-style="fixture" data-dsc-codex-header="" data-dsc-color-scheme="light"><main id="fixture"></main><script type="module">
import '/host.js';
let plugin;
window.__ModuleLoader__={load:d=>plugin=d.factory(Object.assign(id=>{if(!(id in fixtureModules))throw Error('Missing '+id);return fixtureModules[id];},{asset:x=>'/fixture-asset/'+x}))};
await import('/plugin.js');
const React=fixtureModules.react,h=React.createElement,P=plugin.fixture;
const style=document.createElement('style');style.textContent=P.CSS_TEXT+'\\n'+P.SESSION_SUMMARY_CSS_TEXT;document.head.append(style);
const makeStore=value=>{const listeners=new Set();return {getSnapshot:()=>value,subscribe(fn){listeners.add(fn);return()=>listeners.delete(fn)},set(next){value=next;for(const listener of [...listeners])listener()},count:()=>listeners.size}};
const mounted=makeStore('a'), session=makeStore({openState:'open',historyLoadStatus:'idle'}), list=makeStore({
  projectionsBySession:{a:{state:'ready',values:{subagentCatalog:[{id:'child',mode:'continuable',label:'Poincare'},{id:'remote',mode:'external',name:'Ramanujan'}]}}},
  byId:{child:{projectionValues:{subagentTiming:{lastTurnCompleted:true}}}}
});
const baseNodes=[
  {kind:'user',anchorSeq:1,data:{content:[{type:'file',attachment:{attachmentId:'file',name:'notes.md'}}]}},
  {kind:'tool-call',data:{root:{kind:'tool-result',isError:false,call:{name:'web_search',argsRaw:'{"queries":["dsh"]}'},meta:{truncated:false,sources:[{url:'https://example.org/pub',title:'Research'}]}}}}
];
const chat=makeStore({timeline:{turnOrder:[1],turns:new Map([[1,{data:new Map([['deliverables',{presented:[{path:'reports/report.md',seq:21,index:2}]}]])}]])},nodes:{values:()=>baseNodes}});
const registry=row=>{const entries=[row];return {entries:()=>entries,subscribe:()=>()=>{}}};
const binding={ctx:{},session}, lifetime=new AbortController();
const ctx={
  sidebarRight:{mounted}, on:()=>()=>{},
  sessions:{list,binding:id=>id==='a'?binding:undefined,refreshProjections:async id=>window.refreshes.push(id),
    subagentAddress:id=>id==='child'?{parentSessionId:'a',childSessionId:id,mode:'continuable'}:undefined},
  uiConversation:{views:registry({target:'chat'}),events:registry({kind:'deliverables'}),binding:()=>({target:()=>chat})},
  uiWorkspace:{openSession:address=>window.opened.push(address)},
  conversation:{input:{for:()=>({focus:()=>document.querySelector('[data-composer-input]').focus()}),
    requestDraftInitialization:(active,opts)=>{window.drafts.push([active===binding,opts]);return 'preserved'}}}
};
const Entry=P.makeSessionSummaryEntry(ctx,lifetime.signal);
const t=key=>P.SESSION_SUMMARY_MESSAGES.zh[key], useSessionStatus=read=>read(undefined);
function Fixture(){
  const [selected,setSelected]=React.useState('chat'), [enabled,setEnabled]=React.useState(true), [tabRow,showTabs]=React.useState(true);
  const header=React.useRef(null);
  React.useLayoutEffect(()=>{const presenter=P.createConversationHeaderPresenter({header:header.current,window,document});return ()=>presenter.dispose()},[]);
  window.disable=()=>{lifetime.abort();setEnabled(false)};
  window.replaceTabs=()=>showTabs(false);
  return h(React.Fragment,null,
    h('div',{'data-slot':'conversation.header',style:{display:'contents'}},
      h('header',{ref:header,'data-window-drag':''},
        h('div',{'data-conversation-header-leading':''}),
        h('div',null,h('div',null,h('nav',{'aria-label':'会话层级'},h('span',null,'Current session')),
          h('div',null,h('div',{'data-slot':'conversation.session.header.actions',style:{display:'contents'}}))),
          h('div',null,h('div',{'data-slot':'conversation.session.header.utilities',style:{display:'contents'}},enabled&&h(Entry,{sessionId:'a',t,useSessionStatus}))),
          h('div',{'data-conversation-header-corner':''},h('button',{type:'button','aria-label':'打开右侧边栏'},'□'))),
        tabRow&&h('div',null,h('div',{role:'tablist','data-conversation-tabs':''},
          ...['chat','trajectory'].map((id,i)=>h('button',{type:'button',role:'tab','aria-selected':selected===id,onClick:()=>setSelected(id),key:id},['对话','轨迹'][i]))),
          h('button',{type:'button','aria-haspopup':'menu','aria-label':'更多视图'},'…')))),
    h('div',{'data-conversation-content':'','data-conversation-session':'a'},h('div',{'data-conversation-scroll':''},
      h('div',{'data-composer-seat':''},h('div',{'data-composer-input':'',role:'textbox',contentEditable:true,suppressContentEditableWarning:true},'保留这段草稿')))),
    h('button',{type:'button',id:'outside',style:{position:'fixed',bottom:8,left:8}},'外部按钮'));
}
window.drafts=[];window.refreshes=[];window.opened=[];
window.summarySubscribers=()=>[session.count(),chat.count(),list.count()];
window.addSources=()=>chat.set({...chat.getSnapshot(),nodes:{values:()=>[...baseNodes,...Array.from({length:30},(_,i)=>({
  kind:'steering',anchorSeq:i+10,data:{content:[{type:'file',attachment:{attachmentId:'extra-'+i,name:'extra-'+i+'.txt'}}]}
}))]}});
fixtureModules['react-dom/client'].createRoot(document.getElementById('fixture')).render(h(Fixture));
</script></body></html>`;
  routes.set('/fixture/', ['text/html', html]);
  routes.set('/plugin.js', ['text/javascript', bundle]);
  const browser = await chromium.launch({ executablePath: browserPath, headless: true, args: ['--no-proxy-server'] });
  t.after(() => browser.close());
  const page = await browser.newPage({ viewport: { width: 870, height: 660 } });
  page.setDefaultTimeout(5000);
  const errors = [], requests = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.route('**/*', route => {
    const url = new URL(route.request().url());
    if (url.pathname === '/fixture/api/present.open') {
      requests.push({ method: route.request().method(), params: Object.fromEntries(url.searchParams) });
      return route.fulfill({ status: requests.length === 1 ? 502 : 422 });
    }
    const item = routes.get(url.pathname);
    return item ? route.fulfill({ contentType: item[0], body: item[1] }) : route.fulfill({ status: 404 });
  });
  await page.goto('http://summary.fixture/fixture/');
  const toggle = page.getByRole('button', { name: '会话摘要', exact: true });
  const panel = page.getByRole('dialog', { name: '会话摘要', exact: true });
  await toggle.waitFor({ state: 'visible' }).catch(error => { throw Error(error.message + '; ' + errors.join(' | ')); });
  const waitForPanel = () => panel.waitFor({ state: 'visible' }).catch(error => {
    throw Error(error.message + '; page errors: ' + (errors.join(' | ') || 'none'));
  });
  return { page, toggle, panel, waitForPanel, errors, requests };
}


test('summary popover keeps host tabs and independent keyboard focus', { skip: modelPickerBrowserSkip }, async t => {
  const { page, toggle, panel, waitForPanel, errors } = await summaryBrowser(t);
  const tablist = page.getByRole('tablist');
  assert.equal(await tablist.getByRole('button', { name: '会话摘要' }).count(), 0);
  assert.equal(await tablist.getByRole('tab').count(), 2);
  assert.equal(await toggle.evaluate(button =>
    button.parentElement.querySelector('[data-conversation-tabs]') !== null &&
    button.previousElementSibling?.getAttribute('aria-label') === '更多视图'), true);
  await toggle.focus();
  await page.keyboard.press('Enter');
  await waitForPanel();
  assert.equal(await toggle.getAttribute('aria-expanded'), 'true');
  assert.equal(await toggle.getAttribute('aria-pressed'), 'true');
  assert.equal(await toggle.getAttribute('aria-controls'), await panel.getAttribute('id'));
  assert.equal(await panel.getAttribute('aria-modal'), null);
  assert.ok(Math.abs((await panel.boundingBox()).width - 300) <= 1);
  assert.equal(await tablist.getByRole('tab', { selected: true }).textContent(), '对话');
  assert.deepEqual(await panel.getByRole('heading').allTextContents(), ['输出内容', '子智能体', '来源']);
  assert.equal(await panel.getByRole('button', { name: 'report.md' }).count(), 1);
  assert.equal(await panel.getByRole('button', { name: /Poincare/ }).count(), 1);
  assert.equal(await panel.getByRole('button', { name: /Ramanujan/ }).count(), 0);
  assert.equal(await panel.getByText('notes.md').count(), 1);
  assert.equal(await panel.getByText('网页搜索', { exact: true }).count(), 1);
  await page.waitForFunction(() => document.activeElement?.getAttribute('role') === 'dialog');
  const createOutput = panel.getByRole('button', { name: '创建输出内容', exact: true });
  const output = panel.getByRole('button', { name: 'report.md' });
  await page.keyboard.press('Tab');
  assert.equal(await createOutput.evaluate(node => node === document.activeElement), true);
  await page.keyboard.press('ArrowDown');
  assert.equal(await createOutput.evaluate(node => node === document.activeElement), true, 'dialog must not handle menu arrows');
  await page.keyboard.press('Tab');
  assert.equal(await output.evaluate(node => node === document.activeElement), true);
  await page.keyboard.press('Shift+Tab');
  assert.equal(await createOutput.evaluate(node => node === document.activeElement), true);
  await page.keyboard.press('Escape');
  await panel.waitFor({ state: 'detached' });
  assert.equal(await toggle.evaluate(node => node === document.activeElement), true);
  assert.equal(await toggle.getAttribute('aria-expanded'), 'false');
  assert.equal(await toggle.getAttribute('aria-controls'), null);
  await page.keyboard.press('Space');
  await panel.waitFor({ state: 'visible' });
  const outside = page.getByRole('button', { name: '外部按钮' });
  await outside.click();
  await panel.waitFor({ state: 'detached' });
  assert.equal(await outside.evaluate(node => node === document.activeElement), true);
  await toggle.click();
  await panel.waitFor({ state: 'visible' });
  await page.evaluate(() => window.replaceTabs());
  await panel.waitFor({ state: 'detached' });
  await page.locator('[data-slot="conversation.session.header.utilities"]').getByRole('button', { name: '会话摘要' }).waitFor();
  assert.equal(await toggle.count(), 1, 'only the utilities fallback remains when host removes the tab row');
  assert.deepEqual(errors, []);
});

test('summary shows live loaded sources, keeps native actions and fits a cramped viewport', { skip: modelPickerBrowserSkip }, async t => {
  const { page, toggle, panel, waitForPanel, errors, requests } = await summaryBrowser(t);
  await toggle.click();
  await waitForPanel();
  const output = panel.getByRole('button', { name: 'report.md' });
  await output.click();
  await panel.getByText('打开失败，再次点击重试').waitFor();
  await output.click();
  await panel.getByText('当前宿主不支持原生打开').waitFor();
  assert.equal(await output.isDisabled(), true);
  assert.deepEqual(requests, [0, 1].map(() => ({ method: 'POST', params: { sessionId: 'a', seq: '21', index: '2' } })));
  await panel.getByRole('button', { name: '创建输出内容' }).click();
  await panel.waitFor({ state: 'detached' });
  const composer = page.getByRole('textbox');
  assert.equal(await composer.evaluate(node => node === document.activeElement), true);
  assert.equal(await composer.textContent(), '保留这段草稿');
  const drafts = await page.evaluate(() => window.drafts);
  assert.equal(drafts.length, 1);
  assert.equal(drafts[0][0], true);
  assert.equal(drafts[0][1].whenDraftExists, 'keep');
  await toggle.click();
  await panel.getByRole('button', { name: '前往输入框添加附件' }).click();
  await panel.waitFor({ state: 'detached' });
  assert.equal(await composer.evaluate(node => node === document.activeElement), true);
  assert.deepEqual(await page.evaluate(() => window.drafts), drafts);
  await toggle.click();
  await panel.getByRole('button', { name: /Poincare/ }).click();
  await panel.waitFor({ state: 'detached' });
  assert.deepEqual(await page.evaluate(() => window.opened), [{ parentSessionId: 'a', childSessionId: 'child', mode: 'continuable' }]);
  await toggle.click();
  const lightFill = await panel.evaluate(node => getComputedStyle(node).backgroundColor);
  await page.evaluate(() => { document.body.dataset.dscColorScheme = 'dark'; window.addSources(); });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 290, height: 310 });
  await panel.getByRole('button', { name: '查看全部' }).click();
  await panel.getByRole('heading', { name: '来源详情' }).waitFor();
  assert.equal(await panel.getByRole('button', { name: '返回' }).evaluate(node => node === document.activeElement), true);
  assert.equal(await panel.getByText('extra-29.txt').count(), 1);
  const link = panel.getByRole('link', { name: 'Research' });
  assert.equal(await link.getAttribute('href'), 'https://example.org/pub');
  assert.equal(await link.getAttribute('rel'), 'noopener noreferrer');
  await page.waitForFunction(() => {
    const node = document.querySelector('.dsc-session-summary');
    const rect = node?.getBoundingClientRect();
    return rect && rect.left >= 7 && rect.right <= window.innerWidth - 7 &&
      rect.top >= 7 && rect.bottom <= window.innerHeight - 7 && node.scrollHeight > node.clientHeight;
  });
  assert.equal(await panel.evaluate(node => getComputedStyle(node).animationName), 'none');
  assert.notEqual(await panel.evaluate(node => getComputedStyle(node).backgroundColor), lightFill);
  await panel.getByRole('button', { name: '返回' }).click();
  await panel.getByRole('heading', { name: '来源' }).waitFor();
  assert.equal(await panel.getByRole('button', { name: '查看全部' }).evaluate(node => node === document.activeElement), true);
  await page.evaluate(() => window.disable());
  await panel.waitFor({ state: 'detached' });
  await toggle.waitFor({ state: 'detached' });
  await page.waitForFunction(() => window.summarySubscribers().every(count => count === 0));
  assert.deepEqual(errors, []);
});

test('composer context entries derive the computer and current project', async () => {
  const { composerContextEntries } = await loadClientExports('composerContextEntries');
  const root = { workspaceId: 'default-workspace', title: '默认工作区', path: 'C:/Users' };
  const project = { workspaceId: 'p1', title: '图标包项目移动端', path: 'D:/code/icon-pack' };
  const entries = (workspaces, selectedId) => JSON.parse(JSON.stringify(composerContextEntries(workspaces, selectedId)));

  assert.deepEqual(entries({ items: [root, project] }, 'p1'), [
    { kind: 'root', workspaceId: 'default-workspace', label: '此计算机' },
    { kind: 'project', workspaceId: 'p1', label: '图标包项目移动端' }
  ]);
  assert.deepEqual(entries({ items: [root, project] }, 'default-workspace'), [
    { kind: 'root', workspaceId: 'default-workspace', label: '此计算机' }
  ]);
  assert.deepEqual(entries({ items: [project] }, 'p1'), [
    { kind: 'project', workspaceId: 'p1', label: '图标包项目移动端' }
  ]);
  assert.deepEqual(entries({ items: [root] }, 'missing'), [
    { kind: 'root', workspaceId: 'default-workspace', label: '此计算机' }
  ]);
  assert.deepEqual(entries({ items: [{ workspaceId: 'p2', path: 'D:/code/no-title' }] }, 'p2'), [
    { kind: 'project', workspaceId: 'p2', label: 'D:/code/no-title' }
  ]);
  assert.deepEqual(entries({ items: [] }, 'missing'), []);
});

test('composer context and new chat use verified sprite consumers', async () => {
  const bundle = await readFile(new URL('../lib/client.js', import.meta.url), 'utf8');
  assert.match(bundle, /siteDesktop/);
  assert.match(bundle, /name: 'siteFolder', className: 'dsc-site-icon'/);
  assert.match(bundle, /name: 'siteMore', className: 'dsc-site-icon'/);
  assert.match(bundle, /name: 'siteNewChat', className: 'dsc-site-icon'/);
  assert.match(bundle, /const offset = 4/);
  assert.match(bundle, /box\.top - tip\.height - offset/);
  // The old stroke-drawn imitation glyphs must not return to the context strip.
  assert.doesNotMatch(bundle, /entry\.kind === 'root' \? 'monitor' : 'folder'/);
});

test('danger-full-access permission trigger uses the reference label', async () => {
  const { permissionCopy } = await loadClientExports('permissionCopy');
  assert.equal(permissionCopy({ value: 'danger-full-access', name: 'Full Access' }).title, '完全访问');
  assert.equal(permissionCopy({ value: 'danger-full-access', name: 'Full access' }).title, '完全访问');
  assert.equal(permissionCopy({ value: 'danger-full-access', name: 'Custom Host Name' }).title, 'Custom Host Name');
});
