import { randomUUID } from 'node:crypto';
import { mkdir, mkdtemp, readFile, rename, rm, unlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { isAbsolute, join, win32 } from 'node:path';
import { fileURLToPath } from 'node:url';

const INBOX_LIMIT = 100;
const validSessionId = value => typeof value === 'string' && value.length > 0 && value.length <= 256;
const validOrdinal = value => Number.isSafeInteger(value) && value >= 0;
const sameNotice = (row, sessionId, seq) => row.sessionId === sessionId && row.seq === seq;

export function completionNoticeOf(session, event) {
  if (event?.type !== 'turn/end' || event.data?.reason?.kind !== 'completed' || session?.header?.origin === 'subagent') return null;
  const sessionId = session?.id;
  const { seq, time } = event;
  if (!validSessionId(sessionId) || !validOrdinal(seq) || !validOrdinal(time)) return null;
  return { sessionId, seq, time, read: false };
}

export function createNotificationInbox({ profileDir, onWriteError }) {
  const dir = join(profileDir, 'codex-style-notifications');
  const file = join(dir, 'v1.json');
  let items = [];
  let version = 0;
  let closed = false;
  const waiters = new Set();
  const wakeAll = () => { for (const wake of waiters) wake(); };
  const publish = next => { items = next; version += 1; wakeAll(); };
  const load = (async () => {
    try {
      const stored = JSON.parse(await readFile(file, 'utf8'));
      if (stored?.version !== 1 || !Array.isArray(stored.items)) throw new Error('通知收件箱格式无效');
      let discarded = false;
      for (const row of stored.items) {
        if (items.length === INBOX_LIMIT) break;
        if (!validSessionId(row?.sessionId) || !validOrdinal(row.seq) || !validOrdinal(row.time) ||
            typeof row.read !== 'boolean' || items.some(item => sameNotice(item, row.sessionId, row.seq))) {
          discarded = true;
          continue;
        }
        items.push({ sessionId: row.sessionId, seq: row.seq, time: row.time, read: row.read });
      }
      if (discarded) onWriteError(new Error('已忽略无效的通知记录'));
    } catch (error) {
      if (error?.code !== 'ENOENT') onWriteError(error);
    }
  })();

  let tail = load;
  function enqueue(action) {
    const result = tail.then(action);
    tail = result.catch(() => {});
    return result;
  }

  async function save(next) {
    await mkdir(dir, { recursive: true });
    const temporary = join(dir, `v1-${randomUUID()}.tmp`);
    try {
      await writeFile(temporary, JSON.stringify({ version: 1, items: next }), { encoding: 'utf8', mode: 0o600, flag: 'wx' });
      await rename(temporary, file);
    } finally {
      await unlink(temporary).catch(error => { if (error.code !== 'ENOENT') onWriteError(error); });
    }
  }

  function waitForChange(signal) {
    return new Promise(resolve => {
      const wake = () => {
        waiters.delete(wake);
        signal?.removeEventListener('abort', wake);
        resolve();
      };
      waiters.add(wake);
      signal?.addEventListener('abort', wake, { once: true });
    });
  }

  return {
    append(record) {
      if (closed) return Promise.resolve(false);
      return enqueue(async () => {
        if (items.some(row => sameNotice(row, record.sessionId, record.seq))) return false;
        const next = [record, ...items].slice(0, INBOX_LIMIT);
        try { await save(next); }
        catch (error) { onWriteError(error); }
        publish(next);
        return true;
      });
    },
    markRead(sessionId, seq) {
      if (closed) return Promise.reject(new Error('通知收件箱已关闭'));
      return enqueue(async () => {
        const index = items.findIndex(row => sameNotice(row, sessionId, seq));
        if (index === -1 || items[index].read) return;
        const next = items.slice();
        next[index] = { ...next[index], read: true };
        await save(next);
        publish(next);
      });
    },
    async *watch(signal) {
      await load;
      let seen = -1;
      while (!closed && !signal?.aborted) {
        if (seen !== version) {
          seen = version;
          yield items;
        } else {
          // 版本检查与登记等待之间没有异步间隙，慢客户端下一次只接最新快照。
          await waitForChange(signal);
        }
      }
    },
    dispose() {
      closed = true;
      wakeAll();
      return tail;
    }
  };
}

function windowsToastIdentity(runtime) {
  if (runtime.platform !== 'win32') return null;
  const { env, versions, argv, execPath } = runtime;
  const absolute = value => typeof value === 'string' && win32.isAbsolute(value) && win32.parse(value).root.length > 1;
  let desktopExe = env.DSH_DESKTOP_NODE_EXECUTABLE;
  if (!desktopExe && versions?.electron && env.ELECTRON_RUN_AS_NODE === '1' &&
      absolute(argv?.[1]) && argv[1].replaceAll(win32.sep, '/').toLowerCase().endsWith('/@deepseek-ai/dsh-desktop-host/lib/index.js')) {
    desktopExe = execPath;
  }
  if (!absolute(desktopExe) || win32.extname(desktopExe).toLowerCase() !== '.exe' || !absolute(env.SystemRoot)) return null;
  return {
    desktopExe,
    powershell: win32.join(env.SystemRoot, 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe')
  };
}

const WINDOWS_COMPLETION_TEXT = '会话已完成';

function readWindowsSessionTitle(readTitle, session) {
  let value;
  try {
    value = readTitle?.(session);
  } catch {
    return '';
  }
  if (typeof value !== 'string') return '';
  return value
    .replace(/[^\u0009\u000A\u000D\u0020-\uD7FF\uE000-\uFFFD\u{10000}-\u{10FFFF}]/gu, '')
    .replace(/\s+/gu, ' ')
    .trim();
}

function createWindowsToastQueue(profileDir, identity, report) {
  const pending = [];
  let enabled = false;
  let generation = 0;
  let subprocess;
  let draining;
  let active;
  let closed = false;
  const canSend = () => !closed && enabled && Boolean(subprocess);
  const current = ticket => canSend() && ticket === generation;
  function invalidate() {
    generation += 1;
    pending.length = 0;
  }

  async function drain() {
    while (canSend() && pending.length) {
      const { ticket, sessionTitle } = pending.shift();
      if (!current(ticket)) continue;
      const controller = new AbortController();
      active = controller;
      let temporary;
      let deadline;
      try {
        deadline = setTimeout(() => controller.abort(new DOMException('Windows 通知超时', 'TimeoutError')), 5000);
        temporary = await mkdtemp(join(tmpdir(), 'dsc-toast-'));
        const titlePath = join(temporary, 'title.txt');
        const bodyPath = join(temporary, 'body.txt');
        await writeFile(titlePath, sessionTitle ? WINDOWS_COMPLETION_TEXT : 'DSH Codex Style', { encoding: 'utf8', flag: 'wx' });
        await writeFile(bodyPath, sessionTitle || WINDOWS_COMPLETION_TEXT, { encoding: 'utf8', flag: 'wx' });
        if (!current(ticket)) continue;
        controller.signal.throwIfAborted();
        const handle = subprocess.spawn({
          argv: [
            identity.powershell, '-NoProfile', '-NonInteractive', '-WindowStyle', 'Hidden',
            '-File', fileURLToPath(new URL('./notifications/toast.ps1', import.meta.url)),
            '-DesktopExecutable', identity.desktopExe, '-TitleFile', titlePath, '-BodyFile', bodyPath
          ],
          cwd: profileDir,
          stdio: { stdin: 'ignore', stdout: { maxBytes: 8192 }, stderr: { maxBytes: 8192 } },
          graceMs: 500,
          signal: controller.signal
        });
        const outcome = await handle.done;
        controller.signal.throwIfAborted();
        if (outcome.exitCode !== 0) throw new Error('Windows 通知不可用');
      } catch (error) {
        if (!closed && error?.name !== 'AbortError') report(error);
      } finally {
        clearTimeout(deadline);
        if (temporary) await rm(temporary, { recursive: true, force: true }).catch(report);
        active = undefined;
      }
    }
  }

  function schedule() {
    if (!draining && canSend() && pending.length) draining = drain().finally(() => {
      draining = undefined;
      schedule();
    });
  }

  return {
    setEnabled(value) {
      if (enabled === value) return;
      enabled = value;
      if (!enabled) invalidate();
    },
    bind(provider) {
      subprocess = provider;
      return () => {
        if (subprocess !== provider) return;
        subprocess = undefined;
        invalidate();
        active?.abort();
        return draining;
      };
    },
    capture() { return canSend() ? generation : undefined; },
    enqueue(ticket, sessionTitle) {
      if (!current(ticket) || pending.length >= INBOX_LIMIT) return;
      pending.push({ ticket, sessionTitle });
      schedule();
    },
    dispose() {
      closed = true;
      invalidate();
      active?.abort();
      return draining;
    }
  };
}

export function applyNotificationsHost(ctx, { Remote, TypertRemoteService }, {
  config, settingsSupported = false, runtime = process
} = {}) {
  const profileDir = ctx.profileContext.dir;
  if (typeof profileDir !== 'string' || !isAbsolute(profileDir)) return;
  const report = error => ctx.logger?.warn('codex-style: 无法读写通知收件箱', error?.code ?? error?.name ?? 'unknown');
  const inbox = createNotificationInbox({ profileDir, onWriteError: report });
  const seen = new WeakMap();
  const identity = windowsToastIdentity(runtime);
  const toast = identity && createWindowsToastQueue(profileDir, identity, error => {
    ctx.logger?.warn('codex-style: Windows 通知未投递', error?.code ?? error?.name ?? 'unknown');
  });
  let readTitle;
  if (settingsSupported && typeof config?.notifications?.get === 'function') {
    ctx.inject(['settings'], scope => {
      if (typeof scope.settings.configure !== 'function') return;
      scope.effect(() => {
        const releasePresentation = scope.settings.configure({ auto: false }, ctx.fiber);
        const sync = () => toast?.setEnabled(config.notifications.get() === true);
        // Loader 已在原稳定引用上写入，不要拦截常规插件更新。
        const off = ctx.on('loader/volatile-update', paths => {
          if (paths.some(path => path.length === 1 && path[0] === 'notifications')) sync();
        });
        sync();
        return () => {
          off();
          toast?.setEnabled(false);
          releasePresentation();
        };
      }, 'codex-style: notification settings');
    });
    if (toast) {
      ctx.inject(['subprocess'], scope => {
        if (typeof scope.subprocess.spawn === 'function') {
          scope.effect(() => toast.bind(scope.subprocess), 'codex-style: Windows notification delivery');
        }
      });
      ctx.inject(['sessionProjections'], scope => {
        const provider = scope.sessionProjections;
        if (typeof provider?.snapshot !== 'function') return;
        scope.effect(() => {
          const read = session => provider.snapshot(session, ['title'])?.values?.title;
          readTitle = read;
          return () => {
            if (readTitle === read) readTitle = undefined;
          };
        }, 'codex-style: Windows notification session title');
      });
    }
  }
  ctx.effect(() => {
    const off = ctx.on('session/event', (session, event) => {
      const record = completionNoticeOf(session, event);
      if (!record || (seen.get(session) ?? -1) >= record.seq) return;
      seen.set(session, record.seq);
      const ticket = toast?.capture();
      const sessionTitle = ticket === undefined ? '' : readWindowsSessionTitle(readTitle, session);
      return inbox.append(record).then(added => {
        if (added && ticket !== undefined) toast.enqueue(ticket, sessionTitle);
      }).catch(report);
    }, { global: true });
    return () => {
      off();
      return Promise.all([toast?.dispose(), inbox.dispose()]);
    };
  }, 'codex-style: notification inbox');

  const initializers = [];
  class CodexStyleNotifications extends TypertRemoteService {
    constructor(inner) {
      super(inner, 'codexStyleNotifications');
      for (const initialize of initializers) initialize.call(this);
    }

    async *watch(signal) {
      if (this.ctx.invocation?.peer?.principal?.kind !== 'owner') throw new Error('通知仅对当前 profile 所有者开放');
      yield* inbox.watch(signal);
    }

    async markRead(request) {
      if (this.ctx.invocation?.peer?.principal?.kind !== 'owner') throw new Error('通知仅对当前 profile 所有者开放');
      const sessionId = request?.sessionId;
      const seq = request?.seq;
      if (!validSessionId(sessionId) || !validOrdinal(seq)) throw new Error('无效的通知标识');
      await inbox.markRead(sessionId, seq);
      return { read: true };
    }
  }
  const mark = method => ({
    kind: 'method', name: method, static: false, private: false,
    addInitializer: initialize => initializers.push(initialize)
  });
  Remote({ mode: 'stream' })(CodexStyleNotifications.prototype.watch, mark('watch'));
  Remote(CodexStyleNotifications.prototype.markRead, mark('markRead'));
  ctx.plugin(CodexStyleNotifications);
}
