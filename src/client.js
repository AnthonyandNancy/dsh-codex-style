const React = require('react');
const { createPortal } = require('react-dom');
const { Button, Switch, Toast, useModalLayer, IconRefreshOutlineRegular, IconAgentPresetOutlineRegular, IconGlobeOutlineRegular } = require('@deepseek-ai/dsh-client-ui-primitives');
const { createSnapshotStore } = require('@deepseek-ai/dsh-client-store');
const h = React.createElement;
const { useState, useEffect, useLayoutEffect, useRef, useMemo, useCallback, useSyncExternalStore, useId } = React;
const PLUGIN_ID = 'dsh-codex-style';
const HOST_WINDOWS_MARKER = 'data-dsc-host-windows';
const HOST_WINDOWS_RELEASE = '0.3.0-rc.2';
const headerPresentation = createSnapshotStore(false);

// 自绘图标沿用本项目原型；功能与目录全部来自宿主。
const paths = {
  folder: 'M2.3 6.1c0-.75.6-1.35 1.35-1.35H6.2l1.5 1.6h4.85c.75 0 1.35.6 1.35 1.35v4.9c0 .75-.6 1.35-1.35 1.35h-8.9c-.75 0-1.35-.6-1.35-1.35Z',
  chat: 'M13 7.5a5 5 0 0 1-5 5H3l-1 1V7.5a5.5 5.5 0 1 1 11 0Z',
  pencil: 'M8.1 2.8H4.6a2 2 0 0 0-2 2v6.6a2 2 0 0 0 2 2h6.6a2 2 0 0 0 2-2V7.9m-2.3-5.2-5.3 5.3L5 10.4l2.4-.6 5.3-5.3a1.3 1.3 0 0 0-1.8-1.8ZM9.8 3.8l1.8 1.8',
  search: 'M10.5 10.5 14 14M11.5 7a4.5 4.5 0 1 1-9 0 4.5 4.5 0 0 1 9 0Z',
  sliders: 'M2.5 5.5h11M2.5 10.5h11M5.6 3.2v4.6M10.4 8.2v4.6',
  plus: 'M8 3v10M3 8h10',
  more: 'M2 2h4v4H2zM2 10h4v4H2zM10 10h4v4h-4zM10 4h4M12 2v4',
  chevron: 'm5 6 3 3 3-3',
  arrowUp: 'M8 13V3m-4 4 4-4 4 4',
  arrowDown: 'M8 3v10m-4-4 4 4 4-4',
  back: 'm10 3-5 5 5 5',
  check: 'm3.5 8 3 3 6-6',
  fork: 'M4 5.5v5m1.5 1.5h2A4.5 4.5 0 0 0 12 7.5v-2M5.5 4a1.5 1.5 0 1 1-3 0 1.5 1.5 0 0 1 3 0Zm8 0a1.5 1.5 0 1 1-3 0 1.5 1.5 0 0 1 3 0Zm-8 8a1.5 1.5 0 1 1-3 0 1.5 1.5 0 0 1 3 0Z',
  copy: 'M6.1 5.2h6.4c.7 0 1.3.6 1.3 1.3v6c0 .7-.6 1.3-1.3 1.3H6.1c-.7 0-1.3-.6-1.3-1.3v-6c0-.7.6-1.3 1.3-1.3ZM2.2 10.2V3.5c0-.7.6-1.3 1.3-1.3h6.7',
  file: 'M4.5 1.8h4.3l3.7 3.7v7.3a1.4 1.4 0 0 1-1.4 1.4H4.5a1.4 1.4 0 0 1-1.4-1.4V3.2a1.4 1.4 0 0 1 1.4-1.4ZM8.5 2v3.7h3.7',
  link: 'm6.5 9.5 3-3M5.8 7.6l-2 2a2 2 0 1 0 2.6 3.1l2.2-2.2m-1.2-5 2.2-2.2a2 2 0 1 1 2.6 3.1l-2 2',
  shield: 'M8 1.8 13 4v4.2c0 2.8-2.3 4.8-5 6-2.7-1.2-5-3.2-5-6V4ZM8 5v3.6m0 2.1v.1',
  pin: 'm5 2 6 0-1 4 2 2H9v5l-1 1V8H4l2-2Z',
  archive: 'M3 5.5v6.3c0 .9.7 1.7 1.7 1.7h6.6c1 0 1.7-.8 1.7-1.7V5.5M2.5 2.5h11v3h-11ZM6.2 8h3.6',
  monitor: 'M2 3h12v8H2zM5.5 13h5M8 11v2',
  arrowUpRight: 'M4.8 11.2 11.2 4.8M5.9 4.8h5.3v5.3',
  close: 'M4 4l8 8M12 4l-8 8',
  settings: 'M6.5 2.5 7 1h2l.5 1.5 1.6.9 1.5-.3 1 1.8-1 1.2v1.8l1 1.2-1 1.8-1.5-.3-1.6.9L9 13H7l-.5-1.5-1.6-.9-1.5.3-1-1.8 1-1.2V6.1l-1-1.2 1-1.8 1.5.3ZM10.2 7a2.2 2.2 0 1 1-4.4 0 2.2 2.2 0 0 1 4.4 0Z',
  skill: 'M8 2 14 5.2v5.6L8 14 2 10.8V5.2ZM8 2v6m6-2.8L8 11.4 2 5.2'
};
function Icon({ name, size = 16, ...props }) {
  return h('svg', { viewBox: '0 0 16 16', width: size, height: size, fill: 'none', stroke: 'currentColor', strokeWidth: 1.4, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true, ...props }, h('path', { d: paths[name] || paths.chat }));
}
const PLUGIN_SUPPORT_URL = 'https://github.com/AnthonyandNancy/dsh-codex-style';
function PluginSupportSection({ subject }) {
  if (subject?.kind !== 'bundle' || subject.pkg?.name !== PLUGIN_PACKAGE) return null;
  return h('aside', { className: 'dsc-plugin-support', 'aria-label': '支持插件开发' },
    h('p', null, '如果您认为插件使用体验不错，可以到github点一颗star支持我'),
    h('a', { href: PLUGIN_SUPPORT_URL, target: '_blank', rel: 'noopener noreferrer' },
      'GitHub · DSH-Codex-Style（作者：anthony）', h(Icon, { name: 'arrowUpRight', size: 14 })));
}
function registerArchiveSettings(ctx, archiveFallback, notificationForms) {
  if (!Switch) return undefined;
  return ctx.slots.inject('plugins.bundle.config', () => ctx.slots.register({
    name: 'plugins.bundle.config',
    key: PLUGIN_PACKAGE
  }, function PluginArchiveSettings({ view } = {}) {
    if (view !== 'page') return null;
    return h(ArchiveSettingsSection, { ctx, archiveFallback, notificationForms });
  }));
}
function ArchiveSettingsSection({ ctx, archiveFallback, notificationForms }) {
  const { mode, write } = useArchiveVisibility(useWorkspaceView(ctx), archiveFallback);
  const [message, setMessage] = useState('');
  const titleId = useId();
  const label = '显示已归档对话';
  const onChange = async next => {
    if (!write) return;
    setMessage('');
    try { await write(next ? 'show' : 'default'); }
    catch (error) { setMessage('无法更改归档显示：' + errorText(error)); }
  };
  return h('section', { className: 'dsc-archive-settings', 'aria-labelledby': titleId },
    h('h4', { id: titleId }, '设置'),
    h('div', { className: 'dsc-archive-settings__card' },
      h('div', { className: 'dsc-archive-settings__row' },
        h('span', { className: 'dsc-archive-settings__label' }, label),
        h(Switch, { checked: mode !== 'default', disabled: !write, label, className: 'dsc-archive-settings__switch', onChange })),
      h(ErrorLine, { text: message }),
      notificationForms && h(SystemNotificationsSetting, { source: notificationForms })));
}
// 以页面时间轴零点对齐，错开开始、等待恢复和重新挂载的运行圈保持同一转角。
function syncSessionSpinner(svg) {
  if (!svg) return;
  for (const animation of svg.getAnimations()) {
    if (animation.animationName === 'dsc-session-spin') animation.startTime = 0;
  }
}
function useSource(source) {
  const subscribe = useCallback(fn => source.subscribe(fn), [source]);
  const snapshot = useCallback(() => source.getSnapshot(), [source]);
  return useSyncExternalStore(subscribe, snapshot, snapshot);
}

function createDerivedSource(source, select, equal = Object.is) {
  let ready = false;
  let value;
  const listeners = new Set();
  let off;

  const sync = () => {
    const next = select(source.getSnapshot());
    if (!ready) {
      ready = true;
      value = next;
      return false;
    }
    if (equal(value, next)) return false;
    value = next;
    return true;
  };

  const notify = () => {
    for (const listener of [...listeners]) {
      try { listener(); } catch (error) { console.error('codex-style: derived source listener failed', error); }
    }
  };

  return {
    getSnapshot() {
      sync();
      return value;
    },
    subscribe(listener) {
      listeners.add(listener);
      if (listeners.size === 1) {
        sync();
        off = source.subscribe(() => {
          if (sync()) notify();
        });
      }
      return () => {
        listeners.delete(listener);
        if (listeners.size === 0 && off) {
          off();
          off = undefined;
        }
      };
    }
  };
}

function useDerivedSource(source, select, equal = Object.is) {
  const derived = useMemo(() => createDerivedSource(source, select, equal), [source, select, equal]);
  return useSource(derived);
}

function useActiveSource(source, active) {
  const subscribe = useCallback(
    listener => active ? source.subscribe(listener) : () => {},
    [source, active]
  );
  const snapshot = useCallback(() => source.getSnapshot(), [source]);
  return useSyncExternalStore(subscribe, snapshot, snapshot);
}

function useActiveDerivedSource(source, select, active, equal = Object.is) {
  const derived = useMemo(() => createDerivedSource(source, select, equal), [source, select, equal]);
  const subscribe = useCallback(
    listener => active ? derived.subscribe(listener) : () => {},
    [derived, active]
  );
  const snapshot = useCallback(() => derived.getSnapshot(), [derived]);
  return useSyncExternalStore(subscribe, snapshot, snapshot);
}

// 社区版提醒：宿主公开 Toast 固定顶部居中；用户要求右下角，这里沿用 shell.overlay 自绘轻量提醒。
const COMMUNITY_NOTICE_TEXT = '检测到当前为社区版 DSH Desktop，不是 DeepSeek 官方版。本插件针对官方 DeepSeek Harness，效果可能一般。';
const COMMUNITY_NOTICE_HOLD_MS = 6000;
function createCommunityNotice() {
  let snapshot = null;
  const listeners = new Set();
  const publish = next => { snapshot = next; for (const listener of listeners) listener(); };
  return {
    getSnapshot: () => snapshot,
    subscribe(listener) { listeners.add(listener); return () => listeners.delete(listener); },
    show(text) { publish({ text }); },
    clear() { if (snapshot !== null) publish(null); }
  };
}
function CommunityNotice({ notice }) {
  const current = useSource(notice);
  const dismiss = useCallback(() => notice.clear(), [notice]);
  useEffect(() => {
    if (!current) return undefined;
    const timer = setTimeout(dismiss, COMMUNITY_NOTICE_HOLD_MS);
    return () => clearTimeout(timer);
  }, [current, dismiss]);
  if (!current) return null;
  return createPortal(h('div', { className: 'dsc-ui dsc-community-notice', role: 'status', 'aria-live': 'polite' }, h('span', { className: 'dsc-community-notice-text' }, current.text)), document.body);
}
// 归档成功提示：顶部居中「已归档」+ 真实撤销/关闭；停留 6 秒后用 1 秒原路淡出。
const ARCHIVE_NOTICE_HOLD_MS = 6000;
const ARCHIVE_NOTICE_FADE_MS = 1000;
function createArchiveNotice(unarchive) {
  const store = createSnapshotStore(null);
  let seq = 0;
  const show = sessionId => {
    seq += 1;
    store.set({ id: seq, sessionId, phase: 'visible', pending: false, error: '' });
  };
  const leave = id => {
    const current = store.getSnapshot();
    if (!current || current.id !== id || current.phase !== 'visible') return;
    store.set({ ...current, phase: 'leaving' });
  };
  const clear = id => {
    const current = store.getSnapshot();
    if (current && current.id === id) store.set(null);
  };
  const close = id => {
    const current = store.getSnapshot();
    if (!current || current.id !== id) return;
    store.set({ ...current, phase: 'leaving', pending: false });
  };
  const undo = async id => {
    const current = store.getSnapshot();
    if (!current || current.id !== id || current.pending || current.phase !== 'visible') return;
    store.set({ ...current, pending: true, error: '' });
    try {
      const result = await unarchive(current.sessionId);
      if (result?.ok === false) throw result.error || new Error('取消归档失败');
      const latest = store.getSnapshot();
      if (latest && latest.id === id) store.set({ ...latest, pending: false, phase: 'leaving' });
    } catch (error) {
      const latest = store.getSnapshot();
      if (latest && latest.id === id) store.set({ ...latest, pending: false, error: errorText(error) });
    }
  };
  // 停用插件时清空并推进序号，让在途的撤销/关闭完成回调失效。
  const dispose = () => { seq += 1; store.set(null); };
  return { store, show, leave, clear, close, undo, dispose };
}
function ArchiveNotice({ notice }) {
  const current = useSource(notice.store);
  const id = current?.id;
  const phase = current?.phase;
  const pending = current?.pending === true;
  const error = current?.error || '';
  useEffect(() => {
    if (id === undefined) return undefined;
    if (phase === 'leaving') {
      const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true;
      const timer = setTimeout(() => notice.clear(id), reduced ? 0 : ARCHIVE_NOTICE_FADE_MS);
      return () => clearTimeout(timer);
    }
    if (pending || error) return undefined;
    const timer = setTimeout(() => notice.leave(id), ARCHIVE_NOTICE_HOLD_MS);
    return () => clearTimeout(timer);
  }, [id, phase, pending, error, notice]);
  const active = Boolean(current);
  useLayoutEffect(() => {
    if (active) document.body.setAttribute('data-dsc-archive-notice', '');
    else document.body.removeAttribute('data-dsc-archive-notice');
    return () => { document.body.removeAttribute('data-dsc-archive-notice'); };
  }, [active]);
  if (!current) return null;
  return createPortal(h('div', { key: current.id, className: 'dsc-ui dsc-archive-notice', 'data-phase': current.phase, role: 'status', 'aria-live': 'polite' },
    h('div', { className: 'dsc-archive-notice-body' },
      h('span', { className: 'dsc-archive-notice-text' }, '已归档'),
      error && h('span', { className: 'dsc-archive-notice-error' }, '撤销失败：' + error)),
    h('button', { type: 'button', className: 'dsc-archive-notice-undo', disabled: pending, onClick: () => notice.undo(id) }, '撤销'),
    h('button', { type: 'button', className: 'dsc-archive-notice-close', 'aria-label': '关闭归档提示', onClick: () => notice.close(id) }, h(Icon, { name: 'close', size: 14 }))), document.body);
}
function createArchiveFlow(ctx, notice) {
  const confirmation = createSnapshotStore(null);
  const failure = createSnapshotStore(null);
  let current = null, generation = 0, sequence = 0, disposed = false, releaseEnter;
  const isArchived = id => ctx.workspaces.list.getSnapshot().archivedSessionIds?.includes(id);
  const canConfirm = typeof useModalLayer === 'function' && typeof Toast === 'function';
  const sameGeneration = request => !disposed && request.generation === generation;
  const isPending = request => request != null && current === request && confirmation.getSnapshot() === request;
  const reset = () => {
    generation += 1;
    current = null;
    releaseEnter?.();
    confirmation.set(null);
    failure.set(null);
  };
  const dispose = () => { disposed = true; reset(); };
  const clearFailure = id => { if (failure.getSnapshot()?.id === id) failure.set(null); };
  const checkResult = result => {
    if (result?.ok === false) throw result.error || new Error('归档失败');
  };
  const request = async (sessionId, focusTargets) => {
    if (disposed || current || isArchived(sessionId)) return;
    const checking = { id: ++sequence, generation, sessionId, focusTargets };
    current = checking;
    try {
      checkResult(await ctx.uiWorkspace.archiveSession(sessionId));
    } catch (error) {
      if (current !== checking) return;
      const refusal = error?.rpcError ?? error;
      if (refusal?.code !== 'workspace/session-active') {
        current = null;
        throw error;
      }
      const details = refusal.details;
      const activity = details?.activity;
      if (details?.sessionId !== sessionId || !Array.isArray(activity) || !activity.length
        || !Array.from(activity).every(entry => typeof entry?.kind === 'string' && entry.kind.trim())) {
        current = null;
        throw new Error('无法确认此会话的归档状态，请重试。');
      }
      if (!canConfirm) {
        current = null;
        throw new Error('当前宿主不支持停止并归档确认。');
      }
      if (isArchived(sessionId)) { current = null; return; }
      current = { ...checking, activity };
      confirmation.set(current);
      return;
    }
    if (current !== checking) return;
    current = null;
    notice.show(sessionId);
  };
  const cancel = pending => {
    if (!isPending(pending)) return;
    current = null;
    confirmation.set(null);
  };
  const confirm = async pending => {
    if (!isPending(pending)) return;
    confirmation.set(null); // 同步关闭；current 仍持有原 ID，直到 RPC 完成。
    const { sessionId } = pending;
    try {
      if (isArchived(sessionId)) return;
      checkResult(await ctx.uiWorkspace.archiveSession(sessionId, { stopActivity: true }));
      if (current === pending) notice.show(sessionId);
    } catch {
      if (current === pending) failure.set({ id: pending.id });
    } finally {
      if (current === pending) current = null;
    }
  };
  // 仅为打开的归档框发生的 Enter，吞掉同一次按压的后续重复；
  // 弹窗关闭后回焦也不得把这次重复落到侧栏或恢复动作。
  const holdEnter = view => {
    if (!view || releaseEnter) return;
    const unhold = () => {
      view.removeEventListener('keydown', onDown, true);
      view.removeEventListener('keyup', onUp, true);
      view.removeEventListener('blur', unhold);
      releaseEnter = undefined;
    };
    const onDown = event => {
      if (event.key !== 'Enter') return;
      if (!event.repeat) { unhold(); return; }
      event.preventDefault(); event.stopPropagation();
    };
    const onUp = event => { if (event.key === 'Enter') unhold(); };
    releaseEnter = unhold;
    view.addEventListener('keydown', onDown, true);
    view.addEventListener('keyup', onUp, true);
    view.addEventListener('blur', unhold);
  };
  return { confirmation, failure, request, isPending, cancel, confirm,
    isArchived, sameGeneration, clearFailure, holdEnter, reset, dispose };
}
function archiveConfirmCopy(activity, language) {
  const zh = /^zh(?:-|$)/i.test(language);
  const schedules = activity.filter(entry => entry.kind === 'schedule');
  const running = activity.some(entry => entry.kind !== 'schedule');
  const scheduleOnly = schedules.length > 0 && !running;
  const items = schedules.flatMap(entry => Array.isArray(entry.items) ? entry.items : []);
  const label = schedules.length === 1 && items.length === 1 && typeof items[0]?.label === 'string'
    ? items[0].label.trim() : '';
  const name = label ? h('strong', { key: 'task' }, label) : null;
  const restore = zh
    ? '你可以稍后在「自定义 → 插件 → DSH Codex Style → 设置」开启「显示已归档对话」，再在侧栏取消归档。'
    : 'To restore the chat, go to Customize (自定义) → Plugins → DSH Codex Style → Settings (设置), turn on Show archived conversations (显示已归档对话), then unarchive it from the sidebar.';
  const description = schedules.length === 0
    ? [zh ? '归档会停止所有正在进行的工作。' + restore : 'Archiving will stop any ongoing work. ' + restore]
    : scheduleOnly
      ? (zh
        ? (name
          ? ['此聊天有一项已开启的定时任务 ', name, '。将该聊天归档也会将其移除并停止后续运行。']
          : ['此聊天有已开启的定时任务。归档此聊天也会将其移除并停止后续运行。'])
        : (name
          ? ['This chat has an active scheduled task, ', name, '. Archiving the chat will also remove it and stop future runs.']
          : ['This chat has active scheduled work. Archiving the chat will remove it and stop future runs.']))
      : (zh
        ? (name
          ? ['归档会停止正在进行的工作，并移除已安排的任务 ', name, '，使其今后不再运行。' + restore]
          : ['归档会停止正在进行的工作并移除关联的定时任务，使其日后不再运行。' + restore])
        : (name
          ? ['Archiving will stop ongoing work and remove the scheduled task, ', name, ', preventing future runs. ' + restore]
          : ['Archiving will stop ongoing work and remove the associated scheduled tasks, preventing future runs. ' + restore]));
  return {
    description,
    title: zh
      ? (scheduleOnly ? '归档聊天并移除已安排的任务？' : '停止并归档此聊天？')
      : (scheduleOnly
        ? (items.length === 1 ? 'Archive chat and remove scheduled task?' : 'Archive chat and remove scheduled tasks?')
        : 'Stop and archive this chat?'),
    action: zh ? (scheduleOnly ? '归档并移除' : '停止并归档') : (scheduleOnly ? 'Archive and remove' : 'Stop and archive'),
    cancel: zh ? '取消' : 'Cancel',
    close: zh ? '关闭对话框' : 'Close dialog'
  };
}
function archiveFocusAvailable(node) {
  return node?.isConnected && !node.disabled
    && !node.closest('[inert], [hidden], [aria-hidden="true"]') && node.getClientRects().length > 0
    && node.ownerDocument.defaultView.getComputedStyle(node).visibility === 'visible';
}
function hasBlockingWindow(doc, ownPanel = null) {
  const available = node => node !== ownPanel && archiveFocusAvailable(node);
  let nativeModals;
  try { nativeModals = doc.querySelectorAll('dialog:modal'); }
  catch { nativeModals = doc.querySelectorAll('.dsc-permission-dialog[open]'); }
  return Array.from(nativeModals).some(available)
    || Array.from(doc.querySelectorAll('[role="dialog"][aria-modal="true"]'))
      .some(node => node.localName !== 'dialog' && available(node));
}

function restoreWindowFormFocus(doc, { opener, threadRow, projectRow }) {
  const active = doc.activeElement;
  if (hasBlockingWindow(doc)
    || (active !== doc.body && active !== doc.documentElement && archiveFocusAvailable(active))) return;
  for (const target of [opener, threadRow?.querySelector('.dsc-thread-main'), projectRow?.querySelector('.dsc-project-main'),
    ...doc.querySelectorAll('.dsc-window-sidebar-toggle button')]) {
    if (!archiveFocusAvailable(target) || target.getAttribute('aria-disabled') === 'true') continue;
    target.focus({ preventScroll: true });
    if (doc.activeElement === target) return;
  }
}

function hasBlockingArchiveWindow(doc, ownPanel) {
  if (hasBlockingWindow(doc, ownPanel)) return true;
  const body = doc.body;
  if (body?.getAttribute(HOST_WINDOWS_MARKER) !== HOST_WINDOWS_RELEASE) return false;
  // 宿主引导的 body portal 不是 ARIA 模态窗；不插手其 inert 与键盘管理。
  const stages = body.querySelectorAll(':scope > .kBGKfW_onboardingOverlay[role="presentation"] > .kBGKfW_onboardingStage');
  const portalStages = body.querySelectorAll(':scope > [data-document-portal] > .kBGKfW_onboardingOverlay[role="presentation"] > .kBGKfW_onboardingStage');
  return Array.from(stages).some(stage => archiveFocusAvailable(stage.parentElement))
    || Array.from(portalStages).some(archiveFocusAvailable);
}

function restoreArchiveFocus(doc, archive, request) {
  if (!doc || !archive.sameGeneration(request) || archive.confirmation.getSnapshot()
    || hasBlockingArchiveWindow(doc)) return null;
  for (const target of [...(request.focusTargets || []), doc.querySelector('.dsc-window-sidebar-toggle button')]) {
    if (!archiveFocusAvailable(target)) continue;
    target.focus({ preventScroll: true });
    if (doc.activeElement === target) return target;
  }
  return null;
}
function ArchiveConfirmDialog({ archive, request, language, panel }) {
  const id = useId(), closing = useRef(false), returned = useRef(null);
  const copy = archiveConfirmCopy(request.activity, language);
  const ownsRequest = () => {
    const node = panel.current;
    return node && archive.isPending(request) && !archive.isArchived(request.sessionId)
      && !hasBlockingArchiveWindow(node.ownerDocument, node);
  };
  const cancel = () => {
    if (!ownsRequest()) return;
    // The opener's Enter may still be held when focus returns to the sidebar.
    archive.holdEnter(panel.current?.ownerDocument.defaultView);
    closing.current = true;
    archive.cancel(request);
  };
  useModalLayer(panel, true, cancel);
  useLayoutEffect(() => {
    const node = panel.current, doc = node?.ownerDocument;
    return () => {
      const settledHere = doc && archive.sameGeneration(request) && archive.isArchived(request.sessionId)
        && !hasBlockingArchiveWindow(doc, node);
      if (closing.current || settledHere) {
        queueMicrotask(() => { returned.current = restoreArchiveFocus(doc, archive, request); });
      }
    };
  }, [archive, request]);
  const submit = event => {
    event.preventDefault();
    if (!ownsRequest()) return;
    closing.current = true;
    const doc = panel.current?.ownerDocument;
    archive.confirm(request).then(() => {
      doc?.defaultView?.requestAnimationFrame(() => {
        if (returned.current && !archiveFocusAvailable(returned.current) && doc.activeElement === doc.body) {
          restoreArchiveFocus(doc, archive, request);
        }
      });
    });
  };
  const captureEnter = event => {
    if (event.key !== 'Enter') return;
    if (!ownsRequest() || event.repeat || event.nativeEvent.isComposing || event.nativeEvent.keyCode === 229) {
      event.preventDefault(); event.stopPropagation(); return;
    }
    if (!event.altKey && !event.ctrlKey && !event.metaKey && !event.shiftKey) {
      archive.holdEnter(event.currentTarget.ownerDocument.defaultView);
    }
  };
  return createPortal(h('div', { className: 'dsc-ui dsc-archive-confirm' },
    h('div', { className: 'dsc-archive-confirm__mask', 'aria-hidden': true, onClick: cancel }),
    h('form', { ref: panel, className: 'dsc-archive-confirm__panel', role: 'dialog', 'aria-modal': true,
      'aria-labelledby': id + '-title', 'aria-describedby': id + '-description', tabIndex: -1,
      onSubmit: submit, onKeyDownCapture: captureEnter },
      h('button', { className: 'dsc-archive-confirm__close', type: 'button', 'aria-label': copy.close, onClick: cancel },
        h(PrototypeIcon, { name: 'siteArchiveDialogClose', className: 'dsc-site-icon' })),
      h('h2', { id: id + '-title' }, copy.title),
      h('p', { id: id + '-description' }, ...copy.description),
      h('div', { className: 'dsc-archive-confirm__actions' },
        h('button', { className: 'dsc-archive-confirm__cancel', type: 'button', onClick: cancel }, copy.cancel),
        h('button', { className: 'dsc-archive-confirm__submit', type: 'submit',
          'data-modal-autofocus': '', 'data-archive-confirm-button': '' }, copy.action)))), document.body);
}
function ArchiveConfirmation({ archive, locale, workspaces }) {
  const request = useSource(archive.confirmation);
  const panel = useRef(null);
  const [visibleId, setVisibleId] = useState(null);
  useLayoutEffect(() => {
    if (!request) { setVisibleId(null); return; }
    const reconcile = () => {
      if (!archive.sameGeneration(request) || !archive.isPending(request)) return;
      const blocked = hasBlockingArchiveWindow(document, panel.current);
      if (archive.isArchived(request.sessionId)) {
        if (!blocked && panel.current) archive.holdEnter(document.defaultView);
        archive.cancel(request);
        return;
      }
      // Withdraw the presentation (including its host modal layer), not the consent request.
      setVisibleId(blocked ? null : request.id);
    };
    const observer = new MutationObserver(reconcile);
    observer.observe(document.body, { childList: true, subtree: true, attributes: true,
      attributeFilter: ['open', 'role', 'aria-modal', 'aria-hidden', 'inert', 'hidden', 'class', 'style', HOST_WINDOWS_MARKER] });
    const unsubscribe = workspaces.subscribe(reconcile);
    reconcile();
    return () => { observer.disconnect(); unsubscribe(); };
  }, [archive, request, workspaces]);
  const error = useSource(archive.failure);
  useLayoutEffect(() => {
    if (!error) return undefined;
    const alert = document.querySelector('[data-dsc-archive-confirm-failure]')?.closest('[role="alert"]');
    if (!alert) return undefined;
    alert.setAttribute('data-dsc-archive-failure-alert', '');
    return () => { alert.removeAttribute('data-dsc-archive-failure-alert'); };
  }, [error]);
  const language = useSource(locale).active;
  const failureText = /^zh(?:-|$)/i.test(language)
    ? '未能确认归档结果。请检查会话的归档状态。'
    : 'Could not confirm the archive result. Check whether the chat was archived.';
  return h(React.Fragment, null,
    request?.id === visibleId && h(ArchiveConfirmDialog, { key: request.id, archive, request, language, panel }),
    error && h(Toast, { key: error.id, text: failureText,
      icon: h(Icon, { name: 'shield', 'data-dsc-archive-confirm-failure': '' }),
      onDone: () => archive.clearFailure(error.id) }));
}
function errorText(error) { return error?.message || String(error); }
function ErrorLine({ text }) { return text ? h('div', { className: 'dsc-error', role: 'alert' }, text) : null; }
// 用 aria-disabled 代替原生 disabled：避免全局 `.dsc-ui button:disabled { opacity: .45 }` 在提交瞬间造成变暗闪烁。
function Option({ title, detail, icon, leading, selected, onClick, disabled, warning, buttonRef, accessKeyHint }) {
  const menuKey = disabled ? undefined : accessKeyHint;
  const selection = typeof selected === 'boolean';
  return h('button', { ref: buttonRef, type: 'button', className: 'dsc-option', role: selection ? 'menuitemradio' : 'menuitem', 'aria-checked': selection ? selected : undefined, 'aria-disabled': disabled ? 'true' : undefined,
    'data-dsc-menu-key': menuKey, 'aria-keyshortcuts': menuKey, 'data-warning': !!warning,
    'data-dsc-option-trailing': menuKey ? '' : undefined, onClick: e => { if (disabled) return; onClick?.(e); } },
    leading ?? (icon && h(Icon, { name: icon })),
    h('span', { className: 'dsc-option-copy' }, h('span', null, title), detail && h('small', null, detail)),
    selected === true && h(Icon, { name: 'check' }),
    menuKey && h('kbd', { className: 'dsc-menu-key', 'aria-hidden': true }, menuKey));
}

// 齿轮菜单会把公开 sidebar.footer.action 的原生节点作为“菜单上方分组”一并显示；
// 这些节点不在 Popover 的 DOM 子树内，因此把“点内/键盘范围”判定独立出来，供菜单与测试复用。
function isInsideMenuTarget(target, primary, extras) {
  if (!target) return false;
  const node = root => root?.current !== undefined ? root.current : root;
  const inside = root => {
    const element = node(root);
    return Boolean(element && typeof element.contains === 'function' && element.contains(target));
  };
  return inside(primary) || (extras || []).some(inside);
}
// 视觉顺序：外部分组在菜单上方，先参与方向键循环；菜单自身按钮随后。
function menuFocusItems(primary, extras) {
  const items = [];
  for (const root of [...(extras || []), primary]) {
    if (!root || typeof root.querySelectorAll !== 'function') continue;
    for (const node of root.querySelectorAll('button:not(:disabled):not([role="menuitem"][aria-disabled="true"])')) items.push(node);
  }
  return items;
}

// 齿轮菜单可随窗口缩小换边；其余 Popover 调用保持原定位。
function fitSideMenuPosition({ box, side, width, height, vw, vh, placement, gap, anchorGap, alignFirstItem = false, firstItemHeight = 0, panelPaddingTop = 0 }) {
  const inset = 8, right = vw - inset, bottom = vh - inset;
  const w = Math.min(width, right - inset);
  if (w <= 0 || bottom - inset < 40) return null; // 至少容纳一行和面板内距。
  const leftClamp = target => Math.max(inset, Math.min(right - w, target));
  const after = side.right + gap, before = side.left - gap - w;
  const fitsAfter = after >= inset && after + w <= right;
  const fitsBefore = before >= inset && before + w <= right;
  const sideLeft = fitsAfter ? after : fitsBefore ? before : null;
  if (placement === 'right-start') {
    const maxHeight = bottom - inset;
    const left = sideLeft ?? leftClamp(side.right - w);
    const alignedTop = alignFirstItem
      ? box.top + box.height / 2 - panelPaddingTop - (firstItemHeight > 0 ? firstItemHeight / 2 : 0)
      : box.top;
    const top = Math.max(inset, Math.min(alignedTop, bottom - Math.min(height, maxHeight)));
    return { position: 'fixed', left, top, width: w, maxHeight };
  }
  const end = Math.max(inset, Math.min(bottom, sideLeft === null ? box.top - anchorGap : box.bottom - 2));
  const maxHeight = end - inset;
  if (maxHeight < 40) return null;
  const left = sideLeft ?? leftClamp(box.left);
  return { position: 'fixed', left, top: end - Math.min(height, maxHeight), width: w, maxHeight };
}

// 所有浮层位于自己的 portal 根；只读取 anchor 与自己的 DOM，不查宿主私有选择器。
// placement: 'top' 为默认（上方优先、右缘对齐），'top-start' 为左缘对齐，
// 'top-center' 在锚点上方居中，并按可用高度换边；'bottom-start' 左缘对齐。
// 'right' 用于行尾菜单；'right-start' 可与父面板横向对齐；'right-end' 为齿轮底对齐。
function Popover({ anchor, point, onClose, onEscape = onClose, deferEscape, anchorEscapeWithin, restoreAnchorOnEscape = true, onPanelKeyDown, onFocus, onPointerEnter, onPointerLeave, label, width = 300, children, className = '', autoFocus = true, initialFocus, focusMenuWhenEmpty = false, role = 'menu', placement = 'top', anchorGap = 9, extraRoots = [], pointerRoots = [], panelRef, gap, sideAlignRef, localKeys = false, keyboardMode = 'menu', fitAnchorViewport = false, onUnfit = onClose, pinned = false, anchorRevision, avoidElement, id, exiting, alignFirstItem = false }) {
  const localRef = useRef(null);
  const ref = panelRef || localRef;
  const extras = useRef(extraRoots);
  extras.current = extraRoots;
  const pointerExtras = useRef(pointerRoots);
  pointerExtras.current = pointerRoots;
  const intrinsic = width === 'max-content';
  const fitSideMenu = fitAnchorViewport && typeof width === 'number' && (placement === 'right-end' || placement === 'right-start');
  const [position, setPosition] = useState({ visibility: 'hidden' });
  useLayoutEffect(() => {
    if (exiting !== undefined && ref.current) ref.current.inert = exiting;
  }, [exiting, ref]);
  useLayoutEffect(() => {
    if (exiting) return;
    const hide = () => setPosition(previous => previous.visibility === 'hidden' && previous.position === 'fixed'
      ? previous : { ...previous, position: 'fixed', visibility: 'hidden' });
    const place = () => {
      if (!ref.current) return;
      if (fitAnchorViewport && (!anchor.current?.isConnected || !anchor.current.getClientRects().length)) {
        if (pinned) hide();
        else onClose();
        return;
      }
      if (!anchor.current) return;
      const box = anchor.current.getBoundingClientRect();
      const panel = ref.current;
      if (fitSideMenu) {
        const firstItem = alignFirstItem ? panel.querySelector('[role="menuitem"]') : null;
        const panelPaddingTop = alignFirstItem
          ? (parseFloat(getComputedStyle(panel).paddingTop) || 0)
          : 0;
        const firstItemHeight = firstItem?.getBoundingClientRect().height || 0;
        const next = fitSideMenuPosition({
          box, side: sideAlignRef?.current?.getBoundingClientRect() ?? box,
          width, height: panel.scrollHeight + panel.offsetHeight - panel.clientHeight,
          vw: window.innerWidth, vh: window.innerHeight, placement, gap: gap ?? 4, anchorGap,
          alignFirstItem, firstItemHeight, panelPaddingTop
        });
        if (!next) {
          onUnfit();
          return;
        }
        setPosition(previous => previous.visibility !== 'hidden' && previous.left === next.left &&
          previous.top === next.top && previous.width === next.width && previous.maxHeight === next.maxHeight ? previous : next);
        return;
      }
      const size = panel.getBoundingClientRect();
      if (placement === 'top-center') {
        const inset = 12;
        const right = Math.max(inset, window.innerWidth - inset);
        const bottom = Math.max(inset, window.innerHeight - inset);
        const w = Math.min(width, right - inset);
        const left = Math.max(inset, Math.min(right - w, (box.left + box.right - w) / 2));
        const aboveEnd = Math.max(inset, Math.min(bottom, box.top - anchorGap));
        const belowStart = Math.max(inset, Math.min(bottom, box.bottom + anchorGap));
        const above = aboveEnd - inset, below = bottom - belowStart;
        const height = panel.scrollHeight + panel.offsetHeight - panel.clientHeight;
        const placeAbove = height <= above || above >= below;
        const maxHeight = placeAbove ? above : below;
        const top = placeAbove ? aboveEnd - Math.min(height, maxHeight) : belowStart;
        setPosition(current => current.left === left && current.top === top && current.width === w && current.maxHeight === maxHeight
          ? current : { position: 'fixed', left, top, width: w, maxHeight });
        return;
      }
      if (intrinsic) {
        const margin = 12, gap = 6;
        const limit = Math.max(margin, window.innerHeight - margin);
        const belowTop = Math.max(margin, Math.min(limit, box.bottom + gap));
        const aboveBottom = Math.max(margin, Math.min(limit, box.top - gap));
        const below = limit - belowTop;
        const above = aboveBottom - margin;
        // scrollHeight measures the contents even after the previous placement capped the panel.
        const naturalHeight = Math.max(panel.scrollHeight, size.height);
        const flip = naturalHeight > below && above > below;
        const maxHeight = flip ? above : below;
        const top = flip ? aboveBottom - Math.min(naturalHeight, above) : belowTop;
        const left = Math.max(margin, Math.min(box.left, window.innerWidth - size.width - margin));
        setPosition({ left, top, maxHeight });
        return;
      }
      if (fitAnchorViewport && placement === 'bottom-end') {
        const inset = 8, gap = 8;
        const right = window.innerWidth - inset, bottom = window.innerHeight - inset;
        const w = Math.min(width, Math.max(0, right - inset));
        const left = Math.max(inset, Math.min(right - w, box.right - w));
        // The pinned summary must leave the whole header usable even if the composer forces a flip.
        const header = pinned ? anchor.current.closest('header')?.getBoundingClientRect() : null;
        const belowStart = Math.max(inset, Math.min(bottom, Math.max(box.bottom, header?.bottom ?? box.bottom) + gap));
        const aboveEnd = Math.max(inset, Math.min(bottom, Math.min(box.top, header?.top ?? box.top) - gap));
        const seat = pinned && avoidElement?.isConnected && avoidElement.getClientRects().length &&
          getComputedStyle(avoidElement).visibility === 'visible' ? avoidElement.getBoundingClientRect() : null;
        const overlapsX = seat && seat.left < left + w && seat.right > left;
        const belowEnd = overlapsX && seat.top - gap < bottom && seat.bottom + gap > belowStart
          ? Math.min(bottom, seat.top - gap) : bottom;
        const aboveStart = overlapsX && seat.top - gap < aboveEnd && seat.bottom + gap > inset
          ? Math.max(inset, seat.bottom + gap) : inset;
        const below = Math.max(0, belowEnd - belowStart);
        const above = Math.max(0, aboveEnd - aboveStart);
        const borders = panel.offsetHeight - panel.clientHeight;
        const naturalHeight = panel.scrollHeight + borders;
        const placeAbove = naturalHeight > below && above > below;
        const maxHeight = placeAbove ? above : below;
        if (pinned) {
          const { paddingTop, paddingBottom } = getComputedStyle(panel);
          if (w <= 0 || maxHeight <= borders + parseFloat(paddingTop) + parseFloat(paddingBottom)) {
            hide();
            return;
          }
        }
        const top = placeAbove ? aboveEnd - Math.min(naturalHeight, maxHeight) : belowStart;
        setPosition(previous => previous.visibility !== 'hidden' && previous.left === left && previous.top === top &&
          previous.width === w && previous.maxHeight === maxHeight ? previous : { position: 'fixed', left, top, width: w, maxHeight });
        return;
      }
      const w = Math.min(width, window.innerWidth - 24);
      if (point) {
        const availableHeight = window.innerHeight - 24;
        const maxHeight = Math.max(fitAnchorViewport ? 0 : 100, availableHeight);
        const top = Math.max(12, Math.min(point.y, window.innerHeight - Math.min(size.height, maxHeight) - 12));
        setPosition({ position: 'fixed', left: Math.max(12, Math.min(point.x, window.innerWidth - w - 12)), top, width: w, maxHeight });
        return;
      }
      if (placement === 'bottom') {
        const left = Math.max(12, Math.min(window.innerWidth - w - 12, box.right - w));
        const top = Math.max(12, Math.min(box.bottom + 9, window.innerHeight - size.height - 12));
        setPosition({ position: 'fixed', left, top, width: w, maxHeight: Math.max(100, window.innerHeight - 24) });
        return;
      }
      if (placement === 'bottom-end') {
        const left = Math.max(12, Math.min(window.innerWidth - w - 12, box.right - w));
        const top = Math.max(12, Math.min(box.bottom + 9, window.innerHeight - size.height - 12));
        setPosition({ position: 'fixed', left, top, width: w, maxHeight: Math.max(100, window.innerHeight - 24) });
        return;
      }
      if (placement === 'bottom-start') {
        const left = Math.max(12, Math.min(window.innerWidth - w - 12, box.left));
        const top = Math.max(12, Math.min(box.bottom + (gap ?? 9), window.innerHeight - size.height - 12));
        setPosition({ position: 'fixed', left, top, width: w, maxHeight: Math.max(100, window.innerHeight - 24) });
        return;
      }
      if (placement === 'right-start') {
        const side = sideAlignRef?.current?.getBoundingClientRect() ?? box;
        const offset = gap ?? 6;
        const right = side.right + offset;
        const left = right + w <= window.innerWidth - 12 ? right : Math.max(12, side.left - w - offset);
        const top = Math.max(12, Math.min(box.top, window.innerHeight - size.height - 12));
        setPosition({ position: 'fixed', left, top, width: w, maxHeight: Math.max(100, window.innerHeight - 24) });
        return;
      }
      if (placement === 'right') {
        const spaceRight = window.innerWidth - box.right - 12;
        const left = spaceRight >= w ? box.right + 6 : Math.max(12, box.left - w - 6);
        const top = Math.max(12, Math.min(window.innerHeight - size.height - 12, box.top - 4));
        setPosition({ position: 'fixed', left, top, width: w, maxHeight: Math.max(100, window.innerHeight - 24) });
        return;
      }
      const left = Math.max(12, Math.min(window.innerWidth - w - 12, placement === 'top-start' ? box.left : box.right - w));
      const top = box.top - size.height - anchorGap >= 12 ? box.top - size.height - anchorGap : Math.max(12, Math.min(box.bottom + anchorGap, window.innerHeight - size.height - 12));
      setPosition({ position: 'fixed', left, top, width: w, maxHeight: Math.max(100, window.innerHeight - 24) });
    };
    place();
    const observer = new ResizeObserver(place);
    if (ref.current) observer.observe(ref.current);
    if (fitAnchorViewport && anchor.current) {
      observer.observe(anchor.current);
      // 原生右栏开合可移动锚点，但不一定改变它的 28px 尺寸。
      const header = anchor.current.closest('header');
      if (header) observer.observe(header);
      if (placement === 'top-center') {
        // An anchor can move when its containing layout resizes without changing its own size.
        const container = anchor.current.offsetParent;
        if (container) observer.observe(container);
      }
    }
    if (pinned && avoidElement?.isConnected) observer.observe(avoidElement, { box: 'border-box' });
    const side = sideAlignRef?.current;
    // 根面板先重定位，子面板随后读取更新后的边缘。
    const movement = side && new MutationObserver(place);
    movement?.observe(side, { attributes: true, attributeFilter: ['style'] });
    window.addEventListener('resize', place);
    window.addEventListener('scroll', place, true);
    return () => { observer.disconnect(); movement?.disconnect(); window.removeEventListener('resize', place); window.removeEventListener('scroll', place, true); };
  }, [anchor, point, width, placement, anchorGap, panelRef, gap, sideAlignRef, fitAnchorViewport, fitSideMenu, fitSideMenu ? onUnfit : null, pinned, anchorRevision, avoidElement, fitAnchorViewport && !pinned ? onClose : null, exiting, alignFirstItem]);
  useEffect(() => {
    // 首次定位前菜单 visibility:hidden；等位置就绪再聚焦，冷启动从输入卡打开也能用 Escape。
    if (!autoFocus || exiting || position.visibility === 'hidden') return;
    const target = initialFocus ? initialFocus(ref.current) : keyboardMode === 'dialog' ? ref.current : ref.current?.querySelector('input, [aria-checked="true"], button, [role="slider"]');
    (target ?? (focusMenuWhenEmpty ? ref.current : null))?.focus({ preventScroll: !fitSideMenu });
  }, [autoFocus, position.visibility, keyboardMode, initialFocus, focusMenuWhenEmpty, fitSideMenu, exiting]);
  useEffect(() => {
    if (pinned || exiting) return;
    const pointer = e => {
      if (exiting !== undefined && ref.current?.inert) return;
      if (!isInsideMenuTarget(e.target, ref.current, extras.current) &&
        !isInsideMenuTarget(e.target, null, pointerExtras.current) &&
        !anchor.current?.contains(e.target)) onClose();
    };
    const key = (e, inAnchorScope = false) => {
      if ((exiting !== undefined && ref.current?.inert) || (localKeys && e.defaultPrevented)) return;
      const focusExtras = localKeys ? [] : extras.current;
      if (e.key === 'Escape') {
        const active = typeof document !== 'undefined' ? document.activeElement : null;
        // 焦点已进入第三方自己的弹窗时，不抢它的 Escape；菜单/分组内或焦点丢失时才关闭。
        const within = inAnchorScope || isInsideMenuTarget(active, ref.current, focusExtras) || isInsideMenuTarget(e.target, ref.current, focusExtras) || anchor.current?.contains(active) || active === null || (typeof document !== 'undefined' && active === document.body);
        if (!within || deferEscape?.(e)) return;
        e.preventDefault(); if (!localKeys) e.stopPropagation(); onEscape();
        if (restoreAnchorOnEscape) anchor.current?.focus();
        return;
      }
      if (keyboardMode === 'dialog') return;
      if (e.key === 'Tab') {
        const active = typeof document !== 'undefined' ? document.activeElement : null;
        const inExtras = focusExtras.some(root => root && typeof root.contains === 'function' && root.contains(active));
        if (!inExtras) return;
        const items = menuFocusItems(ref.current, []);
        if (!items.length) return;
        e.preventDefault();
        items[e.shiftKey ? items.length - 1 : 0].focus();
        return;
      }
      if (!isInsideMenuTarget(e.target, ref.current, focusExtras) || e.target.matches('input, [role="slider"]') || !['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.key)) return;
      const items = menuFocusItems(ref.current, focusExtras);
      if (!items.length) return;
      e.preventDefault();
      const index = items.indexOf(document.activeElement);
      const next = e.key === 'Home' ? 0 : e.key === 'End' ? items.length - 1
        : focusMenuWhenEmpty && index < 0 ? (e.key === 'ArrowDown' ? 0 : items.length - 1)
        : (index + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length;
      items[next]?.focus();
    };
    const anchorEscape = e => {
      if (e.key === 'Escape' && (anchor.current?.contains(e.target) || anchorEscapeWithin?.(anchor.current, e.target))) key(e, true);
    };
    document.addEventListener('pointerdown', pointer, true);
    // 方向键仍只在本面板生效；Tab 回到触发器后，也能用 Escape 关闭。
    const keyTarget = localKeys ? ref.current : document;
    keyTarget?.addEventListener('keydown', key, true);
    if (localKeys) document.addEventListener('keydown', anchorEscape, true);
    return () => {
      document.removeEventListener('pointerdown', pointer, true);
      keyTarget?.removeEventListener('keydown', key, true);
      if (localKeys) document.removeEventListener('keydown', anchorEscape, true);
    };
  }, [anchor, onClose, onEscape, deferEscape, anchorEscapeWithin, restoreAnchorOnEscape, localKeys, keyboardMode, focusMenuWhenEmpty, pinned, exiting]);
  const style = fitSideMenu ? {
    position: 'fixed', boxSizing: 'border-box', width: `min(${width}px, max(0px, 100vw - 16px))`, ...position
  } : placement === 'top-center' ? {
    position: 'fixed', width: `min(${width}px, max(0px, 100vw - 24px))`, ...position
  } : intrinsic ? {
    position: 'fixed', boxSizing: 'border-box', width: 'max-content',
    minWidth: 'min(160px, calc(100vw - 24px))', maxWidth: 'calc(100vw - 24px)', ...position
  } : position;
  const onKeyDown = pinned ? event => {
    if (event.key !== 'Escape' || event.defaultPrevented || !event.currentTarget.contains(event.target)) return;
    event.preventDefault();
    event.stopPropagation();
    anchor.current?.focus({ preventScroll: true });
  } : undefined;
  return createPortal(h('div', {
    ref, id: exiting ? undefined : id,
    tabIndex: !exiting && (keyboardMode === 'dialog' || focusMenuWhenEmpty) && role !== 'tooltip' ? -1 : undefined,
    className: 'dsc-ui dsc-menu ' + className + (exiting ? ' dsc-menu-closing' : ''), style,
    role: exiting ? undefined : role, 'aria-label': exiting ? undefined : label, 'aria-hidden': exiting || undefined,
    onKeyDown: pinned ? onKeyDown : onPanelKeyDown, onFocus, onPointerEnter, onPointerLeave
  }, children), document.body);
}

// 行悬停详情卡：按原型实测放置（右侧、与行顶对齐），不复用菜单的向上翻转定位。
// 项目卡与行顶对齐；会话卡宽 470px，从行顶向上错开 6px。
function HoverCard({ anchor, kind, onClose, onEnter, onLeave, children }) {
  const ref = useRef(null);
  const [position, setPosition] = useState({ visibility: 'hidden' });
  useLayoutEffect(() => {
    const place = () => {
      if (!anchor.current || !ref.current) return;
      const box = anchor.current.getBoundingClientRect();
      const card = ref.current;
      const width = card.offsetWidth;
      const height = card.offsetHeight;
      const gap = kind === 'project' ? 5 : 12;
      const limit = window.innerWidth - 8;
      let left = box.right + gap;
      let sideWidth;
      if (kind === 'project') {
        left = Math.round(left);
        const rightSpace = Math.floor(limit - left);
        const leftSpace = Math.floor(box.left - gap - 8);
        // 原 321px 卡能放在右侧时，不让略加宽的项目卡盖住相邻行。
        // 按首选宽度判断，避免 ResizeObserver 按限宽后的尺寸反复切换。
        if (rightSpace >= 321) {
          const preferredWidth = parseFloat(getComputedStyle(card).getPropertyValue('--dsc-project-card-width'));
          if (rightSpace < preferredWidth && leftSpace < preferredWidth) sideWidth = rightSpace;
        }
      }
      if (sideWidth === undefined && left + width > limit) left = Math.max(8, Math.min(box.left - gap - width, limit - width));
      let top = kind === 'project' ? box.top : box.top - 6;
      if (top + height > window.innerHeight - 8) top = Math.max(8, window.innerHeight - height - 8);
      if (top < 8) top = 8;
      setPosition({ position: 'fixed', left: Math.round(left), top: Math.round(top), width: sideWidth, visibility: 'visible' });
    };
    place();
    const observer = new ResizeObserver(place);
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, [anchor, kind]);
  useEffect(() => {
    const onKey = event => { if (event.key === 'Escape') { event.preventDefault(); onClose(); } };
    const onScroll = event => { if (event.target !== ref.current) onClose(); };
    window.addEventListener('resize', onClose);
    window.addEventListener('scroll', onScroll, true);
    document.addEventListener('keydown', onKey, true);
    return () => { window.removeEventListener('resize', onClose); window.removeEventListener('scroll', onScroll, true); document.removeEventListener('keydown', onKey, true); };
  }, [onClose]);
  return createPortal(h('div', { ref, className: 'dsc-ui dsc-row-pop dsc-row-pop--' + kind, style: position, role: 'dialog', 'aria-label': kind === 'project' ? '项目详情' : '对话详情', onPointerEnter: onEnter, onPointerLeave: onLeave }, children), document.body);
}
// 图钉为真实状态指示：DSH 只有会话置顶、没有工作区置顶；源素材由 ChatGPT sprite 的 outline/fill 两态提供。
function PinMark({ filled }) {
  return h(PrototypeIcon, { name: filled ? 'sitePinFill' : 'sitePin', className: 'dsc-site-icon dsc-site-icon--pin' });
}
function ProjectHoverCard({ data, anchor, onReveal, onEdit, ...root }) {
  return h(HoverCard, { anchor, kind: 'project', ...root },
    h('div', { className: 'dsc-row-pop__head' },
      h('span', { className: 'dsc-row-pop__name' },
        h(PrototypeIcon, { name: 'projectFolderClosed', className: 'dsc-row-pop__name-icon' }),
        h('span', { className: 'dsc-row-pop__name-text' }, data.title)),
      h('span', { className: 'dsc-row-pop__pin', role: 'img', title: data.pinned ? '已置顶' : '未置顶（DSH 暂不支持工作区置顶）', 'aria-label': data.pinned ? '已置顶' : '未置顶' }, h(PinMark, { filled: data.pinned }))),
    h('div', { className: 'dsc-row-pop__line dsc-row-pop__line--count' }, h(Icon, { name: 'chat' }), h('span', null, `${data.count} 次聊天`)),
    data.path && h('div', { className: 'dsc-row-pop__sep' }),
    data.path && h('button', { type: 'button', className: 'dsc-row-pop__line dsc-row-pop__line--path', title: '在文件资源管理器中显示', onClick: onReveal },
      h(PrototypeIcon, { name: 'projectFolderClosed', className: 'dsc-row-pop__path-icon' }), h('span', { className: 'dsc-row-pop__path' }, data.path), h(Icon, { name: 'arrowUpRight', size: 14, className: 'dsc-row-pop__arrow' })),
    h('div', { className: 'dsc-row-pop__sep' }),
    h('button', { type: 'button', className: 'dsc-row-pop__line dsc-row-pop__line--action', onClick: onEdit }, h(Icon, { name: 'settings' }), h('span', null, '编辑项目')));
}
function ThreadHoverCard({ data, anchor, ...root }) {
  return h(HoverCard, { anchor, kind: 'thread', ...root },
    h('div', { className: 'dsc-row-pop__head' },
      h('p', { className: 'dsc-row-pop__excerpt' }, data.title),
      h('span', { className: 'dsc-row-pop__meta' }, h(Icon, { name: 'monitor', size: 14 }), data.status)),
    data.workspaceTitle && h('div', { className: 'dsc-row-pop__line' }, h(Icon, { name: 'folder', size: 15 }), h('span', null, data.workspaceTitle)),
    data.path && h('div', { className: 'dsc-row-pop__line' }, h(Icon, { name: 'folder', size: 15 }), h('span', { className: 'dsc-row-pop__path' }, data.path)));
}

function windowFormComposition(composing) {
  return {
    onCompositionStart: () => { composing.current = true; },
    onCompositionEnd: () => { composing.current = false; },
    onBlur: () => { composing.current = false; }
  };
}

// Return true when the form must not handle this key as an ordinary input action.
function windowFormKeyDown(event, close, composing = false) {
  const { nativeEvent, currentTarget: panel, key } = event;
  if (event.defaultPrevented || !panel.contains(event.target)) return true;
  const ime = composing || nativeEvent.isComposing || nativeEvent.keyCode === 229;
  if (key === 'Escape') {
    event.stopPropagation();
    if (!ime) {
      event.preventDefault();
      if (!nativeEvent.repeat) close();
    }
    return true;
  }
  if (key === 'Enter' && (ime || nativeEvent.repeat)) {
    event.preventDefault();
    event.stopPropagation();
    return true;
  }
  if (key !== 'Tab') return false;
  const active = panel.ownerDocument.activeElement;
  const items = Array.from(panel.querySelectorAll('input, button')).filter(archiveFocusAvailable);
  const first = items[0], last = items.at(-1);
  if (!first || active === panel || active === (event.shiftKey ? first : last)) {
    event.preventDefault();
    ((event.shiftKey ? last : first) || panel).focus();
  }
  return true;
}

function useWindowFormBusyFocus(panel, input, busy) {
  useLayoutEffect(() => {
    const node = panel.current, doc = node?.ownerDocument;
    if (!doc || hasBlockingWindow(doc, node)) return;
    if (busy && (doc.activeElement === doc.body || node.contains(doc.activeElement))) {
      node.focus({ preventScroll: true });
    } else if (!busy && doc.activeElement === node) {
      input.current?.focus();
    }
  }, [busy, input, panel]);
}

function RemoveWorkspaceDialog({ workspace, onCancel, getPendingDelete, onDelete, onSuccess }) {
  const id = useId();
  const [request, setRequest] = useState(() => getPendingDelete() ?? null);
  const busy = request !== null;
  const [error, setError] = useState('');
  const panel = useRef(null);
  const cancel = useRef(null);
  const submitting = useRef(busy);
  useLayoutEffect(() => {
    const node = panel.current;
    if (node && !hasBlockingWindow(node.ownerDocument, node)) (busy ? panel : cancel).current?.focus();
  }, [busy]);
  useLayoutEffect(() => {
    if (!request) return;
    let active = true;
    request.then(result => {
      if (!active) return;
      if (result?.ok !== false) { onSuccess(); return; }
      submitting.current = false;
      setRequest(null);
      setError(result.error ? errorText(result.error) : '移除项目失败');
    });
    return () => { active = false; };
  }, [request, onSuccess]);
  const close = useCallback(() => { if (!submitting.current) onCancel(); }, [onCancel]);
  const submit = event => {
    event.preventDefault();
    if (submitting.current) return;
    submitting.current = true;
    setError('');
    setRequest(onDelete());
  };
  return createPortal(h('div', { className: 'dsc-ui dsc-modal' },
    h('div', { className: 'dsc-modal__mask', 'aria-hidden': true, onClick: close, onMouseDown: event => event.preventDefault() }),
    h('form', { ref: panel, tabIndex: -1, className: 'dsc-modal__panel dsc-modal__panel--remove-workspace', 'data-dsc-window': 'remove-workspace', role: 'dialog',
      'aria-modal': true, 'aria-labelledby': id + '-title', 'aria-describedby': id + '-description', 'aria-busy': busy, onSubmit: submit, onKeyDown: event => windowFormKeyDown(event, close) },
      h('div', { className: 'dsc-modal__head' }, h('h2', { id: id + '-title' }, '移除项目')),
      h('p', { className: 'dsc-modal__description', id: id + '-description' }, '确定移除「' + (workspace.title || '未命名项目') + '」？项目中的对话会保留在“最近”中。'),
      h(ErrorLine, { text: error }),
      h('div', { className: 'dsc-modal__actions' }, h('div', { className: 'dsc-modal__spacer' }),
        h('button', { ref: cancel, type: 'button', className: 'dsc-modal__cancel', disabled: busy, onClick: close }, '取消'),
        h('button', { type: 'submit', className: 'dsc-modal__remove', disabled: busy }, busy ? '正在移除…' : '移除项目')))), document.body);
}

// 「编辑项目」对话框：名称输入接真实工作区重命名，底部「移除本地项目」进入确认视图；
// 源文件夹只读展示当前路径，不提供添加/更换文件夹（DSH 无该能力）。
function EditWorkspaceDialog({ workspace, onClose, onRename, getPendingDelete, onDelete }) {
  const [name, setName] = useState(workspace.title || '');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const panel = useRef(null), input = useRef(null);
  const submitting = useRef(false), composing = useRef(false);
  const removeAction = useRef(null);
  const restoreRemoveFocus = useRef(false);
  useLayoutEffect(() => {
    if (confirming || hasBlockingWindow(document, panel.current)) return;
    if (restoreRemoveFocus.current) {
      restoreRemoveFocus.current = false;
      if (archiveFocusAvailable(removeAction.current)) removeAction.current.focus();
    } else {
      input.current?.focus(); input.current?.select();
    }
  }, [confirming]);
  useWindowFormBusyFocus(panel, input, busy);
  const close = () => { if (!submitting.current) onClose(); };
  const save = async () => {
    if (submitting.current) return;
    const title = name.trim();
    if (!title) { setError('项目名称不能为空'); input.current?.focus(); return; }
    if (title === (workspace.title || '')) { onClose(); return; }
    submitting.current = true; setBusy(true); setError('');
    try {
      const result = await onRename(title);
      if (result?.ok === false) throw result.error || new Error('项目重命名失败');
      onClose();
    } catch (e) { submitting.current = false; setError(errorText(e)); setBusy(false); }
  };
  const keyDown = event => {
    if (!windowFormKeyDown(event, close, composing.current) && event.key === 'Enter' && event.target === input.current) {
      event.preventDefault();
      save();
    }
  };
  if (confirming) return h(RemoveWorkspaceDialog, { workspace, getPendingDelete, onDelete, onSuccess: onClose, onCancel: () => {
    restoreRemoveFocus.current = true;
    setConfirming(false);
  } });
  return createPortal(h('div', { className: 'dsc-ui dsc-modal', role: 'presentation' },
    h('div', { className: 'dsc-modal__mask', 'aria-hidden': true, onClick: close, onMouseDown: event => event.preventDefault() }),
    h('div', { ref: panel, tabIndex: -1, onKeyDown: keyDown, 'aria-busy': busy, className: 'dsc-modal__panel', 'data-dsc-window': 'edit-workspace', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'dsc-edit-workspace-title' },
      h('div', { className: 'dsc-modal__head' },
        h('h2', { id: 'dsc-edit-workspace-title' }, '编辑项目'),
        h('button', { type: 'button', className: 'dsc-modal__close', title: '关闭', 'aria-label': '关闭', disabled: busy, onClick: close }, h(Icon, { name: 'close', size: 16 }))),
      h('div', { className: 'dsc-modal__field', 'data-dsc-window-control': 'name' },
        h(Icon, { name: 'folder', size: 16 }),
        h('input', { ref: input, className: 'dsc-modal__input', value: name, disabled: busy, onChange: e => setName(e.target.value), ...windowFormComposition(composing), 'aria-label': '项目名称', placeholder: '项目名称' })),
      h('div', { className: 'dsc-modal__label' }, '源文件夹'),
      h('div', { className: 'dsc-modal__source' }, h(Icon, { name: 'folder', size: 16 }), h('span', { className: 'dsc-modal__path', title: workspace.path || '' }, workspace.path || '未记录路径')),
      h(ErrorLine, { text: error }),
      h('div', { className: 'dsc-modal__actions' },
        h('button', { ref: removeAction, type: 'button', className: 'dsc-modal__remove', onClick: () => { if (!submitting.current) setConfirming(true); }, disabled: busy }, '移除本地项目'),
        h('div', { className: 'dsc-modal__spacer' }),
        h('button', { type: 'button', className: 'dsc-modal__cancel', onClick: close, disabled: busy }, '取消'),
        h('button', { type: 'button', className: 'dsc-modal__save', onClick: save, disabled: busy }, busy ? '保存中…' : '保存')))), document.body);
}

function RenameThreadDialog({ thread, onClose, onRename }) {
  const id = useId();
  const [name, setName] = useState(thread.title || '未命名对话');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const panel = useRef(null);
  const input = useRef(null);
  const submitting = useRef(false), composing = useRef(false);
  useLayoutEffect(() => {
    if (hasBlockingWindow(document, panel.current)) return;
    input.current?.focus(); input.current?.select();
  }, []);
  useWindowFormBusyFocus(panel, input, busy);
  const close = () => { if (!submitting.current) onClose(); };
  const save = async event => {
    event.preventDefault();
    if (submitting.current) return;
    const title = name.trim();
    if (!title) { setError('对话名称不能为空'); input.current?.focus(); return; }
    if (title === thread.title) { onClose(); return; }
    submitting.current = true; setBusy(true); setError('');
    try { await onRename(title); onClose(); }
    catch (e) { submitting.current = false; setBusy(false); setError(errorText(e)); }
  };
  return createPortal(h('div', { className: 'dsc-ui dsc-modal' },
    h('div', { className: 'dsc-modal__mask', 'aria-hidden': true, onClick: close, onMouseDown: event => event.preventDefault() }),
    h('form', { ref: panel, tabIndex: -1, className: 'dsc-modal__panel dsc-modal__panel--rename-thread', role: 'dialog', 'aria-modal': true, 'data-dsc-window': 'rename-thread', 'aria-labelledby': id + '-title', 'aria-describedby': id + '-description', 'aria-busy': busy, onSubmit: save, onKeyDown: event => windowFormKeyDown(event, close, composing.current) },
      h('div', { className: 'dsc-modal__head' }, h('h2', { id: id + '-title' }, '重命名聊天'),
        h('button', { type: 'button', className: 'dsc-modal__close', 'aria-label': '关闭重命名', disabled: busy, onClick: close }, h(Icon, { name: 'close' }))),
      h('p', { className: 'dsc-modal__subtitle', id: id + '-description' }, '保持简短且易于识别'),
      h('div', { className: 'dsc-modal__field', 'data-dsc-window-control': 'name' },
        h('input', { ref: input, className: 'dsc-modal__input', 'aria-label': '对话名称', value: name, disabled: busy, onChange: e => setName(e.target.value), ...windowFormComposition(composing) })),
      h(ErrorLine, { text: error }),
      h('div', { className: 'dsc-modal__actions' }, h('div', { className: 'dsc-modal__spacer' }),
        h('button', { type: 'button', className: 'dsc-modal__cancel', disabled: busy, onClick: close }, '取消'),
        h('button', { type: 'submit', className: 'dsc-modal__save', disabled: busy }, busy ? '保存中…' : '保存')))), document.body);
}

function relativeTime(value) {
  const timestamp = typeof value === 'number' ? value : Date.parse(value);
  if (!Number.isFinite(timestamp)) return '';
  const minutes = Math.max(0, Math.floor((Date.now() - timestamp) / 60000));
  return minutes < 1 ? '刚刚' : minutes < 60 ? minutes + '分钟前' : minutes < 1440 ? Math.floor(minutes / 60) + '小时前' : Math.floor(minutes / 1440) + '天前';
}

function createTitleMeasurementBus() {
  const entries = new Map();
  const byTarget = new Map();
  let observer = null;
  let active = true;

  const ensure = () => {
    if (observer || typeof ResizeObserver !== 'function') return;
    observer = new ResizeObserver(changes => {
      const measured = new Set();
      for (const change of changes) {
        const entry = byTarget.get(change.target);
        if (!entry || measured.has(entry)) continue;
        measured.add(entry);
        entry.measure();
      }
    });
  };

  return {
    add(measure, viewport, text) {
      const entry = { measure, viewport, text };
      entries.set(viewport, entry);
      byTarget.set(viewport, entry);
      byTarget.set(text, entry);
      if (active) {
        ensure();
        observer?.observe(viewport);
        observer?.observe(text);
        measure();
      }
      return () => {
        const current = entries.get(viewport);
        if (!current || current !== entry) return;
        entries.delete(viewport);
        const ownsViewport = byTarget.get(viewport) === entry;
        const ownsText = byTarget.get(text) === entry;
        if (ownsViewport) byTarget.delete(viewport);
        if (ownsText) byTarget.delete(text);
        if (ownsViewport) observer?.unobserve?.(viewport);
        if (ownsText) observer?.unobserve?.(text);
        if (entries.size > 0) return;
        observer?.disconnect();
        observer = null;
        byTarget.clear();
      };
    },
    setActive(next) {
      if (active === next) return;
      active = next;
      if (!active) {
        observer?.disconnect();
        observer = null;
        return;
      }
      if (!entries.size) return;
      ensure();
      for (const entry of entries.values()) {
        observer?.observe(entry.viewport);
        observer?.observe(entry.text);
        entry.measure();
      }
    }
  };
}

const sidebarTitleMeasurementBus = createTitleMeasurementBus();
sidebarTitleMeasurementBus.setActive(false);

// 测量标题当前可用宽度；侧栏拖宽、重命名都会重新计算。
function ThreadTitle({ title }) {
  const viewport = useRef(null);
  const text = useRef(null);
  useLayoutEffect(() => {
    const measure = () => {
      const view = viewport.current;
      const label = text.current;
      if (!view || !label) return;
      const overflow = Math.max(0, label.scrollWidth - view.clientWidth);
      view.dataset.overflow = String(overflow > 1);
      view.style.setProperty('--dsc-title-shift', -overflow + 'px');
      // 按距离计算时长，使轻微溢出与长标题都以录像约 30 CSS px/s 的速度移动。
      view.style.setProperty('--dsc-title-duration', overflow / 30 + 's');
    };
    const view = viewport.current;
    const label = text.current;
    if (!view || !label) return undefined;
    return sidebarTitleMeasurementBus.add(measure, view, label);
  }, [title]);

  return h('span', { ref: viewport, className: 'dsc-thread-title' }, h('span', { ref: text, className: 'dsc-thread-title-text' }, title));
}

// 提示 portal 到 body，避免被滚动区或正在开合的项目裁掉；延迟和进退由 CSS 控制。
function RowTooltip({ anchor, open, label, onClose }) {
  const ref = useRef(null);
  const [position, setPosition] = useState({});
  useLayoutEffect(() => {
    if (!open) return;
    const box = anchor.current.getBoundingClientRect();
    const tip = ref.current.getBoundingClientRect();
    const offset = 4;
    setPosition({ left: Math.max(8, Math.min(box.left + (box.width - tip.width) / 2, window.innerWidth - tip.width - 8)), top: box.top - tip.height - offset >= 8 ? box.top - tip.height - offset : box.bottom + offset });
    window.addEventListener('resize', onClose);
    window.addEventListener('scroll', onClose, true);
    return () => { window.removeEventListener('resize', onClose); window.removeEventListener('scroll', onClose, true); };
  }, [anchor, open, label, onClose]);
  return createPortal(h('div', { ref, className: 'dsc-ui dsc-row-tooltip', role: 'tooltip', 'aria-hidden': !open, 'data-open': open, style: position }, label), document.body);
}

function ThreadAction({ label, active, onIntent, onClick, className = '', pressed, children }) {
  const anchor = useRef(null);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const close = useCallback(() => { setHovered(false); setFocused(false); }, []);
  useEffect(() => { if (!active) close(); }, [active, close]);
  return h(React.Fragment, null,
    h('button', { ref: anchor, type: 'button', className: 'dsc-thread-action ' + className, 'aria-label': label, 'aria-pressed': pressed,
      onPointerEnter: () => { onIntent(); setHovered(true); }, onPointerLeave: () => setHovered(false),
      onFocus: e => { if (e.currentTarget.matches(':focus-visible')) { onIntent(); setFocused(true); } }, onBlur: () => setFocused(false),
      onClick: event => { close(); onIntent(); onClick(event); } }, children),
    h(RowTooltip, { anchor, open: active && (hovered || focused), label, onClose: close }));
}

function ProjectFold({ open, children, className = '' }) {
  const [retained, setRetained] = useState(open);
  useLayoutEffect(() => {
    if (open === retained) return;
    if (open) { setRetained(true); return; }
    // 折叠时保留内容至原过渡结束，之后卸载行和标题观察器。
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { setRetained(false); return; }
    const timer = setTimeout(() => setRetained(false), 180);
    return () => clearTimeout(timer);
  }, [open, retained]);
  return h('div', { className: 'dsc-project-fold ' + className, 'data-open': open, 'aria-hidden': !open, ref: node => { if (node) node.inert = !open; } },
    h('div', { className: 'dsc-project-clip' }, (open || retained) && children()));
}

// 宿主完成提醒仅检查 mainView；此处补上窗口焦点和真实主区，状态只属于当前插件页面。
function createSessionCompletionTracker(ctx) {
  const store = createSnapshotStore(new Set());
  let previousRunning = new Map();
  let previousHostUnread = new Set();
  let windowFocused = false;
  const reconcile = () => {
    const catalog = ctx.sessions.list.getSnapshot();
    const status = ctx.uiSession.sessionStatus.getSnapshot();
    const panel = ctx.layout.panelInfo.getSnapshot();
    const viewingConversation = windowFocused && document.visibilityState === 'visible' && panel.activePanelId === null;
    const viewedId = viewingConversation ? catalog.ids.find(id => (catalog.byId[id]?.retainedBy?.mainView ?? 0) > 0) : undefined;
    const next = new Set(store.getSnapshot());
    const running = new Map();
    const hostUnread = new Set();
    for (const id of new Set([...catalog.ids, ...status.keys()])) {
      const state = status.get(id);
      const isRunning = state?.running ?? catalog.byId[id]?.running;
      running.set(id, isRunning);
      if (state?.completionUnread) hostUnread.add(id);
      const justCompleted = previousRunning.get(id) === true && isRunning === false;
      const hostCompleted = state?.completionUnread && !previousHostUnread.has(id);
      if (isRunning || id === viewedId) next.delete(id);
      else if (justCompleted || hostCompleted) next.add(id);
    }
    if (catalog.phase === 'ready') for (const id of next) if (!catalog.byId[id]) next.delete(id);
    previousRunning = running;
    previousHostUnread = hostUnread;
    const before = store.getSnapshot();
    if (next.size !== before.size || [...next].some(id => !before.has(id))) store.set(next);
  };
  const start = () => {
    windowFocused = document.hasFocus();
    const focus = () => { windowFocused = true; reconcile(); };
    const blur = () => { windowFocused = false; reconcile(); };
    const visibility = () => { windowFocused = document.hasFocus(); reconcile(); };
    const disposers = [ctx.sessions.list, ctx.uiSession.sessionStatus, ctx.layout.panelInfo].map(source => source.subscribe(reconcile));
    window.addEventListener('focus', focus);
    window.addEventListener('blur', blur);
    document.addEventListener('visibilitychange', visibility);
    reconcile();
    return () => {
      disposers.forEach(dispose => dispose());
      window.removeEventListener('focus', focus);
      window.removeEventListener('blur', blur);
      document.removeEventListener('visibilitychange', visibility);
    };
  };
  return { store, start };
}

const PROJECT_LIMIT = 5;
const PROJECT_SESSION_LIMIT = 5;
const SESSION_PAGE_SIZE = 20;
const RECENT_WINDOW_MS = 7 * 24 * 60 * 60 * 1000;
const RECENT_TIMER_MAX_DELAY = 0x7fffffff;
const SEARCH_RECENT_SESSION_LIMIT = 5;
const SEARCH_RECENT_PROJECT_LIMIT = 2;
const SEARCH_QUERY_SESSION_LIMIT = 20;
const SEARCH_QUERY_PROJECT_LIMIT = 8;

function sessionUpdatedAt(session) {
  return Number(session.updatedAt) || Date.parse(session.updatedAt) || 0;
}

function isRecentSession(session, now) {
  const updatedAt = session?.updatedAtNumber;
  return Number.isFinite(updatedAt) && updatedAt > 0
    && now - updatedAt <= RECENT_WINDOW_MS;
}

function nextRecentExpiry(sessions, now) {
  let expiry = Infinity;
  for (const session of sessions) {
    if (!isRecentSession(session, now)) continue;
    const expiresAt = session.updatedAtNumber + RECENT_WINDOW_MS + 1;
    if (expiresAt > now && expiresAt < expiry) expiry = expiresAt;
  }
  return expiry;
}

function useRecentSessions(rows, enabled) {
  const [now, setNow] = useState(() => Date.now());
  useLayoutEffect(() => {
    if (!enabled) return undefined;
    let timer;
    const arm = () => {
      if (timer !== undefined) {
        clearTimeout(timer);
        timer = undefined;
      }
      const current = Date.now();
      setNow(current);
      const expiry = nextRecentExpiry(rows, current);
      if (Number.isFinite(expiry)) {
        timer = setTimeout(arm, Math.max(1, Math.min(expiry - current, RECENT_TIMER_MAX_DELAY)));
      }
    };
    const resume = () => {
      if (document.visibilityState === 'hidden') {
        if (timer !== undefined) {
          clearTimeout(timer);
          timer = undefined;
        }
        return;
      }
      arm();
    };
    arm();
    document.addEventListener('visibilitychange', resume);
    window.addEventListener('focus', resume);
    return () => {
      if (timer !== undefined) clearTimeout(timer);
      document.removeEventListener('visibilitychange', resume);
      window.removeEventListener('focus', resume);
    };
  }, [rows, enabled]);
  return useMemo(() => rows.filter(row => isRecentSession(row, now)), [rows, now]);
}

function searchTimestamp(value) {
  const numeric = Number(value);
  if (Number.isFinite(numeric)) return numeric;
  const parsed = Date.parse(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

// 搜索窗口只读宿主目录，生成独立、可渲染、可测试的最小投影。
function searchWindowProjection(catalog, workspaces, archivedFilter = 'default', query = '', limits = {}) {
  const items = Array.isArray(workspaces?.items) ? workspaces.items : [];
  const archivedIds = new Set(workspaces?.archivedSessionIds ?? []);
  const searchText = String(query ?? '').trim().toLowerCase();
  const sessionLimit = searchText
    ? (limits.sessionLimit ?? SEARCH_QUERY_SESSION_LIMIT)
    : (limits.recentSessionLimit ?? SEARCH_RECENT_SESSION_LIMIT);
  const projectLimit = searchText
    ? (limits.projectLimit ?? SEARCH_QUERY_PROJECT_LIMIT)
    : (limits.recentProjectLimit ?? SEARCH_RECENT_PROJECT_LIMIT);
  const owners = new Map();
  for (const workspace of items) {
    for (const sessionId of new Set(workspace.sessionIds ?? [])) {
      if (!owners.has(sessionId)) owners.set(sessionId, workspace);
    }
  }
  const sessions = [];
  for (const sessionId of catalog?.ids ?? []) {
    const session = catalog?.byId?.[sessionId];
    if (!session || session.origin === 'subagent' || session.blank) continue;
    const archived = archivedIds.has(session.id);
    if (archivedFilter === 'only' ? !archived : archivedFilter !== 'show' && archived) continue;
    const workspace = owners.get(session.id);
    const title = session.title || session.displayTitle || '未命名对话';
    const workspaceTitle = workspace?.title || '';
    if (searchText && !`${title} ${workspaceTitle}`.toLowerCase().includes(searchText)) continue;
    sessions.push({
      sessionId: session.id,
      title,
      workspaceId: workspace?.workspaceId,
      workspaceTitle,
      archived,
      updatedAt: searchTimestamp(session.updatedAt)
    });
  }
  sessions.sort((a, b) => b.updatedAt - a.updatedAt);
  const projects = items.map((workspace, order) => ({
    workspaceId: workspace.workspaceId,
    title: workspace.title || workspace.path || '未命名项目',
    path: workspace.path,
    sessionCount: new Set(workspace.sessionIds ?? []).size,
    updatedAt: searchTimestamp(workspace.updatedAt ?? workspace.createdAt),
    order
  })).filter(workspace =>
    !searchText || `${workspace.title} ${workspace.path ?? ''}`.toLowerCase().includes(searchText)
  ).sort((a, b) => b.updatedAt - a.updatedAt || a.order - b.order)
    .slice(0, projectLimit)
    .map(({ order: _order, ...workspace }) => workspace);
  return { sessions: sessions.slice(0, sessionLimit), projects };
}

// 项目拖拽落点：anchor 省略表示追加；move=false 表示不应调用宿主。
function projectDropTarget(items, sourceId, targetId, half) {
  const ids = items.map(item => item.workspaceId);
  const sourceIndex = ids.indexOf(sourceId);
  const targetIndex = ids.indexOf(targetId);
  if (sourceIndex === -1 || targetIndex === -1) return { move: false };
  const anchor = half === 'before' ? ids[targetIndex] : ids[targetIndex + 1];
  if (anchor === sourceId) return { move: false };
  if (anchor === ids[sourceIndex + 1]) return { move: false };
  if (anchor === undefined && sourceIndex === ids.length - 1) return { move: false };
  return { move: true, anchor };
}

// 手动排序遵循宿主已保存的账户顺序，再把新成员按置顶、普通、归档三段补入；
// 自动排序保持置顶优先。两者都基于完整成员，避免五行展示上限截断保存顺序。
function sortProjectMembers(members, savedOrder, pinnedOrder, archived, updatedAtOf, manual) {
  if (!manual) {
    return [...members].sort((a, b) => {
      const aPinned = !archived.has(a.sessionId) && pinnedOrder.has(a.sessionId);
      const bPinned = !archived.has(b.sessionId) && pinnedOrder.has(b.sessionId);
      if (aPinned !== bPinned) return aPinned ? -1 : 1;
      if (aPinned && bPinned) return pinnedOrder.get(a.sessionId) - pinnedOrder.get(b.sessionId);
      return updatedAtOf(b) - updatedAtOf(a);
    });
  }
  const byId = new Map(members.map(session => [session.sessionId, session]));
  const included = new Set();
  const ordered = [];
  for (const id of savedOrder ?? []) {
    const session = byId.get(id);
    if (!session || included.has(id)) continue;
    ordered.push(session);
    included.add(id);
  }
  const append = (filter, compare) => {
    const next = members.filter(session =>
      !included.has(session.sessionId) && filter(session));
    next.sort(compare);
    for (const session of next) {
      ordered.push(session);
      included.add(session.sessionId);
    }
  };
  append(
    session => !archived.has(session.sessionId) && pinnedOrder.has(session.sessionId),
    (a, b) => pinnedOrder.get(a.sessionId) - pinnedOrder.get(b.sessionId)
  );
  append(
    session => !archived.has(session.sessionId),
    (a, b) => updatedAtOf(b) - updatedAtOf(a)
  );
  append(
    session => archived.has(session.sessionId),
    (a, b) => updatedAtOf(b) - updatedAtOf(a)
  );
  return ordered;
}

// 计算下一份完整顺序，不丢失分页或归档过滤隐藏的成员。
function sessionDropOrder(order, sourceId, targetId, half) {
  const ids = order.map(session => session.sessionId);
  const sourceIndex = ids.indexOf(sourceId);
  const targetIndex = ids.indexOf(targetId);
  if (sourceIndex === -1 || targetIndex === -1 || sourceId === targetId) return null;
  const next = ids.filter(id => id !== sourceId);
  const targetAfterRemoval = next.indexOf(targetId);
  if (targetAfterRemoval === -1) return null;
  next.splice(targetAfterRemoval + (half === 'after' ? 1 : 0), 0, sourceId);
  return next;
}

const EMPTY_SIDEBAR_MENU_ITEMS = [];
const canSelectNative = item => Boolean(item && !item.disabled && item.children === undefined);
const firstSidebarMenuItem = panel => menuFocusItems(panel, [])[0];
const isAbsoluteHostPath = path => typeof path === 'string' &&
  (path.startsWith('/') || /^[A-Za-z]:[/\\]/.test(path) || path.startsWith('\\\\'));

async function openDesktopFile(ctx, request, failureMessage) {
  let directDesktopFiles;
  try { directDesktopFiles = ctx.remote?.desktopFiles; } catch {}
  let endpoint = typeof directDesktopFiles?.open === 'function' ? directDesktopFiles.open.bind(directDesktopFiles) : null;
  if (!endpoint) {
    let desktopFiles;
    try { desktopFiles = ctx.get?.('remote.desktopFiles'); } catch {}
    endpoint = typeof desktopFiles?.open === 'function' ? desktopFiles.open.bind(desktopFiles) : null;
  }
  if (!endpoint) {
    let directSession;
    try { directSession = ctx.remote?.session; } catch {}
    endpoint = typeof directSession?.openWorkspacePath === 'function' ? directSession.openWorkspacePath.bind(directSession) : null;
  }
  if (!endpoint) {
    let session;
    try { session = ctx.get?.('remote.session'); } catch {}
    endpoint = typeof session?.openWorkspacePath === 'function' ? session.openWorkspacePath.bind(session) : null;
  }
  if (!endpoint) throw new Error(failureMessage);
  const answer = await endpoint(request);
  if (answer?.ok === false) {
    const error = answer.error;
    if (error instanceof Error) throw error;
    throw new Error(error?.message || failureMessage);
  }
  return answer;
}
function canOpenDesktopFile(ctx) {
  let directDesktopFiles;
  try { directDesktopFiles = ctx.remote?.desktopFiles; } catch {}
  if (typeof directDesktopFiles?.open === 'function') return true;
  let desktopFiles;
  try { desktopFiles = ctx.get?.('remote.desktopFiles'); } catch {}
  if (typeof desktopFiles?.open === 'function') return true;
  let directSession;
  try { directSession = ctx.remote?.session; } catch {}
  if (typeof directSession?.openWorkspacePath === 'function') return true;
  let session;
  try { session = ctx.get?.('remote.session'); } catch {}
  return typeof session?.openWorkspacePath === 'function';
}

function useSidebarMenuResolution(ctx, occurrence, target, isCurrent, reportError) {
  const owned = useRef(null);
  const [view, setView] = useState(null);
  useLayoutEffect(() => {
    if (!occurrence || !target) return;
    let resolution;
    try { resolution = ctx.get?.('contextMenus')?.resolve(target); }
    catch (error) { reportError(error); return; }
    if (!resolution) return;

    const owner = { occurrence, target, resolution, selected: false, ready: false };
    owned.current = owner;
    const publish = () => {
      if (owned.current === owner && !owner.selected) {
        setView({ owner, items: resolution.source.getSnapshot(), ready: owner.ready });
      }
    };
    const detach = resolution.source.subscribe(publish);
    publish();
    resolution.ready.then(() => {
      owner.ready = true;
      publish();
    }, error => {
      if (owned.current === owner && !owner.selected) reportError(error);
    });
    return () => {
      owned.current = null;
      detach();
      resolution.dispose();
    };
  }, [ctx, occurrence, target, reportError]);
  const owner = owned.current;
  const current = owner && owner.occurrence === occurrence && owner.target === target;
  const snapshot = current && view?.owner === owner ? view : null;
  return {
    items: snapshot?.items ?? EMPTY_SIDEBAR_MENU_ITEMS,
    ready: snapshot?.ready ?? false,
    select(id) {
      if (!current || owned.current !== owner || owner.selected || !isCurrent()) return false;
      if (!canSelectNative(owner.resolution.source.getSnapshot().find(item => item.id === id))) return false;
      owner.selected = true;
      try {
        owner.resolution.select(id);
        return true;
      } catch (error) { reportError(error); return false; }
    }
  };
}

function sidebarMenuAccess(ctx, kind, id, endpoint) {
  return id == null ? undefined : ctx.get?.('remoteAccess')?.source(kind, id, endpoint);
}
function useSidebarMenuAccess(ctx, kind, id, endpoint) {
  const source = useMemo(() => sidebarMenuAccess(ctx, kind, id, endpoint), [ctx, kind, id, endpoint]);
  return useSource(source ?? EMPTY_WORKSPACE_VIEW_SOURCE) !== false;
}

function sidebarMenuTriggerValid(trigger) {
  return Boolean(trigger?.isConnected && !trigger.closest('[inert]'));
}
function sidebarCommandEscapeWithin(trigger, target) {
  // 焦点回到侧栏（例如取消通知归档后），菜单仍先于侧栏收起；其他浮层的 DOM 不在此范围。
  return trigger?.closest('.dsc-sidebar-shell')?.contains(target) &&
    !target.closest?.('input, textarea, [contenteditable="true"], [aria-expanded="true"]');
}
function restoreSidebarThreadFocus(trigger) {
  if (!sidebarMenuTriggerValid(trigger)) return;
  trigger.focus({ preventScroll: true });
  if (document.activeElement === trigger) return;
  // 行尾按钮仅在悬停或键盘聚焦时可见；退回同一次触发所在行，而不是找另一份同 ID 行。
  const row = trigger.closest('.dsc-thread')?.querySelector('.dsc-thread-main');
  if (row !== trigger && sidebarMenuTriggerValid(row)) row.focus({ preventScroll: true });
}
function useSidebarMenuTrigger(occurrence, open, close) {
  useLayoutEffect(() => {
    if (occurrence && !open) close();
  }, [occurrence, open, close]);
  useEffect(() => {
    if (!open) return;
    const trigger = occurrence.trigger;
    const container = trigger.closest('.dsc-workspaces');
    if (!container) return;
    const watch = new MutationObserver(() => {
      if (!sidebarMenuTriggerValid(trigger)) close();
    });
    watch.observe(container, { childList: true, subtree: true, attributes: true, attributeFilter: ['inert'] });
    const onBlur = () => close();
    window.addEventListener('blur', onBlur);
    return () => { watch.disconnect(); window.removeEventListener('blur', onBlur); };
  }, [occurrence, open, close]);
}

function lacksWorkspaceMenu(registry) {
  const kinds = registry?.registeredKinds?.getSnapshot();
  return !registry || (Array.isArray(kinds) && !kinds.includes('workspace'));
}

function handleSidebarMenuAccessKey(event) {
  const panel = event.currentTarget;
  if (event.defaultPrevented || event.nativeEvent.isComposing || event.nativeEvent.keyCode === 229 || event.repeat ||
      event.altKey || event.ctrlKey || event.metaKey || event.shiftKey ||
      !panel.contains(event.target) || !panel.contains(document.activeElement) ||
      event.target.closest?.('input, textarea, [contenteditable="true"]') || !/^[a-z]$/i.test(event.key)) return;
  const key = event.key.toUpperCase();
  const item = menuFocusItems(panel, []).find(node => node.dataset.dscMenuKey === key);
  if (!item) return;
  event.preventDefault();
  event.stopPropagation();
  item.click();
}

function sidebarMenuGroups(groups) {
  return groups.filter(([, rows]) => rows.some(Boolean)).map(([key, rows], index) =>
    h(React.Fragment, { key }, index > 0 && h('div', { className: 'dsc-menu-separator', role: 'separator' }), rows));
}

function SessionRowStatus({ source, sessionId, active, render }) {
  const select = useCallback(snapshot => snapshot?.get?.(sessionId), [sessionId]);
  const status = useActiveDerivedSource(source, select, active);
  return render(status);
}

function createSidebarProjectionCache() {
  let membershipKey = null;
  let memberships = new Map();
  const rowKeys = new Map();
  const rows = new Map();
  const orderKeys = new Map();
  const orders = new Map();
  return {
    memberships(workspaces) {
      const key = workspaces.map(workspace => [
        workspace.workspaceId,
        workspace.title || '',
        workspace.path || '',
        workspace.sessionIds.join(',')
      ].join('\u0001')).join('\u0002');
      if (key === membershipKey) return memberships;
      membershipKey = key;
      const next = new Map();
      for (const workspace of workspaces) {
        for (const id of new Set(workspace.sessionIds)) {
          if (!next.has(id)) next.set(id, []);
          next.get(id).push(workspace);
        }
      }
      memberships = next;
      return memberships;
    },
    row(session, workspaceId) {
      const id = session.id;
      const title = session.title || session.displayTitle;
      const signature = [
        title ?? '',
        session.updatedAt ?? '',
        workspaceId ?? '',
        session.origin ?? '',
        session.blank ? '1' : '0',
        session.running ? '1' : '0',
        session.status ?? ''
      ].join('\u0000');
      const cacheKey = id + '\u0000' + (workspaceId ?? '');
      if (rowKeys.get(cacheKey) === signature) return rows.get(cacheKey);
      const row = {
        ...session,
        sessionId: id,
        title,
        workspaceId,
        updatedAtNumber: sessionUpdatedAt(session)
      };
      rowKeys.set(cacheKey, signature);
      rows.set(cacheKey, row);
      return row;
    },
    ordered(catalog, memberIndex) {
      const next = [];
      for (const id of catalog.ids) {
        const session = catalog.byId[id];
        if (!session || session.origin === 'subagent' || session.blank) continue;
        next.push(this.row(session, memberIndex.get(id)?.[0]?.workspaceId));
      }
      const signature = next.map(row => row.sessionId + ':' + row.updatedAtNumber).join('|');
      if (orderKeys.get('ordered') === signature) {
        const previous = orders.get('ordered') ?? [];
        const byId = new Map(next.map(row => [row.sessionId, row]));
        if (previous.length === next.length && previous.every(row => byId.has(row.sessionId))) {
          const updated = previous.map(row => byId.get(row.sessionId));
          orders.set('ordered', updated);
          return updated;
        }
      }
      next.sort((a, b) => (b.updatedAtNumber || 0) - (a.updatedAtNumber || 0));
      orderKeys.set('ordered', signature);
      orders.set('ordered', next);
      return next;
    },
    projectOrders(workspaceId, members, saved, pinnedOrder, archived, manual) {
      const signature = [
        manual ? '1' : '0',
        saved?.join(',') ?? '',
        [...pinnedOrder.keys()].join(','),
        [...archived].sort().join(','),
        members.map(row => row.sessionId + ':' + row.updatedAtNumber).join(',')
      ].join('|');
      const memberById = new Map(members.map(row => [row.sessionId, row]));
      const sameSignature = orderKeys.get(workspaceId) === signature;
      const cached = orders.get(workspaceId);
      if (sameSignature && cached && cached.rows.length === members.length
          && cached.rows.every(row => memberById.get(row.sessionId) === cached.byId.get(row.sessionId))) {
        return cached.rows;
      }
      let ids = sameSignature && cached ? cached.ids : null;
      if (!ids) {
        const sorted = sortProjectMembers(
          members.slice(), saved, pinnedOrder, archived, row => row.updatedAtNumber, manual
        );
        ids = sorted.map(row => row.sessionId);
        orderKeys.set(workspaceId, signature);
      }
      const nextRows = ids.map(id => memberById.get(id)).filter(Boolean);
      orders.set(workspaceId, { ids, rows: nextRows, byId: memberById });
      return nextRows;
    }
  };
}

function makeWorkspaceTree(ctx, completionStore, archive) {
  // 浮动侧栏隐藏会卸载确认视图，不会撤回宿主请求；两个入口共用尚未完成的请求。
  const pendingRemovals = new Map();
  const workspaceById = id => ctx.workspaces.list.getSnapshot().items.find(item => item.workspaceId === id);
  const workspaceAccess = (id, endpoint) =>
    sidebarMenuAccess(ctx, 'workspace', id, endpoint)?.getSnapshot() !== false;
  const requireWorkspaceAccess = (id, endpoint) => {
    if (!workspaceById(id)) throw new Error('项目已不存在');
    if (!workspaceAccess(id, endpoint)) throw new Error('当前连接没有执行此项目操作的权限');
  };
  const removalActions = workspaceId => ({
    getPendingDelete: () => pendingRemovals.get(workspaceId),
    onDelete: () => {
      const pending = pendingRemovals.get(workspaceId);
      if (pending) return pending;
      const request = Promise.resolve()
        .then(() => {
          requireWorkspaceAccess(workspaceId, 'workspace/delete');
          return ctx.workspaces.delete(workspaceId);
        })
        .catch(error => ({ ok: false, error }))
        .finally(() => pendingRemovals.delete(workspaceId));
      pendingRemovals.set(workspaceId, request);
      return request;
    }
  });
  return function WorkspaceTree({
    query = '', tools = true, active = true, onNavigate, renderFactorySlot, useRemoteAccess, view, archivedFilter = 'default',
    viewAnchor, viewMenuOpen = false, onToggleViewMenu, onSessionOrder, onActiveOrders, onCommandMenuOpenChange
  }) {
    const catalog = useActiveSource(ctx.sessions.list, active);
    const workspaces = useActiveSource(ctx.workspaces.list, active);
    const completions = useActiveSource(completionStore, active);
    const panel = useActiveSource(ctx.layout.panelInfo, active);
    useLayoutEffect(() => {
      sidebarTitleMeasurementBus.setActive(active);
      return () => sidebarTitleMeasurementBus.setActive(false);
    }, [active]);
    const [expanded, setExpanded] = useState({});
    const [projectLimits, setProjectLimits] = useState({});
    // 项目模块默认展开全部项目；"收起"仍可缩回前几个，便于长列表快速浏览。
    const [allProjects, setAllProjects] = useState(true);
    const [recentLimit, setRecentLimit] = useState(SESSION_PAGE_SIZE);
    const [projectsOpen, setProjectsOpen] = useState(true);
    const [recentOpen, setRecentOpen] = useState(true);
    const [sessionDrag, setSessionDrag] = useState(null);
    const [message, setMessage] = useState('');
    const [adding, setAdding] = useState(false);
    const [workspacePickerOpen, setWorkspacePickerOpen] = useState(false);
    const addPending = useRef(false);
    const addAnchor = useRef(null);
    const closeWorkspacePicker = useCallback(() => setWorkspacePickerOpen(false), []);
    const canPickNativeDirectory = useRemoteAccess?.('directoryPicker/pick') ?? true;
    const browseDirectories = ctx.modules?.manifest?.plugins?.some(
      plugin => plugin.id === '@deepseek-ai/dsh-client-ui-directory-picker-browse');
    const [menu, setThreadMenu] = useState(null);
    const menuOwner = useRef(null);
    const menuSequence = useRef(0);
    const setMenu = useCallback(next => {
      menuOwner.current = next;
      setThreadMenu(next);
    }, []);
    const [projectMenu, setProjectOccurrence] = useState(null);
    const projectMenuOwner = useRef(null);
    const setProjectMenu = useCallback(next => {
      projectMenuOwner.current = next;
      setProjectOccurrence(next);
    }, []);
    const projectPanel = useRef(null);
    const projectFocus = useRef(null);
    const [projectDrag, setProjectDrag] = useState(null);
    const [hover, setHover] = useState(null);
    const [editing, setEditing] = useState(null);
    const [removing, setRemoving] = useState(null);
    const [renaming, setRenameOccurrence] = useState(null);
    const renameOwner = useRef(null);
    const setRenaming = useCallback(next => {
      renameOwner.current = next;
      setRenameOccurrence(next);
    }, []);
    const openForm = useRef(null), returnFormFocus = useRef(null);
    useLayoutEffect(() => {
      openForm.current = active ? editing ?? removing ?? renaming : null;
      const ending = returnFormFocus.current;
      returnFormFocus.current = null;
      if (ending && active && !openForm.current) restoreWindowFormFocus(ending.document, ending);
      return () => { openForm.current = null; };
    }, [active, editing, removing, renaming]);
    const closeForm = (target, clear) => {
      if (openForm.current !== target) return;
      returnFormFocus.current = target;
      clear(null);
    };
    const formFocusTarget = (opener, projectRow = opener?.closest('.dsc-project')) => ({
      opener, projectRow, document: opener?.ownerDocument ?? document
    });
    const projectDropCommitted = useRef(false);
    const sessionDropCommitted = useRef(false);
    const hoverAnchor = useRef(null);
    const hoverTimer = useRef(null);
    const alive = useRef(true);
    useEffect(() => { alive.current = true; return () => { alive.current = false; clearTimeout(hoverTimer.current); }; }, []);
    useEffect(() => {
      if (active) return;
      clearTimeout(hoverTimer.current);
      setHover(null); setMenu(null); setProjectMenu(null); setEditing(null); setRemoving(null); setRenaming(null);
    }, [active, setMenu, setProjectMenu, setRenaming]);
    useEffect(() => ctx.on?.('connection/reset', () => {
      setMenu(null);
      setProjectMenu(null);
      setRenaming(null);
    }), [setMenu, setProjectMenu, setRenaming]);
    const reportMenuError = useCallback(error => setMessage(errorText(error)), []);
    const run = async action => { setMessage(''); try { await action(); } catch (e) { if (alive.current) setMessage(errorText(e)); } };
    const archived = useMemo(() => new Set(workspaces.archivedSessionIds), [workspaces.archivedSessionIds]);
    const pinned = useMemo(() => new Set(workspaces.pinnedSessionIds), [workspaces.pinnedSessionIds]);
    const menuId = menu?.sessionId;
    const threadValid = snapshot => active && menu && menuOwner.current === menu &&
      sidebarMenuTriggerValid(menu.trigger) &&
      (snapshot.phase !== 'ready' || Boolean(snapshot.byId[menuId]));
    const threadOpen = Boolean(threadValid(catalog));
    const closeThreadMenu = useCallback((restoreFocus = false) => {
      if (!menu || menuOwner.current !== menu) return;
      const restore = restoreFocus === true && threadValid(ctx.sessions.list.getSnapshot());
      setMenu(null);
      if (restore) restoreSidebarThreadFocus(menu.trigger);
    }, [menu, setMenu, active]);
    useSidebarMenuTrigger(menu, threadOpen, closeThreadMenu);
    const threadIsCurrent = () => threadValid(ctx.sessions.list.getSnapshot());
    const sessionResolution = useSidebarMenuResolution(ctx, threadOpen ? menu : null, menu?.target, threadIsCurrent, reportMenuError);
    const invalidCwdOwner = useRef(null);
    const [invalidCwdMenu, setInvalidCwdMenu] = useState(null);
    const directoryTarget = menu?.directoryTarget;
    const currentCwd = catalog.byId[menuId]?.cwd;
    const directoryValid = threadOpen && directoryTarget && invalidCwdMenu !== menu && currentCwd === directoryTarget.value.path;
    useLayoutEffect(() => {
      if (!threadOpen || !directoryTarget || invalidCwdMenu === menu) return;
      const invalidateChangedPath = () => {
        if (menuOwner.current === menu && ctx.sessions.list.getSnapshot().byId[menuId]?.cwd !== directoryTarget.value.path) {
          // 快照可能在 React 提交前恢复旧路径；先同步拒绝这次菜单的旧回调。
          invalidCwdOwner.current = menu;
          setInvalidCwdMenu(menu);
        }
      };
      const detach = ctx.sessions.list.subscribe(invalidateChangedPath);
      invalidateChangedPath();
      return detach;
    }, [menu, menuId, threadOpen, directoryTarget, invalidCwdMenu]);
    const headerResolution = useSidebarMenuResolution(ctx, threadOpen ? menu : null, menu?.headerTarget, threadIsCurrent, reportMenuError);
    const directoryResolution = useSidebarMenuResolution(ctx, directoryValid ? menu : null, directoryTarget,
      () => threadIsCurrent() && invalidCwdOwner.current !== menu &&
        ctx.sessions.list.getSnapshot().byId[menuId]?.cwd === directoryTarget.value.path, reportMenuError);
    const copyChoices = [
      [sessionResolution, 'session.id/copy', '复制会话 ID', h(Icon, { name: 'copy' })],
      [headerResolution, 'session-log-download.export/copy', '复制为 Markdown', h(Icon, { name: 'file' })],
      [directoryResolution, 'open-in-app.directory/copyPath', '复制工作目录', h(PrototypeIcon, { name: 'siteFolder', className: 'dsc-site-icon' })]
    ].flatMap(([resolution, id, title, leading]) => resolution.items.some(item => item.id === id && canSelectNative(item))
      ? [{ id, title, leading, select: () => resolution.select(id) }] : []);
    const threadPanel = useRef(null);
    const copyPanel = useRef(null);
    const copyAnchor = useRef(null);
    const directCopy = useRef(null);
    const copyTimer = useRef(null);
    const threadFocus = useRef(null);
    const [copyMenu, setCopyMenu] = useState(null);
    const copyOpen = threadOpen && copyMenu?.owner === menu && copyChoices.length > 1;
    const copyPanelId = useId();
    const holdCopy = useCallback(() => clearTimeout(copyTimer.current), []);
    const closeCopy = useCallback((restoreFocus = false) => {
      holdCopy();
      setCopyMenu(current => current?.owner === menu ? null : current);
      if (restoreFocus === true && menuOwner.current === menu && copyAnchor.current?.isConnected) {
        copyAnchor.current.focus({ preventScroll: true });
      }
    }, [menu, holdCopy]);
    const unfitCopy = useCallback(() => closeCopy(copyPanel.current?.contains(document.activeElement)), [closeCopy]);
    useEffect(() => () => { holdCopy(); threadFocus.current = null; }, [menu, holdCopy]);
    useEffect(() => {
      if (!threadOpen) return;
      const focus = event => {
        if (!isInsideMenuTarget(event.target, threadPanel.current, [copyPanel])) threadFocus.current = null;
      };
      document.addEventListener('focusin', focus);
      return () => document.removeEventListener('focusin', focus);
    }, [threadOpen]);
    useLayoutEffect(() => {
      if (copyMenu?.owner === menu && !copyOpen) closeCopy();
      if (!threadOpen) return;
      const last = threadFocus.current;
      if (!last || last.owner !== menu || (last.node.isConnected && last.node.getAttribute('aria-disabled') !== 'true')) return;
      if (document.activeElement !== document.body && document.activeElement !== last.node) return;
      threadFocus.current = null;
      const next = (last.child && copyOpen ? firstSidebarMenuItem(copyPanel.current) : null) ??
        (last.copy ? copyAnchor.current ?? directCopy.current : null) ?? firstSidebarMenuItem(threadPanel.current) ?? threadPanel.current;
      if (next?.isConnected) next.focus({ preventScroll: true });
    });
    const enterCopy = focus => {
      if (menuOwner.current !== menu) return;
      holdCopy();
      if (focus && copyOpen) firstSidebarMenuItem(copyPanel.current)?.focus();
      setCopyMenu(current => current?.owner === menu && (current.focus || !focus) ? current : { owner: menu, focus });
    };
    const leaveCopy = () => {
      holdCopy();
      if (copyMenu?.focus || copyPanel.current?.contains(document.activeElement)) return;
      copyTimer.current = setTimeout(closeCopy, 150);
    };
    const rememberThreadFocus = (event, child = false) => {
      threadFocus.current = { owner: menu, node: event.target, child, copy: child || event.target === copyAnchor.current || event.target === directCopy.current };
    };
    const handleThreadPanelKey = (event, child = false) => {
      if (event.defaultPrevented || !event.currentTarget.contains(event.target)) return;
      if (event.key === 'Tab') closeThreadMenu(true);
      else if (child && event.key === 'ArrowLeft') {
        event.preventDefault(); event.stopPropagation(); closeCopy(true);
      }
    };
    const copyOption = (choice, buttonRef) => h(Option, { key: choice.id, buttonRef, title: choice.title, leading: choice.leading, onClick: () => {
      if (choice.select()) closeThreadMenu(true);
    } });
    const copyRow = copyChoices.length > 1 ? h('button', {
      key: 'copy-trigger', ref: copyAnchor, type: 'button', className: 'dsc-option dsc-sidebar-copy-trigger', role: 'menuitem',
      'data-dsc-option-trailing': '',
      'aria-haspopup': 'menu', 'aria-expanded': copyOpen, 'aria-controls': copyOpen ? copyPanelId : undefined,
      onPointerEnter: () => enterCopy(false), onPointerLeave: leaveCopy,
      onClick: () => enterCopy(true), onKeyDown: event => {
        if (event.key !== 'ArrowRight') return;
        event.preventDefault(); event.stopPropagation(); enterCopy(true);
      }
    }, h(Icon, { name: 'copy' }), h('span', { className: 'dsc-option-copy' }, h('span', null, '复制')),
    h(PrototypeIcon, { name: 'siteChevronRight', className: 'dsc-site-icon dsc-sidebar-copy-chevron' })) :
      copyChoices.length === 1 ? copyOption(copyChoices[0], directCopy) : null;
    const menuPinned = pinned.has(menuId), menuArchived = archived.has(menuId);
    const pinEndpoint = menuPinned ? 'workspace/unpinSession' : 'workspace/pinSession';
    const archiveEndpoint = menuArchived ? 'workspace/unarchiveSession' : 'workspace/archiveSession';
    const showRename = useSidebarMenuAccess(ctx, 'session', menuId, 'session/rename');
    const showFork = useSidebarMenuAccess(ctx, 'session', menuId, 'session/fork');
    const showPin = useSidebarMenuAccess(ctx, 'session', menuId, pinEndpoint) && !menuArchived;
    const showArchive = useSidebarMenuAccess(ctx, 'session', menuId, archiveEndpoint);
    const onlyArchived = archivedFilter === 'only';
    const showArchivedRows = archivedFilter !== 'default';
    const manual = view?.orderBy === 'manual';
    const flatGrouping = view?.groupBy === 'flat';
    // 一次建立归属索引；保留多项目引用时的旧呈现，以及搜索/详情使用首个项目的语义。
    const projectionCacheRef = useRef(null);
    if (!projectionCacheRef.current) projectionCacheRef.current = createSidebarProjectionCache();
    const projectionCache = projectionCacheRef.current;
    const memberships = useMemo(
      () => projectionCache.memberships(workspaces.items),
      [workspaces.items, projectionCache]
    );
    const workspaceOf = id => memberships.get(id)?.[0];
    const ordered = useMemo(
      () => projectionCache.ordered(catalog, memberships),
      [catalog, memberships, projectionCache]
    );
    const currentId = useMemo(() => catalog.ids.find(id => (catalog.byId[id]?.retainedBy?.mainView ?? 0) > 0), [catalog.ids, catalog.byId]);
    const searchText = query.trim().toLowerCase();
    const visible = useMemo(() => ordered.filter(s => {
      if (onlyArchived && !archived.has(s.sessionId)) return false;
      if (!onlyArchived && !showArchivedRows && archived.has(s.sessionId)) return false;
      return !searchText || `${s.title || ''} ${memberships.get(s.sessionId)?.[0]?.title || ''}`.toLowerCase().includes(searchText);
    }), [ordered, archived, onlyArchived, showArchivedRows, searchText, memberships]);
    const recentEnabled = active && recentOpen && !query && !flatGrouping;
    const recentRows = useRecentSessions(visible, recentEnabled);
    const visibleIds = useMemo(() => new Set(visible.map(session => session.sessionId)), [visible]);
    const projectMembers = useMemo(() => {
      const index = new Map();
      for (const workspace of workspaces.items) {
        const members = workspace.sessionIds
          .map(id => catalog.byId[id])
          .filter(session => session && session.origin !== 'subagent' && !session.blank)
          .map(session => projectionCache.row(session, workspace.workspaceId));
        index.set(workspace.workspaceId, members);
      }
      return index;
    }, [catalog.byId, workspaces.items, projectionCache]);
    const activeProjectOrders = useMemo(() => {
      const orders = new Map();
      const pinnedOrder = new Map(workspaces.pinnedSessionIds.map((id, index) => [id, index]));
      for (const [workspaceId, members] of projectMembers) {
        const saved = view?.sessionOrderByAccount?.[workspaceId];
        orders.set(workspaceId, projectionCache.projectOrders(
          workspaceId, members, saved, pinnedOrder, archived, manual
        ));
      }
      return orders;
    }, [projectMembers, view?.sessionOrderByAccount, workspaces.pinnedSessionIds, archived, manual, projectionCache]);
    const groups = useMemo(() => {
      const projects = new Map(), pins = [];
      for (const session of visible) if (pinned.has(session.sessionId)) pins.push(session);
      for (const workspace of workspaces.items) {
        const ordered = activeProjectOrders.get(workspace.workspaceId) ?? [];
        projects.set(workspace.workspaceId, ordered.filter(session => visibleIds.has(session.sessionId)));
      }
      return { projects, pins };
    }, [visible, visibleIds, pinned, workspaces.items, activeProjectOrders]);
    useEffect(() => {
      if (typeof onActiveOrders !== 'function') return;
      onActiveOrders(Object.fromEntries(
        [...activeProjectOrders].map(([workspaceId, rows]) => [
          workspaceId,
          rows.map(row => row.sessionId)
        ])
      ));
    }, [activeProjectOrders, onActiveOrders]);
    // 归属只读宿主公开目录：首次发现当前会话所属项目时固化为展开，避免切换会话后按 currentId 实时派生把它误折叠。
    // 已有记录（含用户显式收起）一律保留；空白会话或目录异步到达时，等 currentId / memberships 更新再补记。
    useLayoutEffect(() => {
      if (currentId === undefined) return;
      const owners = memberships.get(currentId);
      if (!owners?.length) return;
      setExpanded(previous => {
        if (owners.every(workspace => previous[workspace.workspaceId] !== undefined)) return previous;
        const next = { ...previous };
        for (const workspace of owners) if (next[workspace.workspaceId] === undefined) next[workspace.workspaceId] = true;
        return next;
      });
    }, [currentId, memberships]);
    const cancelHover = () => clearTimeout(hoverTimer.current);
    const hideHover = () => { clearTimeout(hoverTimer.current); setHover(null); };
    const closeHover = () => { cancelHover(); hoverTimer.current = setTimeout(() => setHover(null), 140); };
    const enterHover = (target, data) => {
      cancelHover();
      if (menu || projectMenu || editing || removing || renaming) return;
      hoverAnchor.current = target;
      if (hover) setHover(data);
      else hoverTimer.current = setTimeout(() => setHover(data), 300);
    };
    const revealWorkspace = hoverData => {
      hideHover();
      run(async () => {
        await openDesktopFile(ctx, { path: hoverData.path, action: 'reveal' }, '当前宿主不支持在文件管理器中显示文件夹');
      });
    };
    const editWorkspace = (workspace, opener) => {
      hideHover();
      setEditing({ workspace, ...formFocusTarget(opener) });
    };
    const renameWorkspace = async (workspaceId, title) => {
      requireWorkspaceAccess(workspaceId, 'workspace/rename');
      const result = await ctx.workspaces.rename(workspaceId, title);
      if (result?.ok === false) throw result.error;
    };
    const rename = async (row, title) => {
      const requireCurrentTarget = () => {
        if (!alive.current || !active || renameOwner.current !== row) throw new Error('此重命名操作已失效');
        const snapshot = ctx.sessions.list.getSnapshot();
        if (snapshot.phase === 'ready' && !snapshot.byId[row.sessionId]) throw new Error('对话已不存在');
        if (sidebarMenuAccess(ctx, 'session', row.sessionId, 'session/rename')?.getSnapshot() === false) {
          throw new Error('当前连接没有重命名此对话的权限');
        }
      };
      requireCurrentTarget();
      const result = await ctx.sessions.using(row.sessionId, { source: 'workspaceOperation' }, reference => {
        requireCurrentTarget(); // 获取 binding 期间也可能断线或撤回权限。
        return reference.binding.session.rename(title);
      });
      if (result?.ok === false) throw result.error;
    };
    const togglePin = s => run(() => pinned.has(s.sessionId) ? ctx.uiWorkspace.unpinSession(s.sessionId) : ctx.uiWorkspace.pinSession(s.sessionId));
    const toggleArchive = (s, trigger) => {
      hideHover();
      if (archived.has(s.sessionId)) return run(() => ctx.uiWorkspace.unarchiveSession(s.sessionId));
      const rowButton = trigger?.closest?.('.dsc-thread')?.querySelector('.dsc-thread-main');
      return run(() => archive.request(s.sessionId, [trigger, rowButton]));
    };
    // 同一会话可在多个分组出现；取这次触发的按钮，而非当前会话或另一个同 ID 行。
    const openThreadMenu = (event, s) => {
      event.preventDefault(); event.stopPropagation();
      const button = event.target.closest?.('button');
      const trigger = event.currentTarget.contains(button) ? button : event.currentTarget.querySelector('.dsc-thread-main');
      if (!active || editing || removing || renaming || !sidebarMenuTriggerValid(trigger)) return;
      const box = trigger.getBoundingClientRect();
      const point = event.type === 'contextmenu' && (event.clientX || event.clientY) ? { x: event.clientX, y: event.clientY } : { x: box.left + 16, y: box.bottom };
      const { sessionId, title } = s;
      const cwd = ctx.sessions.list.getSnapshot().byId[sessionId]?.cwd;
      holdCopy(); setCopyMenu(null);
      invalidCwdOwner.current = null; setInvalidCwdMenu(null);
      hideHover(); setProjectMenu(null); setMessage('');
      setMenu({ key: ++menuSequence.current, sessionId, title, point, trigger, anchor: { current: trigger },
        target: { kind: 'session', value: { sessionId, displayTitle: title || '未命名对话' } },
        headerTarget: { kind: 'sessionHeader', value: { sessionId } },
        directoryTarget: isAbsoluteHostPath(cwd) ? { kind: 'directory', value: { sessionId, path: cwd } } : null });
    };
    const withThreadAccess = (endpoint, action) => {
      if (!threadIsCurrent() || sidebarMenuAccess(ctx, 'session', menuId, endpoint)?.getSnapshot() === false) return;
      action();
    };
    const renderRow = (s, state, rowActive = active, reorderWorkspaceId = null) => {
      const actionsActive = rowActive && !menu && !projectMenu && !editing && !removing && !renaming;
      const pending = state?.pendingInteraction;
      const running = state?.running && !pending;
      const completed = completions.has(s.sessionId) && !pending && !state?.running;
      const activity = pending ? '等待处理' : state?.running ? '运行中' : completed ? '已完成' : relativeTime(s.updatedAt);
      const sessionDragProps = reorderWorkspaceId && typeof onSessionOrder === 'function' ? {
        draggable: !archived.has(s.sessionId),
        onDragStart: event => {
          event.stopPropagation();
          sessionDropCommitted.current = false;
          setSessionDrag({
            workspaceId: reorderWorkspaceId,
            sessionId: s.sessionId,
            pinned: pinned.has(s.sessionId),
            over: null
          });
          event.dataTransfer.effectAllowed = 'move';
          event.dataTransfer.setData('text/plain', s.sessionId);
        },
        onDragOver: event => {
          if (!sessionDrag || sessionDrag.workspaceId !== reorderWorkspaceId) return;
          if (sessionDrag.sessionId === s.sessionId
            || sessionDrag.pinned !== pinned.has(s.sessionId)) {
            setSessionDrag(current => current?.over ? { ...current, over: null } : current);
            return;
          }
          event.preventDefault();
          event.stopPropagation();
          event.dataTransfer.dropEffect = 'move';
          const box = event.currentTarget.getBoundingClientRect();
          const half = event.clientY < box.top + box.height / 2 ? 'before' : 'after';
          setSessionDrag(current => current === null ? current : { ...current, over: { id: s.sessionId, half } });
        },
        onDragLeave: event => {
          if (event.currentTarget.contains(event.relatedTarget)) return;
          setSessionDrag(current => current?.over?.id === s.sessionId ? { ...current, over: null } : current);
        },
        onDrop: event => {
          if (!sessionDrag || sessionDropCommitted.current
            || sessionDrag.workspaceId !== reorderWorkspaceId
            || sessionDrag.pinned !== pinned.has(s.sessionId)) return;
          event.preventDefault();
          event.stopPropagation();
          const half = sessionDrag.over?.id === s.sessionId ? sessionDrag.over.half : 'after';
          const drag = sessionDrag;
          const order = activeProjectOrders.get(reorderWorkspaceId) ?? [];
          const complete = sessionDropOrder(order, drag.sessionId, s.sessionId, half);
          sessionDropCommitted.current = true;
          setSessionDrag(null);
          if (complete === null) return;
          const current = order.map(row => row.sessionId);
          if (complete.length === current.length && complete.every((id, index) => id === current[index])) return;
          const initialOrders = Object.fromEntries(
            [...activeProjectOrders].map(([workspaceId, rows]) => [
              workspaceId,
              rows.map(row => row.sessionId)
            ])
          );
          const anchor = complete[complete.indexOf(drag.sessionId) + 1];
          run(async () => {
            await ctx.workspaces.insertSessionBefore(reorderWorkspaceId, drag.sessionId, anchor);
            onSessionOrder(reorderWorkspaceId, complete, initialOrders);
          });
        },
        onDragEnd: () => {
          setSessionDrag(null);
          sessionDropCommitted.current = false;
        },
      } : {};
      return h('div', { key: s.sessionId, className: 'dsc-thread' + (s.sessionId === currentId && panel.activePanelId === null ? ' is-active' : '') + (archived.has(s.sessionId) ? ' is-archived' : '') + (pinned.has(s.sessionId) ? ' is-pinned' : ''),
        'data-session-drop-before': sessionDrag?.over?.id === s.sessionId && sessionDrag.over.half === 'before' ? '' : undefined,
        'data-session-drop-after': sessionDrag?.over?.id === s.sessionId && sessionDrag.over.half === 'after' ? '' : undefined,
        ...sessionDragProps,
        onContextMenu: e => openThreadMenu(e, s), onKeyDown: e => { if (e.key === 'ContextMenu' || (e.shiftKey && e.key === 'F10')) openThreadMenu(e, s); },
        onPointerEnter: e => enterHover(e.currentTarget, { kind: 'thread', id: s.sessionId, title: s.title || '未命名对话', status: activity, workspaceTitle: workspaceOf(s.sessionId)?.title, path: workspaceOf(s.sessionId)?.path }), onPointerLeave: closeHover },
        h('button', { type: 'button', className: 'dsc-thread-main', 'aria-haspopup': 'menu', onClick: () => { if (archived.has(s.sessionId)) run(() => ctx.uiWorkspace.unarchiveSession(s.sessionId)); else { ctx.uiWorkspace.openSession(s.sessionId); onNavigate?.(); } } },
          h('span', { className: 'dsc-state', 'data-state': pending ? 'pending' : 'idle' }, pending && h(Icon, { name: 'chat', size: 14 })),
          h(ThreadTitle, { title: s.title || '未命名对话' }),
          running ? h('span', { className: 'dsc-thread-running', role: 'img', 'aria-label': '对话进行中', title: '对话进行中' },
            h('svg', { className: 'dsc-running-spinner', ref: syncSessionSpinner, onAnimationStart: event => syncSessionSpinner(event.currentTarget), viewBox: '0 0 16 16', width: 12, height: 12, fill: 'none', 'aria-hidden': true },
              h('circle', { cx: 8, cy: 8, r: 6.5, stroke: 'currentColor', strokeWidth: 1.6, opacity: .22 }),
              h('circle', { cx: 8, cy: 8, r: 6.5, stroke: 'currentColor', strokeWidth: 1.6, strokeDasharray: '30.6 10.2', strokeLinecap: 'round' })))
            : completed ? h('span', { className: 'dsc-thread-completion', role: 'img', 'aria-label': '对话已完成，未读', title: '对话已完成，未读' }) : h('small', { className: 'dsc-thread-time' }, activity)),
        h('div', { className: 'dsc-thread-actions' },
          h(ThreadAction, { label: pinned.has(s.sessionId) ? '取消置顶聊天' : '置顶聊天', className: 'dsc-pin-action', pressed: pinned.has(s.sessionId), active: actionsActive, onIntent: hideHover, onClick: () => togglePin(s) }, h(PinMark, { filled: pinned.has(s.sessionId) })),
          h(ThreadAction, { label: archived.has(s.sessionId) ? '取消归档聊天' : '归档聊天', active: actionsActive, onIntent: hideHover, onClick: event => toggleArchive(s, event?.currentTarget) }, h(PrototypeIcon, { name: 'siteArchive', className: 'dsc-site-icon' }))));
    };
    const row = (s, rowActive = active, reorderWorkspaceId = null) => h(SessionRowStatus, {
      key: s.sessionId,
      source: ctx.uiSession.sessionStatus,
      sessionId: s.sessionId,
      active,
      render: state => renderRow(s, state, rowActive, reorderWorkspaceId)
    });
    const openWorkspace = async workspaceId => {
      await ctx.uiWorkspace.openWorkspace(workspaceId);
      onNavigate?.();
    };
    const addWorkspace = async () => {
      if (addPending.current) return;
      hideHover();
      setMenu(null);
      setProjectMenu(null);
      setMessage('');
      if (browseDirectories && renderFactorySlot) {
        setWorkspacePickerOpen(true);
        return;
      }
      addPending.current = true;
      setAdding(true);
      await run(async () => {
        // NEXT exposes the same preload contract used by DSH's native directory flow.
        const desktop = globalThis.__DSH_DIRECTORY_PICKER__;
        const picked = canPickNativeDirectory && typeof desktop?.pick === 'function'
          ? await desktop.pick()
          : await ctx.uiWorkspace.pickDirectory();
        if (!picked) return;
        const path = typeof picked === 'string' ? picked : picked.path;
        if (!path) return;
        const created = await ctx.workspaces.create({ path });
        await openWorkspace(created.workspaceId);
      });
      addPending.current = false;
      if (alive.current) setAdding(false);
    };
    const projectHeading = h('div', { className: 'dsc-tree-tools', 'data-compact': !tools },
      flatGrouping
        ? h('span', { className: 'dsc-tree-tools-label' }, '会话')
        : h('button', { type: 'button', className: 'dsc-projects-toggle', 'aria-label': '项目', 'aria-expanded': projectsOpen, onClick: () => { hideHover(); setMenu(null); setProjectMenu(null); setProjectsOpen(!projectsOpen); } }, h('span', { className: 'dsc-tree-tools-label' }, '项目'), h(Icon, { name: 'chevron', size: 12 })),
      h('div', { className: 'dsc-tree-actions' },
        view && typeof onToggleViewMenu === 'function' && h('button', { type: 'button', ref: viewAnchor, className: 'dsc-icon-button', title: '视图选项', 'aria-label': '视图选项', 'aria-haspopup': 'menu', 'aria-expanded': viewMenuOpen, 'data-dsc-sidebar-view-options': '', onClick: onToggleViewMenu }, h(Icon, { name: 'sliders' })),
        h('button', { type: 'button', ref: addAnchor, className: 'dsc-icon-button', title: '添加工作区', onClick: addWorkspace, disabled: adding }, h(Icon, { name: 'plus' }))));
    const moreButton = (scope, collapse, onClick) => h('button', {
      type: 'button', className: 'dsc-project-more', 'data-dsc-sidebar-more': scope,
      'aria-expanded': scope === 'projects' ? collapse : undefined,
      onClick: () => { hideHover(); setMenu(null); setProjectMenu(null); onClick(); }
    }, collapse ? '收起' : '展开显示');
    const projectRow = w => {
      const children = groups.projects.get(w.workspaceId) || [];
      // 首帧沿用当前会话归属，useLayoutEffect 将尚无记录的所属项目固化为展开。
      const open = expanded[w.workspaceId] ?? w.sessionIds.includes(currentId);
      const limit = projectLimits[w.workspaceId] ?? PROJECT_SESSION_LIMIT;
      const allShown = limit >= children.length;
      const containsCurrent = panel.activePanelId === null && w.sessionIds.includes(currentId);
      const dragOver = projectDrag?.over?.id === w.workspaceId ? projectDrag.over.half : null;
      const dragProps = {
        draggable: true,
        onDragStart: event => {
          projectDropCommitted.current = false;
          setProjectDrag({ workspaceId: w.workspaceId, over: null });
          event.dataTransfer.effectAllowed = 'move';
          event.dataTransfer.setData('text/plain', w.workspaceId);
        },
        onDragOver: event => {
          if (!projectDrag || projectDrag.workspaceId === w.workspaceId) return;
          event.preventDefault();
          event.stopPropagation();
          event.dataTransfer.dropEffect = 'move';
          const box = event.currentTarget.getBoundingClientRect();
          const half = event.clientY < box.top + box.height / 2 ? 'before' : 'after';
          setProjectDrag(current => current === null ? current : { ...current, over: { id: w.workspaceId, half } });
        },
        onDragLeave: event => {
          if (event.currentTarget.contains(event.relatedTarget)) return;
          setProjectDrag(current => current?.over?.id === w.workspaceId ? { ...current, over: null } : current);
        },
        onDrop: event => {
          event.preventDefault();
          event.stopPropagation();
          if (!projectDrag || projectDropCommitted.current) return;
          const half = projectDrag.over?.id === w.workspaceId ? projectDrag.over.half : 'after';
          const target = projectDropTarget(workspaces.items, projectDrag.workspaceId, w.workspaceId, half);
          projectDropCommitted.current = true;
          const sourceId = projectDrag.workspaceId;
          setProjectDrag(null);
          if (!target.move) return;
          run(() => ctx.workspaces.insertBefore(sourceId, target.anchor));
        },
        onDragEnd: () => {
          setProjectDrag(null);
          projectDropCommitted.current = false;
        },
      };
      return h('section', {
        key: w.workspaceId,
        'data-drop-before': dragOver === 'before' ? '' : undefined,
        'data-drop-after': dragOver === 'after' ? '' : undefined,
      }, h('div', { className: 'dsc-project', 'data-contains-current': containsCurrent ? '' : undefined, ...dragProps, onPointerEnter: e => enterHover(e.currentTarget, { kind: 'project', id: w.workspaceId, workspace: w, title: w.title || '未命名项目', count: children.length, path: w.path, pinned: w.pinned === true }), onPointerLeave: closeHover },
        h('button', {
          type: 'button', className: 'dsc-project-main',
          onClick: () => {
            hideHover();
            setMenu(null);
            setProjectMenu(null);
            if (!open) {
              setProjectLimits(previous => {
                if (!Object.hasOwn(previous, w.workspaceId)) return previous;
                const next = { ...previous };
                delete next[w.workspaceId];
                return next;
              });
            }
            setExpanded(previous => ({
              ...previous,
              [w.workspaceId]: !(previous[w.workspaceId] ?? w.sessionIds.includes(currentId))
            }));
          },
          'aria-expanded': open
        }, h(PrototypeIcon, { name: open ? 'projectFolderOpen' : 'projectFolderClosed', className: 'dsc-project-main__icon' }), h('span', { className: 'dsc-project-main__title' }, w.title || '未命名项目')),
        h('button', { type: 'button', className: 'dsc-row-action', title: '项目菜单', 'aria-label': '项目菜单', 'aria-haspopup': 'menu', 'aria-expanded': projectOpen && projectId === w.workspaceId, onClick: e => openProjectMenu(w.workspaceId, e.currentTarget) }, '⋯'),
        h('button', { type: 'button', className: 'dsc-row-action', title: '在此项目新建对话', 'aria-label': '在此项目新建对话', onClick: () => { ctx.uiWorkspace.startSession(w.workspaceId); onNavigate?.(); } }, h(Icon, { name: 'pencil', size: 14 }))),
        h(ProjectFold, { open }, () => h('div', { className: 'dsc-project-children' }, children.length
          ? h(React.Fragment, null, children.slice(0, limit).map(s => row(s, active && projectsOpen && open, w.workspaceId)),
            children.length > PROJECT_SESSION_LIMIT && moreButton('project', allShown, () => setProjectLimits(previous => ({
              ...previous, [w.workspaceId]: allShown ? PROJECT_SESSION_LIMIT : (previous[w.workspaceId] ?? PROJECT_SESSION_LIMIT) + SESSION_PAGE_SIZE
            }))))
          : h('small', { className: 'dsc-empty' }, '暂无对话'))));
    };
    const projectId = projectMenu?.workspaceId;
    const projectMenuIndex = projectId == null ? -1 : workspaces.items.findIndex(item => item.workspaceId === projectId);
    const projectValid = workspace => Boolean(active && projectMenu && projectMenuOwner.current === projectMenu &&
      workspace && workspace.path === projectMenu.path && sidebarMenuTriggerValid(projectMenu.trigger));
    const projectOpen = projectValid(workspaces.items[projectMenuIndex]);
    const projectIsCurrent = () => projectValid(workspaceById(projectId));
    const closeProjectMenu = useCallback((restoreFocus = false) => {
      if (!projectMenu || projectMenuOwner.current !== projectMenu) return;
      const restore = restoreFocus === true && projectIsCurrent();
      setProjectMenu(null);
      if (restore) projectMenu.trigger.focus({ preventScroll: true });
    }, [projectMenu, active, setProjectMenu]);
    useSidebarMenuTrigger(projectMenu, projectOpen, closeProjectMenu);
    useLayoutEffect(() => {
      if (!projectOpen) return;
      // 同一批发布中恢复路径也不能让已失效的菜单继续分派。
      const invalidateProject = () => {
        if (!projectIsCurrent()) closeProjectMenu();
      };
      const detach = ctx.workspaces.list.subscribe(invalidateProject);
      invalidateProject();
      return detach;
    }, [projectOpen, closeProjectMenu]);
    const legacyBlock = useRef(null);
    const [blockedLegacyMenu, setBlockedLegacyMenu] = useState(null);
    const openProjectMenu = (workspaceId, trigger) => {
      if (!active || editing || removing || renaming || !sidebarMenuTriggerValid(trigger)) return;
      const workspace = workspaceById(workspaceId);
      if (!workspace) return;
      hideHover(); setMenu(null); setMessage('');
      if (projectMenuOwner.current?.trigger === trigger) { setProjectMenu(null); return; }
      const { path, title } = workspace;
      // 只按打开时明确缺失的能力降级；空列表、禁用和撤回不等于旧版。
      const legacyReveal = lacksWorkspaceMenu(ctx.get?.('contextMenus'));
      const target = !legacyReveal && typeof path === 'string' && path.trim()
        ? { kind: 'workspace', value: { workspaceId, path, displayTitle: title || '未命名项目' } } : null;
      projectFocus.current = null;
      legacyBlock.current = null; setBlockedLegacyMenu(null);
      setProjectMenu({ key: ++menuSequence.current, workspaceId, path, trigger, anchor: { current: trigger }, legacyReveal, target });
    };
    const projectRegistry = projectOpen ? ctx.get?.('contextMenus') : null;
    const kindsSource = projectRegistry?.registeredKinds;
    useLayoutEffect(() => {
      if (!projectOpen || !projectMenu.legacyReveal || blockedLegacyMenu === projectMenu) return;
      const blockFallback = () => {
        if (projectMenuOwner.current === projectMenu && !lacksWorkspaceMenu(ctx.get?.('contextMenus'))) {
          // 一旦存在原生能力或无法确认缺失，撤回后也不恢复这次菜单的旧版动作。
          legacyBlock.current = projectMenu;
          setBlockedLegacyMenu(projectMenu);
        }
      };
      const detach = kindsSource?.subscribe(blockFallback);
      blockFallback();
      return detach;
    }, [ctx, projectMenu, projectOpen, blockedLegacyMenu, kindsSource]);
    const showLegacyReveal = projectOpen && projectMenu.legacyReveal && projectMenu !== blockedLegacyMenu &&
      projectMenu.path?.trim() && lacksWorkspaceMenu(projectRegistry) &&
      canOpenDesktopFile(ctx);
    const projectResolution = useSidebarMenuResolution(ctx, projectOpen ? projectMenu : null, projectMenu?.target,
      projectIsCurrent, reportMenuError);
    const nativeFolder = projectResolution.items.find(item => item.id === 'open-in-app.workspace/reveal' && item.children === undefined);
    const showProjectEdit = useSidebarMenuAccess(ctx, 'workspace', projectId, 'workspace/rename');
    const showProjectRemove = useSidebarMenuAccess(ctx, 'workspace', projectId, 'workspace/delete');
    const canMoveUp = projectMenuIndex > 0;
    const canMoveDown = projectMenuIndex >= 0 && projectMenuIndex < workspaces.items.length - 1;
    const moveMenuProject = direction => {
      const items = ctx.workspaces.list.getSnapshot().items;
      const index = items.findIndex(item => item.workspaceId === projectId);
      if (!projectValid(items[index]) || (direction === 'up' ? index === 0 : index === items.length - 1)) return;
      const before = items[index + (direction === 'up' ? -1 : 2)];
      closeProjectMenu(true);
      run(() => ctx.workspaces.insertBefore(projectId, before?.workspaceId));
    };
    useEffect(() => {
      if (!projectOpen) return;
      const focus = event => {
        if (!projectPanel.current?.contains(event.target)) projectFocus.current = null;
      };
      document.addEventListener('focusin', focus);
      return () => document.removeEventListener('focusin', focus);
    }, [projectOpen]);
    useLayoutEffect(() => {
      const last = projectFocus.current;
      if (!projectOpen || !last || (last.isConnected && last.getAttribute('aria-disabled') !== 'true') ||
          (document.activeElement !== last && document.activeElement !== document.body)) return;
      projectFocus.current = null;
      (firstSidebarMenuItem(projectPanel.current) ?? projectPanel.current)?.focus({ preventScroll: true });
    });
    const commandMenuOpen = threadOpen || projectOpen;
    useLayoutEffect(() => {
      onCommandMenuOpenChange?.(commandMenuOpen);
    }, [commandMenuOpen, onCommandMenuOpenChange]);
    useLayoutEffect(() => () => onCommandMenuOpenChange?.(false), [onCommandMenuOpenChange]);
    const content = h('div', {
      className: 'dsc-ui dsc-workspaces',
      'data-group-by': view?.groupBy ?? 'workspace'
    },
      browseDirectories && renderFactorySlot?.('workspace.picker', {
        open: workspacePickerOpen,
        anchorRef: addAnchor,
        onPick: workspaceId => { closeWorkspacePicker(); run(() => openWorkspace(workspaceId)); },
        onClose: closeWorkspacePicker
      }, { fallback: workspacePickerOpen && h(ErrorLine, { text: '当前宿主未提供目录选择器' }) }),
      h(ErrorLine, { text: message || (catalog.error && errorText(catalog.error)) || (workspaces.error && errorText(workspaces.error)) }),
      (query || flatGrouping) ? projectHeading : null,
      h('div', { className: 'dsc-tree-scroll' },
        query ? h(React.Fragment, null, h('div', { className: 'dsc-section-title' }, '搜索结果'), visible.map(s => row(s))) : flatGrouping
          ? h(React.Fragment, null,
            h('div', { className: 'dsc-section-title' }, '全部对话'),
            visible.map(s => row(s, active)))
          : h(React.Fragment, null,
            pinned.size > 0 && h('section', { 'data-dsc-sidebar-section': 'pinned' },
              h('div', { className: 'dsc-section-title' }, '置顶'),
              groups.pins.map(s => row(s))),
            h('section', { 'data-dsc-sidebar-section': 'projects' },
              h('div', { id: 'dsc-sidebar-projects-title' }, projectHeading),
              h(ProjectFold, { open: projectsOpen, className: 'dsc-project-list-fold' }, () => h('div', { className: 'dsc-project-list' },
                (allProjects ? workspaces.items : workspaces.items.slice(0, PROJECT_LIMIT)).map(projectRow),
                workspaces.items.length > PROJECT_LIMIT && moreButton('projects', allProjects, () => setAllProjects(value => !value))))),
            h('section', { 'data-dsc-sidebar-section': 'recent' },
              h('div', { className: 'dsc-section-title' },
                h('button', { type: 'button', className: 'dsc-recent-toggle', 'aria-expanded': recentOpen, onClick: () => {
                  hideHover();
                  setMenu(null);
                  setProjectMenu(null);
                  setRecentOpen(value => !value);
                } }, '最近', h(Icon, { name: 'chevron', size: 12 }))),
              h(ProjectFold, { open: recentOpen }, () => h('div', { className: 'dsc-recent-list' },
                recentRows.slice(0, recentLimit).map(s => row(s, active && recentOpen)),
                recentRows.length > SESSION_PAGE_SIZE && moreButton('recent', recentLimit >= recentRows.length,
                  () => setRecentLimit(limit => limit >= recentRows.length ? SESSION_PAGE_SIZE : limit + SESSION_PAGE_SIZE)))))),
        !visible.length && catalog.phase === 'ready' && h('div', { className: 'dsc-empty' }, query ? '没有匹配的对话' : '选择项目，开始新对话'),
        catalog.phase !== 'ready' && h('div', { className: 'dsc-empty', role: 'status' }, '正在加载会话…')),
      threadOpen && h(Popover, { key: menu.key, anchor: menu.anchor, point: menu.point, onClose: closeThreadMenu,
        onEscape: () => copyOpen ? closeCopy(true) : closeThreadMenu(true), restoreAnchorOnEscape: false,
        localKeys: true, anchorEscapeWithin: sidebarCommandEscapeWithin, initialFocus: firstSidebarMenuItem,
        focusMenuWhenEmpty: true, panelRef: threadPanel, extraRoots: [copyPanel],
        onPanelKeyDown: event => { handleThreadPanelKey(event); handleSidebarMenuAccessKey(event); },
        onFocus: rememberThreadFocus,
        label: '对话菜单', width: 228, fitAnchorViewport: true, className: 'dsc-sidebar-command-menu dsc-thread-context-menu' },
        sidebarMenuGroups([
          ['organize', [
            showRename && h(Option, { key: 'rename', title: '重命名', accessKeyHint: 'R', icon: 'pencil', onClick: () => withThreadAccess('session/rename', () => {
              closeThreadMenu(); hideHover();
              setRenaming({ ...menu, ...formFocusTarget(menu.trigger, null),
                threadRow: menu.trigger.closest('.dsc-thread') });
            }) }),
            showPin && h(Option, { key: 'pin', title: menuPinned ? '取消置顶' : '置顶', accessKeyHint: 'P',
              leading: h(PrototypeIcon, { name: menuPinned ? 'sitePinFill' : 'sitePin', className: 'dsc-site-icon' }), onClick: () => withThreadAccess(pinEndpoint, () => {
              const latest = ctx.workspaces.list.getSnapshot();
              if (latest.archivedSessionIds.includes(menuId) || latest.pinnedSessionIds.includes(menuId) !== menuPinned) return;
              closeThreadMenu(true); togglePin(menu);
            }) })
          ]],
          ['fork', [showFork && h(Option, { key: 'fork', title: '分叉对话', icon: 'fork', onClick: () => withThreadAccess('session/fork', () => {
            closeThreadMenu(true); run(() => ctx.uiWorkspace.forkSession(menuId));
          }) })]],
          ['copy', [copyRow]],
          ['archive', [showArchive && h(Option, { key: 'archive', title: menuArchived ? '取消归档' : '归档', accessKeyHint: menuArchived ? undefined : 'A',
            leading: h(PrototypeIcon, { name: 'siteArchive', className: 'dsc-site-icon' }), onClick: () => withThreadAccess(archiveEndpoint, () => {
            if (ctx.workspaces.list.getSnapshot().archivedSessionIds.includes(menuId) !== menuArchived) return;
            closeThreadMenu(true); toggleArchive(menu, menu.trigger);
          }) })]]
        ])),
      copyOpen && h(Popover, { key: 'copy-' + menu.key, id: copyPanelId, label: '复制', width: 188,
        anchor: copyAnchor, panelRef: copyPanel, sideAlignRef: threadPanel, placement: 'right-start', fitAnchorViewport: true, gap: 4,
        autoFocus: copyMenu.focus, initialFocus: firstSidebarMenuItem, localKeys: true, extraRoots: [threadPanel, menu.anchor],
        onClose: closeThreadMenu, onUnfit: unfitCopy, onEscape: () => closeCopy(true), restoreAnchorOnEscape: false,
        onPanelKeyDown: event => handleThreadPanelKey(event, true), onFocus: event => rememberThreadFocus(event, true),
        onPointerEnter: holdCopy, onPointerLeave: leaveCopy, className: 'dsc-sidebar-command-menu dsc-thread-context-menu dsc-sidebar-copy-menu'
      }, copyChoices.map(choice => copyOption(choice))),
      projectOpen && h(Popover, {
        key: 'project-' + projectMenu.key, anchor: projectMenu.anchor, panelRef: projectPanel, onClose: closeProjectMenu,
        onEscape: () => closeProjectMenu(true), restoreAnchorOnEscape: false, localKeys: true,
        anchorEscapeWithin: sidebarCommandEscapeWithin, initialFocus: firstSidebarMenuItem, focusMenuWhenEmpty: true,
        onPanelKeyDown: event => {
          if (event.key === 'Tab' && !event.defaultPrevented) closeProjectMenu(true);
          else handleSidebarMenuAccessKey(event);
        },
        onFocus: event => { projectFocus.current = event.target; },
        label: '项目菜单', width: 'max-content', placement: 'bottom-start', className: 'dsc-sidebar-command-menu dsc-sidebar-project-menu'
      }, sidebarMenuGroups([
        ['edit', [showProjectEdit && h(Option, { key: 'edit', title: '编辑', accessKeyHint: 'E', icon: 'pencil', onClick: () => {
          const workspace = workspaceById(projectId);
          if (!projectValid(workspace) || !workspaceAccess(projectId, 'workspace/rename')) return;
          closeProjectMenu();
          editWorkspace(workspace, projectMenu.trigger);
        } })]],
        ['open', [nativeFolder ? h(Option, {
          key: 'native-folder',
          title: /^win/i.test(navigator.userAgentData?.platform || navigator.platform) ? '在资源管理器中打开' : nativeFolder.label,
          leading: h(PrototypeIcon, { name: 'siteFolder', className: 'dsc-site-icon' }),
          accessKeyHint: 'O', disabled: !canSelectNative(nativeFolder),
          onClick: () => { if (projectResolution.select(nativeFolder.id)) closeProjectMenu(true); }
        }) : showLegacyReveal && h(Option, { key: 'legacy-folder', title: '在文件资源管理器中显示',
          leading: h(PrototypeIcon, { name: 'siteFolder', className: 'dsc-site-icon' }), onClick: () => {
          if (!projectIsCurrent() || legacyBlock.current === projectMenu ||
              !lacksWorkspaceMenu(ctx.get?.('contextMenus')) ||
              !canOpenDesktopFile(ctx)) return;
          closeProjectMenu(true);
          revealWorkspace(projectMenu);
        } })]],
        ['order', [
          h(Option, { key: 'up', title: '上移', icon: 'arrowUp', disabled: !canMoveUp, onClick: () => moveMenuProject('up') }),
          h(Option, { key: 'down', title: '下移', icon: 'arrowDown', disabled: !canMoveDown, onClick: () => moveMenuProject('down') })
        ]],
        ['remove', [showProjectRemove && h(Option, { key: 'remove', title: '移除项目', icon: 'close', onClick: () => {
          const workspace = workspaceById(projectId);
          if (!projectValid(workspace) || !workspaceAccess(projectId, 'workspace/delete')) return;
          closeProjectMenu();
          hideHover();
          setRemoving({ workspaceId: projectId, title: workspace.title, ...formFocusTarget(projectMenu.trigger) });
        } })]]
      ])),
      hover && !menu && !projectMenu && (hover.kind === 'project'
        ? h(ProjectHoverCard, { key: hover.id, data: hover, anchor: hoverAnchor, onClose: hideHover, onEnter: cancelHover, onLeave: closeHover, onReveal: () => revealWorkspace(hover), onEdit: () => editWorkspace(hover.workspace, hoverAnchor.current?.querySelector('.dsc-project-main')) })
        : h(ThreadHoverCard, { key: hover.id, data: hover, anchor: hoverAnchor, onClose: hideHover, onEnter: cancelHover, onLeave: closeHover })),
      editing && h(EditWorkspaceDialog, { key: editing.workspace.workspaceId, workspace: editing.workspace,
        onClose: () => closeForm(editing, setEditing), onRename: title => renameWorkspace(editing.workspace.workspaceId, title),
        ...removalActions(editing.workspace.workspaceId) }),
      removing && h(RemoveWorkspaceDialog, { workspace: removing, ...removalActions(removing.workspaceId),
        onCancel: () => closeForm(removing, setRemoving), onSuccess: () => closeForm(removing, setRemoving) }),
      renaming && h(RenameThreadDialog, { key: renaming.key, thread: renaming,
        onClose: () => { if (renameOwner.current === renaming) closeForm(renaming, setRenaming); },
        onRename: title => rename(renaming, title) }));
    return content;
  };
}

// 权限目录只读 RPC + 事件通知；世代改变时清空旧 Host 的目录。
function permissionDirectory(ctx) {
  const store = createSnapshotStore({ value: null, error: null, revision: 0 });
  let epoch = 0;
  let disposed = false;
  let generation;
  const refresh = () => {
    const id = ctx.connection.generation.getSnapshot()?.id;
    const currentEpoch = ++epoch;
    store.set({ value: null, error: null, revision: currentEpoch });
    generation = id;
    if (id === undefined) return;
    ctx.remote.permissionPresets.catalog().then(result => {
      if (!result.ok) throw result.error;
      if (!disposed && epoch === currentEpoch && ctx.connection.generation.getSnapshot()?.id === id) store.set({ value: result.value, error: null, revision: currentEpoch });
    }).catch(error => {
      if (!disposed && epoch === currentEpoch) store.set({ value: null, error: errorText(error), revision: currentEpoch });
    });
  };
  const offCatalog = ctx.remote.$on('permission-presets/catalog-changed', refresh);
  const offGeneration = ctx.connection.generation.subscribe(() => {
    if (ctx.connection.generation.getSnapshot()?.id !== generation) refresh();
  });
  refresh();
  return { store, refresh, dispose() { disposed = true; ++epoch; offCatalog(); offGeneration(); } };
}

// 基础 bundle 只配置 sandbox/approval，不提供 description；内置项在宿主缺省时补回可核实的范围说明。
const PERMISSION_COPY = {
  'read-only': {
    title: '仅可查看',
    hostNames: ['Read Only'],
    description: '只读沙箱会阻止文件修改；需要扩大访问范围时会请求批准。'
  },
  'workspace-write': {
    title: '工作区内修改',
    hostNames: ['Workspace Write'],
    description: '可在工作区及允许的临时目录内修改文件；扩大访问范围前会请求批准。'
  },
  'danger-full-access': {
    title: '完全访问',
    hostNames: ['Full Access', 'Full access'],
    description: '可访问完整文件系统，且不再逐项请求批准。'
  },
  auto: {
    title: '自动审查 · EXP',
    hostNames: [],
    description: '无沙箱运行；每次原生工具调用和 PTC 内层调用前，由同一模型进行实验性审查。'
  },
  custom: {
    title: '自定义',
    hostNames: ['Custom'],
    description: '当前沙箱与审批设置不匹配任何已配置的权限预设。'
  }
};
function permissionCopy(option) {
  const fallback = PERMISSION_COPY[option.value];
  const hostName = typeof option.name === 'string' && option.name.trim() ? option.name : option.value;
  const useLocalizedTitle = fallback && (option.value === 'auto' || hostName === option.value || fallback.hostNames.includes(hostName));
  return {
    title: useLocalizedTitle ? fallback.title : hostName,
    description: option.description || fallback?.description || '具体范围由当前 DSH 配置提供。'
  };
}

// 只重绘提权确认；实际权限仍由当前会话的 /permission 命令保存。
const PERMISSION_RISK_COPY = {
  'danger-full-access': {
    title: '要开启完全访问权限吗？',
    description: 'DSH 将能够在未经你许可的情况下，在这台计算机上的任何位置运行命令、使用互联网，以及创建和编辑文件。这包括但不限于：',
    rows: [
      ['folder', '文件和文件夹', '读取、创建、修改、上传或删除此计算机上任意位置的文件'],
      ['terminal', '终端命令', '运行命令、安装软件和更改系统设置'],
      ['globe', '互联网和已启用的工具', '访问网站、发送数据并使用已启用的工具']
    ],
    warning: '这会带来敏感数据丢失或泄露、提示注入等风险。你可以将其关闭。',
    help: '完全访问不会逐项请求批准。请只在信任当前任务及所用工具时启用；完成后可在权限菜单中切回「工作区内修改」或「仅可查看」。'
  },
  auto: {
    title: '要启用自动审查吗？',
    description: 'DSH 将在无沙箱限制的环境中运行，由当前模型在工具执行前自动审查。启用后：',
    rows: [
      ['review', '模型自动审查', '每次工具调用前，由同一模型自动审查操作'],
      ['folder', '完整文件系统访问', '通过审查的操作可读取、修改或删除工作区以外的文件'],
      ['terminal', '命令与网络操作', '通过审查的操作可运行终端命令、访问网络和发送数据']
    ],
    warning: '自动审查是实验性能力，模型可能误判。它不提供沙箱隔离，仍有数据丢失或泄露的风险。',
    help: '自动审查由模型判断工具操作，不能保证识别所有风险，也不等同于你的逐项批准。需要限制文件访问时，请在权限菜单中选择「工作区内修改」或「仅可查看」。'
  }
};

function PermissionRiskIcon({ name, ...props }) {
  const common = { viewBox: '0 0 24 24', width: 24, height: 24, fill: 'none', 'aria-hidden': true, ...props };
  if (name === 'folder') return h('svg', common,
    h('path', { d: 'M2 7a3 3 0 0 1 3-3h4l2 2h8a3 3 0 0 1 3 3v2H2Z', fill: '#4c9eff' }),
    h('path', { d: 'M2 10h20v9a3 3 0 0 1-3 3H5a3 3 0 0 1-3-3Z', fill: '#74c6ff' }));
  if (name === 'terminal') return h('svg', common,
    h('rect', { x: 3, y: 3, width: 18, height: 18, rx: 4, fill: '#bdbdbd' }),
    h('path', { d: 'm7.5 9 3 3-3 3m6-1h3', stroke: '#fff', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round' }));
  if (name === 'globe') return h('svg', { ...common, stroke: '#4ed0f1', strokeWidth: 1.8 },
    h('circle', { cx: 12, cy: 12, r: 9 }), h('ellipse', { cx: 12, cy: 12, rx: 3.6, ry: 9 }), h('path', { d: 'M3 12h18' }));
  if (name === 'review') return h('svg', { ...common, stroke: '#aabaff', strokeWidth: 1.7, strokeLinecap: 'round', strokeLinejoin: 'round' },
    h('path', { d: 'm12 2 8 3.5v6c0 4.5-3.7 7.8-8 10.5-4.3-2.7-8-6-8-10.5v-6Z' }), h('path', { d: 'm8.5 11.5 2.5 2.5 4.5-5' }));
  return h('svg', { ...common, stroke: 'currentColor', strokeWidth: 1.7, strokeLinecap: 'round', strokeLinejoin: 'round' },
    h('path', { d: 'm10.4 3.7-8 14A1.8 1.8 0 0 0 4 20.4h16a1.8 1.8 0 0 0 1.6-2.7l-8-14a1.8 1.8 0 0 0-3.2 0Z' }),
    h('path', { d: 'M12 8v5m0 3v.2' }));
}

function PermissionRiskDialog({ value, disabled, returnFocus, onCancel, onConfirm }) {
  const copy = PERMISSION_RISK_COPY[value];
  const id = useId();
  const dialog = useRef(null);
  const cancel = useRef(null);
  const [help, setHelp] = useState(false);
  useLayoutEffect(() => {
    const element = dialog.current;
    const activeBefore = element.ownerDocument.activeElement;
    element.showModal();
    cancel.current.focus({ preventScroll: true });
    return () => {
      element.close();
      returnFocus.current = { activeBefore };
    };
  }, []);
  const close = () => { if (!disabled) onCancel(); };
  return createPortal(h('dialog', {
    ref: dialog, className: 'dsc-ui dsc-permission-dialog', 'data-mode': value,
    'aria-labelledby': id + '-title', 'aria-describedby': id + '-description ' + id + '-warning',
    onCancel: event => { event.preventDefault(); close(); },
    onClick: event => {
      if (event.target !== event.currentTarget) return;
      const rect = event.currentTarget.getBoundingClientRect();
      if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) close();
    }
  },
    h('div', { className: 'dsc-permission-dialog__heading' },
      h(PermissionRiskIcon, { name: value === 'auto' ? 'review' : 'warning', width: 18, height: 18 }),
      h('h2', { id: id + '-title' }, copy.title),
      value === 'auto' && h('span', { className: 'dsc-permission-dialog__badge' }, '实验性')),
    h('p', { id: id + '-description', className: 'dsc-permission-dialog__description' }, copy.description),
    h('ul', { className: 'dsc-permission-dialog__capabilities' }, copy.rows.map(([icon, title, detail]) =>
      h('li', { key: icon }, h(PermissionRiskIcon, { name: icon }),
        h('div', null, h('strong', null, title), h('span', null, detail))))),
    h('p', { id: id + '-warning', className: 'dsc-permission-dialog__warning' }, copy.warning,
      h('button', { type: 'button', className: 'dsc-permission-dialog__more', 'aria-expanded': help, 'aria-controls': id + '-help', onClick: () => setHelp(!help) }, '了解更多')),
    help && h('p', { id: id + '-help', className: 'dsc-permission-dialog__help' }, copy.help),
    h('div', { className: 'dsc-permission-dialog__actions' },
      h('button', { ref: cancel, type: 'button', className: 'dsc-permission-dialog__cancel', disabled, onClick: close }, '取消'),
      h('button', { type: 'button', className: 'dsc-permission-dialog__confirm', disabled, onClick: () => { if (!disabled) onConfirm(); } },
        h(PermissionRiskIcon, { name: 'warning', width: 16, height: 16 }), '确认'))), document.body);
}

function makePermissionPicker(ctx, directory, hasPendingArchive) {
  return function PermissionPicker({ sessionId, useProjection, locked }) {
    const selection = useProjection('permissions');
    const catalog = useSource(directory.store);
    const [open, setOpen] = useState(false);
    const [busy, setBusy] = useState(false);
    const [confirmation, setConfirmation] = useState(null);
    const [help, setHelp] = useState(false);
    const [error, setError] = useState('');
    const anchor = useRef(null), returnFocus = useRef(null);
    const alive = useRef(true);
    useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
    useEffect(() => { setOpen(false); setConfirmation(null); }, [catalog.revision, locked, sessionId]);
    useLayoutEffect(() => {
      if (confirmation || busy || !returnFocus.current) return;
      const { activeBefore } = returnFocus.current;
      returnFocus.current = null;
      const opener = anchor.current, doc = opener?.ownerDocument;
      // Do not divert focus from a waiting archive or another visible modal.
      if (!doc || hasPendingArchive?.() || hasBlockingWindow(doc) || !archiveFocusAvailable(opener)) return;
      const active = doc.activeElement;
      if (active === activeBefore || active === doc.body || !archiveFocusAvailable(active)) {
        opener.focus({ preventScroll: true });
      }
    }, [confirmation, busy, hasPendingArchive]);
    // 不用消失的控件掩盖目录失败；没有真实会话投影时只显示状态，不伪造可选权限。
    if (!selection) return h('span', { className: 'dsc-ui dsc-control-status', role: 'status', title: '宿主尚未提供此会话的权限状态' }, h(Icon, { name: 'shield' }), '权限未就绪');
    if (!catalog.value) return h('span', { className: 'dsc-ui dsc-control-status', role: 'status' }, h(Icon, { name: 'shield' }), catalog.error ? '权限加载失败' : '权限加载中…', catalog.error && h('button', { type: 'button', onClick: directory.refresh, title: catalog.error }, '重试'));
    const options = catalog.value.options;
    const current = options.find(x => x.value === selection.currentValue);
    const currentCopy = current ? permissionCopy(current) : permissionCopy({ value: selection.currentValue });
    const submit = async value => {
      const binding = ctx.sessions.binding(sessionId);
      if (!binding || locked || busy || !options.some(x => x.value === value)) return;
      setBusy(true); setError('');
      try {
        const result = await binding.session.command('/permission ' + value);
        if (!result.ok) throw result.error;
        if (!result.value.matched) throw new Error('宿主没有接受权限命令');
      } catch (e) { if (alive.current) setError(errorText(e)); }
      finally { if (alive.current) setBusy(false); }
    };
    const choose = value => {
      if (value === selection.currentValue) { setOpen(false); return; }
      if (value === 'danger-full-access' || value === 'auto') { setOpen(false); setConfirmation(value); return; }
      setOpen(false); submit(value);
    };
    return h('div', { className: 'dsc-ui dsc-permission' },
      h('button', { type: 'button', ref: anchor, className: 'dsc-pill', 'data-warning': selection.currentValue === 'danger-full-access', title: '更改权限', disabled: locked || busy, 'aria-haspopup': 'menu', 'aria-expanded': open, onClick: () => setOpen(!open) }, h(Icon, { name: 'shield' }), busy ? '保存中…' : currentCopy.title),
      open && h(Popover, { anchor, onClose: () => setOpen(false), label: '更改权限', width: 322, className: 'dsc-permission-menu' },
        h('div', { className: 'dsc-permission-heading' }, h('span', null, '应如何批准 DSH 操作？'), h('button', { type: 'button', 'aria-expanded': help, onClick: () => setHelp(!help) }, '了解更多')),
        help && h('p', { className: 'dsc-permission-help' }, '权限决定 DSH 可执行的操作范围。选择完全访问或自动审查时，请阅读确认说明；每个选项的具体范围见下方描述。'),
        options.map(option => {
          const copy = permissionCopy(option);
          return h(Option, { key: option.value, title: copy.title, detail: copy.description, icon: 'shield', warning: option.value === 'danger-full-access', selected: option.value === selection.currentValue, onClick: () => choose(option.value) });
        })),
      h(ErrorLine, { text: error }),
      confirmation && h(PermissionRiskDialog, { value: confirmation, disabled: locked || busy, returnFocus,
        onCancel: () => setConfirmation(null), onConfirm: () => { const value = confirmation; setConfirmation(null); submit(value); } }));
  };
}

function ReasoningSlider({ levels, index, modelName, pending, onCommit, onSelectModel, onReset }) {
  const [preview, setPreview] = useState(index);
  const [dragging, setDragging] = useState(false);
  const [burst, setBurst] = useState(0);
  const track = useRef(null);
  const current = useRef(index);
  const target = useRef(null);
  const count = levels.length;
  // 提交期间宿主状态可能先回旧档再落到新档；锁定目标档位，避免预览被中途值拉回造成闪烁。
  useEffect(() => {
    if (dragging) return;
    const wanted = target.current;
    if (wanted === null) { current.current = index; setPreview(index); return; }
    if (index === wanted) { target.current = null; current.current = index; setPreview(index); return; }
    if (pending) return;
    const timer = setTimeout(() => {
      if (target.current !== null && !pending) {
        target.current = null;
        current.current = index;
        setPreview(index);
      }
    }, 200);
    return () => clearTimeout(timer);
  }, [index, dragging, pending]);
  const stars = useMemo(() => Array.from({ length: 18 }, (_, i) => ({ left: `${8 + (i * 37) % 85}%`, top: `${22 + (i * 29) % 57}%`, width: `${1.2 + (i % 5) * .24}px`, height: `${1.2 + (i % 5) * .24}px`, '--dx': `${12 + i % 13}px`, '--dy': `${2 + i % 5}px`, '--pdur': `${2.6 + (i % 9) * .2}s`, '--pdelay': `${-(i % 6) * .7}s` })), []);
  const ratio = count > 1 ? preview / (count - 1) : 0;
  const thumbSize = 24;
  const inset = thumbSize / 2;
  const stopAt = fraction => 'calc(var(--dsc-effort-inset) + (100% - 2 * var(--dsc-effort-inset)) * ' + fraction + ')';
  const sliderStyle = {
    '--dsc-effort-thumb-size': thumbSize + 'px',
    '--dsc-effort-inset': inset + 'px',
    '--dsc-effort-progress': stopAt(ratio)
  };
  const level = levels[preview];
  const update = next => {
    const n = Math.max(0, Math.min(count - 1, next));
    if (levels[n].id === 'max' && levels[current.current]?.id !== 'max') setBurst(x => x + 1);
    current.current = n; setPreview(n);
  };
  const fromPointer = e => {
    const box = track.current.getBoundingClientRect();
    const fraction = (e.clientX - box.left - inset) / Math.max(1, box.width - 2 * inset);
    return Math.round(Math.max(0, Math.min(1, fraction)) * (count - 1));
  };
  const commit = () => {
    if (pending || levels[current.current].id === levels[index]?.id) return;
    target.current = current.current;
    onCommit(levels[current.current]);
  };
  return h('div', { className: 'dsc-reasoning', 'data-level': level.id },
    h('button', { type: 'button', className: 'dsc-reasoning-reset', 'aria-disabled': pending ? 'true' : undefined, onClick: () => { if (!pending) onReset(); }, title: '重置为默认推理强度', 'aria-label': '重置为默认推理强度' },
      h('span', { className: 'dsc-reasoning-reset-face' }, h('svg', { viewBox: '0 0 16 16', width: 15, height: 15, fill: 'none', stroke: 'currentColor', strokeWidth: 1.4, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true }, h('path', { d: 'M13.2 8a5.2 5.2 0 1 1-1.6-3.7M13.4 2.7v2.9h-2.9' })))),
    h('button', {
      type: 'button', className: 'dsc-reasoning-heading', 'aria-disabled': pending ? 'true' : undefined,
      title: '选择模型', onClick: () => { if (!pending) onSelectModel(); }
    }, h('span', { className: 'dsc-reasoning-heading-content' },
      h('strong', null, level.name),
      h(Icon, { name: 'chevron', size: 12, style: { transform: 'rotate(-90deg)' } }),
      h('span', { className: 'dsc-reasoning-model' }, modelName))),
    h('div', { ref: track, role: 'slider', tabIndex: pending ? -1 : 0, className: 'dsc-slider', 'data-level': level.id, 'aria-label': '思考强度', 'aria-valuemin': 0, 'aria-valuemax': count - 1, 'aria-valuenow': preview, 'aria-valuetext': level.name, 'aria-disabled': !!pending,
      style: sliderStyle,
      onPointerDown: e => { if (pending) return; e.preventDefault(); e.currentTarget.focus(); e.currentTarget.setPointerCapture(e.pointerId); setDragging(true); update(fromPointer(e)); },
      onPointerMove: e => { if (e.currentTarget.hasPointerCapture(e.pointerId)) update(fromPointer(e)); },
      onPointerUp: e => { if (!e.currentTarget.hasPointerCapture(e.pointerId)) return; update(fromPointer(e)); e.currentTarget.releasePointerCapture(e.pointerId); setDragging(false); commit(); },
      onPointerCancel: e => { if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId); setDragging(false); current.current = index; setPreview(index); },
      onKeyDown: e => { if (pending) return; const n = e.key === 'Home' ? 0 : e.key === 'End' ? count - 1 : ['ArrowLeft', 'ArrowDown'].includes(e.key) ? current.current - 1 : ['ArrowRight', 'ArrowUp'].includes(e.key) ? current.current + 1 : null; if (n === null) return; e.preventDefault(); e.stopPropagation(); update(n); commit(); } },
      h('div', { className: 'dsc-slider-track' }, h('div', { className: 'dsc-slider-fill' }), h('div', { className: 'dsc-slider-max' }), h('div', { className: 'dsc-stars' }, stars.map((style, i) => h('i', { key: i, style })))),
      levels.map((x, i) => h('span', { key: x.id ?? 'default', className: 'dsc-tick' + (i <= preview ? ' is-on' : ''), 'aria-hidden': true, style: { left: stopAt(count > 1 ? i / (count - 1) : 0) } })),
      h('div', { className: 'dsc-thumb-position' }, h('span', { className: 'dsc-thumb' }), burst > 0 && level.id === 'max' && h('span', { key: burst, className: 'dsc-burst' }, Array.from({ length: 12 }, (_, i) => h('i', { key: i, style: { '--bx': `${Math.cos(i * Math.PI / 6) * 27}px`, '--by': `${Math.sin(i * Math.PI / 6) * 27}px` } }))))),
    h('span', { className: 'dsc-sr-only', role: 'status' }, pending ? '正在保存…' : level.description || level.name));
}

// 模型控件渲染异常时在页面内显示原因，避免静默让位给宿主原生控件。
class ModelPickerBoundary extends React.Component {
  constructor(props) { super(props); this.state = { error: null }; }
  static getDerivedStateFromError(error) { return { error }; }
  componentDidCatch(error, info) { console.error('codex-style: 模型控件渲染失败', error, info); }
  render() {
    if (!this.state.error) return this.props.children;
    const message = this.state.error?.message || String(this.state.error);
    return h('div', { className: 'dsc-ui dsc-error', role: 'alert', style: { maxWidth: 360 } }, `模型控件渲染失败：${message}`);
  }
}

function makeModelPicker(ctx) {
  function initialModelFocus(panel) {
    const list = panel?.querySelector('.dsc-model-list');
    const available = '[role="menuitemradio"]:not([aria-disabled="true"])';
    const row = list?.querySelector(available + '[aria-checked="true"]') || list?.querySelector(available);
    if (!row) return panel?.querySelector('.dsc-menu-heading');
    // 仅滚动模型列表，避免首次聚焦滚动宿主页面。
    const item = row.getBoundingClientRect(), viewport = list.getBoundingClientRect();
    if (item.top < viewport.top) list.scrollTop += item.top - viewport.top;
    else if (item.bottom > viewport.bottom) list.scrollTop += item.bottom - viewport.bottom;
    return row;
  }
  function ModelPicker({ sessionId, locked, directory }) {
    const rawState = useSource(directory.store);
    const state = { current: rawState?.current ?? null, groups: rawState?.groups ?? [], failures: rawState?.failures ?? [], status: rawState?.status, error: rawState?.error, pending: rawState?.pending, retainedEffort: rawState?.retainedEffort };
    const [pane, setPane] = useState(null);
    const [shown, setShown] = useState(null);
    const [closing, setClosing] = useState(false);
    const [query, setQuery] = useState('');
    const [error, setError] = useState('');
    const anchor = useRef(null);
    const alive = useRef(true);
    const subagent = ctx.sessions.subagentAddress(sessionId) !== undefined;
    useEffect(() => { alive.current = true; if (!subagent && typeof directory.load === 'function') directory.load().catch(e => { if (alive.current) setError(errorText(e)); }); return () => { alive.current = false; }; }, [directory, subagent]);
    const hasCurrent = state.current !== null;
    useEffect(() => { if (locked || !hasCurrent) setPane(null); }, [locked, hasCurrent]);
    // 关闭时保留一小段淡出，避免弹层硬切除；视图切换由 Popover 的 key 重放进场动画。
    useEffect(() => {
      if (pane) { setShown(pane); setClosing(false); return; }
      if (!shown) return;
      setClosing(true);
      const timer = setTimeout(() => { setShown(null); setClosing(false); }, 160);
      return () => clearTimeout(timer);
    }, [pane, shown]);
    const current = state.current;
    const group = state.groups.find(x => x.id === current?.provider);
    const model = group?.models?.find(x => x.id === current?.model);
    const reasoning = model?.reasoning;
    const levels = reasoning ? [...(reasoning.defaultEffort === undefined ? [{ id: undefined, name: '默认' }] : []), ...(reasoning.efforts ?? [])] : [];
    const index = Math.max(0, levels.findIndex(x => x.id === (current?.reasoningEffort ?? reasoning?.defaultEffort)));
    const pending = !!state.pending;
    const catalogGroups = state.groups.filter(g => g.models?.length);
    // 316px 的标准滚动区可容纳 11 个 28px 选项；过滤不改变搜索入口。
    const showSearch = catalogGroups.length > 1 || catalogGroups.some(g => g.models.length > 11);
    const keyword = showSearch ? query.toLowerCase() : '';
    // 清除时与搜索框的移除同一次提交，避免目录立即恢复时闪回旧查询。
    useLayoutEffect(() => { if (!showSearch && query) setQuery(''); }, [showSearch, query]);
    const select = async selection => {
      if (locked || pending || subagent) return false;
      setError('');
      try { const result = typeof directory.select === 'function' ? await directory.select(selection) : { ok: false, error: new Error('当前宿主不支持切换模型') }; if (!result.ok) throw result.error; return true; }
      catch (e) { if (alive.current) setError(errorText(e)); return false; }
    };
    if (subagent) return null;
    return h('div', { className: 'dsc-ui dsc-model' }, h('button', { ref: anchor, type: 'button', className: 'dsc-pill dsc-model-trigger', disabled: locked, 'aria-haspopup': 'dialog', 'aria-expanded': pane !== null, 'aria-busy': pending, title: reasoning ? '选择推理强度' : '选择模型', onClick: () => setPane(pane ? null : reasoning ? 'effort' : 'root') },
      model ? h(React.Fragment, null,
        h('span', { className: 'dsc-model-name' }, model.name),
        levels[index] && h('span', { className: 'dsc-effort-name' }, levels[index].name)) : h('span', { className: 'dsc-model-name' }, '选择模型'), h(Icon, { name: 'chevron', size: 12 })),
      shown && h(Popover, { key: shown, anchor, onClose: () => setPane(null), width: 254, anchorGap: 5, label: shown === 'effort' ? '选择推理强度' : '选择模型', initialFocus: shown === 'root' ? initialModelFocus : undefined, role: 'dialog', className: 'dsc-model-picker-popover ' + (shown === 'effort' ? 'dsc-reasoning-pop' : 'dsc-model-panel') + (closing ? ' dsc-menu-closing' : '') },
        shown === 'effort' ? (model && levels.length ? h(ReasoningSlider, { levels, index, modelName: model.name, pending, onSelectModel: () => setPane('root'), onReset: () => select({ provider: current.provider, model: current.model, ...(reasoning.defaultEffort === undefined ? {} : { reasoningEffort: reasoning.defaultEffort }) }), onCommit: level => select({ provider: current.provider, model: current.model, ...(level.id === undefined ? {} : { reasoningEffort: level.id }) }) }) : h('div', { className: 'dsc-empty' }, pending ? '正在加载推理档位…' : '该模型暂无可用的推理档位')) : h(React.Fragment, null,
          h('h2', { className: 'dsc-menu-heading', tabIndex: -1 }, '选择模型'),
          showSearch && h('input', { className: 'dsc-model-search', placeholder: '搜索模型或渠道', value: query, readOnly: pending, onChange: e => setQuery(e.target.value) }),
          h('div', { className: 'dsc-model-list' },
            catalogGroups.map(g => {
              const models = g.models.filter(m => `${g.name} ${m.name}`.toLowerCase().includes(keyword));
              return models.length ? h('section', { key: g.id }, showSearch && h('div', { className: 'dsc-model-group' }, g.name), models.map(m => h(Option, { key: m.id, title: m.name, selected: g.id === current?.provider && m.id === current?.model, disabled: pending, onClick: async () => { const isCurrent = g.id === current?.provider && m.id === current?.model; if (isCurrent) { const currentReasoning = m.reasoning; const hasLevels = currentReasoning ? (currentReasoning.defaultEffort === undefined ? 1 : 0) + (currentReasoning.efforts?.length ?? 0) : 0; setPane(hasLevels > 0 ? 'effort' : null); return; } const ok = await select({ provider: g.id, model: m.id, ...(m.reasoning?.defaultEffort === undefined ? {} : { reasoningEffort: m.reasoning.defaultEffort }) }); if (!ok) return; const snapshot = directory.store.getSnapshot(); const nextReasoning = (snapshot?.groups ?? []).find(item => item.id === g.id)?.models?.find(item => item.id === m.id)?.reasoning; const nextLevels = nextReasoning ? (nextReasoning.defaultEffort === undefined ? 1 : 0) + (nextReasoning.efforts?.length ?? 0) : 0; setPane(nextLevels > 0 ? 'effort' : null); } }))) : null;
            }),
            state.status === 'loading' && h('div', { className: 'dsc-empty' }, '正在加载模型…'),
            !state.groups.length && state.status !== 'loading' && h('div', { className: 'dsc-empty' }, '暂无可用模型'),
            state.failures.map(f => h(ErrorLine, { key: f.id, text: `${f.name}: ${f.message}` })))),
        h(ErrorLine, { text: error || state.error })),
      !pane && h(ErrorLine, { text: error || state.error }));
  }
  return function ModelPickerGuard(props) {
    if (!props.directory || !props.directory.store) return h('span', { className: 'dsc-ui dsc-control-status' }, '模型目录未就绪');
    return h(ModelPickerBoundary, null, h(ModelPicker, props));
  };
}

// 明暗由宿主 ThemeSnapshot.active.colorScheme 决定；不接管用户的主题偏好。
function mountCodexTheme(ctx, darkTokens, lightTokens) {
  ctx.effect(() => ctx.theme.overrideTokens(PLUGIN_ID, Object.fromEntries(Object.entries(darkTokens).map(([key, dark]) => [key, { light: lightTokens[key] ?? dark, dark }]))), 'codex-style: theme');
  ctx.effect(() => {
    const previous = document.body.getAttribute('data-dsc-color-scheme');
    const previousHostWindows = document.body.getAttribute(HOST_WINDOWS_MARKER);
    // 编译签名来自该宿主发行版；未知或没有 release 时只使用插件自有样式。
    // Cordis 的属性代理在服务缺失时会抛错；可选探测用服务查询。
    const supportedHostWindows = ctx.get('modules')?.manifest?.release?.version === HOST_WINDOWS_RELEASE;
    if (supportedHostWindows) document.body.setAttribute(HOST_WINDOWS_MARKER, HOST_WINDOWS_RELEASE);
    else if (previousHostWindows !== null) document.body.removeAttribute(HOST_WINDOWS_MARKER);
    // 旧版本曾把这个自定义 id 写为当前偏好；升级时仅迁回等价的内置深色。
    if (ctx.theme.getTheme()?.preference === 'dsh-codex-dark') ctx.theme.setTheme('dark');
    const sync = snapshot => document.body.setAttribute('data-dsc-color-scheme', snapshot.active.colorScheme);
    sync(ctx.theme.getTheme());
    const off = ctx.on('theme/change', sync);
    return () => {
      off();
      if (previousHostWindows !== null) document.body.setAttribute(HOST_WINDOWS_MARKER, previousHostWindows);
      else if (supportedHostWindows) document.body.removeAttribute(HOST_WINDOWS_MARKER);
      if (previous === null) document.body.removeAttribute('data-dsc-color-scheme');
      else document.body.setAttribute('data-dsc-color-scheme', previous);
    };
  }, 'codex-style: theme mode');
}

function apply(ctx) {
  console.warn('[codex-style] apply 开始 v' + PLUGIN_VERSION);
  mountCodexPresentation(ctx);
  ctx.inject(['slots', 'locale'], mountCodexTodo);
  ctx.inject(['slots', 'locale'], mountCodexQueue);
  ctx.inject(['slots', 'locale', 'configForms'], mountComposerContext);
  ctx.inject(['remote', 'remote.pluginInventory'], scope => scope.effect(() => watchCodexPresentation(scope), 'codex-style: presentation component states'));
  // 社区版提醒：每次主客户端激活最多一次；官方环境、读取失败、提前卸载均不显示。
  const communityNotice = createCommunityNotice();
  let communityNoticeShown = false;
  ctx.slots.inject('shell.overlay', () => ctx.slots.register({ name: 'shell.overlay', id: 'codex-style:community-notice' }, () => h(CommunityNotice, { notice: communityNotice })));
  ctx.inject(['remote', 'remote.codexStyleEnvironment'], scope => scope.effect(() => {
    let active = true;
    Promise.resolve(scope.remote.codexStyleEnvironment.status()).then(result => {
      if (!active || communityNoticeShown || result?.community !== true) return;
      communityNoticeShown = true;
      communityNotice.show(COMMUNITY_NOTICE_TEXT);
    }).catch(error => { if (active) console.warn('codex-style: 无法读取运行环境', error); });
    return () => { active = false; communityNotice.clear(); };
  }, 'codex-style: community notice'));
  const tokenValues = {
    '--dsw-alias-bg-base': '#111111', '--dsw-alias-bg-layer-1': '#212121', '--dsw-alias-bg-layer-2': '#282828', '--dsw-alias-bg-layer-3': '#2d2d2d', '--dsw-alias-bg-overlay': '#282828',
    '--dsw-alias-bg-module-platform': '#0f0f0f', '--dsw-alias-label-primary': '#fcfcfc', '--dsw-alias-label-secondary': 'rgba(255,255,255,.7)', '--dsw-alias-label-tertiary': 'rgba(255,255,255,.5)',
    '--dsw-alias-label-caption': 'rgba(255,255,255,.5)', '--dsw-alias-label-dimmed': 'rgba(255,255,255,.32)', '--dsw-alias-label-primary-dimmed': 'rgba(255,255,255,.6)', '--dsw-alias-label-primary-bluish': '#eef3ff', '--dsw-alias-label-primary-inverted': '#131313', '--dsw-alias-label-primary-foreground': '#ffffff',
    // 保留成熟深色值；浅色在下方提供独立语义值。
    '--dsw-alias-button-elevated-fill': 'var(--cx-active)', '--dsw-alias-button-floating-hover': 'rgba(255,255,255,.12)',
    '--dsw-alias-border-l1': 'rgba(255,255,255,.08)', '--dsw-alias-border-l2': 'rgba(255,255,255,.08)', '--dsw-alias-border-l3': 'rgba(255,255,255,.12)', '--dsw-alias-border-l4': 'rgba(255,255,255,.16)',
    // 主按钮/开关统一取 #0D0D0D；链接、焦点环与状态色保留各自语义。
    '--dsw-alias-brand-primary': '#0D0D0D', '--dsw-alias-link': '#339cff', '--dsw-alias-interactive-bg-hover': 'rgba(255,255,255,.08)', '--dsw-alias-interactive-bg-hover-solid': '#282828',
    // 2026-10-23 按用户 Codex 截图采样：顶栏/窗口 chrome #202020、用户气泡 #222222（对话区保持 #181818）。
    '--dsw-specific-sidebar-fill': '#0f0f0f', '--dsw-specific-bubble': '#1d1d1d', '--dsw-specific-input-major': '#2b2b2b', '--dsw-specific-menu': '#2d2d2d', '--dsw-specific-selector': 'transparent',
    // 设置页左栏与侧栏导航项：light 主题下宿主给浅色底，插件把文字固定为白色，会成白底白字；这里按宿主暗色主题成对补齐。
    '--dsw-specific-sidebar-nav-item-active': '#43454a', '--dsw-specific-sidebar-nav-item-hover': '#2c2c2e', '--dsw-specific-sidebar-nav-item-active-accent': '#353638',
    // markdown 代码外观：light 主题下 inline code / 代码块顶栏也是浅底，需一并转成与对话背景有区分的深色。
    '--dsw-alias-markdown-code-block': '#212121', '--dsw-alias-markdown-inline-code': '#292929', '--dsw-alias-markdown-code-block-banner': '#2c2c2e',
    '--dsw-alias-markdown-code-segment-selected': '#353638', '--dsw-alias-markdown-code-segment-unselected': '#1b1b1c',
    '--dsw-alias-state-business-primary': '#339cff', '--dsw-alias-state-business-tertiary': '#0285ff26', '--dsw-alias-state-error-primary': '#ff6764', '--dsw-alias-state-warn-primary': '#ff8549', '--dsw-alias-state-warn-secondary': '#ff8549bb', '--dsw-alias-state-warn-tertiary': '#ff854926',
    '--dsw-alias-scrollbar-bg-l1': '#ffffff26', '--dsw-alias-scrollbar-bg-l2': '#ffffff32', '--dsw-alias-scrollbar-hover-l2': '#ffffff59',
    '--dsw-radius-panel': '25px', '--dsw-menu-surface-fill': '#2d2d2d', '--dsw-elevation-soft': '0 0 0 .5px rgba(255,255,255,.16),0 3px 8px #0000000a'
  };
  const lightTokenValues = {
    '--dsw-alias-bg-base': '#ffffff', '--dsw-alias-bg-layer-1': '#f3f3f3', '--dsw-alias-bg-layer-2': '#ffffff', '--dsw-alias-bg-layer-3': '#ffffff', '--dsw-alias-bg-overlay': '#ffffff',
    '--dsw-alias-bg-module-platform': '#f3f3f3', '--dsw-alias-label-primary': '#0d0d0d', '--dsw-alias-label-secondary': 'rgba(0,0,0,.7)', '--dsw-alias-label-tertiary': 'rgba(0,0,0,.5)',
    '--dsw-alias-label-caption': 'rgba(0,0,0,.5)', '--dsw-alias-label-dimmed': 'rgba(0,0,0,.32)', '--dsw-alias-label-primary-dimmed': 'rgba(0,0,0,.6)', '--dsw-alias-label-primary-bluish': '#19355a', '--dsw-alias-label-primary-inverted': '#ffffff',
    '--dsw-alias-button-floating-hover': 'rgba(0,0,0,.08)',
    '--dsw-alias-border-l1': 'rgba(0,0,0,.08)', '--dsw-alias-border-l2': 'rgba(0,0,0,.08)', '--dsw-alias-border-l3': 'rgba(0,0,0,.12)', '--dsw-alias-border-l4': 'rgba(0,0,0,.16)',
    '--dsw-alias-brand-primary': '#0D0D0D', '--dsw-alias-link': '#2b68cb', '--dsw-alias-interactive-bg-hover': 'rgba(0,0,0,.045)', '--dsw-alias-interactive-bg-hover-solid': '#eeeeee',
    '--dsw-specific-sidebar-fill': '#f3f3f3', '--dsw-specific-bubble': '#f3f3f3', '--dsw-specific-input-major': '#ffffff', '--dsw-specific-menu': '#ffffff',
    '--dsw-specific-sidebar-nav-item-active': '#eeeeee', '--dsw-specific-sidebar-nav-item-hover': '#f3f3f3', '--dsw-specific-sidebar-nav-item-active-accent': '#e5e5e5',
    '--dsw-alias-markdown-code-block': '#f6f6f6', '--dsw-alias-markdown-inline-code': '#f1f1f1', '--dsw-alias-markdown-code-block-banner': '#eeeeee',
    '--dsw-alias-markdown-code-segment-selected': '#e5e5e5', '--dsw-alias-markdown-code-segment-unselected': '#fafafa',
    '--dsw-alias-state-business-primary': '#2b68cb', '--dsw-alias-state-business-tertiary': '#2b68cb18', '--dsw-alias-state-error-primary': '#c93632', '--dsw-alias-state-warn-primary': '#dd5512', '--dsw-alias-state-warn-secondary': '#dd5512bb', '--dsw-alias-state-warn-tertiary': '#dd551218',
    '--dsw-alias-scrollbar-bg-l1': '#00000018', '--dsw-alias-scrollbar-bg-l2': '#00000024', '--dsw-alias-scrollbar-hover-l2': '#00000040',
    '--dsw-menu-surface-fill': '#ffffff', '--dsw-elevation-soft': '0 0 0 .5px rgba(0,0,0,.08),0 3px 8px #0000000a'
  };
  mountCodexTheme(ctx, tokenValues, lightTokenValues);
  ctx.effect(() => {
    const previous = document.body.getAttribute('data-dsh-codex-style');
    document.body.setAttribute('data-dsh-codex-style', PLUGIN_VERSION);
    const style = document.createElement('style'); style.dataset.dshCodexStyle = PLUGIN_VERSION; style.textContent = CSS_TEXT; document.head.appendChild(style);
    const tooltipStyle = document.createElement('style'); tooltipStyle.dataset.dscComposerTooltipTint = ''; tooltipStyle.textContent = TOOLTIP_TINT_CSS_TEXT; document.head.appendChild(tooltipStyle);
    if (tooltipStyle.sheet) tooltipStyle.sheet.disabled = true;
    const supportedHostWindows = ctx.get('modules')?.manifest?.release?.version === HOST_WINDOWS_RELEASE;
    const hostWindowsStyle = supportedHostWindows ? document.createElement('style') : null;
    if (hostWindowsStyle) {
      hostWindowsStyle.dataset.dscHostWindows = '';
      hostWindowsStyle.textContent = HOST_WINDOWS_CSS_TEXT;
      document.head.appendChild(hostWindowsStyle);
    }
    const skillsStyle = document.createElement('style'); skillsStyle.dataset.dshCodexSkills = PLUGIN_VERSION; skillsStyle.textContent = SKILLS_CSS_TEXT; document.head.appendChild(skillsStyle);
    return () => {
      style.remove(); tooltipStyle.remove(); hostWindowsStyle?.remove(); skillsStyle.remove();
      if (previous === null) document.body.removeAttribute('data-dsh-codex-style'); else document.body.setAttribute('data-dsh-codex-style', previous);
    };
  }, 'codex-style: stylesheet');
  registerSkillsPage(ctx);
  const register = (scope, name, component, inject) => scope.slots.inject(name, () => {
    const priorities = scope.slots.entries(name).map(entry => entry.options.priority ?? 0);
    return scope.slots.register({ name, priority: Math.min(0, ...priorities) - 1, ...(inject ? { inject } : {}) }, component);
  });
  const components = {
    'settings.trigger': () => h('span', { className: 'dsc-ui dsc-settings-trigger' }, h(Icon, { name: 'settings', size: 18 }), '设置')
  };
  for (const [name, component] of Object.entries(components)) register(ctx, name, component);
  // 自研插件更新已退役：不再注册详情页更新按钮、更新提醒、Host 更新服务或定时网络查询。
  // 插件版本更新统一由 DSH 原生插件页/市场负责；本插件只保留 DSH 本体更新入口（见下方 desktopUpdates）。
  const archiveFallback = createSnapshotStore(undefined);
  let archiveFlow = null;
  registerArchiveSettings(ctx, archiveFallback, createSystemNotificationsFormSource(ctx));
  ctx.slots.inject('plugins.detail.section', () => ctx.slots.register({ name: 'plugins.detail.section', id: 'codex-style:support' }, PluginSupportSection));
  // 等各区域自己的服务就绪；权限 RPC 的命名空间不能由 remote 根服务存在来推断。
  ctx.inject(['sessions', 'uiSession', 'uiSession.sessionStatus', 'workspaces', 'uiWorkspace', 'layout', 'shortcuts', 'remote', 'locale', 'pluginNavigation', 'modules'], scope => {
    const sidebar = createSidebarPresentation();
    sidebar.pins = createSidebarPinAdapter(scope);
    sidebar.pinMenu = createSidebarPinMenu();
    scope.effect(() => sidebar.pins.start(), 'codex-style: sidebar pin compatibility');
    scope.effect(() => () => sidebar.pinMenu.close(), 'codex-style: sidebar pin menu');
    scope.effect(() => () => sidebar.dispose(), 'codex-style: sidebar presentation');
    // 归档提示状态由插件持有并独立注册到 shell.overlay：侧栏子树卸载仍可见，随插件 scope 卸载清理。
    const archiveNotice = createArchiveNotice(sessionId => scope.uiWorkspace.unarchiveSession(sessionId));
    const archive = createArchiveFlow(scope, archiveNotice);
    scope.effect(() => {
      archiveFlow = archive;
      const off = scope.on('connection/reset', archive.reset);
      return () => {
        if (archiveFlow === archive) archiveFlow = null;
        off();
        archive.dispose();
      };
    }, 'codex-style: archive request');
    scope.effect(() => () => archiveNotice.dispose(), 'codex-style: archive notice');
    scope.slots.inject('shell.overlay', () => scope.slots.register({ name: 'shell.overlay', id: 'codex-style:archive-notice' }, () => h(ArchiveNotice, { notice: archiveNotice })));
    scope.slots.inject('shell.overlay', () => scope.slots.register(
      { name: 'shell.overlay', id: 'codex-style:archive-confirmation' },
      () => h(ArchiveConfirmation, { archive, locale: scope.locale, workspaces: scope.workspaces.list })
    ));
    // 发布可选命名空间，侧栏本身不等待远端能力。
    const notifications = createNotificationSource();
    scope.effect(() => {
      if (typeof scope.remote.$mount !== 'function') return;
      return mountNotificationsRemote(scope).catch(error => {
        console.warn('codex-style: 无法挂载通知服务', error);
      });
    }, 'codex-style: notification remote methods');
    scope.inject(['remote', 'remote.codexStyleNotifications', 'uiSession'], inner => {
      inner.effect(() => notifications.start(inner), 'codex-style: notification inbox');
      inner.effect(() => notifications.startPending(inner), 'codex-style: pending notifications');
    });
    register(scope, 'sidebar.workspaces', makeSidebarChrome(scope, sidebar, archive, archiveFallback, notifications));
    scope.slots.inject('shell.overlay', () => scope.slots.register({ name: 'shell.overlay', id: 'codex-style:shell' }, makeShellChrome(scope, sidebar)));
    register(scope, 'conversation.header.leading', makeCollapsedNewChat(scope));
  });
  ctx.inject(['modules', 'locale', 'remote', 'remote.account'], scope => register(scope, 'settings.launcher', makeGearLauncher(scope)));
  const desktopUpdates = createDesktopUpdateSource();
  ctx.effect(() => desktopUpdates.start(globalThis.dshDesktop), 'codex-style: desktop update carrier');
  // 原生设置行指示器随被隐藏的宿主侧栏不可见；侧栏展开键上的蓝点由公开单槽位让给蓝圆入口。
  register(ctx, 'sidebar.toggle.badge', () => null);
  ctx.slots.inject('shell.overlay', () => ctx.slots.register({ name: 'shell.overlay', id: 'codex-style:desktop-update' }, () => createPortal(h('div', { className: 'dsc-ui dsc-desktop-update-launcher' }, h(DesktopUpdateRailButton, { source: desktopUpdates })), document.body)));
  ctx.inject(['workspaces'], scope => {
    register(scope, 'conversation.hero.brand.mark', EmptyHero);
  });
  ctx.inject(['workspaces', 'sessions', 'layout'], scope => {
    register(scope, 'conversation.hero.workspace', makeHeroWorkspace(scope));
  });
  // 由宿主等待目录、释放旧目录并在恢复后重新注册；保留 Session Remote 的访问声明。
  ctx.inject(['sessions', 'slots', 'locale', 'remote', 'remote.session', 'modelDirectories'], scope => {
    const directories = scope.modelDirectories;
    register(scope, 'conversation.input.model', makeModelPicker(scope), sessionId => ({ directory: directories.directoryFor(sessionId) }));
  });
  ctx.inject(['connection', 'sessions', 'remote', 'remote.permissionPresets'], scope => {
    const permissions = permissionDirectory(scope);
    scope.effect(() => () => permissions.dispose(), 'codex-style: permission directory');
    register(scope, 'conversation.input.permission', makePermissionPicker(scope, permissions, () => {
      const pending = archiveFlow?.confirmation.getSnapshot();
      return pending != null && archiveFlow.isPending(pending) && !archiveFlow.isArchived(pending.sessionId);
    }));
  });
  // 对话正文列与重绘后的输入框对齐：直接测量输入框卡片的视觉宽度并同步给正文列，
  // 避免宿主变量（正文 +32px）与实际渲染的卡宽不一致。
  ctx.effect(() => {
    let frame = 0;
    let card;
    const anchor = '[data-slot="conversation.composer.bar"], [data-composer-card]';
    const schedule = () => { if (!frame) frame = requestAnimationFrame(sync); };
    const observer = new ResizeObserver(schedule);
    const sync = () => {
      frame = 0;
      const current = document.querySelector('[data-slot="conversation.composer.bar"] [data-composer-card]');
      if (current !== card) {
        if (card) observer.unobserve(card);
        card = current;
        if (card) observer.observe(card);
      }
      const width = card?.getBoundingClientRect().width;
      const value = width > 0 ? `${Math.round(width)}px` : '';
      const style = document.documentElement.style;
      if (style.getPropertyValue('--dsc-composer-visual-width') !== value) {
        if (value) style.setProperty('--dsc-composer-visual-width', value);
        else style.removeProperty('--dsc-composer-visual-width');
      }
    };
    // 只在卡片挂载/替换时重绑尺寸观察；流式文本与其他节点变化不触发全页测量。
    const mounting = new MutationObserver(records => {
      if ((card && !card.isConnected) || records.some(record => [...record.addedNodes].some(node =>
        node.nodeType === 1 && (node.matches(anchor) || node.querySelector(anchor))))) schedule();
    });
    mounting.observe(document.body, { childList: true, subtree: true });
    schedule();
    return () => {
      observer.disconnect();
      mounting.disconnect();
      if (frame) cancelAnimationFrame(frame);
      document.documentElement.style.removeProperty('--dsc-composer-visual-width');
    };
  }, 'codex-style: composer width sync');
}
exports.name = 'codex-style';
exports.inject = ['slots', 'theme'];
exports.apply = apply;
