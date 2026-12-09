const COMPOSER_CONTEXT_LOCALE = 'codexStyleComposerContext';
const COMPOSER_CONTEXT_STATS = 'codex-style.composer-context.stats';
const COMPOSER_DOCK = 'conversation.composer.dock';
const COMPOSER_STATS_IDS = ['activity', 'usage'];
const CHAT_REGISTRANT = '@deepseek-ai/dsh-client-ui-chat';

function deriveComposerOccupancy(pressure) {
  const used = pressure?.projectedTokens ?? pressure?.pressureTokens;
  const capacity = pressure?.contextWindow;
  if (!Number.isFinite(used) || used < 0 || !Number.isFinite(capacity) || capacity <= 0) return null;
  return { used, capacity, percent: Math.min(100, Math.round(100 * (used / capacity))) };
}

function ComposerContextRing({ percent }) {
  return h('svg', {
    className: 'dsc-composer-context-ring', viewBox: '0 0 12 12', width: 12, height: 12, 'aria-hidden': true
  },
  h('circle', { className: 'dsc-composer-context-ring-track', cx: 6, cy: 6, r: 5, fill: 'none', stroke: 'currentColor', strokeWidth: 2 }),
  percent != null && percent > 0 && h('circle', {
    cx: 6, cy: 6, r: 5, pathLength: 100, fill: 'none', stroke: 'currentColor', strokeWidth: 2,
    strokeDasharray: 100, strokeDashoffset: 100 - percent, transform: 'rotate(-90 6 6)'
  }));
}

function readNativeComposerStats(slots, chatRegistrant) {
  const winners = slots.entriesOfSlot(COMPOSER_DOCK);
  const entries = COMPOSER_STATS_IDS.map(id => winners.find(entry => entry.options.id === id));
  const supported = entries.every((entry, order) => entry?.registrant === chatRegistrant && entry.locale === 'chat' &&
    entry.options.order === order && entry.store === undefined && entry.children === undefined &&
    typeof entry.inject === 'function' && (typeof entry.component === 'function' || entry.component?.$$typeof === Symbol.for('react.memo')));
  return supported && entries[0].inject === entries[1].inject ? entries : null;
}

function bindComposerContextStats(ctx, statsReady, chatRegistrant) {
  const slots = ctx.slots;
  if (typeof slots.entriesOfSlot !== 'function' || typeof slots.subscribe !== 'function') return;
  return slots.inject(COMPOSER_CONTEXT_STATS, () => {
    let sources = null;
    const disposers = [];
    const clear = () => {
      statsReady.set(null);
      for (const dispose of disposers.splice(0).reverse()) dispose();
      sources = null;
    };
    const sync = () => {
      const next = readNativeComposerStats(slots, chatRegistrant);
      if (next && sources && next.every((entry, index) => entry === sources[index])) return;
      clear();
      if (!next) return;
      try {
        for (const entry of next) disposers.push(slots.register({
          name: COMPOSER_CONTEXT_STATS, id: entry.options.id, order: entry.options.order,
          locale: entry.locale, inject: entry.inject
        }, entry.component));
      } catch (error) {
        clear();
        console.warn('codex-style: 无法复用输入区原生统计', error);
        return;
      }
      sources = next;
      statsReady.set(next);
    };
    const stop = slots.subscribe(COMPOSER_DOCK, sync);
    sync();
    return () => { stop(); clear(); };
  });
}

function formatComposerContextTokens(value) {
  if (value < 1000) return String(value);
  const million = value >= 1000000;
  const scaled = value / (million ? 1000000 : 1000);
  return (scaled >= 100 ? Math.round(scaled) : Math.round(scaled * 10) / 10) + (million ? 'M' : 'K');
}

function ComposerContextPanel({ title, summary, reading, projected, t, breakdown, details, renderSlot }) {
  const tokenLine = reading && t('context.tokens', {
    used: (projected ? '~' : '') + formatComposerContextTokens(reading.used),
    total: formatComposerContextTokens(reading.capacity)
  });
  const rows = details && breakdown && [
    ['systemTokens', 'context.system'],
    ['toolsTokens', 'context.tools'],
    ['messageTokens', 'context.messages']
  ].filter(([key]) => Number.isFinite(breakdown[key]) && breakdown[key] >= 0);
  return h(React.Fragment, null,
    h('div', { className: 'dsc-composer-context-summary' },
      h('div', { 'data-dsc-context-line': 'title' }, title),
      h('div', { 'data-dsc-context-line': 'used' }, summary),
      tokenLine && h('div', { 'data-dsc-context-line': 'tokens' }, tokenLine)),
    rows?.length ? h('dl', { className: 'dsc-composer-context-breakdown' }, rows.map(([key, label]) =>
      h(React.Fragment, { key }, h('dt', null, t(label)), h('dd', null, '~' + formatComposerContextTokens(breakdown[key]))))) : null,
    details && renderSlot(COMPOSER_CONTEXT_STATS, {}));
}

// Native dialogs are body portals. Match their CSS anchors to the buttons in this occurrence, not to dialog labels.
function composerContextStatDialogs(panel) {
  if (!panel) return [];
  const open = new Map();
  for (const stat of panel.querySelectorAll('[data-slot="' + COMPOSER_CONTEXT_STATS + '"] > [data-composer-stat]')) {
    const anchor = stat.style.anchorName;
    const button = stat.querySelector('button[aria-haspopup="dialog"][aria-expanded="true"]');
    if (anchor.startsWith('--dsh-stat-') && button) open.set(anchor, button);
  }
  if (!open.size) return [];
  return Array.from(panel.ownerDocument.body.querySelectorAll(':scope > [role="dialog"]'), dialog =>
    ({ dialog, button: open.get(dialog.style.positionAnchor) })).filter(entry => entry.button);
}

function ComposerContextSeat({ useProjection, t, renderSlot, statsReady }) {
  const pressure = useProjection('contextPressure');
  const reading = deriveComposerOccupancy(pressure);
  const breakdown = useProjection('contextBreakdown');
  const sources = useSource(statsReady);
  const [failedSources, setFailedSources] = useState(null);
  const compatible = false;
  const ready = compatible && sources !== null && sources !== failedSources && typeof renderSlot === 'function';
  const anchor = useRef(null), panel = useRef(null), timer = useRef(null);
  const restoringFocus = useRef(false);
  const [phase, setPhase] = useState('closed');
  const preview = ready && phase === 'preview', details = ready && phase === 'details';
  const id = useId();
  const title = t('context.title');
  const summary = reading ? t('context.used', { percent: reading.percent }) : t('context.unavailable');
  const cancelPreview = useCallback(() => { clearTimeout(timer.current); timer.current = null; }, []);
  const close = useCallback(() => { cancelPreview(); setPhase('closed'); }, [cancelPreview]);
  const closeByEscape = useCallback(() => {
    // Popover synchronously returns focus to the trigger after onEscape.
    restoringFocus.current = true;
    close();
    queueMicrotask(() => { restoringFocus.current = false; });
  }, [close]);

  const childRoots = useMemo(() => [{
    get current() {
      const dialogs = composerContextStatDialogs(panel.current);
      // The native pills normally dismiss one another. Respect any live native child of this occurrence.
      return { contains: node => dialogs.some(({ dialog }) => dialog.contains(node)) };
    }
  }], []);
  const deferEscape = useCallback(() => {
    const dialogs = composerContextStatDialogs(panel.current);
    const active = document.activeElement;
    dialogs.find(({ dialog }) => dialog.contains(active))?.button.focus({ preventScroll: true });
    return dialogs.length > 0;
  }, []);

  useLayoutEffect(() => {
    close();
    return cancelPreview;
  }, [ready, sources, close, cancelPreview]);

  useLayoutEffect(() => {
    if (!details || !panel.current) return;
    const current = panel.current;
    const check = () => {
      if (current.querySelector('[data-slot-error="' + COMPOSER_CONTEXT_STATS + '"]')) setFailedSources(sources);
    };
    check();
    const observer = new MutationObserver(check);
    observer.observe(current, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, [details, sources]);

  useEffect(() => {
    if (!preview) return;
    const move = event => {
      if (event.pointerType !== 'mouse' || anchor.current?.matches(':focus-visible')) return;
      if (anchor.current?.contains(event.target) || panel.current?.contains(event.target)) return;
      const a = anchor.current?.getBoundingClientRect(), b = panel.current?.getBoundingClientRect();
      // Keep the preview while crossing the bounded gap above or below the button.
      if (a && b && event.clientX >= Math.min(a.left, b.left) && event.clientX <= Math.max(a.right, b.right) &&
          event.clientY >= Math.min(a.bottom, b.bottom) && event.clientY <= Math.max(a.top, b.top)) return;
      close();
    };
    document.addEventListener('pointermove', move);
    return () => document.removeEventListener('pointermove', move);
  }, [preview, close]);

  return h(React.Fragment, null,
    h('button', {
      ref: anchor, type: 'button', hidden: !ready, 'data-dsc-composer-context-trigger': '',
      'aria-haspopup': 'dialog', 'aria-label': title + ' · ' + summary, 'aria-expanded': details,
      'aria-describedby': preview ? id : undefined, 'aria-controls': details ? id : undefined,
      onPointerEnter: event => {
        if (event.pointerType !== 'mouse' || phase !== 'closed') return;
        cancelPreview();
        timer.current = setTimeout(() => { timer.current = null; setPhase('preview'); }, 200);
      },
      onPointerLeave: cancelPreview,
      onFocus: event => {
        if (restoringFocus.current || !event.currentTarget.matches(':focus-visible')) return;
        cancelPreview();
        setPhase(current => current === 'closed' ? 'preview' : current);
      },
      onBlur: () => { if (!details) close(); },
      onClick: () => { cancelPreview(); setPhase(current => current === 'details' ? 'closed' : 'details'); }
    }, h(ComposerContextRing, { percent: reading?.percent })),
    (preview || details) && h(Popover, {
      anchor, panelRef: panel, id, onClose: close, onEscape: closeByEscape,
      role: preview ? 'tooltip' : 'dialog', label: details ? title : undefined, placement: 'top-center',
      width: preview ? 178 : 300, anchorGap: 6, autoFocus: details, keyboardMode: 'dialog', fitAnchorViewport: true,
      extraRoots: details ? childRoots : undefined, deferEscape: details ? deferEscape : undefined,
      className: preview ? 'dsc-composer-context-preview' : 'dsc-composer-context-details'
    }, h(ComposerContextPanel, { title, summary, reading, projected: pressure?.projectedTokens != null, t, breakdown, details, renderSlot })));
}

function mountComposerContext(ctx) {
  const name = 'conversation.input.right';
  const statsReady = createSnapshotStore(null);
  ctx.effect(() => ctx.locale.register(COMPOSER_CONTEXT_LOCALE, COMPOSER_CONTEXT_MESSAGES), 'codex-style: composer context locale');
  bindComposerContextStats(ctx, statsReady, CHAT_REGISTRANT);
  return ctx.slots.inject(name, () => ctx.slots.register({
    name, id: 'codex-style:composer-context', order: 1000, locale: COMPOSER_CONTEXT_LOCALE,
    children: { [COMPOSER_CONTEXT_STATS]: { kind: 'list', scope: 'session' } }
  }, function ComposerContextEntry(props) {
    if (!props.sessionId || typeof props.useProjection !== 'function') return null;
    return h(ComposerContextSeat, { ...props, key: props.sessionId, statsReady });
  }));
}
