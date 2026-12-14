const COMPOSER_CONTEXT_LOCALE = 'codexStyleComposerContext';
const COMPOSER_DOCK = 'conversation.composer.dock';
const COMPOSER_STATS_IDS = ['activity', 'usage'];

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
    strokeDasharray: 100, strokeDashoffset: 100 - percent, strokeLinecap: 'round', transform: 'rotate(-90 6 6)'
  }));
}

function formatComposerContextTokens(value) {
  if (value < 1000) return String(value);
  const million = value >= 1000000;
  const scaled = value / (million ? 1000000 : 1000);
  return (scaled >= 100 ? Math.round(scaled) : Math.round(scaled * 10) / 10) + (million ? 'M' : 'K');
}

// This checks the host's election, not the owner of a registration. If an ID
// has another candidate (even a losing one), leave the entire dock alone.
function composerStatsUncontested(slots) {
  if (typeof slots?.entries !== 'function' || typeof slots.entriesOfSlot !== 'function') return false;
  const entries = slots.entries(COMPOSER_DOCK);
  const winners = slots.entriesOfSlot(COMPOSER_DOCK);
  const pair = COMPOSER_STATS_IDS.map(id => entries.filter(entry => entry.options.id === id));
  return pair.every(([entry, ...rest], order) => {
    const elected = winners.filter(winner => winner.options.id === COMPOSER_STATS_IDS[order]);
    return rest.length === 0 && elected.length === 1 && entry === elected[0] &&
      entry.options.order === order && (entry.options.priority ?? 0) === 0 &&
      entry.locale === 'chat' && entry.store === undefined && entry.children === undefined &&
      typeof entry.inject === 'function';
  }) && pair[0][0].inject === pair[1][0].inject;
}

function formatComposerCache(read, input) {
  if (input === 0) return null;
  if (read === input) return '100';
  // Work in exact percentage units. Add a decimal only if the current
  // precision would turn a partial hit into a displayed full hit.
  const denominator = BigInt(input);
  let numerator = BigInt(read) * 100n;
  let full = 100n;
  let places = 0;
  let units;
  do {
    units = (2n * numerator + denominator) / (2n * denominator);
    if (units < full) break;
    numerator *= 10n;
    full *= 10n;
    places += 1;
  } while (true);
  const digits = String(units);
  return places === 0 ? digits : digits.slice(0, -places) + '.' + digits.slice(-places);
}

function formatComposerStatsDuration(ms, t) {
  const seconds = ms / 1000;
  if (seconds < 60) return t('stats.seconds', { seconds: Math.round(seconds * 10) / 10 });
  const total = Math.round(seconds);
  return t('stats.minutes', { minutes: Math.floor(total / 60), seconds: total % 60 });
}

function deriveComposerStats(stats, usage, mode, t) {
  let activity = null, billing = null;
  if (mode !== 'detailed' && mode !== 'compact') return { activity, usage: billing };
  const count = value => Number.isSafeInteger(value) && value >= 0;
  const duration = value => Number.isFinite(value) && value >= 0;
  const exact = value => composerContextExact(value, t);
  const join = (primary, secondary) => secondary === null ? primary : primary + ' · ' + secondary;

  if (stats && [stats.turns, stats.steps, stats.ttftSteps, stats.decodeTokens].every(count) &&
      [stats.llmMs, stats.toolMs, stats.ttftMs, stats.decodeMs].every(duration)) {
    const tps = stats.decodeMs > 0 ? stats.decodeTokens / (stats.decodeMs / 1000) : null;
    const speed = Number.isFinite(tps) ? t('stats.speed', { tps: tps >= 10 ? Math.round(tps) : Math.round(tps * 10) / 10 }) : null;
    if (tps === null || speed !== null) {
      if (mode === 'compact') {
        if (speed !== null) activity = { value: speed, details: [] };
      } else if (stats.steps > 0) {
        const counts = t('stats.counts', { turns: stats.turns, steps: stats.steps });
        const details = [];
        if (stats.llmMs > 0) details.push(['stats.llm', formatComposerStatsDuration(stats.llmMs, t)]);
        if (stats.toolMs > 0) details.push(['stats.tool', formatComposerStatsDuration(stats.toolMs, t)]);
        if (stats.ttftSteps > 0) details.push(['stats.ttft', formatComposerStatsDuration(stats.ttftMs / stats.ttftSteps, t)]);
        if (speed !== null) details.push(['stats.decode', speed]);
        activity = { value: join(counts, speed), titleValue: counts, details };
      }
    }
  }

  if (usage) {
    const { uncachedInputTokens, cacheReadTokens, cacheWriteTokens, outputTokens } = usage;
    if ([uncachedInputTokens, cacheReadTokens, cacheWriteTokens, outputTokens].every(count)) {
      const input = uncachedInputTokens + cacheReadTokens + cacheWriteTokens;
      const total = input + outputTokens;
      if (count(total) && total > 0) {
        const percent = formatComposerCache(cacheReadTokens, input);
        const cache = percent === null ? null : t('stats.cache', { percent });
        if (mode === 'compact') {
          if (cache !== null) billing = { value: cache, details: [] };
        } else {
          const details = [];
          if (percent !== null) details.push(['stats.cacheLabel', percent + '%']);
          details.push(['stats.input', exact(uncachedInputTokens)], ['stats.cacheRead', exact(cacheReadTokens)]);
          if (cacheWriteTokens > 0) details.push(['stats.cacheWrite', exact(cacheWriteTokens)]);
          details.push(['stats.output', exact(outputTokens)]);
          billing = {
            value: join(t('stats.tokens', { count: formatComposerContextTokens(total) }), cache),
            titleValue: t('stats.tokens', { count: exact(total) }),
            details
          };
        }
      }
    }
  }
  return { activity, usage: billing };
}

const COMPOSER_CONTEXT_RIGHT = 'conversation.input.right';
const COMPOSER_CONTEXT_MODEL = 'conversation.input.model';
const COMPOSER_CONTEXT_RETIRED = 'data-dsc-context-retired';
const COMPOSER_CONTEXT_EMPTY = 'data-dsc-context-empty';

// Only the renderer's public transparent wrappers may be crossed. A foreign
// element remains an entity, even when it happens to use display: contents.
function composerContextTransparent(node) {
  return node?.nodeType === 1 && !node.hasAttribute('data-slot') &&
    node.matches('[data-slot-item], [data-slot-children]');
}

function composerContextParent(node) {
  let parent = node?.parentElement;
  while (composerContextTransparent(parent)) parent = parent.parentElement;
  return parent;
}

function composerContextEntities(node) {
  const entities = [];
  for (const child of node?.childNodes ?? []) {
    if (composerContextTransparent(child)) entities.push(...composerContextEntities(child));
    else if (child.nodeType === 1 || (child.nodeType === 3 && child.textContent.trim() !== '')) entities.push(child);
  }
  return entities;
}

function composerContextLayout(trigger) {
  const card = trigger?.closest('[data-composer-card]');
  const root = composerContextParent(card);
  const right = trigger?.closest('[data-slot="' + COMPOSER_CONTEXT_RIGHT + '"]');
  const controls = composerContextParent(right);
  const siblings = composerContextEntities(root), seats = composerContextEntities(controls);
  const dock = siblings[siblings.indexOf(card) + 1];
  return { card, root, right, controls, dock, modelSlot: seats[seats.indexOf(right) + 1] };
}

function composerContextVisible(node) {
  return node?.nodeType === 1 && !!node.getClientRects().length &&
    !node.closest('[hidden], [inert], [aria-hidden="true"]') &&
    node.ownerDocument.defaultView.getComputedStyle(node).visibility === 'visible';
}

function composerContextRingFits(trigger, model) {
  if (trigger.disabled || trigger.parentElement.closest('[inert], [hidden], [aria-hidden="true"]')) return false;
  // Measure the candidate in its final flex position without retiring anything
  // or exposing an intermediate paint. Keep the hidden state itself unchanged.
  const measuring = 'data-dsc-context-measuring';
  trigger.setAttribute(measuring, '');
  try {
    const ring = trigger.getBoundingClientRect(), button = model.getBoundingClientRect();
    const css = trigger.ownerDocument.defaultView.getComputedStyle(trigger);
    return ring.width > 0 && ring.height > 0 && button.width > 0 && button.height > 0 &&
      ring.right <= button.left + 0.5 && Math.abs((ring.top + ring.bottom - button.top - button.bottom) / 2) <= 2 &&
      css.visibility === 'visible' && css.pointerEvents !== 'none' &&
      (trigger.checkVisibility?.({ opacityProperty: true }) ?? true);
  } finally {
    trigger.removeAttribute(measuring);
  }
}

function composerContextTargets(layout, model, expected) {
  const { root, right, controls, dock, modelSlot } = layout;
  if (!root || !right?.matches('[data-slot="' + COMPOSER_CONTEXT_RIGHT + '"]') ||
      modelSlot?.nodeType !== 1 || !modelSlot.matches('[data-slot="' + COMPOSER_CONTEXT_MODEL + '"]') ||
      !composerContextVisible(controls) || !composerContextVisible(model) ||
      dock?.nodeType !== 1 || !dock.matches('[data-composer-dock]') ||
      composerContextEntities(root).filter(node => node.matches?.('[data-composer-dock], [data-composer-card]')).length !== 2) return null;

  const outlets = dock.querySelectorAll('[data-slot="' + COMPOSER_DOCK + '"]');
  const outlet = outlets[0];
  if (outlets.length !== 1 || composerContextParent(outlet) !== dock || outlet.querySelector('[data-slot-error]')) return null;
  const targets = [];
  for (const id of COMPOSER_STATS_IDS) {
    const nodes = outlet.querySelectorAll('[data-composer-stat="' + id + '"]');
    const node = nodes[0];
    if (nodes.length !== Number(!!expected[id])) return null;
    if (!node) continue;
    const buttons = node.querySelectorAll('button[aria-haspopup="dialog"]');
    if (composerContextParent(node) !== outlet || node.tagName !== 'SPAN' || buttons.length !== Number(expected[id] === 'detail') ||
        (buttons.length && !node.style.anchorName?.startsWith('--dsh-stat-'))) return null;
    targets.push(node);
  }

  const meters = composerContextEntities(dock).filter(node => node.style?.anchorName?.startsWith('--dsh-context-'));
  if (meters.length !== Number(expected.context)) return null;
  if (meters.length) {
    if (meters[0].tagName !== 'SPAN' || meters[0].querySelectorAll('button[aria-haspopup="dialog"]').length !== 1) return null;
    targets.push(meters[0]);
  }
  const focus = root.ownerDocument.activeElement;
  if (targets.some(node => node.contains(focus) || node.querySelector('button[aria-expanded="true"]'))) return null;

  const empty = !composerContextEntities(dock).some(node => node !== outlet && !targets.includes(node)) &&
    !composerContextEntities(outlet).some(node => !targets.includes(node));
  return { targets, empty };
}

// The plugin owns only these marks. The host keeps every node in its original
// tree, including dialogs, unknown dock contents and the elected registrations.
function useComposerContextTakeover(slots, anchor, expected) {
  const [ready, setReady] = useState(false);
  const latest = useRef(expected), refresh = useRef(null);
  useLayoutEffect(() => {
    latest.current = expected;
    refresh.current?.();
  }, [expected]);
  useLayoutEffect(() => {
    const trigger = anchor.current;
    if (!trigger) return;
    trigger.hidden = true;
    if (typeof slots?.subscribe !== 'function') return;
    const doc = trigger.ownerDocument, view = doc.defaultView;
    let active = true, queued = false, dockOwner = null, marked = [];
    let watched = [], measured = [];
    const replaceMarks = (nodes, dock) => {
      for (const node of marked) if (!nodes.includes(node)) node.removeAttribute(COMPOSER_CONTEXT_RETIRED);
      for (const node of nodes) if (!marked.includes(node)) node.setAttribute(COMPOSER_CONTEXT_RETIRED, '');
      if (dockOwner !== dock) {
        dockOwner?.removeAttribute(COMPOSER_CONTEXT_EMPTY);
        dock?.setAttribute(COMPOSER_CONTEXT_EMPTY, '');
      }
      marked = nodes;
      dockOwner = dock;
    };
    const release = () => {
      if (!trigger.hidden) trigger.hidden = true;
      replaceMarks([], null);
      setReady(false);
    };
    const schedule = () => {
      if (!active || queued) return;
      queued = true;
      // Wait for the host and the seat to finish the same React update.
      queueMicrotask(() => { queued = false; if (active) sync(); });
    };
    // Native Escape can leave focus on the old trigger. Wait until the browser
    // finishes transferring focus (including Tab between two native entries).
    let focusFrame = null;
    const afterDockBlur = () => {
      if (focusFrame !== null) return;
      focusFrame = view.requestAnimationFrame(() => {
        focusFrame = null;
        schedule();
      });
    };
    const mutations = new MutationObserver(schedule), resize = new ResizeObserver(schedule);
    const sync = () => {
      const layout = composerContextLayout(trigger);
      const { root, card, right, controls, dock, modelSlot } = layout;
      const buttons = modelSlot?.nodeType === 1 && modelSlot.matches('[data-slot="' + COMPOSER_CONTEXT_MODEL + '"]')
        ? Array.from(modelSlot.querySelectorAll('button')) : [];
      const nodes = [root, card, controls, dock];
      if (nodes.some((node, index) => node !== watched[index])) {
        mutations.disconnect();
        mutations.observe(doc.body, { attributes: true, attributeFilter: ['data-dsh-codex-style'] });
        if (root) mutations.observe(root, {
          childList: true, characterData: true, subtree: true, attributes: true,
          attributeFilter: ['hidden', 'inert', 'aria-hidden', 'class', 'style', 'data-composer-card', 'data-composer-dock', 'data-slot', 'data-slot-error', 'data-slot-item', 'data-slot-children']
        });
        if (card) mutations.observe(card, { attributes: true, attributeFilter: ['hidden', 'inert', 'aria-hidden', 'data-composer-card'] });
        if (controls) mutations.observe(controls, {
          childList: true, subtree: true, attributes: true,
          attributeFilter: ['hidden', 'inert', 'aria-hidden', 'class', 'style', 'data-slot', 'data-slot-item', 'data-slot-children']
        });
        if (dock?.nodeType === 1) mutations.observe(dock, {
          childList: true, characterData: true, subtree: true, attributes: true,
          attributeFilter: ['aria-expanded', 'aria-haspopup', 'data-composer-stat', 'data-composer-dock', 'style', 'data-slot', 'data-slot-error', 'data-slot-item', 'data-slot-children']
        });
        if (dock !== watched[3]) {
          watched[3]?.removeEventListener('focusout', afterDockBlur);
          dock?.addEventListener('focusout', afterDockBlur);
        }
        watched = nodes;
      }
      const sizes = [controls, card, trigger, ...buttons].filter(Boolean);
      if (sizes.length !== measured.length || sizes.some((node, index) => node !== measured[index])) {
        resize.disconnect();
        for (const node of sizes) resize.observe(node);
        measured = sizes;
      }
      const visible = buttons.filter(composerContextVisible);
      if (!latest.current || !doc.body.hasAttribute('data-dsh-codex-style') || !trigger.isConnected ||
          composerContextParent(trigger) !== right || composerContextEntities(right).at(-1) !== trigger ||
          visible.length !== 1 || !composerStatsUncontested(slots)) return release();
      const result = composerContextTargets(layout, visible[0], latest.current);
      if (!result || !composerContextRingFits(trigger, visible[0])) return release();
      if (focusFrame !== null) return;
      // Commit both surfaces together; React's next render controls the popup,
      // not whether the old and new toolbar buttons are visible simultaneously.
      replaceMarks(result.targets, result.empty ? dock : null);
      if (trigger.hidden) trigger.hidden = false;
      setReady(true);
    };
    const dispose = slots.subscribe(COMPOSER_DOCK, () => {
      if (!composerStatsUncontested(slots)) release();
      schedule();
    });
    refresh.current = schedule;
    view.addEventListener('resize', schedule);
    schedule();
    return () => {
      active = false;
      refresh.current = null;
      mutations.disconnect();
      resize.disconnect();
      watched[3]?.removeEventListener('focusout', afterDockBlur);
      if (focusFrame !== null) view.cancelAnimationFrame(focusFrame);
      view.removeEventListener('resize', schedule);
      dispose();
      trigger.hidden = true;
      replaceMarks([], null);
    };
  }, [slots, anchor]);
  return ready;
}

function composerContextExact(value, t) {
  return String(value).replace(/^(\d+)(?=\.|$)/, integer =>
    integer.replace(/\B(?=(\d{3})+(?!\d))/g, () => t('stats.groupSeparator')));
}

function composerContextReadings(reading, projected, breakdown, summary, stats, t) {
  const details = [];
  if (reading) {
    details.push(['context.usedTokens', (projected ? '~' : '') + composerContextExact(reading.used, t)],
      ['context.capacity', composerContextExact(reading.capacity, t)]);
    for (const [key, label] of [['systemTokens', 'context.system'], ['toolsTokens', 'context.tools'], ['messageTokens', 'context.messages']]) {
      const value = breakdown?.[key];
      if (Number.isFinite(value) && value >= 0) details.push([label, '~' + formatComposerContextTokens(value)]);
    }
  }
  return {
    context: { label: t('context.occupancy'), value: summary, details },
    activity: stats.activity && { ...stats.activity, label: t('stats.activity') },
    usage: stats.usage && { ...stats.usage, label: t('stats.usage') }
  };
}

function ComposerContextSummaryRow({ name, row, choose, surface }) {
  const button = useRef(null), lostFocus = useRef(false);
  const rememberFocus = useCallback(node => {
    const previous = button.current;
    // React detaches the ref before removing the active button.
    if (!node && previous?.ownerDocument.activeElement === previous) lostFocus.current = true;
    button.current = node;
  }, []);
  const action = !!row?.details.length;
  useLayoutEffect(() => {
    if (!lostFocus.current) return;
    lostFocus.current = false;
    const panel = surface.current;
    if (panel && !panel.inert && panel.ownerDocument.activeElement === panel.ownerDocument.body) {
      panel.focus({ preventScroll: true });
    }
  }, [action, surface]);
  if (!row) return null;
  return h(action ? 'button' : 'div', {
    'data-dsc-context-row': name,
    ...(action ? { ref: rememberFocus, type: 'button', onClick: () => choose(name) } : {})
  }, h('span', { className: 'dsc-context-label' }, row.label), h('span', { className: 'dsc-context-value' }, row.value),
  action ? h(Icon, { name: 'back', className: 'dsc-context-chevron', size: 11 }) : null);
}

function ComposerContextPanel({ view, title, rows, t, choose, back, surface }) {
  if (view === 'summary') return h('section', { 'data-dsc-context-panel': view },
    h('h2', { className: 'dsc-context-heading' }, title),
    Object.entries(rows).map(([key, row]) => h(ComposerContextSummaryRow, { key, name: key, row, choose, surface })));
  const detail = rows[view];
  return h('section', { 'data-dsc-context-panel': view },
    h('header', { className: 'dsc-context-detail-header' },
      h('button', { type: 'button', 'data-dsc-context-back': '', 'aria-label': t('context.back'), onClick: () => back(view) },
        h(Icon, { name: 'back', size: 13 })),
      h('h2', { className: 'dsc-context-heading' }, detail.label),
      detail.titleValue && h('span', { className: 'dsc-context-value' }, detail.titleValue)),
    h('dl', { className: 'dsc-composer-context-breakdown' }, detail.details.map(([key, value]) =>
      h(React.Fragment, { key }, h('dt', null, t(key)), h('dd', null, value)))));
}

const COMPOSER_CONTEXT_CLOSED = { phase: 'closed', leaving: false };
const COMPOSER_CONTEXT_REDUCED_MOTION = '(prefers-reduced-motion: reduce)';
const COMPOSER_CONTEXT_EXIT_MS = 160; // Matches dsc-pop-out; interaction ends before this tail.

function ComposerContextSeat({ useProjection, t, slots, settings }) {
  const pressure = useProjection('contextPressure'), breakdown = useProjection('contextBreakdown');
  const sessionStats = useProjection('sessionStats'), usage = useProjection('tokenUsage');
  const accepted = useSource(settings)?.value?.performanceUsage;
  const mode = accepted === undefined ? 'detailed' : accepted;
  const reading = deriveComposerOccupancy(pressure);
  const stats = deriveComposerStats(sessionStats, usage, mode, t);
  const projected = pressure?.projectedTokens != null;
  const title = t('context.title');
  const summary = reading ? t('context.used', { percent: reading.percent }) : t('context.unavailable');
  const tokenLine = reading ? t('context.tokens', {
    used: (projected ? '~' : '') + formatComposerContextTokens(reading.used), total: formatComposerContextTokens(reading.capacity)
  }) : t('context.tokensUnavailable');
  const rows = composerContextReadings(reading, projected, breakdown, summary, stats, t);

  const anchor = useRef(null), panel = useRef(null), timer = useRef(null);
  const restoringFocus = useRef(false), backTo = useRef(null);
  const activityFace = stats.activity ? (stats.activity.details.length ? 'detail' : 'plain') : null;
  const usageFace = stats.usage ? (stats.usage.details.length ? 'detail' : 'plain') : null;
  const supported = mode === 'detailed' || mode === 'compact', hasContext = reading !== null;
  const expected = useMemo(() => supported ? { activity: activityFace, usage: usageFace, context: hasContext } : null,
    [supported, activityFace, usageFace, hasContext]);
  const ready = useComposerContextTakeover(slots, anchor, expected);
  const [{ phase, leaving }, setPopup] = useState(COMPOSER_CONTEXT_CLOSED);
  const view = Object.hasOwn(rows, phase) && !rows[phase]?.details.length ? 'summary' : phase;
  const preview = ready && view === 'preview';
  const opened = ready && !leaving && view !== 'closed' && view !== 'preview';
  const exiting = ready && leaving;
  const id = useId();

  const show = useCallback(phase => setPopup({ phase, leaving: false }), []);
  const cancelPreview = useCallback(() => { clearTimeout(timer.current); timer.current = null; }, []);
  const close = useCallback(() => {
    cancelPreview();
    backTo.current = null;
    const animate = !window.matchMedia(COMPOSER_CONTEXT_REDUCED_MOTION).matches;
    setPopup(current => {
      if (current.leaving || current.phase === 'closed') return current;
      return animate && current.phase !== 'preview' ? { ...current, leaving: true } : COMPOSER_CONTEXT_CLOSED;
    });
  }, [cancelPreview]);
  const closeByEscape = useCallback(() => {
    restoringFocus.current = true;
    close();
    queueMicrotask(() => { restoringFocus.current = false; });
  }, [close]);
  const back = useCallback(key => { backTo.current = key; show('summary'); }, [show]);
  const detailEscape = useCallback(event => {
    if (view === 'summary') return false;
    event.preventDefault();
    event.stopPropagation();
    back(view);
    return true;
  }, [view, back]);

  useLayoutEffect(() => {
    if (!ready) {
      backTo.current = null;
      setPopup(COMPOSER_CONTEXT_CLOSED);
    }
    return cancelPreview;
  }, [ready, cancelPreview]);

  // Keep only the painted surface on close, never its dialogs or hit areas.
  useEffect(() => {
    if (!exiting) return;
    const motion = window.matchMedia(COMPOSER_CONTEXT_REDUCED_MOTION);
    const finish = () => setPopup(current => current.leaving ? COMPOSER_CONTEXT_CLOSED : current);
    if (motion.matches) { finish(); return; }
    const changed = () => { if (motion.matches) finish(); };
    const exitTimer = setTimeout(finish, COMPOSER_CONTEXT_EXIT_MS);
    motion.addEventListener('change', changed);
    return () => { clearTimeout(exitTimer); motion.removeEventListener('change', changed); };
  }, [exiting]);

  useLayoutEffect(() => {
    if (!opened || !panel.current) return;
    panel.current.scrollTop = 0;
    if (view !== 'summary') {
      panel.current.querySelector('[data-dsc-context-back]')?.focus({ preventScroll: true });
      return;
    }
    const key = backTo.current ?? (phase !== view ? phase : null);
    backTo.current = null;
    if (key) (panel.current.querySelector('button[data-dsc-context-row="' + key + '"]') ?? panel.current).focus();
    if (phase !== view) show(view);
  }, [opened, phase, view, show]);

  useEffect(() => {
    if (!preview) return;
    const followsMouse = event => event.pointerType === 'mouse' && !anchor.current?.matches(':focus-visible');
    const move = event => {
      if (!followsMouse(event)) return;
      if (anchor.current?.contains(event.target) || panel.current?.contains(event.target)) return;
      const a = anchor.current?.getBoundingClientRect(), b = panel.current?.getBoundingClientRect();
      if (a && b && event.clientX >= Math.min(a.left, b.left) && event.clientX <= Math.max(a.right, b.right) &&
          event.clientY >= Math.min(a.bottom, b.bottom) && event.clientY <= Math.max(a.top, b.top)) return;
      close();
    };
    const leaveViewport = event => {
      if (event.relatedTarget === null && followsMouse(event)) close();
    };
    document.addEventListener('pointermove', move);
    document.addEventListener('pointerout', leaveViewport);
    return () => {
      document.removeEventListener('pointermove', move);
      document.removeEventListener('pointerout', leaveViewport);
    };
  }, [preview, close]);

  return h(React.Fragment, null,
    h('button', {
      ref: anchor, type: 'button', 'data-dsc-composer-context-trigger': '',
      'aria-haspopup': 'dialog', 'aria-label': title + ' · ' + summary, 'aria-expanded': opened,
      'aria-describedby': preview ? id : undefined, 'aria-controls': opened ? id : undefined,
      onPointerEnter: event => {
        if (event.pointerType !== 'mouse' || phase !== 'closed') return;
        cancelPreview();
        timer.current = setTimeout(() => { timer.current = null; show('preview'); }, 200);
      },
      onPointerLeave: cancelPreview,
      onFocus: event => {
        if (restoringFocus.current || !event.currentTarget.matches(':focus-visible')) return;
        cancelPreview();
        setPopup(current => current.phase === 'closed' ? { phase: 'preview', leaving: false } : current);
      },
      onBlur: () => { if (!opened) close(); },
      onClick: () => { if (opened) close(); else { cancelPreview(); show('summary'); } }
    }, h(ComposerContextRing, { percent: reading?.percent })),
    (preview || opened || exiting) && h(Popover, {
      key: preview ? 'preview' : 'window', anchor, panelRef: panel, id, onClose: close, onEscape: closeByEscape, exiting,
      role: preview ? 'tooltip' : 'dialog', label: opened ? title : undefined, placement: 'top-center',
      width: preview ? 160 : 308, anchorGap: preview ? 4 : 6, autoFocus: opened, keyboardMode: 'dialog',
      fitAnchorViewport: true, deferEscape: opened ? detailEscape : undefined,
      className: preview ? 'dsc-composer-context-preview' : 'dsc-composer-context-details'
    }, preview ? h('div', { className: 'dsc-composer-context-summary' },
      h('div', { 'data-dsc-context-line': 'title' }, title),
      h('div', { 'data-dsc-context-line': 'used' }, summary),
      h('div', { 'data-dsc-context-line': 'tokens' }, tokenLine)) :
      h(ComposerContextPanel, { key: view, view, title, rows, t, choose: show, back, surface: panel })));
}

function mountComposerContext(ctx) {
  const name = COMPOSER_CONTEXT_RIGHT, { slots } = ctx;
  const settings = ctx.configForms?.get?.('ui-chat');
  if (typeof settings?.getSnapshot !== 'function' || typeof settings.subscribe !== 'function') return;
  ctx.effect(() => ctx.locale.register(COMPOSER_CONTEXT_LOCALE, COMPOSER_CONTEXT_MESSAGES), 'codex-style: composer context locale');
  return slots.inject(name, () => slots.register({
    name, id: 'codex-style:composer-context', order: 1000, locale: COMPOSER_CONTEXT_LOCALE
  }, function ComposerContextEntry(props) {
    if (!props.sessionId || typeof props.useProjection !== 'function') return null;
    return h(ComposerContextSeat, { ...props, key: props.sessionId, slots, settings });
  }));
}
