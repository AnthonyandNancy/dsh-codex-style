import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readFile, readdir, rm, unlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { applyNotificationsHost, completionNoticeOf, createNotificationInbox } from '../src/notifications-host.mjs';

const session = { id: 'main', header: {} };
const end = (seq = 7, kind = 'completed') => ({
  type: 'turn/end', seq, time: 1000 + seq, data: { turn: 1, reason: { kind } }
});
const record = (seq = 7, sessionId = 'main') => ({ sessionId, seq, time: 1000 + seq, read: false });
const inboxDir = dir => join(dir, 'codex-style-notifications');
const inboxFile = dir => join(inboxDir(dir), 'v1.json');

async function tempProfile(t) {
  const profileDir = await mkdtemp(join(tmpdir(), 'dsc-notifications-'));
  t.after(() => rm(profileDir, { recursive: true, force: true }));
  return profileDir;
}

function openInbox(t, profileDir, onWriteError = () => {}) {
  const inbox = createNotificationInbox({ profileDir, onWriteError });
  t.after(() => inbox.dispose());
  return inbox;
}

async function snapshot(inbox) {
  const watch = inbox.watch(new AbortController().signal);
  try { return (await watch.next()).value; }
  finally { await watch.return(); }
}

test('only a valid committed success in a top-level session becomes a record', () => {
  assert.deepEqual(completionNoticeOf(session, end()), record());
  assert.deepEqual(completionNoticeOf({ ...session, header: { parentSession: 'source' } }, end()), record(), 'ordinary forks are not subagents');
  assert.equal(completionNoticeOf({ ...session, header: { origin: 'subagent' } }, end()), null);
  for (const kind of ['aborted', 'failed', 'blocked']) assert.equal(completionNoticeOf(session, end(7, kind)), null);
  for (const event of [{ ...end(), type: 'turn/start' }, end(-1), end(NaN), { ...end(), time: -1 }]) {
    assert.equal(completionNoticeOf(session, event), null);
  }
  assert.equal(completionNoticeOf({ ...session, id: '' }, end()), null);
  assert.equal(completionNoticeOf({ ...session, id: 'x'.repeat(257) }, end()), null);
});

test('inbox queues events during load, deduplicates by pair, and reopens persisted data', async t => {
  const dir = await tempProfile(t);
  await mkdir(inboxDir(dir));
  await writeFile(inboxFile(dir), JSON.stringify({ version: 1, items: [record(1)] }));
  const inbox = openInbox(t, dir);
  assert.deepEqual(await Promise.all([inbox.append(record(1)), inbox.append(record()), inbox.append(record()), inbox.append(record(7, 'fork'))]), [false, true, false, true]);
  await Promise.all([inbox.markRead('main', 7), inbox.markRead('fork', 7)]);
  await inbox.markRead('missing', 7);
  const items = [{ ...record(7, 'fork'), read: true }, { ...record(), read: true }, record(1)];
  assert.deepEqual(await snapshot(inbox), items);
  assert.deepEqual(JSON.parse(await readFile(inboxFile(dir), 'utf8')), { version: 1, items });
  assert.deepEqual(await readdir(inboxDir(dir)), ['v1.json']);
  await inbox.dispose();

  const reopened = openInbox(t, dir);
  const isolated = openInbox(t, await tempProfile(t));
  assert.deepEqual(await snapshot(reopened), items);
  assert.deepEqual(await snapshot(isolated), []);
});

test('inbox retains the latest 100 records and ignores malformed stored rows', async t => {
  const dir = await tempProfile(t);
  const reports = [];
  await mkdir(inboxDir(dir));
  await writeFile(inboxFile(dir), JSON.stringify({
    version: 1, items: [null, { ...record(300), read: 'bad' }, ...Array.from({ length: 103 }, (_, i) => record(102 - i))]
  }));
  const inbox = openInbox(t, dir, error => reports.push(error));
  assert.equal((await snapshot(inbox)).length, 100);
  await inbox.append(record(103));
  assert.deepEqual((await snapshot(inbox)).map(row => row.seq), Array.from({ length: 100 }, (_, i) => 103 - i));
  assert.equal(reports.length, 1);
  const corrupt = await tempProfile(t);
  await mkdir(inboxDir(corrupt));
  await writeFile(inboxFile(corrupt), '{broken');
  assert.deepEqual(await snapshot(openInbox(t, corrupt, error => reports.push(error))), []);
  assert.equal(reports.length, 2);
});

test('failed persistence leaves a completion in memory but a failed read mutation stays unread', async t => {
  const dir = await tempProfile(t);
  const errors = [];
  const inbox = openInbox(t, dir, error => errors.push(error));
  await snapshot(inbox);
  await writeFile(inboxDir(dir), 'blocking the inbox directory');
  assert.equal(await inbox.append(record()), true);
  assert.deepEqual(await snapshot(inbox), [record()]);
  await assert.rejects(inbox.markRead('main', 7));
  assert.deepEqual(await snapshot(inbox), [record()]);
  assert.ok(errors.length >= 1);
  await unlink(inboxDir(dir));
  await inbox.markRead('main', 7);
  assert.deepEqual(JSON.parse(await readFile(inboxFile(dir), 'utf8')).items, [{ ...record(), read: true }]);
});

test('watch observes the latest full frame and promptly finishes on cancel or unload', async t => {
  const inbox = openInbox(t, await tempProfile(t));
  const controller = new AbortController();
  const first = inbox.watch(controller.signal);
  assert.deepEqual(await first.next(), { value: [], done: false });
  await inbox.append(record());
  await inbox.append(record(8));
  assert.deepEqual(await first.next(), { value: [record(8), record()], done: false });
  const pending = first.next();
  controller.abort();
  assert.deepEqual(await pending, { value: undefined, done: true });
  const second = inbox.watch(new AbortController().signal);
  await second.next();
  const untilUnload = second.next();
  await inbox.dispose();
  assert.deepEqual(await untilUnload, { value: undefined, done: true });
});

async function hostFixture(t, options) {
  const profileDir = await mkdtemp(join(tmpdir(), 'dsc-notifications-'));
  const listeners = new Set();
  const cleanups = [];
  let Service;
  let volatileUpdate;
  let notifications = options?.enabled ?? true;
  const scopes = new Map();
  const ctx = {
    fiber: {},
    logger: { warn: (...args) => options?.warnings.push(args) },
    inject([name], mount) { scopes.set(name, mount); },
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
    plugin(service) { Service = service; }
  };
  const Remote = arg => typeof arg === 'object' ? () => {} : undefined;
  class TypertRemoteService {
    constructor(inner, namespace) {
      assert.equal(namespace, 'codexStyleNotifications');
      this.ctx = inner;
    }
  }
  applyNotificationsHost(ctx, { Remote, TypertRemoteService }, options && {
    ...options, config: { notifications: { get: () => notifications } }
  });
  const dispose = async () => {
    for (const cleanup of cleanups.splice(0).reverse()) await cleanup();
  };
  t.after(async () => { await dispose(); await rm(profileDir, { recursive: true, force: true }); });
  return {
    profileDir, listeners, dispose,
    bind(name, provider) { scopes.get(name)?.({ [name]: provider, effect: ctx.effect }); },
    update(value, paths = [['notifications']]) { notifications = value; volatileUpdate?.(paths); },
    fiber: ctx.fiber,
    client: (kind) => new Service(kind ? { invocation: { peer: { principal: { kind } } } } : {}),
    async emit(source, event) {
      await Promise.all([...listeners].map(listener => listener(source, event)));
    }
  };
}

test('one Host listener appends; owner alone can watch or mark an existing key', async t => {
  const host = await hostFixture(t);
  assert.equal(host.listeners.size, 1);
  const owner = host.client('owner');
  const watch = owner.watch(new AbortController().signal);
  assert.deepEqual((await watch.next()).value, []);
  await host.emit(session, end());
  await host.emit(session, end());
  await host.emit({ id: 'child', header: { origin: 'subagent' } }, end(8));
  assert.deepEqual((await watch.next()).value, [record()]);
  for (const kind of ['visitor', undefined]) {
    const restricted = host.client(kind);
    await assert.rejects(restricted.watch(new AbortController().signal).next(), /profile/);
    await assert.rejects(restricted.markRead({ sessionId: 'main', seq: 7 }), /profile/);
  }
  await assert.rejects(owner.markRead({ sessionId: 'main', seq: '7' }), /通知标识/);
  assert.deepEqual(await owner.markRead({ sessionId: 'main', seq: 7 }), { read: true });
  assert.deepEqual((await watch.next()).value, [{ ...record(), read: true }]);
  const pending = watch.next();
  await host.dispose();
  assert.equal(host.listeners.size, 0);
  assert.deepEqual(await pending, { value: undefined, done: true });
});

const desktopRuntime = {
  platform: 'win32',
  env: { SystemRoot: 'C:\\Windows', DSH_DESKTOP_NODE_EXECUTABLE: 'D:\\DeepSeek Harness\\DeepSeek Harness.exe' },
  execPath: 'D:\\standalone\\node.exe',
  versions: {}
};
const toastOptions = overrides => ({ settingsSupported: true, runtime: desktopRuntime, warnings: [], ...overrides });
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
    const textFile = key => spec.argv[spec.argv.indexOf(key) + 1];
    const done = (async () => {
      const pair = await Promise.all([
        readFile(textFile('-TitleFile'), 'utf8'),
        readFile(textFile('-BodyFile'), 'utf8')
      ]);
      sent.push(pair);
      if (holdFirst && sent.length === 1) await Promise.race([holdFirst, aborted(spec.signal)]);
      return { exitCode: 0 };
    })();
    return { done };
  } });
  return sent;
}

test('Windows completion Toast uses each session title committed at completion', async t => {
  const host = await hostFixture(t, toastOptions());
  bindSettings(host);
  const firstSession = { id: 'first', header: {} };
  const fork = { id: 'fork', header: { parentSession: 'first' } };
  const titles = new Map([
    [firstSession, '修复侧栏 & <搜索> 🔍'],
    [fork, '\t第二条\r\n会话\u0000\uD800\uFFFE\uFFFF 🚀  ']
  ]);
  const reads = [];
  host.bind('sessionProjections', { snapshot(source, keys) {
    reads.push([source, keys]);
    return { values: { title: titles.get(source) } };
  } });
  let release;
  const holdFirst = new Promise(resolve => { release = resolve; });
  t.after(release);
  const sent = captureToastPayloads(host, holdFirst);

  const firstAppend = host.emit(firstSession, end(1));
  titles.set(firstSession, '入箱完成前另一个名称');
  await firstAppend;
  await waitUntil(() => sent.length === 1, 'first completion did not reach Toast');
  await host.emit(fork, end(2));
  assert.equal(sent.length, 1, 'the next completion waits behind the active Toast');
  titles.set(fork, '等待投递时的新名称');
  release();
  await waitUntil(() => sent.length === 2, 'queued fork did not reach Toast');

  assert.deepEqual(sent, [
    ['会话已完成', '修复侧栏 & <搜索> 🔍'],
    ['会话已完成', '第二条 会话 🚀']
  ]);
  assert.deepEqual(reads, [[firstSession, ['title']], [fork, ['title']]]);
  const items = [record(2, fork.id), record(1, firstSession.id)];
  assert.deepEqual(await snapshot(host.client('owner')), items);
  assert.deepEqual(JSON.parse(await readFile(inboxFile(host.profileDir), 'utf8')), { version: 1, items });
});

test('Windows completion Toast keeps its legacy copy without a usable title', async t => {
  const host = await hostFixture(t, toastOptions());
  bindSettings(host);
  const sent = captureToastPayloads(host);
  const firstAppend = host.emit(session, end(1));
  let value = '投影挂载后的标题';
  let reads = 0;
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
  host.update(false);
  await host.emit(session, end(toastCount + 1));
  host.update(true);
  assert.equal(reads, invalidTitles.length, 'do not read while disabled or retrospectively');
  assert.deepEqual(sent, Array.from({ length: toastCount }, () => ['DSH Codex Style', '会话已完成']));
  assert.deepEqual(
    await snapshot(host.client('owner')),
    Array.from({ length: toastCount + 1 }, (_, i) => record(toastCount + 1 - i))
  );
});

test('Windows notifications honor the settings lifecycle, drop stale work, and never send history', async t => {
  const host = await hostFixture(t, toastOptions());
  const calls = [];
  const sent = [];
  bindSettings(host);
  let release;
  const held = new Promise(resolve => { release = resolve; });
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
  assert.deepEqual(await snapshot(owner), []);
  assert.equal(calls.length, 0);
  await host.emit(session, end(1));
  await waitUntil(() => sent.length === 1, 'first success did not launch');
  const [spec] = calls;
  assert.equal(spec.cwd, host.profileDir);
  assert.equal(spec.graceMs, 500);
  assert.deepEqual(spec.stdio, { stdin: 'ignore', stdout: { maxBytes: 8192 }, stderr: { maxBytes: 8192 } });
  assert.deepEqual(spec.argv.slice(0, 6), [
    'C:\\Windows\\System32\\WindowsPowerShell\\v1.0\\powershell.exe', '-NoProfile', '-NonInteractive', '-WindowStyle', 'Hidden', '-File'
  ]);
  assert.match(spec.argv[6], /[\\/]notifications[\\/]toast\.ps1$/);
  assert.deepEqual(spec.argv.slice(7, 10), ['-DesktopExecutable', desktopRuntime.env.DSH_DESKTOP_NODE_EXECUTABLE, '-TitleFile']);
  assert.deepEqual(sent[0], ['DSH Codex Style', '会话已完成']);

  await host.emit(session, end(2)); // Waiting behind the first subprocess.
  const beforeOff = host.emit(session, end(3)); // Still being written to disk.
  host.update(false);
  const whileOff = host.emit(session, end(4));
  host.update(true);
  await Promise.all([beforeOff, whileOff]);
  release();
  await host.emit(session, end(5));
  await host.emit(session, end(5));
  await waitUntil(() => sent.length === 2, 'only the new success should send after the toggle');
  await assert.rejects(readFile(spec.argv[10]), { code: 'ENOENT' }, 'settled Toast files are removed');
  assert.deepEqual((await snapshot(owner)).map(row => row.seq), [5, 4, 3, 2, 1]);
  assert.equal(calls.length, 2);
});

test('missing settings or desktop capability leaves only the inbox active', async t => {
  for (const options of [
    toastOptions({ settingsSupported: false }),
    toastOptions({ enabled: false }),
    toastOptions({ runtime: { ...desktopRuntime, platform: 'linux' } }),
    toastOptions({ runtime: { ...desktopRuntime, env: { SystemRoot: 'C:\\Windows' } } })
  ]) {
    const host = await hostFixture(t, options);
    bindSettings(host);
    let spawned = false;
    host.bind('subprocess', { spawn() { spawned = true; return { done: Promise.resolve({ exitCode: 0 }) }; } });
    await host.emit(session, end());
    assert.deepEqual(await snapshot(host.client('owner')), [record()]);
    await host.dispose();
    assert.equal(spawned, false);
  }
});

test('Windows delivery fails independently, times out, and unload aborts active work', { timeout: 12000 }, async t => {
  const options = toastOptions();
  const host = await hostFixture(t, options);
  bindSettings(host);
  const calls = [];
  host.bind('subprocess', { spawn(spec) {
    calls.push(spec);
    if (calls.length === 1) return { done: Promise.resolve({ exitCode: 3 }) }; // No matching shortcut/AUMID.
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
  assert.deepEqual((await snapshot(host.client('owner'))).map(row => row.seq), [4, 3, 2, 1]);
  await host.dispose();
  assert.equal(calls[3].signal.aborted, true);
});

test('notification queue bounds pending Windows launches independently of inbox capacity', { timeout: 15000 }, async t => {
  const host = await hostFixture(t, toastOptions());
  bindSettings(host);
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
  const rows = await snapshot(host.client('owner'));
  assert.equal(rows[0].seq, 104);
  assert.equal(rows.length, 100);
});
