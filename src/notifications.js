const NO_NOTIFICATION_FORM = createSnapshotStore({ status: 'unavailable', writable: false });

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
  const busy = useRef(false);
  const mounted = useRef(false);
  const description = useId();
  useLayoutEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);
  const value = snapshot.value?.notifications;
  const writable = snapshot.status === 'ready' && snapshot.writable && typeof value === 'boolean';
  const onChange = async next => {
    if (!writable || busy.current || source.getSnapshot() !== binding) return;
    busy.current = true;
    setPending(true);
    setMessage('');
    const current = () => mounted.current && source.getSnapshot() === binding;
    try {
      if (!await binding.form.set('notifications', next)) throw new Error('宿主未接受更改');
    } catch (error) {
      if (current()) setMessage('无法更改系统通知：' + errorText(error));
    } finally {
      busy.current = false;
      if (current()) setPending(false);
    }
  };
  return h(React.Fragment, null,
    h('div', { className: 'dsc-archive-settings__row' },
      h('div', { className: 'dsc-archive-settings__label' },
        h('div', null, '系统通知'),
        h('small', { id: description }, '会话完成时显示系统通知。关闭后仍可在侧栏查看消息。')),
      h(Switch, {
        label: '系统通知', checked: value === true, disabled: !writable || pending,
        className: 'dsc-archive-settings__switch', 'aria-describedby': description, onChange
      })),
    h(ErrorLine, { text: message }));
}

const EMPTY_NOTIFICATIONS = { status: 'unavailable', items: [] };
const NOTIFICATION_NAMESPACE = 'codexStyleNotifications';
// 同代快照可替换同一条记录；跨连接时，旧行及在途操作不能作用于新 profile。
const notificationConnections = new WeakMap();
const notificationKey = ({ sessionId, seq }) => JSON.stringify([sessionId, seq]);

async function mountNotificationsRemote(ctx) {
  const { z } = require('zod');
  const request = z.object({
    sessionId: z.string().min(1).max(256),
    seq: z.number().int().min(0).max(Number.MAX_SAFE_INTEGER)
  }).strict();
  const descriptor = method => ({
    id: PLUGIN_PACKAGE + '#' + NOTIFICATION_NAMESPACE + '/' + method,
    service: NOTIFICATION_NAMESPACE, namespace: NOTIFICATION_NAMESPACE, method,
    invocation: { kind: 'direct' }, result: { mode: 'src-json' }
  });
  return ctx.remote.$mount({
    package: PLUGIN_PACKAGE + '/notifications',
    descriptors: [
      { ...descriptor('watch'), mode: 'stream', parameters: [], cancellation: { parameter: 'signal' } },
      { ...descriptor('markRead'), parameters: [{ name: 'request', wire: 'request', source: 'json', codec: {
        mode: 'strict', typeSymbol: PLUGIN_PACKAGE + '#notifications-mark-read',
        create: () => request, jsonSchema: { type: 'object' }
      } }] }
    ]
  });
}

function createNotificationSource() {
  const store = createSnapshotStore(EMPTY_NOTIFICATIONS);
  const actions = createSnapshotStore(new Map());
  let binding;
  let connection;
  let generation = 0;
  function clear() {
    const previous = connection;
    connection = undefined;
    previous?.controller.abort();
    previous?.stream?.dispose();
    actions.set(new Map());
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
              if (typeof row?.sessionId !== 'string' || !row.sessionId || !Number.isSafeInteger(row.seq) ||
                  row.seq < 0 || !Number.isFinite(row.time) || typeof row.read !== 'boolean') {
                throw new Error('通知记录格式无效');
              }
              const item = { sessionId: row.sessionId, seq: row.seq, time: row.time, read: row.read };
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

  async function markRead(sessionId, seq) {
    const current = connection;
    if (!current || store.getSnapshot().status !== 'ready') throw new Error('通知暂不可用');
    const request = { sessionId, seq };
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

  function currentItem(item) {
    if (!connection || notificationConnections.get(item) !== connection.generation) return;
    return store.getSnapshot().items.find(row => row.sessionId === item.sessionId && row.seq === item.seq);
  }

  async function activate(ctx, item, status) {
    const current = connection;
    const key = notificationKey(item);
    if (!currentItem(item) || actions.getSnapshot().get(key)?.pending) return;
    const { sessionId, seq } = item;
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
      if (currentItem(item)?.read === false) await markRead(sessionId, seq);
    } catch (reason) {
      error = failure + '：' + errorText(reason);
    } finally {
      setAction(error ? { pending: false, error } : undefined);
    }
  }

  return { store, start, markRead, actions, activate };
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

function NotificationRow({ ctx, source, item, target, action }) {
  // 保留在途按钮的焦点，使 Escape 仍由局部对话框接收；activate 负责防重。
  const pending = action?.pending || undefined;
  const act = () => source.activate(ctx, item, target.status);
  const visible = target.status === 'visible';
  const stamp = h('span', { className: 'dsc-notification-time' }, relativeTime(item.time));
  const headline = h('span', null, '会话已完成');
  const status = target.status === 'loading' ? '正在加载会话…' : '会话不可用';
  return h('li', { className: 'dsc-notification-row', 'data-unread': !item.read },
    visible ? h('button', {
      type: 'button', className: 'dsc-notification-open', 'aria-disabled': pending,
      'aria-label': '打开会话：' + target.title + (item.read ? '（已读）' : ''), onClick: act
    },
      h('span', { className: 'dsc-notification-line' }, headline, stamp),
      h('span', { className: 'dsc-notification-title', title: target.title }, target.title))
      : h('div', { className: 'dsc-notification-stale' },
        h('div', { className: 'dsc-notification-line' }, headline, stamp),
        h('div', { className: 'dsc-notification-line' },
          h('span', { className: 'dsc-notification-title' }, status),
          target.status === 'unavailable' && !item.read && h('button', {
            type: 'button', className: 'dsc-notification-read', 'aria-disabled': pending, onClick: act
          }, '标为已读'))),
    h(ErrorLine, { text: action?.error }));
}

function NotificationPanel({ ctx, source, snapshot, anchor, panelRef, onClose, anchorRevision, id }) {
  const catalog = useSource(ctx.sessions.list);
  const workspaces = useSource(ctx.workspaces.list);
  const actions = useSource(source.actions);
  const message = snapshot.status === 'loading' ? '正在加载通知…'
    : snapshot.status === 'unavailable' ? '通知暂不可用'
    : snapshot.items.length === 0 ? '暂无通知' : null;
  return h(Popover, {
    anchor, panelRef, onClose, label: '通知', id, role: 'dialog', className: 'dsc-notification-panel',
    placement: 'bottom-end', width: 300, keyboardMode: 'dialog', localKeys: true, fitAnchorViewport: true, anchorRevision
  },
    h('h2', null, '通知'),
    message ? h('p', { className: 'dsc-notification-state', role: 'status' }, message)
      : h('ul', { className: 'dsc-notification-list', role: 'list' },
        snapshot.items.map(item => h(NotificationRow, {
          key: notificationConnections.get(item) + ':' + notificationKey(item), ctx, source, item,
          action: actions.get(notificationKey(item)), target: notificationTarget(ctx, item.sessionId, catalog, workspaces)
        }))));
}
