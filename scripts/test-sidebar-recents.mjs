import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { Script } from 'node:vm';

const settle = () => new Promise(resolve => setTimeout(resolve, 0));

// Exercise the shipped WorkspaceTree and its row callbacks, with synchronous stores/hooks.
// Browser layout and effects are checked separately; this fixture owns no host data.
async function fixture(input) {
  const treeStates = [], settingsStates = [], archiveReaderStates = [];
  let states = treeStates, cursor = 0, effectCursor = 0, plugin;
  const clock = { now: input?.now ?? 604_800_100 };
  const timers = new Map(); let timerSequence = 0;
  const setTimeout = (fn, delay = 0) => {
    const id = ++timerSequence;
    timers.set(id, { at: clock.now + Math.max(0, Number(delay) || 0), fn });
    return id;
  };
  const clearTimeout = id => { timers.delete(id); };
  const advance = ms => {
    const target = clock.now + Math.max(0, Number(ms) || 0);
    for (let count = 0; count < 10000; count++) {
      let dueId, due;
      for (const [id, timer] of timers) if (timer.at <= target && (!due || timer.at < due.at)) { dueId = id; due = timer; }
      if (!due) { clock.now = target; return; }
      timers.delete(dueId); clock.now = due.at;
      due.fn();
    }
    throw new Error('fixture timers did not settle');
  };
  const RealDate = Date;
  class FakeDate extends RealDate {
    constructor(...args) { super(...(args.length ? args : [clock.now])); }
    static now() { return clock.now; }
  }
  const listeners = { window: new Map(), document: new Map() };
  const addListener = (scope, type, fn) => {
    const bucket = listeners[scope]; if (!bucket.has(type)) bucket.set(type, new Set());
    bucket.get(type).add(fn);
  };
  const removeListener = (scope, type, fn) => { listeners[scope].get(type)?.delete(fn); };
  const listenerCount = () => [...listeners.window.values(), ...listeners.document.values()]
    .reduce((sum, entries) => sum + entries.size, 0);
  const windowObject = {
    __ModuleLoader__: { load: definition => {
      plugin = definition.factory(name => {
        if (name === 'react') return React;
        if (name === '@deepseek-ai/dsh-client-store') return { createSnapshotStore: store };
        if (name === '@deepseek-ai/dsh-client-ui-primitives') return { Switch, ...(input?.archivePrimitives ?? { useModalLayer() {}, Toast() {} }) };
        return {};
      });
    } },
    addEventListener(type, fn) { addListener('window', type, fn); },
    removeEventListener(type, fn) { removeListener('window', type, fn); }
  };
  const documentObject = input?.document ?? { activeElement: null };
  documentObject.visibilityState ??= 'visible';
  documentObject.addEventListener ??= function (type, fn) { addListener('document', type, fn); };
  documentObject.removeEventListener ??= function (type, fn) { removeListener('document', type, fn); };
  const effects = new Map();
  const runEffect = kind => (fn, deps) => {
    const key = kind + ':' + effectCursor++;
    const previous = effects.get(key);
    const same = previous && deps && previous.deps
      && deps.length === previous.deps.length && deps.every((value, index) => Object.is(value, previous.deps[index]));
    if (same) return;
    previous?.cleanup?.();
    const cleanup = fn();
    effects.set(key, { deps, cleanup: typeof cleanup === 'function' ? cleanup : undefined });
  };
  const Switch = 'fixture-native-switch';
  const store = value => {
    const listenerSet = new Set();
    return { getSnapshot: () => value, subscribe(fn) { listenerSet.add(fn); return () => listenerSet.delete(fn); },
      set(next) { value = next; for (const listener of [...listenerSet]) listener(); } };
  };
  const React = {
    Component: class {}, Fragment: 'fragment',
    createElement: (type, props, ...children) => ({ type, props: props || {}, children: children.flat(Infinity) }),
    useState(initial) { const index = cursor++; if (!(index in states)) states[index] = typeof initial === 'function' ? initial() : initial; return [states[index], next => { states[index] = typeof next === 'function' ? next(states[index]) : next; }]; },
    useMemo: fn => fn(), useCallback: fn => fn,
    useRef(current) { const index = cursor++; return states[index] ??= { current }; },
    useEffect: runEffect('effect'), useLayoutEffect: runEffect('layout'),
    useSyncExternalStore: (_, snapshot) => snapshot(), useId: () => 'fixture'
  };
  const bundle = (await readFile(process.env.DSH_RECENTS_BUNDLE || new URL('../lib/client.js', import.meta.url), 'utf8'))
    .replace('    return module.exports;', `
      module.exports.fixture = { makeWorkspaceTree, ErrorLine, createArchiveNotice, createArchiveFlow,
        ArchiveSettingsSection: typeof ArchiveSettingsSection === 'function' ? ArchiveSettingsSection : undefined,
        useWorkspaceView,
        useArchiveVisibility: typeof useArchiveVisibility === 'function' ? useArchiveVisibility : undefined,
        searchWindowProjection: typeof searchWindowProjection === 'function' ? searchWindowProjection : undefined,
        createSidebarProjectionCache: typeof createSidebarProjectionCache === 'function' ? createSidebarProjectionCache : undefined
      }; return module.exports;
    `);
  new Script(bundle).runInNewContext({ window: windowObject, document: documentObject, Date: FakeDate,
    __DSH_DIRECTORY_PICKER__: input?.desktop, clearTimeout, setTimeout, console });
  const sessions = input?.sessions ?? [
    { id: 'a', title: 'Alpha', updatedAt: 100, retainedBy: { mainView: 1 } },
    { id: 'b', title: 'Beta', updatedAt: 300 },
    { id: 'p', title: 'Pinned', updatedAt: 200 },
    { id: 'archived', title: 'Archived', updatedAt: 400 },
    { id: 'blank', blank: true, updatedAt: 600 },
    { id: 'child', origin: 'subagent', updatedAt: 500 }
  ];
  const catalog = store({ phase: 'ready', ids: sessions.map(s => s.id), byId: Object.fromEntries(sessions.map(s => [s.id, s])) });
  const workspaces = store(input?.workspaces ?? { items: [
    { workspaceId: 'one', title: 'Project one', sessionIds: ['a', 'p', 'archived', 'blank', 'child'] },
    { workspaceId: 'two', title: 'Project two', sessionIds: ['b', 'a'] }
  ], archivedSessionIds: ['archived'], pinnedSessionIds: ['p'] });
  const opened = [], status = store(new Map()), completions = store(new Set()),
    inserted = [], sessionInserted = [], sessionOrders = [], activeOrders = [];
  const view = {
    groupBy: 'workspace',
    orderBy: 'updated',
    groupExpansion: {},
    sessionOrderByAccount: {},
    archivedFilter: 'default'
  };
  const viewSource = store(view), archiveFallback = store(undefined);
  const archiveWrites = [], archiveCalls = [];
  let archiveError;
  const viewActions = {
    setGroupBy(mode) { view.groupBy = mode; },
    setOrderBy(mode, initialOrders = {}) {
      view.sessionOrderByAccount = mode === 'manual'
        ? Object.fromEntries(Object.entries(initialOrders).map(([key, order]) => [key, [...order]]))
        : {};
      view.orderBy = mode;
    },
    setArchivedFilter(mode) {
      if (archiveError) throw archiveError;
      archiveWrites.push(mode);
      view.archivedFilter = mode;
      viewSource.set({ ...view });
    },
    setSessionOrder(accountKey, order, initialOrders = {}) {
      view.sessionOrderByAccount = Object.fromEntries(
        Object.entries(initialOrders).map(([key, entries]) => [key, [...entries]])
      );
      view.orderBy = 'manual';
      view.sessionOrderByAccount[accountKey] = [...order];
    }
  };
  const viewStore = {
    ...viewSource,
    actions: input?.legacyView ? { ...viewActions, setArchivedFilter: undefined } : viewActions
  };
  const native = {
    options: {}, locale: 'workspace',
    children: { 'sidebar.workspaces.directoryFlow': { kind: 'single', scope: 'root' } },
    store: { create: () => viewStore }
  };
  const ctx = { sessions: { list: catalog }, workspaces: { list: workspaces },
    uiSession: { sessionStatus: status }, layout: { panelInfo: store({ activePanelId: null }) },
    modules: input?.modules, slots: {
      entries: name => name === 'sidebar.workspaces' && input?.nativeView !== false ? [native] : [],
      subscribe: () => () => {}, getVersion: () => 0
    },
    uiWorkspace: {
      openSession: id => opened.push(id),
      archiveSession: id => archiveCalls.push(['archive', id]),
      unarchiveSession: id => archiveCalls.push(['unarchive', id]),
      ...input?.uiWorkspace
    } };
  ctx.workspaces.create = input?.createWorkspace;
  ctx.workspaces.insertBefore = input?.insertBefore ?? (async (workspaceId, beforeWorkspaceId) => {
    inserted.push([workspaceId, beforeWorkspaceId]);
  });
  ctx.workspaces.insertSessionBefore = input?.insertSessionBefore ?? (async (workspaceId, sessionId, beforeSessionId) => {
    sessionInserted.push([workspaceId, sessionId, beforeSessionId]);
  });
  const onSessionOrder = (accountKey, order, initialOrders = {}) => {
    sessionOrders.push([
      accountKey,
      [...order],
      Object.keys(initialOrders).sort()
    ]);
    viewActions.setSessionOrder(accountKey, order, initialOrders);
  };
  const onActiveOrders = orders => {
    activeOrders.push(Object.fromEntries(
      Object.entries(orders).map(([key, order]) => [key, [...order]])
    ));
  };
  const { ArchiveSettingsSection, useWorkspaceView, useArchiveVisibility, ErrorLine,
    makeWorkspaceTree, createArchiveNotice, createArchiveFlow, searchWindowProjection,
    createSidebarProjectionCache } = plugin.fixture;
  const notice = createArchiveNotice(id => ctx.uiWorkspace.unarchiveSession(id));
  const archive = createArchiveFlow(ctx, notice);
  const Tree = makeWorkspaceTree(ctx, completions, archive);
  const render = (props = {}) => {
    states = treeStates; cursor = 0; effectCursor = 0;
    return Tree({ onSessionOrder, onActiveOrders, archivedFilter: (props.view ?? view).archivedFilter, ...props });
  };
  const unmount = () => {
    for (const effect of [...effects.values()].reverse()) effect.cleanup?.();
    effects.clear();
  };
  const renderSettings = () => {
    assert.equal(typeof ArchiveSettingsSection, 'function', 'the archive settings entry is implemented');
    states = settingsStates; cursor = 0;
    return ArchiveSettingsSection({ ctx, archiveFallback });
  };
  return {
    archive, notice, searchWindowProjection, createSidebarProjectionCache,
    catalog, workspaces, opened, status, completions, inserted, sessionInserted,
    sessionOrders, activeOrders, view, viewActions, archiveWrites, archiveCalls, render, unmount,
    clock, advance, document: documentObject,
    timerCount: () => timers.size, listenerCount,
    setVisibility: state => {
      documentObject.visibilityState = state;
      for (const fn of [...(listeners.document.get('visibilitychange') ?? [])]) fn();
    },
    focusWindow: () => { for (const fn of [...(listeners.window.get('focus') ?? [])]) fn(); },
    setArchiveError: error => { archiveError = error; },
    renderArchiveSwitch: () => all(renderSettings(), node => node.type === Switch)[0],
    renderArchiveError: () => all(renderSettings(), node => node.type === ErrorLine)[0].props.text,
    renderArchiveTree(props = {}) {
      states = archiveReaderStates; cursor = 0;
      const workspaceView = useWorkspaceView(ctx);
      const { mode: archivedFilter } = useArchiveVisibility(workspaceView, archiveFallback);
      return render({ view: workspaceView.snapshot, archivedFilter, ...props });
    }
  };
}
function all(node, predicate) {
  if (!node || typeof node !== 'object') return [];
  if (node.type?.name === 'SessionRowStatus') {
    const { source, sessionId, render } = node.props;
    node = render(source.getSnapshot().get(sessionId));
  }
  let children = node.children;
  // Search the settled fold state and leave transition timing to the browser fixture.
  if (typeof children[0] === 'function' && typeof node.props.open === 'boolean') {
    children = node.props.open ? [children[0]()] : [];
  }
  return [...(predicate(node) ? [node] : []), ...children.flatMap(child => all(child, predicate))];
}
const rows = node => all(node, n => n.props.className?.split(' ').includes('dsc-thread'));
const ids = node => rows(node).map(n => n.props.key);
const byClass = name => node => node.props.className?.split(' ').includes(name);
const treeProjects = tree => all(tree, byClass('dsc-project-list'))[0];
const treeScroll = tree => all(tree, byClass('dsc-tree-scroll'))[0];
const treeSection = (tree, name) => all(tree, n =>
  n.type === 'section' && n.props['data-dsc-sidebar-section'] === name)[0];
const treeTools = tree => all(tree, byClass('dsc-tree-tools'))[0];
const treeActions = tree => all(treeTools(tree), byClass('dsc-tree-actions'))[0];
const project = (tree, id) => all(treeProjects(tree), n => n.type === 'section' && n.props.key === id)[0];
const projectIds = tree => all(treeProjects(tree), n => n.type === 'section').map(n => n.props.key);
const moreButton = (node, scope, text = '展开显示') => all(node, n => n.type === 'button' &&
  n.props['data-dsc-sidebar-more'] === scope && n.children.includes(text))[0];
const openProject = (tree, id) => {
  const button = all(project(tree, id), byClass('dsc-project-main'))[0];
  assert.ok(button, `project ${id} exists`);
  if (!button.props['aria-expanded']) button.props.onClick();
};
const recent = tree => all(tree, byClass('dsc-recent-list'))[0];
const addButton = tree => all(tree, node => node.props.title === '添加工作区')[0];

const archiveRefusal = (id, activity = [{ kind: 'subagent', items: [{ id: 'child' }] }]) =>
  Object.assign(new Error('workspace session archive failed'), {
    name: 'WorkspaceArchiveError',
    rpcError: { code: 'workspace/session-active', details: { sessionId: id, activity } }
  });
const archiveButton = (tree, id, label = '归档聊天') => all(
  rows(tree).find(n => n.props.key === id), n => n.props.label === label
)[0];
const archiveErrors = tree =>
  all(tree, n => n.type?.name === 'ErrorLine').map(n => n.props.text).filter(Boolean);

test('archive: active subagent without a spinner waits for consent', async () => {
  const calls = [];
  const f = await fixture({ uiWorkspace: { async archiveSession(...args) {
    calls.push(args);
    throw archiveRefusal('a');
  } } });
  await archiveButton(f.render(), 'a').props.onClick();
  await settle();
  assert.deepEqual(calls, [['a']]);
  assert.deepEqual(archiveErrors(f.render()), [], 'active refusal must not reach sidebar error');
  assert.equal(f.archive.confirmation.getSnapshot().sessionId, 'a');
  assert.equal(f.archive.confirmation.getSnapshot().activity[0].kind, 'subagent');
  assert.equal(f.notice.store.getSnapshot(), null);
});

test('archive: consent closes before exactly one retry; undo uses the same id', async () => {
  const calls = [], restored = [];
  let resolveRetry;
  const f = await fixture({ uiWorkspace: {
    archiveSession(id, options) {
      calls.push([id, options?.stopActivity === true]);
      if (!options) return Promise.reject(archiveRefusal(id));
      assert.equal(f.archive.confirmation.getSnapshot(), null);
      return new Promise(resolve => { resolveRetry = resolve; });
    },
    async unarchiveSession(id) { restored.push(id); }
  } });
  await archiveButton(f.render(), 'a').props.onClick();
  const request = f.archive.confirmation.getSnapshot();
  await f.archive.request('b', []);
  assert.equal(f.archive.confirmation.getSnapshot(), request);
  const submitted = f.archive.confirm(request);
  await f.archive.confirm(request);
  assert.deepEqual(calls, [['a', false], ['a', true]]);
  assert.equal(f.notice.store.getSnapshot(), null);
  resolveRetry();
  await submitted;
  const item = f.notice.store.getSnapshot();
  assert.equal(item.sessionId, 'a');
  await f.notice.undo(item.id);
  assert.deepEqual(restored, ['a']);
});

for (const result of [undefined, { ok: true }]) {
  test('archive: quiet success needs no consent (' + (result ? 'legacy' : 'void') + ')', async () => {
    const calls = [], restored = [];
    const f = await fixture({ uiWorkspace: {
      async archiveSession(...args) {
        calls.push(args);
        const ws = f.workspaces.getSnapshot();
        f.workspaces.set({ ...ws, archivedSessionIds: [...ws.archivedSessionIds, args[0]] });
        return result;
      },
      async unarchiveSession(id) {
        restored.push(id);
        const ws = f.workspaces.getSnapshot();
        f.workspaces.set({ ...ws, archivedSessionIds: ws.archivedSessionIds.filter(value => value !== id) });
      }
    } });
    await archiveButton(f.render(), 'a').props.onClick();
    assert.deepEqual(calls, [['a']]);
    assert.equal(f.archive.confirmation.getSnapshot(), null);
    assert.equal(f.archive.failure.getSnapshot(), null);
    assert.equal(ids(f.render()).includes('a'), false);
    const notice = f.notice.store.getSnapshot();
    assert.equal(notice.sessionId, 'a');
    await f.notice.undo(notice.id);
    assert.deepEqual(restored, ['a']);
    assert.equal(ids(f.render()).includes('a'), true);
  });
}

for (const kind of ['turn', 'subagent', 'job', 'schedule', 'extension']) {
  test('archive: cancel legacy ' + kind + ' refusal without retry', async () => {
    const calls = [], activity = [{ kind }];
    const f = await fixture({ uiWorkspace: { async archiveSession(...args) {
      calls.push(args);
      return { ok: false, error: archiveRefusal('a', activity).rpcError };
    } } });
    await archiveButton(f.render(), 'a').props.onClick();
    const request = f.archive.confirmation.getSnapshot();
    assert.equal(request.sessionId, 'a');
    assert.deepEqual(request.activity, activity);
    f.archive.cancel(request);
    await f.archive.confirm(request);
    assert.deepEqual(calls, [['a']]);
    assert.equal(f.archive.confirmation.getSnapshot(), null);
    assert.equal(f.archive.failure.getSnapshot(), null);
    assert.equal(f.notice.store.getSnapshot(), null);
  });
}

const archiveFailures = [
  ['wrong id', () => { throw archiveRefusal('b'); }, /无法确认此会话/],
  ['missing activity', () => { throw { code: 'workspace/session-active', details: { sessionId: 'a' } }; }, /无法确认此会话/],
  ['empty activity', () => { throw archiveRefusal('a', []); }, /无法确认此会话/],
  ['invalid activity', () => { throw archiveRefusal('a', [null]); }, /无法确认此会话/],
  ['text only', () => { throw new Error('workspace/session-active in plain text'); }, /in plain text/],
  ['old host primitives', () => { throw archiveRefusal('a'); }, /当前宿主不支持/, {}],
  ['missing session', () => { throw Object.assign(new Error('session not found'), { code: 'session/not-found' }); }, /session not found/],
  ['permission failure', () => ({ ok: false, error: new Error('access denied') }), /access denied/],
  ['network failure', () => { throw new Error('transport disconnected'); }, /transport disconnected/],
  ['missing legacy error', () => ({ ok: false }), /归档失败/]
];
for (const [name, respond, errorText, archivePrimitives] of archiveFailures) {
  test('archive: no consent or retry for ' + name, async () => {
    const calls = [];
    const f = await fixture({ archivePrimitives, uiWorkspace: { async archiveSession(...args) {
      calls.push(args);
      return respond();
    } } });
    await archiveButton(f.render(), 'a').props.onClick();
    assert.match(archiveErrors(f.render())[0], errorText);
    assert.deepEqual(calls, [['a']]);
    assert.equal(f.archive.confirmation.getSnapshot(), null);
    assert.equal(f.archive.failure.getSnapshot(), null);
    assert.equal(f.notice.store.getSnapshot(), null);
  });
}

test('archive: keyboard context entry keeps the original row and uses the same confirmation', async () => {
  const calls = [];
  const document = { activeElement: null, addEventListener() {}, removeEventListener() {} };
  const rowElement = {
    contains: node => node === target,
    querySelector: () => mainButton
  };
  const mainButton = { isConnected: true };
  const target = {
    isConnected: true,
    closest: selector => selector === 'button' ? target : selector === '.dsc-thread' ? rowElement : null,
    getBoundingClientRect: () => ({ left: 0, bottom: 24 }),
    focus() { document.activeElement = this; }
  };
  const f = await fixture({ document, uiWorkspace: { async archiveSession(...args) {
    calls.push(args);
    throw archiveRefusal(args[0]);
  } } });
  const row = rows(f.render()).find(node => node.props.key === 'b');
  row.props.onKeyDown({
    key: 'F10', shiftKey: true, target, currentTarget: rowElement,
    preventDefault() {}, stopPropagation() {}
  });
  const menu = all(f.render(), node => node.props.label === '对话菜单')[0];
  await all(menu, node => node.props.title === '归档')[0].props.onClick();
  await settle();
  assert.equal(all(f.render(), node => node.props.label === '对话菜单').length, 0);
  assert.deepEqual(calls, [['b']]);
  const pending = f.archive.confirmation.getSnapshot();
  assert.equal(pending.sessionId, 'b');
  assert.equal(pending.focusTargets[0], target);
  assert.equal(pending.focusTargets[1], mainButton);
  assert.equal(document.activeElement, target, 'closing the menu returns focus to its trigger');
  assert.equal(f.notice.store.getSnapshot(), null);
});

for (const retry of ['reject', 'legacy active refusal']) {
  test('archive: confirmation failure does not replace the previous undo (' + retry + ')', async () => {
    const calls = [];
    const f = await fixture({ uiWorkspace: { async archiveSession(...args) {
      calls.push([args[0], args[1]?.stopActivity]);
      if (!args[1] || retry === 'reject') throw archiveRefusal(args[0]);
      return { ok: false, error: archiveRefusal(args[0]).rpcError };
    } } });
    f.notice.show('previous');
    const previous = f.notice.store.getSnapshot();
    await archiveButton(f.render(), 'a').props.onClick();
    const request = f.archive.confirmation.getSnapshot();
    await f.archive.confirm(request);
    assert.deepEqual(calls, [['a', undefined], ['a', true]]);
    assert.equal(f.archive.confirmation.getSnapshot(), null);
    assert.equal(f.archive.failure.getSnapshot()?.id, request.id);
    assert.equal(f.notice.store.getSnapshot(), previous);
    f.archive.clearFailure(request.id + 1);
    assert.equal(f.archive.failure.getSnapshot()?.id, request.id);
    f.archive.clearFailure(request.id);
    assert.equal(f.archive.failure.getSnapshot(), null);
  });
}

for (const state of ['work finished', 'new work', 'already archived']) {
  test('archive: confirmation uses the host snapshot when ' + state, async () => {
    const calls = [];
    const f = await fixture({ uiWorkspace: { async archiveSession(id, ...options) {
      calls.push([id, options[0]?.stopActivity]);
      if (!options.length) throw archiveRefusal(id);
    } } });
    f.status.set(new Map([['a', { running: true }]]));
    await archiveButton(f.render(), 'a').props.onClick();
    const request = f.archive.confirmation.getSnapshot();
    if (state === 'work finished') f.status.set(new Map());
    if (state === 'new work') f.status.set(new Map([['a', { pendingInteraction: true }]]));
    if (state === 'already archived') {
      const ws = f.workspaces.getSnapshot();
      f.workspaces.set({ ...ws, archivedSessionIds: [...ws.archivedSessionIds, 'a'] });
    }
    await f.archive.confirm(request);
    assert.deepEqual(calls, state === 'already archived' ? [['a', undefined]] : [['a', undefined], ['a', true]]);
    assert.equal(f.archive.confirmation.getSnapshot(), null);
    assert.equal(f.archive.failure.getSnapshot(), null);
    assert.equal(f.notice.store.getSnapshot()?.sessionId, state === 'already archived' ? undefined : 'a');
  });
}

for (const stage of ['request', 'retry']) {
  for (const action of ['reset', 'dispose']) {
    for (const late of ['resolve', 'reject']) {
      test('archive: ' + action + ' discards late ' + stage + ' ' + late, async () => {
        const calls = [];
        let reply;
        const f = await fixture({ uiWorkspace: { async archiveSession(id, options) {
          calls.push([id, options?.stopActivity === true]);
          if (id === 'b') throw archiveRefusal(id);
          if (stage === 'retry' && !options) throw archiveRefusal(id);
          return new Promise((resolve, reject) => { reply = () => late === 'resolve' ? resolve() : reject(archiveRefusal(id)); });
        } } });
        let pending = archiveButton(f.render(), 'a').props.onClick();
        if (stage === 'retry') {
          await pending;
          pending = f.archive.confirm(f.archive.confirmation.getSnapshot());
        }
        f.archive[action]();
        await f.archive.request('b', []);
        const latest = f.archive.confirmation.getSnapshot();
        assert.equal(latest?.sessionId, action === 'reset' ? 'b' : undefined);
        reply();
        await pending;
        await settle();
        assert.deepEqual(calls, [
          ['a', false], ...(stage === 'retry' ? [['a', true]] : []), ...(action === 'reset' ? [['b', false]] : [])
        ]);
        assert.equal(f.archive.confirmation.getSnapshot(), latest);
        assert.equal(f.archive.failure.getSnapshot(), null);
        assert.equal(f.notice.store.getSnapshot(), null);
      });
    }
  }
}

test('workspace add uses the NEXT bridge once and opens the created workspace', async () => {
  let selectDirectory;
  const calls = [];
  const f = await fixture({
    desktop: { pick: () => { calls.push('desktop'); return new Promise(resolve => { selectDirectory = resolve; }); } },
    createWorkspace: async ({ path }) => { calls.push(path); return { workspaceId: 'new' }; },
    uiWorkspace: { pickDirectory: () => assert.fail('host picker called alongside desktop bridge'),
      openWorkspace: async id => calls.push(id) }
  });
  const props = { onNavigate: () => calls.push('navigated') };
  const button = addButton(f.render(props));
  const pending = button.props.onClick();
  await button.props.onClick();
  assert.equal(addButton(f.render(props)).props.disabled, true);
  selectDirectory('C:/example');
  await pending;
  assert.deepEqual(calls, ['desktop', 'C:/example', 'new', 'navigated']);
  assert.equal(addButton(f.render(props)).props.disabled, false);
});

test('workspace add preserves native cancel and error and can be retried', async () => {
  let attempts = 0;
  const f = await fixture({
    uiWorkspace: { pickDirectory: async () => { if (++attempts === 1) return null; throw new Error('chooser unavailable'); } },
    createWorkspace: () => assert.fail('no directory selected')
  });
  await addButton(f.render()).props.onClick();
  assert.equal(addButton(f.render()).props.disabled, false);
  await addButton(f.render()).props.onClick();
  assert.equal(attempts, 2);
  assert.equal(addButton(f.render()).props.disabled, false);
  assert.ok(all(f.render(), node => node.props.text?.includes('chooser unavailable')).length > 0);
});

test('workspace add in browser browse mode delegates to the host factory during search', async () => {
  let picker;
  const f = await fixture({
    modules: { manifest: { plugins: [{ id: '@deepseek-ai/dsh-client-ui-directory-picker-browse' }] } },
    createWorkspace: () => assert.fail('host picker creates the workspace'),
    uiWorkspace: { pickDirectory: () => assert.fail('native picker called for browse mode'),
      openWorkspace: id => f.opened.push(id) }
  });
  const props = { query: 'Alpha', renderFactorySlot: (name, input) => { assert.equal(name, 'workspace.picker'); picker = input; } };
  addButton(f.render(props)).props.onClick();
  f.render(props);
  assert.equal(picker.open, true);
  picker.onClose();
  f.render(props);
  assert.equal(picker.open, false);
  picker.onPick('new');
  assert.deepEqual(f.opened, ['new']);
});

test('recent includes project and pinned sessions once, newest first, with normal exclusions', async () => {
  const f = await fixture();
  openProject(f.render(), 'two');
  const tree = f.render();
  assert.deepEqual(ids(recent(tree)), ['b', 'p', 'a']);
  assert.equal(rows(tree).filter(n => n.props.key === 'a').length, 3, 'two project references and one recent entry');
  assert.equal(rows(tree).filter(n => n.props.key === 'p').length, 3, 'pinned section, project row, and recent entry');
});

test('project collapse leaves recent available and both entries open the same session', async () => {
  const f = await fixture();
  openProject(f.render(), 'two');
  let tree = f.render();
  assert.equal(rows(tree).filter(n => n.props.key === 'a').length, 3);
  for (const row of rows(tree).filter(n => n.props.key === 'a')) {
    all(row, n => n.props.className === 'dsc-thread-main')[0].props.onClick();
  }
  assert.deepEqual(f.opened, ['a', 'a', 'a']);
  all(tree, n => n.props.className === 'dsc-projects-toggle')[0].props.onClick();
  tree = f.render();
  assert.equal(all(tree, n => n.props.className === 'dsc-projects-toggle')[0].props['aria-expanded'], false);
  assert.deepEqual(ids(recent(tree)), ['b', 'p', 'a']);
});

test('recent keeps the inclusive seven-day boundary and drops expired rows automatically', async () => {
  const f = await fixture();
  const snapshot = f.catalog.getSnapshot();
  f.catalog.set({ ...snapshot, ids: [...snapshot.ids, 'invalid'], byId: {
    ...snapshot.byId,
    invalid: { id: 'invalid', title: 'Invalid time', updatedAt: 'not-a-date' }
  } });
  let tree = f.render({ active: true });
  assert.deepEqual(ids(recent(tree)), ['b', 'p', 'a'], 'exactly 168 hours stays; archived, blank, child and invalid timestamps do not');
  assert.equal(f.timerCount(), 1, 'one timer targets the earliest expiry');
  assert.equal(f.listenerCount(), 2);
  f.advance(1);
  tree = f.render({ active: true });
  assert.deepEqual(ids(recent(tree)), ['b', 'p'], 'the boundary row disappears without a host update');
  assert.ok(ids(treeSection(tree, 'pinned')).includes('p'), 'expired pinned rows remain in the pinned section');
  openProject(tree, 'one');
  tree = f.render({ active: true });
  assert.ok(ids(project(tree, 'one')).includes('p'), 'expired pinned rows remain in their project');
  assert.equal(f.timerCount(), 1, 'the next earliest expiry is already armed');
  f.advance(700_000_000);
  assert.deepEqual(ids(recent(f.render({ active: true }))), []);
  assert.equal(f.timerCount(), 0, 'no timer remains when no visible recent row can expire');
  f.unmount();
  assert.equal(f.timerCount(), 0);
  assert.equal(f.listenerCount(), 0);
});

test('recent pauses its timer when hidden, resynchronizes on resume, and cleans up on unmount', async () => {
  const f = await fixture();
  assert.equal(f.render({ active: false }).props.className, 'dsc-ui dsc-workspaces');
  assert.equal(f.timerCount(), 0, 'an inactive sidebar owns no timer');
  assert.equal(f.listenerCount(), 0);
  f.render({ active: true });
  assert.equal(f.timerCount(), 1);
  assert.equal(f.listenerCount(), 2);
  f.focusWindow();
  assert.equal(f.timerCount(), 1, 'focus recalibration replaces rather than accumulates timers');
  f.setVisibility('hidden');
  assert.equal(f.timerCount(), 0, 'a hidden document releases the expiry timer');
  f.focusWindow();
  assert.equal(f.timerCount(), 0, 'focus while hidden does not rearm');
  f.clock.now += 700_000_000;
  f.setVisibility('visible');
  assert.equal(f.timerCount(), 0, 'resume uses the new clock and finds all rows expired');
  assert.deepEqual(ids(recent(f.render({ active: true }))), []);
  f.setVisibility('visible');
  const again = await fixture();
  again.render({ active: true });
  assert.equal(again.timerCount(), 1);
  again.unmount();
  assert.equal(again.timerCount(), 0, 'unmount clears the timeout');
  assert.equal(again.listenerCount(), 0, 'unmount removes visibility and focus listeners');
});

test('recent follows rename, activity, timestamps, archive visibility and removals', async () => {
  const f = await fixture(), snapshot = f.catalog.getSnapshot();
  f.catalog.set({ ...snapshot, byId: { ...snapshot.byId, a: { ...snapshot.byId.a, title: 'Renamed', updatedAt: 700 } } });
  f.status.set(new Map([['a', { running: true }]]));
  let tree = f.render();
  assert.deepEqual(ids(recent(tree)), ['a', 'b', 'p']);
  for (const row of rows(tree).filter(n => n.props.key === 'a')) {
    assert.equal(all(row, n => n.props.title === 'Renamed').length, 1);
    assert.equal(all(row, n => n.props['aria-label'] === '对话进行中').length, 1);
  }
  assert.deepEqual(ids(f.render({ query: 'Alpha' })), [], 'the old name no longer appears in search');
  assert.deepEqual(ids(f.render({ query: 'Renamed' })), ['a']);
  const pinned = f.catalog.getSnapshot();
  f.catalog.set({ ...pinned, byId: { ...pinned.byId, p: { ...pinned.byId.p, title: 'Pinned after rename' } } });
  openProject(f.render(), 'one');
  const pinnedRows = rows(f.render()).filter(node => node.props.key === 'p');
  assert.ok(pinnedRows.length >= 2, 'the project and Recent both render the pinned session');
  for (const row of pinnedRows) {
    assert.equal(all(row, n => n.props.title === 'Pinned after rename').length, 1);
    assert.equal(all(row, n => n.props.label === '取消置顶聊天').length, 1);
  }
  const ws = f.workspaces.getSnapshot(); f.workspaces.set({ ...ws, archivedSessionIds: ['archived', 'a'] });
  tree = f.render(); assert.deepEqual(ids(recent(tree)), ['b', 'p']);
  f.viewActions.setArchivedFilter('show');
  tree = f.render(); assert.deepEqual(ids(recent(tree)), ['a', 'archived', 'b', 'p']);
  f.catalog.set({ ...f.catalog.getSnapshot(), ids: snapshot.ids.filter(id => id !== 'a') });
  assert.deepEqual(ids(recent(f.render())), ['archived', 'b', 'p']);
});

test('archived settings switch writes the host mode and changes sidebar visibility', async () => {
  const f = await fixture();
  const sw = () => f.renderArchiveSwitch();
  const search = () => ids(f.renderArchiveTree({ query: 'Archived' }));
  assert.equal(sw().props.checked, false);
  assert.deepEqual(search(), []);
  await sw().props.onChange(true);
  assert.equal(f.view.archivedFilter, 'show');
  assert.equal(sw().props.checked, true);
  assert.deepEqual(search(), ['archived']);
  assert.deepEqual(ids(recent(f.renderArchiveTree())), ['archived', 'b', 'p', 'a']);
  await sw().props.onChange(false);
  assert.equal(f.view.archivedFilter, 'default');
  assert.deepEqual(search(), []);
  assert.deepEqual(f.archiveWrites, ['show', 'default']);
  f.viewActions.setArchivedFilter('only');
  assert.equal(sw().props.checked, true);
  assert.deepEqual(ids(recent(f.renderArchiveTree())), ['archived']);
  assert.deepEqual(f.archiveWrites, ['show', 'default', 'only'], 'rendering only must not write show');
  await sw().props.onChange(false);
  assert.equal(f.view.archivedFilter, 'default');
  assert.equal(all(f.renderArchiveTree(), byClass('dsc-archive-toggle')).length, 0);
  assert.deepEqual(f.archiveCalls, []);
  assert.deepEqual(f.workspaces.getSnapshot().archivedSessionIds, ['archived']);
});

test('archived settings stays disabled before the native entry registers', async () => {
  const f = await fixture({ nativeView: false });
  const toggle = f.renderArchiveSwitch();
  assert.equal(toggle.props.disabled, true);
  await toggle.props.onChange(true);
  assert.equal(f.renderArchiveSwitch().props.checked, false);
  assert.deepEqual(ids(f.renderArchiveTree({ query: 'Archived' })), []);
  assert.deepEqual(f.archiveWrites, []);
});

test('archived settings shares the activation fallback only when the native writer is absent', async () => {
  const f = await fixture({ legacyView: true });
  const toggle = f.renderArchiveSwitch();
  assert.equal(toggle.props.disabled, false);
  await toggle.props.onChange(true);
  assert.equal(f.renderArchiveSwitch().props.checked, true);
  assert.deepEqual(ids(f.renderArchiveTree({ query: 'Archived' })), ['archived']);
  assert.deepEqual(f.archiveWrites, []);
  assert.equal(f.view.archivedFilter, 'default');
  const reactivated = await fixture({ legacyView: true });
  assert.equal(reactivated.renderArchiveSwitch().props.checked, false);
});

test('archived settings displays write errors without changing the accepted mode', async () => {
  const f = await fixture();
  f.setArchiveError(new Error('test write failure'));
  await f.renderArchiveSwitch().props.onChange(true);
  assert.match(f.renderArchiveError(), /test write failure/);
  assert.equal(f.renderArchiveSwitch().props.checked, false);
  assert.deepEqual(f.archiveWrites, []);
  f.setArchiveError(undefined);
  await f.renderArchiveSwitch().props.onChange(true);
  assert.equal(f.renderArchiveError(), '');
  assert.equal(f.renderArchiveSwitch().props.checked, true);
  assert.deepEqual(f.archiveWrites, ['show']);
});

test('search produces a single result per session despite multiple project memberships', async () => {
  const f = await fixture();
  assert.deepEqual(ids(f.render({ query: 'Alpha' })), ['a']);
});

test('view options write the host workspace view store', async () => {
  const f = await fixture();
  const tree = f.render();
  assert.equal(tree.props.className.includes('dsc-workspaces'), true);
  f.viewActions.setGroupBy('flat');
  assert.equal(f.view.groupBy, 'flat');
  f.viewActions.setOrderBy('manual', { one: ['a', 'p'] });
  assert.equal(f.view.orderBy, 'manual');
  assert.deepEqual(f.view.sessionOrderByAccount.one, ['a', 'p']);
  f.viewActions.setArchivedFilter('only');
  assert.equal(f.view.archivedFilter, 'only');
});

test('grouped sidebar separates pinned shortcuts from the project section', async () => {
  const f = await fixture();
  const tree = f.render();
  assert.deepEqual(
    all(treeScroll(tree), node => node?.type === 'section' && node.props['data-dsc-sidebar-section'] !== undefined)
      .map(node => node.props['data-dsc-sidebar-section']),
    ['pinned', 'projects', 'recent'],
    'pinned, projects, and recent are independent top-level sections'
  );
  assert.ok(treeSection(tree, 'projects'), 'project section exists');
  assert.ok(treeSection(tree, 'pinned'), 'pinned section exists');
  assert.equal(all(treeSection(tree, 'projects'), byClass('dsc-tree-tools')).length, 1,
    'the toolbar belongs to the project section');
  assert.equal(all(treeSection(tree, 'projects'), byClass('dsc-project-list')).length, 1,
    'project rows belong to the project section');
  assert.equal(all(treeSection(tree, 'pinned'), byClass('dsc-project-list')).length, 0,
    'pinned section does not contain project rows');
  assert.deepEqual(ids(treeSection(tree, 'pinned')), ['p']);
  assert.deepEqual(projectIds(tree), ['one', 'two']);
});

test('project toolbar stays reachable while the project list is collapsed', async () => {
  const f = await fixture();
  let tree = f.render();
  all(tree, n => n.props.className === 'dsc-projects-toggle')[0].props.onClick();
  tree = f.render();
  const projects = treeSection(tree, 'projects');
  assert.ok(projects, 'project section remains mounted');
  assert.equal(all(projects, byClass('dsc-projects-toggle'))[0].props['aria-expanded'], false);
  assert.equal(all(projects, byClass('dsc-project-list')).length, 0);
  all(projects, byClass('dsc-projects-toggle'))[0].props.onClick();
  tree = f.render();
  assert.equal(all(treeSection(tree, 'projects'), byClass('dsc-project-list')).length, 1);
});

test('flat and search render no project section wrapper', async () => {
  const f = await fixture();
  f.view.groupBy = 'flat';
  let tree = f.render({ view: f.view });
  assert.equal(treeSection(tree, 'projects'), undefined);
  assert.equal(treeSection(tree, 'pinned'), undefined);
  f.view.groupBy = 'workspace';
  tree = f.render({ view: f.view, query: 'Alpha' });
  assert.equal(treeSection(tree, 'projects'), undefined);
  assert.equal(treeSection(tree, 'pinned'), undefined);
  assert.equal(all(treeScroll(tree), byClass('dsc-section-title'))[0].children[0], '搜索结果');
});

test('view options sit beside add workspace in every grouping mode', async () => {
  const f = await fixture();
  const toggles = [];
  for (const groupBy of ['workspace', 'flat']) {
    f.view.groupBy = groupBy;
    const props = {
      view: f.view,
      viewAnchor: { current: null },
      viewMenuOpen: false,
      onToggleViewMenu: () => toggles.push(groupBy)
    };
    let tree = f.render(props);
    const actions = treeActions(tree);
    assert.ok(actions, 'toolbar action cluster exists');
    const buttons = actions.children.filter(node => node?.type === 'button');
    assert.equal(buttons.length, 2);
    assert.equal(buttons[0].props['aria-label'], '视图选项');
    assert.equal(buttons[0].props['aria-haspopup'], 'menu');
    assert.equal(buttons[0].props['aria-expanded'], false);
    assert.equal(buttons[0].children[0].props.name, 'sliders');
    assert.equal(buttons[1].props.title, '添加工作区');
    buttons[0].props.onClick();
    tree = f.render({ ...props, viewMenuOpen: true });
    const expanded = treeActions(tree).children.filter(node => node?.type === 'button')[0];
    assert.equal(expanded.props['aria-expanded'], true);
  }
  assert.deepEqual(toggles, ['workspace', 'flat']);
});

test('view menu opens below-start and uses source row icons', async () => {
  const bundle = await readFile(new URL('../lib/client.js', import.meta.url), 'utf8');
  const menuStart = bundle.indexOf("label: '视图选项'");
  const organizeStart = bundle.indexOf("label: '整理侧边栏'", menuStart);
  assert.ok(menuStart >= 0, 'view menu root exists');
  assert.ok(organizeStart > menuStart, 'view menu child label follows root');
  const viewMenu = bundle.slice(menuStart, organizeStart);
  assert.match(viewMenu, /width:\s*182[\s\S]*placement:\s*'bottom-start'[\s\S]*gap:\s*6/);
  assert.equal([...viewMenu.matchAll(/className:\s*'dsc-view-option-label'/g)].length, 2);
  assert.equal([...viewMenu.matchAll(/role:\s*'menuitem'/g)].length, 2);
  for (const name of ['siteSidebar', 'siteSort', 'siteChevronRight']) {
    assert.ok(viewMenu.includes("name: '" + name + "'"), name);
  }
  const orderStart = bundle.indexOf("label: '聊天排序方式'", organizeStart);
  assert.ok(orderStart > organizeStart, 'sort child menu exists');
  const organizeMenu = bundle.slice(organizeStart, orderStart);
  const orderMenu = bundle.slice(orderStart, bundle.indexOf('const pageRows', orderStart));
  for (const submenu of [organizeMenu, orderMenu]) {
    assert.match(submenu, /width:\s*182[\s\S]*placement:\s*'right-start'[\s\S]*gap:\s*4[\s\S]*sideAlignRef:\s*viewRootPanel/);
  }
  assert.match(organizeMenu, /name:\s*'siteFolder'/);
  assert.match(organizeMenu, /viewGlyph\('flat-list'\)/);
  assert.match(orderMenu, /viewGlyph\('clock'\)/);
  assert.match(orderMenu, /viewGlyph\('drag-handle'\)/);
});

test('toolbar is shared by grouped and flat lists', async () => {
  const f = await fixture();
  f.view.groupBy = 'flat';
  const tree = f.render({ view: f.view });
  const tools = treeTools(tree);
  assert.ok(tools);
  assert.equal(all(tools, byClass('dsc-projects-toggle')).length, 0);
  assert.deepEqual(all(tools, byClass('dsc-tree-tools-label'))[0].children, ['会话']);
});

test('flat grouping renders sessions without project sections', async () => {
  const f = await fixture();
  f.view.groupBy = 'flat';
  const tree = f.render({ view: f.view });
  assert.deepEqual(ids(tree), ['b', 'p', 'a']);
  assert.equal(all(tree, byClass('dsc-project-list')).length, 0);
  assert.equal(tree.props['data-group-by'], 'flat');
});

test('manual order follows the host sessionOrderByAccount', async () => {
  const f = await fixture();
  f.view.orderBy = 'manual';
  f.view.sessionOrderByAccount = { one: ['a', 'p'] };
  openProject(f.render({ view: f.view }), 'one');
  assert.deepEqual(ids(project(f.render({ view: f.view }), 'one')), ['a', 'p']);
});

test('dragging a session in updated mode switches to manual and persists the complete order', async () => {
  const f = await fixture();
  f.view.sessionOrderByAccount = { two: ['b', 'a'] };
  let tree = f.render({ view: f.view });
  openProject(tree, 'two');
  const catalog = f.catalog.getSnapshot();
  f.catalog.set({ ...catalog, byId: { ...catalog.byId, a: { ...catalog.byId.a, title: 'Renamed before drag' } } });
  tree = f.render({ view: f.view });
  const projectRows = all(project(tree, 'two'), byClass('dsc-thread'));
  assert.deepEqual(projectRows.map(node => node.props.key), ['b', 'a']);
  const source = projectRows[1];
  assert.equal(source.props.draggable, true, 'drag is available without manual mode');
  source.props.onDragStart({
    dataTransfer: { effectAllowed: 'move', setData() {} },
    preventDefault() {}, stopPropagation() {}
  });
  tree = f.render({ view: f.view });
  const target = all(project(tree, 'two'), byClass('dsc-thread'))[0];
  target.props.onDragOver({
    preventDefault() {}, stopPropagation() {},
    clientY: 1,
    currentTarget: { getBoundingClientRect: () => ({ top: 0, height: 30 }) },
    dataTransfer: { dropEffect: 'move' }
  });
  tree = f.render({ view: f.view });
  const dropTarget = all(project(tree, 'two'), byClass('dsc-thread'))[0];
  dropTarget.props.onDrop({
    preventDefault() {}, stopPropagation() {},
    currentTarget: { getBoundingClientRect: () => ({ top: 0, height: 30 }) },
    dataTransfer: { dropEffect: 'move' }
  });
  await settle();
  assert.deepEqual(f.sessionInserted, [['two', 'a', 'b']]);
  assert.equal(f.view.orderBy, 'manual');
  assert.deepEqual(f.view.sessionOrderByAccount.one, ['p', 'archived', 'a'], 'other account orders survive');
  assert.deepEqual(f.view.sessionOrderByAccount.two, ['a', 'b']);
  assert.deepEqual(f.sessionOrders, [['two', ['a', 'b'], ['one', 'two']]]);
});

test('renders complete per-project orders for manual-mode initialization', async () => {
  const f = await fixture();
  f.render({ view: f.view });
  const latest = f.activeOrders.at(-1);
  assert.deepEqual(latest.one, ['p', 'archived', 'a'], 'complete membership includes hidden archives');
  assert.deepEqual(latest.two, ['b', 'a']);
  f.viewActions.setOrderBy('manual', latest);
  assert.equal(f.view.orderBy, 'manual');
  assert.deepEqual(f.view.sessionOrderByAccount.one, ['p', 'archived', 'a']);
  assert.deepEqual(f.view.sessionOrderByAccount.two, ['b', 'a']);
});

test('dragging the first session below the last appends with an omitted anchor', async () => {
  const f = await fixture();
  let tree = f.render({ view: f.view });
  openProject(tree, 'two');
  tree = f.render({ view: f.view });
  const rows = all(project(tree, 'two'), byClass('dsc-thread'));
  rows[0].props.onDragStart({
    dataTransfer: { effectAllowed: 'move', setData() {} },
    preventDefault() {}, stopPropagation() {}
  });
  tree = f.render({ view: f.view });
  const target = all(project(tree, 'two'), byClass('dsc-thread'))[1];
  target.props.onDragOver({
    preventDefault() {}, stopPropagation() {},
    clientY: 29,
    currentTarget: { getBoundingClientRect: () => ({ top: 0, height: 30 }) },
    dataTransfer: { dropEffect: 'move' }
  });
  tree = f.render({ view: f.view });
  const dropTarget = all(project(tree, 'two'), byClass('dsc-thread'))[1];
  dropTarget.props.onDrop({
    preventDefault() {}, stopPropagation() {},
    currentTarget: { getBoundingClientRect: () => ({ top: 0, height: 30 }) },
    dataTransfer: { dropEffect: 'move' }
  });
  await settle();
  assert.deepEqual(f.sessionInserted, [['two', 'b', undefined]]);
  assert.deepEqual(f.view.sessionOrderByAccount.two, ['a', 'b']);
});

test('dragging a visually truncated project persists every workspace member', async () => {
  const sessions = Array.from({ length: 7 }, (_, index) => ({
    id: `s${index + 1}`,
    title: `Session ${index + 1}`,
    updatedAt: 100 - index
  }));
  const f = await fixture({
    sessions,
    workspaces: {
      items: [{ workspaceId: 'many', title: 'Many', sessionIds: sessions.map(row => row.id) }],
      archivedSessionIds: [],
      pinnedSessionIds: []
    }
  });
  let tree = f.render({ view: f.view });
  openProject(tree, 'many');
  tree = f.render({ view: f.view });
  const rows = all(project(tree, 'many'), byClass('dsc-thread'));
  assert.equal(rows.length, 5, 'the UI still paginates at five rows');
  rows[0].props.onDragStart({
    dataTransfer: { effectAllowed: 'move', setData() {} },
    preventDefault() {}, stopPropagation() {}
  });
  tree = f.render({ view: f.view });
  const lastRendered = all(project(tree, 'many'), byClass('dsc-thread'))[4];
  lastRendered.props.onDragOver({
    preventDefault() {}, stopPropagation() {},
    clientY: 29,
    currentTarget: { getBoundingClientRect: () => ({ top: 0, height: 30 }) },
    dataTransfer: { dropEffect: 'move' }
  });
  tree = f.render({ view: f.view });
  const dropTarget = all(project(tree, 'many'), byClass('dsc-thread'))[4];
  dropTarget.props.onDrop({
    preventDefault() {}, stopPropagation() {},
    currentTarget: { getBoundingClientRect: () => ({ top: 0, height: 30 }) },
    dataTransfer: { dropEffect: 'move' }
  });
  await settle();
  assert.deepEqual(f.sessionInserted, [['many', 's1', 's6']]);
  assert.deepEqual(f.view.sessionOrderByAccount.many, ['s2', 's3', 's4', 's5', 's1', 's6', 's7']);
  assert.deepEqual(f.sessionOrders[0][2], ['many']);
});

test('manual order inserts unrecorded members as pinned, recency, then archived', async () => {
  const f = await fixture();
  f.view.orderBy = 'manual';
  f.view.sessionOrderByAccount = {};
  f.view.archivedFilter = 'show';
  openProject(f.render({ view: f.view }), 'one');
  assert.deepEqual(ids(project(f.render({ view: f.view }), 'one')), ['p', 'a', 'archived']);
});

test('a session drag cannot target a row in the other pinned partition', async () => {
  const f = await fixture();
  let tree = f.render({ view: f.view });
  openProject(tree, 'one');
  tree = f.render({ view: f.view });
  const rows = all(project(tree, 'one'), byClass('dsc-thread'));
  const pinnedRow = rows.find(node => node.props.key === 'p');
  const ordinaryRow = rows.find(node => node.props.key === 'a');
  pinnedRow.props.onDragStart({
    dataTransfer: { effectAllowed: 'move', setData() {} },
    preventDefault() {}, stopPropagation() {}
  });
  tree = f.render({ view: f.view });
  const target = all(project(tree, 'one'), byClass('dsc-thread'))
    .find(node => node.props.key === 'a');
  let prevented = 0;
  target.props.onDragOver({
    preventDefault() { prevented += 1 }, stopPropagation() {},
    clientY: 1,
    currentTarget: { getBoundingClientRect: () => ({ top: 0, height: 30 }) },
    dataTransfer: { dropEffect: 'move' }
  });
  target.props.onDrop({
    preventDefault() {}, stopPropagation() {},
    currentTarget: { getBoundingClientRect: () => ({ top: 0, height: 30 }) },
    dataTransfer: { dropEffect: 'move' }
  });
  await settle();
  assert.equal(prevented, 0, 'cross-partition target rejects the drag');
  assert.equal(target.props['data-session-drop-before'], undefined);
  assert.equal(ordinaryRow.props.draggable, true);
  assert.deepEqual(f.sessionInserted, []);
  assert.deepEqual(f.sessionOrders, []);
});

function paginationData() {
  const sessions = [], items = [];
  const add = (id, updatedAt, extra) => {
    sessions.push({ id, title: id, updatedAt, ...extra });
    return id;
  };
  const main = Array.from({ length: 47 }, (_, index) => add(`main-${index + 1}`, index === 0 ? 3000 : 1000 - index,
    index === 0 ? { retainedBy: { mainView: 1 } } : undefined));
  const otherRecent = Array.from({ length: 60 }, (_, index) => add(`standalone-${index + 1}`, 2000 - index));
  for (const index of [7, 8, 3, 6, 2, 5, 4]) {
    const stamp = index <= 5 ? 3001 - index : 500 - index;
    const session = add(`project-${index}-only`, stamp);
    items.push({ workspaceId: `p${index}`, title: `Project ${index}`, sessionIds: [session] });
  }
  items.splice(3, 0, { workspaceId: 'p1', title: 'Project 1', sessionIds: [...main].reverse() });
  return { sessions, workspaces: { items, archivedSessionIds: [], pinnedSessionIds: [] }, main,
    global: [main[0], 'project-2-only', 'project-3-only', 'project-4-only', 'project-5-only', ...otherRecent, ...main.slice(1),
      'project-6-only', 'project-7-only', 'project-8-only'] };
}

test('project pane mounts every project by default and can still collapse', async () => {
  const data = paginationData(), f = await fixture(data);
  let tree = f.render();
  const projectIds = tree => all(treeProjects(tree), n => n.type === 'section').map(n => n.props.key);
  const allIds = ['p7', 'p8', 'p3', 'p1', 'p6', 'p2', 'p5', 'p4'];
  assert.deepEqual(projectIds(tree), allIds, 'every project renders without pressing expand');
  assert.deepEqual(ids(project(tree, 'p2')), [], 'collapsed project has no mounted conversations');
  const collapse = moreButton(treeProjects(tree), 'projects', '收起');
  assert.ok(collapse, 'expanded project pane still offers a collapse control');
  collapse.props.onClick();
  tree = f.render();
  assert.deepEqual(projectIds(tree), ['p7', 'p8', 'p3', 'p1', 'p6']);
  assert.equal(ids(treeProjects(tree)).some(id => id.startsWith('project-4-')), false);
  moreButton(treeProjects(tree), 'projects').props.onClick();
  tree = f.render();
  assert.deepEqual(projectIds(tree), allIds);
  openProject(tree, 'p8');
  tree = f.render();
  assert.deepEqual(ids(project(tree, 'p8')), ['project-8-only']);
  assert.deepEqual(ids(recent(tree)), data.global.slice(0, 20));
  moreButton(treeProjects(tree), 'projects', '收起').props.onClick();
  assert.deepEqual(projectIds(f.render()), ['p7', 'p8', 'p3', 'p1', 'p6']);

  const snapshot = f.catalog.getSnapshot();
  const moved = snapshot.byId['project-8-only'];
  f.catalog.set({ ...snapshot, byId: { ...snapshot.byId, [moved.id]: { ...moved, updatedAt: 4000 } } });
  f.workspaces.set({ ...data.workspaces, pinnedSessionIds: [moved.id] });
  tree = f.render();
  assert.deepEqual(projectIds(tree), ['p7', 'p8', 'p3', 'p1', 'p6'], 'session recency does not reorder projects');
  assert.deepEqual(ids(project(tree, 'p8')), ['project-8-only'], 'pinned sessions remain in their project');
  assert.deepEqual(ids(recent(tree)).slice(0, 2), ['project-8-only', 'main-1']);

  f.workspaces.set({ ...data.workspaces, items: [...data.workspaces.items].reverse() });
  assert.equal(projectIds(f.render())[0], 'p4', 'project order follows the host registry');
});

test('a pinned session remains in its project and leads ordinary project rows', async () => {
  const f = await fixture();
  openProject(f.render(), 'one');
  assert.deepEqual(ids(project(f.render(), 'one')), ['p', 'a']);
});

test('dropping the second project before the first calls the host insertBefore once', async () => {
  const f = await fixture();
  let tree = f.render();
  const projectRows = all(treeProjects(tree), n => n.type === 'section');
  const source = all(projectRows[1], byClass('dsc-project'))[0];
  source.props.onDragStart({
    dataTransfer: { effectAllowed: 'move', setData() {} },
    preventDefault() {},
  });
  tree = f.render();
  const targetAfterStart = all(all(treeProjects(tree), n => n.type === 'section')[0], byClass('dsc-project'))[0];
  targetAfterStart.props.onDragOver({
    preventDefault() {},
    stopPropagation() {},
    clientY: 1,
    currentTarget: { getBoundingClientRect: () => ({ top: 0, height: 30 }) },
    dataTransfer: { dropEffect: 'move' },
  });
  tree = f.render();
  const targetAfterOver = all(all(treeProjects(tree), n => n.type === 'section')[0], byClass('dsc-project'))[0];
  targetAfterOver.props.onDrop({
    preventDefault() {},
    stopPropagation() {},
    clientY: 1,
    currentTarget: { getBoundingClientRect: () => ({ top: 0, height: 30 }) },
    dataTransfer: { dropEffect: 'move' },
  });
  assert.deepEqual(f.inserted, [['two', 'one']]);
});

test('recent mounts 20 conversations at a time and search can find the remainder', async () => {
  const data = paginationData(), f = await fixture(data);
  let tree = f.render();
  assert.deepEqual(ids(recent(tree)), data.global.slice(0, 20));
  assert.ok(!ids(tree).includes('standalone-60'));
  for (const size of [40, 60, 80, 100, data.global.length]) {
    const button = moreButton(recent(tree), 'recent');
    assert.ok(button, 'recent has its own expand control until the final batch');
    button.props.onClick();
    tree = f.render();
    assert.deepEqual(ids(recent(tree)), data.global.slice(0, size));
  }
  moreButton(recent(tree), 'recent', '收起').props.onClick();
  assert.deepEqual(ids(recent(f.render())), data.global.slice(0, 20));
  const initial = await fixture(data);
  assert.deepEqual(ids(initial.render({ query: 'standalone-60' })), ['standalone-60']);
});

test('search window projection preserves session matching and archive semantics', async () => {
  const f = await fixture();
  const project = f.searchWindowProjection(
    f.catalog.getSnapshot(), f.workspaces.getSnapshot(), 'default', ' PROJECT ONE '
  );
  assert.deepEqual(Array.from(project.sessions, row => row.sessionId), ['p', 'a']);
  assert.deepEqual({ ...project.sessions[0] }, {
    sessionId: 'p',
    title: 'Pinned',
    workspaceId: 'one',
    workspaceTitle: 'Project one',
    archived: false,
    updatedAt: 200
  });
  assert.equal(project.sessions.some(row => row.sessionId === 'archived'), false);
  assert.deepEqual(
    Array.from(f.searchWindowProjection(f.catalog.getSnapshot(), f.workspaces.getSnapshot(), 'show', 'project one')
      .sessions, row => row.sessionId),
    ['archived', 'p', 'a']
  );
  assert.deepEqual(
    Array.from(f.searchWindowProjection(f.catalog.getSnapshot(), f.workspaces.getSnapshot(), 'only', '')
      .sessions, row => row.sessionId),
    ['archived']
  );
  assert.deepEqual(
    Array.from(f.searchWindowProjection(f.catalog.getSnapshot(), f.workspaces.getSnapshot(), 'default', 'Alpha')
      .sessions, row => row.sessionId),
    ['a']
  );
  assert.deepEqual(
    Array.from(f.searchWindowProjection(f.catalog.getSnapshot(), f.workspaces.getSnapshot(), 'default', 'not-found')
      .sessions),
    []
  );
});

test('search window projection excludes blank and subagent sessions and caps results', async () => {
  const sessions = Array.from({ length: 25 }, (_, index) => ({
    id: 'search-' + index,
    title: 'Search chat ' + index,
    updatedAt: index
  }));
  const f = await fixture({ sessions });
  const catalog = f.catalog.getSnapshot();
  const recent = f.searchWindowProjection(catalog, f.workspaces.getSnapshot(), 'default', '   ');
  assert.deepEqual(Array.from(recent.sessions, row => row.sessionId), [
    'search-24', 'search-23', 'search-22', 'search-21', 'search-20'
  ]);
  const queried = f.searchWindowProjection(catalog, f.workspaces.getSnapshot(), 'default', 'Search chat');
  assert.equal(queried.sessions.length, 20);
  assert.deepEqual(Array.from(queried.sessions.slice(0, 2), row => row.sessionId), ['search-24', 'search-23']);
  assert.equal(queried.sessions.some(row => row.sessionId === 'blank' || row.sessionId === 'child'), false);
});

test('search window projection exposes supported project rows', async () => {
  const f = await fixture();
  const projection = f.searchWindowProjection(
    f.catalog.getSnapshot(), f.workspaces.getSnapshot(), 'default', ''
  );
  assert.deepEqual(Array.from(projection.projects, row => row.workspaceId), ['one', 'two']);
  assert.deepEqual({ ...projection.projects[0] }, {
    workspaceId: 'one',
    title: 'Project one',
    path: undefined,
    sessionCount: 5,
    updatedAt: 0
  });
  assert.deepEqual(
    Array.from(f.searchWindowProjection(f.catalog.getSnapshot(), f.workspaces.getSnapshot(), 'default', 'Project two')
      .projects, row => row.workspaceId),
    ['two']
  );
  const pathWorkspaces = {
    ...f.workspaces.getSnapshot(),
    items: [{ workspaceId: 'path-project', title: 'Path project', path: 'D:/code/needle-folder', sessionIds: [] }]
  };
  assert.deepEqual(
    Array.from(f.searchWindowProjection(f.catalog.getSnapshot(), pathWorkspaces, 'default', 'needle-folder')
      .projects, row => row.workspaceId),
    ['path-project']
  );
});

test('recent group folds independently and restores its loaded page on reopen', async () => {
  const data = paginationData(), f = await fixture(data);
  const toggle = tree => all(tree, byClass('dsc-recent-toggle'))[0];
  let tree = f.render();
  assert.equal(toggle(tree).props['aria-expanded'], true);
  moreButton(recent(tree), 'recent').props.onClick();
  tree = f.render();
  const projectRows = ids(treeProjects(tree));
  toggle(tree).props.onClick();
  tree = f.render();
  assert.equal(toggle(tree).props['aria-expanded'], false);
  assert.equal(recent(tree), undefined);
  assert.deepEqual(ids(treeProjects(tree)), projectRows);
  assert.deepEqual(ids(f.render({ query: 'standalone-60' })), ['standalone-60']);
  toggle(f.render()).props.onClick();
  tree = f.render();
  assert.equal(toggle(tree).props['aria-expanded'], true);
  assert.deepEqual(ids(recent(tree)), data.global.slice(0, 40));
  assert.deepEqual(f.opened, []);
});

test('a recent project loads its own five conversations even outside global recent and adds batches independently', async () => {
  const data = paginationData(), f = await fixture(data);
  f.status.set(new Map([['main-6', { running: true }], ['main-47', { pendingInteraction: true }]]));
  let tree = f.render();
  assert.ok(!ids(recent(tree)).includes('main-2'));
  assert.deepEqual(ids(project(tree, 'p1')), data.main.slice(0, 5));
  assert.ok(!ids(tree).includes('main-6'));
  for (const size of [25, 45, 47]) {
    const button = moreButton(project(tree, 'p1'), 'project');
    assert.ok(button, 'each project has its own expand control until the final batch');
    button.props.onClick();
    tree = f.render();
    assert.deepEqual(ids(project(tree, 'p1')), data.main.slice(0, size));
    assert.deepEqual(ids(recent(tree)), data.global.slice(0, 20));
  }
  moreButton(project(tree, 'p1'), 'project', '收起').props.onClick();
  assert.deepEqual(ids(project(f.render(), 'p1')), data.main.slice(0, 5));
});

test('reopening a project resets only its own session limit', async () => {
  const data = paginationData();
  const otherIds = ['project-2-only', ...data.main.slice(1)];
  const f = await fixture({
    ...data,
    workspaces: {
      ...data.workspaces,
      items: data.workspaces.items.map(workspace => workspace.workspaceId === 'p2'
        ? { ...workspace, sessionIds: otherIds }
        : workspace)
    }
  });
  const toggle = tree => all(project(tree, 'p1'), byClass('dsc-project-main'))[0];
  let tree = f.render();

  openProject(tree, 'p2');
  tree = f.render();
  moreButton(project(tree, 'p2'), 'project').props.onClick();
  tree = f.render();
  assert.deepEqual(ids(project(tree, 'p2')), otherIds.slice(0, 25));
  assert.deepEqual(ids(project(tree, 'p1')), data.main.slice(0, 5));

  for (const pageSizes of [[25], [25, 45, 47]]) {
    for (const size of pageSizes) {
      moreButton(project(tree, 'p1'), 'project').props.onClick();
      tree = f.render();
      assert.deepEqual(ids(project(tree, 'p1')), data.main.slice(0, size));
    }

    toggle(tree).props.onClick();
    tree = f.render();
    assert.equal(toggle(tree).props['aria-expanded'], false);
    assert.deepEqual(ids(project(tree, 'p1')), []);

    toggle(tree).props.onClick();
    tree = f.render();
    assert.equal(toggle(tree).props['aria-expanded'], true);
    const reopened = ids(project(tree, 'p1'));
    assert.equal(reopened.length, 5, 'reopened project shows its first five sessions');
    assert.deepEqual(reopened, data.main.slice(0, 5));
    assert.ok(moreButton(project(tree, 'p1'), 'project'));
    assert.deepEqual(ids(project(tree, 'p2')), otherIds.slice(0, 25));
  }
});

test('sidebar projection cache reuses memberships, rows, and project orders', async () => {
  const f = await fixture({});
  const cache = f.createSidebarProjectionCache();
  const workspaces = [
    { workspaceId: 'w1', title: 'One', sessionIds: ['a', 'b'] },
    { workspaceId: 'w2', title: 'Two', sessionIds: ['a'] }
  ];
  const firstMemberships = cache.memberships(workspaces);
  const sameMemberships = cache.memberships(workspaces.map(item => ({ ...item })));
  assert.equal(firstMemberships, sameMemberships, 'identical workspace values must reuse the membership index');
  const renamedMemberships = cache.memberships([
    { ...workspaces[0], title: 'One changed' },
    { ...workspaces[1] }
  ]);
  assert.notEqual(renamedMemberships, firstMemberships);
  assert.equal(renamedMemberships.get('a')[0].title, 'One changed', 'workspace rename must refresh owner objects used by search/hover');
  const firstRow = cache.row({ id: 'a', title: 'Alpha', updatedAt: 10 }, 'w1');
  const reusedRow = cache.row({ id: 'a', title: 'Alpha', updatedAt: 10 }, 'w1');
  assert.equal(firstRow, reusedRow);
  const renamedRow = cache.row({ id: 'a', title: 'Alpha 2', updatedAt: 10 }, 'w1');
  assert.notEqual(firstRow, renamedRow);
  assert.equal(renamedRow.updatedAtNumber, firstRow.updatedAtNumber);
  const catalog = {
    ids: ['b', 'a'],
    byId: {
      a: { id: 'a', title: 'Alpha 2', updatedAt: 10 },
      b: { id: 'b', title: 'Beta', updatedAt: 20 }
    }
  };
  const firstOrder = cache.ordered(catalog, renamedMemberships);
  assert.deepEqual(Array.from(firstOrder, row => row.sessionId), ['b', 'a']);
  const sameOrder = cache.ordered(catalog, renamedMemberships);
  assert.deepEqual(Array.from(sameOrder, row => row.sessionId), ['b', 'a']);
  const pinned = new Map([['a', 0]]);
  const members = firstOrder.filter(row => row.workspaceId === 'w1');
  const projectFirst = cache.projectOrders('w1', members, [], pinned, new Set(), false);
  const projectSame = cache.projectOrders('w1', members, [], pinned, new Set(), false);
  assert.equal(projectFirst, projectSame);
  const retitled = members.map(row => row.sessionId === 'a'
    ? cache.row({ id: 'a', title: 'Alpha 3', updatedAt: 10 }, 'w1')
    : row);
  const projectUpdated = cache.projectOrders('w1', retitled, [], pinned, new Set(), false);
  assert.equal(projectUpdated.find(row => row.sessionId === 'a').title, 'Alpha 3', 'cached order must remap to fresh row objects');
  assert.deepEqual(
    Array.from(projectUpdated, row => row.sessionId),
    Array.from(projectFirst, row => row.sessionId)
  );
});
