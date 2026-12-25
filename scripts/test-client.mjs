import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { Script } from 'node:vm';
import { Context, Service } from '@deepseek-ai/cordis';
import { createDsh03Host } from './fixtures/dsh03-host.mjs';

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
const fixtureCompletionId = (sessionId, seq) => 'completion:' + JSON.stringify([sessionId, seq]);

test('DSH 0.3 host closes ASAR resources on construction failure and repeated disposal', {
  skip: !asarPath || !fs.existsSync(asarPath) ? 'set DSH_ASAR to an installed DSH app.asar' : false,
}, async t => {
  const captureAsar = t => {
    const openSync = fs.openSync, closeSync = fs.closeSync;
    let fd, closes = 0;
    t.mock.method(fs, 'openSync', (...args) => {
      const opened = openSync(...args);
      if (args[0] === asarPath) fd = opened;
      return opened;
    });
    t.mock.method(fs, 'closeSync', descriptor => {
      if (descriptor === fd) closes++;
      return closeSync(descriptor);
    });
    t.after(() => {
      if (fd === undefined) return;
      try { closeSync(fd); } catch (error) { if (error.code !== 'EBADF') throw error; }
    });
    return { get fd() { return fd; }, get closes() { return closes; } };
  };
  await t.test('closes a failed ASAR header read', t => {
    const handle = captureAsar(t), error = new Error('fixture header read failed');
    t.mock.method(fs, 'readSync', () => { throw error; });
    assert.throws(() => createDsh03Host(asarPath), caught => caught === error);
    assert.throws(() => fs.fstatSync(handle.fd), { code: 'EBADF' });
    assert.equal(handle.closes, 1);
  });
  await t.test('closes a failed host construction', t => {
    const handle = captureAsar(t);
    assert.throws(() => createDsh03Host(asarPath, { packages: ['@fixture/missing-client-package'] }),
      /DSH client package has no lib\/client\*\.js: @fixture\/missing-client-package/);
    assert.throws(() => fs.fstatSync(handle.fd), { code: 'EBADF' });
    assert.equal(handle.closes, 1);
  });
  await t.test('closes a successful fixture only once', t => {
    const handle = captureAsar(t), fixture = createDsh03Host(asarPath);
    fixture.close();
    assert.equal(fixture.routes.size, 0);
    assert.doesNotThrow(() => fixture.close());
    assert.throws(() => fs.fstatSync(handle.fd), { code: 'EBADF' });
    assert.equal(handle.closes, 1);
  });
});

test('DSH 0.3 host materializes real React and renderer registrations', { skip: modelPickerBrowserSkip }, async t => {
  const fixture = createDsh03Host(asarPath, {
    packages: [
      '@deepseek-ai/dsh-client-ui-slots',
      '@deepseek-ai/dsh-client-ui-renderer',
    ],
  });
  const browser = await chromium.launch({ executablePath: browserPath, headless: true, args: ['--no-proxy-server'] });
  t.after(async () => { await browser.close(); fixture.close(); });
  const page = await browser.newPage();
  const pageErrors = [];
  page.on('pageerror', error => pageErrors.push(error.message));
  page.on('console', message => { if (message.type() === 'error') pageErrors.push(message.text()); });
  await page.route('**/*', route => {
    const item = fixture.routes.get(new URL(route.request().url()).pathname);
    return item ? route.fulfill({ contentType: item[0], body: item[1] }) : route.fulfill({ status: 404, body: '' });
  });
  await page.goto('http://dsh03-host.fixture/');
  try {
    await page.waitForFunction(() => window.__dsh03Ready === true, null, { timeout: 10000 });
  } catch (error) {
    throw new Error(`DSH 0.3 host did not initialize: ${pageErrors.join(' | ')}`, { cause: error });
  }
  const result = await page.evaluate(() => ({
    hostVersion: window.__dsh03System.manifest.release.version,
    react: typeof window.fixtureModules.react?.createElement === 'function',
    renderer: typeof window.fixtureModules['@deepseek-ai/dsh-client-ui-renderer']?.SlotRegistry === 'function',
    slots: typeof window.fixtureModules['@deepseek-ai/dsh-client-ui-slots']?.SlotCore === 'function',
    rendererKeys: Object.keys(window.fixtureModules['@deepseek-ai/dsh-client-ui-renderer'] ?? {}).slice(0, 30),
    slotsKeys: Object.keys(window.fixtureModules['@deepseek-ai/dsh-client-ui-slots'] ?? {}).slice(0, 30),
    contract: window.dsh03Contract?.(),
  }));
  const sourceAsar = openModelPickerAsar(asarPath);
  try {
    const sourceVersion = JSON.parse(sourceAsar.read('dsh/node_modules/@deepseek-ai/dsh-client-modules/package.json').toString('utf8')).version;
    assert.equal(fixture.hostVersion, sourceVersion);
  } finally {
    sourceAsar.close();
  }
  assert.equal(result.hostVersion, fixture.hostVersion);
  assert.equal(result.react, true);
  assert.equal(result.renderer, true);
  assert.equal(result.slots, true, JSON.stringify(result));
  assert.equal(result.contract?.available, true);
  assert.equal(result.contract?.runtime, true);
});

test('DSH 0.3 Loader preserves the real package owner for slot semantics', { skip: modelPickerBrowserSkip }, async t => {
  const packageId = '@deepseek-ai/dsh-client-ui-renderer';
  const fixture = createDsh03Host(asarPath, { packages: [packageId, '@deepseek-ai/dsh-client-ui-chat'] });
  const browser = await chromium.launch({ executablePath: browserPath, headless: true, args: ['--no-proxy-server'] });
  t.after(async () => { await browser.close(); fixture.close(); });
  const page = await browser.newPage();
  const pageErrors = [];
  page.on('pageerror', error => pageErrors.push(error.message));
  page.on('console', message => { if (message.type() === 'error') pageErrors.push(message.text()); });
  await page.route('**/*', route => {
    const item = fixture.routes.get(new URL(route.request().url()).pathname);
    return item ? route.fulfill({ contentType: item[0], body: item[1] }) : route.fulfill({ status: 404, body: '' });
  });
  await page.goto('http://dsh03-owner.fixture/');
  await page.waitForFunction(() => window.__dsh03Ready === true);
  const result = await page.evaluate(async id => {
    const { Context } = window.fixtureModules['@deepseek-ai/cordis'];
    const R = window.fixtureModules.react;
    const { createSnapshotStore: source } = window.fixtureModules['@deepseek-ai/dsh-client-store'];
    const ctx = new Context();
    ctx.reflect.provide('modules', window.__dsh03System);
    const entry = await window.__dsh03Apply(ctx, id);
    const owner = entry.fiber.ctx;
    window.fixtureModules['@deepseek-ai/dsh-client-ui-chat'];
    const absent = source({ key: undefined, ctx: owner, props: {}, hooks: {}, keyedHooks: {} });
    owner.slots.installScope('session', {
      current: absent, bindingSource: () => absent, renderArea: (_binding, props) => props.children,
    });
    const list = 'fixture.semantic.list', hoc = 'fixture.semantic.hoc', factory = 'fixture.semantic.factory';
    owner.slots.register({ name: 'root', children: {
      [list]: { kind: 'list', scope: 'root' }, [hoc]: { kind: 'hoc', scope: 'root' },
    } }, function Root({ renderSlot, renderFactorySlot }) {
      return R.createElement('main', { id: 'semantic-root' },
        renderSlot(list, {}), renderSlot(hoc, {}, { children: R.createElement('span', { 'data-hoc-child': '' }, 'child') }),
        renderFactorySlot(factory, { value: 'factory' }));
    });
    owner.slots.register({ name: list, id: 'semantic-list' }, () => R.createElement('span', { 'data-list-item': '' }, 'list'));
    owner.slots.register({ name: hoc, id: 'semantic-hoc' }, ({ children }) => R.createElement('section', { 'data-hoc-owner': '' }, children));
    owner.slots.registerFactory({ name: factory, scope: 'root' }, ({ value }) =>
      R.createElement('span', { 'data-factory-item': '' }, value));
    window.__dsh03DocumentStyles.dispose();
    owner.uiRenderer.mount(document.getElementById('fixture'));
    await new Promise(resolve => requestAnimationFrame(() => resolve()));
    const root = owner.slots.entries('root').at(-1);
    const listEntry = owner.slots.entries(list).at(-1);
    const hocEntry = owner.slots.entries(hoc).at(-1);
    return {
      packageName: entry.options.name,
      entryName: entry.fiber.entry?.options.name,
      state: entry.fiber.state,
      owners: { root: root?.module, list: listEntry?.module, hoc: hocEntry?.module,
        factory: document.querySelector('[data-factory-item]')?.closest('[data-slot-factory]')?.dataset.plugin },
      semantic: {
        list: document.querySelector('[data-list-item]')?.textContent,
        hoc: document.querySelector('[data-hoc-owner] [data-hoc-child]')?.textContent,
        factory: document.querySelector('[data-factory-item]')?.textContent,
      },
      anchors: {
        outlet: [...document.querySelectorAll('[data-slot]')].some(node => getComputedStyle(node).display === 'contents'),
        item: Boolean(document.querySelector('[data-slot-item][data-plugin]')),
        children: Boolean(document.querySelector('[data-slot-children]')),
        factory: Boolean(document.querySelector('[data-slot-factory]')),
        style: Boolean(document.querySelector('style[data-plugin][data-path]')),
      },
    };
  }, packageId);
  assert.equal(result.packageName, packageId);
  assert.equal(result.entryName, packageId);
  assert.equal(result.state, 2);
  assert.deepEqual(result.owners, { root: packageId, list: packageId, hoc: packageId, factory: packageId });
  assert.deepEqual(result.semantic, { list: 'list', hoc: 'child', factory: 'factory' });
  assert.deepEqual(result.anchors, { outlet: true, item: true, children: true, factory: true, style: true });
  assert.deepEqual(pageErrors, []);
});

test('DSH 0.3 host exposes reasoning helpers through the real registration factory', { skip: modelPickerBrowserSkip }, async t => {
  const fixture = createDsh03Host(asarPath, {
    packages: ['@deepseek-ai/dsh-client-ui-chat'],
    expose: { '@deepseek-ai/dsh-client-ui-chat': 'createFlowMotion,useDisclosure,ReasoningRow,AssistantNodeView' },
  });
  let browser;
  t.after(async () => { try { await browser?.close(); } finally { fixture.close(); } });
  browser = await chromium.launch({ executablePath: browserPath, headless: true, args: ['--no-proxy-server'] });
  const page = await browser.newPage();
  await page.route('**/*', route => {
    const item = fixture.routes.get(new URL(route.request().url()).pathname);
    return item ? route.fulfill({ contentType: item[0], body: item[1] }) : route.fulfill({ status: 404, body: '' });
  });
  await page.goto('http://dsh03-expose.fixture/');
  await page.waitForFunction(() => window.__dsh03Ready === true);
  const result = await page.evaluate(() => {
    const chat = window.fixtureModules['@deepseek-ai/dsh-client-ui-chat'];
    return {
      apply: typeof chat.apply,
      exposed: Object.keys(chat.fixture ?? {}),
      motion: typeof chat.fixture?.createFlowMotion,
      styles: [...document.querySelectorAll('style[data-plugin="@deepseek-ai/dsh-client-ui-chat"][data-path]')]
        .map(node => ({ path: node.dataset.path, length: node.textContent.length })),
    };
  });
  assert.equal(result.apply, 'function', 'public package exports remain intact');
  assert.equal(result.motion, 'function');
  assert.deepEqual(result.exposed, ['createFlowMotion', 'useDisclosure', 'ReasoningRow', 'AssistantNodeView']);
  assert.ok(result.styles.some(style => style.path.endsWith('ChatView.module.css') && style.length > 0),
    'real DocumentStyles installs the materialized chat metadata');
});

// 只向测试暴露指定顶层函数；模块装载仍需完整 bundle，避免复制产品实现。
async function loadClientExports(source, globals = {}, modules = {}) {
  let plugin;
  const store = value => ({ getSnapshot: () => value, set: next => { value = next; } });
  const { window: injectedWindow, ...injectedGlobals } = globals;
  const window = { ...injectedWindow, __ModuleLoader__: { load: definition => {
    plugin = definition.factory(name => {
      if (Object.hasOwn(modules, name)) return modules[name];
      if (name === 'react') return { Component: class {}, createElement };
      if (name === '@deepseek-ai/dsh-client-store') return { createSnapshotStore: store };
      return {};
    });
  } }, localStorage: injectedWindow?.localStorage || { getItem: () => null } };
  const bundle = (await readFile(new URL('../lib/client.js', import.meta.url), 'utf8'))
    .replace('    return module.exports;', `module.exports.fixture = { ${source} }; return module.exports;`);
  new Script(bundle).runInNewContext({ window, URL, URLSearchParams, AbortController, console: { warn() {}, error() {} }, queueMicrotask, ...injectedGlobals });
  return plugin.fixture;
}

async function loadSourceFunction(name) {
  const source = await readFile(new URL('../src/client.js', import.meta.url), 'utf8');
  const functionStart = source.indexOf(`function ${name}(`);
  const start = source.lastIndexOf('async ', functionStart) === functionStart - 6
    ? functionStart - 6 : functionStart;
  if (start === -1) return undefined;
  const open = source.indexOf('{', start);
  let depth = 0;
  let quote = null;
  let escaped = false;
  for (let index = open; index < source.length; index += 1) {
    const character = source[index];
    if (quote) {
      if (escaped) escaped = false;
      else if (character === '\\') escaped = true;
      else if (character === quote) quote = null;
      continue;
    }
    if (character === '\'' || character === '"' || character === '`') { quote = character; continue; }
    if (character === '{') depth += 1;
    else if (character === '}' && --depth === 0) {
      return new Function(`return (${source.slice(start, index + 1)})`)();
    }
  }
  return undefined;
}

test('desktop file action prefers remote.desktopFiles.open', async () => {
  const openDesktopFile = await loadSourceFunction('openDesktopFile');
  assert.equal(typeof openDesktopFile, 'function');
  const calls = [];
  await openDesktopFile({ remote: {
    desktopFiles: { open: async request => { calls.push(['desktop', request]); return { ok: true }; } },
    session: { openWorkspacePath: async request => { calls.push(['legacy', request]); return { ok: true }; } }
  } }, { path: 'C:/project', action: 'reveal', application: 'explorer.exe' }, 'reveal failed');
  assert.deepEqual(calls, [['desktop', { path: 'C:/project', action: 'reveal', application: 'explorer.exe' }]]);
});

test('desktop file action checks direct and late namespaces in the required priority with bound receivers', async () => {
  const openDesktopFile = await loadSourceFunction('openDesktopFile');
  assert.equal(typeof openDesktopFile, 'function');
  const request = { path: 'C:/project', action: 'reveal', application: 'explorer.exe' };
  const scenarios = [
    {
      name: 'direct desktopFiles.open',
      remote: {},
      direct: { desktopFiles: true, session: true },
      provided: {
        'remote.desktopFiles': { label: 'late desktop', open(value) { this.calls.push(this.label); this.request = value; return { ok: true }; } },
        'remote.session': { label: 'late session', openWorkspacePath(value) { this.calls.push(this.label); this.request = value; return { ok: true }; } }
      },
      expected: 'direct desktop'
    },
    {
      name: 'ctx.get desktopFiles.open after a direct namespace without open',
      remote: { desktopFiles: { label: 'direct desktop without method' }, session: { label: 'direct session', openWorkspacePath(value) { this.calls.push(this.label); this.request = value; return { ok: true }; } } },
      direct: { desktopFiles: false, session: true },
      provided: {
        'remote.desktopFiles': { label: 'late desktop', open(value) { this.calls.push(this.label); this.request = value; return { ok: true }; } }
      },
      expected: 'late desktop'
    },
    {
      name: 'direct session.openWorkspacePath after desktop methods are unavailable',
      remote: { desktopFiles: { label: 'direct desktop without method' }, session: { label: 'direct session', openWorkspacePath(value) { this.calls.push(this.label); this.request = value; return { ok: true }; } } },
      direct: { desktopFiles: false, session: true },
      provided: { 'remote.desktopFiles': { label: 'late desktop without method' } },
      expected: 'direct session'
    },
    {
      name: 'ctx.get session.openWorkspacePath after direct session namespace without method',
      remote: { desktopFiles: { label: 'direct desktop without method' }, session: { label: 'direct session without method' } },
      direct: { desktopFiles: false, session: false },
      provided: {
        'remote.desktopFiles': { label: 'late desktop without method' },
        'remote.session': { label: 'late session', openWorkspacePath(value) { this.calls.push(this.label); this.request = value; return { ok: true }; } }
      },
      expected: 'late session'
    }
  ];
  for (const scenario of scenarios) {
    const calls = [];
    const namespaces = Object.fromEntries(Object.entries(scenario.provided).map(([key, namespace]) => {
      namespace.calls = calls;
      return [key, namespace];
    }));
    const directDesktop = { label: 'direct desktop', calls, open(value) { this.calls.push(this.label); this.request = value; return { ok: true }; } };
    const directSession = { label: 'direct session', calls, openWorkspacePath(value) { this.calls.push(this.label); this.request = value; return { ok: true }; } };
    const ctx = {
      remote: {
        ...(scenario.direct.desktopFiles ? { desktopFiles: directDesktop } : scenario.remote.desktopFiles ? { desktopFiles: scenario.remote.desktopFiles } : {}),
        ...(scenario.direct.session ? { session: directSession } : scenario.remote.session ? { session: scenario.remote.session } : {})
      },
      get(key) { return namespaces[key]; }
    };
    await openDesktopFile(ctx, request, 'reveal failed');
    assert.deepEqual(calls, [scenario.expected], scenario.name);
    const selected = scenario.expected === 'direct desktop' ? directDesktop
      : scenario.expected === 'direct session' ? directSession : namespaces[scenario.expected === 'late desktop' ? 'remote.desktopFiles' : 'remote.session'];
    assert.strictEqual(selected.request, request, `${scenario.name} forwards the exact request object`);
  }
});

test('desktop file helpers avoid a throwing legacy getter when desktop capability exists', async () => {
  const request = { path: 'C:/project', action: 'reveal' };
  for (const name of ['openDesktopFile', 'canOpenDesktopFile']) {
    const helper = await loadSourceFunction(name);
    for (const direct of [true, false]) {
      const desktopFiles = { open() { return { ok: true }; } };
      const ctx = {
        remote: {
          desktopFiles: direct ? desktopFiles : {},
          get session() { throw new Error('unnecessary legacy namespace read'); }
        },
        get(key) {
          assert.equal(key, 'remote.desktopFiles', 'no lower-priority namespace is needed');
          assert.equal(direct, false, 'direct desktop capability must avoid ctx.get');
          return desktopFiles;
        }
      };
      const result = await helper(ctx, request, 'reveal failed');
      assert.deepEqual(result, name === 'openDesktopFile' ? { ok: true } : true);
    }
  }
});

test('desktop file helpers fall back when the direct desktopFiles getter requires inject', async () => {
  const request = { path: 'C:/project', action: 'reveal' };
  for (const name of ['openDesktopFile', 'canOpenDesktopFile']) {
    const helper = await loadSourceFunction(name);
    const lookups = [];
    const calls = [];
    const desktopFiles = {
      open(value) {
        assert.strictEqual(this, desktopFiles, `${name} binds the fallback namespace`);
        assert.strictEqual(value, request, `${name} forwards the exact request`);
        calls.push(['desktop', value]);
        return { ok: true };
      }
    };
    const ctx = {
      remote: {
        get desktopFiles() {
          lookups.push('direct.desktopFiles');
          throw new Error('cannot get property "remote.desktopFiles" without inject');
        },
        get session() { lookups.push('direct.session'); throw new Error('unnecessary legacy namespace read'); }
      },
      get(key) {
        lookups.push(key);
        assert.equal(key, 'remote.desktopFiles');
        return desktopFiles;
      }
    };
    const result = await helper(ctx, request, 'reveal failed');
    assert.deepEqual(result, name === 'openDesktopFile' ? { ok: true } : true);
    assert.deepEqual(lookups, ['direct.desktopFiles', 'remote.desktopFiles']);
    assert.deepEqual(calls, name === 'openDesktopFile' ? [['desktop', request]] : []);
  }
});

test('desktop file helpers fall back to session when direct desktop and session getters require inject', async () => {
  const request = { path: 'C:/project', action: 'reveal' };
  for (const name of ['openDesktopFile', 'canOpenDesktopFile']) {
    const helper = await loadSourceFunction(name);
    const lookups = [];
    const calls = [];
    const session = {
      openWorkspacePath(value) {
        assert.strictEqual(this, session, `${name} binds the fallback namespace`);
        assert.strictEqual(value, request, `${name} forwards the exact request`);
        calls.push(['session', value]);
        return { ok: true };
      }
    };
    const ctx = {
      remote: {
        get desktopFiles() {
          lookups.push('direct.desktopFiles');
          throw new Error('cannot get property "remote.desktopFiles" without inject');
        },
        get session() {
          lookups.push('direct.session');
          throw new Error('cannot get property "remote.session" without inject');
        }
      },
      get(key) {
        lookups.push(key);
        return key === 'remote.session' ? session : {};
      }
    };
    const result = await helper(ctx, request, 'reveal failed');
    assert.deepEqual(result, name === 'openDesktopFile' ? { ok: true } : true);
    assert.deepEqual(lookups, ['direct.desktopFiles', 'remote.desktopFiles', 'direct.session', 'remote.session']);
    assert.deepEqual(calls, name === 'openDesktopFile' ? [['session', request]] : []);
  }
});

test('desktop file helpers look up namespaces lazily in exact fallback order', async () => {
  const lookups = ['direct.desktopFiles', 'remote.desktopFiles', 'direct.session', 'remote.session'];
  const request = { path: 'C:/project', action: 'reveal', application: 'explorer.exe' };
  for (const name of ['openDesktopFile', 'canOpenDesktopFile']) {
    const helper = await loadSourceFunction(name);
    for (let selected = 0; selected < lookups.length; selected += 1) {
      const trace = [];
      const namespaces = lookups.map((_key, index) => index === selected ? {
        [index < 2 ? 'open' : 'openWorkspacePath'](value) {
          assert.strictEqual(this, namespaces[index], `${name} binds the selected namespace`);
          assert.strictEqual(value, request, `${name} forwards the exact request`);
          return { ok: true };
        }
      } : {});
      const lookup = index => {
        assert.ok(index <= selected, `${name} must not probe after the selected capability`);
        trace.push(lookups[index]);
        return namespaces[index];
      };
      const ctx = {
        remote: {
          get desktopFiles() { return lookup(0); },
          get session() { return lookup(2); }
        },
        get(key) { return lookup(key === 'remote.desktopFiles' ? 1 : 3); }
      };
      const result = await helper(ctx, request, 'reveal failed');
      assert.deepEqual(result, name === 'openDesktopFile' ? { ok: true } : true);
      assert.deepEqual(trace, lookups.slice(0, selected + 1), `${name} capability ${selected + 1}`);
    }
  }
});

test('desktop file action falls back to remote.session.openWorkspacePath', async () => {
  const openDesktopFile = await loadSourceFunction('openDesktopFile');
  assert.equal(typeof openDesktopFile, 'function');
  const calls = [];
  await openDesktopFile({ remote: {
    session: { openWorkspacePath: async request => { calls.push(request); return { ok: true }; } }
  } }, { path: 'C:/project', action: 'reveal' }, 'reveal failed');
  assert.deepEqual(calls, [{ path: 'C:/project', action: 'reveal' }]);
});

test('desktop file action preserves an endpoint rejected Error object', async () => {
  const openDesktopFile = await loadSourceFunction('openDesktopFile');
  const expected = new Error('permission denied');
  await assert.rejects(
    () => openDesktopFile({ remote: { desktopFiles: { open: async () => { throw expected; } } } },
      { path: 'C:/project', action: 'reveal' }, 'reveal failed'),
    error => error === expected
  );
});

test('desktop file action reports the existing error when both remotes are missing', async () => {
  const openDesktopFile = await loadSourceFunction('openDesktopFile');
  assert.equal(typeof openDesktopFile, 'function');
  await assert.rejects(
    () => openDesktopFile({ remote: {} }, { path: 'C:/project', action: 'reveal' }, '当前宿主不支持在文件管理器中显示文件夹'),
    /当前宿主不支持在文件管理器中显示文件夹/
  );
});

test('desktop file action preserves rejected remote errors', async () => {
  const openDesktopFile = await loadSourceFunction('openDesktopFile');
  await assert.rejects(
    () => openDesktopFile({ remote: { desktopFiles: { open: async () => ({ ok: false, error: { message: 'permission denied' } }) } } },
      { path: 'C:/project', action: 'reveal' }, 'reveal failed'),
    /permission denied/
  );
});

test('legacy project reveal is available only when either desktop file endpoint exists', async () => {
  const canOpenDesktopFile = await loadSourceFunction('canOpenDesktopFile');
  assert.equal(typeof canOpenDesktopFile, 'function');
  assert.equal(canOpenDesktopFile({ remote: { desktopFiles: { open() {} } } }), true);
  assert.equal(canOpenDesktopFile({ remote: { session: { openWorkspacePath() {} } } }), true);
  assert.equal(canOpenDesktopFile({ remote: {} }), false);
});

test('legacy project reveal sees methods on late namespaces when direct namespaces are incomplete', async () => {
  const canOpenDesktopFile = await loadSourceFunction('canOpenDesktopFile');
  assert.equal(typeof canOpenDesktopFile, 'function');
  assert.equal(canOpenDesktopFile({
    remote: { desktopFiles: {}, session: {} },
    get: key => key === 'remote.desktopFiles' ? { open() {} } : undefined
  }), true);
  assert.equal(canOpenDesktopFile({
    remote: { desktopFiles: {}, session: {} },
    get: key => key === 'remote.session' ? { openWorkspacePath() {} } : undefined
  }), true);
  assert.equal(canOpenDesktopFile({
    remote: { desktopFiles: {}, session: {} },
    get: () => ({})
  }), false);
});

test('shared presentation explicitly injects uiSession.sessionStatus', async () => {
  const { apply } = await loadClientExports('apply');
  const injections = [];
  apply({
    inject: (dependencies, callback) => injections.push({ dependencies: [...dependencies], callback }),
    effect() {},
    slots: { inject() {} }
  });
  const registration = injections.find(({ dependencies }) =>
    dependencies.includes('uiSession') && dependencies.includes('workspaces') && dependencies.includes('pluginNavigation'));
  assert.ok(registration, 'shared sidebar/shell scope must be registered through ctx.inject');
  assert.deepEqual(registration.dependencies, [
    'sessions', 'uiSession', 'uiSession.sessionStatus', 'workspaces', 'uiWorkspace', 'layout',
    'shortcuts', 'remote', 'locale', 'pluginNavigation', 'modules'
  ]);
});

test('deliverables: native skin stays in the turn tail', async () => {
  const { CSS_TEXT } = await loadClientExports('CSS_TEXT');
  const tail = 'body[data-dsh-codex-style] [data-slot="conversation.chat.turnTail"] ';
  for (const marker of ['data-changed-files', 'data-presented-file']) {
    const selector = tail + '[' + marker + '] {';
    const start = CSS_TEXT.indexOf(selector);
    assert.notEqual(start, -1, 'missing scoped output card: ' + marker);
    const rule = CSS_TEXT.slice(start, CSS_TEXT.indexOf('}', start));
    assert.match(rule, /border-radius:\s*var\(--cx-radius-xl\)/);
  }
});

test('notification client mount supplies strict codecs for all owner mutations', async () => {
  // The installed Client Gateway rejects src-json for generated Remote inputs,
  // even for a namespace whose Host implementation accepts raw JSON.
  const schemas = [];
  const text = { min() { return this; }, max() { return this; } };
  const { mountNotificationsRemote } = await loadClientExports('mountNotificationsRemote', {}, { zod: {
    z: {
      string: () => text,
      enum: values => ({ enum: values }),
      object: shape => ({ strict: () => {
        const schema = { shape };
        schemas.push(schema);
        return schema;
      } }),
    },
  } });
  const dispose = () => {};
  const result = await mountNotificationsRemote({ remote: {
    $mount(contribution) {
      assert.deepEqual(
        Array.from(contribution.descriptors, descriptor => descriptor.method),
        ['watch', 'markRead', 'markAllRead', 'recordInteraction'],
      );
      const [watch, markRead, markAllRead, recordInteraction] = contribution.descriptors;
      assert.equal(watch.namespace, 'codexStyleNotifications');
      assert.equal(watch.mode, 'stream');
      assert.equal(watch.parameters.length, 0);
      assert.equal(watch.cancellation.parameter, 'signal');
      assert.equal(markAllRead.namespace, watch.namespace);
      assert.equal(markAllRead.mode, undefined);
      assert.equal(markAllRead.parameters.length, 0);
      for (const [descriptor, expected] of [
        [markRead, ['id']],
        [recordInteraction, ['id', 'sessionId', 'kind']],
      ]) {
        assert.equal(descriptor.namespace, watch.namespace);
        assert.equal(descriptor.mode, undefined);
        assert.equal(descriptor.parameters.length, 1);
        const [request] = descriptor.parameters;
        assert.equal(request.name, 'request');
        assert.equal(request.wire, 'request');
        assert.equal(request.source, 'json');
        assert.equal(request.codec.mode, 'strict', 'rc.5 Client Gateway requires a strict input codec');
        assert.match(request.codec.typeSymbol, /#.+/);
        assert.deepEqual(Object.keys(request.codec.create().shape), expected);
      }
      assert.deepEqual(Array.from(schemas[1].shape.kind.enum), ['approval', 'question', 'plan-review', 'other']);
      return Promise.resolve(dispose);
    },
  } });
  assert.equal(result, dispose);
});

test('plugin support credits anthony and links to the current repository', async () => {
  const { PluginSupportSection } = await loadClientExports('PluginSupportSection');
  const pkg = { name: '@anthony/dsh-codex-style' };
  const section = PluginSupportSection({ subject: { kind: 'bundle', pkg } });
  assert.equal(section.type, 'aside');
  const link = section.props.children.find(child => child.type === 'a');
  assert.ok(link);
  assert.equal(link.props.href, 'https://github.com/AnthonyandNancy/dsh-codex-style');
  assert.equal(link.props.target, '_blank');
  assert.equal(link.props.rel, 'noopener noreferrer');
  assert.equal(PluginSupportSection({
    subject: { kind: 'bundle', pkg: { name: '@example/other-plugin' } }
  }), null);
  assert.equal(PluginSupportSection({ subject: { kind: 'row', pkg } }), null);
  assert.equal(PluginSupportSection({}), null);
  assert.equal(link.props.children[0], 'GitHub · DSH-Codex-Style（作者：anthony）');
});

test('workspace view resolves the shadowed native store', async () => {
  const { workspaceViewStore } = await loadClientExports('workspaceViewStore');
  const replacement = { options: { priority: -1 }, store: { create: () => assert.fail('unrelated store') } };
  const nativeStore = {
    getSnapshot: () => ({ groupBy: 'workspace', orderBy: 'updated', archivedFilter: 'default' }),
    subscribe: () => () => {},
    actions: { setArchivedFilter() {}, setGroupBy() {}, setOrderBy() {} }
  };
  const native = {
    options: {},
    locale: 'workspace',
    children: { 'sidebar.workspaces.directoryFlow': { kind: 'single', scope: 'root' } },
    store: { create: () => nativeStore }
  };
  let entries = [replacement, native];
  const ctx = { slots: {
    entries: name => { assert.equal(name, 'sidebar.workspaces'); return entries; },
    entriesOfSlot: () => [replacement]
  } };
  const bound = workspaceViewStore(ctx);
  assert.equal(bound?.ready, true, 'find the native entry even when another entry wins the slot');
  assert.equal(bound.store, nativeStore);
  assert.equal(bound.store.getSnapshot().actions, undefined);

  entries = [replacement];
  assert.equal(workspaceViewStore(ctx).ready, false);
  const { store: _handle, ...legacyNative } = native;
  entries = [replacement, legacyNative];
  assert.equal(workspaceViewStore(ctx).ready, true);
  assert.equal(workspaceViewStore(ctx).store, undefined);

  const { setArchivedFilter: _archive, ...legacyActions } = nativeStore.actions;
  const legacyStore = { ...nativeStore, actions: legacyActions };
  entries = [replacement, { ...native, store: { create: () => legacyStore } }];
  assert.equal(workspaceViewStore(ctx).store, legacyStore, 'an older view can still group and sort');
  entries = [replacement, { ...native, store: { create() { throw new Error('not available'); } } }];
  assert.equal(workspaceViewStore(ctx).ready, false, 'a failed store is not a supported legacy view');
});

test('archived settings registers only the bundle config page', async () => {
  const exports = 'registerArchiveSettings, ArchiveSettingsSection';
  const { registerArchiveSettings, ArchiveSettingsSection } = await loadClientExports(exports, {}, {
    '@deepseek-ai/dsh-client-ui-primitives': { Switch() {} }
  });
  const entries = new Map();
  const ctx = { slots: {
    inject(name, mount) {
      assert.equal(name, 'plugins.bundle.config');
      return mount();
    },
    register({ name, key }, component) {
      assert.equal(name, 'plugins.bundle.config');
      assert.equal(entries.has(key), false);
      entries.set(key, component);
      return () => entries.delete(key);
    }
  } };
  const archiveFallback = {};
  const dispose = registerArchiveSettings(ctx, archiveFallback);
  assert.deepEqual([...entries.keys()], ['@anthony/dsh-codex-style']);
  const render = entries.get('@anthony/dsh-codex-style');
  assert.equal(render({ view: 'summary' }), null);
  const page = render({ view: 'page' });
  assert.equal(page.type, ArchiveSettingsSection);
  assert.equal(page.props.ctx, ctx);
  assert.equal(page.props.archiveFallback, archiveFallback);
  dispose();
  assert.equal(entries.size, 0);
  const withoutSwitch = await loadClientExports('registerArchiveSettings');
  withoutSwitch.registerArchiveSettings(ctx, archiveFallback);
  assert.equal(entries.size, 0, 'a legacy host without Switch must not show an empty configuration section');
});

test('sidebar width seeds the native default without overwriting a drag', async () => {
  const { initializeSidebarWidth } = await loadClientExports('initializeSidebarWidth');
  const listeners = new Set(), writes = [];
  let sidebar = 280;
  const publish = value => {
    sidebar = value;
    for (const listener of listeners) listener();
  };
  const store = {
    getSnapshot: () => ({ layoutInfo: { sidebar } }),
    subscribe: listener => { listeners.add(listener); return () => listeners.delete(listener); },
    actions: { setSidebar: value => { writes.push(value); publish(value); } }
  };
  const ctx = { slots: { entriesOfSlot: name => {
    assert.equal(name, 'root');
    return [{ store: { create: () => store } }];
  } } };

  const dispose = initializeSidebarWidth(ctx);
  assert.deepEqual(writes, [352]);
  publish(310);
  publish(280);
  assert.equal(sidebar, 280, 'dragging back to the native width does not reseed it');
  publish(0);
  publish(280);
  assert.deepEqual(writes, [352, 352]);
  dispose();
  assert.equal(sidebar, 280, 'unload reverts only the plugin-owned default');
  const disposeAfterDrag = initializeSidebarWidth(ctx);
  publish(330);
  disposeAfterDrag();
  assert.equal(sidebar, 330, 'unload preserves the user width');
  assert.equal(listeners.size, 0);
});

test('Todo progress is derived from the current task snapshot', async () => {
  const { progress } = await loadClientExports("progress: typeof deriveTodoProgress === 'function' ? deriveTodoProgress : null");
  assert.equal(typeof progress, 'function', 'bundle must provide the Todo progress projection');
  const derive = (...statuses) => progress(Object.freeze(statuses.map(status => Object.freeze({ status }))));
  assert.equal(progress(undefined), null);
  assert.equal(derive(), null);
  assert.deepEqual({ ...derive('pending', 'in_progress', 'completed', 'completed') }, { step: 2, total: 4, percent: 50 });
  assert.deepEqual({ ...derive('completed', 'pending', 'pending') }, { step: 2, total: 3, percent: 100 / 3 });
  assert.deepEqual({ ...derive('completed', 'completed') }, { step: 2, total: 2, percent: 100 });
  assert.deepEqual({ ...derive('in_progress', 'in_progress', 'pending') }, { step: 1, total: 3, percent: 0 });
});

test('Todo registers a single same-id dock override and leaves Goal and Queue alone on disposal', async t => {
  const { apply, mount } = await loadClientExports("apply, mount: typeof mountCodexTodo === 'function' ? mountCodexTodo : null");
  const injections = [];
  apply({ inject: (dependencies, callback) => injections.push({ dependencies, callback }), effect() {}, slots: { inject() {} } });
  const registration = injections.find(row => row.callback === mount);
  assert.ok(registration, 'main client must inject the Todo presentation');
  assert.deepEqual(Array.from(registration.dependencies), ['slots', 'locale']);

  const ctx = new Context();
  t.after(() => ctx.fiber.dispose());
  const name = 'conversation.input.dock';
  const original = [
    { id: 'todo', order: 0 }, { id: 'todo', order: 0, priority: -7 },
    { id: 'goal', order: 10, priority: -80 }, { id: 'queue', order: 20 }
  ].map(options => ({ options }));
  const entries = new Set(original);
  class Slots extends Service {
    constructor(scope) { super(scope, 'slots'); }
    entries(slot) { assert.equal(slot, name); return [...entries]; }
    inject(slot, callback) { assert.equal(slot, name); return this.ctx.effect(callback); }
    register(options, component) {
      const entry = { options, component }; entries.add(entry);
      return () => entries.delete(entry);
    }
  }
  await ctx.plugin(Slots).await();
  ctx.provide('locale', {});
  const presentation = ctx.inject(registration.dependencies, registration.callback);
  await presentation.await();
  assert.equal(entries.size, original.length + 1);
  const override = [...entries].at(-1);
  assert.deepEqual({ ...override.options }, { name, id: 'todo', order: 0, priority: -8, locale: 'conversation' });
  assert.equal(typeof override.component, 'function');
  assert.deepEqual([...entries].slice(0, original.length), original);
  await presentation.dispose();
  assert.deepEqual([...entries], original);
});

test('Codex queue registration preserves the native fallback', async t => {
  const primitives = Object.fromEntries([
    'Menu', 'InlineEditor', 'Tooltip', 'FileTypeIcon', 'fileSizeText',
    'IconQueueOutlineRegular', 'IconSendOutlineRegular', 'IconTrashOutlineRegular',
    'IconEllipsisOutlineRegular', 'IconEditOutlineRegular', 'IconChevronUpOutlineRegular',
    'IconChevronDownOutlineRegular', 'IconCheckOutlineRegular', 'IconCloseOutlineRegular'
  ].map(key => [key, () => {}]));
  const { apply, mount } = await loadClientExports(
    "apply, mount: typeof mountCodexQueue === 'function' ? mountCodexQueue : null",
    { queueMicrotask }, { '@deepseek-ai/dsh-client-ui-primitives': primitives }
  );
  const injections = [];
  apply({ inject: (dependencies, callback) => injections.push({ dependencies, callback }), effect() {}, slots: { inject() {} } });
  const registration = injections.find(row => row.callback === mount);
  assert.ok(registration, 'main client must inject the Codex queue presentation');
  assert.deepEqual(Array.from(registration.dependencies), ['slots', 'locale']);

  const ctx = new Context();
  t.after(() => ctx.fiber.dispose());
  const name = 'conversation.input.dock';
  const original = [{ id: 'todo', order: 0 }, { id: 'forge', order: 5 }, { id: 'goal', order: 10 }]
    .map(options => ({ options }));
  const entries = new Set(original), listeners = new Set();
  const flush = () => new Promise(setImmediate);
  const publish = () => [...listeners].forEach(listener => listener());
  let registered = 0;
  class Slots extends Service {
    constructor(scope) { super(scope, 'slots'); }
    entries(slot) { assert.equal(slot, name); return [...entries]; }
    inject(slot, start) { assert.equal(slot, name); return this.ctx.effect(start); }
    subscribe(slot, listener) {
      assert.equal(slot, name); listeners.add(listener);
      return () => listeners.delete(listener);
    }
    register({ name: slot, inject, locale, ...options }, component) {
      assert.equal(slot, name);
      const registrant = this.ctx.fiber.name;
      return this.ctx.effect(() => {
        const entry = { options, inject, locale, component, registrant };
        entries.add(entry);
        if (registrant !== 'conversation-queue-dock') registered++;
        publish();
        return () => { entries.delete(entry); publish(); };
      });
    }
  }
  await ctx.plugin(Slots).await();
  ctx.provide('locale', {});

  const presentation = ctx.inject(registration.dependencies, registration.callback);
  await presentation.await();
  await flush();
  assert.deepEqual([...entries], original, 'no native queue yet');

  const injectedSessions = [];
  const inject = sessionId => { injectedSessions.push(sessionId); return { sessionId }; };
  const NativeQueue = () => {};
  const nativeQueue = { name: 'conversation-queue-dock', inject: ['slots'], apply(scope, configuration) {
    scope.slots.register({ name, id: 'queue', order: 20, priority: -7, ...configuration }, NativeQueue);
  } };
  const incompatible = ctx.plugin(nativeQueue, { locale: 'other', inject });
  await incompatible.await();
  await flush();
  assert.equal(registered, 0, 'incompatible native registration is left alone');
  await incompatible.dispose();

  const currentQueue = () => [...entries].filter(entry => entry.options.id === 'queue')
    .sort((a, b) => (a.options.priority ?? 0) - (b.options.priority ?? 0));
  const owner = ctx.plugin(nativeQueue, { locale: 'conversation', inject });
  await owner.await();
  await flush();
  const [winner, native] = currentQueue();
  assert.equal(registered, 1);
  assert.equal(winner.options.id, 'queue');
  assert.equal(winner.options.order, 20);
  assert.ok(winner.options.priority < native.options.priority);
  assert.equal(winner.locale, 'conversation');
  assert.equal(winner.inject, native.inject);
  assert.deepEqual(injectedSessions, [], 'mount must not resolve the selected session');
  assert.equal(winner.inject('session-one').sessionId, 'session-one');
  assert.equal(winner.inject('session-two').sessionId, 'session-two');
  assert.deepEqual([...original, winner].sort((a, b) => a.options.order - b.options.order)
    .map(entry => entry.options.id), ['todo', 'forge', 'goal', 'queue']);

  publish(); publish();
  await flush();
  assert.equal(registered, 1, 'self and redundant notifications do not re-register');
  await owner.dispose();
  await flush();
  assert.deepEqual([...entries], original, 'do not retain an injected factory after native unload');

  const injectReplacement = sessionId => ({ sessionId });
  const replacement = ctx.plugin(nativeQueue, { locale: 'conversation', inject: injectReplacement });
  await replacement.await();
  await flush();
  const [newWinner, newNative] = currentQueue();
  assert.equal(registered, 2);
  assert.equal(newWinner.inject, injectReplacement);
  publish(); // disposal may race a scheduled notification
  await presentation.dispose();
  await flush();
  assert.equal(listeners.size, 0);
  assert.deepEqual([...entries], [...original, newNative]);
});

test('Codex queue rows deduplicate projected and pending submissions', async () => {
  const { derive } = await loadClientExports(
    "derive: typeof getQueueDockRows === 'function' ? getQueueDockRows : null"
  );
  assert.equal(typeof derive, 'function', 'the generated bundle exposes the queue row derivation');
  const row = (id, requestId) => ({ id, source: { kind: 'user', rpcId: requestId } });
  const a = row('row-a', 'A'), b = row('row-b', 'B'), d = { id: 'row-d', source: { kind: 'tool' } };
  const aEcho = { requestId: 'A', placement: 'transcript' };
  const bEcho = { requestId: 'B', placement: 'queued' };
  const cEcho = { requestId: 'C', placement: 'queued' };
  const rows = derive({ 'next-turn': [a, b, d], 'next-step': [row('steered', 'E')] }, [aEcho, bEcho, cEcho]);
  assert.deepEqual(Array.from(rows.queue), [b, d]);
  assert.deepEqual(Array.from(rows.pendingQueue), [cEcho]);
  assert.equal(derive(undefined, []).queue.length, 0);
  assert.equal(derive(undefined, [cEcho]).pendingQueue[0], cEcho);
});

// 加载实际发行 bundle；DOM 呈现另用原生前端隔离检查，这里只验证服务生命周期。
test('composer context derives occupancy from provider projections', async () => {
  const { derive, Ring } = await loadClientExports(
    'derive: typeof deriveComposerOccupancy === "function" ? deriveComposerOccupancy : null, Ring: typeof ComposerContextRing === "function" ? ComposerContextRing : null');
  assert.equal(typeof derive, 'function', 'bundle must provide context occupancy');
  let pressure;
  assert.equal(derive(pressure), null);
  pressure = { projectedTokens: 145000, pressureTokens: 110000, contextWindow: 258000 };
  const reading = derive(pressure);
  assert.deepEqual({ ...reading }, { used: 145000, capacity: 258000, percent: 56 });
  const ring = Ring({ percent: reading.percent });
  assert.equal(ring.type, 'svg');
  assert.equal(ring.props['aria-hidden'], true);
  assert.equal(ring.props.children[1].props.strokeDashoffset, 44);
  assert.ok(!Ring({ percent: null }).props.children[1], 'unavailable reading has no fill');
  assert.equal(derive({ pressureTokens: 0, contextWindow: 128000 }).percent, 0);
  assert.equal(derive({ projectedTokens: 0, pressureTokens: 11, contextWindow: 12 }).percent, 0);
  assert.equal(derive({ pressureTokens: 20, contextWindow: 20 }).percent, 100);
  assert.deepEqual({ ...derive({ pressureTokens: 21, contextWindow: 20 }) }, { used: 21, capacity: 20, percent: 100 });
  for (pressure of [undefined, { pressureTokens: 10 }, { contextWindow: 100 },
    { projectedTokens: NaN, contextWindow: 100 }, { pressureTokens: -1, contextWindow: 100 },
    { pressureTokens: 10, contextWindow: 0 }, { pressureTokens: 10, contextWindow: Infinity }]) {
    assert.equal(derive(pressure), null);
  }
});

test('composer context derives steps, throughput and billing readings from current projections', async () => {
  const { derive } = await loadClientExports('derive: typeof deriveComposerStats === "function" ? deriveComposerStats : null');
  assert.equal(typeof derive, 'function', 'bundle must provide stats derivation');
  const t = (key, values = {}) => ({
    'stats.counts': () => values.turns + ' turns · ' + values.steps + ' steps',
    'stats.speed': () => values.tps + ' tok/s',
    'stats.cache': () => values.percent + '% cache hit',
    'stats.tokens': () => values.count + ' tokens',
    'stats.seconds': () => values.seconds + ' s',
    'stats.minutes': () => values.minutes + ' m ' + values.seconds + ' s',
    'stats.groupSeparator': () => ','
  })[key]();
  const usage = { uncachedInputTokens: 100, cacheReadTokens: 500, cacheWriteTokens: 100, outputTokens: 500 };
  const stats = { turns: 2, steps: 5, llmMs: 3200, toolMs: 61200, ttftSteps: 4, ttftMs: 1000, decodeMs: 1000, decodeTokens: 20 };
  const detailed = derive(stats, usage, 'detailed', t);
  const detailRows = reading => Object.fromEntries(reading.details);
  assert.equal(detailed.activity.value, '2 turns · 5 steps · 20 tok/s');
  assert.deepEqual(detailRows(detailed.activity), {
    'stats.llm': '3.2 s', 'stats.tool': '1 m 1 s', 'stats.ttft': '0.3 s', 'stats.decode': '20 tok/s'
  });
  assert.equal(detailed.usage.value, '1.2K tokens · 71% cache hit');
  assert.equal(detailed.usage.titleValue, '1,200 tokens');
  assert.deepEqual(detailRows(detailed.usage), {
    'stats.cacheLabel': '71%', 'stats.input': '100', 'stats.cacheRead': '500',
    'stats.cacheWrite': '100', 'stats.output': '500'
  });
  const compact = derive(stats, usage, 'compact', t);
  assert.equal(compact.activity.value, '20 tok/s');
  assert.equal(compact.usage.value, '71% cache hit');
  assert.equal(compact.activity.details.length, 0);
  assert.equal(compact.usage.details.length, 0);

  const empty = { uncachedInputTokens: 0, cacheReadTokens: 0, cacheWriteTokens: 0, outputTokens: 0 };
  const cache = reading => detailRows(derive(undefined, { ...empty, ...reading }, 'detailed', t).usage)['stats.cacheLabel'];
  assert.equal(cache({ uncachedInputTokens: 1, cacheReadTokens: 999 }), '99.9%');
  assert.equal(cache({ cacheReadTokens: Number.MAX_SAFE_INTEGER - 1, cacheWriteTokens: 1 }), '99.99999999999999%');
  assert.equal(cache({ cacheReadTokens: 500 }), '100%');
  assert.equal(cache({ uncachedInputTokens: 500 }), '0%');
  assert.equal(cache({ outputTokens: 500 }), undefined);
  assert.equal(derive(undefined, { ...empty, outputTokens: 500 }, 'compact', t).usage, null);
  assert.equal(derive(undefined, empty, 'detailed', t).usage, null);
  for (const bad of [undefined, { cacheReadTokens: 500 }, { ...usage, cacheReadTokens: NaN },
    { ...usage, uncachedInputTokens: -1 }, { ...usage, cacheReadTokens: Number.MAX_SAFE_INTEGER }]) {
    assert.equal(derive(stats, bad, 'detailed', t).usage, null);
  }
  for (const bad of [undefined, { steps: 3 }, { ...stats, turns: -1 }, { ...stats, decodeMs: Infinity }]) {
    assert.equal(derive(bad, usage, 'detailed', t).activity, null);
  }
  const countsOnly = { ...stats, llmMs: 0, toolMs: 0, ttftSteps: 0, decodeMs: 0 };
  assert.equal(derive(countsOnly, usage, 'detailed', t).activity.value, '2 turns · 5 steps');
  assert.equal(derive(countsOnly, usage, 'detailed', t).activity.details.length, 0);
  assert.equal(derive(countsOnly, usage, 'compact', t).activity, null);
  assert.equal(derive({ ...countsOnly, turns: 0, steps: 0 }, usage, 'detailed', t).activity, null);
  assert.deepEqual({ ...derive(stats, usage, 'unknown', t) }, { activity: null, usage: null });
});

test('composer context rejects competing or unrecognized stats registrations before touching layout', async () => {
  const { check } = await loadClientExports('check: typeof composerStatsUncontested === "function" ? composerStatsUncontested : null');
  assert.equal(typeof check, 'function', 'bundle must check the unfolded registrations');
  const dock = 'conversation.composer.dock';
  const inject = () => { assert.fail('native injection must not be called'); };
  const entry = (id, order) => ({
    options: { id, order }, locale: 'chat', inject,
    get component() { assert.fail('the component object is not a source identifier'); }
  });
  const activity = entry('activity', 0), usage = entry('usage', 1);
  const sibling = { options: { id: 'unrelated' } };
  const slots = (all, winners) => ({
    entries(name) { assert.equal(name, dock); return all; },
    entriesOfSlot(name) { assert.equal(name, dock); return winners; }
  });
  assert.equal(check(slots([usage, sibling, activity], [activity, usage, sibling])), true);
  assert.equal(check({}), false);
  assert.equal(check(slots([activity, usage], [activity])), false);
  assert.equal(check(slots([activity, usage], [entry('activity', 0), usage])), false);
  const imitation = entry('activity', 0);
  assert.equal(check(slots([activity, usage, imitation], [imitation, usage])), false);
  assert.equal(check(slots([activity, usage, imitation], [activity, usage])), false);
  for (const patch of [{ children: {} }, { store: {} }, { inject() {} }, { locale: 'other' },
    { options: { id: 'activity', order: 0, priority: -1 } }, { options: { id: 'activity', order: 1 } }]) {
    const changed = { ...patch, options: patch.options ?? activity.options, locale: patch.locale ?? activity.locale,
      inject: patch.inject ?? inject };
    assert.equal(check(slots([changed, usage], [changed, usage])), false);
  }
});

test('composer context registers a session right entry', async t => {
  const { apply, mount } = await loadClientExports(
    'apply, mount: typeof mountComposerContext === "function" ? mountComposerContext : null');
  const injections = [];
  apply({ inject: (dependencies, callback) => injections.push({ dependencies, callback }), effect() {}, slots: { inject() {} } });
  const registration = injections.find(row => row.callback === mount);
  assert.ok(registration, 'main client must install the context entry without a model directory');
  assert.deepEqual(Array.from(registration.dependencies), ['slots', 'locale', 'configForms']);

  const ctx = new Context();
  t.after(() => ctx.fiber.dispose());
  const right = 'conversation.input.right';
  const original = { options: { name: right, id: 'unrelated' } };
  const entries = new Set([original]), dictionaries = new Map();
  class Slots extends Service {
    constructor(scope) { super(scope, 'slots'); }
    inject(name, setup) {
      assert.equal(name, right);
      return this.ctx.effect(setup);
    }
    register(options, component) {
      const entry = { options, component };
      entries.add(entry);
      return () => entries.delete(entry);
    }
  }
  await ctx.plugin(Slots).await();
  ctx.provide('locale', { register(ns, messages) {
    dictionaries.set(ns, messages);
    return () => dictionaries.delete(ns);
  } });
  ctx.provide('configForms', { get(name) {
    assert.equal(name, 'ui-chat');
    return { getSnapshot: () => ({}), subscribe: () => () => {} };
  } });
  const presentation = ctx.inject(registration.dependencies, registration.callback);
  await presentation.await();
  const [first, entry] = entries;
  assert.equal(entries.size, 2);
  assert.equal(first, original);
  const { children, ...options } = entry.options;
  assert.deepEqual(options, { name: right, id: 'codex-style:composer-context', order: 1000, locale: 'codexStyleComposerContext' });
  assert.equal(children, undefined, 'no duplicate stats outlet');
  assert.equal(entry.component({}), null);
  assert.equal(entry.component({ sessionId: 'fixture', useProjection() {} }).props.key, 'fixture');
  const { en, zh } = dictionaries.get(options.locale);
  assert.equal(zh['context.title'], '背景信息窗口');
  assert.equal(en['context.title'], 'Context window');
  assert.deepEqual(Object.keys(en).sort(), Object.keys(zh).sort());
  for (const [language, dictionary] of Object.entries({ en, zh })) {
    assert.deepEqual({ ...dictionary }, JSON.parse(await readFile(new URL('../locale/composer-context/' + language + '.json', import.meta.url), 'utf8')));
  }
  await presentation.dispose();
  assert.deepEqual([...entries], [original]);
  assert.equal(dictionaries.size, 0);
});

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
      if (name === 'react') return {
        Component: class {},
        createElement: (type, props) => ({ type, props }),
        useCallback: fn => fn,
        useSyncExternalStore: (_subscribe, getSnapshot) => getSnapshot()
      };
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
    inventory = [['header', header], ['body', body], ['navigation', navigation]].map(([name, enabled]) => ({ moduleName: '@anthony/dsh-codex-style/' + name, enabled, fiberPhase: enabled ? phase : null }));
    await events.get('plugin-manager/changed')(); await flush();
    for (const fiber of fibers) await fiber.await();
  };
  const state = () => ({ header: attributes.has('data-dsc-codex-header'), body: attributes.has('data-dsc-codex-body'), navigation: attributes.has('data-dsc-codex-navigation'), headerStore: plugin.fixture.headerPresentation.getSnapshot(), styles: styles.size, slots: entries.size });
  await flush();
  return {
    ctx, set, stop: () => ctx.fiber.dispose(), state, beforeInventory, events, dictionaries,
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
      slots: 2 + Number(navigation)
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
  replies[0]({ ok: true, value: { entries: ['header', 'body', 'navigation'].map(name => ({ moduleName: '@anthony/dsh-codex-style/' + name, enabled: true, fiberPhase: 'active' })) } }); await old; await f.flush();
  assert.deepEqual(f.state(), { header: true, body: true, navigation: false, headerStore: true, styles: 2, slots: 2 });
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
    if (name === '@deepseek-ai/dsh-client-ui-primitives') return { Switch() {} };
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
    register: options => { registered.push(options); return () => {}; }
  };
  const ctx = {
    inject: (dependencies, callback) => { injections.push(dependencies); return () => {}; },
    effect: () => () => {}, slots, plugin: () => {}, provide() {}, on: () => () => {}, get: () => undefined
  };
  plugin.apply(ctx);
  await new Promise(setImmediate);
  assert.equal(injections.some(dependencies => dependencies.includes('remote.codexStyleUpdates')), false);
  assert.equal(slotNames.includes('plugins.detail.actions'), false);
  const registeredIds = registered.map(options => options.id);
  assert.equal(registeredIds.includes('codex-style:check-update'), false);
  assert.equal(registeredIds.includes('codex-style:update-notice'), false);
  assert.equal(registeredIds.includes('codex-style:desktop-update'), true);
  assert.equal(registeredIds.filter(id => id === 'codex-style:support').length, 1);
  assert.deepEqual(registered.filter(options => options.name === 'plugins.bundle.config').map(options => options.key),
    ['@anthony/dsh-codex-style']);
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
  const footerStart = bundle.indexOf('\nfunction footerActionRoot(');
  const footerEnd = bundle.indexOf('\nfunction EmptyHero(', footerStart);
  assert.ok(footerStart >= 0 && footerEnd > footerStart, 'generated gear footer module must exist');
  const footer = bundle.slice(footerStart, footerEnd);
  assert.equal(footer.includes('sidebar.footer.action'), true);
  assert.equal(footer.includes('entry.component'), false, 'the gear footer reuses the native footer instead of reading slot entries');
  assert.equal(bundle.includes('data-dsc-app-footer'), true);
  assert.equal(bundle.includes('data-dsc-app-footer-clear'), false);
  assert.equal(bundle.includes('dsc-rail-hitblock'), false);
  assert.equal(bundle.includes('var(--dsc-app-footer-max-height'), true);
  assert.equal(bundle.includes('100vh - var(--dsc-app-footer-bottom) - 8px'), true);
  assert.equal(bundle.includes('calc(var(--dsc-app-footer-bottom) - 16px)'), false);
  for (const marker of ['ds-harness-remote', 'dshRemote']) assert.equal(bundle.includes(marker), false, marker);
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
  assert.equal(footerActionPlan({ entries: 1, menuRect: { left: 48, top: 40, width: 228 }, viewportHeight: 200 }), null);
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
  let menuRect = { left: 12, top: 400, width: 240, height: 120 };
  let clicks = 0;
  firstButton.addEventListener('click', () => { clicks += 1; });
  const documentRef = { querySelector: selector => (selector.includes('sidebar.footer.action') ? slot : null) };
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
  // 原生 click handler 仍由第三方节点自持：呈现器不注册、也不代发 click。
  assert.equal(host.listeners.size, 0);
  firstButton.dispatch('click');
  assert.equal(clicks, 1);
  assert.equal(host.getAttribute('data-dsc-app-footer-host'), '');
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
  const zero = { left: 0, top: 0, width: 0, height: 0, right: 0, bottom: 0 };
  const buttonRect = { left: 12, right: 252, top: 500, width: 240, height: 36, bottom: 536 };
  const documentRef = {
    querySelector: selector => (selector.includes('sidebar.footer.action') ? slot : null)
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

// 基线和新入口都挂真实 InputBar/Chat/SlotRegistry；会话与设置走隔离的内存快照。
async function bootComposerContextFixture(styledModel = false) {
  const modules = window.fixtureModules, loaded = new Map();
  window.__ModuleLoader__ = { load: ({ id, factory }) => {
    loaded.set(id, factory(name => {
      if (loaded.has(name)) return loaded.get(name);
      const value = modules[name];
      if (value === undefined) throw Error('Missing ' + name);
      return value;
    }, { asset: name => '/assets/' + name }));
  } };
  await import('/plugin.js');
  const P = loaded.get('@anthony/dsh-codex-style').fixture;
  const style = document.createElement('style');
  style.textContent = P.CSS_TEXT;
  document.head.append(style);
  window.composerProjectionStop = P.mountComposerDomProjection?.();
  const { Context } = modules['@deepseek-ai/cordis'];
  const R = modules.react, h = R.createElement;
  const { createSnapshotStore: source } = modules['@deepseek-ai/dsh-client-store'];
  const rootContext = new Context(), noop = () => {};
  rootContext.reflect.provide('modules', window.__dsh03System);
  const rendererEntry = await window.__dsh03Apply(rootContext, '@deepseek-ai/dsh-client-ui-renderer');
  const ctx = rendererEntry.fiber.ctx;
  const InputBar = modules['@deepseek-ai/dsh-client-ui-conversation'].fixture.InputBar;
  const chatModule = modules['@deepseek-ai/dsh-client-ui-chat'];
  const dictionaries = new Map(), locale = source({ revision: 0, active: 'en' });
  const t = ns => (key, params) => {
    const dictionary = dictionaries.get(ns);
    const lang = locale.getSnapshot().active;
    return (dictionary?.[lang]?.[key] ?? dictionary?.en?.[key] ?? key)
      .replace(/\{(\w+)\}/g, (_, name) => String(params?.[name] ?? ''));
  };
  const localeFace = Object.assign({
    bind: t, getSnapshot: locale.getSnapshot, subscribe: locale.subscribe,
    register(ns, dictionary) {
      dictionaries.set(ns, dictionary);
      return () => dictionaries.delete(ns);
    }
  });
  ctx.slots.installLocale(localeFace);
  ctx.reflect.provide('locale', localeFace);
  const registry = { register: noop, registerFallback: noop };
  ctx.reflect.provide('uiConversation', { events: registry, views: registry, groups: registry });
  ctx.reflect.provide('uiSession', { provide: noop });
  const config = source({ value: { performanceUsage: 'detailed' } });
  ctx.reflect.provide('configForms', { get(name) {
    if (name !== 'ui-chat') throw Error('Unexpected settings namespace: ' + name);
    return config;
  } });
  ctx.reflect.provide('connection', { state: source({}) });

  const draft = source({ draft: '', attachmentIds: [], queue: [], phase: 'plain' });
  const chat = source({ legacy: { nodes: [] } });
  const sample = { projectedTokens: 145000, pressureTokens: 110000, contextWindow: 258000 };
  const usage = { requests: 3, uncachedInputTokens: 100, cacheReadTokens: 500, cacheWriteTokens: 100, outputTokens: 140 };
  const projections = {
    contextPressure: source(sample), contextBreakdown: source({ systemTokens: 1000, toolsTokens: 2000, messageTokens: 142000 }),
    sessionStats: source({ turns: 2, steps: 5, llmMs: 3200, toolMs: 123, ttftSteps: 4, ttftMs: 250, decodeMs: 1000, decodeTokens: 20 }),
    tokenUsage: source(usage)
  };
  const empty = source(undefined), none = source({}), idle = source(false), two = source(false);
  function binding(id) {
    return {
      key: id, ctx, props: { sessionId: id, useAccess: () => true,
        useMobile: () => false, useDocumentPortal: () => ({ children }) => children },
      hooks: {
        session: source({ promptError: null, running: false, openState: 'closed', pendingSubmissions: [], subagent: null, removed: false }),
        chat, input: id === undefined ? empty : draft, notices: empty, busyEnter: source('steer'),
        stopShortcut: source([]), fileUploads: none, lexicon: none, menuLauncher: idle
      },
      keyedHooks: { projection: key => (id === undefined ? empty : projections[key] ?? empty) }
    };
  }
  const current = source(binding('fixture'));
  ctx.slots.installScope('session', { current, bindingSource: () => current, renderArea: (_binding, props) => props.children });
  const list = { kind: 'list', scope: 'session' }, single = { kind: 'single', scope: 'session' };
  const bar = 'conversation.composer.bar', dock = 'conversation.composer.dock';
  ctx.slots.register({ name: 'root', children: { [bar]: { kind: 'single', scope: 'session-maybe' } } },
    function FixtureRoot({ renderSlot }) {
      const showTwo = R.useSyncExternalStore(two.subscribe, two.getSnapshot);
      return h(R.Fragment, null,
        h('div', { id: 'composer-one', style: { position: 'absolute', left: 20, right: 20, bottom: 30 } }, renderSlot(bar, {})),
        showTwo && h('div', { id: 'composer-two', style: { position: 'absolute', left: 20, right: 20, top: 110 } }, renderSlot(bar, {})));
    });
  ctx.slots.register({ name: bar, children: {
    'conversation.input.attachments': { kind: 'single', scope: 'session-maybe' },
    'conversation.input.overlay': list, 'conversation.input.permission': single,
    'conversation.input.plan': single, 'conversation.input.left': list, 'conversation.input.right': list,
    'conversation.input.model': single, 'conversation.input.activity': single, [dock]: list,
    'conversation.input.placeholder': { kind: 'chain', scope: 'session' }
  }, inject: () => ({
    t: t('conversation'), inputActions: { pruneAttachments: noop }, keyboard: { editor: null, bindFilePicker: () => noop },
    registerFileIntake: () => noop, variant: 'composer'
  }) }, InputBar);
  const model = source('Fixture Model');
  ctx.slots.register({ name: 'conversation.input.model' }, styledModel ? function StyledModel() {
    const name = R.useSyncExternalStore(model.subscribe, model.getSnapshot);
    return h('div', { className: 'dsc-ui dsc-model' },
      h('button', { type: 'button', className: 'dsc-pill dsc-model-trigger', 'data-fixture-model': '' },
        h('span', { className: 'dsc-model-name' }, name),
        h('span', { className: 'dsc-effort-name' }, 'High'),
        h('svg', { width: 12, height: 12, viewBox: '0 0 12 12', 'aria-hidden': true },
          h('path', { d: 'M3 5l3 3 3-3', fill: 'none', stroke: 'currentColor' }))));
  } : () => h('button', { type: 'button', 'data-fixture-model': '' }, 'Fixture Model'));
  ctx.slots.register({ name: 'conversation.input.activity' }, function FixtureActivity({ onActiveChange }) {
    const [active, setActive] = R.useState(false);
    return h('button', { type: 'button', 'data-fixture-activity': '', onClick: () => {
      setActive(!active); onActiveChange(!active);
    } }, 'Activity');
  });
  const native = ctx.plugin({
    name: '@deepseek-ai/dsh-client-ui-chat',
    inject: ['slots', 'uiConversation', 'uiSession', 'locale', 'configForms', 'connection'],
    apply: chatModule.apply
  });
  await native.await();
  ctx.uiRenderer.mount(document.getElementById('app'));
  let plugin, extra, shadow, rightExtra;
  window.fixture = {
    ...(styledModel && {
      setModelName: value => model.set(value),
      extraRight(enabled) {
        if (!enabled) return rightExtra?.();
        rightExtra = ctx.slots.register({ name: 'conversation.input.right', id: 'foreign', order: 0 },
          () => h('button', { type: 'button', 'data-fixture-right-extra': '' }, 'Other control'));
      }
    }),
    async mount() {
      plugin = ctx.plugin({ name: 'fixture-context-ring', inject: ['slots', 'locale', 'configForms'], apply: P.mountComposerContext });
      await plugin.await();
    },
    unmount: () => plugin.dispose(),
    setProjection: (key, value) => projections[key].set(value),
    setMode: performanceUsage => config.set({ value: { performanceUsage } }),
    setLanguage: active => locale.set({ active, revision: locale.getSnapshot().revision + 1 }),
    setChatNodes: nodes => chat.set({ legacy: { nodes } }),
    setSession: id => current.set(binding(id)), setTwo: value => two.set(value),
    extra(enabled) {
      if (!enabled) return extra?.();
      extra = ctx.slots.register({ name: dock, id: 'foreign' }, () => h('span', { 'data-fixture-foreign': '' }, 'Other dock contribution'));
    },
    shadow(priority) {
      if (priority == null) return shadow?.();
      const native = ctx.slots.entries(dock).find(entry => entry.options.id === 'usage');
      shadow = ctx.slots.register({ name: dock, id: 'usage', order: 1, priority, locale: 'chat', inject: native.inject },
        () => h('span', { 'data-composer-stat': 'usage', 'data-fixture-shadow': '' }, 'Other usage'));
    }
  };
}

async function composerContextBrowser(t, { styledModel = false } = {}) {
  const fixture = createDsh03Host(asarPath, {
    packages: ['@deepseek-ai/dsh-client-ui-conversation', '@deepseek-ai/dsh-client-ui-chat'],
    expose: { '@deepseek-ai/dsh-client-ui-conversation': 'InputBar' },
  });
  const routes = fixture.routes;
  // Run the actual scoped source without rebuilding lib/client.js. Keep the rest
  // of the plugin factory intact, including the popup and shared React helpers.
  const composerSource = await readFile(new URL('../src/composer-context.js', import.meta.url), 'utf8');
  const css = (await readFile(new URL('../assets/tokens.css', import.meta.url), 'utf8')) + '\n' +
    (await readFile(new URL('../src/style.css', import.meta.url), 'utf8'));
  let plugin = await readFile(new URL('../lib/client.js', import.meta.url), 'utf8');
  const start = plugin.indexOf("const COMPOSER_CONTEXT_LOCALE = '");
  const end = plugin.indexOf('// 页面前进后退', start);
  assert.ok(start >= 0 && end > start, 'composer source seam must be present');
  plugin = plugin.slice(0, start) + composerSource + '\n' + plugin.slice(end);
  plugin = plugin.replace(/^    const CSS_TEXT = .*;$/m, () => '    const CSS_TEXT = ' + JSON.stringify(css) + ';')
    .replace('    return module.exports;', 'module.exports.fixture = { mountComposerContext, composerContextLayout, composerContextTargets, mountComposerDomProjection: typeof mountComposerDomProjection === "function" ? mountComposerDomProjection : null, CSS_TEXT }; return module.exports;');
  routes.set('/plugin.js', ['text/javascript', plugin]);
  routes.set('/seat.js', ['text/javascript', "import '/host.js';\nawait (" + bootComposerContextFixture.toString() + ')(' + styledModel + ');']);
  routes.set('/', ['text/html', '<!doctype html><html><head><meta charset="utf-8"><link rel="icon" href="data:,"><link rel="stylesheet" href="/host.css"></head><body data-dsh-codex-style="fixture" data-dsc-color-scheme="light"><main id="app"></main><button type="button" id="outside" style="position:fixed;top:5px;left:5px">Outside</button><script type="module" src="/seat.js"></script></body></html>']);
  const browser = await chromium.launch({ executablePath: browserPath, headless: true, args: ['--no-proxy-server'] });
  t.after(async () => { await browser.close(); fixture.close(); });
  const page = await browser.newPage({ viewport: { width: 890, height: 750 }, timezoneId: 'Asia/Singapore', hasTouch: true });
  page.setDefaultTimeout(12000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => { if (message.type() === 'error') errors.push('console: ' + message.text()); });
  await page.route('**/*', request => {
    const item = routes.get(new URL(request.request().url()).pathname);
    return item ? request.fulfill({ contentType: item[0], body: item[1] }) : request.abort();
  });
  await page.goto('http://composer-context.fixture/');
  try { await page.waitForFunction(() => Boolean(window.fixture)); }
  catch (error) { throw new Error('Host fixture did not load: ' + errors.join(' | '), { cause: error }); }
  return { page, errors };
}

const contextRingSelector = '[data-dsc-composer-context-trigger]';
const nativeStatSelector = '[data-composer-stat]';
const nativeMeterSelector = '[data-composer-dock] > span[style*="--dsh-context-"]';

for (const sibling of ['right', 'card']) {
  test('composer context observes existing blank text becoming an entity after ' + sibling, { skip: modelPickerBrowserSkip }, async t => {
    const { page, errors } = await composerContextBrowser(t);
    const ring = page.locator(contextRingSelector), stats = page.locator(nativeStatSelector);
    await stats.first().waitFor();
    await page.evaluate(() => window.fixture.mount());
    await ring.waitFor();
    await page.evaluate(location => {
      const anchor = document.querySelector(location === 'right'
        ? '[data-slot="conversation.input.right"]' : '[data-composer-card]');
      window.mutableTextSibling = document.createTextNode('   ');
      anchor.after(window.mutableTextSibling);
    }, sibling);
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    await ring.waitFor();
    await stats.first().waitFor({ state: 'hidden' });
    assert.equal(await page.locator('[data-dsc-context-retired]').count(), 3);
    await page.evaluate(() => { window.mutableTextSibling.data = 'Unknown composer contribution'; });
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    assert.deepEqual(errors, []);
    assert.equal(await ring.isVisible(), false, 'changing the same text node must release without resize or child insertion');
    await stats.first().waitFor();
    assert.equal(await page.locator('[data-dsc-context-retired], [data-dsc-context-empty]').count(), 0);
    assert.equal(await page.locator(nativeMeterSelector).isVisible(), true);
    await page.evaluate(() => { window.mutableTextSibling.data = '   '; });
    await ring.waitFor();
    await stats.first().waitFor({ state: 'hidden' });
    await page.evaluate(() => window.mutableTextSibling.remove());
    await ring.waitFor();
    assert.deepEqual(errors, []);
  });

  test('composer context releases safely for an unknown text sibling after ' + sibling, { skip: modelPickerBrowserSkip }, async t => {
    const { page, errors } = await composerContextBrowser(t);
    const ring = page.locator(contextRingSelector), stats = page.locator(nativeStatSelector);
    await stats.first().waitFor();
    await page.evaluate(() => window.fixture.mount());
    await ring.waitFor();
    await stats.first().waitFor({ state: 'hidden' });
    await page.evaluate(location => {
      const anchor = document.querySelector(location === 'right'
        ? '[data-slot="conversation.input.right"]' : '[data-composer-card]');
      const text = document.createTextNode('Unknown composer contribution');
      anchor.after(text); window.unknownTextSibling = text;
    }, sibling);
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    assert.deepEqual(errors, [], 'unknown text must not throw in takeover observers');
    await ring.waitFor({ state: 'hidden' });
    await stats.first().waitFor();
    assert.equal(await stats.count(), 2);
    assert.equal(await page.locator('[data-dsc-context-retired], [data-dsc-context-empty]').count(), 0);
    assert.equal(await page.locator(nativeMeterSelector).isVisible(), true);
    await page.evaluate(() => window.unknownTextSibling.remove());
    await ring.waitFor();
    await stats.first().waitFor({ state: 'hidden' });
    assert.deepEqual(errors, []);
  });
}

test('composer context observes known root wrapper attribute withdrawal without resize', { skip: modelPickerBrowserSkip }, async t => {
  const { page, errors } = await composerContextBrowser(t);
  const ring = page.locator(contextRingSelector), stats = page.locator(nativeStatSelector);
  await stats.first().waitFor();
  await page.evaluate(() => {
    const card = document.querySelector('[data-composer-card]');
    const wrapper = document.createElement('div');
    wrapper.setAttribute('data-slot-item', ''); wrapper.style.display = 'contents';
    card.before(wrapper); wrapper.append(card); window.cardWrapper = wrapper;
  });
  await page.evaluate(() => window.fixture.mount());
  await ring.waitFor();
  await stats.first().waitFor({ state: 'hidden' });
  await page.evaluate(() => { window.cardWrapper.removeAttribute('data-slot-item'); });
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  assert.deepEqual(errors, []);
  assert.equal(await ring.isVisible(), false, 'known-to-unknown attribute change must release without a viewport resize');
  await stats.first().waitFor();
  assert.equal(await page.locator('[data-dsc-context-retired], [data-dsc-context-empty]').count(), 0);
  await page.evaluate(() => { window.cardWrapper.setAttribute('data-slot-item', ''); });
  await ring.waitFor();
  await stats.first().waitFor({ state: 'hidden' });
  await page.evaluate(() => { window.cardWrapper.replaceWith(...window.cardWrapper.childNodes); });
  await ring.waitFor();
  assert.deepEqual(errors, []);
});

test('composer context crosses nested known wrappers and rejects unknown entity parents', { skip: modelPickerBrowserSkip }, async t => {
  const { page, errors } = await composerContextBrowser(t);
  const ring = page.locator(contextRingSelector), native = page.locator('[data-composer-stat="usage"]');
  await native.waitFor();
  assert.equal(await native.evaluate(node => node.parentElement.hasAttribute('data-slot-item')), true);
  assert.equal(await native.evaluate(node => node.closest('[data-slot-item]').dataset.plugin), '@deepseek-ai/dsh-client-ui-renderer');
  await page.evaluate(() => window.fixture.mount());
  await ring.waitFor();
  assert.equal(await ring.evaluate(node => node.parentElement.hasAttribute('data-slot-item')), true);
  await page.evaluate(() => {
    const trigger = document.querySelector('[data-dsc-composer-context-trigger]');
    const stats = [...document.querySelectorAll('[data-composer-stat]')];
    window.knownWrappers = [trigger, ...stats].map(node => {
      const wrapper = document.createElement('div');
      wrapper.setAttribute('data-slot-children', ''); wrapper.style.display = 'contents';
      node.before(wrapper); wrapper.append(node); return wrapper;
    });
  });
  await ring.waitFor();
  await native.waitFor({ state: 'hidden' });
  assert.equal(await page.locator('[data-composer-dock]').boundingBox(), null);
  await page.evaluate(() => {
    const node = document.querySelector('[data-dsc-composer-context-trigger]');
    const wrapper = document.createElement('div'); wrapper.dataset.fixtureUnknown = ''; wrapper.style.display = 'contents';
    node.before(wrapper); wrapper.append(node); window.unknownWrapper = wrapper;
  });
  await native.waitFor();
  assert.equal(await ring.isVisible(), false, 'display: contents alone never authorizes an unknown wrapper');
  assert.equal(await page.locator('[data-dsc-context-retired]').count(), 0);
  await page.evaluate(() => { window.unknownWrapper.replaceWith(...window.unknownWrapper.childNodes); });
  await ring.waitFor();
  await native.waitFor({ state: 'hidden' });
  await page.evaluate(() => {
    for (const wrapper of window.knownWrappers) wrapper.replaceWith(...wrapper.childNodes);
  });
  await ring.waitFor();
  await page.evaluate(() => window.fixture.unmount());
  await ring.waitFor({ state: 'detached' });
  await native.waitFor();
  assert.equal(await page.locator('[data-dsc-context-retired], [data-dsc-context-empty]').count(), 0);
  await page.evaluate(() => window.fixture.mount());
  await ring.waitFor();
  await native.waitFor({ state: 'hidden' });
  assert.deepEqual(errors, []);
});

test('composer context opens preview, summary and projected details from one ring', { skip: modelPickerBrowserSkip }, async t => {
  const { page, errors } = await composerContextBrowser(t);
  const dock = page.locator('[data-composer-dock]');
  const old = dock.locator(nativeStatSelector);
  await old.first().waitFor();
  await page.locator(nativeMeterSelector).waitFor();
  await dock.evaluate(el => {
    window.originalDock = Array.from(el.querySelectorAll('[data-composer-stat], :scope > span[style*="--dsh-context-"]'),
      node => ({ node, parent: node.parentElement }));
  });
  await page.evaluate(() => window.fixture.mount());
  const ring = page.locator(contextRingSelector);
  const preview = page.locator('.dsc-composer-context-preview');
  const panel = page.getByRole('dialog', { name: 'Context window', exact: true });
  const row = key => panel.locator('[data-dsc-context-row="' + key + '"]');
  const at = key => panel.locator('[data-dsc-context-panel="' + key + '"]');
  const back = panel.locator('[data-dsc-context-back]');
  const focusIs = selector => page.waitForFunction(value => document.activeElement?.matches(value), selector);
  await ring.waitFor({ state: 'visible', timeout: 4000 });
  await old.first().waitFor({ state: 'hidden' });
  await page.locator(nativeMeterSelector).waitFor({ state: 'hidden' });
  assert.ok(await dock.evaluate(el => window.originalDock.length === 3 &&
    window.originalDock.every(({ node, parent }) => el.contains(node) && node.parentElement === parent)));
  assert.equal(await page.locator('[data-slot="codex-style.composer-context.stats"]').count(), 0);
  assert.equal(await ring.evaluate(button => button.closest('[data-slot]').nextElementSibling.dataset.slot), 'conversation.input.model');
  assert.equal((await dock.boundingBox()), null, 'otherwise empty dock does not reserve a row');

  await ring.hover();
  await preview.waitFor();
  assert.equal(await preview.getAttribute('role'), 'tooltip');
  assert.equal(await ring.getAttribute('aria-describedby'), await preview.getAttribute('id'));
  assert.deepEqual(await preview.locator('[data-dsc-context-line]').allTextContents(), [
    'Context window', '56% used', '~145K / 258K tokens'
  ]);
  assert.ok(!(await preview.evaluate(el => el.hasAttribute('tabindex'))));
  const previewBox = await preview.boundingBox(), ringBox = await ring.boundingBox();
  assert.ok(previewBox.y + previewBox.height <= ringBox.y);
  assert.ok(Math.abs(previewBox.x + previewBox.width / 2 - ringBox.x - ringBox.width / 2) < 2);
  await page.mouse.move(previewBox.x + previewBox.width / 2, previewBox.y + previewBox.height / 2, { steps: 4 });
  assert.ok(await preview.isVisible(), 'pointer can cross the gap into the preview');
  await page.locator('#outside').hover();
  await preview.waitFor({ state: 'hidden' });

  await ring.focus();
  await preview.waitFor();
  await page.keyboard.press('Escape');
  await preview.waitFor({ state: 'hidden' });
  await focusIs(contextRingSelector);
  assert.equal(await ring.getAttribute('aria-describedby'), null);
  await page.keyboard.press('Space');
  await at('summary').waitFor();
  assert.equal(await panel.getAttribute('aria-modal'), null);
  const panelId = await panel.getAttribute('id');
  assert.equal(await ring.getAttribute('aria-controls'), panelId);
  await focusIs('.dsc-composer-context-details[role="dialog"]');
  assert.equal(await panel.locator('dl').count(), 0, 'summaries do not expose any detail tables');
  assert.equal(await panel.locator('[data-dsc-context-row]').count(), 3);
  assert.match(await row('activity').innerText(), /2 turns · 5 steps · 20 tok\/s/);
  assert.match(await row('usage').innerText(), /840 tokens · 71% cache hit/);

  await row('context').press('Enter');
  await at('context').waitFor();
  assert.equal(await panel.getAttribute('id'), panelId, 'same window across layers');
  assert.deepEqual(await panel.locator('dl dt').allTextContents(), [
    'Used tokens', 'Context capacity', 'System prompts', 'Tool definitions', 'Conversation messages'
  ]);
  assert.deepEqual(await panel.locator('dl dd').allTextContents(), ['~145,000', '258,000', '~1K', '~2K', '~142K']);
  await focusIs('[data-dsc-context-back]');
  await back.click();
  await at('summary').waitFor();
  await focusIs('button[data-dsc-context-row="context"]');

  await row('activity').click();
  await at('activity').waitFor();
  assert.deepEqual(await panel.locator('dl dd').allTextContents(), ['3.2 s', '0.1 s', '0.1 s', '20 tok/s']);
  await page.keyboard.press('Escape');
  await at('summary').waitFor();
  await focusIs('button[data-dsc-context-row="activity"]');
  await row('usage').tap();
  await at('usage').waitFor();
  assert.deepEqual(await panel.locator('dl dd').allTextContents(), ['71%', '100', '500', '100', '140']);
  await page.keyboard.press('Escape');
  await at('summary').waitFor();
  await focusIs('button[data-dsc-context-row="usage"]');
  await page.keyboard.press('Escape');
  await panel.waitFor({ state: 'hidden' });
  await focusIs(contextRingSelector);
  assert.ok(!(await preview.isVisible()), 'focus restoration must not reopen the preview');

  await ring.tap();
  await row('usage').tap();
  await at('usage').waitFor();
  await page.evaluate(() => window.fixture.setMode('compact'));
  await at('summary').waitFor();
  await focusIs('.dsc-composer-context-details[role="dialog"]');
  assert.equal(await row('activity').evaluate(el => el.matches('button')), false);
  assert.equal(await row('usage').evaluate(el => el.matches('button')), false);
  assert.match(await row('activity').innerText(), /20 tok\/s/);
  assert.doesNotMatch(await row('activity').innerText(), /5 steps/);
  assert.match(await row('usage').innerText(), /71% cache hit/);
  assert.doesNotMatch(await row('usage').innerText(), /840 tokens/);

  await page.evaluate(() => {
    window.fixture.setMode('detailed');
    window.fixture.setProjection('tokenUsage', { uncachedInputTokens: 1, cacheReadTokens: 999, cacheWriteTokens: 0, outputTokens: 2 });
    window.fixture.setProjection('sessionStats', { turns: 2, steps: 5, llmMs: 0, toolMs: 0, ttftSteps: 0, ttftMs: 0, decodeMs: 0, decodeTokens: 0 });
  });
  await row('usage').getByText(/99\.9%/).waitFor();
  assert.equal(await row('activity').evaluate(el => el.matches('button')), false);
  await page.evaluate(() => window.fixture.setProjection('tokenUsage', {
    uncachedInputTokens: 0, cacheReadTokens: 0, cacheWriteTokens: 0, outputTokens: 2
  }));
  await row('usage').getByText('2 tokens', { exact: true }).waitFor();

  await page.evaluate(() => {
    window.fixture.setProjection('contextPressure', undefined);
    window.fixture.setProjection('contextBreakdown', undefined);
  });
  await row('context').getByText('Usage unavailable', { exact: true }).waitFor();
  assert.equal(await row('context').evaluate(el => el.matches('button')), false);
  assert.equal(await ring.locator('circle').count(), 1);
  await page.evaluate(() => window.fixture.setProjection('contextPressure', { pressureTokens: 0, contextWindow: 128000 }));
  await row('context').getByText('0% used', { exact: true }).waitFor();
  assert.equal(await ring.locator('circle').count(), 1);
  await page.evaluate(() => window.fixture.setProjection('contextPressure', { pressureTokens: 132000, contextWindow: 128000 }));
  await row('context').getByText('100% used', { exact: true }).waitFor();
  assert.equal(await ring.locator('circle').count(), 2);
  assert.equal(await ring.locator('circle').last().getAttribute('stroke-dashoffset'), '0');
  await row('context').click();
  await panel.getByText('132,000', { exact: true }).waitFor();

  await page.locator('#outside').click();
  await panel.waitFor({ state: 'hidden' });
  await focusIs('#outside');
  await ring.press('Enter');
  await at('summary').waitFor();
  await page.evaluate(() => window.fixture.setSession('another'));
  await panel.waitFor({ state: 'hidden' });
  assert.ok(await ring.isVisible());
  await page.evaluate(() => window.fixture.setSession(undefined));
  await ring.waitFor({ state: 'detached' });
  assert.deepEqual(errors, []);
});

test('composer context keeps the Codex ring and animated window within the available space', { skip: modelPickerBrowserSkip }, async t => {
  const { page, errors } = await composerContextBrowser(t);
  const ring = page.locator(contextRingSelector);
  const model = page.locator('[data-fixture-model]');
  const surface = page.locator('.dsc-composer-context-details');
  const dialog = page.getByRole('dialog', { name: 'Context window', exact: true });
  const activeLayer = () => dialog.locator('[data-dsc-context-panel]');
  await page.evaluate(() => window.fixture.mount());
  await ring.waitFor();
  const [glyph, a, b] = await Promise.all([ring.locator('svg').boundingBox(), ring.boundingBox(), model.boundingBox()]);
  assert.equal(glyph.width, 12);
  assert.equal(glyph.height, 12);
  assert.ok(a.x + a.width <= b.x, 'ring sits to the left of the model');
  assert.ok(Math.abs(a.y + a.height / 2 - b.y - b.height / 2) < 1, 'ring and model share a center line');

  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await ring.hover();
  const preview = page.getByRole('tooltip', { name: /Context window/ });
  await preview.waitFor();
  assert.equal(await preview.evaluate(el => getComputedStyle(el).backgroundColor), 'rgb(5, 5, 5)');
  await ring.click();
  await dialog.waitFor();
  const wide = await dialog.boundingBox();
  await dialog.locator('[data-dsc-context-row="usage"]').click();
  await dialog.locator('[data-dsc-context-panel="usage"]').waitFor();
  assert.equal((await dialog.boundingBox()).width, wide.width);
  assert.equal(await activeLayer().evaluate(el => getComputedStyle(el).animationName), 'dsc-context-layer-in');
  await dialog.locator('[data-dsc-context-back]').click();
  await dialog.locator('[data-dsc-context-panel="summary"]').waitFor();
  // Record the noninteractive tail before its timer removes the visual surface.
  const exit = await surface.evaluate(el => new Promise(resolve => {
    const observer = new MutationObserver(() => {
      if (!el.inert && el.isConnected) return;
      observer.disconnect();
      const active = document.activeElement;
      resolve({
        retained: el.isConnected, inert: el.inert, hidden: el.getAttribute('aria-hidden'),
        pointer: getComputedStyle(el).pointerEvents, animation: getComputedStyle(el).animationName,
        focus: active?.matches('[data-dsc-composer-context-trigger]'),
        expanded: active?.getAttribute('aria-expanded')
      });
    });
    observer.observe(document.body, { attributes: true, childList: true, subtree: true });
    document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
  }));
  assert.deepEqual(exit, {
    retained: true, inert: true, hidden: 'true', pointer: 'none', animation: 'dsc-pop-out', focus: true, expanded: 'false'
  });
  await surface.waitFor({ state: 'detached' });

  await page.setViewportSize({ width: 285, height: 205 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await ring.press('Enter');
  await dialog.waitFor();
  await dialog.locator('[data-dsc-context-row="usage"]').click();
  await dialog.locator('[data-dsc-context-panel="usage"]').waitFor();
  await page.waitForFunction(() => {
    const el = document.querySelector('.dsc-composer-context-details');
    return el.scrollHeight > el.clientHeight && getComputedStyle(el).maxHeight !== 'none';
  });
  const narrow = await dialog.boundingBox();
  assert.ok(narrow.x >= 11 && narrow.x + narrow.width <= 274);
  assert.ok(narrow.y >= 11 && narrow.y + narrow.height <= 194);
  const motion = await dialog.evaluate(el => ({
    names: [el, el.firstElementChild].map(node => getComputedStyle(node).animationName),
    overflow: el.scrollWidth - el.clientWidth,
    bottom: el.querySelector('dd:last-child').getBoundingClientRect().bottom
  }));
  assert.deepEqual(motion.names, ['none', 'none']);
  assert.equal(motion.overflow, 0, 'long information wraps without horizontal scrolling');
  await dialog.evaluate(el => { el.scrollTop = el.scrollHeight; });
  assert.ok(await dialog.evaluate(el => el.scrollTop > 0 && el.querySelector('dd:last-child').getBoundingClientRect().bottom <= el.getBoundingClientRect().bottom));
  assert.ok(motion.bottom > narrow.y + narrow.height, 'detail window actually needed vertical scrolling');
  const light = await dialog.evaluate(el => getComputedStyle(el).backgroundColor);
  await page.evaluate(() => { document.body.dataset.dscColorScheme = 'dark'; window.fixture.setLanguage('zh'); });
  const zh = page.getByRole('dialog', { name: '背景信息窗口', exact: true });
  await zh.getByText('缓存命中', { exact: true }).waitFor();
  assert.notEqual(await zh.evaluate(el => getComputedStyle(el).backgroundColor), light);
  await page.keyboard.press('Escape');
  await zh.locator('[data-dsc-context-panel="summary"]').waitFor();
  await page.keyboard.press('Escape');
  await surface.waitFor({ state: 'detached' });
  assert.deepEqual(errors, []);
});

test('composer context matches the Codex ring paint and model gap', { skip: modelPickerBrowserSkip }, async t => {
  const { page, errors } = await composerContextBrowser(t, { styledModel: true });
  const model = page.locator('[data-fixture-model]');
  const name = model.locator('.dsc-model-name');
  const ring = page.locator(contextRingSelector);
  const svg = ring.locator('svg');
  const track = svg.locator('.dsc-composer-context-ring-track'), arc = svg.locator('circle').last();
  const dialog = page.getByRole('dialog', { name: 'Context window', exact: true });
  const pairStyle = () => model.evaluate(button => {
    const controls = button.closest('[data-slot="conversation.input.model"]').parentElement;
    return [getComputedStyle(controls).columnGap, getComputedStyle(button).paddingInlineStart];
  });
  const assertPairGeometry = async () => {
    const [hit, icon, button, textBox] = await Promise.all([ring.boundingBox(), svg.boundingBox(), model.boundingBox(), name.boundingBox()]);
    assert.deepEqual([hit.width, hit.height, icon.width, icon.height], [28, 28, 12, 12]);
    assert.ok(Math.abs(button.x - hit.x - hit.width - 4) <= 0.5, 'button boxes retain a 4px gap');
    assert.ok(Math.abs(textBox.x - icon.x - icon.width - 14) <= 0.5, 'glyph sits 14px from the name box');
    assert.ok(Math.abs(hit.y + hit.height / 2 - button.y - button.height / 2) <= 1);
  };
  const assertStroke = async color => {
    assert.equal(await arc.evaluate(el => getComputedStyle(el).stroke), color);
    assert.equal(await track.evaluate(el => getComputedStyle(el).stroke), color);
  };

  await page.emulateMedia({ reducedMotion: 'reduce' });
  await model.waitFor();
  assert.deepEqual(await pairStyle(), ['12px', '10px'], 'unpaired model keeps its native gap and padding');
  await page.evaluate(() => window.fixture.mount());
  await ring.waitFor();
  await assertPairGeometry();
  assert.deepEqual(await pairStyle(), ['4px', '4px']);
  assert.equal(await track.evaluate(el => getComputedStyle(el).opacity), '0.16');
  assert.equal(await arc.evaluate(el => getComputedStyle(el).strokeLinecap), 'round');
  assert.equal(await arc.evaluate(el => getComputedStyle(el).strokeWidth), '2px');

  const probe = await ring.evaluate(button => {
    const model = button.closest('[data-slot="conversation.input.right"]').nextElementSibling.querySelector('.dsc-model-trigger');
    const rect = el => {
      const { x, y, width, height } = el.getBoundingClientRect();
      return [x, y, width, height];
    };
    const geometry = () => [rect(button), rect(button.firstElementChild), rect(model)];
    const visible = geometry();
    button.hidden = true;
    button.setAttribute('data-dsc-context-measuring', '');
    try { return { visible, measuring: geometry() }; }
    finally {
      button.hidden = false;
      button.removeAttribute('data-dsc-context-measuring');
    }
  });
  assert.deepEqual(probe.measuring, probe.visible, 'takeover measures the final layout');

  const light = 'rgba(0, 0, 0, 0.494)', dark = 'rgba(255, 255, 255, 0.5)';
  await assertStroke(light);
  await ring.hover();
  await page.locator('.dsc-composer-context-preview').waitFor();
  await assertStroke(light);
  await ring.click();
  await dialog.waitFor();
  await assertPairGeometry();
  await assertStroke(light);
  await page.evaluate(() => { document.body.dataset.dscColorScheme = 'dark'; });
  await assertStroke(dark);
  await page.keyboard.press('Escape');
  await dialog.waitFor({ state: 'detached' });
  await assertStroke(dark);
  assert.ok(await ring.evaluate(el => el.matches(':focus-visible') && getComputedStyle(el).outlineStyle === 'solid'));

  await page.evaluate(() => window.fixture.extraRight(true));
  const other = page.locator('[data-fixture-right-extra]');
  await other.waitFor();
  assert.deepEqual(await pairStyle(), ['12px', '10px'], 'a competing right-slot item disables compact pairing');
  assert.ok(await ring.isVisible());
  const [foreignBox, ringBox] = await Promise.all([other.boundingBox(), ring.boundingBox()]);
  assert.ok(foreignBox.x + foreignBox.width <= ringBox.x);
  await page.evaluate(() => window.fixture.extraRight(false));
  await other.waitFor({ state: 'detached' });
  await assertPairGeometry();

  await model.evaluate(el => { el.hidden = true; });
  await ring.waitFor({ state: 'hidden' });
  await page.locator(nativeMeterSelector).waitFor();
  assert.deepEqual(await pairStyle(), ['12px', '10px']);
  await model.evaluate(el => { el.hidden = false; });
  await ring.waitFor();

  await page.setViewportSize({ width: 390, height: 225 });
  await page.evaluate(() => window.fixture.setModelName('Fixture Model With An Exceptionally Long Name For Narrow Windows'));
  await page.waitForFunction(() => {
    const label = document.querySelector('[data-fixture-model] .dsc-model-name');
    return label?.scrollWidth > label?.clientWidth;
  });
  await assertPairGeometry();
  await ring.press('Space');
  await dialog.waitFor();
  assert.ok(await dialog.evaluate(el => {
    const rect = el.getBoundingClientRect();
    return rect.top >= 11 && rect.bottom <= innerHeight - 11 && rect.left >= 11 && rect.right <= innerWidth - 11;
  }));
  await page.keyboard.press('Escape');
  await dialog.waitFor({ state: 'detached' });
  assert.deepEqual(errors, []);
});

test('composer context restores native readings when the right slot cannot show a model-left ring', { skip: modelPickerBrowserSkip }, async t => {
  const { page, errors } = await composerContextBrowser(t);
  const ring = page.locator(contextRingSelector);
  const right = page.locator('[data-slot="conversation.input.right"]');
  const model = page.locator('[data-fixture-model]');
  const stats = page.locator('[data-composer-stat="usage"]');
  const meter = page.locator(nativeMeterSelector);
  await page.evaluate(() => window.fixture.mount());
  await ring.waitFor();

  // An existing adjacent slot in the DOM does not guarantee a reachable ring.
  await right.evaluate(el => { el.style.display = 'none'; });
  await stats.waitFor({ state: 'visible', timeout: 2000 });
  assert.ok(await model.isVisible());
  assert.ok(await meter.isVisible());
  assert.equal(await ring.isVisible(), false);
  await right.evaluate(el => el.style.removeProperty('display'));
  await ring.waitFor();

  await right.evaluate(el => { el.parentElement.style.flexDirection = 'row-reverse'; });
  await stats.waitFor({ state: 'visible', timeout: 2000 });
  assert.ok(await model.isVisible());
  assert.ok(await meter.isVisible());
  assert.equal(await ring.isVisible(), false);
  await right.evaluate(el => el.parentElement.style.removeProperty('flex-direction'));
  await ring.waitFor();
  assert.equal(await stats.isVisible(), false);
  assert.deepEqual(errors, []);
});

test('composer context restores summary focus when the focused action becomes static', { skip: modelPickerBrowserSkip }, async t => {
  const { page, errors } = await composerContextBrowser(t);
  const ring = page.locator(contextRingSelector);
  const panel = page.getByRole('dialog', { name: 'Context window', exact: true });
  const summary = panel.locator('[data-dsc-context-panel="summary"]');
  await page.evaluate(() => window.fixture.mount());
  await ring.waitFor();
  await ring.press('Enter');
  await summary.waitFor();
  assert.equal(await panel.evaluate(el => el === document.activeElement), true);
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  assert.equal(await summary.locator('button[data-dsc-context-row="activity"]').evaluate(el => el === document.activeElement), true);

  await page.evaluate(() => window.fixture.setMode('compact'));
  await summary.locator('div[data-dsc-context-row="activity"]').waitFor();
  assert.equal(await panel.evaluate(el => el === document.activeElement), true, 'a disappearing action returns focus to the summary');
  await page.locator('#outside').focus();
  await page.evaluate(() => window.fixture.setMode('detailed'));
  await summary.locator('button[data-dsc-context-row="activity"]').waitFor();
  assert.equal(await page.locator('#outside').evaluate(el => el === document.activeElement), true, 'a live update never steals outside focus');
  assert.deepEqual(errors, []);
});

test('composer context leaves a focused native entry in place after native Escape', { skip: modelPickerBrowserSkip }, async t => {
  const { page, errors } = await composerContextBrowser(t);
  const ring = page.locator(contextRingSelector);
  const original = page.locator('[data-composer-stat="usage"] button');
  const nativeUsage = page.getByRole('dialog', { name: 'Token usage', exact: true });
  await original.press('Enter');
  await nativeUsage.waitFor();
  await page.evaluate(() => window.fixture.mount());
  await ring.waitFor({ state: 'attached' });
  await page.keyboard.press('Escape');
  await nativeUsage.waitFor({ state: 'detached' });
  // Wait for host and plugin observers to settle before checking ownership.
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  assert.equal(await original.evaluate(el => el === document.activeElement), true, 'Escape keeps a reachable focus target');
  assert.equal(await ring.isVisible(), false, 'defer retirement while the native control still has focus');
  await page.locator('#outside').click();
  await ring.waitFor();
  assert.equal(await page.locator('#outside').evaluate(el => el === document.activeElement), true);
  assert.equal(await original.isVisible(), false);
  assert.deepEqual(errors, []);
});

test('composer context dismisses a mouse preview on viewport exit', { skip: modelPickerBrowserSkip }, async t => {
  const { page, errors } = await composerContextBrowser(t);
  const ring = page.locator(contextRingSelector);
  const preview = page.getByRole('tooltip', { name: /Context window/ });
  await page.evaluate(() => window.fixture.mount());
  await ring.waitFor();
  await ring.hover();
  await preview.waitFor();
  await page.mouse.move(-10, -10);
  await preview.waitFor({ state: 'hidden', timeout: 2000 });

  await ring.focus();
  await preview.waitFor();
  await ring.hover();
  await page.mouse.move(-10, -10);
  assert.ok(await preview.isVisible(), 'mouse exit does not dismiss a keyboard-focused preview');
  assert.deepEqual(errors, []);
});

test('composer context preserves an open native dialog and falls back per input area', { skip: modelPickerBrowserSkip }, async t => {
  const { page, errors } = await composerContextBrowser(t);
  const main = page.locator('#composer-one'), second = page.locator('#composer-two');
  const usage = '[data-composer-stat="usage"]', foreign = '[data-fixture-foreign]';
  const firstRing = main.locator(contextRingSelector), secondRing = second.locator(contextRingSelector);
  const firstStats = main.locator(usage), secondStats = second.locator(usage);
  const nativeUsage = page.getByRole('dialog', { name: 'Token usage', exact: true });
  await firstStats.getByRole('button').click();
  await nativeUsage.waitFor();
  await page.evaluate(() => window.fixture.mount());
  await firstRing.waitFor({ state: 'attached' });
  assert.equal(await firstRing.isVisible(), false);
  assert.ok(await nativeUsage.isVisible(), 'mount does not orphan an existing native dialog');
  await page.keyboard.press('Escape');
  await nativeUsage.waitFor({ state: 'detached' });
  await page.locator('#outside').click();
  await firstRing.waitFor({ state: 'visible', timeout: 4000 });
  await firstStats.waitFor({ state: 'hidden' });

  await page.evaluate(() => { window.fixture.setTwo(true); window.fixture.extra(true); });
  await secondRing.waitFor();
  await main.locator(foreign).waitFor();
  await second.locator(foreign).waitFor();
  assert.ok(await main.locator('[data-composer-dock]').isVisible());
  assert.ok(!(await secondStats.isVisible()));

  const model = second.locator('[data-fixture-model]');
  await model.evaluate(el => { el.hidden = true; });
  await secondStats.waitFor();
  assert.ok(!(await secondRing.isVisible()));
  assert.ok(await firstRing.isVisible(), 'one bad layout never touches a sibling input area');
  assert.ok(!(await firstStats.isVisible()));
  await model.evaluate(el => { el.hidden = false; });
  await secondRing.waitFor();

  await firstRing.click();
  const summary = page.locator('[data-dsc-context-panel="summary"]');
  await summary.waitFor();
  await page.evaluate(() => window.fixture.shadow(-1));
  await main.locator('[data-fixture-shadow]').waitFor();
  await second.locator('[data-fixture-shadow]').waitFor();
  await summary.waitFor({ state: 'hidden' });
  assert.ok(!(await firstRing.isVisible()));
  assert.ok(!(await secondRing.isVisible()));
  await page.evaluate(() => window.fixture.shadow(null));
  await firstRing.waitFor();
  await secondRing.waitFor();

  await page.evaluate(() => window.fixture.shadow(10));
  await firstStats.waitFor();
  assert.ok(!(await firstRing.isVisible()), 'even a losing same-ID registration blocks takeover');
  assert.equal(await main.locator('[data-fixture-shadow]').count(), 0);
  await page.evaluate(() => window.fixture.shadow(null));
  await firstRing.waitFor();
  await secondRing.waitFor();

  const activity = main.locator('[data-fixture-activity]');
  await activity.click();
  await firstStats.waitFor();
  assert.ok(!(await firstRing.isVisible()));
  assert.ok(await secondRing.isVisible());
  await activity.click();
  await firstRing.waitFor();

  await page.evaluate(() => {
    const seat = document.getElementById('composer-one');
    const ring = seat.querySelector('[data-dsc-composer-context-trigger]');
    const dock = seat.querySelector('[data-composer-dock]');
    window.fallbackFrames = [];
    const observer = new MutationObserver(() => {
      const activity = dock.querySelector('[data-composer-stat="activity"]');
      window.fallbackFrames.push({
        ringHidden: ring.hidden,
        ringVisible: !!ring.getClientRects().length,
        activityVisible: !!activity?.getClientRects().length,
        dockSuppressed: dock.hasAttribute('data-dsc-context-empty')
      });
    });
    observer.observe(seat, { attributes: true, childList: true, subtree: true });
    window.stopFallbackMonitor = () => { observer.disconnect(); return window.fallbackFrames; };
    window.fixture.setProjection('sessionStats', undefined);
    window.fixture.setChatNodes([{ kind: 'assistant', turn: 1 }]);
  });
  const nativeActivity = main.locator('[data-composer-stat="activity"]');
  await nativeActivity.waitFor();
  assert.match(await nativeActivity.innerText(), /1/);
  await firstRing.waitFor({ state: 'hidden' });
  const frames = await page.evaluate(() => window.stopFallbackMonitor());
  assert.ok(!frames.some(frame => frame.ringVisible && frame.activityVisible),
    'fallback restores the original without a duplicate ring: ' + JSON.stringify(frames));
  await page.evaluate(() => window.fixture.setChatNodes([]));
  await firstRing.waitFor();

  await page.evaluate(() => window.fixture.unmount());
  await firstRing.waitFor({ state: 'detached' });
  await secondRing.waitFor({ state: 'detached' });
  await firstStats.waitFor();
  await secondStats.waitFor();
  await main.locator(foreign).waitFor();
  await main.locator(nativeMeterSelector).waitFor();
  assert.deepEqual(errors, []);
});

test('model picker keeps original effort popup and widens heading hit area', { skip: modelPickerBrowserSkip }, async t => {
  const fixtureHost = createDsh03Host(asarPath, { packages: ['@deepseek-ai/dsh-client-ui-primitives'] });
  let browser, routes;
  t.after(async () => { try { await browser?.close(); } finally { routes?.clear(); fixtureHost.close(); } });
  const hostCss = fixtureHost.routes.get('/host.css')[1];

  const bundle = (await readFile(new URL('../lib/client.js', import.meta.url), 'utf8'))
    .replace('    return module.exports;', 'module.exports.fixture = { makeModelPicker, CSS_TEXT }; return module.exports;');
  const cssStart = bundle.indexOf('    const CSS_TEXT = ');
  assert.ok(cssStart >= 0, 'generated client bundle must expose CSS_TEXT');
  const cssLineEnd = bundle.indexOf(';', cssStart);
  assert.ok(cssLineEnd > cssStart, 'generated CSS_TEXT literal must terminate');
  assert.ok(bundle.slice(cssStart, cssLineEnd).length > 100, 'generated CSS_TEXT must not be empty');
  assert.ok(!bundle.includes('.dsc-model-root'), 'generated CSS must not include a root menu');
  const html = `<!doctype html><html><head><meta charset="utf-8"><link rel="icon" href="data:,"><link rel="stylesheet" href="/host.css"></head><body data-dsh-codex-style="fixture" style="margin:0;background:#181818;color:#eee;font:14px/24px 'Segoe UI',sans-serif"><div id="fixture" style="padding:120px 24px"></div><script type="module">
import '/host.js';
await import('/plugin.js');
const React=fixtureModules.react,h=React.createElement,P=fixtureModules['@anthony/dsh-codex-style'].fixture;
const style=document.createElement('style');style.textContent=P.CSS_TEXT;document.head.append(style);
const snapshot={current:{provider:'p',model:'m',reasoningEffort:'max'},groups:[{id:'p',name:'Provider',models:[{id:'m',name:'Test Model',description:'Fixture model description',reasoning:{defaultEffort:'medium',efforts:[{id:'low',name:'Low'},{id:'medium',name:'Medium'},{id:'high',name:'High'},{id:'max',name:'Max'}]}},{id:'other',name:'Other Model',description:'Fixture model description',reasoning:{defaultEffort:'medium',efforts:[{id:'low',name:'Low'},{id:'medium',name:'Medium'},{id:'max',name:'Max'}]}}]}],failures:[],status:'ready',pending:false,error:null};
const store={value:snapshot,listeners:new Set(),getSnapshot(){return this.value},subscribe(fn){this.listeners.add(fn);return()=>this.listeners.delete(fn)},set(next){this.value=next;for(const fn of this.listeners)fn()}};
const directory={store,load:async()=>{},select:async selection=>{window.__selectCalls=(window.__selectCalls||[]).concat([selection]);store.set({...store.getSnapshot(),current:selection});return {ok:true,value:undefined}}};
const ctx={sessions:{subagentAddress:()=>undefined}};
const ModelPicker=P.makeModelPicker(ctx);
fixtureModules['react-dom/client'].createRoot(document.getElementById('fixture')).render(h(ModelPicker,{sessionId:'s',locked:false,directory}));
window.__directory=directory;window.__store=store;
window.__setSnapshot=patch=>store.set({...snapshot,...patch});
window.ready=true;
</script></body></html>`;
  routes = new Map(fixtureHost.routes);
  routes.set('/', ['text/html', html]);
  routes.set('/plugin.js', ['text/javascript', bundle]);
  browser = await chromium.launch({ executablePath: browserPath, headless: true, args: ['--no-proxy-server'] });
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
  const trigger = page.locator('.dsc-model-trigger');
  const effort = page.locator('.dsc-reasoning-pop');
  const list = page.locator('.dsc-model-panel');
  const heading = effort.locator('.dsc-reasoning-heading');
  const reset = effort.getByRole('button', { name: '重置为默认推理强度' });
  const popover = page.locator('.dsc-reasoning-pop, .dsc-model-panel');
  const closePicker = async () => {
    if (!await popover.count()) return;
    await page.keyboard.press('Escape');
    await popover.waitFor({ state: 'detached' });
    assert.ok(await trigger.evaluate(el => document.activeElement === el), 'Escape returns focus to the model trigger');
  };
  await trigger.click();
  await page.waitForSelector('.dsc-reasoning-heading');
  assert.equal(await page.locator('.dsc-model-root').count(), 0, 'no intermediate root menu');
  assert.match(await page.locator('.dsc-reasoning-heading').textContent(), /Max.*Test Model/s, 'heading contains both effort and model name');
  assert.equal(await page.locator('.dsc-reasoning-reset').count(), 1, 'reset remains independent');
  await page.locator('.dsc-reasoning-heading strong', { hasText: 'Max' }).click();
  await page.waitForSelector('.dsc-model-panel');
  assert.equal(await page.locator('.dsc-model-root').count(), 0, 'model list opens directly');
  assert.equal(await page.evaluate(() => (window.__selectCalls || []).length), 0, 'clicking Max only navigates');
  assert.equal(await page.getByRole('menuitemradio', { name: /Test Model/ }).getAttribute('aria-checked'), 'true');
  assert.equal(await page.getByRole('menuitemradio', { name: /Other Model/ }).getAttribute('aria-checked'), 'false');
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
  await closePicker();
  await page.evaluate(() => { window.__setSnapshot({}); window.__selectCalls = []; });

  const clear = 'rgba(0, 0, 0, 0)';
  const readBg = locator => locator.evaluate(el => getComputedStyle(el).backgroundColor);
  const themeTint = scheme => scheme === 'light' ? 'rgba(0, 0, 0, 0.06)' : 'rgba(255, 255, 255, 0.08)';
  const openInTheme = async scheme => {
    await page.evaluate(value => { document.body.dataset.dscColorScheme = value; }, scheme);
    await trigger.click();
    await effort.waitFor({ state: 'visible' });
    await page.mouse.move(890, 750);
  };
  const checkSurface = async panel => {
    await panel.waitFor({ state: 'visible' });
    await panel.evaluate(el => Promise.allSettled(el.getAnimations().map(a => a.finished)));
    const box = await panel.boundingBox(), anchor = await trigger.boundingBox();
    assert.ok(box && anchor);
    const gap = box.y >= anchor.y + anchor.height
      ? box.y - anchor.y - anchor.height : anchor.y - box.y - box.height;
    assert.ok(Math.abs(box.width - 254) < 1, 'picker outer width: expected 254, got ' + box.width);
    assert.ok(Math.abs(gap - 5) < 1, 'picker anchor gap: expected 5, got ' + gap);
    const style = await panel.evaluate(el => {
      const { borderTopWidth, boxShadow } = getComputedStyle(el);
      return { borderTopWidth, boxShadow };
    });
    assert.equal(style.borderTopWidth, '0px');
    assert.match(style.boxShadow, /0px 0px 0px 0\.5px/);
    assert.match(style.boxShadow, /0px 8px 16px -4px/);
    return box;
  };

  await t.test('model picker shares the popover surface and insets list hover independently of selection', async () => {
    try {
      for (const scheme of ['dark', 'light']) {
        await openInTheme(scheme);
        await checkSurface(effort);
        await heading.locator('strong').click();
        const listBox = await checkSurface(list);
        const selected = list.getByRole('menuitemradio', { name: /Test Model/ });
        const other = list.getByRole('menuitemradio', { name: /Other Model/ });
        const row = await selected.boundingBox();
        assert.ok(row && Math.abs(row.height - 28) < 1, 'single-line row is 28px high');
        assert.ok(Math.abs(row.x - listBox.x - 4) < 1 && Math.abs(listBox.x + listBox.width - row.x - row.width - 4) < 1,
          'row has a 4px gutter on both sides');
        await page.mouse.move(890, 750);
        assert.equal(await readBg(selected), clear);
        await selected.hover();
        assert.equal(await readBg(selected), themeTint(scheme));
        await other.hover();
        assert.equal(await readBg(other), themeTint(scheme));
        assert.equal(await readBg(selected), clear);
        assert.equal(await selected.getAttribute('aria-checked'), 'true');
        assert.equal(await other.getAttribute('aria-checked'), 'false');
        assert.equal(await selected.locator('svg').count(), 1, 'selected row keeps its check');
        assert.equal(await other.locator('svg').count(), 0, 'hover does not add a check');
        await closePicker();
      }
    } finally { await closePicker(); }
  });

  await t.test('model picker highlights the paired heading and supports keyboard navigation', async () => {
    try {
      const face = heading.locator('.dsc-reasoning-heading-content');
      for (const scheme of ['dark', 'light']) {
        await openInTheme(scheme);
        assert.equal(await face.count(), 1, 'both labels share one highlight surface');
        for (const label of [heading.locator('strong'), heading.locator('.dsc-reasoning-model')]) {
          await label.hover();
          assert.equal(await readBg(face), themeTint(scheme));
          assert.equal(await readBg(heading), clear, 'the full-width click target is not highlighted');
        }
        await reset.hover();
        assert.equal(await readBg(face), clear, 'hovering reset does not highlight the heading');
        assert.equal(await readBg(reset.locator('.dsc-reasoning-reset-face')), themeTint(scheme));
        await page.mouse.move(890, 750);
        await reset.focus();
        await page.keyboard.press('Tab');
        assert.ok(await heading.evaluate(el => document.activeElement === el && el.matches(':focus-visible')),
          'heading is a single keyboard stop after reset');
        assert.equal(await face.evaluate(el => getComputedStyle(el).outlineWidth), '2px');
        await heading.press(scheme === 'light' ? 'Space' : 'Enter');
        await list.waitFor({ state: 'visible' });
        assert.deepEqual(await page.evaluate(() => window.__selectCalls), [], 'keyboard activation only navigates');
        await closePicker();
      }
    } finally { await closePicker(); }
  });

  await t.test('model picker opens compact lists on the selected item without model descriptions', async () => {
    try {
      await openInTheme('light');
      assert.equal(await heading.getAttribute('title'), '选择模型');
      await heading.locator('strong').click();
      await checkSurface(list);
      assert.equal(await list.getAttribute('aria-label'), '选择模型');
      const title = list.getByRole('heading', { name: '选择模型', exact: true });
      assert.equal(await title.count(), 1);
      assert.deepEqual(await title.evaluate(el => {
        const style = getComputedStyle(el);
        return [style.fontSize, style.lineHeight, style.marginBlockStart, style.paddingInlineStart];
      }), ['12px', '16px', '0px', '8px']);
      assert.equal(await list.locator('.dsc-option small').count(), 0);
      assert.doesNotMatch(await list.textContent(), /Fixture model description/);
      assert.equal(await list.locator('.dsc-model-search, .dsc-model-group').count(), 0);
      const selected = list.getByRole('menuitemradio', { name: 'Test Model', exact: true });
      assert.ok(await selected.evaluate(el => document.activeElement === el && !el.matches(':focus-visible')),
        'pointer-opened list focuses the selected item without painting keyboard focus');
      await selected.press('Enter');
      await effort.waitFor({ state: 'visible' });
      assert.deepEqual(await page.evaluate(() => window.__selectCalls), [], 'choosing the current model only returns to effort');
    } finally { await closePicker(); }
  });

  await t.test('model picker keeps search and scroll for long unfiltered directories', async () => {
    const longName = 'An exceptionally long model identifier '.repeat(8).trim();
    const models = Array.from({ length: 12 }, (_, i) => ({ id: String(i + 1), name: i === 11 ? longName : `Fixture Model ${i + 1}` }));
    const catalog = size => ({
      current: { provider: 'p', model: String(size) },
      groups: [{ id: 'p', name: 'Long Catalog', models: models.slice(0, size) }]
    });
    const setCatalogSize = size => page.evaluate(snapshot => window.__setSnapshot(snapshot), catalog(size));
    const search = list.locator('.dsc-model-search');
    const results = list.locator('.dsc-model-list');
    const rows = results.getByRole('menuitemradio');
    try {
      await setCatalogSize(11);
      assert.equal(await trigger.getAttribute('title'), '选择模型');
      await trigger.click();
      await list.waitFor({ state: 'visible' });
      assert.equal(await rows.count(), 11);
      assert.equal(await search.count(), 0, 'eleven models fit without search');
      assert.equal(await list.locator('.dsc-model-group').count(), 0);
      await closePicker();

      await setCatalogSize(12);
      await page.setViewportSize({ width: 420, height: 340 });
      const pageY = await page.evaluate(() => window.scrollY);
      await trigger.press('Enter');
      await list.waitFor({ state: 'visible' });
      const selected = rows.getByText(longName, { exact: true });
      assert.equal(await search.count(), 1, 'twelve models retain a search field');
      assert.equal(await list.locator('.dsc-model-group').textContent(), 'Long Catalog');
      assert.ok(await rows.last().evaluate(el => document.activeElement === el && el.matches(':focus-visible')),
        'keyboard-opened list paints focus on the selected model');
      assert.deepEqual(await rows.last().evaluate(el => {
        const list = el.closest('.dsc-model-list');
        const row = el.getBoundingClientRect(), viewport = list.getBoundingClientRect();
        return [row.height, row.top >= viewport.top - 1, row.bottom <= viewport.bottom + 1, list.scrollTop > 0];
      }), [28, true, true, true], 'only the inner list scrolls to reveal the selected single-line row');
      assert.equal(await selected.evaluate(el => getComputedStyle(el).textOverflow), 'ellipsis');
      assert.equal(await page.evaluate(() => window.scrollY), pageY, 'initial focus does not scroll the host page');

      await page.keyboard.press('Home');
      assert.ok(await rows.first().evaluate(el => document.activeElement === el));
      await page.keyboard.press('ArrowDown');
      assert.ok(await rows.nth(1).evaluate(el => document.activeElement === el));
      await page.keyboard.press('End');
      assert.ok(await rows.last().evaluate(el => document.activeElement === el));
      await page.keyboard.press('Home');
      await page.keyboard.press('Shift+Tab');
      assert.ok(await search.evaluate(el => document.activeElement === el && el.matches(':focus-visible')),
        'search is accessible with the keyboard but was not initially focused');

      await search.fill('Fixture Model 2');
      await rows.getByText('Fixture Model 2', { exact: true }).waitFor();
      assert.equal(await rows.count(), 1);
      assert.equal(await search.count(), 1, 'filtering does not remove search');
      await search.fill('no matching model');
      await rows.first().waitFor({ state: 'detached' });
      assert.equal(await search.count(), 1);
      await search.clear();
      assert.equal(await rows.count(), 12, 'clearing search restores the long directory');
      await search.fill('no matching model');
      await rows.first().waitFor({ state: 'detached' });
      // 两次独立提交在同一浏览器任务内完成，覆盖目录快速收缩再恢复。
      const restored = await page.evaluate(({ compact, full }) => {
        const { flushSync } = window.fixtureModules['react-dom'];
        const search = () => document.querySelector('.dsc-model-search');
        const rowCount = () => document.querySelectorAll('.dsc-model-list [role="menuitemradio"]').length;
        flushSync(() => window.__setSnapshot(compact));
        const compactState = [Boolean(search()), rowCount()];
        flushSync(() => window.__setSnapshot(full));
        return { compact: compactState, query: search()?.value, rows: rowCount() };
      }, { compact: catalog(11), full: catalog(12) });
      assert.deepEqual(restored.compact, [false, 11], 'a hidden search cannot keep filtering the remaining directory');
      assert.equal(restored.query, '', 'search is blank on the first render after the catalog grows');
      assert.equal(restored.rows, 12);
    } finally {
      await closePicker();
      await page.setViewportSize({ width: 900, height: 760 });
      await page.evaluate(() => window.__setSnapshot({}));
    }
  });

  await t.test('model picker searches and distinguishes identical names across providers', async () => {
    try {
      await page.evaluate(() => window.__setSnapshot({
        current: { provider: 'second', model: 'same' },
        groups: ['first', 'second'].map(id => ({ id, name: `${id} provider`, models: [{ id: 'same', name: 'Same Model' }] })),
        failures: [{ id: 'offline', name: 'Offline provider', message: 'Catalog unavailable' }]
      }));
      await trigger.click();
      await list.waitFor({ state: 'visible' });
      const rows = list.getByRole('menuitemradio', { name: 'Same Model', exact: true });
      assert.equal(await rows.count(), 2);
      assert.deepEqual(await list.locator('.dsc-model-group').allTextContents(), ['first provider', 'second provider']);
      assert.equal(await rows.first().getAttribute('aria-checked'), 'false');
      assert.equal(await rows.last().getAttribute('aria-checked'), 'true');
      assert.ok(await rows.last().evaluate(el => document.activeElement === el));
      const search = list.locator('.dsc-model-search');
      await search.fill('first provider');
      assert.equal(await rows.count(), 1);
      assert.deepEqual(await list.locator('.dsc-model-group').allTextContents(), ['first provider']);
      assert.equal(await search.count(), 1);
      assert.equal(await list.getByRole('alert').textContent(), 'Offline provider: Catalog unavailable');
      await rows.first().click();
      await list.waitFor({ state: 'detached' });
      assert.deepEqual(await page.evaluate(() => window.__selectCalls), [{ provider: 'first', model: 'same' }]);
    } finally {
      await closePicker();
      await page.evaluate(() => { window.__setSnapshot({}); window.__selectCalls = []; });
    }
  });

  await t.test('model picker keeps slider geometry aligned with pointer and keyboard selection', async () => {
    try {
      await openInTheme('light');
      const slider = effort.getByRole('slider');
      const thumb = slider.locator('.dsc-thumb');
      const track = slider.locator('.dsc-slider-track');
      const centerX = box => box.x + box.width / 2;
      const trackBox = await track.boundingBox();
      const thumbBox = await thumb.boundingBox();
      assert.ok(thumbBox && trackBox);
      assert.equal(trackBox.height, 24);
      assert.deepEqual([thumbBox.width, thumbBox.height], [24, 24], 'resting thumb matches the track height');
      assert.doesNotMatch(await thumb.evaluate(el => getComputedStyle(el).boxShadow), /0px 0px 0px 2px/, 'no resting blue ring');

      const calls = () => page.evaluate(() => window.__selectCalls.map(value => value.reasoningEffort));
      await slider.press('Home');
      assert.deepEqual(await calls(), ['low']);
      await slider.press('End');
      assert.deepEqual(await calls(), ['low', 'max']);

      const stops = slider.locator('.dsc-tick');
      const high = await stops.nth(2).boundingBox();
      assert.ok(high, 'the high stop has a hit target, even when Max hides its paint');
      await page.mouse.click(centerX(high), high.y + high.height / 2);
      assert.deepEqual(await calls(), ['low', 'max', 'high']);
      await page.mouse.move(890, 750);
      await thumb.evaluate(el => Promise.allSettled(el.parentElement.getAnimations().map(a => a.finished)));
      const landed = await thumb.boundingBox();
      const fill = await slider.locator('.dsc-slider-fill').boundingBox();
      assert.ok(landed && fill);
      assert.ok(Math.abs(centerX(landed) - centerX(high)) < 1, 'thumb center lands on the chosen stop');
      assert.ok(Math.abs(fill.x + fill.width - centerX(landed)) < 1, 'fill reaches the thumb center');

      await slider.evaluate(el => el.addEventListener('pointerdown', event => {
        el.dataset.fixturePointerId = String(event.pointerId);
      }, { once: true }));
      await page.mouse.move(trackBox.x + 12, trackBox.y + trackBox.height / 2);
      await page.mouse.down();
      await page.mouse.move(trackBox.x + trackBox.width - 12, trackBox.y + trackBox.height / 2, { steps: 4 });
      assert.equal(await slider.getAttribute('aria-valuetext'), 'Max', 'drag previews before committing');
      await slider.dispatchEvent('pointercancel', { pointerId: Number(await slider.getAttribute('data-fixture-pointer-id')), pointerType: 'mouse' });
      await page.mouse.up();
      assert.equal(await slider.getAttribute('aria-valuetext'), 'High', 'cancel restores the committed selection');
      assert.deepEqual(await calls(), ['low', 'max', 'high'], 'cancel does not submit');

      await reset.click();
      await effort.getByRole('slider', { value: { text: 'Medium' } }).waitFor();
      assert.deepEqual(await page.evaluate(() => window.__selectCalls.at(-1)), { provider: 'p', model: 'm', reasoningEffort: 'medium' });
      assert.deepEqual(await calls(), ['low', 'max', 'high', 'medium'], 'reset submits exactly once');
    } finally { await closePicker(); }
  });

  assert.deepEqual(errors, [], 'model picker browser fixture has no page errors');
});

test('model picker keeps original missing-model and pending behavior', { skip: modelPickerBrowserSkip }, async t => {
  const fixtureHost = createDsh03Host(asarPath, { packages: ['@deepseek-ai/dsh-client-ui-primitives'] });
  let browser, routes;
  t.after(async () => { try { await browser?.close(); } finally { routes?.clear(); fixtureHost.close(); } });
  const hostCss = fixtureHost.routes.get('/host.css')[1];

  const bundle = (await readFile(new URL('../lib/client.js', import.meta.url), 'utf8'))
    .replace('    return module.exports;', 'module.exports.fixture = { makeModelPicker, CSS_TEXT }; return module.exports;');
  const cssStart = bundle.indexOf('    const CSS_TEXT = ');
  assert.ok(cssStart >= 0, 'generated client bundle must expose CSS_TEXT');
  const cssLineEnd = bundle.indexOf(';', cssStart);
  assert.ok(cssLineEnd > cssStart, 'generated CSS_TEXT literal must terminate');
  assert.ok(bundle.slice(cssStart, cssLineEnd).length > 100, 'generated CSS_TEXT must not be empty');
  const html = `<!doctype html><html><head><meta charset="utf-8"><link rel="icon" href="data:,"><link rel="stylesheet" href="/host.css"></head><body data-dsh-codex-style="fixture" style="margin:0;background:#181818;color:#eee;font:14px/24px 'Segoe UI',sans-serif"><div id="fixture" style="padding:120px 24px"></div><script type="module">
import '/host.js';
await import('/plugin.js');
const React=fixtureModules.react,h=React.createElement,P=fixtureModules['@anthony/dsh-codex-style'].fixture;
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
  routes = new Map(fixtureHost.routes);
  routes.set('/', ['text/html', html]);
  routes.set('/plugin.js', ['text/javascript', bundle]);
  browser = await chromium.launch({ executablePath: browserPath, headless: true, args: ['--no-proxy-server'] });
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
  const pendingHeading = page.locator('.dsc-reasoning-heading');
  await pendingHeading.locator('strong').dispatchEvent('click');
  await pendingHeading.press('Enter');
  assert.equal(await page.locator('.dsc-model-panel').count(), 0, 'pending heading ignores click and Enter');
  assert.deepEqual(await page.evaluate(() => window.__selectCalls || []), [], 'pending never submits a selection');
  await t.test('model picker focuses the heading for pending and empty lists', async () => {
    await page.keyboard.press('Escape');
    await page.waitForSelector('.dsc-reasoning-pop', { state: 'detached' });
    const trigger = page.locator('.dsc-model-trigger');
    const list = page.locator('.dsc-model-panel');
    const title = list.getByRole('heading', { name: '选择模型' });
    await page.evaluate(() => window.__setSnapshot({ current: { provider: 'p', model: 'plain' }, pending: true }));
    await trigger.click();
    await list.waitFor({ state: 'visible' });
    assert.equal(await title.count(), 1);
    assert.ok(await title.evaluate(el => document.activeElement === el));
    const pendingRow = list.getByRole('menuitemradio').first();
    assert.equal(await pendingRow.getAttribute('aria-disabled'), 'true');
    await pendingRow.press('Enter');
    assert.deepEqual(await page.evaluate(() => window.__selectCalls || []), []);
    await page.keyboard.press('Escape');
    await list.waitFor({ state: 'detached' });

    await page.evaluate(() => window.__setSnapshot({ groups: [], current: null, status: 'loading' }));
    await trigger.click();
    await list.waitFor({ state: 'visible' });
    assert.equal(await list.getByText('正在加载模型…').count(), 1);
    assert.ok(await title.evaluate(el => document.activeElement === el));
    await page.evaluate(() => window.__setSnapshot({ groups: [], current: null }));
    await list.getByText('暂无可用模型').waitFor();
    assert.ok(await title.evaluate(el => document.activeElement === el));
    await page.keyboard.press('Escape');
    await list.waitFor({ state: 'detached' });
    assert.ok(await trigger.evaluate(el => document.activeElement === el));
  });

  assert.deepEqual(errors, [], 'model picker boundary fixture has no page errors');
});

test('composer input card uses the reference surfaces in hero and active sessions', { skip: modelPickerBrowserSkip }, async t => {
  const fixtureHost = createDsh03Host(asarPath, {
    packages: ['@deepseek-ai/dsh-client-ui-conversation'],
    expose: { '@deepseek-ai/dsh-client-ui-conversation': 'InputBar,InputBar_module_css_default' },
  });
  let browser, routes;
  t.after(async () => { try { await browser?.close(); } finally { routes?.clear(); fixtureHost.close(); } });
  const hostCss = fixtureHost.routes.get('/host.css')[1];
  const conversationRoute = [...fixtureHost.routes.entries()].find(([key]) => key.includes(encodeURIComponent('@deepseek-ai/dsh-client-ui-conversation')) && key.endsWith('/client.js'))?.[1];
  assert.ok(conversationRoute, 'real conversation registration route must exist');
  const conversationSource = conversationRoute[1];
  const classLiteral = conversationSource.match(/\bInputBar_module_css_default=(\{[^}]+\})/)?.[1];
  assert.ok(classLiteral, 'host InputBar class names must be discoverable');
  const classes = new Script('(' + classLiteral + ')').runInNewContext();
  const bundle = await readFile(new URL('../lib/client.js', import.meta.url), 'utf8');
  const cssLiteral = bundle.match(/\bconst\s+CSS_TEXT\s*=\s*("(?:\\.|[^"\\])*")\s*;/)?.[1];
  assert.ok(cssLiteral, 'generated CSS_TEXT literal must exist');
  const projectionBundle = bundle.replace('    return module.exports;',
    'module.exports.fixture = { mountComposerDomProjection: typeof mountComposerDomProjection === "function" ? mountComposerDomProjection : null }; return module.exports;');
  assert.notEqual(projectionBundle, bundle, 'plugin projector fixture seam must exist');

  // 用原生 stylesheet 和公开标记验计算样式；不在夹具里复制输入框样式。
  const composer = phase => `<section data-conversation-content data-content-phase="${phase}">
    <div data-conversation-region="composer">
      <div data-slot="conversation.composer.bar"><div class="${phase === 'hero' ? classes.hero : ''}">
        <div data-composer-card class="${classes.card}">
          <div data-input-scroll class="${classes.scroll}"><div class="${classes.grow}">
            <div data-composer-input class="${classes.input}" role="textbox" contenteditable="true"></div>
            <div data-composer-placeholder class="${classes.placeholder}">Native placeholder</div>
          </div></div>
          <div class="${classes.modes}"><button aria-label="Send message">Send</button></div>
        </div>
        <div data-composer-dock></div>
      </div></div>
    </div>
  </section>`;
  const html = `<!doctype html><html><head><meta charset="utf-8"><link rel="icon" href="data:,">
    <link rel="stylesheet" href="/host.css"><link rel="stylesheet" href="/plugin.css">
    </head><body data-dsh-codex-style="fixture" style="margin:0">${composer('active')}${composer('hero')}
    <script type="module">import '/host.js'; await import('/plugin.js');
      const projector = fixtureModules['@anthony/dsh-codex-style'].fixture.mountComposerDomProjection;
      window.composerProjectionStop = typeof projector === 'function' ? projector() : null;
      fixtureModules['@deepseek-ai/dsh-client-ui-conversation']; window.ready=true;</script></body></html>`;
  routes = new Map(fixtureHost.routes);
  routes.set('/', ['text/html', html]);
  routes.set('/plugin.css', ['text/css', JSON.parse(cssLiteral)]);
  routes.set('/plugin.js', ['text/javascript', projectionBundle]);
  browser = await chromium.launch({ executablePath: browserPath, headless: true, args: ['--no-proxy-server'] });
  const page = await browser.newPage({ viewport: { width: 900, height: 760 } });
  await page.route('http://composer-card.fixture/**', route => {
    const item = routes.get(new URL(route.request().url()).pathname);
    assert.ok(item, 'expected a composer fixture resource');
    return route.fulfill({ contentType: item[0], body: item[1] });
  });
  await page.goto('http://composer-card.fixture/');
  await page.waitForFunction(() => window.ready === true);
  assert.equal(await page.locator('style[data-plugin="@deepseek-ai/dsh-client-ui-conversation"][data-path="src/client/skeleton/InputBar.module.css"]').count(), 1,
    'the installed InputBar stylesheet retains its native DocumentStyles owner and path');
  const cards = page.locator('[data-composer-card]');
  const readCards = () => cards.evaluateAll(nodes => nodes.map(card => {
    const input = card.querySelector('[data-composer-input]');
    const placeholder = card.querySelector('[data-composer-placeholder]');
    const { backgroundColor, boxShadow, borderRadius, minHeight, maxWidth } = getComputedStyle(card);
    const { fontSize, lineHeight, paddingLeft, paddingRight, minHeight: inputMinHeight } = getComputedStyle(input);
    return { backgroundColor, boxShadow, borderRadius, minHeight, maxWidth, fontSize, lineHeight, paddingLeft, paddingRight, inputMinHeight,
      placeholderLeft: getComputedStyle(placeholder).left, placeholderOpacity: getComputedStyle(placeholder).opacity,
      heroHintOpacity: getComputedStyle(placeholder, '::after').opacity,
      footerHeight: card.querySelector('button').getBoundingClientRect().height
    };
  }));
  const radius = await page.evaluate(() => CSS.supports('corner-shape', 'superellipse(1.5)') ? '25px' : '20px');

  await t.test('composer input card dark surface and editor geometry', async () => {
    await page.evaluate(() => { document.body.dataset.dscColorScheme = 'dark'; });
    const darkCards = await readCards();
    assert.deepEqual(darkCards.map(c => c.backgroundColor), ['rgb(42, 42, 42)', 'rgb(42, 42, 42)']);
    for (const card of darkCards) {
      assert.equal(card.borderRadius, radius);
      assert.equal(card.boxShadow, 'rgba(255, 255, 255, 0.2) 0px 0px 1px 0px inset');
      assert.equal(card.maxWidth, '736px', 'host width axis stays shared');
      assert.deepEqual([card.fontSize, card.lineHeight, card.paddingLeft, card.paddingRight, card.placeholderLeft],
        ['14px', '20px', '12px', '12px', '12px']);
      assert.equal(card.footerHeight, 28);
    }
    assert.deepEqual(darkCards.map(c => [c.minHeight, c.inputMinHeight]), [['98px', '42px'], ['96px', '44px']]);
    assert.equal(darkCards[0].placeholderOpacity, '0.5');
    assert.equal(darkCards[1].placeholderOpacity, '1', 'hero placeholder alpha is not doubled');
    assert.equal(darkCards[1].heroHintOpacity, '0.5');

    const activeCard = cards.first();
    const input = activeCard.getByRole('textbox');
    const placeholder = activeCard.locator('[data-composer-placeholder]');
    await input.evaluate(el => { el.setAttribute('aria-disabled', 'true'); el.contentEditable = 'false'; });
    assert.equal(await placeholder.evaluate(el => getComputedStyle(el).opacity), '1', 'disabled text keeps the host treatment');
    await input.evaluate((el, workspaceClass) => {
      el.removeAttribute('aria-disabled');
      el.setAttribute('aria-haspopup', 'menu');
      el.closest('[data-composer-card]').classList.add(workspaceClass);
    }, classes.cardWorkspaceTrigger);
    assert.equal(await placeholder.evaluate(el => getComputedStyle(el).opacity), '1', 'workspace prompt keeps the host treatment');
    assert.equal(await activeCard.evaluate(el => getComputedStyle(el, '::after').borderRadius), radius, 'native dashed workspace cue follows the card radius');
    await input.evaluate((el, workspaceClass) => {
      el.removeAttribute('aria-haspopup');
      el.contentEditable = 'true';
      const card = el.closest('[data-composer-card]');
      card.classList.remove(workspaceClass);
      card.style.setProperty('--dsh-content-font-size', '17px');
      card.style.setProperty('--dsh-content-font-delta', '3px');
    }, classes.cardWorkspaceTrigger);
    const [custom] = await readCards();
    assert.deepEqual([custom.fontSize, custom.lineHeight], ['17px', '23px'], 'local typography preserves host font scaling');
  });

  await t.test('composer input card light desktop and narrow-window elevation', async () => {
    await page.evaluate(() => { document.body.dataset.dscColorScheme = 'light'; });
    for (const width of [900, 600]) {
      await page.setViewportSize({ width, height: 760 });
      for (const card of await readCards()) {
        assert.equal(card.backgroundColor, 'rgb(255, 255, 255)');
        assert.equal(card.borderRadius, radius);
        assert.match(card.boxShadow, /0px 0px 0px 1px/);
        assert.match(card.boxShadow, /0px 2px 8px 0px/);
        assert.match(card.boxShadow, new RegExp(`0px 4px ${width < 640 ? 40 : 80}px 8px`));
      }
    }
  });
});

// Renderer-owned isolated fixture: real SlotRegistry renders captured native
// components, but the custom registrations inherit the renderer Loader owner.
// Directory RPCs and workspace adoption use in-memory deferred replies.
async function bootHeroWorkspaceFixture(options = {}) {
  const hostVersion = options.hostVersion ?? '0.3.0-rc.2';
  if (hostVersion) document.body.setAttribute('data-dsc-host-windows', hostVersion);
  else document.body.removeAttribute('data-dsc-host-windows');
  if (options.auditPresentation) {
    const NativeObserver = window.MutationObserver;
    const audit = window.heroPresentationAudit = { created: 0, active: 0, callbacks: 0 };
    window.MutationObserver = class extends NativeObserver {
      constructor(callback) {
        super((records, observer) => { if (this.presentation) audit.callbacks++; callback(records, observer); });
      }
      observe(target, config) {
        if (target === document.body && config.attributeFilter?.includes('data-dsc-host-windows')) {
          if (!this.presentation) { this.presentation = true; audit.created++; }
          if (!this.active) { this.active = true; audit.active++; }
        }
        return super.observe(target, config);
      }
      disconnect() {
        if (this.active) { this.active = false; audit.active--; }
        return super.disconnect();
      }
    };
  }
  const modules = window.fixtureModules;
  // The truncated bootstrap has no app sprite bank. Keep the original host SVGs
  // so native selection checks and Add icons are visible, not only DOM nodes.
  const spriteBank = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  spriteBank.setAttribute('aria-hidden', 'true');
  spriteBank.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden;pointer-events:none';
  for (const name of ['dsw-icon-folder-close-regular', 'dsw-icon-plus-outline-regular', 'dsw-icon-check-outline-regular']) {
    const source = modules['@deepseek-ai/dsh-client-ui-primitives'].ICON_SYMBOLS[name];
    const svg = new DOMParser().parseFromString(source, 'image/svg+xml').documentElement;
    svg.setAttribute('id', name);
    spriteBank.appendChild(document.importNode(svg, true));
  }
  document.body.appendChild(spriteBank);
  await import('/plugin.js');
  const pick = name => modules['@deepseek-ai/dsh-client-ui-' + name];
  const plugin = modules['@anthony/dsh-codex-style'];
  const P = plugin.fixture;
  const W = pick('workspace').fixture;
  const R = modules.react, h = R.createElement;
  const { Context } = modules['@deepseek-ai/cordis'];
  const { createSnapshotStore: source } = modules['@deepseek-ai/dsh-client-store'];
  const rootContext = new Context();
  rootContext.reflect.provide('modules', window.__dsh03System);
  const rendererEntry = await window.__dsh03Apply(rootContext, '@deepseek-ai/dsh-client-ui-renderer');
  const ctx = rendererEntry.fiber.ctx;
  const style = document.createElement('style');
  style.textContent = P.CSS_TEXT;
  document.head.append(style);

  const dictionaries = new Map(), locale = source({ active: 'zh', revision: 0 });
  const translate = ns => (key, params) => {
    const lang = locale.getSnapshot().active, dict = dictionaries.get(ns), common = dictionaries.get('common');
    return (dict?.[lang]?.[key] ?? dict?.en?.[key] ?? common?.[lang]?.[key] ?? common?.en?.[key] ?? key)
      .replace(/\{(\w+)\}/g, (_, name) => String(params?.[name] ?? ''));
  };
  const localeFace = { bind: translate, getSnapshot: locale.getSnapshot, subscribe: locale.subscribe,
    register(ns, active, dictionary) {
      const previous = dictionaries.get(ns);
      const next = typeof active === 'string' ? { ...previous, [active]: dictionary } : active;
      dictionaries.set(ns, next);
      return () => { if (previous) dictionaries.set(ns, previous); else dictionaries.delete(ns); };
    }
  };
  ctx.slots.installLocale(localeFace);
  ctx.reflect.provide('locale', localeFace);
  localeFace.register('common', {
    zh: { close: '关闭', cancel: '取消', 'workspace.defaultName': '默认工作区' },
    en: { close: 'Close', cancel: 'Cancel', 'workspace.defaultName': 'Default workspace' }
  });
  localeFace.register('workspace', { zh: W.zh, en: W.en });

  const calls = [];
  const list = source({ phase: 'ready', items: [
    // Preserve the original fixture's title-only accessible names; the host
    // factory still receives string paths, and setItems can supply full views.
    { workspaceId: 'p1', title: '隔离项目', path: '', sessionIds: [], createdAt: 1, updatedAt: 1 },
    { workspaceId: 'p2', title: '第二项目', path: '', sessionIds: [], createdAt: 1, updatedAt: 1 }
  ], pinnedSessionIds: [], archivedSessionIds: [], ungroupedSessionIds: [] });
  const owner = source({ open: Boolean(options.open), selectedId: 'p1', visible: true, incarnation: 0 });
  const panelInfo = source({ activePanelId: null });
  const connectionState = source({});
  const sessions = source({ phase: 'ready', ids: ['fixture-main', 'fixture-other'], byId: {
    'fixture-main': { id: 'fixture-main', cwd: 'D:/fixture/p1', retainedBy: {} },
    'fixture-same': { id: 'fixture-same', cwd: 'D:/fixture/p1', retainedBy: {} },
    'fixture-other': { id: 'fixture-other', cwd: 'D:/fixture/p2', retainedBy: {} }
  } });
  let directoryRequest, adoptionRequest;
  const pickDirectory = () => {
    calls.push({ kind: 'pick' });
    return new Promise((resolve, reject) => { directoryRequest = { resolve, reject }; });
  };
  const createWorkspace = ({ path }) => {
    calls.push({ kind: 'create', path });
    return new Promise((resolve, reject) => { adoptionRequest = { resolve, reject }; });
  };
  const unexpectedNavigation = () => { throw new Error('unexpected plugin navigation'); };
  const home = 'D:/fixture', folders = new Map([[home, [
    { name: 'p1', path: home + '/p1', hidden: false },
    { name: 'p2', path: home + '/p2', hidden: false }
  ]]]);
  let listingError, folderError;
  const listDirectory = async (path = home) => {
    calls.push({ kind: 'listDirectory', path });
    if (listingError) { const message = listingError; listingError = undefined; throw Error(message); }
    return ({ path, home, truncated: false,
    crumbs: path === home ? [{ name: 'fixture', path: home }]
      : [{ name: 'fixture', path: home }, { name: path.split('/').at(-1), path }],
    entries: folders.get(path) ?? []
  }); };
  const createDirectory = async (path, name) => {
    calls.push({ kind: 'createDirectory', path, name });
    if (folderError) { const message = folderError; folderError = undefined; throw Error(message); }
    const created = path + '/' + name;
    folders.set(path, [...folders.get(path) ?? [], { name, path: created, hidden: false }]);
    folders.set(created, []);
    return created;
  };
  const heroServices = {
    workspaces: { list, create: createWorkspace },
    sessions: { list: sessions, open: unexpectedNavigation },
    layout: { panelInfo, selectPanel: unexpectedNavigation },
    connection: { state: connectionState },
    uiWorkspace: { pickDirectory, listDirectory, createDirectory,
      startSession: unexpectedNavigation, openWorkspace: unexpectedNavigation, openSession: unexpectedNavigation },
    pluginNavigation: { open: unexpectedNavigation }
  };
  if (options.registrationScope) {
    // Sibling providers match the app: root-owned services would be inherited
    // by every descendant and hide missing inject declarations in Cordis.
    await ctx.plugin({ apply(scope) {
      for (const [name, value] of Object.entries(heroServices)) scope.provide(name, value);
    } }).await();
  } else {
    for (const [name, value] of Object.entries(heroServices)) ctx.reflect.provide(name, value);
  }
  ctx.slots.provideRoot({ hooks: { workspaces: list, sessions, panelInfo } });
  // The renderer's root always installs a session-maybe provider, including
  // this hero-only page with no selected session.
  const current = source({ key: undefined, ctx, props: {}, hooks: {}, keyedHooks: {} });
  ctx.slots.installScope('session', {
    current, bindingSource: () => current, renderArea: (_binding, props) => props.children
  });

  const hero = 'conversation.hero.workspace', originalHole = hero + '.directoryFlow';
  const hole = 'workspace.picker.directoryFlow';
  const directoryFlow = {
    getSnapshot: () => ctx.slots.entries(hole).length > 0,
    subscribe: listener => ctx.slots.subscribe(hole, listener)
  };
  const onPick = workspaceId => {
    calls.push({ kind: 'onPick', workspaceId });
    owner.set({ ...owner.getSnapshot(), selectedId: workspaceId, open: false });
  };
  const onClose = () => owner.set({ ...owner.getSnapshot(), open: false });
  function ForgeFixture() {
    const [pending, setPending] = R.useState(false), [replacement, setReplacement] = R.useState(false);
    window.replaceBranch = () => { setPending(false); setReplacement(true); };
    return h('div', { 'data-forge-worktree': '' },
      h('button', { key: String(replacement), disabled: pending, 'aria-haspopup': 'menu', 'aria-expanded': false,
        onClick: () => setPending(true) }, replacement ? '新基准分支' : '基准分支'),
      h('input', { type: 'checkbox', 'aria-label': '使用工作树' }));
  }
  function Hero({ renderSlot }) {
    const anchor = R.useRef(null), state = R.useSyncExternalStore(owner.subscribe, owner.getSnapshot);
    return h('div', { 'data-conversation-content': '', 'data-content-phase': 'hero', 'data-conversation-region': 'composer' },
      h('div', null,
        h('button', { ref: anchor, onClick: () => owner.set({ ...owner.getSnapshot(), open: true }) }, '宿主项目入口'),
        renderSlot(hero, { open: state.open, anchorRef: anchor, selectedId: state.selectedId, onPick, onClose }),
        h('button', null, '标准模式'), renderSlot('conversation.hero.options', {})));
  }
  ctx.slots.register({ name: 'root', children: {
    [hero]: { kind: 'single', scope: 'root' }, 'conversation.hero.options': { kind: 'list', scope: 'root' }
  } },
    function HeroFixtureRoot({ renderSlot }) {
      const state = R.useSyncExternalStore(owner.subscribe, owner.getSnapshot);
      return state.visible ? h(Hero, { key: state.incarnation, renderSlot }) : null;
    });
  ctx.slots.register({ name: 'conversation.hero.options', id: 'fixture-forge-worktree' }, ForgeFixture);
  // Capture real components through their original registration factories.
  // These named children are renderer-owned, not native Loader package scopes.
  let workspaceScope, releaseFactory;
  await ctx.plugin({ name: '@deepseek-ai/dsh-client-ui-workspace', inject: ['slots'], apply(scope) {
    workspaceScope = scope;
    scope.slots.register({ name: hero, locale: 'workspace',
      children: { [originalHole]: { kind: 'single', scope: 'root' } },
      inject: () => ({ createWorkspace, hooks: { directoryFlow: {
        getSnapshot: () => scope.slots.entries(originalHole).length > 0,
        subscribe: listener => scope.slots.subscribe(originalHole, listener)
      } } })
    }, W.WorkspacePicker);
    if (options.factory !== false) releaseFactory = scope.slots.registerFactory({
      name: 'workspace.picker', scope: 'root', locale: 'workspace',
      children: { [hole]: { kind: 'single', scope: 'root' } },
      inject: () => ({ createWorkspace, hooks: { directoryFlow } })
    }, W.WorkspacePickerFactory);
  } }).await();
  if (options.registrationScope) {
    // Run the bundle's exact registration code with its declared plugin inject
    // in this renderer-owned isolated fixture, not a plugin Loader entry.
    ctx.reflect.provide('theme', {});
    await ctx.plugin({ name: '@anthony/dsh-codex-style', inject: plugin.inject, apply: P.registerHero }).await();
  } else {
    const HeroWorkspace = P.makeHeroWorkspace(ctx);
    const heroEntry = options.renderFactoryMissing
      ? function HeroWithoutRenderFactory({ renderFactorySlot, ...input }) { return h(HeroWorkspace, input); }
      : HeroWorkspace;
    ctx.slots.register({ name: hero, priority: -1, registrant: 'fixture-codex-hero' }, heroEntry);
  }
  // Real browse apply installs its dictionaries and factories in a renderer-owned
  // child. Mode switches also register captured components under that owner.
  const browse = await ctx.plugin({ name: '@deepseek-ai/dsh-client-ui-directory-picker-browse',
    inject: pick('directory-picker-browse').inject, apply: pick('directory-picker-browse').apply });
  await browse.await();
  const directoryScopes = { browse: browse.ctx };
  await ctx.plugin({ name: '@deepseek-ai/dsh-client-ui-directory-picker-native', inject: ['slots'],
    apply(scope) { directoryScopes.native = scope; } }).await();
  let releaseDirectory;
  const setDirectoryMode = mode => {
    if (!['native', 'browse', 'none'].includes(mode)) throw Error('Unknown directory mode: ' + mode);
    releaseDirectory?.();
    releaseDirectory = undefined;
    if (options.factory === false || mode === 'none') return;
    releaseDirectory = mode === 'native'
      ? directoryScopes.native.slots.register({ name: hole, inject: () => ({ pick: pickDirectory }) }, pick('directory-picker-native').fixture.NativeDirectoryFlow)
      : directoryScopes.browse.slots.register({ name: hole, locale: 'directory-browser', inject: () => ({ listDirectory, createDirectory }) },
        pick('directory-picker-browse').fixture.BrowseDirectoryFlow);
  };
  setDirectoryMode('native');
  window.__dsh03DocumentStyles.dispose();
  ctx.uiRenderer.mount(document.getElementById('fixture'));

  const setSelectedId = selectedId => owner.set({ ...owner.getSnapshot(), selectedId });
  window.setHeroFixtureSelection = setSelectedId;
  window.heroWorkspaceFixture = {
    calls,
    setItems: items => list.set({ ...list.getSnapshot(), items }),
    setPhase: phase => list.set({ ...list.getSnapshot(), phase }),
    setSelectedId,
    resolveDirectory(path) {
      if (!directoryRequest) throw Error('No pending directory pick');
      const request = directoryRequest; directoryRequest = undefined; request.resolve(path);
    },
    rejectDirectory(message) {
      if (!directoryRequest) throw Error('No pending directory pick');
      const request = directoryRequest; directoryRequest = undefined; request.reject(new Error(message));
    },
    resolveCreateWorkspace(workspace) {
      if (!adoptionRequest) throw Error('No pending workspace adoption');
      const snapshot = list.getSnapshot(), exists = snapshot.items.some(item => item.workspaceId === workspace.workspaceId);
      list.set({ ...snapshot, items: exists
        ? snapshot.items.map(item => item.workspaceId === workspace.workspaceId ? workspace : item)
        : [...snapshot.items, workspace] });
      const request = adoptionRequest; adoptionRequest = undefined; request.resolve(workspace);
    },
    rejectCreateWorkspace(message) {
      if (!adoptionRequest) throw Error('No pending workspace adoption');
      const request = adoptionRequest; adoptionRequest = undefined; request.reject(new Error(message));
    },
    drainMicrotasks: async () => { for (let i = 0; i < 12; i++) await Promise.resolve(); await new Promise(resolve => setTimeout(resolve, 0)); },
    getItems: () => list.getSnapshot().items,
    failNextListing: message => { listingError = message; },
    failNextFolder: message => { folderError = message; },
    setHeroPhase: phase => document.querySelector('[data-conversation-content]').setAttribute('data-content-phase', phase),
    updateUnrelatedSession() {
      const snapshot = sessions.getSnapshot();
      sessions.set({ ...snapshot, byId: { ...snapshot.byId,
        'fixture-other': { ...snapshot.byId['fixture-other'], updatedAt: Date.now() } } });
    },
    setMultipleMainOwners() {
      const snapshot = sessions.getSnapshot();
      sessions.set({ ...snapshot, byId: Object.fromEntries(Object.entries(snapshot.byId).map(([id, row]) =>
        [id, { ...row, retainedBy: { ...row.retainedBy, mainView: 1 } }])) });
    },
    setDirectoryMode,
    withdrawFactory() { releaseDirectory?.(); releaseDirectory = undefined; releaseFactory?.(); },
    restoreFactory() {
      releaseFactory = workspaceScope.slots.registerFactory({
        name: 'workspace.picker', scope: 'root', locale: 'workspace',
        children: { [hole]: { kind: 'single', scope: 'root' } },
        inject: () => ({ createWorkspace, hooks: { directoryFlow } })
      }, W.WorkspacePickerFactory);
      setDirectoryMode('native');
    },
    setLanguage: active => locale.set({ active, revision: locale.getSnapshot().revision + 1 }),
    setPanelId: activePanelId => panelInfo.set({ activePanelId }),
    setMainSessionId(id) {
      const snapshot = sessions.getSnapshot(), byId = { ...snapshot.byId };
      if (id != null && !byId[id]) byId[id] = { id, retainedBy: {} };
      for (const key of Object.keys(byId)) byId[key] = { ...byId[key], retainedBy: {
        ...byId[key].retainedBy, mainView: key === id ? 1 : 0
      } };
      sessions.set({ ...snapshot, ids: Object.keys(byId), byId });
    },
    updateConnection: () => connectionState.set({ connected: true, revision: Date.now() }),
    resetConnection: () => ctx.emit('connection/reset'),
    showHero: visible => owner.set({ ...owner.getSnapshot(), visible }),
    remountHero: () => owner.set({ ...owner.getSnapshot(), visible: true, incarnation: owner.getSnapshot().incarnation + 1 })
  };
}

// 使用真实浏览器 Tab 顺序与 MutationObserver；hero 在 renderer-owned isolated fixture 中使用真实 registry/factory。
async function chromeMenuFixture(t, mode, options = {}) {
  const packageId = name => '@deepseek-ai/dsh-client-ui-' + name;
  const fixtureHost = createDsh03Host(asarPath, {
    packages: ['primitives', ...(mode === 'hero'
      ? ['workspace', 'directory-picker-native', 'directory-picker-browse'] : [])].map(packageId),
    expose: mode === 'hero' ? {
      [packageId('workspace')]: 'WorkspacePickerFactory, WorkspacePicker, zh, en',
      [packageId('directory-picker-native')]: 'NativeDirectoryFlow',
      [packageId('directory-picker-browse')]: 'BrowseDirectoryFlow'
    } : {},
  });
  let browser, routes;
  t.after(async () => { try { await browser?.close(); } finally { routes?.clear(); fixtureHost.close(); } });
  routes = new Map(fixtureHost.routes);
  const productionBundle = await readFile(new URL('../lib/client.js', import.meta.url), 'utf8');
  const registerSource = productionBundle.match(/  const register = \(scope, name, component, inject\) =>[\s\S]*?\n  \};/)?.[0];
  const heroRegistration = productionBundle.match(/  ctx\.inject\(\['workspaces'\][\s\S]*?\n  \/\/ 由宿主等待目录/)?.[0]?.replace(/\n  \/\/ 由宿主等待目录$/, '');
  assert.ok(registerSource && heroRegistration, 'extract the exact shared register and production hero injection boundary');
  const bundle = productionBundle.replace('    return module.exports;',
    'module.exports.fixture = { makeHeroWorkspace, makeGearLauncher, Popover, CSS_TEXT, registerHero(ctx) {\n'
      + registerSource + '\n' + heroRegistration + '\n} }; return module.exports;');
  const html = mode === 'hero'
    ? '<!doctype html><html><head><meta charset="utf-8"><link rel="icon" href="data:,">'
      + '<link rel="stylesheet" href="/host.css">'
      + '</head><body data-dsh-codex-style="fixture"><div id="fixture"></div><script type="module">'
      + "import '/host.js';\nawait (" + bootHeroWorkspaceFixture.toString() + ')(' + JSON.stringify(options) + ');'
      + '</script></body></html>'
    : `<!doctype html><html><head><meta charset="utf-8"><link rel="icon" href="data:,"><link rel="stylesheet" href="/host.css"></head>
<body data-dsh-codex-style="fixture"><div id="fixture"></div><script type="module">
import '/host.js';
await import('/plugin.js');
const plugin = fixtureModules['@anthony/dsh-codex-style'];
const {makeHeroWorkspace, makeGearLauncher, Popover, CSS_TEXT} = plugin.fixture;
const {createElement: h, useEffect, useRef, useState} = fixtureModules.react;
const {Context} = fixtureModules['@deepseek-ai/cordis'];
const {createSnapshotStore: source} = fixtureModules['@deepseek-ai/dsh-client-store'];
const rootContext = new Context();
rootContext.reflect.provide('modules', window.__dsh03System);
const rendererEntry = await window.__dsh03Apply(rootContext, '@deepseek-ai/dsh-client-ui-renderer');
const ctx = rendererEntry.fiber.ctx;
const current = source({key: undefined, ctx, props: {}, hooks: {}, keyedHooks: {}});
ctx.slots.installScope('session', {current, bindingSource: () => current, renderArea: (_binding, props) => props.children});
const style = document.createElement('style');
style.textContent = CSS_TEXT;
document.head.append(style);
function View() {
  const anchor = useRef(null);
  const [open, setOpen] = useState(false);
  return h(fixtureModules.react.Fragment, null,
    h('button', {ref: anchor, 'aria-expanded': open, onClick: () => setOpen(!open)}, '视图选项'),
    open && h(Popover, {anchor, label: '视图选项', onClose: () => setOpen(false), placement: 'bottom-start', localKeys: true},
      h('button', {role: 'menuitem'}, '整理侧边栏')));
}
const gearCalls = {profile: [], settings: [], footer: [], external: []};
const profileRequests = [];
const footerState = source({entries: 0, items: 0});
const footerEntries = new Map();
const setFooter = ({entries = 0, items = entries, hidden = false, drawer = false, opensDialog = false} = {}) => {
  for (const [index, release] of footerEntries) if (index >= entries) { release(); footerEntries.delete(index); }
  for (let index = 0; index < entries; index++) if (!footerEntries.has(index)) {
    footerEntries.set(index, ctx.slots.register({name: 'sidebar.footer.action', id: 'fixture-footer-' + index, order: index},
      function FooterAction({footer, openFooterDialog}) {
        if (index >= footer.items) return null;
        return h('div', {hidden: footer.hidden}, h('button', {onClick: () => {
          gearCalls.footer.push(index);
          if (footer.opensDialog) openFooterDialog();
        }}, '第三方入口 ' + (index + 1)));
      }));
  }
  footerState.set({entries, items, hidden, drawer, opensDialog});
};
let profileReply = {ok: true, value: {status: 'ready', value: {name: '测试账号', avatarUrl: '/unused-avatar'}}};
const GearLauncher = makeGearLauncher({
  modules: window.__dsh03System,
  locale: {getSnapshot: () => ({active: 'zh-CN'})},
  remote: {account: {getProfile: client => {
    gearCalls.profile.push(client);
    if (profileReply === 'reject') return Promise.reject(new Error('profile unavailable'));
    if (profileReply === 'defer') return new Promise(resolve => profileRequests.push(resolve));
    return Promise.resolve(profileReply);
  }}},
  slots: ctx.slots
});
function Gear({renderSlot}) {
  const [settingsOpen, setSettingsOpen] = useState(false);
  const footer = fixtureModules.react.useSyncExternalStore(footerState.subscribe, footerState.getSnapshot);
  const [footerDialog, setFooterDialog] = useState(false);
  const footerDialogControl = useRef(null);
  useEffect(() => { if (footerDialog) footerDialogControl.current?.focus(); }, [footerDialog]);
  const [shortcut, setShortcut] = useState({keys: ['Ctrl', '+', ','], aria: 'Control+,'});
  const hostSettings = useRef(null);
  useEffect(() => { if (settingsOpen) hostSettings.current?.focus(); }, [settingsOpen]);
  window.gearFixture = {
    setShortcut, setSettingsOpen, calls: gearCalls,
    setFooter,
    setProfileReply: value => { profileReply = value; },
    resolveProfile: (index, value) => profileRequests[index](value)
  };
  return h(fixtureModules.react.Fragment, null,
    h('button', {style: {position: 'fixed', top: 8, right: 8}}, '菜单外部'),
    renderSlot('sidebar', {footer, openFooterDialog: () => setFooterDialog(true)}),
    footerDialog && h('div', {role: 'dialog', 'aria-label': '第三方独立浮层'},
      h('button', {ref: footerDialogControl, onKeyDown: e => {
        if (e.key === 'Escape') {
          e.preventDefault();
          setFooterDialog(false);
        }
      }}, '第三方独立控件')),
    settingsOpen && h('button', {ref: hostSettings}, '宿主设置面板'),
    h(GearLauncher, {settingsOpen, settingsShortcut: shortcut, openSettings: (...args) => {
      gearCalls.settings.push(args);
      setSettingsOpen(true);
    }}));
}
const Fixture = location.hash === '#gear' ? Gear : View;
if (Fixture === Gear) {
  document.body.dataset.dshCodexChrome = 'fixture';
  window.open = (...args) => { gearCalls.external.push(args); return null; };
}
ctx.slots.register({name: 'root', children: {sidebar: {kind: 'single', scope: 'root'}}},
  function ChromeFixtureRoot({renderSlot}) { return h(Fixture, {renderSlot}); });
ctx.slots.register({name: 'sidebar', children: {'sidebar.footer.action': {kind: 'list', scope: 'root'}}},
  function Sidebar({renderSlot, footer, openFooterDialog}) {
    return h('div', {key: footer.drawer ? 'drawer' : 'normal', 'data-sidebar-drawer': footer.drawer ? '' : undefined},
      h('div', null, h('div', {'data-test-footer-host': ''},
        renderSlot('sidebar.footer.action', {footer, openFooterDialog}))));
  });
window.__dsh03DocumentStyles.dispose();
ctx.uiRenderer.mount(document.getElementById('fixture'));
</script></body></html>`;
  routes.set('/', ['text/html', html]);
  routes.set('/plugin.js', ['text/javascript', bundle]);
  browser = await chromium.launch({ executablePath: browserPath, headless: true, args: ['--no-proxy-server'] });
  const page = await browser.newPage();
  page.setDefaultTimeout(mode === 'hero' ? 3000 : 5000);
  const heroErrors = [], heroRequests = [];
  if (mode === 'hero') {
    page.on('pageerror', error => heroErrors.push(error.message));
    page.on('console', message => {
      if (message.type() === 'error') heroErrors.push(message.text());
    });
    t.after(() => {
      assert.deepEqual(heroErrors, [], 'hero fixture has no page or renderer errors');
      assert.deepEqual(heroRequests, [], 'hero fixture makes no external or unexpected requests');
    });
  }
  await page.route('**/*', route => {
    const url = new URL(route.request().url());
    const asset = mode !== 'hero' || url.origin === 'http://chrome-menu.fixture' ? routes.get(url.pathname) : undefined;
    if (asset) return route.fulfill({ contentType: asset[0], body: asset[1] });
    if (mode === 'hero') { heroRequests.push(url.href); return route.abort(); }
    return route.fulfill({ status: 404 });
  });
  const avatarRequests = [];
  if (mode === 'gear') page.on('request', request => {
    if (new URL(request.url()).pathname === '/unused-avatar') avatarRequests.push(request.url());
  });
  await page.goto('http://chrome-menu.fixture/#' + mode);
  if (mode === 'hero') {
    try {
      await page.waitForFunction(() => Boolean(window.heroWorkspaceFixture));
      await page.locator('[data-dsc-composer-context] > button').waitFor();
    } catch (error) {
      throw new Error('Hero workspace fixture did not load: ' + heroErrors.join(' | '), { cause: error });
    }
    assert.deepEqual(heroErrors, [], 'the real hero registry and captured factory assemble in a renderer-owned isolated fixture without errors');
  }
  if (mode === 'gear') {
    await page.waitForFunction(() => window.gearFixture);
    t.after(() => assert.deepEqual(avatarRequests, [], 'the launcher does not request a profile avatar'));
  }
  return page;
}

test('hero workspace renderer-owned isolated fixture mounts the strip and captured factory', { skip: modelPickerBrowserSkip }, async t => {
  const page = await chromeMenuFixture(t, 'hero', { registrationScope: true });
  assert.equal(await page.locator('[data-dsc-composer-context]').count(), 1, 'the gray strip survives the bundle\'s declared injection scope');
  await page.locator('[data-dsc-composer-context] > button').click();
  const menu = page.getByRole('menu').filter({ has: page.getByRole('menuitem', { name: /^添加工作区(?:…)?$/ }) });
  await menu.waitFor();
  assert.equal(await menu.getByRole('menuitem', { name: '隔离项目', exact: true }).count(), 1);
  assert.equal(await menu.getByRole('menuitem', { name: /^添加工作区(?:…)?$/ }).count(), 1, 'the captured workspace factory footer is retained');
  assert.deepEqual(await page.locator('[data-slot-factory="workspace.picker"]').evaluateAll(nodes =>
    nodes.map(node => node.getAttribute('data-plugin'))), ['@deepseek-ai/dsh-client-ui-renderer'],
  'the captured workspace factory has the isolated fixture renderer owner, not native package ownership');
});

test('hero workspace add delegates once to the persistent factory in a renderer-owned isolated fixture', { skip: modelPickerBrowserSkip }, async t => {
  const page = await chromeMenuFixture(t, 'hero');
  const trigger = page.locator('[data-dsc-composer-context] > button');
  await trigger.click();
  const menu = page.getByRole('menu').filter({
    has: page.getByRole('menuitem', { name: /^添加工作区(?:…)?$/ })
  });
  await menu.waitFor();
  await menu.getByRole('menuitem', { name: /^添加工作区(?:…)?$/ }).click();
  await menu.waitFor({ state: 'detached' });
  await page.waitForFunction(() =>
    window.heroWorkspaceFixture.calls.filter(x => x.kind === 'pick').length === 1);
  await page.evaluate(() => window.heroWorkspaceFixture.resolveDirectory('D:/fixture/new'));
  await page.waitForFunction(() =>
    window.heroWorkspaceFixture.calls.some(x => x.kind === 'create'));
  await page.evaluate(() => window.heroWorkspaceFixture.resolveCreateWorkspace({
    workspaceId: 'new', path: 'D:/fixture/new', title: '新工作区',
    sessionIds: [], createdAt: 1, updatedAt: 1
  }));
  await page.getByRole('button', { name: '新工作区', exact: true }).waitFor();
  assert.deepEqual(await page.evaluate(() => window.heroWorkspaceFixture.calls), [
    { kind: 'pick' },
    { kind: 'create', path: 'D:/fixture/new' },
    { kind: 'onPick', workspaceId: 'new' }
  ]);
});

async function startHeroAdoption(page, path = 'D:/fixture/late') {
  await page.locator('[data-dsc-composer-context] > button').click();
  await page.getByRole('menuitem', { name: /^添加工作区(?:…)?$/ }).click();
  await page.waitForFunction(() => window.heroWorkspaceFixture.calls.some(x => x.kind === 'pick'));
  await page.evaluate(path => window.heroWorkspaceFixture.resolveDirectory(path), path);
  await page.waitForFunction(() => window.heroWorkspaceFixture.calls.some(x => x.kind === 'create'));
}
async function finishHeroAdoption(page, id = 'late') {
  await page.evaluate(async id => {
    const f = window.heroWorkspaceFixture;
    f.resolveCreateWorkspace({ workspaceId: id, path: 'D:/fixture/' + id, title: id,
      sessionIds: [], createdAt: 1, updatedAt: 1 });
    await f.drainMicrotasks();
  }, id);
}
for (const [name, invalidate] of [
  ['unmount', async page => {
    await page.evaluate(() => window.heroWorkspaceFixture.showHero(false));
    await page.locator('[data-dsc-composer-context]').waitFor({ state: 'detached' });
    await page.evaluate(() => window.heroWorkspaceFixture.remountHero());
    await page.locator('[data-dsc-composer-context]').waitFor();
  }],
  ['same workspace main Session change', page => page.evaluate(async () => {
    const f = window.heroWorkspaceFixture; f.setMainSessionId('fixture-same'); await f.drainMicrotasks();
  })],
  ['panel away and back', page => page.evaluate(async () => {
    const f = window.heroWorkspaceFixture; f.setPanelId('plugins'); await f.drainMicrotasks();
    f.setPanelId(null); await f.drainMicrotasks();
  })],
  ['selectedId away and back', page => page.evaluate(async () => {
    const f = window.heroWorkspaceFixture; f.setSelectedId('p2'); await f.drainMicrotasks();
    f.setSelectedId('p1'); await f.drainMicrotasks();
  })],
  ['connection reset', page => page.evaluate(async () => {
    const f = window.heroWorkspaceFixture; f.resetConnection(); await f.drainMicrotasks();
  })],
  ['new request replaces old', async page => {
    await page.locator('[data-dsc-composer-context] > button').click();
    await page.getByRole('menu').waitFor();
  }]
]) {
  test('hero workspace add rejects late adoption after ' + name, { skip: modelPickerBrowserSkip }, async t => {
    const page = await chromeMenuFixture(t, 'hero');
    if (name === 'same workspace main Session change') await page.evaluate(() => window.heroWorkspaceFixture.setMainSessionId('fixture-main'));
    await startHeroAdoption(page);
    await invalidate(page);
    await finishHeroAdoption(page);
    assert.deepEqual(await page.evaluate(() => window.heroWorkspaceFixture.calls.filter(x => x.kind === 'onPick')), []);
    assert.equal(await page.evaluate(() => window.heroWorkspaceFixture.getItems().some(x => x.workspaceId === 'late')), true,
      'successful host creation remains in the public workspace snapshot');
  });
}
// Resolve the native picker only AFTER a replacement UI request. The native
// occupant forwards its latest callback, unlike an already-started adoption.
for (const [name, mutate] of [
  ['main Session changed', page => page.evaluate(async () => {
    const f = window.heroWorkspaceFixture; f.setMainSessionId('fixture-same'); await f.drainMicrotasks();
  })],
  ['panel away/back', page => page.evaluate(async () => {
    const f = window.heroWorkspaceFixture; f.setPanelId('plugins'); await f.drainMicrotasks();
    f.setPanelId(null); await f.drainMicrotasks();
  })],
  ['same context replacement', async () => {}],
  ['selected away/back', page => page.evaluate(async () => {
    const f = window.heroWorkspaceFixture; f.setSelectedId('p2'); await f.drainMicrotasks();
    f.setSelectedId('p1'); await f.drainMicrotasks();
  })]
]) {
  test('hero workspace add pending native chooser rejects ' + name + ' then reopen', { skip: modelPickerBrowserSkip }, async t => {
    const page = await chromeMenuFixture(t, 'hero', { registrationScope: true });
    await openHeroAdd(page);
    await page.waitForFunction(() => window.heroWorkspaceFixture.calls.filter(x => x.kind === 'pick').length === 1);
    await mutate(page);
    await page.locator('[data-dsc-composer-context] > button').click();
    const add = page.getByRole('menuitem', { name: /^添加工作区(?:…)?$/ });
    await add.waitFor();
    assert.equal(await add.isDisabled(), true, 'old native picker still owns the host flow');
    await page.evaluate(() => window.heroWorkspaceFixture.resolveDirectory('D:/fixture/late'));
    await page.waitForFunction(() => window.heroWorkspaceFixture.calls.some(x => x.kind === 'create'));
    await finishHeroAdoption(page);
    assert.deepEqual(await heroCalls(page, 'onPick'), [], 'a new UI request cannot authorize the old native picker');
    assert.equal((await heroCalls(page, 'pick')).length, 1);
    assert.equal((await heroCalls(page, 'create')).length, 1);
    assert.equal(await page.evaluate(() => window.heroWorkspaceFixture.getItems().some(x => x.workspaceId === 'late')), true);
  });
}
for (const empty of [false, true]) {
  test('hero workspace add pending native cancel permits fresh request with ' + (empty ? 'empty' : 'listed') + ' menu', { skip: modelPickerBrowserSkip }, async t => {
    const page = await chromeMenuFixture(t, 'hero', { registrationScope: true });
    if (empty) {
      await page.evaluate(() => window.heroWorkspaceFixture.setItems([]));
      await page.locator('[data-dsc-composer-context] > button').click();
    } else await openHeroAdd(page);
    await page.waitForFunction(() => window.heroWorkspaceFixture.calls.filter(x => x.kind === 'pick').length === 1);
    // Reopen while busy, then cancel WITHOUT closing the reopened menu.
    await page.locator('[data-dsc-composer-context] > button').click();
    if (!empty) await page.getByRole('menu').waitFor();
    await page.evaluate(async () => { const f = window.heroWorkspaceFixture; f.resolveDirectory(null); await f.drainMicrotasks(); });
    if (!empty) {
      const add = page.getByRole('menuitem', { name: /^添加工作区(?:…)?$/ });
      await page.waitForFunction(() => [...document.querySelectorAll('button[role="menuitem"]')].some(x => !x.disabled));
      await add.click();
    } // Empty ready list auto-starts a fresh flow on cancellation.
    await page.waitForFunction(() => window.heroWorkspaceFixture.calls.filter(x => x.kind === 'pick').length === 2);
    await page.evaluate(() => window.heroWorkspaceFixture.resolveDirectory('D:/fixture/fresh'));
    await page.waitForFunction(() => window.heroWorkspaceFixture.calls.some(x => x.kind === 'create'));
    await finishHeroAdoption(page, 'fresh');
    assert.deepEqual(await heroCalls(page, 'onPick'), [{ kind: 'onPick', workspaceId: 'fresh' }]);
  });
  test('hero workspace add pending native chooser rejects replacement with ' + (empty ? 'empty' : 'listed') + ' menu', { skip: modelPickerBrowserSkip }, async t => {
    const page = await chromeMenuFixture(t, 'hero', { registrationScope: true });
    if (empty) {
      await page.evaluate(() => window.heroWorkspaceFixture.setItems([]));
      await page.locator('[data-dsc-composer-context] > button').click();
    } else await openHeroAdd(page);
    await page.waitForFunction(() => window.heroWorkspaceFixture.calls.filter(x => x.kind === 'pick').length === 1);
    await page.locator('[data-dsc-composer-context] > button').click();
    if (!empty) await page.getByRole('menu').waitFor();
    await page.evaluate(() => window.heroWorkspaceFixture.resolveDirectory('D:/fixture/late'));
    await page.waitForFunction(() => window.heroWorkspaceFixture.calls.some(x => x.kind === 'create'));
    await finishHeroAdoption(page);
    assert.deepEqual(await heroCalls(page, 'onPick'), []);
  });
}

test('hero workspace add stable pending native chooser accepts normal snapshot updates', { skip: modelPickerBrowserSkip }, async t => {
  const page = await chromeMenuFixture(t, 'hero', { registrationScope: true });
  await openHeroAdd(page);
  await page.waitForFunction(() => window.heroWorkspaceFixture.calls.some(x => x.kind === 'pick'));
  await page.evaluate(async () => {
    const f = window.heroWorkspaceFixture; f.updateConnection(); f.updateUnrelatedSession(); await f.drainMicrotasks();
  });
  await page.evaluate(() => window.heroWorkspaceFixture.resolveDirectory('D:/fixture/stable'));
  await page.waitForFunction(() => window.heroWorkspaceFixture.calls.some(x => x.kind === 'create'));
  await finishHeroAdoption(page, 'stable');
  assert.deepEqual(await heroCalls(page, 'onPick'), [{ kind: 'onPick', workspaceId: 'stable' }]);
});
test('hero workspace add pending cancel allows existing choice in the reopened menu', { skip: modelPickerBrowserSkip }, async t => {
  const page = await chromeMenuFixture(t, 'hero', { registrationScope: true });
  await openHeroAdd(page);
  await page.waitForFunction(() => window.heroWorkspaceFixture.calls.some(x => x.kind === 'pick'));
  await page.locator('[data-dsc-composer-context] > button').click();
  await page.getByRole('menu').waitFor();
  await page.evaluate(async () => { const f = window.heroWorkspaceFixture; f.resolveDirectory(null); await f.drainMicrotasks(); });
  await page.getByRole('menuitem', { name: '第二项目', exact: true }).click();
  assert.deepEqual(await heroCalls(page, 'onPick'), [{ kind: 'onPick', workspaceId: 'p2' }]);
  assert.deepEqual(await heroCalls(page, 'create'), []);
});
test('hero workspace add factory withdrawal permits fallback choice after old pending flow', { skip: modelPickerBrowserSkip }, async t => {
  const page = await chromeMenuFixture(t, 'hero', { registrationScope: true });
  await openHeroAdd(page);
  await page.waitForFunction(() => window.heroWorkspaceFixture.calls.some(x => x.kind === 'pick'));
  await page.evaluate(async () => {
    const f = window.heroWorkspaceFixture; f.withdrawFactory(); await f.drainMicrotasks();
    f.resolveDirectory('D:/fixture/withdrawn'); await f.drainMicrotasks();
  });
  await page.locator('[data-dsc-composer-context] > button').click();
  await page.getByRole('menuitemradio', { name: /第二项目/ }).click();
  assert.deepEqual(await heroCalls(page, 'onPick'), [{ kind: 'onPick', workspaceId: 'p2' }]);
  assert.deepEqual(await heroCalls(page, 'create'), []);
});
test('hero workspace add pending replacement error permits a fresh host retry', { skip: modelPickerBrowserSkip }, async t => {
  const page = await chromeMenuFixture(t, 'hero', { registrationScope: true });
  await openHeroAdd(page);
  await page.waitForFunction(() => window.heroWorkspaceFixture.calls.some(x => x.kind === 'pick'));
  const trigger = page.locator('[data-dsc-composer-context] > button');
  await trigger.click();
  await page.getByRole('menu').waitFor();
  await trigger.click();
  await page.evaluate(() => window.heroWorkspaceFixture.rejectDirectory('old picker error'));
  await page.getByRole('alert').filter({ hasText: 'old picker error' }).waitFor();
  await page.getByRole('button', { name: /重新选择|Choose again/ }).click();
  await page.waitForFunction(() => window.heroWorkspaceFixture.calls.filter(x => x.kind === 'pick').length === 2);
  await page.evaluate(() => window.heroWorkspaceFixture.resolveDirectory('D:/fixture/retry'));
  await page.waitForFunction(() => window.heroWorkspaceFixture.calls.some(x => x.kind === 'create'));
  await finishHeroAdoption(page, 'retry');
  assert.deepEqual(await heroCalls(page, 'onPick'), [{ kind: 'onPick', workspaceId: 'retry' }]);
});
test('hero workspace add surviving adoption cannot borrow restored factory fresh operation', { skip: modelPickerBrowserSkip }, async t => {
  const page = await chromeMenuFixture(t, 'hero', { registrationScope: true });
  await page.evaluate(() => window.heroWorkspaceFixture.setMainSessionId('fixture-main'));
  await startHeroAdoption(page, 'D:/fixture/old-adoption');
  await page.evaluate(async () => { const f = window.heroWorkspaceFixture; f.withdrawFactory(); await f.drainMicrotasks(); });
  await page.locator('[data-dsc-composer-context] > button').click();
  await page.getByRole('menuitemradio', { name: /第二项目/ }).waitFor();
  await page.evaluate(async () => { const f = window.heroWorkspaceFixture; f.restoreFactory(); await f.drainMicrotasks(); });
  const add = page.getByRole('menuitem', { name: /^添加工作区(?:…)?$/ });
  await add.waitFor();
  assert.equal(await add.isDisabled(), false);
  await add.click();
  await page.waitForFunction(() => window.heroWorkspaceFixture.calls.filter(x => x.kind === 'pick').length === 2);
  await finishHeroAdoption(page, 'old-adoption');
  assert.deepEqual(await heroCalls(page, 'onPick'), [], 'old adoption cannot read the future operation owner');
  assert.equal(await page.evaluate(() => window.heroWorkspaceFixture.getItems().some(x => x.workspaceId === 'old-adoption')), true);
  await page.evaluate(() => window.heroWorkspaceFixture.resolveDirectory('D:/fixture/fresh-operation'));
  await page.waitForFunction(() => window.heroWorkspaceFixture.calls.filter(x => x.kind === 'create').length === 2);
  await finishHeroAdoption(page, 'fresh-operation');
  assert.deepEqual(await heroCalls(page, 'onPick'), [{ kind: 'onPick', workspaceId: 'fresh-operation' }]);
  assert.equal((await heroCalls(page, 'pick')).length, 2);
  assert.equal((await heroCalls(page, 'create')).length, 2);
});

test('hero workspace add keyboard command pins native operation across replacement', { skip: modelPickerBrowserSkip }, async t => {
  const page = await chromeMenuFixture(t, 'hero', { registrationScope: true });
  await page.locator('[data-dsc-composer-context] > button').click();
  await page.getByRole('menuitem', { name: /^添加工作区(?:…)?$/ }).press('Enter');
  await page.waitForFunction(() => window.heroWorkspaceFixture.calls.some(x => x.kind === 'pick'));
  await page.locator('[data-dsc-composer-context] > button').click();
  await page.getByRole('menu').waitFor();
  await page.evaluate(() => window.heroWorkspaceFixture.resolveDirectory('D:/fixture/late'));
  await page.waitForFunction(() => window.heroWorkspaceFixture.calls.some(x => x.kind === 'create'));
  await finishHeroAdoption(page);
  assert.deepEqual(await heroCalls(page, 'onPick'), []);
});

for (const name of ['normal upsert', 'unrelated Session update', 'stable connection update']) {
  test('hero workspace add accepts adoption after ' + name, { skip: modelPickerBrowserSkip }, async t => {
    const page = await chromeMenuFixture(t, 'hero');
    await startHeroAdoption(page);
    if (name === 'unrelated Session update') await page.evaluate(() => window.heroWorkspaceFixture.updateUnrelatedSession());
    if (name === 'stable connection update') await page.evaluate(() => window.heroWorkspaceFixture.updateConnection());
    await finishHeroAdoption(page);
    assert.deepEqual(await page.evaluate(() => window.heroWorkspaceFixture.calls.filter(x => x.kind === 'onPick')),
      [{ kind: 'onPick', workspaceId: 'late' }]);
  });
}

async function openHeroAdd(page) {
  await page.locator('[data-dsc-composer-context] > button').click();
  await page.getByRole('menuitem', { name: /^添加工作区(?:…)?$/ }).click();
}
async function heroCalls(page, kind) {
  return page.evaluate(kind => window.heroWorkspaceFixture.calls.filter(x => x.kind === kind), kind);
}
for (const name of ['native cancel', 'picker error retry', 'create error retry']) {
  test('hero workspace add ' + name + ' uses the host flow', { skip: modelPickerBrowserSkip }, async t => {
    const page = await chromeMenuFixture(t, 'hero');
    await openHeroAdd(page);
    await page.waitForFunction(() => window.heroWorkspaceFixture.calls.filter(x => x.kind === 'pick').length === 1);
    if (name === 'native cancel') {
      await page.evaluate(async () => { const f = window.heroWorkspaceFixture; f.resolveDirectory(null); await f.drainMicrotasks(); });
      assert.deepEqual(await heroCalls(page, 'create'), []);
      assert.deepEqual(await heroCalls(page, 'onPick'), []);
      await openHeroAdd(page);
    } else {
      if (name === 'picker error retry') await page.evaluate(() => window.heroWorkspaceFixture.rejectDirectory('picker denied'));
      else {
        await page.evaluate(() => window.heroWorkspaceFixture.resolveDirectory('D:/fixture/error'));
        await page.waitForFunction(() => window.heroWorkspaceFixture.calls.some(x => x.kind === 'create'));
        await page.evaluate(() => window.heroWorkspaceFixture.rejectCreateWorkspace('create denied'));
      }
      await page.getByRole('alert').filter({ hasText: name === 'picker error retry' ? 'picker denied' : 'create denied' }).waitFor();
      assert.deepEqual(await heroCalls(page, 'onPick'), []);
      await page.getByRole('button', { name: /重新选择|Choose again/ }).click();
    }
    await page.waitForFunction(() => window.heroWorkspaceFixture.calls.filter(x => x.kind === 'pick').length === 2);
    await page.evaluate(() => window.heroWorkspaceFixture.resolveDirectory('D:/fixture/retry'));
    await page.waitForFunction(count => window.heroWorkspaceFixture.calls.filter(x => x.kind === 'create').length === count, name === 'create error retry' ? 2 : 1);
    await finishHeroAdoption(page, 'retry');
    assert.deepEqual(await heroCalls(page, 'onPick'), [{ kind: 'onPick', workspaceId: 'retry' }]);
    assert.equal((await heroCalls(page, 'pick')).length, 2);
  });
}
for (const phase of ['ready', 'pending']) {
  test('hero workspace add empty ' + phase + ' follows host baseline semantics', { skip: modelPickerBrowserSkip }, async t => {
    const page = await chromeMenuFixture(t, 'hero');
    await page.evaluate(phase => { const f = window.heroWorkspaceFixture; f.setItems([]); f.setPhase(phase); }, phase);
    await page.locator('[data-dsc-composer-context] > button').click();
    if (phase === 'pending') {
      await page.getByRole('status').waitFor();
      assert.deepEqual(await heroCalls(page, 'pick'), []);
      await page.evaluate(() => window.heroWorkspaceFixture.setPhase('ready'));
    }
    await page.waitForFunction(() => window.heroWorkspaceFixture.calls.filter(x => x.kind === 'pick').length === 1);
    await page.evaluate(() => window.heroWorkspaceFixture.resolveDirectory('D:/fixture/empty'));
    await page.waitForFunction(() => window.heroWorkspaceFixture.calls.some(x => x.kind === 'create'));
    await finishHeroAdoption(page, 'empty');
    assert.deepEqual(await heroCalls(page, 'onPick'), [{ kind: 'onPick', workspaceId: 'empty' }]);
  });
}
test('hero workspace add no flow retains existing selection and empty stays inert', { skip: modelPickerBrowserSkip }, async t => {
  const page = await chromeMenuFixture(t, 'hero');
  await page.evaluate(() => window.heroWorkspaceFixture.setDirectoryMode('none'));
  await page.locator('[data-dsc-composer-context] > button').click();
  assert.equal(await page.getByRole('menuitem', { name: /^添加工作区(?:…)?$/ }).count(), 0);
  await page.getByRole('menuitem', { name: '第二项目', exact: true }).click();
  assert.deepEqual(await heroCalls(page, 'onPick'), [{ kind: 'onPick', workspaceId: 'p2' }]);
  await page.evaluate(() => window.heroWorkspaceFixture.setItems([]));
  await page.locator('[data-dsc-composer-context] > button').click();
  await page.evaluate(() => window.heroWorkspaceFixture.drainMicrotasks());
  assert.equal(await page.getByRole('menu').count(), 0);
  assert.deepEqual(await heroCalls(page, 'pick'), []);
});
test('hero workspace add consecutive requests stay host busy until adoption settles', { skip: modelPickerBrowserSkip }, async t => {
  const page = await chromeMenuFixture(t, 'hero');
  await openHeroAdd(page);
  await page.waitForFunction(() => window.heroWorkspaceFixture.calls.some(x => x.kind === 'pick'));
  const trigger = page.locator('[data-dsc-composer-context] > button');
  await trigger.click();
  assert.equal(await page.getByRole('menuitem', { name: /^添加工作区(?:…)?$/ }).isDisabled(), true);
  assert.equal(await page.getByRole('menuitem', { name: '第二项目', exact: true }).isDisabled(), true);
  assert.equal((await heroCalls(page, 'pick')).length, 1);
  await trigger.click();
  await page.evaluate(() => window.heroWorkspaceFixture.resolveDirectory('D:/fixture/busy'));
  await page.waitForFunction(() => window.heroWorkspaceFixture.calls.some(x => x.kind === 'create'));
  await trigger.click();
  assert.equal(await page.getByRole('menuitem', { name: /^添加工作区(?:…)?$/ }).isDisabled(), true);
  await finishHeroAdoption(page, 'busy');
  assert.deepEqual(await heroCalls(page, 'onPick'), [], 'new owner does not adopt the previous busy request');
  assert.equal((await heroCalls(page, 'create')).length, 1);
});
for (const name of ['mode withdrawal', 'multiple main owners', 'hero phase withdrawal']) {
  test('hero workspace add ' + name + ' fails closed', { skip: modelPickerBrowserSkip }, async t => {
    const page = await chromeMenuFixture(t, 'hero');
    if (name === 'mode withdrawal') {
      await openHeroAdd(page);
      await page.waitForFunction(() => window.heroWorkspaceFixture.calls.some(x => x.kind === 'pick'));
      await page.evaluate(async () => {
        const f = window.heroWorkspaceFixture; f.setDirectoryMode('none'); await f.drainMicrotasks();
        f.resolveDirectory('D:/fixture/withdrawn'); await f.drainMicrotasks();
      });
      assert.deepEqual(await heroCalls(page, 'create'), []);
      await page.locator('[data-dsc-composer-context] > button').click();
      await page.getByRole('menuitem', { name: '第二项目', exact: true }).click();
      assert.deepEqual(await heroCalls(page, 'onPick'), [{ kind: 'onPick', workspaceId: 'p2' }]);
    } else {
      if (name === 'multiple main owners') await page.evaluate(() => window.heroWorkspaceFixture.setMultipleMainOwners());
      await startHeroAdoption(page);
      if (name === 'hero phase withdrawal') await page.evaluate(async () => {
        const f = window.heroWorkspaceFixture; f.setHeroPhase('conversation'); await f.drainMicrotasks();
        f.setHeroPhase('hero'); await f.drainMicrotasks();
      });
      await finishHeroAdoption(page);
      assert.deepEqual(await heroCalls(page, 'onPick'), []);
    }
  });
}
test('hero workspace add capability withdrawal disables host retry and restoration reuses flow', { skip: modelPickerBrowserSkip }, async t => {
  const page = await chromeMenuFixture(t, 'hero');
  await openHeroAdd(page);
  await page.waitForFunction(() => window.heroWorkspaceFixture.calls.some(x => x.kind === 'pick'));
  await page.evaluate(() => window.heroWorkspaceFixture.rejectDirectory('permission denied'));
  await page.getByRole('alert').filter({ hasText: 'permission denied' }).waitFor();
  // Fixture simulates the access layer's public slot withdrawal, not an
  // authenticated remoteAccess service or a real liveshare permission change.
  await page.evaluate(() => window.heroWorkspaceFixture.setDirectoryMode('none'));
  const retry = page.getByRole('button', { name: /重新选择|Choose again/ });
  await retry.waitFor();
  assert.equal(await retry.isDisabled(), true);
  await page.evaluate(() => window.heroWorkspaceFixture.setDirectoryMode('native'));
  await retry.click();
  await page.waitForFunction(() => window.heroWorkspaceFixture.calls.filter(x => x.kind === 'pick').length === 2);
  await page.evaluate(() => window.heroWorkspaceFixture.resolveDirectory('D:/fixture/access'));
  await page.waitForFunction(() => window.heroWorkspaceFixture.calls.some(x => x.kind === 'create'));
  await finishHeroAdoption(page, 'access');
  assert.deepEqual(await heroCalls(page, 'onPick'), [{ kind: 'onPick', workspaceId: 'access' }]);
});

async function openHeroBrowse(page) {
  await page.evaluate(() => window.heroWorkspaceFixture.setDirectoryMode('browse'));
  await openHeroAdd(page);
  const dialog = page.getByRole('dialog').filter({ has: page.getByRole('heading', { name: '选择工作区目录', exact: true }) });
  await dialog.getByRole('button', { name: '打开', exact: true }).waitFor();
  await page.waitForFunction(() => window.heroWorkspaceFixture.calls.some(x => x.kind === 'listDirectory'));
  return dialog;
}
for (const name of ['confirm', 'cancel', 'create adoption retry', 'new folder', 'new folder error retry', 'listing error recovery']) {
  test('hero workspace add browse ' + name + ' uses real components in a renderer-owned isolated fixture', { skip: modelPickerBrowserSkip }, async t => {
    const page = await chromeMenuFixture(t, 'hero');
    if (name === 'listing error recovery') await page.evaluate(() => window.heroWorkspaceFixture.failNextListing('listing denied'));
    const dialog = await openHeroBrowse(page);
    if (name === 'cancel') {
      await dialog.getByRole('button', { name: '取消', exact: true }).click();
      await dialog.waitFor({ state: 'detached' });
      assert.deepEqual(await heroCalls(page, 'create'), []);
      assert.deepEqual(await heroCalls(page, 'onPick'), []);
      return;
    }
    if (name === 'listing error recovery') {
      await dialog.getByRole('alert').filter({ hasText: 'listing denied' }).waitFor();
      await dialog.getByRole('button', { name: '编辑路径', exact: true }).click();
      await dialog.getByRole('textbox', { name: '编辑路径', exact: true }).fill('D:/fixture');
      await dialog.getByRole('textbox', { name: '编辑路径', exact: true }).press('Enter');
    }
    await dialog.getByRole('button', { name: '新建文件夹', exact: true }).waitFor();
    if (name.startsWith('new folder')) {
      if (name.endsWith('error retry')) await page.evaluate(() => window.heroWorkspaceFixture.failNextFolder('folder conflict'));
      await dialog.getByRole('button', { name: '新建文件夹', exact: true }).click();
      const input = page.getByRole('textbox', { name: '文件夹名称', exact: true });
      await input.fill('created');
      await page.getByRole('button', { name: '创建', exact: true }).click();
      if (name.endsWith('error retry')) {
        await page.getByRole('alert').filter({ hasText: 'folder conflict' }).waitFor();
        await page.getByRole('button', { name: '创建', exact: true }).click();
      }
      await input.waitFor({ state: 'detached' });
      assert.equal((await heroCalls(page, 'createDirectory')).length, name.endsWith('error retry') ? 2 : 1);
    }
    await dialog.getByRole('button', { name: '打开', exact: true }).click();
    await page.waitForFunction(() => window.heroWorkspaceFixture.calls.some(x => x.kind === 'create'));
    assert.equal(await dialog.getByRole('button', { name: '打开', exact: true }).isDisabled(), true);
    if (name === 'create adoption retry') {
      await page.evaluate(() => window.heroWorkspaceFixture.rejectCreateWorkspace('browse adoption denied'));
      await page.getByRole('alert').filter({ hasText: 'browse adoption denied' }).waitFor();
      await page.getByRole('button', { name: /重新选择|Choose again/ }).click();
      await dialog.getByRole('button', { name: '打开', exact: true }).click();
      await page.waitForFunction(() => window.heroWorkspaceFixture.calls.filter(x => x.kind === 'create').length === 2);
    }
    await finishHeroAdoption(page, 'browse');
    assert.deepEqual(await heroCalls(page, 'onPick'), [{ kind: 'onPick', workspaceId: 'browse' }]);
    assert.deepEqual(await heroCalls(page, 'pick'), [], 'browse does not launch native chooser');
    if (name.startsWith('new folder')) assert.equal((await heroCalls(page, 'create'))[0].path, 'D:/fixture/created');
  });
}

test('hero workspace add honors the host open request', { skip: modelPickerBrowserSkip }, async t => {
  const page = await chromeMenuFixture(t, 'hero', { open: true });
  const menu = page.getByRole('menu').filter({
    has: page.getByRole('menuitem', { name: /^添加工作区(?:…)?$/ })
  });
  await menu.waitFor();
  assert.equal(await page.locator('[data-dsc-composer-context] > button').getAttribute('aria-expanded'), 'true');
  assert.deepEqual(await page.evaluate(() => window.heroWorkspaceFixture.calls), []);
  await page.keyboard.press('Escape');
  await menu.waitFor({ state: 'detached' });
  assert.equal(await page.locator('[data-dsc-composer-context] > button').getAttribute('aria-expanded'), 'false');
});

test('hero workspace existing selection calls onPick once without plugin navigation', { skip: modelPickerBrowserSkip }, async t => {
  const page = await chromeMenuFixture(t, 'hero');
  await page.locator('[data-dsc-composer-context] > button').click();
  const menu = page.getByRole('menu');
  await menu.waitFor();
  // The old local picker is a radio menu; the host factory uses command items.
  await menu.getByRole('menuitem', { name: '第二项目', exact: true })
    .or(menu.getByRole('menuitemradio', { name: '第二项目', exact: true })).click();
  await menu.waitFor({ state: 'detached' });
  await page.getByRole('button', { name: '第二项目', exact: true }).waitFor();
  assert.deepEqual(await page.evaluate(() => window.heroWorkspaceFixture.calls), [
    { kind: 'onPick', workspaceId: 'p2' }
  ]);
});

for (const [scenario, options] of [
  ['renderFactorySlot is missing', { renderFactoryMissing: true }],
  ['workspace.picker factory is missing', { factory: false }]
]) {
  test('hero workspace add falls back when ' + scenario, { skip: modelPickerBrowserSkip }, async t => {
    const page = await chromeMenuFixture(t, 'hero', options);
    const trigger = page.locator('[data-dsc-composer-context] > button');
    await trigger.click();
    const menu = page.getByRole('menu', { name: '选择项目' });
    await menu.waitFor();
    assert.deepEqual(await menu.getByRole('menuitemradio').allTextContents(), ['隔离项目', '第二项目']);
    assert.equal(await menu.getByRole('menuitemradio', { name: '隔离项目', exact: true }).getAttribute('aria-checked'), 'true');
    assert.equal(await menu.getByRole('menuitem').count(), 0, 'fallback exposes no Add command');
    assert.equal(await menu.getByText(/^添加工作区(?:…)?$/).count(), 0);
    assert.deepEqual(await page.evaluate(() => window.heroWorkspaceFixture.calls), []);

    await menu.getByRole('menuitemradio', { name: '第二项目', exact: true }).click();
    await menu.waitFor({ state: 'detached' });
    await page.getByRole('button', { name: '第二项目', exact: true }).waitFor();
    assert.equal(await trigger.getAttribute('aria-expanded'), 'false');
    assert.equal(await trigger.evaluate(el => el === document.activeElement), true, 'choose restores project focus');
    assert.deepEqual(await page.evaluate(() => window.heroWorkspaceFixture.calls), [
      { kind: 'onPick', workspaceId: 'p2' }
    ]);

    await page.evaluate(() => window.heroWorkspaceFixture.setItems([]));
    await page.getByRole('button', { name: '选择项目', exact: true }).waitFor();
    await trigger.click();
    await menu.getByText('当前宿主未提供目录选择器', { exact: true }).waitFor();
    assert.equal(await menu.getByRole('menuitemradio').count(), 0);
    assert.equal(await menu.getByRole('menuitem').count(), 0);
    assert.equal(await menu.getByText(/^添加工作区(?:…)?$/).count(), 0);
    assert.equal(await menu.getByText('先在左侧添加项目', { exact: true }).count(), 0);
    await page.keyboard.press('Escape');
    await menu.waitFor({ state: 'detached' });
    assert.deepEqual(await page.evaluate(() => window.heroWorkspaceFixture.calls), [
      { kind: 'onPick', workspaceId: 'p2' }
    ]);
  });
}

test('hero workspace menu helper matches only a unique direct native anchor', async () => {
  const { findHeroWorkspaceMenu } = await loadClientExports('findHeroWorkspaceMenu: typeof findHeroWorkspaceMenu === "function" && findHeroWorkspaceMenu');
  assert.equal(typeof findHeroWorkspaceMenu, 'function', 'bundle includes the dedicated workspace menu helper');
  const body = { children: [] };
  const node = (positionAnchor, attributes = {}) => ({
    style: { positionAnchor }, hasAttribute: key => Object.hasOwn(attributes, key),
    getAttribute: key => attributes[key] ?? null
  });
  const anchor = { style: { anchorName: '--dsh-menu-trigger-r25' } };
  const menu = node(anchor.style.anchorName, { 'data-menu-material': 'translucent', role: 'menu' });
  const unrelated = node('--dsh-menu-trigger-r99', { 'data-menu-material': 'translucent', role: 'menu' });
  body.children = [unrelated, node(anchor.style.anchorName, { role: 'menu' }),
    node(anchor.style.anchorName, { 'data-menu-material': '', role: 'listbox' }), menu];
  assert.equal(findHeroWorkspaceMenu(anchor, body), menu);
  assert.equal(findHeroWorkspaceMenu({ style: { anchorName: '--not-native' } }, body), null);
  assert.equal(findHeroWorkspaceMenu(null, body), null);
  body.children.push(node(anchor.style.anchorName, { 'data-menu-material': '', role: 'menu' }));
  assert.equal(findHeroWorkspaceMenu(anchor, body), null, 'ambiguous menus are never owned');
  body.children = [unrelated, { children: [menu], style: {}, hasAttribute: () => false }];
  assert.equal(findHeroWorkspaceMenu(anchor, body), null, 'nested menus are not direct body portals');
});

test('hero workspace native glyph seats preserve host nodes and native selection', { skip: modelPickerBrowserSkip }, async t => {
  const page = await chromeMenuFixture(t, 'hero');
  await page.locator('[data-dsc-composer-context] > button').click();
  const menu = page.locator('[data-menu-popup][data-dsc-hero-workspace-menu]');
  await menu.waitFor();
  assert.equal(await menu.locator(':scope > [data-search-field]').count(), 1, 'the native search field remains in the popup');
  assert.equal(await menu.locator(':scope > [role="menu"]').count(), 1, 'one native menu owns the presentation sections');
  const selected = menu.getByRole('menuitem', { name: '隔离项目', exact: true });
  assert.equal(await selected.locator('svg[data-icon="dsw-icon-check-outline-regular"]').count(), 1);
  assert.equal(await selected.locator('svg[data-icon="dsw-icon-check-outline-regular"]').evaluate(svg => svg.getBBox().width > 0), true);
  assert.equal(await menu.locator('svg[data-icon="dsw-icon-plus-outline-regular"]').evaluate(svg => svg.getBBox().width > 0), true);
  assert.equal(await menu.locator('button[role="menuitemradio"]').count(), 0, 'host roles are untouched');
  assert.equal(await selected.locator('[data-dsc-hero-project-glyph-seat] .dsc-project-picker-icon svg').count(), 1,
    'the native folder receives one owned replacement glyph');
  const beforeClose = await menu.evaluate(el => {
    const glyphs = Array.from(el.querySelectorAll('svg[data-icon="dsw-icon-folder-close-regular"]'));
    const items = el.querySelector(':scope > [role="menu"]');
    window.heroNativeMenu = { el, items, glyphs, parents: glyphs.map(svg => svg.parentElement),
      buttons: Array.from(el.querySelectorAll('button')), children: Array.from(el.children),
      sections: Array.from(items.children) };
    return { label: el.getAttribute('aria-label'), side: el.getAttribute('data-anchor-side'),
      marked: el.hasAttribute('data-dsc-hero-workspace-menu'),
      list: el.querySelector('[data-dsc-hero-workspace-list]')?.parentElement === items,
      footer: el.querySelector('[data-dsc-hero-workspace-footer]')?.parentElement === items,
      hidden: glyphs.every(svg => getComputedStyle(svg).display === 'none'),
      seats: el.querySelectorAll('[data-dsc-hero-project-glyph-seat]').length };
  });
  assert.deepEqual(beforeClose, { label: '选择项目', side: 'top', marked: true, list: true, footer: true, hidden: true, seats: 2 });
  await page.keyboard.press('Escape');
  await menu.waitFor({ state: 'detached' });
  assert.deepEqual(await page.evaluate(() => {
    const { el, items, glyphs, parents, buttons, children, sections } = window.heroNativeMenu;
    return { label: el.getAttribute('aria-label'), side: el.getAttribute('data-anchor-side'),
      markers: el.querySelectorAll('[data-dsc-hero-project-native-glyph], [data-dsc-hero-project-glyph-seat], [data-dsc-hero-workspace-list], [data-dsc-hero-workspace-footer], [data-dsc-hero-workspace-add]').length,
      root: el.hasAttribute('data-dsc-hero-workspace-menu'),
      parents: glyphs.every((svg, i) => svg.parentElement === parents[i]),
      buttons: buttons.every((button, i) => el.querySelectorAll('button')[i] === button),
      children: children.every((child, i) => el.children[i] === child),
      sections: sections.every((section, i) => items.children[i] === section) };
  }), { label: null, side: 'bottom', markers: 0, root: false, parents: true, buttons: true, children: true, sections: true });
});

test('hero workspace presentation restores saved attributes on ambiguity signature changes close and unmount', { skip: modelPickerBrowserSkip }, async t => {
  const page = await chromeMenuFixture(t, 'hero', { auditPresentation: true });
  const trigger = page.locator('[data-dsc-composer-context] > button');
  await trigger.click();
  const menu = page.locator('[data-dsc-hero-workspace-menu]');
  await menu.waitFor();
  await page.evaluate(() => {
    const root = document.querySelector('[data-dsc-hero-workspace-menu]');
    const unrelated = root.cloneNode(true);
    unrelated.id = 'hero-unrelated';
    unrelated.style.positionAnchor = '--dsh-menu-trigger-unrelated';
    for (const node of [unrelated, ...unrelated.querySelectorAll('*')]) {
      for (const attr of node.getAttributeNames()) if (attr.startsWith('data-dsc-hero-')) node.removeAttribute(attr);
    }
    unrelated.querySelectorAll('[aria-hidden="true"] > span').forEach(span => { if (span.querySelector('.dsc-project-picker-icon')) span.remove(); });
    unrelated.setAttribute('aria-label', 'Unrelated menu');
    document.body.append(unrelated);
    window.heroSaved = { root, unrelated, unrelatedHtml: unrelated.outerHTML,
      list: root.querySelector('[data-dsc-hero-workspace-list]'), footer: root.querySelector('[data-dsc-hero-workspace-footer]'),
      add: root.querySelector('[data-dsc-hero-workspace-add]'), glyphs: Array.from(root.querySelectorAll('svg[data-icon="dsw-icon-folder-close-regular"]')) };
    const duplicate = document.createElement('div');
    duplicate.id = 'hero-ambiguous';
    duplicate.setAttribute('data-menu-material', 'translucent');
    duplicate.setAttribute('role', 'menu');
    duplicate.style.positionAnchor = root.style.positionAnchor;
    document.body.append(duplicate);
  });
  await menu.waitFor({ state: 'detached' });
  assert.deepEqual(await page.evaluate(() => {
    const { root, unrelated, unrelatedHtml } = window.heroSaved;
    return { label: root.getAttribute('aria-label'), side: root.getAttribute('data-anchor-side'),
      seats: root.querySelectorAll('[data-dsc-hero-project-glyph-seat]').length,
      untouched: unrelated.outerHTML === unrelatedHtml };
  }), { label: null, side: 'bottom', seats: 0, untouched: true });
  await page.evaluate(() => {
    const { root, list, footer, add, glyphs } = window.heroSaved;
    root.setAttribute('aria-label', 'Host original name');
    root.setAttribute('data-anchor-side', 'right');
    root.setAttribute('data-dsc-hero-workspace-menu', 'previous-root');
    list.setAttribute('data-dsc-hero-workspace-list', 'previous-list');
    footer.setAttribute('data-dsc-hero-workspace-footer', 'previous-footer');
    add.setAttribute('data-dsc-hero-workspace-add', 'previous-add');
    glyphs[0].setAttribute('data-dsc-hero-project-native-glyph', 'previous-glyph');
    document.getElementById('hero-ambiguous').remove();
  });
  await page.waitForFunction(() => window.heroSaved.root.getAttribute('aria-label') === '选择项目');
  const assertRestored = async () => assert.deepEqual(await page.evaluate(() => {
    const { root, list, footer, add, glyphs, unrelated, unrelatedHtml } = window.heroSaved;
    return { label: root.getAttribute('aria-label'), side: root.getAttribute('data-anchor-side'),
      markers: [root, list, footer, add, glyphs[0]].map((node, index) => node.getAttribute([
        'data-dsc-hero-workspace-menu', 'data-dsc-hero-workspace-list', 'data-dsc-hero-workspace-footer',
        'data-dsc-hero-workspace-add', 'data-dsc-hero-project-native-glyph'][index])),
      otherGlyph: glyphs[1].getAttribute('data-dsc-hero-project-native-glyph'),
      seats: root.querySelectorAll('[data-dsc-hero-project-glyph-seat]').length,
      unrelated: unrelated.outerHTML === unrelatedHtml };
  }), { label: 'Host original name', side: 'right', markers: ['previous-root', 'previous-list', 'previous-footer', 'previous-add', 'previous-glyph'], otherGlyph: null, seats: 0, unrelated: true });
  for (const change of ['version', 'folder', 'plus', 'role', 'anchor']) {
    await page.evaluate(change => {
      const { root, glyphs, add } = window.heroSaved;
      if (change === 'version') document.body.dataset.dscHostWindows = '0.3.0-rc.2';
      if (change === 'folder') glyphs[1].setAttribute('data-icon', 'dsw-icon-folder-unknown');
      if (change === 'plus') add.querySelector('svg').setAttribute('data-icon', 'dsw-icon-plus-unknown');
      if (change === 'role') root.setAttribute('role', 'listbox');
      if (change === 'anchor') root.style.positionAnchor = '--dsh-menu-trigger-other';
    }, change);
    await page.waitForFunction(() => window.heroSaved.root.getAttribute('aria-label') === 'Host original name');
    await assertRestored();
    await page.evaluate(change => {
      const { root, glyphs, add } = window.heroSaved;
      if (change === 'version') document.body.dataset.dscHostWindows = '0.3.0-rc.2';
      if (change === 'folder') glyphs[1].setAttribute('data-icon', 'dsw-icon-folder-close-regular');
      if (change === 'plus') add.querySelector('svg').setAttribute('data-icon', 'dsw-icon-plus-outline-regular');
      if (change === 'role') root.setAttribute('role', 'menu');
      if (change === 'anchor') root.style.positionAnchor = document.querySelector('[data-dsc-composer-context] > button').style.anchorName;
    }, change);
    await page.waitForFunction(() => window.heroSaved.root.getAttribute('aria-label') === '选择项目');
    assert.equal(await menu.locator('[data-dsc-hero-project-glyph-seat]').count(), 2);
  }
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => !window.heroSaved.root.isConnected);
  await assertRestored();
  assert.equal(await page.evaluate(() => window.heroPresentationAudit.active), 0);
  await page.evaluate(() => window.heroSaved.unrelated.remove());
  await trigger.click();
  await menu.waitFor();
  await page.evaluate(() => {
    const root = document.querySelector('[data-dsc-hero-workspace-menu]');
    window.heroUnmountedMenu = { root, glyphs: Array.from(root.querySelectorAll('svg[data-icon="dsw-icon-folder-close-regular"]')) };
    window.heroWorkspaceFixture.showHero(false);
  });
  await page.locator('[data-dsc-composer-context]').waitFor({ state: 'detached' });
  assert.deepEqual(await page.evaluate(() => ({
    markers: window.heroUnmountedMenu.root.hasAttribute('data-dsc-hero-workspace-menu'),
    label: window.heroUnmountedMenu.root.getAttribute('aria-label'), side: window.heroUnmountedMenu.root.getAttribute('data-anchor-side'),
    seats: window.heroUnmountedMenu.root.querySelectorAll('[data-dsc-hero-project-glyph-seat]').length,
    glyphs: window.heroUnmountedMenu.glyphs.every(svg => !svg.hasAttribute('data-dsc-hero-project-native-glyph')),
    active: window.heroPresentationAudit.active
  })), { markers: false, label: null, side: 'bottom', seats: 0, glyphs: true, active: 0 });
});

test('hero workspace presentation has one open observer without self loops or repeated seats', { skip: modelPickerBrowserSkip }, async t => {
  const page = await chromeMenuFixture(t, 'hero', { auditPresentation: true });
  const trigger = page.locator('[data-dsc-composer-context] > button');
  assert.equal(await page.evaluate(() => window.heroPresentationAudit.created), 0, 'closed component does not observe');
  for (let iteration = 0; iteration < 4; iteration++) {
    await trigger.click();
    const menu = page.locator('[data-dsc-hero-workspace-menu]');
    await menu.waitFor();
    assert.equal(await menu.locator('[data-dsc-hero-project-glyph-seat]').count(), 2);
    assert.equal(await page.evaluate(() => window.heroPresentationAudit.active), 1);
    const callbacks = await page.evaluate(async () => {
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      const before = window.heroPresentationAudit.callbacks;
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      return [before, window.heroPresentationAudit.callbacks];
    });
    assert.equal(callbacks[1], callbacks[0], 'owned portal and attributes do not create a mutation feedback loop');
    await page.keyboard.press('Escape');
    await menu.waitFor({ state: 'detached' });
    assert.equal(await page.evaluate(() => window.heroPresentationAudit.active), 0, 'close disconnects the only observer');
    assert.equal(await page.locator('[data-dsc-hero-project-glyph-seat]').count(), 0);
  }
  assert.equal(await page.evaluate(() => window.heroPresentationAudit.created), 4, 'one observer per open interval');
});

for (const hostVersion of ['0.3.0-rc.2', '']) {
  test('hero workspace presentation fails closed for host marker ' + (hostVersion || 'missing'), { skip: modelPickerBrowserSkip }, async t => {
    const page = await chromeMenuFixture(t, 'hero', { hostVersion });
    await page.locator('[data-dsc-composer-context] > button').click();
    const menu = page.locator('body > [data-menu-popup][data-menu-material]');
    await menu.waitFor();
    assert.equal(await menu.locator(':scope > [data-search-field]').count(), 1);
    assert.equal(await menu.locator(':scope > [role="menu"]').count(), 1);
    assert.equal(await menu.getAttribute('aria-label'), null);
    assert.equal(await menu.getAttribute('data-anchor-side'), 'bottom');
    assert.equal(await page.locator('[data-dsc-hero-workspace-menu], [data-dsc-hero-project-glyph-seat]').count(), 0);
    assert.equal(await menu.locator('svg[data-icon="dsw-icon-folder-close-regular"]').first().evaluate(svg => getComputedStyle(svg).display !== 'none'), true);
    await menu.getByRole('menuitem', { name: '第二项目', exact: true }).click();
    await menu.waitFor({ state: 'detached' });
    assert.deepEqual(await page.evaluate(() => window.heroWorkspaceFixture.calls), [{ kind: 'onPick', workspaceId: 'p2' }]);
  });
}

test('hero workspace presentation does not manufacture a missing native footer', { skip: modelPickerBrowserSkip }, async t => {
  const page = await chromeMenuFixture(t, 'hero');
  await page.evaluate(() => window.heroWorkspaceFixture.setDirectoryMode('none'));
  await page.locator('[data-dsc-composer-context] > button').click();
  const menu = page.locator('[data-dsc-hero-workspace-menu]');
  await menu.waitFor();
  assert.equal(await menu.locator('[data-dsc-hero-workspace-footer], [data-dsc-hero-workspace-add]').count(), 0);
  assert.equal(await menu.getByRole('menuitem').count(), 2);
  assert.equal(await menu.getByText(/^添加工作区(?:…)?$/).count(), 0);
  assert.equal(await menu.locator('[data-dsc-hero-project-glyph-seat]').count(), 2);
});

test('hero workspace menu geometry keeps native footer outside scrolling in both themes', { skip: modelPickerBrowserSkip }, async t => {
  const page = await chromeMenuFixture(t, 'hero');
  const trigger = page.locator('[data-dsc-composer-context] > button');
  await page.setViewportSize({ width: 900, height: 760 });
  await page.evaluate(() => { document.getElementById('fixture').style.paddingTop = '380px'; });
  await trigger.click();
  const menu = page.locator('[data-menu-popup][data-dsc-hero-workspace-menu]');
  await menu.waitFor();
  const geometry = await menu.evaluate(el => {
    const css = getComputedStyle(el), box = el.getBoundingClientRect();
    const row = el.querySelector('button[role="menuitem"]'), rowCss = getComputedStyle(row);
    return { width: box.width, padding: css.padding, minWidth: css.minWidth,
      font: [rowCss.fontSize, rowCss.lineHeight], gap: rowCss.gap, rowPadding: rowCss.padding };
  });
  assert.deepEqual(geometry, { width: 280, padding: '6px', minWidth: '0px', font: ['13px', '20px'], gap: '8px', rowPadding: '4px 8px' });
  for (const scheme of ['light', 'dark']) {
    await page.evaluate(value => {
      document.body.dataset.dscColorScheme = value;
      document.documentElement.toggleAttribute('data-ds-dark-theme', value === 'dark');
    }, scheme);
    const material = await menu.evaluate(el => {
      const css = getComputedStyle(el);
      const probe = document.createElement('div');
      probe.style.cssText = 'background:var(--cx-popover-fill);box-shadow:var(--cx-elevation-menu);color:var(--cx-text)';
      document.body.append(probe);
      const expected = getComputedStyle(probe);
      const result = { fill: css.getPropertyValue('--dsw-menu-surface-fill').trim(), blur: css.getPropertyValue('--dsw-menu-backdrop-filter').trim(),
        color: css.color, shadow: css.boxShadow, radius: css.borderRadius,
        expected: { fill: expected.backgroundColor, color: expected.color, shadow: expected.boxShadow } };
      probe.remove();
      return result;
    });
    assert.equal(material.fill, scheme === 'light' ? '#fff' : '#2d2d2d');
    assert.equal(material.blur, 'none');
    assert.equal(material.color, material.expected.color);
    assert.equal(material.shadow, material.expected.shadow);
    assert.equal(material.radius, await page.evaluate(() => CSS.supports('corner-shape: superellipse(1.5)') ? '20px' : '16px'));
  }
  await page.evaluate(() => window.heroWorkspaceFixture.setItems(Array.from({ length: 45 }, (_, i) => ({
    workspaceId: 'long-' + i, title: i < 2 ? '同名项目' : '项目 ' + i,
    path: 'D:/fixture/' + (i < 2 ? 'long-shared-path-' + i + '/same' : 'project-' + i),
    sessionIds: [], createdAt: 1, updatedAt: 1
  }))));
  const cdp = await page.context().newCDPSession(page);
  for (const { width, height, zoom } of [
    { width: 900, height: 760, zoom: 1 }, { width: 375, height: 760, zoom: 1 },
    { width: 760, height: 600, zoom: 1 }, { width: 760, height: 600, zoom: 1.5 }
  ]) {
    // A 150% equivalent CSS viewport/layout check, not an actual Electron zoom
    // or Windows DPI claim. Native vh units must use the reduced CSS viewport.
    const cssViewport = { width: Math.round(width / zoom), height: Math.round(height / zoom) };
    await page.setViewportSize(cssViewport);
    await cdp.send('Emulation.setDeviceMetricsOverride', { ...cssViewport, deviceScaleFactor: zoom, mobile: false });
    assert.deepEqual(await page.evaluate(() => [innerWidth, innerHeight, devicePixelRatio]), [cssViewport.width, cssViewport.height, zoom]);
    await page.evaluate(value => { document.getElementById('fixture').style.paddingTop = value === 1.5 ? '180px' : '320px'; }, zoom);
    await page.waitForFunction(() => {
      const el = document.querySelector('[data-dsc-hero-workspace-menu]');
      const box = el?.getBoundingClientRect();
      return box && box.left >= -1 && box.right <= innerWidth + 1;
    });
    const scroll = await menu.evaluate(el => {
      const list = el.querySelector('[data-dsc-hero-workspace-list]'), footer = el.querySelector('[data-dsc-hero-workspace-footer]');
      const before = footer.getBoundingClientRect();
      list.scrollTop = list.scrollHeight;
      const after = footer.getBoundingClientRect(), menu = el.getBoundingClientRect();
      return { rootOverflow: getComputedStyle(el).overflowY, listOverflow: getComputedStyle(list).overflowY,
        scrolls: list.scrollHeight > list.clientHeight && list.scrollTop > 0,
        outside: !list.contains(footer), stable: Math.abs(before.top - after.top) < 0.1,
        visible: after.top >= menu.top && after.bottom <= menu.bottom + 1 && after.top >= 0 && after.bottom <= innerHeight + 1,
        left: menu.left, right: menu.right, width: menu.width, viewport: innerWidth,
        add: footer.querySelector('svg[data-icon="dsw-icon-plus-outline-regular"]') !== null };
    });
    assert.equal(scroll.listOverflow, 'auto');
    assert.notEqual(scroll.rootOverflow, 'auto');
    assert.ok(scroll.scrolls && scroll.outside && scroll.stable && scroll.visible && scroll.add, JSON.stringify({ width, height, zoom, scroll }));
    assert.ok(scroll.left >= -1 && scroll.right <= scroll.viewport + 1, 'no horizontal overflow');
    assert.ok(scroll.width <= Math.min(280, scroll.viewport - 24) + 1, 'bounded native menu width');
  }
  await cdp.detach();
});

test('project visual parity: composer project picker uses the closed folder divider', { skip: modelPickerBrowserSkip }, async t => {
  const page = await chromeMenuFixture(t, 'hero');
  const trigger = page.locator('.dsc-composer-context').getByRole('button', { name: '隔离项目' });
  assert.equal(await trigger.locator('svg').getAttribute('viewBox'), '0 0 20 20');
  await trigger.click();
  const menu = page.locator('[data-menu-popup][data-dsc-hero-workspace-menu]');
  const option = menu.getByRole('menuitem', { name: '隔离项目', exact: true });
  await option.waitFor();
  assert.equal(await option.locator('svg[data-icon="dsw-icon-check-outline-regular"]').count(), 1);
  const glyph = await option.locator('.dsc-project-picker-icon svg').evaluate(svg => {
    const shape = svg.querySelector('path');
    const box = svg.getBoundingClientRect();
    return {
      bar: [4, 8, 12].map(x => shape.isPointInStroke(new DOMPoint(x, 7.35))),
      grid: svg.getAttribute('viewBox'),
      size: [box.width, box.height],
      weight: getComputedStyle(shape).strokeWidth
    };
  });
  assert.deepEqual(glyph.bar, [true, true, true], 'the owned project glyph renders the original full divider');
  assert.equal(glyph.grid, '0 0 16 16');
  assert.ok(glyph.size.every(size => Math.abs(size - 16) < 0.1), 'the menu icon fits a 16px box');
  assert.equal(glyph.weight, '1px');
  await page.keyboard.press('Escape');
  await menu.waitFor({ state: 'detached' });
  assert.equal(await trigger.getAttribute('aria-expanded'), 'false');
});

test('hero project strip uses primary ink only for resolved projects', { skip: modelPickerBrowserSkip }, async t => {
  const page = await chromeMenuFixture(t, 'hero');
  const trigger = page.locator('[data-dsc-composer-context] > button');
  const more = page.getByRole('button', { name: '更多设置' });
  const color = locator => locator.evaluate(el => getComputedStyle(el).color);
  const projectInk = () => trigger.evaluate(el => [
    getComputedStyle(el.lastElementChild).color,
    getComputedStyle(el.querySelector('svg path')).fill
  ]);
  const theme = value => page.evaluate(value => { document.body.dataset.dscColorScheme = value; }, value);
  const black = ['rgb(0, 0, 0)', 'rgb(0, 0, 0)'];

  await trigger.waitFor();
  await theme('light');
  assert.deepEqual(await projectInk(), black, 'the resolved project must not inherit the muted row color');
  assert.equal(await color(more), 'rgb(80, 80, 80)');
  await trigger.hover();
  assert.deepEqual(await projectInk(), black);
  await trigger.click();
  const menu = page.locator('[data-menu-popup][data-dsc-hero-workspace-menu]');
  await menu.waitFor();
  assert.equal(await trigger.getAttribute('aria-expanded'), 'true');
  assert.deepEqual(await projectInk(), black);
  await menu.getByRole('menuitem', { name: '第二项目', exact: true }).click();
  await menu.waitFor({ state: 'detached' });
  await page.getByRole('button', { name: '第二项目', exact: true }).waitFor();
  await page.mouse.move(0, 0);
  assert.deepEqual(await projectInk(), black);

  await theme('dark');
  assert.deepEqual(await projectInk(), ['rgb(252, 252, 252)', 'rgb(252, 252, 252)']);
  for (const selectedId of ['missing', undefined]) {
    await page.evaluate(id => window.setHeroFixtureSelection(id), selectedId);
    await page.getByRole('button', { name: '选择项目', exact: true }).waitFor();
    for (const [scheme, muted] of [
      ['light', 'rgb(80, 80, 80)'],
      ['dark', 'rgba(255, 255, 255, 0.7)']
    ]) {
      await theme(scheme);
      assert.deepEqual(await projectInk(), [muted, muted]);
      assert.equal(await color(more), muted);
    }
  }
});

test('hero project strip rounds only the exposed top corners', { skip: modelPickerBrowserSkip }, async t => {
  const page = await chromeMenuFixture(t, 'hero');
  const row = page.locator('[data-dsc-hero-workspace-row]');
  await row.waitFor();
  for (const width of [900, 375]) {
    await page.setViewportSize({ width, height: 600 });
    const result = await row.evaluate(el => {
      const css = getComputedStyle(el);
      return {
        supports: CSS.supports('corner-shape: superellipse(1.5)'),
        top: [css.borderTopLeftRadius, css.borderTopRightRadius],
        bottom: [css.borderBottomLeftRadius, css.borderBottomRightRadius],
        shape: css.cornerShape, height: el.getBoundingClientRect().height, overflow: css.overflow
      };
    });
    const radius = result.supports ? '20px' : '16px';
    assert.deepEqual(result.top, [radius, radius]);
    assert.deepEqual(result.bottom, ['0px', '0px']);
    if (result.supports) assert.equal(result.shape, 'superellipse(1.5)');
    assert.equal(result.height, 40);
    assert.equal(result.overflow, 'visible');
  }
});

test('settings launcher: uses host profile and shortcut', { skip: modelPickerBrowserSkip }, async t => {
  const page = await chromeMenuFixture(t, 'gear');
  const gear = page.locator('.dsc-gear-button');
  const menu = page.locator('.dsc-app-menu');
  await gear.press('Enter');
  await menu.getByText('测试账号', { exact: true }).waitFor();
  assert.equal(await menu.getByRole('menuitem', { name: /测试账号/ }).count(), 0, 'identity is not a command');
  assert.equal(await menu.locator('img').count(), 0);
  const id = await gear.getAttribute('aria-controls');
  assert.ok(id);
  assert.equal(await menu.getAttribute('id'), id);
  assert.deepEqual(await page.evaluate(() => window.gearFixture.calls.profile.map(({version, locale}) => [version, locale])), [['0.3.0-rc.2', 'zh-CN']]);
  const settings = menu.getByRole('menuitem', { name: '设置', exact: true });
  assert.equal(await settings.getAttribute('aria-keyshortcuts'), 'Control+,');
  await page.evaluate(() => window.gearFixture.setShortcut({ keys: ['Ctrl', '+', 'K'], aria: 'Control+K' }));
  await page.waitForFunction(() => document.querySelector('.dsc-app-menu [aria-keyshortcuts="Control+K"]'));
  assert.deepEqual(await settings.locator('kbd span').allTextContents(), ['Ctrl', '+', 'K']);
  await page.evaluate(() => window.gearFixture.setShortcut(undefined));
  await settings.locator('kbd').waitFor({ state: 'detached' });
  assert.equal(await settings.getAttribute('aria-keyshortcuts'), null);

  await page.evaluate(() => window.gearFixture.setSettingsOpen(true));
  await menu.waitFor({ state: 'detached' });
  assert.equal(await gear.getAttribute('aria-expanded'), 'false');
  assert.equal(await gear.getAttribute('aria-controls'), null);
  await page.waitForFunction(() => document.activeElement?.textContent === '宿主设置面板');
  assert.deepEqual(await page.evaluate(() => window.gearFixture.calls.settings), []);

  await page.evaluate(() => window.gearFixture.setSettingsOpen(false));
  await gear.click();
  await settings.click();
  await menu.waitFor({ state: 'detached' });
  await page.waitForFunction(() => document.activeElement?.textContent === '宿主设置面板');
  assert.deepEqual(await page.evaluate(() => window.gearFixture.calls.settings), [[]]);
});

test('settings launcher: uses host profile and shortcut when profile requests fail or arrive late', { skip: modelPickerBrowserSkip }, async t => {
  const page = await chromeMenuFixture(t, 'gear');
  const gear = page.locator('.dsc-gear-button');
  const menu = page.locator('.dsc-app-menu');
  const identity = menu.locator('.dsc-app-menu__identity');
  let started = 0;
  const openWith = async reply => {
    await page.evaluate(reply => window.gearFixture.setProfileReply(reply), reply);
    await gear.press('Space');
    await page.waitForFunction(length => window.gearFixture.calls.profile.length === length, ++started);
    await identity.waitFor();
    assert.equal(await identity.textContent(), '账号', 'an earlier identity is never shown');
  };
  const close = async () => {
    await page.keyboard.press('Escape');
    await menu.waitFor({ state: 'detached' });
    assert.equal(await gear.evaluate(node => node === document.activeElement), true);
  };
  for (const reply of [{ok: false}, {ok: true, value: {status: 'pending'}}, 'reject']) {
    await openWith(reply);
    assert.equal(await menu.getByRole('menuitem', {name: '设置', exact: true}).isEnabled(), true);
    await close();
  }

  await openWith('defer');
  await close();
  await openWith('defer');
  const resolveProfile = (index, name) => page.evaluate(({index, name}) => window.gearFixture.resolveProfile(index, {ok: true, value: {status: 'ready', value: {name}}}), {index, name});
  const longName = '很长的账号名称'.repeat(12);
  await resolveProfile(1, longName);
  await menu.getByText(longName, { exact: true }).waitFor();
  await resolveProfile(0, '已经过期的账号');
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  assert.equal(await identity.textContent(), longName, 'late profile resolution cannot replace the current identity');
  await close();
});

test('settings launcher: fits beside the gear', { skip: modelPickerBrowserSkip }, async t => {
  const page = await chromeMenuFixture(t, 'gear');
  const gear = page.locator('.dsc-gear-button');
  const menu = page.locator('.dsc-app-menu');
  const group = page.locator('[data-dsc-app-footer-host]');
  const setting = menu.getByRole('menuitem', {name: '设置', exact: true});
  const assertNear = (a, b, message) => assert.ok(Math.abs(a - b) <= 1, message + ': ' + a + ' vs ' + b);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 900, height: 600 });
  await gear.click();
  await menu.waitFor();
  await menu.evaluate(node => Promise.all(node.getAnimations().map(animation => animation.finished)));
  let panel = await menu.boundingBox();
  let trigger = await gear.boundingBox();
  assertNear(panel.x, trigger.x + trigger.width + 4, 'menu opens beside the gear');
  assertNear(panel.y + panel.height, trigger.y + trigger.height - 2, 'bottom edges align');
  assertNear(panel.width, 228, 'width includes menu padding');
  assert.equal(await group.count(), 0);

  const setFooter = options => page.evaluate(options => window.gearFixture.setFooter(options), options);
  await setFooter({entries: 2, items: 1, hidden: true});
  await page.locator('[data-slot="sidebar.footer.action"] > [data-slot-item][data-plugin] > [hidden]').waitFor({state: 'attached'});
  assert.equal(await group.count(), 0, 'hidden contribution does not activate the footer');
  await setFooter({entries: 2});
  await group.waitFor();
  const first = group.getByRole('button', {name: '第三方入口 1'});
  await group.getByRole('button', {name: '第三方入口 2'}).waitFor();
  assert.equal(await first.evaluate(node => node.tabIndex), -1);
  await first.click();
  assert.deepEqual(await page.evaluate(() => window.gearFixture.calls.footer), [0]);
  assert.equal(await menu.isVisible(), true, 'native entry is inside the pointer boundary');
  const assertFooterAligns = async () => {
    const rect = await group.boundingBox();
    const root = await menu.boundingBox();
    assertNear(rect.x, root.x, 'footer follows menu left');
    assertNear(rect.width, root.width, 'footer follows menu width');
    assertNear(rect.y + rect.height + 4, root.y, 'footer keeps the gap');
  };
  await assertFooterAligns();

  await page.setViewportSize({ width: 265, height: 470 });
  await page.waitForFunction(() => document.querySelector('[data-dsc-app-footer-host]')?.getBoundingClientRect().left === 8);
  await assertFooterAligns();
  await setFooter({entries: 1, drawer: true});
  await group.waitFor({state: 'detached'});
  assert.equal(await page.getByText('第三方入口 1', {exact: true}).evaluate(node => node.tabIndex), 0);
  await setFooter({entries: 1});
  await group.waitFor();

  await page.setViewportSize({ width: 200, height: 126 });
  await group.waitFor({state: 'detached'});
  await page.waitForFunction(() => document.querySelector('.dsc-app-menu')?.style.width === '184px');
  panel = await menu.boundingBox();
  trigger = await gear.boundingBox();
  assert.ok(panel.x >= 8 && panel.x + panel.width <= 192, 'short menu stays inside both horizontal insets');
  assert.ok(panel.y >= 8 && panel.y + panel.height <= trigger.y - 8, 'short menu is above the trigger');
  assert.ok(await menu.evaluate(node => node.scrollHeight > node.clientHeight), 'short menu scrolls internally');
  await setting.focus();
  await setting.scrollIntoViewIfNeeded();
  const row = await setting.boundingBox();
  assert.ok(row.y >= panel.y - 1 && row.y + row.height <= panel.y + panel.height + 1);

  await page.setViewportSize({ width: 900, height: 600 });
  await group.waitFor();
  await assertFooterAligns();
  assert.ok(Math.abs((await menu.boundingBox()).height - panel.height) > 1, 'growing the viewport restores the natural height');

  await page.setViewportSize({ width: 200, height: 96 });
  await menu.waitFor({state: 'detached'});
  assert.equal(await gear.getAttribute('aria-expanded'), 'false');
  assert.equal(await gear.evaluate(node => node === document.activeElement), true, 'an unfit menu returns keyboard focus');
  assert.equal(await page.locator('[data-test-footer-host]').evaluate(node => node.style.getPropertyValue('--dsc-app-footer-left')), '');
});

test('settings launcher: keeps help and footer focus separate', { skip: modelPickerBrowserSkip }, async t => {
  const page = await chromeMenuFixture(t, 'gear');
  const gear = page.locator('.dsc-gear-button');
  const menu = page.getByRole('menu', { name: '设置与账号' });
  const help = menu.getByRole('menuitem', { name: '帮助', exact: true });
  const child = page.getByRole('menu', { name: '帮助', exact: true });
  const dsh = child.getByRole('menuitem', { name: 'DSH 文档' });
  const plugin = child.getByRole('menuitem', { name: '插件说明' });
  const outside = page.getByRole('button', { name: '菜单外部' });
  const waitFocus = async locator => {
    const element = await locator.elementHandle();
    await page.waitForFunction(element => document.activeElement === element, element);
    await element.dispose();
  };
  const closed = async () => {
    await child.waitFor({ state: 'detached' });
    await menu.waitFor({ state: 'detached' });
  };
  await page.setViewportSize({ width: 900, height: 600 });
  await gear.press('Enter');
  await menu.waitFor();
  assert.equal(await help.count(), 1, 'the application menu exposes Help');
  await help.press('ArrowRight');
  await waitFocus(dsh);
  assert.equal(await help.getAttribute('aria-expanded'), 'true');
  assert.equal(await child.getAttribute('id'), await help.getAttribute('aria-controls'));
  const parentRect = await menu.boundingBox();
  const childRect = await child.boundingBox();
  assert.ok(Math.abs(childRect.x - parentRect.x - parentRect.width - 4) <= 1, 'submenu opens to the right of the main panel');
  await page.keyboard.press('ArrowDown');
  await waitFocus(plugin);
  await page.keyboard.press('ArrowDown');
  await waitFocus(dsh);
  await page.keyboard.press('End');
  await waitFocus(plugin);
  await page.keyboard.press('Home');
  await waitFocus(dsh);
  await page.keyboard.press('ArrowLeft');
  await child.waitFor({ state: 'detached' });
  await waitFocus(help);
  assert.equal(await help.getAttribute('aria-expanded'), 'false');
  await help.press('Enter');
  await waitFocus(dsh);
  await page.keyboard.press('Escape');
  await child.waitFor({ state: 'detached' });
  await waitFocus(help);
  await page.keyboard.press('Escape');
  await closed();
  await waitFocus(gear);

  await page.setViewportSize({ width: 320, height: 190 });
  await gear.click();
  await help.click();
  await waitFocus(dsh);
  const narrow = await child.boundingBox();
  assert.ok(narrow.x >= 8 && narrow.x + narrow.width <= 312, 'child stays inside a narrow viewport');
  await child.evaluate(node => Promise.all(node.getAnimations().map(animation => animation.finished)));
  const settled = await child.boundingBox();
  assert.ok(settled.y >= 8 && settled.y + settled.height <= 182, 'child stays inside a short viewport');
  await page.keyboard.press('Shift+Tab');
  await closed();
  await waitFocus(outside);

  await gear.click();
  await help.click();
  await dsh.click();
  await closed();
  await waitFocus(gear);
  await gear.click();
  await help.click();
  await plugin.click();
  await closed();
  assert.deepEqual(await page.evaluate(() => window.gearFixture.calls.external), [
    ['https://github.com/deepseek-ai/deepseek-harness#readme', '_blank', 'noopener,noreferrer'],
    ['https://github.com/AnthonyandNancy/dsh-codex-style#readme', '_blank', 'noopener,noreferrer']
  ]);

  await gear.click();
  await help.click();
  await waitFocus(dsh);
  await page.keyboard.press('Tab');
  await closed();
  assert.equal(await page.evaluate(() => document.activeElement?.matches('.dsc-gear-button, [role="menuitem"]')), false);

  await gear.click();
  await help.click();
  await waitFocus(dsh);
  await outside.click();
  await closed();
  await waitFocus(outside);

  await page.setViewportSize({ width: 900, height: 600 });
  await page.evaluate(() => window.gearFixture.setFooter({ entries: 1, opensDialog: true }));
  await gear.click();
  const native = page.locator('[data-dsc-app-footer-host]').getByRole('button', { name: '第三方入口 1' });
  await native.waitFor();
  await help.press('Home');
  await waitFocus(native);
  await help.click();
  await waitFocus(dsh);
  await page.keyboard.press('End');
  await waitFocus(plugin);
  await page.keyboard.press('Home');
  await waitFocus(dsh);
  await native.click();
  const nativeDialog = page.getByRole('dialog', { name: '第三方独立浮层' });
  await waitFocus(nativeDialog.getByRole('button'));
  await page.keyboard.press('Escape');
  await nativeDialog.waitFor({ state: 'detached' });
  assert.equal(await menu.isVisible(), true, 'Escape belongs to the focused third-party dialog');
  assert.equal(await child.isVisible(), true, 'the footer is inside the submenu pointer boundary');
  assert.deepEqual(await page.evaluate(() => window.gearFixture.calls.footer), [0]);
  await gear.click();
  await closed();
});

test('settings launcher: recovers focus when a native footer action is removed', { skip: modelPickerBrowserSkip }, async t => {
  const page = await chromeMenuFixture(t, 'gear');
  const gear = page.locator('.dsc-gear-button');
  const menu = page.getByRole('menu', { name: '设置与账号' });
  const group = page.locator('[data-dsc-app-footer-host]');
  const first = group.getByRole('button', { name: '第三方入口 1' });
  const second = group.getByRole('button', { name: '第三方入口 2' });
  const setFooter = options => page.evaluate(options => window.gearFixture.setFooter(options), options);
  await page.setViewportSize({ width: 900, height: 600 });
  await setFooter({ entries: 2, opensDialog: true });
  await gear.press('Enter');
  await second.waitFor();
  await second.focus();
  assert.equal(await second.evaluate(node => node === document.activeElement), true);

  await setFooter({ entries: 1 });
  await second.waitFor({ state: 'detached' });
  await page.waitForFunction(() => document.activeElement?.matches('.dsc-gear-button'), null, { timeout: 2000 });
  assert.equal(await menu.isVisible(), true, 'removing a focused action does not close the main menu');
  assert.equal(await first.evaluate(node => node.tabIndex), -1, 'the remaining native action stays in the group');

  await setFooter({ entries: 2, opensDialog: true });
  await second.click();
  const dialogButton = page.getByRole('dialog', { name: '第三方独立浮层' }).getByRole('button');
  await page.waitForFunction(() => document.activeElement?.textContent === '第三方独立控件');
  await setFooter({ entries: 0 });
  await group.waitFor({ state: 'detached' });
  assert.equal(await dialogButton.evaluate(node => node === document.activeElement), true, 'footer cleanup does not reclaim focus from its dialog');
  assert.equal(await menu.isVisible(), true);
});

test('settings launcher: restores focus from help when the main menu no longer fits', { skip: modelPickerBrowserSkip }, async t => {
  const page = await chromeMenuFixture(t, 'gear');
  const gear = page.locator('.dsc-gear-button');
  const outside = page.getByRole('button', { name: '菜单外部' });
  const menu = page.getByRole('menu', { name: '设置与账号' });
  const child = page.getByRole('menu', { name: '帮助', exact: true });
  for (const keepOutsideFocus of [false, true]) {
    await page.setViewportSize({ width: 900, height: 600 });
    await gear.press('Enter');
    await menu.getByRole('menuitem', { name: '帮助', exact: true }).press('ArrowRight');
    await page.waitForFunction(() => document.activeElement?.textContent === 'DSH 文档');
    if (keepOutsideFocus) await outside.focus();
    await page.setViewportSize({ width: 200, height: 96 });
    await menu.waitFor({ state: 'detached' });
    await child.waitFor({ state: 'detached' });
    const target = keepOutsideFocus ? outside : gear;
    assert.equal(await target.evaluate(node => node === document.activeElement), true,
      keepOutsideFocus ? 'closing on resize leaves an external control focused' : 'closing on resize from Help returns focus to the gear');
  }
});

test('settings launcher: brings the help row back into view on ArrowLeft', { skip: modelPickerBrowserSkip }, async t => {
  const page = await chromeMenuFixture(t, 'gear');
  const menu = page.getByRole('menu', { name: '设置与账号' });
  const help = menu.getByRole('menuitem', { name: '帮助', exact: true });
  const child = page.getByRole('menu', { name: '帮助', exact: true });
  const helpFits = () => help.evaluate(node => {
    const row = node.getBoundingClientRect();
    const panel = node.parentElement.getBoundingClientRect();
    return row.top >= panel.top && row.bottom <= panel.bottom;
  });
  await page.setViewportSize({ width: 200, height: 126 });
  await page.locator('.dsc-gear-button').press('Enter');
  await help.press('ArrowRight');
  await page.waitForFunction(() => document.activeElement?.textContent === 'DSH 文档');
  await menu.evaluate(node => { node.scrollTop = 0; });
  assert.equal(await helpFits(), false, 'scrolling the parent back to the top clips its Help row');
  await page.keyboard.press('ArrowLeft');
  await child.waitFor({ state: 'detached' });
  assert.equal(await help.evaluate(node => node === document.activeElement), true);
  assert.equal(await helpFits(), true, 'returning focus scrolls the Help row into view');
});

test('settings launcher: keeps compact geometry and theme isolation', { skip: modelPickerBrowserSkip }, async t => {
  const page = await chromeMenuFixture(t, 'gear');
  const gear = page.locator('.dsc-gear-button');
  const menu = page.getByRole('menu', { name: '设置与账号' });
  const help = menu.getByRole('menuitem', { name: '帮助', exact: true });
  const identity = menu.locator('.dsc-app-menu__identity');
  await page.setViewportSize({ width: 900, height: 600 });
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.evaluate(() => {
    document.body.dataset.dscColorScheme = 'dark';
    const ordinary = document.createElement('div');
    ordinary.className = 'dsc-ui dsc-menu';
    ordinary.id = 'ordinary-surface';
    ordinary.hidden = true;
    document.body.append(ordinary);
  });
  await gear.press('Enter');
  await menu.waitFor();
  const metrics = await menu.evaluate(node => {
    const css = getComputedStyle(node);
    const button = document.querySelector('.dsc-gear-button');
    const glyph = (parent, query) => {
      const {width, height} = parent.querySelector(query).getBoundingClientRect();
      return [width, height];
    };
    return {
      width: node.getBoundingClientRect().width,
      padding: [css.paddingTop, css.paddingRight, css.paddingBottom, css.paddingLeft],
      heights: [...node.querySelectorAll('.dsc-app-menu__identity, [role="menuitem"]')].map(row => row.getBoundingClientRect().height),
      lineHeights: [...node.querySelectorAll('[role="separator"]')].map(line => line.getBoundingClientRect().height),
      button: glyph(button.parentElement, 'button'),
      gear: glyph(button, 'svg'),
      gearPaint: (() => {
        const style = getComputedStyle(button.querySelector('svg path'));
        return [style.fill, style.stroke];
      })(),
      settingsPaint: (() => {
        const style = getComputedStyle(node.querySelector('.dsc-app-menu__glyph svg path'));
        return [style.fill, style.stroke];
      })(),
      leading: [...node.querySelectorAll('[role="menuitem"]')].map(row => glyph(row, '.dsc-app-menu__glyph:is(svg), .dsc-app-menu__glyph svg')),
      chevron: glyph(node, '.dsc-app-menu__chevron svg')
    };
  });
  assert.deepEqual(metrics.heights, [28, 28, 28], 'identity and commands all use compact desktop rows');
  assert.deepEqual(metrics.padding, ['6px', '6px', '6px', '6px']);
  assert.deepEqual(metrics.lineHeights, [1, 1]);
  assert.equal(metrics.width, 228);
  assert.deepEqual(metrics.button, [36, 36]);
  assert.deepEqual(metrics.gear, [20, 20]);
  assert.notEqual(metrics.gearPaint[0], 'none');
  assert.equal(metrics.gearPaint[1], 'none');
  assert.notEqual(metrics.settingsPaint[0], 'none');
  assert.equal(metrics.settingsPaint[1], 'none');
  assert.deepEqual(metrics.leading, [[16, 16], [16, 16]]);
  assert.deepEqual(metrics.chevron, [12, 12]);

  const surface = locator => locator.evaluate(node => {
    const {backgroundColor, backdropFilter, boxShadow, transform, animationName, animationDuration} = getComputedStyle(node);
    return {backgroundColor, backdropFilter, boxShadow, transform, animationName, animationDuration};
  });
  const ordinary = page.locator('#ordinary-surface');
  const dark = await surface(menu);
  assert.equal(dark.transform, 'none', 'entrance never moves the anchored surface');
  assert.equal(dark.animationName, 'dsc-view-menu-fade-in');
  assert.equal(dark.animationDuration, '0.15s');
  assert.equal(dark.boxShadow, (await surface(ordinary)).boxShadow, 'no second outline or shadow on the app menu');
  const supportsBlur = await page.evaluate(() => CSS.supports('backdrop-filter', 'blur(8px)') && CSS.supports('background', 'color-mix(in srgb, white 90%, transparent)'));
  if (supportsBlur) {
    assert.equal(dark.backdropFilter, 'blur(8px)');
    assert.notEqual(dark.backgroundColor, (await surface(ordinary)).backgroundColor);
  }
  assert.equal((await surface(ordinary)).backdropFilter, 'none', 'frosted surface does not affect other menus');
  await page.evaluate(() => { document.body.dataset.dscColorScheme = 'light'; });
  const light = await surface(menu);
  assert.notEqual(light.backgroundColor, dark.backgroundColor, 'an open menu follows a host theme change');
  assert.equal(light.boxShadow, (await surface(ordinary)).boxShadow);

  await page.emulateMedia({ reducedMotion: 'reduce' });
  assert.equal((await surface(menu)).animationName, 'none');
  await help.press('ArrowRight');
  const child = page.getByRole('menu', { name: '帮助', exact: true });
  await child.waitFor();
  assert.equal((await surface(child)).animationName, 'none');
  assert.equal((await surface(child)).backgroundColor, light.backgroundColor);
  await page.keyboard.press('Escape');
  await child.waitFor({ state: 'detached' });
  assert.equal(await help.evaluate(node => getComputedStyle(node).outlineOffset), '-2px');
  await page.keyboard.press('Escape');
  await menu.waitFor({ state: 'detached' });
  assert.equal(await gear.evaluate(node => getComputedStyle(node).outlineOffset), '-2px');

  await page.setViewportSize({ width: 320, height: 190 });
  const longName = '需要在菜单边界内截断的长账号名称'.repeat(8);
  await page.evaluate(name => window.gearFixture.setProfileReply({ok: true, value: {status: 'ready', value: {name}}}), longName);
  await gear.press('Enter');
  await menu.getByText(longName, { exact: true }).waitFor();
  const clipping = await identity.evaluate(node => {
    const panel = node.parentElement.getBoundingClientRect();
    const keys = node.parentElement.querySelector('kbd').getBoundingClientRect();
    return {overflow: node.scrollWidth > node.clientWidth, textOverflow: getComputedStyle(node).textOverflow,
      keyInside: keys.width > 0 && keys.left >= panel.left && keys.right <= panel.right};
  });
  assert.deepEqual(clipping, {overflow: true, textOverflow: 'ellipsis', keyInside: true});
});

test('chrome menus: Shift+Tab exits More and reaches the preset', { skip: modelPickerBrowserSkip }, async t => {
  const page = await chromeMenuFixture(t, 'hero');
  const more = page.getByRole('button', { name: '更多设置' });
  await more.click();
  await page.waitForFunction(() => document.activeElement?.getAttribute('aria-label') === '使用工作树');
  await page.keyboard.press('Shift+Tab');
  assert.equal(await more.evaluate(node => node === document.activeElement), true, 'backward exit returns to More');
  await page.keyboard.press('Shift+Tab');
  assert.equal(await page.evaluate(() => document.activeElement?.textContent), '标准模式', 'backward navigation continues past the hidden Forge controls');
  assert.equal(await more.getAttribute('aria-expanded'), 'false');
});

test('chrome menus: More can dismiss after a pending Forge trigger is replaced', { skip: modelPickerBrowserSkip }, async t => {
  const page = await chromeMenuFixture(t, 'hero');
  const more = page.getByRole('button', { name: '更多设置' });
  await more.click();
  const branch = page.getByRole('button', { name: '基准分支', exact: true });
  await branch.click();
  assert.notEqual(await branch.getAttribute('disabled'), null);
  await page.keyboard.press('Escape');
  assert.equal(await more.getAttribute('aria-expanded'), 'true', 'while the live trigger is pending, do not hide its anchor');
  await page.evaluate(() => window.replaceBranch());
  await page.getByRole('button', { name: '新基准分支', exact: true }).waitFor();
  await page.keyboard.press('Escape');
  assert.equal(await more.getAttribute('aria-expanded'), 'false', 'the removed trigger no longer owns dismissal');
  assert.equal(await more.evaluate(node => node === document.activeElement), true);
});

test('chrome menus: Escape from the view launcher closes its open menu', { skip: modelPickerBrowserSkip }, async t => {
  const page = await chromeMenuFixture(t, 'view');
  const trigger = page.getByRole('button', { name: '视图选项' });
  await trigger.press('Enter');
  await page.waitForFunction(() => document.activeElement?.textContent === '整理侧边栏');
  await page.keyboard.press('Shift+Tab');
  assert.equal(await trigger.evaluate(node => node === document.activeElement), true, 'Shift+Tab returns to the launcher');
  await page.keyboard.press('Escape');
  assert.equal(await trigger.getAttribute('aria-expanded'), 'false', 'Escape on the launcher closes the docked menu');
  assert.equal(await trigger.evaluate(node => node === document.activeElement), true);
});

async function archiveSettingsBrowser(t, deviceScaleFactor = 1, withCommandMenus = false, auditOrders = false) {
  const fixtureHost = createDsh03Host(asarPath, { packages: ['@deepseek-ai/dsh-client-ui-primitives'] });
  let browser, routes;
  t.after(async () => { try { await browser?.close(); } finally { routes?.clear(); fixtureHost.close(); } });
  routes = new Map(fixtureHost.routes);
  const bundle = (await readFile(new URL('../lib/client.js', import.meta.url), 'utf8')).replace(
    '    return module.exports;',
    'module.exports.fixture = { registerArchiveSettings, makeSidebarChrome, createSidebarPinMenu, createSidebarPresentation, createArchiveFlow, createArchiveNotice, ArchiveNotice, ArchiveConfirmation, createSystemNotificationsFormSource: typeof createSystemNotificationsFormSource === "function" && createSystemNotificationsFormSource, createNotificationSource: typeof createNotificationSource === "function" && createNotificationSource, mountKeyboardFocusMarker: typeof mountKeyboardFocusMarker === "function" && mountKeyboardFocusMarker, CSS_TEXT }; return module.exports;'
  );
  const instrumented = auditOrders ? bundle.replace('onActiveOrders(Object.fromEntries(',
    '(orders => { window.firstOrders ??= orders; onActiveOrders(orders); })(Object.fromEntries(') : bundle;
  const html = `<!doctype html><html lang="zh"><head><meta charset="utf-8"><link rel="icon" href="data:,"><link rel="stylesheet" href="/host.css"></head>
<body data-dsh-codex-style="fixture" data-dsc-color-scheme="light"><main id="fixture"></main><script type="module">
import '/host.js';
await import('/plugin.js');
const plugin=fixtureModules['@anthony/dsh-codex-style'];
const {registerArchiveSettings,makeSidebarChrome,createSidebarPinMenu,createSidebarPresentation,createArchiveFlow,createArchiveNotice,ArchiveNotice,ArchiveConfirmation,createSystemNotificationsFormSource,createNotificationSource,CSS_TEXT}=plugin.fixture;
window.focusMarkerStop = typeof plugin.fixture.mountKeyboardFocusMarker === 'function' ? plugin.fixture.mountKeyboardFocusMarker() : null;
const React=fixtureModules.react,h=React.createElement;
const {Switch}=fixtureModules['@deepseek-ai/dsh-client-ui-primitives'];
const {createSnapshotStore}=fixtureModules['@deepseek-ai/dsh-client-store'];
const {SlotCore}=fixtureModules['@deepseek-ai/dsh-client-ui-slots'];
const style=document.createElement('style');style.textContent=CSS_TEXT;document.head.append(style);
const name='sidebar.workspaces', config='plugins.bundle.config', key='@anthony/dsh-codex-style';
const slots=new SlotCore();
slots.inject=(_name,mount)=>mount();
const releaseRoot=slots.register({name:'root',children:{
  [name]:{kind:'single',scope:'root'},main:{kind:'keyed',scope:'root'},[config]:{kind:'keyed',scope:'root'}
}},()=>null);
const releaseOverride=slots.register({name,priority:-1},()=>null);
window.archiveWrites=[];
window.archiveMutations=[];
window.orderWrites=[];
function viewStore(id,archivedFilter){
  const source=createSnapshotStore({groupBy:'workspace',orderBy:'updated',archivedFilter}),listeners=new Set();
  const update=patch=>source.set({...source.getSnapshot(),...patch});
  return {
    getSnapshot:source.getSnapshot,
    subscribe(fn){
      listeners.add(fn);const stop=source.subscribe(fn);
      return ()=>{listeners.delete(fn);stop()};
    },
    count:()=>listeners.size,
    actions:{
      setGroupBy:groupBy=>update({groupBy}),
      setOrderBy:(orderBy,orders)=>{
        if (${auditOrders}) window.receivedFirstOrders = orders === window.firstOrders;
        window.orderWrites.push([id,orderBy,structuredClone(orders)]);
        update({orderBy,sessionOrderByAccount:orders});
      },
      setArchivedFilter:mode=>{window.archiveWrites.push([id,mode]);update({archivedFilter:mode})}
    }
  };
}
const views={first:viewStore('first','default'),next:viewStore('next','show')};
let releaseNative;
window.dropArchiveView=()=>{releaseNative?.();releaseNative=undefined};
window.mountArchiveView=id=>{
  window.dropArchiveView();
  releaseNative=slots.register({name,locale:'workspace',children:{
    [name+'.directoryFlow']:{kind:'single',scope:'root'}
  },store:{create:()=>views[id]}},()=>null);
};
window.applyArchiveMode=(id,mode)=>views[id].actions.setArchivedFilter(mode);
window.archiveSubscribers=()=>[views.first.count(),views.next.count()];
const withCommandMenus=${withCommandMenus};
const fixtureNow=Date.now();
const allSessions=[{id:'ordinary',title:'普通对话',updatedAt:fixtureNow-200,cwd:withCommandMenus?'D:/session':undefined},{id:'archived',title:'已归档样本',updatedAt:fixtureNow-100}];
const commandCalls=window.floatingCommandCalls={nativeMenuTargets:[],nativeMenuSelections:[],nativeMenuDisposals:[],nativeMenuDetaches:[],nativeMenuOpens:0};
const commandMenus=withCommandMenus && (${sidebarNativeMenuFixture.toString()})(createSnapshotStore,commandCalls,['session','sessionHeader','directory','workspace']);
const fixtureWorkspaces=withCommandMenus?[{workspaceId:'floating',title:'浮动项目',path:'D:/project',sessionIds:['ordinary']}]:[];
const commandReset=new Set();
window.resetFloatingCommands=()=>{for(const listener of commandReset) listener();};
window.removeFloatingCommandWorkspace=()=>{
  ctx.workspaces.list.set({...ctx.workspaces.list.getSnapshot(),items:[]});
};
window.publishOrderFixture=(title,updatedAt)=>{
  const recentNow=Date.now();
  const fresh=value=>recentNow-(1000-value);
  const sessions=Array.from({length:8},(_,i)=>({id:'m'+i,title:'成员 '+i,updatedAt:fresh(900-i*50)}));
  sessions[7]={id:'m7',title,updatedAt:fresh(updatedAt)};
  sessions.push({id:'archived',title:'已归档样本',updatedAt:fresh(825)});
  const ids=sessions.map(s=>s.id);
  ctx.sessions.list.set({phase:'ready',ids,byId:Object.fromEntries(sessions.map(s=>[s.id,s]))});
  const workspaces=ctx.workspaces.list;
  if(!workspaces.getSnapshot().items.length) workspaces.set({...workspaces.getSnapshot(),
    items:[{workspaceId:'ordered',path:'D:/ordered',title:'排序项目',sessionIds:ids},
      {workspaceId:'empty',path:'D:/empty',title:'空项目',sessionIds:[]}],pinnedSessionIds:['m6']});
};
const notificationSessions=new Map();
let selectedNotification;
window.searchNewChatCalls=0;
window.searchDirectoryCalls=0;
window.searchWorkspaceCalls=[];
window.searchSelectPanelCalls=[];
const ctx={slots,effect(){},locale:createSnapshotStore('zh'),get:commandMenus?.get,
  on:(event,listener)=>{if(event==='connection/reset') commandReset.add(listener);return ()=>commandReset.delete(listener);},
  layout:{panelInfo:createSnapshotStore({activePanelId:null}),selectPanel(id){window.searchSelectPanelCalls.push(id);this.panelInfo.set({activePanelId:id})}},
  shortcuts:{catalog:createSnapshotStore([
    {id:'session.new',label:'新聊天',keys:['Ctrl','+','N'],aria:'Control+N'},
    {id:'workspace.add',label:'添加工作区',keys:['Ctrl','+','O'],aria:'Control+O'}
  ])},
  sessions:{
    list:createSnapshotStore({phase:'ready',ids:allSessions.map(s=>s.id),byId:Object.fromEntries(allSessions.map(s=>[s.id,s]))}),
    retainInfo(id){return {getSnapshot:()=>({retainedBy:selectedNotification===id ? {mainView:1} : {}})}},
    async using(id,{source,signal},act){
      if(source!=='workspaceOperation') throw Error('Unexpected retain source '+source);
      const {binding,opening}=notificationSessions.get(id);
      signal.throwIfAborted();
      await new Promise((resolve,reject)=>{
        const onAbort=()=>reject(signal.reason);
        signal.addEventListener('abort',onAbort,{once:true});
        opening.then(()=>{signal.removeEventListener('abort',onAbort);resolve()});
      });
      signal.throwIfAborted();
      return act({binding});
    }
  },
  workspaces:{list:createSnapshotStore({phase:'ready',items:fixtureWorkspaces,archivedSessionIds:['archived'],pinnedSessionIds:[]}),
    async create(input){window.searchWorkspaceCalls.push(['create',input]);return {workspaceId:'search-workspace'};}},
  uiSession:{sessionStatus:createSnapshotStore(new Map())},
  uiWorkspace:{openSession(id){
    window.notificationNavigation.push(id);
    if (window.failNotificationNavigation) throw Error('无法打开测试会话');
    const session=createSnapshotStore({openState:window.holdNotificationNavigation ? 'loading' : 'open'});
    const opening=window.holdNotificationNavigation ? new Promise(resolve=>{
      window.finishNotificationNavigation=accept=>{
        session.set(accept ? {openState:'open'} : {openState:'error',openError:{message:'宿主拒绝打开测试会话'}});
        resolve(); // rc.5 reports Remote failures in the binding snapshot even if ready settles.
      };
    }) : Promise.resolve();
    notificationSessions.set(id,{binding:{session},opening});
    selectedNotification=id;
    ctx.layout.selectPanel(null);
    // Native openSession returns void before history is opened.
  },async startSession(){window.searchNewChatCalls++;ctx.layout.selectPanel(null);},
  async pickDirectory(){window.searchDirectoryCalls++;if(window.searchDirectoryError)throw Error(window.searchDirectoryError);return window.searchDirectoryPath??null;},
  async openWorkspace(id){window.searchWorkspaceCalls.push(['open',id]);},
  archiveSession:id=>window.archiveMutations.push(['archive',id]),
  async unarchiveSession(id){
    window.archiveMutations.push(['unarchive',id]);
    if(window.holdSearchUnarchive) await new Promise(resolve=>{window.finishSearchUnarchive=resolve;});
  }}
};
const notificationPinCalls=window.notificationPinCalls=[];
window.configureNotificationWorkspaceActions=()=>{
  const setWorkspaceIds=(key,id,add)=>{
    const value=ctx.workspaces.list.getSnapshot();
    ctx.workspaces.list.set({...value,[key]:add?[...new Set([...value[key],id])]:value[key].filter(item=>item!==id)});
  };
  const pin=async (id,pinned)=>{
    notificationPinCalls.push([id,pinned]);
    if(window.holdNotificationPin && !await new Promise(resolve=>{window.finishNotificationPin=resolve})) {
      return {ok:false,error:{message:'宿主拒绝置顶'}};
    }
    setWorkspaceIds('pinnedSessionIds',id,pinned);
  };
  ctx.uiWorkspace.pinSession=id=>pin(id,true);
  ctx.uiWorkspace.unpinSession=id=>pin(id,false);
  ctx.uiWorkspace.archiveSession=async (id,options)=>{
    archiveMutations.push(['archive',id,options?.stopActivity===true]);
    if(window.holdNotificationArchive) await new Promise(resolve=>{window.finishNotificationArchive=resolve});
    if(window.rejectNotificationArchive) throw Error('宿主拒绝归档');
    const activity=window.notificationArchiveActivity;
    if(activity?.length && !options?.stopActivity) {
      throw Object.assign(new Error('workspace session active'),{
        rpcError:{code:'workspace/session-active',details:{sessionId:id,activity}}
      });
    }
    setWorkspaceIds('archivedSessionIds',id,true);
  };
  ctx.uiWorkspace.unarchiveSession=async id=>{
    archiveMutations.push(['unarchive',id]);
    setWorkspaceIds('archivedSessionIds',id,false);
  };
};
const notificationHistoryCalls=window.notificationHistoryCalls=[];
// Cordis permits the namespace only in a child scope that declared its dependency.
ctx.remote={get session(){throw Error('cannot get property "remote.session" without inject')}};
const waitingHistory=new Map();
let bindHistory, stopHistory;
window.dropNotificationHistory=()=>{stopHistory?.();stopHistory=undefined};
window.configureNotificationHistory=(pages=[],hold=false)=>{
  window.dropNotificationHistory();
  if(!bindHistory) throw Error('notification history was not injected independently');
  const historyPages=new Map(pages);
  const session={async events(request,signal){
    if(this!==session) throw Error('history method lost its Remote receiver');
    const index=notificationHistoryCalls.length;
    const call={request,aborted:signal.aborted,settled:false};
    notificationHistoryCalls.push(call);
    const abort=()=>{call.aborted=true;};
    signal.addEventListener('abort',abort,{once:true});
    try {
      const result=historyPages.get(request.throughSeq) ?? {ok:false,error:{code:'session/not-found',message:'测试会话历史不可用'}};
      // 可模拟服务收到取消后仍返回，以验证客户端是否丢弃旧结果。
      if(hold) return await new Promise(resolve=>waitingHistory.set(index,next=>resolve(next??result)));
      return result;
    } finally {
      call.settled=true;
      signal.removeEventListener('abort',abort);
    }
  }};
  bindHistory({remote:{session},effect:mount=>{stopHistory=mount()}});
};
window.settleNotificationHistory=(index,result)=>{
  const settle=waitingHistory.get(index);
  waitingHistory.delete(index);
  settle(result);
};
const sidebar=createSidebarPresentation(),archiveFallback=createSnapshotStore(undefined);
sidebar.pins={store:createSnapshotStore({available:false,unpinned:[]})};
let bindForms, releaseForms;
ctx.inject=(names,bind)=>{
  if(names.length===1&&names[0]==='configForms') bindForms=bind;
  if(names.length===2&&names.includes('remote')&&names.includes('remote.session')) bindHistory=bind;
};
window.notificationWrites=[];
const notificationSnapshot=createSnapshotStore({status:'loading',value:undefined,writable:false,revision:0});
window.setNotificationSnapshot=next=>notificationSnapshot.set(next);
window.dropNotificationForm=()=>{releaseForms?.();releaseForms=undefined};
window.mountNotificationForm=()=>{
  window.dropNotificationForm();
  bindForms?.({effect:mount=>{releaseForms=mount()},configForms:{get:entry=>{
    if(entry!=='ui-skin-codex-style') throw Error('Unexpected entry: '+entry);
    return {...notificationSnapshot,set:(field,value)=>{
      window.notificationWrites.push([field,value]);
      return new Promise((resolve,reject)=>{window.finishNotificationWrite=result=>result==='throw'?reject(Error('fixture write refused')):resolve(result)});
    }};
  }}});
};
const formSource=createSystemNotificationsFormSource ? createSystemNotificationsFormSource(ctx) : undefined;
window.mountNotificationForm();
const releaseConfig=registerArchiveSettings(ctx,archiveFallback,formSource);
const Settings=slots.entriesOfSlot(config).find(entry=>entry.options.key===key).component;
const notice=createArchiveNotice(id=>ctx.uiWorkspace.unarchiveSession(id));
const archive=createArchiveFlow(ctx,notice);
const archiveLocale=createSnapshotStore({active:'zh'});
const notifications=createNotificationSource ? createNotificationSource() : undefined;
const listeners=new Set();
const feeds=[];
const mail={
  watch(){
    const frames=[];
    let receive;
    const send=frame=>{
      if(receive){const resolve=receive;receive=null;resolve(frame)} else frames.push(frame);
    };
    const feed={disposed:0,push:value=>send({value,done:false}),finish:()=>send({done:true})};
    feeds.push(feed);
    return {
      dispose(){feed.disposed++;},
      [Symbol.asyncIterator](){return {next:()=>frames.length ? Promise.resolve(frames.shift()) : new Promise(resolve=>{receive=resolve})};}
    };
  },
  markRead(request){
    window.notificationReadCalls.push(request);
    return new Promise(resolve=>{window.finishNotificationRead=accept=>resolve(accept
      ? {ok:true,value:{read:true}}
      : {ok:false,error:{message:'标读被宿主拒绝'}})});
  },
  markAllRead(){
    window.notificationAllReadCalls.push(null);
    return new Promise(resolve=>{window.finishNotificationAllRead=accept=>resolve(accept
      ? {ok:true,value:{read:window.notificationBulkReadCount??0}}
      : {ok:false,error:{message:'全部标读被宿主拒绝'}})});
  },
  recordInteraction(request){
    window.notificationInteractionCalls.push(request);
    if(!window.holdNotificationInteraction) return Promise.resolve({ok:true,value:{added:true}});
    return new Promise(resolve=>{window.notificationInteractionResolvers.push(resolve)});
  }
};
let stopFeed, stopPending;
window.mountNotificationFeed=()=>{
  const scope={remote:{codexStyleNotifications:mail},uiSession:ctx.uiSession,on(name,fn){
    if(name!=='connection/reset') throw Error('Unexpected event '+name);
    listeners.add(fn);
    return ()=>listeners.delete(fn);
  }};
  stopFeed=notifications?.start(scope);
  stopPending=notifications?.startPending?.(scope);
};
window.dropNotificationFeed=()=>{stopFeed?.();stopFeed=undefined;stopPending?.();stopPending=undefined};
window.resetNotificationFeed=()=>listeners.forEach(fn=>fn());
window.notificationReadCalls=[];
window.notificationAllReadCalls=[];
window.notificationInteractionCalls=[];
window.notificationInteractionResolvers=[];
window.finishNotificationInteractions=()=>{
  const pending=window.notificationInteractionResolvers.splice(0);
  for(const resolve of pending) resolve({ok:true,value:{added:true}});
};
window.notificationNavigation=[];
window.notificationFeedCounts=()=>feeds.map(feed=>feed.disposed);
const v2Notice=row=>row.kind?row:{
  ...row,
  id:row.id??('completion:'+JSON.stringify([row.sessionId,row.seq])),
  kind:'completion'
};
window.pushNotifications=(rows,index=feeds.length-1)=>feeds[index]?.push(rows.map(v2Notice));
window.setPendingInteractions=(entries=[])=>ctx.uiSession.sessionStatus.set(new Map(entries.map(entry=>{
  const {sessionId,...pending}=entry;
  return [sessionId,{pendingInteraction:pending}];
})));
window.clearPendingInteractions=()=>ctx.uiSession.sessionStatus.set(new Map());
window.finishNotificationFeed=()=>feeds.at(-1)?.finish();
window.setNotificationDirectory=(phase,title='普通对话')=>{
  const previous=ctx.sessions.list.getSnapshot();
  ctx.sessions.list.set({...previous,phase,byId:{...previous.byId,ordinary:{...previous.byId.ordinary,title}}});
};
window.addSearchSessions=count=>{
  const previous=ctx.sessions.list.getSnapshot();
  const ids=[...previous.ids],byId={...previous.byId};
  for(let index=0;index<count;index++){
    const id='search-bulk-'+index;
    ids.push(id);
    byId[id]={id,title:'搜索批量 '+index,updatedAt:Date.now()-index};
  }
  ctx.sessions.list.set({...previous,ids,byId});
};
window.addSearchProjects=count=>{
  const previous=ctx.workspaces.list.getSnapshot();
  const items=[...previous.items];
  for(let index=0;index<count;index++){
    items.push({
      workspaceId:'search-project-'+index,
      title:'搜索项目 '+index,
      path:'C:/search-project-'+index,
      sessionIds:[],
      updatedAt:Date.now()-index
    });
  }
  ctx.workspaces.list.set({...previous,items});
};
window.setNotificationArchives=(phase,archivedSessionIds)=>ctx.workspaces.list.set({...ctx.workspaces.list.getSnapshot(),phase,archivedSessionIds});
window.selectNotificationSidePage=id=>ctx.layout.selectPanel(id);
window.mountNotificationFeed();
const Sidebar=makeSidebarChrome(ctx,sidebar,archive,archiveFallback,notifications);
sidebar.pinMenu=createSidebarPinMenu();
function Fixture(){
  const [detail,setDetail]=React.useState(true);
  const [historyPermission,setHistoryPermission]=React.useState(undefined);
  window.showArchiveDetail=setDetail;
  window.setNotificationHistoryPermission=setHistoryPermission;
  const useRemoteAccess=historyPermission===undefined ? undefined : id=>id==='session/events' ? historyPermission : true;
  return h(React.Fragment,null,
    h('div',{id:'archive-frame'},h('div',{style:{width:352,height:600}},h('div',{'data-slot':'sidebar'},h(Sidebar,{useRemoteAccess})))),
    h('article',{'data-plugin-detail':key,style:{position:'absolute',inset:'32px 24px auto 380px'}},detail&&h(React.Fragment,null,
      h('h1',null,'DSH Codex Style'),
      h('p',{id:'plugin-description'},'插件介绍'),
      h('button',{type:'button',id:'before-archive-setting'},'介绍后的焦点起点'),
      h('section',{'data-plugin-config':''},h(Settings,{view:'page'})),
      h('section',{'aria-label':'包含的组件'},h(Switch,{label:'现有组件',checked:true,onChange(){}})))),
    h(ArchiveNotice,{notice}),h(ArchiveConfirmation,{archive,locale:archiveLocale,workspaces:ctx.workspaces.list}));
}
const root=fixtureModules['react-dom/client'].createRoot(document.getElementById('fixture'));
window.remountArchiveSidebar=()=>{
  window.previousOrders=window.firstOrders;
  window.firstOrders=window.receivedFirstOrders=undefined;
  root.render(h(Fixture,{key:'second'}));
};
window.unmountArchiveFixture=()=>{root.unmount();window.dropNotificationFeed();window.dropNotificationHistory();window.dropNotificationForm();window.dropArchiveView();releaseConfig();releaseOverride();releaseRoot();archive.dispose();notice.dispose();sidebar.dispose()};
root.render(h(Fixture));
</script></body></html>`;
  routes.set('/fixture/', ['text/html', html]);
  routes.set('/plugin.js', ['text/javascript', instrumented]);
  browser = await chromium.launch({ executablePath: browserPath, headless: true, args: ['--no-proxy-server'] });
  const page = await browser.newPage({ viewport: { width: 900, height: 660 }, deviceScaleFactor });
  page.setDefaultTimeout(5000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.route('**/*', route => {
    const item = routes.get(new URL(route.request().url()).pathname);
    return item ? route.fulfill({ contentType: item[0], body: item[1] }) : route.fulfill({ status: 404 });
  });
  await page.goto('http://archive-settings.fixture/fixture/');
  const toggle = page.getByRole('switch', { name: '显示已归档对话', exact: true });
  await toggle.waitFor({ state: 'visible' }).catch(error => { throw Error(error.message + '; page errors: ' + errors.join(' | ')); });
  return { page, toggle, errors };
}

test('native sidebar sort menus retain their baseline geometry', { skip: modelPickerBrowserSkip }, async t => {
  const { page, errors } = await archiveSettingsBrowser(t);
  await page.evaluate(() => window.mountArchiveView('first'));
  const trigger = page.getByRole('button', { name: '视图选项', exact: true });
  const root = page.getByRole('menu', { name: '视图选项', exact: true });
  const child = page.getByRole('menu', { name: '聊天排序方式', exact: true });
  await trigger.click();
  await root.getByRole('menuitem', { name: '聊天排序方式', exact: true }).click();
  await child.getByRole('menuitemradio', { name: '最近更新', exact: true }).focus();
  for (const theme of ['light', 'dark']) {
    await page.evaluate(value => { document.body.dataset.dscColorScheme = value; }, theme);
    for (const menu of [root, child]) {
      const metrics = await readOverlayGeometry(menu);
      assert.equal(metrics.width, 182);
      assert.equal(metrics.padding, '4px 6px');
      assert.equal(metrics.radius, metrics.squircle ? '20px' : '16px');
      assert.deepEqual(metrics.row, [28, '0px 8px', '8px']);
      assert.equal(metrics.blur, 'none');
      assert.equal(metrics.fill, theme === 'light' ? 'rgb(255, 255, 255)' : 'rgb(45, 45, 45)');
      assert.equal(Math.round((await menu.boundingBox()).height), 64);
    }
  }
  await page.keyboard.press('Escape');
  await child.waitFor({ state: 'detached' });
  assert.equal(await root.isVisible(), true);
  await page.keyboard.press('Escape');
  await root.waitFor({ state: 'detached' });
  assert.equal(await trigger.evaluate(node => node === document.activeElement), true);
  assert.deepEqual(errors, []);
});

test('archived settings follows the real switch and host view subscription', { skip: modelPickerBrowserSkip }, async t => {
  const { page, toggle, errors } = await archiveSettingsBrowser(t);
  const rows = page.locator('#dsc-sidebar-card .dsc-thread');
  const archived = rows.filter({ hasText: '已归档样本' });
  const ordinary = rows.filter({ hasText: '普通对话' });
  const nativeSwitch = page.getByRole('switch', { name: '现有组件', exact: true });
  const state = (mode, disabled = false) => page.waitForFunction(({ mode, disabled }) => {
    const button = document.querySelector('.dsc-archive-settings__switch');
    return button?.getAttribute('aria-checked') === mode && button.disabled === disabled;
  }, { mode: String(mode), disabled });
  const measured = button => button.evaluate(node => {
    const track = getComputedStyle(node), thumb = getComputedStyle(node.firstElementChild);
    return { track: [track.width, track.height, track.backgroundColor], thumb: [thumb.width, thumb.height, thumb.backgroundColor],
      motion: [track.transitionDuration, thumb.transitionDuration], slide: thumb.transform };
  });

  await ordinary.waitFor();
  assert.equal(await toggle.count(), 1);
  assert.equal(await page.locator('[data-plugin-config] .dsc-archive-settings').count(), 1);
  assert.equal(await page.locator('#dsc-sidebar-card .dsc-archive-toggle').count(), 0);
  assert.equal(await toggle.isDisabled(), true);
  assert.equal(await archived.count(), 0);
  const nativeBefore = await measured(nativeSwitch);
  assert.deepEqual(nativeBefore.track.slice(0, 2), ['36px', '20px']);
  const lightOff = await measured(toggle);
  assert.deepEqual(lightOff.track, ['28px', '16px', 'rgba(0, 0, 0, 0.12)']);
  assert.deepEqual(lightOff.thumb, ['12px', '12px', 'rgb(255, 255, 255)']);
  assert.equal(await toggle.evaluate(node => getComputedStyle(node.closest('.dsc-archive-settings__row')).minHeight), '60px');

  await page.evaluate(() => window.mountArchiveView('first'));
  await state(false);
  await page.waitForFunction(() => window.archiveSubscribers()[0] === 2);
  await page.locator('#before-archive-setting').focus();
  await page.keyboard.press('Tab');
  assert.equal(await toggle.evaluate(node => node === document.activeElement && node.matches(':focus-visible')), true);
  assert.equal(await toggle.evaluate(node => getComputedStyle(node).outlineWidth), '2px');
  await page.keyboard.press('Space');
  await state(true);
  await archived.waitFor();
  assert.equal(await page.locator('#dsc-sidebar-card .dsc-thread.is-archived').count(), 1);
  assert.deepEqual(await page.evaluate(() => window.archiveWrites), [['first', 'show']]);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const on = await measured(toggle);
  assert.deepEqual(on.track, ['28px', '16px', 'rgb(58, 131, 247)']);
  assert.equal(on.slide, 'matrix(1, 0, 0, 1, 12, 0)');
  assert.deepEqual(on.motion, ['0s', '0s']);
  assert.deepEqual(await measured(nativeSwitch), nativeBefore, 'adjacent native control keeps its dimensions and colours');

  await page.evaluate(() => window.applyArchiveMode('first', 'only'));
  await ordinary.waitFor({ state: 'detached' });
  assert.equal(await archived.count(), 1);
  await state(true);
  await page.evaluate(() => window.showArchiveDetail(false));
  await toggle.waitFor({ state: 'detached' });
  await page.waitForFunction(() => window.archiveSubscribers()[0] === 1);
  await page.evaluate(() => window.showArchiveDetail(true));
  await state(true);
  assert.deepEqual(await page.evaluate(() => window.archiveWrites), [['first', 'show'], ['first', 'only']]);

  await toggle.focus();
  await page.keyboard.press('Enter');
  await state(false);
  await archived.waitFor({ state: 'detached' });
  await ordinary.waitFor();
  assert.deepEqual(await page.evaluate(() => window.archiveWrites), [['first', 'show'], ['first', 'only'], ['first', 'default']]);
  await page.evaluate(() => { document.body.dataset.dscColorScheme = 'dark'; });
  assert.deepEqual((await measured(toggle)).track, ['28px', '16px', 'rgba(255, 255, 255, 0.16)']);

  await page.evaluate(() => window.dropArchiveView());
  await state(false, true);
  await page.waitForFunction(() => window.archiveSubscribers()[0] === 0);
  await page.evaluate(() => window.applyArchiveMode('first', 'only'));
  assert.equal(await archived.count(), 0);
  assert.equal(await ordinary.count(), 1);
  await page.evaluate(() => window.mountArchiveView('next'));
  await state(true);
  await archived.waitFor();
  await page.waitForFunction(() => window.archiveSubscribers()[1] === 2);
  assert.deepEqual(await page.evaluate(() => window.archiveSubscribers()), [0, 2]);
  assert.equal(await ordinary.count(), 1);
  assert.deepEqual(await page.evaluate(() => window.archiveMutations), []);

  await page.locator('#archive-frame').evaluate(node => node.setAttribute('data-sidebar-collapsed', ''));
  await page.locator('#dsc-sidebar-card[data-open="false"]').waitFor({ state: 'attached' });
  await page.locator('#archive-frame').evaluate(node => node.removeAttribute('data-sidebar-collapsed'));
  await page.locator('#dsc-sidebar-card[data-open="true"]').waitFor({ state: 'attached' });
  await archived.waitFor();
  await state(true);
  await page.evaluate(() => window.unmountArchiveFixture());
  assert.deepEqual(await page.evaluate(() => window.archiveSubscribers()), [0, 0]);
  assert.deepEqual(errors, []);
});

test('notifications settings uses the accepted Host snapshot and ignores replaced form saves', { skip: modelPickerBrowserSkip }, async t => {
  const { page, toggle, errors } = await archiveSettingsBrowser(t);
  const control = page.getByRole('switch', { name: '系统通知', exact: true });
  const state = (checked, disabled) => page.waitForFunction(({ checked, disabled }) => {
    const node = document.querySelector('[role="switch"][aria-label="系统通知"]');
    return node?.getAttribute('aria-checked') === String(checked) && node.disabled === disabled;
  }, { checked, disabled });
  const configure = (status, notifications, writable = false, revision = 1) => page.evaluate(
    ({ status, notifications, writable, revision }) => setNotificationSnapshot({ status, value: { notifications }, writable, revision }),
    { status, notifications, writable, revision });
  await control.waitFor();
  await state(false, true);
  await configure('unavailable', undefined);
  await state(false, true);
  await configure('ready', true);
  await state(true, true);
  await configure('ready', true, true);
  await state(true, false);
  assert.equal(await control.evaluate(node => getComputedStyle(node).width), '28px');
  await page.getByText('会话完成或等待你处理时显示系统通知。关闭后仍可在侧栏查看消息。').waitFor();
  await control.click();
  await state(true, true);
  assert.deepEqual(await page.evaluate(() => notificationWrites), [['notifications', false]]);
  await page.evaluate(() => finishNotificationWrite(false));
  await state(true, false);
  await page.getByRole('alert').filter({ hasText: '无法更改系统通知' }).waitFor();
  await control.click();
  await page.evaluate(() => finishNotificationWrite('throw'));
  await state(true, false);
  await page.getByRole('alert').filter({ hasText: 'fixture write refused' }).waitFor();

  await control.click();
  await state(true, true);
  await configure('ready', false, true, 2);
  await page.evaluate(() => finishNotificationWrite(true));
  await state(false, false);
  assert.equal(await page.getByRole('alert').count(), 0);

  await control.click();
  await state(false, true);
  await page.evaluate(() => {
    window.dropNotificationForm();
    window.mountNotificationForm();
  });
  await state(false, false);
  await page.evaluate(() => finishNotificationWrite(false));
  assert.equal(await page.getByRole('alert').count(), 0, 'a replaced form cannot set a current error');
  assert.deepEqual(await page.evaluate(() => notificationWrites), [
    ['notifications', false], ['notifications', false], ['notifications', false], ['notifications', true]
  ]);
  await toggle.waitFor();
  assert.deepEqual(await page.evaluate(() => archiveWrites), []);
  await page.evaluate(() => unmountArchiveFixture());
  assert.deepEqual(errors, []);
});

test('notification retention selector writes allowed day values and reports failures', { skip: modelPickerBrowserSkip }, async t => {
  const { page, errors } = await archiveSettingsBrowser(t);
  const configure = (retention, writable = true) => page.evaluate(retention => setNotificationSnapshot({
    status: 'ready',
    value: { notifications: true, notificationRetentionDays: retention },
    writable: true,
    revision: 1
  }), retention);
  await configure(3);
  const select = page.locator('.dsc-settings-select');
  await select.waitFor();
  assert.equal(await select.getAttribute('aria-label'), '通知保留期限：3 天');
  assert.equal(await select.evaluate(node => getComputedStyle(node).height), '28px');
  assert.equal(await select.getAttribute('aria-haspopup'), 'menu');
  const settingsRows = page.locator('[data-plugin-config] .dsc-archive-settings__row');
  assert.equal(await settingsRows.nth(1).evaluate(node => getComputedStyle(node).borderTopWidth), '1px');
  assert.equal(await settingsRows.nth(2).evaluate(node => getComputedStyle(node).borderTopWidth), '1px');

  await select.click();
  const menu = page.getByRole('menu', { name: '通知保留期限', exact: true });
  await menu.waitFor();
  assert.deepEqual(
    await menu.getByRole('menuitemradio').allTextContents(),
    ['1 天', '3 天', '7 天', '14 天', '30 天', '不清理']
  );
  assert.equal(await menu.getByRole('menuitemradio', { name: '3 天' }).getAttribute('aria-checked'), 'true');
  await menu.getByRole('menuitemradio', { name: '7 天' }).click();
  await page.waitForFunction(() => window.notificationWrites.length === 1);
  assert.deepEqual(await page.evaluate(() => notificationWrites), [['notificationRetentionDays', 7]]);
  assert.equal(await select.isDisabled(), true);
  await page.evaluate(() => finishNotificationWrite(true));
  await configure(7);
  await page.waitForFunction(() => document.querySelector('.dsc-settings-select')?.getAttribute('aria-label') === '通知保留期限：7 天');

  await select.click();
  await page.getByRole('menu', { name: '通知保留期限', exact: true })
    .getByRole('menuitemradio', { name: '不清理' }).click();
  await page.waitForFunction(() => window.notificationWrites.length === 2);
  assert.deepEqual(await page.evaluate(() => notificationWrites.at(-1)), ['notificationRetentionDays', 0]);
  await page.evaluate(() => finishNotificationWrite(false));
  await page.getByRole('alert').filter({ hasText: '无法更改通知保留期限' }).waitFor();
  await configure(2);
  await page.waitForFunction(() => document.querySelector('.dsc-settings-select')?.getAttribute('aria-label') === '通知保留期限：不可用');
  assert.equal(await select.isDisabled(), true);
  await page.evaluate(() => setNotificationSnapshot({
    status: 'ready', value: { notifications: true }, writable: true, revision: 2
  }));
  await page.waitForFunction(() => document.querySelector('.dsc-settings-select')?.getAttribute('aria-label') === '通知保留期限：3 天');
  assert.equal(await select.isEnabled(), true, 'a missing field renders the documented default without writing it');
  await page.evaluate(() => unmountArchiveFixture());
  assert.deepEqual(errors, []);
});

test('streaming highlight reveal setting writes accepted Host values and reports failures', { skip: modelPickerBrowserSkip }, async t => {
  const { page, errors } = await archiveSettingsBrowser(t);
  const control = page.getByRole('switch', { name: '流式正文纯高亮揭示', exact: true });
  const state = (checked, disabled) => page.waitForFunction(({ checked, disabled }) => {
    const node = document.querySelector('[role="switch"][aria-label="流式正文纯高亮揭示"]');
    return node?.getAttribute('aria-checked') === String(checked) && node.disabled === disabled;
  }, { checked, disabled });
  const configure = (value, writable = true, revision = 1) => page.evaluate(
    ({ value, writable, revision }) => setNotificationSnapshot({
      status: 'ready',
      value: { notifications: true, notificationRetentionDays: 3, streamingHighlightReveal: value },
      writable,
      revision
    }),
    { value, writable, revision }
  );

  await control.waitFor();
  await state(false, true);
  await configure(true, false);
  await state(true, true);
  await configure(true, true);
  await state(true, false);
  assert.equal(await control.evaluate(node => getComputedStyle(node).width), '28px');
  await page.getByText('开启后新到文字立即占位并以淡入显示，减少逐帧布局测量；关闭后恢复原来的裁剪式逐字平滑。切换立即生效，不会重放当前内容。').waitFor();

  await control.click();
  await state(true, true);
  assert.deepEqual(await page.evaluate(() => notificationWrites), [['streamingHighlightReveal', false]]);
  await page.evaluate(() => finishNotificationWrite(false));
  await state(true, false);
  await page.getByRole('alert').filter({ hasText: '无法更改流式正文纯高亮揭示' }).waitFor();

  await control.click();
  await page.evaluate(() => finishNotificationWrite('throw'));
  await state(true, false);
  await page.getByRole('alert').filter({ hasText: 'fixture write refused' }).waitFor();

  await control.click();
  await state(true, true);
  await configure(false, true, 2);
  await page.evaluate(() => finishNotificationWrite(true));
  await state(false, false);
  assert.equal(await page.getByRole('alert').count(), 0);

  await page.evaluate(() => unmountArchiveFixture());
  assert.deepEqual(errors, []);
});

test('pending notification rows render status copy without requesting history', { skip: modelPickerBrowserSkip }, async t => {
  const { page, errors } = await archiveSettingsBrowser(t);
  await page.evaluate(() => pushNotifications([
    { id: 'pending:approval', sessionId: 'ordinary', kind: 'approval', time: 10, read: false },
    { id: 'pending:question', sessionId: 'ordinary', kind: 'question', time: 20, read: false },
    { id: 'pending:plan', sessionId: 'ordinary', kind: 'plan-review', time: 30, read: false },
    { id: 'pending:other', sessionId: 'ordinary', kind: 'other', time: 40, read: false },
  ]));
  await page.getByRole('button', { name: /^通知(?:，|$)/ }).click();
  const panel = page.getByRole('dialog', { name: '通知', exact: true });
  await page.waitForFunction(() => document.querySelectorAll('.dsc-notification-open').length === 4);
  assert.deepEqual(
    await panel.locator('.dsc-notification-preview').allTextContents(),
    ['等待审批', '等待回答', '计划待审', '等待处理']
  );
  assert.equal(await page.evaluate(() => notificationHistoryCalls.length), 0);
  await page.evaluate(() => unmountArchiveFixture());
  assert.deepEqual(errors, []);
});

test('pending notifications record each public interaction kind once', { skip: modelPickerBrowserSkip }, async t => {
  const { page, errors } = await archiveSettingsBrowser(t);
  const calls = () => page.evaluate(() => window.notificationInteractionCalls);
  await page.evaluate(() => setPendingInteractions([
    { sessionId: 'ordinary', key: 'approval-key', kind: 'approval', callId: 'call-approval' },
    { sessionId: 'archived', key: 'question-key', kind: 'question', callId: 'call-question' },
  ]));
  await page.waitForFunction(() => window.notificationInteractionCalls.length === 2);
  const first = await calls();
  assert.deepEqual(first.map(call => call.kind).sort(), ['approval', 'question']);
  assert.deepEqual(first.map(call => call.sessionId).sort(), ['archived', 'ordinary']);
  for (const call of first) assert.match(call.id, /^pending:/);

  await page.evaluate(() => setPendingInteractions([
    { sessionId: 'ordinary', key: 'approval-key', kind: 'approval', callId: 'call-approval' },
    { sessionId: 'archived', key: 'question-key', kind: 'question', callId: 'call-question' },
  ]));
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  assert.equal((await calls()).length, 2, 'an unchanged pendingInteraction does not record twice');

  await page.evaluate(() => clearPendingInteractions());
  await page.evaluate(() => setPendingInteractions([
    { sessionId: 'ordinary', key: 'plan-key', kind: 'plan-review' },
    { sessionId: 'archived', key: 'other-key', kind: 'third-party' },
  ]));
  await page.waitForFunction(() => window.notificationInteractionCalls.length === 4);
  const next = (await calls()).slice(2);
  assert.deepEqual(next.map(call => call.kind).sort(), ['other', 'plan-review']);
  assert.equal((await calls()).filter(call => call.id.includes('call-approval')).length, 1);
  await page.evaluate(() => unmountArchiveFixture());
  assert.deepEqual(errors, []);
});

test('pending notifications resubmit after a connection reset while an RPC is in flight', { skip: modelPickerBrowserSkip }, async t => {
  const { page, errors } = await archiveSettingsBrowser(t);
  await page.evaluate(() => { window.holdNotificationInteraction = true; });
  await page.evaluate(() => setPendingInteractions([
    { sessionId: 'ordinary', key: 'reset-key', kind: 'approval', callId: 'reset-call' },
  ]));
  await page.waitForFunction(() => notificationInteractionCalls.length === 1);
  await page.evaluate(() => resetNotificationFeed());
  await page.waitForFunction(() => notificationInteractionCalls.length === 2);
  const calls = await page.evaluate(() => notificationInteractionCalls);
  assert.equal(calls[0].id, calls[1].id, 'the same stable id is retried after reconnect');
  await page.evaluate(() => finishNotificationInteractions());
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(resolve)));
  await page.evaluate(() => unmountArchiveFixture());
  assert.deepEqual(errors, []);
});

test('notification panel marks all currently unread records only after Host confirmation', { skip: modelPickerBrowserSkip }, async t => {
  const { page, errors } = await archiveSettingsBrowser(t);
  const bell = page.getByRole('button', { name: /^通知(?:，|$)/ });
  await bell.click();
  const panel = page.getByRole('dialog', { name: '通知', exact: true });
  await panel.waitFor();
  await page.evaluate(() => pushNotifications([
    { sessionId: 'ordinary', seq: 20, time: 20, read: false },
    { sessionId: 'ordinary', seq: 10, time: 10, read: false },
  ]));
  const button = panel.getByRole('button', { name: '全部标为已读' });
  await button.waitFor();
  assert.equal(await button.isEnabled(), true);
  await page.evaluate(() => { window.notificationBulkReadCount = 1; });
  await button.click();
  await page.waitForFunction(() => window.notificationAllReadCalls.length === 1);
  assert.equal(await button.isDisabled(), true);
  assert.equal(await page.locator('.dsc-notification-indicator').count(), 1, 'unread state is not faked before confirmation');
  await page.evaluate(() => finishNotificationAllRead(true));
  await button.waitFor();
  await page.evaluate(() => pushNotifications([
    { sessionId: 'ordinary', seq: 20, time: 20, read: true },
    { sessionId: 'ordinary', seq: 10, time: 10, read: true },
  ]));
  await page.waitForFunction(() => !document.querySelector('.dsc-notification-indicator'));
  assert.equal(await button.isDisabled(), true, 'zero unread disables the action');

  await page.evaluate(() => pushNotifications([
    { sessionId: 'ordinary', seq: 30, time: 30, read: false },
    { sessionId: 'ordinary', seq: 20, time: 20, read: true },
  ]));
  await button.waitFor();
  await page.evaluate(() => { window.notificationBulkReadCount = 0; });
  await button.click();
  await page.evaluate(() => finishNotificationAllRead(false));
  await panel.getByRole('alert').filter({ hasText: '无法更改全部已读' }).waitFor();
  assert.equal(await page.locator('.dsc-notification-indicator').count(), 1);
  await page.evaluate(() => unmountArchiveFixture());
  assert.deepEqual(errors, []);
});

test('sidebar notifications opens without marking read and keeps sidebar overlays exclusive', { skip: modelPickerBrowserSkip }, async t => {
  const { page, errors } = await archiveSettingsBrowser(t);
  const bell = page.getByRole('button', { name: /^通知(?:，|$)/ });
  const search = page.getByRole('button', { name: '搜索对话与项目' });
  const panel = page.getByRole('dialog', { name: '通知', exact: true });
  const readCalls = () => page.evaluate(() => window.notificationReadCalls);
  await bell.waitFor();
  assert.ok((await bell.boundingBox()).x < (await search.boundingBox()).x);
  assert.equal((await bell.boundingBox()).width, 24);
  assert.equal((await search.boundingBox()).height, 24);
  assert.equal(await bell.getAttribute('aria-haspopup'), 'dialog');
  await bell.focus();
  await page.keyboard.press('Enter');
  await panel.getByText('正在加载通知…').waitFor();
  assert.equal(await bell.getAttribute('aria-controls'), await panel.getAttribute('id'));
  await page.evaluate(() => pushNotifications([]));
  await panel.getByText('暂无通知').waitFor();
  await page.evaluate(() => pushNotifications([{ sessionId: 'ordinary', seq: 4, time: Date.now(), read: false }]));
  const ordinary = panel.getByRole('button', { name: '打开会话：普通对话' });
  await ordinary.waitFor();
  await page.waitForFunction(() => document.activeElement?.getAttribute('aria-label') === '通知');
  const readAll = panel.getByRole('button', { name: '全部标为已读' });
  await page.keyboard.press('Tab');
  assert.equal(await readAll.evaluate(el => el === document.activeElement), true);
  await page.keyboard.press('Tab');
  assert.equal(await ordinary.evaluate(el => el === document.activeElement), true);
  assert.deepEqual(await readCalls(), []);
  assert.deepEqual(await readAll.evaluate(el => {
    const css = getComputedStyle(el);
    return [css.fontSize, css.minHeight, css.borderRadius];
  }), ['12px', '24px', '6px']);
  await page.keyboard.press('Escape');
  await panel.waitFor({ state: 'hidden' });
  assert.equal(await bell.getAttribute('aria-expanded'), 'false');
  assert.equal(await bell.evaluate(el => el === document.activeElement), true);
  assert.equal(await bell.getAttribute('aria-label'), '通知，1 条未读');
  const dot = bell.locator('.dsc-notification-indicator');
  assert.deepEqual(await dot.evaluate(el => {
    const css = getComputedStyle(el);
    return [css.width, css.height, css.backgroundColor, css.borderRadius, css.pointerEvents];
  }), ['6px', '6px', 'rgb(43, 104, 203)', '50%', 'none']);

  await page.evaluate(() => mountArchiveView('first'));
  const view = page.getByRole('button', { name: '视图选项' });
  await bell.click();
  await panel.waitFor();
  await search.click();
  await panel.waitFor({ state: 'hidden' });
  const dialog = page.getByRole('dialog', { name: '搜索对话与项目', exact: true });
  const field = dialog.getByRole('combobox', { name: '搜索标题或项目' });
  await field.fill('普通');
  await page.keyboard.press('Escape');
  await dialog.waitFor({ state: 'detached' });
  assert.equal(await search.getAttribute('aria-expanded'), 'false');
  await bell.click();
  await panel.waitFor();
  assert.equal(await search.getAttribute('aria-expanded'), 'false', 'search cannot remain open above notifications');
  await page.keyboard.press('Escape');
  await panel.waitFor({ state: 'hidden' });
  assert.equal(await bell.evaluate(el => el === document.activeElement), true);
  await view.focus();
  await page.keyboard.press('Enter');
  await page.getByRole('menu', { name: '视图选项' }).waitFor();
  assert.equal(await search.getAttribute('aria-expanded'), 'false');
  await bell.click();
  await panel.waitFor();
  await page.getByRole('menu', { name: '视图选项' }).waitFor({ state: 'hidden' });
  await page.locator('#before-archive-setting').click();
  await panel.waitFor({ state: 'hidden' });
  assert.equal(await page.evaluate(() => document.activeElement.id), 'before-archive-setting');
  await bell.click();
  await panel.waitFor();
  await page.keyboard.press('Escape');
  await panel.waitFor({ state: 'hidden' });
  await page.evaluate(() => selectNotificationSidePage('plugins'));
  assert.equal(await page.locator('#dsc-sidebar-card').getAttribute('data-open'), 'true',
    'switching panels keeps the persistent sidebar open');
  await page.evaluate(() => selectNotificationSidePage(null));
  await bell.click();
  await panel.waitFor();
  await page.evaluate(() => window.dispatchEvent(new Event('blur')));
  await panel.waitFor({ state: 'hidden' });
  assert.deepEqual(await readCalls(), []);
  await page.evaluate(() => unmountArchiveFixture());
  assert.deepEqual(await page.evaluate(() => notificationFeedCounts()), [1]);
  assert.deepEqual(errors, []);
});

test('search window opens as a dialog and cancels with restored focus', { skip: modelPickerBrowserSkip }, async t => {
  const { page, errors } = await archiveSettingsBrowser(t);
  const trigger = page.getByRole('button', { name: '搜索对话与项目', exact: true });
  await trigger.click();
  const dialog = page.getByRole('dialog', { name: '搜索对话与项目', exact: true });
  await dialog.waitFor();
  const input = dialog.getByRole('combobox', { name: '搜索标题或项目' });
  assert.equal(await input.evaluate(node => node === document.activeElement), true);
  assert.equal(await trigger.getAttribute('aria-haspopup'), 'dialog');
  assert.equal(await trigger.getAttribute('aria-controls'), await dialog.getAttribute('id'));
  assert.equal(await page.locator('.dsc-sidebar-search').count(), 0);
  assert.equal(await dialog.locator('[data-dsc-search-results]').count(), 1);
  assert.equal(await page.locator('.dsc-workspaces').count(), 1);
  assert.equal(await dialog.locator('.dsc-workspaces').count(), 0);
  assert.deepEqual(await dialog.getByRole('group', { name: '搜索分类' }).getByRole('button').allTextContents(),
    ['全部', '操作', '聊天', '项目']);
  assert.equal(await dialog.locator('[data-dsc-search-action="new-chat"]').getAttribute('aria-selected'), 'true');
  assert.equal(await input.getAttribute('aria-activedescendant'),
    await dialog.locator('[data-dsc-search-action="new-chat"]').getAttribute('id'));
  assert.deepEqual(await dialog.locator('.dsc-search-shortcut').allTextContents(), ['Ctrl+N', 'Ctrl+O']);
  assert.deepEqual(await page.evaluate(() => window.searchSelectPanelCalls), [],
    'opening search on Home must not navigate the main panel');
  await input.fill('没有任何匹配的搜索词');
  await dialog.getByText('没有匹配的对话或项目', { exact: true }).waitFor();
  await page.keyboard.press('Escape');
  await dialog.waitFor({ state: 'detached' });
  assert.equal(await trigger.evaluate(node => node === document.activeElement), true);
  await trigger.click();
  await dialog.waitFor();
  assert.equal(await input.inputValue(), '');
  await page.locator('.dsc-modal__mask').click({ position: { x: 2, y: 2 } });
  await dialog.waitFor({ state: 'detached' });
  assert.equal(await trigger.evaluate(node => node === document.activeElement), true);
  assert.deepEqual(errors, []);
});

test('search window uses real chat, folder, project, and session actions', { skip: modelPickerBrowserSkip }, async t => {
  const { page, errors } = await archiveSettingsBrowser(t);
  const trigger = page.getByRole('button', { name: '搜索对话与项目', exact: true });
  await trigger.click();
  let dialog = page.getByRole('dialog', { name: '搜索对话与项目', exact: true });
  await dialog.waitFor();
  await dialog.locator('[data-dsc-search-action="new-chat"]').click();
  await dialog.waitFor({ state: 'detached' });
  assert.equal(await page.evaluate(() => window.searchNewChatCalls), 1);

  await trigger.click();
  dialog = page.getByRole('dialog', { name: '搜索对话与项目', exact: true });
  await dialog.waitFor();
  await dialog.locator('[data-dsc-search-action="open-folder"]').click();
  assert.equal(await page.evaluate(() => window.searchDirectoryCalls), 1);
  assert.equal(await dialog.isVisible(), true, 'native cancellation keeps the search window');
  await page.evaluate(() => { window.searchDirectoryPath = 'C:/search-example'; });
  await dialog.locator('[data-dsc-search-action="open-folder"]').click();
  await dialog.waitFor({ state: 'detached' });
  assert.deepEqual(await page.evaluate(() => window.searchWorkspaceCalls.at(-1)), ['open', 'search-workspace']);

  await page.evaluate(() => window.addSearchProjects(3));
  await trigger.click();
  dialog = page.getByRole('dialog', { name: '搜索对话与项目', exact: true });
  await dialog.waitFor();
  const input = dialog.getByRole('combobox', { name: '搜索标题或项目' });
  await input.fill('搜索项目 1');
  await dialog.locator('[data-dsc-search-project="search-project-1"]').click();
  await dialog.waitFor({ state: 'detached' });
  assert.deepEqual(await page.evaluate(() => window.searchWorkspaceCalls.at(-1)), ['open', 'search-project-1']);

  await trigger.click();
  dialog = page.getByRole('dialog', { name: '搜索对话与项目', exact: true });
  await dialog.waitFor();
  await dialog.getByRole('combobox', { name: '搜索标题或项目' }).fill('普通');
  await dialog.locator('[data-dsc-search-session="ordinary"]').click();
  await dialog.waitFor({ state: 'detached' });
  assert.equal(await page.evaluate(() => window.notificationNavigation.at(-1)), 'ordinary');
  assert.deepEqual(errors, []);
});

test('search window categories filter only supported groups', { skip: modelPickerBrowserSkip }, async t => {
  const { page, errors } = await archiveSettingsBrowser(t);
  await page.evaluate(() => window.addSearchProjects(2));
  const trigger = page.getByRole('button', { name: '搜索对话与项目', exact: true });
  await trigger.click();
  const dialog = page.getByRole('dialog', { name: '搜索对话与项目', exact: true });
  await dialog.waitFor();
  const input = dialog.getByRole('combobox', { name: '搜索标题或项目' });
  const categories = dialog.getByRole('group', { name: '搜索分类' });
  await categories.getByRole('button', { name: '聊天', exact: true }).click();
  assert.equal(await dialog.locator('[data-dsc-search-action]').count(), 0);
  assert.equal(await dialog.locator('[data-dsc-search-session="ordinary"]').count(), 1);
  assert.equal(await input.evaluate(node => node === document.activeElement), true);
  await categories.getByRole('button', { name: '项目', exact: true }).click();
  assert.equal(await dialog.locator('[data-dsc-search-session]').count(), 0);
  assert.equal(await dialog.locator('[data-dsc-search-project]').count(), 2);
  await categories.getByRole('button', { name: '操作', exact: true }).click();
  assert.equal(await dialog.locator('[data-dsc-search-project]').count(), 0);
  assert.deepEqual(
    await dialog.locator('[data-dsc-search-action]').evaluateAll(nodes =>
      nodes.map(node => node.getAttribute('data-dsc-search-action'))),
    ['new-chat', 'open-folder']
  );
  assert.deepEqual(errors, []);
});

test('search window protects IME Enter and keeps input focus during keyboard navigation', { skip: modelPickerBrowserSkip }, async t => {
  const { page, errors } = await archiveSettingsBrowser(t);
  const trigger = page.getByRole('button', { name: '搜索对话与项目', exact: true });
  await trigger.click();
  const dialog = page.getByRole('dialog', { name: '搜索对话与项目', exact: true });
  await dialog.waitFor();
  const input = dialog.getByRole('combobox', { name: '搜索标题或项目' });
  const newChat = dialog.locator('[data-dsc-search-action="new-chat"]');
  const openFolder = dialog.locator('[data-dsc-search-action="open-folder"]');
  await input.evaluate(node => node.dispatchEvent(new KeyboardEvent('keydown', {
    key: 'Enter', code: 'Enter', bubbles: true, repeat: true
  })));
  assert.equal(await page.evaluate(() => window.searchNewChatCalls), 0, 'key repeat must not activate');
  await input.evaluate(node => node.dispatchEvent(new CompositionEvent('compositionstart', { bubbles: true })));
  await page.keyboard.press('Enter');
  assert.equal(await dialog.isVisible(), true, 'IME Enter must not run the selected action');
  assert.equal(await page.evaluate(() => window.searchNewChatCalls), 0);
  await input.evaluate(node => node.dispatchEvent(new CompositionEvent('compositionend', { bubbles: true })));
  await page.keyboard.press('ArrowDown');
  assert.equal(await openFolder.getAttribute('aria-selected'), 'true');
  assert.equal(await input.evaluate(node => node === document.activeElement), true);
  assert.equal(await input.getAttribute('aria-activedescendant'), await openFolder.getAttribute('id'));
  await page.keyboard.press('ArrowUp');
  assert.equal(await newChat.getAttribute('aria-selected'), 'true');
  assert.equal(await input.evaluate(node => node === document.activeElement), true);
  await page.keyboard.press('Enter');
  await dialog.waitFor({ state: 'detached' });
  assert.equal(await page.evaluate(() => window.searchNewChatCalls), 1);
  assert.deepEqual(errors, []);
});

test('search window survives window blur and mask dismissal in the persistent sidebar', { skip: modelPickerBrowserSkip }, async t => {
  const { page, errors } = await archiveSettingsBrowser(t);
  const shell = page.locator('#dsc-sidebar-card');
  await shell.waitFor();
  assert.equal(await shell.getAttribute('data-mode'), 'docked');
  assert.equal(await shell.getAttribute('data-open'), 'true');
  const trigger = page.getByRole('button', { name: '搜索对话与项目', exact: true });
  await trigger.click();
  const dialog = page.getByRole('dialog', { name: '搜索对话与项目', exact: true });
  await dialog.waitFor();
  await page.evaluate(() => window.dispatchEvent(new Event('blur')));
  assert.equal(await dialog.isVisible(), true, 'window blur must not close search or the persistent sidebar');
  assert.equal(await shell.getAttribute('data-open'), 'true');
  await page.locator('.dsc-modal__mask').click({ position: { x: 2, y: 2 } });
  await dialog.waitFor({ state: 'detached' });
  assert.equal(await shell.getAttribute('data-open'), 'true');
  assert.equal(await trigger.evaluate(node => node === document.activeElement), true);
  assert.deepEqual(errors, []);
});

test('search window restores an archived chat without opening it', { skip: modelPickerBrowserSkip }, async t => {
  const { page, errors } = await archiveSettingsBrowser(t);
  await page.evaluate(() => mountArchiveView('next'));
  const trigger = page.getByRole('button', { name: '搜索对话与项目', exact: true });
  await trigger.click();
  const dialog = page.getByRole('dialog', { name: '搜索对话与项目', exact: true });
  await dialog.waitFor();
  await dialog.getByRole('combobox', { name: '搜索标题或项目' }).fill('已归档样本');
  await dialog.locator('[data-dsc-search-session="archived"]').click();
  await dialog.waitFor({ state: 'detached' });
  assert.deepEqual(await page.evaluate(() => window.archiveMutations.at(-1)), ['unarchive', 'archived']);
  assert.deepEqual(await page.evaluate(() => window.notificationNavigation), []);
  assert.deepEqual(errors, []);
});

test('search window ignores a late navigation from a replaced window', { skip: modelPickerBrowserSkip }, async t => {
  const { page, errors } = await archiveSettingsBrowser(t);
  await page.evaluate(() => { mountArchiveView('next'); window.holdSearchUnarchive = true; });
  const trigger = page.getByRole('button', { name: '搜索对话与项目', exact: true });
  await trigger.click();
  const dialog = page.getByRole('dialog', { name: '搜索对话与项目', exact: true });
  await dialog.waitFor();
  const input = dialog.getByRole('combobox', { name: '搜索标题或项目' });
  await input.fill('已归档样本');
  await dialog.locator('[data-dsc-search-session="archived"]').click();
  await page.keyboard.press('Escape');
  await dialog.waitFor({ state: 'detached' });
  await trigger.click();
  await dialog.waitFor();
  await page.evaluate(() => window.finishSearchUnarchive());
  await page.waitForTimeout(50);
  assert.equal(await dialog.isVisible(), true, 'a stale restore must not close the replacement search window');
  await page.keyboard.press('Escape');
  await dialog.waitFor({ state: 'detached' });
  assert.deepEqual(errors, []);
});

test('search window fits narrow short surfaces in both themes', { skip: modelPickerBrowserSkip }, async t => {
  const { page, errors } = await archiveSettingsBrowser(t);
  await page.evaluate(() => window.addSearchSessions(30));
  await page.setViewportSize({ width: 390, height: 360 });
  const trigger = page.getByRole('button', { name: '搜索对话与项目', exact: true });
  await trigger.click();
  const dialog = page.getByRole('dialog', { name: '搜索对话与项目', exact: true });
  await dialog.waitFor();
  const metrics = await dialog.evaluate(node => {
    const panel = node.getBoundingClientRect();
    const categories = node.querySelector('.dsc-search-categories').getBoundingClientRect();
    const list = node.querySelector('.dsc-search-list');
    return {
      left: panel.left,
      right: panel.right,
      top: panel.top,
      bottom: panel.bottom,
      width: panel.width,
      height: panel.height,
      viewport: [innerWidth, innerHeight],
      categoryBottom: categories.bottom,
      categoryHeight: categories.height,
      scrollable: list.scrollHeight > list.clientHeight,
      panelOverflow: node.scrollHeight > node.clientHeight + 1,
      scrollbarWidth: getComputedStyle(list).scrollbarWidth,
      backdropFilter: getComputedStyle(node).backdropFilter
    };
  });
  assert.ok(metrics.left >= 0 && metrics.right <= metrics.viewport[0]);
  assert.ok(metrics.top >= 0 && metrics.bottom <= metrics.viewport[1]);
  assert.ok(metrics.width > 0 && metrics.width <= metrics.viewport[0]);
  assert.ok(metrics.categoryHeight > 0 && metrics.categoryBottom <= metrics.viewport[1]);
  assert.equal(metrics.scrollable, true, 'long results scroll inside the fixed panel');
  assert.equal(metrics.panelOverflow, false, 'the window owns no outer scrolling');
  assert.equal(metrics.scrollbarWidth, 'none');
  assert.equal(metrics.backdropFilter, 'none');
  const light = await dialog.evaluate(node => getComputedStyle(node).backgroundColor);
  await page.evaluate(() => { document.body.dataset.dscColorScheme = 'dark'; });
  await page.waitForFunction(() => getComputedStyle(document.querySelector('.dsc-search-dialog')).backgroundColor !== 'rgb(243, 243, 243)');
  const dark = await dialog.evaluate(node => getComputedStyle(node).backgroundColor);
  assert.notEqual(dark, light);
  assert.deepEqual(errors, []);
});

test('search window isolates the sidebar tree and stays responsive with a large catalog', { skip: modelPickerBrowserSkip }, async t => {
  const { page, errors } = await archiveSettingsBrowser(t);
  await page.evaluate(() => window.addSearchSessions(6000));
  const beforeTooltips = await page.locator('body > .dsc-row-tooltip').count();
  await page.evaluate(() => {
    window.__searchHeartbeat = 0;
    window.__searchHeartbeatTimer = setInterval(() => { window.__searchHeartbeat += 1; }, 16);
  });
  const trigger = page.getByRole('button', { name: '搜索对话与项目', exact: true });
  const started = Date.now();
  await trigger.click();
  const dialog = page.getByRole('dialog', { name: '搜索对话与项目', exact: true });
  await dialog.waitFor({ timeout: 5000 });
  const openMs = Date.now() - started;
  await page.waitForTimeout(350);
  const metrics = await dialog.evaluate(node => {
    const panel = node.getBoundingClientRect();
    const input = node.querySelector('[data-dsc-search-input]');
    return {
      width: panel.width,
      trees: node.querySelectorAll('.dsc-workspaces').length,
      threads: node.querySelectorAll('.dsc-thread').length,
      searchTooltips: node.querySelectorAll('.dsc-row-tooltip').length,
      activeDescendant: input.getAttribute('aria-activedescendant'),
      inputFocused: input === document.activeElement,
      role: input.getAttribute('role')
    };
  });
  const afterTooltips = await page.locator('body > .dsc-row-tooltip').count();
  const heartbeat = await page.evaluate(() => {
    clearInterval(window.__searchHeartbeatTimer);
    return window.__searchHeartbeat;
  });
  assert.ok(openMs < 2000, 'opening must not block the renderer for seconds');
  assert.ok(heartbeat >= 5, 'the renderer event loop must keep advancing');
  assert.equal(metrics.width, 768);
  assert.equal(metrics.trees, 0);
  assert.equal(metrics.threads, 0);
  assert.equal(metrics.searchTooltips, 0);
  assert.ok(afterTooltips - beforeTooltips <= 2, 'search must not mount hidden row tooltips');
  assert.equal(metrics.inputFocused, true);
  assert.equal(metrics.role, 'combobox');
  assert.ok(metrics.activeDescendant);
  assert.deepEqual(errors, []);
});

test('search window entry matches the adjacent bell without resizing other icons', { skip: modelPickerBrowserSkip }, async t => {
  const { page, errors } = await archiveSettingsBrowser(t);
  const search = page.getByRole('button', { name: '搜索对话与项目', exact: true });
  const bell = page.getByRole('button', { name: /^通知(?:，|$)/ });
  await bell.waitFor();
  const [s, b, si, bi] = await Promise.all([
    search.boundingBox(), bell.boundingBox(), search.locator('svg').boundingBox(), bell.locator('svg').boundingBox()
  ]);
  assert.deepEqual([s.width, s.height, b.width, b.height], [24, 24, 24, 24]);
  assert.deepEqual([si.width, si.height, bi.width, bi.height], [20, 20, 20, 20]);
  assert.ok(Math.abs(si.y + si.height / 2 - bi.y - bi.height / 2) <= 1);
  assert.ok(Math.abs(si.x + si.width / 2 - s.x - s.width / 2) <= 1);
  assert.ok(Math.abs(bi.x + bi.width / 2 - b.x - b.width / 2) <= 1);
  assert.deepEqual(errors, []);
});

function notificationCompletionPage(seq, turn, text) {
  return { ok: true, value: { cursor: seq, hasMore: true, records: [
    { type: 'event', event: { seq: seq - 2, time: seq - 2, type: 'turn/start', data: { turn } } },
    { type: 'event', event: { seq: seq - 1, time: seq - 1, type: 'assistant/message', surfaceOp: 'append',
      data: { turn, step: 1, message: { role: 'assistant', content: [{ type: 'text', text }] }, stream: [] } } },
    { type: 'event', event: { seq, time: seq, type: 'turn/end', data: { turn, reason: { kind: 'completed' } } } }
  ] } };
}

test('sidebar notifications stays usable when the sidebar scope cannot access remote.session', { skip: modelPickerBrowserSkip }, async t => {
  const { page, errors } = await archiveSettingsBrowser(t);
  const bell = page.getByRole('button', { name: '通知，1 条未读' });
  const panel = page.getByRole('dialog', { name: '通知', exact: true });
  await page.evaluate(() => {
    pushNotifications([{ sessionId: 'ordinary', seq: 20, time: 20, read: false }]);
  });
  await bell.click();
  await panel.getByRole('button', { name: '打开会话：普通对话' }).waitFor({ timeout: 2500 }).catch(() => {
    assert.fail('a missing history scope must not crash the sidebar; errors: ' + errors.join(' | '));
  });
  await panel.getByText('暂无消息预览').waitFor();
  await page.keyboard.press('Escape');
  await panel.waitFor({ state: 'hidden' });
  assert.equal(await bell.evaluate(node => node === document.activeElement), true);
  assert.deepEqual(await page.evaluate(() => notificationReadCalls), []);
  assert.deepEqual(errors, []);
});

test('sidebar notifications cancels preview work when the injected history service is replaced', { skip: modelPickerBrowserSkip }, async t => {
  const { page, errors } = await archiveSettingsBrowser(t);
  const bell = page.getByRole('button', { name: '通知，1 条未读' });
  const panel = page.getByRole('dialog', { name: '通知', exact: true });
  await page.evaluate(() => pushNotifications([{ sessionId: 'ordinary', seq: 20, time: 20, read: false }]));
  await bell.click();
  await panel.getByText('暂无消息预览').waitFor();
  assert.deepEqual(await page.evaluate(() => notificationHistoryCalls), []);
  await page.evaluate(() => configureNotificationHistory([], true));
  await page.waitForFunction(() => notificationHistoryCalls.length === 1);
  await page.evaluate(() => dropNotificationHistory());
  await page.waitForFunction(() => notificationHistoryCalls[0].aborted);
  await page.evaluate(({ stale, fresh }) => {
    configureNotificationHistory([[20, fresh]]);
    settleNotificationHistory(0, stale);
  }, { stale: notificationCompletionPage(20, 1, '旧服务的回复'), fresh: notificationCompletionPage(20, 1, '新服务的回复') });
  await panel.getByText('新服务的回复').waitFor();
  assert.equal(await panel.getByText('旧服务的回复').count(), 0);
  assert.equal(await page.evaluate(() => notificationHistoryCalls.length), 2);
  await page.keyboard.press('Escape');
  await panel.waitFor({ state: 'hidden' });
  assert.deepEqual(errors, []);
});

test('sidebar notifications requests history at each visible completion cut', { skip: modelPickerBrowserSkip }, async t => {
  const { page, errors } = await archiveSettingsBrowser(t);
  const panel = page.getByRole('dialog', { name: '通知', exact: true });
  const frame = [40, 20].map(seq => ({ sessionId: 'ordinary', seq, time: seq, read: false }));
  await page.evaluate(({ frame, pages }) => {
    configureNotificationHistory(pages);
    pushNotifications(frame);
  }, { frame, pages: [[20, notificationCompletionPage(20, 1, '第一轮正文')], [40, notificationCompletionPage(40, 2, '第二轮正文')]] });
  const bell = page.getByRole('button', { name: '通知，2 条未读' });
  await bell.waitFor();
  assert.deepEqual(await page.evaluate(() => notificationHistoryCalls), [], 'history stays passive while the panel is closed');
  await bell.click();
  await panel.getByRole('button', { name: '打开会话：普通对话' }).last().waitFor();
  const requests = () => page.evaluate(() => notificationHistoryCalls.map(call => call.request).sort((a, b) => a.throughSeq - b.throughSeq));
  await page.waitForFunction(() => notificationHistoryCalls.length >= 2, undefined, { timeout: 2500 }).catch(async () => {
    assert.equal((await requests()).length, 2, 'both visible completion rows must request history');
  });
  assert.deepEqual(await requests(), [20, 40].map(throughSeq => ({
    address: { kind: 'session', sessionId: 'ordinary' },
    throughSeq, maxMessages: 12, turnWindow: { minMessages: 1, minTurns: 1 }
  })));
  assert.deepEqual(await page.evaluate(() => [notificationNavigation, notificationReadCalls]), [[], []]);
  assert.deepEqual(errors, []);
});

test('sidebar notifications loads only viewport rows and waits for the in-flight preview', { skip: modelPickerBrowserSkip }, async t => {
  const { page, errors } = await archiveSettingsBrowser(t);
  const bell = page.getByRole('button', { name: /^通知(?:，|$)/ });
  const list = page.getByRole('dialog', { name: '通知', exact: true }).getByRole('list');
  const frame = Array.from({ length: 100 }, (_, i) => ({
    sessionId: 'ordinary', seq: 100 - i, time: 100 - i, read: false
  }));
  await page.evaluate(frame => {
    configureNotificationHistory([], true);
    setNotificationHistoryPermission(false);
    pushNotifications(frame);
  }, frame);
  await bell.click();
  await list.getByRole('listitem').first().waitFor();
  const viewportSeqs = () => list.evaluate((list, frame) => {
    const viewport = list.getBoundingClientRect();
    return Array.from(list.children).flatMap((row, i) => {
      const box = row.getBoundingClientRect();
      return box.bottom > viewport.top && box.top < viewport.bottom ? [frame[i].seq] : [];
    });
  }, frame);
  const firstViewport = await viewportSeqs();
  assert.ok(firstViewport.length > 1 && firstViewport.length < frame.length);
  assert.deepEqual(await page.evaluate(() => notificationHistoryCalls), [], 'explicit permission denial disallows reads');
  await page.evaluate(() => setNotificationHistoryPermission(true));
  await page.waitForFunction(() => notificationHistoryCalls.length > 0);
  const first = await page.evaluate(() => notificationHistoryCalls[0].request.throughSeq);
  assert.ok(firstViewport.includes(first));
  await list.evaluate(node => { node.scrollTop = node.scrollHeight; });
  const lastViewport = await viewportSeqs();
  assert.ok(lastViewport.includes(1) && !lastViewport.includes(first));
  assert.equal(await page.evaluate(() => notificationHistoryCalls.length), 1, 'a pending read holds the next request');
  await page.evaluate(() => settleNotificationHistory(0));
  await page.waitForFunction(() => notificationHistoryCalls.length > 1);
  const calls = await page.evaluate(() => notificationHistoryCalls);
  assert.equal(calls.length, 2);
  assert.equal(calls[0].settled, true);
  assert.ok(lastViewport.includes(calls[1].request.throughSeq), 'skips rows that left the viewport while waiting');
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => notificationHistoryCalls[1].aborted);
  assert.deepEqual(errors, []);
});

test('sidebar notifications cancels old preview reads on reset and reuses previews on read snapshots', { skip: modelPickerBrowserSkip }, async t => {
  const { page, errors } = await archiveSettingsBrowser(t);
  const bell = page.getByRole('button', { name: /^通知(?:，|$)/ });
  const panel = page.getByRole('dialog', { name: '通知', exact: true });
  const row = { sessionId: 'ordinary', seq: 20, time: 20, read: false };
  await page.evaluate(row => {
    configureNotificationHistory([], true);
    pushNotifications([row]);
  }, row);
  await bell.click();
  await page.waitForFunction(() => notificationHistoryCalls.length > 0);
  await page.evaluate(() => resetNotificationFeed());
  await panel.getByText('正在加载通知…').waitFor();
  await page.waitForFunction(() => notificationHistoryCalls[0].aborted);
  await page.evaluate(row => pushNotifications([row]), row);
  const open = panel.getByRole('button', { name: '打开会话：普通对话' });
  await open.waitFor();
  assert.equal(await page.evaluate(() => notificationHistoryCalls.length), 1, 'reset cannot overlap the old read in the same panel');
  await page.evaluate(page => settleNotificationHistory(0, page), notificationCompletionPage(20, 1, '旧连接的正文'));
  await page.waitForFunction(() => notificationHistoryCalls.length === 2);
  await page.evaluate(({ row, page }) => {
    settleNotificationHistory(1, page);
    pushNotifications([{ ...row, read: true }]);
  }, { row, page: notificationCompletionPage(20, 1, '当前连接的正文') });
  await panel.getByRole('button', { name: '打开会话：普通对话（已读）' }).waitFor();
  await panel.getByText('当前连接的正文', { exact: true }).waitFor();
  assert.equal(await panel.getByText('旧连接的正文', { exact: true }).count(), 0);
  assert.equal(await page.evaluate(() => notificationHistoryCalls.length), 2, 'same-generation read updates do not invalidate the result');
  assert.deepEqual(errors, []);
});

test('sidebar notifications displays only the same completed turn under the session title', { skip: modelPickerBrowserSkip }, async t => {
  const { page, errors } = await archiveSettingsBrowser(t);
  const panel = page.getByRole('dialog', { name: '通知', exact: true });
  const frame = [40, 20].map(seq => ({ sessionId: 'ordinary', seq, time: seq, read: false }));
  const second = notificationCompletionPage(40, 2, '');
  const records = second.value.records;
  const earlier = notificationCompletionPage(37, 1, '上一轮不应出现').value.records[1];
  const assistant = notificationCompletionPage(39, 2, '').value.records[1];
  assistant.event.data.message.content = [
    { type: 'thinking', thinking: '隐藏思考' },
    { type: 'text', text: '第二轮正文\n\t' },
    { type: 'toolCall', name: 'fixture', arguments: { secret: '工具参数' } },
    { type: 'text', text: '<em>仅作文本</em>' }
  ];
  records.splice(0, 2, earlier,
    { type: 'event', event: { seq: 37, time: 37, type: 'turn/start', data: { turn: 2 } } },
    assistant, records[1]);
  records[3].event.data.interrupted = true;
  records[3].event.data.message.content[0].text = '中断的文本';

  await page.evaluate(({ frame, pages }) => {
    configureNotificationHistory(pages, true);
    pushNotifications(frame);
  }, { frame, pages: [[20, notificationCompletionPage(20, 1, '第一轮正文 ' + '长🧪'.repeat(700))], [40, second]] });
  await page.getByRole('button', { name: /^通知(?:，|$)/ }).click();
  const rows = panel.getByRole('listitem');
  const firstOpen = rows.first().getByRole('button', { name: '打开会话：普通对话' });
  await firstOpen.focus();
  await page.waitForFunction(() => notificationHistoryCalls.length === 1);
  await page.evaluate(() => settleNotificationHistory(0));
  await page.waitForFunction(() => notificationHistoryCalls.length === 2);
  await page.evaluate(() => settleNotificationHistory(1));

  const preview = rows.first().locator('.dsc-notification-preview');
  await preview.getByText('第二轮正文 <em>仅作文本</em>', { exact: true }).waitFor();
  assert.equal(await preview.locator('em').count(), 0);
  assert.doesNotMatch(await panel.innerText(), /上一轮不应出现|隐藏思考|工具参数|中断的文本|会话已完成/);
  const firstTurn = rows.last().locator('.dsc-notification-preview');
  const expected = Array.from('第一轮正文 ' + '长🧪'.repeat(700)).slice(0, 600).join('');
  await firstTurn.getByText(expected, { exact: true }).waitFor();
  assert.equal(await firstTurn.textContent(), expected, 'the cutoff preserves code points');
  const bounds = await rows.last().evaluate(row => {
    const title = row.querySelector('.dsc-notification-title'), preview = row.querySelector('.dsc-notification-preview');
    const titleBox = title.getBoundingClientRect(), previewBox = preview.getBoundingClientRect();
    const style = getComputedStyle(preview);
    return { below: previewBox.top >= titleBox.bottom, height: previewBox.height,
      font: style.fontSize, lineHeight: style.lineHeight, clamp: style.webkitLineClamp };
  });
  assert.deepEqual(bounds, { below: true, height: 32, font: '12px', lineHeight: '16px', clamp: '2' });
  assert.equal(await firstOpen.evaluate(node => node === document.activeElement), true);
  await page.evaluate(() => setNotificationDirectory('ready', '重命名后'));
  await rows.first().getByRole('button', { name: '打开会话：重命名后' }).waitFor();
  assert.equal(await preview.textContent(), '第二轮正文 <em>仅作文本</em>');
  assert.equal(await page.evaluate(() => notificationHistoryCalls.length), 2);
  assert.deepEqual(await page.evaluate(() => [notificationNavigation, notificationReadCalls]), [[], []]);
  assert.deepEqual(errors, []);
});

test('sidebar notifications keeps targets navigable when the completion preview is unavailable', { skip: modelPickerBrowserSkip }, async t => {
  const { page, errors } = await archiveSettingsBrowser(t);
  const panel = page.getByRole('dialog', { name: '通知', exact: true });
  const wrongCursor = notificationCompletionPage(40, 2, '游标不匹配');
  wrongCursor.value.cursor = 39;
  const wrongEnd = notificationCompletionPage(60, 3, '结尾不匹配');
  wrongEnd.value.records.at(-1).event.data.reason.kind = 'cancelled';
  const malformed = notificationCompletionPage(80, 4, '异常响应');
  malformed.value.records = null;
  const pages = [
    [20, notificationCompletionPage(20, 1, ' \n\t ')],
    [40, wrongCursor], [60, wrongEnd], [80, malformed],
    [100, { ok: false, error: { code: 'gateway/forbidden', message: '历史读取被拒绝' } }]
  ];
  const frame = pages.map(([seq]) => ({ sessionId: 'ordinary', seq, time: seq, read: false }));
  await page.evaluate(({ frame, pages }) => {
    configureNotificationHistory(pages);
    pushNotifications(frame);
  }, { frame, pages });
  await page.getByRole('button', { name: /^通知(?:，|$)/ }).click();
  const opens = panel.getByRole('button', { name: '打开会话：普通对话' });
  await opens.last().waitFor();
  await page.waitForFunction(() => notificationHistoryCalls.filter(call => call.settled).length === 5);
  assert.equal(await panel.getByText('暂无消息预览', { exact: true }).count(), 5);
  assert.equal(await panel.getByRole('alert').count(), 0);
  assert.doesNotMatch(await panel.innerText(), /游标不匹配|结尾不匹配|异常响应|历史读取被拒绝/);
  await opens.last().click();
  await page.waitForFunction(() => notificationReadCalls.length === 1);
  assert.deepEqual(await page.evaluate(() => [notificationNavigation, notificationReadCalls]),
    [['ordinary'], [{ id: fixtureCompletionId('ordinary', 100) }]]);
  assert.deepEqual(errors, []);
});

test('sidebar notifications pins from the action rail without changing inbox order or unread state', { skip: modelPickerBrowserSkip }, async t => {
  const { page, errors } = await archiveSettingsBrowser(t);
  const bell = page.getByRole('button', { name: /^通知(?:，|$)/ });
  const panel = page.getByRole('dialog', { name: '通知', exact: true });
  const frame = [40, 20].map(seq => ({ sessionId: 'ordinary', seq, time: seq, read: false }));
  await page.evaluate(({ frame, pages }) => {
    configureNotificationWorkspaceActions();
    configureNotificationHistory(pages);
    window.holdNotificationPin=true;
    pushNotifications(frame);
  }, { frame, pages: [[40, notificationCompletionPage(40, 2, '后一个完成')], [20, notificationCompletionPage(20, 1, '先一个完成')]] });
  await bell.focus();
  await page.keyboard.press('Enter');
  const rows = panel.getByRole('listitem');
  const first = rows.first();
  const pin = first.getByRole('button', { name: '置顶聊天', exact: true });
  await pin.waitFor();
  const title = first.locator('.dsc-notification-title');
  const before = await title.boundingBox();
  const opacity = () => pin.evaluate(node => getComputedStyle(node.parentElement).opacity);
  assert.equal(await opacity(), '0');
  await first.hover();
  assert.equal(await opacity(), '1');
  assert.deepEqual(await title.boundingBox(), before, 'the rail does not shift the title when revealed');
  await page.mouse.move(830, 20);
  await page.keyboard.press('Tab');
  assert.equal(await panel.getByRole('button', { name: '全部标为已读' }).evaluate(node => node === document.activeElement), true);
  await page.keyboard.press('Tab');
  assert.equal(await first.getByRole('button', { name: /^打开会话/ }).evaluate(node => node === document.activeElement), true);
  assert.equal(await opacity(), '1');
  await page.keyboard.press('Tab');
  assert.equal(await pin.evaluate(node => node === document.activeElement), true);
  await page.keyboard.press('Enter');
  await rows.last().getByRole('button', { name: '置顶聊天', exact: true }).press('Enter');
  assert.deepEqual(await page.evaluate(() => notificationPinCalls), [['ordinary', true]]);
  assert.equal(await pin.getAttribute('aria-pressed'), 'false', 'a pending write does not optimistically change the pin state');
  await page.evaluate(() => finishNotificationPin(false));
  await panel.getByRole('alert').filter({ hasText: '宿主拒绝置顶' }).waitFor();
  await pin.press('Enter');
  await page.keyboard.press('Escape');
  await panel.waitFor({ state: 'hidden' });
  await bell.click();
  await pin.press('Enter');
  assert.deepEqual(await page.evaluate(() => notificationPinCalls), [['ordinary', true], ['ordinary', true]],
    'reopening the inbox cannot duplicate the held retry');
  await page.evaluate(() => { window.holdNotificationPin=false; finishNotificationPin(true); });
  const unpin = first.getByRole('button', { name: '取消置顶聊天', exact: true });
  await unpin.waitFor();
  assert.equal(await unpin.getAttribute('aria-pressed'), 'true');
  assert.equal(await panel.getByRole('alert').count(), 0);
  await rows.last().getByText('先一个完成', { exact: true }).waitFor();
  assert.deepEqual(await rows.locator('.dsc-notification-preview').allTextContents(), ['后一个完成', '先一个完成']);
  await unpin.press('Enter');
  await pin.waitFor();
  assert.deepEqual(await page.evaluate(() => notificationPinCalls), [['ordinary', true], ['ordinary', true], ['ordinary', false]]);
  assert.deepEqual(await page.evaluate(() => [notificationNavigation, notificationReadCalls, archiveMutations]), [[], [], []]);
  assert.equal(await bell.getAttribute('aria-label'), '通知，2 条未读');
  assert.deepEqual(errors, []);
});

test('sidebar notifications preserves an idle archive and Undo without marking read', { skip: modelPickerBrowserSkip }, async t => {
  const { page, errors } = await archiveSettingsBrowser(t);
  const bell = page.getByRole('button', { name: /^通知(?:，|$)/ });
  const panel = page.getByRole('dialog', { name: '通知', exact: true });
  await page.evaluate(() => {
    configureNotificationWorkspaceActions();
    window.rejectNotificationArchive=true;
    pushNotifications([{ sessionId: 'ordinary', seq: 20, time: 20, read: false }]);
  });
  await bell.click();
  const archive = panel.getByRole('button', { name: '归档聊天', exact: true });
  await archive.press('Enter');
  await panel.getByRole('alert').filter({ hasText: '宿主拒绝归档' }).waitFor();
  assert.equal(await bell.getAttribute('aria-label'), '通知，1 条未读');
  await page.evaluate(() => { window.rejectNotificationArchive=false; });
  await archive.press('Enter');
  const mark = panel.getByRole('button', { name: '标为已读', exact: true });
  await mark.waitFor();
  assert.equal(await mark.evaluate(node => node === document.activeElement), true);
  assert.equal(await panel.getByRole('button', { name: /^打开会话/ }).count(), 0);
  const undo = page.getByRole('button', { name: '撤销', exact: true });
  await undo.click();
  if (!await panel.isVisible()) await bell.click();
  await panel.getByRole('button', { name: /^打开会话/ }).waitFor();
  assert.deepEqual(await page.evaluate(() => [archiveMutations, notificationReadCalls, notificationNavigation]),
    [[['archive', 'ordinary', false], ['archive', 'ordinary', false], ['unarchive', 'ordinary']], [], []]);
  assert.deepEqual(errors, []);
});

test('sidebar notifications discards a late active archive confirmation for an evicted row', { skip: modelPickerBrowserSkip }, async t => {
  const { page, errors } = await archiveSettingsBrowser(t);
  const bell = page.getByRole('button', { name: /^通知(?:，|$)/ });
  const panel = page.getByRole('dialog', { name: '通知', exact: true });
  const confirmation = page.locator('.dsc-archive-confirm__panel');
  const row = { sessionId: 'ordinary', seq: 20, time: 20, read: false };
  await page.evaluate(row => {
    configureNotificationWorkspaceActions();
    window.holdNotificationArchive = true;
    window.notificationArchiveActivity = [{ kind: 'subagent', items: [{ id: 'child' }] }];
    pushNotifications([row]);
  }, row);
  await bell.click();
  const archiveAction = panel.getByRole('button', { name: '归档聊天', exact: true });
  await archiveAction.press('Enter');
  await page.waitForFunction(() => typeof finishNotificationArchive === 'function');
  await page.evaluate(() => pushNotifications([]));
  await panel.getByText('暂无通知').waitFor();
  await page.evaluate(async () => {
    window.holdNotificationArchive = false;
    finishNotificationArchive();
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  });
  assert.equal(await confirmation.count(), 0, 'a removed origin cannot publish an interactive modal');
  await panel.getByText('暂无通知').waitFor();
  await page.evaluate(row => pushNotifications([row]), row);
  await archiveAction.press('Enter');
  await confirmation.waitFor();
  await page.keyboard.press('Escape');
  await confirmation.waitFor({ state: 'hidden' });
  assert.deepEqual(await page.evaluate(() => [archiveMutations, notificationReadCalls, notificationNavigation]),
    [[['archive', 'ordinary', false], ['archive', 'ordinary', false]], [], []]);
  assert.deepEqual(errors, []);
});

test('sidebar notifications hands active archive to the existing confirmation', { skip: modelPickerBrowserSkip }, async t => {
    const { page, errors } = await archiveSettingsBrowser(t);
    const bell = page.getByRole('button', { name: /^通知(?:，|$)/ });
    const shell = page.locator('#dsc-sidebar-card');
    const panel = page.getByRole('dialog', { name: '通知', exact: true });
    const confirmation = page.getByRole('dialog', { name: '停止并归档此聊天？', exact: true });
    await page.evaluate(() => {
      configureNotificationWorkspaceActions();
      window.notificationArchiveActivity=[{kind:'subagent',items:[{id:'child'}]}];
      pushNotifications([{ sessionId: 'ordinary', seq: 20, time: 20, read: false }]);
    });
    const archive = panel.getByRole('button', { name: '归档聊天', exact: true });
    const launch = async () => {
      await bell.click();
      await archive.press('Enter');
      await confirmation.waitFor();
      await panel.waitFor({ state: 'hidden' });
    };
    await launch();
    await page.keyboard.press('Escape');
    await confirmation.waitFor({ state: 'hidden' });
    assert.equal(await shell.getAttribute('data-open'), 'true', 'Escape cancels the confirmation, not the sidebar');
    assert.equal(await bell.evaluate(node => node === document.activeElement), true);
    assert.deepEqual(await page.evaluate(() => archiveMutations), [['archive', 'ordinary', false]]);

    await launch();
    await confirmation.getByRole('button', { name: '停止并归档', exact: true }).click();
    await confirmation.waitFor({ state: 'hidden' });
    assert.equal(await shell.getAttribute('data-open'), 'true', 'mouse confirmation also preserves the sidebar for focus return');
    assert.equal(await bell.evaluate(node => node === document.activeElement), true);
    await bell.click();
    const mark = panel.getByRole('button', { name: '标为已读', exact: true });
    await mark.waitFor();
    assert.deepEqual(await page.evaluate(() => [archiveMutations, notificationNavigation, notificationReadCalls]),
      [[['archive', 'ordinary', false], ['archive', 'ordinary', false], ['archive', 'ordinary', true]], [], []]);
    await mark.click();
    await page.waitForFunction(() => notificationReadCalls.length === 1);
    assert.deepEqual(await page.evaluate(() => notificationReadCalls), [{ id: fixtureCompletionId('ordinary', 20) }]);
    assert.deepEqual(errors, []);
});

test('sidebar notifications waits for the archive baseline before offering navigation', { skip: modelPickerBrowserSkip }, async t => {
  const { page } = await archiveSettingsBrowser(t);
  const panel = page.getByRole('dialog', { name: '通知', exact: true });
  await page.getByRole('button', { name: /^通知(?:，|$)/ }).click();
  await page.evaluate(() => {
    setNotificationArchives('pending', []);
    pushNotifications([{ sessionId: 'archived', seq: 5, time: 200, read: false }]);
  });
  const row = panel.getByRole('listitem');
  await row.waitFor();
  assert.equal(await row.getByRole('button').count(), 0, 'an empty non-authoritative archive set does not make the session navigable');
  assert.match(await row.innerText(), /正在加载会话/);
  await page.evaluate(() => setNotificationArchives('ready', ['archived']));
  await row.getByRole('button', { name: '标为已读' }).waitFor();
  assert.equal(await row.getByRole('button', { name: /^打开会话/ }).count(), 0);
});

test('sidebar notifications marks only successful navigation or a stale target and resets its stream', { skip: modelPickerBrowserSkip }, async t => {
  const { page, errors } = await archiveSettingsBrowser(t);
  const bell = page.getByRole('button', { name: /^通知(?:，|$)/ });
  const panel = page.getByRole('dialog', { name: '通知', exact: true });
  const ordinary = panel.getByRole('button', { name: '打开会话：普通对话' });
  const counts = () => page.evaluate(() => ({
    reads: notificationReadCalls, opened: notificationNavigation, archive: archiveMutations
  }));
  const frame = [
    { sessionId: 'ordinary', seq: 4, time: 300, read: false },
    { sessionId: 'archived', seq: 5, time: 200, read: false },
    { sessionId: 'missing', seq: 1, time: 100, read: false }
  ];
  await bell.click();
  await page.evaluate(rows => { setNotificationDirectory('loading'); pushNotifications(rows); }, frame);
  await panel.getByText('正在加载会话…').first().waitFor();
  assert.equal(await panel.getByText('会话不可用').count(), 0);
  assert.equal(await panel.getByRole('button', { name: '全部标为已读' }).isEnabled(), true);
  assert.equal(await panel.locator('.dsc-notification-open').count(), 0);
  await page.evaluate(() => { setNotificationDirectory('ready'); window.failNotificationNavigation=true; });
  await ordinary.click();
  await panel.getByRole('alert').filter({ hasText: '无法打开测试会话' }).waitFor();
  assert.deepEqual(await counts(), { reads: [], opened: ['ordinary'], archive: [] });

  await page.evaluate(() => { window.failNotificationNavigation=false; window.holdNotificationNavigation=true; });
  await ordinary.click();
  assert.equal(await ordinary.isDisabled(), true);
  assert.deepEqual((await counts()).reads, [], 'void selection is not proof that history opened');
  await page.evaluate(() => finishNotificationNavigation(false));
  await panel.getByRole('alert').filter({ hasText: '宿主拒绝打开测试会话' }).waitFor();
  assert.deepEqual((await counts()).reads, [], 'asynchronous Host refusal must leave the row unread');
  await ordinary.click();
  await page.evaluate(() => finishNotificationNavigation(true));
  await page.waitForFunction(() => notificationReadCalls.length === 1);
  await page.keyboard.press('Escape');
  await panel.waitFor({ state: 'hidden' });
  await bell.click();
  await ordinary.waitFor();
  assert.equal(await ordinary.isDisabled(), true, 'closing the portal does not release a pending row action');
  await page.evaluate(() => finishNotificationRead(false));
  await panel.getByRole('alert').filter({ hasText: '标读被宿主拒绝' }).waitFor();
  assert.equal(await bell.getAttribute('aria-label'), '通知，3 条未读');

  const staleRows = panel.getByRole('listitem').filter({ hasText: '会话不可用' });
  assert.equal(await staleRows.count(), 2);
  await staleRows.first().getByRole('button', { name: '标为已读' }).click();
  await page.evaluate(() => finishNotificationRead(true));
  assert.equal(await bell.getAttribute('aria-label'), '通知，3 条未读', 'write ack is not an inbox snapshot');
  await page.evaluate(rows => pushNotifications(rows.map(item => ({ ...item, read: item.sessionId === 'archived' }))), frame);
  await page.getByRole('button', { name: '通知，2 条未读' }).waitFor();
  assert.deepEqual(await counts(), {
    reads: [{ id: fixtureCompletionId('ordinary', 4) }, { id: fixtureCompletionId('archived', 5) }],
    opened: ['ordinary', 'ordinary', 'ordinary'], archive: []
  });

  await staleRows.last().getByRole('button', { name: '标为已读' }).click();
  await page.evaluate(rows => { resetNotificationFeed(); pushNotifications(rows,0); finishNotificationRead(false); }, frame);
  await panel.getByText('正在加载通知…').waitFor();
  assert.equal(await panel.getByRole('listitem').count(), 0, 'late previous stream cannot repopulate');
  assert.deepEqual(await page.evaluate(() => notificationFeedCounts()), [1, 0]);
  await page.evaluate(rows => pushNotifications(rows.map(item => ({ ...item, read: true }))), frame);
  await ordinary.waitFor();
  assert.equal(await bell.getAttribute('aria-label'), '通知');
  assert.equal(await bell.locator('.dsc-notification-indicator').count(), 0);
  assert.equal(await panel.getByRole('listitem').count(), 3);
  assert.equal(await panel.getByRole('alert').count(), 0);
  await page.evaluate(() => finishNotificationFeed());
  await panel.getByText('通知暂不可用').waitFor();
  assert.equal(await panel.getByRole('listitem').count(), 0);
  await page.evaluate(() => unmountArchiveFixture());
  assert.deepEqual(await page.evaluate(() => notificationFeedCounts()), [1, 1]);
  assert.deepEqual(errors, []);
});

test('sidebar notifications stays interactive in a narrow viewport', { skip: modelPickerBrowserSkip }, async t => {
  const { page, errors } = await archiveSettingsBrowser(t, 1.5);
  const shell = page.locator('#dsc-sidebar-card');
  const bell = page.getByRole('button', { name: /^通知(?:，|$)/ });
  const panel = page.getByRole('dialog', { name: '通知', exact: true });
  await page.setViewportSize({ width: 292, height: 300 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await shell.waitFor();
  assert.equal(await shell.getAttribute('data-mode'), 'docked');
  assert.equal(await shell.getAttribute('data-open'), 'true');
  await page.evaluate(() => {
    document.body.dataset.dscColorScheme='dark';
    setNotificationDirectory('ready','极长的无空格会话标题'.repeat(18));
    pushNotifications(Array.from({length:20},(_,seq)=>({sessionId:'ordinary',seq,time:Date.now()-seq,read:false})));
  });
  await bell.click();
  await panel.getByRole('listitem').first().waitFor();
  const measurements = await panel.evaluate(node => {
    const box = node.getBoundingClientRect(), styles = getComputedStyle(node), list = node.querySelector('ul');
    return { inside: box.left >= 0 && box.right <= innerWidth && box.top >= 0 && box.bottom <= innerHeight,
      scrolling: list.scrollHeight > list.clientHeight, horizontalOverflow: list.scrollWidth > list.clientWidth,
      background: styles.backgroundColor, radius: styles.borderRadius, animation: styles.animationName,
      ratio: devicePixelRatio };
  });
  assert.deepEqual(measurements, { inside:true, scrolling:true, horizontalOverflow:false, background:'rgb(45, 45, 45)', radius:'12px', animation:'none', ratio:1.5 });
  await panel.locator('h2').hover();
  await panel.locator('h2').click();
  await panel.locator('ul').evaluate(list => { list.scrollTop = list.scrollHeight; });
  await page.waitForFunction(() => document.querySelector('.dsc-notification-panel ul')?.scrollTop > 0);
  assert.equal(await shell.getAttribute('data-open'), 'true', 'pointer inside the portal is not an outside click');
  await page.keyboard.press('Escape');
  await panel.waitFor({ state: 'hidden' });
  assert.equal(await bell.evaluate(el => el === document.activeElement), true);
  assert.equal(await shell.getAttribute('data-open'), 'true', 'one Escape closes only the inbox');
  await page.evaluate(() => unmountArchiveFixture());
  assert.deepEqual(errors, []);
});

test('sidebar command menu stays interactive across outside pointer gaps', { skip: modelPickerBrowserSkip }, async t => {
  const { page, errors } = await archiveSettingsBrowser(t, 1, true);
  const shell = page.locator('#dsc-sidebar-card');
  const room = shell.locator('.dsc-thread-main').filter({ hasText: '普通对话' }).last();
  const workspace = shell.getByRole('button', { name: '项目菜单', exact: true });
  const thread = page.getByRole('menu', { name: '对话菜单', exact: true });
  const project = page.getByRole('menu', { name: '项目菜单', exact: true });
  const child = page.getByRole('menu', { name: '复制', exact: true });
  const copy = thread.getByRole('menuitem', { name: '复制', exact: true });
  const outside = page.locator('#before-archive-setting');
  await shell.waitFor();
  assert.equal(await shell.getAttribute('data-mode'), 'docked');
  assert.equal(await shell.getAttribute('data-open'), 'true');
  const waitAcrossGap = async panel => {
    const box = await shell.boundingBox();
    const menu = await panel.boundingBox();
    const x = box.x + box.width + 12, y = Math.max(1, menu.y - 14);
    assert.equal(await page.evaluate(([x,y]) => !!document.elementFromPoint(x,y)?.closest('#dsc-sidebar-card,[role="menu"]'), [x,y]), false);
    await page.mouse.move(x,y);
    await page.waitForTimeout(210); // moving through the gap must not dismiss the command menu
    assert.equal(await shell.getAttribute('data-open'), 'true');
    assert.equal(await panel.isVisible(), true);
  };
  const selected = () => page.evaluate(() => floatingCommandCalls.nativeMenuSelections.map(x => x.actionId));
  await room.waitFor();
  await room.click({ button: 'right' });
  await thread.waitFor();
  await waitAcrossGap(thread);
  await copy.hover();
  await child.waitFor();
  const nativeId = child.getByRole('menuitem', { name: '复制会话 ID', exact: true });
  await nativeId.hover();
  await page.waitForTimeout(210);
  await nativeId.click();
  await thread.waitFor({ state: 'detached' });
  assert.deepEqual(await selected(), ['session.id/copy']);
  assert.equal(await room.evaluate(node => node === document.activeElement), true);

  await room.press('Shift+F10');
  await copy.press('ArrowRight');
  await child.waitFor();
  await page.keyboard.press('Escape');
  await child.waitFor({ state: 'detached' });
  assert.equal(await copy.evaluate(node => node === document.activeElement), true);
  assert.equal(await thread.isVisible(), true);
  await page.keyboard.press('Escape');
  await thread.waitFor({ state: 'detached' });
  assert.equal(await room.evaluate(node => node === document.activeElement), true);
  assert.equal(await shell.getAttribute('data-open'), 'true');
  await room.hover();
  await outside.hover();
  assert.equal(await shell.getAttribute('data-open'), 'true', 'the persistent sidebar stays open when focus leaves it');

  await shell.getByRole('button', { name: '浮动项目', exact: true }).hover();
  await workspace.click();
  await project.waitFor();
  await waitAcrossGap(project);
  const folder = project.getByRole('menuitem', { name: '在资源管理器中打开', exact: true });
  await folder.hover();
  await page.waitForTimeout(210);
  await folder.click();
  assert.deepEqual(await selected(), ['session.id/copy','open-in-app.workspace/reveal']);
  assert.equal(await workspace.evaluate(node => node === document.activeElement), true);

  await workspace.press('Enter');
  await project.waitFor();
  await outside.hover();
  await outside.focus();
  assert.equal(await project.isVisible(), true);
  await page.evaluate(() => resetFloatingCommands());
  await project.waitFor({ state: 'detached' });
  assert.equal(await shell.getAttribute('data-open'), 'true');
  assert.equal(await outside.evaluate(node => node === document.activeElement), true);
  assert.deepEqual(await page.evaluate(() => [floatingCommandCalls.nativeMenuTargets.length,
    floatingCommandCalls.nativeMenuDisposals.length,floatingCommandCalls.nativeMenuDetaches.length]), [8,8,8]);
  assert.deepEqual(errors, []);
});

test('sidebar Escape dismisses command menu after notification archive cancellation', { skip: modelPickerBrowserSkip }, async t => {
  const { page, errors } = await archiveSettingsBrowser(t, 1, true);
  const shell = page.locator('#dsc-sidebar-card');
  const bell = shell.getByRole('button', { name: /^通知(?:，|$)/ });
  const workspace = shell.getByRole('button', { name: '项目菜单', exact: true });
  const project = page.getByRole('menu', { name: '项目菜单', exact: true });
  const inbox = page.getByRole('dialog', { name: '通知', exact: true });
  const confirmation = page.getByRole('dialog', { name: '停止并归档此聊天？', exact: true });
  await shell.waitFor();
  assert.equal(await shell.getAttribute('data-mode'), 'docked');
  assert.equal(await shell.getAttribute('data-open'), 'true');
  await page.evaluate(() => {
    configureNotificationWorkspaceActions();
    window.notificationArchiveActivity=[{kind:'subagent',items:[{id:'child'}]}];
    pushNotifications([{sessionId:'ordinary',seq:20,time:20,read:false}]);
  });
  await workspace.press('Enter');
  await project.waitFor();
  await bell.press('Enter');
  await inbox.getByRole('button', { name: '归档聊天', exact: true }).press('Enter');
  await confirmation.waitFor();
  await page.keyboard.press('Escape');
  await confirmation.waitFor({ state: 'hidden' });
  assert.equal(await bell.evaluate(node => node === document.activeElement), true);
  assert.equal(await project.isVisible(), true);
  await page.keyboard.press('Escape');
  await project.waitFor({ state: 'detached' });
  assert.equal(await shell.getAttribute('data-open'), 'true', 'Escape closes the command menu without hiding the sidebar');
  assert.equal(await workspace.evaluate(node => node === document.activeElement), true);
  assert.deepEqual(await page.evaluate(() => archiveMutations), [['archive', 'ordinary', false]]);
  assert.deepEqual(errors, []);
});

test('sidebar preserves the notification inbox when a command menu closes', { skip: modelPickerBrowserSkip }, async t => {
  const { page, errors } = await archiveSettingsBrowser(t, 1, true);
  const shell = page.locator('#dsc-sidebar-card');
  const bell = shell.getByRole('button', { name: /^通知(?:，|$)/ });
  const workspace = shell.getByRole('button', { name: '项目菜单', exact: true });
  const project = page.getByRole('menu', { name: '项目菜单', exact: true });
  const inbox = page.getByRole('dialog', { name: '通知', exact: true });
  const confirmation = page.getByRole('dialog', { name: '停止并归档此聊天？', exact: true });
  await shell.waitFor();
  assert.equal(await shell.getAttribute('data-mode'), 'docked');
  assert.equal(await shell.getAttribute('data-open'), 'true');
  await page.evaluate(() => {
    configureNotificationWorkspaceActions();
    window.notificationArchiveActivity=[{kind:'subagent',items:[{id:'child'}]}];
    window.holdNotificationArchive=true;
    pushNotifications([{sessionId:'ordinary',seq:20,time:20,read:false}]);
  });
  await workspace.press('Enter');
  await project.waitFor();
  await bell.press('Enter'); // No outside pointerdown closes the command menu.
  await inbox.getByRole('button', { name: '归档聊天', exact: true }).press('Enter');
  await page.waitForFunction(() => typeof finishNotificationArchive === 'function');
  await page.locator('#before-archive-setting').hover();
  await page.evaluate(() => removeFloatingCommandWorkspace());
  await project.waitFor({ state: 'detached' });
  await page.waitForTimeout(210);
  assert.equal(await shell.getAttribute('data-open'), 'true', 'the persistent sidebar stays open while the inbox is visible');
  assert.equal(await inbox.isVisible(), true);
  await page.evaluate(() => {
    window.holdNotificationArchive = false;
    finishNotificationArchive();
  });
  await confirmation.waitFor();
  await page.keyboard.press('Escape');
  await confirmation.waitFor({ state: 'hidden' });
  assert.equal(await bell.evaluate(node => node === document.activeElement), true);
  assert.deepEqual(await page.evaluate(() => archiveMutations), [['archive', 'ordinary', false]]);
  assert.deepEqual(errors, []);
});

async function headerOpticalBrowser(t, { withHostTheme = false } = {}) {
  const fixtureHost = createDsh03Host(asarPath, {
    packages: ['@deepseek-ai/dsh-client-ui-conversation'],
    expose: { '@deepseek-ai/dsh-client-ui-conversation': 'ConversationHeader,ConversationSessionHeader' },
  });
  let browser, routes;
  t.after(async () => { try { await browser?.close(); } finally { routes?.clear(); fixtureHost.close(); } });
  routes = new Map(fixtureHost.routes);
  if (withHostTheme) {
    const asar = openModelPickerAsar(asarPath);
    try { routes.set('/host-theme.css', ['text/css', readHostThemeSheets(asar)]); }
    finally { asar.close(); }
  }

  const raw = await readFile(new URL('../lib/client.js', import.meta.url), 'utf8');
  const returnAnchor = '    return module.exports;';
  assert.ok(raw.includes(returnAnchor), 'plugin bundle export must be discoverable');
  routes.set('/plugin.js', ['text/javascript', raw.replace(returnAnchor,
    'module.exports.fixture={makeCollapsedNewChat,headerPresentation,CSS_TEXT,HEADER_CSS_TEXT,mountBodyDomProjection: typeof mountBodyDomProjection === "function" ? mountBodyDomProjection : null}; return module.exports;')]);

  async function setup() {
    await import('/host.js');
    const modules = window.fixtureModules;
    await import('/plugin.js');
    const P = modules['@anthony/dsh-codex-style'].fixture;
    const C = modules['@deepseek-ai/dsh-client-ui-conversation'].fixture;
    const React = modules.react, h = React.createElement;
    const style = document.createElement('style');
    style.textContent = P.CSS_TEXT + '\n' + P.HEADER_CSS_TEXT;
    document.head.append(style);
    const store = initial => {
      let value = initial;
      const listeners = new Set();
      return {
        getSnapshot: () => value,
        subscribe: listener => { listeners.add(listener); return () => listeners.delete(listener); },
        set(next) { value = next; for (const listener of [...listeners]) listener(); }
      };
    };
    const session = { blank: false }, conversation = {};
    const views = [{ id: 'chat', label: '对话' }, { id: 'trajectory', label: '轨迹' }];
    const view = { view: 'chat' }, entryPins = [];
    const catalog = displayTitle => ({ ids: ['a'], byId: { a: {
      id: 'a', origin: 'user', retainedBy: { mainView: 1 }, cwd: 'C:/repo', displayTitle
    } } });
    const sessions = store(catalog('会话归档弹窗调查与方案'));
    const workspaces = store({ items: [{ workspaceId: 'w', title: 'Workspace', path: 'C:/repo', sessionIds: ['a'] }] });
    const Leading = P.makeCollapsedNewChat({
      sessions: { list: sessions }, workspaces: { list: workspaces }, uiWorkspace: { startSession() {} }
    });
    const button = (label, width) => h('button', { type: 'button', style: { width, height: 26 } }, label);
    const useSessions = select => select(React.useSyncExternalStore(sessions.subscribe, sessions.getSnapshot));
    const renderSlot = (name, props, options) => {
      const slots = {
        'conversation.header.leading': () => h(Leading),
        'conversation.session.header': () => h(C.ConversationSessionHeader, {
          ...props, sessionId: 'a', useSessions, useConversationViews: select => select(views),
          useStore: select => select(view), useEntryPins: select => select(entryPins),
          useEntryActions: () => true, useContextMenu: () => ({ getTriggerProps: () => ({}) }),
          selectView() {}, setPinned() {}, open() {}, t: key => key, renderSlot,
          renderFactorySlot: () => button('···', 28)
        }),
        'conversation.session.header.actions': () => h(React.Fragment, null,
          button('极简 + 标准工具', 96), button('1 个后台任务', 100)),
        'conversation.session.header.corner': () => button('□', 28),
        'conversation.session.header.lineage': () => options?.fallback
      };
      return h('div', { 'data-slot': name, style: { display: 'contents' } }, slots[name]?.());
    };
    window.setFixtureTitle = text => sessions.set(catalog(text));
    window.setFixtureHeader = enabled => {
      document.body.toggleAttribute('data-dsc-codex-header', enabled);
      P.headerPresentation.set(enabled);
    };
    window.setFixtureHeader(true);
    modules['react-dom/client'].createRoot(document.getElementById('fixture')).render(h(C.ConversationHeader, {
      sessionId: 'a', useSession: select => select(session),
      useConversation: select => select(conversation), renderSlot
    }));
  }

  const html = '<!doctype html><html lang="zh-CN" data-platform="win32"><meta charset="utf-8">' +
    '<link rel="stylesheet" href="/host.css">' +
    (withHostTheme ? '<link rel="stylesheet" href="/host-theme.css">' : '') +
    '<body data-dsh-codex-style="fixture" data-dsc-color-scheme="light" style="background:#fff">' +
    '<main id="fixture"></main><script type="module">await (' + setup.toString() + ')()</script>';
  routes.set('/', ['text/html', html]);
  browser = await chromium.launch({ executablePath: browserPath, headless: true, args: ['--no-proxy-server'] });
  const page = await browser.newPage({ viewport: { width: 1501, height: 200 }, deviceScaleFactor: 1 });
  page.setDefaultTimeout(5000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.route('**/*', route => {
    const item = routes.get(new URL(route.request().url()).pathname);
    return item ? route.fulfill({ contentType: item[0], body: item[1] }) : route.fulfill({ status: 404 });
  });
  await page.goto('http://header-optical.fixture/');
  await page.locator('[data-dsc-header-title]').waitFor().catch(error => {
    throw Error(error.message + '; page errors: ' + errors.join(' | '));
  });
  return { page, errors };
}


async function conversationSurfaceBrowser(t, { nativeSurfaces = false } = {}) {
  const { page, errors } = await headerOpticalBrowser(t, { withHostTheme: true });
  const { BODY_CSS_TEXT } = await loadClientExports('BODY_CSS_TEXT');
  await page.setViewportSize({ width: 1501, height: 700 });
  await page.evaluate(async ({ html, bodyCss, nativeSurfaces }) => {
    const fixture = document.getElementById('fixture');
    fixture.dataset.slot = 'conversation.header'; fixture.style.display = 'contents';
    const shell = document.createElement('div'); shell.innerHTML = html;
    document.body.append(shell.firstElementChild);
    document.getElementById('surface-root').prepend(fixture);
    document.documentElement.setAttribute('data-windows-titlebar', '');
    document.body.setAttribute('data-dsh-codex-chrome', 'fixture');
    document.body.setAttribute('data-dsc-codex-body', '');
    const style = document.createElement('style'); style.textContent = bodyCss; document.head.append(style);
    document.getElementById('surface-center').style.background = 'var(--dsw-alias-bg-base)';
    if (nativeSurfaces) {
      const React = window.fixtureModules.react, h = React.createElement;
      const { createRoot } = window.fixtureModules['react-dom/client'];
      const primitives = window.fixtureModules['@deepseek-ai/dsh-client-ui-primitives'];
      if (typeof primitives?.MarkdownText !== 'object' || typeof primitives?.CodeBlock !== 'function' ||
          typeof primitives?.UserMessageBubble !== 'function') {
        throw Error('rc1 conversation primitives are unavailable');
      }
      const response = document.querySelector('[data-chat-flow-kind="assistant-step"]');
      const codeHost = document.getElementById('surface-code');
      const bubbleHost = document.getElementById('surface-bubble-probe');
      const outsideHost = document.querySelector('#surface-outside')?.parentElement;
      Object.defineProperty(navigator, 'clipboard', {
        configurable: true,
        value: { writeText: async text => { window.surfaceCopyClicked = text === 'fenced code'; } }
      });
      response.className = '';
      response.replaceChildren();
      const markdownHost = document.createElement('div');
      codeHost.removeAttribute('id');
      codeHost.replaceChildren();
      response.append(markdownHost, codeHost);
      bubbleHost.removeAttribute('id');
      bubbleHost.removeAttribute('data-message-bubble');
      bubbleHost.replaceChildren();
      outsideHost.className = '';
      outsideHost.replaceChildren();
      createRoot(markdownHost).render(h(primitives.MarkdownText, { text: '`code`' }));
      createRoot(codeHost).render(h(primitives.CodeBlock, {
        code: 'fenced code', lang: 'js', copyLabel: '复制代码', copiedLabel: '已复制',
        toolbarLabels: { wrapLabel: '换行', unwrapLabel: '取消换行', codeLabel: '代码' }
      }));
      createRoot(bubbleHost).render(h(primitives.UserMessageBubble, {
        'data-message-bubble': true
      }, '气泡测试'));
      createRoot(outsideHost).render(h(primitives.MarkdownText, { text: '`非助手正文`' }));
      const waitFor = async (read, label) => {
        for (let attempt = 0; attempt < 120; attempt++) {
          const value = read();
          if (value) return value;
          await new Promise(resolve => requestAnimationFrame(resolve));
        }
        throw Error('timed out waiting for native surface node: ' + label);
      };
      const inline = await waitFor(() => response.querySelector('code'), 'inline');
      const fence = await waitFor(() => codeHost.firstElementChild, 'fence');
      const bubble = await waitFor(() => bubbleHost.firstElementChild, 'bubble');
      const outside = await waitFor(() => outsideHost.querySelector('code'), 'outside');
      const codeHeader = await waitFor(() => fence.querySelector('[data-code-block-banner="true"]'), 'codeHeader');
      const copyButton = await waitFor(() => codeHeader.querySelector('button[aria-label="复制代码"]'), 'copyButton');
      const pre = await waitFor(() => fence.querySelector('pre'), 'pre');
      if (!inline || !fence || !bubble || !outside || !codeHeader || !copyButton || !pre) {
        throw Error('rc1 conversation primitives did not render native surface DOM: ' +
          JSON.stringify({ inline: !!inline, fence: !!fence, bubble: !!bubble, outside: !!outside, codeHeader: !!codeHeader, copyButton: !!copyButton, pre: !!pre }));
      }
      inline.id = 'surface-inline';
      fence.id = 'surface-code';
      bubble.id = 'surface-bubble-probe';
      outside.id = 'surface-outside';
      pre.id = 'surface-pre';
      window.mountEmbeddedMarkdown = async () => {
        const embedded = document.createElement('div');
        embedded.setAttribute('data-conversation-content', '');
        const embeddedResponse = document.createElement('div');
        embeddedResponse.setAttribute('data-chat-group-part', 'response');
        embedded.append(embeddedResponse);
        document.getElementById('surface-flow').append(embedded);
        createRoot(embeddedResponse).render(h(primitives.MarkdownText, { text: '`nested`' }));
        const embeddedCode = await waitFor(() => embeddedResponse.querySelector('code'), 'embeddedCode');
        if (!embeddedCode) throw Error('embedded rc1 MarkdownText did not render');
        embeddedCode.id = 'embedded-code';
      };
    } else {
      // Exercise the installed rc.5 fence's own radius variables and sticky layer.
      const fence = document.getElementById('surface-code');
      fence.classList.add('_block_kjs70_4', '_card_kjs70_107');
      fence.firstElementChild.className = '_bannerWrap_kjs70_24';
      fence.querySelector('[data-code-block-banner]').className = '_banner_kjs70_24';
      fence.querySelector('[data-code-block-content]').className = '_content_kjs70_81';
      document.getElementById('surface-bubble-probe').className = '_bubble_1sgyj_1';
      const copy = document.createElement('button');
      copy.type = 'button'; copy.textContent = '复制代码';
      copy.onclick = () => { window.surfaceCopyClicked = true; };
      fence.querySelector('[data-code-block-banner]').append(copy);
      // Host inline-code selector expects a paragraph inside the Markdown root.
      for (const id of ['surface-inline', 'surface-outside']) {
        const code = document.getElementById(id), paragraph = document.createElement('p');
        code.replaceWith(paragraph); paragraph.append(code);
      }
    }
    const projector = window.fixtureModules['@anthony/dsh-codex-style'].fixture.mountBodyDomProjection;
    window.surfaceProjectionStop = typeof projector === 'function' ? projector() : null;
    window.surfaceTheme = mode => {
      document.body.setAttribute('data-dsc-color-scheme', mode);
      document.body.toggleAttribute('data-ds-dark-theme', mode === 'dark');
    };
    window.surfaceGlobal = enabled => {
      document.getElementById('surface-panel').toggleAttribute('data-global-panel', enabled);
      document.getElementById('surface-root').parentElement.dataset.slot = enabled ? 'main.fixture-global' : 'main.conversation';
    };
    window.surfaceStyle = enabled => document.body.toggleAttribute('data-dsh-codex-style', enabled);
    window.surfaceNative = nativeSurfaces;
  }, { html: "<div id=\"surface-frame\" data-dsc-frame data-rightbar-collapsed\n     style=\"position:relative;display:grid;grid-template-columns:352px minmax(0,1fr);padding-top:40px\">\n  <aside data-dsc-sidebar-column></aside>\n  <div id=\"surface-center\" data-dsc-center-column style=\"overflow:hidden\">\n    <div id=\"surface-panel\">\n      <div data-slot=\"main\" style=\"display:contents\">\n        <div data-slot=\"main.conversation\" style=\"display:contents\">\n          <div id=\"surface-root\" data-phase=\"active\">\n            <!-- 移入现有 #fixture，作为 conversation.header 的 slot 包装 -->\n            <div id=\"surface-content\" data-conversation-content data-content-phase=\"active\" style=\"position:relative\">\n              <div data-slot=\"conversation.hero.frame\" style=\"display:contents\">\n                <div id=\"surface-scroll\" data-conversation-scroll style=\"max-height:112px;overflow-y:auto\">\n                  <div data-slot=\"conversation.session\" style=\"display:contents\">\n                    <div data-slot=\"conversation.view\" style=\"display:contents\">\n                      <div id=\"surface-flow\" data-chat-flow>\n                        <button id=\"surface-probe\" type=\"button\" style=\"display:block\">命中测试</button>\n                        <div data-chat-flow-kind=\"assistant-step\" data-chat-group-part=\"response\" class=\"_markdown_13jw0_5\">\n                          <code id=\"surface-inline\">code</code>\n                          <div class=\"md-code-block\" id=\"surface-code\">\n                            <div><div data-code-block-banner style=\"border-top-left-radius:var(--dsl-code-block-border-radius,10px)\">代码工具栏</div></div>\n                            <div data-code-block-content><pre><code id=\"surface-pre\">fenced code</code></pre></div>\n                          </div>\n                        </div>\n                        <div id=\"surface-bubble-probe\" data-message-bubble>气泡测试</div>\n                        <div class=\"_markdown_13jw0_5\"><code id=\"surface-outside\">非助手正文</code></div>\n                        <div style=\"height:300px\"></div>\n                      </div>\n                    </div>\n                  </div>\n                </div>\n              </div>\n            </div>\n          </div>\n        </div>\n      </div>\n    </div>\n  </div>\n  <div id=\"surface-handle\" data-side=\"sidebar\"\n       style=\"position:absolute;top:40px;bottom:0;left:348px;width:8px\"></div>\n</div>", bodyCss: BODY_CSS_TEXT, nativeSurfaces });
  return { page, errors };
}

const readSurface = (node, pseudo) => node.evaluate((el, pseudo) => {
  const css = getComputedStyle(el, pseudo);
  return Object.fromEntries(['content', 'boxShadow', 'clipPath', 'backgroundColor', 'backgroundImage',
    'pointerEvents', 'height', 'borderBottomWidth', 'borderBottomColor', 'borderTopLeftRadius',
    'borderTopRightRadius', 'borderBottomLeftRadius', 'borderBottomRightRadius', 'borderRadius',
    'overflowY', 'maskImage'].map(key => [key, css[key]]));
}, pseudo);

test('conversation surfaces: Windows app menu seam', { skip: modelPickerBrowserSkip }, async t => {
  const { page, errors } = await conversationSurfaceBrowser(t);
  const frame = page.locator('#surface-frame');
  for (const mode of ['light', 'dark']) {
    await page.evaluate(mode => { surfaceTheme(mode); surfaceGlobal(false); }, mode);
    assert.equal((await readSurface(frame, '::after')).content, 'none');
    const fill = (await readSurface(frame, '::before')).backgroundColor;
    assert.notEqual(fill, 'rgba(0, 0, 0, 0)');
    for (const panel of ['tasks', 'skills']) {
      await page.evaluate(panel => { surfaceGlobal(true); document.getElementById('surface-panel').dataset.globalPanel = panel; }, panel);
      const edge = await readSurface(frame, '::after');
      assert.notEqual(edge.boxShadow, 'none');
      assert.match(edge.clipPath, /^inset\(1px/);
      assert.equal(edge.pointerEvents, 'none');
      assert.equal((await readSurface(frame, '::before')).backgroundColor, fill);
    }
  }
  assert.deepEqual(errors, []);
});

test('conversation surfaces: native header and chat fade', { skip: modelPickerBrowserSkip }, async t => {
  const { page, errors } = await conversationSurfaceBrowser(t);
  const header = page.locator('header[data-window-drag]');
  const content = page.locator('#surface-content');
  for (const mode of ['light', 'dark']) {
    await page.evaluate(mode => { surfaceTheme(mode); surfaceStyle(false); }, mode);
    const original = await readSurface(header);
    assert.ok(parseFloat(original.borderBottomWidth) > 0, 'native border must exist');
    assert.notEqual(original.borderBottomColor, 'rgba(0, 0, 0, 0)');
    await page.evaluate(() => surfaceStyle(true));
    const current = await readSurface(header);
    assert.equal(current.borderBottomWidth, original.borderBottomWidth);
    assert.equal(current.borderBottomColor, 'rgba(0, 0, 0, 0)');
    const edge = await readSurface(content, '::before');
    assert.equal(edge.content, '""');
    assert.equal(edge.height, '16px');
    assert.match(edge.backgroundImage, /linear-gradient/);
    assert.equal(edge.pointerEvents, 'none');
    assert.equal((await readSurface(page.locator('[role="tab"]').nth(1), '::before')).content, 'none');
    assert.notEqual((await readSurface(page.locator('[data-dsc-view-switch]'), '::before')).content, 'none');
    if (process.env.DSC_SURFACE_SCREENSHOTS) {
      const out = process.env.DSC_SURFACE_SCREENSHOTS;
      fs.mkdirSync(out, { recursive: true });
      await page.screenshot({ path: path.join(out, mode + '-surface-top.png') });
    }
    assert.equal(await page.locator('#surface-probe').evaluate(el => {
      const r = el.getBoundingClientRect(); return document.elementFromPoint(r.x + 5, r.y + 5) === el;
    }), true);
    const scroll = page.locator('#surface-scroll');
    const before = await readSurface(scroll);
    await scroll.evaluate(el => { el.scrollTop = 60; });
    assert.equal((await readSurface(content, '::before')).height, '16px');
    assert.equal((await readSurface(scroll)).overflowY, before.overflowY);
    assert.equal((await readSurface(scroll)).maskImage, 'none');
    await scroll.evaluate(el => { el.scrollTop = 0; });
    for (const phase of ['hero', 'settling']) {
      await page.evaluate(phase => {
        document.getElementById('surface-root').dataset.phase = phase;
        document.getElementById('surface-content').dataset.contentPhase = phase;
      }, phase);
      assert.equal((await readSurface(content, '::before')).content, 'none');
    }
    await page.evaluate(() => {
      document.getElementById('surface-root').dataset.phase = 'active';
      document.getElementById('surface-content').dataset.contentPhase = 'active';
      document.getElementById('surface-flow').removeAttribute('data-chat-flow');
    });
    assert.equal((await readSurface(content, '::before')).content, 'none');
    await page.evaluate(() => { document.getElementById('surface-flow').setAttribute('data-chat-flow', ''); setFixtureHeader(false); });
    assert.equal((await readSurface(content, '::before')).content, 'none');
    await page.evaluate(() => setFixtureHeader(true));
  }
  assert.deepEqual(errors, []);
});

test('conversation surfaces: Windows canvas and resize handle', { skip: modelPickerBrowserSkip }, async t => {
  const { page, errors } = await conversationSurfaceBrowser(t);
  const center = page.locator('#surface-center');
  const handle = page.locator('#surface-handle');
  for (const mode of ['light', 'dark']) {
    await page.evaluate(mode => { surfaceTheme(mode); surfaceGlobal(false); }, mode);
    const radius = await page.evaluate(() => CSS.supports('corner-shape: superellipse(1.5)') ? '12.5px' : '10px');
    const current = await readSurface(center);
    for (const key of ['borderTopLeftRadius', 'borderBottomLeftRadius', 'borderTopRightRadius', 'borderBottomRightRadius']) assert.equal(current[key], radius);
    await page.evaluate(() => document.getElementById('surface-frame').removeAttribute('data-rightbar-collapsed'));
    const split = await readSurface(center);
    assert.equal(split.borderTopRightRadius, '0px');
    assert.equal(split.borderBottomRightRadius, '0px');
    await page.mouse.move(0, 0);
    await handle.evaluate(el => Promise.all(el.getAnimations({ subtree: true }).map(a => a.finished)));
    assert.equal((await readSurface(handle, '::after')).backgroundColor, 'rgba(0, 0, 0, 0)');
    assert.equal((await handle.boundingBox()).width, 8);
    await handle.hover();
    await handle.evaluate(el => Promise.all(el.getAnimations({ subtree: true }).map(a => a.finished)));
    assert.notEqual((await readSurface(handle, '::after')).backgroundColor, 'rgba(0, 0, 0, 0)');
    await page.mouse.move(0, 0);
    await handle.evaluate(el => el.setAttribute('data-dragging', ''));
    assert.notEqual((await readSurface(handle, '::after')).backgroundColor, 'rgba(0, 0, 0, 0)');
    await page.evaluate(() => {
      document.getElementById('surface-handle').removeAttribute('data-dragging');
      document.getElementById('surface-frame').setAttribute('data-rightbar-collapsed', '');
      document.getElementById('surface-frame').setAttribute('data-sidebar-collapsed', '');
    });
    assert.equal((await readSurface(center)).borderTopLeftRadius, radius);
    await page.evaluate(() => { document.getElementById('surface-frame').removeAttribute('data-sidebar-collapsed'); surfaceGlobal(true); });
    assert.equal((await readSurface(center)).borderTopLeftRadius, '0px');
    await page.evaluate(() => { surfaceGlobal(false); document.documentElement.removeAttribute('data-windows-titlebar'); });
    assert.equal((await readSurface(center)).borderTopLeftRadius, '0px');
    await page.evaluate(() => document.documentElement.setAttribute('data-windows-titlebar', ''));
  }
  assert.deepEqual(errors, []);
});

test('conversation surfaces: Markdown and bubble', { skip: modelPickerBrowserSkip }, async t => {
  const { page, errors } = await conversationSurfaceBrowser(t, { nativeSurfaces: true });
  const inline = page.locator('#surface-inline');
  for (const mode of ['light', 'dark']) {
    await page.evaluate(mode => { surfaceTheme(mode); surfaceStyle(false); }, mode);
    const original = await readSurface(inline);
    assert.ok(parseFloat(original.borderBottomWidth) > 0);
    assert.notEqual(original.borderBottomColor, 'rgba(0, 0, 0, 0)');
    const outside = await readSurface(page.locator('#surface-outside'));
    const pre = await readSurface(page.locator('#surface-code pre'));
    await page.evaluate(() => surfaceStyle(true));
    const current = await readSurface(inline);
    assert.equal(current.borderBottomWidth, original.borderBottomWidth);
    assert.equal(current.borderBottomColor, 'rgba(0, 0, 0, 0)');
    assert.equal(current.borderRadius, '4px');
    const radius = await page.evaluate(() => CSS.supports('corner-shape: superellipse(1.5)') ? '20px' : '16px');
    for (const id of ['surface-code', 'surface-bubble-probe']) assert.equal((await readSurface(page.locator('#' + id))).borderRadius, radius);
    assert.equal((await readSurface(page.locator('#surface-code [data-code-block-banner]'))).borderTopLeftRadius, radius);
    assert.equal((await readSurface(page.locator('#surface-code pre'))).borderBottomLeftRadius, radius);
    assert.equal(await page.locator('#surface-code > :first-child').evaluate(el => getComputedStyle(el).position), 'sticky');
    await page.locator('#surface-code [data-code-block-banner] button[aria-label="复制代码"]').click();
    assert.equal(await page.evaluate(() => window.surfaceCopyClicked), true);
    assert.deepEqual(await readSurface(page.locator('#surface-outside')), outside);
    const currentPre = await readSurface(page.locator('#surface-code pre'));
    // A zero-width border inherits currentColor when the main skin toggles;
    // compare actual paint and geometry, not an invisible border's text color.
    // The native sheet inherits the skin's conversation radius, so only its
    // four corner values may change when the style is enabled.
    const radiusFields = ['borderTopLeftRadius', 'borderTopRightRadius', 'borderBottomLeftRadius', 'borderBottomRightRadius'];
    const comparablePre = value => {
      const copy = { ...value };
      delete copy.borderBottomColor;
      delete copy.borderRadius;
      for (const field of radiusFields) delete copy[field];
      return copy;
    };
    assert.deepEqual(comparablePre(currentPre), comparablePre(pre));
    assert.deepEqual(radiusFields.map(field => currentPre[field]), [
      pre.borderTopLeftRadius, pre.borderTopRightRadius, radius, radius
    ]);
    assert.equal(currentPre.borderRadius, `0px 0px ${radius} ${radius}`);
    await page.evaluate(async () => {
      if (window.surfaceNative) return window.mountEmbeddedMarkdown();
      const embedded = document.createElement('div'); embedded.setAttribute('data-conversation-content', '');
      embedded.innerHTML = '<div data-chat-group-part="response" class="_markdown_13jw0_5"><p><code id="embedded-code">nested</code></p></div>';
      document.getElementById('surface-flow').append(embedded);
    });
    assert.notEqual((await readSurface(page.locator('#embedded-code'))).borderBottomColor, 'rgba(0, 0, 0, 0)');
    await page.locator('#embedded-code').evaluate(el => el.closest('[data-conversation-content]').remove());
  }
  assert.deepEqual(errors, []);
});

test('conversation header aligns folder ink with the current title', {
  skip: process.platform === 'win32' ? modelPickerBrowserSkip : 'Windows host title font baseline'
}, async t => {
  const { page, errors } = await headerOpticalBrowser(t);
  const mark = page.locator('[data-conversation-header-leading] .dsc-workspace-mark');
  const icon = mark.locator('svg');
  const center = box => box.y + box.height / 2;
  for (const title of ['会话归档弹窗调查与方案', 'Playwright header alignment', '制定乐从钢铁世界地图四场景 V1.3 实施计划']) {
    await page.evaluate(text => window.setFixtureTitle(text), title);
    const label = page.locator('[data-dsc-header-title]').getByText(title, { exact: true });
    await label.waitFor();
    await page.evaluate(async () => {
      await document.fonts.ready;
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
    });
    const [markBox, iconBox, titleBox] = await Promise.all([mark.boundingBox(), icon.boundingBox(), label.boundingBox()]);
    assert.ok(markBox && iconBox && titleBox, 'mark, SVG and current label must have layout boxes');
    const png = await page.screenshot({ scale: 'css', animations: 'disabled' });
    const [folderInk, titleInk] = await page.evaluate(async ({ encoded, boxes }) => {
      const bytes = Uint8Array.from(atob(encoded), value => value.charCodeAt(0));
      const bitmap = await createImageBitmap(new Blob([bytes], { type: 'image/png' }));
      const canvas = document.createElement('canvas');
      canvas.width = bitmap.width;
      canvas.height = bitmap.height;
      const context = canvas.getContext('2d');
      context.drawImage(bitmap, 0, 0);
      bitmap.close();
      const { data, width, height } = context.getImageData(0, 0, canvas.width, canvas.height);
      return boxes.map(box => {
        let left = Infinity, right = -1, top = Infinity, bottom = -1;
        for (let y = Math.max(0, Math.floor(box.y)); y < Math.min(height, Math.ceil(box.y + box.height)); y++) {
          for (let x = Math.max(0, Math.floor(box.x)); x < Math.min(width, Math.ceil(box.x + box.width)); x++) {
            const i = (y * width + x) * 4;
            const luma = data[i] * 0.299 + data[i + 1] * 0.587 + data[i + 2] * 0.114;
            if (luma >= 192) continue;
            left = Math.min(left, x); right = Math.max(right, x);
            top = Math.min(top, y); bottom = Math.max(bottom, y);
          }
        }
        return right < 0 ? null : { width: right - left + 1, height: bottom - top + 1, y: (top + bottom) / 2 };
      });
    }, { encoded: png.toString('base64'), boxes: [iconBox, titleBox] });
    assert.ok(folderInk && titleInk, 'both crops must contain visible ink');
    assert.ok(Math.abs(folderInk.width - 14) <= 1 && Math.abs(folderInk.height - 12) <= 1,
      'folder ink must match the reference footprint: ' + JSON.stringify(folderInk));
    assert.ok(Math.abs(folderInk.y - titleInk.y) <= 1, title + ': ' + JSON.stringify({ folderInk, titleInk }));
    assert.deepEqual([markBox.width, markBox.height], [22, 22]);
    assert.deepEqual([iconBox.width, iconBox.height], [16, 16]);
    assert.ok(Math.abs(center(markBox) - center(titleBox)) <= 0.5, 'row layout must remain centered');
  }
  assert.equal(await mark.getAttribute('aria-label'), 'Workspace');
  await page.evaluate(() => window.setFixtureHeader(false));
  await page.locator('[data-dsc-conversation-header]').waitFor({ state: 'detached' });
  assert.equal(await mark.locator('.dsc-site-icon').count(), 0);
  assert.equal(await icon.getAttribute('viewBox'), '0 0 16 16');
  assert.deepEqual(errors, []);
});

test('composer context entries derive the computer and current project', async () => {
  const { composerContextEntries } = await loadClientExports('composerContextEntries');
  const root = { workspaceId: 'default-workspace', title: '默认工作区', path: 'C:/Users' };
  const project = { workspaceId: 'p1', title: '图标包项目移动端', path: 'D:/code/icon-pack' };
  const entries = (workspaces, selectedId) => JSON.parse(JSON.stringify(composerContextEntries(workspaces, selectedId)));

  assert.deepEqual(entries({ items: [root, project] }, 'p1'), [
    { kind: 'project', workspaceId: 'p1', label: '图标包项目移动端' }
  ]);
  assert.deepEqual(entries({ items: [root, project] }, 'default-workspace'), [
    { kind: 'project', workspaceId: 'default-workspace', label: '默认工作区' }
  ]);
  assert.deepEqual(entries({ items: [project] }, 'p1'), [
    { kind: 'project', workspaceId: 'p1', label: '图标包项目移动端' }
  ]);
  assert.deepEqual(entries({ items: [root] }, 'missing'), []);
  assert.deepEqual(entries({ items: [root, project] }, undefined), []);
  assert.deepEqual(entries({ items: [{ workspaceId: 'p2', path: 'D:/code/no-title' }] }, 'p2'), [
    { kind: 'project', workspaceId: 'p2', label: 'D:/code/no-title' }
  ]);
  assert.deepEqual(entries({ items: [] }, 'missing'), []);
});

test('hero workspace registration keeps brand workspaces-only and declares guard services', async () => {
  const bundle = await readFile(new URL('../lib/client.js', import.meta.url), 'utf8');
  assert.match(bundle, /ctx\.inject\(\['workspaces'\], scope => \{\s*register\(scope, 'conversation\.hero\.brand\.mark', EmptyHero\);\s*\}\);\s*ctx\.inject\(\['workspaces', 'sessions', 'layout'\], scope => \{\s*register\(scope, 'conversation\.hero\.workspace', makeHeroWorkspace\(scope\)\);\s*\}\);/);
});

test('hero workspace separates project picker and more settings', async () => {
  const bundle = await readFile(new URL('../lib/client.js', import.meta.url), 'utf8');
  const hero = bundle.match(/function makeHeroWorkspace\(ctx\) \{[\s\S]*?\n\}/)?.[0];
  assert.ok(hero, 'hero workspace factory is shipped');
  assert.match(hero, /const fallbackMenu = pane === 'project' && h\(Popover, \{ anchor:\s*projectAnchor,\s*label:\s*'选择项目'/);
  assert.match(hero, /const menu = typeof renderFactorySlot === 'function'\s*\? renderFactorySlot\('workspace\.picker', \{\s*open: pane === 'project',\s*anchorRef: projectAnchor,\s*selectedId,\s*onPick: choose,\s*onClose: closeNativeProject\s*\}, \{ fallback: fallbackMenu \}\)\s*: fallbackMenu;/);
  assert.equal(hero.match(/renderFactorySlot\('workspace\.picker'/g)?.length, 1, 'the single unkeyed factory call stays mounted independently of pane');
  assert.match(hero, /ref:\s*moreAnchor[\s\S]*?'aria-label':\s*'更多设置'[\s\S]*?'aria-haspopup':\s*'dialog'/);
  assert.match(hero, /pane === 'more' && h\(HeroMorePanel, \{/);
  assert.doesNotMatch(hero, /'aria-label':\s*'更多项目'|此计算机/);
});

test('hero workspace recognizes only the expanded Forge trigger and its linked native portal', async () => {
  const { isInsideHeroForgePortal } = await loadClientExports('isInsideHeroForgePortal: typeof isInsideHeroForgePortal === "function" && isInsideHeroForgePortal');
  assert.equal(typeof isInsideHeroForgePortal, 'function', 'bundle includes scoped Forge portal ownership');
  const body = { children: [] };
  const node = (parentElement, style = {}, attributes = {}) => ({
    parentElement, style: { getPropertyValue: () => '', ...style },
    hasAttribute: key => Object.hasOwn(attributes, key), getAttribute: key => attributes[key] ?? null
  });
  const forge = node(null);
  const anchor = node(forge, { anchorName: '--dsh-menu-trigger-r25' });
  let trigger = node(anchor);
  forge.querySelector = selector => selector.includes('[aria-expanded="true"]') ? trigger : null;
  const menu = node(body, { positionAnchor: '--dsh-menu-trigger-r25', getPropertyValue: () => '--dsh-menu-r26' }, { 'data-menu-material': '', role: 'menu' });
  const backing = node(body, { getPropertyValue: () => '--dsh-menu-r26' }, { 'data-menu-backing': '' });
  const otherMenu = node(body, { positionAnchor: '--dsh-menu-trigger-r99', getPropertyValue: () => '--dsh-menu-r99' }, { 'data-menu-material': '', role: 'menu' });
  const otherBacking = node(body, { getPropertyValue: () => '--dsh-menu-r99' }, { 'data-menu-backing': '' });
  body.children = [otherMenu, otherBacking, menu, backing];

  assert.equal(isInsideHeroForgePortal(node(menu), forge, body), true);
  assert.equal(isInsideHeroForgePortal(backing, forge, body), true);
  assert.equal(isInsideHeroForgePortal(node(otherMenu), forge, body), false);
  assert.equal(isInsideHeroForgePortal(otherBacking, forge, body), false);
  body.children.push(node(body, { positionAnchor: '--dsh-menu-trigger-r25' }, { 'data-menu-material': '', role: 'menu' }));
  assert.equal(isInsideHeroForgePortal(menu, forge, body), false, 'an ambiguous match never claims ownership');
  body.children.pop();
  trigger = null;
  assert.equal(isInsideHeroForgePortal(menu, forge, body), false);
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

test('Option distinguishes commands from both boolean selection states', async () => {
  const { Option } = await loadClientExports('Option');
  assert.equal(Option({ title: '编辑' }).props.role, 'menuitem');
  assert.equal(Option({ title: '编辑' }).props['aria-checked'], undefined);
  for (const selected of [false, true]) {
    const { props } = Option({ title: 'Model', selected });
    assert.equal(props.role, 'menuitemradio');
    assert.equal(props['aria-checked'], selected);
  }
});

function sidebarNativeMenuFixture(store, calls, kinds) {
  const standard = {
    session: { id: 'session.id/copy', label: '复制会话 ID' },
    sessionHeader: { id: 'session-log-download.export/copy', label: '复制为 Markdown' },
    directory: { id: 'open-in-app.directory/copyPath', label: '复制工作目录' },
    workspace: { id: 'open-in-app.workspace/reveal', label: '在文件资源管理器中显示' }
  };
  const access = new Map();
  const permission = (kind, id, endpoint) => {
    const key = JSON.stringify([kind, id, endpoint]);
    if (!access.has(key)) access.set(key, store(true));
    return access.get(key);
  };
  const defer = new Set();
  const occurrences = new Map();
  const contextMenus = {
    registeredKinds: store(kinds),
    open: () => { calls.nativeMenuOpens++; },
    resolve(target) {
      const token = calls.nativeMenuTargets.push(target);
      const entry = standard[target.kind];
      const neighbors = target.kind === 'sessionHeader'
        ? [{ id: 'session-log-download.export/download', label: '下载 Markdown' }]
        : target.kind === 'directory' ? [{ id: 'open-in-app.directory/reveal', label: '显示目录' }] : [];
      const entries = (contextMenus.registeredKinds?.getSnapshot() ?? kinds).includes(target.kind) && entry ? [entry, ...neighbors] : [];
      const source = store(defer.has(target.kind) ? [] : entries);
      let finish, fail;
      const ready = defer.delete(target.kind) ? new Promise((resolve, reject) => { finish = resolve; fail = reject; }) : Promise.resolve();
      occurrences.set(token, {
        publish: state => {
          source.set(state === 'withdrawn' || state === 'failed' ? []
            : state === 'disabled' && entry ? [{ ...entry, disabled: true }] : entries);
          if (state === 'failed') fail?.(new Error('宿主目录加载失败'));
          else finish?.();
        }
      });
      let live = true;
      const dispose = () => {
        if (!live) return;
        live = false;
        calls.nativeMenuDisposals.push(token);
        source.set([]);
      };
      return {
        source: {
          getSnapshot: source.getSnapshot,
          subscribe(update) {
            const detach = source.subscribe(update);
            return () => { detach(); calls.nativeMenuDetaches.push(token); };
          }
        },
        ready,
        select(id) {
          if (!live || !source.getSnapshot().some(item => item.id === id && !item.disabled && item.children === undefined)) return;
          calls.nativeMenuSelections.push({ target, actionId: id });
          dispose();
        },
        dispose
      };
    }
  };
  return {
    get: name => name === 'contextMenus' ? contextMenus : name === 'remoteAccess' ? { source: permission } : undefined,
    setAccess: (kind, id, endpoint, allowed) => permission(kind, id, endpoint).set(allowed),
    defer: kind => defer.add(kind),
    setKinds: kinds => contextMenus.registeredKinds.set(kinds),
    hideKinds: () => { delete contextMenus.registeredKinds; },
    publish: (token, state) => occurrences.get(token).publish(state)
  };
}

function readHostThemeSheets(asar) {
  const styles = 'dsh/node_modules/@deepseek-ai/dsh-client-ui-theme/src/styles/';
  return ['base', 'corner-shape', 'design-platform', 'focus', 'onboarding', 'scrollbar', 'gradient-shadow-text', 'shiki']
    .map(name => asar.read(styles + name + '.css').toString('utf8')).join('\n');
}

async function clientComponentFixture(t, expose, bootScript) {
  const fixtureHost = createDsh03Host(asarPath, { packages: ['@deepseek-ai/dsh-client-ui-primitives'] });
  let browser, routes;
  t.after(async () => { try { await browser?.close(); } finally { routes?.clear(); fixtureHost.close(); } });

  const bundle = (await readFile(new URL('../lib/client.js', import.meta.url), 'utf8'))
    .replace('    return module.exports;', `module.exports.fixture = { ${expose} }; return module.exports;`);
  const html = `<!doctype html><html><head><meta charset="utf-8"><link rel="icon" href="data:,"><link rel="stylesheet" href="/host.css"></head><body data-dsh-codex-style="fixture" style="margin:0;background:#181818;color:#eee;font:14px/24px 'Segoe UI',sans-serif"><div id="fixture" style="padding:40px"></div><script type="module">
import '/host.js';
await import('/plugin.js');
const React=fixtureModules.react,h=React.createElement,P=fixtureModules['@anthony/dsh-codex-style'].fixture;
${bootScript}
</script></body></html>`;
  routes = new Map(fixtureHost.routes);
  routes.set('/', ['text/html', html]);
  routes.set('/plugin.js', ['text/javascript', bundle]);
  browser = await chromium.launch({ executablePath: browserPath, headless: true, args: ['--no-proxy-server'] });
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
  await page.goto('http://client-component.fixture/');
  try { await page.waitForFunction(() => window.ready === true); }
  catch (error) {
    throw new Error(`client component fixture did not boot: ${error.message}; page errors: ${errors.join(' | ') || 'none'}; console errors: ${consoleErrors.join(' | ') || 'none'}; failed requests: ${failedRequests.join(' | ') || 'none'}`);
  }
  return { page, errors, consoleErrors, failedRequests };
}

test('native Session panel entry delegates to host toggle, blocks overlay outside-dismiss and bridges focus', { skip: modelPickerBrowserSkip }, async t => {
  const { page, errors, consoleErrors, failedRequests } = await clientComponentFixture(t,
    'makeNativeSessionPanelEntry', String.raw`
const mounted = { getSnapshot: () => 'a', subscribe: () => () => {} };
const Entry = P.makeNativeSessionPanelEntry({ sidebarRight: { mounted } });
let outsidePointerDowns = 0;
document.addEventListener('pointerdown', event => {
  if (!event.target?.closest?.('#native-toggle')) outsidePointerDowns += 1;
});
function Harness() {
  const [expanded, setExpanded] = React.useState(false);
  const [showToggle, setShowToggle] = React.useState(true);
  const clicks = React.useRef(0);
  window.__nativeEntry = {
    get clicks() { return clicks.current; },
    get outsidePointerDowns() { return outsidePointerDowns; },
    removeToggle() { setShowToggle(false); },
    focusToggle() { document.getElementById('native-toggle')?.focus(); }
  };
  return h('header', { id: 'head', 'data-window-drag': '' },
    h('div', { 'data-conversation-header-leading': '' }),
    h('div', { 'data-slot': 'conversation.session.header.utilities' },
      showToggle && h('button', {
        id: 'native-toggle', 'data-session-panel-toggle': '',
        'aria-expanded': expanded,
        'aria-controls': expanded ? 'native-panel' : undefined,
        'aria-label': 'Session panel',
        onClick: () => { clicks.current += 1; setExpanded(value => !value); }
      }, 'host'),
      h(Entry, { sessionId: 'a' })
    ),
    h('div', { id: 'view-row', 'data-dsc-header-view-row': '' },
      h('div', { 'data-conversation-tabs': '' }, h('button', { role: 'tab', 'aria-selected': true }, '对话')))
  );
}
fixtureModules['react-dom/client'].createRoot(document.getElementById('fixture')).render(h(Harness));
window.ready = true;
`);
  await page.waitForSelector('[data-dsc-session-panel-trigger]');
  await page.click('[data-dsc-session-panel-trigger]');
  assert.equal(await page.evaluate(() => window.__nativeEntry.clicks), 1);
  await page.waitForFunction(() => {
    const trigger = document.querySelector('[data-dsc-session-panel-trigger]');
    return trigger?.getAttribute('aria-expanded') === 'true' &&
      trigger?.getAttribute('aria-controls') === 'native-panel';
  });
  assert.equal(await page.evaluate(() => window.__nativeEntry.outsidePointerDowns), 0,
    'pointerdown must not reach document overlay dismissal before toggle click');
  await page.evaluate(() => window.__nativeEntry.focusToggle());
  await page.waitForFunction(() =>
    document.activeElement?.hasAttribute('data-dsc-session-panel-trigger'));
  await page.evaluate(() => window.__nativeEntry.removeToggle());
  await page.waitForSelector('[data-dsc-session-panel-trigger]', { state: 'detached' });
  assert.deepEqual([...errors, ...consoleErrors, ...failedRequests], []);
});

test('first-level navigation keeps pinned destinations and moves secondary entries into More', async () => {
  const { buildSidebarNavigation } = await loadClientExports('buildSidebarNavigation');
  const panels = [
    { id: 'plugins', order: 0, label: '插件', available: true },
    { id: 'schedules', order: 10, label: '自动化任务', available: true },
    { id: 'review', order: 20, label: '代码评审', available: true }
  ];
  const actions = [{ options: { id: 'entry-customization' } }];
  const model = buildSidebarNavigation(
    { activePanelId: 'schedules' }, panels,
    { available: true, unpinned: ['review'] }, actions, true
  );
  assert.deepEqual(model.primaryRows.map(row => row.id), ['plugins', 'schedules']);
  assert.deepEqual(model.unpinnedRows.map(row => row.id), ['review']);
  assert.deepEqual(model.moreRows.map(row => row.id), ['review', 'codex-style-skills']);
  assert.equal(model.activePanelId, 'schedules');
  assert.equal(model.hasMore, true);
  assert.equal(model.canPin, true);
  const noPins = buildSidebarNavigation(
    { activePanelId: null }, panels,
    { available: false, unpinned: [] }, actions, false
  );
  assert.deepEqual(noPins.primaryRows.map(row => row.id), ['plugins', 'schedules', 'review']);
  assert.equal(noPins.unpinnedRows.length, 0);
  assert.equal(noPins.moreRows.length, 0);
  assert.equal(noPins.hasMore, true);
});

test('fitSideMenuPosition aligns the first menu item with the trigger row and clamps to viewport', async () => {
  const { fitSideMenuPosition } = await loadClientExports('fitSideMenuPosition');
  const side = { left: 0, right: 352, top: 0, bottom: 800 };
  const box = { left: 8, top: 150, right: 328, bottom: 182, height: 32 };
  const aligned = fitSideMenuPosition({
    box, side, width: 184, height: 220, vw: 1280, vh: 800,
    placement: 'right-start', gap: 4, anchorGap: 9,
    alignFirstItem: true, firstItemHeight: 36, panelPaddingTop: 8
  });
  assert.equal(aligned.position, 'fixed');
  assert.equal(aligned.left, 356);
  assert.equal(aligned.top, 140);
  assert.equal(aligned.width, 184);
  const clamped = fitSideMenuPosition({
    box: { ...box, top: 12 }, side, width: 184, height: 220, vw: 1280, vh: 800,
    placement: 'right-start', gap: 4, anchorGap: 9,
    alignFirstItem: true, firstItemHeight: 36, panelPaddingTop: 8
  });
  assert.equal(clamped.top, 8);
});

test('More secondary menu sits beside the sidebar, aligns its first item and keeps pin actions local',
  { skip: modelPickerBrowserSkip }, async t => {
  const { page, errors, consoleErrors, failedRequests } = await clientComponentFixture(t,
    'SidebarMoreMenu, CSS_TEXT', `
document.body.setAttribute('data-dsc-color-scheme', 'light');
const style = document.createElement('style'); style.textContent = P.CSS_TEXT; document.head.append(style);
document.getElementById('fixture').style.cssText = 'position:relative;width:900px;height:760px';
window.__calls = [];
function Harness() {
  const [open, setOpen] = React.useState(true);
  const sideRef = React.useRef(null);
  const anchorRef = React.useRef(null);
  const rows = [
    { id: 'review', label: '代码评审', pinnable: true },
    { id: 'codex-style-skills', label: '技能', pinnable: false, skills: true }
  ];
  return h('div', null,
    h('aside', { ref: sideRef, id: 'side', style: { position: 'fixed', left: 0, top: 0, width: 352, height: 760, background: '#fcfcfc' } }),
    h('button', {
      ref: anchorRef, id: 'more-anchor',
      style: { position: 'fixed', left: 8, top: 150, width: 320, height: 32 },
      'aria-haspopup': 'menu', 'aria-expanded': open, onClick: () => setOpen(value => !value)
    }, '更多'),
    open && h(P.SidebarMoreMenu, {
      id: 'fixture-more-menu', anchor: anchorRef, sideAlignRef: sideRef, rows, hasCustomization: true,
      onClose: () => setOpen(false),
      onSelect: id => window.__calls.push(['select', id]),
      onPin: (id, pinned) => window.__calls.push(['pin', id, pinned]),
      onBrowsePlugins: () => window.__calls.push(['browse']),
      onCreatePlugin: () => window.__calls.push(['create'])
    }));
}
fixtureModules['react-dom/client'].createRoot(document.getElementById('fixture')).render(h(Harness));
window.ready = true;
`);
  await page.waitForSelector('.dsc-sidebar-secondary-menu');
  const geometry = await page.evaluate(() => {
    const side = document.getElementById('side').getBoundingClientRect();
    const anchor = document.getElementById('more-anchor').getBoundingClientRect();
    const menu = document.querySelector('.dsc-sidebar-secondary-menu').getBoundingClientRect();
    const first = document.querySelector('.dsc-sidebar-secondary-menu [role="menuitem"]').getBoundingClientRect();
    const style = getComputedStyle(document.querySelector('.dsc-sidebar-secondary-menu'));
    return { side, anchor, menu, first, paddingTop: parseFloat(style.paddingTop) };
  });
  assert.ok(Math.abs(geometry.menu.left - (geometry.side.right + 4)) <= 1);
  assert.ok(Math.abs(geometry.menu.top -
    (geometry.anchor.top + geometry.anchor.height / 2 - geometry.paddingTop - geometry.first.height / 2)) <= 1);
  assert.ok(Math.abs(geometry.first.height - 36) <= 1);
  await page.locator('.dsc-sidebar-secondary-menu__pin').click();
  assert.deepEqual(await page.evaluate(() => window.__calls), [['pin', 'review', true]]);
  assert.equal(await page.locator('.dsc-sidebar-secondary-menu').count(), 1);
  await page.keyboard.press('Escape');
  await page.waitForSelector('.dsc-sidebar-secondary-menu', { state: 'detached' });
  assert.equal(await page.evaluate(() => document.activeElement?.id), 'more-anchor');
  await page.click('#more-anchor');
  await page.waitForSelector('.dsc-sidebar-secondary-menu');
  await page.locator('.dsc-sidebar-secondary-menu__item').first().click();
  assert.deepEqual(await page.evaluate(() => window.__calls), [['pin', 'review', true], ['select', 'review']]);
  assert.deepEqual([...errors, ...consoleErrors, ...failedRequests], []);
});

test('closed notification panel does not subscribe to the full items store', { skip: modelPickerBrowserSkip }, async t => {
  const { page, errors, consoleErrors, failedRequests } = await clientComponentFixture(t,
    'createDerivedSource, notificationUnreadCount, NotificationPanelSeat', `
const makeStore = value => {
  const listeners = new Set();
  return {
    value,
    subscribeCalls: 0,
    unsubscribeCalls: 0,
    getSnapshot() { return this.value; },
    subscribe(listener) {
      this.subscribeCalls += 1;
      listeners.add(listener);
      return () => { this.unsubscribeCalls += 1; listeners.delete(listener); };
    },
    set(next) { this.value = next; for (const listener of [...listeners]) listener(); },
    listenerCount: () => listeners.size
  };
};
const items = makeStore({ status: 'ready', items: [] });
const actions = makeStore(new Map());
const allRead = makeStore({ pending: false, error: '' });
const history = makeStore(undefined);
const unread = P.createDerivedSource(items, P.notificationUnreadCount);
const sessions = makeStore({ phase: 'ready', ids: [], byId: {} });
const workspaces = makeStore({ phase: 'ready', items: [], pinnedSessionIds: [] });
const source = { store: items, actions, allRead, history, markAllRead() {} };
const ctx = { sessions: { list: sessions }, workspaces: { list: workspaces }, uiWorkspace: {} };
window.__items = items;
function App() {
  const [open, setOpen] = React.useState(false);
  const count = React.useSyncExternalStore(unread.subscribe, unread.getSnapshot, unread.getSnapshot);
  const anchor = React.useRef(null);
  const panel = React.useRef(null);
  window.__setPanelOpen = setOpen;
  window.__setItems = next => items.set({ status: 'ready', items: next });
  return h('div', null,
    h('button', { id: 'bell', ref: anchor, onClick: () => setOpen(value => !value) }, '通知'),
    h('span', { id: 'unread' }, String(count)),
    open && h(P.NotificationPanelSeat, {
      source, store: items, ctx, anchor, panelRef: panel, id: 'notification-fixture',
      onClose: () => setOpen(false), anchorRevision: 0, canReadHistory: false
    }));
}
fixtureModules['react-dom/client'].createRoot(document.getElementById('fixture')).render(h(App));
window.ready=true;
`);
  await page.waitForFunction(() => window.__setPanelOpen && window.__items && document.querySelector('#bell'));
  assert.deepEqual(errors, [], 'notification fixture has no page errors');
  assert.deepEqual(consoleErrors, [], 'notification fixture has no console errors');
  assert.deepEqual(failedRequests, [], 'notification fixture has no failed requests');
  const closed = await page.evaluate(() => ({
    listeners: window.__items ? window.__items.listenerCount() : undefined,
    subscribeCalls: window.__items ? window.__items.subscribeCalls : undefined,
    unsubscribeCalls: window.__items ? window.__items.unsubscribeCalls : undefined,
    text: document.querySelector('#unread')?.textContent
  }));
  assert.equal(closed.listeners, 1, 'only the unread-count path subscribes while the panel is closed');
  assert.equal(closed.text, '0');
  await page.evaluate(() => window.__setItems([{ id: 'a', sessionId: 's', kind: 'other', time: 1, read: false }]));
  await page.waitForFunction(() => document.querySelector('#unread')?.textContent === '1');
  const afterUnread = await page.evaluate(() => ({
    listeners: window.__items.listenerCount(),
    subscribeCalls: window.__items.subscribeCalls,
    unsubscribeCalls: window.__items.unsubscribeCalls
  }));
  assert.equal(afterUnread.listeners, 1, 'a closed panel keeps only the unread-count subscription');
  await page.click('#bell');
  await page.waitForFunction(() => document.querySelector('#notification-fixture'));
  const opened = await page.evaluate(() => ({
    listeners: window.__items.listenerCount(),
    subscribeCalls: window.__items.subscribeCalls,
    unsubscribeCalls: window.__items.unsubscribeCalls
  }));
  assert.equal(opened.listeners, 2, 'opening the panel adds one full-store subscription');
  assert.ok(opened.subscribeCalls > closed.subscribeCalls, 'opening the panel subscribes to the full items store');
  await page.click('#bell');
  await page.waitForFunction(() => !document.querySelector('#notification-fixture'));
  await page.waitForFunction(() => window.__items.listenerCount() === 1);
  const closedAgain = await page.evaluate(() => ({
    listeners: window.__items.listenerCount(),
    subscribeCalls: window.__items.subscribeCalls,
    unsubscribeCalls: window.__items.unsubscribeCalls
  }));
  assert.equal(closedAgain.listeners, 1, 'closing the panel releases only its full-store subscription');
  assert.ok(closedAgain.unsubscribeCalls > opened.unsubscribeCalls,
    'closing the panel unsubscribes from the full items store');
});

test('sidebar row status renders independently per session', { skip: modelPickerBrowserSkip }, async t => {
  const { page, errors, consoleErrors, failedRequests } = await clientComponentFixture(t,
    'SessionRowStatus', `
const status = (() => {
  let value = new Map([
    ['a', { running: false }],
    ['b', { running: false }],
    ['c', { running: false }]
  ]);
  const listeners = new Set();
  return {
    getSnapshot: () => value,
    subscribe(listener) { listeners.add(listener); return () => listeners.delete(listener); },
    set(next) { value = next; for (const listener of [...listeners]) listener(); }
  };
})();
const counts = { a: 0, b: 0, c: 0 };
function Row({ id }) {
  return h(P.SessionRowStatus, {
    source: status,
    sessionId: id,
    active: true,
    render: state => {
      counts[id] += 1;
      return h('span', { 'data-row': id }, state?.pendingInteraction ? 'pending' : state?.running ? 'running' : 'idle');
    }
  });
}
function App() {
  return h('div', null, ['a', 'b', 'c'].map(id => h(Row, { key: id, id })), h(Row, { id: 'b' }));
}
fixtureModules['react-dom/client'].createRoot(document.getElementById('fixture')).render(h(App));
window.__counts = counts;
window.__setStatus = (id, value) => {
  const next = id === null ? structuredClone(status.getSnapshot()) : new Map(status.getSnapshot());
  if (id !== null) {
    if (value === null) next.delete(id);
    else next.set(id, value);
  }
  status.set(next);
};
window.ready=true;
`);
  await page.waitForFunction(() => window.__counts && document.querySelectorAll('[data-row]').length === 4);
  const before = await page.evaluate(() => ({ ...window.__counts }));
  assert.deepEqual(errors, [], 'row-status fixture has no page errors');
  assert.deepEqual(consoleErrors, [], 'row-status fixture has no console errors');
  assert.deepEqual(failedRequests, [], 'row-status fixture has no failed requests');
  await page.evaluate(() => window.__setStatus('b', { running: true }));
  await page.waitForFunction(before => window.__counts.b > before.b, before);
  const after = await page.evaluate(() => ({ ...window.__counts }));
  assert.equal(after.a, before.a, 'unrelated rows must not re-render');
  assert.equal(after.c, before.c, 'unrelated rows must not re-render');
  assert.ok(after.b > before.b, 'the changed row must re-render through its real render prop');
  const copies = page.locator('[data-row="b"]');
  assert.deepEqual(await copies.allTextContents(), ['running', 'running']);
  for (const [id, state, expected] of [
    [null, null, 'running'],
    ['b', { running: true, pendingInteraction: {} }, 'pending'],
    [null, null, 'pending'],
    ['b', null, 'idle'],
    ['b', { running: true }, 'running']
  ]) {
    await page.evaluate(async ([id, state]) => {
      window.__setStatus(id, state);
      await new Promise(requestAnimationFrame);
    }, [id, state]);
    assert.deepEqual(await copies.allTextContents(), [expected, expected]);
  }
  assert.deepEqual([...errors, ...consoleErrors, ...failedRequests], []);
});

async function workspaceOverlayFixture(t, { showArchiveSettings = false, withHostCorners = false, withHostTheme = false, withPermission = false, mountWindow = null, hostWindows = {}, nativeMenuTargets, initialActive = true, auditTitleObservers = false, sourceArchiveHelper = false } = {}) {
  const packageId = name => '@deepseek-ai/dsh-client-ui-' + name;
  const fixtureHost = createDsh03Host(asarPath, {
    packages: [packageId('primitives'), packageId('workspace'), ...Object.keys(hostWindows).map(packageId)],
    expose: {
      ...Object.fromEntries(Object.entries(hostWindows).map(([name, symbols]) => [packageId(name), symbols])),
      ...(mountWindow ? { [packageId('renderer')]: 'createDocumentPortal,bindDocumentViewport' } : {}),
    },
  });
  let browser, routes;
  t.after(async () => { try { await browser?.close(); } finally { routes?.clear(); fixtureHost.close(); } });
  routes = new Map(fixtureHost.routes);
  const releaseVersion = fixtureHost.hostVersion;
  if (withHostTheme || withHostCorners) {
    const asar = openModelPickerAsar(asarPath);
    try {
      if (withHostTheme) routes.set('/host-theme.css', ['text/css', readHostThemeSheets(asar)]);
      else routes.set('/host-corners.css', ['text/css', asar.read('dsh/node_modules/@deepseek-ai/dsh-client-ui-theme/src/styles/corner-shape.css')]);
    } finally { asar.close(); }
  }

  let bundle = (await readFile(new URL('../lib/client.js', import.meta.url), 'utf8'))
    .replace('    return module.exports;', 'module.exports.fixture = { makeWorkspaceTree, CSS_TEXT, createArchiveFlow, createArchiveNotice, ArchiveNotice, ArchiveConfirmation, ArchiveSettingsSection, useWorkspaceView, useArchiveVisibility, makePermissionPicker, SkillsDetail, ImageAnnotationViewer, SKILLS_CSS_TEXT, IMAGE_ANNOTATIONS_CSS_TEXT, mountCodexTheme }; return module.exports;');
  if (sourceArchiveHelper) {
    const source = await readFile(new URL('../src/client.js', import.meta.url), 'utf8');
    const helperBlock = text => text.match(/function hasBlockingArchiveWindow\(doc, ownPanel\) \{[\s\S]*?(?=\n\nfunction restoreArchiveFocus)/)?.[0];
    const sourceHelper = helperBlock(source), bundleHelper = helperBlock(bundle);
    assert.ok(sourceHelper && bundleHelper, 'archive helper source replacement seam must remain discoverable');
    bundle = bundle.replace(bundleHelper, sourceHelper);
  }
  routes.set('/plugin.js', ['text/javascript', bundle]);
  const titleAuditScript = auditTitleObservers ? `<script>
window.__titleAudit={observers:0,targets:0,disconnects:0};
(()=>{const Native=window.ResizeObserver;window.ResizeObserver=class extends Native{
  constructor(callback){super(callback);this.titleObserver=false;}
  observe(target,options){if(target instanceof Element&&(target.matches('.dsc-thread-title')||target.matches('.dsc-thread-title-text'))){if(!this.titleObserver){this.titleObserver=true;window.__titleAudit.observers+=1;}window.__titleAudit.targets+=1;}return super.observe(target,options);}
  disconnect(){if(this.titleObserver)window.__titleAudit.disconnects+=1;return super.disconnect();}
};})();
</script>` : '';
  routes.set('/', ['text/html', `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><link rel="icon" href="data:,"><link rel="stylesheet" href="/host.css">${withHostTheme ? '<link rel="stylesheet" href="/host-theme.css">' : withHostCorners ? '<link rel="stylesheet" href="/host-corners.css">' : ''}</head><body data-dsh-codex-style="fixture" data-dsc-color-scheme="light" style="margin:0"><div id="fixture" style="width:min(320px, 100vw); margin-top:40px"></div>${titleAuditScript}<script type="module">
import '/host.js';
const hostWindowModules=new Map(${JSON.stringify(Object.keys(hostWindows))}.map(name=>{
  const id='@deepseek-ai/dsh-client-ui-'+name;return [id,fixtureModules[id]];
}));
await import('/plugin.js');
const plugin=fixtureModules['@anthony/dsh-codex-style'];
const React=fixtureModules.react,h=React.createElement;
const {makeWorkspaceTree,CSS_TEXT,createArchiveFlow,createArchiveNotice,ArchiveNotice,ArchiveConfirmation,ArchiveSettingsSection,useWorkspaceView,useArchiveVisibility,makePermissionPicker}=plugin.fixture;
const style=document.createElement('style');style.textContent=CSS_TEXT;document.head.append(style);
const store=value=>{
  const listeners=new Set();
  return {getSnapshot:()=>value,subscribe:listener=>{listeners.add(listener);return ()=>listeners.delete(listener);},
    set:next=>{value=next;for(const listener of listeners)listener();}};
};
const a={workspaceId:'a',title:'项目 A',sessionIds:[]};
const b={workspaceId:'b',title:'项目 B，带非常长的中文名称'.repeat(4),path:'C:/test/project-b/'+'a-long-path/'.repeat(12),sessionIds:['s1','s2']};
const catalog=store({phase:'ready',ids:['s1','s2'],byId:{
  s1:{id:'s1',title:'会话摘要 Alpha',updatedAt:Date.now()-100,retainedBy:{mainView:1}},
  s2:{id:'s2',title:'会话摘要 Beta',cwd:'C:/test/session-beta',updatedAt:Date.now()-200}
}});
const calls=window.calls={reveal:[],order:[],delete:[],rename:[],archive:[],unarchive:[],fork:[],pins:[],openSession:[],nativeMenuTargets:[],nativeMenuSelections:[],nativeMenuDisposals:[],nativeMenuDetaches:[],nativeMenuOpens:0,permission:[]};
const nativeKinds=${JSON.stringify(nativeMenuTargets ?? null)};
const nativeMenus=nativeKinds && (${sidebarNativeMenuFixture.toString()})(store,calls,nativeKinds);
const resetListeners=new Set();
const workspaces=store({phase:'ready',items:[a,b],archivedSessionIds:[],pinnedSessionIds:[]});
const pendingDeletes=[];
const archiveFallback=store(undefined);
const view=store({archivedFilter:'default'});
const nativeView={locale:'workspace',children:{'sidebar.workspaces.directoryFlow':{}},store:{create:()=>({
  ...view,actions:{setArchivedFilter:archivedFilter=>view.set({archivedFilter})}
})}};
const ctx={
  get:nativeMenus?.get,
  on:(name,listener)=>{if(name==='connection/reset') resetListeners.add(listener); return ()=>resetListeners.delete(listener);},
  slots:{entries:name=>name==='sidebar.workspaces'?[nativeView]:[],subscribe:()=>()=>{},getVersion:()=>0},
  sessions:{list:catalog},uiSession:{sessionStatus:store(new Map([['s1',{pendingInteraction:true}]]))},
  layout:{panelInfo:store({activePanelId:null})},locale:store({active:'zh'}),
  workspaces:{list:workspaces,insertBefore:async (...args)=>calls.order.push(args),
    rename:async (...args)=>calls.rename.push(args),
    delete:id=>{
      calls.delete.push(id);
      return new Promise((resolve,reject)=>pendingDeletes.push((result,rejection)=>{
        if(rejection){reject(new Error(rejection));return;}
        if(result.ok){
          const snapshot=workspaces.getSnapshot();
          workspaces.set({...snapshot,items:snapshot.items.filter(item=>item.workspaceId!==id)});
        }
        resolve(result);
      }));
    }},
  remote:{session:{openWorkspacePath:async args=>{calls.reveal.push(args);return {ok:true};}}}
};
let archiveActivity=[{kind:'subagent',items:[{id:'child'}]}], deferRefusal=false, releaseRefusal;
const pendingArchives=[];
const archiveFromElsewhere=id=>{
  const snapshot=workspaces.getSnapshot();
  workspaces.set({...snapshot,archivedSessionIds:[...new Set([...snapshot.archivedSessionIds,id])]});
};
ctx.uiWorkspace={
  forkSession:id=>calls.fork.push(id),
  openSession:id=>calls.openSession.push(id),
  pinSession(id){
    calls.pins.push(['pin',id]);
    const state=workspaces.getSnapshot();
    workspaces.set({...state,pinnedSessionIds:[...state.pinnedSessionIds,id]});
  },
  unpinSession(id){
    calls.pins.push(['unpin',id]);
    const state=workspaces.getSnapshot();
    workspaces.set({...state,pinnedSessionIds:state.pinnedSessionIds.filter(value=>value!==id)});
  },
  async archiveSession(id,options){
    calls.archive.push([id,options?.stopActivity===true]);
    const activity=archiveActivity;
    if (!options?.stopActivity && activity.length){
      if (deferRefusal){
        deferRefusal=false;
        await new Promise(resolve=>{releaseRefusal=resolve;});
      }
      throw Object.assign(new Error('workspace session archive failed'),{
        rpcError:{code:'workspace/session-active',details:{sessionId:id,activity}}
      });
    }
    if (options?.stopActivity) await new Promise((resolve,reject)=>pendingArchives.push({resolve,reject}));
    archiveFromElsewhere(id);
  },
  async unarchiveSession(id){
    calls.unarchive.push(id);
    const snapshot=workspaces.getSnapshot();
    workspaces.set({...snapshot,archivedSessionIds:snapshot.archivedSessionIds.filter(value=>value!==id)});
  }
};
const notice=createArchiveNotice(id=>ctx.uiWorkspace.unarchiveSession(id));
const archive=createArchiveFlow(ctx,notice);
const permissions=store({revision:1,value:{options:[
  {value:'workspace-write'}, {value:'auto'}, {value:'danger-full-access'}
]}});
const permissionProjection=()=>({currentValue:'workspace-write'});
ctx.sessions.binding=id=>({session:{command:async command=>{
  calls.permission.push([id,command]);return {ok:true,value:{matched:true}};
}}});
const PermissionPicker=makePermissionPicker(ctx,{store:permissions},()=>archive.confirmation.getSnapshot()!=null);
const completions=store(new Set());
const WorkspaceTree=makeWorkspaceTree(ctx,completions,archive);
function FixtureTree({active}){
  const {mode:archivedFilter}=useArchiveVisibility(useWorkspaceView(ctx),archiveFallback);
  return h(WorkspaceTree,{active,archivedFilter});
}
const root=fixtureModules['react-dom/client'].createRoot(document.getElementById('fixture'));
window.overlayFixture={ctx, a, b, nativeMenus,
  setArchivedFilter:archivedFilter=>view.set({archivedFilter}),
  setCwd:(id,cwd)=>{const state=catalog.getSnapshot();catalog.set({...state,byId:{...state.byId,[id]:{...state.byId[id],cwd}}});},
  setStatus:(sessionId,status)=>{
    const current=ctx.uiSession.sessionStatus.getSnapshot();
    ctx.uiSession.sessionStatus.set(new Map(current).set(sessionId,status));
  },
  resetConnection:()=>{archive.reset();for(const listener of resetListeners) listener();},
  finishDelete:result=>pendingDeletes.shift()(result), rejectDelete:message=>pendingDeletes.shift()(null,message),
  updateWorkspaceItems:items=>workspaces.set({...workspaces.getSnapshot(),items}),
  replaceCatalog:catalog.set,
  setCompletions:ids=>completions.set(new Set(ids)),
  setArchiveActivity:activity=>{archiveActivity=activity;}, archiveFromElsewhere,
  deferArchiveRefusal:()=>{deferRefusal=true;}, releaseArchiveRefusal:()=>{releaseRefusal();releaseRefusal=undefined;},
  archivePending:()=>archive.confirmation.getSnapshot()?.sessionId, resetArchive:archive.reset,
  finishArchive:()=>pendingArchives.shift().resolve(),
  failArchive:()=>pendingArchives.shift().reject(new Error('carrier disconnected')),
  render:(active,showTree=true)=>root.render(h(React.Fragment,null,
    h('div',{className:'dsc-window-sidebar-toggle'},h('button',{type:'button'},'切换侧栏')),
    showTree && h(FixtureTree,{active}),
    ${withPermission} && h('div',{style:{position:'fixed',inset:'8px 12px auto auto'}},
      h(PermissionPicker,{sessionId:'s1',useProjection:permissionProjection})),
    ${showArchiveSettings} && h('article',{style:{position:'absolute',inset:'32px 24px auto 380px'}},h(ArchiveSettingsSection,{ctx,archiveFallback})),
    h(ArchiveNotice,{notice}),
    h(ArchiveConfirmation,{archive,locale:ctx.locale,workspaces}))),
  unmountTree:()=>overlayFixture.render(true,false),
  unmount:()=>{archive.dispose();notice.dispose();root.unmount();}};
if (${Boolean(mountWindow)}) await (${mountWindow?.toString() ?? '() => {}'})(React, plugin.fixture, root, {
  style, archive, mountTheme: (${mountFixtureWindowTheme.toString()}), releaseVersion: ${JSON.stringify(releaseVersion)},
  pick: name => hostWindowModules.get('@deepseek-ai/dsh-client-ui-'+name)?.fixture,
  archiveUI: h(ArchiveConfirmation,{archive,locale:ctx.locale,workspaces})
});
else overlayFixture.render(${initialActive});
</script></body></html>`]);

  browser = await chromium.launch({ executablePath: browserPath, headless: true, args: ['--no-proxy-server'] });
  const page = await browser.newPage({ viewport: { width: 900, height: 640 }, reducedMotion: 'reduce' });
  page.setDefaultTimeout(5000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.route('**/*', route => {
    const item = routes.get(new URL(route.request().url()).pathname);
    if (!item) return route.fulfill({ status: 404, body: 'not found' });
    return route.fulfill({ status: 200, contentType: item[0], body: item[1] });
  });
  await page.goto('http://workspace-overlays.fixture/');
  const project = title => page.locator('.dsc-project').filter({ hasText: title });
  const trigger = title => project(title).getByRole('button', { name: '项目菜单', exact: true });
  try { await (mountWindow ? page.locator('[data-window-fixture-ready]') : trigger('项目 A')).waitFor(); }
  catch (error) { throw new Error('workspace fixture failed to mount: ' + errors.join(' | '), { cause: error }); }
  const menu = page.getByRole('menu', { name: '项目菜单', exact: true });
  const open = async title => { const button = trigger(title); await button.focus(); await button.press('Enter'); await menu.waitFor(); };
  t.after(() => assert.deepEqual(errors, []));
  return { page, project, trigger, menu, open, errors };
}

test('title measurement bus batches targets and pauses while hidden', async () => {
  const observers = [];
  class FakeResizeObserver {
    constructor(callback) { this.callback = callback; this.targets = new Set(); this.disconnected = false; observers.push(this); }
    observe(target) { this.targets.add(target); }
    unobserve(target) { this.targets.delete(target); }
    disconnect() { this.disconnected = true; this.targets.clear(); }
  }
  const { createTitleMeasurementBus } = await loadClientExports(
    'createTitleMeasurementBus: typeof createTitleMeasurementBus === "function" ? createTitleMeasurementBus : undefined',
    { ResizeObserver: FakeResizeObserver }
  );
  assert.equal(typeof createTitleMeasurementBus, 'function');
  const bus = createTitleMeasurementBus();
  const calls = [];
  const v1 = {}, t1 = {}, v2 = {}, t2 = {}, v3 = {}, t3 = {};
  const off1 = bus.add(() => calls.push('a'), v1, t1);
  const off2 = bus.add(() => calls.push('b'), v2, t2);
  assert.equal(observers.length, 1);
  assert.equal(observers[0].targets.size, 4);
  assert.deepEqual(calls, ['a', 'b']);
  observers[0].callback([{ target: v1 }, { target: t1 }, { target: v2 }]);
  assert.deepEqual(calls, ['a', 'b', 'a', 'b'], 'viewport/text entries for one title dedupe');

  bus.setActive(false);
  assert.equal(observers[0].disconnected, true);
  const off3 = bus.add(() => calls.push('c'), v3, t3);
  assert.equal(observers.length, 1, 'hidden adds must not create an observer');
  assert.deepEqual(calls, ['a', 'b', 'a', 'b'], 'hidden adds must not measure');
  bus.setActive(true);
  assert.equal(observers.length, 2);
  assert.equal(observers[1].targets.size, 6);
  assert.deepEqual(calls, ['a', 'b', 'a', 'b', 'a', 'b', 'c']);

  off1();
  off2();
  off3();
  assert.equal(observers[1].disconnected, true);
});

test('title measurement stale cleanup cannot remove a replacement entry', async () => {
  const observers = [];
  class FakeResizeObserver {
    constructor(callback) { this.callback = callback; this.targets = new Set(); observers.push(this); }
    observe(target) { this.targets.add(target); }
    unobserve(target) { this.targets.delete(target); }
    disconnect() { this.targets.clear(); }
  }
  const { createTitleMeasurementBus } = await loadClientExports(
    'createTitleMeasurementBus: typeof createTitleMeasurementBus === "function" ? createTitleMeasurementBus : undefined',
    { ResizeObserver: FakeResizeObserver }
  );
  const bus = createTitleMeasurementBus();
  const calls = [];
  const viewport = {}, text = {};
  const offFirst = bus.add(() => calls.push('first'), viewport, text);
  const offSecond = bus.add(() => calls.push('second'), viewport, text);
  offFirst();
  observers[0].callback([{ target: viewport }, { target: text }]);
  assert.deepEqual(calls, ['first', 'second', 'second'],
    'a stale cleanup must not delete or unobserve the replacement entry');
  offSecond();
  assert.equal(observers[0].targets.size, 0);
});

test('Windows selected project session title uses weight 500 without stroke', { skip: modelPickerBrowserSkip }, async t => {
  const { page } = await workspaceOverlayFixture(t);
  const project = '.dsc-project-children > .dsc-thread';
  const recent = '[data-dsc-sidebar-section="recent"] .dsc-thread';
  const row = (selector, title) => page.locator(selector).filter({ has: page.getByText(title, { exact: true }) });
  const readTitle = locator => locator.locator('.dsc-thread-title-text').evaluate(node => {
    const css = getComputedStyle(node);
    return {
      stroke: Number.parseFloat(css.webkitTextStrokeWidth),
      weight: css.fontWeight,
      width: node.getBoundingClientRect().width,
      height: node.closest('.dsc-thread').offsetHeight
    };
  });
  const alpha = '会话摘要 Alpha', beta = '会话摘要 Beta';
  const alphaProject = row(project, alpha), betaProject = row(project, beta);
  const activeAlpha = row(project + '.is-active', alpha);
  const activeBeta = row(project + '.is-active', beta);
  const activeRecentBeta = row(recent + '.is-active', beta);

  await page.evaluate(() => document.documentElement.setAttribute('data-windows-titlebar', ''));
  await activeAlpha.waitFor();
  const idle = await readTitle(betaProject);
  assert.equal(idle.weight, '400');
  assert.equal(idle.stroke, 0);
  await betaProject.locator('.dsc-thread-main').click();
  assert.deepEqual(await page.evaluate(() => window.calls.openSession), ['s2']);
  assert.equal(await activeAlpha.count(), 1, 'selection follows the host snapshot, not the click');

  await page.evaluate(() => {
    const source = window.overlayFixture.ctx.sessions.list;
    const snapshot = source.getSnapshot();
    const { s1, s2 } = snapshot.byId;
    source.set({ ...snapshot, byId: { ...snapshot.byId,
      s1: { ...s1, retainedBy: { ...s1.retainedBy, mainView: 0 } },
      s2: { ...s2, retainedBy: { ...s2.retainedBy, mainView: 1 } }
    } });
  });
  await page.mouse.move(850, 600);
  await activeBeta.waitFor();
  await activeRecentBeta.waitFor();
  const active = await readTitle(betaProject);
  assert.equal(active.stroke, 0, 'the Windows selected project title must not have a text stroke');
  assert.equal(active.weight, '500');
  assert.equal(await activeAlpha.count(), 0);
  assert.equal((await readTitle(alphaProject)).stroke, 0);
  assert.equal((await readTitle(activeRecentBeta)).stroke, 0);

  await page.evaluate(() => document.documentElement.removeAttribute('data-windows-titlebar'));
  assert.equal(await activeBeta.count(), 1);
  assert.deepEqual(await readTitle(betaProject), active,
    'the platform marker does not change the active title style or geometry');

  await page.evaluate(() => {
    document.documentElement.setAttribute('data-windows-titlebar', '');
    window.overlayFixture.ctx.layout.panelInfo.set({ activePanelId: 'plugins' });
  });
  await activeBeta.waitFor({ state: 'detached' });
  assert.equal((await readTitle(betaProject)).stroke, 0);
});

test('sidebar titles share one observer and keep idle overflow state', { skip: modelPickerBrowserSkip }, async t => {
  const { page } = await workspaceOverlayFixture(t);
  const longTitle = '这是一个用于验证标题按需测量的超长会话标题'.repeat(6);
  await page.evaluate(title => {
    const Native = window.ResizeObserver;
    window.__titleAudit = { observers: 0, targets: 0, disconnects: 0 };
    window.ResizeObserver = class extends Native {
      constructor(callback) {
        super(callback);
        this.titleObserver = false;
      }
      observe(target, options) {
        if (target instanceof Element &&
            (target.matches('.dsc-thread-title') || target.matches('.dsc-thread-title-text'))) {
          if (!this.titleObserver) {
            this.titleObserver = true;
            window.__titleAudit.observers += 1;
          }
          window.__titleAudit.targets += 1;
        }
        return super.observe(target, options);
      }
      disconnect() {
        if (this.titleObserver) window.__titleAudit.disconnects += 1;
        return super.disconnect();
      }
    };
    window.overlayFixture.replaceCatalog({
      phase: 'ready',
      ids: ['s1', 's2'],
      byId: {
        s1: { id: 's1', title, updatedAt: Date.now() - 100, retainedBy: { mainView: 1 } },
        s2: { id: 's2', title: '会话摘要 Beta', cwd: 'C:/test/session-beta', updatedAt: Date.now() - 200 }
      }
    });
    window.overlayFixture.unmountTree();
  }, longTitle);
  await page.evaluate(() => window.overlayFixture.render(true));
  await page.waitForSelector('[data-dsc-sidebar-section="recent"] .dsc-thread');
  await page.waitForTimeout(80);

  const row = page.locator('[data-dsc-sidebar-section="recent"] .dsc-thread')
    .filter({ hasText: longTitle });
  assert.equal(await row.locator('.dsc-thread-title').getAttribute('data-overflow'), 'true',
    'idle long titles must keep the existing static overflow presentation');
  const initialAudit = await page.evaluate(() => window.__titleAudit);
  const titleCount = await page.locator('.dsc-thread-title').count();
  assert.equal(initialAudit.observers, 1, 'all mounted titles share one observer instance');
  assert.equal(initialAudit.targets, titleCount * 2, 'the shared observer watches every mounted title viewport and text');
  const titleStyle = await row.locator('.dsc-thread-title').evaluate(node => ({
    shift: node.style.getPropertyValue('--dsc-title-shift'),
    duration: node.style.getPropertyValue('--dsc-title-duration')
  }));
  assert.match(titleStyle.shift, /^-\d+(?:\.\d+)?px$/);
  assert.match(titleStyle.duration, /^\d+(?:\.\d+)?s$/);

  await row.hover();
  await page.waitForTimeout(80);
  const hoverAudit = await page.evaluate(() => window.__titleAudit);
  assert.equal(hoverAudit.observers, initialAudit.observers, 'hover must not create another observer instance');
  assert.equal(hoverAudit.targets, initialAudit.targets, 'hover must not add observation targets');

  await page.evaluate(() => { document.getElementById('fixture').style.width = '180px'; });
  await page.waitForTimeout(80);
  const narrowStyle = await row.locator('.dsc-thread-title').evaluate(node => node.style.getPropertyValue('--dsc-title-shift'));
  assert.ok(Math.abs(Number.parseFloat(narrowStyle)) >= Math.abs(Number.parseFloat(titleStyle.shift)),
    'container width changes must remeasure the mounted titles');

  await page.evaluate(() => window.overlayFixture.replaceCatalog({
    phase: 'ready',
    ids: ['s1', 's2'],
    byId: {
      s1: { id: 's1', title: '短标题', updatedAt: Date.now() - 100, retainedBy: { mainView: 1 } },
      s2: { id: 's2', title: '会话摘要 Beta', cwd: 'C:/test/session-beta', updatedAt: Date.now() - 200 }
    }
  }));
  const shortRow = page.locator('[data-dsc-sidebar-section="recent"] .dsc-thread')
    .filter({ hasText: '短标题' });
  await shortRow.waitFor();
  assert.equal(await shortRow.locator('.dsc-thread-title').getAttribute('data-overflow'), 'false',
    'title changes must remeasure without another observer');
  const shortAudit = await page.evaluate(() => window.__titleAudit);
  assert.equal(shortAudit.observers, initialAudit.observers,
    'title changes must remeasure without another observer');

  await page.evaluate(() => window.overlayFixture.render(false));
  await page.waitForTimeout(80);
  assert.ok(await page.evaluate(() => window.__titleAudit.disconnects) >= 1,
    'hiding the sidebar tree must pause the shared title observer');
});

test('hidden initial sidebar mount defers title measurement until resume', { skip: modelPickerBrowserSkip }, async t => {
  const { page } = await workspaceOverlayFixture(t, { initialActive: false, auditTitleObservers: true });
  await page.waitForSelector('[data-dsc-sidebar-section="recent"] .dsc-thread');
  await page.waitForTimeout(80);

  const hiddenAudit = await page.evaluate(() => window.__titleAudit);
  assert.equal(hiddenAudit.observers, 0, 'an initially hidden tree must not create a title observer');
  assert.equal(hiddenAudit.targets, 0, 'an initially hidden tree must not observe title targets');
  const hiddenOverflow = await page.locator('.dsc-thread-title').evaluateAll(
    nodes => nodes.map(node => node.getAttribute('data-overflow')));
  assert.ok(hiddenOverflow.length > 0);
  assert.ok(hiddenOverflow.every(value => value === null),
    'an initially hidden tree must not measure mounted titles');

  await page.evaluate(() => window.overlayFixture.render(true));
  await page.waitForTimeout(80);
  const visibleAudit = await page.evaluate(() => window.__titleAudit);
  const titleCount = await page.locator('.dsc-thread-title').count();
  assert.equal(visibleAudit.observers, 1, 'visible resume must create the shared title observer');
  assert.equal(visibleAudit.targets, titleCount * 2, 'visible resume must observe every title viewport and text');
  const visibleOverflow = await page.locator('.dsc-thread-title').evaluateAll(
    nodes => nodes.map(node => node.getAttribute('data-overflow')));
  assert.ok(visibleOverflow.every(value => value === 'true' || value === 'false'),
    'visible resume must measure every mounted title before paint');
});

test('unmounting an active tree pauses title measurement for a hidden remount', { skip: modelPickerBrowserSkip }, async t => {
  const { page } = await workspaceOverlayFixture(t, { auditTitleObservers: true });
  await page.waitForSelector('[data-dsc-sidebar-section="recent"] .dsc-thread');
  await page.waitForTimeout(80);
  const activeAudit = await page.evaluate(() => window.__titleAudit);
  assert.equal(activeAudit.observers, 1);

  await page.evaluate(() => window.overlayFixture.unmountTree());
  await page.waitForTimeout(80);
  const unmountedAudit = await page.evaluate(() => window.__titleAudit);
  await page.evaluate(() => window.overlayFixture.render(false));
  await page.waitForSelector('[data-dsc-sidebar-section="recent"] .dsc-thread');
  await page.waitForTimeout(80);
  const hiddenRemountAudit = await page.evaluate(() => window.__titleAudit);
  assert.equal(hiddenRemountAudit.observers, unmountedAudit.observers,
    'a hidden remount after unmount must not create a title observer');
  assert.equal(hiddenRemountAudit.targets, unmountedAudit.targets,
    'a hidden remount after unmount must not observe title targets');
});

test('sidebar tree resumes with the latest catalog and status snapshots', { skip: modelPickerBrowserSkip }, async t => {
  const { page } = await workspaceOverlayFixture(t);
  const hiddenTitle = '隐藏期间更新的超长会话标题'.repeat(6);
  await page.evaluate(() => window.overlayFixture.render(false));
  await page.evaluate(title => window.overlayFixture.replaceCatalog({
    phase: 'ready',
    ids: ['s1', 's2'],
    byId: {
      s1: { id: 's1', title, updatedAt: Date.now() - 100, retainedBy: { mainView: 1 } },
      s2: { id: 's2', title: '隐藏期间开始运行的会话', updatedAt: Date.now() - 200 }
    }
  }), hiddenTitle);
  await page.evaluate(() => window.overlayFixture.setStatus('s2', { running: true }));
  await page.evaluate(() => window.overlayFixture.render(true));
  const restored = page.locator('[data-dsc-sidebar-section="recent"] .dsc-thread')
    .filter({ hasText: hiddenTitle });
  await restored.waitFor();
  assert.equal(await restored.locator('.dsc-thread-title').getAttribute('data-overflow'), 'true',
    'hidden title changes must be measured before the tree becomes visible');
  const running = page.locator('[data-dsc-sidebar-section="recent"] .dsc-thread')
    .filter({ hasText: '隐藏期间开始运行的会话' });
  await running.locator('.dsc-thread-running').waitFor();
});

function archiveRow(page, title = '会话摘要 Alpha') {
  return page.locator('.dsc-thread').filter({ hasText: title }).last();
}

test('local catalog rename keeps keyboard actions on the latest session', { skip: modelPickerBrowserSkip }, async t => {
  const { page } = await workspaceOverlayFixture(t, { nativeMenuTargets: ['session', 'sessionHeader'] });
  const title = '改名后的会话 Beta';
  await page.evaluate(title => {
    const snapshot = overlayFixture.ctx.sessions.list.getSnapshot();
    overlayFixture.setArchiveActivity([]);
    overlayFixture.replaceCatalog({ ...snapshot, byId: { ...snapshot.byId, s2: { ...snapshot.byId.s2, title } } });
  }, title);
  const trigger = archiveRow(page, title).locator('.dsc-thread-main');
  const menu = page.getByRole('menu', { name: '对话菜单', exact: true });
  for (const name of ['置顶', '取消置顶', '归档']) {
    await trigger.press('Shift+F10');
    await menu.getByRole('menuitem', { name, exact: true }).press('Enter');
    await menu.waitFor({ state: 'detached' });
  }
  assert.deepEqual(await page.evaluate(() => calls.pins), [['pin', 's2'], ['unpin', 's2']]);
  assert.deepEqual(await page.evaluate(() => calls.archive), [['s2', false]]);
});

async function readOverlayGeometry(locator) {
  return locator.evaluate(panel => {
    const css = getComputedStyle(panel);
    const row = panel.querySelector('[role^="menuitem"]');
    const item = row && getComputedStyle(row);
    return {
      width: panel.getBoundingClientRect().width,
      padding: css.padding, radius: css.borderRadius,
      fill: css.backgroundColor, blur: css.backdropFilter, shadow: css.boxShadow,
      squircle: CSS.supports('corner-shape: superellipse(1.5)'),
      glass: CSS.supports('backdrop-filter: blur(8px)') &&
        CSS.supports('color', 'color-mix(in srgb, white 90%, transparent)'),
      row: item && [row.offsetHeight, item.padding, item.borderRadius]
    };
  });
}
async function assertSidebarCommandLayout(menu, rowCount, separators) {
  assert.match(await menu.getAttribute('class'), /\bdsc-sidebar-command-menu\b/);
  assert.equal(await menu.getByRole('separator').count(), separators);
  const layout = await menu.evaluate(panel => ({
    scrollsHorizontally: panel.scrollWidth > panel.clientWidth,
    rows: [...panel.querySelectorAll('[role="menuitem"]')].map(row => {
      const css = getComputedStyle(row), box = row.getBoundingClientRect();
      const icon = row.querySelector('svg').getBoundingClientRect();
      const label = row.querySelector('.dsc-option-copy').getBoundingClientRect();
      const end = row.querySelector('.dsc-menu-key, .dsc-sidebar-copy-chevron')?.getBoundingClientRect();
      return {
        font: [css.fontSize, css.lineHeight], display: css.display, height: row.offsetHeight,
        icon: [icon.left - box.left, icon.width, icon.height], labelInset: label.left - box.left,
        end: end && [box.right - end.right, end.width]
      };
    })
  }));
  assert.equal(layout.scrollsHorizontally, false);
  assert.equal(layout.rows.length, rowCount);
  for (const row of layout.rows) {
    assert.deepEqual(row.font, ['14px', '20px']);
    assert.equal(row.display, 'grid');
    assert.equal(row.height, 24);
    assert.deepEqual(row.icon, [8, 16, 16]);
    assert.equal(row.labelInset, 32);
    if (row.end) assert.deepEqual(row.end, [8, 12]);
  }
}
function assertOverlayMaterial(metrics, theme, blur) {
  const fallback = theme === 'light' ? 'rgb(255, 255, 255)' : 'rgb(45, 45, 45)';
  if (metrics.glass) {
    assert.equal(metrics.blur, blur);
    assert.match(metrics.fill, /(?:\/\s*|,\s*)0\.9\s*\)$/);
  } else {
    assert.equal(metrics.fill, fallback);
    assert.ok(!metrics.blur || metrics.blur === 'none');
  }
  assert.equal((metrics.shadow.match(/\b0\.5px\b/g) || []).length, 1);
}
test('sidebar thread menu uses captured target and host copy ID', { skip: modelPickerBrowserSkip }, async t => {
  const { page } = await workspaceOverlayFixture(t, { nativeMenuTargets: ['session'] });
  const beta = archiveRow(page, '会话摘要 Beta').locator('.dsc-thread-main');
  const menu = page.getByRole('menu', { name: '对话菜单', exact: true });
  const target = { kind: 'session', value: { sessionId: 's2', displayTitle: '会话摘要 Beta' } };
  await beta.click({ button: 'right' });
  await menu.getByRole('menuitem', { name: '复制会话 ID', exact: true }).click();
  await menu.waitFor({ state: 'detached' });
  assert.equal(await beta.evaluate(node => document.activeElement === node), true);
  assert.deepEqual(await page.evaluate(() => calls.nativeMenuTargets.filter(target => target.kind === 'session')), [target]);
  assert.deepEqual(await page.evaluate(() => calls.nativeMenuSelections), [{ target, actionId: 'session.id/copy' }]);
  assert.deepEqual(await page.evaluate(() => [calls.nativeMenuDisposals, calls.nativeMenuDetaches, calls.nativeMenuOpens, calls.openSession]),
    [[1, 2, 3], [1, 2, 3], 0, []]);
  assert.match(await page.locator('.dsc-thread.is-active').last().textContent(), /会话摘要 Alpha/);
});

test('sidebar thread menu hides actions on archived or forbidden targets', { skip: modelPickerBrowserSkip }, async t => {
  const { page } = await workspaceOverlayFixture(t, { nativeMenuTargets: ['session'] });
  const beta = archiveRow(page, '会话摘要 Beta').locator('.dsc-thread-main');
  const menu = page.getByRole('menu', { name: '对话菜单', exact: true });
  await page.evaluate(() => {
    overlayFixture.setArchivedFilter('show');
    overlayFixture.nativeMenus.setAccess('session', 's2', 'session/rename', false);
  });
  await beta.press('Shift+F10');
  await menu.waitFor();
  assert.equal(await menu.getByRole('menuitem', { name: '重命名', exact: true }).count(), 0);
  assert.equal(await menu.getByRole('menuitem', { name: '置顶', exact: true }).count(), 1);
  await page.evaluate(() => {
    overlayFixture.nativeMenus.setAccess('session', 's2', 'session/fork', false);
    overlayFixture.archiveFromElsewhere('s2');
  });
  await menu.getByRole('menuitem', { name: '取消归档', exact: true }).waitFor();
  assert.equal(await menu.getByRole('menuitem', { name: '置顶', exact: true }).count(), 0);
  assert.equal(await menu.getByRole('menuitem', { name: '分叉对话', exact: true }).count(), 0);
  assert.equal(await menu.getByRole('separator').count(), 1);
  await page.keyboard.press('Escape');
  await menu.waitFor({ state: 'detached' });
  assert.deepEqual(await page.evaluate(() => [calls.fork, calls.unarchive, calls.nativeMenuDisposals]), [[], [], [1, 2, 3]]);
});

test('sidebar thread menu keeps keyboard control while its actions are loading', { skip: modelPickerBrowserSkip }, async t => {
  const { page, errors } = await workspaceOverlayFixture(t, { nativeMenuTargets: ['session'] });
  const beta = archiveRow(page, '会话摘要 Beta').locator('.dsc-thread-main');
  const menu = page.getByRole('menu', { name: '对话菜单', exact: true });
  const id = menu.getByRole('menuitem', { name: '复制会话 ID', exact: true });
  await page.evaluate(() => {
    const { nativeMenus } = overlayFixture;
    for (const endpoint of ['session/rename', 'session/fork', 'workspace/pinSession', 'workspace/archiveSession']) {
      nativeMenus.setAccess('session', 's2', endpoint, false);
    }
    nativeMenus.defer('session');
  });

  await beta.press('Shift+F10');
  await menu.waitFor();
  assert.equal(await menu.getByRole('menuitem').count(), 0);
  assert.equal(await menu.evaluate(node => node === document.activeElement), true, 'the empty menu can receive keys');
  await page.evaluate(() => overlayFixture.nativeMenus.publish(1));
  await id.waitFor();
  await page.keyboard.press('ArrowDown');
  assert.equal(await id.evaluate(node => node === document.activeElement), true);
  await page.keyboard.press('Tab');
  await menu.waitFor({ state: 'detached' });

  await page.evaluate(() => overlayFixture.nativeMenus.defer('session'));
  await beta.press('Shift+F10');
  await menu.waitFor();
  assert.equal(await menu.getByRole('menuitem').count(), 0);
  await page.keyboard.press('Shift+Tab');
  await menu.waitFor({ state: 'detached' });
  assert.deepEqual(await page.evaluate(() => calls.nativeMenuSelections), []);
  assert.deepEqual(errors, []);
});

test('sidebar thread menu returns focus to the same row when its inline trigger is hidden', { skip: modelPickerBrowserSkip }, async t => {
  const { page, errors } = await workspaceOverlayFixture(t);
  const row = archiveRow(page, '会话摘要 Beta');
  const main = row.locator('.dsc-thread-main');
  const menu = page.getByRole('menu', { name: '对话菜单', exact: true });
  await row.hover();
  await row.getByRole('button', { name: '归档聊天', exact: true }).click({ button: 'right' });
  await menu.getByRole('menuitem', { name: '重命名', exact: true }).hover();
  await row.locator('.dsc-thread-actions').waitFor({ state: 'hidden' });
  await page.keyboard.press('Escape');
  await menu.waitFor({ state: 'detached' });
  assert.equal(await main.evaluate(node => node === document.activeElement), true, 'focus stays with the clicked row occurrence');
  assert.deepEqual(await page.evaluate(() => calls.archive), []);
  assert.deepEqual(errors, []);
});

test('sidebar thread rename restores the same row when its inline trigger is hidden', { skip: modelPickerBrowserSkip }, async t => {
  const { page } = await workspaceOverlayFixture(t);
  const row = archiveRow(page, '会话摘要 Beta');
  const main = row.locator('.dsc-thread-main');
  const actions = row.locator('.dsc-thread-actions');
  const menu = page.getByRole('menu', { name: '对话菜单', exact: true });
  const rename = menu.getByRole('menuitem', { name: '重命名', exact: true });
  const dialog = page.getByRole('dialog', { name: '重命名聊天', exact: true });
  await row.hover();
  await row.getByRole('button', { name: '归档聊天', exact: true }).click({ button: 'right' });
  await rename.hover();
  await actions.waitFor({ state: 'hidden' });
  await rename.click();
  await dialog.waitFor();
  await actions.waitFor({ state: 'hidden' });
  await dialog.getByRole('textbox').press('Escape');
  await dialog.waitFor({ state: 'detached' });
  assert.equal(await main.evaluate(node => node === document.activeElement), true,
    'a hidden inline button falls back to its own live row, not the sidebar toggle');
});

test('sidebar copy submenu uses the clicked session for each native action', { skip: modelPickerBrowserSkip }, async t => {
  const { page } = await workspaceOverlayFixture(t, { nativeMenuTargets: ['session', 'sessionHeader', 'directory'] });
  const beta = archiveRow(page, '会话摘要 Beta').locator('.dsc-thread-main');
  const root = page.getByRole('menu', { name: '对话菜单', exact: true });
  const child = page.getByRole('menu', { name: '复制', exact: true });
  const expected = [];
  const entries = [
    ['复制会话 ID', 'session.id/copy', { kind: 'session', value: { sessionId: 's2', displayTitle: '会话摘要 Beta' } }],
    ['复制为 Markdown', 'session-log-download.export/copy', { kind: 'sessionHeader', value: { sessionId: 's2' } }],
    ...['C:/test/session-beta', '\\\\server\\share name\\会话', '/mnt/Host Path/'].map(path =>
      ['复制工作目录', 'open-in-app.directory/copyPath', { kind: 'directory', value: { sessionId: 's2', path } }])
  ];
  for (const [label, actionId, target] of entries) {
    if (target.kind === 'directory') await page.evaluate(path => overlayFixture.setCwd('s2', path), target.value.path);
    await beta.click({ button: 'right' });
    const copy = root.getByRole('menuitem', { name: '复制', exact: true });
    await copy.press('ArrowRight');
    await child.waitFor();
    assert.deepEqual(await child.getByRole('menuitem').allTextContents(), ['复制会话 ID', '复制为 Markdown', '复制工作目录']);
    assert.equal(await copy.getAttribute('aria-controls'), await child.getAttribute('id'));
    await child.getByRole('menuitem', { name: label, exact: true }).click();
    await root.waitFor({ state: 'detached' });
    await child.waitFor({ state: 'detached' });
    assert.equal(await beta.evaluate(node => document.activeElement === node), true);
    expected.push({ target, actionId });
    assert.deepEqual(await page.evaluate(() => calls.nativeMenuSelections), expected);
  }
  assert.deepEqual(await page.evaluate(() => [calls.nativeMenuOpens, calls.openSession, calls.nativeMenuTargets.length]), [0, [], 15]);
  assert.equal(await page.evaluate(() => calls.nativeMenuDetaches.length), 15);
  assert.equal(await page.evaluate(() => calls.nativeMenuDisposals.length), 15);
});

test('sidebar copy submenu falls back and ignores stale native results', { skip: modelPickerBrowserSkip }, async t => {
  const { page } = await workspaceOverlayFixture(t, { nativeMenuTargets: ['session', 'sessionHeader', 'directory'] });
  const root = page.getByRole('menu', { name: '对话菜单', exact: true });
  const child = page.getByRole('menu', { name: '复制', exact: true });
  const trigger = root.getByRole('menuitem', { name: '复制', exact: true });
  const id = root.getByRole('menuitem', { name: '复制会话 ID', exact: true });
  const beta = archiveRow(page, '会话摘要 Beta').locator('.dsc-thread-main');
  const alpha = archiveRow(page).locator('.dsc-thread-main');
  await page.evaluate(() => overlayFixture.nativeMenus.defer('directory'));
  await beta.press('Shift+F10');
  await trigger.press('ArrowRight');
  const header = child.getByRole('menuitem', { name: '复制为 Markdown', exact: true });
  await header.focus();

  // The pending directory is omitted; a busy Markdown leaves only the directly actionable ID.
  await page.evaluate(() => {
    const token = calls.nativeMenuTargets.findIndex(target => target.kind === 'sessionHeader') + 1;
    overlayFixture.nativeMenus.publish(token, 'disabled');
  });
  await child.waitFor({ state: 'detached' });
  await id.waitFor();
  assert.equal(await id.evaluate(node => document.activeElement === node), true);
  await alpha.press('Shift+F10');
  await trigger.press('ArrowRight');
  await page.evaluate(() => {
    const token = calls.nativeMenuTargets.findIndex(target => target.kind === 'directory') + 1;
    overlayFixture.nativeMenus.publish(token);
  });
  assert.equal(await child.getByRole('menuitem', { name: '复制工作目录', exact: true }).count(), 0);
  assert.equal(await page.evaluate(() => calls.nativeMenuTargets.filter(target => target.kind === 'directory').length), 1);
  await page.evaluate(() => overlayFixture.resetConnection());
  await root.waitFor({ state: 'detached' });

  await page.evaluate(() => overlayFixture.setCwd('s2', 'relative/path'));
  await beta.press('Shift+F10');
  await trigger.waitFor();
  assert.equal(await page.evaluate(() => calls.nativeMenuTargets.filter(target => target.kind === 'directory').length), 1);
  await page.evaluate(() => {
    const targets = calls.nativeMenuTargets;
    for (const kind of ['session', 'sessionHeader']) {
      const last = targets.findLastIndex(target => target.kind === kind) + 1;
      overlayFixture.nativeMenus.publish(last, 'withdrawn');
    }
  });
  await trigger.waitFor({ state: 'detached' });
  assert.equal(await root.getByRole('separator').count(), 2);
  assert.equal(await root.getByRole('menuitem', { name: /复制/ }).count(), 0);
  await page.keyboard.press('Escape');
  await root.waitFor({ state: 'detached' });

  await page.evaluate(() => overlayFixture.setCwd('s2', 'D:/original'));
  await beta.press('Shift+F10');
  await trigger.press('ArrowRight');
  const cwd = child.getByRole('menuitem', { name: '复制工作目录', exact: true });
  await cwd.focus();
  await cwd.evaluate(button => {
    overlayFixture.setCwd('s2', 'D:/new');
    button.click(); // A still-mounted callback must read the new host snapshot before selecting.
    overlayFixture.setCwd('s2', 'D:/original');
    button.click(); // Restoring the value before React commits must not revive this occurrence.
  });
  assert.deepEqual(await page.evaluate(() => calls.nativeMenuSelections), [],
    'an invalidated directory callback must ignore both clicks before re-rendering');
  await cwd.waitFor({ state: 'detached' });
  assert.equal(await child.getByRole('menuitem', { name: '复制会话 ID', exact: true })
    .evaluate(node => document.activeElement === node), true);
  assert.deepEqual(await page.evaluate(() => calls.nativeMenuSelections), []);
  await page.evaluate(() => overlayFixture.setCwd('s2', 'D:/original'));
  assert.equal(await cwd.count(), 0, 'an invalidated cwd does not reappear within this occurrence');
  assert.equal(await page.evaluate(() => calls.nativeMenuTargets.filter(target => target.kind === 'directory').length), 2);
  await page.evaluate(() => overlayFixture.unmountTree());
  await root.waitFor({ state: 'detached' });
  const cleanup = await page.evaluate(() => [calls.nativeMenuTargets.length, [...new Set(calls.nativeMenuDisposals)].length, [...new Set(calls.nativeMenuDetaches)].length]);
  assert.deepEqual(cleanup, [10, 10, 10]);
});

test('sidebar copy submenu supports hover, keyboard and viewport collision', { skip: modelPickerBrowserSkip }, async t => {
  const { page } = await workspaceOverlayFixture(t, { nativeMenuTargets: ['session', 'sessionHeader', 'directory'] });
  const beta = archiveRow(page, '会话摘要 Beta').locator('.dsc-thread-main');
  const root = page.getByRole('menu', { name: '对话菜单', exact: true });
  const child = page.getByRole('menu', { name: '复制', exact: true });
  const copy = root.getByRole('menuitem', { name: '复制', exact: true });
  const rename = root.getByRole('menuitem', { name: '重命名', exact: true });
  const first = child.getByRole('menuitem', { name: '复制会话 ID', exact: true });
  const last = child.getByRole('menuitem', { name: '复制工作目录', exact: true });
  const focused = locator => locator.evaluate(node => document.activeElement === node);
  await beta.press('Shift+F10');
  await rename.focus();
  await copy.hover();
  await child.waitFor();
  assert.equal(await focused(rename), true, 'hovering must not take keyboard focus');
  assert.equal(await copy.getAttribute('aria-expanded'), 'true');
  const parent = await root.boundingBox();
  const opened = await child.boundingBox();
  const triggerBox = await copy.boundingBox();
  assert.equal(opened.x - parent.x - parent.width, 4, 'opens to the right at the configured gap');
  assert.equal(opened.y, triggerBox.y, 'aligns with the Copy row, not the top of the root panel');
  assert.equal(await root.getByRole('separator').count(), 3);
  assert.equal(await child.locator('kbd').count(), 0);
  for (const theme of ['light', 'dark']) {
    await page.evaluate(value => { document.body.dataset.dscColorScheme = value; }, theme);
    const metrics = await readOverlayGeometry(child);
    assert.equal(metrics.width, 188);
    assert.equal(metrics.padding, '6px');
    assert.equal(metrics.radius, metrics.squircle ? '20px' : '16px');
    assertOverlayMaterial(metrics, theme, 'blur(8px)');
    await assertSidebarCommandLayout(root, 5, 3);
    await assertSidebarCommandLayout(child, 3, 0);
    assert.equal(await child.evaluate(node => getComputedStyle(node).backgroundColor),
      await root.evaluate(node => getComputedStyle(node).backgroundColor));
    assert.equal((await copy.locator('.dsc-sidebar-copy-chevron').boundingBox()).x,
      (await rename.locator('kbd').boundingBox()).x, 'access letters and the chevron share the right column');
  }
  await page.mouse.move(opened.x + 16, opened.y + 12, { steps: 4 });
  await child.waitFor();
  assert.deepEqual(await page.evaluate(() => calls.nativeMenuSelections), []);
  await rename.hover();
  await child.waitFor({ state: 'detached' });
  await copy.click();
  await child.waitFor();
  assert.equal(await focused(first), true);
  await page.keyboard.press('End');
  assert.equal(await focused(last), true);
  await page.keyboard.press('ArrowLeft');
  await child.waitFor({ state: 'detached' });
  assert.equal(await focused(copy), true);
  await page.keyboard.press('Space');
  await child.waitFor();
  await page.keyboard.press('Escape');
  await child.waitFor({ state: 'detached' });
  assert.equal(await focused(copy), true);
  await page.keyboard.press('Escape');
  await root.waitFor({ state: 'detached' });
  assert.equal(await focused(beta), true);

  await beta.evaluate(node => node.dispatchEvent(new MouseEvent('contextmenu', {
    bubbles: true, cancelable: true, clientX: innerWidth - 15, clientY: 120
  })));
  await copy.press('ArrowRight');
  await child.waitFor();
  const right = await root.boundingBox(), flipped = await child.boundingBox();
  assert.ok(flipped.x + flipped.width <= right.x, 'flips to the left at the right edge');
  await page.setViewportSize({ width: 250, height: 140 });
  await page.waitForFunction(() => {
    const panel = document.querySelector('[role="menu"][aria-label="复制"]');
    const rect = panel?.getBoundingClientRect();
    return rect && rect.left >= 8 && rect.right <= innerWidth - 8 && rect.top >= 8 && rect.bottom <= innerHeight - 8;
  });
  await first.press('Tab');
  await root.waitFor({ state: 'detached' });
  await child.waitFor({ state: 'detached' });
  await beta.press('Shift+F10');
  await page.setViewportSize({ width: 250, height: 94 });
  await page.waitForFunction(() => {
    const root = document.querySelector('[role="menu"][aria-label="对话菜单"]');
    const rect = root?.getBoundingClientRect();
    return rect && rect.top >= 12 && rect.bottom <= innerHeight - 12 &&
      root.scrollHeight > root.clientHeight && root.scrollWidth <= root.clientWidth;
  });
  await page.keyboard.press('Escape');
  await root.waitFor({ state: 'detached' });
  await page.setViewportSize({ width: 250, height: 140 });
  await beta.press('Shift+F10');
  await copy.press('ArrowRight');
  await child.waitFor();
  await page.getByRole('button', { name: '切换侧栏' }).click({ position: { x: 2, y: 4 } });
  await root.waitFor({ state: 'detached' });
  await child.waitFor({ state: 'detached' });
});

test('sidebar command access keys are local and honor disabled state', { skip: modelPickerBrowserSkip }, async t => {
  const { page, menu: project, open: openProject } = await workspaceOverlayFixture(t, { nativeMenuTargets: ['session', 'sessionHeader', 'directory', 'workspace'] });
  const beta = archiveRow(page, '会话摘要 Beta').locator('.dsc-thread-main');
  const thread = page.getByRole('menu', { name: '对话菜单', exact: true });
  const child = page.getByRole('menu', { name: '复制', exact: true });
  const command = (panel, name) => panel.getByRole('menuitem', { name, exact: true });
  const hint = async (locator, key) => {
    assert.equal(await locator.getAttribute('aria-keyshortcuts'), key);
    assert.equal(await locator.getAttribute('accesskey'), null);
    if (key) assert.equal(await locator.locator('kbd[aria-hidden="true"]').textContent(), key);
  };
  const rename = command(thread, '重命名');
  const pin = command(thread, '置顶');
  const archive = command(thread, '归档');
  const copy = command(thread, '复制');
  const renameDialog = page.getByRole('dialog', { name: '重命名聊天', exact: true });
  const dispatch = (key, init) => page.evaluate(([key, init]) => document.activeElement.dispatchEvent(
    new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init })
  ), [key, init]);
  await beta.focus();
  await page.keyboard.press('r');
  assert.equal(await renameDialog.count(), 0);
  await page.evaluate(() => { overlayFixture.setArchivedFilter('show'); overlayFixture.setArchiveActivity([]); });
  await beta.press('ContextMenu');
  await hint(rename, 'R');
  await hint(pin, 'P');
  await hint(archive, 'A');
  await hint(copy, null);
  await hint(command(thread, '分叉对话'), null);
  for (const key of ['Alt+r', 'Control+p', 'Meta+a', 'Shift+a']) await page.keyboard.press(key);
  await dispatch('p', { isComposing: true });
  await dispatch('p', { keyCode: 229 });
  await dispatch('p', { repeat: true });
  assert.deepEqual(await page.evaluate(() => [calls.pins, calls.archive]), [[], []]);
  assert.equal(await renameDialog.count(), 0);

  await copy.press('Enter');
  await child.waitFor();
  for (const key of ['a','p','r']) await page.keyboard.press(key);
  assert.deepEqual(await page.evaluate(() => [calls.pins, calls.archive, calls.nativeMenuSelections]), [[], [], []]);
  assert.equal(await renameDialog.count(), 0);
  await page.keyboard.press('Escape');
  await child.waitFor({ state: 'detached' });
  await pin.evaluate(button => {
    button.focus();
    overlayFixture.nativeMenus.setAccess('session','s2','workspace/pinSession',false);
    button.dispatchEvent(new KeyboardEvent('keydown',{key:'p',bubbles:true,cancelable:true}));
  });
  await pin.waitFor({ state: 'detached' });
  assert.deepEqual(await page.evaluate(() => calls.pins), []);
  assert.equal(await rename.evaluate(node => node === document.activeElement), true);
  await page.evaluate(() => overlayFixture.nativeMenus.setAccess('session','s2','workspace/pinSession',true));
  await pin.waitFor();
  await page.keyboard.press('p');
  await thread.waitFor({ state: 'detached' });
  assert.deepEqual(await page.evaluate(() => calls.pins), [['pin','s2']]);
  await beta.press('ContextMenu');
  await hint(command(thread, '取消置顶'), 'P');
  await page.keyboard.press('p');
  await thread.waitFor({ state: 'detached' });
  assert.deepEqual(await page.evaluate(() => calls.pins), [['pin','s2'],['unpin','s2']]);

  await beta.press('ContextMenu');
  await page.keyboard.press('r');
  await renameDialog.waitFor();
  await page.keyboard.press('Escape');
  await renameDialog.waitFor({ state: 'detached' });
  await beta.press('ContextMenu');
  await page.keyboard.press('a');
  assert.deepEqual(await page.evaluate(() => calls.archive), [['s2',false]]);
  await beta.press('ContextMenu');
  await hint(command(thread, '取消归档'), null);
  await page.keyboard.press('a');
  assert.deepEqual(await page.evaluate(() => calls.unarchive), []);

  await openProject('项目 B');
  await thread.waitFor({ state: 'detached' });
  const folder = command(project, '在资源管理器中打开');
  await hint(command(project, '编辑'), 'E');
  await hint(folder, 'O');
  await hint(command(project, '下移'), null);
  await page.evaluate(() => overlayFixture.nativeMenus.publish(calls.nativeMenuTargets.length, 'disabled'));
  await page.waitForFunction(() => document.querySelector('.dsc-sidebar-project-menu [aria-disabled="true"]')?.textContent === '在资源管理器中打开');
  await hint(folder, null);
  await page.keyboard.press('o');
  assert.deepEqual(await page.evaluate(() => calls.nativeMenuSelections), []);
  await page.evaluate(() => overlayFixture.nativeMenus.publish(calls.nativeMenuTargets.length));
  await project.locator('[data-dsc-menu-key="O"]').waitFor();
  await hint(folder, 'O');
  await page.keyboard.press('o');
  await project.waitFor({ state: 'detached' });
  assert.deepEqual(await page.evaluate(() => calls.nativeMenuSelections.map(x => x.actionId)), ['open-in-app.workspace/reveal']);
  await openProject('项目 B');
  await page.keyboard.press('e');
  await page.getByRole('dialog', { name: '编辑项目', exact: true }).waitFor();
});

test('thread context menu keeps its own compact geometry', { skip: modelPickerBrowserSkip }, async t => {
  const { page, open, menu: projects } = await workspaceOverlayFixture(t, { withHostCorners: true });
  const row = archiveRow(page);
  const anchor = row.locator('.dsc-thread-main');
  const menu = page.getByRole('menu', { name: '对话菜单', exact: true });
  await row.click({ button: 'right', position: { x: 60, y: 9 } });
  await menu.waitFor();
  assert.deepEqual(await menu.locator('.dsc-option-copy').allTextContents(), ['重命名', '置顶', '分叉对话', '归档']);
  assert.equal(new Set(await menu.locator('[role="menuitem"] svg').evaluateAll(
    icons => icons.map(icon => icon.innerHTML))).size, 4, 'each command has a distinct glyph');
  await assertSidebarCommandLayout(menu, 4, 2);
  for (const theme of ['light', 'dark']) {
    await page.evaluate(value => { document.body.dataset.dscColorScheme = value; }, theme);
    const metrics = await readOverlayGeometry(menu);
    assert.equal(metrics.width, 228);
    assert.equal(metrics.padding, '6px');
    assert.equal(metrics.radius, metrics.squircle ? '20px' : '16px');
    assert.deepEqual(metrics.row, [24, '0px 8px', metrics.squircle ? '15px' : '12px']);
    assertOverlayMaterial(metrics, theme, 'blur(8px)');
  }
  await page.keyboard.press('Escape');
  await menu.waitFor({ state: 'detached' });
  assert.equal(await anchor.evaluate(node => node === document.activeElement), true);
  await anchor.press('Shift+F10');
  await menu.waitFor();
  await page.keyboard.press('Escape');
  await menu.waitFor({ state: 'detached' });
  await open('项目 A');
  const project = await readOverlayGeometry(projects);
  assert.equal(project.padding, '6px');
  assert.equal(project.radius, project.squircle ? '20px' : '16px');
  assert.equal((project.shadow.match(/\b0\.5px\b/g) || []).length, 1);
  await assertSidebarCommandLayout(projects, 4, 2);
  assert.deepEqual(project.row, [24, '0px 8px', '7px']);
  assert.equal(project.fill, 'rgb(45, 45, 45)');
  assert.equal(project.blur, 'none');
});

test('sidebar thread rename rechecks the menu target at submission and connection reset', { skip: modelPickerBrowserSkip }, async t => {
  const { page } = await workspaceOverlayFixture(t, { nativeMenuTargets: ['session'] });
  await page.evaluate(() => {
    overlayFixture.ctx.sessions.using = (id, { source }, use) => use({
      binding: { session: { async rename(title) { calls.rename.push([id, source, title]); } } }
    });
  });
  const beta = archiveRow(page, '会话摘要 Beta').locator('.dsc-thread-main');
  const menu = page.getByRole('menu', { name: '对话菜单', exact: true });
  const dialog = page.getByRole('dialog', { name: '重命名聊天', exact: true });
  const save = dialog.getByRole('button', { name: '保存', exact: true });
  const edit = async () => {
    await beta.press('Shift+F10');
    await menu.getByRole('menuitem', { name: '重命名', exact: true }).click();
    await dialog.getByRole('textbox', { name: '对话名称', exact: true }).fill('修改后的对话');
  };
  await edit();
  await page.evaluate(() => overlayFixture.nativeMenus.setAccess('session', 's2', 'session/rename', false));
  await save.click();
  assert.deepEqual(await page.evaluate(() => calls.rename), []);
  await dialog.getByRole('alert').filter({ hasText: '权限' }).waitFor();
  await page.keyboard.press('Escape');
  await page.evaluate(() => overlayFixture.nativeMenus.setAccess('session', 's2', 'session/rename', true));
  await edit();
  await dialog.evaluate(form => {
    overlayFixture.resetConnection();
    form.requestSubmit(); // The old event handler can still be mounted in this batch.
  });
  await dialog.waitFor({ state: 'detached' });
  assert.deepEqual(await page.evaluate(() => calls.rename), []);
  await edit();
  await save.click();
  await dialog.waitFor({ state: 'detached' });
  assert.deepEqual(await page.evaluate(() => calls.rename), [['s2', 'workspaceOperation', '修改后的对话']]);
});

test('thread rename uses compact geometry without changing submit behavior', { skip: modelPickerBrowserSkip }, async t => {
  const { page } = await workspaceOverlayFixture(t, { withHostTheme: true });
  await page.evaluate(() => {
    overlayFixture.ctx.sessions.using = (id, { source }, use) => use({
      binding: { session: { async rename(title) {
        calls.rename.push([id, source, title]);
        if (calls.rename.length === 1) throw new Error('测试保存失败');
      } } }
    });
  });
  const row = archiveRow(page);
  await row.locator('.dsc-thread-main').press('Shift+F10');
  await page.getByRole('menu', { name: '对话菜单', exact: true })
    .getByRole('menuitem', { name: '重命名', exact: true }).click();
  const dialog = page.locator('.dsc-modal__panel--rename-thread');
  await dialog.waitFor();
  assert.equal(await dialog.getByRole('heading', { name: '重命名聊天', exact: true }).count(), 1);
  assert.equal(await dialog.getAttribute('data-dsc-window'), 'rename-thread');
  const input = dialog.getByRole('textbox', { name: '对话名称', exact: true });
  const save = dialog.getByRole('button', { name: '保存', exact: true });
  for (const theme of ['light', 'dark']) {
    await page.evaluate(value => {
      document.body.dataset.dscColorScheme = value;
      document.body.toggleAttribute('data-ds-dark-theme', value === 'dark');
    }, theme);
    await input.focus();
    const metrics = await readOverlayGeometry(dialog);
    assert.equal(metrics.width, 420);
    assert.equal(metrics.padding, '20px');
    assert.equal(metrics.radius, '20px');
    const details = await dialog.evaluate(panel => {
      const field = panel.querySelector('.dsc-modal__field');
      const buttons = [...panel.querySelectorAll('.dsc-modal__actions button')];
      const bounds = node => node.getBoundingClientRect();
      const fg = getComputedStyle(field);
      const marker = getComputedStyle(panel).getPropertyValue('corner-shape');
      const round = marker === 'round' || marker === 'superellipse(1)';
      return {
        title: document.getElementById(panel.getAttribute('aria-labelledby'))?.textContent,
        description: document.getElementById(panel.getAttribute('aria-describedby'))?.textContent,
        height: bounds(panel).height, round,
        field: [bounds(field).width, bounds(field).height, bounds(field).top - bounds(panel).top],
        icons: field.querySelectorAll('svg').length,
        fieldColor: fg.backgroundColor, fieldBorder: fg.borderTopColor,
        gap: bounds(buttons[1]).left - bounds(buttons[0]).right,
        actions: buttons.map(button => {
          const style = getComputedStyle(button);
          return [bounds(button).width, bounds(button).height, style.backgroundColor, style.borderTopColor, style.color];
        })
      };
    });
    assert.equal(details.title, '重命名聊天');
    assert.equal(details.description, '保持简短且易于识别');
    assert.equal(details.height, 184);
    if (metrics.squircle) assert.ok(details.round, 'standard rounded corners, not the host superellipse');
    assert.deepEqual(details.field, [380, 36, 84]);
    assert.equal(details.icons, 0);
    assert.equal(details.gap, 12);
    for (const action of details.actions) assert.deepEqual(action.slice(0, 2), [62, 32]);
    if (theme === 'light') {
      assert.equal(details.fieldColor, 'rgb(255, 255, 255)');
      assert.equal(details.fieldBorder, 'rgb(0, 122, 204)');
      assert.deepEqual(details.actions[0].slice(2, 4), ['rgb(255, 255, 255)', 'rgb(230, 230, 230)']);
      assert.equal(details.actions[1][2], 'rgb(0, 0, 0)');
    } else {
      assert.equal(details.fieldBorder, 'rgb(51, 156, 255)');
      assert.deepEqual([details.actions[1][2], details.actions[1][4]], ['rgb(245, 245, 245)', 'rgb(13, 13, 13)']);
    }
    assertOverlayMaterial(metrics, theme, 'blur(24px)');
  }
  // Emulate an engine that drops the optional paint rules, not just its CSS.supports result.
  const glassRulesRemoved = await page.evaluate(() => {
    let removed = 0;
    const prune = owner => {
      for (let index = owner.cssRules.length - 1; index >= 0; index--) {
        const rule = owner.cssRules[index];
        if (rule instanceof CSSSupportsRule
          && rule.conditionText.includes('backdrop-filter: blur(24px)')
          && rule.cssText.includes('.dsc-modal__panel--rename-thread')) {
          owner.deleteRule(index);
          removed++;
        } else {
          rule.style?.removeProperty('corner-shape');
          if (rule.cssRules) prune(rule);
        }
      }
    };
    for (const sheet of document.styleSheets) prune(sheet);
    return removed;
  });
  assert.equal(glassRulesRemoved, 1);
  for (const [theme, fill] of [['light', 'rgb(255, 255, 255)'], ['dark', 'rgb(45, 45, 45)']]) {
    await page.evaluate(value => {
      document.body.dataset.dscColorScheme = value;
      document.body.toggleAttribute('data-ds-dark-theme', value === 'dark');
    }, theme);
    const metrics = await readOverlayGeometry(dialog);
    assert.deepEqual([metrics.width, metrics.radius, metrics.fill], [420, '20px', fill]);
    assert.ok(!metrics.blur || metrics.blur === 'none');
  }
  await input.fill('  修改后的对话  ');
  await save.click();
  await dialog.getByRole('alert').filter({ hasText: '测试保存失败' }).waitFor();
  assert.equal(await input.inputValue(), '  修改后的对话  ');
  await page.setViewportSize({ width: 278, height: 135 });
  const box = await dialog.boundingBox();
  assert.ok(box.x >= 0 && box.y >= 0 && box.x + box.width <= 278 && box.y + box.height <= 135);
  assert.equal(await dialog.evaluate(node => node.scrollWidth <= node.clientWidth && node.scrollHeight > node.clientHeight), true);
  await save.click();
  await dialog.waitFor({ state: 'detached' });
  assert.deepEqual(await page.evaluate(() => calls.rename), [
    ['s1', 'workspaceOperation', '修改后的对话'],
    ['s1', 'workspaceOperation', '修改后的对话']
  ]);
});

test('window form geometry: project short viewport', { skip: modelPickerBrowserSkip }, async t => {
  const { page, menu, open } = await workspaceOverlayFixture(t, { withHostTheme: true });
  await open('项目 B');
  await menu.getByRole('menuitem', { name: '编辑', exact: true }).click();
  const edit = page.getByRole('dialog', { name: '编辑项目', exact: true });
  await edit.waitFor();
  const field = edit.locator('.dsc-modal__field');
  const source = edit.locator('.dsc-modal__source');
  const fieldHeight = (await field.boundingBox()).height;
  assert.equal(fieldHeight, 36);
  assert.equal(await field.locator('svg').count(), 1);
  assert.equal(await edit.getAttribute('data-dsc-window'), 'edit-workspace');
  assert.equal((await edit.boundingBox()).width, 520);
  assert.equal((await source.boundingBox()).height, fieldHeight, 'the read-only source folder matches the project name field');
  assert.equal(await source.locator('input,button').count(), 0);
  assert.equal(await source.locator('.dsc-modal__path').getAttribute('title'), await page.evaluate(() => overlayFixture.b.path));
  await page.setViewportSize({ width: 278, height: 135 });
  const box = await edit.boundingBox();
  assert.ok(box.x >= 0 && box.y >= 0 && box.x + box.width <= 278 && box.y + box.height <= 135, JSON.stringify(box));
  assert.equal(await edit.evaluate(node => node.scrollWidth <= node.clientWidth && node.scrollHeight > node.clientHeight), true);
  await edit.getByRole('button', { name: '保存', exact: true }).click();
  await edit.waitFor({ state: 'detached' });
  assert.deepEqual(await page.evaluate(() => calls.rename), []);
});

function bootOwnWindowDetails(React, exports, root) {
  const { SkillsDetail, ImageAnnotationViewer, SKILLS_CSS_TEXT, IMAGE_ANNOTATIONS_CSS_TEXT } = exports;
  for (const css of [SKILLS_CSS_TEXT, IMAGE_ANNOTATIONS_CSS_TEXT]) {
    document.head.appendChild(document.createElement('style')).textContent = css;
  }
  const h = React.createElement;
  const scope = { sessionId: 'skill-fixture', cwd: 'C:/fixture' };
  const docs = [
    '# Window fixture',
    ('path-' + 'MixedLongPath项目'.repeat(60) + '\n\n').repeat(14),
    '~~~text\n' + 'longCodeColumn_'.repeat(100) + '\n~~~'
  ].join('\n\n');
  const skill = sample => ({
    name: sample === 'long' ? '技能' + 'SkillFixture名称'.repeat(28)
      : sample === 'boundary' ? '技能' + 'SkillFixture名称'.repeat(4) + '0123456789' : sample,
    description: 'C:/fixture/' + 'LongPathWithoutBreaks'.repeat(60),
    path: 'C:/fixture/SKILL.md', invocation: { userInvocable: sample === 'long' || sample === 'boundary' }
  });
  const controller = {
    async content({ name }) {
      if (name === 'error') throw new Error('Cannot read fixture skill');
      return { content: name === 'empty' ? '' : docs };
    }
  };
  const calls = window.detailCalls = { paths: [], downloads: [], complete: [] };
  const ctx = { remote: { session: { async openWorkspacePath(value) { calls.paths.push(value); return { ok: true }; } } } };
  const src = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="800" height="500"><rect width="800" height="500" fill="teal"/></svg>');
  const images = [
    { key: 'first', name: '图像名称'.repeat(36) + '.png', src, width: 800, height: 500 },
    { key: 'second', name: '第二张 · second.png', src, width: 800, height: 500 }
  ];
  function Fixture() {
    const [selected, setSelected] = React.useState('');
    const opener = React.useRef(null);
    const open = (event, sample) => { opener.current = event.currentTarget; setSelected(sample); };
    const close = () => setSelected('');
    return h('div', { 'data-window-fixture-ready': '' },
      ...['long', 'boundary', 'error', 'empty', 'media'].map(sample => h('button', { key: sample, onClick: event => open(event, sample) }, sample)),
      selected === 'media' ? h(ImageAnnotationViewer, {
        images, onClose: close, onDownload: image => calls.downloads.push(image.key),
        onComplete: payload => { calls.complete.push(payload); }
      }) : selected && h(SkillsDetail, { ctx, controller, scope, skill: skill(selected), onClose: close,
        restoreFocus: () => opener.current?.focus() }));
  }
  root.render(h(Fixture));
}

async function assertWithinViewport(locator, width, height) {
  const box = await locator.boundingBox();
  assert.ok(box && box.width > 0 && box.height > 0 && box.x >= -.5 && box.y >= -.5
    && box.x + box.width <= width + .5 && box.y + box.height <= height + .5,
  'expected ' + JSON.stringify(box) + ' to fit ' + width + '×' + height);
  return box;
}

test('window detail geometry: Markdown and short-window scroll have separate owners', { skip: modelPickerBrowserSkip }, async t => {
  const { page } = await workspaceOverlayFixture(t, { withHostTheme: true, mountWindow: bootOwnWindowDetails });
  const opener = name => page.getByRole('button', { name, exact: true });
  const dialog = page.locator('.dsc-skills-dialog');
  const preview = dialog.locator('.dsc-skills-preview');
  const close = dialog.getByRole('button', { name: '关闭', exact: true });
  const more = dialog.getByRole('button', { name: '更多', exact: true });
  const read = () => dialog.evaluate(node => {
    const geometry = el => ({ overflow: getComputedStyle(el).overflowY, height: el.clientHeight,
      scroll: el.scrollHeight, width: el.clientWidth, scrollWidth: el.scrollWidth });
    const body = node.querySelector('.dsc-skills-preview');
    const code = body.querySelector('pre');
    return { shell: geometry(node), body: geometry(body), desc: geometry(node.querySelector('.dsc-skills-dialog-desc')),
      code: code && geometry(code), fill: getComputedStyle(node).backgroundColor };
  });
  await opener('long').click();
  await preview.locator('pre').waitFor();
  const normal = await read();
  assert.equal((await assertWithinViewport(dialog, 900, 640)).width, 600);
  assert.ok(normal.body.scroll > normal.body.height && normal.body.height > 0 && normal.body.overflow === 'auto', JSON.stringify(normal));
  await more.click();
  const menu = page.getByRole('menu', { name: '技能操作' });
  await menu.getByRole('menuitem', { name: '复制 Markdown' }).waitFor();
  await page.keyboard.press('Escape');
  await menu.waitFor({ state: 'detached' });
  assert.ok(await dialog.isVisible());
  await more.click();
  await menu.getByRole('menuitem', { name: '在文件资源管理器中显示' }).click();
  assert.deepEqual(await page.evaluate(() => detailCalls.paths), [{ path: 'C:/fixture/SKILL.md', action: 'reveal' }]);
  await more.focus();
  await page.keyboard.press('Escape');
  await dialog.waitFor({ state: 'detached' });
  assert.ok(await opener('long').evaluate(node => document.activeElement === node));

  await page.evaluate(() => {
    document.body.dataset.dscColorScheme = 'dark';
    document.body.setAttribute('data-ds-dark-theme', '');
  });
  await page.setViewportSize({ width: 278, height: 135 });
  await opener('long').click();
  await preview.locator('pre').waitFor();
  await assertWithinViewport(dialog, 278, 135);
  const short = await read();
  assert.notEqual(short.fill, normal.fill);
  assert.ok(short.shell.scroll > short.shell.height && short.shell.overflow === 'auto', JSON.stringify(short));
  assert.equal(short.body.scroll, short.body.height, 'no second vertical preview scroller in a short window');
  assert.equal(short.desc.scroll, short.desc.height, 'no nested description scroller in a short window');
  for (const sample of [normal, short]) {
    assert.equal(sample.shell.scrollWidth, sample.shell.width);
    assert.equal(sample.body.scrollWidth, sample.body.width);
    assert.ok(sample.code.scrollWidth > sample.code.width, 'a long code line scrolls locally');
  }
  const tryButton = dialog.getByRole('button', { name: '立即试用' });
  await tryButton.scrollIntoViewIfNeeded();
  await assertWithinViewport(tryButton, 278, 135);
  await close.click();
  for (const [sample, message] of [['error', /Cannot read fixture skill/], ['empty', /该技能没有正文/]]) {
    await opener(sample).click();
    await preview.getByText(message).waitFor();
    assert.equal(await dialog.getByRole('button', { name: '立即试用' }).count(), 0);
    await close.click();
  }
});

test('window detail geometry: the preview stays readable across the short-window breakpoint', { skip: modelPickerBrowserSkip }, async t => {
  const { page } = await workspaceOverlayFixture(t, { withHostTheme: true, mountWindow: bootOwnWindowDetails });
  const dialog = page.locator('.dsc-skills-dialog');
  const preview = dialog.locator('.dsc-skills-preview');
  await page.getByRole('button', { name: 'boundary', exact: true }).click();
  await preview.locator('pre').waitFor();
  for (const height of [360, 361, 400, 480]) {
    await page.setViewportSize({ width: 278, height });
    await assertWithinViewport(dialog, 278, height);
    await preview.locator('h1').scrollIntoViewIfNeeded();
    const metrics = await preview.evaluate(node => {
      const style = getComputedStyle(node);
      const heading = node.querySelector('h1').getBoundingClientRect();
      const shell = node.closest('.dsc-skills-dialog').getBoundingClientRect();
      const end = Math.min(node.getBoundingClientRect().bottom, shell.bottom);
      return {
        content: node.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom),
        headingFits: heading.top >= shell.top && heading.bottom <= end + .5,
        overflow: style.overflowY, width: node.clientWidth, scrollWidth: node.scrollWidth
      };
    });
    assert.ok(metrics.content >= 40 && metrics.headingFits, height + ': ' + JSON.stringify(metrics));
    assert.equal(metrics.overflow, height === 360 ? 'visible' : 'auto');
    assert.equal(metrics.scrollWidth, metrics.width);
  }
});

test('window media geometry: top and bottom controls preserve the full-screen stage', { skip: modelPickerBrowserSkip }, async t => {
  const { page } = await workspaceOverlayFixture(t, { withHostTheme: true, mountWindow: bootOwnWindowDetails });
  const opener = page.getByRole('button', { name: 'media', exact: true });
  const viewer = page.getByRole('dialog', { name: '图片预览与批注' });
  const stage = viewer.locator('.dsc-ia-stage');
  const canvas = stage.locator('.dsc-ia-canvas');
  const top = viewer.locator('.dsc-ia-top');
  const zoom = viewer.getByRole('button', { name: '缩放比例' });
  const menu = viewer.getByRole('menu', { name: '缩放比例' });
  const stageBox = { x: 0, y: 0, width: 900, height: 640 };
  await opener.click();
  assert.deepEqual(await stage.boundingBox(), stageBox);
  const atOne = await canvas.boundingBox();
  assert.equal((await top.boundingBox()).y, 0);
  await page.evaluate(() => document.documentElement.setAttribute('data-windows-titlebar', ''));
  assert.equal((await top.boundingBox()).y, 36);
  assert.deepEqual(await stage.boundingBox(), stageBox);
  await zoom.click();
  await menu.getByRole('menuitem', { name: '200%' }).click();
  assert.equal((await canvas.boundingBox()).width, atOne.width * 2);
  await page.mouse.move(450, 250);
  await page.mouse.down();
  await page.mouse.move(490, 280, { steps: 4 });
  await page.mouse.up();
  assert.ok(Math.abs((await canvas.boundingBox()).x - (atOne.x - atOne.width / 2 + 40)) < 1);
  await viewer.getByRole('button', { name: '适应窗口' }).click();
  assert.deepEqual(await canvas.boundingBox(), atOne);
  await zoom.click();
  await menu.waitFor();
  await page.keyboard.press('Escape');
  await menu.waitFor({ state: 'detached' });
  assert.ok(await viewer.isVisible());
  await viewer.getByRole('button', { name: '下载图片' }).click();
  assert.deepEqual(await page.evaluate(() => detailCalls.downloads), ['first']);
  await viewer.getByRole('button', { name: '下一张图片' }).click();
  await stage.getByRole('img', { name: '第二张 · second.png' }).waitFor();
  await viewer.getByRole('button', { name: '添加评论', exact: true }).click();

  const image = await canvas.boundingBox();
  const makeDraft = () => page.mouse.click(image.x + image.width * .35, image.y + image.height * .55);
  const draft = viewer.locator('.dsc-ia-popup-input');
  await makeDraft();
  await draft.fill('不提交此草稿');
  await draft.press('Escape');
  await draft.waitFor({ state: 'detached' });
  assert.ok(await viewer.isVisible());
  await makeDraft();
  await draft.fill('保留这条备注');
  await draft.press('Enter');
  await draft.waitFor({ state: 'detached' });

  const lightFill = await zoom.evaluate(node => getComputedStyle(node).backgroundColor);
  await page.evaluate(() => {
    document.body.dataset.dscColorScheme = 'dark';
    document.body.setAttribute('data-ds-dark-theme', '');
  });
  await page.setViewportSize({ width: 278, height: 135 });
  assert.deepEqual(await stage.boundingBox(), { x: 0, y: 0, width: 278, height: 135 });
  assert.equal((await top.boundingBox()).y, 36);
  assert.notEqual(await zoom.evaluate(node => getComputedStyle(node).backgroundColor), lightFill);
  for (const button of await viewer.locator('.dsc-ia-actions button').all()) {
    const box = await assertWithinViewport(button, 278, 135);
    assert.ok(box.width >= 28 && box.height >= 28, JSON.stringify(box));
    assert.ok(await button.evaluate(node => {
      const box = node.getBoundingClientRect();
      return node.contains(document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2));
    }), await button.getAttribute('aria-label'));
  }
  await zoom.click();
  await assertWithinViewport(menu, 278, 135);
  await menu.getByRole('menuitem', { name: '200%' }).click();
  const bottom = viewer.getByRole('toolbar', { name: '批注操作' });
  const grip = bottom.getByRole('button', { name: '拖动批注栏' });
  const beforeDrag = await assertWithinViewport(bottom, 278, 135);
  const handle = await grip.boundingBox();
  await page.mouse.move(handle.x + handle.width / 2, handle.y + handle.height / 2);
  await page.mouse.down();
  await page.mouse.move(270, handle.y + handle.height / 2, { steps: 4 });
  await page.mouse.up();
  const afterDrag = await assertWithinViewport(bottom, 278, 135);
  assert.ok(afterDrag.x > beforeDrag.x && afterDrag.x + afterDrag.width <= 270.5);
  const done = viewer.getByRole('button', { name: '完成批注' });
  await assertWithinViewport(done, 278, 135);
  await done.click();
  await viewer.waitFor({ state: 'detached' });
  assert.ok(await opener.evaluate(node => document.activeElement === node));
  const saved = await page.evaluate(() => detailCalls.complete);
  assert.equal(saved.length, 1);
  assert.equal(saved[0].image.key, 'second');
  assert.deepEqual(saved[0].all.map(item => item.key), ['first', 'second']);
  assert.equal(saved[0].state.comments.length, 1);
  const { text, x, y } = saved[0].state.comments[0];
  assert.equal(text, '保留这条备注');
  assert.ok(Math.abs(x - .35) < .005 && Math.abs(y - .55) < .005, JSON.stringify({ x, y }));
});

function mountFixtureWindowTheme(plugin, style, releaseVersion) {
  let disposeTheme = () => {};
  let scheme = 'light', sync;
  const color = value => {
    scheme = value;
    document.body.toggleAttribute('data-ds-dark-theme', value === 'dark');
    sync?.({ active: { colorScheme: scheme } });
  };
  const disable = () => {
    disposeTheme(); disposeTheme = () => {};
    style.sheet.disabled = true;
    document.body.removeAttribute('data-dsh-codex-style');
  };
  const enable = (version = releaseVersion) => {
    disable();
    const cleanups = [];
    const theme = { getTheme: () => ({ active: { colorScheme: scheme } }), overrideTokens: () => () => {} };
    const modules = version === null ? undefined : { manifest: { release: { version } } };
    const ctx = { theme, get: name => name === 'modules' ? modules : undefined,
      effect: run => cleanups.push(run()), on: (_event, listener) => { sync = listener; return () => { sync = undefined; }; } };
    plugin.mountCodexTheme(ctx, {}, {});
    disposeTheme = () => cleanups.reverse().forEach(dispose => dispose?.());
    style.sheet.disabled = false;
    document.body.dataset.dshCodexStyle = 'fixture';
  };
  return { enable, disable, color };
}

function bootHostWindowGeometry(R, plugin, root, { style, pick, releaseVersion, archive, archiveUI, mountTheme }) {
  const h = R.createElement;
  const { Modal, Button, RiskConfirmation } = fixtureModules['@deepseek-ai/dsh-client-ui-primitives'];
  const { DirectoryBrowser } = pick('directory-picker-browse');
  const { RenameForm, WorkspaceDialogs } = pick('workspace');
  const { InstallDialog } = pick('plugin-manager');
  const calls = { create: [], choose: [], rename: [], warning: 0, retry: 0, back: 0, list: [] };
  const t = (key, params) => params?.name ? key + ' ' + params.name : key;

  const { enable, disable, color } = mountTheme(plugin, style, releaseVersion);

  const home = '/fixture/home';
  const folders = Array.from({ length: 22 }, (_, index) => ({ name: 'Folder ' + index,
    path: home + '/Folder ' + index, hidden: false }));
  const listDirectory = async (requested = home) => {
    const path = requested.replace(/\/$/, '');
    calls.list.push(path);
    return { path, home, truncated: false,
      crumbs: path === home ? [{ path: home, name: 'Home' }]
        : [{ path: home, name: 'Home' }, { path, name: path.split('/').at(-1) }],
      entries: path === home ? folders : [] };
  };
  const createDirectory = async (path, name) => {
    calls.create.push([path, name]);
    if (calls.create.length === 1) throw new Error('Fixture creation failed');
    const created = path + '/' + name;
    folders.unshift({ name, path: created, hidden: false });
    return created;
  };
  const rename = async (...args) => { calls.rename.push(args); };
  const long = 'Averylongidentifierwithoutlinebreaks'.repeat(16);
  function Fixture() {
    const [window, setWindow] = R.useState('');
    const [checked, setChecked] = R.useState(false);
    const [detailsOpen, setDetailsOpen] = R.useState(true);
    const close = R.useCallback(() => setWindow(''), []);
    const install = { phase: 'failed', open: true, spec: 'fixture-package', runs: [], attempts: null, detailsOpen,
      failure: null, logPath: null, installed: null, subject: { name: 'Fixture package', description: long } };
    return h('div', { 'data-window-fixture-ready': '' },
      ...['standard', 'risk', 'chat', 'project', 'directory', 'wizard'].map(name => h('button', {
        key: name, onClick: () => { setChecked(false); setWindow(name); }
      }, name)),
      h('button', { id: 'start-archive', onClick: event => archive.request('s1', [event.currentTarget]) }, 'archive'),
      h('input', { className: 'GAkraW_renameInput', 'data-modal-autofocus': true, 'aria-label': 'Unrelated inline field' }),
      h(Modal, { open: window === 'standard', onClose: close, title: 'Standard host window', closeLabel: 'Dismiss standard',
        description: 'A standard modal description.',
        footer: h(Button, { variant: 'primary', onClick: close }, 'Accept standard') },
        h('p', null, 'Standard body ' + long)),
      h(RiskConfirmation, { open: window === 'risk', title: 'Risk warning', acknowledgeLabel: 'I understand',
        description: 'Risk ' + long, cancelLabel: 'Cancel risk', closeLabel: 'Dismiss risk', confirmLabel: 'Confirm risk',
        acknowledged: checked, onAcknowledgedChange: setChecked, onCancel: close, onConfirm: () => { calls.warning++; close(); } }),
      window === 'chat' && h(RenameForm, { request: { sessionId: 'native-chat', currentTitle: 'Original chat' },
        renameSession: rename, onSettle: close, t }),
      window === 'project' && h(WorkspaceDialogs, { request: { action: 'rename', workspaceId: 'native-project',
        displayTitle: 'Original workspace', storedTitle: 'Original workspace' }, workspaces: [],
        renameWorkspace: rename, settleWorkspaceAction: close, t }),
      h(DirectoryBrowser, { open: window === 'directory', listDirectory, createDirectory, busy: false, t,
        labels: Object.fromEntries(['title', 'home', 'cancel', 'open', 'editPath', 'loading', 'truncated', 'showHidden']
          .map(key => [key, t('browser.' + key)])),
        create: { directory: createDirectory, labels: {
          ...Object.fromEntries(['newFolder', 'folderName', 'untitledFolder', 'create'].map(key => [key, t('browser.' + key)])),
          createIn: name => t('browser.createIn', { name }),
        } }, onOpen: path => { calls.choose.push(path); close(); }, onClose: close }),
      window === 'wizard' && h(InstallDialog, { install, t, onClose: close, onToggleDetails: () => setDetailsOpen(old => !old),
        onRun: () => { calls.retry++; close(); }, onCancel: () => { calls.back++; close(); } }),
      archiveUI);
  }
  enable();
  globalThis.hostWindowsFixture = { calls, enable, disable, color, releaseVersion };
  root.render(h(Fixture));
}

const hostGeometryModules = {
  'directory-picker-browse': 'DirectoryBrowser',
  'workspace': 'RenameForm, WorkspaceDialogs',
  'plugin-manager': 'InstallDialog'
};
const hostGeometryFixture = t => workspaceOverlayFixture(t, { withHostTheme: true,
  mountWindow: bootHostWindowGeometry, hostWindows: hostGeometryModules });

test('host window geometry: actual standard and risk dialogs fit inside the frame', { skip: modelPickerBrowserSkip }, async t => {
  const { page } = await hostGeometryFixture(t);
  const open = name => page.getByRole('button', { name, exact: true }).click();
  const standard = page.getByRole('dialog', { name: 'Standard host window' });
  const risk = page.getByRole('dialog', { name: 'Risk warning' });
  await open('standard');
  await standard.waitFor();
  assert.equal((await standard.boundingBox()).width, 380);
  const light = await standard.evaluate(node => getComputedStyle(node).backgroundColor);
  await page.evaluate(() => {
    hostWindowsFixture.color('dark');
    document.body.style.setProperty('--dsh-frame-overlay-top', '36px');
  });
  await page.setViewportSize({ width: 278, height: 135 });
  const box = await assertWithinViewport(standard, 278, 135);
  assert.ok(box.y >= 36);
  const geometry = await standard.evaluate(node => ({ x: node.scrollWidth, w: node.clientWidth, y: node.scrollHeight,
    h: node.clientHeight, ink: getComputedStyle(node).backgroundColor, overflow: getComputedStyle(node).overflowY }));
  assert.equal(geometry.x, geometry.w);
  assert.ok(geometry.y > geometry.h);
  assert.equal(geometry.overflow, 'auto');
  assert.notEqual(geometry.ink, light);
  await standard.getByRole('button', { name: 'Accept standard' }).click();
  await standard.waitFor({ state: 'detached' });
  await page.waitForFunction(() => document.activeElement?.textContent === 'standard');

  await page.setViewportSize({ width: 900, height: 640 });
  await open('risk');
  await risk.waitFor();
  assert.equal((await risk.boundingBox()).width, 440);
  const checkbox = risk.getByRole('checkbox', { name: 'I understand' });
  const confirm = risk.getByRole('button', { name: 'Confirm risk' });
  assert.equal((await checkbox.boundingBox()).width, 14);
  assert.ok(await confirm.isDisabled());
  await page.setViewportSize({ width: 278, height: 135 });
  await assertWithinViewport(risk, 278, 135);
  assert.equal(await risk.evaluate(node => node.scrollWidth - node.clientWidth), 0);
  await checkbox.check();
  await confirm.click();
  await risk.waitFor({ state: 'detached' });
  assert.equal(await page.evaluate(() => hostWindowsFixture.calls.warning), 1);
});

test('host window signatures: native name forms use compact fields only on the installed release', { skip: modelPickerBrowserSkip }, async t => {
  const { page } = await hostGeometryFixture(t);
  const marker = () => page.locator('body').getAttribute('data-dsc-host-windows');
  assert.equal(await page.evaluate(() => hostWindowsFixture.releaseVersion), '0.3.0-rc.2');
  assert.equal(await marker(), '0.3.0-rc.2');
  const fieldSelector = '.GAkraW_renameInput[data-modal-autofocus], .wnFoaW_renameInput[data-modal-autofocus]';
  const inline = page.getByRole('textbox', { name: 'Unrelated inline field' });
  const original = await inline.evaluate(node => getComputedStyle(node).height);
  const measure = field => field.evaluate(node => {
    const s = getComputedStyle(node);
    return [s.height, s.borderRadius, s.backgroundColor, s.borderTopColor];
  });
  for (const name of ['chat', 'project']) {
    await page.getByRole('button', { name, exact: true }).click();
    const dialog = page.getByRole('dialog', { name: name === 'chat' ? 'rename.session.title' : 'rename.workspace.title' });
    const field = dialog.locator(fieldSelector);
    await field.waitFor();
    const [height, radius, fill, focusEdge] = await measure(field);
    assert.deepEqual([height, radius, fill, focusEdge], ['36px', '8px', 'rgb(255, 255, 255)', 'rgb(0, 122, 204)']);
    assert.equal(await inline.evaluate(node => getComputedStyle(node).height), original);
    await field.fill('Validated ' + name);
    await dialog.getByRole('button', { name: 'rename', exact: true }).click();
    await dialog.waitFor({ state: 'detached' });
  }
  await page.getByRole('button', { name: 'chat', exact: true }).click();
  const field = page.getByRole('dialog', { name: 'rename.session.title' }).locator(fieldSelector);
  const active = await measure(field);

  for (const version of ['0.3.0-rc.3', null]) {
    await page.evaluate(value => hostWindowsFixture.enable(value), version);
    assert.equal(await marker(), null);
    assert.notEqual((await measure(field))[0], active[0]);
  }
  await page.evaluate(() => hostWindowsFixture.enable());
  assert.deepEqual(await measure(field), active);
  const unrelated = await field.evaluate(node => {
    const wrapper = node.closest('.YND1Ca_root[role="presentation"]').cloneNode(true);
    wrapper.querySelector('.YND1Ca_mask[aria-hidden="true"]').className = 'fixture-next-host-mask';
    document.body.appendChild(wrapper);
    const height = getComputedStyle(wrapper.querySelector('input')).height;
    wrapper.remove();
    return height;
  });
  assert.notEqual(unrelated, active[0], 'a changed host signature fails closed');
  await page.evaluate(() => hostWindowsFixture.disable());
  assert.equal(await marker(), null);
  assert.equal(await page.locator('body').getAttribute('data-dsh-codex-style'), null);
  assert.notEqual((await measure(field))[0], active[0]);
  assert.deepEqual(await page.evaluate(() => hostWindowsFixture.calls.rename),
    [['native-chat', 'Validated chat'], ['native-project', 'Validated project']]);
});

test('host window geometry: real directory parent and child keep separate scroll and Escape ownership', { skip: modelPickerBrowserSkip }, async t => {
  const { page } = await hostGeometryFixture(t);
  const opener = page.getByRole('button', { name: 'directory', exact: true });
  const parent = page.getByRole('dialog', { name: 'browser.title' });
  const child = page.getByRole('dialog', { name: 'browser.newFolder' });
  const trigger = parent.getByRole('button', { name: 'browser.newFolder' });
  const create = child.getByRole('button', { name: 'browser.create' });
  const field = child.getByRole('textbox', { name: 'browser.folderName' });
  const archiveDialog = page.locator('.dsc-archive-confirm__panel');
  await opener.click();
  await parent.getByRole('button', { name: 'Folder 0' }).waitFor();
  const normal = await parent.boundingBox();
  assert.deepEqual([normal.width, normal.height], [680, 500]);
  const editor = parent.getByRole('button', { name: 'browser.editPath' });
  await editor.click();
  const pathInput = parent.locator('._3zXc5G_pathInput');
  await pathInput.waitFor();
  assert.ok((await pathInput.inputValue()).startsWith('/fixture/home/'));
  await pathInput.press('Escape');
  await pathInput.waitFor({ state: 'detached' });
  assert.ok(await parent.isVisible());

  await page.setViewportSize({ width: 278, height: 135 });
  await assertWithinViewport(parent, 278, 135);
  const directory = await parent.evaluate(node => ({
    scroll: node.scrollHeight, height: node.clientHeight, width: node.clientWidth, scrollWidth: node.scrollWidth,
    column: node.querySelector('._3zXc5G_column').clientHeight
  }));
  assert.ok(directory.scroll > directory.height && directory.column >= 96, JSON.stringify(directory));
  assert.equal(directory.width, directory.scrollWidth);
  await trigger.click();
  await assertWithinViewport(child, 278, 135);
  assert.equal((await field.boundingBox()).height, 36);
  assert.equal(await field.evaluate(node => node === document.activeElement), true);
  await page.locator('#start-archive').evaluate(button => button.click());
  await page.waitForFunction(() => overlayFixture.archivePending() === 's1');
  assert.equal(await archiveDialog.count(), 0);
  await page.keyboard.press('Escape');
  await child.waitFor({ state: 'detached' });
  assert.ok(await parent.isVisible());
  assert.equal(await archiveDialog.count(), 0);
  await page.keyboard.press('Escape');
  await parent.waitFor({ state: 'detached' });
  await archiveDialog.waitFor();
  await page.keyboard.press('Escape');
  await archiveDialog.waitFor({ state: 'detached' });
  assert.deepEqual(await archiveCalls(page), [['s1', false]]);

  await opener.click();
  await trigger.click();
  await field.fill('新建项目');
  await create.click();
  await child.getByRole('alert').filter({ hasText: 'Fixture creation failed' }).waitFor();
  assert.equal(await field.inputValue(), '新建项目');
  await create.click();
  await child.waitFor({ state: 'detached' });
  const chosenRow = parent.locator('._3zXc5G_column').getByRole('button', { name: '新建项目', exact: true });
  await chosenRow.waitFor();
  assert.equal(await chosenRow.getAttribute('aria-current'), 'true');
  await parent.getByRole('button', { name: 'browser.open' }).click();
  await parent.waitFor({ state: 'detached' });
  assert.deepEqual(await page.evaluate(() => hostWindowsFixture.calls.create), [
    ['/fixture/home', '新建项目'], ['/fixture/home', '新建项目']
  ]);
  assert.deepEqual(await page.evaluate(() => hostWindowsFixture.calls.choose), ['/fixture/home/新建项目']);
});

test('host window geometry: real install wizard keeps its short-window actions reachable', { skip: modelPickerBrowserSkip }, async t => {
  const { page } = await hostGeometryFixture(t);
  const opener = page.getByRole('button', { name: 'wizard', exact: true });
  const wizard = page.locator('.YND1Ca_dialog.V7pFBG_installDialog:has(.V7pFBG_wizard)');
  const scroll = wizard.locator('.V7pFBG_wizardScroll');
  await opener.click();
  await wizard.waitFor();
  assert.equal((await wizard.boundingBox()).width, 560);
  assert.equal(await scroll.evaluate(node => getComputedStyle(node).overflowY), 'auto');
  await page.setViewportSize({ width: 278, height: 135 });
  await assertWithinViewport(wizard, 278, 135);
  assert.equal(await scroll.evaluate(node => getComputedStyle(node).overflowY), 'visible');
  assert.ok(await wizard.evaluate(node => node.scrollHeight > node.clientHeight && node.scrollWidth === node.clientWidth));
  await wizard.getByRole('button', { name: 'installRetry', exact: true }).click();
  await wizard.waitFor({ state: 'detached' });
  await opener.click();
  await wizard.locator('.V7pFBG_wizardBack').click();
  await wizard.waitFor({ state: 'detached' });
  assert.deepEqual(await page.evaluate(() => [hostWindowsFixture.calls.retry, hostWindowsFixture.calls.back]), [1, 1]);
});

function bootHostWindowShell(R, plugin, root, { style, pick, releaseVersion, mountTheme, archive, archiveUI }) {
  const h = R.createElement;
  const { createDocumentPortal } = fixtureModules['@deepseek-ai/dsh-client-ui-renderer'].fixture;
  const Portal = createDocumentPortal(document);
  const useDocumentPortal = () => Portal;
  const { ImageLightbox } = fixtureModules['@deepseek-ai/dsh-client-ui-primitives'];
  const { SettingsRoot } = pick('settings-general');
  const { ShortcutReference } = pick('shortcuts');
  const { PlatformOverlay, OnboardingSurface, OnboardingConfirmation, SignInDialog, SignOutDialog } = pick('settings-account');
  const theme = mountTheme(plugin, style, releaseVersion);
  const app = document.getElementById('fixture');
  app.id = 'root';
  app.removeAttribute('style');
  app.style.opacity = '0.88';
  const frame = platform => {
    const html = document.documentElement;
    html.toggleAttribute('data-windows-titlebar', platform === 'windows');
    if (platform === 'darwin') html.dataset.platform = 'darwin';
    else delete html.dataset.platform;
    html.style.setProperty('--dsh-frame-overlay-top', platform === 'windows' ? '36px' : platform === 'darwin' ? '44px' : '24px');
    html.style.setProperty('--dsh-frame-chrome-top', platform === 'windows' ? '36px' : '0px');
    html.style.setProperty('--dsh-windows-titlebar-height', '36px');
  };
  const calls = { recording: [], edits: [], applied: [], open: [], bounds: [], close: 0, signIn: 0, signOut: 0, skip: 0 };
  const bridge = {
    async open(page, rect) {
      calls.open.push({ page, rect });
      if (calls.open.length === 1) throw Error('stub bridge open failed');
    },
    async setBounds(rect) { calls.bounds.push(rect); },
    async close() { calls.close++; }
  };
  const t = (key, params) => ({
    trigger: 'Open settings', title: 'Keyboard shortcuts', search: 'Search shortcuts',
    'edit-label': 'Edit ' + params?.command, record: 'Record shortcut', 'reset-all': 'Reset all shortcuts',
    'reset-title': 'Reset custom shortcuts?', 'modified-count': params?.count + ' modified',
    reset: 'Reset', cancel: 'Cancel', close: 'Close', 'clear-search': 'Clear search', empty: 'No shortcuts',
    loginTitle: 'Sign in', signIn: 'Continue to sign in', signOut: 'Sign out',
    onboardingSkipTitle: 'Skip onboarding?', onboardingKeepSetting: 'Keep setting up', onboardingEnter: 'Enter',
    loginDescription: 'Continue in the browser. '.repeat(14),
    signOutRunningDescription: 'A session is still running. '.repeat(14),
    onboardingSkipDescription: 'You can finish setting up later. '.repeat(14)
  })[key] ?? key;
  const sections = Array.from({ length: 24 }, (_, index) => ({
    id: 'section-' + index, label: 'Settings section ' + index
  }));
  const renderSlot = (name, props, options) => {
    if (name === 'settings.launcher') return options.fallback;
    if (name === 'settings.header') return 'Settings';
    if (name === 'settings.close') return 'Close settings';
    if (name === 'settings.trigger') return 'Settings gear';
    if (name === 'settings.section') return h('div', null,
      ...Array.from({ length: 28 }, (_, index) => h('p', { key: index }, options.only + ' · option ' + index)),
      options.only === 'section-5' && h('p', null, 'C:/fixture/' + 'LongSettingValueWithoutBreaks'.repeat(8)),
      h('button', { type: 'button', style: { width: 80, height: 28 },
        onClick: () => calls.applied.push(options.only) }, 'Apply'));
    return null;
  };
  const shortcuts = Array.from({ length: 28 }, (_, index) => ({
    id: index === 0 ? 'inbox.open' : 'fixture.' + index,
    label: index === 0 ? 'Open inbox' : 'Command ' + index,
    aliases: [], keys: index ? ['Control', '+', 'K'] : ['Control', '+', 'I'],
    aria: index ? 'Control+K' : 'Control+I', modified: index === 0,
    binding: { code: index ? 'KeyK' : 'KeyI', modifiers: ['control'] }
  }));
  const configInitial = { status: 'ready', revision: 12, document: { profiles: {
    'web:windows': { 'inbox.open': { code: 'KeyI', modifiers: ['control'] } }
  } } };
  const recording = async active => { calls.recording.push(active); };
  const describeBinding = binding => ({ binding, conflicts: [], issue: null, keys: ['Control', '+', '/'] });
  const src = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="760" height="470"><rect width="760" height="470" fill="teal"/></svg>');
  const noop = () => {};
  const readySession = { phase: 'ready', byId: { s1: { retainedBy: { mainView: 1 }, blank: false } } };
  const closedAccount = { view: { status: 'idle' } };
  function Fixture() {
    const [active, setActive] = R.useState('');
    const [section, setSection] = R.useState('section-0');
    const [query, setQuery] = R.useState('');
    const [config, setConfig] = R.useState(configInitial);
    const [skip, setSkip] = R.useState(false);
    const close = R.useCallback(() => setActive(''), []);
    const settings = { open: active === 'settings', activeId: section };
    const edit = async (operation, revision) => {
      calls.edits.push({ operation, revision });
      setConfig(previous => ({ ...previous, revision: previous.revision + 1,
        document: operation.type === 'reset-all' ? { profiles: {} } : previous.document }));
      return { status: 'saved' };
    };
    const finish = () => { setSkip(false); close(); };
    return h('div', { 'data-window-fixture-ready': '' },
      archiveUI,
      h('button', { onClick: event => archive.request('s1', [event.currentTarget]) }, 'Archive fixture chat'),
      h(SettingsRoot, {
        wide: true, t, renderSlot, useDocumentPortal,
        renderFactorySlot: (name, props) => name === 'settings.section.view'
          ? renderSlot('settings.section', {}, { only: props.id }) : null,
        useStore: selector => selector(settings), reconnect: noop,
        useConnectionState: selector => selector('connected'), useSessions: selector => selector(readySession),
        useSections: selector => selector(sections), useOnboardingSteps: selector => selector([]),
        useDesktopUpdate: selector => selector({}), useShortcuts: selector => selector([]), openDesktopUpdate: noop,
        actions: { open: () => setActive('settings'), close, select: setSection,
          openSection: id => { setSection(id); setActive('settings'); } }
      }),
      ...['shortcuts', 'platform', 'onboarding', 'sign-in', 'sign-out', 'lightbox'].map(name =>
        h('button', { key: name, onClick: () => setActive(name) }, name)),
      h(ShortcutReference, {
        useStore: selector => selector({ open: active === 'shortcuts', query, focusRequest: 0 }),
        useCatalog: selector => selector(shortcuts), useFixedCatalog: selector => selector([]),
        useConfig: selector => selector(config), actions: { close, search: setQuery },
        t, edit, recording, describeBinding, platform: 'windows', runtime: 'web'
      }),
      active === 'platform' && h(PlatformOverlay, {
        Portal, bridge, page: 'billing', loadingLabel: 'Loading platform', failureLabel: 'Cannot load platform',
        retryLabel: 'Retry platform', backLabel: 'Back to application', onClose: close
      }),
       active === 'onboarding' && h(Portal, null, h(OnboardingSurface, null,
        h('article', null, h('h2', null, 'Onboarding'),
          h('button', { onClick: () => setSkip(true) }, 'Skip setup'),
          h('button', { onClick: finish }, 'Finish setup')),
        skip && h(OnboardingConfirmation, { t, kind: 'skip', busy: false, onContinueSetup: () => setSkip(false),
          onClose: () => setSkip(false), onSkip: () => { calls.skip++; finish(); } }))),
      active === 'sign-in' && h(SignInDialog, {
        account: closedAccount, t, colorScheme: 'light', close, useApiKey: close,
        start: async () => { calls.signIn++; throw Error('stub login failed'); }, cancel: async () => {}
      }),
      active === 'sign-out' && h(SignOutDialog, { t, running: true, close,
        signOut: async () => { calls.signOut++; if (calls.signOut === 1) throw Error('stub logout failed'); } }),
      active === 'lightbox' && h(ImageLightbox, {
        src, alt: '附件图像'.repeat(35) + '.png', labels: { dialog: 'Attachment preview', close: 'Close preview' },
        onClose: close
      }));
  }
  theme.enable();
  frame('windows');
  globalThis.windowShellFixture = { calls, frame, ...theme };
  root.render(h(Fixture));
}

const hostShellFixture = (t, { sourceArchiveHelper = false } = {}) => workspaceOverlayFixture(t, {
  withHostTheme: true, mountWindow: bootHostWindowShell, sourceArchiveHelper,
  hostWindows: {
    'settings-general': 'SettingsRoot',
    'shortcuts': 'ShortcutReference',
    'settings-account': 'PlatformOverlay, OnboardingSurface, OnboardingConfirmation, SignInDialog, SignOutDialog'
  }
});

test('host window shell: settings keeps its own scroll regions and frame layout', { skip: modelPickerBrowserSkip }, async t => {
  const { page } = await hostShellFixture(t);
  // Exercise the current source stylesheet without rebuilding or altering the native ASAR routes.
  const sourceCSS = await readFile(new URL('../src/host-windows.css', import.meta.url), 'utf8');
  await page.evaluate(css => {
    const style = document.createElement('style');
    style.dataset.dscHostWindowsTest = '';
    style.textContent = css;
    document.head.appendChild(style);
  }, sourceCSS);
  const trigger = page.getByRole('button', { name: 'Open settings' });
  const panel = page.getByRole('dialog', { name: 'Settings', exact: true });
  const optionList = panel.locator('.AnXs9G_options');
  const nav = panel.locator('.AnXs9G_navList');
  const section = index => nav.getByRole('button', { name: 'Settings section ' + index, exact: true });
  const close = panel.getByRole('button', { name: 'Close settings' });
  const marker = () => page.locator('body').getAttribute('data-dsc-host-windows');
  const grid = () => panel.evaluate(node => getComputedStyle(node).gridTemplateColumns);
  const read = () => panel.evaluate(node => {
    const s = getComputedStyle(node), row = getComputedStyle(node.querySelector('.AnXs9G_navCell'));
    return [s.backgroundColor, s.borderRadius, row.height];
  });
  const scroll = locator => locator.evaluate(node => ({ y: node.scrollHeight, h: node.clientHeight, x: node.scrollWidth, w: node.clientWidth }));
  await trigger.click();
  assert.deepEqual(await panel.boundingBox(), { x: 50, y: 36, width: 800, height: 568 });
  assert.equal(await grid(), '188px 612px', 'verified rc.2 restores the nav while retaining the details width');
  assert.equal(await marker(), '0.3.0-rc.2');
  assert.ok(await section(0).evaluate(el => document.activeElement === el));
  const windows = await read();
  assert.deepEqual(windows, ['rgb(255, 255, 255)', '20px', '36px']);
  for (const pane of [nav, optionList]) {
    const box = await scroll(pane);
    assert.ok(box.y > box.h && box.h > 0 && box.x === box.w, JSON.stringify(box));
  }
  await section(20).click();
  await optionList.getByText('section-20 · option 0', { exact: true }).waitFor();
  assert.equal(await section(20).getAttribute('aria-current'), 'true');
  await page.evaluate(() => { windowShellFixture.frame('darwin'); windowShellFixture.color('dark'); });
  assert.deepEqual(await panel.boundingBox(), { x: 50, y: 44, width: 800, height: 552 });
  assert.equal(await grid(), '188px 612px');
  assert.deepEqual(await read(), ['rgb(45, 45, 45)', '20px', '36px']);
  await page.evaluate(() => windowShellFixture.enable('future-release'));
  assert.equal(await marker(), null, 'unknown releases must not opt in to Settings geometry');
  assert.deepEqual(await panel.boundingBox(), { x: 38, y: 44, width: 824, height: 552 });
  assert.equal(await grid(), '212px 612px', 'unknown releases retain the real rc.2 native grid');
  assert.deepEqual((await read()).slice(1), ['28px', '40px'], 'unknown releases retain native radius and density');
  await page.evaluate(() => windowShellFixture.enable());
  assert.equal(await marker(), '0.3.0-rc.2');
  assert.deepEqual(await panel.boundingBox(), { x: 50, y: 44, width: 800, height: 552 });
  assert.equal(await grid(), '188px 612px');
  const originalMask = await panel.evaluate(node => {
    const mask = node.previousElementSibling, original = mask.className;
    mask.className = 'changed-settings-mask';
    return original;
  });
  assert.deepEqual(await panel.boundingBox(), { x: 38, y: 44, width: 824, height: 552 });
  assert.equal(await grid(), '212px 612px', 'an incomplete Settings signature restores native geometry');
  assert.deepEqual((await read()).slice(1), ['28px', '40px']);
  await panel.evaluate((node, original) => { node.previousElementSibling.className = original; }, originalMask);
  assert.deepEqual(await panel.boundingBox(), { x: 50, y: 44, width: 800, height: 552 });
  assert.equal(await grid(), '188px 612px');
  assert.deepEqual((await read()).slice(1), ['20px', '36px']);
  await page.evaluate(() => windowShellFixture.disable());
  assert.equal(await marker(), null, 'disabling removes the verified release marker');
  assert.deepEqual(await panel.boundingBox(), { x: 38, y: 44, width: 824, height: 552 });
  assert.equal(await grid(), '212px 612px');
  assert.deepEqual((await read()).slice(1), ['28px', '40px']);
  await page.evaluate(() => { windowShellFixture.enable(); windowShellFixture.frame('web'); });
  await page.setViewportSize({ width: 768, height: 640 });
  assert.deepEqual(await panel.boundingBox(), { x: 24, y: 24, width: 720, height: 592 });
  assert.equal(await grid(), '188px 532px', 'the desktop panel retains the host max-width');
  await page.setViewportSize({ width: 767, height: 640 });
  assert.deepEqual(await panel.boundingBox(), { x: 0, y: 0, width: 767, height: 640 });
  assert.equal((await read())[1], '0px', 'the native 767px breakpoint owns the flat full-width shell');
  await page.setViewportSize({ width: 278, height: 135 });
  assert.deepEqual(await panel.boundingBox(), { x: 0, y: 0, width: 278, height: 135 });
  assert.equal((await read())[1], '0px', 'the host web breakpoint owns the flat shell');
  const horizontal = await scroll(nav);
  assert.ok(horizontal.x > horizontal.w && horizontal.y === horizontal.h, JSON.stringify(horizontal));
  const narrowOptions = await scroll(optionList);
  assert.ok(narrowOptions.y > narrowOptions.h && narrowOptions.h > 0 && narrowOptions.x === narrowOptions.w);
  await section(5).click();
  await optionList.getByText('section-5 · option 0', { exact: true }).waitFor();
  await page.evaluate(() => windowShellFixture.frame('windows'));
  const shortWindows = await assertWithinViewport(panel, 278, 135);
  assert.equal(shortWindows.y, 36);
  assert.ok((await scroll(nav)).h >= 24);
  await assertWithinViewport(close, 278, 135);
  await close.click();
  await panel.waitFor({ state: 'detached' });
  await page.waitForFunction(() => document.activeElement?.getAttribute('aria-label') === 'Open settings');
});

test('host window shell: extremely narrow desktop settings keep the details readable and clickable', { skip: modelPickerBrowserSkip }, async t => {
  const { page } = await hostShellFixture(t);
  await page.setViewportSize({ width: 278, height: 135 });
  const trigger = page.getByRole('button', { name: 'Open settings' });
  const panel = page.getByRole('dialog', { name: 'Settings', exact: true });
  const nav = panel.locator('.AnXs9G_navList');
  const options = panel.locator('.AnXs9G_options');
  const section = nav.getByRole('button', { name: 'Settings section 5', exact: true });
  await trigger.click();
  assert.deepEqual(await assertWithinViewport(panel, 278, 135), { x: 24, y: 36, width: 230, height: 63 });
  await section.click();
  assert.equal(await section.getAttribute('aria-current'), 'true');
  const paragraph = options.getByText('section-5 · option 0', { exact: true });
  const details = () => options.evaluate(node => ({
    width: node.clientWidth, scrollWidth: node.scrollWidth, height: node.clientHeight,
    scrollHeight: node.scrollHeight, paragraphWidth: node.querySelector('p').getBoundingClientRect().width
  }));
  const usable = await details();
  assert.ok(usable.paragraphWidth >= 80 && usable.scrollWidth === usable.width
    && usable.scrollHeight > usable.height && usable.height >= 28, JSON.stringify(usable));
  await paragraph.scrollIntoViewIfNeeded();
  const navScroll = await nav.evaluate(node => node.scrollTop);
  const apply = options.getByRole('button', { name: 'Apply', exact: true });
  await apply.scrollIntoViewIfNeeded();
  assert.ok(await apply.evaluate(button => {
    const b = button.getBoundingClientRect(), host = button.closest('.AnXs9G_options').getBoundingClientRect();
    return b.left >= host.left && b.right <= host.right && b.top >= host.top && b.bottom <= host.bottom + 1;
  }), 'the whole action must be reachable, not only a clipped fragment');
  await apply.click();
  assert.ok(await options.evaluate(node => node.scrollTop > 0));
  assert.equal(await nav.evaluate(node => node.scrollTop), navScroll);
  assert.deepEqual(await page.evaluate(() => windowShellFixture.calls.applied), ['section-5']);

  await page.evaluate(() => windowShellFixture.enable('future-release'));
  const native = await details();
  assert.ok(native.paragraphWidth < usable.paragraphWidth && native.width < usable.width,
    'unknown releases retain the unmodified desktop grid');
  await page.evaluate(() => windowShellFixture.enable());
  await panel.getByRole('button', { name: 'Close settings' }).click();
  await panel.waitFor({ state: 'detached' });
  await page.waitForFunction(() => document.activeElement?.getAttribute('aria-label') === 'Open settings');
});

test('host window shell: shortcut search recording and nested reset stay reachable', { skip: modelPickerBrowserSkip }, async t => {
  const { page } = await hostShellFixture(t);
  const open = page.getByRole('button', { name: 'shortcuts', exact: true });
  const panel = page.getByRole('dialog', { name: 'Keyboard shortcuts' });
  const search = panel.getByRole('searchbox', { name: 'Search shortcuts' });
  const field = panel.getByRole('search', { name: 'Search shortcuts' });
  const edit = panel.getByRole('button', { name: 'Edit Open inbox', exact: true });
  const list = panel.locator('.St8tea_list');
  await open.click();
  assert.equal((await panel.boundingBox()).width, 480);
  assert.ok(await search.evaluate(node => node === document.activeElement));
  assert.deepEqual(await field.evaluate(node => {
    const s = getComputedStyle(node); return [s.height, s.borderRadius, s.borderColor];
  }), ['36px', '8px', 'rgb(0, 122, 204)']);
  assert.ok(await list.evaluate(node => node.scrollHeight > node.clientHeight && getComputedStyle(node).overflowY === 'auto'));
  await page.evaluate(() => windowShellFixture.color('dark'));
  await page.setViewportSize({ width: 278, height: 135 });
  const narrow = await assertWithinViewport(panel, 278, 135);
  assert.ok(narrow.y >= 36 && narrow.height >= 50);
  const contents = panel.locator('.St8tea_contents');
  assert.ok(await contents.evaluate(node => node.scrollHeight > node.clientHeight && node.scrollWidth === node.clientWidth
    && getComputedStyle(node).overflowY === 'auto'));
  await search.fill('Open inbox');
  assert.equal(await edit.count(), 1);
  assert.equal(await panel.getByRole('button', { name: 'Edit Command 1', exact: true }).count(), 0);
  await edit.click();
  const recorder = panel.getByRole('button', { name: 'Record shortcut' });
  await recorder.waitFor();
  await page.waitForFunction(() => document.activeElement?.getAttribute('aria-label') === 'Record shortcut');
  await recorder.press('Escape');
  await recorder.waitFor({ state: 'detached' });
  assert.ok(await panel.isVisible());
  await edit.click();
  await recorder.press('Control+/');
  await recorder.waitFor({ state: 'detached' });
  const resetAll = panel.getByRole('button', { name: 'Reset all shortcuts' });
  const resetDialog = page.getByRole('dialog', { name: 'Reset custom shortcuts?' });
  await resetAll.click();
  await assertWithinViewport(resetDialog, 278, 135);
  await page.keyboard.press('Escape');
  await resetDialog.waitFor({ state: 'detached' });
  assert.ok(await resetAll.evaluate(node => document.activeElement === node));
  await resetAll.click();
  await resetDialog.getByRole('button', { name: 'Reset', exact: true }).click();
  await resetDialog.waitFor({ state: 'detached' });
  assert.ok(await resetAll.isDisabled());
  const calls = await page.evaluate(() => windowShellFixture.calls);
  assert.deepEqual(calls.recording, [true, false, true, false]);
  assert.deepEqual(calls.edits, [
    { operation: { type: 'set', id: 'inbox.open', binding: { code: 'Slash', modifiers: ['control'] } }, revision: 12 },
    { operation: { type: 'reset-all' }, revision: 13 }
  ]);
  await panel.getByRole('button', { name: 'Close', exact: true }).click();
  await panel.waitFor({ state: 'detached' });
  assert.ok(await open.evaluate(node => document.activeElement === node));
});

test('host window shell: platform styling preserves native viewport bounds and background inertness', { skip: modelPickerBrowserSkip }, async t => {
  const { page } = await hostShellFixture(t);
  const open = page.getByRole('button', { name: 'platform', exact: true });
  const overlay = page.getByRole('dialog', { name: 'Back to application' });
  const viewport = overlay.locator('.MKE-pW_viewport');
  const header = overlay.locator('.MKE-pW_header');
  const back = overlay.getByRole('button', { name: 'Back to application' });
  const bounds = async locator => {
    const rect = await locator.boundingBox();
    assert.ok(rect);
    return rect;
  };
  const color = locator => locator.evaluate(node => getComputedStyle(node).backgroundColor);
  await open.click();
  assert.ok(await page.locator('#root').evaluate(node => node.inert));
  assert.ok(await back.evaluate(node => node === document.activeElement));
  assert.equal(await header.getAttribute('data-window-drag'), 'true');
  const failure = overlay.getByText('Cannot load platform');
  await failure.waitFor();
  const initial = { x: 0, y: 84, width: 900, height: 556 };
  assert.deepEqual(await bounds(viewport), initial);
  assert.deepEqual(await page.evaluate(() => windowShellFixture.calls.open), [{ page: 'billing', rect: initial }]);
  assert.equal(await color(overlay), 'rgb(243, 243, 243)');
  // The portal can appear under the pointer from the opener click.
  await back.hover();
  assert.equal(await color(back), 'rgb(245, 245, 245)');
  await page.mouse.move(890, 620);
  assert.equal(await color(back), 'rgb(255, 255, 255)');
  await page.evaluate(() => windowShellFixture.enable('future-release'));
  assert.deepEqual(await bounds(viewport), initial);
  assert.notEqual(await color(back), 'rgb(255, 255, 255)');
  await page.evaluate(() => { windowShellFixture.enable(); windowShellFixture.color('dark'); });
  assert.deepEqual(await bounds(viewport), initial);
  assert.equal(await color(overlay), 'rgb(15, 15, 15)');
  await overlay.getByRole('button', { name: 'Retry platform' }).click();
  await failure.waitFor({ state: 'detached' });
  assert.deepEqual(await page.evaluate(() => windowShellFixture.calls.open[1]), { page: 'billing', rect: initial });
  await page.setViewportSize({ width: 278, height: 135 });
  assert.deepEqual(await bounds(viewport), { x: 0, y: 84, width: 278, height: 51 });
  await page.waitForFunction(() => windowShellFixture.calls.bounds.at(-1)?.height === 51);
  assert.deepEqual(await page.evaluate(() => windowShellFixture.calls.bounds.at(-1)), { x: 0, y: 84, width: 278, height: 51 });
  await back.click();
  await overlay.waitFor({ state: 'detached' });
  assert.equal(await page.evaluate(() => windowShellFixture.calls.close), 2);
  assert.ok(await open.evaluate(node => document.activeElement === node && !document.querySelector('#root').inert));
});

test('host window shell: onboarding and account confirmations preserve their own dismissal flows', { skip: modelPickerBrowserSkip }, async t => {
  const { page } = await hostShellFixture(t);
  const open = name => page.getByRole('button', { name, exact: true }).click();
  const overlay = page.locator('.kBGKfW_onboardingOverlay');
  const stage = overlay.locator('.kBGKfW_onboardingStage');
  const dialog = name => page.getByRole('dialog', { name, exact: true });
  const rootState = () => page.locator('#root').evaluate(node => [node.inert, node.style.opacity]);
  const paint = () => overlay.evaluate(node => getComputedStyle(node).backgroundColor);
  await open('onboarding');
  assert.deepEqual(await rootState(), [true, '0']);
  assert.equal(await paint(), 'rgb(243, 243, 243)');
  assert.deepEqual(await stage.boundingBox(), { x: 0, y: 0, width: 900, height: 640 });
  assert.equal(await overlay.locator('.kBGKfW_dragBand').getAttribute('data-window-drag'), 'true');
  assert.equal(await stage.getAttribute('data-window-drag-controls'), 'true');
  await page.evaluate(() => windowShellFixture.frame('darwin'));
  assert.equal(await paint(), 'rgba(0, 0, 0, 0)', 'native macOS background is not painted over');
  await page.evaluate(() => { windowShellFixture.frame('windows'); windowShellFixture.color('dark'); });
  assert.equal(await paint(), 'rgb(15, 15, 15)');
  await page.setViewportSize({ width: 278, height: 135 });
  const prompt = dialog('Skip onboarding?');
  const skip = stage.getByRole('button', { name: 'Skip setup' });
  await skip.click();
  await assertWithinViewport(prompt, 278, 135);
  await prompt.getByRole('button', { name: 'Keep setting up' }).click();
  await prompt.waitFor({ state: 'detached' });
  assert.deepEqual(await rootState(), [true, '0']);
  await skip.click();
  await prompt.getByRole('button', { name: 'Enter', exact: true }).click();
  await overlay.waitFor({ state: 'detached' });
  assert.deepEqual(await rootState(), [false, '0.88']);
  assert.equal(await page.evaluate(() => windowShellFixture.calls.skip), 1);
  await open('sign-in');
  const login = dialog('Sign in');
  await assertWithinViewport(login, 278, 135);
  await login.getByRole('button', { name: 'Continue to sign in' }).click();
  const failure = dialog('failureTitle');
  await assertWithinViewport(failure, 278, 135);
  await failure.getByRole('button', { name: 'Close', exact: true }).click();
  await failure.waitFor({ state: 'detached' });
  await open('sign-out');
  const logout = dialog('Sign out');
  await assertWithinViewport(logout, 278, 135);
  const submit = logout.getByRole('button', { name: 'Sign out', exact: true });
  await submit.click();
  await logout.getByRole('alert').waitFor();
  await submit.click();
  await logout.waitFor({ state: 'detached' });
  assert.deepEqual(await page.evaluate(() => [windowShellFixture.calls.signIn, windowShellFixture.calls.signOut]), [1, 2]);
});

for (const outcome of ['resume', 'reset', 'already archived']) {
  test('archive dialog: defers a late refusal behind real onboarding — ' + outcome, { skip: modelPickerBrowserSkip }, async t => {
    const { page } = await hostShellFixture(t, { sourceArchiveHelper: true });
    const request = page.getByRole('button', { name: 'Archive fixture chat' });
    const opener = page.getByRole('button', { name: 'onboarding', exact: true });
    const surface = page.locator('.kBGKfW_onboardingOverlay');
    const finish = surface.getByRole('button', { name: 'Finish setup' });
    const confirm = page.locator('.dsc-archive-confirm__panel');
    const focused = locator => locator.evaluate(node => node === document.activeElement);
    await page.evaluate(() => overlayFixture.deferArchiveRefusal());
    await request.click();
    assert.deepEqual(await archiveCalls(page), [['s1', false]]);
    await opener.click();
    await surface.waitFor();
    assert.equal(await surface.getAttribute('role'), 'presentation');
    assert.ok(await page.locator('#root').evaluate(node => node.inert));
    await finish.focus();
    await page.evaluate(() => overlayFixture.releaseArchiveRefusal());
    await page.waitForFunction(() => overlayFixture.archivePending() === 's1');
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    assert.equal(await confirm.count(), 0, 'the pending request cannot mount its modal over onboarding');
    assert.ok(await focused(finish), 'onboarding keeps the original focus owner');

    if (outcome === 'resume') {
      await surface.getByRole('button', { name: 'Skip setup' }).click();
      const skip = page.getByRole('dialog', { name: 'Skip onboarding?', exact: true });
      await skip.waitFor();
      await page.keyboard.press('Escape');
      await skip.waitFor({ state: 'detached' });
      assert.equal(await confirm.count(), 0, 'dismissal of a child dialog does not resume the archive early');
    }
    if (outcome === 'reset') await page.evaluate(() => overlayFixture.resetArchive());
    if (outcome === 'already archived') await page.evaluate(() => overlayFixture.archiveFromElsewhere('s1'));
    if (outcome !== 'resume') await page.waitForFunction(() => overlayFixture.archivePending() === undefined);
    await finish.click();
    await surface.waitFor({ state: 'detached' });
    if (outcome === 'resume') {
      await confirm.waitFor();
      assert.ok(await focused(confirm.locator('[data-modal-autofocus]')));
      await page.keyboard.press('Escape');
      await confirm.waitFor({ state: 'detached' });
      await page.waitForFunction(() => document.activeElement?.textContent === 'Archive fixture chat');
    } else {
      assert.equal(await confirm.count(), 0, 'settled requests do not mount again after onboarding leaves');
    }
    assert.equal(await page.evaluate(() => overlayFixture.archivePending()), undefined);
    assert.deepEqual(await archiveCalls(page), [['s1', false]]);
  });
}

test('archive dialog: unknown portal signatures release the archive block', { skip: modelPickerBrowserSkip }, async t => {
  const { page } = await hostShellFixture(t, { sourceArchiveHelper: true });
  const request = page.getByRole('button', { name: 'Archive fixture chat' });
  const opener = page.getByRole('button', { name: 'onboarding', exact: true });
  const surface = page.locator('.kBGKfW_onboardingOverlay');
  const finish = surface.getByRole('button', { name: 'Finish setup' });
  const confirm = page.locator('.dsc-archive-confirm__panel');
  const scenarios = [
    {
      name: 'unknown portal wrapper',
      mutate: () => {
        const wrapper = document.body.querySelector(':scope > [data-document-portal]');
        wrapper.setAttribute('data-document-portal-unknown', '');
        wrapper.removeAttribute('data-document-portal');
      },
      restore: () => {
        const wrapper = document.body.querySelector(':scope > [data-document-portal-unknown]');
        wrapper.removeAttribute('data-document-portal-unknown');
        wrapper.setAttribute('data-document-portal', '');
      }
    },
    {
      name: 'withdrawn onboarding signature',
      mutate: () => document.body.querySelector(':scope > [data-document-portal] > .kBGKfW_onboardingOverlay')
        .setAttribute('role', 'dialog'),
      restore: () => document.body.querySelector(':scope > [data-document-portal] > .kBGKfW_onboardingOverlay')
        .setAttribute('role', 'presentation')
    },
    {
      name: 'unknown host release',
      mutate: () => document.body.setAttribute('data-dsc-host-windows', '0.3.0-rc.3'),
      restore: () => document.body.setAttribute('data-dsc-host-windows', '0.3.0-rc.2')
    }
  ];
  for (const scenario of scenarios) {
    await page.evaluate(() => overlayFixture.deferArchiveRefusal());
    await request.click();
    await opener.click();
    await surface.waitFor();
    await finish.focus();
    await page.evaluate(scenario.mutate);
    await page.evaluate(() => overlayFixture.releaseArchiveRefusal());
    await page.waitForFunction(() => overlayFixture.archivePending() === 's1');
    await confirm.waitFor();
    assert.equal(await confirm.isVisible(), true, `${scenario.name} must not block the archive confirmation`);
    await page.keyboard.press('Escape');
    await confirm.waitFor({ state: 'detached' });
    await page.evaluate(scenario.restore);
    await finish.click();
    await surface.waitFor({ state: 'detached' });
    assert.equal(await page.evaluate(() => overlayFixture.archivePending()), undefined);
  }
});

test('host window shell: native image lightbox keeps the stage, image bounds and focus', { skip: modelPickerBrowserSkip }, async t => {
  const { page } = await hostShellFixture(t);
  const open = page.getByRole('button', { name: 'lightbox', exact: true });
  const panel = page.getByRole('dialog', { name: 'Attachment preview' });
  const stage = panel.locator('.Zz70EW_stage');
  const mask = stage.locator('.Zz70EW_mask');
  const close = panel.getByRole('button', { name: 'Close preview' });
  const image = panel.getByRole('img');
  const color = locator => locator.evaluate(node => getComputedStyle(node).backgroundColor);
  await open.click();
  await page.waitForFunction(() => document.querySelector('.Zz70EW_image')?.naturalWidth === 760);
  assert.deepEqual(await panel.boundingBox(), { x: 0, y: 0, width: 900, height: 640 });
  assert.deepEqual(await stage.boundingBox(), { x: 0, y: 36, width: 900, height: 604 });
  const fullImage = await image.boundingBox();
  assert.equal(await color(close), 'rgb(255, 255, 255)');
  const lightMask = await color(mask);
  assert.ok(await close.evaluate(node => document.activeElement === node));
  await page.evaluate(() => windowShellFixture.disable());
  assert.deepEqual(await image.boundingBox(), fullImage);
  assert.notEqual(await color(mask), lightMask);
  await page.evaluate(() => { windowShellFixture.enable(); windowShellFixture.color('dark'); });
  assert.deepEqual(await image.boundingBox(), fullImage);
  assert.equal(await color(mask), 'rgba(0, 0, 0, 0.65)');
  await page.setViewportSize({ width: 278, height: 135 });
  assert.deepEqual(await stage.boundingBox(), { x: 0, y: 36, width: 278, height: 99 });
  await assertWithinViewport(image, 278, 135);
  await assertWithinViewport(close, 278, 135);
  await page.keyboard.press('Tab');
  assert.ok(await close.evaluate(node => document.activeElement === node));
  await page.keyboard.press('Escape');
  await panel.waitFor({ state: 'detached' });
  assert.ok(await open.evaluate(node => document.activeElement === node));
});

test('window form behavior: project ignores IME and submits each draft only once', { skip: modelPickerBrowserSkip }, async t => {
  const { page, project, trigger, menu, open } = await workspaceOverlayFixture(t);
  await page.evaluate(() => {
    overlayFixture.ctx.workspaces.rename = (...args) => {
      calls.rename.push(args);
      return new Promise((resolve, reject) => {
        overlayFixture.finishRename = () => {
          const snapshot = overlayFixture.ctx.workspaces.list.getSnapshot();
          overlayFixture.updateWorkspaceItems(snapshot.items.map(item => item.workspaceId === args[0]
            ? { ...item, title: args[1] } : item));
          resolve();
        };
        overlayFixture.failRename = () => reject(new Error('项目重命名失败'));
      });
    };
  });
  await open('项目 A');
  await menu.getByRole('menuitem', { name: '编辑', exact: true }).press('Enter');
  const edit = page.getByRole('dialog', { name: '编辑项目', exact: true });
  const field = edit.getByRole('textbox');
  const save = edit.getByRole('button', { name: '保存', exact: true });
  const close = edit.getByRole('button', { name: '关闭', exact: true });
  const isFocused = locator => locator.evaluate(node => document.activeElement === node);
  const renames = () => page.evaluate(() => calls.rename);
  await field.fill('  输入法测试项目  ');
  const escapePrevented = await field.evaluate(input => {
    const key = init => input.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, cancelable: true, ...init }));
    input.dispatchEvent(new CompositionEvent('compositionstart', { bubbles: true }));
    key({ key: 'Enter' });
    key({ key: 'Enter', isComposing: true });
    const accepted = key({ key: 'Escape', isComposing: true });
    input.dispatchEvent(new CompositionEvent('compositionend', { bubbles: true }));
    key({ key: 'Enter', keyCode: 229 });
    key({ key: 'Enter', repeat: true });
    return !accepted;
  });
  assert.deepEqual(await renames(), [], 'composition and held Enter are never saves');
  assert.equal(escapePrevented, false, 'composing Escape is available to the IME');
  assert.equal(await edit.isVisible(), true);
  await close.focus();
  await page.keyboard.press('Shift+Tab');
  assert.equal(await isFocused(save), true);
  await page.keyboard.press('Tab');
  assert.equal(await isFocused(close), true);
  await field.fill('   ');
  await field.press('Enter');
  await edit.getByRole('alert').filter({ hasText: '项目名称不能为空' }).waitFor();
  assert.deepEqual(await renames(), []);
  await field.fill('  输入法测试项目  ');
  await field.evaluate(input => {
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
    input.closest('[role=dialog]').querySelector('.dsc-modal__save').click();
  });
  assert.deepEqual(await renames(), [['a', '输入法测试项目']]);
  await page.keyboard.press('Escape');
  await page.locator('.dsc-modal__mask').click({ position: { x: 10, y: 10 } });
  assert.equal(await close.isDisabled(), true);
  assert.equal(await edit.isVisible(), true);
  await page.evaluate(() => overlayFixture.failRename());
  await edit.getByRole('alert').filter({ hasText: '项目重命名失败' }).waitFor();
  assert.equal(await field.inputValue(), '  输入法测试项目  ');
  await field.press('Enter');
  await page.evaluate(() => overlayFixture.finishRename());
  await edit.waitFor({ state: 'detached' });
  await project('输入法测试项目').waitFor();
  assert.equal(await isFocused(trigger('输入法测试项目')), true);
  assert.deepEqual(await renames(), [['a', '输入法测试项目'], ['a', '输入法测试项目']]);
});

test('window form behavior: chat restores the live row or sidebar fallback', { skip: modelPickerBrowserSkip }, async t => {
  const { page } = await workspaceOverlayFixture(t);
  const row = archiveRow(page);
  const opener = row.locator('.dsc-thread-main');
  const edit = page.getByRole('dialog', { name: '重命名聊天', exact: true });
  const field = edit.getByRole('textbox');
  const fallback = page.getByRole('button', { name: '切换侧栏' });
  const menu = page.getByRole('menu', { name: '对话菜单', exact: true });
  const open = async how => {
    if (how === 'right') await row.click({ button: 'right' });
    else await opener.press(how);
    await menu.getByRole('menuitem', { name: '重命名', exact: true }).press('Enter');
    await field.waitFor();
    assert.deepEqual(await field.evaluate(node => [document.activeElement === node, node.selectionStart, node.selectionEnd]),
      [true, 0, '会话摘要 Alpha'.length]);
  };
  for (const how of ['Shift+F10', 'ContextMenu', 'right']) {
    await open(how);
    await field.press('Escape');
    await edit.waitFor({ state: 'detached' });
    assert.equal(await opener.evaluate(node => document.activeElement === node), true);
  }
  await open('ContextMenu');
  await page.evaluate(() => {
    const catalog = overlayFixture.ctx.sessions.list.getSnapshot();
    overlayFixture.replaceCatalog({ ...catalog, ids: catalog.ids.filter(id => id !== 's1') });
  });
  await opener.waitFor({ state: 'detached' });
  await field.press('Escape');
  await edit.waitFor({ state: 'detached' });
  assert.equal(await fallback.evaluate(node => document.activeElement === node), true);
});

test('window form behavior: project detail returns to its row and respects another focus owner', { skip: modelPickerBrowserSkip }, async t => {
  const { page, project, trigger, menu, open } = await workspaceOverlayFixture(t);
  const row = project('项目 A').locator('.dsc-project-main');
  const edit = page.getByRole('dialog', { name: '编辑项目', exact: true });
  await row.hover();
  await page.getByRole('dialog', { name: '项目详情' }).getByRole('button', { name: '编辑项目' }).click();
  await edit.getByRole('textbox').press('Escape');
  await edit.waitFor({ state: 'detached' });
  assert.equal(await row.evaluate(node => document.activeElement === node), true);
  await open('项目 A');
  await menu.getByRole('menuitem', { name: '编辑', exact: true }).press('Enter');
  await edit.waitFor();
  const other = page.getByRole('button', { name: '切换侧栏' });
  await other.focus();
  await edit.getByRole('button', { name: '取消', exact: true }).evaluate(button => button.click());
  await edit.waitFor({ state: 'detached' });
  assert.equal(await other.evaluate(node => document.activeElement === node), true);
  assert.equal(await trigger('项目 A').isVisible(), true);
});

test('window form behavior: chat blocks composing keys and publishes only the accepted rename', { skip: modelPickerBrowserSkip }, async t => {
  const { page } = await workspaceOverlayFixture(t);
  await page.evaluate(() => {
    overlayFixture.ctx.sessions.using = (id, { source }, use) => use({
      binding: { session: { rename(title) {
        calls.rename.push([id, source, title]);
        return new Promise(resolve => {
          overlayFixture.finishThreadRename = () => {
            const snapshot = overlayFixture.ctx.sessions.list.getSnapshot();
            overlayFixture.replaceCatalog({ ...snapshot, byId: {
              ...snapshot.byId, [id]: { ...snapshot.byId[id], title }
            } });
            resolve({ ok: true });
          };
        });
      } } }
    });
  });
  const row = archiveRow(page).locator('.dsc-thread-main');
  await row.press('Shift+F10');
  await page.getByRole('menu', { name: '对话菜单', exact: true }).getByRole('menuitem', { name: '重命名' }).press('Enter');
  const form = page.getByRole('dialog', { name: '重命名聊天' });
  const input = form.getByRole('textbox');
  await input.fill('  Accepted title  ');
  const defaults = await input.evaluate(node => {
    const key = init => node.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, cancelable: true, ...init }));
    node.dispatchEvent(new CompositionEvent('compositionstart', { bubbles: true }));
    const during = key({ key: 'Enter' });
    const escape = key({ key: 'Escape', isComposing: true });
    node.dispatchEvent(new CompositionEvent('compositionend', { bubbles: true }));
    return [during, escape, key({ key: 'Enter', keyCode: 229 }), key({ key: 'Enter', repeat: true })];
  });
  assert.deepEqual(defaults, [false, true, false, false]);
  assert.deepEqual(await page.evaluate(() => calls.rename), []);
  await form.evaluate(node => { node.requestSubmit(); node.requestSubmit(); });
  assert.deepEqual(await page.evaluate(() => calls.rename), [['s1', 'workspaceOperation', 'Accepted title']]);
  assert.equal(await row.isVisible(), true, 'the old snapshot remains authoritative during the request');
  await page.evaluate(() => overlayFixture.finishThreadRename());
  await form.waitFor({ state: 'detached' });
  const updated = archiveRow(page, 'Accepted title').locator('.dsc-thread-main');
  assert.equal(await updated.evaluate(node => node === document.activeElement), true);
});

async function clickArchive(row) {
  await row.hover();
  await row.getByRole('button', { name: '归档聊天', exact: true }).click();
}
const activeArchiveDialog = page => page.getByRole('dialog', { name: '停止并归档此聊天？', exact: true });
const archiveCalls = page => page.evaluate(() => calls.archive);

test('session completion dot: host corner shape', { skip: modelPickerBrowserSkip }, async t => {
  const { page } = await workspaceOverlayFixture(t, { withHostCorners: true });
  const row = archiveRow(page, '会话摘要 Beta');
  const dot = row.getByRole('img', { name: '对话已完成，未读' });
  await page.evaluate(() => overlayFixture.setCompletions(['s2']));
  await dot.waitFor();
  const styles = () => dot.evaluate(node => {
    const style = getComputedStyle(node);
    const corner = style.getPropertyValue('corner-shape');
    // Chromium may serialize the round keyword as its equivalent superellipse(1).
    return [style.width, style.height, style.borderRadius, corner === 'superellipse(1)' ? 'round' : corner, style.right, style.opacity];
  });
  assert.deepEqual(await styles(), ['8px', '8px', '50%', 'round', '9px', '1']);

  await row.hover();
  assert.equal((await styles()).at(-1), '0', 'hover gives way to row actions');
  await row.getByRole('button', { name: '归档聊天' }).waitFor();
  await page.mouse.move(800, 20);
  await page.keyboard.press('Tab');
  await row.locator('.dsc-thread-main').focus();
  assert.equal(await row.locator('.dsc-thread-main').evaluate(node => node.matches(':focus-visible')), true);
  assert.equal((await styles()).at(-1), '0', 'keyboard focus gives way to row actions');
  await row.locator('.dsc-thread-main').blur();
  assert.equal((await styles()).at(-1), '1');

  const setStatus = state => page.evaluate(value => {
    overlayFixture.ctx.uiSession.sessionStatus.set(new Map([['s2', value]]));
  }, state);
  await setStatus({ running: true });
  await row.getByRole('img', { name: '对话进行中' }).waitFor();
  assert.equal(await dot.count(), 0);
  await setStatus({ running: true, pendingInteraction: true });
  await row.locator('.dsc-state[data-state=pending]').waitFor();
  assert.equal(await dot.count(), 0);
  assert.equal(await row.getByRole('img', { name: '对话进行中' }).count(), 0);
});

test('archive dialog: a held Enter from the row is not consent', { skip: modelPickerBrowserSkip }, async t => {
  const { page } = await workspaceOverlayFixture(t);
  const row = archiveRow(page);
  await row.hover();
  const trigger = row.getByRole('button', { name: '归档聊天', exact: true });
  await trigger.focus();
  assert.equal(await trigger.evaluate(node => node === document.activeElement), true);
  await page.keyboard.down('Enter');
  assert.deepEqual(await archiveCalls(page), [['s1', false]]);
  await page.waitForFunction(() => overlayFixture.archivePending() === 's1');
  const dialog = activeArchiveDialog(page);
  await dialog.waitFor();
  await page.waitForFunction(() => document.activeElement?.hasAttribute('data-archive-confirm-button'));
  await page.keyboard.down('Enter'); // Repeat while the opener's key is still held.
  assert.deepEqual(await archiveCalls(page), [['s1', false]]);
  await page.keyboard.up('Enter');
  await page.keyboard.down('Enter'); // Fresh press on the focused confirm button.
  await dialog.waitFor({ state: 'detached' });
  assert.equal(await row.isVisible(), true, 'only the host can remove the row');
  assert.equal(await page.getByText('已归档', { exact: true }).count(), 0);
  await page.keyboard.down('Enter'); // Repeat after focus leaves the dialog.
  await page.keyboard.up('Enter');
  assert.deepEqual(await archiveCalls(page), [['s1', false], ['s1', true]]);
  await page.evaluate(() => overlayFixture.finishArchive());
  await row.waitFor({ state: 'detached' });
  await page.getByText('已归档', { exact: true }).waitFor();
  await page.getByRole('button', { name: '撤销', exact: true }).click();
  await row.waitFor();
  assert.deepEqual(await page.evaluate(() => calls.unarchive), ['s1']);
});

test('archive dialog: cancel does not forward the held Enter to an archived row', { skip: modelPickerBrowserSkip }, async t => {
  const { page } = await workspaceOverlayFixture(t, { showArchiveSettings: true });
  const toggle = page.getByRole('switch', { name: '显示已归档对话', exact: true });
  await toggle.click();
  assert.equal(await toggle.getAttribute('aria-checked'), 'true');
  const row = archiveRow(page, '会话摘要 Beta');
  await row.hover();
  const trigger = row.getByRole('button', { name: '归档聊天', exact: true });
  await trigger.focus();
  assert.equal(await trigger.evaluate(node => node === document.activeElement), true);
  await page.keyboard.down('Enter');
  const dialog = activeArchiveDialog(page);
  await dialog.waitFor();
  assert.deepEqual(await archiveCalls(page), [['s2', false]]);

  await page.evaluate(() => overlayFixture.archiveFromElsewhere('s2'));
  const archivedRow = page.locator('.dsc-thread.is-archived').filter({ hasText: '会话摘要 Beta' }).last();
  await archivedRow.waitFor();
  await page.keyboard.press('Escape');
  await dialog.waitFor({ state: 'detached' });
  assert.equal(await archivedRow.evaluate(node => node.contains(document.activeElement)), true);
  assert.deepEqual(await page.evaluate(() => calls.unarchive), []);

  // The opener's Enter has not been released, even though Escape closed the dialog.
  await page.keyboard.down('Enter');
  await page.keyboard.up('Enter');
  assert.deepEqual(await page.evaluate(() => calls.unarchive), [], 'cancel must not pass the repeat to the restore action');
  assert.deepEqual(await page.evaluate(() => overlayFixture.ctx.workspaces.list.getSnapshot().archivedSessionIds), ['s2']);

  // A new, intentional press can still restore the archived conversation.
  await page.keyboard.press('Enter');
  await archivedRow.waitFor({ state: 'detached' });
  assert.deepEqual(await page.evaluate(() => calls.unarchive), ['s2']);
  assert.deepEqual(await archiveCalls(page), [['s2', false]]);
});

for (const afterRefusal of ['close removal', 'already archived', 'reset', 'dispose']) {
  test('archive dialog: a late refusal behind project removal — ' + afterRefusal, { skip: modelPickerBrowserSkip }, async t => {
    const { page, open, menu } = await workspaceOverlayFixture(t);
    const removal = page.getByRole('dialog', { name: '移除项目', exact: true });
    const dialog = activeArchiveDialog(page);
    await page.evaluate(() => overlayFixture.deferArchiveRefusal());
    await clickArchive(archiveRow(page));
    assert.deepEqual(await archiveCalls(page), [['s1', false]]);
    await open('项目 A');
    await menu.getByRole('menuitem', { name: '移除项目', exact: true }).click();
    await removal.waitFor();
    await page.evaluate(() => overlayFixture.releaseArchiveRefusal());
    await page.waitForFunction(() => overlayFixture.archivePending() === 's1');
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    assert.equal(await dialog.count(), 0, 'the existing modal must not be covered');
    await page.keyboard.press('Tab');
    assert.equal(await removal.evaluate(node => node.contains(document.activeElement)), true);
    if (afterRefusal === 'already archived') await page.evaluate(() => overlayFixture.archiveFromElsewhere('s1'));
    if (afterRefusal === 'reset') await page.evaluate(() => overlayFixture.resetArchive());
    if (afterRefusal === 'dispose') await page.evaluate(() => overlayFixture.unmount());
    else await page.keyboard.press('Escape');
    await removal.waitFor({ state: 'detached' });
    if (afterRefusal === 'close removal') {
      await dialog.waitFor();
      assert.equal(await dialog.getByRole('button', { name: '停止并归档', exact: true })
        .evaluate(node => node === document.activeElement), true);
      await page.keyboard.press('Escape');
      await dialog.waitFor({ state: 'detached' });
    } else {
      await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
      assert.equal(await dialog.count(), 0);
      assert.equal(await page.evaluate(() => overlayFixture.archivePending()), undefined);
    }
    assert.deepEqual(await archiveCalls(page), [['s1', false]]);
  });
}

async function openFixturePermission(page, mode, covered = false) {
  const opener = page.locator('button[title="更改权限"]');
  if (covered) await opener.evaluate(node => node.click());
  else await opener.press('Enter');
  const option = page.getByRole('menu', { name: '更改权限' })
    .getByRole('menuitemradio', { name: mode === 'auto' ? /自动审查/ : /完全访问/ });
  if (covered) await option.evaluate(node => node.click());
  else await option.press('Enter');
  const risk = page.locator('dialog.dsc-permission-dialog:modal');
  await risk.waitFor();
  assert.equal(await risk.getAttribute('data-mode'), mode);
  assert.equal(await risk.getByRole('button', { name: '取消' }).evaluate(node => node === document.activeElement), true);
  return { risk, opener };
}

test('archive dialog: native permission owns Escape across a late refusal', { skip: modelPickerBrowserSkip }, async t => {
  const { page } = await workspaceOverlayFixture(t, { withHostTheme: true, withPermission: true });
  const archive = page.locator('.dsc-archive-confirm__panel');
  await page.evaluate(() => overlayFixture.deferArchiveRefusal());
  await clickArchive(archiveRow(page));
  const { risk, opener } = await openFixturePermission(page, 'danger-full-access');
  await risk.getByRole('button', { name: '了解更多' }).click();
  assert.equal(await risk.locator('.dsc-permission-dialog__help').isVisible(), true);
  await page.evaluate(() => overlayFixture.releaseArchiveRefusal());
  await page.waitForFunction(() => overlayFixture.archivePending() === 's1');
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  assert.equal(await archive.count(), 0, 'no lower archive stack entry while a native modal is active');
  await page.keyboard.press('Escape');
  await risk.waitFor({ state: 'detached' });
  await archive.waitFor();
  assert.equal(await archive.locator('[data-modal-autofocus]').evaluate(node => node === document.activeElement), true);
  await page.keyboard.press('Escape');
  await archive.waitFor({ state: 'detached' });
  assert.deepEqual(await archiveCalls(page), [['s1', false]]);
  assert.deepEqual(await page.evaluate(() => calls.permission), []);

  const auto = (await openFixturePermission(page, 'auto')).risk;
  assert.equal((await auto.boundingBox()).width, 520);
  await page.evaluate(() => {
    document.body.dataset.dscColorScheme = 'dark';
    document.body.setAttribute('data-ds-dark-theme', '');
  });
  await page.setViewportSize({ width: 278, height: 135 });
  const box = await auto.boundingBox();
  assert.ok(box.x >= 0 && box.y >= 0 && box.x + box.width <= 278 && box.y + box.height <= 135);
  assert.equal(await auto.evaluate(node => node.scrollWidth <= node.clientWidth && node.scrollHeight > node.clientHeight), true);
  await auto.getByRole('button', { name: '了解更多' }).click();
  assert.equal(await auto.locator('.dsc-permission-dialog__help').isVisible(), true);
  await auto.getByRole('button', { name: '确认', exact: true }).click();
  await auto.waitFor({ state: 'detached' });
  await page.waitForFunction(() => document.activeElement?.title === '更改权限');
  assert.equal(await opener.evaluate(node => node === document.activeElement), true);
  assert.deepEqual(await page.evaluate(() => calls.permission), [['s1', '/permission auto']]);
});

test('archive dialog: withdraws without consuming a request and cannot resurrect settled work', { skip: modelPickerBrowserSkip }, async t => {
  const { page } = await workspaceOverlayFixture(t, { withPermission: true });
  const archive = page.locator('.dsc-archive-confirm__panel');
  for (const outcome of ['resume', 'reset', 'already archived']) {
    await clickArchive(archiveRow(page));
    await archive.waitFor();
    const { risk } = await openFixturePermission(page, 'auto', true);
    await archive.waitFor({ state: 'detached' });
    assert.equal(await page.evaluate(() => overlayFixture.archivePending()), 's1');
    if (outcome === 'reset') await page.evaluate(() => overlayFixture.resetArchive());
    if (outcome === 'already archived') await page.evaluate(() => overlayFixture.archiveFromElsewhere('s1'));
    await page.keyboard.press('Escape');
    await risk.waitFor({ state: 'detached' });
    if (outcome === 'resume') {
      await archive.waitFor();
      await page.keyboard.press('Escape');
      await archive.waitFor({ state: 'detached' });
    } else {
      assert.equal(await page.evaluate(() => overlayFixture.archivePending()), undefined);
      assert.equal(await archive.count(), 0);
    }
  }
  assert.deepEqual(await archiveCalls(page), [['s1', false], ['s1', false], ['s1', false]]);
  assert.deepEqual(await page.evaluate(() => calls.permission), []);
});

test('archive dialog: ordinary dialogs and invisible aria modals do not block it', { skip: modelPickerBrowserSkip }, async t => {
  const { page } = await workspaceOverlayFixture(t);
  await page.evaluate(() => {
    const light = document.body.appendChild(document.createElement('dialog'));
    light.style.cssText = 'position:fixed;inset:5px 5px auto auto';
    light.textContent = 'Ordinary dialog';
    light.show();
    const hover = document.body.appendChild(document.createElement('div'));
    hover.setAttribute('role', 'dialog');
    hover.textContent = 'Anchored nonmodal';
    const hidden = document.body.appendChild(document.createElement('div'));
    hidden.setAttribute('role', 'dialog');
    hidden.setAttribute('aria-modal', 'true');
    hidden.style.visibility = 'hidden';
    hidden.textContent = 'Not open';
  });
  await clickArchive(archiveRow(page));
  await activeArchiveDialog(page).waitFor();
  await page.keyboard.press('Escape');
  await activeArchiveDialog(page).waitFor({ state: 'detached' });
  assert.equal(await page.locator('dialog[open]:not(:modal)').count(), 1);
  assert.deepEqual(await archiveCalls(page), [['s1', false]]);
});

test('archive dialog: cancellation, focus wrapping and menu or sidebar focus return', { skip: modelPickerBrowserSkip }, async t => {
  const { page } = await workspaceOverlayFixture(t);
  const row = archiveRow(page);
  const main = row.locator('.dsc-thread-main');
  const dialog = activeArchiveDialog(page);
  const close = dialog.getByRole('button', { name: '关闭对话框', exact: true });
  const cancel = dialog.getByRole('button', { name: '取消', exact: true });
  const submit = dialog.getByRole('button', { name: '停止并归档', exact: true });
  const menu = page.getByRole('menu', { name: '对话菜单', exact: true });
  const isFocused = async locator => assert.equal(await locator.evaluate(node => node === document.activeElement), true);
  for (const entry of ['right click', 'Shift+F10']) {
    if (entry === 'right click') await main.click({ button: 'right' });
    else await main.press(entry);
    await menu.getByRole('menuitem', { name: '归档', exact: true }).click();
    await menu.waitFor({ state: 'detached' });
    await dialog.waitFor();
    await isFocused(submit);
    await page.keyboard.press('Tab');
    await isFocused(close);
    await page.keyboard.press('Tab');
    await isFocused(cancel);
    await page.keyboard.press('Shift+Tab');
    await isFocused(close);
    await page.keyboard.press('Shift+Tab');
    await isFocused(submit);
    if (entry === 'right click') await cancel.click();
    else await close.click();
    await dialog.waitFor({ state: 'detached' });
    await isFocused(main);
  }

  await clickArchive(row);
  await dialog.waitFor();
  await page.locator('.dsc-archive-confirm__mask').click({ position: { x: 6, y: 6 } });
  await dialog.waitFor({ state: 'detached' });
  await clickArchive(row);
  await dialog.waitFor();
  await page.evaluate(() => overlayFixture.unmountTree());
  await row.waitFor({ state: 'detached' });
  await close.click();
  await dialog.waitFor({ state: 'detached' });
  await isFocused(page.getByRole('button', { name: '切换侧栏', exact: true }));
  assert.deepEqual(await archiveCalls(page), Array.from({ length: 4 }, () => ['s1', false]));
  assert.equal(await page.getByText('已归档', { exact: true }).count(), 0);
});

test('archive dialog: retry failure is visible without replacing the prior idle archive Undo', { skip: modelPickerBrowserSkip }, async t => {
  const { page } = await workspaceOverlayFixture(t);
  const beta = archiveRow(page, '会话摘要 Beta');
  await page.evaluate(() => overlayFixture.setArchiveActivity([]));
  await clickArchive(beta);
  await beta.waitFor({ state: 'detached' });
  assert.equal(await activeArchiveDialog(page).count(), 0);
  const notice = page.locator('.dsc-archive-notice');
  await notice.waitFor();
  await page.evaluate(() => overlayFixture.setArchiveActivity([{ kind: 'turn' }]));
  await clickArchive(archiveRow(page));
  const dialog = activeArchiveDialog(page);
  await dialog.getByRole('button', { name: '停止并归档', exact: true }).click();
  await dialog.waitFor({ state: 'detached' });
  await page.evaluate(() => overlayFixture.failArchive());
  const toast = page.getByRole('alert').filter({ hasText: '未能确认归档结果。请检查会话的归档状态。' });
  await toast.waitFor();
  assert.deepEqual(await archiveCalls(page), [['s2', false], ['s1', false], ['s1', true]]);
  const successBox = await notice.boundingBox();
  const errorBox = await toast.boundingBox();
  assert.ok(errorBox.y >= successBox.y + successBox.height, 'error feedback must not cover the previous Undo');
  await notice.getByRole('button', { name: '撤销', exact: true }).click();
  await beta.waitFor();
  assert.deepEqual(await page.evaluate(() => calls.unarchive), ['s2']);
  await clickArchive(archiveRow(page));
  await dialog.waitFor();
  await page.keyboard.press('Escape');
  await dialog.waitFor({ state: 'detached' });
  assert.deepEqual(await archiveCalls(page), [['s2', false], ['s1', false], ['s1', true], ['s1', false]]);
});

test('archive dialog: compact geometry, themes and wrapping in a short and narrow viewport', { skip: modelPickerBrowserSkip }, async t => {
  const { page } = await workspaceOverlayFixture(t);
  const dialog = activeArchiveDialog(page);
  await clickArchive(archiveRow(page));
  await dialog.waitFor();
  assert.match(await dialog.locator('p').textContent(), /停止所有正在进行的工作.*自定义 → 插件 → DSH Codex Style → 设置.*显示已归档对话.*取消归档/);
  const geometry = await dialog.evaluate(panel => {
    const style = getComputedStyle(panel);
    const title = getComputedStyle(panel.querySelector('h2'));
    const body = getComputedStyle(panel.querySelector('p'));
    const [cancel, submit] = panel.querySelector('.dsc-archive-confirm__actions').children;
    const glyph = panel.querySelector('.dsc-archive-confirm__close svg');
    const rect = panel.getBoundingClientRect();
    return {
      width: rect.width, center: [rect.x + rect.width / 2, rect.y + rect.height / 2],
      radius: style.borderRadius, pad: style.padding, blur: style.backdropFilter,
      surface: style.backgroundColor, animation: style.animationName, edge: style.boxShadow,
      title: [title.fontSize, title.lineHeight], text: [body.fontSize, body.marginTop],
      gap: submit.getBoundingClientRect().x - cancel.getBoundingClientRect().right,
      ink: getComputedStyle(submit).color, fill: getComputedStyle(submit).backgroundColor,
      mask: getComputedStyle(panel.previousElementSibling).backgroundColor,
      close: [glyph.getAttribute('viewBox'), glyph.getBoundingClientRect().width, getComputedStyle(glyph).stroke]
    };
  });
  assert.deepEqual(geometry.center, [450, 320]);
  assert.equal(geometry.width, 420);
  assert.equal(geometry.radius, '16px');
  assert.equal(geometry.pad, '20px');
  assert.equal(geometry.blur, 'blur(24px)');
  assert.match(geometry.surface, /(?:\/ 0\.9|, 0\.9)\)/);
  assert.match(geometry.edge, /0\.5px/);
  assert.equal(geometry.animation, 'none');
  assert.deepEqual(geometry.title, ['18px', '28px']);
  assert.deepEqual(geometry.text, ['14px', '4px']);
  assert.equal(geometry.gap, 12);
  assert.equal(geometry.ink, 'rgb(224, 46, 42)');
  assert.equal(geometry.fill, 'rgba(250, 66, 62, 0.16)');
  assert.equal(geometry.mask, 'rgba(0, 0, 0, 0.133)');
  assert.deepEqual(geometry.close, ['0 0 21 21', 14, 'none']);
  await page.evaluate(() => { document.body.dataset.dscColorScheme = 'dark'; });
  const submit = dialog.getByRole('button', { name: '停止并归档', exact: true });
  assert.equal(await submit.evaluate(node => getComputedStyle(node).color), 'rgb(255, 103, 100)');
  assert.notEqual(await dialog.evaluate(node => getComputedStyle(node).backgroundColor), geometry.surface);
  await submit.hover();
  assert.equal(await submit.evaluate(node => getComputedStyle(node).backgroundColor), 'rgba(250, 66, 62, 0.204)');
  await page.keyboard.press('Escape');
  await dialog.waitFor({ state: 'detached' });

  const taskName = '<b>LongScheduledTask</b>'.repeat(12);
  await page.evaluate(label => {
    overlayFixture.ctx.locale.set({ active: 'en' });
    overlayFixture.setArchiveActivity([{ kind: 'schedule', items: [{ id: 'one', label }] }]);
  }, taskName);
  await clickArchive(archiveRow(page));
  const schedule = page.getByRole('dialog', { name: 'Archive chat and remove scheduled task?', exact: true });
  await schedule.waitFor();
  assert.equal(await schedule.locator('strong').textContent(), taskName);
  assert.equal(await schedule.locator('strong b').count(), 0);
  assert.match(await schedule.locator('p').textContent(), /stop future runs/);
  await page.setViewportSize({ width: 278, height: 135 });
  const narrow = await schedule.boundingBox();
  assert.ok(narrow.x >= 0 && narrow.y >= 0 && narrow.x + narrow.width <= 278 && narrow.y + narrow.height <= 135);
  assert.ok(narrow.width <= 278 * 0.92 + 0.5 && narrow.height <= 135 * 0.92 + 0.5);
  assert.equal(await schedule.evaluate(node => node.scrollWidth <= node.clientWidth), true);
  assert.equal(await schedule.evaluate(node => node.scrollHeight > node.clientHeight), true);
  await schedule.getByRole('button', { name: 'Cancel', exact: true }).click();
  await schedule.waitFor({ state: 'detached' });
  await page.setViewportSize({ width: 900, height: 640 });
  await page.evaluate(() => {
    overlayFixture.ctx.locale.set({ active: 'zh-CN' });
    overlayFixture.setArchiveActivity([
      { kind: 'job', items: [{ id: 'job' }] },
      { kind: 'schedule', items: [{ id: 'a', label: '第一项' }, { id: 'b', label: '第二项' }] }
    ]);
  });
  await clickArchive(archiveRow(page));
  await dialog.waitFor();
  assert.match(await dialog.locator('p').textContent(), /停止正在进行的工作并移除关联的定时任务.*自定义 → 插件 → DSH Codex Style → 设置.*显示已归档对话/);
  assert.equal(await dialog.locator('strong').count(), 0, 'multiple tasks must not be described as one named task');
  await page.evaluate(() => overlayFixture.ctx.locale.set({ active: 'en' }));
  const english = page.locator('.dsc-archive-confirm__panel');
  await english.getByRole('heading', { name: 'Stop and archive this chat?', exact: true }).waitFor();
  assert.ok((await english.locator('p').textContent()).includes(
    'Customize (自定义) → Plugins → DSH Codex Style → Settings (设置), turn on Show archived conversations (显示已归档对话), then unarchive it from the sidebar.'
  ));
  await page.keyboard.press('Escape');
  await english.waitFor({ state: 'detached' });
  assert.deepEqual(await archiveCalls(page), [['s1', false], ['s1', false], ['s1', false]]);
});

test('project commands use menuitem semantics and forward the specific path and valid order', { skip: modelPickerBrowserSkip }, async t => {
  const { page, trigger, menu, open } = await workspaceOverlayFixture(t);
  await open('项目 A');
  const edit = menu.getByRole('menuitem', { name: '编辑', exact: true });
  assert.equal(await edit.getAttribute('aria-checked'), null);
  assert.equal(await menu.getByText('在文件资源管理器中显示', { exact: true }).count(), 0);
  const firstUp = menu.getByRole('menuitem', { name: '上移', exact: true });
  assert.equal(await firstUp.getAttribute('aria-disabled'), 'true');
  await firstUp.evaluate(button => button.click());
  assert.deepEqual(await page.evaluate(() => calls.order), []);
  await page.keyboard.press('Escape');
  assert.equal(await trigger('项目 A').evaluate(button => button === document.activeElement), true);

  await open('项目 B');
  const down = menu.getByRole('menuitem', { name: '下移', exact: true });
  const up = menu.getByRole('menuitem', { name: '上移', exact: true });
  assert.equal(await down.getAttribute('aria-disabled'), 'true');
  assert.notEqual(await up.locator('path').getAttribute('d'), await down.locator('path').getAttribute('d'));
  await down.evaluate(button => button.click());
  assert.deepEqual(await page.evaluate(() => calls.order), []);
  await up.click();
  assert.deepEqual(await page.evaluate(() => calls.order), [['b', 'a']]);

  await open('项目 B');
  const reveal = menu.getByRole('menuitem', { name: '在文件资源管理器中显示', exact: true });
  assert.equal(await menu.getByRole('separator').count(), 3);
  await reveal.click();
  assert.deepEqual(await page.evaluate(() => calls.reveal), [{ path: 'C:/test/project-b/' + 'a-long-path/'.repeat(12), action: 'reveal' }]);
  await open('项目 A');
  await down.click();
  assert.deepEqual(await page.evaluate(() => calls.order), [['b', 'a'], ['a', undefined]]);

  await page.evaluate(() => {
    overlayFixture.ctx.remote.session.openWorkspacePath = async () => {
      throw new Error('宿主拒绝显示项目路径');
    };
  });
  await open('项目 B');
  await reveal.click();
  await page.getByRole('alert').filter({ hasText: '宿主拒绝显示项目路径' }).waitFor();
  await page.evaluate(() => { delete overlayFixture.ctx.remote.session.openWorkspacePath; });
  await open('项目 B');
  assert.equal(await reveal.count(), 0);
});

test('sidebar project menu selects native folder action without revealing', { skip: modelPickerBrowserSkip }, async t => {
  const { page, trigger, menu, open } = await workspaceOverlayFixture(t, { nativeMenuTargets: ['workspace'] });
  const folder = menu.getByRole('menuitem', { name: '在资源管理器中打开', exact: true });
  const reveal = menu.getByRole('menuitem', { name: '在文件资源管理器中显示', exact: true });
  await open('项目 A');
  assert.equal(await folder.count(), 0, 'pathless projects still offer edit and removal');
  await menu.getByRole('menuitem', { name: '编辑', exact: true }).waitFor();
  await menu.getByRole('menuitem', { name: '移除项目', exact: true }).waitFor();

  await open('项目 B');
  const target = await page.evaluate(() => {
    const { workspaceId, path, title: displayTitle } = overlayFixture.b;
    return { kind: 'workspace', value: { workspaceId, path, displayTitle } };
  });
  await folder.waitFor();
  assert.equal(await reveal.count(), 0);
  assert.equal(await menu.getByRole('separator').count(), 3);
  assert.deepEqual(await page.evaluate(() => calls.nativeMenuTargets), [target]);
  await folder.click();
  await menu.waitFor({ state: 'detached' });
  assert.equal(await trigger('项目 B').evaluate(node => node === document.activeElement), true);
  assert.deepEqual(await page.evaluate(() => [calls.nativeMenuSelections, calls.nativeMenuDetaches, calls.nativeMenuDisposals, calls.reveal, calls.nativeMenuOpens]),
    [[{ target, actionId: 'open-in-app.workspace/reveal' }], [1], [1], [], 0]);

  await page.evaluate(() => overlayFixture.nativeMenus.setKinds([]));
  await open('项目 B');
  await reveal.click();
  assert.deepEqual(await page.evaluate(() => calls.reveal), [{ path: target.value.path, action: 'reveal' }]);

  await open('项目 B');
  await reveal.evaluate(button => {
    overlayFixture.nativeMenus.setKinds(['workspace']);
    overlayFixture.nativeMenus.setKinds([]);
    button.click(); // A native provider appeared and withdrew before React could unmount this row.
  });
  assert.equal(await page.evaluate(() => calls.reveal.length), 1, 'withdrawal must never re-enable a stale fallback');
  await reveal.waitFor({ state: 'detached' });
  assert.equal(await menu.isVisible(), true, 'other project commands still work in this occurrence');
  await page.keyboard.press('Escape');

  await page.evaluate(() => overlayFixture.nativeMenus.hideKinds());
  await open('项目 B');
  assert.equal(await reveal.count(), 0, 'an empty resolution without a capability signal does not justify revealing');
});

test('sidebar project menu drops stale path actions', { skip: modelPickerBrowserSkip }, async t => {
  const { page, menu, open } = await workspaceOverlayFixture(t, { nativeMenuTargets: ['workspace'] });
  const folder = menu.getByRole('menuitem', { name: '在资源管理器中打开', exact: true });
  const reveal = menu.getByRole('menuitem', { name: '在文件资源管理器中显示', exact: true });
  const edit = menu.getByRole('menuitem', { name: '编辑', exact: true });
  const remove = menu.getByRole('menuitem', { name: '移除项目', exact: true });

  await page.evaluate(() => overlayFixture.nativeMenus.defer('workspace'));
  await open('项目 B');
  assert.equal(await folder.count() + await reveal.count(), 0, 'loading is not a missing capability');
  await open('项目 A');
  await page.evaluate(() => overlayFixture.nativeMenus.publish(1));
  assert.equal(await folder.count() + await reveal.count(), 0);
  assert.deepEqual(await page.evaluate(() => calls.nativeMenuDisposals), [1]);

  await open('项目 B');
  await folder.evaluate(button => {
    const { a, b, updateWorkspaceItems } = overlayFixture;
    updateWorkspaceItems([a, { ...b, path: 'D:/new' }]);
    button.click();
    updateWorkspaceItems([a, b]);
    button.click(); // Restoring the path does not revive the same occurrence.
  });
  assert.deepEqual(await page.evaluate(() => calls.nativeMenuSelections), []);
  await menu.waitFor({ state: 'detached' });
  await page.evaluate(() => {
    const { a, b, updateWorkspaceItems } = overlayFixture;
    updateWorkspaceItems([a, { ...b, path: 'D:/new' }]);
  });
  await open('项目 B');
  assert.equal(await page.evaluate(() => calls.nativeMenuTargets.at(-1).value.path), 'D:/new');
  await folder.focus();
  await page.evaluate(() => overlayFixture.nativeMenus.publish(3, 'disabled'));
  await page.waitForFunction(() => document.activeElement?.querySelector('.dsc-option-copy')?.textContent === '编辑');
  assert.equal(await folder.getAttribute('aria-disabled'), 'true');
  await folder.evaluate(button => button.click());
  assert.equal(await reveal.count(), 0);
  await page.evaluate(() => {
    overlayFixture.nativeMenus.setKinds([]);
    overlayFixture.nativeMenus.publish(3, 'withdrawn');
  });
  await folder.waitFor({ state: 'detached' });
  assert.equal(await reveal.count(), 0, 'withdrawal does not change the operation to reveal');

  await page.evaluate(() => {
    overlayFixture.nativeMenus.setKinds(['workspace']);
    overlayFixture.nativeMenus.defer('workspace');
  });
  await page.keyboard.press('Escape');
  await open('项目 B');
  await page.evaluate(() => overlayFixture.nativeMenus.publish(4, 'failed'));
  await page.getByRole('alert').filter({ hasText: '宿主目录加载失败' }).waitFor();
  assert.equal(await folder.count() + await reveal.count(), 0);

  await page.evaluate(() => {
    const { nativeMenus } = overlayFixture;
    nativeMenus.setAccess('workspace', 'b', 'workspace/rename', false);
    nativeMenus.setAccess('workspace', 'b', 'workspace/delete', false);
  });
  await edit.waitFor({ state: 'detached' });
  assert.equal(await remove.count(), 0);
  await page.evaluate(() => overlayFixture.nativeMenus.setAccess('workspace', 'b', 'workspace/delete', true));
  await remove.click();
  const confirmation = page.getByRole('dialog', { name: '移除项目', exact: true });
  await confirmation.waitFor();
  await page.evaluate(() => overlayFixture.nativeMenus.setAccess('workspace', 'b', 'workspace/delete', false));
  await confirmation.evaluate(form => form.requestSubmit());
  await confirmation.getByRole('alert').waitFor();
  assert.deepEqual(await page.evaluate(() => [calls.nativeMenuSelections, calls.reveal, calls.delete]), [[], [], []]);
  await page.keyboard.press('Escape');

  await page.evaluate(() => overlayFixture.nativeMenus.setAccess('workspace', 'b', 'workspace/rename', true));
  await open('项目 B');
  await edit.click();
  const editor = page.getByRole('dialog', { name: '编辑项目', exact: true });
  await editor.getByRole('textbox', { name: '项目名称' }).fill('不应提交');
  await page.evaluate(() => overlayFixture.nativeMenus.setAccess('workspace', 'b', 'workspace/rename', false));
  await editor.getByRole('button', { name: '保存', exact: true }).click();
  await editor.getByRole('alert').waitFor();
  assert.deepEqual(await page.evaluate(() => calls.rename), []);
  await page.keyboard.press('Escape');

  await open('项目 B');
  await page.evaluate(() => overlayFixture.updateWorkspaceItems([overlayFixture.a]));
  await menu.waitFor({ state: 'detached' });
  assert.deepEqual(await page.evaluate(() => calls.nativeMenuDisposals), [1, 2, 3, 4, 5, 6]);
});

test('intrinsic project Popover keeps the anchor, flips and scrolls at viewport edges', { skip: modelPickerBrowserSkip }, async t => {
  const { page, trigger, menu, open } = await workspaceOverlayFixture(t);
  const a = trigger('项目 A');
  await open('项目 A');
  const row = menu.locator('.dsc-option').first();
  assert.deepEqual(await row.evaluate(button => {
    const style = getComputedStyle(button);
    return [button.offsetHeight, style.fontSize, button.querySelector('svg').getBoundingClientRect().width];
  }), [24, '14px', 16]);
  await assertSidebarCommandLayout(menu, 4, 2);
  assert.equal(await menu.evaluate(node => node.style.width), 'max-content');
  assert.equal(await menu.evaluate(node => node.offsetWidth), 160);
  assert.ok((await menu.boundingBox()).y >= (await a.boundingBox()).y + (await a.boundingBox()).height);
  await row.hover();
  assert.equal(await row.evaluate(button => getComputedStyle(button).backgroundColor), 'rgb(238, 238, 238)');
  await page.keyboard.press('Home');
  assert.equal(await row.evaluate(button => button === document.activeElement), true);
  await page.keyboard.press('ArrowDown');
  assert.equal(await page.evaluate(() => document.activeElement.textContent), '下移');
  await page.keyboard.press('End');
  assert.equal(await page.evaluate(() => document.activeElement.textContent), '移除项目');
  await page.keyboard.press('ArrowUp');
  assert.equal(await page.evaluate(() => document.activeElement.textContent), '下移');
  await page.keyboard.press('Escape');
  await menu.waitFor({ state: 'detached' });
  assert.equal(await a.evaluate(button => button === document.activeElement), true);

  await page.setViewportSize({ width: 340, height: 270 });
  const b = trigger('项目 B');
  const moveTrigger = (left, top) => b.evaluate((button, [left, top]) => {
    Object.assign(button.style, { position: 'fixed', width: '24px', left: left + 'px', top: top + 'px' });
    window.dispatchEvent(new Event('resize'));
  }, [left, top]);
  await moveTrigger(309, 222);
  await open('项目 B');
  await page.waitForFunction(() => {
    const m = document.querySelector('[aria-label="项目菜单"][role="menu"]')?.getBoundingClientRect();
    return m && m.right <= innerWidth - 12 && m.bottom < 222 && m.top >= 12;
  });
  assert.ok((await menu.boundingBox()).width > 160, 'content grows beyond the minimum');
  await moveTrigger(0, 0);
  await page.waitForFunction(() => {
    const m = document.querySelector('[aria-label="项目菜单"][role="menu"]')?.getBoundingClientRect();
    return m && m.left === 12 && m.top >= 24 && m.bottom <= innerHeight - 12;
  });
  await page.setViewportSize({ width: 162, height: 132 });
  await moveTrigger(6, 52);
  await page.waitForFunction(() => {
    const m = document.querySelector('[aria-label="项目菜单"][role="menu"]'), r = m?.getBoundingClientRect();
    return r && r.left >= 12 && r.right <= innerWidth - 12 && r.top >= 12 && r.bottom <= innerHeight - 12 &&
      m.scrollHeight > m.clientHeight && m.scrollWidth <= m.clientWidth;
  });
  await page.keyboard.press('Escape');

  await page.setViewportSize({ width: 900, height: 640 });
  const thread = page.locator('.dsc-thread').filter({ hasText: '会话摘要 Alpha' }).first();
  await thread.evaluate(node => node.addEventListener('contextmenu', event => {
    window.contextPoint = [event.clientX, event.clientY];
  }, { once: true }));
  await thread.click({ button: 'right', position: { x: 60, y: 9 } });
  const threadMenu = page.getByRole('menu', { name: '对话菜单', exact: true });
  await threadMenu.waitFor();
  assert.deepEqual(await threadMenu.evaluate(node => [parseFloat(node.style.left), parseFloat(node.style.top)]),
    await page.evaluate(() => contextPoint), 'placement is the pointer position before the entry animation');
  assert.equal(await threadMenu.getByRole('menuitem').count(), 4);
  await page.keyboard.press('Escape');
  await threadMenu.waitFor({ state: 'detached' });
  await thread.getByRole('button', { name: /会话摘要 Alpha/ }).press('Shift+F10');
  await threadMenu.waitFor();
});

test('project visual parity: hover heading and folder states', { skip: modelPickerBrowserSkip }, async t => {
  const { page, project } = await workspaceOverlayFixture(t);
  const card = page.getByRole('dialog', { name: '项目详情' });
  await project('项目 A').hover();
  await card.getByText('0 次聊天').waitFor();

  const geometry = node => {
    const box = node.getBoundingClientRect();
    const ink = node.getBBox();
    const drawn = (x, y) => [...node.querySelectorAll('path, rect, line')].some(shape => {
      const point = new DOMPoint(x, y);
      const style = getComputedStyle(shape);
      return (style.fill !== 'none' && shape.isPointInFill(point)) ||
        (style.stroke !== 'none' && shape.isPointInStroke(point));
    });
    return {
      size: [box.width, box.height],
      grid: node.getAttribute('viewBox'),
      centerY: box.top + box.height / 2,
      inkY: ink.y + ink.height / 2,
      horizontal: [4, 8, 12].map(x => drawn(x, 7.35)),
      frontLip: [4, 8, 12].map(x => drawn(x, 7)),
      bellyOpen: !drawn(8, 10),
      silhouette: [...node.querySelectorAll('path, rect, line')].map(shape => shape.outerHTML).join(''),
    };
  };
  const heading = card.locator('.dsc-row-pop__name');
  const mark = await heading.locator('svg').evaluate(geometry);
  assert.deepEqual(mark.horizontal, [true, true, true], 'closed folder has a full-width divider');
  assert.equal(mark.bellyOpen, true);
  assert.deepEqual(mark.size, [16, 16]);
  assert.equal(mark.grid, '0 0 16 16');
  assert.ok(Math.abs(mark.inkY - 8) <= 0.65, 'folder ink is centered on its artwork grid');
  const label = await heading.locator('span:not([aria-hidden])').evaluate(node => {
    const box = node.getBoundingClientRect();
    const s = getComputedStyle(node);
    return { centerY: box.top + box.height / 2, font: [s.fontSize, s.lineHeight, s.fontWeight] };
  });
  assert.deepEqual(label.font, ['14px', '24px', '500']);
  assert.ok(Math.abs(mark.centerY - label.centerY) <= 1);
  assert.equal(await card.getByRole('img', { name: '未置顶' }).count(), 1);
  await page.keyboard.press('Escape');
  await card.waitFor({ state: 'detached' });

  await project('项目 B').hover();
  const pathIcon = await card.locator('.dsc-row-pop__line--path svg').first().evaluate(geometry);
  assert.deepEqual(pathIcon.horizontal, [true, true, true], 'path reveal uses the closed folder divider');
  assert.equal(pathIcon.silhouette, mark.silhouette);
  await page.keyboard.press('Escape');
  await card.waitFor({ state: 'detached' });

  const row = project('项目 B').locator('.dsc-project-main');
  const children = page.locator('.dsc-project-list section').filter({ has: row }).locator('.dsc-project-children');
  const readIcon = () => row.locator('svg').evaluate(geometry);
  assert.equal(await row.getAttribute('aria-expanded'), 'true');
  assert.equal(await children.isVisible(), true);
  const open = await readIcon();
  assert.deepEqual(open.frontLip, [true, true, true], 'open folder shows its horizontal front lip');
  assert.deepEqual(open.size, [16, 16]);
  assert.notEqual(open.silhouette, mark.silhouette);

  await row.click();
  assert.equal(await row.getAttribute('aria-expanded'), 'false');
  assert.equal(await children.isVisible(), false);
  const closed = await readIcon();
  assert.equal(closed.silhouette, mark.silhouette);
  assert.deepEqual(closed.size, [16, 16]);

  await row.click();
  assert.equal(await row.getAttribute('aria-expanded'), 'true');
  assert.equal(await children.isVisible(), true);
  assert.equal((await readIcon()).silhouette, open.silhouette);
});

test('project visual parity: grouped sidebar label typography', { skip: modelPickerBrowserSkip }, async t => {
  const { page } = await workspaceOverlayFixture(t);
  const section = key => page.locator('[data-dsc-sidebar-section="' + key + '"]');
  const pinned = section('pinned');
  const projects = section('projects').getByRole('button', { name: '项目', exact: true });
  const recent = section('recent').getByRole('button', { name: '最近', exact: true });
  await page.evaluate(() => overlayFixture.ctx.uiWorkspace.pinSession('s2'));
  await pinned.waitFor();

  const labels = [pinned.locator('.dsc-section-title'), projects.locator('.dsc-tree-tools-label'), recent];
  const font = node => {
    const style = getComputedStyle(node);
    return [style.fontSize, style.lineHeight, style.fontWeight];
  };
  for (const scheme of ['light', 'dark']) {
    await page.evaluate(value => { document.body.dataset.dscColorScheme = value; }, scheme);
    for (const label of labels) assert.deepEqual(await label.evaluate(font), ['14px', '21px', '500']);
  }
  for (const toggle of [projects, recent]) {
    assert.equal(await toggle.getAttribute('aria-expanded'), 'true');
    await toggle.click();
    assert.equal(await toggle.getAttribute('aria-expanded'), 'false');
    assert.equal(await toggle.isVisible(), true);
    await toggle.click();
    assert.equal(await toggle.getAttribute('aria-expanded'), 'true');
  }
  await page.evaluate(() => overlayFixture.ctx.uiWorkspace.unpinSession('s2'));
  await pinned.waitFor({ state: 'detached' });
});

test('project and thread hover cards keep separate content and share the light surface', { skip: modelPickerBrowserSkip }, async t => {
  const { page, project } = await workspaceOverlayFixture(t);
  const card = page.getByRole('dialog', { name: '项目详情' });
  await project('项目 A').hover();
  await card.getByText('0 次聊天').waitFor();
  assert.equal(await card.getByRole('img', { name: '未置顶' }).count(), 1);
  assert.equal(await card.locator('.dsc-row-pop__sep').count(), 1);
  assert.equal(await card.locator('.dsc-row-pop__line--path').count(), 0);
  assert.deepEqual(await card.evaluate(node => {
    const s = getComputedStyle(node);
    return [node.offsetWidth, s.borderWidth, s.backgroundColor, s.boxShadow.includes('0.5px')];
  }), [338, '0px', 'rgb(255, 255, 255)', true]);

  await project('项目 B').hover();
  await card.getByText('2 次聊天').waitFor();
  assert.equal(await card.getByText('0 次聊天').count(), 0);
  assert.equal(await card.locator('.dsc-row-pop__sep').count(), 2);
  for (const selector of ['.dsc-row-pop__name-text', '.dsc-row-pop__path']) {
    assert.equal(await card.locator(selector).evaluate(node =>
      node.scrollWidth > node.clientWidth && getComputedStyle(node).textOverflow === 'ellipsis'), true, selector);
  }
  const pathButton = card.locator('.dsc-row-pop__line--path');
  await pathButton.hover();
  // Staying on a control in the card must outlast the row's 140ms leave delay.
  await page.waitForTimeout(180);
  assert.equal(await pathButton.isVisible(), true);
  await pathButton.click();
  assert.deepEqual(await page.evaluate(() => calls.reveal), [{ path: 'C:/test/project-b/' + 'a-long-path/'.repeat(12), action: 'reveal' }]);
  await card.waitFor({ state: 'detached' });

  const thread = page.locator('.dsc-thread').filter({ hasText: '会话摘要 Alpha' }).first();
  await thread.hover();
  const threadCard = page.getByRole('dialog', { name: '对话详情' });
  await threadCard.getByText('会话摘要 Alpha', { exact: true }).waitFor();
  assert.equal(await threadCard.getByText('等待处理', { exact: true }).count(), 1);
  assert.equal(await threadCard.getByText(/项目 B/).count(), 1);
  assert.equal(await threadCard.getByRole('button', { name: '编辑项目' }).count(), 0);
  assert.deepEqual(await threadCard.evaluate(node => [node.offsetWidth, getComputedStyle(node).borderWidth]), [470, '0px']);
  await page.evaluate(() => window.dispatchEvent(new Event('scroll')));
  await threadCard.waitFor({ state: 'detached' });

  await project('项目 B').hover();
  await card.getByRole('button', { name: '编辑项目' }).click();
  const edit = page.getByRole('dialog', { name: '编辑项目' });
  await edit.waitFor();
  assert.equal(await edit.getByRole('textbox', { name: '项目名称' }).inputValue(), await page.evaluate(() => overlayFixture.b.title));
  await page.keyboard.press('Escape');
  await edit.waitFor({ state: 'detached' });
});

test('pending hover is canceled by a project menu and an open card is removed on unload', { skip: modelPickerBrowserSkip }, async t => {
  const { page, project, open, menu } = await workspaceOverlayFixture(t);
  const card = page.getByRole('dialog', { name: '项目详情' });
  await project('项目 A').hover();
  await open('项目 A');
  await page.keyboard.press('Escape');
  await menu.waitFor({ state: 'detached' });
  await page.waitForTimeout(350);
  assert.equal(await card.count(), 0);

  await page.mouse.move(700, 560);
  await project('项目 A').hover();
  await card.waitFor();
  await page.evaluate(() => overlayFixture.unmount());
  await card.waitFor({ state: 'detached' });
});

for (const entry of ['menu', 'edit']) {
  test(`project removal from ${entry} requires confirmation, keeps failures retryable and targets only that project`, { skip: modelPickerBrowserSkip }, async t => {
    const { page, project, trigger, menu, open } = await workspaceOverlayFixture(t);
    const inEditor = entry === 'edit';
    const projectId = inEditor ? 'a' : 'b';
    const projectLabel = inEditor ? '项目 A' : '项目 B';
    const projectTitle = await page.evaluate(id => overlayFixture[id].title, projectId);
    const nativeDialogs = [];
    page.on('dialog', async dialog => { nativeDialogs.push(dialog.type()); await dialog.dismiss(); });
    const edit = page.getByRole('dialog', { name: '编辑项目', exact: true });
    const removeFromEdit = edit.getByRole('button', { name: '移除本地项目' });
    const dialog = page.getByRole('dialog', { name: '移除项目', exact: true });
    const cancel = dialog.getByRole('button', { name: '取消' });
    const confirm = dialog.getByRole('button', { name: '移除项目', exact: true });
    const mask = page.locator('.dsc-modal__mask');
    const draft = edit.getByRole('textbox', { name: '项目名称' });
    const deleteCalls = () => page.evaluate(() => calls.delete);
    const maskClick = () => mask.click({ position: { x: 10, y: 10 } });
    const isFocused = async loc => assert.equal(await loc.evaluate(node => document.activeElement === node), true);

    if (inEditor) {
      await open(projectLabel);
      await menu.getByRole('menuitem', { name: '编辑' }).click();
      await draft.fill('尚未保存的项目名称');
    }
    const showConfirmation = async () => {
      if (inEditor) await removeFromEdit.press('Enter');
      else {
        await open(projectLabel);
        await menu.getByRole('menuitem', { name: '移除项目' }).click();
      }
      assert.deepEqual(nativeDialogs, [], 'the entry must not open a system confirm');
      await dialog.waitFor();
      assert.equal(await edit.count(), 0);
      assert.equal(await menu.count(), 0);
      const description = await dialog.textContent();
      assert.ok(description.includes(projectTitle), 'show the actual project name, not the edit draft');
      assert.match(description, /对话会保留在“最近”中/);
      await isFocused(cancel);
    };

    for (const dismiss of [() => cancel.press('Enter'), () => page.keyboard.press('Escape'), maskClick]) {
      await showConfirmation();
      assert.deepEqual(await deleteCalls(), []);
      await page.keyboard.press('Shift+Tab');
      await isFocused(confirm);
      await page.keyboard.press('Tab');
      await isFocused(cancel);
      await dismiss();
      await dialog.waitFor({ state: 'detached' });
      assert.deepEqual(await deleteCalls(), []);
      if (inEditor) {
        assert.equal(await draft.inputValue(), '尚未保存的项目名称');
        await isFocused(removeFromEdit);
      } else await isFocused(trigger(projectLabel));
    }

    await showConfirmation();
    // Submit twice before React can paint the disabled buttons.
    await dialog.evaluate(form => { form.requestSubmit(); form.requestSubmit(); });
    assert.deepEqual(await deleteCalls(), [projectId]);
    assert.equal(await dialog.getAttribute('aria-busy'), 'true');
    assert.equal(await cancel.isDisabled(), true);
    await page.keyboard.press('Escape');
    await maskClick();
    assert.equal(await dialog.isVisible(), true);
    assert.deepEqual(await deleteCalls(), [projectId]);
    await page.keyboard.press('Tab');
    await isFocused(dialog);

    await page.evaluate(reject => {
      if (reject) overlayFixture.rejectDelete('宿主暂时拒绝移除');
      else overlayFixture.finishDelete({ ok: false, error: { message: '宿主暂时拒绝移除' } });
    }, inEditor);
    await dialog.getByRole('alert').filter({ hasText: '宿主暂时拒绝移除' }).waitFor();
    await isFocused(cancel);
    await confirm.press('Enter');
    assert.deepEqual(await deleteCalls(), [projectId, projectId]);
    await page.evaluate(() => overlayFixture.finishDelete({ ok: true }));
    await dialog.waitFor({ state: 'detached' });
    await project(projectLabel).waitFor({ state: 'detached' });
    assert.equal(await project(inEditor ? '项目 B' : '项目 A').count(), 1);
    assert.equal(await edit.count(), 0);
    assert.deepEqual(await page.evaluate(() => calls.rename), []);
  });
}

test('project removal cancellation does not focus a trigger removed by the host', { skip: modelPickerBrowserSkip }, async t => {
  const { page, trigger, menu, open } = await workspaceOverlayFixture(t);
  await open('项目 A');
  await menu.getByRole('menuitem', { name: '移除项目' }).press('Enter');
  const dialog = page.getByRole('dialog', { name: '移除项目', exact: true });
  await dialog.waitFor();
  const anchor = trigger('项目 A');
  await anchor.evaluate(button => {
    button.focus = () => { calls.staleFocus = true; };
    overlayFixture.updateWorkspaceItems([overlayFixture.b]);
  });
  await anchor.waitFor({ state: 'detached' });
  await page.keyboard.press('Escape');
  await dialog.waitFor({ state: 'detached' });
  assert.deepEqual(await page.evaluate(() => [calls.delete, Boolean(calls.staleFocus)]), [[], false]);
});

test('reopening removal while the sidebar request is pending does not delete twice', { skip: modelPickerBrowserSkip }, async t => {
  const { page, project, menu, open } = await workspaceOverlayFixture(t);
  const dialog = page.getByRole('dialog', { name: '移除项目', exact: true });
  const edit = page.getByRole('dialog', { name: '编辑项目', exact: true });
  const submit = () => dialog.getByRole('button', { name: '移除项目', exact: true }).press('Enter');
  const deletes = () => page.evaluate(() => calls.delete);

  await open('项目 A');
  await menu.getByRole('menuitem', { name: '移除项目' }).press('Enter');
  await submit();
  assert.deepEqual(await deletes(), ['a']);
  // Closing a floating sidebar makes the tree inactive without cancelling the host request.
  await page.evaluate(() => overlayFixture.render(false));
  await dialog.waitFor({ state: 'detached' });
  await page.evaluate(() => overlayFixture.render(true));
  await open('项目 A');
  await menu.getByRole('menuitem', { name: '编辑' }).press('Enter');
  await edit.getByRole('button', { name: '移除本地项目' }).press('Enter');
  await dialog.waitFor();
  await dialog.evaluate(form => form.requestSubmit());
  assert.deepEqual(await deletes(), ['a']);
  assert.equal(await dialog.getAttribute('aria-busy'), 'true');
  assert.equal(await dialog.getByRole('button', { name: '取消' }).isDisabled(), true);

  await page.evaluate(() => overlayFixture.rejectDelete('宿主暂时拒绝移除'));
  await dialog.getByRole('alert').filter({ hasText: '宿主暂时拒绝移除' }).waitFor();
  await submit();
  assert.deepEqual(await deletes(), ['a', 'a']);
  await page.evaluate(() => overlayFixture.finishDelete({ ok: true }));
  await dialog.waitFor({ state: 'detached' });
  await project('项目 A').waitFor({ state: 'detached' });
  assert.equal(await project('项目 B').count(), 1);
});

test('project hover cards keep the next project reachable when only the old width fits', { skip: modelPickerBrowserSkip }, async t => {
  const { page, project } = await workspaceOverlayFixture(t);
  const first = project('项目 A');
  const second = project('项目 B');
  const rowRight = await first.evaluate(node => Math.round(node.getBoundingClientRect().right));
  // 329px between the right of the 5px gap and the 8px viewport margin:
  // enough for the old 321px card, not for the new 338px design width.
  const width = rowRight + 5 + 329 + 8;
  await page.setViewportSize({ width, height: 640 });
  const card = page.getByRole('dialog', { name: '项目详情' });
  await first.hover({ position: { x: 32, y: 12 } });
  await card.getByText('0 次聊天').waitFor();

  assert.equal(await second.evaluate(node => {
    const row = node.getBoundingClientRect();
    return node.contains(document.elementFromPoint(row.left + 32, row.top + 12));
  }), true, 'the open card must not cover the next project');
  const box = await card.boundingBox();
  assert.equal(box.x, rowRight + 5);
  assert.equal(box.width, 329);
  assert.equal(width - box.x - box.width, 8);

  await second.hover({ position: { x: 32, y: 12 } });
  await card.getByText('2 次聊天').waitFor();
  assert.equal(await card.getByText('0 次聊天').count(), 0);
});

// Runs the shipped Todo against the installed host's React, never a copied component.
test('Todo portal preserves dock geometry, focus, updates and theme surfaces', { skip: modelPickerBrowserSkip }, async t => {
  const fixtureHost = createDsh03Host(asarPath, { packages: ['@deepseek-ai/dsh-client-ui-primitives'] });
  let browser, routes;
  t.after(async () => { try { await browser?.close(); } finally { routes?.clear(); fixtureHost.close(); } });
  const bundle = (await readFile(new URL('../lib/client.js', import.meta.url), 'utf8'))
    .replace('    return module.exports;', 'module.exports.fixture = { makeCodexTodoDock, CSS_TEXT }; return module.exports;');
  const html = `<!doctype html><html><head><meta charset="utf-8"><link rel="icon" href="data:,"></head><body data-dsh-codex-style="fixture" data-dsc-color-scheme="dark"><div style="position:absolute;left:40px;right:40px;bottom:40px"><div id="fixture" data-slot="conversation.input.dock" style="overflow:hidden"></div><button id="after">Composer</button></div><script type="module">
import '/host.js';
await import('/plugin.js');
const P=fixtureModules['@anthony/dsh-codex-style'].fixture,R=fixtureModules.react,h=R.createElement;
const css=document.createElement('style');css.textContent=P.CSS_TEXT;document.head.append(css);
const store=value=>({value,listeners:new Set(),getSnapshot(){return this.value},subscribe(fn){this.listeners.add(fn);return()=>this.listeners.delete(fn)},set(v){this.value=v;for(const fn of this.listeners)fn()}});
window.locale=store({active:'en'});window.tasks=store([{content:'Waiting task',status:'pending'},{content:'Running task',status:'in_progress'},{content:'Done task',status:'completed'}]);
window.address=store('one');
const Dock=P.makeCodexTodoDock({locale});
function useProjection(key){if(key!=='todos')throw Error('Unexpected projection');return R.useSyncExternalStore(fn=>tasks.subscribe(fn),()=>tasks.getSnapshot())}
function App(){const sessionId=R.useSyncExternalStore(fn=>address.subscribe(fn),()=>address.getSnapshot());return h(Dock,{sessionId,useProjection,t:key=>({'todo.title':'Tasks','todo.status.pending':'Pending','todo.status.in_progress':'In progress','todo.status.completed':'Completed'})[key]})}
window.root=fixtureModules['react-dom/client'].createRoot(document.getElementById('fixture'));root.render(h(App));window.ready=true;
</script></body></html>`;
  routes = new Map(fixtureHost.routes);
  routes.set('/', ['text/html', html]);
  routes.set('/plugin.js', ['text/javascript', bundle]);
  browser = await chromium.launch({ executablePath: browserPath, headless: true, ignoreDefaultArgs: ['--hide-scrollbars'], args: ['--no-proxy-server'] });
  const page = await browser.newPage({ viewport: { width: 760, height: 650 } });
  page.setDefaultTimeout(4000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.route('http://todo.test/**', route => {
    const value = routes.get(new URL(route.request().url()).pathname);
    return value ? route.fulfill({ contentType: value[0], body: value[1] }) : route.fulfill({ status: 404 });
  });
  await page.goto('http://todo.test/');
  await page.waitForFunction(() => window.ready);
  const trigger = page.locator('[data-dsc-todo-trigger]'), panel = page.locator('[data-dsc-todo-popover]');
  assert.equal(await trigger.textContent(), 'Step 2 / 3');
  assert.equal(await trigger.getAttribute('aria-expanded'), 'false');
  assert.equal(await trigger.evaluate(el => getComputedStyle(el).backgroundColor), 'rgba(0, 0, 0, 0)');
  const before = await page.locator('#fixture').boundingBox();
  await trigger.hover(); await panel.waitFor({ state: 'visible' });
  assert.equal(await panel.evaluate(el => el.parentElement === document.body), true);
  assert.deepEqual(await page.locator('#fixture').boundingBox(), before);
  assert.equal(await panel.evaluate(el => getComputedStyle(el).backgroundColor), 'rgb(45, 45, 45)');
  assert.equal(await panel.locator('li').count(), 3);
  assert.equal(await panel.locator('[data-status="completed"] .dsc-todo-text').evaluate(el => getComputedStyle(el).textDecorationLine), 'none');
  const a = await trigger.boundingBox(), b = await panel.boundingBox();
  assert.ok(Math.abs(a.y - b.y - b.height - 8) < 1);
  await page.mouse.move(a.x + a.width / 2, a.y - 4);
  await page.waitForTimeout(180);
  assert.equal(await panel.isVisible(), true, 'pointer can cross the gap');
  await panel.hover();
  await trigger.focus(); await trigger.press('Tab');
  assert.equal(await panel.locator('ul').evaluate(el => el === document.activeElement), true);
  await page.keyboard.press('Escape'); await panel.waitFor({ state: 'detached' });
  assert.equal(await trigger.evaluate(el => el === document.activeElement), true);
  await page.waitForTimeout(180);
  assert.equal(await panel.count(), 0, 'Escape must not reopen through restored focus');
  await trigger.press('Tab'); assert.equal(await page.locator('#after').evaluate(el => el === document.activeElement), true);
  await trigger.focus(); await panel.waitFor({ state: 'visible' });
  await page.evaluate(() => { document.body.dataset.dscColorScheme = 'light'; locale.set({ active: 'zh' }); });
  assert.equal(await panel.evaluate(el => getComputedStyle(el).backgroundColor), 'rgb(26, 28, 31)');
  await page.waitForFunction(() => document.querySelector('[data-dsc-todo-trigger]').textContent === '第 2 步 / 共 3 步');
  await page.evaluate(() => tasks.set([{ content: 'Updated task', status: 'completed' }]));
  await page.waitForFunction(() => document.querySelector('[data-dsc-todo-popover]').textContent.includes('Updated task'));
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.evaluate(() => tasks.set([
    { content: '确认本轮修改范围', status: 'completed' },
    { content: '检查原始状态和测试结果', status: 'completed' },
    { content: '复核当前浮层定位', status: 'completed' },
    { content: '确认三种任务状态正常渲染', status: 'completed' },
    { content: '用较长的任务标题验证这一行在任务列表的可用宽度内自然换行，同时保持原有的任务行布局', status: 'completed' },
    { content: '验证最后一项运行时没有滚动条', status: 'in_progress' },
  ]));
  await panel.locator('li:last-child[data-status="in_progress"]').waitFor({ state: 'visible' });
  const frames = await panel.locator('ul').evaluate(async list => {
    const icon = list.lastElementChild.querySelector('.dsc-todo-glyph svg');
    const spin = icon.getAnimations().find(animation => animation.animationName === 'dsc-todo-spin');
    if (!spin) throw new Error('Expected the real Todo spinner animation');
    spin.pause();
    await spin.ready;
    const frames = [];
    for (const time of [0, 250]) {
      spin.currentTime = time;
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      frames.push({
        time,
        overflow: list.scrollHeight - list.clientHeight,
        gutter: list.offsetWidth - list.clientWidth,
        fadeBottom: list.hasAttribute('data-fade-bottom'),
        wrapped: list.children[4].offsetHeight > list.lastElementChild.offsetHeight,
      });
    }
    return frames;
  });
  for (const { time, overflow, gutter, fadeBottom, wrapped } of frames) {
    assert.equal(wrapped, true, 'the penultimate task wraps');
    assert.equal(overflow, 0, `short Todo has no scroll range at ${time}ms`);
    assert.equal(gutter, 0, 'short Todo has no scrollbar gutter');
    assert.equal(fadeBottom, false, `short Todo has no bottom fade at ${time}ms`);
  }
  await page.setViewportSize({ width: 280, height: 380 });
  await page.evaluate(() => tasks.set(Array.from({ length: 30 }, (_, i) => ({ content: 'Long task '.repeat(30) + i, status: i === 0 ? 'in_progress' : 'pending' }))));
  await page.waitForFunction(() => document.querySelector('[data-dsc-todo-popover] li')?.textContent.includes('Long task'));
  const narrow = await panel.boundingBox();
  assert.ok(narrow.x >= 19 && narrow.x + narrow.width <= 261, 'panel stays within narrow viewport');
  assert.equal(await panel.locator('ul').evaluate(el => el.scrollWidth <= el.clientWidth + 1), true, 'long tasks wrap');
  assert.equal(await panel.locator('ul').getAttribute('data-fade-bottom'), 'true');
  const list = panel.locator('ul');
  const readScrollbar = expected => list.evaluate((el, expected) => {
    const style = getComputedStyle(el);
    // 由同一浏览器解析参考值，不依赖 oklab 或系统色的序列化格式。
    const sample = document.createElement('span');
    sample.hidden = true;
    sample.style.colorScheme = style.colorScheme;
    sample.style.scrollbarColor = expected;
    document.body.append(sample);
    const expectedColor = getComputedStyle(sample).scrollbarColor;
    sample.remove();
    return {
      color: style.scrollbarColor,
      expectedColor,
      width: style.scrollbarWidth,
      hovered: el.matches(':hover'),
      geometry: {
        offsetWidth: el.offsetWidth,
        clientWidth: el.clientWidth,
        clientHeight: el.clientHeight,
        scrollHeight: el.scrollHeight,
      },
    };
  }, expected);
  await page.emulateMedia({ contrast: 'no-preference', forcedColors: 'none' });
  for (const [theme, thumb, hoverAlpha] of [['light', '#1a1c1f', 12], ['dark', '#fff', 16]]) {
    await page.evaluate(theme => { document.body.dataset.dscColorScheme = theme; }, theme);
    await page.mouse.move(1, 1);
    const rest = await readScrollbar(`color-mix(in oklab, ${thumb} 8%, transparent) transparent`);
    assert.equal(rest.hovered, false);
    assert.ok(rest.geometry.scrollHeight > rest.geometry.clientHeight, 'long Todo has a real scroll range');
    assert.equal(rest.width, 'thin');
    assert.notEqual(rest.expectedColor, 'auto', 'browser resolves reference scrollbar color');
    assert.equal(rest.color, rest.expectedColor, `${theme} idle Todo scrollbar color`);
    await list.hover();
    const hover = await readScrollbar(`color-mix(in oklab, ${thumb} ${hoverAlpha}%, transparent) transparent`);
    assert.equal(hover.hovered, true);
    assert.equal(hover.color, hover.expectedColor, `${theme} hovered Todo scrollbar color`);
    assert.equal(hover.width, 'thin');
    assert.deepEqual(hover.geometry, rest.geometry, `${theme} scrollbar hover preserves geometry`);
  }
  await page.emulateMedia({ contrast: 'more' });
  const contrast = await readScrollbar('CanvasText Canvas');
  assert.equal(contrast.hovered, true);
  assert.notEqual(contrast.expectedColor, 'auto', 'browser resolves system scrollbar colors');
  assert.equal(contrast.color, contrast.expectedColor, 'hovered Todo scrollbar follows system contrast colors');
  await page.emulateMedia({ contrast: null, forcedColors: null });
  await page.mouse.move(1, 1);
  await page.evaluate(() => { document.body.dataset.dscColorScheme = 'light'; });
  await panel.locator('ul').evaluate(el => { el.scrollTop = el.scrollHeight; el.dispatchEvent(new Event('scroll', { bubbles: true })); });
  await page.waitForFunction(() => document.querySelector('.dsc-todo-list')?.dataset.fadeTop === 'true');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  assert.equal(await panel.locator('[data-status="in_progress"] svg').evaluate(el => getComputedStyle(el).animationName), 'none');
  assert.equal(await trigger.locator('.dsc-todo-ring-fill').evaluate(el => getComputedStyle(el).transitionDuration), '0s');
  await trigger.press('Tab');
  assert.equal(await panel.locator('ul').evaluate(el => el === document.activeElement), true);
  await page.keyboard.press('Tab');
  assert.equal(await page.locator('#after').evaluate(el => el === document.activeElement), true);
  await panel.waitFor({ state: 'detached' });
  await trigger.focus(); await panel.waitFor({ state: 'visible' });
  await page.evaluate(() => address.set('two'));
  await panel.waitFor({ state: 'detached' });
  await page.evaluate(() => tasks.set([])); await trigger.waitFor({ state: 'detached' });
  await page.evaluate(() => tasks.set([{ content: 'Restored task', status: 'pending' }]));
  await trigger.waitFor({ state: 'visible' });
  await trigger.hover(); await panel.waitFor({ state: 'visible' });
  await page.mouse.move(1, 1); await panel.waitFor({ state: 'detached' });
  await trigger.focus(); await panel.waitFor({ state: 'visible' });
  await page.evaluate(() => window.dispatchEvent(new Event('blur')));
  await panel.waitFor({ state: 'detached' });
  await page.evaluate(() => root.unmount());
  assert.equal(await panel.count(), 0);
  assert.deepEqual(errors, []);
});

// 运行真实 DSH renderer、QueueDock 注册和原语；只替换会话数据与远程动作。
async function queueFixture(t) {
  const fixtureHost = createDsh03Host(asarPath, {
    packages: ['@deepseek-ai/dsh-client-ui-conversation', '@deepseek-ai/dsh-client-ui-theme'],
    expose: {
      '@deepseek-ai/dsh-client-ui-conversation': 'queueDockEntry,UserText,UserTextRegistry,PlainUserText,en,zh,ja,InputBar_module_css_default,ConversationRoot_module_css_default',
      '@deepseek-ai/dsh-client-ui-theme': 'installIconSprite',
    },
  });
  let browser, files;
  t.after(async () => { try { await browser?.close(); } finally { files?.clear(); fixtureHost.close(); } });
  files = new Map(fixtureHost.routes);

  const plugin = (await readFile(new URL('../lib/client.js', import.meta.url), 'utf8'))
    .replace('    return module.exports;', 'module.exports.fixture = { mount: typeof mountCodexQueue === "function" ? mountCodexQueue : null, CSS_TEXT }; return module.exports;');
  files.set('/plugin.js', ['text/javascript', plugin]);
  files.set('/', ['text/html', '<!doctype html><html data-ds-dark-theme><head><meta charset="utf-8"><link rel="icon" href="data:,"><link rel="stylesheet" href="/host.css"></head><body data-dsh-codex-style="fixture" data-dsc-color-scheme="dark" style="margin:0"><div id="fixture" style="position:absolute;inset:16px;overflow:hidden"></div><script type="module" src="/fixture.js"></script></body></html>']);
  files.set('/fixture.js', ['text/javascript', "import '/host.js';\nawait (" + startQueueFixture + ')();']);

  browser = await chromium.launch({ executablePath: browserPath, headless: true, args: ['--no-proxy-server'] });
  const page = await browser.newPage({ viewport: { width: 900, height: 680 }, serviceWorkers: 'block' });
  page.setDefaultTimeout(6000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.route('http://queue.test/**', route => {
    const value = files.get(new URL(route.request().url()).pathname);
    return value ? route.fulfill({ contentType: value[0], body: value[1] }) : route.fulfill({ status: 404 });
  });
  await page.goto('http://queue.test/');
  try { await page.waitForFunction(() => !!window.queueFixture); }
  catch (error) { throw new Error('Queue fixture did not start: ' + errors.join('; '), { cause: error }); }
  return { page, errors };
}

async function startQueueFixture() {
  const M = window.fixtureModules;
  await import('/plugin.js');
  const R = M.react, h = R.createElement, { Context } = M['@deepseek-ai/cordis'];
  const Q = M['@deepseek-ai/dsh-client-ui-conversation'].fixture;
  const P = M['@anthony/dsh-codex-style'].fixture;
  const ctx = new Context();
  ctx.reflect.provide('modules', window.__dsh03System);
  await window.__dsh03Apply(ctx, '@deepseek-ai/dsh-client-ui-renderer');
  M['@deepseek-ai/dsh-client-ui-theme'].fixture.installIconSprite(ctx, undefined);
  const source = value => {
    const listeners = new Set();
    return { getSnapshot: () => value, subscribe: fn => { listeners.add(fn); return () => listeners.delete(fn); },
      set: next => { value = next; listeners.forEach(listener => listener()); } };
  };
  const locale = source({ active: 'en', revision: 0 });
  ctx.provide('locale', locale);
  ctx.slots.installLocale({ ...locale, bind: () => (key, args = {}) => {
    const dict = Q[locale.getSnapshot().active] ?? Q.en;
    return Object.entries(args).reduce((value, [k, v]) => value.replaceAll('{' + k + '}', v), dict[key] ?? key);
  } });
  const name = 'conversation.input.dock', makeRow = (id, content) => ({
    id, source: { kind: 'user', rpcId: id }, content: typeof content === 'string' ? [{ type: 'text', text: content }] : content
  });
  const row = makeRow('row-1', 'Queued   text');
  const callLog = [], notices = [], errors = [], images = [];
  let deferred = null, heldId = null;
  const sessions = new Map(['one', 'two'].map(id => {
    const session = source({ running: true, subagent: null, pendingSubmissions: [] });
    const inbox = source({ 'next-turn': id === 'one' ? [row] : [makeRow('row-2', 'Other queue')], 'next-step': [] });
    const controller = {
      updateQueue(itemId, action) {
        callLog.push({ id, itemId, action });
        if (heldId === itemId) {
          heldId = null;
          return new Promise((resolve, reject) => { deferred = { resolve, reject }; });
        }
        return Promise.resolve();
      },
      input: { for: () => ({ notify: (level, message) => notices.push({ id, level, message }) }) }
    };
    const scope = { get: key => key === 'conversation' ? controller : undefined };
    const binding = { key: id, ctx: scope, props: { sessionId: id }, hooks: { session },
      keyedHooks: { projection: key => key === 'inbox' ? inbox : undefined } };
    return [id, { session, inbox, binding }];
  }));
  ctx.provide('conversation', {});
  ctx.provide('sessions', { scope: id => sessions.get(id)?.binding.ctx });
  const preview = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
  ctx.provide('uiConversation', { imageUrl: async (id, attachment) => {
    images.push([id, attachment.attachmentId]); return preview;
  } });

  const text = new Q.UserTextRegistry(ctx);
  ctx.slots.registerFactory({
    name: 'conversation.user.text', scope: 'session',
    children: { 'conversation.user.text.node': { kind: 'keyed', scope: 'session', inline: true } },
    inject: () => ({
      hooks: { userTextRevision: { getSnapshot: () => text.getSnapshot(), subscribe: fn => text.subscribe(fn) } },
      createUserTextEvaluator: () => text.createEvaluator(), reportTransformFailure: error => { throw error; }
    })
  }, Q.UserText);
  ctx.slots.register({ name: 'conversation.user.text.node', key: 'text' }, Q.PlainUserText);
  const active = source(sessions.get('one').binding), broken = source(false);
  const adapter = { current: active, bindingSource: () => active, renderArea: () => null };
  ctx.slots.installScope('session-maybe', adapter);
  ctx.slots.installScope('session', adapter);

  const root = Q.ConversationRoot_module_css_default, input = Q.InputBar_module_css_default;
  ctx.slots.register({
    name: 'root', children: { [name]: { kind: 'list', scope: 'session' }, 'conversation.composer.bar': { kind: 'single', scope: 'session' } }
  }, function FixtureRoot({ renderSlot }) {
    const bad = R.useSyncExternalStore(broken.subscribe, broken.getSnapshot);
    return h('div', { className: root.body, style: { position: 'absolute', inset: 'auto 0 20px' } },
      h('div', { className: root.composerSeat, 'data-conversation-region': 'composer' },
        h('div', { className: root.composerStack },
          renderSlot(name, bad ? { loadImage: undefined } : {}), renderSlot('conversation.composer.bar', {}))));
  });
  ctx.slots.register({ name: 'conversation.composer.bar' }, () => h('div', { className: input.root },
    h('div', { className: input.card, 'data-composer-card': '', style: { minHeight: '98px' } },
      h('textarea', { id: 'main-draft', defaultValue: 'Existing draft', 'aria-label': 'Composer draft' }))));
  ctx.slots.onEntryError((slot, entry, error, info) => {
    errors.push({ slot, registrant: entry.registrant, message: error.message, abdicated: info.abdicated });
  });

  const style = document.createElement('style');
  style.textContent = P.CSS_TEXT;
  document.head.append(style);
  const presentation = P.mount && ctx.plugin({ name: 'fixture-codex-queue', inject: ['slots', 'locale'], apply: P.mount });
  if (presentation) await presentation.await();
  const beforeNative = ctx.slots.entries(name).length;
  ctx.uiRenderer.mount(document.getElementById('fixture'));
  let native;
  const mountNative = async () => {
    native = ctx.plugin(Q.queueDockEntry);
    await native.await();
  };
  await mountNative();
  const current = () => sessions.get(active.getSnapshot().key);
  window.queueFixture = {
    row, makeRow, preview, callLog, notices, errors, images, beforeNative, mountNative,
    unmountNative: () => native.dispose(),
    owner: () => ctx.slots.entriesOfSlot(name).find(e => e.options.id === 'queue')?.registrant,
    entries: () => ctx.slots.entries(name).map(e => e.registrant),
    setSession: patch => {
      const { session } = current();
      session.set({ ...session.getSnapshot(), ...patch });
    },
    setRows: (rows, pendingSubmissions = [], nextStep = []) => {
      current().inbox.set({ 'next-turn': rows, 'next-step': nextStep });
      window.queueFixture.setSession({ pendingSubmissions });
    },
    lang: active => locale.set({ active, revision: locale.getSnapshot().revision + 1 }),
    go: id => active.set(sessions.get(id).binding),
    hold: id => { heldId = id; },
    release: failure => { if (failure) deferred.reject(new Error('fixture failed')); else deferred.resolve(); deferred = null; },
    breakImageInjection: () => broken.set(true),
    unload: () => presentation.dispose()
  };
}

test('Codex queue actions preserve the session contract', { skip: modelPickerBrowserSkip }, async t => {
  const { page, errors } = await queueFixture(t);
  const dock = page.locator('[data-dsc-queue-dock]');
  const nativeDock = page.locator('[data-queue-dock]');
  await page.waitForFunction(() => document.querySelector('[data-queue-dock], [data-dsc-queue-dock]'));
  assert.equal(await page.evaluate(() => queueFixture.owner()), 'fixture-codex-queue', 'the Codex view must win the real host slot');
  assert.equal(await dock.count(), 1, 'the slot winner must render the Codex layout, not the native view');
  assert.equal(await page.evaluate(() => queueFixture.beforeNative), 0, 'the host queue arrived after the override mounted');
  assert.deepEqual(await page.evaluate(() => queueFixture.entries()), ['fixture-codex-queue', 'conversation-queue-dock']);
  const actions = dock.locator('li button');
  assert.deepEqual(await actions.evaluateAll(buttons => buttons.map(button => button.getAttribute('aria-label'))),
    ['Steer queued message', 'Remove queued message', 'More actions']);
  assert.equal(await dock.locator('.dsc-queue-preview').innerText(), 'Queued text');
  const steer = dock.getByRole('button', { name: 'Steer queued message' });
  const remove = dock.getByRole('button', { name: 'Remove queued message' });
  const more = dock.getByRole('button', { name: 'More actions' });
  const menu = page.getByRole('menu');
  const edit = menu.getByRole('menuitem', { name: 'Edit queued message' });
  const editor = dock.getByRole('textbox', { name: 'Edit queued message' });
  const save = dock.getByRole('button', { name: 'Save queued message' });

  await more.press('Enter');
  await menu.waitFor();
  assert.equal(await menu.evaluate(el => el.parentElement === document.body), true);
  assert.equal(await more.getAttribute('aria-expanded'), 'true');
  await page.waitForFunction(() => document.activeElement.getAttribute('role') === 'menuitem');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Escape');
  await menu.waitFor({ state: 'detached' });
  assert.equal(await more.evaluate(el => el === document.activeElement), true);
  await more.click();
  await page.locator('#main-draft').click();
  await menu.waitFor({ state: 'detached' });

  await more.click();
  await edit.press('Enter');
  await editor.waitFor();
  assert.equal(await editor.evaluate(el => el === document.activeElement), true);
  assert.equal(await editor.inputValue(), 'Queued   text');
  await editor.fill('   ');
  assert.equal(await save.isDisabled(), true);
  await editor.press('Enter');
  await editor.fill('Edited text');
  await editor.dispatchEvent('keydown', { key: 'Enter', isComposing: true });
  assert.deepEqual(await page.evaluate(() => queueFixture.callLog), []);
  await page.evaluate(() => queueFixture.hold('row-1'));
  await editor.press('Enter');
  assert.equal(await save.isDisabled(), true);
  await editor.press('Enter');
  assert.equal(await page.evaluate(() => queueFixture.callLog.length), 1);
  await page.evaluate(() => queueFixture.release(true));
  await page.waitForFunction(() => queueFixture.notices.length === 1);
  assert.equal(await editor.inputValue(), 'Edited text');
  assert.deepEqual(await page.evaluate(() => queueFixture.notices),
    [{ id: 'one', level: 'error', message: 'Edit failed: this message may have already started sending.' }]);
  await save.click();
  await editor.waitFor({ state: 'detached' });
  await more.click(); await edit.click();
  await editor.press('Escape');
  await editor.waitFor({ state: 'detached' });
  await page.evaluate(() => queueFixture.setSession({ running: false }));
  await page.waitForFunction(() => document.querySelector('[aria-label="Steer queued message"]').disabled);
  await page.evaluate(() => queueFixture.setSession({ running: true }));
  await steer.click(); await remove.click();
  assert.deepEqual(await page.evaluate(() => queueFixture.callLog), [
    { id: 'one', itemId: 'row-1', action: { kind: 'edit', content: [{ type: 'text', text: 'Edited text' }] } },
    { id: 'one', itemId: 'row-1', action: { kind: 'edit', content: [{ type: 'text', text: 'Edited text' }] } },
    { id: 'one', itemId: 'row-1', action: { kind: 'steer' } },
    { id: 'one', itemId: 'row-1', action: { kind: 'remove' } }
  ]);
  assert.equal(await dock.locator('li').count(), 1, 'only the host projection can remove the row');

  await more.click();
  await page.evaluate(() => queueFixture.setSession({ subagent: { address: { mode: 'read-only' } } }));
  await menu.waitFor({ state: 'detached' });
  assert.equal(await actions.count(), 0);
  await page.evaluate(() => queueFixture.setSession({ subagent: { address: { mode: 'continuable' } } }));
  await more.click(); await menu.waitFor();
  await page.evaluate(() => queueFixture.go('two'));
  await menu.waitFor({ state: 'detached' });
  assert.match(await dock.textContent(), /Other queue/);
  await steer.click();
  assert.deepEqual(await page.evaluate(() => queueFixture.callLog.at(-1)), { id: 'two', itemId: 'row-2', action: { kind: 'steer' } });
  await page.evaluate(() => queueFixture.go('one'));
  await more.click(); await edit.click();
  await page.evaluate(() => queueFixture.hold('row-1'));
  await editor.press('Enter');
  await page.evaluate(() => queueFixture.go('two'));
  await steer.waitFor();
  await page.evaluate(() => queueFixture.release(true));
  await page.waitForFunction(() => document.querySelector('[data-dsc-queue-dock]').textContent.includes('Other queue'));
  assert.equal(await editor.count(), 0);
  assert.equal(await page.evaluate(() => queueFixture.notices.length), 1, 'a late response cannot notify or mutate after session change');
  assert.equal(await page.locator('#main-draft').inputValue(), 'Existing draft');

  await page.evaluate(() => queueFixture.breakImageInjection());
  await nativeDock.waitFor();
  assert.equal(await dock.count(), 0);
  assert.equal(await page.evaluate(() => queueFixture.owner()), 'conversation-queue-dock');
  assert.deepEqual(await page.evaluate(() => queueFixture.errors.map(({ slot, abdicated }) => [slot, abdicated])),
    [['conversation.input.dock', true]]);
  await nativeDock.getByRole('button', { name: 'Steer queued message' }).click();
  assert.deepEqual(await page.evaluate(() => queueFixture.callLog.at(-1)), { id: 'two', itemId: 'row-2', action: { kind: 'steer' } });
  await page.evaluate(() => queueFixture.unload());
  assert.deepEqual(await page.evaluate(() => queueFixture.entries()), ['conversation-queue-dock']);
  assert.deepEqual(errors, []);
});

test('Codex queue presentation follows host projection and unload', { skip: modelPickerBrowserSkip }, async t => {
  const { page, errors } = await queueFixture(t);
  const dock = page.locator('[data-dsc-queue-dock]');
  const echo = dock.locator('[data-submission-echo]');
  const more = dock.getByRole('button', { name: 'More actions' });
  const menu = page.getByRole('menu');
  await dock.waitFor();
  await page.evaluate(() => queueFixture.setRows([], [], [queueFixture.row]));
  await dock.waitFor({ state: 'detached' });

  await page.evaluate(() => {
    const q = queueFixture;
    const file = { attachmentId: 'file', name: 'report.txt', bytes: 1024 };
    const image = { attachmentId: 'image', name: 'image.png', previewUrl: q.preview };
    q.attachmentRow = q.makeRow('attachments', [{ type: 'image', attachment: image }, { type: 'file', attachment: file }]);
    q.pendingRow = { requestId: 'attachments', placement: 'queued', text: '',
      attachments: [{ type: 'image', value: image }, { type: 'file', value: file }] };
    q.setRows([], [q.pendingRow]);
  });
  await echo.waitFor();
  assert.equal(await echo.getByRole('status').textContent(), 'Sending…');
  assert.equal(await echo.getByRole('button', { disabled: false }).count(), 0);
  assert.ok(await echo.getByRole('img', { name: 'Queued message image' }).isVisible());
  assert.equal(await echo.locator('[title="report.txt"]').count(), 1);
  await page.evaluate(() => queueFixture.setRows([queueFixture.attachmentRow], [queueFixture.pendingRow]));
  await echo.waitFor({ state: 'detached' });
  await dock.getByRole('img', { name: 'Queued message image' }).waitFor();
  assert.equal(await dock.locator('li').count(), 1);
  assert.deepEqual(await page.evaluate(() => queueFixture.images), [['one', 'image']]);
  await more.click();
  const unsupported = menu.getByRole('menuitem', { name: /Edit queued message/ });
  await unsupported.waitFor();
  assert.ok(await unsupported.isDisabled());
  assert.match(await unsupported.textContent(), /Contains non-text content/);
  await page.evaluate(() => queueFixture.setRows([queueFixture.attachmentRow], [
    { ...queueFixture.pendingRow, placement: 'transcript' }
  ]));
  await menu.waitFor({ state: 'detached' });
  await dock.waitFor({ state: 'detached' });
  assert.deepEqual(await page.evaluate(() => queueFixture.callLog), []);

  await page.evaluate(() => queueFixture.setRows([queueFixture.row, queueFixture.makeRow('extra', 'Additional entry')]));
  const count = dock.getByRole('button', { name: '2 queued messages' });
  await count.waitFor();
  assert.deepEqual(await count.evaluate(el => {
    const style = getComputedStyle(el);
    return [style.borderTopLeftRadius, style.borderTopRightRadius];
  }), ['16px', '16px']);
  assert.equal(await count.getAttribute('aria-expanded'), 'false');
  assert.equal(await count.evaluate(el => document.getElementById(el.getAttribute('aria-controls')).hidden), true);
  await count.click();
  await more.first().click();
  await menu.getByRole('menuitem', { name: 'Edit queued message' }).click();
  assert.equal(await count.getAttribute('aria-expanded'), 'true');
  assert.equal(await count.isDisabled(), true);
  await dock.getByRole('button', { name: 'Cancel editing' }).click();
  assert.equal(await count.isDisabled(), false);
  await count.click();
  await page.evaluate(() => queueFixture.setRows([queueFixture.row]));
  await page.evaluate(() => queueFixture.unmountNative());
  await dock.waitFor({ state: 'detached' });
  assert.deepEqual(await page.evaluate(() => queueFixture.entries()), [], 'native unload retracts the matching override');
  await page.evaluate(() => queueFixture.mountNative());
  await dock.waitFor();
  await more.click();
  await menu.waitFor();
  await page.evaluate(() => queueFixture.unload());
  await menu.waitFor({ state: 'detached' });
  await page.locator('[data-queue-dock]').waitFor();
  assert.equal(await dock.count(), 0);
  assert.equal(await page.evaluate(() => queueFixture.owner()), 'conversation-queue-dock');
  assert.deepEqual(errors, []);
});

test('Codex queue keeps every action reachable with the native Japanese label', { skip: modelPickerBrowserSkip }, async t => {
  const { page, errors } = await queueFixture(t);
  const dock = page.locator('[data-dsc-queue-dock]');
  await page.setViewportSize({ width: 380, height: 680 });
  await page.evaluate(() => {
    document.body.setAttribute('data-dsh-codex-chrome', '');
    queueFixture.lang('ja');
  });

  const label = 'キュー内のメッセージを実行中の指示に追加';
  const steer = dock.getByRole('button', { name: label, exact: true });
  await steer.waitFor();
  const row = dock.locator('li').first();
  const { hitAreas, scrollWidth, clientWidth, previewWidth } = await row.evaluate(el => {
    const row = el.getBoundingClientRect();
    const hitAreas = [...el.querySelectorAll('button')].map(button => {
      const { left, right, top, width, height } = button.getBoundingClientRect();
      return width >= 28 && height >= 28 && left >= row.left && right <= row.right &&
        button.contains(document.elementFromPoint(left + width / 2, top + height / 2));
    });
    return { hitAreas, scrollWidth: el.parentElement.scrollWidth, clientWidth: el.parentElement.clientWidth,
      previewWidth: el.querySelector('.dsc-queue-preview').clientWidth };
  });
  assert.deepEqual(hitAreas, [true, true, true], 'Steer, Delete and More stay inside the row and respond to a pointer');
  assert.equal(scrollWidth, clientWidth, 'the list never needs horizontal scrolling');
  assert.ok(previewWidth > 0, 'the localised action does not hide the message preview');
  await steer.hover();
  await page.getByRole('tooltip').filter({ hasText: label }).waitFor();
  assert.deepEqual(errors, []);
});

test('Codex queue stays aligned to the current composer in both layouts and themes', { skip: modelPickerBrowserSkip }, async t => {
  const { page, errors } = await queueFixture(t);
  const dock = page.locator('[data-dsc-queue-dock]');
  await dock.waitFor();
  const boxes = () => page.evaluate(() => {
    const dock = document.querySelector('[data-dsc-queue-dock]');
    const card = document.querySelector('[data-composer-card]');
    const rect = element => {
      const { x, y, width, height, bottom, right } = element.getBoundingClientRect();
      return { x, y, width, height, bottom, right };
    };
    const style = getComputedStyle(dock);
    return { dock: rect(dock), card: rect(card), fill: style.backgroundColor,
      stroke: style.boxShadow, radii: [style.borderTopLeftRadius, style.borderTopRightRadius,
        style.borderBottomRightRadius, style.borderBottomLeftRadius] };
  });
  await page.evaluate(() => {
    queueFixture.lang('zh');
    queueFixture.setRows([queueFixture.makeRow('short', '1')]);
  });
  const steer = dock.getByRole('button', { name: /引导/ });
  const more = dock.getByRole('button', { name: /更多/ });
  await steer.waitFor();
  assert.equal(await steer.innerText(), '引导');
  for (const [width, color] of [[900, 'light'], [900, 'dark'], [380, 'light'], [380, 'dark']]) {
    await page.setViewportSize({ width, height: 680 });
    for (const chrome of [false, true]) {
      await page.evaluate(({ color, chrome }) => {
        document.body.dataset.dscColorScheme = color;
        document.documentElement.toggleAttribute('data-ds-dark-theme', color === 'dark');
        document.body.toggleAttribute('data-dsh-codex-chrome', chrome);
      }, { color, chrome });
      const current = await boxes();
      const { dock: row, card } = current;
      const left = row.x - card.x, right = card.right - row.right, tuck = row.bottom - card.y;
      t.diagnostic(JSON.stringify({ width, color, chrome, card: card.width, visible: card.y - row.y, left, right, tuck }));
      assert.ok(Math.abs(left - 14) < 1 && Math.abs(right - 14) < 1, 'queue strip is inset equally from the card');
      assert.ok(Math.abs(card.y - row.y - 32) < 1, 'only about 32px of the single-row strip is visible');
      assert.ok(tuck >= 1 && tuck <= 3, 'only the lower edge overlaps the input card');
      assert.equal(current.fill, color === 'light' ? 'rgb(255, 255, 255)' : 'rgb(38, 38, 38)');
      assert.equal(current.stroke, color === 'light' ? 'rgb(240, 240, 240) 0px 0px 0px 1px inset'
        : 'rgba(255, 255, 255, 0.09) 0px 0px 0px 0.5px inset');
      assert.deepEqual(current.radii, ['16px', '16px', '0px', '0px']);
      const actions = await dock.locator('li button').evaluateAll(buttons => buttons.map(el => {
        const { left, right, height, top, width } = el.getBoundingClientRect();
        return { left, right, height, top, width, reachable: el.contains(document.elementFromPoint(left + width / 2, top + height / 2)) };
      }));
      assert.equal(actions.length, 3);
      for (const action of actions) {
        assert.ok(action.width >= 28 && action.height >= 28 && action.reachable, 'all three hit areas remain usable');
        assert.ok(action.left >= row.x && action.right <= row.right);
      }
      const ink = await dock.locator('li button svg').evaluateAll(icons => icons.map(icon => {
        const { width, height } = icon.getBBox();
        return width > 0 && height > 0;
      }));
      assert.deepEqual(ink, [true, true, true], 'the steer, remove and more glyphs are actually drawn');
      const leading = await dock.locator('.dsc-queue-lead svg').boundingBox();
      assert.equal(leading?.width, 14);
      await more.click();
      const menu = page.locator('.dsc-queue-menu');
      await menu.waitFor();
      assert.deepEqual(await boxes(), current, 'opening the portal does not resize or move the queue or card');
      const popup = await menu.boundingBox(), anchor = await more.boundingBox();
      assert.ok(popup.x >= 0 && popup.x + popup.width <= width && popup.y >= 0 && popup.y + popup.height <= 680, 'menu is inside the viewport');
      assert.ok(Math.abs(popup.x + popup.width - anchor.x - anchor.width) < 4, 'menu aligns to the trigger right edge');
      await page.keyboard.press('Escape');
      await menu.waitFor({ state: 'detached' });
      assert.deepEqual(await boxes(), current);
    }
  }
  await page.evaluate(() => queueFixture.setRows([queueFixture.makeRow('long', 'Queue message '.repeat(40))]));
  await page.waitForFunction(() => {
    const preview = document.querySelector('.dsc-queue-preview');
    return preview?.textContent.length > 400 && [preview, ...preview.querySelectorAll('*')].some(el => {
      const style = getComputedStyle(el);
      return el.clientWidth > 0 && el.scrollWidth > el.clientWidth && style.textOverflow === 'ellipsis' && style.whiteSpace === 'nowrap';
    });
  });
  assert.equal(await more.isVisible(), true);
  assert.deepEqual(errors, []);
});


// Serve the installed host's factories and the plugin's styles separately so the
// same native-slot assertions can cover source CSS and the generated bundle.
async function nativeCardsBrowser(t, factories, boot, {
  touch = false, deviceScaleFactor = 1, width = 880, routes: hostRoutes = {}, composerContextGeometry = false
} = {}) {
  const packageId = name => '@deepseek-ai/dsh-client-ui-' + name;
  const fixtureHost = createDsh03Host(asarPath, {
    packages: [...Object.keys(factories).map(packageId), packageId('responsive')],
    expose: Object.fromEntries(Object.entries(factories).filter(([, symbols]) => symbols).map(([name, symbols]) => [packageId(name), symbols])),
  });
  let browser, routes;
  t.after(async () => { try { await browser?.close(); } finally { routes?.clear(); fixtureHost.close(); } });
  routes = new Map(fixtureHost.routes);
  const add = (url, data, type = 'text/javascript') => routes.set(url, [type, data]);

  let css;
  if (process.env.FOLD_BUNDLE === '1') {
    ({ CSS_TEXT: css } = await loadClientExports('CSS_TEXT'));
  } else {
    const tokens = await readFile(new URL('../assets/tokens.css', import.meta.url), 'utf8');
    css = tokens.replace(':root', 'body[data-dsh-codex-style]') + '\n'
      + await readFile(new URL('../src/style.css', import.meta.url), 'utf8');
  }
  add('/codex.css', css, 'text/css');
  add('/fixture.css', '#fixture{margin:16px auto;width:calc(100% - 32px);max-width:680px;}'
    + '#fixture-thread{display:grid;min-width:0;}#fixture-right:empty{display:none;}', 'text/css');
  if (composerContextGeometry) {
    let bundle = await readFile(new URL('../lib/client.js', import.meta.url), 'utf8');
    if (process.env.FOLD_BUNDLE !== '1') {
      const source = await readFile(new URL('../src/composer-context.js', import.meta.url), 'utf8');
      const start = bundle.indexOf("const COMPOSER_CONTEXT_LOCALE = '");
      const end = bundle.indexOf('// 页面前进后退', start);
      assert.ok(start >= 0 && end > start, 'fixture must use current Composer source');
      bundle = bundle.slice(0, start) + source + '\n' + bundle.slice(end);
    }
    const marker = '    return module.exports;';
    assert.ok(bundle.includes(marker), 'fixture must expose the generated composer context mount');
    // The 0.3 loader queues registrations; importing the plugin is not enough
    // to execute its factory. Materialization uses the real host dependencies.
    add('/composer-context-test.js', bundle.replace(marker, '    window.fixtureComposerContext = mountComposerContext;\n' + marker)
      + '\nwindow.fixtureModules["@anthony/dsh-codex-style"];\n');
  }
  add('/fixture.js', "import '/host.js';\n"
    + 'const host = await (' + bootNativeCardsHost.toString() + ')(' + JSON.stringify(Object.keys(factories)) + ');\n'
    + (composerContextGeometry ? "await import('/composer-context-test.js');\n" : '')
    + 'await (' + boot.toString() + ')(host, ' + composerContextGeometry + ');');
  add('/', '<!doctype html><html><head><meta charset="utf-8"><link rel="icon" href="data:,">'
    + '<link rel="stylesheet" href="/host.css">'
    + '<link rel="stylesheet" href="/fixture.css"><link id="codex-style" rel="stylesheet" href="/codex.css">'
    + '</head><body data-dsh-codex-style="fixture" data-dsc-color-scheme="light"><div id="fixture"></div>'
    + '<script type="module" src="/fixture.js"></script></body></html>', 'text/html');
  browser = await chromium.launch({ executablePath: browserPath, headless: true, args: ['--no-proxy-server'] });
  const page = await browser.newPage({ viewport: { width, height: 900 }, deviceScaleFactor,
    timezoneId: 'Asia/Singapore', hasTouch: touch });
  page.setDefaultTimeout(6000);
  const errors = [], requests = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => { if (message.type() === 'error' && !message.text().startsWith('Failed to load resource:')) errors.push(message.text()); });
  await page.route('**/*', route => {
    const req = route.request(), url = new URL(req.url()), item = routes.get(url.pathname);
    if (item) return route.fulfill({ contentType: item[0], body: item[1] });
    if (url.pathname.startsWith('/api/')) {
      requests.push({ method: req.method(), path: url.pathname, query: Object.fromEntries(url.searchParams), at: Date.now() });
      const handler = hostRoutes[url.pathname];
      const result = handler ? handler(url, req.method()) : undefined;
      return result === undefined ? route.fulfill({ status: 404 }) : route.fulfill({ json: result });
    }
    return route.abort();
  });
  await page.goto('http://native-conversation-cards.fixture/');
  try { await page.waitForFunction(() => window.fixture && !(window.fixture instanceof Element)); }
  catch (error) { throw new Error('Native cards fixture did not load: ' + errors.join(' | '), { cause: error }); }
  return { page, errors, requests };
}

// Same real renderer, Cordis context, locale and session adapter as the
// composer-context fixture; support independent native consumers in this test.
async function bootNativeCardsHost(factories) {
  const modules = window.fixtureModules;
  const pick = name => modules['@deepseek-ai/dsh-client-ui-' + name];
  for (const name of factories) pick(name);
  const { Context } = modules['@deepseek-ai/cordis'];
  const R = modules.react, h = R.createElement;
  const { createSnapshotStore: source } = modules['@deepseek-ai/dsh-client-store'];
  const ctx = new Context(), noop = () => {};
  ctx.reflect.provide('modules', window.__dsh03System);
  await ctx.plugin({ name: '@deepseek-ai/dsh-client-ui-renderer', inject: ['modules'], apply: pick('renderer').apply }).await();
  await ctx.plugin(pick('responsive')).await();
  const dictionaries = new Map(), locale = source({ revision: 0, active: 'en' });
  const translate = ns => (key, params) => {
    const dictionary = dictionaries.get(ns), lang = locale.getSnapshot().active;
    return (dictionary?.[lang]?.[key] ?? dictionary?.en?.[key] ?? key)
      .replace(/\{(\w+)\}/g, (_, name) => String(params?.[name] ?? ''));
  };
  const localeFace = { bind: translate, getSnapshot: locale.getSnapshot, subscribe: locale.subscribe,
    register(ns, values) { dictionaries.set(ns, values); return () => dictionaries.delete(ns); } };
  ctx.slots.installLocale(localeFace);
  ctx.reflect.provide('locale', localeFace);
  const registry = { register: noop, registerFallback: noop };
  ctx.reflect.provide('uiConversation', { events: registry, views: registry, groups: registry });
  if (!factories.includes('session')) ctx.reflect.provide('uiSession', { provide: noop });
  ctx.reflect.provide('connection', { state: source({}) });
  const config = source({ value: { performanceUsage: 'compact' } });
  ctx.reflect.provide('configForms', {
    get: () => config,
    whileServed: (_names, callback) => callback(),
    developerTools: { enabled: source(true) },
  });
  const apply = (name, injection = []) => ctx.plugin({
    name: '@deepseek-ai/dsh-client-ui-' + name, inject: injection, apply: pick(name).apply
  }).await();
  const use = store => R.useSyncExternalStore(store.subscribe, store.getSnapshot);
  const stylesheet = enabled => {
    document.getElementById('codex-style').disabled = !enabled;
    if (enabled) document.body.dataset.dshCodexStyle = 'fixture';
    else delete document.body.dataset.dshCodexStyle;
  };
  const theme = value => {
    document.body.dataset.dscColorScheme = value;
    document.documentElement.toggleAttribute('data-ds-dark-theme', value === 'dark');
  };
  const language = active => locale.set({ active, revision: locale.getSnapshot().revision + 1 });
  window.__nativeHostDiagnostics = {
    responsive: typeof ctx.get('uiResponsive'),
    slotRoot: typeof ctx.slots.provideRoot,
    mobile: typeof ctx.slots.provideRoot === 'function' ? 'root-api' : 'missing'
  };
  return { R, h, ctx, source, use, pick, apply, translate, stylesheet, theme, language, noop };
}



async function bootNativeTurnTail({ R, h, ctx, source, use, pick, apply, translate, stylesheet, theme, noop }) {
  const calls = [], sessionId = 'fixture-tail';
  const records = source({ ids: [sessionId], projectionsBySession: {}, byId: {
    [sessionId]: { cwd: 'D:/fixture', displayTitle: 'Fixture' },
  } });
  const workspaces = source({ items: [] });
  const plan = source([{ callId: 'plan-1', title: 'Recorded plan', markdown: '# Recorded plan' }]);
  const tab = source(null);
  const proposals = source({ proposals: {}, decisions: {} });
  const summarySeq = source(41);
  const task = {
    id: 'fixture-task', title: 'Recorded reminder', prompt: 'Run the fixture reminder',
    kind: 'at', scheduledAt: '2030-01-04T09:00:00.000Z', nextRunAt: '2030-01-04T09:00:00.000Z',
    status: 'active', updatedAt: '2026-12-09T00:00:00.000Z', involvedSessionIds: [sessionId],
    target: { kind: 'new', create: { cwd: 'D:/fixture' } }
  };
  const result = {
    kind: 'tool-result', seq: 45, callId: 'schedule-1', name: 'schedule_create',
    call: { name: 'schedule_create', argsRaw: '{}' },
    content: [{ type: 'text', text: JSON.stringify(task) }], isError: false, subCalls: []
  };
  const proposal = {
    turn: 1, callId: 'proposal-1', cardId: 'proposal-1', action: 'create_personalized_page',
    title: 'Fixture proposal', brief: 'Recorded proposal details. '.repeat(20),
    details: { slot: 'sidebar-right', initialContent: 'Recorded initial content' }
  };
  proposals.set({ proposals: { [proposal.callId]: proposal }, decisions: {} });
  const tabs = {
    mounted: source(sessionId), tabsIn: () => tab.getSnapshot() ? [tab.getSnapshot().tab] : [],
    openResource(address, options) {
      calls.push({ kind: 'resource', address, params: options?.params });
      if (address.startsWith('dsh-resource://changes-review/')) {
        navigate('@deepseek-ai/dsh-client-ui-deliverables', 'changes-review', address, options?.params);
      }
    },
    openTab(kind, options) {
      calls.push({ kind: 'tab', target: kind, params: options?.params });
      navigate('@deepseek-ai/dsh-client-ui-schedule/task', kind, 'fixture-task-tab', options?.params);
    }
  };
  let navigation = 0, abort;
  function navigate(entry, kind, contentId, params) {
    abort?.abort();
    abort = new AbortController();
    tab.set({ entry, tab: { id: entry, kind, contentId, signal: abort.signal,
      navigation: { revision: ++navigation, params },
      actions: { openResource: tabs.openResource, close: () => { abort.abort(); tab.set(null); } }
    } });
  }
  let catalog = [task], settleProposal;
  const remote = {
    session: {}, commands: {}, workspaceFiles: {},
    desktopFiles: {
      canOpen: async () => ({ ok: true, value: true }),
      applications: async () => ({ ok: true, value: [] }),
      open: async request => {
        calls.push({ kind: 'desktopFiles.open', request });
        return { ok: true, value: true };
      }
    },
    schedule: {
      catalog: async () => ({ ok: true, value: catalog }),
      deliveryLimits: async () => ({ ok: true, value: { newSessionIntervalSeconds: 0 } }),
      edit: async payload => {
        calls.push({ kind: 'schedule-edit', payload });
        catalog = [];
        return { ok: true, value: { deleted: true } };
      }
    },
    actionCards: { act: (sessionId, callId, verb, payload) => new Promise(resolve => {
      calls.push({ kind: 'proposal', sessionId, callId, verb, payload });
      settleProposal = () => {
        proposals.set({ ...proposals.getSnapshot(), decisions: { [callId]: { phase: 'creating', data: payload } } });
        resolve({ ok: true, value: { status: 'accepted' } });
      };
    }) },
    $mount: async () => async () => {},
    $on: () => noop
  };
  const chat = source({ locations: { getTurn: () => ['answer'] }, timeline: { turnOrder: [1] },
    nodes: new Map([['answer', { kind: 'assistant-step', anchorSeq: 49, data: { blocks: [{ kind: 'text', text: 'Fixture answer' }] } }]]) });
  const mainBinding = {
    key: sessionId, ctx, props: { sessionId, useAccess: () => true },
    hooks: { chat },
    keyedHooks: { projection: () => proposals }
  };
  const current = source(mainBinding);
  ctx.slots.installScope('session', { current, bindingSource: () => current, renderArea: (_binding, props) => props.children });
  ctx.slots.provideRoot({
    hooks: { sessions: records, workspaces, filePaths: source({
      projectionsBySession: {},
      byId: { [sessionId]: { cwd: 'D:/fixture', projectionValues: { workingDirectory: 'D:/fixture' }, path: 'D:/fixture', unavailable: false } },
    }) },
    props: { useContextMenu: () => ({ getTriggerProps: () => ({}) }) }
  });
  const disposes = () => noop;
  for (const [name, value] of Object.entries({
    sidebarRight: tabs, sidebarRightTabs: { register: disposes }, contextMenus: { register: disposes },
    sessions: { list: records, subagentAddress: () => undefined, binding: () => mainBinding },
    workspaces: { list: workspaces }, conversation: {}, uiWorkspace: {}, fileDrag: {},
    resources: { register: disposes }, shortcuts: { register: disposes },
    layout: { panelInfo: source({ activePanelId: null }) }, remote,
    remoteAccess: { whenAccess(_name, register) { ctx.effect(register); } }
  })) ctx.reflect.provide(name, value);
  for (const name of ['session', 'commands', 'workspaceFiles', 'desktopFiles', 'schedule', 'actionCards']) {
    ctx.reflect.provide('remote.' + name, remote[name]);
  }
  ctx.uiConversation.binding = () => ({ target: () => source({ nodes: { turnDataSource: () => plan } }) });
  const nodeSlot = 'conversation.chat.node', sidebar = 'sidebar.right.pane.tab';
  const openFile = path => calls.push({ kind: 'file', path });
  const branch = seq => calls.push({ kind: 'fork', seq });
  const useTabInfo = () => use(tab);
  const closing = {
    finalNode: { seq: 49, messageId: 'answer' },
    time: Date.parse('2026-12-09T11:00:00.000Z'),
    blocks: [{ kind: 'text', text: 'Fixture answer' }]
  };
  const keyed = { kind: 'keyed', scope: 'session' };
  ctx.slots.register({ name: 'root', children: { [nodeSlot]: keyed, [sidebar]: keyed } },
    function TailFixture({ renderSlot }) {
      const state = use(tab), seq = use(summarySeq);
      const data = { turn: 1, seq: 50, closing };
      const turn = { turn: 1, end: { seq: 50 }, data: new Map([
        ['deliverables', { produced: [], changes: { seq }, presented: [{ seq: 43, index: 2, path: 'D:/fixture/delivered.md', description: 'Original delivery description' }] }],
        ['turn-tail', data],
        ['schedule-created', { created: [result] }]
      ]) };
      const node = { kind: 'turn-tail', anchorSeq: 50, key: 'tail', data, location: { kind: 'turn', turn } };
      return h(R.Fragment, null,
        h('main', { id: 'fixture-thread' }, renderSlot(nodeSlot, { node, openFile, forkAt: branch }, { entryKey: 'turn-tail' })),
        h('aside', { id: 'fixture-right' }, state && renderSlot(sidebar, { useTabInfo }, { entryKey: state.entry })),
        h('section', { id: 'fixture-schedule-output' },
          h(pick('schedule').fixture.ScheduleCreateCard, { callId: result.callId, block: result, toolName: 'schedule_create',
            openTaskDetail: id => calls.push({ kind: 'outside-schedule', id }), t: translate('schedule.manager') }))
      );
    });
  for (const name of ['chat', 'deliverables', 'open-in-app', 'plan', 'schedule', 'action-cards', 'creation-recommendations']) {
    await apply(name, pick(name).inject);
  }
  ctx.uiRenderer.mount(document.getElementById('fixture'));
  window.fixture = { calls, stylesheet, theme, translate, setSummary: value => summarySeq.set(value),
    settleProposal: () => settleProposal(), entries: () => [nodeSlot, 'conversation.chat.turnTail'].map(key => [
      key, ctx.slots.spec(key), ctx.slots.entriesOfSlot(key).map(entry => entry.options.key ?? entry.options.id)
    ]), dependencies: () => Object.fromEntries(pick('chat').inject.map(name => [name, ctx.get(name) !== undefined])) };
}



test('native conversation cards: turn tail', { skip: modelPickerBrowserSkip }, async t => {
  const files = Array.from({ length: 5 }, (_, index) => {
    const name = index === 0 ? 'deep/'.repeat(20) + 'long-path.txt' : 'file-' + index + '.txt';
    return { path: 'D:/fixture/' + name, display: name, added: 12345 + index, deleted: 24,
      ...(index === 1 ? { binary: true } : index === 2 ? { oversized: true } : {}) };
  });
  const routes = {
    '/api/changes.summary': url => {
      const seq = Number(url.searchParams.get('seq'));
      if (seq === 44) return undefined;
      const list = seq === 42 ? files.slice(0, 1) : seq === 43 ? [] : files;
      return { turn: 1, cwd: 'D:/fixture', files: list, total: list.length, added: 61234, deleted: 120 };
    },
    '/api/changes.diff': url => {
      const index = Number(url.searchParams.get('index'));
      const { path, display } = files[index];
      return { kind: 'text', path, display, before: true, after: true, coarse: false,
        hunks: [{ oldStart: 1, oldLines: 1, newStart: 1, newLines: 1, lines: ['-before', '+after'] }] };
    },
    '/api/present.host': () => ({ name: 'Fixture Desktop', available: true, fileManager: 'explorer' }),
    '/api/present.open': (_url, method) => method === 'POST' ? {} : [],
    '/api/changes.open': () => []
  };
  const plugins = { chat: '', deliverables: '', 'open-in-app': '', plan: '', schedule: 'ScheduleCreateCard',
    'action-cards': '', 'creation-recommendations': '' };
  const { page, errors, requests } = await nativeCardsBrowser(t, plugins, bootNativeTurnTail,
    { deviceScaleFactor: 2, routes });
  const tail = page.locator('[data-slot="conversation.chat.turnTail"]');
  const changes = tail.locator('[data-changed-files]');
  try { await changes.waitFor(); }
  catch (error) {
    const diagnostic = await page.evaluate(() => ({
      slots: window.fixture.entries(), dependencies: window.fixture.dependencies(), html: document.querySelector('#fixture-thread')?.outerHTML
    }));
    throw new Error('Native turn tail did not render: ' + JSON.stringify({ errors, requests, diagnostic }), { cause: error });
  }
  const calls = () => page.evaluate(() => window.fixture.calls);
  const translate = (namespace, key) => page.evaluate(([ns, key]) => window.fixture.translate(ns)(key), [namespace, key]);
  const rect = element => element.evaluate(el => {
    const { width, height } = el.getBoundingClientRect();
    return { width, height };
  });
  const surface = element => element.evaluate(el => {
    const { backgroundColor, borderRadius, boxShadow, borderTopWidth } = getComputedStyle(el);
    return { backgroundColor, borderRadius, boxShadow, borderTopWidth };
  });
  const usesSurface = element => element.evaluate(el => {
    const token = document.createElement('span');
    token.style.color = 'var(--cx-surface)';
    el.append(token);
    try { return getComputedStyle(el).backgroundColor === getComputedStyle(token).color; }
    finally { token.remove(); }
  });

  assert.equal(await changes.count(), 1);
  assert.ok(await tail.evaluate(el => el.nextElementSibling?.matches('[data-clock="end"]')),
    'the native tail stays ahead of message actions');
  const header = changes.locator(':scope > button:not([aria-expanded])');
  assert.equal((await rect(header)).height, 64);
  assert.deepEqual(await rect(header.locator(':scope > span').first()), { width: 40, height: 40 });
  // Chromium can round an authored hairline to one CSS pixel. Check both
  // the declaration that matches this native card and its rendered upper bound.
  const assertHairline = async card => {
    assert.equal(await card.evaluate(el => [...document.getElementById('codex-style').sheet.cssRules]
      .filter(rule => rule.selectorText && el.matches(rule.selectorText) && rule.style.borderWidth)
      .at(-1)?.style.borderWidth), '0.5px');
    const { borderRadius, boxShadow, borderTopWidth } = await surface(card);
    assert.equal(borderRadius, '12px');
    assert.equal(boxShadow, 'none');
    assert.ok(parseFloat(borderTopWidth) > 0 && parseFloat(borderTopWidth) <= 1);
  };
  await assertHairline(changes);
  const changePalette = () => changes.evaluate(card => {
    const fill = selector => {
      for (let el = card.querySelector(selector); el; el = el === card ? null : el.parentElement) {
        const color = getComputedStyle(el).backgroundColor;
        if (color !== 'rgba(0, 0, 0, 0)') return color;
      }
      return null;
    };
    return {
      header: fill(':scope > button:not([aria-expanded])'),
      file: fill(':scope > ul > li > span > button[aria-describedby]'),
      fold: fill(':scope > button[aria-expanded]')
    };
  });
  assert.deepEqual(await changePalette(), {
    header: 'rgb(255, 255, 255)', file: 'rgb(255, 255, 255)', fold: 'rgb(255, 255, 255)'
  }, 'the light summary keeps its existing paint');
  const rows = changes.locator(':scope > ul > li > span > button[aria-describedby]');
  assert.equal(await rows.count(), 4);
  assert.ok((await rect(rows.first())).height >= 36);
  const counts = rows.first().locator(':scope > span:last-child');
  assert.deepEqual(await counts.evaluate(el => {
    const { fontVariantNumeric, textAlign } = getComputedStyle(el);
    return { fontVariantNumeric, textAlign };
  }), { fontVariantNumeric: 'tabular-nums', textAlign: 'end' });
  assert.match(await counts.textContent(), /12,345/);
  assert.match(await rows.nth(1).textContent(), /binary/);
  assert.match(await rows.nth(2).textContent(), /too large/);
  await changes.locator(':scope > button[aria-expanded="false"]').click();
  assert.equal(await rows.count(), 5);

  const selected = rows.nth(4);
  await page.mouse.move(0, 0);
  await selected.evaluate(el => el.addEventListener('pointerenter', () => { window.fixture.hoveredAt = Date.now(); }, { once: true }));
  await selected.hover();
  const preview = page.locator('[data-changes-hover-preview]');
  await preview.waitFor();
  assert.equal(await preview.evaluate(el => el.closest('[data-slot="conversation.chat.turnTail"]') === null), true,
    'preview is outside the tail anchor');
  assert.equal((await surface(preview)).borderRadius, '12px');
  assert.equal(await usesSurface(preview), true);
  const previewHead = preview.locator('[data-changes-preview-path]').locator('..');
  assert.equal((await surface(previewHead)).backgroundColor, 'rgba(0, 0, 0, 0)',
    'the light preview keeps its existing header paint');
  await preview.getByText('after', { exact: false }).first().waitFor();
  const diffReads = () => requests.filter(request => request.path === '/api/changes.diff');
  assert.equal(diffReads().length, 1);
  assert.deepEqual(diffReads()[0].query, { sessionId: 'fixture-tail', seq: '41', index: '4' });
  const elapsed = diffReads()[0].at - await page.evaluate(() => window.fixture.hoveredAt);
  assert.ok(elapsed >= 460, 'fast hover must not fetch early: ' + elapsed + 'ms');
  await page.evaluate(() => window.fixture.theme('dark'));
  const darkPreview = { header: (await surface(previewHead)).backgroundColor, body: (await surface(preview)).backgroundColor };
  await page.evaluate(() => window.fixture.theme('light'));
  await selected.click();
  const review = page.locator('#fixture-right [data-changes-review]');
  await review.locator('[data-review-file="D:/fixture/file-4.txt"]').waitFor();
  await review.getByText('after', { exact: false }).first().waitFor();
  assert.deepEqual((await calls()).at(-1), { kind: 'resource',
    address: 'dsh-resource://changes-review/session/fixture-tail/41/1', params: { index: 4 } });
  assert.equal(diffReads().filter(request => request.query.index === '4').length, 1, 'review reuses the preview read');
  await review.locator('[data-review-tool="wrap"]').click();
  assert.equal(await review.locator('[data-review-tool="wrap"]').getAttribute('aria-pressed'), 'true');

  const delivery = tail.locator('[data-presented-file]');
  assert.ok((await rect(delivery)).height >= 64);
  await assertHairline(delivery);
  assert.match(await delivery.locator('[data-presented-description]').textContent(), /Original delivery description/);
  await delivery.locator(':scope > button').click();
  assert.deepEqual((await calls()).at(-1), { kind: 'file', path: 'D:/fixture/delivered.md' });
  const actions = delivery.locator('[data-slot="deliverables.file.actions"]');
  await actions.getByRole('button', { name: await translate('open-in-app', 'path.reveal'), exact: true }).click();
  const opened = requests.find(request => request.path === '/api/present.open' && request.method === 'POST');
  assert.deepEqual(opened?.query, { sessionId: 'fixture-tail', seq: '43', index: '2', action: 'reveal' });

  const planned = tail.locator('[data-plan-card="plan-1"]');
  assert.equal((await surface(planned)).borderRadius, '12px');
  await planned.press('Enter');
  assert.match((await calls()).at(-1).address, /^dsh-resource:\/\/plan\/.*fixture-tail.*plan-1/);
  const scheduled = tail.locator('[data-tool="schedule_create"]');
  const outside = page.locator('#fixture-schedule-output [data-tool="schedule_create"]');
  const action = tail.locator('[data-action-card="proposal-1"]');
  assert.ok(await usesSurface(scheduled) && await usesSurface(action));
  const before = await Promise.all([outside, review].map(surface));
  await page.evaluate(() => window.fixture.stylesheet(false));
  assert.deepEqual(await Promise.all([outside, review].map(surface)), before);
  await page.mouse.move(0, 0);
  await page.evaluate(() => { window.fixture.stylesheet(true); window.fixture.theme('dark'); });
  await page.waitForFunction(() => getComputedStyle(document.body).getPropertyValue('--cx-surface').trim() === '#111111');
  const settleSurface = el => el.evaluate(node => Promise.all(node.getAnimations().filter(anim => anim instanceof CSSTransition)
    .map(anim => anim.finished.catch(() => {}))));
  await settleSurface(header);
  assert.deepEqual({ summary: await changePalette(), preview: darkPreview }, {
    summary: { header: 'rgb(39, 39, 39)', file: 'rgb(27, 27, 27)', fold: 'rgb(34, 34, 34)' },
    preview: { header: 'rgb(45, 45, 45)', body: 'rgb(24, 24, 24)' }
  }, 'dark summary and portal use the distinct Codex reference surfaces');
  const adjacent = [outside, review, review.locator(':scope > div').filter({ has: page.locator('[data-review-file]') })];
  const darkAdjacent = await Promise.all(adjacent.map(surface));
  await page.evaluate(() => window.fixture.stylesheet(false));
  assert.deepEqual(await Promise.all(adjacent.map(surface)), darkAdjacent, 'the dark skin stays outside shared review and tool output');
  await page.evaluate(() => window.fixture.stylesheet(true));
  for (const card of [delivery, scheduled, action]) {
    await settleSurface(card);
    assert.equal(await usesSurface(card), true);
  }
  await scheduled.getByRole('button', { name: await translate('schedule.manager', 'card.open'), exact: true }).click();
  assert.deepEqual((await calls()).at(-1), { kind: 'tab', target: 'scheduleTask', params: { sessionId: 'fixture-tail', id: 'fixture-task' } });
  try { await page.getByRole('button', { name: 'Automation task actions' }).click(); }
  catch (error) {
    throw new Error('Task detail did not render: ' + errors.join(' | ') + ' ' + await page.locator('#fixture-right').innerHTML(), { cause: error });
  }
  await page.getByRole('menuitem', { name: 'Delete task' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Confirm deletion' }).click();
  await scheduled.getByText(await translate('schedule.manager', 'card.deleted'), { exact: true }).waitFor();
  assert.equal(await scheduled.getByRole('button').count(), 0);
  assert.deepEqual((await calls()).at(-1), { kind: 'schedule-edit', payload: { id: 'fixture-task', action: 'delete' } });

  assert.equal(await action.getByText('Recorded initial content', { exact: true }).count(), 1);
  const fold = action.getByRole('button', { name: await translate('actionCards', 'expandBrief'), exact: true });
  await fold.press('Enter');
  assert.equal(await action.getByRole('button', { name: await translate('actionCards', 'collapseBrief'), exact: true })
    .getAttribute('aria-expanded'), 'true');
  const submit = action.getByRole('button', { name: 'Create', exact: true });
  await submit.click();
  assert.equal(await action.getByRole('button', { name: 'Starting…', exact: true }).isDisabled(), true);
  assert.deepEqual((await calls()).at(-1), { kind: 'proposal', sessionId: 'fixture-tail', callId: 'proposal-1', verb: 'create',
    payload: { slot: 'sidebar-right' } });
  await page.evaluate(() => window.fixture.settleProposal());
  await action.locator('[role="status"][data-phase="creating"]').waitFor();
  assert.equal(await submit.count(), 0);

  const setSummary = seq => page.evaluate(seq => window.fixture.setSummary(seq), seq);
  await setSummary(42);
  const single = tail.locator('[data-changed-files][data-single="true"]');
  await single.waitFor();
  const singleHead = single.locator(':scope > span > button[aria-describedby]');
  assert.equal((await rect(singleHead)).height, 64);
  assert.equal((await surface(singleHead)).backgroundColor, 'rgb(39, 39, 39)',
    'the dark single-file header uses the same material inside its native hover anchor');
  assert.equal(await single.locator('ul').count(), 0);
  await page.setViewportSize({ width: 330, height: 850 });
  assert.ok((await rect(singleHead)).width <= 298);
  assert.equal(await singleHead.evaluate(el => document.getElementById(el.getAttribute('aria-describedby')).textContent), files[0].path);
  for (const seq of [43, 44]) {
    const loaded = page.waitForResponse(response => {
      const url = new URL(response.url());
      return url.pathname === '/api/changes.summary' && url.searchParams.get('seq') === String(seq);
    });
    await setSummary(seq);
    assert.equal((await loaded).status(), seq === 43 ? 200 : 404);
    await page.waitForFunction(() => document.querySelector('[data-changed-files]') === null);
    assert.equal(await delivery.count(), 1, 'empty and missing change summaries do not remove delivery cards');
  }
  assert.deepEqual(errors, []);

  const coarse = await nativeCardsBrowser(t, plugins, bootNativeTurnTail, { touch: true, width: 450, routes });
  assert.equal(await coarse.page.evaluate(() => matchMedia('(pointer: coarse)').matches), true);
  const coarseRows = coarse.page.locator('[data-changed-files] > ul > li > span > button[aria-describedby]');
  await coarseRows.first().waitFor();
  assert.equal(await coarseRows.count(), 4);
  assert.ok((await rect(coarseRows.first())).height >= 44);
  assert.deepEqual(coarse.errors, []);
});

async function bootNativeComposer({ h, ctx, source, use, pick, apply, stylesheet, theme, language, translate, noop },
  composerContextGeometry = false) {
  pick('theme').fixture.installThemeStyles(ctx);
  const primary = 'composer-a', secondary = 'composer-b', calls = [];
  const { ConversationRoot, ConversationContent, InputBar, SessionInputShell, UserText,
    en, zh, todoDockEntry, queueDockEntry } = pick('conversation').fixture;
  const absent = source(undefined), empty = source({}), allowed = source(true);
  const embedded = source(!composerContextGeometry);
  const conversation = composerContextGeometry && source({ activeTargets: new Set() });
  const reviewTab = source(null), listeners = new Map(), bindings = new Map(), inputs = new Map();
  const retention = new Map(), questionRows = new Map(), blocks = new Map();
  const ids = [primary, secondary], records = source({ phase: 'ready', ids, byId: {} });
  const selectSession = active => {
    for (const id of ids) retention.get(id).set({ retainedBy: { mainView: Number(id === active) } });
    records.set({ ...records.getSnapshot(), byId: Object.fromEntries(ids.map(id => [
      id, { id, cwd: 'D:/fixture', running: false, retainedBy: retention.get(id).getSnapshot().retainedBy }
    ])) });
  };
  let settleAnswer;
  const goal = { id: 'fixture-goal', objective: 'Keep the draft', phase: 'active', revision: 1 };
  const userQuestions = { answer: (sessionId, callId, answer) => new Promise(resolve => {
    calls.push({ kind: 'answer', sessionId, callId, answer });
    settleAnswer = () => resolve({ ok: true, value: true });
  }) };
  const remote = {
    session: {}, commands: {}, userQuestions,
    goals: { get: async () => ({ ok: true, value: { ...goal, activation: 'armed' } }) },
    $on(name, handler) {
      listeners.set(name, handler);
      return () => listeners.delete(name);
    }
  };
  const scope = id => bindings.get(id)?.ctx;
  const sessions = {
    list: records, binding: id => bindings.get(id), scope, retainInfo: id => retention.get(id),
    scopeOf: owner => ids.find(id => scope(id) === owner), subagentAddress: () => undefined,
    using: async (id, _owner, run) => run({ binding: bindings.get(id) })
  };
  const command = Array.from({ length: 240 }, (_, i) => 'echo fixture-line-' + i).join('\n');
  const chat = source({ ...pick('chat').EMPTY_CHAT_SNAPSHOT, nodes: new Map([['bash-call', {
    kind: 'tool-call', data: { root: { callId: 'bash-call', name: 'Bash', phase: 'start', argsRaw: JSON.stringify({ command }) } }
  }]]) });
  for (const id of ids) {
    const inbox = source({ 'next-step': [], 'next-turn': id === primary ? [
      { id: 'queued-1', source: { kind: 'user' }, content: [{ type: 'text', text: 'A queued draft' }] }
    ] : [] });
    const projected = { inbox, userQuestions: source({ active: [] }) };
    if (composerContextGeometry) {
      projected.contextPressure = source({ projectedTokens: 145000, pressureTokens: 110000, contextWindow: 258000 });
    }
    if (id === primary) {
      projected.todos = source([{ content: 'Fixture todo', status: 'pending' }]);
      projected.goal = source({ goal });
    }
    const owner = new ctx.constructor();
    const shell = new SessionInputShell({
      actx: owner, inbox, defaultSink: async (...args) => {
        calls.push({ kind: 'prompt', sessionId: id, text: args[0] });
        return { kind: 'accepted' };
      },
      commandAttachments: { serialize: async () => [], release: noop, unsupportedNotice: () => '' }
    });
    owner.reflect.provide('conversation', {
      updateQueue: async (itemId, action) => { calls.push({ kind: 'queue', id, itemId, action }); },
      input: { for: () => shell }
    });
    const session = source({ promptError: null, running: false, openState: 'open', pendingSubmissions: [], subagent: null, removed: false });
    session.projections = { faceOf: key => projected[key] ?? absent };
    bindings.set(id, { sessionId: id, ctx: owner, session, eventSource: source({ change: { kind: 'reset' } }) });
    inputs.set(id, shell);
    retention.set(id, source({ retainedBy: {} }));
    questionRows.set(id, projected.userQuestions);
    blocks.set(id, source(undefined));
    shell.setDraft(id === primary ? 'Unsent draft A' : 'Unsent draft B');
  }
  selectSession(primary);
  const tabKey = '@deepseek-ai/dsh-client-ui-plan';
  const sidebarRight = {
    mounted: absent,
    openResource(address, options) {
      calls.push({ kind: 'review', address, params: options?.params });
      reviewTab.set({ tab: { navigation: { address, params: options?.params } } });
    }
  };
  for (const [name, value] of Object.entries({
    sessions, remote, remoteAccess: { source: () => allowed }, uiWorkspace: {}, fileDrag: {},
    sidebarRight, sidebarRightTabs: { register: () => noop }, resources: { register: () => noop },
    conversation: {}, shortcuts: { registerFixed: () => noop }
  })) ctx.reflect.provide(name, value);
  for (const name of ['session', 'commands', 'userQuestions', 'goals']) ctx.reflect.provide('remote.' + name, remote[name]);
  ctx.uiConversation.binding = () => ({ target: () => chat });
  ctx.uiConversation.userText = { register: noop };
  await apply('session', pick('session').inject);
  ctx.uiSession.provide({
    hooks: composerContextGeometry ? ['input', 'conversation'] : ['input'], props: ['inputActions'],
    resolve: ({ sessionId }) => ({
      hooks: composerContextGeometry ? { input: inputs.get(sessionId).state, conversation } : { input: inputs.get(sessionId).state },
      props: { inputActions: inputs.get(sessionId).actions }
    })
  });
  const sessionStatus = source(new Map());
  const syncSessionStatus = () => sessionStatus.set(new Map(
    [...ctx.uiSession.pendingInteractions.getSnapshot()].map(([sessionId, interaction]) => [sessionId, { pendingInteraction: interaction }])
  ));
  ctx.uiSession.pendingInteractions.subscribe(syncSessionStatus);
  syncSessionStatus();

  const list = { kind: 'list', scope: 'session' }, single = { kind: 'single', scope: 'session' };
  const bar = 'conversation.composer.bar';
  ctx.slots.provideRoot({ hooks: { workspaces: source({ phase: 'ready', items: [] }), sessionStatus },
    props: { useResource: () => ({ status: 'none' }) } });
  ctx.locale.register('conversation', { en, zh });
  ctx.slots.registerFactory({
    name: 'conversation.content', scope: 'session-maybe', locale: 'conversation',
    children: {
      'conversation.session': single, 'conversation.composer': { kind: 'chain', scope: 'session' },
      [bar]: { kind: 'single', scope: 'session-maybe' }, 'conversation.input.dock': list,
      'conversation.hero.frame': { kind: 'hoc', scope: 'root' },
      'conversation.hero.workspace': { kind: 'single', scope: 'root' },
      'conversation.hero.agentPreset': { kind: 'single', scope: 'session-maybe' },
      'conversation.hero.options': list
    },
    slots: { views: { scope: 'session' }, widthControls: { scope: 'root' } },
    inject: id => ({ hooks: { composerBlock: blocks.get(id) ?? absent }, selectWorkspace: noop })
  }, ConversationContent);
  ctx.slots.register({ name: 'conversation.session' }, () => h('article', {
    style: { minHeight: 840, flexShrink: 0 }
  }, 'Fixture transcript'));
  ctx.slots.register({ name: bar, locale: 'conversation', children: {
    'conversation.input.attachments': { kind: 'single', scope: 'session-maybe' },
    'conversation.input.overlay': list, 'conversation.input.permission': single,
    'conversation.input.plan': single, 'conversation.input.left': list, 'conversation.input.right': list,
    'conversation.input.model': single, 'conversation.input.activity': single, 'conversation.composer.dock': list
  }, inject: id => ({
    keyboard: inputs.get(id), registerFileIntake: () => noop,
    hooks: { notices: inputs.get(id)?.notices ?? absent, busyEnter: source('steer'),
      stopShortcut: source([]), fileUploads: empty, lexicon: empty, menuLauncher: absent }
  }) }, InputBar);
  ctx.slots.registerFactory({
    name: 'conversation.user.text', scope: 'session', children: {
      'conversation.user.text.node': { kind: 'keyed', scope: 'session' }
    }, inject: () => ({
      hooks: { userTextRevision: source(0) }, reportTransformFailure: noop,
      createUserTextEvaluator: () => ({ text }) => [{ id: 'text', start: 0, end: text.length, data: { text } }]
    })
  }, UserText);
  const sidebar = 'sidebar.right.pane.tab';
  const useTabInfo = () => use(reviewTab);
  const outsideApproval = {
    requestKey: 'outside', title: 'Unrelated approval', canAnswer: () => true,
    onAllow: async () => {}, onReject: async () => {}
  };
  const main = 'main.conversation', mainScope = { kind: 'single', scope: 'session-maybe' };
  ctx.slots.register({ name: 'root', children: {
    [sidebar]: { kind: 'keyed', scope: 'session' }, ...(composerContextGeometry ? { [main]: mainScope } : {})
  } }, function ComposerFixture({ renderFactorySlot, renderSlot }) {
    const tab = use(reviewTab), showEmbedded = use(embedded);
    return h('main', null,
      h('div', { style: { height: 'min(620px, 92vh)', display: 'flex', flexDirection: 'column' } },
        showEmbedded
          ? renderFactorySlot('conversation.content', { phase: 'active', variant: 'embedded', hero: false })
          : renderSlot(main, {})),
      h('aside', { id: 'fixture-right' }, tab && renderSlot(sidebar, { useTabInfo }, { entryKey: tabKey })),
      h('aside', { id: 'fixture-outside-approval' }, renderFactorySlot('conversation.approval.card', outsideApproval)));
  });
  if (composerContextGeometry) {
    ctx.slots.register({ name: main, children: { 'conversation.header': mainScope } }, ConversationRoot);
    ctx.slots.register({ name: 'conversation.input.model' }, () => h('button', { type: 'button' }, 'Fixture Model'));
  }
  for (const name of ['chat', 'approval', 'user-questions', 'plan', 'goal']) await apply(name, pick(name).inject);
  await ctx.plugin(todoDockEntry).await();
  await ctx.plugin(queueDockEntry).await();
  ctx.uiRenderer.mount(document.getElementById('fixture'));
  const request = (name, data, id) => {
    void listeners.get(name).call(scope(id), data, async () => 'delegated').then(
      value => calls.push({ kind: name, sessionId: id, value }),
      error => calls.push({ kind: name, sessionId: id, code: error.code })
    );
  };
  let context, extra;
  window.fixture = {
    calls, language, translate, stylesheet, selectSession,
    ...(composerContextGeometry && {
      showEmbedded: value => embedded.set(value),
      setDraft: text => inputs.get(primary).setDraft(text),
      async mountContext() {
        context = ctx.plugin({
          name: 'fixture-context-ring', inject: ['slots', 'locale', 'configForms'], apply: window.fixtureComposerContext
        });
        await context.await();
      },
      unmountContext: () => context.dispose(),
      extraDock(enabled) {
        if (!enabled) return extra?.();
        extra = ctx.slots.register({ name: 'conversation.composer.dock', id: 'foreign' },
          () => h('span', { 'data-fixture-foreign': '' }, 'Other dock contribution'));
      }
    }),
    theme(value) {
      theme(value);
      document.body.toggleAttribute('data-ds-dark-theme', value === 'dark');
    },
    settleAnswer: () => settleAnswer(),
    approve: () => request('approval/request', { toolName: 'Bash', callId: 'bash-call' }, primary),
    ask: questions => request('user-questions/request', { questions }, primary),
    setQuestions: active => questionRows.get(primary).set({ active }),
    readAnswers: (questions, answers) => ctx.userQuestionPanels.review(primary, 'recorded', { questions, answers }),
    block: value => blocks.get(primary).set(value ? { reason: 'Read-only fixture' } : undefined),
    draft: id => inputs.get(id).draftSnapshot.text
  };
}

test('composer context reserves the active main composer clearance', { skip: modelPickerBrowserSkip }, async t => {
  const plugins = {
    theme: 'installThemeStyles', session: '',
    conversation: 'ConversationRoot, ConversationContent, InputBar, SessionInputShell, UserText, en, zh, todoDockEntry, queueDockEntry',
    chat: '', approval: '', 'user-questions': '', plan: '', goal: ''
  };
  const { page, errors } = await nativeCardsBrowser(t, plugins, bootNativeComposer, { composerContextGeometry: true });
  const main = page.locator('[data-slot="main.conversation"] > [data-phase="active"]');
  const seatSelector = '[data-composer-seat][data-conversation-region="composer"]';
  const card = page.locator(seatSelector).locator('[data-composer-card]');
  const dock = page.locator(seatSelector).locator('[data-composer-dock]');
  const meter = dock.locator(':scope > span[style*="--dsh-context-"]');
  const ring = card.locator(contextRingSelector);
  const readGeometry = async () => {
    await page.waitForFunction(selector => {
      const seat = document.querySelector(selector);
      return seat && seat.offsetHeight > 0 &&
        seat.parentElement.style.getPropertyValue('--dsh-composer-height').trim() === seat.offsetHeight + 'px';
    }, seatSelector);
    return card.evaluate((card, selector) => {
      const seat = card.closest(selector), scroll = seat.parentElement;
      const viewportBottom = scroll.getBoundingClientRect().top + scroll.clientTop + scroll.clientHeight;
      return {
        clearance: viewportBottom - card.getBoundingClientRect().bottom,
        cardHeight: card.getBoundingClientRect().height,
        wrapperPadding: getComputedStyle(card.parentElement).paddingBlockEnd,
        dock: getComputedStyle(card.nextElementSibling).display,
        seat: seat.offsetHeight,
        measured: scroll.style.getPropertyValue('--dsh-composer-height').trim()
      };
    }, seatSelector);
  };
  const assertInset = async () => {
    const geometry = await readGeometry();
    assert.equal(geometry.dock, 'none');
    assert.equal(geometry.wrapperPadding, '16px', JSON.stringify(geometry));
    assert.ok(Math.abs(geometry.clearance - 16) <= 0.5, JSON.stringify(geometry));
    assert.equal(geometry.measured, geometry.seat + 'px');
    return geometry;
  };

  try { await main.locator('[data-conversation-content][data-content-phase="active"] [data-composer-card]').waitFor(); }
  catch (error) { throw new Error('Active main composer did not render: ' + errors.join(' | '), { cause: error }); }
  await meter.waitFor();
  const before = await readGeometry();
  assert.equal(before.wrapperPadding, '0px');
  assert.notEqual(before.dock, 'none');

  await page.evaluate(() => window.fixture.mountContext());
  await ring.waitFor();
  await dock.waitFor({ state: 'hidden' });
  const after = await assertInset();
  assert.equal(after.cardHeight, before.cardHeight, 'clearance is outside the input card');

  // React can add a child before the MutationObserver clears the old empty mark.
  for (const insideSlot of [false, true]) {
    assert.deepEqual(await dock.evaluate((dock, insideSlot) => {
      const node = document.createElement('span');
      node.textContent = 'Other reading';
      (insideSlot ? dock.querySelector('[data-slot="conversation.composer.dock"]') : dock).append(node);
      try {
        return {
          staleEmpty: dock.hasAttribute('data-dsc-context-empty'),
          dock: getComputedStyle(dock).display,
          wrapperPadding: getComputedStyle(dock.parentElement).paddingBlockEnd
        };
      } finally { node.remove(); }
    }, insideSlot), { staleEmpty: true, dock: 'flex', wrapperPadding: '0px' });
  }
  await page.evaluate(() => window.fixture.extraDock(true));
  await dock.locator('[data-fixture-foreign]').waitFor();
  assert.equal((await readGeometry()).wrapperPadding, '0px');
  await page.evaluate(() => window.fixture.extraDock(false));
  await dock.waitFor({ state: 'hidden' });
  await assertInset();

  await page.evaluate(() => window.fixture.setDraft('First line\nSecond line\nThird line\nFourth line'));
  await page.waitForFunction(height =>
    document.querySelector('[data-composer-card]').getBoundingClientRect().height > height, after.cardHeight);
  await page.locator('[data-conversation-scroll]').evaluate(scroll => { scroll.scrollTop = scroll.scrollHeight; });
  assert.ok((await assertInset()).seat > after.seat, 'the host measures both the taller editor and the inset');

  await page.evaluate(() => window.fixture.showEmbedded(true));
  await main.waitFor({ state: 'detached' });
  await ring.waitFor();
  await dock.waitFor({ state: 'hidden' });
  assert.equal((await readGeometry()).wrapperPadding, '0px', 'an embedded conversation has no added inset');

  await page.evaluate(() => window.fixture.showEmbedded(false));
  await main.waitFor();
  await ring.waitFor();
  await assertInset();
  await page.evaluate(() => window.fixture.unmountContext());
  await ring.waitFor({ state: 'detached' });
  await meter.waitFor();
  assert.equal((await readGeometry()).wrapperPadding, '0px');
  assert.deepEqual(errors, []);
});

test('native conversation cards: composer', { skip: modelPickerBrowserSkip }, async t => {
  const plugins = {
    theme: 'installThemeStyles', session: '', conversation: 'ConversationContent, InputBar, SessionInputShell, UserText, en, zh, todoDockEntry, queueDockEntry',
    chat: '', approval: '', 'user-questions': '', plan: '', goal: ''
  };
  const { page, errors } = await nativeCardsBrowser(t, plugins, bootNativeComposer);
  const seat = page.locator('[data-composer-seat][data-conversation-region="composer"]');
  const approval = '[data-approval-key] > div:has(> [data-approval-scroll])';
  const overlay = seat.locator(':is(' + approval + ', [data-question-key] > section, [data-plan-review-key] > section)');
  const outside = page.locator('#fixture-outside-approval').locator(approval);
  const editor = seat.locator('[data-composer-input]');
  const assertSkin = async () => {
    await overlay.waitFor();
    assert.equal(await overlay.count(), 1);
    const appearance = await overlay.evaluate(el => {
      const s = getComputedStyle(el), palette = document.createElement('span');
      palette.style.color = 'var(--cx-dock-surface-raised)';
      el.append(palette);
      try {
        return { corners: [s.borderTopLeftRadius, s.borderTopRightRadius, s.borderBottomRightRadius, s.borderBottomLeftRadius],
          surface: s.backgroundColor === getComputedStyle(palette).color,
          focus: s.getPropertyValue('--dsw-focus-ring-color').trim() === s.getPropertyValue('--cx-focus').trim() };
      } finally { palette.remove(); }
    });
    assert.deepEqual(appearance, { corners: Array(4).fill('16px'), surface: true, focus: true });
  };
  try { await editor.waitFor(); }
  catch (error) { throw new Error('Native composer did not render: ' + errors.join(' | '), { cause: error }); }
  await page.evaluate(() => window.fixture.approve());
  try { await overlay.waitFor(); }
  catch (error) {
    const diagnostic = await page.evaluate(() => ({
      calls: window.fixture.calls,
      seat: document.querySelector('[data-composer-seat]')?.outerHTML,
      outside: document.querySelector('#fixture-outside-approval')?.outerHTML,
      slots: window.fixture.entries?.()
    }));
    throw new Error('Native approval did not render: ' + JSON.stringify({ errors, diagnostic }), { cause: error });
  }
  await assertSkin();

  const calls = () => page.evaluate(() => window.fixture.calls);
  const waitForCall = (kind, count = 1) => page.waitForFunction(
    ([kind, count]) => window.fixture.calls.filter(call => call.kind === kind).length >= count, [kind, count]);
  const label = (ns, key) => page.evaluate(([ns, key]) => window.fixture.translate(ns)(key), [ns, key]);
  const button = async (ns, key) => overlay.getByRole('button', { name: await label(ns, key), exact: true });
  const gone = () => overlay.waitFor({ state: 'detached' });
  const style = target => target.evaluate(el => {
    const { backgroundColor, borderRadius, borderTopColor, boxShadow, maxHeight, overflowY } = getComputedStyle(el);
    return { backgroundColor, borderRadius, borderTopColor, boxShadow, maxHeight, overflowY };
  });
  const approvals = () => calls().then(log => log.filter(call => call.kind === 'approval/request'));
  const scroll = page.locator('[data-conversation-scroll]');
  const details = overlay.locator('[data-approval-scroll]');
  const warning = overlay.locator(':scope > div:first-child');
  const controlStyles = () => Promise.all([
    outside, seat.locator('[data-composer-card]'), seat.locator('[data-testid="todo-panel"]'),
    seat.locator('[data-goal-bar] > div'), seat.locator('[data-queue-dock] > div')
  ].map(style));
  // Compare the three existing dock styles with only the new rule removed,
  // because a full plugin unload deliberately restores their older skins too.
  const setOverlayRule = enabled => page.evaluate(enabled => {
    const rule = [...document.getElementById('codex-style').sheet.cssRules].find(rule =>
      rule.selectorText?.includes('[data-composer-seat]') && rule.selectorText.includes('[data-approval-key]'));
    if (!rule) throw Error('Missing composer overlay skin');
    if (enabled) rule.style.cssText = window.fixture.overlayRule;
    else { window.fixture.overlayRule = rule.style.cssText; rule.style.cssText = ''; }
  }, enabled);

  await page.evaluate(() => window.fixture.theme('dark'));
  await assertSkin();
  const controls = await controlStyles(), semanticWarning = await style(warning), skin = await style(overlay);
  assert.notEqual(semanticWarning.backgroundColor, skin.backgroundColor);
  await setOverlayRule(false);
  assert.equal((await style(overlay)).borderRadius, '20px');
  const { borderTopColor, boxShadow, maxHeight, overflowY } = await style(overlay);
  assert.deepEqual({ borderTopColor, boxShadow, maxHeight, overflowY },
    { borderTopColor: skin.borderTopColor, boxShadow: skin.boxShadow, maxHeight: skin.maxHeight, overflowY: skin.overflowY });
  assert.deepEqual(await style(warning), semanticWarning);
  assert.deepEqual(await controlStyles(), controls);
  await setOverlayRule(true);
  await assertSkin();

  assert.match(await details.textContent(), /echo fixture-line-239/);
  assert.deepEqual(await details.evaluate(el => ({
    overflow: getComputedStyle(el).overflowY, maxHeight: getComputedStyle(el).maxHeight,
    scrollable: el.scrollHeight > el.clientHeight
  })), { overflow: 'auto', maxHeight: '336px', scrollable: true });
  assert.ok(await scroll.evaluate(el => el.scrollHeight > el.clientHeight));
  assert.equal(await seat.evaluate(el => getComputedStyle(el).position), 'sticky');

  // The request stays on the same mounted card across a style unload.
  const outsideStyle = await style(outside);
  await page.evaluate(() => window.fixture.stylesheet(false));
  assert.equal((await style(overlay)).borderRadius, '20px');
  assert.deepEqual(await style(outside), outsideStyle);
  await page.evaluate(() => window.fixture.stylesheet(true));
  await page.waitForFunction(() => getComputedStyle(document.body).getPropertyValue('--cx-dock-surface-raised').trim() !== '');
  await assertSkin();

  await page.evaluate(() => window.fixture.language('zh'));
  await details.focus();
  await details.dispatchEvent('compositionstart', { data: '中' });
  await details.dispatchEvent('keydown', { key: 'Enter', code: 'Enter', isComposing: true });
  await details.dispatchEvent('compositionend', { data: '中' });
  await details.dispatchEvent('keydown', { key: 'Enter', code: 'Enter' });
  await details.dispatchEvent('keyup', { key: 'Enter', code: 'Enter' });
  assert.deepEqual(await approvals(), []);
  assert.equal(await details.evaluate(el => el === document.activeElement), true);
  const allow = await button('approval', 'allowOnce');
  assert.equal(await allow.textContent(), '允许一次');
  await allow.evaluate(el => { el.click(); el.click(); });
  await gone();
  assert.deepEqual(await approvals(), [{ kind: 'approval/request', sessionId: 'composer-a', value: 'allowed-once' }]);

  await page.evaluate(() => window.fixture.approve());
  await details.waitFor();
  await details.press('Escape');
  await gone();
  assert.deepEqual((await approvals()).map(call => call.value), ['allowed-once', 'rejected']);
  assert.equal(await editor.textContent(), 'Unsent draft A');

  const content = page.locator('[data-conversation-content]');
  const selectSession = async id => {
    await page.evaluate(id => window.fixture.selectSession(id), id);
    await content.and(page.locator(`[data-conversation-session="${id}"]`)).waitFor();
  };
  await editor.focus();
  await page.keyboard.press('End');
  await page.keyboard.insertText(' / retained');
  const editedDraft = 'Unsent draft A / retained';
  await page.waitForFunction(text => window.fixture.draft('composer-a') === text, editedDraft);
  await page.setViewportSize({ width: 390, height: 820 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const longQuestions = [{
    id: 'options', header: '选择测试', question: '请选择'.repeat(40), multiSelect: true,
    options: Array.from({ length: 30 }, (_, i) => ({ label: '选项 ' + (i + 1), description: '说明'.repeat(36) }))
  }, { id: 'short', question: '请补充说明' }];
  await page.evaluate(questions => window.fixture.ask(questions), longQuestions);
  await assertSkin();
  const questionScroll = overlay.locator('[data-question-scroll]');
  assert.deepEqual(await questionScroll.evaluate(el => ({
    overflow: getComputedStyle(el).overflowY, scrollable: el.scrollHeight > el.clientHeight
  })), { overflow: 'auto', scrollable: true });
  assert.ok(await overlay.evaluate(el => el.getBoundingClientRect().right <= innerWidth));
  const lastOption = overlay.getByRole('checkbox', { name: '选项 30', exact: true });
  await lastOption.click();
  assert.equal(await lastOption.getAttribute('aria-checked'), 'true');
  assert.ok(await questionScroll.evaluate(el => el.scrollTop > 0));
  const questionButton = key => button('question', key);
  const next = (await questionButton('action.next')).and(overlay.locator('button:not([aria-label])'));
  await next.press('Space');
  const field = overlay.locator('textarea');
  await field.fill('保留临时答案');
  await field.dispatchEvent('keydown', { key: 'Enter', code: 'Enter', isComposing: true });
  assert.equal(await field.inputValue(), '保留临时答案');
  assert.equal((await calls()).filter(call => call.kind === 'user-questions/request').length, 0);
  const minimize = await questionButton('nav.minimize');
  await minimize.press('Enter');
  await questionScroll.waitFor({ state: 'detached' });
  const maximize = await questionButton('nav.maximize');
  assert.equal(await maximize.getAttribute('aria-expanded'), 'false');
  await maximize.press('Space');
  assert.equal(await field.inputValue(), '保留临时答案');

  // Native status arbitration is per Session; neither editor nor question draft
  // belongs to the plugin stylesheet. A lower-priority approval waits its turn.
  await page.evaluate(() => window.fixture.approve());
  assert.equal(await details.count(), 0);
  await selectSession('composer-b');
  await gone();
  assert.equal(await editor.textContent(), 'Unsent draft B');
  assert.equal(await seat.locator('[data-goal-bar], [data-queue-dock], [data-testid="todo-panel"]').count(), 0);
  await selectSession('composer-a');
  await questionScroll.waitFor();
  assert.equal(await field.inputValue(), '保留临时答案');
  await (await questionButton('nav.prev')).click();
  assert.equal(await lastOption.getAttribute('aria-checked'), 'true');
  await (await questionButton('nav.cancel')).click();
  await waitForCall('user-questions/request');
  assert.deepEqual((await calls()).find(call => call.kind === 'user-questions/request'),
    { kind: 'user-questions/request', sessionId: 'composer-a', code: 'ASK_CANCELLED' });
  await details.waitFor();
  await details.press('Enter');
  await gone();
  assert.deepEqual((await approvals()).map(call => call.value), ['allowed-once', 'rejected', 'allowed-once']);

  await page.evaluate(() => {
    window.fixture.language('en');
    window.fixture.theme('light');
    window.fixture.setQuestions([{ callId: 'continued', state: 'continued', questions: [{ id: 'continued', question: 'Continue with which notes?' }] }]);
  });
  await assertSkin();
  await field.fill('保留中文答案');
  await field.press('Enter');
  await waitForCall('answer');
  assert.deepEqual((await calls()).filter(call => call.kind === 'answer'), [{
    kind: 'answer', sessionId: 'composer-a', callId: 'continued',
    answer: { answers: [{ id: 'continued', selected: [], custom: '保留中文答案' }] }
  }]);
  assert.equal(await field.isDisabled(), true);
  assert.equal(await (await questionButton('nav.minimize')).isDisabled(), true);
  await page.evaluate(() => { window.fixture.settleAnswer(); });
  await gone();
  await page.evaluate(() => window.fixture.setQuestions([]));
  assert.equal(await editor.textContent(), editedDraft);

  const markdown = '# Review this plan\n\nThe complete plan stays in the native sidebar.';
  const planQuestions = [{
    id: 'decision', question: 'Review the submitted plan', detail: markdown,
    intent: { kind: 'plan-review', approve: 'Proceed' },
    options: [{ label: 'Proceed' }, { label: 'Revise' }]
  }];
  const openPlan = callId => page.evaluate(
    ({ callId, questions }) => window.fixture.setQuestions([{ callId, state: 'continued', questions }]),
    { callId, questions: planQuestions });
  await openPlan('review-dismiss');
  await assertSkin();
  assert.equal(await overlay.getByRole('heading').textContent(), 'Review this plan');
  const previewAction = await button('plan', 'preview.open');
  assert.equal(await previewAction.evaluate(el => el.closest('[data-slot]').dataset.slot), 'conversation.plan-review.actions');
  await previewAction.press('Enter');
  const preview = page.locator('#fixture-right [data-plan-preview]');
  await preview.getByText('The complete plan stays in the native sidebar.', { exact: true }).waitFor();
  const navigation = (await calls()).find(call => call.kind === 'review');
  assert.match(navigation.address, /^dsh-resource:\/\/plan-review\/composer-a\//);
  assert.deepEqual(navigation.params, { planReview: { markdown, title: 'Review this plan' } });
  const previewStyle = await style(preview);
  await setOverlayRule(false);
  assert.deepEqual(await style(preview), previewStyle);
  await setOverlayRule(true);

  await (await questionButton('plan.discuss')).click();
  await gone();
  assert.equal((await calls()).filter(call => call.kind === 'answer').length, 1, 'request changes must not send an answer');
  assert.equal(await editor.textContent(), editedDraft);
  await openPlan('review-approve');
  await assertSkin();
  const acceptPlan = await questionButton('plan.approve');
  await acceptPlan.press('Space');
  await waitForCall('answer', 2);
  assert.equal(await acceptPlan.isDisabled(), true);
  assert.equal(await overlay.getAttribute('aria-busy'), 'true');
  assert.deepEqual((await calls()).filter(call => call.kind === 'answer').at(-1), {
    kind: 'answer', sessionId: 'composer-a', callId: 'review-approve',
    answer: { answers: [{ id: 'decision', selected: ['Proceed'] }] }
  });
  await page.evaluate(() => { window.fixture.settleAnswer(); });
  await gone();
  await page.evaluate(() => window.fixture.setQuestions([]));

  await page.evaluate(() => window.fixture.readAnswers(
    [{ id: 'recorded', question: 'Recorded answer?' }],
    [{ id: 'recorded', selected: [], custom: 'Already answered' }]));
  await assertSkin();
  assert.equal(await field.inputValue(), 'Already answered');
  assert.equal(await field.isDisabled(), true);
  assert.equal(await overlay.locator('footer button:not([aria-label])').count(), 0);
  await (await questionButton('nav.close')).press('Enter');
  await gone();
  await page.evaluate(() => window.fixture.block(true));
  await page.waitForFunction(() => document.querySelector('[data-composer-input]').contentEditable === 'false');
  assert.equal(await editor.getAttribute('aria-disabled'), 'true');
  assert.equal(await seat.getByRole('button', { name: 'Send message', exact: true }).isDisabled(), true);
  assert.equal(await editor.textContent(), editedDraft);
  await page.evaluate(() => window.fixture.block(false));
  await page.waitForFunction(() => document.querySelector('[data-composer-input]').contentEditable === 'true');
  await editor.focus();
  assert.equal(await editor.evaluate(el => document.activeElement === el), true);
  assert.equal(await editor.textContent(), editedDraft);
  const todo = seat.getByTestId('todo-panel');
  await todo.getByRole('button').press('Space');
  assert.equal(await todo.getByRole('button').getAttribute('aria-expanded'), 'true');
  assert.equal(await todo.getByText('Fixture todo').isVisible(), true);
  await todo.getByRole('button').press('Enter');

  const dockControl = async (dock, ns, key) => seat.locator(dock)
    .getByRole('button', { name: await label(ns, key), exact: true });
  const goalEdit = await dockControl('[data-goal-bar]', 'goal', 'action.edit');
  await goalEdit.press('Enter');
  assert.equal(await seat.locator('[data-goal-bar] textarea').inputValue(), 'Keep the draft');
  await (await dockControl('[data-goal-bar]', 'goal', 'action.cancel')).press('Space');
  const queueEdit = await dockControl('[data-queue-dock]', 'conversation', 'queue.edit');
  await queueEdit.press('Enter');
  const queueField = seat.locator('[data-queue-dock] textarea');
  await queueField.fill('Temporary queue edit');
  await queueField.press('Escape');
  await seat.locator('[data-queue-dock]').getByText('A queued draft', { exact: true }).waitFor();
  assert.equal(await editor.textContent(), editedDraft);
  assert.equal((await calls()).filter(call => call.kind === 'prompt' || call.kind === 'queue').length, 0);
  assert.deepEqual(errors, []);
});

test('runtime mutation bus merges body observers and isolates subscribers', async () => {
  const { createMutationBus } = await loadClientExports(
    'createMutationBus: typeof createMutationBus === "function" ? createMutationBus : undefined'
  );
  assert.equal(typeof createMutationBus, 'function', 'missing createMutationBus');
  const observers = [];
  const visibility = new Set();
  class FakeObserver {
    constructor(callback) { this.callback = callback; this.options = null; this.disconnects = 0; observers.push(this); }
    observe(root, options) { this.root = root; this.options = options; }
    disconnect() { this.disconnects += 1; }
  }
  const doc = {
    visibilityState: 'visible',
    addEventListener(name, listener) { if (name === 'visibilitychange') visibility.add(listener); },
    removeEventListener(name, listener) { if (name === 'visibilitychange') visibility.delete(listener); }
  };
  const root = {};
  const bus = createMutationBus(root, { MutationObserver: FakeObserver, document: doc });
  assert.ok(bus);
  const calls = [];
  const offA = bus.subscribe({
    types: ['childList'],
    onRecords(records) { calls.push(['a', records.length]); },
    onSuspend() { calls.push(['a-suspend']); },
    onResume() { calls.push(['a-resume']); }
  });
  const offB = bus.subscribe({
    types: ['attributes'],
    attributes: ['data-streaming'],
    onRecords(records) { calls.push(['b', records.length]); }
  });
  const offBoom = bus.subscribe({
    types: ['childList'],
    onRecords() { throw new Error('fixture subscriber failed'); }
  });
  assert.equal(observers.length, 1, 'all subscribers must share one observer');
  assert.deepEqual(observers[0].options.attributeFilter.includes('data-streaming'), true);
  assert.deepEqual(observers[0].options.attributeFilter.includes('data-process-activity'), true);
  assert.deepEqual(observers[0].options.attributeFilter.includes('data-chat-flow-kind'), true);
  observers[0].callback([
    { type: 'attributes', attributeName: 'data-streaming' },
    { type: 'childList', attributeName: null },
    { type: 'attributes', attributeName: 'hidden' }
  ]);
  assert.deepEqual(calls, [['a', 1], ['b', 1]],
    'callbacks run in subscriber registration order regardless of record order');
  doc.visibilityState = 'hidden';
  for (const listener of [...visibility]) listener();
  assert.ok(observers[0].disconnects >= 1, 'hidden page must disconnect the shared observer');
  doc.visibilityState = 'visible';
  for (const listener of [...visibility]) listener();
  assert.equal(calls.at(-1)[0], 'a-resume', 'resume fires in subscriber order');
  offA();
  offB();
  offBoom();
  assert.equal(visibility.size, 0, 'last unsubscribe must remove the visibility listener');
  const offC = bus.subscribe({ types: ['childList'], onRecords() {} });
  assert.equal(visibility.size, 1, 'a new subscriber must restore visibility listening');
  offC();
  assert.equal(visibility.size, 0);
  bus.dispose();
});

test('mountCodexBody installs one body mutation observer', async () => {
  const mutationObservers = [];
  class FakeMutationObserver {
    constructor(callback) { this.callback = callback; this.disconnects = 0; mutationObservers.push(this); }
    observe(root, options) { this.root = root; this.options = options; }
    disconnect() { this.disconnects += 1; }
  }
  class FakeResizeObserver {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
  const body = {
    setAttribute() {}, removeAttribute() {},
    addEventListener() {}, removeEventListener() {},
    hasAttribute() { return false; }
  };
  const document = {
    visibilityState: 'visible',
    body,
    head: { appendChild() {} },
    createElement() { return { dataset: {}, textContent: '', remove() {} }; },
    querySelectorAll() { return []; },
    addEventListener() {}, removeEventListener() {}
  };
  const media = { matches: false, addEventListener() {}, removeEventListener() {} };
  const window = { matchMedia: () => media, addEventListener() {}, removeEventListener() {} };
  const disposers = [];
  const slots = {
    inject(name, callback) { callback(); },
    entries() { return [{ options: { key: 'turn-process', priority: 0 } }]; },
    register() { return () => {}; }
  };
  const ctx = {
    slots,
    effect(callback) {
      const disposer = callback();
      if (typeof disposer === 'function') disposers.push(disposer);
    }
  };
  const { mountCodexBody } = await loadClientExports(
    'mountCodexBody: typeof mountCodexBody === "function" ? mountCodexBody : undefined',
    {
      MutationObserver: FakeMutationObserver,
      ResizeObserver: FakeResizeObserver,
      document,
      window,
      performance: { now: () => 0 },
      requestAnimationFrame: () => 1,
      cancelAnimationFrame: () => {}
    }
  );
  assert.equal(typeof mountCodexBody, 'function');
  mountCodexBody(ctx);
  assert.equal(mutationObservers.length, 1, 'one body observer must serve all body effects');
  for (const dispose of disposers.reverse()) dispose();
  assert.ok(mutationObservers[0].disconnects >= 1, 'body observer must disconnect on cleanup');
});

async function thinkingHeaderAuditFixture() {
  const sets = [];
  class TrackingSet extends Set {
    constructor(iterable) { super(iterable); this.scans = 0; sets.push(this); }
    [Symbol.iterator]() { this.scans++; return super[Symbol.iterator](); }
  }
  class AuditElement {
    constructor(role, parent = null) {
      this.role = role; this.parentElement = parent;
      this.isConnected = true; this.attributes = new Map(); this.active = true;
    }
    getAttribute(name) { return this.attributes.get(name) ?? null; }
    setAttribute(name, value) { this.attributes.set(name, String(value)); }
    removeAttribute(name) { this.attributes.delete(name); }
    matches(selector) {
      return this.role === 'header' && this.active &&
        selector.startsWith('[data-process-activity="thinking"]');
    }
    closest(selector) {
      for (let node = this; node; node = node.parentElement) {
        if (node.matches(selector)) return node;
      }
      return null;
    }
    querySelector(selector) {
      if (this.role !== 'header') return null;
      if (selector.startsWith(':scope > [data-shimmer]')) return this.text;
      if (selector === '[data-dsc-body-thinking-detail]' &&
          this.text.getAttribute('data-dsc-body-thinking-detail') !== null) return this.text;
      return null;
    }
    querySelectorAll(selector) {
      if (this.role === 'ancestor' && selector === '[data-process-activity="thinking"]') {
        return [this.header];
      }
      return [];
    }
  }
  const outer = new AuditElement('outer');
  const ancestor = new AuditElement('ancestor', outer);
  const header = new AuditElement('header', ancestor);
  const text = new AuditElement('text', header);
  text.textContent = 'Thinking · detail'; header.text = text; ancestor.header = header;
  header.setAttribute('aria-label', 'original');
  let subscription;
  const bus = { subscribe(spec) {
    subscription = spec;
    return () => { subscription = undefined; };
  } };
  const { mountBodyThinkingHeader } = await loadClientExports('mountBodyThinkingHeader', {
    Set: TrackingSet, Element: AuditElement, MutationObserver: class {},
    document: { body: outer, querySelectorAll: () => header.isConnected ? [header] : [] }
  });
  const dispose = mountBodyThinkingHeader({ get(name) {
    return name === 'locale' ? { bind: () => key =>
      key === 'message.turnProcess.separator' ? ' · ' : key } : undefined;
  } }, bus);
  const registry = sets.find(set => set.has(header));
  assert.ok(registry, 'fixture must observe the real decorated Set');
  return { header, text, ancestor, outer, registry,
    delivery: records => subscription.onRecords(records),
    resume: () => subscription.onResume(), dispose };
}

test('thinking header releases a detached ancestor in the removal batch', async () => {
  const f = await thinkingHeaderAuditFixture();
  try {
    assert.equal(f.registry.size, 1);
    assert.equal(f.header.getAttribute('aria-label'), '正在思考 detail');
    f.header.isConnected = false;
    f.delivery([{ type: 'childList', target: f.outer,
      addedNodes: [], removedNodes: [f.ancestor] }]);
    assert.equal(f.registry.size, 0, 'detached header must not remain strongly registered');
    assert.equal(f.header.getAttribute('aria-label'), 'original');
    assert.equal(f.text.getAttribute('data-dsc-body-thinking-detail'), null);
    f.delivery([{ type: 'childList', target: f.outer,
      addedNodes: [], removedNodes: [f.ancestor] }]);
    assert.equal(f.registry.size, 0, 'cleanup must be idempotent');
  } finally { f.dispose(); }
});

test('thinking header keeps connected moves and avoids text-removal sweeps', async () => {
  const f = await thinkingHeaderAuditFixture();
  try {
    const scans = f.registry.scans;
    f.delivery([{ type: 'childList', target: f.outer,
      addedNodes: [], removedNodes: [{ nodeType: 3 }] }]);
    assert.equal(f.registry.scans, scans, 'text removals are not Element removals');
    f.delivery([{ type: 'childList', target: f.outer,
      addedNodes: [f.ancestor], removedNodes: [f.ancestor] }]);
    assert.equal(f.registry.size, 1, 'connected reparent keeps decoration');
    assert.equal(f.header.getAttribute('aria-label'), '正在思考 detail');
    f.header.isConnected = false;
    f.resume();
    assert.equal(f.registry.size, 0);
    f.header.isConnected = true;
    f.resume();
    assert.equal(f.registry.size, 1, 'resume redecorates a reconnected header');
  } finally { f.dispose(); }
  assert.equal(f.registry.size, 0);
  assert.equal(f.header.getAttribute('aria-label'), 'original');
});

test('thinking header workload records lifecycle cost', async t => {
  const f = await thinkingHeaderAuditFixture();
  try {
    const beforeScans = f.registry.scans;
    const start = performance.now();
    for (let i = 0; i < 1000; i++) f.delivery([{
      type: 'characterData', target: { parentElement: f.header },
      addedNodes: [], removedNodes: []
    }]);
    const tokenScans = f.registry.scans - beforeScans;
    f.header.isConnected = false;
    f.delivery([{ type: 'childList', target: f.outer,
      addedNodes: [], removedNodes: [f.ancestor] }]);
    t.diagnostic('[dsc-perf] ' + JSON.stringify({ case: 'body',
      elapsedMs: performance.now() - start,
      counts: { tokens: 1000, tokenScans, retainedAfterRemoval: f.registry.size } }));
    assert.equal(tokenScans, 0, 'token text must not scan the decorated registry');
  } finally { f.dispose(); }
});

test('runtime derived source publishes only selected changes and releases upstream', async () => {
  const { createDerivedSource } = await loadClientExports(
    'createDerivedSource: typeof createDerivedSource === "function" ? createDerivedSource : undefined'
  );
  assert.equal(typeof createDerivedSource, 'function', 'missing createDerivedSource');
  let value = 1;
  const upstream = new Set();
  const source = {
    getSnapshot: () => value,
    subscribe(listener) { upstream.add(listener); return () => upstream.delete(listener); }
  };
  const selected = createDerivedSource(source, snapshot => snapshot % 2);
  let notifications = 0;
  const off = selected.subscribe(() => { notifications += 1; });
  assert.equal(selected.getSnapshot(), 1);
  assert.equal(upstream.size, 1);
  value = 3;
  for (const listener of [...upstream]) listener();
  assert.equal(notifications, 0, 'same selected value must not notify');
  value = 4;
  for (const listener of [...upstream]) listener();
  assert.equal(notifications, 1, 'changed selected value notifies once');
  assert.equal(selected.getSnapshot(), 0);
  assert.equal(upstream.size, 1, 'one upstream subscription serves all listeners');
  const off2 = selected.subscribe(() => {});
  assert.equal(upstream.size, 1);
  off2();
  assert.equal(upstream.size, 1);
  off();
  assert.equal(upstream.size, 0, 'last listener releases upstream');

  value = NaN;
  const identity = createDerivedSource(source, snapshot => snapshot);
  let identityNotifications = 0;
  const offIdentity = identity.subscribe(() => { identityNotifications += 1; });
  assert.equal(Number.isNaN(identity.getSnapshot()), true);
  for (const listener of [...upstream]) listener();
  assert.equal(identityNotifications, 0, 'NaN must stay equal under Object.is');
  value = 0;
  for (const listener of [...upstream]) listener();
  assert.equal(identityNotifications, 1, 'signed zero change must notify');
  assert.equal(Object.is(identity.getSnapshot(), 0), true);
  value = -0;
  for (const listener of [...upstream]) listener();
  assert.equal(identityNotifications, 2, 'zero to signed zero must notify');
  assert.equal(Object.is(identity.getSnapshot(), -0), true);
  offIdentity();
  assert.equal(upstream.size, 0, 'identity listener releases upstream');

  const first = { id: 1 };
  value = first;
  const custom = createDerivedSource(source, snapshot => snapshot, (left, right) => left.id === right.id);
  let customNotifications = 0;
  const offCustom = custom.subscribe(() => { customNotifications += 1; });
  assert.equal(custom.getSnapshot(), first);
  value = { id: 1 };
  for (const listener of [...upstream]) listener();
  assert.equal(customNotifications, 0, 'custom equality must suppress otherwise-changed values');
  assert.equal(custom.getSnapshot(), first);
  value = { id: 2 };
  for (const listener of [...upstream]) listener();
  assert.equal(customNotifications, 1, 'custom equality must publish unequal values');
  assert.equal(custom.getSnapshot(), value);
  offCustom();
  assert.equal(upstream.size, 0, 'custom listener releases upstream');
});

test('image annotation runtime notifies only the changed attachment key', async () => {
  const { createImageAnnotationIntegrationRuntime } = await loadClientExports(
    'createImageAnnotationIntegrationRuntime: typeof createImageAnnotationIntegrationRuntime === "function" ? createImageAnnotationIntegrationRuntime : undefined'
  );
  assert.equal(typeof createImageAnnotationIntegrationRuntime, 'function');
  const runtime = createImageAnnotationIntegrationRuntime();
  const seen = [];
  const offA = runtime.subscribeKey('image-a', () => seen.push('a'));
  const offB = runtime.subscribeKey('image-b', () => seen.push('b'));
  runtime.store.set('image-a', {
    comments: [{ text: 'one', x: 0.1, y: 0.2 }],
    marks: [],
    markupUndo: [],
    markupRedo: []
  });
  assert.deepEqual(seen, ['a']);

  runtime.store.set('image-a', {
    comments: [{ text: 'one', x: 0.1, y: 0.2 }],
    marks: [],
    markupUndo: [],
    markupRedo: []
  });
  runtime.bumpKey('image-a');
  assert.deepEqual(seen, ['a'], 'store bridge and explicit target bump coalesce per key');

  runtime.store.clear('image-b');
  assert.deepEqual(seen, ['a']);
  runtime.bumpKey('image-b');
  assert.deepEqual(seen, ['a', 'b']);
  offA();
  offB();
  runtime.dispose();
});

test('image annotation key subscriptions ignore stale cleanup and disposed runtimes', async () => {
  const { createImageAnnotationIntegrationRuntime } = await loadClientExports(
    'createImageAnnotationIntegrationRuntime: typeof createImageAnnotationIntegrationRuntime === "function" ? createImageAnnotationIntegrationRuntime : undefined'
  );
  const runtime = createImageAnnotationIntegrationRuntime();
  const seen = [];
  const offFirst = runtime.subscribeKey('k', () => seen.push('first'));
  offFirst();
  const offSecond = runtime.subscribeKey('k', () => seen.push('second'));
  offFirst();
  runtime.bumpKey('k');
  assert.deepEqual(seen, ['second'], 'stale cleanup must not remove a replacement listener');
  offSecond();
  offSecond();
  runtime.dispose();
  const offDisposed = runtime.subscribeKey('k', () => seen.push('disposed'));
  runtime.bumpKey('k');
  assert.deepEqual(seen, ['second'], 'subscriptions created after dispose must never receive events');
  offDisposed();
  offDisposed();
});

test('image annotation UI has no global revision subscriptions', async () => {
  const source = await readFile(new URL('../src/image-annotations-integration.js', import.meta.url), 'utf8');
  const calls = source.match(/imageAnnotationIntegrationUseRevision\(runtime\)/g) || [];
  assert.equal(calls.length, 0,
    'composer and message wrappers must use keyed revisions only');
});

// Step 2: provider fibers are essential here. Root-owned services would make
// undeclared nested access work and conceal the DSH 0.3 regression.
test('shared status Cordis rejects a parent-only injection before either navigation registration', async t => {
  const ctx = new Context();
  t.after(() => ctx.fiber.dispose());
  class ParentSession extends Service {
    constructor(scope) { super(scope, 'uiSession'); }
  }
  class SessionStatus extends Service {
    constructor(scope) { super(scope, 'uiSession.sessionStatus'); }
  }
  await ctx.plugin(ParentSession).await();
  await ctx.plugin(SessionStatus).await();
  const registrations = [];
  const shared = ctx.inject(['uiSession'], scope => {
    void scope.uiSession.sessionStatus;
    registrations.push('sidebar.workspaces', 'shell.overlay');
  });
  await assert.rejects(shared.await(), /cannot get property "uiSession\.sessionStatus" without inject/);
  assert.equal(shared.state, 3, 'the old callback must fail, not silently skip a dependency');
  assert.deepEqual(registrations, [], 'the failure happens before both navigation entries');
});

test('shared status Cordis waits for the child service and releases the dependent scope on withdrawal', async t => {
  const ctx = new Context();
  t.after(() => ctx.fiber.dispose());
  class ParentSession extends Service {
    constructor(scope) { super(scope, 'uiSession'); }
  }
  class SessionStatus extends Service {
    constructor(scope) { super(scope, 'uiSession.sessionStatus'); }
  }
  await ctx.plugin(ParentSession).await();
  let starts = 0, stops = 0;
  const shared = ctx.inject(['uiSession', 'uiSession.sessionStatus'], scope => {
    assert.ok(scope.uiSession.sessionStatus instanceof SessionStatus);
    starts += 1;
    return () => { stops += 1; };
  });
  await shared.await();
  assert.equal(shared.state, 0);
  assert.equal(starts, 0, 'missing child service keeps the callback dormant');
  const first = ctx.plugin(SessionStatus);
  await first.await();
  await shared.await();
  assert.equal(shared.state, 2);
  assert.equal(starts, 1);
  await first.dispose();
  await shared.await();
  assert.equal(shared.state, 0);
  assert.equal(stops, 1, 'withdrawal must dispose the active callback exactly once');
  const replacement = ctx.plugin(SessionStatus);
  await replacement.await();
  await shared.await();
  assert.equal(shared.state, 2);
  assert.equal(starts, 2);
  await shared.dispose();
  assert.equal(stops, 2);
  await replacement.dispose();
  assert.equal(stops, 2, 'dependency disposal after plugin disposal must not repeat cleanup');
});

// Deliberately do not read lib/client.js or run the build: this regression must
// exercise the current source, including its exact shared registration boundary.
async function sharedStatusSourceBundle(oldInjection = false) {
  const source = await readFile(new URL('../src/client.js', import.meta.url), 'utf8');
  const register = source.match(/  const register = \(scope, name, component, inject\) => scope\.slots\.inject\(name, \(\) => \{[\s\S]*?\n  \}\);/);
  const start = source.indexOf("  ctx.inject(['sessions', 'uiSession'");
  const end = source.indexOf("\n  ctx.inject(['modules', 'locale', 'remote', 'remote.account']", start);
  const apply = source.indexOf('function apply(ctx) {');
  assert.ok(register && start >= 0 && end > start && apply >= 0, 'locate the unchanged shared source boundary');
  let shared = source.slice(start, end);
  if (oldInjection) {
    const before = shared;
    shared = shared.replace("'uiSession', 'uiSession.sessionStatus',", "'uiSession',");
    assert.notEqual(shared, before, 'the in-memory RED control must remove only the missing dependency');
  }
  const inputs = await Promise.all([
    'src/chrome.js', 'src/sidebar-pins.js', 'src/notifications.js', 'src/skills.js',
    'src/style.css', 'assets/tokens.css', 'assets/chrome.css', 'src/host-windows.css', 'assets/icons.json',
  ].map(file => readFile(new URL('../' + file, import.meta.url), 'utf8')));
  const [chrome, pins, notifications, skills, style, tokens, chromeCss, windowsCss, icons] = inputs;
  const brandLogoSvg = await readFile(new URL('../assets/harness-logo.svg', import.meta.url), 'utf8');
  const css = tokens.replace(':root', 'body[data-dsh-codex-style]') + '\n'
    + chromeCss.replace(/\.(rail[\w-]*|sidebar[\w-]*|brand[\w-]*|new-chat)\b/g, (_, name) => '.dsc-' + name)
    + '\n' + style + '\n' + windowsCss;
  const id = '@anthony/dsh-codex-style';
  const bundle = `window.__ModuleLoader__.load({id:${JSON.stringify(id)},factory:function(require){
    const module={exports:{}},exports=module.exports;
    const CSS_TEXT=${JSON.stringify(css)},PROTOTYPE_ICONS=${icons};
    const BRAND_LOGO_SVG=${JSON.stringify(brandLogoSvg)};
    const PLUGIN_PACKAGE=${JSON.stringify(id)},PLUGIN_VERSION='shared-status-fixture';
    ${chrome}\n${pins}\n${source.slice(0, apply)}\n${notifications}\n${skills}
    function apply(ctx){
      ${register[0]}
      const archiveFallback=createSnapshotStore(undefined);
      let archiveFlow=null;
      window.__dsh03SharedScope=${shared.trim().replace(/^ctx\.inject/, 'ctx.inject')}
    }
    exports.apply=apply;exports.inject=['slots'];
    exports.fixture={CSS_TEXT};
    return module.exports;
  }});`;
  new Script(bundle, { filename: 'shared-status-current-source.js' });
  return { id, bundle };
}

// This is a worker-local transport, not a Remote/status service substitute.
// Native Connection, Gateway, generated namespaces, access, controller stores,
// UiSession, UiSessionStatus, layout and slots run unchanged from the ASAR.
async function bootSharedStatusNativeHost() {
  const modules = window.fixtureModules;
  const { Context } = modules['@deepseek-ai/cordis'];
  const { createVolatile } = modules['@deepseek-ai/dsh-client-connection'].fixture;
  const { createSnapshotStore } = modules['@deepseek-ai/dsh-client-store'];
  const ctx = new Context();
  ctx.reflect.provide('modules', window.__dsh03System);
  const opened = [], closed = [], calls = [];
  const streams = new Map();
  const waitAbort = signal => signal.aborted ? Promise.resolve() : new Promise(resolve =>
    signal.addEventListener('abort', resolve, { once: true }));
  const transport = {
    ownsHost: true,
    async fetch(_input, init) {
      const request = JSON.parse(init.body);
      calls.push(request.method);
      let result;
      if (request.method === 'settings/describe') result = { ok: true, value: { namespaces: [], writable: false } };
      else throw new Error('Unexpected shared-status transport call: ' + request.method);
      return new Response(JSON.stringify({ type: 'server-response', rpcId: request.rpcId, result }), {
        headers: { 'content-type': 'application/json' },
      });
    },
    async *openStream(endpoint, _payload, signal) {
      opened.push(endpoint);
      const record = { queue: [], wake: undefined };
      streams.set(endpoint, record);
      try {
        if (endpoint === '$events') yield { type: 'ready', clientId: 'shared-status-fixture', host: { home: 'D:/fixture' } };
        else if (endpoint === 'remoteAccess/follow') yield { type: 'baseline', owner: true };
        else if (endpoint === 'sessionStatus/follow') yield { type: 'baseline', items: [] };
        else if (endpoint === 'workspace/follow') yield { type: 'baseline', value: { items: [], archivedSessionIds: [], pinnedSessionIds: [] } };
        else if (endpoint === 'codexStyleNotifications/watch') yield [];
        else throw new Error('Unexpected shared-status transport stream: ' + endpoint);
        while (!signal.aborted) {
          if (record.queue.length) { yield record.queue.shift(); continue; }
          await Promise.race([waitAbort(signal), new Promise(resolve => { record.wake = resolve; })]);
          record.wake = undefined;
        }
      } finally {
        closed.push(endpoint);
        if (streams.get(endpoint) === record) streams.delete(endpoint);
      }
    },
  };
  window.__DSH_TRANSPORT__ = transport;
  const owned = [];
  const native = async short => {
    const id = '@deepseek-ai/' + short;
    const entry = await window.__dsh03Apply(ctx, id);
    owned.push(entry.fiber);
    return entry;
  };
  const configured = async (short, config) => {
    const id = '@deepseek-ai/' + short, plugin = modules[id];
    const fiber = typeof plugin === 'function'
      ? ctx.plugin(plugin, config)
      : ctx.plugin({ name: id, inject: plugin.inject, apply: plugin.apply }, config);
    await fiber.await();
    owned.push(fiber);
    return fiber;
  };
  await native('dsh-client-ui-renderer');
  await native('dsh-typert-registry');
  await configured('dsh-client-connection', { recovery: createVolatile({ followBrowserNetwork: false }) });
  await native('dsh-api-gateway');
  await native('dsh-api-remotes');
  await native('dsh-api-remote-access');
  await native('dsh-client-ui-settings');
  await native('dsh-client-locale');
  await native('dsh-client-ui-theme');
  await configured('dsh-client-shortcuts', { stopSequenceMs: createVolatile(500) });
  await native('dsh-client-ui-layout');
  const sessionsModule = modules['@deepseek-ai/dsh-api-session-controller'];
  const sessionsFiber = ctx.plugin({ name: '@deepseek-ai/dsh-api-session-controller', inject: ['remote'], apply(scope) {
    new sessionsModule.fixture.ClientSessions(scope, scope.remote);
  } });
  await sessionsFiber.await();
  owned.push(sessionsFiber);
  await native('dsh-client-ui-session');
  await native('dsh-api-workspace-controller');
  await native('dsh-client-ui-context-menu');
  await configured('dsh-client-ui-workspace', { recentViewLimit: createSnapshotStore(10) });
  await native('dsh-client-ui-sidebar');
  await native('dsh-client-ui-plugin-manager');
  return {
    ctx, native, opened, closed, calls, streams,
    emit(endpoint, frame) {
      const stream = streams.get(endpoint);
      if (!stream) throw new Error('Missing native transport stream: ' + endpoint);
      stream.queue.push(frame); stream.wake?.();
    },
    async dispose() {
      for (const fiber of owned.reverse()) await fiber.dispose();
      await ctx.fiber.dispose();
      delete window.__DSH_TRANSPORT__;
    },
  };
}

async function sharedStatusNativeBrowser(t, { oldInjection = false, subagentPage = false } = {}) {
  const packages = [
    'dsh-client-ui-session', 'dsh-client-ui-session-status', 'dsh-api-session-controller',
    'dsh-api-workspace-controller', 'dsh-client-ui-workspace', 'dsh-client-ui-layout',
    'dsh-client-ui-sidebar', 'dsh-client-shortcuts', 'dsh-client-locale', 'dsh-client-ui-theme',
    'dsh-api-gateway', 'dsh-api-remotes', 'dsh-api-remote-access', 'dsh-client-connection',
    'dsh-typert-registry', 'dsh-client-ui-settings', 'dsh-client-ui-context-menu', 'dsh-client-ui-plugin-manager',
    ...(subagentPage ? ['dsh-client-ui-conversation', 'dsh-client-ui-subagent'] : []),
  ].map(name => '@deepseek-ai/' + name);
  const host = createDsh03Host(asarPath, {
    packages,
    expose: {
      '@deepseek-ai/dsh-api-session-controller': 'ClientSessions',
      '@deepseek-ai/dsh-client-ui-session': 'UiSession',
      '@deepseek-ai/dsh-client-ui-session-status': 'UiSessionStatus',
      ...(subagentPage ? { '@deepseek-ai/dsh-client-ui-conversation': 'ConversationContent,en,zh' } : {}),
    },
  });
  let browser, routes, page;
  t.after(async () => {
    try {
      if (page && !page.isClosed()) await page.evaluate(async () => { await window.__dsh03SharedHost?.dispose(); });
    } finally {
      try { await browser?.close(); } finally { routes?.clear(); host.close(); }
    }
  });
  const plugin = await sharedStatusSourceBundle(oldInjection);
  routes = new Map(host.routes);
  const connectionUrl = [...routes.keys()].find(url => decodeURIComponent(url).endsWith('/dsh-client-connection/client.browser.js'));
  assert.ok(connectionUrl, 'use the actual ASAR browser Connection registration');
  const connectionSource = routes.get(connectionUrl)[1], definitions = [];
  new Script(connectionSource).runInNewContext({ window: { __ModuleLoader__: { load: definition => definitions.push(definition) } } });
  const connectionFactory = definitions[0].factory.toString();
  const connectionEnd = connectionFactory.lastIndexOf('return module.exports');
  assert.ok(connectionEnd >= 0 && connectionSource.includes(connectionFactory));
  const exposedConnection = connectionSource.replace(connectionFactory, () =>
    connectionFactory.slice(0, connectionEnd) + 'module.exports.fixture={createVolatile};' + connectionFactory.slice(connectionEnd));
  new Script(exposedConnection, { filename: 'shared-status-native-connection.js' });
  routes.set(connectionUrl, ['text/javascript', exposedConnection]);
  routes.set('/shared-status.js', ['text/javascript', plugin.bundle]);
  const bootRow = { id: plugin.id, url: '/shared-status.js', rev: 'shared-status-source', inject: [], external: [], immediately: false };
  routes.set('/host.js', ['text/javascript', routes.get('/host.js')[1]
    .replace('"entries":[', '"entries":[' + JSON.stringify(bootRow) + ',')
    .replace('"rev":"dsh03-fixture","entries":[', '"rev":"dsh03-fixture","entries":[' + JSON.stringify(plugin.id) + ',')]);
  browser = await chromium.launch({ executablePath: browserPath, headless: true, args: ['--no-proxy-server'] });
  page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
  await page.route('**/*', route => {
    const item = routes.get(new URL(route.request().url()).pathname);
    return item ? route.fulfill({ contentType: item[0], body: item[1] }) : route.fulfill({ status: 404, body: '' });
  });
  await page.goto('http://dsh03-shared-status.fixture/');
  try {
    await page.waitForFunction(() => window.__dsh03Ready === true, null, { timeout: 10000 });
  } catch (error) {
    throw new Error('Native shared status module boot failed: ' + errors.join(' | '), { cause: error });
  }
  await page.evaluate('window.__dsh03SharedHostBoot=' + bootSharedStatusNativeHost.toString());
  try {
    await page.evaluate(async () => { window.__dsh03SharedHost = await window.__dsh03SharedHostBoot(); });
  } catch (error) {
    throw new Error('Native shared status host setup failed; no substitute services were installed: '
      + errors.join(' | '), { cause: error });
  }
  await page.evaluate(async id => {
    await import('/shared-status.js');
    const plugin = window.fixtureModules[id];
    const style = document.createElement('style'); style.textContent = plugin.fixture.CSS_TEXT; document.head.append(style);
    document.body.dataset.dshCodexStyle = 'shared-status-fixture';
    window.__dsh03SharedEntry = await window.__dsh03Apply(window.__dsh03SharedHost.ctx, id);
  }, plugin.id);
  return { page, errors, pluginId: plugin.id };
}

// Worker-local assembly: native stores/retention, renderer, Slot owner,
// ConversationContent and subagent plugin; transcript/input values are fixtures.
async function bootSubagentPageIntegration() {
  const host = window.__dsh03SharedHost, { ctx } = host;
  window.subagentSlotErrors = [];
  ctx.slots.onEntryError((slot, entry, error, info) => window.subagentSlotErrors.push({
    slot, module: entry.module, message: error.message, abdicated: info.abdicated
  }));
  const M = window.fixtureModules, R = M.react, h = R.createElement;
  const { createSnapshotStore: source } = M['@deepseek-ai/dsh-client-store'];
  const C = M['@deepseek-ai/dsh-client-ui-conversation'].fixture;
  const absent = source(undefined), input = source({ phase: 'plain', text: '', attachmentIds: [] });
  const ids = ['fixture-parent', 'fixture-child-a', 'fixture-child-b'];
  ctx.sessions.manager.handleSessionAdded({ sessionId: ids[0], title: 'Fixture parent',
    cwd: 'D:/fixture', blank: false, running: false, updatedAt: 1 });
  const holds = [];
  let main;
  const ordinary = ctx.sessions.retain(ids[0], { source: 'fixture-ordinary', connection: false });
  holds.push(ordinary);
  const select = id => {
    const target = id === ids[0] ? id : {
      parentSessionId: ids[0], childSessionId: id,
      mode: id === ids[1] ? 'unknown' : 'one-shot'
    };
    const next = ctx.sessions.retain(target, { source: 'mainView', connection: false });
    main?.release();
    main = next;
    ctx.sessions.projectList();
  };
  // Keep native child bindings without adding them to the host summary order.
  for (const id of ids.slice(1)) holds.push(ctx.sessions.retain({
    parentSessionId: ids[0], childSessionId: id, mode: id === ids[1] ? 'unknown' : 'one-shot'
  }, { source: 'fixture', connection: false }));
  select(ids[0]);
  const sessionAdapter = { current: ctx.uiSession.current,
    bindingSource: reference => ctx.uiSession.bindingSource(reference),
    renderArea: (_binding, props) => props.children };
  ctx.slots.installScope('session-maybe', sessionAdapter);
  ctx.uiSession.provide({ hooks: ['input'], resolve: () => ({ hooks: { input } }) });
  ctx.locale.register('conversation', { en: C.en, zh: C.zh });
  const ContentProps = R.createContext(null);
  const list = { kind: 'list', scope: 'session' }, single = { kind: 'single', scope: 'session' };
  const contentDefinition = { scope: 'session-maybe', locale: 'conversation',
    children: {
      'conversation.session': single, 'conversation.composer': { kind: 'chain', scope: 'session' },
      'conversation.composer.bar': { kind: 'single', scope: 'session-maybe' },
      'conversation.input.dock': list, 'conversation.hero.frame': { kind: 'hoc', scope: 'root' },
      'conversation.hero.workspace': { kind: 'single', scope: 'root' },
      'conversation.hero.agentPreset': { kind: 'single', scope: 'session-maybe' },
      'conversation.hero.options': list
    }, slots: { views: { scope: 'session' }, widthControls: { scope: 'root' } },
    inject: () => ({ hooks: { composerBlock: absent } })
  };
  ctx.slots.registerFactory({ ...contentDefinition, name: 'conversation.content' }, function Content(props) {
    return h(ContentProps.Provider, { value: props }, h(C.ConversationContent, props));
  });
  const Level = R.createContext(0);
  ctx.slots.register({ name: 'conversation.session' }, function Transcript({ renderFactorySlot }) {
    const level = R.useContext(Level);
    const contentProps = R.useContext(ContentProps);
    return h('article', { 'data-fixture-transcript': '', style: { minHeight: 100 } },
      'Fixture transcript', level === 0 && h(Level.Provider, { value: 1 },
        h('section', { 'data-fixture-nested': '', style: { height: 200 } },
          h(C.ConversationContent, { ...contentProps, phase: 'active', variant: 'embedded', hero: false }))));
  });
  ctx.slots.register({ name: 'conversation.composer.bar' }, () => h('div', { 'data-composer-card': '' },
    h('textarea', { 'aria-label': 'Fixture draft', defaultValue: 'Preserved fixture draft' })));
  // Owner metadata comes from this plugin's real chain registration, not the DOM fixture.
  await ctx.plugin({ name: 'fixture-foreign-status', inject: ['slots'], apply(scope) {
    scope.slots.inject('conversation.composer', () => scope.slots.register({
      name: 'conversation.composer', priority: 10, select: owner => owner.session?.subagent == null ? {} : null
    }, () => h('div', { role: 'status', 'data-fixture-foreign': '' }, 'Unrelated fixture status')));
  } }).await();
  if (ctx.get('sidebarRight') === undefined) ctx.reflect.provide('sidebarRight', { openResource() {} });
  window.subagentStatusEntry = await host.native('dsh-client-ui-session-status');
  await window.__dsh03SharedScope.await();
  await host.native('dsh-client-ui-subagent');
  ctx.slots.register({ name: 'conversation.hero.frame', id: 'fixture:hero-wrapper' }, ({ children }) =>
    h('div', { 'data-fixture-hero-wrapper': '', style: { display: 'contents' } }, children));
  ctx.slots.register({ name: 'main', key: 'conversation',
    children: { 'fixture.foreign': { kind: 'single', scope: 'session' } }
  }, function FixtureMain({ renderFactorySlot, SessionProvider }) {
    return h('div', { style: { height: '100%', display: 'flex' } },
      h('section', { 'data-fixture-main': '', style: { width: '65%', display: 'flex', flexDirection: 'column' } },
        renderFactorySlot('conversation.content', { phase: 'active', variant: 'main', hero: false })),
      h(Level.Provider, { value: 1 }, h('aside', { 'data-fixture-sibling': '', style: { width: '35%' } },
        renderFactorySlot('conversation.content', { phase: 'active', variant: 'embedded', hero: false }))),
      h('aside', { 'data-fixture-ordinary': '', style: { width: 200 } },
        h(SessionProvider, { session: ordinary }, h(Level.Provider, { value: 1 },
          renderFactorySlot('conversation.content', { phase: 'active', variant: 'embedded', hero: false })) )));
  });
  const unmount = ctx.uiRenderer.mount(document.getElementById('fixture'));
  window.subagentPageFixture = {
    select, ids, snapshot: () => ctx.sessions.list.getSnapshot(),
    async unload() {
      unmount();
      await window.__dsh03SharedEntry.fiber.dispose();
      main?.release(); for (const hold of holds) hold.release();
    }
  };
}

test('subagent real page scopes read-only composer to its main content and native owner', {
  skip: modelPickerBrowserSkip,
}, async t => {
  const { page, errors } = await sharedStatusNativeBrowser(t, { subagentPage: true });
  assert.equal(await page.locator('[data-dsc-subagent-page]').count(), 0, 'no prewritten identity marker');
  await page.evaluate(bootSubagentPageIntegration);
  try { await page.locator('[data-dsc-frame]').waitFor({ state: 'attached', timeout: 3000 }); }
  catch (error) {
    throw new Error(JSON.stringify(await page.evaluate(() => ({
      slots: subagentSlotErrors, html: document.getElementById('fixture').innerHTML.slice(0, 8000),
      scope: window.__dsh03SharedScope.state,
      scopeErrors: window.__dsh03SharedScope.getErrors?.().map(String),
      statusState: window.subagentStatusEntry?.fiber.state,
      statusErrors: window.subagentStatusEntry?.fiber.getErrors?.().map(String),
      calls: window.__dsh03SharedHost.calls,
      deps: Object.fromEntries(['sessions', 'uiSession', 'uiSession.sessionStatus', 'workspaces', 'uiWorkspace', 'layout', 'shortcuts', 'remote', 'locale', 'pluginNavigation', 'modules'].map(key => [key, typeof window.__dsh03SharedHost.ctx.get(key)])),
      shell: window.__dsh03SharedHost.ctx.slots.entries('shell.overlay').map(e => ({ module: e.module, id: e.options.id }))
    }))) + errors.join(' | '), { cause: error });
  }
  await page.locator('[data-fixture-main] [data-fixture-foreign]').first().waitFor();
  assert.equal(await page.locator('[data-dsc-subagent-page]').count(), 0);
  const owned = '[data-slot="conversation.composer"][data-plugin="@deepseek-ai/dsh-client-ui-subagent"] > [role="status"]';
  const boundary = '[data-dsc-frame][data-dsc-subagent-page] [data-conversation-content][data-conversation-variant="main"] '
    + '[data-conversation-scroll]:not([data-conversation-content] [data-conversation-content] *) '
    + '> [data-composer-seat][data-conversation-region="composer"] '
    + '> [data-slot="conversation.composer"][data-plugin="@deepseek-ai/dsh-client-ui-subagent"] > [role="status"]';
  const samples = () => page.locator(owned).evaluateAll((nodes, boundary) => nodes.map(node => {
    const content = node.closest('[data-conversation-content]'), seat = node.parentElement.parentElement;
    const s = getComputedStyle(node);
    return { variant: content.dataset.conversationVariant,
      nested: !!content.closest('[data-fixture-nested]'), owner: node.parentElement.dataset.plugin,
      directSeat: seat.hasAttribute('data-composer-seat'),
      closestScroll: seat.parentElement.matches('[data-conversation-scroll]') && seat.parentElement.closest('[data-conversation-content]') === content,
      hero: !!seat.closest('[data-fixture-hero-wrapper]'), matches: node.matches(boundary),
      background: s.backgroundColor, radius: s.borderTopLeftRadius, border: s.borderTopWidth,
      shadow: s.boxShadow, strongWeight: getComputedStyle(node.querySelector('strong')).fontWeight };
  }), boundary);
  const themes = [];
  for (const theme of ['dark', 'light']) {
    await page.evaluate(theme => document.body.setAttribute('data-dsc-color-scheme', theme), theme);
    for (const index of [1, 2]) {
      const id = await page.evaluate(index => subagentPageFixture.ids[index], index);
      await page.evaluate(id => subagentPageFixture.select(id), id);
      await page.locator('[data-dsc-frame][data-dsc-subagent-page]').waitFor();
      await page.waitForFunction(id => document.querySelector('[data-conversation-variant="main"]')?.dataset.conversationSession === id, id);
      await page.locator('[data-fixture-main]').locator(owned).first().waitFor();
      const state = await page.evaluate(() => subagentPageFixture.snapshot());
      assert.equal(state.ids.includes(id), false, 'the active child really is byId-only');
      assert.equal(state.byId[id].retainedBy.mainView, 1);
      const foreign = await page.locator('[data-fixture-ordinary] [data-fixture-foreign]').evaluate(node => ({
        owner: node.parentElement.dataset.plugin, radius: getComputedStyle(node).borderTopLeftRadius,
        fallback: getComputedStyle(node.previousElementSibling).display
      }));
      themes.push({ theme, index, samples: await samples(), foreign });
    }
    await page.evaluate(() => subagentPageFixture.select(subagentPageFixture.ids[0]));
    await page.waitForFunction(() => !document.querySelector('[data-dsc-subagent-page]'));
    assert.equal(await page.locator('[data-fixture-main] textarea').first().inputValue(), 'Preserved fixture draft');
  }
  await page.evaluate(() => subagentPageFixture.unload());
  await page.waitForFunction(() => !document.querySelector('[data-dsc-frame], [data-dsc-subagent-page]')
    && !document.body.hasAttribute('data-dsh-codex-chrome'));
  t.diagnostic(JSON.stringify({ driver: 'native retention fixture, not live user clicks', themes, errors }));
  assert.deepEqual(errors, [], 'native assembly must not fail before the regression assertion');
  for (const { theme, samples: values, foreign } of themes) {
    assert.equal(values.length, 3);
    assert.ok(values.every(item => item.directSeat && item.closestScroll && item.hero));
    assert.ok(values.some(item => item.variant === 'embedded' && item.nested));
    assert.ok(values.some(item => item.variant === 'embedded' && !item.nested));
    const main = values.find(item => item.variant === 'main');
    assert.equal(main.matches, true, 'the boundary tolerates the real hero HOC');
    assert.equal(main.radius, '16px');
    assert.equal(main.background, theme === 'dark' ? 'rgb(38, 38, 38)' : 'rgb(250, 250, 250)');
    assert.equal(main.shadow, 'none');
    assert.equal(main.strongWeight, '500');
    assert.notEqual(foreign.owner, '@deepseek-ai/dsh-client-ui-subagent');
    assert.equal(foreign.fallback, 'none');
    assert.notEqual(foreign.radius, '16px', 'foreign owner must not receive the subagent skin');
    const embedded = values.filter(item => item.variant === 'embedded');
    assert.ok(embedded.every(item => !item.matches && item.background !== main.background
      && item.strongWeight !== main.strongWeight),
    'subagent page surface and typography must not leak into real embedded ConversationContent');
  }
});

test('DSH 0.3 native shared status scope activates after late availability and disposes its entries', { skip: modelPickerBrowserSkip }, async t => {
  const { page, errors, pluginId } = await sharedStatusNativeBrowser(t, {
    oldInjection: process.env.DSC_SHARED_STATUS_RED === '1',
  });
  const before = await page.evaluate(() => ({
    state: window.__dsh03SharedScope.state,
    sidebar: window.__dsh03SharedHost.ctx.slots.entries('sidebar.workspaces').filter(entry => entry.module === '@anthony/dsh-codex-style').length,
    shell: window.__dsh03SharedHost.ctx.slots.entries('shell.overlay').filter(entry => entry.options.id === 'codex-style:shell').length,
  }));
  assert.equal(before.state, 0, 'the shared scope must wait for the separate native status service');
  assert.equal(before.sidebar, 0);
  assert.equal(before.shell, 0);
  await page.evaluate(async () => {
    const host = window.__dsh03SharedHost;
    window.__dsh03StatusEntry = await host.native('dsh-client-ui-session-status');
    await window.__dsh03SharedScope.await();
  });
  await page.waitForFunction(() => window.__dsh03SharedScope.state !== 0);
  const active = await page.evaluate(() => {
    const host = window.__dsh03SharedHost, ctx = host.ctx;
    const status = ctx.uiSession.sessionStatus;
    const entries = name => ctx.slots.entries(name).map(entry => ({ id: entry.options.id, module: entry.module }));
    // Service.ctx is Cordis' caller-traced proxy, not its provider context.
    // Read provider metadata only; never fetch a service to bypass injection.
    const owner = name => Reflect.ownKeys(ctx.reflect.store).map(key => ctx.reflect.store[key])
      .filter(impl => impl?.name === name)
      .map(impl => impl.value?.ctx?.fiber?.entry?.options.name)
      .find(Boolean);
    return {
      state: window.__dsh03SharedScope.state,
      parentOwner: owner('uiSession'),
      statusOwner: owner('uiSession.sessionStatus'),
      statusClass: status.constructor.name,
      statusListeners: status.statusListeners.size,
      statusReadingReady: status.readingReady.getSnapshot(),
      nativeParent: ctx.uiSession instanceof window.fixtureModules['@deepseek-ai/dsh-client-ui-session'].fixture.UiSession,
      nativeStatus: status instanceof window.fixtureModules['@deepseek-ai/dsh-client-ui-session-status'].fixture.UiSessionStatus,
      sidebar: entries('sidebar.workspaces'), shell: entries('shell.overlay'),
      opened: [...host.opened],
      errors: window.__dsh03SharedScope.getErrors?.(),
    };
  });
  assert.equal(active.state, 2, JSON.stringify({ active, errors }));
  assert.equal(active.parentOwner, '@deepseek-ai/dsh-client-ui-session', JSON.stringify({ active, errors }));
  assert.equal(active.statusOwner, '@deepseek-ai/dsh-client-ui-session-status', JSON.stringify({ active, errors }));
  assert.equal(active.statusClass, 'UiSessionStatus');
  assert.equal(active.nativeParent, true);
  assert.equal(active.nativeStatus, true);
  assert.equal(active.statusReadingReady, true);
  assert.ok(active.statusListeners > 0, 'the real completion tracker must subscribe to native status');
  assert.ok(active.sidebar.some(entry => entry.module === pluginId), JSON.stringify(active.sidebar));
  assert.ok(active.shell.some(entry => entry.id === 'codex-style:shell' && entry.module === pluginId));
  assert.ok(active.opened.includes('sessionStatus/follow'), 'native status must consume the actual Gateway transport');
  await page.evaluate(async () => {
    window.__dsh03SharedHost.ctx.uiRenderer.mount(document.getElementById('fixture'));
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  });
  assert.equal(await page.locator('[data-dsc-frame]').count(), 1);
  assert.equal(await page.locator('[data-dsc-sidebar-column]').count(), 1);
  assert.equal(await page.locator('[data-slot="sidebar.workspaces"][data-plugin]').count() > 0, true);
  assert.equal(await page.locator('#dsc-sidebar-card.dsc-sidebar-shell .dsc-sidebar').count(), 1);
  const withdrawn = await page.evaluate(async () => {
    const host = window.__dsh03SharedHost, ctx = host.ctx;
    const status = ctx.uiSession.sessionStatus;
    await window.__dsh03StatusEntry.fiber.dispose();
    await window.__dsh03SharedScope.await();
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    return {
      state: window.__dsh03SharedScope.state,
      listeners: status.statusListeners.size,
      sidebar: ctx.slots.entries('sidebar.workspaces').filter(entry => entry.module === '@anthony/dsh-codex-style').length,
      shell: ctx.slots.entries('shell.overlay').filter(entry => entry.options.id === 'codex-style:shell').length,
      frames: document.querySelectorAll('[data-dsc-frame]').length,
      closed: [...host.closed],
    };
  });
  assert.deepEqual({ state: withdrawn.state, listeners: withdrawn.listeners, sidebar: withdrawn.sidebar, shell: withdrawn.shell, frames: withdrawn.frames },
    { state: 0, listeners: 0, sidebar: 0, shell: 0, frames: 0 });
  assert.ok(withdrawn.closed.includes('sessionStatus/follow'));
  await page.evaluate(async () => {
    window.__dsh03StatusEntry = await window.__dsh03SharedHost.native('dsh-client-ui-session-status');
    await window.__dsh03SharedScope.await();
  });
  await page.waitForFunction(() => document.querySelector('[data-dsc-frame]') !== null);
  assert.equal(await page.evaluate(() => window.__dsh03SharedScope.state), 2);
  await page.evaluate(async () => {
    await window.__dsh03SharedEntry.fiber.dispose();
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  });
  assert.equal(await page.locator('[data-dsc-frame]').count(), 0);
  assert.equal(await page.evaluate(() => window.__dsh03SharedHost.ctx.slots.entries('sidebar.workspaces').filter(entry => entry.module === '@anthony/dsh-codex-style').length), 0);
  assert.equal(await page.evaluate(() => window.__dsh03SharedHost.ctx.slots.entries('shell.overlay').filter(entry => entry.options.id === 'codex-style:shell').length), 0);
  assert.deepEqual(errors, []);
  t.diagnostic(JSON.stringify({ active, withdrawn }));
});

test('local orders preserve every workspace and member', async () => {
  const api = await loadClientExports(
    'pick: typeof reuseActiveOrders === "function" ? reuseActiveOrders : undefined');
  assert.equal(typeof api.pick,'function');
  const ids=Object.freeze(['pin','normal','offscreen','archived']);
  const prev=Object.freeze({w:ids,empty:Object.freeze([])});
  const same={w:[...ids],empty:[]};
  assert.equal(api.pick(prev,same),prev);
  for (const next of [
    {w:ids}, {w:ids,empty:[],extra:[]}, {empty:[],w:ids},
    {w:['pin','normal','archived','offscreen'],empty:[]},
    {w:['pin','renamed-id','offscreen','archived'],empty:[]},
    {w:['pin','normal','offscreen'],empty:[]}, {w:[],empty:ids}
  ]) assert.equal(api.pick(prev,next),next);
  const special=Object.fromEntries([['__proto__',['u']],['constructor',[]]]);
  assert.equal(api.pick(special,structuredClone(special)),special);
  assert.equal(api.pick(null,same),same);
});

test('local orders accept the first empty result on each sidebar mount', { skip: modelPickerBrowserSkip }, async t => {
  const { page, errors } = await archiveSettingsBrowser(t, 1, false, true);
  for (const id of ['first', 'next']) {
    await page.evaluate(id => {
      window.mountArchiveView(id);
      if (id === 'next') window.remountArchiveSidebar();
    }, id);
    await page.waitForFunction(() => window.firstOrders && window.firstOrders !== window.previousOrders);
    await page.getByRole('button', { name: '视图选项', exact: true }).click();
    await page.getByRole('menuitem', { name: '聊天排序方式', exact: true }).click();
    await page.getByRole('menuitemradio', { name: '手动排序', exact: true }).click();
    assert.equal(await page.evaluate(() => window.receivedFirstOrders), true);
  }
  assert.deepEqual(await page.evaluate(() => window.orderWrites), [['first', 'manual', {}], ['next', 'manual', {}]]);
  assert.deepEqual(errors, []);
});

test('local orders publish the last complete snapshot through the manual order menu',
  {skip:modelPickerBrowserSkip},async t=>{
    const {page,errors}=await archiveSettingsBrowser(t);
    await page.evaluate(()=>window.mountArchiveView('first'));
    for (const [title,time] of [['初始',550],['离屏改名',550],['改序',925],['再次改名',925]]) {
      await page.evaluate(async ([title,time])=>{
        window.publishOrderFixture(title,time);
        for(let i=0;i<4;i++)await new Promise(requestAnimationFrame);
      },[title,time]);
    }
    assert.equal(await page.getByText('已归档样本',{exact:true}).count(),0);
    await page.getByRole('button',{name:'视图选项',exact:true}).click();
    await page.getByRole('menuitem',{name:'聊天排序方式',exact:true}).click();
    await page.getByRole('menuitemradio',{name:'手动排序',exact:true}).click();
    assert.deepEqual(await page.evaluate(()=>window.orderWrites),[['first','manual',{
      ordered:['m6','m7','m0','m1','archived','m2','m3','m4','m5'],empty:[]
    }]]);
    assert.deepEqual(errors,[]);
  });

test('local geometry reanchors the inbox on resize without changing the sidebar shell box',
  {skip:modelPickerBrowserSkip},async t=>{
    const {page,errors}=await archiveSettingsBrowser(t,1);
    await page.setViewportSize({width:960,height:800});
    await page.emulateMedia({reducedMotion:'reduce'});
    const shell=page.locator('#dsc-sidebar-card[data-mode="docked"][data-open="true"]');
    await shell.waitFor();
    const bell=page.locator('.dsc-notification-trigger');
    const panel=page.getByRole('dialog',{name:'通知',exact:true});
    await bell.click(); await panel.waitFor();
    await page.waitForTimeout(220);
    const a=await shell.boundingBox(), top=(await panel.boundingBox()).y;
    await bell.evaluate(el=>{
      const read=el.getBoundingClientRect.bind(el);
      el.getBoundingClientRect=()=>{
        const r=read(); return new DOMRect(r.x,r.y+17,r.width,r.height);
      };
    });
    try {
      await page.evaluate(()=>window.dispatchEvent(new Event('resize')));
      await page.waitForFunction(y=>Math.abs(document.querySelector('.dsc-notification-panel')
        .getBoundingClientRect().top-y-17)<1,top,{timeout:2500});
      assert.deepEqual(await shell.boundingBox(),a);
    } finally { await bell.evaluate(el=>{delete el.getBoundingClientRect;}); }
    await page.setViewportSize({width:292,height:400});
    await page.waitForFunction(()=>{
      const r=document.querySelector('.dsc-notification-panel').getBoundingClientRect();
      return r.left>=0 && r.right<=innerWidth && r.top>=0 && r.bottom<=innerHeight;
    });
    const box=await shell.boundingBox();
    assert.ok(box.x+box.width<=292);
    await page.keyboard.press('Escape');
    await panel.waitFor({state:'detached'});
    assert.deepEqual(errors,[]);
  });

test('local title overflow preserves the pixel boundary, duration and keyboard animation',
  { skip: modelPickerBrowserSkip }, async t => {
    const { page, errors, consoleErrors, failedRequests } = await clientComponentFixture(t,
      'ThreadTitle, sidebarTitleMeasurementBus, CSS_TEXT', `
const style = document.createElement('style');
style.textContent = P.CSS_TEXT;
document.head.append(style);
P.sidebarTitleMeasurementBus.setActive(true);
const root = fixtureModules['react-dom/client'].createRoot(document.getElementById('fixture'));
root.render(h('div', { className: 'dsc-ui dsc-thread' },
  h('button', { className: 'dsc-thread-main' }, h(P.ThreadTitle, { title: 'A' }))));
window.ready = true;
`);
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    const viewport = page.locator('.dsc-thread-title');
    await viewport.evaluate(el => { el.style.flex = '0 0 100px'; });
    for (const extra of [0, 1, 2]) {
      await viewport.evaluate((el, extra) => { el.firstElementChild.style.width = `${100 + extra}px`; }, extra);
      await page.waitForFunction(extra => {
        const el = document.querySelector('.dsc-thread-title');
        return el.style.getPropertyValue('--dsc-title-shift') === `${-extra}px`;
      }, extra);
      const state = await viewport.evaluate(el => [el.firstElementChild.scrollWidth - el.clientWidth,
        el.dataset.overflow, el.style.getPropertyValue('--dsc-title-duration')]);
      assert.deepEqual(state, [extra, String(extra > 1), `${extra / 30}s`]);
    }
    await page.keyboard.press('Tab');
    assert.equal(await page.locator('.dsc-thread-main:focus-visible .dsc-thread-title-text')
      .evaluate(el => getComputedStyle(el).animationName), 'dsc-title-scroll');
    assert.deepEqual([...errors, ...consoleErrors, ...failedRequests], []);
  });

test('sidebar rows use CSS offscreen skipping while preserving 30px row geometry', { skip: modelPickerBrowserSkip }, async t => {
  const { page } = await workspaceOverlayFixture(t);
  await page.waitForSelector('.dsc-thread');
  const styles = await page.evaluate(() => {
    const thread = document.querySelector('.dsc-thread');
    const project = document.querySelector('.dsc-project');
    return {
      threadVisibility: getComputedStyle(thread).contentVisibility,
      projectVisibility: project ? getComputedStyle(project).contentVisibility : '',
      threadHeight: thread.getBoundingClientRect().height,
      threadCount: document.querySelectorAll('.dsc-thread').length,
      projectCount: document.querySelectorAll('.dsc-project').length
    };
  });
  assert.equal(styles.threadVisibility, 'auto');
  assert.equal(styles.projectVisibility, 'auto');
  assert.equal(styles.threadHeight, 30);
  assert.ok(styles.threadCount > 0, 'CSS skipping must not unmount rows');
  assert.ok(styles.projectCount > 0, 'project rows must be present for CSS verification');
});

test('subagent main view resolves byId-only children without guessing during handoff', async () => {
  const { currentMainSessionId, isSubagentMainSession } = await loadClientExports(
    'currentMainSessionId, isSubagentMainSession');
  const state = { ids: ['parent'], byId: {
    parent: { id: 'parent', retainedBy: {} },
    child: { id: 'child', origin: 'subagent', retainedBy: { mainView: 1 } }
  } };
  const service = { subagentAddress: id => id === 'child' ? { childSessionId: id } : undefined };
  assert.equal(currentMainSessionId(state), 'child');
  assert.equal(isSubagentMainSession(state, service), true);
  assert.equal(currentMainSessionId({ ids: [], byId: {} }), null, 'no retained main session is ambiguous');
  assert.equal(isSubagentMainSession({ ids: [], byId: {} }, service), false);
  const both = { ...state, byId: { ...state.byId,
    parent: { id: 'parent', retainedBy: { mainView: 1 } } } };
  assert.equal(currentMainSessionId(both), null);
  assert.equal(isSubagentMainSession(both, service), false);
  const twoChildren = { ids: ['parent'], byId: {
    childA: { id: 'childA', origin: 'subagent', retainedBy: { mainView: 1 } },
    childB: { id: 'childB', origin: 'subagent', retainedBy: { mainView: 1 } }
  } };
  assert.equal(currentMainSessionId(twoChildren), null, 'two retained children are ambiguous');
  const ordinary = { ids: ['ordinary'], byId: {
    ordinary: { id: 'ordinary', origin: 'main', retainedBy: { mainView: 1 } }
  } };
  assert.equal(currentMainSessionId(ordinary), 'ordinary');
  assert.equal(isSubagentMainSession(ordinary, service), false, 'ordinary origin is not guessed as subagent');
  const noAddress = { ids: ['child'], byId: {
    child: { id: 'child', origin: 'subagent', retainedBy: { mainView: 1 } }
  } };
  assert.equal(currentMainSessionId(noAddress), 'child');
  assert.equal(isSubagentMainSession(noAddress, { subagentAddress: () => undefined }), false,
    'origin alone cannot establish subagent identity');
  const inherited = Object.create({ ghost: { id: 'ghost', retainedBy: { mainView: 1 } } });
  inherited.child = state.byId.child;
  assert.equal(currentMainSessionId({ ids: [], byId: inherited }), 'child', 'inherited keys are ignored');
});

test('subagent page projection notifies only when the unique main session changes identity', async () => {
  const exports = await loadClientExports('createDerivedSource: createDerivedSource, isSubagentMainSession: isSubagentMainSession');
  const listeners = new Set();
  let snapshot = { ids: ['main', 'child'], byId: {
    main: { id: 'main', origin: 'main', title: 'Main', retainedBy: { mainView: 1 } },
    child: { id: 'child', origin: 'subagent', title: 'Child' }
  } };
  const source = {
    getSnapshot: () => snapshot,
    subscribe(listener) { listeners.add(listener); return () => listeners.delete(listener); }
  };
  const sessionsService = { subagentAddress: id => id === 'child' ? { childSessionId: id } : undefined };
  const derived = exports.createDerivedSource(source, state => exports.isSubagentMainSession(state, sessionsService), Object.is);
  const seen = [];
  const off = derived.subscribe(() => seen.push(derived.getSnapshot()));
  assert.equal(derived.getSnapshot(), false, 'an ordinary main session is not scoped as a subagent page');
  assert.equal(listeners.size, 1);
  snapshot = { ...snapshot, byId: { ...snapshot.byId, main: { ...snapshot.byId.main, title: 'Renamed', updatedAt: 2 } } };
  for (const listener of [...listeners]) listener();
  assert.deepEqual(seen, [], 'unrelated snapshot updates do not notify the shell');
  snapshot = { ...snapshot, byId: { ...snapshot.byId, main: { ...snapshot.byId.main, retainedBy: { mainView: 0 } }, child: { ...snapshot.byId.child, retainedBy: { mainView: 1 } } } };
  for (const listener of [...listeners]) listener();
  assert.deepEqual(seen, [true], 'switching the unique main view to a child notifies once');
  snapshot = { ...snapshot, byId: { ...snapshot.byId, child: { ...snapshot.byId.child, title: 'Child updated', updatedAt: 3 } } };
  for (const listener of [...listeners]) listener();
  assert.deepEqual(seen, [true], 'child updates without an identity change do not notify again');
  assert.equal(listeners.size, 1, 'the derived source keeps one upstream subscription');
  snapshot = { ...snapshot, byId: { ...snapshot.byId, child: { ...snapshot.byId.child, retainedBy: { mainView: 0 } }, main: { ...snapshot.byId.main, retainedBy: { mainView: 1 } } } };
  for (const listener of [...listeners]) listener();
  assert.deepEqual(seen, [true, false], 'switching back publishes false');
  off();
  assert.equal(listeners.size, 0, 'unsubscribing releases the upstream listener');
});

test('subagent workspace consumers resolve byId-only sessions and hide ambiguity', async () => {
  const { pickSessionWorkspace } = await loadClientExports('pickSessionWorkspace');
  const workspaces = { items: [{ workspaceId: 'w', title: 'Workspace', path: 'C:/repo', sessionIds: ['child'] }] };
  const byIdOnly = { ids: ['parent'], byId: {
    parent: { id: 'parent', cwd: 'C:/other', retainedBy: {} },
    child: { id: 'child', cwd: 'C:/repo/project', retainedBy: { mainView: 1 } }
  } };
  assert.equal(pickSessionWorkspace(byIdOnly, workspaces)?.workspaceId, 'w');
  const ambiguous = { ...byIdOnly, byId: {
    ...byIdOnly.byId,
    parent: { ...byIdOnly.byId.parent, retainedBy: { mainView: 1 } }
  } };
  assert.equal(pickSessionWorkspace(ambiguous, workspaces), null);
  const twoChildren = { ids: ['parent'], byId: {
    childA: { id: 'childA', cwd: 'C:/repo/project', retainedBy: { mainView: 1 } },
    childB: { id: 'childB', cwd: 'C:/repo/project', retainedBy: { mainView: 1 } }
  } };
  assert.equal(pickSessionWorkspace(twoChildren, workspaces), null);
});

test('brand and subagent controls compute plugin styles without touching ordinary controls', {
  skip: !chromium || !browserPath ? 'Playwright/Chromium unavailable' : false,
}, async t => {
  const styles = await loadClientExports('CSS_TEXT: CSS_TEXT, HEADER_CSS_TEXT: HEADER_CSS_TEXT, BRAND_LOGO_SVG: BRAND_LOGO_SVG');
  const browser = await chromium.launch({ executablePath: browserPath, headless: true });
  t.after(() => browser.close());
  const page = await browser.newPage({ viewport: { width: 980, height: 680 } });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setContent(`<style>body{margin:0} ${styles.CSS_TEXT}\n${styles.HEADER_CSS_TEXT}</style>
    <body data-dsh-codex-style="test" data-dsh-codex-chrome="test" data-dsc-codex-header data-dsc-color-scheme="dark">
      <div class="dsc-sidebar"><div class="dsc-sidebar__header"><div class="dsc-brand"><span class="dsc-brand-logo" aria-hidden="true">${styles.BRAND_LOGO_SVG}</span></div><div class="dsc-sidebar__header-actions"><button class="dsc-icon-button">N</button></div></div></div>
      <div data-dsc-frame data-dsc-subagent-page><header data-dsc-conversation-header>
        <nav data-dsc-header-navigation>
          <span><button id="ancestor" data-subagent-action><span>Ancestor</span></button></span>
          <span data-dsc-header-title><div data-subagent-action><button id="current" aria-haspopup="dialog"><span>Child title</span><svg width="12" height="12"></svg></button></div></span>
        </nav>
      </header><div data-conversation-content data-conversation-variant="main"><div data-conversation-scroll>
        <div data-composer-seat data-conversation-region="composer">
          <div data-slot="conversation.composer" data-plugin="@deepseek-ai/dsh-client-ui-subagent"><div data-chain-overlay-fallback style="display:none"><div data-composer-card>Normal fallback</div></div>
          <div id="readonly" role="status"><strong>Read only</strong><span>Reason</span></div></div>
        </div>
      </div></div>
      </div></div>
      <div data-subagent-panel role="dialog"><div role="treeitem"><button id="menu-row">Child row</button></div></div>
    </body>`);
  const read = () => page.evaluate(() => {
    const style = selector => getComputedStyle(document.querySelector(selector));
    const logo = style('.dsc-brand-logo'), svg = style('.dsc-brand-logo > svg');
    const current = style('#current'), ancestor = style('#ancestor'), readonly = style('#readonly');
    const menu = style('[data-subagent-panel]'), row = style('#menu-row');
    return {
      logoHeight: svg.height, logoWidth: svg.width, logoColor: logo.getPropertyValue('--harness-logo-foreground').trim(),
      logoChip: logo.getPropertyValue('--harness-logo-chip-text').trim(), images: document.querySelectorAll('.dsc-brand img').length,
      currentWeight: current.fontWeight, currentColor: current.color, ancestorWeight: ancestor.fontWeight,
      readonlyBackground: readonly.backgroundColor, readonlyRadius: readonly.borderTopLeftRadius, readonlyBorder: readonly.borderTopWidth,
      fallbackRadius: style('[data-composer-card]').borderTopLeftRadius,
      menuBackground: menu.backgroundColor, menuRadius: menu.borderTopLeftRadius, rowRadius: row.borderTopLeftRadius
    };
  });
  assert.deepEqual(await read(), {
    logoHeight: '24px', logoWidth: '187px', logoColor: '#F9FAFB', logoChip: '#353638', images: 0,
    currentWeight: '600', currentColor: 'rgb(223, 223, 223)', ancestorWeight: '400',
    readonlyBackground: 'rgb(38, 38, 38)', readonlyRadius: '16px', readonlyBorder: '1px', fallbackRadius: '0px',
    menuBackground: 'rgb(45, 45, 45)', menuRadius: '20px', rowRadius: '8px'
  });
  await page.evaluate(() => document.body.setAttribute('data-dsc-color-scheme', 'light'));
  assert.deepEqual(await page.evaluate(() => {
    const logo = getComputedStyle(document.querySelector('.dsc-brand-logo'));
    return { current: getComputedStyle(document.querySelector('#current')).color,
      logoColor: logo.getPropertyValue('--harness-logo-foreground').trim(), logoChip: logo.getPropertyValue('--harness-logo-chip-text').trim() };
  }), { current: 'rgb(48, 48, 48)', logoColor: '#303030', logoChip: '#fff' });
});
