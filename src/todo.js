function deriveTodoProgress(todos) {
  const total = todos?.length ?? 0;
  if (!total) return null;
  const active = todos.findIndex(item => item.status === 'in_progress');
  const next = todos.findIndex(item => item.status !== 'completed');
  const done = todos.filter(item => item.status === 'completed').length;
  return { step: (active >= 0 ? active : next >= 0 ? next : total - 1) + 1, total, percent: 100 * done / total };
}

function mountCodexTodo(ctx) {
  const name = 'conversation.input.dock';
  const TodoDock = makeCodexTodoDock(ctx);
  ctx.slots.inject(name, () => {
    const priorities = ctx.slots.entries(name)
      .filter(entry => entry.options.id === 'todo')
      .map(entry => entry.options.priority ?? 0);
    return ctx.slots.register({ name, id: 'todo', order: 0, priority: Math.min(0, ...priorities) - 1, locale: 'conversation' }, TodoDock);
  });
}

function makeCodexTodoDock(ctx) {
  return function CodexTodoDock({ useProjection, sessionId, t }) {
    const todos = useProjection('todos');
    const language = useSource(ctx.locale).active;
    const progress = deriveTodoProgress(todos);
    if (!progress) return null;
    const { step, total } = progress;
    const label = /^zh(?:-|$)/i.test(language) ? `第 ${step} 步 / 共 ${total} 步` : `Step ${step} / ${total}`;
    return h(CodexTodoProgress, { key: sessionId, todos, progress, label, t });
  };
}

// The task snapshot stays with the host; only hover/focus presentation is local.
function CodexTodoProgress({ todos, progress, label, t }) {
  const anchor = useRef(null), panel = useRef(null);
  const blocked = useRef(false);
  const [open, setOpen] = useState(false);
  const id = useId();
  const show = () => { if (!blocked.current) setOpen(true); };
  const close = useCallback(() => setOpen(false), []);
  const contains = target => anchor.current?.contains(target) || panel.current?.contains(target);
  const focusOut = event => {
    if (contains(event.relatedTarget)) return;
    blocked.current = false;
    setOpen(false);
  };
  useEffect(() => {
    if (!open) return;
    const pointer = event => {
      if (event.pointerType === 'touch' || contains(document.activeElement)) return;
      if (contains(event.target)) return;
      const a = anchor.current?.getBoundingClientRect(), b = panel.current?.getBoundingClientRect();
      // A bounded bridge only between the two surfaces, never over the composer.
      if (a && b && event.clientX >= Math.min(a.left, b.left) && event.clientX <= Math.max(a.right, b.right) &&
          event.clientY >= Math.min(a.bottom, b.bottom) && event.clientY <= Math.max(a.top, b.top)) return;
      close();
    };
    const outside = event => {
      if (contains(event.target)) return;
      blocked.current = true;
      close();
    };
    const key = event => {
      if (event.key !== 'Escape') return;
      if (!contains(document.activeElement) && document.activeElement !== document.body) return;
      event.preventDefault(); event.stopPropagation();
      blocked.current = true;
      if (panel.current?.contains(document.activeElement)) anchor.current?.focus({ preventScroll: true });
      close();
    };
    const blur = () => { blocked.current = true; close(); };
    window.addEventListener('blur', blur);
    document.addEventListener('pointermove', pointer);
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', key);
    return () => {
      window.removeEventListener('blur', blur);
      document.removeEventListener('pointermove', pointer);
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('keydown', key);
    };
  }, [open, close]);
  return h('div', { className: 'dsc-ui dsc-todo-dock' },
    h('button', {
      ref: anchor, type: 'button', 'data-dsc-todo-trigger': '',
      'aria-expanded': open, 'aria-controls': open ? id : undefined,
      onPointerEnter: () => { blocked.current = false; show(); },
      onFocus: show, onBlur: focusOut,
      onClick: () => { blocked.current = false; setOpen(true); },
      onKeyDown: event => {
        if (event.key === 'Tab' && !event.shiftKey && open && panel.current) {
          event.preventDefault(); panel.current.querySelector('ul')?.focus({ preventScroll: true });
        }
      }
    }, h(TodoProgressRing, { percent: progress.percent }), h('span', null, label)),
    open && h(TodoTaskPopover, { anchor, panel, id, todos, t, onClose: close, onBlur: focusOut }));
}

function TodoProgressRing({ percent }) {
  const [ready, setReady] = useState(false);
  const [initial, setInitial] = useState(true);
  useEffect(() => {
    const start = setTimeout(() => setReady(true), 150);
    const finish = setTimeout(() => setInitial(false), 450);
    return () => { clearTimeout(start); clearTimeout(finish); };
  }, []);
  return h('svg', { className: 'dsc-todo-ring', viewBox: '0 0 12 12', width: 12, height: 12, 'aria-hidden': true,
    style: { '--dsc-todo-ring-target': 100 - percent } },
    h('circle', { className: 'dsc-todo-ring-track', cx: 6, cy: 6, r: 5, fill: 'none', stroke: 'currentColor', strokeWidth: 2 }),
    h('circle', { className: 'dsc-todo-ring-fill', 'data-initial': initial || undefined,
      cx: 6, cy: 6, r: 5, pathLength: 100, fill: 'none', stroke: 'currentColor', strokeWidth: 2,
      strokeDasharray: 100, strokeDashoffset: ready ? 100 - percent : 100, transform: 'rotate(-90 6 6)' }));
}

function TodoTaskPopover({ anchor, panel, id, todos, t, onClose, onBlur }) {
  const list = useRef(null);
  const [position, setPosition] = useState({ visibility: 'hidden' });
  const [edges, setEdges] = useState({ top: false, bottom: false });
  const syncEdges = useCallback(() => {
    const node = list.current;
    if (!node) return;
    const next = { top: node.scrollTop > 1, bottom: node.scrollTop + node.clientHeight < node.scrollHeight - 1 };
    setEdges(previous => previous.top === next.top && previous.bottom === next.bottom ? previous : next);
  }, []);
  useLayoutEffect(() => {
    const place = () => {
      const trigger = anchor.current, node = panel.current;
      if (!trigger?.isConnected || !node) { onClose(); return; }
      const a = trigger.getBoundingClientRect();
      const viewport = window.visualViewport;
      const leftEdge = viewport?.offsetLeft ?? 0, topEdge = viewport?.offsetTop ?? 0;
      const width = viewport?.width ?? window.innerWidth, height = viewport?.height ?? window.innerHeight;
      if (a.bottom <= topEdge || a.top >= topEdge + height || a.right <= leftEdge || a.left >= leftEdge + width) { onClose(); return; }
      const above = Math.max(0, a.top - topEdge - 20 - 8), below = Math.max(0, topEdge + height - a.bottom - 20 - 8);
      const natural = Math.min(320, list.current?.scrollHeight ?? 0) + 26;
      const useAbove = above >= natural || above >= below;
      const available = useAbove ? above : below;
      const maxHeight = Math.max(1, Math.min(346, available));
      const maxWidth = Math.max(1, Math.min(384, width - 40));
      node.style.maxWidth = `${maxWidth}px`;
      node.style.maxHeight = `${maxHeight}px`;
      if (list.current) list.current.style.maxHeight = `${Math.max(1, maxHeight - 26)}px`;
      const b = node.getBoundingClientRect();
      const left = Math.max(leftEdge + 20, Math.min(a.left + a.width / 2 - b.width / 2, leftEdge + width - b.width - 20));
      const top = useAbove ? Math.max(topEdge + 20, a.top - b.height - 8) : a.bottom + 8;
      const next = { position: 'fixed', left, top, maxWidth, maxHeight, visibility: 'visible' };
      setPosition(previous => Object.keys(next).every(key => previous[key] === next[key]) ? previous : next);
      syncEdges();
    };
    place();
    const resize = new ResizeObserver(place);
    if (anchor.current) resize.observe(anchor.current);
    if (panel.current) resize.observe(panel.current);
    if (list.current) resize.observe(list.current);
    const mounting = new MutationObserver(() => { if (!anchor.current?.isConnected) onClose(); });
    mounting.observe(document.body, { childList: true, subtree: true });
    window.addEventListener('resize', place);
    window.addEventListener('scroll', place, true);
    window.visualViewport?.addEventListener('resize', place);
    window.visualViewport?.addEventListener('scroll', place);
    return () => {
      resize.disconnect(); mounting.disconnect();
      window.removeEventListener('resize', place); window.removeEventListener('scroll', place, true);
      window.visualViewport?.removeEventListener('resize', place); window.visualViewport?.removeEventListener('scroll', place);
    };
  }, [anchor, panel, onClose, syncEdges, todos]);
  return createPortal(h('section', {
    ref: panel, id, role: 'region', 'aria-label': t('todo.title'), 'data-dsc-todo-popover': '',
    className: 'dsc-ui dsc-todo-popover', style: position, onBlur
  }, h('ul', {
    ref: list, tabIndex: 0, 'aria-label': t('todo.title'), className: 'dsc-todo-list',
    'data-fade-top': edges.top || undefined, 'data-fade-bottom': edges.bottom || undefined,
    onScroll: syncEdges,
    onKeyDown: event => {
      if (event.key !== 'Tab') return;
      if (event.shiftKey) { event.preventDefault(); anchor.current?.focus({ preventScroll: true }); return; }
      // Portal DOM order is not conversation tab order. Resume after the trigger.
      const focusable = [...document.querySelectorAll('button, a[href], input, textarea, select, [tabindex]')]
        .filter(node => node.tabIndex >= 0 && !node.disabled && node.getClientRects().length && !panel.current?.contains(node) && !node.closest('[inert]'));
      const next = focusable[focusable.indexOf(anchor.current) + 1];
      if (next) { event.preventDefault(); next.focus({ preventScroll: true }); }
      onClose();
    }
  }, todos.map((item, index) => h('li', { key: index, 'data-status': item.status },
    h(PrototypeIcon, { name: item.status === 'completed' ? 'todoCompleted' : item.status === 'in_progress' ? 'todoInProgress' : 'todoPending', className: 'dsc-todo-glyph' }),
    h('span', { className: 'dsc-sr-only' }, t(`todo.status.${item.status}`) + ': '),
    h('span', { className: 'dsc-todo-text' }, item.content))))), document.body);
}
