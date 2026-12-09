const SESSION_SUMMARY_LOCALE = 'codexStyleSessionSummary';
const SUMMARY_ABSENT = { getSnapshot: () => undefined, subscribe: () => () => {} };

const summaryText = value => typeof value === 'string' && value.trim() !== '';
const summaryRecord = value => value !== null && typeof value === 'object' && !Array.isArray(value);

function collectSummaryOutputs(chat) {
  const outputs = new Map();
  for (const turn of chat?.timeline?.turnOrder ?? []) {
    const presented = chat.timeline.turns.get(turn)?.data.get('deliverables')?.presented;
    if (!Array.isArray(presented)) continue;
    for (const row of presented) {
      if (!summaryText(row?.path) || !Number.isSafeInteger(row.seq) || row.seq < 0 ||
          !Number.isSafeInteger(row.index) || row.index < 0) continue;
      const previous = outputs.get(row.path);
      if (!previous || row.seq > previous.seq || (row.seq === previous.seq && row.index > previous.index)) {
        outputs.set(row.path, { path: row.path, seq: row.seq, index: row.index });
      }
    }
  }
  return [...outputs.values()].sort((a, b) => b.seq - a.seq || b.index - a.index);
}

function summaryWebUrl(value) {
  if (!summaryText(value)) return null;
  try {
    const url = new URL(value);
    return (url.protocol === 'https:' || url.protocol === 'http:') && !url.username && !url.password ? url : null;
  } catch {
    return null;
  }
}

// Match only the paired, settled root web result schema; transcript text never becomes a source.
function summaryWebResult(result) {
  if (result?.kind !== 'tool-result' || result.parentCallId !== undefined || result.isError !== false ||
      !result.call || !summaryRecord(result.meta) || typeof result.meta.truncated !== 'boolean') return null;
  const { call, meta } = result;
  let args;
  try { args = JSON.parse(call.argsRaw); } catch { return null; }
  if (!summaryRecord(args)) return null;
  if (call.name === 'web_search') {
    if (!Array.isArray(args.queries) || !args.queries.length || !args.queries.every(summaryText) ||
        (meta.answer !== undefined && typeof meta.answer !== 'string') ||
        !Array.isArray(meta.sources) || !meta.sources.every(source => summaryRecord(source) && typeof source.url === 'string' &&
          ['title', 'snippet', 'publishedAt'].every(key => source[key] === undefined || typeof source[key] === 'string'))) return null;
    return { search: true, truncated: meta.truncated, sources: meta.sources };
  }
  if (call.name !== 'web_fetch' || !summaryWebUrl(args.url) || !summaryWebUrl(meta.url) ||
      !Number.isInteger(meta.statusCode) || meta.statusCode < 200 || meta.statusCode >= 300) return null;
  return { search: false, truncated: meta.truncated, sources: [{ url: meta.url }] };
}

function collectSummaryChatFacts(chat) {
  const attachments = new Map(), webSources = new Map();
  const messages = [];
  let hasWebSearch = false, webTruncated = false;
  for (const node of chat?.nodes?.values() ?? []) {
    if (node.kind === 'user' || node.kind === 'steering') messages.push(node);
    if (node.kind !== 'tool-call') continue;
    const result = summaryWebResult(node.data?.root);
    if (!result) continue;
    hasWebSearch ||= result.search;
    webTruncated ||= result.truncated;
    for (const entry of result.sources) {
      const target = summaryWebUrl(entry.url);
      if (!target) continue;
      const url = target.href;
      target.hash = '';
      if (!webSources.has(target.href)) webSources.set(target.href, { url, title: entry.title });
    }
  }
  for (const message of messages.sort((a, b) => a.anchorSeq - b.anchorSeq)) {
    for (const block of message.data?.content ?? []) {
      const id = block?.attachment?.attachmentId;
      if ((block?.type !== 'file' && block?.type !== 'image') || !summaryText(id) || attachments.has(id)) continue;
      const { name } = block.attachment;
      attachments.set(id, { id, type: block.type, name: summaryText(name) ? name : undefined });
    }
  }
  return { outputs: collectSummaryOutputs(chat), attachments: [...attachments.values()], webSources: [...webSources.values()], hasWebSearch, webTruncated };
}

function selectSummarySubagents(sessionId, sessionsSnapshot, statuses) {
  const rows = new Map();
  const catalog = sessionsSnapshot.projectionsBySession?.[sessionId]?.values?.subagentCatalog;
  if (!Array.isArray(catalog)) return [];
  for (const entry of catalog) {
    if (!summaryText(entry?.id) || rows.has(entry.id) ||
        !['external', 'one-shot', 'continuable', 'unknown'].includes(entry.mode)) continue;
    const { id, mode } = entry;
    const summary = sessionsSnapshot.byId?.[id], projection = sessionsSnapshot.projectionsBySession?.[id];
    const running = statuses?.get(id)?.running ?? summary?.running;
    const timing = projection?.values?.subagentTiming ?? summary?.projectionValues?.subagentTiming;
    const status = mode === 'external' ? 'unknownStatus' : running === true ? 'running'
      : timing?.lastTurnCompleted === true && !timing.active ? 'completed' : 'unknownStatus';
    rows.set(id, {
      id, mode, status,
      title: [summary?.displayTitle, entry.label, entry.name, id].find(summaryText),
      navigable: mode !== 'external' && summary?.formatStatus !== 'migration-required' &&
        projection?.state !== 'migration-required' && projection?.state !== 'error'
    });
  }
  return [...rows.values()];
}

function summaryHistoryCoverage(session, provider, published) {
  if (!session || session.removed || !provider || session.openState === 'error') return 'unavailable';
  if (session.openState !== 'open' || !published) return 'loading';
  return session.hasMore || session.loadingOlder || ['loading', 'pendingConsumption'].includes(session.historyLoadStatus)
    ? 'partial' : 'ready';
}

function summaryCatalogCoverage(projection, refreshFailed = false) {
  const present = Array.isArray(projection?.values?.subagentCatalog);
  if (refreshFailed || ['migration-required', 'error'].includes(projection?.state)) return present ? 'partial' : 'unavailable';
  if (projection?.state === 'loading') return present ? 'partial' : 'loading';
  if (present) return 'ready';
  return projection?.state === 'ready' ? 'unavailable' : 'loading';
}

function summaryRegistrySource(registry) {
  return { subscribe: listener => registry.subscribe(listener), getSnapshot: () => registry.entries() };
}

function summaryChatSource(ctx, binding, registered) {
  if (!binding || !registered) return SUMMARY_ABSENT;
  try { return ctx.uiConversation.binding(binding).target('chat'); }
  catch { return SUMMARY_ABSENT; }
}

// Borrow only the generation that is already on screen. Invalidation aborts even before React unmounts.
function beginSessionSummary(ctx, sessionId, lifetime, onInvalidate) {
  const binding = ctx.sessions.binding(sessionId);
  const mounted = ctx.sidebarRight.mounted;
  const controller = new AbortController();
  const { signal } = controller;
  const isCurrent = () => !signal.aborted && !lifetime.aborted && mounted.getSnapshot() === sessionId &&
    ctx.sessions.binding(sessionId) === binding;
  const close = () => controller.abort();
  const invalidate = () => { if (!signal.aborted) { close(); onInvalidate(); } };
  const check = () => { if (!isCurrent()) invalidate(); };
  const dispose = [mounted.subscribe(check), ctx.sessions.list.subscribe(check), ctx.on('connection/reset', invalidate)];
  lifetime.addEventListener('abort', invalidate, { once: true });
  signal.addEventListener('abort', () => {
    lifetime.removeEventListener('abort', invalidate);
    for (const off of dispose) off();
  }, { once: true });
  check();
  return { sessionId, binding, signal, isCurrent, close };
}

async function openSummaryOutput(ctx, scope, row) {
  if (!scope.binding || !scope.isCurrent() ||
      !ctx.uiConversation.events.entries().some(entry => entry.kind === 'deliverables')) return;
  const registered = ctx.uiConversation.views.entries().some(entry => entry.target === 'chat');
  const current = summaryChatSource(ctx, scope.binding, registered).getSnapshot();
  if (!collectSummaryOutputs(current).some(item => item.path === row.path && item.seq === row.seq && item.index === row.index)) return;
  const query = new URLSearchParams({ sessionId: scope.sessionId, seq: String(row.seq), index: String(row.index) });
  let status;
  try {
    const result = await fetch('api/present.open?' + query, { method: 'POST', signal: scope.signal });
    if (!result.ok) status = result.status === 422 ? 'openUnavailable' : 'openError';
  } catch {
    status = 'openError';
  }
  return scope.isCurrent() ? status : undefined;
}

function summaryChildAddress(ctx, sessionId, row) {
  if (!row?.navigable) return null;
  const address = ctx.sessions.subagentAddress(row.id);
  if (address?.parentSessionId !== sessionId || address.childSessionId !== row.id) return null;
  return { parentSessionId: sessionId, childSessionId: row.id, mode: row.mode };
}

function openSummarySubagent(ctx, scope, id) {
  if (!scope.binding || !scope.isCurrent()) return false;
  const row = selectSummarySubagents(scope.sessionId, ctx.sessions.list.getSnapshot()).find(item => item.id === id);
  const address = summaryChildAddress(ctx, scope.sessionId, row);
  if (!address) return false;
  ctx.uiWorkspace.openSession(address);
  return true;
}

function prepareSummaryDraft(ctx, scope, prompt) {
  if (!scope.binding || !scope.isCurrent()) return 'blocked';
  try { return ctx.conversation.input.requestDraftInitialization(scope.binding, { prompt, whenDraftExists: 'keep' }); }
  catch { return 'blocked'; }
}

function summaryEditableComposer(marker, sessionId) {
  // Read the main panel's public DOM landmarks only to check whether focus can be handed off.
  const main = marker?.closest('[data-slot="conversation.header"]')?.parentElement;
  const content = [...(main?.children ?? [])].find(node =>
    node.matches('[data-conversation-content]') && node.getAttribute('data-conversation-session') === sessionId);
  const scroll = content?.querySelector('[data-conversation-scroll]');
  const seat = [...(scroll?.children ?? [])].find(node => node.matches('[data-composer-seat]'));
  const input = seat?.querySelector('[data-composer-input][contenteditable="true"]');
  return input?.getClientRects().length && !input.closest('[inert], [hidden], [aria-disabled="true"]') ? input : null;
}

function useSummaryComposer(marker, sessionId) {
  const [available, setAvailable] = useState(false);
  useLayoutEffect(() => {
    const main = marker.current?.closest('[data-slot="conversation.header"]')?.parentElement;
    if (!main) return undefined;
    const sync = () => setAvailable(Boolean(summaryEditableComposer(marker.current, sessionId)));
    sync();
    const observer = new MutationObserver(records => {
      // Chat mutations do not affect the main seat unless its composer or its container changes.
      if (records.some(({ target }) => !target.closest?.('[data-conversation-scroll]') ||
          target.matches?.('[data-conversation-scroll]') || target.closest?.('[data-composer-seat]'))) sync();
    });
    observer.observe(main, {
      childList: true, subtree: true, attributes: true,
      attributeFilter: ['contenteditable', 'data-conversation-session', 'inert', 'hidden', 'aria-disabled']
    });
    return () => observer.disconnect();
  }, [marker, sessionId]);
  return available;
}

function summaryNotice(t, coverage, count, emptyKey, partialKey = 'partialHistory') {
  const key = coverage === 'ready' ? count ? null : emptyKey : coverage === 'partial' ? partialKey : coverage;
  return key && h('div', { className: 'dsc-summary-notice', role: 'status' }, t(key));
}

function summarySection(t, label, action, ...rows) {
  return h('section', { className: 'dsc-summary-section', 'aria-label': t(label) },
    h('div', { className: 'dsc-summary-section-heading' }, h('h2', null, t(label)), action),
    ...rows);
}

function summaryPlus(t, key, onClick) {
  return h('button', {
    type: 'button', className: 'dsc-summary-plus', title: t(key), 'aria-label': t(key), onClick
  }, h(Icon, { name: 'plus', size: 14 }));
}

function SessionSummaryContent({ ctx, scope, marker, t, useSessionStatus, close }) {
  const { binding, sessionId } = scope;
  const views = useSource(useMemo(() => summaryRegistrySource(ctx.uiConversation.views), [ctx.uiConversation.views]));
  const events = useSource(useMemo(() => summaryRegistrySource(ctx.uiConversation.events), [ctx.uiConversation.events]));
  const chatRegistered = views.some(entry => entry.target === 'chat');
  const deliverables = events.some(entry => entry.kind === 'deliverables');
  const source = useMemo(() => summaryChatSource(ctx, binding, chatRegistered), [ctx, binding, chatRegistered]);
  const chat = useSource(source);
  const session = useSource(binding?.session ?? SUMMARY_ABSENT);
  const sessions = useSource(ctx.sessions.list);
  const statuses = useSessionStatus(value => value);
  const facts = useMemo(() => collectSummaryChatFacts(chat), [chat]);
  const subagents = useMemo(() => binding ? selectSummarySubagents(sessionId, sessions, statuses) : [],
    [binding, sessionId, sessions, statuses]);
  const [projectionFailed, setProjectionFailed] = useState(false);
  const projectionStarted = useRef(false);
  useEffect(() => {
    if (!binding || !scope.isCurrent() || projectionStarted.current) return;
    projectionStarted.current = true;
    void (async () => {
      try { await ctx.sessions.refreshProjections(sessionId); }
      catch { if (scope.isCurrent()) setProjectionFailed(true); }
    })();
  }, [ctx, binding, scope, sessionId]);

  const [detail, setDetail] = useState(false);
  const sourceNavigation = useRef(null);
  const focusSourceNavigation = useRef(false);
  const showSourceDetail = visible => {
    focusSourceNavigation.current = true;
    setDetail(visible);
  };
  useLayoutEffect(() => {
    if (!focusSourceNavigation.current) return;
    focusSourceNavigation.current = false;
    sourceNavigation.current?.focus();
  }, [detail]);
  const [inputNotice, setInputNotice] = useState(null);
  const [outputStatus, setOutputStatus] = useState({});
  const pendingOutputs = useRef(new Set());
  const editable = useSummaryComposer(marker, sessionId);
  const composerAvailable = editable && Boolean(binding) && typeof ctx.conversation.input?.for === 'function';
  if (!scope.isCurrent()) return null;

  const focusComposer = () => {
    if (!scope.isCurrent() || !binding || !summaryEditableComposer(marker.current, sessionId)) return false;
    try {
      ctx.conversation.input.for(binding.ctx).focus();
      close();
      return true;
    } catch { return false; }
  };
  const createOutput = () => {
    if (!scope.isCurrent() || !summaryEditableComposer(marker.current, sessionId)) return;
    const result = prepareSummaryDraft(ctx, scope, t('outputDraftPrompt'));
    if (result === 'blocked') setInputNotice('draftBlocked');
    else if (!focusComposer()) setInputNotice('unavailable');
  };
  const sourceHandoff = () => { if (!focusComposer()) setInputNotice('unavailable'); };
  const runOpen = async (row, key) => {
    if (!scope.isCurrent() || pendingOutputs.current.has(key) || outputStatus[key] === 'openUnavailable') return;
    pendingOutputs.current.add(key);
    setOutputStatus(previous => ({ ...previous, [key]: 'opening' }));
    const status = await openSummaryOutput(ctx, scope, row);
    if (!scope.isCurrent()) return;
    pendingOutputs.current.delete(key);
    setOutputStatus(previous => ({ ...previous, [key]: status }));
  };

  const coverage = summaryHistoryCoverage(session, source !== SUMMARY_ABSENT, Boolean(chat));
  const outputs = deliverables && coverage !== 'unavailable' ? facts.outputs : [];
  const catalog = binding && !session?.removed ? summaryCatalogCoverage(sessions.projectionsBySession?.[sessionId], projectionFailed) : 'unavailable';
  const outputRows = outputs.map(row => {
    const key = row.seq + ':' + row.index;
    const status = outputStatus[key];
    return h('div', { key },
      h('button', {
        type: 'button', className: 'dsc-summary-row', title: row.path,
        disabled: status === 'opening' || status === 'openUnavailable', onClick: () => void runOpen(row, key)
      }, h(Icon, { name: 'file', size: 14 }),
      h('span', { className: 'dsc-summary-label' }, row.path.split(/[\\/]/).filter(Boolean).at(-1) || row.path)),
      status && h('div', { className: 'dsc-summary-notice', role: 'status' }, t(status)));
  });
  const agentRows = catalog !== 'unavailable' ? subagents.map(row => {
    const content = [h(IconAgentPresetOutlineRegular, { key: 'icon', size: 14, 'aria-hidden': true }),
      h('span', { className: 'dsc-summary-label', key: 'label' }, row.title),
      h('span', { className: 'dsc-summary-meta', key: 'status', 'data-summary-status': row.status }, t(row.status))];
    if (!summaryChildAddress(ctx, sessionId, row)) return h('div', { key: row.id, className: 'dsc-summary-row', title: row.title }, content);
    return h('button', { key: row.id, className: 'dsc-summary-row', type: 'button', title: row.title,
      onClick: () => { if (openSummarySubagent(ctx, scope, row.id)) close(); } }, content);
  }) : [];

  const sourceRows = coverage !== 'unavailable' ? [
    ...facts.attachments.map(row => {
      const name = row.name || (row.type === 'image' ? t('imageAttachment') : row.id);
      return h('div', { key: 'file:' + row.id, className: 'dsc-summary-row', title: name },
        h(Icon, { name: 'file', size: 14 }), h('span', { className: 'dsc-summary-label' }, name));
    }),
    ...facts.webSources.map(row => h('a', {
      key: 'web:' + row.url, className: 'dsc-summary-row',
      href: row.url, title: row.url, target: '_blank', rel: 'noopener noreferrer',
      onClick: event => { if (!scope.isCurrent()) event.preventDefault(); }
    }, h(Icon, { name: 'link', size: 14 }), h('span', { className: 'dsc-summary-label' }, row.title || row.url)))
  ] : [];
  const search = coverage !== 'unavailable' && facts.hasWebSearch;
  const sourcesNotice = summaryNotice(t, coverage, sourceRows.length + Number(search), 'emptySources');
  const truncation = coverage !== 'unavailable' && facts.webTruncated &&
    h('div', { className: 'dsc-summary-notice', role: 'status' }, t('truncatedWeb'));
  const composerNotice = inputNotice && h('div', { className: 'dsc-summary-notice', role: 'status' }, t(inputNotice));

  if (detail) return summarySection(t, 'sourceDetails', h('button', {
    ref: sourceNavigation, className: 'dsc-summary-plus', type: 'button',
    title: t('back'), 'aria-label': t('back'), onClick: () => showSourceDetail(false)
  }, h(Icon, { name: 'back', size: 14 })), ...sourceRows,
    search && sourceRows.length === 0 && h('div', { className: 'dsc-summary-row' }, t('webSearch')), sourcesNotice, truncation);

  return h(React.Fragment, null,
    summarySection(t, 'outputs', composerAvailable && typeof ctx.conversation.input.requestDraftInitialization === 'function' &&
      summaryPlus(t, 'createOutput', createOutput),
      ...outputRows, summaryNotice(t, deliverables ? coverage : 'unavailable', outputRows.length, 'emptyOutputs'), composerNotice),
    summarySection(t, 'subagents', null, ...agentRows,
      summaryNotice(t, catalog, agentRows.length, 'emptySubagents', 'partialCatalog')),
    summarySection(t, 'sources', composerAvailable && summaryPlus(t, 'addSource', sourceHandoff),
      ...sourceRows.slice(0, 3), search && h('div', { className: 'dsc-summary-row' },
        h(IconGlobeOutlineRegular, { size: 14, 'aria-hidden': true }), h('span', { className: 'dsc-summary-label' }, t('webSearch'))),
      sourcesNotice, truncation,
      (sourceRows.length > 3 || search && sourceRows.length > 0) && h('button', {
        ref: sourceNavigation, className: 'dsc-summary-row dsc-summary-details', type: 'button', onClick: () => showSourceDetail(true)
      }, h(Icon, { name: 'link', size: 14 }), t('viewAll'))));
}

function makeSessionSummaryEntry(ctx, lifetime) {
  const mounted = ctx.sidebarRight.mounted;
  if (!mounted) return () => null;
  return function SessionSummaryEntry(props) {
    const sessionId = useSource(mounted);
    return sessionId && sessionId === props.sessionId
      ? h(SessionSummarySeat, { ...props, ctx, lifetime, key: sessionId }) : null;
  };
}

function SessionSummarySeat({ ctx, lifetime, sessionId, t, useSessionStatus }) {
  const marker = useRef(null);
  const anchor = useRef(null);
  const targetRef = useRef(undefined);
  const scopeRef = useRef(null);
  const [target, setTarget] = useState(undefined);
  const [scope, setScope] = useState(null);
  const close = useCallback(() => {
    scopeRef.current?.close();
    scopeRef.current = null;
    setScope(null);
  }, []);
  const toggle = () => {
    if (scopeRef.current) { close(); return; }
    const next = beginSessionSummary(ctx, sessionId, lifetime, close);
    if (next.signal.aborted) return;
    scopeRef.current = next;
    setScope(next);
  };
  useLayoutEffect(() => () => scopeRef.current?.close(), []);
  useLayoutEffect(() => {
    const element = marker.current;
    const header = element?.closest('header[data-window-drag]');
    if (!header?.querySelector('[data-conversation-header-leading]')) return undefined;
    const sync = () => {
      const tabs = header.querySelector('[data-conversation-tabs]');
      const row = tabs?.parentElement;
      const next = row?.hasAttribute('data-dsc-header-view-row') && tabs.closest('header') === header && !row.contains(element)
        ? row : null;
      if (next === targetRef.current) return;
      if (scopeRef.current) close();
      targetRef.current = next;
      setTarget(next);
    };
    sync();
    const observer = new MutationObserver(sync);
    observer.observe(header, { childList: true, subtree: true, attributes: true, attributeFilter: ['data-dsc-header-view-row'] });
    return () => observer.disconnect();
  }, [close]);
  const label = t('title');
  const id = useId();
  const button = target !== undefined && h('button', {
    ref: anchor, 'data-dsc-session-summary-trigger': '',
    type: 'button', className: 'dsc-ui dsc-session-summary-trigger',
    title: label, 'aria-label': label, 'aria-haspopup': 'dialog', onClick: toggle,
    'aria-pressed': Boolean(scope), 'aria-expanded': Boolean(scope), 'aria-controls': scope ? id : undefined
  }, h(PrototypeIcon, { name: 'siteSessionSummary' }));
  return h(React.Fragment, null,
    h('span', { ref: marker, hidden: true }),
    target ? createPortal(button, target) : button,
    scope && h(Popover, { id, anchor, label, onClose: close, role: 'dialog', placement: 'bottom-end',
      keyboardMode: 'dialog', fitAnchorViewport: true, className: 'dsc-session-summary' },
    h(SessionSummaryContent, { ctx, scope, marker, t, useSessionStatus, close })));
}

function mountCodexSessionSummary(ctx) {
  const lifetime = new AbortController();
  ctx.effect(() => () => lifetime.abort(), 'codex-style: session summary lifetime');
  ctx.effect(() => ctx.locale.register(SESSION_SUMMARY_LOCALE, SESSION_SUMMARY_MESSAGES), 'codex-style: session summary locale');
  ctx.effect(() => {
    const style = document.createElement('style');
    style.dataset.dscSessionSummary = '';
    style.textContent = SESSION_SUMMARY_CSS_TEXT;
    document.head.appendChild(style);
    return () => style.remove();
  }, 'codex-style: session summary stylesheet');
  ctx.effect(() => ctx.slots.inject('conversation.session.header.utilities', () => ctx.slots.register({
    name: 'conversation.session.header.utilities',
    id: 'codex-style:session-summary',
    locale: SESSION_SUMMARY_LOCALE
  }, makeSessionSummaryEntry(ctx, lifetime.signal))), 'codex-style: session summary entry');
}
