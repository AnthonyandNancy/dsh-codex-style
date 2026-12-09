const SESSION_SUMMARY_LOCALE = 'codexStyleSessionSummary';
const SUMMARY_ABSENT = { getSnapshot: () => undefined, subscribe: () => () => {} };
const SUMMARY_AGENT_PREVIEW = 6;
const SUMMARY_AGENT_REVEAL = 50;
const SUMMARY_AGENT_STATUSES = ['running', 'completed', 'unknownStatus'];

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

function selectSummaryChange(chat) {
  let latest = null;
  for (const turn of chat?.timeline?.turnOrder ?? []) {
    if (!Number.isSafeInteger(turn) || turn < 1 || (latest && turn <= latest.turn)) continue;
    const seq = chat.timeline.turns.get(turn)?.data.get('deliverables')?.changes?.seq;
    if (Number.isSafeInteger(seq) && seq >= 0) latest = { turn, seq };
  }
  return latest;
}

const summaryChangeCount = count => Number.isSafeInteger(count) && count >= 0;

function decodeSummaryChanges(value, turn) {
  if (!summaryRecord(value) || value.turn !== turn || !Array.isArray(value.files) ||
      ![value.total, value.added, value.deleted].every(summaryChangeCount) ||
      value.total < value.files.length) return null;
  const files = [];
  for (const [index, file] of value.files.entries()) {
    if (!summaryRecord(file) || !summaryText(file.path) || !summaryText(file.display) ||
        ![file.added, file.deleted].every(summaryChangeCount) ||
        (file.binary !== undefined && file.binary !== true) ||
        (file.oversized !== undefined && file.oversized !== true)) return null;
    const { path, display, added, deleted, binary, oversized } = file;
    files.push({ path, display, added, deleted, binary, oversized, index });
  }
  return { turn, files, total: value.total, added: value.added, deleted: value.deleted };
}

async function readSummaryChanges({ scope, seq, turn }, signal) {
  if (signal.aborted) return null;
  const query = new URLSearchParams({ sessionId: scope.sessionId, seq: String(seq) });
  try {
    const response = await fetch('api/changes.summary?' + query, { method: 'GET', signal });
    if (signal.aborted) return null;
    if (response.status === 404) return { state: 'missing' };
    if (response.ok) {
      const data = decodeSummaryChanges(await response.json(), turn);
      if (signal.aborted) return null;
      if (data) return { state: 'ready', data };
    }
  } catch {
    if (signal.aborted) return null;
  }
  return { state: 'unavailable' };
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

function summaryChangesCoverage(session, coverage, deliverables) {
  if (!deliverables) return 'unavailable';
  return coverage === 'ready' && session?.historyLoadStatus === 'error' ? 'partial' : coverage;
}

function isCurrentSummaryChange(ctx, permissionSource, target) {
  const { scope, permit, turn, seq } = target;
  if (!scope.isCurrent() || permit.aborted || permissionSource.getSnapshot() !== permit ||
      !ctx.uiConversation.events.entries().some(entry => entry.kind === 'deliverables')) return false;
  const registered = ctx.uiConversation.views.entries().some(entry => entry.target === 'chat');
  const source = summaryChatSource(ctx, scope.binding, registered);
  const chat = source.getSnapshot();
  const coverage = summaryHistoryCoverage(scope.binding.session.getSnapshot(), source !== SUMMARY_ABSENT, Boolean(chat));
  const current = selectSummaryChange(chat);
  return (coverage === 'ready' || coverage === 'partial') && current?.turn === turn && current.seq === seq;
}

function useSummaryChanges(ctx, scope, capabilities, announced, coverage) {
  const permissionSource = capabilities?.permission ?? SUMMARY_ABSENT;
  const permission = useSource(permissionSource);
  const { turn, seq } = announced ?? {};
  const canRead = Boolean(permission) && !permission.aborted && (coverage === 'ready' || coverage === 'partial');
  const request = useMemo(() => canRead && turn !== undefined ? { scope, permit: permission, turn, seq } : null,
    [canRead, scope, permission, turn, seq]);
  const [loaded, setLoaded] = useState(null);
  useEffect(() => {
    if (!request || !isCurrentSummaryChange(ctx, permissionSource, request)) return;
    const controller = new AbortController();
    const abort = () => controller.abort();
    const signals = [scope.signal, request.permit];
    for (const signal of signals) signal.addEventListener('abort', abort, { once: true });
    void readSummaryChanges(request, controller.signal).then(result => {
      if (result && !controller.signal.aborted && isCurrentSummaryChange(ctx, permissionSource, request)) {
        setLoaded({ request, result });
      }
    });
    return () => {
      abort();
      for (const signal of signals) signal.removeEventListener('abort', abort);
    };
  }, [ctx, request, scope, permissionSource]);
  return { permission, request, result: loaded?.request === request ? loaded.result : undefined };
}

// Borrow only the generation that is already on screen. Invalidation aborts even before React unmounts.
function beginSessionSummary(ctx, sessionId, lifetime, binding) {
  const controller = new AbortController();
  const { signal } = controller;
  const isCurrent = () => !signal.aborted && !lifetime.aborted &&
    ctx.sidebarRight.mounted.getSnapshot() === sessionId && ctx.sessions.binding(sessionId) === binding;
  return { sessionId, binding, signal, isCurrent, close: () => controller.abort() };
}

function watchSessionSummaryScope(ctx, sessionId, lifetime, publish) {
  if (lifetime.aborted) return () => {};
  const mounted = ctx.sidebarRight.mounted;
  let live = true, scope;
  const reconcile = (reset = false) => {
    if (!live || lifetime.aborted) return;
    const binding = mounted.getSnapshot() === sessionId ? ctx.sessions.binding(sessionId) : undefined;
    if (!reset && scope !== undefined && scope?.binding === binding) return;
    scope?.close();
    scope = binding ? beginSessionSummary(ctx, sessionId, lifetime, binding) : null;
    publish(scope);
  };
  const change = () => reconcile();
  const off = [
    mounted.subscribe(change), ctx.sessions.list.subscribe(change),
    ctx.sessions.retainInfo?.(sessionId)?.subscribe(change),
    ctx.on('connection/reset', () => reconcile(true))
  ];
  const stop = () => {
    if (!live) return;
    live = false;
    scope?.close();
    scope = null;
    lifetime.removeEventListener('abort', abort);
    for (const unsubscribe of off) unsubscribe?.();
  };
  const abort = () => { stop(); publish(null); };
  lifetime.addEventListener('abort', abort, { once: true });
  reconcile();
  return stop;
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

function summaryComposerSeat(marker, sessionId) {
  // Match the current main session, not any nested conversation or composer.
  const main = marker?.closest('[data-slot="conversation.header"]')?.parentElement;
  const content = [...(main?.children ?? [])].find(node =>
    node.matches('[data-conversation-content]') && node.getAttribute('data-conversation-session') === sessionId);
  const scroll = content?.querySelector('[data-conversation-scroll]');
  return [...(scroll?.children ?? [])].find(node => node.matches('[data-composer-seat]')) ?? null;
}

function summaryEditableComposer(marker, sessionId, seat = summaryComposerSeat(marker, sessionId)) {
  const input = seat?.querySelector('[data-composer-input][contenteditable="true"]');
  return input?.getClientRects().length && !input.closest('[inert], [hidden], [aria-disabled="true"]') ? input : null;
}

function useSummaryComposer(marker, sessionId) {
  const [composer, setComposer] = useState({ seat: null, editable: false });
  useLayoutEffect(() => {
    if (sessionId === undefined) {
      setComposer(previous => previous.seat ? { seat: null, editable: false } : previous);
      return;
    }
    const main = marker.current?.closest('[data-slot="conversation.header"]')?.parentElement;
    if (!main) return undefined;
    const sync = () => {
      const seat = summaryComposerSeat(marker.current, sessionId);
      const editable = Boolean(summaryEditableComposer(marker.current, sessionId, seat));
      setComposer(previous => previous.seat === seat && previous.editable === editable ? previous : { seat, editable });
    };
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
  return composer;
}

function summaryNotice(t, coverage, count, emptyKey, partialKey = 'partialHistory') {
  const key = coverage === 'ready' ? count ? null : emptyKey : coverage === 'partial' ? partialKey : coverage;
  return key && h('div', { className: 'dsc-summary-notice', role: 'status' }, t(key));
}

function summarySection(t, label, action, ...rows) {
  return h('section', { className: 'dsc-summary-section', 'aria-label': t(label) },
    h('div', { className: 'dsc-summary-section-heading' },
      h('h2', { tabIndex: label === 'subagents' || label === 'subagentDetails' ? -1 : undefined }, t(label)), action),
    ...rows);
}

function summaryPlus(t, key, onClick) {
  return h('button', {
    type: 'button', className: 'dsc-summary-plus', title: t(key), 'aria-label': t(key), onClick
  }, h(Icon, { name: 'plus', size: 14 }));
}

const SUMMARY_CHANGE_PREVIEW = 3;
const SUMMARY_REVIEW_KIND = 'changes-review';

function summaryChangeReviewAddress({ scope, seq, turn }) {
  return 'dsh-resource://changes-review/session/' + encodeURIComponent(scope.sessionId) + '/' + seq + '/' + turn;
}

function summaryChangeReviewType(registry, address) {
  try {
    const type = registry?.get(SUMMARY_REVIEW_KIND);
    return type && type.canOpen?.(address) !== false ? type : undefined;
  } catch {
    return undefined;
  }
}

function openSummaryChange(ctx, capabilities, request, data, file) {
  if (!request || !file || data?.files[file.index] !== file ||
      !isCurrentSummaryChange(ctx, capabilities.permission, request)) return;
  const address = summaryChangeReviewAddress(request);
  if (!summaryChangeReviewType(capabilities.tabs.getSnapshot(), address)) return 'changeReviewUnavailable';
  try {
    ctx.sidebarRight.openResource(address, { kind: SUMMARY_REVIEW_KIND, params: { index: file.index } });
  } catch {
    if (request.scope.isCurrent()) return 'changeReviewError';
  }
}

function summaryChangeStats(t, row) {
  if (row.binary || row.oversized) return h('span', { className: 'dsc-summary-meta' },
    t(row.binary ? 'changeBinary' : 'changeOversized'));
  return h('span', { className: 'dsc-summary-meta dsc-summary-change-stats' },
    h('span', { className: 'dsc-summary-change-add' }, '+' + row.added),
    h('span', { className: 'dsc-summary-change-del' }, '−' + row.deleted));
}

function SummaryChangesSection({ ctx, capabilities, t, coverage, announced, changes }) {
  const registry = useSource(capabilities?.tabs ?? SUMMARY_ABSENT);
  const { permission, request, result } = changes;
  const address = request && summaryChangeReviewAddress(request);
  const reviewType = useSource(useMemo(() => registry?.subscribe && address ? {
    subscribe: listener => registry.subscribe(listener),
    getSnapshot: () => summaryChangeReviewType(registry, address)
  } : SUMMARY_ABSENT, [registry, address]));
  const [feedback, setFeedback] = useState(null);
  if (permission === null || (permission === undefined && !announced)) return null;
  const notice = key => h('div', { className: 'dsc-summary-notice', role: 'status' }, t(key));
  if (!permission || coverage === 'unavailable') return summarySection(t, 'changes', null, notice('unavailable'));
  if (coverage === 'loading' || !announced) return summarySection(t, 'changes', null,
    summaryNotice(t, coverage, 0, 'emptyChanges'));
  if (!result || result.state !== 'ready') return summarySection(t, 'changes', null,
    notice(!result ? 'loading' : result.state === 'missing' ? 'changesMissing' : 'unavailable'));
  const { data } = result;
  const { files, turn, total } = data;
  const label = t('changesTurn').replace('{turn}', String(turn)).replace('{count}', String(total));
  const review = file => {
    const key = openSummaryChange(ctx, capabilities, request, data, file);
    setFeedback(key ? { request, key } : null);
  };
  const rows = files.slice(0, SUMMARY_CHANGE_PREVIEW).map(file => {
    const props = { className: 'dsc-summary-row', title: file.path, key: file.index };
    const children = [h(Icon, { name: 'file', size: 14, key: 'icon' }),
      h('span', { className: 'dsc-summary-label', key: 'file' }, file.display)];
    return reviewType ? h('button', { ...props, type: 'button',
      'aria-label': t('reviewChange').replace('{name}', () => file.display), onClick: () => review(file)
    }, ...children, summaryChangeStats(t, file))
      : h('div', props, ...children, summaryChangeStats(t, file));
  });
  const reviewNotice = feedback?.request === request ? feedback.key
    : !reviewType && files.length > 0 ? 'changeReviewUnavailable' : null;
  return summarySection(t, 'changes', null,
    h('div', { className: 'dsc-summary-row' },
      h('span', { className: 'dsc-summary-label', title: label }, label), summaryChangeStats(t, data)),
    ...rows,
    reviewType && files.length > SUMMARY_CHANGE_PREVIEW && h('button', {
      className: 'dsc-summary-row dsc-summary-details', type: 'button', onClick: () => review(files[SUMMARY_CHANGE_PREVIEW])
    }, t('reviewMoreChanges').replace('{count}', String(files.length - SUMMARY_CHANGE_PREVIEW))),
    total > files.length && h('div', { className: 'dsc-summary-notice', role: 'status' },
      t('changesTruncated').replace('{shown}', String(files.length)).replace('{total}', String(total))),
    reviewNotice && notice(reviewNotice),
    coverage === 'partial' && notice('partialHistory'));
}

function summaryAgentAvatar(id) {
  let hash = 0;
  for (const char of id) hash = (hash * 31 + char.codePointAt(0)) >>> 0;
  return h('span', { key: id, className: 'dsc-summary-agent-avatar', 'data-variant': hash % 5 });
}

function SessionSummaryContent({ ctx, scope, marker, panelRef, t, useSessionStatus, editable, changesCapabilities }) {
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
  const agentGroups = useMemo(() => {
    const groups = { running: [], completed: [], unknownStatus: [] };
    subagents.forEach((row, index) => {
      const value = sessions.byId?.[row.id]?.updatedAt;
      const updatedAt = Number.isFinite(value) && value > 0 ? value : 0;
      groups[row.status].push({ row, index, updatedAt });
    });
    for (const group of Object.values(groups)) group.sort((a, b) => b.updatedAt - a.updatedAt || a.index - b.index);
    return groups;
  }, [subagents, sessions]);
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

  const catalog = binding && !session?.removed ? summaryCatalogCoverage(sessions.projectionsBySession?.[sessionId], projectionFailed) : 'unavailable';
  const [page, setPage] = useState('overview');
  const sourceNavigation = useRef(null);
  const focusSourceNavigation = useRef(false);
  const showSourceDetail = visible => {
    focusSourceNavigation.current = true;
    setPage(visible ? 'sources' : 'overview');
  };
  useLayoutEffect(() => {
    if (!focusSourceNavigation.current) return;
    focusSourceNavigation.current = false;
    sourceNavigation.current?.focus();
  }, [page]);

  const [detailGroup, setDetailGroup] = useState(null);
  const [overviewLimit, setOverviewLimit] = useState(SUMMARY_AGENT_PREVIEW);
  const [detailLimit, setDetailLimit] = useState(SUMMARY_AGENT_PREVIEW);
  const agentListId = useId();
  const overviewAgents = catalog === 'unavailable' ? [] : agentGroups.running;
  const detailAgents = page === 'subagents' && catalog !== 'unavailable'
    ? [detailGroup, ...SUMMARY_AGENT_STATUSES.filter(status => status !== detailGroup)]
      .flatMap(status => agentGroups[status] ?? [])
    : [];
  useLayoutEffect(() => {
    if (overviewAgents.length <= SUMMARY_AGENT_PREVIEW && overviewLimit !== SUMMARY_AGENT_PREVIEW) setOverviewLimit(SUMMARY_AGENT_PREVIEW);
    if (page === 'subagents' && detailAgents.length <= SUMMARY_AGENT_PREVIEW && detailLimit !== SUMMARY_AGENT_PREVIEW) setDetailLimit(SUMMARY_AGENT_PREVIEW);
  }, [overviewAgents.length, overviewLimit, page, detailAgents.length, detailLimit]);

  const agentBack = useRef(null);
  const focusAgentNavigation = useRef(null);
  const removedAgentFocus = useRef(null);
  const showAgentDetail = status => {
    if (!scope.isCurrent()) return;
    setDetailGroup(status);
    setDetailLimit(SUMMARY_AGENT_PREVIEW);
    focusAgentNavigation.current = 'back';
    setPage('subagents');
  };
  const hideAgentDetail = () => {
    if (!scope.isCurrent()) return;
    focusAgentNavigation.current = detailGroup;
    setPage('overview');
  };
  const rememberAgentFocus = (status, id) => {
    let node;
    return next => {
      if (!next && node && node === document.activeElement) removedAgentFocus.current = { status, id, node };
      node = next;
    };
  };
  useLayoutEffect(() => {
    const navigation = focusAgentNavigation.current;
    const removed = removedAgentFocus.current;
    focusAgentNavigation.current = null;
    removedAgentFocus.current = null;
    const panel = panelRef.current;
    if (!panel || !scope.isCurrent()) return;
    const aggregate = status => panel.querySelector('[data-dsc-summary-agent-aggregate="' + status + '"]');
    const heading = () => panel.querySelector('.dsc-summary-section h2[tabindex="-1"]');
    if (navigation) {
      const next = navigation === 'back' ? agentBack.current : aggregate(navigation);
      (next ?? heading() ?? panel).focus();
      return;
    }
    if (!removed || page === 'sources' || document.activeElement !== document.body) return;
    const row = removed.id && [...panel.querySelectorAll('button[data-dsc-summary-agent-id]')]
      .find(button => button.dataset.dscSummaryAgentId === removed.id);
    const current = removed.id && subagents.find(item => item.id === removed.id);
    const next = row ?? aggregate(current?.status ?? removed.status) ??
      panel.querySelector('.dsc-summary-agent-disclosure') ?? heading() ?? panel;
    // A keyed row can be temporarily detached while it is reordered.
    if (!removed.node.isConnected || row === removed.node) next.focus();
  });

  const [inputNotice, setInputNotice] = useState(null);
  const [outputStatus, setOutputStatus] = useState({});
  const pendingOutputs = useRef(new Set());
  const composerAvailable = editable && Boolean(binding) && typeof ctx.conversation.input?.for === 'function';
  const coverage = summaryHistoryCoverage(session, source !== SUMMARY_ABSENT, Boolean(chat));
  const announced = useMemo(() => selectSummaryChange(chat), [chat]);
  const changesCoverage = summaryChangesCoverage(session, coverage, deliverables);
  const changes = useSummaryChanges(ctx, scope, changesCapabilities, announced, changesCoverage);
  if (!scope.isCurrent()) return null;

  const focusComposer = () => {
    if (!scope.isCurrent() || !binding || !summaryEditableComposer(marker.current, sessionId)) return false;
    try {
      ctx.conversation.input.for(binding.ctx).focus();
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

  const outputs = deliverables && coverage !== 'unavailable' ? facts.outputs : [];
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
  const renderAgent = ({ row }) => {
    const props = {
      className: 'dsc-summary-row dsc-summary-agent-row', title: row.title, 'data-dsc-summary-agent-id': row.id
    };
    const content = [
      h('span', { className: 'dsc-summary-agent-icon', key: 'icon', 'aria-hidden': true }, summaryAgentAvatar(row.id)),
      h('span', { className: 'dsc-summary-label', key: 'label' }, row.title),
      h('span', { className: 'dsc-summary-meta', key: 'status' }, t(row.status))
    ];
    return h('div', { key: row.id, role: 'listitem' },
      summaryChildAddress(ctx, sessionId, row) ? h('button', {
        ...props, type: 'button', ref: rememberAgentFocus(row.status, row.id),
        onClick: () => openSummarySubagent(ctx, scope, row.id)
      }, content) : h('div', props, content));
  };
  const renderAgentList = (rows, limit, setLimit, id) => {
    if (!rows.length) return null;
    const remaining = Math.min(SUMMARY_AGENT_REVEAL, Math.max(0, rows.length - limit));
    return h(React.Fragment, null,
      h('div', { id, role: 'list', 'aria-label': t('subagents') }, rows.slice(0, limit).map(renderAgent)),
      rows.length > SUMMARY_AGENT_PREVIEW && h('button', {
        type: 'button', className: 'dsc-summary-row dsc-summary-agent-row dsc-summary-agent-disclosure',
        'aria-expanded': limit > SUMMARY_AGENT_PREVIEW, 'aria-controls': id,
        ref: rememberAgentFocus(),
        onClick: () => setLimit(remaining ? limit + remaining : SUMMARY_AGENT_PREVIEW)
      }, remaining ? t('showMoreAgents').replace('{count}', String(remaining)) : t('showFewerAgents')));
  };
  const renderAgentAggregate = status => {
    const rows = agentGroups[status];
    if (!rows.length || catalog === 'unavailable') return null;
    const completed = status === 'completed';
    const label = t(completed ? 'completedAgentsCount' : 'unknownGroup').replace('{count}', String(rows.length));
    return h('button', {
      type: 'button', className: 'dsc-summary-row dsc-summary-agent-row dsc-summary-agent-aggregate',
      'aria-label': label + ' · ' + t('openSubagentDetails'), 'data-dsc-summary-agent-aggregate': status,
      ref: rememberAgentFocus(status), onClick: () => showAgentDetail(status)
    }, completed && h('span', { className: 'dsc-summary-agent-avatars', 'aria-hidden': true },
      rows.slice(0, 4).map(({ row }) => summaryAgentAvatar(row.id))),
    h('span', { className: 'dsc-summary-label' }, label));
  };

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

  if (page === 'subagents') return summarySection(t, 'subagentDetails', h('button', {
    ref: agentBack, className: 'dsc-summary-plus', type: 'button',
    title: t('back'), 'aria-label': t('back'), onClick: hideAgentDetail
  }, h(Icon, { name: 'back', size: 14 })),
    renderAgentList(detailAgents, detailLimit, setDetailLimit, agentListId + '-detail'),
    summaryNotice(t, catalog, detailAgents.length, 'emptySubagents', 'partialCatalog'));

  if (page === 'sources') return summarySection(t, 'sourceDetails', h('button', {
    ref: sourceNavigation, className: 'dsc-summary-plus', type: 'button',
    title: t('back'), 'aria-label': t('back'), onClick: () => showSourceDetail(false)
  }, h(Icon, { name: 'back', size: 14 })), ...sourceRows,
    search && sourceRows.length === 0 && h('div', { className: 'dsc-summary-row' }, t('webSearch')), sourcesNotice, truncation);

  return h(React.Fragment, null,
    h(SummaryChangesSection, { ctx, capabilities: changesCapabilities, t, coverage: changesCoverage, announced, changes }),
    summarySection(t, 'outputs', composerAvailable && typeof ctx.conversation.input.requestDraftInitialization === 'function' &&
      summaryPlus(t, 'createOutput', createOutput),
      ...outputRows, summaryNotice(t, deliverables ? coverage : 'unavailable', outputRows.length, 'emptyOutputs'), composerNotice),
    (catalog !== 'ready' || subagents.length > 0) && summarySection(t, 'subagents', null,
      renderAgentAggregate('completed'), renderAgentList(overviewAgents, overviewLimit, setOverviewLimit, agentListId + '-overview'),
      renderAgentAggregate('unknownStatus'), summaryNotice(t, catalog, subagents.length, 'emptySubagents', 'partialCatalog')),
    summarySection(t, 'sources', composerAvailable && summaryPlus(t, 'addSource', sourceHandoff),
      ...sourceRows.slice(0, 3), search && h('div', { className: 'dsc-summary-row' },
        h(IconGlobeOutlineRegular, { size: 14, 'aria-hidden': true }), h('span', { className: 'dsc-summary-label' }, t('webSearch'))),
      sourcesNotice, truncation,
      (sourceRows.length > 3 || search && sourceRows.length > 0) && h('button', {
        ref: sourceNavigation, className: 'dsc-summary-row dsc-summary-details', type: 'button', onClick: () => showSourceDetail(true)
      }, h(Icon, { name: 'link', size: 14 }), t('viewAll'))));
}

function makeSessionSummaryEntry(ctx, lifetime, changesCapabilities, defaultOpen) {
  const mounted = ctx.sidebarRight.mounted;
  if (!mounted) return () => null;
  const choices = new Map();
  return function SessionSummaryEntry(props) {
    const sessionId = useSource(mounted);
    return sessionId && sessionId === props.sessionId
      ? h(SessionSummarySeat, { ...props, ctx, lifetime, changesCapabilities, defaultOpen, choices, key: sessionId }) : null;
  };
}

function SessionSummarySeat({ ctx, lifetime, sessionId, t, useSessionStatus, changesCapabilities, defaultOpen, choices }) {
  const marker = useRef(null);
  const anchor = useRef(null);
  const panelRef = useRef(null);
  const focusOnOpen = useRef(false);
  const stopScope = useRef(null);
  const targetRef = useRef(undefined);
  const revision = useRef(0);
  const [target, setTarget] = useState(undefined);
  const [display, setDisplay] = useState(null);
  const [choice, setChoice] = useState(() => choices.get(sessionId));
  const fallbackOpen = useSource(defaultOpen);
  const open = choice ?? fallbackOpen;
  const visible = target !== undefined && !lifetime.aborted;
  const showPanel = visible && open;
  const { seat, editable } = useSummaryComposer(marker, showPanel ? sessionId : undefined);
  useLayoutEffect(() => {
    if (!showPanel) {
      setDisplay(null);
      return;
    }
    const stop = watchSessionSummaryScope(ctx, sessionId, lifetime, scope => {
      setDisplay(scope ? { scope, key: ++revision.current } : null);
    });
    stopScope.current = stop;
    return () => { stopScope.current = null; stop(); };
  }, [ctx, sessionId, lifetime, showPanel]);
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
      targetRef.current = next;
      setTarget(next);
    };
    sync();
    const observer = new MutationObserver(sync);
    observer.observe(header, { childList: true, subtree: true, attributes: true, attributeFilter: ['data-dsc-header-view-row'] });
    return () => observer.disconnect();
  }, []);
  const label = t('title');
  const id = useId();
  const initialFocus = useCallback(panel => {
    if (!focusOnOpen.current) return null;
    focusOnOpen.current = false;
    return anchor.current === document.activeElement ? panel : null;
  }, []);
  const button = visible && h('button', {
    ref: anchor, 'data-dsc-session-summary-trigger': '', 'data-dsc-summary-pinned': showPanel ? '' : undefined,
    type: 'button', className: 'dsc-ui dsc-session-summary-trigger',
    title: label, 'aria-label': label, 'aria-haspopup': 'dialog',
    'aria-expanded': showPanel, 'aria-controls': showPanel ? id : undefined,
    onClick: () => {
      if (lifetime.aborted || ctx.sidebarRight.mounted.getSnapshot() !== sessionId) return;
      const next = !open;
      if (!next) stopScope.current?.();
      choices.set(sessionId, next);
      focusOnOpen.current = next;
      anchor.current?.focus({ preventScroll: true });
      setChoice(next);
    }
  }, h(PrototypeIcon, { name: 'siteSessionSummary' }));
  return h(React.Fragment, null,
    h('span', { ref: marker, hidden: true }),
    target ? createPortal(button, target) : button,
    showPanel && h(Popover, { id, anchor, label, panelRef, role: 'dialog', placement: 'bottom-end',
      keyboardMode: 'dialog', fitAnchorViewport: true, pinned: true, initialFocus,
      anchorRevision: target, avoidElement: seat, className: 'dsc-session-summary' },
    display ? h(SessionSummaryContent, { key: display.key, ctx, scope: display.scope, marker, panelRef, t, useSessionStatus, editable, changesCapabilities })
      : summaryNotice(t, 'loading', 0)));
}

function mountSummaryChangesCapabilities(ctx) {
  const permission = createSnapshotStore(undefined);
  const tabs = createSnapshotStore(undefined);
  ctx.inject(['configForms'], inner => {
    inner.effect(() => {
      const source = inner.configForms.developerTools?.enabled;
      if (typeof source?.getSnapshot !== 'function' || typeof source.subscribe !== 'function') return;
      let active;
      const sync = () => {
        if (source.getSnapshot() === true) {
          if (!active) {
            active = new AbortController();
            permission.set(active.signal);
          }
        } else {
          active?.abort();
          active = undefined;
          permission.set(null);
        }
      };
      const off = source.subscribe(sync);
      sync();
      return () => { off(); active?.abort(); permission.set(undefined); };
    }, 'codex-style: summary changes preference');
  });
  ctx.inject(['sidebarRightTabs'], inner => {
    inner.effect(() => {
      tabs.set(inner.sidebarRightTabs);
      return () => tabs.set(undefined);
    }, 'codex-style: summary changes review registry');
  });
  return { permission, tabs };
}

function mountCodexSessionSummary(ctx, defaultOpen) {
  const lifetime = new AbortController();
  const changesCapabilities = mountSummaryChangesCapabilities(ctx);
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
  }, makeSessionSummaryEntry(ctx, lifetime.signal, changesCapabilities, defaultOpen))), 'codex-style: session summary entry');
}
