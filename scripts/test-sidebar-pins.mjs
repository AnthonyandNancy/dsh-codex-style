import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { Script } from 'node:vm';

const source = await readFile(new URL('../src/sidebar-pins.js', import.meta.url), 'utf8');
function snapshot(value) {
  const listeners = new Set();
  return { getSnapshot: () => value, subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); },
    set(next) { value = next; for (const listener of [...listeners]) listener(); }, listenerCount: () => listeners.size };
}
function fixture() {
  const api = new Script(source + '\n({createSidebarPinAdapter,createSidebarPinMenu})').runInNewContext({
    createSnapshotStore: snapshot, console, queueMicrotask
  });
  const changed = new Set();
  let entries = [];
  const ctx = { slots: {
    entriesOfSlot(name) { assert.equal(name, 'sidebar'); return entries; },
    subscribe(name, listener) { assert.equal(name, 'sidebar'); changed.add(listener); return () => changed.delete(listener); }
  } };
  const adapter = api.createSidebarPinAdapter(ctx);
  return { adapter, api, setEntries(next) { entries = next; for (const listener of [...changed]) listener(); }, listenerCount: () => changed.size };
}
function nativeEntry() {
  const unpinned = snapshot([]);
  const calls = [];
  const setPinned = (id, pinned) => {
    calls.push([id, pinned]);
    const current = unpinned.getSnapshot();
    if (id === 'plugins' || pinned !== current.includes(id)) return;
    unpinned.set(pinned ? current.filter(value => value !== id) : [...current, id]);
  };
  // 真正 StoredEntry 把 inject 和 children 保留在顶层，options 只含排序/标签。
  const entry = { options: {}, children: { 'sidebar.panellist.actions': { kind: 'list' } },
    inject: () => ({ hooks: { entryPins: unpinned }, setPinned }) };
  return { entry, unpinned, calls };
}

test('sidebar pins reuse the real owner source for unpin and repin without a second state', () => {
  const f = fixture(), native = nativeEntry();
  f.setEntries([native.entry]);
  const stop = f.adapter.start();
  assert.equal(f.adapter.store.getSnapshot().available, true);
  native.entry.inject().setPinned('schedules', false);
  assert.deepEqual([...f.adapter.store.getSnapshot().unpinned], ['schedules']);
  f.adapter.setPinned('context', false);
  assert.deepEqual(native.unpinned.getSnapshot(), ['schedules', 'context']);
  f.adapter.setPinned('schedules', true);
  assert.deepEqual(native.unpinned.getSnapshot(), ['context']);
  assert.equal(f.adapter.store.getSnapshot().unpinned, native.unpinned.getSnapshot());
  assert.equal(f.adapter.canPin('plugins'), false);
  f.adapter.setPinned('plugins', false);
  assert.equal(native.calls.length, 3);
  stop();
  assert.equal(native.unpinned.listenerCount(), 0);
  assert.equal(f.listenerCount(), 0);
  assert.equal(f.adapter.store.getSnapshot().available, false);
});

test('sidebar replacement and unload detach the old owner and bind a late replacement', () => {
  const f = fixture(), first = nativeEntry(), next = nativeEntry();
  const stop = f.adapter.start();
  assert.equal(f.adapter.canPin('schedules'), false);
  f.setEntries([first.entry]);
  f.adapter.setPinned('schedules', false);
  f.setEntries([next.entry]);
  assert.equal(first.unpinned.listenerCount(), 0);
  assert.deepEqual([...f.adapter.store.getSnapshot().unpinned], []);
  first.unpinned.set(['stale']);
  assert.deepEqual([...f.adapter.store.getSnapshot().unpinned], []);
  f.adapter.setPinned('context', false);
  assert.deepEqual(next.unpinned.getSnapshot(), ['context']);
  f.setEntries([]);
  assert.equal(next.unpinned.listenerCount(), 0);
  assert.equal(f.adapter.canPin('context'), false);
  assert.throws(() => f.adapter.setPinned('context', true), /固定接口/);
  stop();
});

test('unsupported sidebar does not execute other registrations or manufacture pin state', () => {
  const f = fixture(), hidden = nativeEntry();
  let calls = 0;
  hidden.entry.inject = () => { calls++; return {}; };
  f.setEntries([{ options: {} }, hidden.entry]);
  const stop = f.adapter.start();
  assert.equal(calls, 0);
  assert.equal(f.adapter.store.getSnapshot().available, false);
  stop();
});

const chrome = await readFile(new URL('../src/chrome.js', import.meta.url), 'utf8');
function navigationFixture() {
  const pinStore = snapshot({ available: true, unpinned: ['schedules', 'context-b'] });
  const calls = [];
  const panels = [
    { id: 'plugins', label: '插件', available: true },
    { id: 'schedules', label: '自动化任务', available: true },
    { id: 'context-a', label: '同名插件', available: true },
    { id: 'context-b', label: '同名插件', available: true }
  ];
  const actions = [{ options: { id: 'entry-customization' } }];
  const api = new Script(chrome + '\n({buildSidebarNavigation,openSidebarPinContext})').runInNewContext({
    SKILLS_PANEL_ID: 'codex-style-skills', createSnapshotStore: snapshot, console
  });
  const pins = {
    getSnapshot: pinStore.getSnapshot,
    setPinned(id, value) {
      calls.push(['pin', id, value]);
      const current = pinStore.getSnapshot();
      if (id === 'plugins' || value === !current.unpinned.includes(id)) return;
      pinStore.set({ ...current, unpinned: value ? current.unpinned.filter(key => key !== id) : [...current.unpinned, id] });
    }
  };
  const sidebar = {
    hide() { calls.push(['hide']); },
    pins: { canPin: id => pinStore.getSnapshot().available && id !== 'plugins' },
    pinMenu: { open: entry => calls.push(['menu', entry.id]) }
  };
  return { api, pinStore, pins, calls, panels, actions, sidebar };
}

test('sidebar navigation pins move destinations between first level and More', () => {
  const f = navigationFixture();
  const model = f.api.buildSidebarNavigation(
    { activePanelId: 'schedules' }, f.panels, f.pinStore.getSnapshot(), f.actions, false
  );
  assert.deepEqual(model.primaryRows.map(row => row.id), ['plugins', 'context-a']);
  assert.deepEqual(model.unpinnedRows.map(row => row.id), ['schedules', 'context-b']);
  assert.deepEqual(model.moreRows.map(row => row.id), ['schedules', 'context-b']);
  assert.equal(model.activePanelId, 'schedules');
  assert.equal(model.canPin, true);
  f.pins.setPinned('schedules', true);
  const repinned = f.api.buildSidebarNavigation(
    { activePanelId: 'schedules' }, f.panels, f.pinStore.getSnapshot(), f.actions, false
  );
  assert.deepEqual(repinned.primaryRows.map(row => row.id), ['plugins', 'schedules', 'context-a']);
  assert.deepEqual(repinned.unpinnedRows.map(row => row.id), ['context-b']);
  assert.deepEqual(repinned.moreRows.map(row => row.id), ['context-b']);
  assert.deepEqual(f.calls, [['pin', 'schedules', true]]);
  const noPins = f.api.buildSidebarNavigation(
    { activePanelId: null }, f.panels, { available: false, unpinned: [] }, f.actions, false
  );
  assert.deepEqual(noPins.primaryRows.map(row => row.id), ['plugins', 'schedules', 'context-a', 'context-b']);
  assert.equal(noPins.unpinnedRows.length, 0);
  assert.equal(noPins.moreRows.length, 0);
});

test('context operation targets the requested id and remains unavailable without the host adapter', () => {
  const f = navigationFixture();
  let prevented = 0;
  const event = { type: 'keydown', preventDefault() { prevented++; }, stopPropagation() {} };
  assert.equal(f.api.openSidebarPinContext(event, f.sidebar, { id: 'context-a', label: '同名插件' }, {}), true);
  assert.deepEqual(f.calls, [['menu', 'context-a']]);
  f.pinStore.set({ available: false, unpinned: [] });
  assert.equal(f.api.openSidebarPinContext(event, f.sidebar, { id: 'context-b', label: '同名插件' }, {}), false);
  assert.equal(prevented, 1);
});
