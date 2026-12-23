import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readFile, readdir, rm, unlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import {
  applyNotificationsHost,
  completionNoticeOf,
  createNotificationInbox,
} from '../src/notifications-host.mjs';

const DAY = 86_400_000;
const DEFAULT_NOTIFICATION_RETENTION_DAYS = 3;
const NOTIFICATION_RETENTION_DAYS = [0, 1, 3, 7, 14, 30];
const NOW = 400 * DAY;
const session = { id: 'main', header: {} };
const end = (seq = 7, kind = 'completed') => ({
  type: 'turn/end', seq, time: 1000 + seq, data: { turn: 1, reason: { kind } }
});
const completion = (seq = 7, sessionId = 'main', time = 1000 + seq) => ({
  id: `completion:${JSON.stringify([sessionId, seq])}`,
  sessionId,
  kind: 'completion',
  seq,
  time,
  read: false,
});
const v1Record = (seq = 7, sessionId = 'main', time = 1000 + seq) => ({
  sessionId, seq, time, read: false
});
const pending = (name = 'request-1', kind = 'approval', sessionId = 'main') => ({
  id: `pending:${JSON.stringify([kind, sessionId, name])}`,
  sessionId,
  kind,
});
const inboxDir = dir => join(dir, 'codex-style-notifications');
const inboxFile = dir => join(inboxDir(dir), 'v1.json');
const rowShape = ({ id, sessionId, kind, seq, read }) => ({ id, sessionId, kind, seq, read });

async function tempProfile(t) {
  const profileDir = await mkdtemp(join(tmpdir(), 'dsc-notifications-'));
  t.after(() => rm(profileDir, { recursive: true, force: true }));
  return profileDir;
}

function openInbox(t, profileDir, {
  onWriteError = () => {},
  now = () => NOW,
  retentionDays = 0,
  ...rest
} = {}) {
  const inbox = createNotificationInbox({ profileDir, onWriteError, now, retentionDays, ...rest });
  t.after(() => inbox.dispose());
  return inbox;
}

async function snapshot(inbox) {
  const watch = inbox.watch(new AbortController().signal);
  try { return (await watch.next()).value; }
  finally { await watch.return(); }
}

async function writeStored(dir, version, items) {
  await mkdir(inboxDir(dir));
  await writeFile(inboxFile(dir), JSON.stringify({ version, items }));
}

test('only a valid committed success in a top-level session becomes a v2 completion record', () => {
  assert.deepEqual(completionNoticeOf(session, end()), completion());
  assert.deepEqual(
    completionNoticeOf({ ...session, header: { parentSession: 'source' } }, end()),
    completion(),
    'ordinary forks are not subagents',
  );
  assert.equal(completionNoticeOf({ ...session, header: { origin: 'subagent' } }, end()), null);
  for (const kind of ['aborted', 'failed', 'blocked']) {
    assert.equal(completionNoticeOf(session, end(7, kind)), null);
  }
  for (const event of [{ ...end(), type: 'turn/start' }, end(-1), end(NaN), { ...end(), time: -1 }]) {
    assert.equal(completionNoticeOf(session, event), null);
  }
  assert.equal(completionNoticeOf({ ...session, id: '' }, end()), null);
  assert.equal(completionNoticeOf({ ...session, id: 'x'.repeat(257) }, end()), null);
});

test('v1 records migrate to v2, keep order/read state, and deduplicate by stable id', async t => {
  const dir = await tempProfile(t);
  await writeStored(dir, 1, [v1Record(1), v1Record(7, 'fork')]);
  const inbox = openInbox(t, dir);
  assert.deepEqual(
    await Promise.all([
      inbox.append(completion(1)),
      inbox.append(completion()),
      inbox.append(completion()),
      inbox.append(completion(7, 'fork')),
    ]),
    [false, true, false, false],
  );
  await Promise.all([inbox.markRead(completion().id), inbox.markRead(completion(7, 'fork').id)]);
  await inbox.markRead('missing');
  const items = [
    { ...completion(), read: true },
    completion(1),
    { ...completion(7, 'fork'), read: true },
  ];
  assert.deepEqual(await snapshot(inbox), items);
  assert.deepEqual(JSON.parse(await readFile(inboxFile(dir), 'utf8')), { version: 2, items });
  assert.deepEqual(await readdir(inboxDir(dir)), ['v1.json']);
  await inbox.dispose();

  const reopened = openInbox(t, dir);
  assert.deepEqual(await snapshot(reopened), items);
  assert.deepEqual(await snapshot(openInbox(t, await tempProfile(t))), []);
});

test('default retention is three days and removes expired v2 records on load', async t => {
  assert.equal(DEFAULT_NOTIFICATION_RETENTION_DAYS, 3);
  const dir = await tempProfile(t);
  await writeStored(dir, 2, [
    completion(3, 'main', NOW),
    completion(2, 'main', NOW - 3 * DAY),
    completion(1, 'main', NOW - 3 * DAY + 1),
  ]);
  const inbox = createNotificationInbox({ profileDir: dir, now: () => NOW });
  t.after(() => inbox.dispose());
  assert.deepEqual((await snapshot(inbox)).map(row => row.seq), [3, 1]);
  assert.deepEqual(
    JSON.parse(await readFile(inboxFile(dir), 'utf8')).items.map(row => row.seq),
    [3, 1],
  );
});

test('retention supports exactly 0/1/3/7/14/30 and treats 0 as no age cleanup', async t => {
  assert.deepEqual(NOTIFICATION_RETENTION_DAYS, [0, 1, 3, 7, 14, 30]);
  for (const days of NOTIFICATION_RETENTION_DAYS) {
    const dir = await tempProfile(t);
    const boundary = NOW - days * DAY;
    await writeStored(dir, 2, [
      completion(2, 'main', days === 0 ? NOW - 365 * DAY : boundary),
      completion(1, 'main', days === 0 ? NOW - 366 * DAY : boundary + 1),
    ]);
    const inbox = openInbox(t, dir, { retentionDays: days });
    const rows = await snapshot(inbox);
    assert.deepEqual(rows.map(row => row.seq), days === 0 ? [2, 1] : [1], `${days} day retention`);
  }
});

test('setRetentionDays prunes immediately and reports only removed records', async t => {
  const dir = await tempProfile(t);
  const inbox = openInbox(t, dir, { retentionDays: 0 });
  await inbox.append(completion(1, 'main', NOW - 2 * DAY));
  await inbox.append(completion(2, 'main', NOW));
  assert.equal((await snapshot(inbox)).length, 2);
  assert.equal(await inbox.setRetentionDays(1), 1);
  assert.deepEqual((await snapshot(inbox)).map(row => row.seq), [2]);
  assert.equal(await inbox.setRetentionDays(1), 0);
});

test('retention keeps one timer at the earliest expiry and re-arms after cleanup', async t => {
  const dir = await tempProfile(t);
  let now = NOW;
  const delays = [];
  let timer;
  await writeStored(dir, 2, [
    completion(1, 'main', NOW - 6 * 60 * 60 * 1000),
    completion(2, 'main', NOW - 12 * 60 * 60 * 1000),
  ]);
  const inbox = createNotificationInbox({
    profileDir: dir,
    now: () => now,
    retentionDays: 1,
    setTimer(callback, delay) {
      delays.push(delay);
      timer = callback;
      return { unref() {} };
    },
    clearTimer() {},
  });
  t.after(() => inbox.dispose());
  assert.deepEqual(await snapshot(inbox), [
    completion(1, 'main', NOW - 6 * 60 * 60 * 1000),
    completion(2, 'main', NOW - 12 * 60 * 60 * 1000),
  ]);
  assert.equal(delays.length, 1);
  assert.equal(delays[0], 12 * 60 * 60 * 1000);
  now += 13 * 60 * 60 * 1000;
  timer();
  await waitUntil(() => delays.length === 2, 'cleanup should re-arm for the next expiry');
  assert.deepEqual(await snapshot(inbox), [completion(1, 'main', NOW - 6 * 60 * 60 * 1000)]);
  assert.equal(delays[1], 5 * 60 * 60 * 1000);
  now += 6 * 60 * 60 * 1000;
  timer();
  await waitUntil(async () => (await snapshot(inbox)).length === 0, 'final expiry should clear the inbox');
  assert.equal(delays.length, 2, 'an empty inbox schedules no further timer');
});

test('expiry timer uses the earliest timestamp when stored order is unsorted', async t => {
  const dir = await tempProfile(t);
  const delays = [];
  await writeStored(dir, 2, [
    completion(1, 'main', NOW - 23 * 60 * 60 * 1000),
    completion(2, 'main', NOW - 60 * 60 * 1000),
  ]);
  const inbox = createNotificationInbox({
    profileDir: dir,
    now: () => NOW,
    retentionDays: 1,
    setTimer(callback, delay) {
      delays.push(delay);
      return { unref() {} };
    },
    clearTimer() {},
  });
  t.after(() => inbox.dispose());
  assert.equal((await snapshot(inbox)).length, 2);
  assert.equal(delays.length, 1);
  assert.equal(delays[0], 60 * 60 * 1000);
});

test('expiry timer backs off when a prune cannot persist', async t => {
  const dir = await tempProfile(t);
  let now = NOW;
  let timer;
  const delays = [];
  const warnings = [];
  await writeStored(dir, 2, [completion(1, 'main', NOW - 23 * 60 * 60 * 1000)]);
  const inbox = createNotificationInbox({
    profileDir: dir,
    now: () => now,
    retentionDays: 1,
    onWriteError: error => warnings.push(error),
    setTimer(callback, delay) {
      delays.push(delay);
      timer = callback;
      return { unref() {} };
    },
    clearTimer() {},
  });
  t.after(() => inbox.dispose());
  assert.equal((await snapshot(inbox)).length, 1);
  await rm(inboxDir(dir), { recursive: true, force: true });
  await writeFile(inboxDir(dir), 'blocking the inbox directory');
  now += 2 * 60 * 60 * 1000;
  timer();
  await waitUntil(() => delays.length === 2, 'failed prune should schedule a bounded retry');
  assert.ok(delays[1] >= 60_000, `retry delay must be throttled, received ${delays[1]}`);
  assert.ok(warnings.length >= 1);
});

test('inbox retains the latest 100 v2 records and ignores malformed stored rows', async t => {
  const dir = await tempProfile(t);
  const reports = [];
  await writeStored(dir, 2, [
    null,
    { ...completion(300), read: 'bad' },
    ...Array.from({ length: 103 }, (_, i) => completion(102 - i)),
  ]);
  const inbox = openInbox(t, dir, { onWriteError: error => reports.push(error) });
  assert.equal((await snapshot(inbox)).length, 100);
  await inbox.append(completion(103));
  assert.deepEqual(
    (await snapshot(inbox)).map(row => row.seq),
    Array.from({ length: 100 }, (_, i) => 103 - i),
  );
  assert.equal(reports.length, 1);
  const corrupt = await tempProfile(t);
  await writeStored(corrupt, 2, []);
  await writeFile(inboxFile(corrupt), '{broken');
  assert.deepEqual(await snapshot(openInbox(t, corrupt, { onWriteError: error => reports.push(error) })), []);
  assert.equal(reports.length, 2);
});

test('failed persistence leaves a record in memory but a failed read mutation stays unread', async t => {
  const dir = await tempProfile(t);
  const errors = [];
  const inbox = openInbox(t, dir, { onWriteError: error => errors.push(error) });
  await snapshot(inbox);
  await writeFile(inboxDir(dir), 'blocking the inbox directory');
  assert.equal(await inbox.append(completion()), true);
  assert.deepEqual(await snapshot(inbox), [completion()]);
  await assert.rejects(inbox.markRead(completion().id));
  assert.deepEqual(await snapshot(inbox), [completion()]);
  assert.ok(errors.length >= 1);
  await unlink(inboxDir(dir));
  await inbox.markRead(completion().id);
  assert.deepEqual(JSON.parse(await readFile(inboxFile(dir), 'utf8')).items, [{ ...completion(), read: true }]);
});

test('watch observes the latest full frame and promptly finishes on cancel or unload', async t => {
  const inbox = openInbox(t, await tempProfile(t));
  const controller = new AbortController();
  const first = inbox.watch(controller.signal);
  assert.deepEqual(await first.next(), { value: [], done: false });
  await inbox.append(completion());
  await inbox.append(completion(8));
  assert.deepEqual(await first.next(), { value: [completion(8), completion()], done: false });
  const pendingNext = first.next();
  controller.abort();
  assert.deepEqual(await pendingNext, { value: undefined, done: true });
  const second = inbox.watch(new AbortController().signal);
  await second.next();
  const untilUnload = second.next();
  await inbox.dispose();
  assert.deepEqual(await untilUnload, { value: undefined, done: true });
});

async function hostFixture(t, options = {}) {
  const profileDir = await mkdtemp(join(tmpdir(), 'dsc-notifications-'));
  const listeners = new Set();
  const cleanups = [];
  const scopes = new Map();
  let Service;
  let volatileUpdate;
  let notifications = options.enabled ?? true;
  let retentionDays = options.retentionDays ?? 0;
  const ctx = {
    fiber: {},
    logger: { warn: (...args) => options.warnings?.push(args) },
    inject(names, mount) {
      const list = Array.isArray(names) ? names : [names];
      const values = {};
      const scope = {
        effect: ctx.effect,
        on: ctx.on,
      };
      for (const name of list) {
        Object.defineProperty(scope, name, { configurable: true, get: () => values[name] });
      }
      const entry = { list, values, mount, scope, called: false };
      entry.maybe = () => {
        if (entry.called || !entry.list.every(name => values[name] !== undefined)) return;
        entry.called = true;
        mount(scope);
      };
      for (const name of list) {
        const entries = scopes.get(name) ?? new Set();
        entries.add(entry);
        scopes.set(name, entries);
      }
      entry.maybe();
    },
    profileContext: { dir: profileDir },
    on(name, handler, settings) {
      if (name === 'loader/volatile-update') {
        assert.notEqual(settings?.global, true, 'preference updates are scoped to their owning fiber');
        volatileUpdate = handler;
        return () => { volatileUpdate = undefined; };
      }
      assert.equal(name, 'session/event');
      assert.deepEqual(settings, { global: true });
      listeners.add(handler);
      return () => listeners.delete(handler);
    },
    effect(effect) { cleanups.push(effect()); },
    plugin(service) { Service = service; },
  };
  class TypertRemoteService {
    constructor(inner, namespace) {
      assert.equal(namespace, 'codexStyleNotifications');
      this.ctx = inner;
    }
  }
  const Remote = arg => typeof arg === 'object' ? () => {} : undefined;
  applyNotificationsHost(ctx, { Remote, TypertRemoteService }, {
    config: {
      notifications: { get: () => notifications },
      notificationRetentionDays: { get: () => retentionDays },
    },
    settingsSupported: options.settingsSupported === true,
    runtime: options.runtime ?? process,
  });
  const dispose = async () => {
    for (const cleanup of cleanups.splice(0).reverse()) await cleanup();
  };
  t.after(async () => { await dispose(); await rm(profileDir, { recursive: true, force: true }); });
  return {
    profileDir,
    listeners,
    dispose,
    bind(name, provider) {
      for (const entry of scopes.get(name) ?? []) {
        entry.values[name] = provider;
        entry.maybe();
      }
    },
    updateNotifications(value) {
      notifications = value;
      volatileUpdate?.([['notifications']]);
    },
    updateRetention(value) {
      retentionDays = value;
      volatileUpdate?.([['notificationRetentionDays']]);
    },
    fiber: ctx.fiber,
    client: kind => new Service(kind ? { invocation: { peer: { principal: { kind } } } } : {}),
    async emit(source, event) {
      await Promise.all([...listeners].map(listener => listener(source, event)));
    },
  };
}

async function clientSnapshot(client) {
  const watch = client.watch(new AbortController().signal);
  try { return (await watch.next()).value; }
  finally { await watch.return(); }
}

test('host exposes four owner-only methods and records every pending kind', async t => {
  const host = await hostFixture(t);
  const owner = host.client('owner');
  assert.equal(host.listeners.size, 1);
  assert.deepEqual(await clientSnapshot(owner), []);
  await host.emit(session, end());
  await host.emit(session, end());

  const requests = [
    pending('approval-1', 'approval'),
    pending('question-1', 'question'),
    pending('plan-1', 'plan-review'),
    pending('other-1', 'other'),
  ];
  for (const request of requests) {
    assert.deepEqual(await owner.recordInteraction(request), { added: true });
  }
  assert.deepEqual(await owner.recordInteraction(requests[0]), { added: false });

  const rows = await clientSnapshot(owner);
  assert.deepEqual(rows.map(row => row.kind), ['other', 'plan-review', 'question', 'approval', 'completion']);
  for (const row of rows.slice(0, 4)) {
    assert.equal(row.read, false);
    assert.ok(Number.isSafeInteger(row.time) && row.time > 0);
    assert.equal(typeof row.seq, 'undefined');
  }

  for (const kind of ['visitor', undefined]) {
    const restricted = host.client(kind);
    await assert.rejects(restricted.watch(new AbortController().signal).next(), /profile/);
    await assert.rejects(restricted.markRead({ id: completion().id }), /profile/);
    await assert.rejects(restricted.markAllRead(), /profile/);
    await assert.rejects(restricted.recordInteraction(requests[1]), /profile/);
  }
  await assert.rejects(owner.markRead({}), /通知标识/);
  await assert.rejects(owner.recordInteraction({ ...requests[0], id: completion().id }), /待处理通知/);
  await assert.rejects(owner.recordInteraction({ ...requests[0], kind: 'completion' }), /待处理通知/);
});

test('markRead and markAllRead are atomic, idempotent, and keep later records unread', async t => {
  const host = await hostFixture(t);
  const owner = host.client('owner');
  const first = pending('first', 'approval');
  const second = pending('second', 'question');
  await owner.recordInteraction(first);
  await owner.recordInteraction(second);
  await host.emit(session, end(1));

  assert.deepEqual(await owner.markRead({ id: first.id }), { read: true });
  assert.equal((await clientSnapshot(owner)).find(row => row.id === first.id).read, true);
  assert.deepEqual(await owner.markAllRead(), { read: 2 });
  assert.deepEqual(await owner.markAllRead(), { read: 0 });

  const later = pending('later', 'plan-review');
  await owner.recordInteraction(later);
  const rows = await clientSnapshot(owner);
  assert.equal(rows.find(row => row.id === later.id).read, false);
  assert.equal(rows.filter(row => row.read).length, 3);
});

test('concurrent append after markAllRead remains unread', async t => {
  const inbox = openInbox(t, await tempProfile(t));
  await inbox.append(completion(1));
  const marking = inbox.markAllRead();
  const appending = inbox.append(completion(2));
  assert.deepEqual(await Promise.all([marking, appending]), [1, true]);
  assert.deepEqual(await snapshot(inbox), [{ ...completion(2), read: false }, { ...completion(1), read: true }]);
});

test('failed markAllRead leaves every record unread', async t => {
  const dir = await tempProfile(t);
  const inbox = openInbox(t, dir);
  await inbox.append(completion(1));
  await inbox.append(completion(2));
  await snapshot(inbox);
  await rm(inboxDir(dir), { recursive: true, force: true });
  await writeFile(inboxDir(dir), 'blocking the inbox directory');
  await assert.rejects(inbox.markAllRead());
  assert.deepEqual((await snapshot(inbox)).map(row => row.read), [false, false]);
  await unlink(inboxDir(dir));
});

test('retention preference updates prune Host records without rebuilding the service', async t => {
  const host = await hostFixture(t, { retentionDays: 0, settingsSupported: true });
  bindSettings(host);
  const owner = host.client('owner');
  const current = Date.now();
  await host.emit({ id: 'old', header: {} }, { ...end(1), time: current - 2 * DAY });
  await host.emit(session, { ...end(2), time: current });
  assert.equal((await clientSnapshot(owner)).length, 2);
  host.updateRetention(1);
  await waitUntil(async () => (await clientSnapshot(owner)).length === 1, 'retention update did not prune');
  const [row] = await clientSnapshot(owner);
  assert.equal(row.seq, 2);
  assert.equal(row.time, current);
});

const desktopRuntime = {
  platform: 'win32',
  env: { SystemRoot: 'C:\\Windows', DSH_DESKTOP_NODE_EXECUTABLE: 'D:\\DeepSeek Harness\\DeepSeek Harness.exe' },
  execPath: 'D:\\standalone\\node.exe',
  versions: {},
};
const toastOptions = overrides => ({
  settingsSupported: true,
  runtime: desktopRuntime,
  warnings: [],
  retentionDays: 0,
  ...overrides,
});
const bindSettings = host => host.bind('settings', {
  configure(policy, owner) {
    assert.deepEqual(policy, { auto: false });
    assert.equal(owner, host.fiber);
    return () => {};
  }
});
function aborted(signal) {
  return new Promise(resolve => {
    if (signal.aborted) resolve({ exitCode: null });
    else signal.addEventListener('abort', () => resolve({ exitCode: null }), { once: true });
  });
}
async function waitUntil(check, label, ms = 3000) {
  const until = Date.now() + ms;
  while (!(await check())) {
    if (Date.now() >= until) assert.fail(label);
    await delay(10);
  }
}

function captureToastPayloads(host, holdFirst) {
  const sent = [];
  host.bind('subprocess', { spawn(spec) {
    const textFile = key => {
      const index = spec.argv.indexOf(key);
      return index === -1 ? undefined : spec.argv[index + 1];
    };
    const done = (async () => {
      const projectFile = textFile('-ProjectFile');
      const payload = await Promise.all([
        readFile(textFile('-TitleFile'), 'utf8'),
        projectFile ? readFile(projectFile, 'utf8') : Promise.resolve(''),
        readFile(textFile('-BodyFile'), 'utf8'),
      ]);
      sent.push(payload);
      if (holdFirst && sent.length === 1) await Promise.race([holdFirst, aborted(spec.signal)]);
      return { exitCode: 0 };
    })();
    return { done };
  } });
  return sent;
}

function bindSessionTitles(host, sessions, titles, reads = []) {
  host.bind('sessions', {
    get(id) { return sessions.find(item => item.id === id); },
  });
  host.bind('sessionProjections', {
    snapshot(source, keys) {
      reads.push([source.id, keys]);
      return { values: { title: titles.get(source) } };
    },
  });
}

function bindWorkspaceProjects(host, workspaces, reads = []) {
  host.bind('workspaceRegistry', {
    list() {
      reads.push(workspaces.map(workspace => [workspace.path, workspace.title]));
      return workspaces;
    },
  });
}

test('Windows Toast renders project on the line above session title in separate text nodes', async () => {
  const script = await readFile(new URL('../src/notifications/toast.ps1', import.meta.url), 'utf8');
  assert.match(script, /ToastGeneric"><text\/><text\/><text\/><\/binding>/);
  assert.match(script, /\[void\]\$nodes\.Item\(1\)\.AppendChild\(\$doc\.CreateTextNode\(\$project\)\)/);
  assert.match(script, /\[void\]\$nodes\.Item\(2\)\.AppendChild\(\$doc\.CreateTextNode\(\$body\)\)/);
  assert.match(script, /\$unused = \$nodes\.Item\(2\)/);
  assert.match(script, /RemoveChild\(\$unused\)/);
});

test('Windows Toast uses each session title committed for completion and pending records', async t => {
  const host = await hostFixture(t, toastOptions());
  bindSettings(host);
  const firstSession = { id: 'first', header: {} };
  const fork = { id: 'fork', header: { parentSession: 'first' } };
  const titles = new Map([
    [firstSession, '修复侧栏 & <搜索> 🔍'],
    [fork, '\t第二条\r\n会话\u0000\uD800\uFFFE\uFFFF 🚀  '],
  ]);
  const reads = [];
  bindSessionTitles(host, [firstSession, fork], titles, reads);
  let release;
  const holdFirst = new Promise(resolve => { release = resolve; });
  t.after(release);
  const sent = captureToastPayloads(host, holdFirst);

  const firstAppend = host.emit(firstSession, end(1));
  titles.set(firstSession, '入箱完成前另一个名称');
  await firstAppend;
  await waitUntil(() => sent.length === 1, 'first completion did not reach Toast');
  await host.emit(fork, end(2));
  assert.equal(sent.length, 1, 'the next Toast waits behind the active Toast');
  titles.set(fork, '等待投递时的新名称');
  release();
  await waitUntil(() => sent.length === 2, 'queued fork did not reach Toast');

  assert.deepEqual(sent, [
    ['会话已完成', '', '修复侧栏 & <搜索> 🔍'],
    ['会话已完成', '', '第二条 会话 🚀'],
  ]);
  assert.deepEqual(reads, [['first', ['title']], ['fork', ['title']]]);
  const rows = await clientSnapshot(host.client('owner'));
  assert.deepEqual(rows.map(row => row.id), [completion(2, fork.id).id, completion(1, firstSession.id).id]);
});

test('Windows Toast maps every notification kind and does not resend duplicate pending records', async t => {
  const host = await hostFixture(t, toastOptions());
  bindSettings(host);
  const pendingSession = { id: 'waiting', header: {} };
  const titles = new Map([[session, '完成会话'], [pendingSession, '等待会话']]);
  bindSessionTitles(host, [session, pendingSession], titles);
  const sent = captureToastPayloads(host);

  await host.emit(session, end(1));
  const requests = [
    pending('approval-1', 'approval', 'waiting'),
    pending('question-1', 'question', 'waiting'),
    pending('plan-1', 'plan-review', 'waiting'),
    pending('other-1', 'other', 'waiting'),
  ];
  const owner = host.client('owner');
  for (const request of requests) await owner.recordInteraction(request);
  await owner.recordInteraction(requests[0]);
  await waitUntil(() => sent.length === 5, 'all notification kinds should reach Toast');

  assert.deepEqual(sent, [
    ['会话已完成', '', '完成会话'],
    ['等待审批', '', '等待会话'],
    ['等待回答', '', '等待会话'],
    ['计划待审', '', '等待会话'],
    ['等待处理', '', '等待会话'],
  ]);
  assert.equal((await clientSnapshot(owner)).length, 5);
});

test('Windows Toast keeps its legacy copy without a usable title', async t => {
  const host = await hostFixture(t, toastOptions());
  bindSettings(host);
  const sent = captureToastPayloads(host);
  const firstAppend = host.emit(session, end(1));
  let value = '投影挂载后的标题';
  let reads = 0;
  host.bind('sessions', { get: id => id === session.id ? session : undefined });
  host.bind('sessionProjections', { snapshot() {
    reads++;
    if (value instanceof Error) throw value;
    return { values: { title: value } };
  } });
  await firstAppend;

  const invalidTitles = [null, undefined, 42, '\t\u0000\uD800\uFFFF \n', new Error('projection unavailable')];
  for (const [i, invalid] of invalidTitles.entries()) {
    value = invalid;
    await host.emit(session, end(i + 2));
  }
  const toastCount = invalidTitles.length + 1;
  await waitUntil(() => sent.length === toastCount, 'each accepted success should use fallback text');

  value = '后来才提交的标题';
  host.updateNotifications(false);
  await host.emit(session, end(toastCount + 1));
  host.updateNotifications(true);
  assert.equal(reads, invalidTitles.length, 'do not read while disabled or retrospectively');
  assert.deepEqual(sent, Array.from({ length: toastCount }, () => ['DSH Codex Style', '', '会话已完成']));
  assert.deepEqual(
    (await clientSnapshot(host.client('owner'))).map(row => row.id),
    Array.from({ length: toastCount + 1 }, (_, i) => completion(toastCount + 1 - i).id),
  );
});

test('session title lookup failure never blocks the inbox or Toast fallback', async t => {
  const host = await hostFixture(t, toastOptions());
  bindSettings(host);
  const sent = captureToastPayloads(host);
  host.bind('sessions', { get() { throw new Error('session lookup failed'); } });
  host.bind('sessionProjections', { snapshot() { throw new Error('projection failed'); } });
  await host.emit(session, end(1));
  assert.deepEqual((await clientSnapshot(host.client('owner'))).map(row => row.id), [completion(1).id]);
  await waitUntil(() => sent.length === 1, 'fallback Toast should still be sent');
  assert.deepEqual(sent[0], ['DSH Codex Style', '', '会话已完成']);
});

test('Windows notifications honor the settings lifecycle, drop stale work, and never send history', async t => {
  const host = await hostFixture(t, toastOptions());
  const calls = [];
  const sent = [];
  bindSettings(host);
  let release;
  const held = new Promise(resolve => { release = resolve; });
  host.bind('sessions', { get: id => id === session.id ? session : undefined });
  host.bind('sessionProjections', { snapshot() { return { values: { title: '会话标题' } }; } });
  host.bind('subprocess', { spawn(spec) {
    const call = calls.push(spec);
    const deliver = async () => {
      const titleFile = spec.argv[spec.argv.indexOf('-TitleFile') + 1];
      const bodyFile = spec.argv[spec.argv.indexOf('-BodyFile') + 1];
      sent.push([await readFile(titleFile, 'utf8'), await readFile(bodyFile, 'utf8')]);
      if (call === 1) await Promise.race([held, aborted(spec.signal)]);
      return { exitCode: 0 };
    };
    return { done: deliver() };
  } });
  t.after(release);
  const owner = host.client('owner');
  assert.deepEqual(await clientSnapshot(owner), []);
  assert.equal(calls.length, 0);
  await host.emit(session, end(1));
  await waitUntil(() => sent.length === 1, 'first success did not launch');
  const [spec] = calls;
  assert.equal(spec.cwd, host.profileDir);
  assert.equal(spec.graceMs, 500);
  assert.deepEqual(spec.stdio, { stdin: 'ignore', stdout: { maxBytes: 8192 }, stderr: { maxBytes: 8192 } });
  assert.deepEqual(spec.argv.slice(0, 6), [
    'C:\\Windows\\System32\\WindowsPowerShell\\v1.0\\powershell.exe', '-NoProfile', '-NonInteractive', '-WindowStyle', 'Hidden', '-File',
  ]);
  assert.match(spec.argv[6], /[\\/]notifications[\\/]toast\.ps1$/);
  assert.deepEqual(spec.argv.slice(7, 10), ['-DesktopExecutable', desktopRuntime.env.DSH_DESKTOP_NODE_EXECUTABLE, '-TitleFile']);
  assert.deepEqual(sent[0], ['会话已完成', '会话标题']);

  await host.emit(session, end(2));
  const beforeOff = host.emit(session, end(3));
  host.updateNotifications(false);
  const whileOff = host.emit(session, end(4));
  host.updateNotifications(true);
  await Promise.all([beforeOff, whileOff]);
  release();
  await host.emit(session, end(5));
  await host.emit(session, end(5));
  await waitUntil(() => sent.length === 2, 'only the new success should send after the toggle');
  await assert.rejects(readFile(spec.argv[10]), { code: 'ENOENT' }, 'settled Toast files are removed');
  assert.deepEqual(
    (await clientSnapshot(owner)).map(row => row.seq),
    [5, 4, 3, 2, 1],
  );
  assert.equal(calls.length, 2);
});

test('missing settings or desktop capability leaves only the inbox active', async t => {
  for (const options of [
    toastOptions({ settingsSupported: false }),
    toastOptions({ enabled: false }),
    toastOptions({ runtime: { ...desktopRuntime, platform: 'linux' } }),
    toastOptions({ runtime: { ...desktopRuntime, env: { SystemRoot: 'C:\\Windows' } } }),
  ]) {
    const host = await hostFixture(t, options);
    bindSettings(host);
    let spawned = false;
    host.bind('subprocess', { spawn() { spawned = true; return { done: Promise.resolve({ exitCode: 0 }) }; } });
    await host.emit(session, end());
    assert.deepEqual(await clientSnapshot(host.client('owner')), [completion()]);
    await host.emit(session, end(2));
    const response = await host.client('owner').recordInteraction(pending('still-works', 'question'));
    assert.deepEqual(response, { added: true });
    assert.equal((await clientSnapshot(host.client('owner'))).length, 2);
    await host.dispose();
    assert.equal(spawned, false);
  }
});

test('Windows delivery fails independently, times out, and unload aborts active work', { timeout: 12000 }, async t => {
  const options = toastOptions();
  const host = await hostFixture(t, options);
  bindSettings(host);
  host.bind('sessions', { get: id => id === session.id ? session : undefined });
  host.bind('sessionProjections', { snapshot() { return { values: { title: '会话' } }; } });
  const calls = [];
  host.bind('subprocess', { spawn(spec) {
    calls.push(spec);
    if (calls.length === 1) return { done: Promise.resolve({ exitCode: 3 }) };
    if (calls.length === 2) throw Error('test spawn failure');
    return { done: new Promise(resolve => {
      spec.signal.addEventListener('abort', () => resolve({ exitCode: null }), { once: true });
    }) };
  } });
  for (const seq of [1, 2, 3, 4]) await host.emit(session, end(seq));
  await waitUntil(() => calls.length === 4, 'timeout should abort the third and allow the fourth', 7500);
  assert.equal(calls[2].signal.aborted, true);
  assert.equal(calls[2].signal.reason.name, 'TimeoutError');
  assert.equal(calls[3].signal.aborted, false);
  assert.ok(options.warnings.length >= 3);
  assert.deepEqual(
    (await clientSnapshot(host.client('owner'))).map(row => row.seq),
    [4, 3, 2, 1],
  );
  await host.dispose();
  assert.equal(calls[3].signal.aborted, true);
});

test('notification queue bounds pending Windows launches independently of inbox capacity', { timeout: 15000 }, async t => {
  const host = await hostFixture(t, toastOptions());
  bindSettings(host);
  host.bind('sessions', { get: id => id === session.id ? session : undefined });
  host.bind('sessionProjections', { snapshot() { return { values: { title: '会话' } }; } });
  let launches = 0;
  let release;
  const held = new Promise(resolve => { release = resolve; });
  t.after(release);
  host.bind('subprocess', { spawn(spec) {
    return { done: ++launches === 1 ? Promise.race([held, aborted(spec.signal)]) : Promise.resolve({ exitCode: 0 }) };
  } });
  await host.emit(session, end(0));
  await waitUntil(() => launches === 1, 'first success did not launch');
  for (let seq = 1; seq <= 103; seq++) await host.emit(session, end(seq));
  assert.equal(launches, 1);
  release({ exitCode: 0 });
  await waitUntil(() => launches >= 101, '100 waiting successes should launch', 9500);
  assert.equal(launches, 101);
  await host.emit(session, end(104));
  await waitUntil(() => launches >= 102, 'new success after draining should launch');
  const rows = await clientSnapshot(host.client('owner'));
  assert.equal(rows[0].seq, 104);
  assert.equal(rows.length, 100);
});

test('Windows Toast uses captured project and session names for every notification kind', async t => {
  const host = await hostFixture(t, toastOptions());
  bindSettings(host);
  const completed = { id: 'alpha-complete', header: { cwd: 'C:\\work\\alpha' } };
  const waiting = { id: 'alpha-waiting', header: { cwd: 'C:\\work\\alpha' } };
  const other = { id: 'beta-complete', header: { parentSession: completed.id, cwd: 'C:\\work\\beta' } };
  const titles = new Map([
    [completed, '修复侧栏 & <搜索> 🔍'],
    [waiting, '核对发布清单'],
    [other, '修复侧栏 & <搜索> 🔍'],
  ]);
  const workspaces = [
    { path: 'C:\\work\\alpha', title: '阿尔法 & 核心' },
    { path: 'C:\\work\\beta', title: '贝塔计划' },
  ];
  bindSessionTitles(host, [completed, waiting, other], titles);
  bindWorkspaceProjects(host, workspaces);
  let release;
  const held = new Promise(resolve => { release = resolve; });
  t.after(release);
  const sent = captureToastPayloads(host, held);

  const first = host.emit(completed, end(1));
  titles.set(completed, '入箱前改名');
  workspaces[0].title = '阿尔法新名称';
  await first;
  await waitUntil(() => sent.length === 1, 'first project Toast did not send');
  await host.emit(other, end(2));
  titles.set(other, '排队时改名');
  workspaces[1].title = '排队时项目改名';
  release();
  await waitUntil(() => sent.length === 2, 'queued project Toast did not send');

  const owner = host.client('owner');
  const requests = [
    pending('approval-1', 'approval', waiting.id),
    pending('question-1', 'question', waiting.id),
    pending('plan-1', 'plan-review', waiting.id),
    pending('other-1', 'other', waiting.id),
  ];
  for (const request of requests) await owner.recordInteraction(request);
  await owner.recordInteraction(requests[0]);
  await waitUntil(() => sent.length === 6, 'all project-aware pending kinds should send');

  assert.deepEqual(sent, [
    ['会话已完成', '阿尔法 & 核心', '修复侧栏 & <搜索> 🔍'],
    ['会话已完成', '贝塔计划', '修复侧栏 & <搜索> 🔍'],
    ['等待审批', '阿尔法新名称', '核对发布清单'],
    ['等待回答', '阿尔法新名称', '核对发布清单'],
    ['计划待审', '阿尔法新名称', '核对发布清单'],
    ['等待处理', '阿尔法新名称', '核对发布清单'],
  ]);
});

test('Windows Toast combines project and session names independently and reuses sanitization', async t => {
  const host = await hostFixture(t, toastOptions());
  bindSettings(host);
  const target = { id: 'partial', header: { cwd: 'C:\\work\\alpha' } };
  const titles = new Map([[target, '可用标题']]);
  let projectValue = '项目 <A> & B 🚀';
  bindSessionTitles(host, [target], titles);
  host.bind('workspaceRegistry', { list() {
    if (projectValue instanceof Error) throw projectValue;
    return [{ path: 'C:\\work\\alpha', title: projectValue }];
  } });
  const sent = captureToastPayloads(host);

  await host.emit(target, end(1));
  projectValue = '\t\u0000\uD800\uFFFE\uFFFF \n';
  await host.emit(target, end(2));
  projectValue = new Error('workspace lookup failed');
  await host.emit(target, end(3));
  projectValue = '可用项目';
  titles.set(target, null);
  await host.emit(target, end(4));
  titles.set(target, undefined);
  projectValue = '\u0000 ';
  await host.emit(target, end(5));
  await waitUntil(() => sent.length === 5, 'degraded project Toasts did not send');

  assert.deepEqual(sent, [
    ['会话已完成', '项目 <A> & B 🚀', '可用标题'],
    ['会话已完成', '', '可用标题'],
    ['会话已完成', '', '可用标题'],
    ['会话已完成', '可用项目', ''],
    ['DSH Codex Style', '', '会话已完成'],
  ]);
});

test('Windows Toast reads project names only for enabled Windows completion candidates', async t => {
  for (const options of [
    toastOptions({ enabled: false }),
    toastOptions({ runtime: { ...desktopRuntime, platform: 'linux' } }),
    toastOptions({ runtime: { ...desktopRuntime, env: { SystemRoot: 'C:\\Windows' } } }),
  ]) {
    const host = await hostFixture(t, options);
    bindSettings(host);
    const target = { id: 'gated', header: { cwd: 'C:\\work\\alpha' } };
    const reads = [];
    bindSessionTitles(host, [target], new Map([[target, '不应投递']]));
    bindWorkspaceProjects(host, [{ path: 'C:\\work\\alpha', title: '项目' }], reads);
    await host.emit(target, end(1));
    assert.equal(reads.length, 0);
    await host.dispose();
  }

  const host = await hostFixture(t, toastOptions());
  bindSettings(host);
  const target = { id: 'eligible', header: { cwd: 'C:\\work\\alpha' } };
  const reads = [];
  bindSessionTitles(host, [target], new Map([[target, '合法会话']]));
  bindWorkspaceProjects(host, [{ path: 'C:\\work\\alpha', title: '合法项目' }], reads);
  const sent = captureToastPayloads(host);
  await host.emit({ id: 'subagent', header: { origin: 'subagent' } }, end(2));
  await host.emit(target, end(3, 'aborted'));
  assert.equal(reads.length, 0);
  await host.emit(target, end(4));
  await host.emit(target, end(4));
  await waitUntil(() => sent.length === 1, 'eligible project Toast should send once');
  assert.deepEqual(sent, [['会话已完成', '合法项目', '合法会话']]);
  assert.equal(reads.length, 1);
});

test('project names appear after late registry mount and only match the exact session cwd', async t => {
  const host = await hostFixture(t, toastOptions());
  bindSettings(host);
  const alpha = { id: 'alpha', header: { cwd: 'C:\\work\\alpha' } };
  const noCwd = { id: 'no-cwd', header: {} };
  const nested = { id: 'nested', header: { cwd: 'C:\\work\\alpha\\packages\\web' } };
  const titles = new Map([
    [alpha, '挂载前标题'],
    [noCwd, '没有目录的标题'],
    [nested, '子目录中的会话'],
  ]);
  bindSessionTitles(host, [alpha, noCwd, nested], titles);
  const sent = captureToastPayloads(host);

  await host.emit(alpha, end(1));
  await waitUntil(() => sent.length === 1, 'title-only Toast should work before registry mount');
  bindWorkspaceProjects(host, [{ path: 'C:\\work\\alpha', title: '阿尔法项目' }]);
  titles.set(alpha, '挂载后标题');
  await host.emit(alpha, end(2));
  await host.emit(noCwd, end(3));
  await host.emit(nested, end(4));
  await waitUntil(() => sent.length === 4, 'late-mounted project Toasts did not send');

  assert.deepEqual(sent, [
    ['会话已完成', '', '挂载前标题'],
    ['会话已完成', '阿尔法项目', '挂载后标题'],
    ['会话已完成', '', '没有目录的标题'],
    ['会话已完成', '', '子目录中的会话'],
  ]);
});
