const NO_NOTIFICATION_FORM = createSnapshotStore({ status: 'unavailable', writable: false });
const RETENTION_OPTIONS = [
  [1, '1 天'],
  [3, '3 天'],
  [7, '7 天'],
  [14, '14 天'],
  [30, '30 天'],
  [0, '不清理']
];
const RETENTION_VALUES = new Set(RETENTION_OPTIONS.map(([value]) => value));

function createSystemNotificationsFormSource(ctx) {
  const source = createSnapshotStore(undefined);
  let generation = 0;
  ctx.inject(['configForms'], scope => {
    if (typeof scope.configForms.get !== 'function') return;
    scope.effect(() => {
      const form = scope.configForms.get('ui-skin-codex-style');
      if (!form) return;
      const binding = { form, generation: ++generation };
      source.set(binding);
      return () => {
        if (source.getSnapshot() === binding) source.set(undefined);
      };
    }, 'codex-style: notification settings form');
  });
  return source;
}

function SystemNotificationsSetting({ source }) {
  const binding = useSource(source);
  return h(SystemNotificationsRow, { key: binding?.generation ?? 0, source, binding });
}

function SystemNotificationsRow({ source, binding }) {
  const snapshot = useSource(binding?.form ?? NO_NOTIFICATION_FORM);
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState('');
  const [open, setOpen] = useState(false);
  const busy = useRef(false);
  const mounted = useRef(false);
  const selectButton = useRef(null);
  const description = useId();
  const retentionDescription = useId();
  const highlightDescription = useId();
  useLayoutEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);
  const value = snapshot.value;
  const notifications = value?.notifications;
  const ready = snapshot.status === 'ready' && snapshot.writable;
  const configuredRetention = value?.notificationRetentionDays;
  const highlightValue = value?.streamingHighlightReveal;
  const highlightSupported = dscBodyHighlightSupported();
  const retention = configuredRetention === undefined
    ? (ready ? 3 : undefined)
    : RETENTION_VALUES.has(configuredRetention) ? configuredRetention : undefined;
  const retentionLabel = RETENTION_OPTIONS.find(([days]) => days === retention)?.[1] ?? '不可用';
  const notificationWritable = ready && typeof notifications === 'boolean';
  const retentionWritable = ready && retention !== undefined;
  const highlightWritable = ready && typeof highlightValue === 'boolean' && highlightSupported;
  const change = async (field, next) => {
    if (busy.current || !ready || source.getSnapshot() !== binding) return;
    busy.current = true;
    setPending(true);
    setMessage('');
    const current = () => mounted.current && source.getSnapshot() === binding;
    try {
      if (!await binding.form.set(field, next)) throw new Error('宿主未接受更改');
    } catch (error) {
      if (current()) {
        const label = field === 'notifications'
          ? '系统通知'
          : field === 'notificationRetentionDays'
            ? '通知保留期限'
            : '流式正文纯高亮揭示';
        setMessage('无法更改' + label + '：' + errorText(error));
      }
    } finally {
      busy.current = false;
      if (current()) setPending(false);
    }
  };
  return h(React.Fragment, null,
    h('div', { className: 'dsc-archive-settings__row dsc-archive-settings__row--divided' },
      h('div', { className: 'dsc-archive-settings__label' },
        h('div', null, '系统通知'),
        h('small', { id: description }, '会话完成或等待你处理时显示系统通知。关闭后仍可在侧栏查看消息。')),
      h(Switch, {
        label: '系统通知', checked: notifications === true, disabled: !notificationWritable || pending,
        className: 'dsc-archive-settings__switch', 'aria-describedby': description,
        onChange: next => change('notifications', next)
      })),
    h('div', { className: 'dsc-archive-settings__row dsc-archive-settings__row--divided' },
      h('div', { className: 'dsc-archive-settings__label' },
        h('div', null, '通知保留期限'),
        h('small', { id: retentionDescription }, '超过所选期限的通知记录会被自动清理。默认 3 天。')),
      h(React.Fragment, null,
        h('button', {
          ref: selectButton,
          type: 'button',
          className: 'dsc-settings-select',
          'aria-label': '通知保留期限：' + retentionLabel,
          'aria-haspopup': 'menu',
          'aria-expanded': open,
          'aria-describedby': retentionDescription,
          disabled: !retentionWritable || pending,
          onClick: () => setOpen(current => !current)
        }, h('span', null, retentionLabel), h(Icon, { name: 'chevron', size: 12 })),
        open && h(Popover, {
          anchor: selectButton,
          onClose: () => setOpen(false),
          label: '通知保留期限',
          width: 160,
          placement: 'bottom-end',
          localKeys: true
        }, RETENTION_OPTIONS.map(([days, label]) => h(Option, {
          key: days,
          title: label,
          selected: days === retention,
          onClick: () => {
            setOpen(false);
            if (days !== retention) void change('notificationRetentionDays', days);
          }
        }))))),
    h('div', { className: 'dsc-archive-settings__row dsc-archive-settings__row--divided' },
      h('div', { className: 'dsc-archive-settings__label' },
        h('div', null, '流式正文纯高亮揭示'),
        h('small', { id: highlightDescription }, highlightSupported
          ? '开启后新到文字立即占位并以淡入显示，减少逐帧布局测量；关闭后恢复原来的裁剪式逐字平滑。切换立即生效，不会重放当前内容。'
          : '当前宿主浏览器不支持 CSS 高亮 API，使用兼容揭示方式。')),
      h(Switch, {
        label: '流式正文纯高亮揭示',
        checked: highlightValue === true,
        disabled: !highlightWritable || pending,
        className: 'dsc-archive-settings__switch',
        'aria-describedby': highlightDescription,
        onChange: next => change('streamingHighlightReveal', next)
      })),
    h(ErrorLine, { text: message }));
}

const EMPTY_NOTIFICATIONS = { status: 'unavailable', items: [] };
const EMPTY_ALL_READ = { pending: false, error: '' };
const NOTIFICATION_NAMESPACE = 'codexStyleNotifications';
const NOTIFICATION_KINDS = ['approval', 'question', 'plan-review', 'other'];
const NOTIFICATION_KIND_TEXT = {
  completion: '会话已完成',
  approval: '等待审批',
  question: '等待回答',
  'plan-review': '计划待审',
  other: '等待处理'
};
// 同代快照可替换同一条记录；跨连接时，旧行及在途操作不能作用于新 profile。
const notificationConnections = new WeakMap();
const notificationKey = item => item.id;

function normalizeNotificationKind(kind) {
  return ['approval', 'question', 'plan-review'].includes(kind) ? kind : 'other';
}

function pendingNoticeId(sessionId, pending) {
  const kind = normalizeNotificationKind(pending?.kind);
  const identity = typeof pending?.callId === 'string' && pending.callId.length > 0
    ? pending.callId
    : pending?.key;
  return `pending:${JSON.stringify([kind, sessionId, identity])}`;
}

function pendingNoticeOf(sessionId, pending) {
  if (!pending || typeof pending.key !== 'string' || pending.key.length === 0) return null;
  return {
    id: pendingNoticeId(sessionId, pending),
    sessionId,
    kind: normalizeNotificationKind(pending.kind)
  };
}

function validNotificationRow(row) {
  return typeof row?.id === 'string' && row.id.length > 0 && row.id.length <= 1024 &&
    typeof row.sessionId === 'string' && row.sessionId.length > 0 && row.sessionId.length <= 256 &&
    ['completion', ...NOTIFICATION_KINDS].includes(row.kind) &&
    Number.isSafeInteger(row.time) && row.time >= 0 && typeof row.read === 'boolean' &&
    (row.kind !== 'completion' || (Number.isSafeInteger(row.seq) && row.seq >= 0));
}

async function mountNotificationsRemote(ctx) {
  const { z } = require('zod');
  const idRequest = z.object({ id: z.string().min(1).max(1024) }).strict();
  const interactionRequest = z.object({
    id: z.string().min(1).max(1024),
    sessionId: z.string().min(1).max(256),
    kind: z.enum(NOTIFICATION_KINDS)
  }).strict();
  const descriptor = method => ({
    id: PLUGIN_PACKAGE + '#' + NOTIFICATION_NAMESPACE + '/' + method,
    service: NOTIFICATION_NAMESPACE, namespace: NOTIFICATION_NAMESPACE, method,
    invocation: { kind: 'direct' }, result: { mode: 'src-json' }
  });
  const requestParameter = (name, schema) => ({
    name: 'request', wire: 'request', source: 'json', codec: {
      mode: 'strict', typeSymbol: PLUGIN_PACKAGE + '#notifications-' + name,
      create: () => schema, jsonSchema: { type: 'object' }
    }
  });
  return ctx.remote.$mount({
    package: PLUGIN_PACKAGE + '/notifications',
    descriptors: [
      { ...descriptor('watch'), mode: 'stream', parameters: [], cancellation: { parameter: 'signal' } },
      { ...descriptor('markRead'), parameters: [requestParameter('mark-read', idRequest)] },
      { ...descriptor('markAllRead'), parameters: [] },
      { ...descriptor('recordInteraction'), parameters: [requestParameter('record-interaction', interactionRequest)] }
    ]
  });
}

function createNotificationSource() {
  const store = createSnapshotStore(EMPTY_NOTIFICATIONS);
  const actions = createSnapshotStore(new Map());
  const allRead = createSnapshotStore(EMPTY_ALL_READ);
  const history = createSnapshotStore(undefined);
  let binding;
  let connection;
  let generation = 0;
  function clear() {
    const previous = connection;
    connection = undefined;
    previous?.controller.abort();
    previous?.stream?.dispose();
    actions.set(new Map());
    allRead.set(EMPTY_ALL_READ);
  }
  function start(scope) {
    const service = scope.remote.codexStyleNotifications;
    const owner = {};
    binding = owner;
    const reconnect = () => {
      clear();
      const current = { generation: ++generation, service, controller: new AbortController(), writes: new Map() };
      connection = current;
      store.set({ status: 'loading', items: [] });
      void (async () => {
        try {
          current.stream = service.watch();
          for await (const frame of current.stream) {
            if (connection !== current) return;
            if (!Array.isArray(frame) || frame.length > 100) throw new Error('通知列表格式无效');
            const items = frame.map(row => {
              if (!validNotificationRow(row)) throw new Error('通知记录格式无效');
              const item = {
                id: row.id,
                sessionId: row.sessionId,
                kind: row.kind,
                ...(row.kind === 'completion' ? { seq: row.seq } : {}),
                time: row.time,
                read: row.read
              };
              notificationConnections.set(item, current.generation);
              return item;
            });
            const states = actions.getSnapshot();
            if (states.size) {
              const keys = new Set(items.map(notificationKey));
              const retained = new Map([...states].filter(([key]) => keys.has(key)));
              if (retained.size !== states.size) actions.set(retained);
            }
            store.set({ status: 'ready', items });
          }
        } catch {
          // 旧宿主、断连或 owner 校验失败只影响收件箱，不保留旧连接数据。
        } finally {
          if (connection === current) {
            clear();
            store.set(EMPTY_NOTIFICATIONS);
          }
        }
      })();
    };
    const off = scope.on('connection/reset', () => { if (binding === owner) reconnect(); });
    reconnect();
    return () => {
      off();
      if (binding !== owner) return;
      binding = undefined;
      clear();
      store.set(EMPTY_NOTIFICATIONS);
    };
  }

  async function markRead(id) {
    const current = connection;
    if (!current || store.getSnapshot().status !== 'ready') throw new Error('通知暂不可用');
    const request = { id };
    const key = notificationKey(request);
    const existing = current.writes.get(key);
    if (existing) return existing;
    const write = Promise.resolve().then(async () => {
      if (connection !== current) return;
      try {
        const result = await current.service.markRead(request);
        if (connection === current && (!result.ok || result.value?.read !== true)) {
          throw new Error(result.error?.message || '宿主未接受更改');
        }
      } catch (error) {
        if (connection === current) throw error;
      }
    }).finally(() => current.writes.delete(key));
    current.writes.set(key, write);
    return write;
  }

  async function markAllRead() {
    const current = connection;
    if (!current || store.getSnapshot().status !== 'ready') return;
    if (allRead.getSnapshot().pending) return;
    allRead.set({ pending: true, error: '' });
    try {
      const result = await current.service.markAllRead();
      if (connection !== current) return;
      if (!result.ok || !Number.isSafeInteger(result.value?.read) || result.value.read < 0) {
        throw new Error(result.error?.message || '宿主未接受更改');
      }
      allRead.set(EMPTY_ALL_READ);
    } catch (error) {
      if (connection === current) {
        allRead.set({ pending: false, error: '无法更改全部已读：' + errorText(error) });
      }
    }
  }

  async function recordInteraction(request) {
    const current = connection;
    if (!current) throw new Error('通知暂不可用');
    const result = await current.service.recordInteraction(request);
    if (!result.ok || typeof result.value?.added !== 'boolean') {
      throw new Error(result.error?.message || '宿主未接受待处理通知');
    }
  }

  function startPending(scope) {
    const status = scope.uiSession?.sessionStatus;
    if (typeof status?.subscribe !== 'function' || typeof status?.getSnapshot !== 'function') return;
    const seen = new Map();
    let active = true;
    const sync = () => {
      if (!active) return;
      const current = new Set();
      for (const [sessionId, state] of status.getSnapshot()) {
        const record = pendingNoticeOf(sessionId, state?.pendingInteraction);
        if (!record) continue;
        current.add(sessionId);
        if (seen.get(sessionId) === record.id) continue;
        seen.set(sessionId, record.id);
        void recordInteraction(record).catch(() => {
          if (active && seen.get(sessionId) === record.id) seen.delete(sessionId);
        });
      }
      for (const sessionId of seen.keys()) {
        if (!current.has(sessionId)) seen.delete(sessionId);
      }
    };
    const offStatus = status.subscribe(sync);
    const offReset = scope.on?.('connection/reset', () => {
      // The previous RPC may have been dropped with its connection. Host ids
      // deduplicate resubmission, so retrying every visible pending item is safe.
      seen.clear();
      sync();
    });
    sync();
    return () => {
      active = false;
      offStatus?.();
      offReset?.();
    };
  }

  function currentItem(item) {
    if (!connection || notificationConnections.get(item) !== connection.generation) return;
    return store.getSnapshot().items.find(row => row.id === item.id);
  }

  async function activate(ctx, item, status) {
    const current = connection;
    const key = notificationKey(item);
    if (!currentItem(item) || actions.getSnapshot().get(key)?.pending) return;
    const { sessionId } = item;
    const target = () => notificationTarget(ctx, sessionId, ctx.sessions.list.getSnapshot(), ctx.workspaces.list.getSnapshot());
    if (status === 'loading' || target().status !== status) return;
    const setAction = value => {
      if (connection !== current || !currentItem(item)) return;
      const next = new Map(actions.getSnapshot());
      if (value) next.set(key, value);
      else next.delete(key);
      actions.set(next);
    };

    setAction({ pending: true, error: '' });
    let error = '';
    let failure = '无法打开会话';
    try {
      if (status === 'visible') {
        const selection = ctx.uiWorkspace.openSession(sessionId);
        const result = typeof selection?.then === 'function' ? await selection : selection;
        if (result === false || result?.ok === false) throw new Error(result?.error?.message || '宿主未打开会话');
        if (connection !== current) return;
        // rc.5 selects synchronously; using waits for the retained history without taking over navigation.
        await ctx.sessions.using(sessionId, { source: 'workspaceOperation', signal: current.controller.signal }, ({ binding }) => {
          const session = binding.session.getSnapshot();
          if (session.openState !== 'open' || session.removed) throw new Error(session.openError?.message || '宿主未打开会话');
        });
        if (connection !== current) return;
        if (target().status !== 'visible' || !ctx.sessions.retainInfo(sessionId).getSnapshot().retainedBy.mainView) {
          throw new Error('会话已不可用或已切换');
        }
      }
      failure = '无法标为已读';
      if (currentItem(item)?.read === false) await markRead(item.id);
    } catch (reason) {
      error = failure + '：' + errorText(reason);
    } finally {
      setAction(error ? { pending: false, error } : undefined);
    }
  }

  function startHistory(scope) {
    const service = scope.remote.session;
    const events = service?.events;
    if (typeof events !== 'function') return;
    const binding = { events: events.bind(service) };
    history.set(binding);
    return () => { if (history.getSnapshot() === binding) history.set(undefined); };
  }

  return {
    store, start, startPending, markRead, markAllRead, recordInteraction,
    allRead, actions, activate, history, startHistory
  };
}

function notificationTarget(ctx, sessionId, catalog, workspaces) {
  if (catalog.phase !== 'ready' || workspaces.phase !== 'ready') return { status: 'loading' };
  const session = catalog.ids.includes(sessionId) ? catalog.byId[sessionId] : undefined;
  if (!session || workspaces.archivedSessionIds?.includes(sessionId) || typeof ctx.uiWorkspace.openSession !== 'function' ||
      typeof ctx.sessions.using !== 'function' || typeof ctx.sessions.retainInfo !== 'function') {
    return { status: 'unavailable' };
  }
  return { status: 'visible', title: session.title || session.displayTitle || '未命名对话' };
}

function notificationPreviewText(content) {
  if (!Array.isArray(content)) return undefined;
  let text = '', budget = 4096;
  for (const block of content) {
    if (budget-- <= 0) break;
    if (block?.type !== 'text' || typeof block.text !== 'string') continue;
    text += ' ';
    for (const char of block.text) {
      if (budget-- <= 0) break;
      text += char;
    }
  }
  const normalized = text.replace(/\s+/gu, ' ').trim();
  return Array.from(normalized).slice(0, 600).join('') || undefined;
}

function notificationPreviewOf(page, seq) {
  const records = page?.records;
  if (page?.cursor !== seq || !Array.isArray(records)) return undefined;
  const tail = records.at(-1);
  const end = tail?.event;
  const turn = end?.data?.turn;
  if (tail?.type !== 'event' || end?.seq !== seq || end.type !== 'turn/end' ||
      end.data?.reason?.kind !== 'completed' || !Number.isSafeInteger(turn) || turn < 0) return undefined;

  for (let offset = 2; offset <= Math.min(records.length, 256); offset++) {
    const record = records.at(-offset);
    const event = record?.event;
    if (record?.type !== 'event' || event?.seq !== seq + 1 - offset ||
        event.type === 'turn/start' || event.type === 'turn/end') break;
    const data = event.data;
    if (event.type !== 'assistant/message' || data?.turn !== turn || data.interrupted ||
        data.message?.role !== 'assistant') continue;
    const text = notificationPreviewText(data.message.content);
    if (text !== undefined) return text;
  }
  return undefined;
}

const notificationRowKey = item => notificationConnections.get(item) + ':' + notificationKey(item);

function isCurrentNotificationTarget(ctx, source, item, key) {
  const snapshot = source.store.getSnapshot();
  return snapshot.status === 'ready' && snapshot.items.some(row => notificationRowKey(row) === key) &&
    notificationTarget(ctx, item.sessionId, ctx.sessions.list.getSnapshot(), ctx.workspaces.list.getSnapshot()).status === 'visible';
}

function useNotificationPreviews(ctx, source, list, rows, history) {
  const [previews, setPreviews] = useState(new Map());
  const active = useRef(null);
  const pending = useRef(null);

  useLayoutEffect(() => {
    if (!history || !list || typeof IntersectionObserver !== 'function') return undefined;
    let entries = new Map(), keys = new Set();
    const visible = new Set();
    const cache = new Map();
    const publish = () => setPreviews(new Map(cache));
    const isCurrent = ({ item, key }) => source.history.getSnapshot() === history &&
      isCurrentNotificationTarget(ctx, source, item, key);

    function pump() {
      if (pending.current || active.current !== scope || !visible.size) return;
      const viewport = list.getBoundingClientRect();
      for (const [node, row] of entries) {
        if (!visible.has(node) || cache.has(row.key) || !isCurrent(row)) continue;
        // 滚动可能先于观察器回调；发出下一次读取前重新检查可视范围。
        const box = node.getBoundingClientRect();
        if (box.bottom <= viewport.top || box.top >= viewport.bottom) continue;
        const controller = new AbortController();
        const { item, key } = row;
        pending.current = { scope, key, controller };
        void (async () => {
          let preview;
          try {
            const result = await history.events({
              address: { kind: 'session', sessionId: item.sessionId },
              throughSeq: item.seq,
              maxMessages: 12,
              turnWindow: { minMessages: 1, minTurns: 1 }
            }, controller.signal);
            if (result?.ok === true && !controller.signal.aborted && isCurrent(row)) {
              preview = notificationPreviewOf(result.value, item.seq);
            }
          } catch {
            // 历史接口不可用不影响收件箱或会话导航。
          } finally {
            if (active.current === scope && !controller.signal.aborted && keys.has(key) && isCurrent(row)) {
              cache.set(key, preview);
              publish();
            }
            pending.current = null;
            active.current?.pump();
          }
        })();
        return;
      }
    }

    const observer = new IntersectionObserver(changes => {
      if (active.current !== scope) return;
      for (const { target, intersectionRatio } of changes) {
        if (intersectionRatio > 0 && entries.has(target)) visible.add(target);
        else visible.delete(target);
      }
      pump();
    }, { root: list, threshold: 0.0001 });
    const scope = {
      pump,
      sync(rows) {
        const next = new Map();
        rows.forEach((row, index) => {
          const node = list.children[index];
          if (node && row.target.status === 'visible' && row.item.kind === 'completion' &&
              Number.isSafeInteger(row.item.seq)) next.set(node, row);
        });
        for (const [node, row] of entries) {
          if (next.get(node)?.key === row.key) continue;
          observer.unobserve(node);
          visible.delete(node);
        }
        for (const [node, row] of next) {
          if (entries.get(node)?.key !== row.key) observer.observe(node);
        }
        entries = next;
        keys = new Set(Array.from(entries.values(), row => row.key));
        let changed = false;
        for (const key of cache.keys()) {
          if (keys.has(key)) continue;
          cache.delete(key);
          changed = true;
        }
        if (changed) publish();
        const request = pending.current;
        if (request?.scope === scope && !keys.has(request.key)) request.controller.abort();
        pump();
      }
    };
    active.current = scope;
    return () => {
      active.current = null;
      observer.disconnect();
      if (pending.current?.scope === scope) pending.current.controller.abort();
      if (cache.size) setPreviews(new Map());
    };
  }, [ctx, source, list, history]);
  useLayoutEffect(() => { active.current?.sync(rows); }, [ctx, source, list, rows, history]);
  return previews;
}

function NotificationRow({
  ctx, source, item, target, action, preview, pinned, anchor, archive, workspaceRequests, onArchiveConfirm
}) {
  const previewId = useId();
  const row = useRef(null), mark = useRef(null), archiveTrigger = useRef(null);
  const [workspaceError, setWorkspaceError] = useState('');
  // 保留在途按钮的焦点，使 Escape 仍由局部对话框接收；activate 负责防重。
  const pending = action?.pending || undefined;
  const act = () => source.activate(ctx, item, target.status);
  const visible = target.status === 'visible';
  const status = target.status === 'loading' ? '正在加载会话…' : '会话不可用';
  const kindText = NOTIFICATION_KIND_TEXT[item.kind] ?? NOTIFICATION_KIND_TEXT.other;
  const { sessionId } = item;
  const canPin = typeof ctx.uiWorkspace.pinSession === 'function' && typeof ctx.uiWorkspace.unpinSession === 'function';
  const canArchive = archive && typeof ctx.uiWorkspace.archiveSession === 'function';
  const actionCount = (canPin ? 1 : 0) + (canArchive ? 1 : 0);

  useLayoutEffect(() => {
    if (visible) return;
    setWorkspaceError('');
    const trigger = archiveTrigger.current;
    archiveTrigger.current = null;
    // 空闲归档更新目录时，若焦点原本在被移除的归档按钮上，则移到该条的可用操作。
    if (trigger && !trigger.isConnected && trigger.ownerDocument.activeElement === trigger.ownerDocument.body) {
      (mark.current ?? anchor.current)?.focus({ preventScroll: true });
    }
  }, [visible, anchor]);

  const runWorkspaceAction = async (kind, trigger) => {
    const key = notificationRowKey(item);
    const requestKey = JSON.stringify([notificationConnections.get(item), sessionId]);
    const isCurrent = () => row.current?.isConnected && isCurrentNotificationTarget(ctx, source, item, key);
    if (workspaceRequests.has(requestKey) || !isCurrent()) return;
    workspaceRequests.add(requestKey);
    setWorkspaceError('');
    try {
      if (kind === 'archive') {
        archiveTrigger.current = trigger.ownerDocument.activeElement === trigger ? trigger : null;
        const focusTargets = [anchor.current];
        await archive.request(sessionId, focusTargets);
        const confirmation = archive.confirmation.getSnapshot();
        if (confirmation?.sessionId === sessionId && confirmation.focusTargets === focusTargets) {
          if (isCurrent()) onArchiveConfirm(confirmation);
          else archive.cancel(confirmation);
        }
      } else {
        const current = ctx.workspaces.list.getSnapshot().pinnedSessionIds?.includes(sessionId);
        const result = current ? await ctx.uiWorkspace.unpinSession(sessionId) : await ctx.uiWorkspace.pinSession(sessionId);
        if (result === false || result?.ok === false) throw result?.error || new Error('宿主未接受更改');
      }
    } catch (error) {
      if (kind === 'archive') archiveTrigger.current = null;
      if (isCurrent()) setWorkspaceError((kind === 'archive' ? '无法归档会话：' : '无法更改置顶：') + errorText(error));
    } finally {
      workspaceRequests.delete(requestKey);
    }
  };

  return h('li', { ref: row, className: 'dsc-notification-row', 'data-unread': !item.read },
    visible ? h('div', { className: 'dsc-notification-entry',
      'data-dsc-notification-actions': actionCount > 0 ? '' : undefined,
      'data-dsc-notification-single-action': actionCount === 1 ? '' : undefined },
      h('button', {
        type: 'button', className: 'dsc-notification-open', 'aria-disabled': pending, 'aria-describedby': previewId,
        'aria-label': '打开会话：' + target.title + (item.read ? '（已读）' : ''), onClick: act
      },
        h('span', { className: 'dsc-notification-title', title: target.title }, target.title),
        h('span', { className: 'dsc-notification-preview', id: previewId },
          preview ?? (item.kind === 'completion' ? '暂无消息预览' : kindText))),
      (canPin || canArchive) && h('div', { className: 'dsc-notification-row-actions' },
        canPin && h(ThreadAction, {
          label: pinned ? '取消置顶聊天' : '置顶聊天', pressed: pinned, active: true, onIntent() {},
          onClick: event => runWorkspaceAction('pin', event.currentTarget)
        }, h(PinMark, { filled: pinned })),
        canArchive && h(ThreadAction, {
          label: '归档聊天', active: true, onIntent() {}, onClick: event => runWorkspaceAction('archive', event.currentTarget)
        }, h(PrototypeIcon, { name: 'siteArchive', className: 'dsc-site-icon' }))))
      : h('div', { className: 'dsc-notification-stale' },
        h('div', { className: 'dsc-notification-line' }, h('span', null, kindText),
          h('span', { className: 'dsc-notification-time' }, relativeTime(item.time))),
        h('div', { className: 'dsc-notification-line' },
          h('span', { className: 'dsc-notification-title' }, status),
          target.status === 'unavailable' && !item.read && h('button', {
            ref: mark, type: 'button', className: 'dsc-notification-read', 'aria-disabled': pending, onClick: act
          }, '标为已读'))),
    h(ErrorLine, { text: action?.error }),
    visible && h(ErrorLine, { text: workspaceError }));
}

function NotificationPanel({
  ctx, source, snapshot, anchor, panelRef, onClose, anchorRevision, id, canReadHistory, archive, onArchiveConfirm, workspaceRequests
}) {
  const catalog = useSource(ctx.sessions.list);
  const workspaces = useSource(ctx.workspaces.list);
  const actions = useSource(source.actions);
  const allRead = useSource(source.allRead);
  const historyBinding = useSource(source.history);
  const [list, setList] = useState(null);
  const unreadCount = snapshot.items.filter(item => !item.read).length;
  const rows = useMemo(() => snapshot.items.map(item => ({
    key: notificationRowKey(item), item, target: notificationTarget(ctx, item.sessionId, catalog, workspaces)
  })), [ctx, snapshot.items, catalog, workspaces]);
  const history = canReadHistory ? historyBinding : undefined;
  const previews = useNotificationPreviews(ctx, source, list, rows, history);
  const message = snapshot.status === 'loading' ? '正在加载通知…'
    : snapshot.status === 'unavailable' ? '通知暂不可用'
    : snapshot.items.length === 0 ? '暂无通知' : null;
  return h(Popover, {
    anchor, panelRef, onClose, label: '通知', id, role: 'dialog', className: 'dsc-notification-panel',
    placement: 'bottom-end', width: 300, keyboardMode: 'dialog', localKeys: true, fitAnchorViewport: true, anchorRevision
  },
    h('div', { className: 'dsc-notification-panel__header' },
      h('h2', null, '通知'),
      h('button', {
        type: 'button',
        className: 'dsc-notification-read-all',
        disabled: snapshot.status !== 'ready' || unreadCount === 0 || allRead.pending,
        onClick: () => source.markAllRead()
      }, '全部标为已读')),
    h(ErrorLine, { text: allRead.error }),
    message ? h('p', { className: 'dsc-notification-state', role: 'status' }, message)
      : h('ul', { ref: setList, className: 'dsc-notification-list', role: 'list' },
        rows.map(({ key, item, target }) => h(NotificationRow, {
          key, ctx, source, item, target, action: actions.get(notificationKey(item)),
          preview: history ? previews.get(key) : undefined, anchor, archive, onArchiveConfirm,
          pinned: workspaces.pinnedSessionIds?.includes(item.sessionId) === true, workspaceRequests
        }))));
}
