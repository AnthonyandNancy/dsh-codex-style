// 保留官方 sidebar/settings/composer 的所有者；导航在 shell.overlay 独立挂载。
// 二级侧栏复用同一内容与真实动作；收起态只改变呈现方式，不导航或展开宿主列。
const DEFAULT_SIDEBAR_WIDTH = 352;
const SIDEBAR_NOTIFICATION_PANEL_ID = 'dsc-sidebar-notifications';
// 「更多」是插件自有 main 面板；与技能页同模式，点击即切换布局页面，
// 历史、右侧内容与轨道高亮全部由 activePanelId 推导，不再使用侧栏局部状态。
const MORE_PANEL_ID = 'codex-style-more';
// 固定扩展项与「更多」共用轨道的 36px 图标和 4px 间距。
const EXTENSION_RAIL_ROW_HEIGHT = 36;
const EXTENSION_RAIL_ROW_GAP = 4;
function extensionNavigationHeight(count) {
  return count > 0
    ? count * EXTENSION_RAIL_ROW_HEIGHT + (count - 1) * EXTENSION_RAIL_ROW_GAP
    : 0;
}

// root store handle.create() 返回 AppFrame 已持有的布局实例。
// 只替换启动/重开时的原生 280px 默认值；网格、分隔条及手动宽度仍归宿主。
function initializeSidebarWidth(ctx) {
  const entry = ctx.slots.entriesOfSlot('root')[0];
  const store = entry?.store?.create();
  if (!store?.actions?.setSidebar || !store.getSnapshot().layoutInfo) {
    console.warn('codex-style: 当前 root 未提供已核实的侧栏宽度动作');
    return;
  }
  let previous = store.getSnapshot().layoutInfo.sidebar;
  let owned = false;
  const sync = initial => {
    const width = store.getSnapshot().layoutInfo.sidebar;
    const reopening = previous === 0 && width === 280;
    if (width !== previous) owned = false;
    previous = width;
    if (width !== 280 || (!initial && !reopening)) return;
    // 先更新本地记录，避免 setSidebar 的同步通知被误认为用户拖动。
    previous = DEFAULT_SIDEBAR_WIDTH;
    owned = true;
    store.actions.setSidebar(DEFAULT_SIDEBAR_WIDTH);
  };
  const unsubscribe = store.subscribe(() => sync(false));
  sync(true);
  return () => {
    // 卸载时只恢复本次仍在生效的默认值；保留用户后续拖动值和 0px 收起态。
    unsubscribe();
    if (owned && store.getSnapshot().layoutInfo.sidebar === DEFAULT_SIDEBAR_WIDTH) store.actions.setSidebar(280);
  };
}

function PrototypeIcon({ name, className = '' }) {
  return h('span', { className: 'dsc-proto-icon ' + className, 'aria-hidden': true, dangerouslySetInnerHTML: { __html: PROTOTYPE_ICONS[name] } });
}
function useSlotVersion(ctx, names) {
  const axis = names.join('|');
  const subscribe = useCallback(listener => {
    const disposers = names.map(name => ctx.slots.subscribe(name, listener));
    return () => disposers.forEach(dispose => dispose());
  }, [ctx, axis]);
  const snapshot = useCallback(() => names.map(name => ctx.slots.getVersion(name)).join(':'), [ctx, axis]);
  return useSyncExternalStore(subscribe, snapshot, snapshot);
}
function usePanelDirectory(ctx) {
  const version = useSlotVersion(ctx, ['main', 'sidebar.panellist']);
  const locale = useSource(ctx.locale);
  return useMemo(() => {
    const mains = new Set(ctx.slots.entriesOfSlot('main').map(entry => entry.options.key));
    return ctx.slots.entriesOfSlot('sidebar.panellist').map(({ options }) => ({
      id: options.id, order: options.order ?? 0,
      label: (typeof options.label === 'function' ? options.label() : options.label) ?? options.id,
      available: mains.has(options.id)
    })).sort((a, b) => a.order - b.order);
  }, [ctx, version, locale]);
}
// 导航分类只由当前 main 面板决定；「更多」注册为真实面板后与其他页面同源。
function navigationCategoryOf(panel) {
  const activePanelId = panel === null || panel === undefined || panel.activePanelId === undefined ? null : panel.activePanelId;
  if (activePanelId === MORE_PANEL_ID) return 'more';
  if (activePanelId === null) return 'home';
  if (activePanelId === 'plugins') return 'plugins';
  if (activePanelId === SKILLS_PANEL_ID) return 'skills';
  if (activePanelId === 'schedules') return 'tasks';
  return 'extension';
}
// 侧栏二级区域：第三方页沿用最近的常规区域；「更多」只在它自己的页面显示，
// 从「更多」后退到第三方页时不残留「更多」菜单。
function sidebarSectionOf(category, last, hasMore) {
  if (category !== 'extension' && category !== 'more') last.current = category;
  return category === 'more' && hasMore ? 'more' : last.current;
}
function useNavigationDirectory(ctx, sidebar) {
  const panel = useSource(ctx.layout.panelInfo);
  const panels = usePanelDirectory(ctx);
  const pins = useSource(sidebar.pins.store);
  const moreVersion = useSlotVersion(ctx, ['sidebar.panellist.actions']);
  const entryActions = useMemo(() => ctx.slots.entriesOfSlot('sidebar.panellist.actions'), [ctx, moreVersion]);
  const hasMore = entryActions.some(entry => entry.options.id === 'entry-customization');
  const hasEntryActions = entryActions.length > 0;
  // 官方分组只按已核实的 main id 识别；社区入口的名称不能决定它属于自定义。
  const pluginRows = panels.filter(row => row.available && row.id === 'plugins').concat([{ id: SKILLS_PANEL_ID, order: 90, label: '技能', available: true }]);
  const taskRows = panels.filter(row => row.available && row.id === 'schedules');
  // 目录继续保留所有页面；只有轨道可见性跟随宿主的同一份固定状态。
  const pinnedTaskRows = taskRows.filter(row => !pins.available || !hasEntryActions || !pins.unpinned.includes(row.id));
  const moreRows = pins.available ? panels.filter(row => row.available && row.id !== 'plugins').map(row => ({ ...row, pinned: !pins.unpinned.includes(row.id) })) : [];
  const category = navigationCategoryOf(panel);
  return { panel, panels, pluginRows, taskRows, pinnedTaskRows, moreRows, pins, category, hasMore, hasEntryActions };
}

// 右键与 Shift+F10 共用真实固定动作；普通左键仍由原生页面按钮处理。
function openSidebarPinContext(event, sidebar, row, anchor) {
  if (!row || !sidebar.pins.canPin(row.id)) return false;
  event.preventDefault();
  event.stopPropagation();
  sidebar.hide();
  sidebar.pinMenu.open({ id: row.id, label: row.label, anchor, ...(event.type === 'contextmenu' ? { x: event.clientX, y: event.clientY } : {}) });
  return true;
}

// 原 sidebar entry 拥有 panellist 的 renderSlot 授权。保留原按钮、图标及注入，
// 仅以公开 slot 锚点定位原 nav，给第三方行添加可释放标记并用 CSS 呈现在轨道中。
// 不复制 component、不借用私有 renderer、不搬移 React 所拥有的 DOM。
function useNativeExtensionNavigation(sidebar, target, panels, pins, hasMore, hasEntryActions) {
  useLayoutEffect(() => {
    const host = document.querySelector('[data-slot="sidebar"]');
    if (!host || !target.current) return;
    const attributes = new Map();
    const properties = new Map();
    let nav;
    let frame;
    let buttonRows = new Map();
    const mark = (node, name, value) => {
      let saved = attributes.get(node);
      if (!saved) attributes.set(node, saved = new Map());
      if (!saved.has(name)) saved.set(name, node.getAttribute(name));
      if (value === null) node.removeAttribute(name);
      else if (node.getAttribute(name) !== value) node.setAttribute(name, value);
    };
    const property = (node, name, value) => {
      let saved = properties.get(node);
      if (!saved) properties.set(node, saved = new Map());
      if (!saved.has(name)) saved.set(name, [node.style.getPropertyValue(name), node.style.getPropertyPriority(name)]);
      node.style.setProperty(name, value);
    };
    const hidePreview = () => sidebar.hide();
    const followNative = () => sidebar.hide();
    const contextMenu = event => {
      const button = event.target.closest?.('button[data-dsc-extension-row]');
      if (button && hasMore) openSidebarPinContext(event, sidebar, buttonRows.get(button), button);
    };
    const contextKey = event => {
      if (event.key !== 'F10' || !event.shiftKey) return;
      contextMenu(event);
    };
    const detach = () => {
      nav?.removeEventListener('pointerenter', hidePreview);
      nav?.removeEventListener('focusin', hidePreview);
      nav?.removeEventListener('click', followNative, true);
      nav?.removeEventListener('contextmenu', contextMenu);
      nav?.removeEventListener('keydown', contextKey);
    };
    const restore = (disconnectedOnly) => {
      for (const [node, saved] of attributes) {
        if (disconnectedOnly && node.isConnected) continue;
        for (const [name, value] of saved) {
          if (value === null) node.removeAttribute(name); else node.setAttribute(name, value);
        }
        attributes.delete(node);
        buttonRows.delete(node);
      }
      for (const [node, saved] of properties) {
        if (disconnectedOnly && node.isConnected) continue;
        for (const [name, [value, priority]] of saved) {
          if (value) node.style.setProperty(name, value, priority); else node.style.removeProperty(name);
        }
        properties.delete(node);
      }
    };
    const sync = () => {
      frame = undefined;
      // 收起侧栏会替换原生标签和固定按钮；只保留仍挂载节点的还原记录。
      restore(true);
      if (nav && !nav.isConnected) { detach(); nav = undefined; }
      const glyphs = [...host.querySelectorAll('[data-slot="sidebar.panellist"]')];
      const buttons = glyphs.map(glyph => glyph.closest('button'));
      // rc.3 按相同目录顺序过滤未固定项；全段数量和标签相符时按索引对应，
      // 避免两个同名插件在另一项取消固定后被误认成同一个页面。
      const visiblePanels = pins.available && hasEntryActions ? panels.filter(row => row.id === 'plugins' || !pins.unpinned.includes(row.id)) : panels;
      const aligned = buttons.length === visiblePanels.length && buttons.every((button, i) => button && visiblePanels[i]?.label === button.getAttribute('aria-label'));
      const rows = buttons.map((button, i) => {
        if (!button) return null;
        const label = button.getAttribute('aria-label');
        if (aligned) return visiblePanels[i];
        const retained = visiblePanels.find(row => row.id === button.getAttribute('data-dsc-extension-row') && row.label === label);
        if (retained) return retained;
        const matches = visiblePanels.filter(row => row.label === label);
        return matches.length === 1 ? matches[0] : null;
      });
      // 同名或提交时序不同的行保留原生入口，不让单行识别失败隐藏整个导航。
      if (!buttons.length) {
        property(target.current, '--dsc-extension-content-height', '0px');
        mark(target.current, 'data-dsc-extension-empty', '');
        return;
      }
      if (buttons.some(button => !button)) return;
      const extensionRows = rows.map(row =>
        !row || (row.available && row.id !== 'plugins' && row.id !== 'schedules')
      );
      const extensionCount = extensionRows.filter(Boolean).length;
      property(
        target.current,
        '--dsc-extension-content-height',
        extensionNavigationHeight(extensionCount) + 'px'
      );
      mark(
        target.current,
        'data-dsc-extension-empty',
        extensionCount === 0 ? '' : null
      );
      const nextNav = buttons[0].closest('nav');
      if (!nextNav || buttons.some(button => button.closest('nav') !== nextNav)) return;
      if (nextNav !== nav) {
        detach();
        nav = nextNav;
        nav.addEventListener('pointerenter', hidePreview);
        nav.addEventListener('focusin', hidePreview);
        nav.addEventListener('click', followNative, true);
        nav.addEventListener('contextmenu', contextMenu);
        nav.addEventListener('keydown', contextKey);
      }
      mark(nav, 'data-dsc-extension-nav', '');
      buttonRows = new Map();
      buttons.forEach((button, i) => {
        const row = rows[i];
        const extension = extensionRows[i];
        // 新版主按钮和取消固定按钮是同一 panelEntry 的兄弟；以 nav 的直接子行
        // 为呈现单位，避免只缩主按钮后，原生 pin 仍压在图标中心。
        let entry = button;
        while (entry.parentElement && entry.parentElement !== nav) entry = entry.parentElement;
        if (entry.parentElement !== nav) entry = button;
        mark(entry, 'data-dsc-extension-entry', '');
        mark(entry, 'data-dsc-extension-hidden', extension ? null : '');
        mark(button, 'data-dsc-extension-row', row?.id ?? '');
        mark(button, 'data-dsc-extension-hidden', extension ? null : '');
        if (row && extension) buttonRows.set(button, row);
        if (entry !== button) for (const pin of entry.querySelectorAll('button')) {
          if (pin === button) continue;
          mark(pin, 'data-dsc-extension-pin', pins.available && hasMore && row && sidebar.pins.canPin(row.id) ? '' : null);
        }
        if (!extension) return;
        mark(button, 'title', row?.label ?? button.getAttribute('aria-label'));
        const glyph = [...button.children].find(child => child === glyphs[i] || child.contains(glyphs[i])) || glyphs[i].parentElement;
        mark(glyph, 'data-dsc-extension-glyph', '');
        [...button.children].filter(child => child !== glyph).forEach(child => mark(child, 'data-dsc-extension-label', ''));
      });
      // rc.3「更多」由自有导航与二级侧栏呈现；隐藏旧入口，原宿主注册与生命周期继续保留。
      for (const button of nav.querySelectorAll('button[aria-haspopup="menu"]')) {
        if (button.querySelector('[data-slot="sidebar.panellist"]')) continue;
        mark(button, 'data-dsc-extension-hidden', '');
      }
      const box = target.current.getBoundingClientRect();
      property(nav, '--dsc-extension-left', box.left + 'px');
      property(nav, '--dsc-extension-top', box.top + 'px');
      property(nav, '--dsc-extension-width', box.width + 'px');
      property(nav, '--dsc-extension-height', Math.max(0, box.height) + 'px');
    };
    const schedule = () => { if (frame === undefined) frame = requestAnimationFrame(sync); };
    const content = new MutationObserver(schedule);
    content.observe(host, { childList: true, characterData: true, attributes: true, attributeFilter: ['aria-label'], subtree: true });
    const size = new ResizeObserver(schedule);
    size.observe(target.current);
    window.addEventListener('resize', schedule);
    schedule();
    return () => {
      cancelAnimationFrame(frame);
      content.disconnect(); size.disconnect();
      window.removeEventListener('resize', schedule);
      detach();
      restore(false);
    };
  }, [sidebar, target, panels, pins, hasMore, hasEntryActions]);
}

// 导航与二级侧栏共享呈现状态；悬停计时不调用 layout，也不发起模型请求。
function createSidebarPresentation() {
  const store = createSnapshotStore({ collapsed: true, preview: null });
  let opening;
  let closing;
  let commandMenuOpen = false;
  const cancel = () => { clearTimeout(opening); clearTimeout(closing); };
  const hide = () => { cancel(); if (store.getSnapshot().preview !== null) store.set({ ...store.getSnapshot(), preview: null }); };
  const show = category => {
    cancel();
    if (store.getSnapshot().collapsed) store.set({ ...store.getSnapshot(), preview: category });
  };
  return {
    store, hide, show, hold: cancel, dispose: cancel,
    setCommandMenuOpen(open) {
      if (commandMenuOpen === open) return false;
      commandMenuOpen = open;
      if (open) cancel();
      return true;
    },
    setCollapsed(collapsed) {
      if (store.getSnapshot().collapsed === collapsed) return;
      cancel();
      store.set({ ...store.getSnapshot(), collapsed, preview: null });
    },
    enter(category) {
      cancel();
      if (!store.getSnapshot().collapsed || store.getSnapshot().preview === category) return;
      opening = setTimeout(() => show(category), category === 'home' ? 300 : 100);
    },
    leave() {
      cancel();
      // 轨道与浮卡共享延迟收起，打开的命令菜单同时阻止这两个入口。
      if (!commandMenuOpen) closing = setTimeout(hide, 140);
    }
  };
}

// 点击「更多」= 选中插件自有 main 面板；失败只回显错误，不改变当前页面。
function openMorePanel(ctx, sidebar, setError) {
  setError('');
  sidebar.hide();
  try { ctx.layout.selectPanel(MORE_PANEL_ID); } catch (e) { setError(errorText(e)); return false; }
  if (sidebar.store.getSnapshot().collapsed) ctx.layout.toggleSidebar();
  return true;
}

function makeNavigationRail(ctx, sidebar) {
  return function NavigationRail() {
    const { panels, pluginRows, pinnedTaskRows, pins, category, hasMore, hasEntryActions } = useNavigationDirectory(ctx, sidebar);
    const { collapsed, preview } = useSource(sidebar.store);
    const [error, setError] = useState('');
    const extensions = useRef(null);
    useNativeExtensionNavigation(sidebar, extensions, panels, pins, hasMore, hasEntryActions);
    const pick = id => {
      sidebar.hide();
      setError('');
      try { ctx.layout.selectPanel(id); } catch (e) { setError(errorText(e)); }
    };
    const openMore = () => { openMorePanel(ctx, sidebar, setError); };
    const item = (id, name, icon, activeIcon, action, active, pinRow) => {
      const selected = active === true || category === id;
      return h('button', {
        key: id, type: 'button', className: 'dsc-rail__item' + (selected ? ' dsc-rail__item--active' : ''),
        title: collapsed ? undefined : name, 'data-tip': name, 'data-dsc-preview-trigger': id, 'data-preview-enabled': collapsed,
        'aria-label': name, 'aria-current': selected ? 'page' : undefined,
        'aria-haspopup': collapsed ? 'dialog' : undefined, 'aria-expanded': collapsed ? preview === id : undefined,
        'aria-controls': collapsed ? 'dsc-sidebar-card' : undefined,
        onPointerEnter: e => { if (e.pointerType !== 'touch') sidebar.enter(id); }, onPointerLeave: sidebar.leave,
        onFocus: () => sidebar.enter(id), onBlur: sidebar.leave,
        onContextMenu: e => { if (hasMore && pinRow) openSidebarPinContext(e, sidebar, pinRow, e.currentTarget); },
        onKeyDown: e => {
          if (hasMore && pinRow && e.key === 'F10' && e.shiftKey && openSidebarPinContext(e, sidebar, pinRow, e.currentTarget)) return;
          if (e.key === 'Escape') { sidebar.hide(); e.preventDefault(); }
        }, onClick: action
      }, h(PrototypeIcon, { name: selected ? activeIcon : icon, className: 'dsc-site-icon' }));
    };
    return createPortal(h(React.Fragment, null,
      h('nav', { className: 'dsc-ui dsc-rail dsc-independent-rail', 'aria-label': '主导航' },
        item('home', '首页', 'siteHome', 'siteHomeFill', () => pick(null)),
        pinnedTaskRows.length > 0 && item('tasks', '定时任务', 'siteTasks', 'siteTasksFill', () => pick(pinnedTaskRows[0].id), undefined, pinnedTaskRows[0]),
        pluginRows.length > 0 && item('plugins', '自定义', 'sitePlugins', 'sitePlugins', () => pick(pluginRows.some(row => row.id === 'plugins') ? 'plugins' : SKILLS_PANEL_ID), category === 'skills'),
        h('div', {
          ref: extensions,
          className: 'dsc-extension-navigation-anchor' +
            (hasMore ? ' dsc-extension-navigation-anchor--above-more' : ''),
          'aria-hidden': true
        }),
        hasMore && item('more', '更多', 'siteMore', 'siteMore', openMore),
        h('span', { className: 'dsc-rail-hitblock', 'aria-hidden': true })),
      error && h('div', { className: 'dsc-ui dsc-navigation-error' }, h(ErrorLine, { text: error })),
      h(SidebarPinContextMenu, { sidebar })), document.body);
  };
}

// 「更多」main 页面：只是深色空白正文；入口动作全部在左侧二级菜单。
function MoreMain() {
  return h('div', { className: 'dsc-ui dsc-more-page', 'aria-label': '更多' });
}

// 面板无条件注册；侧栏「更多」入口的显示仍由原宿主 entry-customization 判定。
function registerMorePage(ctx) {
  return ctx.slots.inject('main', () => ctx.slots.register({ name: 'main', key: MORE_PANEL_ID }, function MoreMainPage() {
    return h(MoreMain);
  }));
}

const EMPTY_WORKSPACE_VIEW_SOURCE = {
  getSnapshot: () => undefined,
  subscribe: () => () => {}
};

// 读取全部注册项：即使侧栏呈现被本插件覆盖，原生条目仍拥有视图状态。
function workspaceViewStore(ctx) {
  const unavailable = { ready: false, store: undefined };
  try {
    const entry = ctx.slots.entries('sidebar.workspaces').find(entry =>
      entry.locale === 'workspace' &&
      Object.hasOwn(entry.children ?? {}, 'sidebar.workspaces.directoryFlow'));
    if (!entry) return unavailable;
    if (entry.store == null) return { ready: true, store: undefined };
    const store = entry.store.create?.();
    if (typeof store?.getSnapshot !== 'function' || typeof store.subscribe !== 'function') return unavailable;
    return { ready: true, store };
  } catch (_error) {
    return unavailable;
  }
}

function useWorkspaceView(ctx) {
  const version = useSlotVersion(ctx, ['sidebar.workspaces']);
  const { ready, store } = useMemo(() => workspaceViewStore(ctx), [ctx, version]);
  const snapshot = useSource(store ?? EMPTY_WORKSPACE_VIEW_SOURCE);
  return { ready, store, snapshot };
}

function useArchiveVisibility({ ready, store, snapshot }, archiveFallback) {
  const hostCanWrite = typeof store?.actions?.setArchivedFilter === 'function';
  const localMode = useSource(ready && !hostCanWrite ? archiveFallback : EMPTY_WORKSPACE_VIEW_SOURCE);
  const mode = localMode ?? snapshot?.archivedFilter ?? 'default';
  const write = !ready ? undefined
    : hostCanWrite ? mode => store.actions.setArchivedFilter(mode)
    : mode => archiveFallback.set(mode);
  return { mode, write };
}

const SEARCH_CATEGORIES = [['all', '全部'], ['actions', '操作'], ['chats', '聊天'], ['projects', '项目']];
const EMPTY_SEARCH_SHORTCUT_SOURCE = {
  getSnapshot: () => [],
  subscribe: () => () => {}
};

function useFallbackSearchModalLayer(panel, open, close) {
  useLayoutEffect(() => {
    if (!open) return undefined;
    const node = panel.current;
    const doc = node?.ownerDocument;
    if (!doc) return undefined;
    const opener = doc.activeElement;
    const keyDown = event => {
      const current = panel.current;
      if (!current || event.defaultPrevented || !current.contains(event.target)) return;
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        if (!event.repeat) close();
        return;
      }
      if (event.key !== 'Tab') return;
      const items = Array.from(current.querySelectorAll('input, button')).filter(archiveFocusAvailable);
      const first = items[0], last = items.at(-1);
      const active = doc.activeElement;
      if (!first || active === current || active === (event.shiftKey ? first : last)) {
        event.preventDefault();
        ((event.shiftKey ? last : first) || current).focus();
      }
    };
    doc.addEventListener('keydown', keyDown, true);
    return () => {
      doc.removeEventListener('keydown', keyDown, true);
      queueMicrotask(() => {
        if (doc.activeElement === doc.body && opener?.isConnected) opener.focus({ preventScroll: true });
      });
    };
  }, [panel, open, close]);
}

function SidebarSearchWindow({ ctx, id, archivedFilter, archive, onClose, onNavigate }) {
  const panel = useRef(null);
  const input = useRef(null);
  const composing = useRef(false);
  const alive = useRef(true);
  const [query, setQuery] = useState('');
  const [kind, setKind] = useState('all');
  const [activeIndex, setActiveIndex] = useState(0);
  const [error, setError] = useState('');
  const [adding, setAdding] = useState(false);
  const catalog = useSource(ctx.sessions.list);
  const workspaces = useSource(ctx.workspaces.list);
  const shortcutSource = useMemo(() => ctx.shortcuts?.catalog ?? EMPTY_SEARCH_SHORTCUT_SOURCE, [ctx]);
  const shortcuts = useSource(shortcutSource);
  const subscribe = useCallback(fn => archive.confirmation.subscribe(fn), [archive.confirmation]);
  const snapshot = useCallback(() => archive.confirmation.getSnapshot(), [archive.confirmation]);
  const confirmation = useSyncExternalStore(subscribe, snapshot, snapshot);
  const blocked = Boolean(confirmation);
  useEffect(() => {
    alive.current = true;
    return () => { alive.current = false; };
  }, []);
  const close = useCallback(() => {
    const node = panel.current;
    if (blocked || !node || hasBlockingWindow(node.ownerDocument, node)) return;
    onClose?.();
  }, [blocked, onClose]);
  const useHostModal = typeof useModalLayer === 'function';
  const useSearchModal = useHostModal ? useModalLayer : useFallbackSearchModalLayer;
  useSearchModal(panel, !blocked, close);
  useLayoutEffect(() => {
    if (!blocked) input.current?.focus({ preventScroll: true });
  }, [blocked]);
  const projection = useMemo(
    () => searchWindowProjection(catalog, workspaces, archivedFilter, query),
    [catalog, workspaces, archivedFilter, query]
  );
  const searchText = query.trim().toLowerCase();
  const shortcutOf = commandId => shortcuts.find(item => item.id === commandId);
  const run = async action => {
    setError('');
    try {
      await action();
    } catch (reason) {
      if (alive.current) setError(errorText(reason));
    }
  };
  const startChat = () => run(async () => {
    await ctx.uiWorkspace.startSession();
    if (alive.current) onNavigate?.();
  });
  const openFolder = async () => {
    if (adding) return;
    setAdding(true);
    await run(async () => {
      const picked = await ctx.uiWorkspace.pickDirectory();
      if (!alive.current || !picked) return;
      const path = typeof picked === 'string' ? picked : picked.path;
      if (!path) return;
      const created = await ctx.workspaces.create({ path });
      await ctx.uiWorkspace.openWorkspace(created.workspaceId);
      if (alive.current) onNavigate?.();
    });
    if (alive.current) setAdding(false);
  };
  const openSession = item => run(async () => {
    const latest = ctx.sessions.list.getSnapshot();
    if (!latest.byId[item.sessionId]) throw new Error('目标会话已不存在');
    if (ctx.workspaces.list.getSnapshot().archivedSessionIds.includes(item.sessionId)) {
      await ctx.uiWorkspace.unarchiveSession(item.sessionId);
    } else {
      ctx.uiWorkspace.openSession(item.sessionId);
    }
    if (alive.current) onNavigate?.();
  });
  const openProject = item => run(async () => {
    await ctx.uiWorkspace.openWorkspace(item.workspaceId);
    if (alive.current) onNavigate?.();
  });
  const activate = item => {
    if (!item || item.disabled) return;
    if (item.type === 'action') item.run();
    else if (item.type === 'session') openSession(item);
    else openProject(item);
  };
  const actionItems = (kind === 'all' || kind === 'actions')
    ? [
      {
        key: 'action:new-chat', type: 'action', actionId: 'new-chat', title: '新聊天',
        icon: 'pencil', shortcut: shortcutOf('session.new'), run: startChat, disabled: false
      },
      {
        key: 'action:open-folder', type: 'action', actionId: 'open-folder', title: '打开文件夹',
        icon: 'folder', shortcut: shortcutOf('workspace.add'), run: openFolder, disabled: adding
      }
    ].filter(item => !searchText || item.title.toLowerCase().includes(searchText))
    : [];
  const chatItems = (kind === 'all' || kind === 'chats')
    ? projection.sessions.map(item => ({
      key: 'session:' + item.sessionId, type: 'session', ...item
    })) : [];
  const projectItems = (kind === 'all' || kind === 'projects')
    ? projection.projects.map(item => ({
      key: 'project:' + item.workspaceId, type: 'project', ...item
    })) : [];
  const groups = [];
  const items = [];
  const addGroup = (key, title, rows) => {
    if (!rows.length) return;
    const start = items.length;
    const indexed = rows.map((item, offset) => ({ ...item, index: start + offset }));
    items.push(...indexed);
    groups.push({ key, title, items: indexed });
  };
  addGroup('actions', '快捷操作', actionItems);
  addGroup('chats', '聊天', chatItems);
  addGroup('projects', searchText ? '项目' : '最近项目', projectItems);
  const activeItem = items[activeIndex];
  const activeDescendant = activeItem ? `${id}-option-${activeItem.index}` : undefined;
  useEffect(() => {
    setActiveIndex(current => items.length === 0 ? 0 : Math.min(current, items.length - 1));
  }, [items.length]);
  useEffect(() => {
    const current = items[activeIndex];
    if (!current) return;
    panel.current?.querySelector(`[data-dsc-search-index="${activeIndex}"]`)?.scrollIntoView({ block: 'nearest' });
  }, [activeIndex, items[activeIndex]?.key]);
  const changeQuery = value => {
    setQuery(value);
    setActiveIndex(0);
    setError('');
  };
  const changeKind = value => {
    setKind(value);
    setActiveIndex(0);
    input.current?.focus({ preventScroll: true });
  };
  const inputKeyDown = event => {
    const native = event.nativeEvent || event;
    if (event.defaultPrevented || composing.current || native.isComposing || native.keyCode === 229) return;
    if (!items.length) return;
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      setActiveIndex(current => (current + (event.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length);
      return;
    }
    if (event.key !== 'Enter' || event.repeat) return;
    event.preventDefault();
    activate(items[activeIndex]);
  };
  const renderRow = item => {
    const rowAttrs = item.type === 'action'
      ? { 'data-dsc-search-action': item.actionId }
      : item.type === 'session'
        ? { 'data-dsc-search-session': item.sessionId }
        : { 'data-dsc-search-project': item.workspaceId };
    return h('div', {
      key: item.key,
      id: `${id}-option-${item.index}`,
      role: 'option',
      tabIndex: -1,
      'aria-selected': String(item.index === activeIndex),
      'aria-disabled': item.disabled ? 'true' : undefined,
      'aria-keyshortcuts': item.shortcut?.aria,
      className: 'dsc-search-row' + (item.disabled ? ' is-disabled' : '') + (item.archived ? ' is-archived' : ''),
      'data-dsc-search-index': item.index,
      ...rowAttrs,
      onPointerEnter: () => setActiveIndex(item.index),
      onClick: () => activate(item)
    },
      h('span', { className: 'dsc-search-row-icon', 'aria-hidden': true },
        item.type === 'project'
          ? h(PrototypeIcon, { name: 'siteFolder', className: 'dsc-site-icon' })
          : h(Icon, { name: item.type === 'action' ? item.icon : 'chat', size: 16 })),
      h('span', { className: 'dsc-search-row-title' }, item.title),
      item.type === 'action'
        ? item.shortcut?.keys?.length && h('kbd', { className: 'dsc-search-shortcut', 'aria-hidden': true }, item.shortcut.keys.join(''))
        : h('span', { className: 'dsc-search-row-meta' },
          item.type === 'project'
            ? item.path
            : [item.archived ? '已归档' : '', item.workspaceTitle || '未分组'].filter(Boolean).join(' · ')));
  };
  const overlay = h('div', {
    className: 'dsc-ui dsc-modal dsc-search-overlay', 'data-dsc-search-overlay': ''
  },
    h('div', {
      className: 'dsc-modal__mask', 'aria-hidden': true,
      onMouseDown: event => event.preventDefault(), onClick: close
    }),
    h('div', {
      ref: panel, id, tabIndex: -1,
      className: 'dsc-modal__panel dsc-search-dialog', role: 'dialog',
      'aria-modal': blocked ? undefined : true,
      'aria-labelledby': id + '-title', 'aria-describedby': id + '-description'
    },
      h('h2', { id: id + '-title', className: 'dsc-search-sr-only' }, '搜索对话与项目'),
      h('p', { id: id + '-description', className: 'dsc-search-sr-only' },
        '搜索会话标题、首个关联项目或项目名称，可选择新聊天或打开文件夹。'),
      h('div', { className: 'dsc-search-input-row' },
        h('input', {
          ref: input, type: 'text', value: query,
          'data-dsc-search-input': '', 'data-modal-autofocus': '',
          role: 'combobox', 'aria-label': '搜索标题或项目',
          'aria-autocomplete': 'list', 'aria-expanded': true,
          'aria-controls': id + '-listbox', 'aria-activedescendant': activeDescendant,
          placeholder: '搜索对话与项目', autoComplete: 'off', spellCheck: false,
          onChange: event => changeQuery(event.target.value),
          onKeyDown: inputKeyDown,
          ...windowFormComposition(composing)
        })),
      h(ErrorLine, { text: error || (catalog.error && errorText(catalog.error)) || (workspaces.error && errorText(workspaces.error)) }),
      h('div', {
        id: id + '-listbox', className: 'dsc-search-list',
        role: 'listbox', 'aria-label': '搜索结果', 'data-dsc-search-results': ''
      },
        catalog.phase !== 'ready' && items.length === 0
          ? h('div', { className: 'dsc-search-empty', role: 'status' }, '正在加载会话…')
          : items.length === 0
            ? h('div', { className: 'dsc-search-empty', role: 'status' }, '没有匹配的对话或项目')
            : groups.map(group => h('section', {
              key: group.key, className: 'dsc-search-group',
              role: 'group', 'aria-label': group.title, 'data-dsc-search-section': group.key
            },
              h('div', { className: 'dsc-search-group-title', 'aria-hidden': true }, group.title),
              group.items.map(renderRow)))),
      h('div', { className: 'dsc-search-categories', role: 'group', 'aria-label': '搜索分类' },
        SEARCH_CATEGORIES.map(([value, title]) => h('button', {
          key: value, type: 'button', 'aria-pressed': String(value === kind),
          onClick: () => changeKind(value)
        }, title)))));
  return typeof document !== 'undefined' && document?.body && typeof createPortal === 'function'
    ? createPortal(overlay, document.body)
    : overlay;
}

const EMPTY_UNREAD_SOURCE = { getSnapshot: () => 0, subscribe: () => () => {} };
const notificationUnreadCount = snapshot =>
  Array.isArray(snapshot?.items) ? snapshot.items.reduce((count, item) => count + (item.read ? 0 : 1), 0) : 0;

function NotificationPanelSeat({ source, store, ...props }) {
  const snapshot = useSource(store);
  return h(NotificationPanel, { ...props, source, snapshot });
}

// 手动排序使用完整项目顺序，包括空项目、未展开的行和归档成员。
function reuseActiveOrders(previous, next) {
  if (previous == null) return next;
  const ids = Object.keys(next), before = Object.keys(previous);
  if (ids.length !== before.length) return next;
  for (let i = 0; i < ids.length; i++) {
    const key = ids[i];
    if (key !== before[i]) return next;
    const a = previous[key], b = next[key];
    if (a.length !== b.length) return next;
    for (let j = 0; j < a.length; j++) if (a[j] !== b[j]) return next;
  }
  return previous;
}

function makeSidebarChrome(ctx, sidebar, archive, archiveFallback, notifications) {
  const completions = createSessionCompletionTracker(ctx);
  ctx.effect(() => completions.start(), 'codex-style: unread session completions');
  ctx.effect(() => registerMorePage(ctx), 'codex-style: more page');
  // 预览的 Remote 命名空间可晚于侧栏就绪，不让它阻塞收件箱或其他侧栏功能。
  if (notifications) ctx.inject(['remote', 'remote.session'], scope =>
    scope.effect(() => notifications.startHistory(scope), 'codex-style: notification preview history'));
  const Tree = makeWorkspaceTree(ctx, completions.store, archive);
  return function SidebarChrome({ renderFactorySlot, useRemoteAccess } = {}) {
    const { panel, pluginRows, taskRows, moreRows, category: selectedCategory, hasMore } = useNavigationDirectory(ctx, sidebar);
    const { collapsed, preview } = useSource(sidebar.store);
    const workspaceView = useWorkspaceView(ctx);
    const { store: view, snapshot: viewState } = workspaceView;
    const { mode: archivedFilter } = useArchiveVisibility(workspaceView, archiveFallback);
    const canUseViewMenu = typeof view?.actions?.setGroupBy === 'function' && typeof view.actions.setOrderBy === 'function';
    const [searchOpen, setSearchOpen] = useState(false);
    const searchWindowId = 'dsc-sidebar-search-window';
    const [notificationOpen, setNotificationOpen] = useState(false);
    const canReadNotificationHistory = useRemoteAccess?.('session/events') !== false;
    const unreadCount = useSource(useMemo(
      () => notifications ? createDerivedSource(notifications.store, notificationUnreadCount) : EMPTY_UNREAD_SOURCE,
      [notifications]
    ));
    const notificationAnchor = useRef(null);
    const notificationPanel = useRef(null);
    const notificationArchive = useRef(null);
    const notificationWorkspaceRequests = useRef(new Set());
    const closeNotifications = useCallback(() => setNotificationOpen(false), []);
    const handoffNotificationArchive = useCallback(request => {
      notificationArchive.current = request;
      sidebar.hold();
      closeNotifications();
    }, [closeNotifications]);
    const [error, setError] = useState('');
    const [geometry, setGeometry] = useState(null);
    const marker = useRef(null);
    const insidePointer = useRef(null);
    const insideFocus = useRef(null);
    const shellElement = useRef(null);
    const lastWidth = useRef(DEFAULT_SIDEBAR_WIDTH);
    const lastSection = useRef('home');
    const section = sidebarSectionOf(selectedCategory, lastSection, hasMore);
    const presentation = useRef({ category: section, mode: 'docked' });
    const searchAnchor = useRef(null);
    const viewAnchor = useRef(null);
    const viewRootPanel = useRef(null);
    const viewChildPanel = useRef(null);
    const viewOrganizeAnchor = useRef(null);
    const viewOrderAnchor = useRef(null);
    const restoreViewFocus = useRef(false);
    const [viewMenu, setViewMenu] = useState(null);
    const initialActiveOrders = useRef({}).current;
    const [activeOrders, setActiveOrders] = useState(initialActiveOrders);
    useLayoutEffect(() => {
      const column = marker.current?.closest('[data-slot="sidebar"]')?.parentElement;
      const frame = column?.parentElement;
      if (!column || !frame) return;
      const measure = () => {
        const isCollapsed = frame.hasAttribute('data-sidebar-collapsed');
        const box = column.getBoundingClientRect();
        const targetWidth = parseFloat(getComputedStyle(frame).getPropertyValue('--dsh-windows-sidebar-width')) || box.width;
        if (!isCollapsed && targetWidth >= 264) lastWidth.current = targetWidth;
        // 退场仍保留完整内容宽度；不让宿主收起的 0px 列裁掉淡出过程。
        setGeometry({ left: box.left, top: box.top, height: box.height, width: lastWidth.current });
        sidebar.setCollapsed(isCollapsed);
      };
      measure();
      const size = new ResizeObserver(measure);
      size.observe(column);
      const state = new MutationObserver(measure);
      state.observe(frame, { attributes: true, attributeFilter: ['data-sidebar-collapsed'] });
      window.addEventListener('resize', measure);
      return () => { size.disconnect(); state.disconnect(); window.removeEventListener('resize', measure); };
    }, []);
    // 第三方直接打开原 main，保留最近的二级区域，不给它再造一层目录。
    const visibleCategory = collapsed ? preview : section;
    const shown = geometry !== null && visibleCategory !== null;
    if (shown) presentation.current = { category: visibleCategory, mode: collapsed ? 'floating' : 'docked' };
    const { category, mode } = presentation.current;
    const searchVisible = searchOpen && shown && category === 'home';
    useLayoutEffect(() => { if (searchVisible) sidebar.hold(); }, [searchVisible, sidebar]);
    // 浮卡及其两个独立 portal 属于同一次菜单会话。
    const viewMenuOpen = !!viewMenu && canUseViewMenu && shown && category === 'home';
    useEffect(() => { if (!canUseViewMenu || !shown || category !== 'home') setViewMenu(null); }, [canUseViewMenu, shown, category]);
    useLayoutEffect(() => {
      if (viewMenuOpen) { sidebar.hold(); return; }
      if (!restoreViewFocus.current) return;
      restoreViewFocus.current = false;
      // 分组切换会重挂工具栏；等 ref 指向新按钮再回焦。
      if (shown && category === 'home') viewAnchor.current?.focus({ preventScroll: true });
    }, [viewMenuOpen, shown, category]);
    const inboxOpen = Boolean(notifications && notificationOpen && shown && category === 'home');
    useLayoutEffect(() => { if (inboxOpen) sidebar.hold(); }, [inboxOpen]);
    useEffect(() => { if (!shown || category !== 'home') closeNotifications(); }, [shown, category, closeNotifications]);
    useEffect(closeNotifications, [selectedCategory, closeNotifications]);
    const ownsNotificationArchive = useCallback(
      () => notificationArchive.current && archive.isPending(notificationArchive.current), [archive]);
    const onCommandMenuOpenChange = useCallback(open => {
      if (!sidebar.setCommandMenuOpen(open) || open) return;
      // 命令菜单释放后，仍挂载的视图、通知或搜索浮层继续保活。
      if (searchVisible || viewRootPanel.current || notificationPanel.current || ownsNotificationArchive()) return;
      const shell = shellElement.current;
      const { collapsed, preview } = sidebar.store.getSnapshot();
      const focus = document.activeElement;
      // React 的焦点捕获也涵盖菜单交接的编辑/移除对话框。
      if (collapsed && preview && shell && !shell.matches(':hover') &&
          !shell.contains(focus) && insideFocus.current !== focus) sidebar.leave();
    }, [sidebar, ownsNotificationArchive, searchVisible]);
    const leaveShell = () => {
      if (!searchVisible && !viewMenuOpen && !inboxOpen && !ownsNotificationArchive()) sidebar.leave();
    };
    useEffect(() => {
      const floating = collapsed && Boolean(preview);
      if (searchVisible || (!floating && !inboxOpen)) return;
      const outside = e => {
        if (ownsNotificationArchive()) return;
        if (viewMenuOpen && isInsideMenuTarget(e.target, viewRootPanel, [viewChildPanel, viewAnchor])) return;
        if (inboxOpen && isInsideMenuTarget(e.target, notificationPanel, [notificationAnchor])) return;
        // React 的 capture 会沿 portal 祖先传播，项目菜单/详情卡也属于侧栏。
        if (insidePointer.current !== e && !e.target.closest?.('[data-dsc-preview-trigger]')) sidebar.hide();
      };
      const blur = () => { closeNotifications(); if (floating) sidebar.hide(); };
      const escape = e => {
        if (e.key === 'Escape' && !e.defaultPrevented && !ownsNotificationArchive()) { sidebar.hide(); e.preventDefault(); }
      };
      if (floating) {
        document.addEventListener('pointerdown', outside);
        document.addEventListener('keydown', escape);
      }
      window.addEventListener('blur', blur);
      return () => { document.removeEventListener('pointerdown', outside); document.removeEventListener('keydown', escape); window.removeEventListener('blur', blur); };
    }, [collapsed, preview, viewMenuOpen, inboxOpen, closeNotifications, ownsNotificationArchive, searchVisible]);
    const run = async action => { setError(''); try { await action(); } catch (e) { setError(errorText(e)); } };
    const pick = id => run(() => { ctx.layout.selectPanel(id); sidebar.hide(); });
    const moreAction = action => run(() => {
      action();
      sidebar.hide();
    });
    const clearSearch = () => setSearchOpen(false);
    const closeView = () => setViewMenu(null);
    const openSearch = () => {
      closeNotifications(); closeView();
      if (collapsed) sidebar.show('home');
      else if (category !== 'home') pick(null);
      setSearchOpen(true);
    };
    useEffect(() => {
      if (!searchOpen || !shown || category === 'home') return;
      setSearchOpen(false);
    }, [searchOpen, shown, category]);
    const onTreeNavigate = () => sidebar.hide();
    const toggleNotifications = () => {
      clearSearch(); closeView();
      if (!inboxOpen) sidebar.hold();
      setNotificationOpen(!inboxOpen);
    };
    const toggleView = () => {
      closeNotifications(); clearSearch();
      setViewMenu(current => current === null ? 'root' : null);
    };
    const applyView = action => {
      restoreViewFocus.current = true;
      closeView();
      run(action);
    };
    const receiveActiveOrders = useCallback(orders => {
      setActiveOrders(previous => previous === initialActiveOrders ? orders : reuseActiveOrders(previous, orders));
    }, [initialActiveOrders]);
    const viewMenuPanel = (() => {
      if (!viewMenuOpen) return null;
      const viewGlyph = name => h('svg', { width: 16, height: 16, 'aria-hidden': true },
        h('use', { href: '#dsw-icon-' + name + '-outline-regular' }));
      const childOpen = viewMenu === 'organize' || viewMenu === 'order';
      const root = h(Popover, {
        anchor: viewAnchor,
        onClose: closeView,
        label: '视图选项',
        width: 182,
        placement: 'bottom-start',
        gap: 6,
        localKeys: true,
        className: 'dsc-view-menu',
        panelRef: viewRootPanel,
        extraRoots: childOpen ? [viewChildPanel] : []
      },
        h('button', {
          ref: viewOrganizeAnchor,
          type: 'button',
          className: 'dsc-view-option',
          role: 'menuitem',
          'aria-haspopup': 'menu',
          'aria-expanded': viewMenu === 'organize',
          onClick: () => setViewMenu('organize')
        }, h(PrototypeIcon, { name: 'siteSidebar', className: 'dsc-site-icon' }), h('span', { className: 'dsc-view-option-label' }, '整理侧边栏'), h(PrototypeIcon, { name: 'siteChevronRight', className: 'dsc-site-icon' })),
        h('button', {
          ref: viewOrderAnchor,
          type: 'button',
          className: 'dsc-view-option',
          role: 'menuitem',
          'aria-haspopup': 'menu',
          'aria-expanded': viewMenu === 'order',
          onClick: () => setViewMenu('order')
        }, h(PrototypeIcon, { name: 'siteSort', className: 'dsc-site-icon' }), h('span', { className: 'dsc-view-option-label' }, '聊天排序方式'), h(PrototypeIcon, { name: 'siteChevronRight', className: 'dsc-site-icon' })));
      const childAnchor = viewMenu === 'organize' ? viewOrganizeAnchor : viewOrderAnchor;
      const closeChild = () => setViewMenu('root');
      const child = !childOpen ? null : viewMenu === 'organize'
        ? h(Popover, {
          key: viewMenu,
          anchor: childAnchor,
          onClose: closeView,
          onEscape: closeChild,
          label: '整理侧边栏',
          width: 182,
          placement: 'right-start',
          gap: 4,
          sideAlignRef: viewRootPanel,
          localKeys: true,
          className: 'dsc-view-menu dsc-view-menu--child',
          panelRef: viewChildPanel,
          extraRoots: [viewRootPanel, viewAnchor]
        },
          h(Option, { title: '分项目显示', leading: h(PrototypeIcon, { name: 'siteFolder', className: 'dsc-site-icon' }), selected: viewState?.groupBy === 'workspace', onClick: () => applyView(() => view.actions.setGroupBy('workspace')) }),
          h(Option, { title: '合并显示', leading: viewGlyph('flat-list'), selected: viewState?.groupBy === 'flat', onClick: () => applyView(() => view.actions.setGroupBy('flat')) }))
        : h(Popover, {
          key: viewMenu,
          anchor: childAnchor,
          onClose: closeView,
          onEscape: closeChild,
          label: '聊天排序方式',
          width: 182,
          placement: 'right-start',
          gap: 4,
          sideAlignRef: viewRootPanel,
          localKeys: true,
          className: 'dsc-view-menu dsc-view-menu--child',
          panelRef: viewChildPanel,
          extraRoots: [viewRootPanel, viewAnchor]
        },
          h(Option, { title: '最近更新', leading: viewGlyph('clock'), selected: viewState?.orderBy === 'updated', onClick: () => applyView(() => view.actions.setOrderBy('updated', {})) }),
          h(Option, { title: '手动排序', leading: viewGlyph('drag-handle'), selected: viewState?.orderBy === 'manual', onClick: () => applyView(() => view.actions.setOrderBy('manual', activeOrders)) }));
      return h(React.Fragment, null, root, child);
    })();
    const pageRows = category === 'tasks' ? taskRows : pluginRows;
    const inset = mode === 'floating' ? 4 : 0;
    const style = geometry ? { left: geometry.left + inset, top: geometry.top + inset, width: Math.min(geometry.width, Math.max(0, window.innerWidth - geometry.left - inset - 8)), height: Math.max(0, geometry.height - inset * 2) } : { visibility: 'hidden' };
    const shell = h('div', {
      ref: node => { shellElement.current = node; if (node) node.inert = !shown; }, id: 'dsc-sidebar-card', className: 'dsc-ui dsc-sidebar-shell', style,
      'data-mode': mode, 'data-section': category, 'data-open': shown, 'aria-hidden': !shown,
      role: mode === 'floating' ? 'dialog' : undefined, 'aria-label': mode === 'floating' ? (category === 'home' ? '首页侧栏' : category === 'tasks' ? '定时任务侧栏' : category === 'more' ? '更多侧栏' : category === 'skills' ? '技能侧栏' : '自定义侧栏') : undefined,
      onPointerEnter: sidebar.hold, onPointerLeave: leaveShell,
      onPointerDownCapture: e => { insidePointer.current = e.nativeEvent; },
      onFocusCapture: e => { insideFocus.current = e.target; sidebar.hold(); }, onBlurCapture: leaveShell,
      onKeyDown: e => { if (collapsed && e.key === 'Escape' && !e.defaultPrevented) { sidebar.hide(); e.preventDefault(); } }
    },
      h('aside', { key: category, className: 'dsc-sidebar', 'aria-label': category === 'home' ? '项目与对话' : category === 'tasks' ? '定时任务' : category === 'more' ? '更多' : category === 'skills' ? '技能' : '自定义' },
        h('div', { className: 'dsc-sidebar__header' }, category === 'home' ? h('div', { className: 'dsc-brand' }, h('img', { className: 'dsc-brand__mark', src: BRAND_MARK, alt: '' }), h('span', { className: 'dsc-brand__wordmark' }, 'deepseek'), h('span', { className: 'dsc-brand__badge' }, 'HARNESS')) : h('strong', { className: 'dsc-section-page-title' }, category === 'tasks' ? '定时任务' : category === 'more' ? '更多' : '自定义'),
          h('div', { className: 'dsc-sidebar__header-actions' },
            category === 'home' && notifications && h('button', {
              type: 'button', ref: notificationAnchor, className: 'dsc-icon-button dsc-notification-trigger',
              title: '通知', 'aria-label': unreadCount ? `通知，${unreadCount} 条未读` : '通知',
              'aria-haspopup': 'dialog', 'aria-expanded': inboxOpen, 'aria-controls': inboxOpen ? SIDEBAR_NOTIFICATION_PANEL_ID : undefined,
              onClick: toggleNotifications
            }, h(PrototypeIcon, { name: 'notificationBell' }),
              unreadCount > 0 && h('span', { className: 'dsc-notification-indicator', 'aria-hidden': true })),
            h('button', {
              type: 'button', ref: searchAnchor, className: 'dsc-icon-button dsc-search-trigger',
              title: '搜索对话与项目', 'aria-label': '搜索对话与项目',
              'aria-haspopup': 'dialog', 'aria-expanded': searchVisible,
              'aria-controls': searchVisible ? searchWindowId : undefined,
              onClick: openSearch
            }, h(Icon, { name: 'search' })))),
        category === 'home' && h('button', { type: 'button', className: 'dsc-new-chat', title: '新聊天', onClick: () => { clearSearch(); run(() => { ctx.uiWorkspace.startSession(); sidebar.hide(); }); } }, h(PrototypeIcon, { name: 'siteNewChat', className: 'dsc-site-icon' }), h('span', null, '新聊天')),
        h(ErrorLine, { text: error }),
        category === 'home' ? h(Tree, {
          tools: false, active: shown, onNavigate: onTreeNavigate, renderFactorySlot, useRemoteAccess, view: viewState, archivedFilter,
          viewAnchor, viewMenuOpen, onToggleViewMenu: canUseViewMenu ? toggleView : undefined,
          onSessionOrder: typeof view?.actions?.setSessionOrder === 'function' ? (workspaceId, order, initialOrders) => view.actions.setSessionOrder(workspaceId, order, initialOrders) : undefined,
          onActiveOrders: receiveActiveOrders, onCommandMenuOpenChange
        }) : category === 'more' ? h('div', { className: 'dsc-secondary-nav' },
          h('p', { className: 'dsc-more-hint' }, '点击名称打开页面，点击图钉管理固定。', h('br'), '也可右键导航图标快捷取消固定。'),
          moreRows.length > 0 && [false, true].map(pinned => {
            const rows = moreRows.filter(row => row.pinned === pinned);
            const label = pinned ? '已固定' : '未固定';
            return h('section', { key: label, className: 'dsc-more-group', 'aria-label': label },
              h('h3', { className: 'dsc-more-group-title' }, label),
              rows.length ? rows.map(row => h('div', { key: row.id, className: 'dsc-more-entry' },
                h('button', { type: 'button', className: 'dsc-secondary-item' + (row.id === panel.activePanelId ? ' is-active' : ''), 'aria-current': row.id === panel.activePanelId ? 'page' : undefined, onClick: () => pick(row.id) }, h(PrototypeIcon, { name: row.id === 'schedules' ? 'tasks' : 'plugins' }), h('span', { className: 'dsc-more-entry-label' }, row.label)),
                h('button', { type: 'button', className: 'dsc-more-pin-button', title: pinned ? '从左侧栏取消固定' : '固定到左侧栏', 'aria-label': pinned ? '取消固定“' + row.label + '”' : '固定“' + row.label + '”到左侧栏', 'aria-pressed': pinned, onClick: () => run(() => sidebar.pins.setPinned(row.id, !pinned)) }, h(Icon, { name: 'pin', size: 16, fill: pinned ? 'currentColor' : 'none' }))))
                : h('p', { className: 'dsc-more-empty' }, pinned ? '暂无已固定项' : '所有导航项均已固定'));
          }),
          h('div', { className: 'dsc-more-separator', role: 'separator' }),
          h('button', { type: 'button', className: 'dsc-secondary-item', onClick: () => moreAction(() => ctx.pluginNavigation.openList()) }, h(PrototypeIcon, { name: 'plugins' }), '浏览更多插件'),
          h('button', { type: 'button', className: 'dsc-secondary-item', onClick: () => moreAction(() => ctx.uiWorkspace.startSession(undefined, { agentPreset: 'cordis', prompt: ctx.locale.bind('entryCustomization')('createPrompt.sidebar'), whenDraftExists: 'append' })) }, h(Icon, { name: 'plus' }), '创建你的插件'))
          : h('div', { className: 'dsc-secondary-nav' }, pageRows.map(row => h('button', { key: row.id, type: 'button', className: 'dsc-secondary-item' + (row.id === panel.activePanelId ? ' is-active' : ''), 'aria-current': row.id === panel.activePanelId ? 'page' : undefined, onClick: () => pick(row.id) }, h(Icon, { name: category === 'tasks' ? 'tasks' : row.id === SKILLS_PANEL_ID ? 'skill' : 'plugins' }), row.label)))));
    return h(React.Fragment, null, h('span', { ref: marker, 'aria-hidden': true }), createPortal(shell, document.body), viewMenuPanel,
      searchVisible && h(SidebarSearchWindow, {
        ctx, id: searchWindowId, archivedFilter, archive, onClose: clearSearch,
        onNavigate: () => { clearSearch(); sidebar.hide(); }
      }),
      inboxOpen && h(NotificationPanelSeat, {
        ctx, source: notifications, store: notifications.store,
        anchor: notificationAnchor, panelRef: notificationPanel,
        id: SIDEBAR_NOTIFICATION_PANEL_ID, onClose: closeNotifications, anchorRevision: geometry,
        canReadHistory: canReadNotificationHistory, archive, onArchiveConfirm: handoffNotificationArchive,
        workspaceRequests: notificationWorkspaceRequests.current
      }));
  };
}

function makeShellChrome(ctx, sidebar) {
  const Navigation = makeNavigationRail(ctx, sidebar);
  const Toggle = makeSidebarToggle(ctx);
  return function ShellChrome() {
    const marker = useRef(null);
    useLayoutEffect(() => {
      // 由公开 overlay/slot 锚点找到它们所属的列，
      // 外壳仅增加插件标记；宽度通过已有布局动作初始化，不改写 grid 或搬移 DOM。
      const overlay = marker.current?.closest('[data-shell-overlay]');
      const frame = overlay?.parentElement;
      if (!frame) return;
      const saved = [];
      const mark = (element, name, value = '') => {
        if (!element) return;
        saved.push([element, name, element.getAttribute(name)]);
        element.setAttribute(name, value);
      };
      // main 插槽外还有 MainPanel；圆角裁剪属于 frame 的直接子列，不能标到内层。
      const columnFor = slot => {
        let element = frame.querySelector(`[data-slot="${slot}"]`);
        while (element && element.parentElement !== frame) element = element.parentElement;
        return element;
      };
      mark(document.body, 'data-dsh-codex-chrome', PLUGIN_VERSION);
      mark(frame, 'data-dsc-frame');
      mark(columnFor('sidebar'), 'data-dsc-sidebar-column');
      mark(columnFor('main'), 'data-dsc-center-column');
      const restoreWidth = initializeSidebarWidth(ctx);
      return () => {
        restoreWidth?.();
        saved.reverse().forEach(([element, name, previous]) => {
          if (previous === null) element.removeAttribute(name); else element.setAttribute(name, previous);
        });
      };
    }, []);
    return h(React.Fragment, null, h('span', { ref: marker, hidden: true }), h(Navigation), h(Toggle));
  };
}

// 此常驻入口不替换 AppFrame，也不修改系统标题栏；collapsed 时仍可重新打开侧栏。
function makeSidebarToggle(ctx) {
  return function SidebarToggle() {
    return createPortal(h('div', { className: 'dsc-ui dsc-window-sidebar-toggle' }, h('button', { type: 'button', className: 'dsc-icon-button', title: '显示或隐藏侧边栏', 'aria-label': '显示或隐藏侧边栏', onClick: () => ctx.layout.toggleSidebar() }, h('svg', { viewBox: '0 0 16 16', width: 16, height: 16, fill: 'none', stroke: 'currentColor', strokeWidth: 1.2, 'aria-hidden': true }, h('rect', { x: 2, y: 3, width: 12, height: 10, rx: 1.5 }), h('path', { d: 'M6 3v10' })))), document.body);
  };
}

// 视图胶囊只按宿主公开锚点工作：行宽和滑块几何都来自真实 DOM 测量，
// 不绑定具体视图 id，也不改宿主的注册、排序、固定/取消固定或选中状态。
// 宿主按 (行宽 - 48) / 120 估算可见视图；这是偏保守的固定预算（真实中文标签约 40-56px）。
// 这里不再用预算反推可见数：行宽放到内容宽，让宿主尽量多渲染；
// 胶囊用 --dsc-view-max-width 收缩到 actions 右侧的真实剩余空间，长标签在胶囊内省略。
const VIEW_MORE_RESERVE = 40; // 更多按钮 24px + 间距 + 胶囊边框/内边距余量
const VIEW_ROW_GAP = 8; // 与左侧 actions 的间距
const VIEW_ROW_MIN_INLINE = 120; // 低于此宽度改为独立一行，避免胶囊被压到不可读
const VIEW_ROW_NARROW = 640; // 与 header.css 的容器查询阈值一致

// 行宽决定宿主渲染几个视图；胶囊最大宽度决定它实际能占多少。
// 两者分开后，宿主不会因为固定 120px 预算把本可放下的视图提前收进四格菜单。
function viewRowPlan({ contentWidth, actionsWidth, narrow, summaryWidth = 0 }) {
  if (!(contentWidth > 0)) return null;
  const used = Number.isFinite(actionsWidth) ? Math.max(0, actionsWidth) : 0;
  const summaryReserve = Number.isFinite(summaryWidth) ? Math.max(0, summaryWidth) : 0;
  const available = Math.max(0, contentWidth - used - VIEW_ROW_GAP - summaryReserve);
  if (narrow || available < VIEW_ROW_MIN_INLINE) {
    return { mode: 'stacked', width: contentWidth, capsule: summaryReserve ? Math.max(0, contentWidth - VIEW_MORE_RESERVE - summaryReserve) : null };
  }
  return {
    mode: 'inline',
    width: contentWidth,
    capsule: Math.max(0, available - VIEW_MORE_RESERVE)
  };
}

// 白色滑块相对 tablist 的 padding box 定位；边框宽度由计算样式提供。
function viewSliderBox({ tabsLeft, tabsBorderLeft, tabLeft, tabWidth }) {
  return { left: Math.max(0, tabLeft - tabsLeft - tabsBorderLeft), width: Math.max(0, tabWidth) };
}

// 可脱离 React 测试的 DOM 呈现器：加可释放标记/变量、写测量行宽与滑块几何。
function createConversationHeaderPresenter({ header, window: win, document: doc, MutationObserver: Mutation, ResizeObserver: Resize }) {
  const view = win || header.ownerDocument?.defaultView || globalThis;
  const documentRef = doc || header.ownerDocument || globalThis.document;
  const MutationClass = Mutation || view.MutationObserver || globalThis.MutationObserver;
  const ResizeClass = Resize || view.ResizeObserver || globalThis.ResizeObserver;
  const attributes = new Map();
  const properties = new Map();
  const observed = new Set();
  let frame = null;
  let disposed = false;
  let activeAttributes = new Set();
  let activeProperties = new Set();
  const getStyle = node => {
    try {
      const owner = node?.ownerDocument?.defaultView;
      const reader = owner?.getComputedStyle || view.getComputedStyle || globalThis.getComputedStyle;
      return reader ? reader(node) : {};
    } catch (_error) {
      return {};
    }
  };
  const requestFrame = typeof view.requestAnimationFrame === 'function' ? fn => view.requestAnimationFrame(fn) : fn => { fn(); return null; };
  const cancelFrame = typeof view.cancelAnimationFrame === 'function' ? id => view.cancelAnimationFrame(id) : () => {};
  const restoreAttributes = (node, saved) => {
    if (!node || typeof node.setAttribute !== 'function') return;
    for (const [name, value] of saved) {
      if (value === null) node.removeAttribute(name); else node.setAttribute(name, value);
    }
  };
  const rememberAttribute = (node, name) => {
    let saved = attributes.get(node);
    if (!saved) attributes.set(node, saved = new Map());
    if (!saved.has(name)) saved.set(name, node.getAttribute(name));
  };
  const mark = (node, name) => {
    if (!node) return;
    activeAttributes.add(node);
    rememberAttribute(node, name);
    if (!node.hasAttribute(name)) node.setAttribute(name, '');
  };
  const unmark = (node, name) => {
    const saved = attributes.get(node);
    if (!saved || !saved.has(name)) return;
    const value = saved.get(name);
    if (node.isConnected !== false) {
      if (value === null) node.removeAttribute(name); else node.setAttribute(name, value);
    }
    saved.delete(name);
    if (saved.size === 0) attributes.delete(node);
  };
  const restoreProperties = (node, saved) => {
    if (!node?.style || typeof node.style.setProperty !== 'function') return;
    for (const [name, [value, priority]] of saved) {
      if (value) node.style.setProperty(name, value, priority); else node.style.removeProperty(name);
    }
  };
  const rememberProperty = (node, name) => {
    let saved = properties.get(node);
    if (!saved) properties.set(node, saved = new Map());
    if (!saved.has(name)) {
      saved.set(name, [node.style.getPropertyValue(name), typeof node.style.getPropertyPriority === 'function' ? node.style.getPropertyPriority(name) : '']);
    }
  };
  // value 为 null 时恢复插件接管前的值；CSS 里用默认值兜底。
  const applyProperty = (node, name, value) => {
    if (!node?.style || typeof node.style.setProperty !== 'function') return;
    activeProperties.add(node);
    rememberProperty(node, name);
    if (value === null || value === undefined) {
      const saved = properties.get(node)?.get(name);
      if (saved && saved[0]) node.style.setProperty(name, saved[0], saved[1]); else node.style.removeProperty(name);
    } else {
      const text = String(value);
      if (node.style.getPropertyValue(name) !== text) node.style.setProperty(name, text);
    }
  };
  // actions 是拉伸的 grid/flex 容器，容器自身宽度不能代表内容占用；
  // 取直接 flex 项（穿透 display:contents 包装层）的最右边缘。
  const usedRight = element => {
    let right = 0;
    const walk = node => {
      for (const child of node?.children || []) {
        if (getStyle(child).display === 'contents') { walk(child); continue; }
        const rect = typeof child.getBoundingClientRect === 'function' ? child.getBoundingClientRect() : null;
        if (rect && rect.width > 0) right = Math.max(right, Number.isFinite(rect.right) ? rect.right : rect.left + rect.width);
      }
    };
    walk(element);
    return right;
  };
  const observe = node => {
    if (!ResizeClass || !node || observed.has(node)) return;
    observed.add(node);
    resizeObserver.observe(node);
  };
  const resizeObserver = ResizeClass ? new ResizeClass(() => schedule()) : null;
  const mutationObserver = MutationClass ? new MutationClass(records => { if (records.length) schedule(); }) : null;
  const prune = () => {
    for (const node of [...observed]) {
      if (node.isConnected === false) {
        resizeObserver?.unobserve?.(node);
        observed.delete(node);
      }
    }
  };
  const schedule = () => {
    if (disposed || frame !== null) return;
    frame = requestFrame(sync);
  };
  const sync = () => {
    frame = null;
    if (disposed) return;
    activeAttributes = new Set();
    activeProperties = new Set();
    const headerRect = typeof header.getBoundingClientRect === 'function' ? header.getBoundingClientRect() : { left: 0, width: 0 };
    const headerStyle = getStyle(header);
    const borderLeft = parseFloat(headerStyle.borderLeftWidth) || 0;
    const paddingLeft = parseFloat(headerStyle.paddingLeft) || 0;
    const paddingRight = parseFloat(headerStyle.paddingRight) || 0;
    const contentLeft = (headerRect.left || 0) + borderLeft + paddingLeft;
    const contentWidth = Math.max(0, (header.clientWidth || headerRect.width || 0) - paddingLeft - paddingRight);
    const corner = header.querySelector('[data-conversation-header-corner]');
    const row = corner?.parentElement;
    const tabs = header.querySelector('[data-conversation-tabs]');
    let actions = null;
    if (row && corner) {
      mark(header, 'data-dsc-conversation-header');
      mark(row, 'data-dsc-header-title-row');
      const navigation = row.querySelector('nav[aria-label]');
      mark(navigation?.parentElement, 'data-dsc-header-title-cluster');
      mark(navigation, 'data-dsc-header-navigation');
      // 末项是当前标题容器；只标记它，祖先面包屑按钮与操作保持原样。
      mark(navigation?.lastElementChild, 'data-dsc-header-title');
      actions = row.querySelector('[data-slot="conversation.session.header.actions"]')?.parentElement;
      mark(actions, 'data-dsc-header-actions');
      mark(row.querySelector('[data-slot="conversation.session.header.utilities"]')?.parentElement, 'data-dsc-header-utilities');
      mark(row.querySelector('[data-slot="conversation.session.header.utilities"] [data-open-target="directory"]')?.parentElement, 'data-dsc-header-open-in-app');
      mark(corner, 'data-dsc-header-corner');
    }
    if (tabs) {
      mark(tabs, 'data-dsc-view-switch');
      // rc.2 的 tablist 本身是行；rc.3 的父行还拥有原生更多视图菜单。
      const tabsRow = tabs.parentElement !== header && tabs.parentElement?.getAttribute('data-slot') !== 'conversation.session.header' ? tabs.parentElement : null;
      mark(tabsRow, 'data-dsc-header-view-row');
      const buttons = [...tabs.querySelectorAll('[role="tab"]')];
      const active = buttons.findIndex(button => button.getAttribute('aria-selected') === 'true');
      for (const [name, value] of [['--dsc-view-count', Math.max(1, buttons.length)], ['--dsc-view-index', Math.max(0, active)], ['--dsc-view-active', active >= 0 ? 1 : 0]]) {
        applyProperty(tabs, name, value);
      }
      // 行宽放到内容宽让宿主尽量多渲染；胶囊用实际剩余空间收缩，避免提前收进四格。
      if (tabsRow) {
        const summary = [...tabsRow.children].find(node => node.hasAttribute('data-dsc-session-summary-trigger'));
        const buttonWidth = summary?.getBoundingClientRect().width || 0;
        const summaryWidth = buttonWidth > 0 ? buttonWidth + (parseFloat(getStyle(tabsRow).columnGap) || 6) : 0;
        const plan = viewRowPlan({
          contentWidth,
          actionsWidth: actions ? Math.max(0, usedRight(actions) - contentLeft) : 0,
          narrow: contentWidth <= VIEW_ROW_NARROW,
          summaryWidth
        });
        observe(summary);
        if (plan?.mode === 'inline') {
          unmark(header, 'data-dsc-header-views-own-row');
          applyProperty(tabsRow, '--dsc-view-row-width', Math.round(plan.width) + 'px');
          applyProperty(tabs, '--dsc-view-max-width', Math.round(plan.capsule) + 'px');
        } else {
          mark(header, 'data-dsc-header-views-own-row');
          applyProperty(tabsRow, '--dsc-view-row-width', null);
          applyProperty(tabs, '--dsc-view-max-width', plan?.capsule == null ? null : Math.round(plan.capsule) + 'px');
        }
      }
      // 白滑块跟随实际选中项；选中项被固定在“更多”菜单时不显示。
      const tabsRect = typeof tabs.getBoundingClientRect === 'function' ? tabs.getBoundingClientRect() : null;
      const tabRect = active >= 0 && typeof buttons[active].getBoundingClientRect === 'function' ? buttons[active].getBoundingClientRect() : null;
      if (tabsRect && tabRect && tabRect.width > 0) {
        const box = viewSliderBox({
          tabsLeft: tabsRect.left,
          tabsBorderLeft: parseFloat(getStyle(tabs).borderLeftWidth) || 0,
          tabLeft: tabRect.left,
          tabWidth: tabRect.width
        });
        applyProperty(tabs, '--dsc-view-left', box.left.toFixed(2) + 'px');
        applyProperty(tabs, '--dsc-view-width', box.width.toFixed(2) + 'px');
      } else {
        applyProperty(tabs, '--dsc-view-left', '0px');
        applyProperty(tabs, '--dsc-view-width', '0px');
      }
      observe(tabs);
    }
    observe(actions);
    prune();
    for (const [element, saved] of [...attributes]) if (!activeAttributes.has(element)) { restoreAttributes(element, saved); attributes.delete(element); }
    for (const [element, saved] of [...properties]) if (!activeProperties.has(element)) { restoreProperties(element, saved); properties.delete(element); }
  };
  sync();
  if (mutationObserver) mutationObserver.observe(header, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['aria-selected'] });
  observe(header);
  view.addEventListener?.('resize', schedule);
  try {
    const ready = documentRef?.fonts?.ready;
    if (ready && typeof ready.then === 'function') ready.then(() => { if (!disposed) schedule(); }).catch(() => {});
  } catch (_error) {}
  return {
    sync,
    dispose() {
      if (disposed) return;
      disposed = true;
      if (frame !== null) { cancelFrame(frame); frame = null; }
      mutationObserver?.disconnect();
      resizeObserver?.disconnect();
      view.removeEventListener?.('resize', schedule);
      for (const [element, saved] of attributes) restoreAttributes(element, saved);
      attributes.clear();
      for (const [element, saved] of properties) restoreProperties(element, saved);
      properties.clear();
      observed.clear();
    }
  };
}

// 公开的会话头 leading 座负责留位；仅收起二级侧栏时显示，不覆盖标题。
// 保留原生头部、视图按钮和子槽所有权，仅从公开锚点添加可释放的布局标记。
function useConversationHeaderChrome(marker, enabled) {
  useLayoutEffect(() => {
    if (!enabled) return undefined;
    const header = marker.current?.closest('header');
    if (!header) return undefined;
    const presenter = createConversationHeaderPresenter({ header });
    return () => presenter.dispose();
  }, [marker, enabled]);
}

// 工作区归属只读宿主公开数据：sessions.list 的 retainedBy.mainView 定位当前会话，
// Summary 的 cwd 与官方 ConversationContent 同一读取路径；workspaces.items 的
// sessionIds 是多引用权威归属。多引用时仅用 cwd 唯一消歧，无法消歧则不显示。
function normalizedWorkspacePath(value) {
  if (typeof value !== 'string') return '';
  return value.trim().replace(/\\/g, '/').replace(/\/+$/, '').toLowerCase();
}
function workspacePathRank(workspace, cwd) {
  const path = normalizedWorkspacePath(workspace?.path);
  if (!path || !cwd || (cwd !== path && !cwd.startsWith(path + '/'))) return -1;
  return path.length;
}
function currentMainSessionId(sessions) {
  const ids = Array.isArray(sessions?.ids) ? sessions.ids : [];
  const active = ids.filter(id => ((sessions.byId?.[id]?.retainedBy?.mainView ?? 0) > 0));
  return active.length === 1 ? active[0] : null;
}
function pickSessionWorkspace(sessions, workspaces) {
  const sessionId = currentMainSessionId(sessions);
  if (sessionId === null) return null;
  const items = Array.isArray(workspaces?.items) ? workspaces.items : [];
  const owners = items.filter(item => Array.isArray(item.sessionIds) && item.sessionIds.includes(sessionId));
  if (owners.length === 1) return owners[0];
  // 无权威成员或存在多个共享引用时，cwd 只用于唯一匹配；0/多匹配一律隐藏。
  const pool = owners.length > 1 ? owners : items;
  const cwd = normalizedWorkspacePath(sessions.byId?.[sessionId]?.cwd);
  if (!cwd) return null;
  const ranked = pool.map(workspace => [workspacePathRank(workspace, cwd), workspace]).filter(([rank]) => rank >= 0);
  if (ranked.length === 0) return null;
  const mostSpecific = Math.max(...ranked.map(([rank]) => rank));
  const best = ranked.filter(([rank]) => rank === mostSpecific);
  return best.length === 1 ? best[0][1] : null;
}
function makeCollapsedNewChat(ctx) {
  return function ConversationHeaderLeading() {
    const marker = useRef(null);
    const sessions = useSource(ctx.sessions.list);
    const workspaces = useSource(ctx.workspaces.list);
    const headerEnabled = useSource(headerPresentation);
    useConversationHeaderChrome(marker, headerEnabled);
    const workspace = useMemo(() => pickSessionWorkspace(sessions, workspaces), [sessions, workspaces]);
    const name = workspace ? workspace.title || workspace.path || '' : '';
    const anchor = useRef(null);
    const [tip, setTip] = useState(null);
    const showTip = useCallback(() => {
      const box = anchor.current?.getBoundingClientRect?.();
      if (box) setTip({ left: box.left + box.width / 2, top: box.top });
    }, []);
    const hideTip = useCallback(() => setTip(null), []);
    useEffect(() => { setTip(null); }, [name, workspace?.workspaceId, currentMainSessionId(sessions)]);
    // startSession 返回 void；异步创建、导航和失败通知都由宿主处理。
    return h('div', { ref: marker, className: 'dsc-ui dsc-header-leading' },
      name && h('span', {
        ref: anchor, className: 'dsc-workspace-mark', tabIndex: 0, 'aria-label': name,
        onPointerEnter: showTip, onPointerLeave: hideTip, onFocus: showTip, onBlur: hideTip
      }, headerEnabled
        ? h(PrototypeIcon, { name: 'siteFolder', className: 'dsc-site-icon' })
        : h(Icon, { name: 'folder' })),
      h('div', { className: 'dsc-collapsed-new-chat' },
        h('button', { type: 'button', className: 'dsc-icon-button', title: '新建对话', 'aria-label': '新建对话', onClick: () => ctx.uiWorkspace.startSession() }, h(PrototypeIcon, { name: 'siteNewChat', className: 'dsc-site-icon' }))),
      tip && createPortal(h('div', { className: 'dsc-ui dsc-workspace-tooltip', role: 'tooltip', style: { left: tip.left, top: tip.top - 6 } }, name), document.body));
  };
}

// 公开 sidebar.footer.action 的第三方入口：只在齿轮菜单打开时把宿主原生节点呈现为菜单上方独立分组。
// 只读公开 data-slot 锚点与 entries 计数；不重渲染、不复制、不搬移、不代发点击。
function footerActionRoot(documentRef) {
  const slot = documentRef && typeof documentRef.querySelector === 'function' ? documentRef.querySelector('[data-slot="sidebar.footer.action"]') : null;
  if (!slot || typeof slot.closest !== 'function') return null;
  if (!slot.closest('[data-slot="sidebar"]')) return null;
  // 抽屉布局里宿主列自带 transform 与裁剪，固定定位不可靠；按约定跳过。
  if (slot.closest('[data-sidebar-drawer]')) return null;
  const host = slot.parentElement;
  if (!host) return null;
  return { slot, host, base: host.parentElement };
}
// 分组紧贴菜单上方：0 个入口、抽屉布局或菜单尚未定位时不占空间。
function footerActionPlan({ entries, drawer, menuRect, viewportHeight }) {
  if (!(Number(entries) > 0) || drawer) return null;
  if (!menuRect || !(menuRect.width > 0)) return null;
  const height = Number(viewportHeight) > 0 ? Number(viewportHeight) : 0;
  const bottom = Math.max(8, Math.round(Math.max(0, height - menuRect.top) + 4));
  // 面板底边距视口底部 bottom，上方至少留得下 48px 的独立分组。
  const maxHeight = height - bottom - 8;
  if (maxHeight < 48) return null;
  return { left: Math.max(8, Math.round(menuRect.left)), width: Math.max(0, Math.round(menuRect.width)), bottom, maxHeight };
}
// 注册数大于 0 不代表已有可渲染入口：Cordis 无 inventory、插件返回 null、
// 渲染失败留下的 data-slot-error 空占位、display:none 的入口都可能是空的。
// 检查入口内的控件/文字及隐藏状态；不依赖侧栏祖先的布局矩形或 visibility，
// 因为收起态宿主会隐藏整个 footArea，而呈现器需要重新显示真实入口。
function footerActionHasContent(slot) {
  if (!slot || typeof slot.querySelectorAll !== 'function') return false;
  const available = node => {
    let current = node;
    while (current && current !== slot) {
      if (typeof current.hasAttribute === 'function' && (current.hasAttribute('hidden') || current.getAttribute('aria-hidden') === 'true')) return false;
      const view = current.ownerDocument && current.ownerDocument.defaultView;
      if (view && typeof view.getComputedStyle === 'function' && view.getComputedStyle(current).display === 'none') return false;
      current = current.parentElement;
    }
    return current === slot;
  };
  const isControl = node => {
    const tag = String((node && node.tagName) || '').toUpperCase();
    if (tag === 'BUTTON' || tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return true;
    if (tag === 'A') return !!(typeof node.hasAttribute === 'function' && node.hasAttribute('href'));
    if (tag === 'SVG' || tag === 'IMG' || tag === 'CANVAS' || tag === 'VIDEO') return true;
    return !!(node && typeof node.getAttribute === 'function' && node.getAttribute('role') === 'button');
  };
  const ownText = node => {
    if (!node || typeof node.textContent !== 'string') return false;
    if (node.childNodes && node.childNodes.length > 0) {
      for (const child of node.childNodes) if (child && child.nodeType === 3 && String(child.textContent || '').trim() !== '') return true;
      return false;
    }
    return node.textContent.trim() !== '';
  };
  for (const entry of slot.children ? [...slot.children] : []) {
    if (!entry) continue;
    if (typeof entry.hasAttribute === 'function' && entry.hasAttribute('hidden')) continue;
    const nodes = [entry];
    if (typeof entry.querySelectorAll === 'function') nodes.push(...entry.querySelectorAll('*'));
    for (const node of nodes) {
      if (!available(node)) continue;
      if (isControl(node) || ownText(node)) return true;
    }
  }
  return false;
}
// 可脱离 React 测试的 DOM 呈现器：加可释放标记/变量并把原生按钮移出 Tab 序列（方向键仍可达）。
function createFooterActionPresenter({ document: doc, window: win, readEntries, readPanelRect, onRoot = () => {} }) {
  const attributes = new Map();
  const properties = new Map();
  const tabIndexes = new Map();
  const clearMarked = new Map();
  let rootElement = null;
  let disposed = false;
  const rememberAttribute = (node, name) => {
    let saved = attributes.get(node);
    if (!saved) attributes.set(node, saved = new Map());
    if (!saved.has(name)) saved.set(name, node.getAttribute(name));
  };
  const mark = (node, name, value = '') => {
    if (!node) return;
    rememberAttribute(node, name);
    if (node.getAttribute(name) !== value) node.setAttribute(name, value);
  };
  const rememberProperty = (node, name) => {
    let saved = properties.get(node);
    if (!saved) properties.set(node, saved = new Map());
    if (saved.has(name) || !node.style) return;
    saved.set(name, [node.style.getPropertyValue(name), typeof node.style.getPropertyPriority === 'function' ? node.style.getPropertyPriority(name) : '']);
  };
  const applyProperty = (node, name, value) => {
    if (!node || !node.style) return;
    rememberProperty(node, name);
    if (node.style.getPropertyValue(name) !== value) node.style.setProperty(name, value);
  };
  const restoreProperty = (node, name) => {
    const saved = properties.get(node);
    if (!saved || !saved.has(name)) return;
    const [value, priority] = saved.get(name);
    if (node.isConnected && node.style) {
      if (value) node.style.setProperty(name, value, priority); else node.style.removeProperty(name);
    }
    saved.delete(name);
    if (saved.size === 0) properties.delete(node);
  };
  const unmark = (node, name) => {
    const saved = attributes.get(node);
    if (saved && saved.has(name)) {
      const value = saved.get(name);
      if (node.isConnected) {
        if (value === null) node.removeAttribute(name); else node.setAttribute(name, value);
      }
      saved.delete(name);
      if (saved.size === 0) attributes.delete(node);
    }
    clearMarked.delete(node);
  };
  // 分组落在宿主侧栏列层叠上下文内、低于自有 rail；菜单打开期间只让 rail 与分组
  // 竖向重叠的区段放行点击，其余 rail 面积由透明命中层继续阻挡，重叠的 rail 图标临时隐藏。
  const syncClear = (plan, host) => {
    const rail = doc && typeof doc.querySelector === 'function' ? doc.querySelector('.dsc-independent-rail') : null;
    const next = new Map();
    let clearTop = null;
    if (rail && typeof rail.getBoundingClientRect === 'function' && typeof host.getBoundingClientRect === 'function') {
      const railRect = rail.getBoundingClientRect();
      const hostRect = host.getBoundingClientRect();
      const horizontal = plan.left < railRect.right && plan.left + plan.width > railRect.left;
      const vertical = hostRect.bottom > railRect.top && hostRect.top < railRect.bottom;
      if (horizontal && vertical) {
        clearTop = Math.max(0, Math.min(railRect.height, Math.round(hostRect.top - railRect.top)));
        next.set(rail, 'data-dsc-app-footer-clear');
        if (typeof rail.querySelectorAll === 'function') {
          for (const item of rail.querySelectorAll('.dsc-rail__item')) {
            const box = typeof item.getBoundingClientRect === 'function' ? item.getBoundingClientRect() : null;
            if (box && box.bottom > hostRect.top && box.top < hostRect.bottom) next.set(item, 'data-dsc-app-footer-clear-item');
          }
        }
      }
    }
    for (const [node, marker] of [...clearMarked]) {
      if (next.get(node) === marker) continue;
      unmark(node, marker);
      if (marker === 'data-dsc-app-footer-clear') restoreProperty(node, '--dsc-app-footer-clear-top');
    }
    for (const [node, marker] of next) {
      if (clearMarked.get(node) !== marker) { mark(node, marker); clearMarked.set(node, marker); }
    }
    if (clearTop !== null) {
      for (const [node, marker] of next) {
        if (marker === 'data-dsc-app-footer-clear') applyProperty(node, '--dsc-app-footer-clear-top', clearTop + 'px');
      }
    }
  };
  const publishRoot = node => {
    if (rootElement === node) return;
    rootElement = node;
    onRoot(node);
  };
  const restore = () => {
    if (disposed && attributes.size === 0 && properties.size === 0 && tabIndexes.size === 0) return;
    for (const [node, saved] of attributes) {
      if (!node.isConnected) continue;
      for (const [name, value] of saved) {
        if (value === null) node.removeAttribute(name); else node.setAttribute(name, value);
      }
    }
    attributes.clear();
    for (const [node, saved] of properties) {
      if (!node.isConnected) continue;
      for (const [name, [value, priority]] of saved) {
        if (value) node.style.setProperty(name, value, priority); else node.style.removeProperty(name);
      }
    }
    properties.clear();
    for (const [node, value] of tabIndexes) if (node.isConnected) node.tabIndex = value;
    tabIndexes.clear();
    clearMarked.clear();
    publishRoot(null);
  };
  const sync = () => {
    if (disposed) return;
    let entries = 0;
    try { entries = Number(readEntries && readEntries()) || 0; } catch (_error) { entries = 0; }
    const target = footerActionRoot(doc);
    const menuRect = target ? readPanelRect && readPanelRect() : null;
    const plan = target ? footerActionPlan({ entries, drawer: false, menuRect, viewportHeight: win && win.innerHeight }) : null;
    // 注册数只说明“有人登记”，不足以证明已渲染；空 slot 不占样式、不改宿主布局。
    if (!target || !plan || !footerActionHasContent(target.slot)) { restore(); return; }
    const { slot, host, base } = target;
    mark(host, 'data-dsc-app-footer-host');
    mark(base, 'data-dsc-app-footer-base');
    applyProperty(host, '--dsc-app-footer-left', plan.left + 'px');
    applyProperty(host, '--dsc-app-footer-width', plan.width + 'px');
    applyProperty(host, '--dsc-app-footer-bottom', plan.bottom + 'px');
    applyProperty(host, '--dsc-app-footer-max-height', plan.maxHeight + 'px');
    for (const child of slot.children ? [...slot.children] : []) {
      if (!child || typeof child.tagName !== 'string') continue;
      mark(child, 'data-dsc-app-footer-entry');
      // 宿主收起态只给这些入口渲染图标（第三方按 wide=false 省略文字节点）；
      // 分组里用按钮的无障碍名称补一个可见标签，展开态已有原生文字时自动不生效。
      const button = typeof child.querySelectorAll === 'function' ? child.querySelectorAll('button')[0] : null;
      const text = typeof child.textContent === 'string' ? child.textContent.replace(/\s+/g, '') : '';
      const label = button ? String(button.getAttribute('aria-label') || button.getAttribute('title') || '').trim() : '';
      if (button && text === '' && label) mark(button, 'data-dsc-app-footer-label', label);
      else if (button) unmark(button, 'data-dsc-app-footer-label');
    }
    if (typeof host.querySelectorAll === 'function') {
      for (const node of host.querySelectorAll('button, a[href], input, select, textarea, [tabindex]')) {
        if (!tabIndexes.has(node)) tabIndexes.set(node, node.tabIndex);
        if (node.tabIndex !== -1) node.tabIndex = -1;
      }
    }
    syncClear(plan, host);
    publishRoot(host);
  };
  return {
    sync,
    root: () => rootElement,
    dispose() {
      disposed = true;
      restore();
    }
  };
}
// 入口可能在菜单打开期间返回 null、被隐藏或整组替换：只监听 slot 自身的子节点与
// 显示相关属性；本组件写入的 data-*/tabindex/CSS 变量不在观察范围内，不会自激。
function watchFooterActionSlot(schedule, documentRef, Observer = typeof MutationObserver === 'function' ? MutationObserver : null) {
  if (!documentRef || typeof Observer !== 'function') return () => {};
  let observer = null;
  let target = null;
  const bind = () => {
    const slot = documentRef.querySelector('[data-slot="sidebar.footer.action"]');
    if (slot === target) return;
    if (observer) observer.disconnect();
    target = slot;
    observer = slot ? new Observer(() => { bind(); schedule(); }) : null;
    if (observer) observer.observe(slot, { childList: true, subtree: true, attributes: true, attributeFilter: ['style', 'hidden', 'class', 'aria-hidden'] });
  };
  bind();
  const disconnect = () => {
    if (observer) observer.disconnect();
    observer = null;
    target = null;
  };
  disconnect.refresh = bind;
  return disconnect;
}
// 菜单打开期间跟踪公开 footer 入口；关闭时恢复属性并把焦点送回齿轮。
function useHostFooterActions(ctx, open, menuRef, anchorRef) {
  const [groupRoot, setGroupRoot] = useState(null);
  useLayoutEffect(() => {
    if (!open || typeof document === 'undefined') { setGroupRoot(null); return undefined; }
    let frame = 0;
    let lastFooterFocus = null;
    const presenter = createFooterActionPresenter({
      document,
      window,
      readEntries: () => {
        try { return ctx.slots.entriesOfSlot('sidebar.footer.action').length; } catch (_error) { return 0; }
      },
      readPanelRect: () => {
        const panel = menuRef.current;
        return panel && panel.style.visibility !== 'hidden' ? panel.getBoundingClientRect() : null;
      },
      onRoot: element => { setGroupRoot(previous => (previous === element ? previous : element)); }
    });
    // 宿主移除按钮时 activeElement 可能先退回 body，再通知槽位观察器。
    const rememberFocus = e => { lastFooterFocus = presenter.root()?.contains(e.target) ? e.target : null; };
    document.addEventListener('focusin', rememberFocus, true);
    const schedule = () => {
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        disconnectContent.refresh?.();
        const before = document.activeElement;
        const focused = presenter.root()?.contains(before) ? before : lastFooterFocus;
        presenter.sync();
        const active = document.activeElement;
        if (focused && (active === focused || active === document.body) &&
            (!presenter.root()?.contains(focused) || !focused.getClientRects().length)) {
          lastFooterFocus = null;
          anchorRef.current?.focus({ preventScroll: true });
        }
      });
    };
    const disconnectContent = watchFooterActionSlot(schedule, document);
    presenter.sync();
    const sidebar = document.querySelector('[data-slot="sidebar"]');
    const observer = sidebar && typeof MutationObserver === 'function' ? new MutationObserver(schedule) : null;
    if (observer && sidebar) observer.observe(sidebar, { childList: true, subtree: true });
    let unsubscribe = () => {};
    try {
      if (ctx.slots && typeof ctx.slots.subscribe === 'function') unsubscribe = ctx.slots.subscribe('sidebar.footer.action', schedule);
    } catch (_error) { unsubscribe = () => {}; }
    const panel = menuRef.current;
    const size = panel && typeof ResizeObserver === 'function' ? new ResizeObserver(schedule) : null;
    size?.observe(panel);
    const movement = panel && typeof MutationObserver === 'function' ? new MutationObserver(schedule) : null;
    movement?.observe(panel, { attributes: true, attributeFilter: ['style'] });
    if (panel && typeof panel.addEventListener === 'function') panel.addEventListener('animationend', schedule);
    window.addEventListener('resize', schedule);
    return () => {
      if (frame) { cancelAnimationFrame(frame); frame = 0; }
      if (observer) observer.disconnect();
      disconnectContent();
      size?.disconnect();
      movement?.disconnect();
      if (panel && typeof panel.removeEventListener === 'function') panel.removeEventListener('animationend', schedule);
      unsubscribe();
      window.removeEventListener('resize', schedule);
      document.removeEventListener('focusin', rememberFocus, true);
      const host = presenter.root();
      if (host && typeof host.contains === 'function' && host.contains(document.activeElement)) anchorRef.current?.focus();
      presenter.dispose();
      setGroupRoot(null);
    };
  }, [ctx, open, menuRef, anchorRef]);
  return groupRoot;
}

function makeGearLauncher(ctx) {
  return function GearLauncher({ openSettings, settingsOpen, settingsShortcut }) {
    const [pane, setPane] = useState(null);
    const [profileName, setProfileName] = useState(null);
    const anchor = useRef(null);
    const menuRef = useRef(null);
    const helpAnchor = useRef(null);
    const helpPanel = useRef(null);
    const menuId = useId();
    const helpId = useId();
    const open = pane !== null && !settingsOpen;
    const helpOpen = open && pane === 'help';
    const footerRoot = useHostFooterActions(ctx, open, menuRef, anchor);
    const closeMenus = useCallback(() => { setPane(null); setProfileName(null); }, []);
    const closeOnUnfit = useCallback(() => {
      if (isInsideMenuTarget(document.activeElement, menuRef.current, [helpPanel])) anchor.current?.focus({ preventScroll: true });
      closeMenus();
    }, [closeMenus]);
    const closeHelp = useCallback(() => setPane(current => current === 'help' ? 'root' : current), []);
    const deferHelpEscape = useCallback(e => isInsideMenuTarget(e.target, helpPanel.current, [helpAnchor]), []);
    useEffect(() => { if (settingsOpen) closeMenus(); }, [settingsOpen, closeMenus]);
    useEffect(() => {
      if (!open) return;
      let active = true;
      const readName = async () => {
        try {
          const version = ctx.modules.manifest.release?.version;
          if (!version) return;
          const client = { version, locale: ctx.locale.getSnapshot().active, timezoneOffsetSeconds: -new Date().getTimezoneOffset() * 60 };
          const result = await ctx.remote.account.getProfile(client);
          if (!active || !result.ok || result.value?.status !== 'ready') return;
          const name = result.value.value?.name;
          if (typeof name === 'string' && name.trim()) setProfileName(name.trim());
        } catch (_error) { /* 默认标题仍可打开原生设置。 */ }
      };
      void readName();
      return () => { active = false; };
    }, [open]);
    const keys = settingsShortcut?.keys ?? [];
    const settingsRow = h('button', {
      type: 'button', role: 'menuitem', className: 'dsc-app-menu__row',
      'aria-keyshortcuts': keys.length ? settingsShortcut?.aria : undefined,
      onClick: () => { closeMenus(); openSettings(); }
    }, h(PrototypeIcon, { name: 'settings', className: 'dsc-app-menu__glyph' }),
      h('span', { className: 'dsc-app-menu__label' }, '设置'),
      keys.length > 0 && h('kbd', { className: 'dsc-app-menu__keys', 'aria-hidden': true },
        keys.map((key, index) => h('span', { key: index }, key))));
    const helpGlyph = h('svg', {
      className: 'dsc-app-menu__glyph', viewBox: '0 0 16 16', width: 16, height: 16,
      fill: 'none', stroke: 'currentColor', strokeWidth: 1.25, strokeLinecap: 'round', 'aria-hidden': true
    }, h('circle', { cx: 8, cy: 8, r: 6.25 }),
      h('path', { d: 'M6.25 6.25a1.75 1.75 0 1 1 2.75 1.45C8.4 8.1 8 8.5 8 9.2' }),
      h('circle', { cx: 8, cy: 11.2, r: .65, fill: 'currentColor', stroke: 'none' }));
    const helpRow = h('button', {
      ref: helpAnchor, type: 'button', role: 'menuitem', className: 'dsc-app-menu__row',
      'aria-haspopup': 'menu', 'aria-expanded': helpOpen, 'aria-controls': helpOpen ? helpId : undefined,
      onClick: () => setPane(current => current === 'help' ? 'root' : 'help'),
      onKeyDown: e => {
        if (e.key !== 'ArrowRight') return;
        e.preventDefault();
        if (helpOpen) helpPanel.current?.querySelector('button')?.focus();
        else setPane('help');
      }
    }, helpGlyph, h('span', { className: 'dsc-app-menu__label' }, '帮助'),
      h(PrototypeIcon, { name: 'siteChevronRight', className: 'dsc-site-icon dsc-app-menu__chevron' }));
    const helpMenu = helpOpen && h(Popover, {
      id: helpId, anchor: helpAnchor, panelRef: helpPanel, sideAlignRef: menuRef, width: 180,
      placement: 'right-start', gap: 4, fitAnchorViewport: true, localKeys: true,
      label: '帮助', className: 'dsc-app-menu dsc-app-menu--help',
      pointerRoots: [menuRef, anchor, footerRoot], onClose: closeMenus, onUnfit: closeOnUnfit, onEscape: closeHelp
    }, [
      ['DSH 文档', 'https://github.com/deepseek-ai/deepseek-harness#readme'],
      ['插件说明', PLUGIN_SUPPORT_URL + '#readme']
    ].map(([label, url]) => h('button', {
      key: url, type: 'button', role: 'menuitem', className: 'dsc-app-menu__row dsc-app-menu__row--link',
      onKeyDown: e => {
        if (e.key === 'ArrowLeft') {
          e.preventDefault();
          e.stopPropagation();
          closeHelp();
          helpAnchor.current?.focus();
        } else if (e.key === 'Tab') {
          closeMenus();
          anchor.current?.focus({ preventScroll: true });
        }
      },
      onClick: () => {
        closeMenus();
        anchor.current?.focus({ preventScroll: true });
        window.open(url, '_blank', 'noopener,noreferrer');
      }
    }, h('span', { className: 'dsc-app-menu__label' }, label),
      h(Icon, { name: 'arrowUpRight', size: 12 }))));
    return createPortal(h('div', { className: 'dsc-ui dsc-gear-launcher' },
      h('button', {
        ref: anchor, type: 'button', className: 'dsc-gear-button', 'aria-label': '设置',
        'aria-haspopup': 'menu', 'aria-expanded': open, 'aria-controls': open ? menuId : undefined,
        onClick: () => {
          if (open) closeMenus();
          else if (!settingsOpen) { setProfileName(null); setPane('root'); }
        }
      }, h(PrototypeIcon, { name: 'settings' })),
      open && h(Popover, {
        id: menuId, anchor, onClose: closeMenus, onUnfit: closeOnUnfit, label: '设置与账号', width: 228,
        placement: 'right-end', gap: 4, fitAnchorViewport: true,
        className: 'dsc-app-menu', panelRef: menuRef, extraRoots: footerRoot ? [footerRoot] : [],
        pointerRoots: helpOpen ? [helpPanel] : [], deferEscape: helpOpen ? deferHelpEscape : undefined
      },
        h('div', { className: 'dsc-app-menu__identity', role: 'presentation' }, profileName ?? '账号'),
        h('div', { className: 'dsc-menu-separator', role: 'separator' }),
        settingsRow,
        h('div', { className: 'dsc-menu-separator', role: 'separator' }),
        helpRow),
      helpMenu), document.body);
  };
}

// hero 标题留在宿主 headline 行内；高度由 composer stack 正常参与布局。
function EmptyHero() {
  return h('span', { className: 'dsc-ui dsc-empty-hero-copy' }, h('h1', null, '我们要构建什么？'));
}
function composerContextEntries(workspaces, selectedId) {
  const items = Array.isArray(workspaces?.items) ? workspaces.items : [];
  const current = selectedId === undefined ? undefined : items.find(row => row.workspaceId === selectedId);
  return current ? [{ kind: 'project', workspaceId: current.workspaceId, label: current.title || current.path || '未命名项目' }] : [];
}

function setHeroAttribute(node, name, value = '') {
  const previous = node.getAttribute(name);
  node.setAttribute(name, value);
  return () => {
    if (previous === null) node.removeAttribute(name);
    else node.setAttribute(name, previous);
  };
}

function expandedHeroForgeTrigger(forge) {
  return forge?.querySelector('button[aria-haspopup="menu"][aria-expanded="true"]');
}

// rc.1 的 BaseMenu 不提供 aria-controls：用实测的原生 CSS 锚点唯一匹配 body 中的
// 菜单，再由同一个 menu token 识别 backing。不能把其他原生菜单当作 Forge。
function isInsideHeroForgePortal(target, forge, body = document.body) {
  let anchorName;
  for (let node = expandedHeroForgeTrigger(forge); node && node !== forge; node = node.parentElement) {
    if (/^--dsh-menu-trigger-[\w-]+$/.test(node.style.anchorName)) {
      anchorName = node.style.anchorName;
      break;
    }
  }
  if (!anchorName) return false;
  let layer = target;
  while (layer && layer.parentElement !== body) layer = layer.parentElement;
  if (!layer) return false;
  const menus = Array.from(body.children).filter(node => node.hasAttribute('data-menu-material') &&
    node.getAttribute('role') === 'menu' && node.style.positionAnchor === anchorName);
  if (menus.length !== 1) return false;
  const [menu] = menus;
  if (layer === menu) return true;
  const token = menu.style.getPropertyValue('--dsh-menu-anchor').trim();
  return Boolean(token && layer.hasAttribute('data-menu-backing') &&
    layer.style.getPropertyValue('--dsh-menu-anchor').trim() === token);
}

function HeroMorePanel({ row, forge, moreAnchor, branchOpening, onClose }) {
  const titleId = useId();
  const fallback = useRef(null);
  useLayoutEffect(() => {
    const panel = forge || fallback.current;
    const anchor = moreAnchor.current;
    if (!panel || !anchor || !row) return;
    // 仅将当前会话的原生根原位呈现为非模态设置；工作树输入、分支菜单和动作仍由宿主负责。
    const restore = forge ? [
      setHeroAttribute(forge, 'data-dsc-hero-more-panel'),
      setHeroAttribute(forge, 'role', 'dialog'),
      setHeroAttribute(forge, 'aria-labelledby', titleId),
      setHeroAttribute(forge, 'tabindex', '-1')
    ] : [];
    const place = () => {
      const anchorBox = anchor.getBoundingClientRect();
      const rowBox = row.getBoundingClientRect();
      const width = Math.min(260, Math.max(0, window.innerWidth - 24));
      const height = panel.getBoundingClientRect().height;
      const below = rowBox.bottom + 4;
      const above = rowBox.top - height - 4;
      const bottom = window.innerHeight - 12;
      const top = below + height <= bottom ? below : above >= 12 ? above : Math.max(12, bottom - height);
      row.style.setProperty('--dsc-hero-more-left', Math.max(12, Math.min(window.innerWidth - width - 12, anchorBox.right - width)) + 'px');
      row.style.setProperty('--dsc-hero-more-top', Math.max(12, top) + 'px');
    };
    place();
    const size = new ResizeObserver(place);
    size.observe(panel);
    size.observe(row);
    size.observe(anchor);
    window.addEventListener('resize', place);
    window.addEventListener('scroll', place, true);
    const checkbox = () => forge?.querySelector('input[type="checkbox"]:not(:disabled)');
    (checkbox() || panel).focus({ preventScroll: true });
    // BaseMenu 异步加载分支：激活与 aria-expanded 更新之间先保留外层，
    // 否则宿主可能在触发器已隐藏之后才打开自己的 portal。
    let checkOpening;
    const opening = new MutationObserver(records => {
      const trigger = branchOpening.current;
      // 宿主可能在请求期间替换分支控件；已移除的节点不再阻止关闭。
      if (!trigger || !forge?.contains(trigger) || (records.some(record => record.type === 'attributes') &&
          (!trigger.disabled || trigger.getAttribute('aria-expanded') === 'true'))) finishOpening();
    });
    function finishOpening() {
      clearTimeout(checkOpening);
      opening.disconnect();
      branchOpening.current = null;
    }
    const click = event => {
      const trigger = event.target.closest?.('button[aria-haspopup="menu"][aria-expanded="false"]:not(:disabled)');
      if (!forge || !trigger || !forge.contains(trigger)) return;
      finishOpening();
      branchOpening.current = trigger;
      opening.observe(forge, { childList: true, subtree: true });
      opening.observe(trigger, { attributes: true, attributeFilter: ['disabled', 'aria-expanded'] });
      checkOpening = setTimeout(() => { if (!trigger.disabled) finishOpening(); }, 0);
    };
    const inside = target => isInsideMenuTarget(target, panel, [anchor]) || isInsideHeroForgePortal(target, forge);
    const pointer = event => {
      if (branchOpening.current || inside(event.target)) return;
      onClose(panel.contains(document.activeElement) || document.activeElement === document.body);
    };
    const focus = event => {
      if (!branchOpening.current && !expandedHeroForgeTrigger(forge) && !inside(event.target)) onClose(false);
    };
    const key = event => {
      if (event.defaultPrevented || expandedHeroForgeTrigger(forge)) return;
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        if (!branchOpening.current) onClose(true);
      }
      if (event.key === 'Tab' && !branchOpening.current && forge?.contains(document.activeElement)) {
        // 原生 DOM 中分支先于 checkbox；设置面板以工作树开关为第一项。
        const check = checkbox();
        const branch = forge.querySelector('button:not(:disabled)');
        const current = document.activeElement;
        const next = event.shiftKey ? (current === branch ? check || anchor : current === check ? anchor : null)
          : current === check ? branch || anchor : current === branch ? anchor : null;
        if (!next) return;
        event.preventDefault();
        // 回到 More 前关闭设置；否则下一个反向 Tab 会按原生 DOM 又进 Forge。
        if (next === anchor) onClose(true);
        else next.focus({ preventScroll: true });
      }
    };
    document.addEventListener('pointerdown', pointer, true);
    document.addEventListener('click', click, true);
    document.addEventListener('focusin', focus);
    document.addEventListener('keydown', key, true);
    return () => {
      finishOpening();
      restore.forEach(dispose => dispose());
      row.style.removeProperty('--dsc-hero-more-left');
      row.style.removeProperty('--dsc-hero-more-top');
      size.disconnect();
      window.removeEventListener('resize', place);
      window.removeEventListener('scroll', place, true);
      document.removeEventListener('pointerdown', pointer, true);
      document.removeEventListener('click', click, true);
      document.removeEventListener('focusin', focus);
      document.removeEventListener('keydown', key, true);
    };
  }, [row, forge, moreAnchor, branchOpening, onClose, titleId]);
  const title = h('div', { id: titleId, className: 'dsc-hero-more-heading' }, '更多设置');
  const forgeIcon = (name, className) => h('svg', { width: 14, height: 14, className, 'aria-hidden': true },
    h('use', { href: '#dsw-icon-' + name + '-outline-regular' }));
  return forge ? createPortal(h(React.Fragment, null, title,
    forgeIcon('workspace-tree', 'dsc-hero-more-tree-icon'),
    h('span', { className: 'dsc-hero-more-branch-label', 'aria-hidden': true }, forgeIcon('branch'), '分支')), forge) : h('div', {
    ref: fallback, 'data-dsc-hero-more-panel': '', role: 'dialog', 'aria-labelledby': titleId, tabIndex: -1
  }, title, h('div', { className: 'dsc-hero-more-empty' }, '当前会话暂无可用的工作树设置'));
}

// 只认当前项目按钮的唯一原生 body portal；与 Forge 的菜单所有权判断独立。
function findHeroWorkspaceMenu(anchor, body = document.body) {
  const name = anchor?.style.anchorName;
  if (!/^--dsh-menu-trigger-[\w-]+$/.test(name || '')) return null;
  const menus = Array.from(body.children).filter(node =>
    node.hasAttribute('data-menu-material') &&
    (node.getAttribute('role') === 'menu' ||
      (node.hasAttribute('data-menu-popup') && !node.hasAttribute('role') &&
        node.querySelectorAll(':scope > [data-search-field]').length === 1 &&
        node.querySelectorAll(':scope > [role="menu"]').length === 1)) &&
    node.style.positionAnchor === name);
  return menus.length === 1 ? menus[0] : null;
}

function HeroWorkspaceMenuPresentation({ anchor, open }) {
  const [glyphs, setGlyphs] = useState([]);
  useLayoutEffect(() => {
    if (!open) {
      setGlyphs(current => current.length ? [] : current);
      return;
    }
    const body = document.body;
    let owned = null;
    const release = (publish = true) => {
      if (!owned) return;
      const previous = owned;
      owned = null;
      previous.glyphs.forEach(glyph => {
        glyph.restore?.();
        glyph.seat.remove();
      });
      previous.restore.reverse().forEach(restore => restore());
      if (publish) setGlyphs([]);
    };
    const signature = menu => {
      if (!menu) return null;
      // rc.1: ordinary menus expose direct presentation sections; search menus
      // add a search field and put those same sections under one nested menu.
      const searchPopup = menu.hasAttribute('data-menu-popup');
      const roots = searchPopup
        ? Array.from(menu.children).filter(node => node.getAttribute('role') === 'menu')
        : [menu];
      if (searchPopup && (roots.length !== 1 || menu.querySelectorAll(':scope > [data-search-field]').length !== 1)) return null;
      const presentationRoot = roots[0];
      if (!presentationRoot || (!searchPopup && menu.getAttribute('role') !== 'menu')) return null;
      const sections = Array.from(presentationRoot.children).filter(node => node.getAttribute('role') === 'presentation');
      if (sections.length < 1 || sections.length > 2) return null;
      const [list, footer] = sections;
      const buttons = Array.from(list.querySelectorAll('button[role="menuitem"]'));
      if (!buttons.length) return null;
      const folders = buttons.map(button => {
        const icons = button.querySelectorAll('svg[data-icon="dsw-icon-folder-close-regular"]');
        const svg = icons.length === 1 ? icons[0] : null;
        const parent = svg?.parentElement;
        return svg && parent?.matches('span[aria-hidden="true"]') && parent.parentElement === button &&
          button.parentElement?.parentElement === list ? { svg, parent } : null;
      });
      if (folders.some(folder => !folder)) return null;
      let add = null;
      if (footer) {
        const commands = footer.querySelectorAll('button[role="menuitem"]');
        const plus = footer.querySelectorAll('svg[data-icon="dsw-icon-plus-outline-regular"]');
        add = commands.length === 1 ? commands[0] : null;
        const icon = plus.length === 1 ? plus[0] : null;
        if (!add || !icon?.parentElement?.matches('span[aria-hidden="true"]') ||
            icon.parentElement.parentElement !== add || add.parentElement?.parentElement !== footer) return null;
      }
      return { menu, list, footer, add, folders };
    };
    const bind = () => {
      const next = body.getAttribute('data-dsc-host-windows') === '0.3.0-rc.1'
        ? signature(findHeroWorkspaceMenu(anchor.current, body)) : null;
      if (next && owned?.menu === next.menu && owned.list === next.list && owned.footer === next.footer &&
          owned.add === next.add && owned.glyphs.length === next.folders.length &&
          owned.glyphs.every((glyph, index) => glyph.svg === next.folders[index].svg &&
            glyph.parent === next.folders[index].parent && glyph.seat.parentElement === glyph.parent)) return;
      release();
      if (!next) return;
      const restore = [
        setHeroAttribute(next.menu, 'data-dsc-hero-workspace-menu'),
        setHeroAttribute(next.menu, 'aria-label', '选择项目'),
        setHeroAttribute(next.menu, 'data-anchor-side', 'top'),
        setHeroAttribute(next.list, 'data-dsc-hero-workspace-list')
      ];
      if (next.footer) restore.push(
        setHeroAttribute(next.footer, 'data-dsc-hero-workspace-footer'),
        setHeroAttribute(next.add, 'data-dsc-hero-workspace-add'));
      const seats = next.folders.map(folder => {
        const seat = document.createElement('span');
        seat.setAttribute('data-dsc-hero-project-glyph-seat', '');
        seat.setAttribute('aria-hidden', 'true');
        folder.parent.appendChild(seat);
        return { ...folder, seat };
      });
      owned = { ...next, restore, glyphs: seats };
      setGlyphs(seats);
    };
    const observer = new MutationObserver(records => {
      // 自有 portal 的 SVG/marker 更新不重新认领；bind 本身也只在签名变化时写入。
      if (records.some(record => !record.target.closest?.('[data-dsc-hero-project-glyph-seat]'))) bind();
    });
    observer.observe(body, { childList: true, subtree: true, attributes: true,
      attributeFilter: ['style', 'role', 'data-menu-material', 'data-menu-popup', 'data-search-field', 'data-icon', 'aria-hidden', 'data-dsc-host-windows'] });
    bind();
    return () => {
      observer.disconnect();
      release(false);
    };
  }, [anchor, open]);
  useLayoutEffect(() => {
    glyphs.forEach(glyph => {
      // React 已成功挂载原有 PrototypeIcon 才隐藏宿主 SVG；失败时保持原生可见。
      if (!glyph.restore && glyph.seat.isConnected && glyph.seat.querySelector('.dsc-project-picker-icon svg')) {
        glyph.restore = setHeroAttribute(glyph.svg, 'data-dsc-hero-project-native-glyph');
      }
    });
  }, [glyphs]);
  return glyphs.map((glyph, index) => createPortal(
    h(PrototypeIcon, { name: 'projectFolderClosed', className: 'dsc-project-picker-icon' }), glyph.seat, String(index)));
}

function heroWorkspaceMainSession(ctx) {
  const rows = Object.values(ctx.sessions?.list?.getSnapshot()?.byId || {});
  const owners = rows.filter(row => (row.retainedBy?.mainView || 0) > 0);
  return owners.length > 1 ? null : owners[0]?.id;
}

function makeHeroWorkspace(ctx) {
  return function HeroWorkspace({ open, anchorRef, selectedId, onPick, onClose, renderFactorySlot }) {
    const workspaces = useSource(ctx.workspaces.list);
    const items = Array.isArray(workspaces?.items) ? workspaces.items : [];
    const [project] = composerContextEntries(workspaces, selectedId);
    const contextRef = useRef(null);
    const projectAnchor = useRef(null);
    const moreAnchor = useRef(null);
    const branchOpening = useRef(null);
    const [seat, setSeat] = useState(null);
    const [forge, setForge] = useState(null);
    const [pane, setPane] = useState(() => open ? 'project' : null);
    const alive = useRef(false);
    const requestOwner = useRef(null);
    // Native flow forwards its latest callbacks. Pin the operation lineage,
    // not the latest UI request; only a real enabled command may replace it.
    const directoryOwner = useRef(null);
    const [directoryRequest, setDirectoryRequest] = useState(null);
    const pinDirectory = owner => {
      directoryOwner.current = owner;
      // Add/retry can run with pane already closed. Publish a new callback
      // snapshot before the native occupant delivers its latest outcome.
      setDirectoryRequest(owner);
    };
    const [request, setRequest] = useState(null);
    const selection = useRef(selectedId);
    // 回调捕获本次 owner；迟到结果不能借用后来请求的 token。
    if (selection.current !== selectedId) {
      selection.current = selectedId;
      requestOwner.current = null;
    }
    const beginProject = () => {
      const owner = {
        token: {}, selectedId,
        content: contextRef.current?.closest('[data-conversation-content]'),
        panelId: ctx.layout.panelInfo.getSnapshot()?.activePanelId,
        mainSessionId: heroWorkspaceMainSession(ctx)
      };
      requestOwner.current = owner;
      setRequest(owner);
      setPane('project');
    };
    useLayoutEffect(() => {
      alive.current = true;
      let main = heroWorkspaceMainSession(ctx);
      let panel = ctx.layout.panelInfo.getSnapshot()?.activePanelId;
      const invalidate = () => { requestOwner.current = null; };
      const offSessions = ctx.sessions.list.subscribe(() => {
        const next = heroWorkspaceMainSession(ctx);
        if (next !== main) invalidate();
        main = next;
      });
      const offPanel = ctx.layout.panelInfo.subscribe(() => {
        const next = ctx.layout.panelInfo.getSnapshot()?.activePanelId;
        if (next !== panel) invalidate();
        panel = next;
      });
      const offReset = ctx.on('connection/reset', invalidate);
      const content = contextRef.current?.closest('[data-conversation-content]');
      const observer = new MutationObserver(() => {
        if (content?.getAttribute('data-content-phase') !== 'hero') invalidate();
      });
      if (content) observer.observe(content, { attributes: true, attributeFilter: ['data-content-phase'] });
      return () => {
        alive.current = false;
        invalidate();
        offSessions(); offPanel(); offReset(); observer.disconnect();
      };
    }, []);
    useLayoutEffect(() => {
      const command = event => {
        const menu = findHeroWorkspaceMenu(projectAnchor.current);
        const button = event.target.closest?.('button[role="menuitem"]');
        if (!menu || !button || !menu.contains(button) || button.disabled ||
            button.getAttribute('aria-disabled') === 'true') return;
        // Observe the host command before React handles it, without changing
        // the event or the host nodes. Keyboard activation also emits click.
        if (button.querySelector('svg[data-icon="dsw-icon-plus-outline-regular"]')) {
          pinDirectory(requestOwner.current);
        } else directoryOwner.current = null;
      };
      document.addEventListener('click', command, true);
      return () => document.removeEventListener('click', command, true);
    }, []);
    // 输入卡的宿主请求只打开项目选择；More 不向宿主选择任何工作区。
    useLayoutEffect(() => {
      if (open) beginProject();
      else setPane(current => current === 'project' ? null : current);
    }, [open]);
    useEffect(() => { setPane(current => current === 'more' ? null : current); }, [selectedId]);

    useLayoutEffect(() => {
      const button = anchorRef?.current;
      const row = button?.parentElement;
      if (!row || !row.contains(contextRef.current)) return;
      const restoreRow = setHeroAttribute(row, 'data-dsc-hero-workspace-row');
      const restoreTrigger = setHeroAttribute(button, 'data-dsc-hero-workspace-trigger');
      const end = document.createElement('div');
      end.className = 'dsc-hero-more-seat';
      let native = null;
      let restoreForge;
      const bind = () => {
        // 只把插件自己的挂载座放在行尾；不搬动或重挂载任何宿主元素。
        if (end !== row.lastElementChild) row.appendChild(end);
        const options = Array.from(row.querySelectorAll('[data-slot="conversation.hero.options"] [data-forge-worktree]'));
        const next = options.length === 1 ? options[0] : null;
        if (next === native) return;
        restoreForge?.();
        if (native) setPane(current => current === 'more' ? null : current);
        native = next;
        restoreForge = native ? setHeroAttribute(native, 'data-dsc-hero-forge') : undefined;
        setForge(native);
      };
      bind();
      setSeat(end);
      const observer = new MutationObserver(bind);
      observer.observe(row, { childList: true, subtree: true });
      return () => {
        observer.disconnect();
        restoreForge?.();
        restoreTrigger();
        restoreRow();
        end.remove();
      };
    }, [anchorRef]);

    const closeProject = useCallback(() => {
      setPane(current => current === 'project' ? null : current);
      onClose?.();
    }, [onClose]);
    const nativeCloseContext = useRef(null);
    nativeCloseContext.current = { pane, closeProject };
    const closeNativeProject = useCallback(() => {
      // The host calls onClose before a real Add/retry. Ready-empty Add has
      // no menu; retry may run with the menu closed or enabled after an error.
      // A still-pending chooser's reopened menu is entirely disabled, so its
      // ordinary dismissal must NOT reauthorize that old operation. Plugin
      // dismissal uses closeProject directly, never this factory-only arm.
      const snapshot = ctx.workspaces.list.getSnapshot();
      const menu = findHeroWorkspaceMenu(projectAnchor.current);
      const enabled = menu?.querySelector('button[role="menuitem"]:not(:disabled):not([aria-disabled="true"])');
      if (nativeCloseContext.current.pane !== 'project' || enabled ||
          (snapshot?.phase === 'ready' && !snapshot.items?.length)) {
        pinDirectory(requestOwner.current);
      }
      nativeCloseContext.current.closeProject();
    }, []);
    const chooseWithOwner = (workspaceId, owner) => {
      if (!alive.current || !owner || requestOwner.current?.token !== owner.token ||
          !owner.content?.isConnected || owner.content.getAttribute('data-content-phase') !== 'hero' ||
          contextRef.current?.closest('[data-conversation-content]') !== owner.content ||
          selection.current !== owner.selectedId || owner.mainSessionId === null ||
          heroWorkspaceMainSession(ctx) !== owner.mainSessionId ||
          ctx.layout.panelInfo.getSnapshot()?.activePanelId !== owner.panelId) return;
      requestOwner.current = null;
      directoryOwner.current = null;
      setPane(null);
      projectAnchor.current?.focus({ preventScroll: true });
      onPick?.(workspaceId);
    };
    // The ref only distinguishes a synchronous ordinary command (cleared by
    // capture) from directory completion. Never borrow its future identity:
    // a surviving adoption must retain this render's immutable owner snapshot.
    const choose = workspaceId => chooseWithOwner(workspaceId,
      directoryOwner.current ? directoryRequest : request);
    const closeMore = useCallback(restoreFocus => {
      if (restoreFocus) moreAnchor.current?.focus({ preventScroll: true });
      setPane(current => current === 'more' ? null : current);
    }, []);
    const toggleMore = () => {
      if (branchOpening.current) return;
      if (open) onClose?.();
      setPane(current => current === 'more' ? null : 'more');
    };
    const fallbackMenu = pane === 'project' && h(Popover, { anchor: projectAnchor, label: '选择项目', onClose: closeProject, width: 280, placement: 'top-start' },
      h('div', { className: 'dsc-menu-heading' }, '选择项目'),
      items.map(row => h(Option, {
        key: row.workspaceId,
        title: row.title || row.path || '未命名项目',
        detail: row.path,
        leading: h(PrototypeIcon, { name: 'projectFolderClosed', className: 'dsc-project-picker-icon' }),
        selected: row.workspaceId === selectedId,
        onClick: () => { directoryOwner.current = null; chooseWithOwner(row.workspaceId, request); }
      })),
      !items.length && h('div', { className: 'dsc-empty' }, '当前宿主未提供目录选择器'));
    const menu = typeof renderFactorySlot === 'function'
      ? renderFactorySlot('workspace.picker', {
          open: pane === 'project',
          anchorRef: projectAnchor,
          selectedId,
          onPick: choose,
          onClose: closeNativeProject
        }, { fallback: fallbackMenu })
      : fallbackMenu;

    return h(React.Fragment, null,
      h('div', { ref: contextRef, className: 'dsc-composer-context', 'data-dsc-composer-context': '', 'aria-label': '项目' },
        h('button', {
          ref: projectAnchor,
          type: 'button',
          title: project?.label,
          'data-dsc-hero-project-selected': project ? '' : undefined,
          'aria-haspopup': 'menu',
          'aria-expanded': pane === 'project',
          onClick: () => {
            if (branchOpening.current) return;
            if (pane === 'project') closeProject(); else beginProject();
          }
        }, h(PrototypeIcon, { name: 'siteFolder', className: 'dsc-site-icon' }), h('span', null, project?.label || '选择项目'))),
      seat && createPortal(h(React.Fragment, null,
        h('button', {
          ref: moreAnchor,
          type: 'button',
          className: 'dsc-composer-context-more',
          title: '更多设置',
          'aria-label': '更多设置',
          'aria-haspopup': 'dialog',
          'aria-expanded': pane === 'more',
          onClick: toggleMore
        }, h(PrototypeIcon, { name: 'siteMore', className: 'dsc-site-icon' })),
        pane === 'more' && h(HeroMorePanel, { row: seat.parentElement, forge, moreAnchor, branchOpening, onClose: closeMore })), seat),
      menu,
      h(HeroWorkspaceMenuPresentation, { anchor: projectAnchor, open: pane === 'project' }));
  };
}
