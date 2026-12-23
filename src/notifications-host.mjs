import { randomUUID } from 'node:crypto';
import { mkdir, mkdtemp, readFile, rename, rm, unlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { isAbsolute, join, win32 } from 'node:path';
import { fileURLToPath } from 'node:url';

const INBOX_LIMIT = 100;
const INBOX_VERSION = 2;
const DAY_MS = 86_400_000;
const MAX_TIMER_DELAY = 2_147_483_647;
export const DEFAULT_NOTIFICATION_RETENTION_DAYS = 3;
export const NOTIFICATION_RETENTION_DAYS = Object.freeze([0, 1, 3, 7, 14, 30]);
const NOTIFICATION_KINDS = new Set(['completion', 'approval', 'question', 'plan-review', 'other']);
const validSessionId = value => typeof value === 'string' && value.length > 0 && value.length <= 256;
const validOrdinal = value => Number.isSafeInteger(value) && value >= 0;
const validNoticeId = value => typeof value === 'string' && value.length > 0 && value.length <= 1024;
const validNoticeKind = value => NOTIFICATION_KINDS.has(value);
const sameNotice = (row, id) => row.id === id;
const completionNoticeId = (sessionId, seq) => `completion:${JSON.stringify([sessionId, seq])}`;
const retentionDaysOf = value => NOTIFICATION_RETENTION_DAYS.includes(value)
  ? value
  : DEFAULT_NOTIFICATION_RETENTION_DAYS;

export function completionNoticeOf(session, event) {
  if (event?.type !== 'turn/end' || event.data?.reason?.kind !== 'completed' || session?.header?.origin === 'subagent') return null;
  const sessionId = session?.id;
  const { seq, time } = event;
  if (!validSessionId(sessionId) || !validOrdinal(seq) || !validOrdinal(time)) return null;
  return {
    id: completionNoticeId(sessionId, seq),
    sessionId,
    kind: 'completion',
    seq,
    time,
    read: false,
  };
}

function storedNotice(row, version) {
  const sessionId = row?.sessionId;
  const time = row?.time;
  const read = row?.read;
  if (!validSessionId(sessionId) || !validOrdinal(time) || typeof read !== 'boolean') return null;
  if (version === 1) {
    if (!validOrdinal(row.seq)) return null;
    return {
      id: completionNoticeId(sessionId, row.seq),
      sessionId,
      kind: 'completion',
      seq: row.seq,
      time,
      read,
    };
  }
  if (!validNoticeId(row?.id) || !validNoticeKind(row?.kind)) return null;
  if (row.kind === 'completion') {
    if (!validOrdinal(row.seq)) return null;
    return { id: row.id, sessionId, kind: row.kind, seq: row.seq, time, read };
  }
  return { id: row.id, sessionId, kind: row.kind, time, read };
}

const expired = (row, days, at) => days > 0 && at - row.time >= days * DAY_MS;

export function createNotificationInbox({
  profileDir,
  onWriteError = () => {},
  retentionDays = DEFAULT_NOTIFICATION_RETENTION_DAYS,
  now = Date.now,
  setTimer = setTimeout,
  clearTimer = clearTimeout,
}) {
  const dir = join(profileDir, 'codex-style-notifications');
  const file = join(dir, 'v1.json');
  const clock = typeof now === 'function' ? now : Date.now;
  let items = [];
  let version = 0;
  let retention = retentionDaysOf(retentionDays);
  let closed = false;
  let expiryTimer;
  let expiryGeneration = 0;
  const waiters = new Set();
  const wakeAll = () => { for (const wake of waiters) wake(); };
  const publish = next => { items = next; version += 1; wakeAll(); };

  function pruneItems() {
    if (retention === 0) return { next: items, removed: 0 };
    const at = clock();
    const next = items.filter(row => !expired(row, retention, at));
    return { next, removed: items.length - next.length };
  }

  function scheduleExpiry() {
    expiryGeneration += 1;
    if (expiryTimer !== undefined) {
      clearTimer(expiryTimer);
      expiryTimer = undefined;
    }
    if (closed || retention === 0 || items.length === 0) return;
    let earliest = items[0].time;
    for (const row of items) earliest = Math.min(earliest, row.time);
    const due = earliest + retention * DAY_MS;
    // Retention is measured in days; a one-minute floor prevents a failed save
    // from turning an already-due prune into a zero-delay retry loop.
    const delay = Math.min(MAX_TIMER_DELAY, Math.max(60_000, due - clock()));
    const generation = expiryGeneration;
    expiryTimer = setTimer(() => {
      expiryTimer = undefined;
      if (closed || generation !== expiryGeneration) return;
      void prune().catch(onWriteError);
    }, delay);
    expiryTimer?.unref?.();
  }

  async function save(next) {
    await mkdir(dir, { recursive: true });
    const temporary = join(dir, `v1-${randomUUID()}.tmp`);
    try {
      await writeFile(temporary, JSON.stringify({ version: INBOX_VERSION, items: next }), {
        encoding: 'utf8', mode: 0o600, flag: 'wx',
      });
      await rename(temporary, file);
    } finally {
      await unlink(temporary).catch(error => { if (error.code !== 'ENOENT') onWriteError(error); });
    }
  }

  const load = (async () => {
    try {
      const stored = JSON.parse(await readFile(file, 'utf8'));
      if (![1, INBOX_VERSION].includes(stored?.version) || !Array.isArray(stored.items)) {
        throw new Error('通知收件箱格式无效');
      }
      let discarded = false;
      for (const row of stored.items) {
        if (items.length === INBOX_LIMIT) { discarded = true; break; }
        const notice = storedNotice(row, stored.version);
        if (!notice || items.some(item => sameNotice(item, notice.id))) {
          discarded = true;
          continue;
        }
        if (expired(notice, retention, clock())) {
          discarded = true;
          continue;
        }
        items.push(notice);
      }
      if (discarded) onWriteError(new Error('已忽略无效或过期的通知记录'));
      if (stored.version !== INBOX_VERSION || discarded) {
        try { await save(items); } catch (error) { onWriteError(error); }
      }
    } catch (error) {
      if (error?.code !== 'ENOENT') onWriteError(error);
    } finally {
      scheduleExpiry();
    }
  })();

  let tail = load;
  function enqueue(action) {
    const result = tail.then(action);
    tail = result.catch(() => {});
    return result;
  }

  function enqueueWithExpiry(action) {
    return enqueue(async () => {
      try { return await action(); }
      finally { scheduleExpiry(); }
    });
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

  async function prune() {
    if (closed) return 0;
    return enqueueWithExpiry(async () => {
      const { next, removed } = pruneItems();
      if (removed === 0) return 0;
      await save(next);
      publish(next);
      return removed;
    });
  }

  return {
    append(record) {
      if (closed) return Promise.resolve(false);
      return enqueueWithExpiry(async () => {
        const { next: retained, removed } = pruneItems();
        if (retained.some(row => sameNotice(row, record.id))) {
          if (removed > 0) {
            try { await save(retained); } catch (error) { onWriteError(error); }
            publish(retained);
          }
          return false;
        }
        const next = [record, ...retained].slice(0, INBOX_LIMIT);
        try { await save(next); }
        catch (error) { onWriteError(error); }
        publish(next);
        return true;
      });
    },
    markRead(id) {
      if (closed) return Promise.reject(new Error('通知收件箱已关闭'));
      return enqueueWithExpiry(async () => {
        const { next, removed } = pruneItems();
        const index = next.findIndex(row => row.id === id);
        if (index === -1) {
          if (removed > 0) {
            await save(next);
            publish(next);
          }
          return;
        }
        if (next[index].read) {
          if (removed > 0) {
            await save(next);
            publish(next);
          }
          return;
        }
        const changed = next.slice();
        changed[index] = { ...changed[index], read: true };
        await save(changed);
        publish(changed);
      });
    },
    markAllRead() {
      if (closed) return Promise.reject(new Error('通知收件箱已关闭'));
      return enqueueWithExpiry(async () => {
        const { next, removed } = pruneItems();
        let count = 0;
        const changed = next.map(row => {
          if (row.read) return row;
          count += 1;
          return { ...row, read: true };
        });
        if (count === 0 && removed === 0) return 0;
        await save(changed);
        publish(changed);
        return count;
      });
    },
    setRetentionDays(days) {
      if (closed) return Promise.reject(new Error('通知收件箱已关闭'));
      retention = retentionDaysOf(days);
      return prune();
    },
    prune,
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
      expiryGeneration += 1;
      if (expiryTimer !== undefined) {
        clearTimer(expiryTimer);
        expiryTimer = undefined;
      }
      wakeAll();
      return tail;
    },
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
    powershell: win32.join(env.SystemRoot, 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe'),
  };
}

const WINDOWS_NOTIFICATION_TEXT = Object.freeze({
  completion: '会话已完成',
  approval: '等待审批',
  question: '等待回答',
  'plan-review': '计划待审',
  other: '等待处理',
});

function readWindowsText(readValue, subject) {
  let value;
  try {
    value = readValue?.(subject);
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
      const { ticket, projectName, sessionTitle, kind } = pending.shift();
      if (!current(ticket)) continue;
      const controller = new AbortController();
      active = controller;
      let temporary;
      let deadline;
      try {
        deadline = setTimeout(() => controller.abort(new DOMException('Windows 通知超时', 'TimeoutError')), 5000);
        temporary = await mkdtemp(join(tmpdir(), 'dsc-toast-'));
        const titlePath = join(temporary, 'title.txt');
        const projectPath = join(temporary, 'project.txt');
        const bodyPath = join(temporary, 'body.txt');
        const label = WINDOWS_NOTIFICATION_TEXT[kind] ?? WINDOWS_NOTIFICATION_TEXT.other;
        const hasContext = Boolean(projectName || sessionTitle);
        await writeFile(titlePath, hasContext ? label : 'DSH Codex Style', { encoding: 'utf8', flag: 'wx' });
        await writeFile(projectPath, projectName, { encoding: 'utf8', flag: 'wx' });
        await writeFile(bodyPath, sessionTitle || (projectName ? '' : label), { encoding: 'utf8', flag: 'wx' });
        if (!current(ticket)) continue;
        controller.signal.throwIfAborted();
        const handle = subprocess.spawn({
          argv: [
            identity.powershell, '-NoProfile', '-NonInteractive', '-WindowStyle', 'Hidden',
            '-File', fileURLToPath(new URL('./notifications/toast.ps1', import.meta.url)),
            '-DesktopExecutable', identity.desktopExe, '-TitleFile', titlePath, '-BodyFile', bodyPath,
            '-ProjectFile', projectPath,
          ],
          cwd: profileDir,
          stdio: { stdin: 'ignore', stdout: { maxBytes: 8192 }, stderr: { maxBytes: 8192 } },
          graceMs: 500,
          signal: controller.signal,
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
    enqueue(ticket, projectName, sessionTitle, kind) {
      if (!current(ticket) || pending.length >= INBOX_LIMIT) return;
      pending.push({ ticket, projectName, sessionTitle, kind });
      schedule();
    },
    dispose() {
      closed = true;
      invalidate();
      active?.abort();
      return draining;
    },
  };
}

export function applyNotificationsHost(ctx, { Remote, TypertRemoteService }, {
  config, settingsSupported = false, runtime = process,
} = {}) {
  const profileDir = ctx.profileContext.dir;
  if (typeof profileDir !== 'string' || !isAbsolute(profileDir)) return;
  const report = error => ctx.logger?.warn('codex-style: 无法读写通知收件箱', error?.code ?? error?.name ?? 'unknown');
  const retentionDays = () => {
    const value = config?.notificationRetentionDays?.get?.();
    return retentionDaysOf(value);
  };
  const inbox = createNotificationInbox({
    profileDir,
    onWriteError: report,
    retentionDays: retentionDays(),
  });
  const seen = new WeakMap();
  const identity = windowsToastIdentity(runtime);
  const toast = identity && createWindowsToastQueue(profileDir, identity, error => {
    ctx.logger?.warn('codex-style: Windows 通知未投递', error?.code ?? error?.name ?? 'unknown');
  });
  let readTitle;
  let readProjectName;
  if (settingsSupported && typeof config?.notifications?.get === 'function') {
    ctx.inject(['settings'], scope => {
      if (typeof scope.settings.configure !== 'function') return;
      scope.effect(() => {
        const releasePresentation = scope.settings.configure({ auto: false }, ctx.fiber);
        const syncToast = () => toast?.setEnabled(config.notifications.get() === true);
        const syncRetention = () => {
          void inbox.setRetentionDays(retentionDays()).catch(report);
        };
        // Loader 已在原稳定引用上写入，不要拦截常规插件更新。
        const off = ctx.on('loader/volatile-update', paths => {
          if (paths.some(path => path.length === 1 && path[0] === 'notifications')) syncToast();
          if (paths.some(path => path.length === 1 && path[0] === 'notificationRetentionDays')) syncRetention();
        });
        syncToast();
        syncRetention();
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
      ctx.inject(['sessions', 'sessionProjections'], scope => {
        const provider = scope.sessionProjections;
        if (typeof provider?.snapshot !== 'function' || typeof scope.sessions.get !== 'function') return;
        scope.effect(() => {
          const read = sessionId => readWindowsText(
            session => provider.snapshot(session, ['title'])?.values?.title,
            scope.sessions.get(sessionId),
          );
          readTitle = read;
          return () => {
            if (readTitle === read) readTitle = undefined;
          };
        }, 'codex-style: Windows notification session title');
      });
      ctx.inject(['sessions', 'workspaceRegistry'], scope => {
        const registry = scope.workspaceRegistry;
        if (typeof registry?.list !== 'function' || typeof scope.sessions.get !== 'function') return;
        scope.effect(() => {
          const read = sessionId => readWindowsText(session => {
            const cwd = session?.header?.cwd;
            if (typeof cwd !== 'string' || cwd.length === 0) return '';
            return registry.list().find(workspace => workspace.path === cwd)?.title;
          }, scope.sessions.get(sessionId));
          readProjectName = read;
          return () => {
            if (readProjectName === read) readProjectName = undefined;
          };
        }, 'codex-style: Windows notification project name');
      });
    }
  }
  const appendRecord = async record => {
    const ticket = toast?.capture();
    let sessionTitle = '';
    let projectName = '';
    if (ticket !== undefined) {
      try { sessionTitle = readTitle?.(record.sessionId) ?? ''; }
      catch { sessionTitle = ''; }
      try { projectName = readProjectName?.(record.sessionId) ?? ''; }
      catch { projectName = ''; }
    }
    const added = await inbox.append(record);
    if (added && ticket !== undefined) toast.enqueue(ticket, projectName, sessionTitle, record.kind);
    return added;
  };
  ctx.effect(() => {
    const off = ctx.on('session/event', (session, event) => {
      const record = completionNoticeOf(session, event);
      if (!record || (seen.get(session) ?? -1) >= record.seq) return;
      seen.set(session, record.seq);
      return appendRecord(record).catch(report);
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
      const id = request?.id;
      if (!validNoticeId(id)) throw new Error('无效的通知标识');
      await inbox.markRead(id);
      return { read: true };
    }

    async markAllRead() {
      if (this.ctx.invocation?.peer?.principal?.kind !== 'owner') throw new Error('通知仅对当前 profile 所有者开放');
      return { read: await inbox.markAllRead() };
    }

    async recordInteraction(request) {
      if (this.ctx.invocation?.peer?.principal?.kind !== 'owner') throw new Error('通知仅对当前 profile 所有者开放');
      const id = request?.id;
      const sessionId = request?.sessionId;
      const kind = request?.kind;
      if (!validNoticeId(id) || !id.startsWith('pending:')
          || !validSessionId(sessionId) || !validNoticeKind(kind) || kind === 'completion') {
        throw new Error('无效的待处理通知');
      }
      const added = await appendRecord({ id, sessionId, kind, time: Date.now(), read: false });
      return { added };
    }
  }
  const mark = method => ({
    kind: 'method', name: method, static: false, private: false,
    addInitializer: initialize => initializers.push(initialize),
  });
  Remote({ mode: 'stream' })(CodexStyleNotifications.prototype.watch, mark('watch'));
  Remote(CodexStyleNotifications.prototype.markRead, mark('markRead'));
  Remote(CodexStyleNotifications.prototype.markAllRead, mark('markAllRead'));
  Remote(CodexStyleNotifications.prototype.recordInteraction, mark('recordInteraction'));
  ctx.plugin(CodexStyleNotifications);
}
